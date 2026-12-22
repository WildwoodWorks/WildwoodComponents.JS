// Authentication service - ported from WildwoodComponents.Blazor/Services/AuthenticationService.cs
// Handles login, registration, password reset, passkeys, 2FA, and provider configuration

import type { HttpClient } from '../client/httpClient.js';
import { PasskeyChallengeSessions } from './passkeyChallengeSessions.js';
import type { StorageAdapter } from '../platform/types.js';
import type { WildwoodEventEmitter } from '../events/eventEmitter.js';
import type {
  LoginRequest,
  RegistrationRequest,
  AuthenticationResponse,
  AuthProvider,
  AppComponentAuthProvidersResponse,
  AuthenticationConfiguration,
  CaptchaConfiguration,
  TwoFactorSendCodeResponse,
  TwoFactorVerifyRequest,
  TwoFactorVerifyResponse,
  ValidateRegistrationRequest,
  ValidateRegistrationResponse,
  OpenRegistrationResult,
  RegistrationTokenDetails,
  UserPasskey,
} from './types.js';
import type {
  AttributionClaimRequest,
  AttributionClaimResponse,
  AttributionPayload,
  AttributionRegistrationSource,
} from '../attribution/types.js';

const STORAGE_KEYS = {
  accessToken: 'ww_accessToken',
  refreshToken: 'ww_refreshToken',
  user: 'ww_user',
} as const;

/**
 * How long a queued attribution claim stays valid. Mirrors the server's claim window: WildwoodAPI refuses
 * a claim for an account created longer ago than this.
 */
const ATTRIBUTION_CLAIM_WINDOW_MS = 15 * 60 * 1000;

export class AuthService {
  private onAuthChanged: ((response: AuthenticationResponse) => void) | null = null;
  private onLogout: (() => void) | null = null;
  private attributionSource: AttributionRegistrationSource | null = null;
  private queuedClaim: { appId: string; queuedAt: number } | null = null;
  private queuedClaimUnsubscribe: (() => void) | null = null;

  constructor(
    private http: HttpClient,
    private storage: StorageAdapter,
    private events: WildwoodEventEmitter,
    private defaultAppVersion: string = '1.0.0',
  ) {}

  /** Register a callback for auth state changes (used by SessionManager) */
  setAuthChangedHandler(handler: (response: AuthenticationResponse) => void): void {
    this.onAuthChanged = handler;
  }

  /** Register a callback for logout (used by SessionManager) */
  setLogoutHandler(handler: () => void): void {
    this.onLogout = handler;
  }

  /**
   * Register the Campaign Attribution source (the client's AttributionService). Registration requests
   * then carry the captured campaign touches, and a provider login claims them for the new account.
   */
  setAttributionProvider(source: AttributionRegistrationSource | null): void {
    this.attributionSource = source;
  }

  // ---------------------------------------------------------------------------
  // Login
  // ---------------------------------------------------------------------------

  async login(request: LoginRequest): Promise<AuthenticationResponse> {
    const loginDto = {
      Username: request.username,
      Email: request.email,
      Password: request.password,
      AppId: request.appId,
      Platform: request.platform,
      DeviceInfo: request.deviceInfo,
      ProviderName: request.providerName,
      ProviderToken: request.providerToken,
      TrustedDeviceToken: request.trustedDeviceToken,
      AppVersion: request.appVersion ?? this.defaultAppVersion,
    };

    const { data } = await this.http.post<AuthenticationResponse>('api/auth/login', loginDto, { skipAuth: true });

    // A provider sign-in may have just created the account, and a provider signup has no registration
    // request to carry the campaign touches. Queue a claim: it goes out on the next signed-in authChanged,
    // which is the emit below or, when two-factor defers the session, the one verification makes.
    if (request.providerToken && request.appId) this.queueAttributionClaim(request.appId);

    // If 2FA is required, return without storing auth
    if (data.requiresTwoFactor) {
      return data;
    }

    await this.storeAuthentication(data);
    this.onAuthChanged?.(data);
    this.events.emit('authChanged', data);
    return data;
  }

  // ---------------------------------------------------------------------------
  // Registration
  // ---------------------------------------------------------------------------

