---
"@wildwood/core": minor
"@wildwood/react-shared": minor
"@wildwood/react": minor
"@wildwood/react-native": minor
---

Account deletion and passkey sign-in, brought in line with WildwoodComponents.Net.

- The "once every 10 minutes" message now shows only when the data export is rate limited. Other
  account calls show the API's own message.
- The typed confirmation word ignores surrounding spaces.
- Test hooks use one set of names on every platform: `account-deletion-confirm` for the typed word,
  `erasure-reference` for the reference, and the state `disabled` when the app has deletion off.
- A passkey prompt that was cancelled or timed out now shows a note that says how to add a passkey.
  `useAuthenticationLogic` returns it as `passkeySignInUnfinished`.
- A passkey challenge is remembered for 12 minutes. The server keeps it for up to 11, so a slow
  prompt used to lose its session.
