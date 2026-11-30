---
"@wildwood/react-shared": minor
"@wildwood/react": minor
---

Offer a newly registered user an optional passkey before sign-in completes (port of
WildwoodComponents.Net #37).

- react-shared: `useAuthenticationLogic` gains `offerPasskeySetupOnSignup` (default `true`) and
  `canCreatePasskey` (default `false`), a `'passkeySetup'` view, `handlePasskeySetupChanged`,
  `finishPasskeySetup` and `passkeyAdded`. Registration marks the sign-in as a new signup; when it
  completes (after disclaimers and any required two-factor enrollment) the step is offered only if
  the device can create a passkey and passkeys are enabled for the app. Any failure while deciding
  reports `onAuthenticationSuccess` as before. New pure rule `shouldOfferPasskeySetup`.
- react: `AuthenticationComponent` renders the step (`data-ww-passkey-onboarding="offer"`, an embedded
  `PasskeyManagementComponent`, a `data-ww-passkey-onboarding-action="skip|continue"` button). New props
  `offerPasskeySetupOnSignup` (default `true`) and `createPasskeyCredential`; offered when the browser
  supports WebAuthn or a ceremony is supplied.
- react-native: no change. Its `AuthenticationComponent` has no registration form (sign-up goes through
  `TokenRegistrationComponent`), so there is no in-component sign-up for the step to follow.