  async register(request: RegistrationRequest): Promise<AuthenticationResponse> {
    const { attribution: explicitAttribution, ...fields } = request;
    const attribution = this.resolveAttribution(explicitAttribution);
    const registerDto = {
      ...fields,
      confirmPassword: request.confirmPassword ?? request.password,
      ...(attribution ? { attribution } : {}),
    };
    const { data } = await this.http.post<AuthenticationResponse>('api/auth/register', registerDto, { skipAuth: true });

    if (data.jwtToken) {
      await this.storeAuthentication(data);
      this.onAuthChanged?.(data);
      this.events.emit('authChanged', data);
      // Recorded with the account: a later signup from this browser must not reuse the same touches.
      this.clearAttribution();
    }
    return data;
  }

  /**
   * Register a new user with a registration token (api/userregistration/register-with-token).
   *
   * The backend may return either an AuthenticationResponse (with tokens) or a
   * RegistrationResponseDto ({ success, message, userId, ... } — no tokens). Mirroring
   * the Blazor dual-parse: a token response is stored as the session; a token-less
   * success is normalized into an AuthenticationResponse with an empty jwtToken —
   * callers must log in with credentials afterwards (check `jwtToken` before assuming
   * a session exists). A token-less failure throws with the server's message.
   */
  async registerWithToken(request: RegistrationRequest): Promise<AuthenticationResponse> {
    const attribution = this.resolveAttribution(request.attribution);
    const tokenRegistrationDto = {
      Token: request.registrationToken,
      Username: request.username ?? request.email,
      Email: request.email,
      Password: request.password,
      FirstName: request.firstName,
      LastName: request.lastName,
      AppId: request.appId,
      Platform: request.platform,
      DeviceInfo: request.deviceInfo,
      ...(attribution ? { Attribution: attribution } : {}),
    };

    const { data } = await this.http.post<AuthenticationResponse & Partial<OpenRegistrationResult>>(
      'api/userregistration/register-with-token',
      tokenRegistrationDto,
      { skipAuth: true },
    );

    if (data.jwtToken) {
      await this.storeAuthentication(data);
      this.onAuthChanged?.(data);
      this.events.emit('authChanged', data);
      this.clearAttribution();
      return data;
    }

    // RegistrationResponseDto shape — no tokens
    if (data.success === false) {
      throw new Error(data.message || 'Registration failed.');
    }
    this.clearAttribution();

    return {
      id: data.userId ?? '',
      userId: data.userId ?? '',
      firstName: request.firstName,
      lastName: request.lastName,
      email: request.email,
      jwtToken: '',
      refreshToken: '',
      requiresTwoFactor: false,
      requiresPasswordReset: false,
      roles: [],
      permissions: [],
      requiresDisclaimerAcceptance: false,
    };
  }

  /**
   * Register a new user via open registration (api/userregistration/register).
   * Unlike register(), this goes through the app's open-registration flow
   * (AllowOpenRegistration check, app access grant) and does NOT return tokens —
   * call login() with the same credentials afterwards to authenticate.
   */
  async registerOpen(request: RegistrationRequest, pricingModelId?: string): Promise<OpenRegistrationResult> {
    const attribution = this.resolveAttribution(request.attribution);
    const { data } = await this.http.post<OpenRegistrationResult>(
      'api/userregistration/register',
      {
        Username: request.username ?? request.email,
        Email: request.email,
        Password: request.password,
        FirstName: request.firstName,
        LastName: request.lastName,
        AppId: request.appId,
        Platform: request.platform,
        DeviceInfo: request.deviceInfo,
        ...(attribution ? { Attribution: attribution } : {}),
        ...(pricingModelId ? { PricingModelId: pricingModelId } : {}),
      },
      { skipAuth: true },
    );
    if (data?.success) this.clearAttribution();
    return data;
  }

  async validateRegistration(request: ValidateRegistrationRequest): Promise<ValidateRegistrationResponse> {
    const { data } = await this.http.post<ValidateRegistrationResponse>(
      'api/userregistration/validate',
      {
        Username: request.username ?? request.email,
        Email: request.email,
        Password: request.password,
        Token: request.token,
        AppId: request.appId,
      },
      { skipAuth: true },
    );
    return data;
  }

  // ---------------------------------------------------------------------------
  // Provider Configuration
  // ---------------------------------------------------------------------------

