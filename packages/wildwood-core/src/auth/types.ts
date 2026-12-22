// Auth types - ported from WildwoodComponents.Blazor/Models/ComponentModels.cs
// and WildwoodComponents.Shared/Models/WildwoodAuthModels.cs

import type { AttributionPayload } from '../attribution/types.js';
import type { PendingDeletion } from '../account/types.js';

export interface LoginRequest {
  username: string;
  email?: string;
  password?: string;
  providerName?: string;
  providerToken?: string;
  appId?: string;
  rememberMe?: boolean;
  captchaResponse?: string;
  licenseToken?: string;
  platform?: string;
  deviceInfo?: string;
  trustedDeviceToken?: string;
  appVersion?: string;
}

export interface RegistrationRequest {
  email: string;
  username?: string;
  firstName: string;
  lastName: string;
  password?: string;
  confirmPassword?: string;
  providerName?: string;
  providerToken?: string;
  appId: string;
  platform?: string;
  deviceInfo?: string;
  phoneNumber?: string;
  captchaResponse?: string;
  licenseToken?: string;
  registrationToken?: string;
  /**
   * Campaign Attribution payload. Filled from the client's AttributionService when omitted; pass
   * `null` to send none.
   */
  attribution?: AttributionPayload | null;
}

/** Collected registration form data (not yet submitted to API). Used by deferred registration flows. */
export interface RegistrationFormData {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
  registrationToken?: string;
  useToken: boolean;
}

export interface AuthenticationResponse {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  jwtToken: string;
  refreshToken: string;
  requiresTwoFactor: boolean;
  /**
   * The app requires two-factor authentication and this user has not set it up yet. The token that
   * came with this response is restricted (claim `tfa_enroll_pending`): the API refuses everything
   * except two-factor enrollment, auth (refresh/sign-out) and disclaimer acceptance until the user
   * enrolls and the session is refreshed. See `SessionManager.completeTwoFactorEnrollment`.
   */
  requiresTwoFactorEnrollment?: boolean;
  /**
   * Set while the user's account is scheduled for deletion (they signed in during the grace
   * period). Show it, with a way to keep the account (client.account.cancelDeletion()).
   */
  pendingDeletion?: PendingDeletion | null;
  requiresPasswordReset: boolean;
  roles: string[];
  companyId?: string;
  permissions: string[];
  twoFactorSessionId?: string;
  availableTwoFactorMethods?: TwoFactorMethodInfo[];
  defaultTwoFactorMethod?: string;
  twoFactorSessionExpiresIn?: number;
  requiresDisclaimerAcceptance: boolean;
  pendingDisclaimers?: PendingDisclaimerModel[];
}

export interface TwoFactorMethodInfo {
  providerType: string;
  name: string;
  icon: string;
  maskedDestination?: string;
}

export interface TwoFactorVerifyRequest {
  sessionId: string;
  code: string;
  providerType: string;
  rememberDevice?: boolean;
  deviceFingerprint?: string;
  deviceName?: string;
}

export interface TwoFactorVerifyResponse {
  success: boolean;
  errorMessage?: string;
  authResponse?: AuthenticationResponse;
  trustedDeviceToken?: string;
}

export interface TwoFactorSendCodeRequest {
  sessionId: string;
}

export interface TwoFactorSendCodeResponse {
  success: boolean;
  maskedDestination?: string;
  expiresInSeconds?: number;
  errorMessage?: string;
}

/**
 * A passkey registered to the signed-in user (`api/webauthn/credentials`). Mirrors the backend
 * UserPasskeyDto and .NET `WildwoodComponents.Shared.Models.UserPasskey`.
 */
export interface UserPasskey {
  id: string;
  friendlyName?: string | null;
  deviceInfo?: string | null;
  isPlatformAuthenticator: boolean;
  isActive: boolean;
  lastUsedAt?: string | null;
  usageCount: number;
  createdAt: string;
}

export interface AuthProvider {
  name: string;
  /** The provider's name as shown to users (e.g. "Microsoft"). Not a full button label. */
  displayName: string;
  icon: string;
  isEnabled: boolean;
  /**
   * Optional full button label override (e.g. "Sign in with Google"). When empty,
   * components render their own label from {@link displayName}.
   */
  buttonText?: string;
  clientId?: string;
  redirectUri?: string;
}

