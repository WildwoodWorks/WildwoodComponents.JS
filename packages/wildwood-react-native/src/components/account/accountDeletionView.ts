// Pure decisions for the React Native AccountDeletionComponent, kept out of the component so they are
// testable without a renderer (the same split as passkeyManagementView).

import type { AccountDeletionResult, AccountDeletionStatus } from '@wildwood/core';

/** The word the user types to turn the delete button on. Same as the web component. */
export const ACCOUNT_DELETION_CONFIRM_WORD = 'DELETE';

/** Which body the screen shows. Mirrors the branches of the web and .NET components. */
export type AccountDeletionBody = 'loading' | 'erased' | 'scheduled' | 'pending' | 'disabled' | 'ready' | 'empty';

export function accountDeletionBody(state: {
  loaded: boolean;
  status: AccountDeletionStatus | null;
  result: AccountDeletionResult | null;
}): AccountDeletionBody {
  if (!state.loaded) return 'loading';
  const outcome = (state.result?.status ?? '').toLowerCase();
  if (outcome === 'completed') return 'erased';
  if (outcome === 'scheduled') return 'scheduled';
  if (!state.status) return 'empty';
  if (state.status.pending) return 'pending';
  if (!state.status.enabled) return 'disabled';
  return 'ready';
}

/** True when the confirmation the app asks for has been given and the guard word typed exactly. */
export function canSubmitDeletion(input: {
  loading: boolean;
  confirmation: AccountDeletionStatus['confirmation'];
  password: string;
  emailCode: string;
  typed: string;
}): boolean {
  if (input.loading || input.typed !== ACCOUNT_DELETION_CONFIRM_WORD) return false;
  if (input.confirmation === 'none') return true;
  if (input.confirmation === 'emailCode') return input.emailCode.trim().length > 0;
  return input.password.length > 0;
}

/** The sentence explaining when the deletion happens. */
export function gracePeriodText(gracePeriodDays: number): string {
  if (gracePeriodDays > 0) {
    return `Your account will be deleted ${gracePeriodDays} day${gracePeriodDays === 1 ? '' : 's'} after you confirm. You will be signed out, and you can cancel by signing in again before then.`;
  }
  return 'Your account will be deleted as soon as you confirm. This cannot be undone.';
}

/**
 * The web's `data-ww-account-deletion*` / `data-ww-account-export*` / `data-ww-pending-deletion*`
 * hooks as testIDs, the attribute's own name as the prefix (as the other native identifiers do).
 */
export const ACCOUNT_DELETION_TEST_IDS = {
  root: 'account-deletion',
  error: 'account-deletion-error',
  success: 'account-deletion-success',
  password: 'account-deletion-password',
  sendCode: 'account-deletion-send-code',
  code: 'account-deletion-code',
  typed: 'account-deletion-typed',
  submit: 'account-deletion-submit',
  cancel: 'account-deletion-cancel',
  reference: 'account-deletion-reference',
  exportButton: 'account-export-button',
  state: (body: AccountDeletionBody) => `account-deletion-state:${body}`,
  noticeDisabled: 'account-deletion-notice:disabled',
  banner: 'pending-deletion',
  bannerCancel: 'pending-deletion-cancel',
  bannerError: 'pending-deletion-error',
} as const;
