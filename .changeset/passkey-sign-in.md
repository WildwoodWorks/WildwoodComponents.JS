---
"@wildwood/react-shared": minor
"@wildwood/react": minor
"@wildwood/react-native": minor
---

Sign in with a passkey from the login view. Users could add a passkey but had no way to sign in with one.

- react-shared: `useAuthenticationLogic` gains `showPasskeySignIn` (default `true`) and
  `authenticatePasskeyCredential` (the injected assertion ceremony), and returns
  `passkeySignInAvailable` and `handlePasskeySignIn`. The button is available when the host allows it,
  a ceremony exists, and `client.auth.isPasskeyEnabled` reports passkeys enabled for the app. Signing in
  gets options, runs the ceremony, verifies, then follows the same path as a password sign-in
  (two-factor, forced reset, disclaimers, required enrollment). A cancelled prompt reports no error. A
  provider named `Passkey` no longer appears in `providers`, so it never renders as an OAuth button. New
  exports: `PasskeyCredentialAuthenticator`, `shouldShowPasskeySignIn`, `isPasskeyCancellation`,
  `isPasskeyProvider`.
- react: `AuthenticationComponent` renders "Sign in with Passkey" (`data-ww-passkey-signin`) above the
  social providers. New props `showPasskeySignIn` (default `true`) and `authenticatePasskeyCredential`;
  the built-in ceremony is `navigator.credentials.get` through the new `getPasskeyAssertion` helper.
- react-native: `AuthenticationComponent` renders "Sign in with Passkey" (`testID="passkey-sign-in"`)
  when the host supplies `authenticatePasskeyCredential` (React Native has no built-in WebAuthn) and
  passkeys are enabled for the app. New props `showPasskeySignIn` (default `true`) and
  `authenticatePasskeyCredential`.