  async getAvailableProviders(appId?: string): Promise<AuthProvider[]> {
    try {
      if (appId) {
        const { data } = await this.http.get<AppComponentAuthProvidersResponse>(
          `api/AppComponentConfigurations/${appId}/auth-providers`,
          { skipAuth: true },
        );
        if (!data?.authProviders) return [];
        const enabled: AuthProvider[] = [];
        for (const p of data.authProviders) {
          if (p.isEnabled) {
            enabled.push({
              name: p.providerName,
              displayName: p.displayName,
              icon: p.icon,
              isEnabled: p.isEnabled,
              buttonText: p.buttonText,
              clientId: p.clientId,
              redirectUri: p.redirectUri,
            });
          }
        }
        enabled.sort((a, b) => a.displayName.localeCompare(b.displayName));
        return enabled;
      }

      const { data } = await this.http.get<AuthProvider[]>('api/auth/providers', { skipAuth: true });
      return data ?? [];
    } catch {
      return [];
    }
  }

  async getCaptchaConfiguration(appId: string): Promise<CaptchaConfiguration | null> {
    try {
      if (!appId) return null;
      const { data } = await this.http.get<CaptchaConfiguration>(`api/AppComponentConfigurations/${appId}/captcha`, {
        skipAuth: true,
      });
      return data ?? null;
    } catch {
      return null;
    }
  }

  async getAuthenticationConfiguration(appId: string): Promise<AuthenticationConfiguration | null> {
    try {
      const { data } = await this.http.get<AuthenticationConfiguration>(
        `api/AppComponentConfigurations/${appId}/auth-configuration`,
        { skipAuth: true },
      );
      return data ?? null;
    } catch {
      return null;
    }
  }

  // ---------------------------------------------------------------------------
  // OAuth / Provider Login
  // ---------------------------------------------------------------------------

  /**
   * Get the authorization URL for a given OAuth provider.
   * The URL should be opened in a popup or redirect flow.
   * The OAuth callback URL is fixed server-side (api/auth/oauth/callback).
   */
  async getProviderAuthorizationUrl(providerName: string, appId: string, state?: string): Promise<string | null> {
    try {
      const params = new URLSearchParams({ provider: providerName });
      if (state) params.set('state', state);
      const { data } = await this.http.get<{ authorizationUrl: string }>(
        `api/auth/oauth/${encodeURIComponent(appId)}/authorize?${params.toString()}`,
        { skipAuth: true },
      );
      return data?.authorizationUrl ?? null;
    } catch {
      return null;
    }
  }

  /**
   * Complete an OAuth provider login using the token/code received from the provider callback.
   */
  async loginWithProvider(providerName: string, providerToken: string, appId: string): Promise<AuthenticationResponse> {
    const request: LoginRequest = {
      username: '',
      providerName,
      providerToken,
      appId,
      platform: 'web',
      deviceInfo: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
    };
    return this.login(request);
  }

  /**
   * Claims the captured campaign touches for the signed-in user's just-created account
   * (POST api/attribution/claim?appId=), for provider signups that have no registration request to
   * carry them. Never throws: returns null when nothing was sent or the request failed, and clears the
   * local touches after any successful response, since the server has then decided either way.
   */
  async claimAttribution(appId: string): Promise<AttributionClaimResponse | null> {
    if (!appId) return null;
    const payload = this.resolveAttribution(undefined);
    if (!payload) return null;
    const body: AttributionClaimRequest = { appId, ...payload };
    try {
      // appId rides in the query string too: the server's rate-limit partition reads ?appId= and must
      // match the body.
      const { data } = await this.http.post<AttributionClaimResponse>(
        `api/attribution/claim?appId=${encodeURIComponent(appId)}`,
        body,
      );
      this.clearAttribution();
      return data ?? null;
    } catch {
      return null;
    }
  }

  /**
   * Queues a campaign-attribution claim for the next `authChanged` that carries a token, i.e. once a session
   * is signed in. Provider sign-ins use it because two-factor, a forced password reset or pending
   * disclaimers can defer the session, and a claim sent before the session exists would 401. A sign-out
   * drops the queued claim, and it lapses after the server's claim window.
   */
  queueAttributionClaim(appId: string): void {
    this.dropQueuedClaim();
    if (!appId) return;
    this.queuedClaim = { appId, queuedAt: Date.now() };
    // Subscribed per queued claim, not once in the constructor: client.dispose() removes every event
    // listener, and a remounted provider (React StrictMode) keeps using the same client.
    this.queuedClaimUnsubscribe = this.events.on('authChanged', (response: AuthenticationResponse | null) =>
      this.sendQueuedAttributionClaim(response),
    );
  }

