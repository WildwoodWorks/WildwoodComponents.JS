---
"@wildwood/core": minor
"@wildwood/react-shared": minor
"@wildwood/react": minor
"@wildwood/react-native": minor
"@wildwood/node": minor
---

Account deletion and data export (GDPR Articles 15, 17 and 20), the JS side of the platform feature
already in WildwoodAPI and WildwoodComponents.Net.

- core: `client.account` with `getDeletionStatus()`, `sendDeletionCode()`, `requestDeletion()`,
  `cancelDeletion()` and `exportData()`; `pendingDeletion` on auth responses; a
  `skipRefreshReplay` request option, used by `requestDeletion` because the API answers a wrong
  confirmation with 401 and a replay would count it twice toward the lockout.
- react-shared: `useAccountDeletion`, the headless hook both UI packages use.
- react: `AccountDeletionComponent`, `PendingDeletionBanner`, `downloadAccountExport`.
- react-native: `AccountDeletionComponent` (the export goes to the share sheet unless the host
  passes `onExport`) and `PendingDeletionBanner`.
- node: `verifyErasureWebhook`, `signErasureWebhook` and `createErasureWebhookMiddleware`, so a
  Node backend can receive the signed `user.erased` event and erase its own data for that user.