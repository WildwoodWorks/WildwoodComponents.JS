'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import type {
  AuthenticationResponse,
  LoginRequest,
  RegistrationRequest,
  AuthProvider,
  AuthenticationConfiguration,
  CaptchaConfiguration,
  TwoFactorMethodInfo,
  WildwoodClient,
} from '@wildwood/core';
import { useWildwood } from './useWildwood.js';
import { shouldOfferPasskeySetup } from '../authentication/passkeySignupStep.js';
import { isPasskeyCancellation, isPasskeyProvider, shouldShowPasskeySignIn } from '../authentication/passkeySignIn.js';
import type { PasskeyCredentialAuthenticator } from '../authentication/passkeySignIn.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type AuthView =
  | 'login'
  | 'register'
  | 'twoFactor'
  | 'passwordReset'
  | 'forgotPassword'
  | 'disclaimers'
  /** Signed in, but the app requires two-factor and the user has none: set it up before continuing. */
  | 'twoFactorEnrollment'
  /** A newly registered user is offered an optional passkey before sign-in completes. */
  | 'passkeySetup';

export interface UseAuthenticationLogicOptions {
  appId?: string;
  title?: string;
  showPasswordField?: boolean;
  showDetailedErrors?: boolean;
  platform: string; // 'web' or Platform.OS
  deviceInfo: string; // navigator.userAgent or `${Platform.OS} ${Platform.Version}`
  deviceName?: string; // 'Web Browser' or `${Platform.OS} Device`
  onAuthenticationSuccess?: (response: AuthenticationResponse) => void;
  onAuthenticationError?: (error: string) => void;
  /**
   * The app requires two-factor and this user has none, so the session is restricted to enrollment.
   * When supplied, the host takes over (e.g. routes to its own security page) and the built-in
   * enrollment view is NOT shown; the session stays restricted until the user enrolls and
   * `client.session.completeTwoFactorEnrollment()` lifts it. Same contract as .NET's
   * `OnTwoFactorEnrollmentRequired`.
   */
  onTwoFactorEnrollmentRequired?: (response: AuthenticationResponse) => void;
  /**
   * Offer a newly registered user the chance to add a passkey before sign-in completes (the
   * 'passkeySetup' view). Only offered when `canCreatePasskey` is true and passkeys are enabled for
   * the app; the user can always skip. Defaults to `true`; set `false` to report
   * `onAuthenticationSuccess` straight after registration. Same contract as .NET's
   * `OfferPasskeySetupOnSignup`.
   */
  offerPasskeySetupOnSignup?: boolean;
  /**
   * This device can create a passkey. The UI package decides: on the web, WebAuthn is available or
   * the host supplied a creation ceremony; on React Native, the host injected one. Defaults to
   * `false`, which never offers the passkey step.
   */
  canCreatePasskey?: boolean;
  /**
   * Show the "Sign in with Passkey" button on the login view. It appears only when
   * `authenticatePasskeyCredential` is supplied and the server reports passkeys enabled for the app.
   * Defaults to `true`.
   */
  showPasskeySignIn?: boolean;
  /**
   * The passkey assertion ceremony. The UI package decides: on the web, WebAuthn's
   * `navigator.credentials.get` (or the host's own); on React Native, the host injects one. Without
   * one, passkey sign-in is never offered.
   */
  authenticatePasskeyCredential?: PasskeyCredentialAuthenticator;
}

export interface UseAuthenticationLogicReturn {
  // State
  view: AuthView;
  setView: (view: AuthView) => void;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  errorMessage: string;
  setErrorMessage: (msg: string) => void;
  successMessage: string;
  setSuccessMessage: (msg: string) => void;

  // Config
  authConfig: AuthenticationConfiguration | null;
  captchaConfig: CaptchaConfiguration | null;
  providers: AuthProvider[];

  // Login form
  username: string;
  setUsername: (val: string) => void;
  password: string;
  setPassword: (val: string) => void;
  showPassword: boolean;
  setShowPassword: (val: boolean) => void;
  rememberMe: boolean;
  setRememberMe: (val: boolean) => void;