  private sendQueuedAttributionClaim(response: AuthenticationResponse | null): void {
    const queued = this.queuedClaim;
    if (!queued) return;
    // A token-less response (two-factor still pending) is not a signed-in session yet: keep waiting.
    if (response && !response.jwtToken) return;
    this.dropQueuedClaim();
    // A sign-out drops the claim; a stale one lapses with the server's claim window.
    if (!response || Date.now() - queued.queuedAt > ATTRIBUTION_CLAIM_WINDOW_MS) return;
    void this.claimAttribution(queued.appId);
  }

  private dropQueuedClaim(): void {
    this.queuedClaim = null;
    const unsubscribe = this.queuedClaimUnsubscribe;
    this.queuedClaimUnsubscribe = null;
    unsubscribe?.();
  }

  /** The caller's explicit payload when given (null means "send none"), else the captured one. */
  private resolveAttribution(explicit: AttributionPayload | null | undefined): AttributionPayload | null {
    if (explicit !== undefined) return explicit;
    try {
      return this.attributionSource?.getForRegistration() ?? null;
    } catch {
      return null;
    }
  }

  private clearAttribution(): void {
    try {
      this.attributionSource?.clear();
    } catch {
      /* attribution is best-effort */
    }
  }

  // ---------------------------------------------------------------------------
  // Password
  // ---------------------------------------------------------------------------

  async validatePassword(password: string, appId: string): Promise<{ isValid: boolean; errorMessage: string }> {
    if (!password) return { isValid: false, errorMessage: 'Password is required.' };

    const config = await this.getAuthenticationConfiguration(appId);
    if (!config) return { isValid: true, errorMessage: '' };
    return this.checkPasswordRules(password, config);
  }

  getPasswordRequirementsText(config: AuthenticationConfiguration): string {
    const reqs: string[] = [`at least ${config.passwordMinimumLength} characters`];
    if (config.passwordRequireUppercase) reqs.push('uppercase letters (A-Z)');
    if (config.passwordRequireLowercase) reqs.push('lowercase letters (a-z)');
    if (config.passwordRequireDigit) reqs.push('numbers (0-9)');
    if (config.passwordRequireSpecialChar) reqs.push('special characters (!@#$%^&*)');

    if (reqs.length === 1) return `Password must have ${reqs[0]}.`;
    if (reqs.length === 2) return `Password must have ${reqs[0]} and ${reqs[1]}.`;
    const last = reqs.pop()!;
    return `Password must have ${reqs.join(', ')}, and ${last}.`;
  }

  async requestPasswordReset(email: string, appId: string): Promise<boolean> {
    await this.http.post('api/auth/forgot-password', { Email: email, AppId: appId }, { skipAuth: true });
    return true;
  }

  /**
   * Sets a new password.
   *
   * `POST api/auth/reset-password` is `[Authorize]` on the server and identifies the user
   * solely from the JWT — the request body carries no email or user id. The forced-reset flow
   * (login with a temporary password) already has a real token: `login()` short-circuits only
   * for `requiresTwoFactor`, so a `requiresPasswordReset` response still reaches
   * `storeAuthentication()`. That token MUST be sent or the reset 401s and the user is stranded
   * on the reset screen.
   *
   * `resetToken` is reserved for a future emailed-link flow, which is the only case that is
   * legitimately anonymous — hence `skipAuth` follows it rather than being hardcoded.
   */
  async resetPassword(
    newPassword: string,
    confirmPassword: string,
    appId: string,
    resetToken?: string,
  ): Promise<boolean> {
    await this.http.post(
      'api/auth/reset-password',
      {
        ...(resetToken ? { ResetToken: resetToken } : {}),
        NewPassword: newPassword,
        ConfirmPassword: confirmPassword,
        AppId: appId,
      },
      { skipAuth: !!resetToken },
    );
    return true;
  }

  // ---------------------------------------------------------------------------
  // Token / License Validation
  // ---------------------------------------------------------------------------

