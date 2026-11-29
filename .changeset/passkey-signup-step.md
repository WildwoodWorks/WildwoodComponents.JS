---
"@wildwood/react-shared": minor
"@wildwood/react": minor
"@wildwood/react-native": minor
---

Offer a newly registered user an optional passkey before sign-in completes (port of
WildwoodComponents.Net #37).

- react-shared: `useAuthenticationLogic` gains `offerPasskeySetupOnSignup` (default `true`) and
  `canCreatePasskey` (default `false`), a `'passkeySetup'` view, `handlePasskeySetupChanged`,
  `finishPasskeySetup` and `passkeyAdded`. Registration marks the sign-in as a new signup; when it
  completes (after disclaimers and any required two-factor enrollment) the step is offered only if
  the device can create a passkey and passkeys are enabled for the app. Any failure while deciding
  reports `onAuthenticationSuccess` as before. New pure rule `shouldOfferPasskeySetup`.
