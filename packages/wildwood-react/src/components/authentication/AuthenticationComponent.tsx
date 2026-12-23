// AuthenticationComponent - ported from WildwoodComponents.Blazor AuthenticationComponent
// Multi-view auth: login, registration, 2FA, password reset, forgot password, disclaimers,
// required two-factor enrollment, and the optional passkey offered to a new user after sign-up

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  openOAuthPopup,
  isPopupSupported,
  sanitizeHtml,
  type AuthenticationResponse,
  type PendingDisclaimerModel,
} from '@wildwood/core';
import {
  useAuthenticationLogic,
  resolveRegistrationAccess,
  PASSKEY_SIGN_IN_UNFINISHED_NOTE,
} from '@wildwood/react-shared';
import type { PasskeyCredentialAuthenticator, PasskeyCredentialCreator } from '@wildwood/react-shared';
import { TwoFactorSettingsComponent } from '../twofactor/TwoFactorSettingsComponent.js';
import { PasskeyManagementComponent } from '../security/PasskeyManagementComponent.js';
import { getPasskeyAssertion, isWebAuthnSupported } from '../security/webauthn.js';

/**
 * ButtonText is the full label; DisplayName is just the provider's name. Some
 * existing configs store the full label in DisplayName — don't double the prefix.
 * Mirrors Blazor AuthenticationComponent.GetProviderButtonLabel.
 */
function getProviderButtonLabel(provider: { buttonText?: string; displayName: string }): string {
  if (provider.buttonText?.trim()) return provider.buttonText;
  if (provider.displayName.toLowerCase().startsWith('sign in')) return provider.displayName;
  return `Sign in with ${provider.displayName}`;
}

/**
 * Flat monochrome eye / eye-slash, inheriting the button's color. Mirrors the
 * Blazor component's fa-eye / fa-eye-slash toggle (an emoji glyph renders in
 * full color and sits off the text baseline).
 */