  async validateLicenseToken(token: string): Promise<boolean> {
    try {
      const { data } = await this.http.post<{ isValid: boolean }>(
        'api/auth/validate-license',
        { Token: token },
        { skipAuth: true },
      );
      return data?.isValid ?? false;
    } catch {
      return false;
    }
  }

  async hasRegistrationTokens(appId: string): Promise<boolean> {
    try {
      const { data } = await this.http.get<boolean>(`api/registrationtokens/app/${appId}/has-tokens`, {
        skipAuth: true,
      });
      return data ?? false;
    } catch {
      return false;
    }
  }

  async validateRegistrationToken(token: string): Promise<boolean> {
    try {
      const { data } = await this.http.get<boolean>(`api/registrationtokens/validate-simple/${token}`, {
        skipAuth: true,
      });
      return data ?? false;
    } catch {
      return false;
    }
  }

  /**
   * Validates a registration token and reports the plans it grants. Returns `null` when the details can't
   * be read (network error, or a server without the endpoint), so callers can fall back to the plain
   * validity check rather than treating the token as invalid.
   */
  async getRegistrationTokenDetails(token: string): Promise<RegistrationTokenDetails | null> {
    try {
      const { data } = await this.http.get<{
        isValid?: boolean;
        errorMessage?: string | null;
        appGrants?: RegistrationTokenDetails['appGrants'] | null;
      }>(`api/registrationtokens/validate-detailed/${encodeURIComponent(token)}`, { skipAuth: true });
      if (!data) return null;
      return {
        isValid: data.isValid === true,
        errorMessage: data.errorMessage ?? undefined,
        appGrants: data.appGrants ?? [],
      };
    } catch {
      return null;
    }
  }

  // ---------------------------------------------------------------------------
  // Logout / Refresh
  // ---------------------------------------------------------------------------

  async logout(): Promise<void> {
    try {
      const refreshToken = await this.storage.getItem(STORAGE_KEYS.refreshToken);
      if (refreshToken) {
        await this.http.post('api/auth/revoke-token', { RefreshToken: refreshToken });
      }
    } catch {
      // Best-effort server logout
    } finally {
      await this.clearAuthentication();
      this.onLogout?.();
      this.events.emit('authChanged', null);
    }
  }

  async refreshToken(): Promise<boolean> {
    const refreshToken = await this.storage.getItem(STORAGE_KEYS.refreshToken);
    if (!refreshToken) return false;

    try {
      const { data } = await this.http.post<AuthenticationResponse>(
        'api/auth/refresh-token',
        { RefreshToken: refreshToken },
        { skipAuth: true },
      );

      if (data?.jwtToken) {
        // The refresh-token endpoint does not carry requiresPasswordReset, so it always comes
        // back false. Storing that would clear a pending forced reset — a user who refreshes
        // before resetting would silently stop being asked. Carry the prior value forward; the
        // next real login returns the authoritative one.
        const prior = await this.getStoredUser();
        if (prior?.requiresPasswordReset) {
          data.requiresPasswordReset = true;
        }

        await this.storeAuthentication(data);
        this.onAuthChanged?.(data);
        this.events.emit('tokenRefreshed', data.jwtToken);
        return true;
      }
      return false;
    } catch (err: unknown) {
      const status = (err as { status?: number }).status;
      // Only clear tokens on explicit rejection (400/401), not server errors
      if (status === 400 || status === 401) {
        await this.clearAuthentication();
      }
      return false;
    }
  }

  // ---------------------------------------------------------------------------
  // Passkey / WebAuthn
  // ---------------------------------------------------------------------------

  /** Issued passkey challenge sessions; the API verifies an assertion only against its own challenge. */
  private readonly passkeySessions = new PasskeyChallengeSessions();

  async getPasskeyAuthenticationOptions(appId: string): Promise<unknown> {
    const { data } = await this.http.post<unknown>('api/webauthn/authenticate/options', { AppId: appId });
    this.passkeySessions.remember(data);
    return data;
  }