export interface AuthProviderDetails {
  id: string;
  providerName: string;
  displayName: string;
  icon: string;
  isEnabled: boolean;
  displayOrder: number;
  buttonText?: string;
  buttonColor?: string;
  clientId?: string;
  redirectUri?: string;
  authUrl?: string;
  tokenUrl?: string;
  scope?: string;
}

export interface AppComponentAuthProvidersResponse {
  id: string;
  appId: string;
  isEnabled: boolean;
  defaultProvider: string;
  allowLocalAuth: boolean;
  requireEmailVerification: boolean;
  allowTokenRegistration: boolean;
  allowOpenRegistration: boolean;
  allowPasswordReset: boolean;
  passwordMinimumLength: number;
  passwordRequireDigit: boolean;
  passwordRequireLowercase: boolean;
  passwordRequireUppercase: boolean;
  passwordRequireSpecialChar: boolean;
  passwordHistoryLimit: number;
  passwordExpiryDays: number;
  authProviders: AuthProviderDetails[];
}

export interface AuthenticationConfiguration {
  isEnabled: boolean;
  defaultProvider: string;
  allowLocalAuth: boolean;
  requireEmailVerification: boolean;
  allowPasswordReset: boolean;
  showDetailedErrors: boolean;
  allowTokenRegistration: boolean;
  allowOpenRegistration: boolean;
  defaultPricingModelId?: string;
  defaultPricingModelName?: string;
  requireEmailVerificationForOpenRegistration: boolean;
  hasEmailConfiguration: boolean;
  registrationRateLimitPerHour: number;
  registrationRateLimitPerDay: number;
  registrationRateLimitPerIpPerHour: number;
  passwordMinimumLength: number;
  passwordRequireDigit: boolean;
  passwordRequireLowercase: boolean;
  passwordRequireUppercase: boolean;
  passwordRequireSpecialChar: boolean;
  passwordHistoryLimit: number;
  passwordExpiryDays: number;
}

export interface CaptchaConfiguration {
  isEnabled: boolean;
  providerType: string;
  siteKey?: string;
  minimumScore: number;
  requireForLogin: boolean;
  requireForRegistration: boolean;
  requireForPasswordReset: boolean;
}

export interface ForgotPasswordRequest {
  email: string;
  appId: string;
}

export interface ResetPasswordRequest {
  resetToken?: string;
  newPassword: string;
  confirmPassword: string;
  appId: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

// Re-export disclaimer model used in auth response
export interface ValidateRegistrationRequest {
  username?: string;
  email: string;
  password: string;
  token?: string;
  appId: string;
}

export interface ValidateRegistrationResponse {
  usernameAvailable: boolean;
  emailAvailable: boolean;
  passwordValid: boolean;
  passwordErrors: string[];
}

/**
 * Result of open (no-token) registration via api/userregistration/register.
 * Mirrors the backend RegistrationResponseDto — no tokens are returned;
 * authenticate with login() afterwards.
 */
export interface OpenRegistrationResult {
  success: boolean;
  message: string;
  userId?: string;
  companyClientId?: string;
  errorCode?: string;
  requiresStripeSetup?: boolean;
  requiresPaymentSetup?: boolean;
}

/**
 * A plan a registration token gives an app: the tier (and add-ons / extra features) its registrants
 * are subscribed to when they register with the token.
 */
export interface RegistrationTokenAppGrant {
  appId: string;
  appName?: string;
  appTierId: string;
  appTierName?: string;
  appTierPricingId?: string;
  pricingName?: string;
  addOnIds: string[];
  addOnNames?: string[];
  featureCodes: string[];
  featureNames?: string[];
}

/** What a registration token grants, from the server's detailed token validation. */
export interface RegistrationTokenDetails {
  isValid: boolean;
  errorMessage?: string;
  /** Per-app plans the token carries. Empty when the token only grants app access. */
  appGrants: RegistrationTokenAppGrant[];
}

export interface PendingDisclaimerModel {
  disclaimerId: string;
  versionId: string;
  title: string;
  disclaimerType: string;
  versionNumber: number;
  content: string;
  contentFormat: string;
  isRequired: boolean;
  previouslyAcceptedVersion?: number;
  changeNotes?: string;
  isAccepted?: boolean;
}