function PasswordToggleIcon({ visible }: { visible: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {visible ? (
        <>
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
          <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
          <line x1="1" y1="1" x2="23" y2="23" />
        </>
      ) : (
        <>
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

export interface AuthenticationComponentProps {
  appId?: string;
  title?: string;
  showPasswordField?: boolean;
  showDetailedErrors?: boolean;
  onAuthenticationSuccess?: (response: AuthenticationResponse) => void;
  onAuthenticationError?: (error: string) => void;
  /**
   * The app requires two-factor and this user has none. When supplied, the host takes over and the
   * built-in enrollment view is not shown; the session stays restricted until the user enrolls.
   */
  onTwoFactorEnrollmentRequired?: (response: AuthenticationResponse) => void;
  className?: string;
  /**
   * Overrides the server configuration's registration gate. `false` hides the sign-up link and
   * makes the registration view unreachable even when the app allows open or token registration.
   * `true` shows it even when the configuration denies registration. Omit for config-driven
   * behaviour (the default).
   */
  allowRegistration?: boolean;
  /**
   * Replaces the footer sign-up action. When supplied, the "Sign up" button calls this instead of
   * switching to the component's own registration view — for apps whose signup lives elsewhere,
   * such as a plan-first wizard on its own route. The button is still gated by `allowRegistration`
   * and the server configuration, so `false` hides it regardless of this handler.
   */
  onRegisterClick?: () => void;
  /**
   * Offer a newly registered user the chance to add a passkey before sign-in completes. Only shown
   * when passkeys are enabled for the app and the browser supports them (or `createPasskeyCredential`
   * is supplied); the user can always skip. Defaults to `true`; set `false` to report
   * `onAuthenticationSuccess` straight after registration. Same contract as .NET's
   * `OfferPasskeySetupOnSignup`.
   */
  offerPasskeySetupOnSignup?: boolean;
  /**
   * Replaces the built-in WebAuthn creation ceremony used by the post-sign-up passkey step (passed to
   * the embedded `PasskeyManagementComponent`).
   */
  createPasskeyCredential?: PasskeyCredentialCreator;
  /**
   * Show "Sign in with Passkey" on the login view. It appears only when passkeys are enabled for
   * the app and the browser supports WebAuthn (or `authenticatePasskeyCredential` is supplied).
   * Defaults to `true`.
   */
  showPasskeySignIn?: boolean;
  /**
   * Replaces the built-in WebAuthn assertion ceremony (`navigator.credentials.get`) used by passkey
   * sign-in. Reject with an error named `NotAllowedError` when the user cancels.
   */
  authenticatePasskeyCredential?: PasskeyCredentialAuthenticator;
}

export function AuthenticationComponent({
  appId,
  title,
  showPasswordField = true,
  showDetailedErrors = true,
  onAuthenticationSuccess,
  onAuthenticationError,
  onTwoFactorEnrollmentRequired,
  className,
  allowRegistration: allowRegistrationProp,
  onRegisterClick,
  offerPasskeySetupOnSignup = true,
  createPasskeyCredential,
  showPasskeySignIn = true,
  authenticatePasskeyCredential,
}: AuthenticationComponentProps) {
  // The passkey step is only worth offering where the embedded manager can actually add one.
  const webAuthnSupported = isWebAuthnSupported();
  const canCreatePasskey = !!createPasskeyCredential || webAuthnSupported;
  // Passkey sign-in: the host's ceremony, else the browser's; none means no button.
  const passkeyAuthenticator = authenticatePasskeyCredential ?? (webAuthnSupported ? getPasskeyAssertion : undefined);

  const {
    // State
    view: hookView,
    setView,
    isLoading,
    setIsLoading,
    errorMessage,
    setErrorMessage,
    successMessage,

    // Config
    authConfig,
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
    allowRegistration: configAllowsRegistration,
    allowPasswordReset,

    // Client
    client,
  } = useAuthenticationLogic({
    appId,
    title,
    showPasswordField,
    showDetailedErrors,
    platform: 'web',
    deviceInfo: typeof navigator !== 'undefined' ? navigator.userAgent : 'Web Browser',
    deviceName: 'Web Browser',
    onAuthenticationSuccess,
    onAuthenticationError,
    onTwoFactorEnrollmentRequired,
    offerPasskeySetupOnSignup,
    canCreatePasskey,
    showPasskeySignIn,
    authenticatePasskeyCredential: passkeyAuthenticator,
  });

  // The prop overrides the server config in both directions; when registration is off the register
  // view collapses back to login, so it stays unreachable however it was entered.
  const { showRegistration, view } = resolveRegistrationAccess(
    allowRegistrationProp,
    configAllowsRegistration,
    hookView,
  );

  const [expandedDisclaimer, setExpandedDisclaimer] = useState<PendingDisclaimerModel | null>(null);

  useEffect(() => {
    if (!expandedDisclaimer) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpandedDisclaimer(null);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [expandedDisclaimer]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <div className={`ww-authentication-component ${className ?? ''}`}>
      <div className="ww-auth-card">
        {/* Header */}
        <div className="ww-auth-header">
          <h2 className="ww-auth-title">{resolveTitle()}</h2>
          {errorMessage && <div className="ww-alert ww-alert-danger">{errorMessage}</div>}
          {successMessage && <div className="ww-alert ww-alert-success">{successMessage}</div>}
        </div>

        <div className="ww-auth-body">
          {/* Loading overlay */}
          {isLoading && (
            <div className="ww-loading-overlay">
              <div className="ww-spinner ww-auth-spinner" />
              <span className="ww-loading-message">Processing...</span>
            </div>
          )}

          {/* ============================================================ */}
          {/* LOGIN VIEW                                                    */}
          {/* ============================================================ */}
          {view === 'login' && (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                handleLogin();
              }}
            >
              <div className="ww-form-group">
                <label htmlFor="ww-username">Username</label>
                <input
                  id="ww-username"
                  type="text"
                  className="ww-form-control"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoComplete="username"
                  disabled={isLoading}
                />
              </div>

              {showPasswordField && (
                <div className="ww-form-group">
                  <label htmlFor="ww-password">Password</label>
                  <div className="ww-password-input-container">
                    <input
                      id="ww-password"
                      type={showPassword ? 'text' : 'password'}
                      className="ww-form-control"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      className="ww-password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                      tabIndex={-1}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      <PasswordToggleIcon visible={showPassword} />
                    </button>
                  </div>
                </div>
              )}

              <div className="ww-form-group ww-form-check">
                <input
                  type="checkbox"
                  id="ww-remember"
                  className="ww-form-check-input"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <label className="ww-form-check-label" htmlFor="ww-remember">
                  Remember me
                </label>
              </div>

              <div className="ww-form-group">
                <button type="submit" className="ww-btn ww-btn-primary ww-btn-block" disabled={isLoading}>
                  {isLoading ? 'Signing in...' : 'Sign In'}
                </button>
              </div>

              {/* Passkey and social/OAuth providers */}
              {(passkeySignInAvailable || providers.length > 0) && (
                <div className="ww-social-auth-providers">
                  <div className="ww-auth-divider">
                    <span>or</span>
                  </div>
                  {/* Passkey first, as .NET Blazor renders it */}
                  {passkeySignInAvailable && (
                    <button
                      type="button"
                      className="ww-social-btn ww-passkey-btn"
                      data-ww-passkey-signin=""
                      disabled={isLoading}
                      onClick={() => {
                        void handlePasskeySignIn();
                      }}
                    >
                      Sign in with Passkey
                    </button>
                  )}
                  {passkeySignInAvailable && passkeySignInUnfinished && (
                    <p className="ww-text-muted" role="status" data-ww-passkey-note="unfinished">
                      {PASSKEY_SIGN_IN_UNFINISHED_NOTE}
                    </p>
                  )}
                  {providers.map((provider) => (
                    <button
                      key={provider.name}
                      type="button"
                      className="ww-social-btn"
                      disabled={isLoading}
                      onClick={async () => {
                        clearMessages();
                        setIsLoading(true);
                        try {
                          const authUrl = await client.auth.getProviderAuthorizationUrl(provider.name, appId ?? '');
                          if (!authUrl) {
                            setErrorMessage(`Unable to get authorization URL for ${provider.displayName}.`);
                            return;
                          }
                          if (!isPopupSupported()) {
                            // Fallback to redirect if popups are blocked
                            window.location.href = authUrl;
                            return;
                          }
                          const result = await openOAuthPopup(authUrl);
                          if (result.success && result.response) {
                            const authResponse = result.response as AuthenticationResponse;
                            // A response that still owes a second factor carries no tokens; it goes
                            // through processAuthResponse too, which shows the code step.
                            if (authResponse.jwtToken || authResponse.requiresTwoFactor) {
                              // The popup handed back a session directly, so auth.login() never ran to queue
                              // the campaign-attribution claim. Queue it before processAuthResponse: two-factor,
                              // a forced reset or pending disclaimers can defer the session, and the claim goes
                              // out only once the session is signed in.
                              client.auth.queueAttributionClaim(appId ?? '');
                              await processAuthResponse(authResponse);
                            } else {
                              // Provider returned a token/code, complete via login
                              const tokenOrCode =
                                typeof result.response === 'string'
                                  ? result.response
                                  : (((result.response as Record<string, unknown>).token as string) ??
                                    ((result.response as Record<string, unknown>).code as string) ??
                                    '');
                              if (tokenOrCode) {
                                const response = await client.auth.loginWithProvider(
                                  provider.name,
                                  tokenOrCode,
                                  appId ?? '',
                                );
                                await processAuthResponse(response);
                              }
                            }
                          } else if (result.error) {
                            setErrorMessage(result.error);
                          }
                        } catch (err) {
                          handleError(err);
                        } finally {
                          setIsLoading(false);
                        }
                      }}
                    >
                      {provider.icon && <i className={provider.icon} />}
                      {getProviderButtonLabel(provider)}
                    </button>
                  ))}
                </div>
              )}
            </form>
          )}

          {/* ============================================================ */}
          {/* REGISTRATION VIEW                                             */}
          {/* ============================================================ */}
          {view === 'register' && (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                handleRegister();
              }}
              className="ww-register-section"
            >
              <div className="ww-form-row">
                <div className="ww-form-group">
                  <label htmlFor="ww-reg-first">First Name</label>
                  <input
                    id="ww-reg-first"
                    type="text"
                    className="ww-form-control"
                    value={regFirstName}
                    onChange={(e) => setRegFirstName(e.target.value)}
                    required
                    maxLength={50}
                    disabled={isLoading}
                  />
                </div>
                <div className="ww-form-group">
                  <label htmlFor="ww-reg-last">Last Name</label>
                  <input
                    id="ww-reg-last"
                    type="text"
                    className="ww-form-control"
                    value={regLastName}
                    onChange={(e) => setRegLastName(e.target.value)}
                    required
                    maxLength={50}
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="ww-form-group">
                <label htmlFor="ww-reg-email">Email Address</label>
                <input
                  id="ww-reg-email"
                  type="email"
                  className="ww-form-control"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  required
                  autoComplete="email"
                  disabled={isLoading}
                />
              </div>

              <div className="ww-form-group">
                <label htmlFor="ww-reg-username">Username</label>
                <input
                  id="ww-reg-username"
                  type="text"
                  className="ww-form-control"
                  value={regUsername}
                  onChange={(e) => setRegUsername(e.target.value)}
                  placeholder="Leave blank to use email"
                  autoComplete="username"
                  maxLength={50}
                  disabled={isLoading}
                />
              </div>

              <div className="ww-form-group">
                <label htmlFor="ww-reg-password">Password</label>
                <div className="ww-password-input-container">
                  <input
                    id="ww-reg-password"
                    type={showRegPassword ? 'text' : 'password'}
                    className="ww-form-control"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    className="ww-password-toggle"
                    onClick={() => setShowRegPassword(!showRegPassword)}
                    tabIndex={-1}
                    aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                  >
                    <PasswordToggleIcon visible={showRegPassword} />
                  </button>
                </div>
              </div>

              <div className="ww-form-group">
                <label htmlFor="ww-reg-confirm">Confirm Password</label>
                <input
                  id="ww-reg-confirm"
                  type={showRegPassword ? 'text' : 'password'}
                  className="ww-form-control"
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  disabled={isLoading}
                />
              </div>

              <div className="ww-form-group">
                <button type="submit" className="ww-btn ww-btn-primary ww-btn-block" disabled={isLoading}>
                  {isLoading ? 'Creating Account...' : 'Create Account'}
                </button>
              </div>
            </form>
          )}

          {/* ============================================================ */}
          {/* TWO-FACTOR VIEW                                               */}
          {/* ============================================================ */}
          {view === 'twoFactor' && (
            <div className="ww-two-factor-section">
              <div className="ww-section-header">
                <div className="ww-section-icon ww-icon-shield" />
                <h3>Verify Your Identity</h3>
                <p className="ww-text-muted">
                  {selectedTwoFactorMethod.toLowerCase().includes('email')
                    ? "We've sent a verification code to your email address."
                    : 'Enter the 6-digit code from your authenticator app.'}
                </p>
              </div>

              {/* Method selector */}
              {twoFactorMethods.length > 1 && (
                <div className="ww-two-factor-methods">
                  {twoFactorMethods.map((method) => (
                    <button
                      key={method.providerType}
                      type="button"
                      className={`ww-btn ww-btn-outline ${selectedTwoFactorMethod === method.providerType ? 'ww-active' : ''}`}
                      onClick={() => {
                        setSelectedTwoFactorMethod(method.providerType);
                        setShowRecoveryInput(false);
                      }}
                    >
                      {method.icon && <i className={method.icon} />}
                      {method.name}
                    </button>
                  ))}
                </div>
              )}

              {!showRecoveryInput ? (
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    handleTwoFactorSubmit();
                  }}
                >
                  <div className="ww-form-group">
                    <label htmlFor="ww-2fa-code">Verification Code</label>
                    <input
                      id="ww-2fa-code"
                      type="text"
                      className="ww-form-control ww-verification-code-input"
                      value={twoFactorCode}
                      onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      maxLength={6}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="000000"
                      required
                      disabled={isLoading}
                    />
                  </div>

                  <div className="ww-form-group ww-form-check">
                    <input
                      type="checkbox"
                      id="ww-remember-device"
                      className="ww-form-check-input"
                      checked={rememberDevice}
                      onChange={(e) => setRememberDevice(e.target.checked)}
                    />
                    <label className="ww-form-check-label" htmlFor="ww-remember-device">
                      Trust this device for 30 days
                    </label>
                  </div>

                  <div className="ww-form-group">
                    <button type="submit" className="ww-btn ww-btn-primary ww-btn-block" disabled={isLoading}>
                      {isLoading ? 'Verifying...' : 'Verify'}
                    </button>
                  </div>

                  {selectedTwoFactorMethod.toLowerCase().includes('email') && (
                    <div className="ww-resend-code-section">
                      <button type="button" className="ww-btn-link" onClick={handleResendCode} disabled={isLoading}>
                        Resend code
                      </button>
                    </div>
                  )}
                </form>
              ) : (
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    handleRecoverySubmit();
                  }}
                >
                  <div className="ww-form-group">
                    <label htmlFor="ww-recovery-code">Recovery Code</label>
                    <input
                      id="ww-recovery-code"
                      type="text"
                      className="ww-form-control ww-recovery-code-input"
                      value={recoveryCode}
                      onChange={(e) => setRecoveryCode(e.target.value)}
                      maxLength={14}
                      placeholder="XXXX-XXXX-XXXX"
                      required
                      disabled={isLoading}
                    />
                  </div>

                  <div className="ww-form-group">
                    <button type="submit" className="ww-btn ww-btn-primary ww-btn-block" disabled={isLoading}>
                      {isLoading ? 'Verifying...' : 'Verify Recovery Code'}
                    </button>
                  </div>
                </form>
              )}

              <div className="ww-auth-footer">
                <button type="button" className="ww-btn-link" onClick={() => setShowRecoveryInput(!showRecoveryInput)}>
                  {showRecoveryInput ? 'Use verification code' : 'Use a recovery code instead'}
                </button>
                <button
                  type="button"
                  className="ww-btn-link"
                  onClick={() => {
                    clearMessages();
                    setView('login');
                    setTwoFactorCode('');
                    setRecoveryCode('');
                  }}
                >
                  Back to Sign In
                </button>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* PASSWORD RESET VIEW (forced)                                  */}
          {/* ============================================================ */}
          {view === 'passwordReset' && (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                handlePasswordReset();
              }}
              className="ww-password-reset-section"
            >
              <div className="ww-section-header">
                <div className="ww-section-icon ww-icon-key" />
                <h3>Password Reset Required</h3>
                <p className="ww-text-muted">
                  You logged in with a temporary password. Please create a new password to continue.
                </p>
              </div>

              <div className="ww-form-group">
                <label htmlFor="ww-new-password">New Password</label>
                <div className="ww-password-input-container">
                  <input
                    id="ww-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    className="ww-form-control"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    className="ww-password-toggle"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    tabIndex={-1}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  >
                    <PasswordToggleIcon visible={showNewPassword} />
                  </button>
                </div>
              </div>

              <div className="ww-form-group">
                <label htmlFor="ww-confirm-password">Confirm New Password</label>
                <div className="ww-password-input-container">
                  <input
                    id="ww-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    className="ww-form-control"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    className="ww-password-toggle"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    tabIndex={-1}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    <PasswordToggleIcon visible={showConfirmPassword} />
                  </button>
                </div>
              </div>

              {authConfig && (
                <div className="ww-password-requirements">
                  <small className="ww-text-muted">{client.auth.getPasswordRequirementsText(authConfig)}</small>
                </div>
              )}

              <div className="ww-form-group">
                <button type="submit" className="ww-btn ww-btn-primary ww-btn-block" disabled={isLoading}>
                  {isLoading ? 'Updating...' : 'Set New Password'}
                </button>
              </div>
            </form>
          )}

          {/* ============================================================ */}
          {/* FORGOT PASSWORD VIEW                                          */}
          {/* ============================================================ */}
          {view === 'forgotPassword' && (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                handleForgotPasswordSubmit();
              }}
              className="ww-forgot-password-section"
            >
              <div className="ww-section-header">
                <div className="ww-section-icon ww-icon-envelope" />
                <h3>Reset Your Password</h3>
                <p className="ww-text-muted">Enter your email address and we'll send you a temporary password.</p>
              </div>

              <div className="ww-form-group">
                <label htmlFor="ww-forgot-email">Email Address</label>
                <input
                  id="ww-forgot-email"
                  type="email"
                  className="ww-form-control"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  required
                  autoComplete="email"
                  disabled={isLoading}
                />
              </div>

              <div className="ww-form-group">
                <button type="submit" className="ww-btn ww-btn-primary ww-btn-block" disabled={isLoading}>
                  {isLoading ? 'Sending...' : 'Send Reset Email'}
                </button>
              </div>

              <div className="ww-auth-footer">
                <button
                  type="button"
                  className="ww-btn-link"
                  onClick={() => {
                    clearMessages();
                    setView('login');
                  }}
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {/* ============================================================ */}
          {/* REQUIRED TWO-FACTOR ENROLLMENT VIEW                           */}
          {/* ============================================================ */}
          {view === 'twoFactorEnrollment' && (
            <div className="ww-twofactor-enrollment-required" data-ww-2fa-notice="enrollment-required">
              <p className="ww-text-muted">
                This app requires two-factor authentication. Add a method below to finish signing in.
              </p>
              <TwoFactorSettingsComponent
                onStatusChange={(enabled) => {
                  if (enabled) void handleTwoFactorEnrollmentComplete();
                }}
              />
              <div className="ww-form-group">
                <button
                  type="button"
                  className="ww-btn ww-btn-primary ww-btn-block"
                  disabled={isLoading}
                  onClick={() => void handleTwoFactorEnrollmentComplete()}
                >
                  {isLoading ? 'Checking...' : 'Continue'}
                </button>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* PASSKEY SETUP AFTER SIGN-UP (optional, before sign-in ends)   */}
          {/* ============================================================ */}
          {view === 'passkeySetup' && (
            <div className="ww-passkey-onboarding-section" data-ww-passkey-onboarding="offer">
              <div className="ww-passkey-onboarding-intro">
                <h3>Sign in faster next time</h3>
                <p className="ww-text-muted">
                  Add a passkey to sign in with your fingerprint, face or device PIN instead of a password. You can also
                  do this later.
                </p>
              </div>
              <PasskeyManagementComponent
                appId={appId}
                createCredential={createPasskeyCredential}
                onPasskeysChanged={handlePasskeySetupChanged}
              />
              <div className="ww-form-group ww-passkey-onboarding-actions">
                <button
                  type="button"
                  className={`ww-btn ${passkeyAdded ? 'ww-btn-primary' : 'ww-btn-outline'} ww-btn-block`}
                  data-ww-passkey-onboarding-action={passkeyAdded ? 'continue' : 'skip'}
                  onClick={finishPasskeySetup}
                >
                  {passkeyAdded ? 'Continue' : 'Skip for now'}
                </button>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* DISCLAIMERS VIEW                                             */}
          {/* ============================================================ */}
          {view === 'disclaimers' && pendingAuth?.pendingDisclaimers && (
            <div className="ww-disclaimers-section">
              <p className="ww-text-muted">Please review and accept the following before continuing.</p>
              {pendingAuth.pendingDisclaimers.map((d) => (
                <div key={d.disclaimerId} className="ww-disclaimer-item">
                  <div className="ww-disclaimer-header">
                    <h4>{d.title}</h4>
                    {d.versionNumber != null && <span className="ww-badge">v{d.versionNumber}</span>}
                  </div>
                  {d.previouslyAcceptedVersion != null && (
                    <p className="ww-text-muted ww-disclaimer-update-notice">
                      Updated from v{d.previouslyAcceptedVersion} — please review the changes.
                    </p>
                  )}
                  {d.changeNotes && (
                    <div className="ww-disclaimer-change-notes">
                      <strong>What changed:</strong> {d.changeNotes}
                    </div>
                  )}
                  <div
                    className="ww-disclaimer-content"
                    dangerouslySetInnerHTML={
                      d.contentFormat === 'html' ? { __html: sanitizeHtml(d.content) } : undefined
                    }
                  >
                    {d.contentFormat !== 'html' ? d.content : undefined}
                  </div>
                  <button type="button" className="ww-disclaimer-expand-btn" onClick={() => setExpandedDisclaimer(d)}>
                    Read Full Document
                  </button>
                </div>
              ))}
              <div className="ww-form-group">
                <button
                  type="button"
                  className="ww-btn ww-btn-primary ww-btn-block"
                  disabled={isLoading}
                  onClick={handleAcceptDisclaimers}
                >
                  {isLoading
                    ? 'Accepting...'
                    : `Accept${pendingAuth.pendingDisclaimers.length > 1 ? ` All (${pendingAuth.pendingDisclaimers.length})` : ''} & Continue`}
                </button>
              </div>

              {expandedDisclaimer && (
                <div className="ww-disclaimer-modal-overlay" onClick={() => setExpandedDisclaimer(null)}>
                  <div className="ww-disclaimer-modal" onClick={(e) => e.stopPropagation()}>
                    <div className="ww-disclaimer-modal-header">
                      <h3>{expandedDisclaimer.title}</h3>
                      <button
                        type="button"
                        className="ww-disclaimer-modal-close"
                        onClick={() => setExpandedDisclaimer(null)}
                      >
                        &times;
                      </button>
                    </div>
                    <div className="ww-disclaimer-modal-body">
                      <div className="ww-disclaimer-modal-meta">
                        {expandedDisclaimer.versionNumber != null && (
                          <span className="ww-badge">v{expandedDisclaimer.versionNumber}</span>
                        )}
                        {expandedDisclaimer.disclaimerType && <span>{expandedDisclaimer.disclaimerType}</span>}
                        {expandedDisclaimer.previouslyAcceptedVersion != null && (
                          <span>Previously accepted: v{expandedDisclaimer.previouslyAcceptedVersion}</span>
                        )}
                      </div>
                      {expandedDisclaimer.changeNotes && (
                        <div className="ww-disclaimer-change-notes ww-disclaimer-modal-change-notes">
                          <strong>What changed:</strong> {expandedDisclaimer.changeNotes}
                        </div>
                      )}
                      <div
                        dangerouslySetInnerHTML={
                          expandedDisclaimer.contentFormat === 'html'
                            ? { __html: sanitizeHtml(expandedDisclaimer.content) }
                            : undefined
                        }
                      >
                        {expandedDisclaimer.contentFormat !== 'html' ? expandedDisclaimer.content : undefined}
                      </div>
                    </div>
                    <div className="ww-disclaimer-modal-footer">
                      <button
                        type="button"
                        className="ww-btn ww-btn-primary"
                        onClick={() => setExpandedDisclaimer(null)}
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ============================================================ */}
        {/* FOOTER                                                        */}
        {/* ============================================================ */}
        {(view === 'login' || view === 'register') && (
          <div className="ww-auth-footer">
            {view === 'login' && (
              <>
                {showRegistration && (
                  <p>
                    Don't have an account?{' '}
                    {/* onRegisterClick hands sign-up to the host app; without it the button falls
                        back to this component's own register view. */}
                    <button type="button" className="ww-btn-link" onClick={onRegisterClick ?? toggleMode}>
                      Sign up
                    </button>
                  </p>
                )}
                {allowPasswordReset && (
                  <p>
                    <button
                      type="button"
                      className="ww-btn-link"
                      onClick={() => {
                        clearMessages();
                        setView('forgotPassword');
                      }}
                    >
                      Forgot your password?
                    </button>
                  </p>
                )}
              </>
            )}
            {view === 'register' && (
              <p>
                Already have an account?{' '}
                <button type="button" className="ww-btn-link" onClick={toggleMode}>
                  Sign in
                </button>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