  /**
   * Verifies a passkey assertion. The API accepts it only against the challenge it issued, identified by the
   * options' `sessionId`: pass it explicitly, or it is found from the challenge in the credential's client data
   * (falling back to the last `getPasskeyAuthenticationOptions` call).
   */
  async verifyPasskeyAuthentication(
    appId: string,
    credential: unknown,
    sessionId?: string,
  ): Promise<AuthenticationResponse> {
    const cred = credential as Record<string, unknown>;
    const credResponse = cred.response as Record<string, unknown>;
    // Found from the challenge in the signed client data, so concurrent sign-ins never cross.
    const remembered = this.passkeySessions.take(credResponse.clientDataJSON);
    const challengeSessionId = sessionId ?? remembered;
    const request = {
      AppId: appId,
      SessionId: challengeSessionId,
      Id: cred.id,
      RawId: cred.rawId,
      Type: cred.type,
      Response: {
        ClientDataJSON: credResponse.clientDataJSON,
        AuthenticatorData: credResponse.authenticatorData,
        Signature: credResponse.signature,
        UserHandle: credResponse.userHandle ?? null,
      },
    };

    const { data } = await this.http.post<AuthenticationResponse>('api/webauthn/authenticate', request);
    await this.storeAuthentication(data);
    this.onAuthChanged?.(data);
    this.events.emit('authChanged', data);
    return data;
  }

  /**
   * Registration options to hand to `navigator.credentials.create`. `friendlyName` is the user's own
   * name for the new passkey; blank is sent as null so the server falls back to the authenticator kind.
   */
  async getPasskeyRegistrationOptions(appId: string, friendlyName?: string): Promise<unknown> {
    const name = friendlyName?.trim();
    const { data } = await this.http.post<unknown>('api/webauthn/register/options', {
      AppId: appId,
      FriendlyName: name ? name : null,
    });
    return data;
  }

