import { describe, it, expect } from 'vitest';
import type { AccountDeletionStatus } from '@wildwood/core';
import {
  accountDeletionBody,
  canSubmitDeletion,
  gracePeriodText,
  ACCOUNT_DELETION_TEST_IDS,
} from '../components/account/accountDeletionView';
import * as reactNative from '../index';

const status: AccountDeletionStatus = {
  enabled: true,
  gracePeriodDays: 7,
  exportEnabled: true,
  confirmation: 'password',
  pending: null,
};

describe('accountDeletionBody', () => {
  it('follows the web and .NET branches', () => {
    expect(accountDeletionBody({ loaded: false, status: null, result: null })).toBe('loading');
    expect(accountDeletionBody({ loaded: true, status, result: { requestId: 'r', status: 'Completed' } })).toBe(
      'erased',
    );
    expect(accountDeletionBody({ loaded: true, status, result: { requestId: 'r', status: 'Scheduled' } })).toBe(
      'scheduled',
    );
    expect(
      accountDeletionBody({
        loaded: true,
        status: { ...status, pending: { requestId: 'r', scheduledFor: '2026-12-26T00:00:00Z' } },
        result: null,
      }),
    ).toBe('pending');
    expect(accountDeletionBody({ loaded: true, status: { ...status, enabled: false }, result: null })).toBe('disabled');
    expect(accountDeletionBody({ loaded: true, status, result: null })).toBe('ready');
    expect(accountDeletionBody({ loaded: true, status: null, result: null })).toBe('empty');
  });

  it('keeps the form after an immediate erasure that is still processing', () => {
    expect(accountDeletionBody({ loaded: true, status, result: { requestId: 'r', status: 'Processing' } })).toBe(
      'ready',
    );
  });
});

describe('canSubmitDeletion', () => {
  const base = { loading: false, confirmation: 'password' as const, password: 'pw', emailCode: '', typed: 'DELETE' };

  it('needs the exact guard word', () => {
    expect(canSubmitDeletion(base)).toBe(true);
    expect(canSubmitDeletion({ ...base, typed: 'delete' })).toBe(false);
  });

  it('needs the confirmation the app asks for', () => {
    expect(canSubmitDeletion({ ...base, password: '' })).toBe(false);
    expect(canSubmitDeletion({ ...base, confirmation: 'emailCode', password: '', emailCode: '  ' })).toBe(false);
    expect(canSubmitDeletion({ ...base, confirmation: 'emailCode', password: '', emailCode: '123456' })).toBe(true);
    expect(canSubmitDeletion({ ...base, confirmation: 'none', password: '' })).toBe(true);
  });

  it('is off while a request runs', () => {
    expect(canSubmitDeletion({ ...base, loading: true })).toBe(false);
  });
});

describe('gracePeriodText', () => {
  it('explains a grace period and an immediate erasure', () => {
    expect(gracePeriodText(1)).toMatch(/1 day after/);
    expect(gracePeriodText(7)).toMatch(/7 days after/);
    expect(gracePeriodText(0)).toMatch(/as soon as you confirm/);
  });
});

describe('ACCOUNT_DELETION_TEST_IDS', () => {
  it('mirrors the web data-ww-* hooks', () => {
    expect(ACCOUNT_DELETION_TEST_IDS.submit).toBe('account-deletion-submit');
    expect(ACCOUNT_DELETION_TEST_IDS.exportButton).toBe('account-export-button');
    expect(ACCOUNT_DELETION_TEST_IDS.state('pending')).toBe('account-deletion-state:pending');
    expect(ACCOUNT_DELETION_TEST_IDS.bannerCancel).toBe('pending-deletion-cancel');
  });
});

describe('exports', () => {
  it('exports the component, banner and hook', () => {
    expect(reactNative.AccountDeletionComponent).toBeDefined();
    expect(reactNative.PendingDeletionBanner).toBeDefined();
    expect(reactNative.useAccountDeletion).toBeDefined();
  });
});
