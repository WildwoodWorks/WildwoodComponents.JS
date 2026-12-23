/**
 * Passkey sign-in on the login view: the rule for showing the "Sign in with Passkey" button, the
 * injected assertion ceremony, and how a cancelled prompt is recognised. Kept pure so the rule can
 * be pinned without a renderer. Counterpart of .NET Blazor's `HandlePasskeyLogin`.
 */

/**
 * Runs the passkey assertion ceremony for the options `client.auth.getPasskeyAuthenticationOptions`
 * returned, and resolves to the assertion `client.auth.verifyPasskeyAuthentication` accepts (the
 * WebAuthn credential JSON shape, binary fields base64url-encoded). On the web this is
 * `navigator.credentials.get`; on React Native the host injects one backed by its passkey module.
 * A user who cancels the prompt rejects with an error named `NotAllowedError` or `AbortError`, which
 * the sign-in treats as a cancel: no error, only `PASSKEY_SIGN_IN_UNFINISHED_NOTE`.
 */
export type PasskeyCredentialAuthenticator = (options: unknown) => Promise<unknown>;

/** Shown on the login view after a passkey prompt ended without a sign-in. Same words as .NET Blazor. */
export const PASSKEY_SIGN_IN_UNFINISHED_NOTE =
  'Passkey sign-in did not finish. If this device has no passkey yet, sign in another way, then add one from your account settings.';

export interface PasskeySignInInput {
  /** The component's `showPasskeySignIn` prop. */
  showPasskeySignIn: boolean;
  /**
   * This device can run the assertion ceremony: on the web, WebAuthn is available (or the host
   * supplied a ceremony); on React Native and Swift, the host injected one.
   */
  canAuthenticateWithPasskey: boolean;
  /** The server reports passkeys enabled for the app (`client.auth.isPasskeyEnabled`). */
  appPasskeyEnabled: boolean;
}

/** The button shows only when every condition holds. */
export function shouldShowPasskeySignIn(input: PasskeySignInInput): boolean {
  return input.showPasskeySignIn && input.canAuthenticateWithPasskey && input.appPasskeyEnabled;
}

/**
 * The user dismissed the passkey prompt (or it timed out), rather than the sign-in failing.
 * WebAuthn reports both as a `DOMException` named `NotAllowedError`; an aborted request is
 * `AbortError`. Injected ceremonies are asked to use the same names.
 */
export function isPasskeyCancellation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const name = (error as { name?: unknown }).name;
  return name === 'NotAllowedError' || name === 'AbortError';
}

/**
 * The server lists passkeys as a provider named `Passkey`. It is not an OAuth provider, so it must
 * never render as a social sign-in button: the login view's passkey button covers it.
 */
export function isPasskeyProvider(provider: { name?: string | null }): boolean {
  return (provider.name ?? '').toLowerCase() === 'passkey';
}