  // Registration form
  regFirstName: string;
  setRegFirstName: (val: string) => void;
  regLastName: string;
  setRegLastName: (val: string) => void;
  regUsername: string;
  setRegUsername: (val: string) => void;
  regEmail: string;
  setRegEmail: (val: string) => void;
  regPassword: string;
  setRegPassword: (val: string) => void;
  regConfirmPassword: string;
  setRegConfirmPassword: (val: string) => void;
  showRegPassword: boolean;
  setShowRegPassword: (val: boolean) => void;

  // 2FA
  twoFactorSessionId: string;
  twoFactorMethods: TwoFactorMethodInfo[];
  selectedTwoFactorMethod: string;
  setSelectedTwoFactorMethod: (val: string) => void;
  twoFactorCode: string;
  setTwoFactorCode: (val: string) => void;
  showRecoveryInput: boolean;
  setShowRecoveryInput: (val: boolean) => void;
  recoveryCode: string;
  setRecoveryCode: (val: string) => void;
  rememberDevice: boolean;
  setRememberDevice: (val: boolean) => void;

  // Password reset
  newPassword: string;
  setNewPassword: (val: string) => void;
  confirmPassword: string;
  setConfirmPassword: (val: string) => void;
  showNewPassword: boolean;
  setShowNewPassword: (val: boolean) => void;
  showConfirmPassword: boolean;
  setShowConfirmPassword: (val: boolean) => void;

  // Forgot password
  forgotEmail: string;
  setForgotEmail: (val: string) => void;

  // Pending auth
  pendingAuth: AuthenticationResponse | null;

  // Handlers
  clearMessages: () => void;
  handleError: (err: unknown) => void;
  completeAuth: (response: AuthenticationResponse) => Promise<void>;
  processAuthResponse: (response: AuthenticationResponse) => Promise<void>;
  handleLogin: () => Promise<void>;
  handleRegister: () => Promise<void>;
  handleTwoFactorSubmit: () => Promise<void>;
  handleRecoverySubmit: () => Promise<void>;
  handleResendCode: () => Promise<void>;
  handlePasswordReset: () => Promise<void>;
  handleForgotPasswordSubmit: () => Promise<void>;
  handleAcceptDisclaimers: () => Promise<void>;
  /**
   * Call once the user has enrolled a two-factor method on the 'twoFactorEnrollment' view (for
   * example from TwoFactorSettingsComponent's onStatusChange). Refreshes the restricted session and,
   * when the restriction is lifted, completes sign-in.
   */
  handleTwoFactorEnrollmentComplete: () => Promise<void>;
  /** On the 'passkeySetup' view: a passkey was added, renamed or removed (wire to `onPasskeysChanged`). */
  handlePasskeySetupChanged: () => void;
  /**
   * On the 'passkeySetup' view: skip or continue. Leaves the step and reports
   * `onAuthenticationSuccess` with the held sign-in response, once.
   */
  finishPasskeySetup: () => void;
  /** A passkey changed during the 'passkeySetup' view: show "Continue" rather than "Skip for now". */
  passkeyAdded: boolean;
  /**
   * The login view shows "Sign in with Passkey": the host allows it, a ceremony is available, and
   * the server reports passkeys enabled for the app. False until that check answers, and on any
   * failure.
   */
  passkeySignInAvailable: boolean;
  /**
   * Signs in with a passkey: asks the server for options, runs the ceremony, verifies the
   * assertion, then follows the same path as a password sign-in (two-factor, forced reset,
   * disclaimers, required enrollment). A cancelled or timed-out prompt reports no error; it sets
   * `passkeySignInUnfinished`.
   */
  handlePasskeySignIn: () => Promise<void>;
  /**
   * The last passkey prompt ended without a sign-in (cancelled or timed out). A device with no
   * passkey for the site is offered only phones and security keys, so the login view then says how
   * to add one. Cleared by the next action.
   */
  passkeySignInUnfinished: boolean;
  toggleMode: () => void;
  resolveTitle: () => string;

  // Computed
  allowRegistration: boolean;
  allowPasswordReset: boolean;