  /**
   * Whether passkeys are enabled for the app at all (an anonymous endpoint). Any failure answers
   * false, so a host can hide passkey UI rather than show a control that cannot work.
   */
  async isPasskeyEnabled(appId: string): Promise<boolean> {
    try {
      const { data } = await this.http.get<unknown>(`api/webauthn/enabled/${encodeURIComponent(appId)}`, {
        skipAuth: true,
      });
      if (data === true) return true;
      if (data && typeof data === 'object') {
        for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
          if (key.toLowerCase() === 'enabled' && typeof value === 'boolean') return value;
        }
      }
      return false;
    } catch {
      return false;
    }
  }

  /** The signed-in user's passkeys for this app. */
  async listPasskeys(appId: string): Promise<UserPasskey[]> {
    const { data } = await this.http.get<UserPasskey[]>(`api/webauthn/credentials?appId=${encodeURIComponent(appId)}`);
    return Array.isArray(data) ? data : [];
  }

  /** Renames one of the signed-in user's passkeys; resolves to the updated passkey. */
  async renamePasskey(passkeyId: string, friendlyName: string): Promise<UserPasskey | null> {
    const { data } = await this.http.patch<UserPasskey>(`api/webauthn/credentials/${encodeURIComponent(passkeyId)}`, {
      FriendlyName: friendlyName.trim(),
    });
    return data ?? null;
  }

  /** Removes one of the signed-in user's passkeys. */
  async deletePasskey(passkeyId: string): Promise<void> {
    await this.http.delete(`api/webauthn/credentials/${encodeURIComponent(passkeyId)}`);
  }

  async completePasskeyRegistration(appId: string, credential: unknown): Promise<void> {
    const cred = credential as Record<string, unknown>;
    const credResponse = cred.response as Record<string, unknown>;
    const request = {
      AppId: appId,
      Id: cred.id,
      RawId: cred.rawId,
      Type: cred.type,
      Response: {
        ClientDataJSON: credResponse.clientDataJSON,
        AttestationObject: credResponse.attestationObject,
        Transports: credResponse.transports ?? null,
      },
    };

    await this.http.post('api/webauthn/register', request);
  }

  // ---------------------------------------------------------------------------
  // Two-Factor Authentication
  // ---------------------------------------------------------------------------

  async sendTwoFactorCode(sessionId: string): Promise<TwoFactorSendCodeResponse> {
    try {
      const { data } = await this.http.post<TwoFactorSendCodeResponse>(
        'api/twofactor/send-code',
        { SessionId: sessionId } satisfies Record<string, string>,
        { skipAuth: true },
      );
      return data;
    } catch {
      return { success: false, errorMessage: 'Failed to send verification code' };
    }
  }

  async verifyTwoFactorCode(request: TwoFactorVerifyRequest): Promise<TwoFactorVerifyResponse> {
    try {
      const { data } = await this.http.post<TwoFactorVerifyResponse>('api/twofactor/verify', request, {
        skipAuth: true,
      });
      if (data.success && data.authResponse) {
        await this.storeAuthentication(data.authResponse);
        this.onAuthChanged?.(data.authResponse);
        this.events.emit('authChanged', data.authResponse);
      }
      return data;
    } catch {
      return { success: false, errorMessage: 'Verification failed' };
    }
  }

  async verifyTwoFactorRecoveryCode(
    sessionId: string,
    recoveryCode: string,
    ipAddress: string,
  ): Promise<TwoFactorVerifyResponse> {
    try {
      const { data } = await this.http.post<TwoFactorVerifyResponse>(
        'api/twofactor/recovery',
        { SessionId: sessionId, RecoveryCode: recoveryCode, IpAddress: ipAddress },
        { skipAuth: true },
      );
      if (data.success && data.authResponse) {
        await this.storeAuthentication(data.authResponse);
        this.onAuthChanged?.(data.authResponse);
        this.events.emit('authChanged', data.authResponse);
      }
      return data;
    } catch {
      return { success: false, errorMessage: 'Recovery code verification failed' };
    }
  }

  // ---------------------------------------------------------------------------
  // Internal Storage
  // ---------------------------------------------------------------------------

  private async storeAuthentication(response: AuthenticationResponse): Promise<void> {
    if (response.jwtToken) {
      await this.storage.setItem(STORAGE_KEYS.accessToken, response.jwtToken);
    }
    if (response.refreshToken) {
      await this.storage.setItem(STORAGE_KEYS.refreshToken, response.refreshToken);
    }
    await this.storage.setItem(STORAGE_KEYS.user, JSON.stringify(response));
  }

  private async clearAuthentication(): Promise<void> {
    await this.storage.removeItem(STORAGE_KEYS.accessToken);
    await this.storage.removeItem(STORAGE_KEYS.refreshToken);
    await this.storage.removeItem(STORAGE_KEYS.user);
  }

  /** Get the stored access token (used by SessionManager for initialization) */
  async getStoredAccessToken(): Promise<string | null> {
    return this.storage.getItem(STORAGE_KEYS.accessToken);
  }

  /** Get stored refresh token */
  async getStoredRefreshToken(): Promise<string | null> {
    return this.storage.getItem(STORAGE_KEYS.refreshToken);
  }

  /** Get stored user data */
  /**
   * Replaces the stored sign-in response without touching the tokens. Session restore reads the
   * user from here, so a change to the signed-in user that must survive a reload goes through it.
   */
  async updateStoredUser(user: AuthenticationResponse): Promise<void> {
    await this.storage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
  }

  async getStoredUser(): Promise<AuthenticationResponse | null> {
    const json = await this.storage.getItem(STORAGE_KEYS.user);
    if (!json) return null;
    try {
      return JSON.parse(json) as AuthenticationResponse;
    } catch {
      return null;
    }
  }

  // ---------------------------------------------------------------------------
  // Password Validation (client-side)
  // ---------------------------------------------------------------------------

  private checkPasswordRules(
    password: string,
    config: AuthenticationConfiguration,
  ): { isValid: boolean; errorMessage: string } {
    if (password.length < config.passwordMinimumLength) {
      return {
        isValid: false,
        errorMessage: `Password must be at least ${config.passwordMinimumLength} characters long.`,
      };
    }
    if (config.passwordRequireUppercase && !/[A-Z]/.test(password)) {
      return { isValid: false, errorMessage: 'Password must contain at least one uppercase letter (A-Z).' };
    }
    if (config.passwordRequireLowercase && !/[a-z]/.test(password)) {
      return { isValid: false, errorMessage: 'Password must contain at least one lowercase letter (a-z).' };
    }
    if (config.passwordRequireDigit && !/\d/.test(password)) {
      return { isValid: false, errorMessage: 'Password must contain at least one number (0-9).' };
    }
    if (config.passwordRequireSpecialChar && !/[^a-zA-Z0-9]/.test(password)) {
      return { isValid: false, errorMessage: 'Password must contain at least one special character (!@#$%^&*).' };
    }
    return { isValid: true, errorMessage: '' };
  }
}