  // Client (for OAuth handling in React web)
  client: WildwoodClient;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useAuthenticationLogic(options: UseAuthenticationLogicOptions): UseAuthenticationLogicReturn {
  const {
    appId,
    title,
    showPasswordField = true,
    showDetailedErrors = true,
    platform,
    deviceInfo,
    deviceName,
    onAuthenticationSuccess,
    onAuthenticationError,
    onTwoFactorEnrollmentRequired,
    offerPasskeySetupOnSignup = true,
    canCreatePasskey = false,
    showPasskeySignIn = true,
    authenticatePasskeyCredential,
  } = options;

  const client = useWildwood();

  // View state
  const [view, setViewInternal] = useState<AuthView>('login');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Config
  const [authConfig, setAuthConfig] = useState<AuthenticationConfiguration | null>(null);
  const [captchaConfig, setCaptchaConfig] = useState<CaptchaConfiguration | null>(null);
  const [providers, setProviders] = useState<AuthProvider[]>([]);

  // Login form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  // Registration form
  const [regFirstName, setRegFirstName] = useState('');
  const [regLastName, setRegLastName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // 2FA
  const [twoFactorSessionId, setTwoFactorSessionId] = useState('');
  const [twoFactorMethods, setTwoFactorMethods] = useState<TwoFactorMethodInfo[]>([]);
  const [selectedTwoFactorMethod, setSelectedTwoFactorMethod] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [showRecoveryInput, setShowRecoveryInput] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [rememberDevice, setRememberDevice] = useState(false);

  // Password reset
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Forgot password
  const [forgotEmail, setForgotEmail] = useState('');

  // Pending auth response (stored between views)
  const [pendingAuth, setPendingAuth] = useState<AuthenticationResponse | null>(null);

  // Passkey setup after sign-up. The new-signup mark is set by the registration path and consumed
  // (one-shot) when sign-in completes; `userId` is the account the registration signed in as, so a
  // completing sign-in for a different user is not treated as a signup. The held response is a ref
  // so a double Skip/Continue cannot report success twice.
  const newSignupRef = useRef<{ userId: string | null } | null>(null);
  const passkeySetupResponseRef = useRef<AuthenticationResponse | null>(null);
  const [passkeyAdded, setPasskeyAdded] = useState(false);

  // Wrapped setView that resets 2FA/pending state when navigating back to login
  const setView = useCallback((nextView: AuthView) => {
    if (nextView !== 'passkeySetup') {
      passkeySetupResponseRef.current = null;
    }
    if (nextView === 'login' || nextView === 'register') {
      setTwoFactorSessionId('');
      setTwoFactorCode('');
      setTwoFactorMethods([]);
      setSelectedTwoFactorMethod('');
      setShowRecoveryInput(false);
      setRecoveryCode('');
      setRememberDevice(false);
      setNewPassword('');
      setConfirmPassword('');
      setPendingAuth(null);
    }
    setViewInternal(nextView);
  }, []);

  // ---------------------------------------------------------------------------
  // Load configuration on mount
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!appId) return;
    const load = async () => {
      const [ac, cc, prov] = await Promise.all([
        client.auth.getAuthenticationConfiguration(appId).catch(() => null),
        client.auth.getCaptchaConfiguration(appId).catch(() => null),
        client.auth.getAvailableProviders(appId).catch(() => [] as AuthProvider[]),
      ]);
      setAuthConfig(ac);
      setCaptchaConfig(cc);
      // Passkeys are signed in with the login view's own button, never as an OAuth redirect.
      setProviders(prov.filter((p) => !isPasskeyProvider(p)));
    };
    load();
  }, [appId, client]);

  // Passkey sign-in: offered only when the server says passkeys are enabled for the app. The
  // passkey manager falls back to the client's appId, so this does too.
  const [passkeySignInAvailable, setPasskeySignInAvailable] = useState(false);
  const [passkeySignInUnfinished, setPasskeySignInUnfinished] = useState(false);
  const canAuthenticateWithPasskey = !!authenticatePasskeyCredential;
  const passkeySignInAppId = appId ?? client.config.appId;
  useEffect(() => {
    if (!showPasskeySignIn || !canAuthenticateWithPasskey || !passkeySignInAppId) {
      setPasskeySignInAvailable(false);
      return;
    }
    let current = true;
    client.auth
      .isPasskeyEnabled(passkeySignInAppId)
      .catch(() => false)
      .then((appPasskeyEnabled) => {
        if (!current) return;
        setPasskeySignInAvailable(
          shouldShowPasskeySignIn({ showPasskeySignIn, canAuthenticateWithPasskey, appPasskeyEnabled }),
        );
      });
    return () => {
      current = false;
    };
  }, [client, passkeySignInAppId, showPasskeySignIn, canAuthenticateWithPasskey]);

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  const clearMessages = useCallback(() => {
    setErrorMessage('');
    setSuccessMessage('');
    setPasskeySignInUnfinished(false);
  }, []);

  const handleError = useCallback(
    (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      const displayMsg = showDetailedErrors ? msg : 'Authentication failed. Please try again.';
      setErrorMessage(displayMsg);
      onAuthenticationError?.(msg);
    },
    [showDetailedErrors, onAuthenticationError],
  );

  // ---------------------------------------------------------------------------
  // Complete auth flow (called after all checks pass)
  // ---------------------------------------------------------------------------
  // Sign-in is complete and unrestricted. A newly registered user may be offered a passkey first;
  // the 'passkeySetup' view reports success itself (finishPasskeySetup) when they skip or continue.
  // Any failure to decide eligibility reports success, so sign-in is never blocked.
  const succeedOrOfferPasskey = useCallback(
    async (response: AuthenticationResponse) => {
      const mark = newSignupRef.current;
      newSignupRef.current = null;

      let isNewSignup = mark !== null;
      if (isNewSignup && mark?.userId && response.userId && mark.userId !== response.userId) {
        isNewSignup = false;
      }

      // The embedded passkey manager falls back to the client's appId, so the offer does too.
      const passkeyAppId = appId ?? client.config.appId;
      if (!isNewSignup || !offerPasskeySetupOnSignup || !canCreatePasskey || !passkeyAppId || !response.jwtToken) {
        onAuthenticationSuccess?.(response);
        return;
      }

      let appPasskeyEnabled = false;
      try {
        appPasskeyEnabled = await client.auth.isPasskeyEnabled(passkeyAppId);
      } catch {
        appPasskeyEnabled = false;
      }

      if (
        !shouldOfferPasskeySetup({
          isNewSignup,
          offerPasskeySetup: offerPasskeySetupOnSignup,
          canCreatePasskey,
          appPasskeyEnabled,
        })
      ) {
        onAuthenticationSuccess?.(response);
        return;
      }

      passkeySetupResponseRef.current = response;
      setPasskeyAdded(false);
      setViewInternal('passkeySetup');
    },
    [client, appId, offerPasskeySetupOnSignup, canCreatePasskey, onAuthenticationSuccess],
  );

  // Signed in. If the app requires two-factor and the user has none, the session is restricted to
  // enrollment: hold them on the enrollment view instead of reporting success. Enrollment comes
  // before the passkey offer, because a restricted token cannot reach the passkey API.
  const finishSignIn = useCallback(
    async (response: AuthenticationResponse) => {
      if (response.requiresTwoFactorEnrollment || client.session.isTwoFactorEnrollmentPending) {
        if (onTwoFactorEnrollmentRequired) {
          // The host takes the flow from here and never returns it to this component, so a
          // pending new-signup mark must not linger into a later, unrelated sign-in.
          newSignupRef.current = null;
          onTwoFactorEnrollmentRequired(response);
          return;
        }
        setPendingAuth(response);
        setViewInternal('twoFactorEnrollment');
        return;
      }
      await succeedOrOfferPasskey(response);
    },
    [client, onTwoFactorEnrollmentRequired, succeedOrOfferPasskey],
  );

  const completeAuth = useCallback(
    async (response: AuthenticationResponse) => {
      await client.session.login(response);
      await finishSignIn(response);
    },
    [client, finishSignIn],
  );

  // ---------------------------------------------------------------------------
  // Process auth response, checking for 2FA / password reset / disclaimers
  // ---------------------------------------------------------------------------
  const processAuthResponse = useCallback(
    async (response: AuthenticationResponse) => {
      if (response.requiresTwoFactor) {
        setPendingAuth(response);
        setTwoFactorSessionId(response.twoFactorSessionId ?? '');
        setTwoFactorMethods(response.availableTwoFactorMethods ?? []);
        setSelectedTwoFactorMethod(response.defaultTwoFactorMethod ?? '');
        setViewInternal('twoFactor');
        return;
      }

      if (response.requiresPasswordReset) {
        setPendingAuth(response);
        setViewInternal('passwordReset');
        return;
      }

      if (response.requiresDisclaimerAcceptance && response.pendingDisclaimers?.length) {
        setPendingAuth(response);
        setViewInternal('disclaimers');
        return;
      }

      await completeAuth(response);
    },
    [completeAuth],
  );

  // ---------------------------------------------------------------------------
  // Login
  // ---------------------------------------------------------------------------
  const handleLogin = useCallback(async () => {
    clearMessages();
    setIsLoading(true);

    try {
      const request: LoginRequest = {
        username,
        email: username,
        password,
        appId,
        rememberMe,
        platform,
        deviceInfo,
      };

      const response = await client.auth.login(request);
      await processAuthResponse(response);
    } catch (err) {
      handleError(err);
    } finally {
      setIsLoading(false);
    }
  }, [
    username,
    password,
    appId,
    rememberMe,
    platform,
    deviceInfo,
    client,
    processAuthResponse,
    clearMessages,
    handleError,
  ]);

  // ---------------------------------------------------------------------------
  // Passkey sign-in
  // ---------------------------------------------------------------------------
  const handlePasskeySignIn = useCallback(async () => {
    clearMessages();
    if (!authenticatePasskeyCredential || !passkeySignInAppId) return;
    // An existing account signing in: never the post-sign-up passkey offer.
    newSignupRef.current = null;
    setIsLoading(true);

    try {
      const options = await client.auth.getPasskeyAuthenticationOptions(passkeySignInAppId);
      const credential = await authenticatePasskeyCredential(options);
      const response = await client.auth.verifyPasskeyAuthentication(passkeySignInAppId, credential);
      await processAuthResponse(response);
    } catch (err) {
      // The user dismissed the prompt (or it timed out): nothing failed, so a note and no error.
      if (isPasskeyCancellation(err)) {
        setPasskeySignInUnfinished(true);
      } else {
        handleError(err);
      }
    } finally {
      setIsLoading(false);
    }
  }, [authenticatePasskeyCredential, passkeySignInAppId, client, processAuthResponse, clearMessages, handleError]);

  // ---------------------------------------------------------------------------
  // Registration
  // ---------------------------------------------------------------------------
  const handleRegister = useCallback(async () => {
    clearMessages();

    if (regPassword !== regConfirmPassword) {
      setErrorMessage('Passwords do not match');
      return;
    }

    setIsLoading(true);
    try {
      const request: RegistrationRequest = {
        firstName: regFirstName,
        lastName: regLastName,
        email: regEmail,
        username: regUsername || regEmail,
        password: regPassword,
        appId: appId ?? '',
        platform,
        deviceInfo,
      };

      const response = await client.auth.register(request);
      // A new account: completing sign-in may offer the passkey step (after disclaimers and any
      // required two-factor enrollment, both of which finish sign-in later).
      // Only a registration that signed in (returned a token) counts, as .NET's auto-login path.
      newSignupRef.current = response.jwtToken ? { userId: response.userId || null } : null;
      await processAuthResponse(response);
    } catch (err) {
      handleError(err);
    } finally {
      setIsLoading(false);
    }
  }, [
    regFirstName,
    regLastName,
    regEmail,
    regUsername,
    regPassword,
    regConfirmPassword,
    appId,
    platform,
    deviceInfo,
    client,
    processAuthResponse,
    clearMessages,
    handleError,
  ]);

  // ---------------------------------------------------------------------------
  // Two-Factor
  // ---------------------------------------------------------------------------
  const handleTwoFactorSubmit = useCallback(async () => {
    clearMessages();
    setIsLoading(true);

    try {
      const result = await client.auth.verifyTwoFactorCode({
        sessionId: twoFactorSessionId,
        code: twoFactorCode,
        providerType: selectedTwoFactorMethod,
        rememberDevice,
        deviceFingerprint: deviceInfo,
        deviceName: deviceName ?? `${platform} Device`,
      });

      if (result.success && result.authResponse) {
        await processAuthResponse(result.authResponse);
      } else {
        setErrorMessage(result.errorMessage ?? 'Verification failed');
      }
    } catch (err) {
      handleError(err);
    } finally {
      setIsLoading(false);
    }
  }, [
    twoFactorSessionId,
    twoFactorCode,
    selectedTwoFactorMethod,
    rememberDevice,
    deviceInfo,
    deviceName,
    platform,
    client,
    processAuthResponse,
    clearMessages,
    handleError,
  ]);

  const handleRecoverySubmit = useCallback(async () => {
    clearMessages();
    setIsLoading(true);

    try {
      const result = await client.auth.verifyTwoFactorRecoveryCode(twoFactorSessionId, recoveryCode, '');

      if (result.success && result.authResponse) {
        await processAuthResponse(result.authResponse);
      } else {
        setErrorMessage(result.errorMessage ?? 'Recovery code verification failed');
      }
    } catch (err) {
      handleError(err);
    } finally {
      setIsLoading(false);
    }
  }, [twoFactorSessionId, recoveryCode, client, processAuthResponse, clearMessages, handleError]);

  const handleResendCode = useCallback(async () => {
    clearMessages();
    setIsLoading(true);
    try {
      const result = await client.auth.sendTwoFactorCode(twoFactorSessionId);
      if (result.success) {
        setSuccessMessage(`Code sent to ${result.maskedDestination ?? 'your device'}`);
      } else {
        setErrorMessage(result.errorMessage ?? 'Failed to resend code');
      }
    } catch (err) {
      handleError(err);
    } finally {
      setIsLoading(false);
    }
  }, [twoFactorSessionId, client, clearMessages, handleError]);

  // ---------------------------------------------------------------------------
  // Password Reset (forced after login)
  // ---------------------------------------------------------------------------
  const handlePasswordReset = useCallback(async () => {
    clearMessages();

    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match');
      return;
    }

    setIsLoading(true);
    try {
      await client.auth.resetPassword(newPassword, confirmPassword, appId ?? '');
      setSuccessMessage('Password updated successfully');

      if (pendingAuth) {
        const response = await client.auth.login({
          username: pendingAuth.email,
          email: pendingAuth.email,
          password: newPassword,
          appId,
          platform,
          deviceInfo,
        });
        await processAuthResponse(response);
      }
    } catch (err) {
      handleError(err);
    } finally {
      setIsLoading(false);
    }
  }, [
    newPassword,
    confirmPassword,
    appId,
    platform,
    deviceInfo,
    pendingAuth,
    client,
    processAuthResponse,
    clearMessages,
    handleError,
  ]);

  // ---------------------------------------------------------------------------
  // Forgot Password
  // ---------------------------------------------------------------------------
  const handleForgotPasswordSubmit = useCallback(async () => {
    clearMessages();
    setIsLoading(true);

    try {
      await client.auth.requestPasswordReset(forgotEmail, appId ?? '');
      setSuccessMessage('If an account exists with that email, a temporary password has been sent.');
    } catch (err) {
      handleError(err);
    } finally {
      setIsLoading(false);
    }
  }, [forgotEmail, appId, client, clearMessages, handleError]);

  // ---------------------------------------------------------------------------
  // Disclaimers
  // ---------------------------------------------------------------------------
  const handleAcceptDisclaimers = useCallback(async () => {
    if (!pendingAuth?.pendingDisclaimers) return;
    clearMessages();
    setIsLoading(true);
    try {
      // Store JWT first so the acceptance API call is authenticated.
      // The API returns tokens with pending disclaimers — we need them
      // stored before calling the accept endpoint which requires [Authorize].
      await client.session.login(pendingAuth);

      await client.disclaimer.acceptAllDisclaimers(
        pendingAuth.pendingDisclaimers.map((d) => ({
          disclaimerId: d.disclaimerId,
          versionId: d.versionId,
        })),
        appId,
      );

      // Session already stored above; finish (or move on to required two-factor setup)
      await finishSignIn(pendingAuth);
    } catch (err) {
      handleError(err);
    } finally {
      setIsLoading(false);
    }
  }, [pendingAuth, client, appId, finishSignIn, clearMessages, handleError]);

  // ---------------------------------------------------------------------------
  // Required two-factor enrollment
  // ---------------------------------------------------------------------------
  const handleTwoFactorEnrollmentComplete = useCallback(async () => {
    clearMessages();
    setIsLoading(true);
    try {
      const lifted = await client.session.completeTwoFactorEnrollment();
      if (!lifted) {
        setErrorMessage('Two-factor authentication is not set up yet. Add a method to continue.');
        return;
      }
      const user = client.session.user ?? pendingAuth;
      setPendingAuth(null);
      // A new account may be offered a passkey now that the token is unrestricted.
      if (user) await succeedOrOfferPasskey(user);
    } catch (err) {
      handleError(err);
    } finally {
      setIsLoading(false);
    }
  }, [client, pendingAuth, succeedOrOfferPasskey, clearMessages, handleError]);

  // ---------------------------------------------------------------------------
  // Passkey setup after sign-up
  // ---------------------------------------------------------------------------
  const handlePasskeySetupChanged = useCallback(() => {
    setPasskeyAdded(true);
  }, []);

  const finishPasskeySetup = useCallback(() => {
    const response = passkeySetupResponseRef.current;
    if (!response) return;
    passkeySetupResponseRef.current = null;
    setPasskeyAdded(false);
    setView('login');
    onAuthenticationSuccess?.(response);
  }, [setView, onAuthenticationSuccess]);

  // ---------------------------------------------------------------------------
  // View helpers
  // ---------------------------------------------------------------------------
  const toggleMode = useCallback(() => {
    clearMessages();
    // Clear form fields when switching views
    setPassword('');
    setShowPassword(false);
    setRegPassword('');
    setRegConfirmPassword('');
    setShowRegPassword(false);
    // Reset 2FA state
    setTwoFactorSessionId('');
    setTwoFactorCode('');
    setTwoFactorMethods([]);
    setSelectedTwoFactorMethod('');
    setShowRecoveryInput(false);
    setRecoveryCode('');
    setPendingAuth(null);
    setView(view === 'login' ? 'register' : 'login');
  }, [view, clearMessages]);

  const resolveTitle = useCallback(() => {
    if (title) return title;
    switch (view) {
      case 'login':
        return 'Sign In';
      case 'register':
        return 'Create Account';
      case 'twoFactor':
        return 'Two-Factor Authentication';
      case 'passwordReset':
        return 'Reset Password';
      case 'forgotPassword':
        return 'Forgot Password';
      case 'disclaimers':
        return 'Accept Disclaimers';
      case 'twoFactorEnrollment':
        return 'Set Up Two-Factor Authentication';
      case 'passkeySetup':
        return 'Add a Passkey';
      default:
        return 'Sign In';
    }
  }, [title, view]);

  // Computed
  const allowRegistration = authConfig ? authConfig.allowOpenRegistration || authConfig.allowTokenRegistration : true;

  const allowPasswordReset = authConfig?.allowPasswordReset ?? true;

  // ---------------------------------------------------------------------------
  // Return
  // ---------------------------------------------------------------------------
  return {
    // State
    view,
    setView,
    isLoading,
    setIsLoading,
    errorMessage,
    setErrorMessage,
    successMessage,
    setSuccessMessage,

    // Config
    authConfig,
    captchaConfig,
    providers,

    // Login form
    username,
    setUsername,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    rememberMe,
    setRememberMe,

    // Registration form
    regFirstName,
    setRegFirstName,
    regLastName,
    setRegLastName,
    regUsername,
    setRegUsername,
    regEmail,
    setRegEmail,
    regPassword,
    setRegPassword,
    regConfirmPassword,
    setRegConfirmPassword,
    showRegPassword,
    setShowRegPassword,

    // 2FA
    twoFactorSessionId,
    twoFactorMethods,
    selectedTwoFactorMethod,
    setSelectedTwoFactorMethod,
    twoFactorCode,
    setTwoFactorCode,
    showRecoveryInput,
    setShowRecoveryInput,
    recoveryCode,
    setRecoveryCode,
    rememberDevice,
    setRememberDevice,

    // Password reset
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    showNewPassword,
    setShowNewPassword,
    showConfirmPassword,
    setShowConfirmPassword,

    // Forgot password
    forgotEmail,
    setForgotEmail,

    // Pending auth
    pendingAuth,

    // Handlers
    clearMessages,
    handleError,
    completeAuth,
    processAuthResponse,
    handleLogin,
    handleRegister,
    handleTwoFactorSubmit,
    handleRecoverySubmit,
    handleResendCode,
    handlePasswordReset,
    handleForgotPasswordSubmit,
    handleAcceptDisclaimers,
    handleTwoFactorEnrollmentComplete,
    handlePasskeySetupChanged,
    finishPasskeySetup,
    passkeyAdded,
    passkeySignInAvailable,
    passkeySignInUnfinished,
    handlePasskeySignIn,
    toggleMode,
    resolveTitle,

    // Computed
    allowRegistration,
    allowPasswordReset,

    // Client
    client,
  };
}
