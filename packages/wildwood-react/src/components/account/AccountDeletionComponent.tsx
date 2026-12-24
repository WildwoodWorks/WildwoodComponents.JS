'use client';

import { useState } from 'react';
import { useAccountDeletion, formatDeletionDate } from '@wildwood/react-shared';
import type { AccountDataExport, AccountDeletionResult } from '@wildwood/core';
import { downloadAccountExport } from './downloadExport.js';

/** The word the user types to turn the delete button on. */
export const ACCOUNT_DELETION_CONFIRM_WORD = 'DELETE';

export interface AccountDeletionComponentProps {
  className?: string;
  /**
   * The deletion was scheduled. The API has signed the user out everywhere and, unless
   * `signOutOnDeletion` is false, the local session is cleared right after this runs.
   */
  onDeletionScheduled?: (result: AccountDeletionResult) => void;
  /** The account was erased at once (grace period 0). `result.erasureReference` is set. */
  onDeletionCompleted?: (result: AccountDeletionResult) => void;
  /** The user kept their account. */
  onDeletionCancelled?: () => void;
  /** Clear the local session after a scheduled or completed deletion. Defaults to true. */
  signOutOnDeletion?: boolean;
  /** Replaces the browser file download (tests, or a host that saves the export itself). */
  onExport?: (exported: AccountDataExport) => void;
}

/**
 * "Delete my account" and "Download my data" for the signed-in user (GDPR Art. 15, 17, 20).
 * Port of .NET `AccountDeletionComponent`; the `data-ww-account-deletion*` hooks match it.
 */
export function AccountDeletionComponent({
  className,
  onDeletionScheduled,
  onDeletionCompleted,
  onDeletionCancelled,
  signOutOnDeletion,
  onExport,
}: AccountDeletionComponentProps) {
  const {
    loaded,
    status,
    loading,
    error,
    successMessage,
    codeSent,
    result,
    sendCode,
    requestDeletion,
    cancelDeletion,
    exportData,
  } = useAccountDeletion({ onDeletionScheduled, onDeletionCompleted, onDeletionCancelled, signOutOnDeletion });

  const [password, setPassword] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [typed, setTyped] = useState('');

  const confirmation = status?.confirmation ?? 'password';
  const confirmationGiven =
    confirmation === 'none' ||
    (confirmation === 'password' && password.length > 0) ||
    (confirmation === 'emailCode' && emailCode.trim().length > 0);
  const canDelete = !loading && typed.trim() === ACCOUNT_DELETION_CONFIRM_WORD && confirmationGiven;

  const resultStatus = (result?.status ?? '').toLowerCase();
  const erased = resultStatus === 'completed';
  const scheduledNow = resultStatus === 'scheduled';
  const pending = status?.pending ?? null;

  const onDownload = async () => {
    const exported = await exportData();
    if (!exported) return;
    if (onExport) onExport(exported);
    else downloadAccountExport(exported);
  };

  const onDelete = async () => {
    const outcome = await requestDeletion({
      password: confirmation === 'password' ? password : undefined,
      emailCode: confirmation === 'emailCode' ? emailCode : undefined,
    });
    setPassword('');
    if (outcome) {
      setTyped('');
      setEmailCode('');
    }
  };

  const graceDays = status?.gracePeriodDays ?? 0;

  return (
    <div className={`ww-account-deletion ${className ?? ''}`} data-ww-account-deletion="">
      {error && (
        <div className="ww-alert ww-alert-danger" role="alert" data-ww-account-deletion-error="">
          {error}
        </div>
      )}
      {successMessage && !erased && (
        <div className="ww-alert ww-alert-success" role="status" data-ww-account-deletion-success="">
          {successMessage}
        </div>
      )}

      {!loaded ? (
        <div className="ww-account-deletion-loading">
          <span className="ww-spinner ww-spinner-sm" role="status" aria-label="Loading account settings..." />
        </div>
      ) : erased ? (
        <div className="ww-account-deletion-erased" data-ww-account-deletion-state="erased">
          <p>Your account and personal data have been deleted.</p>
          {result?.erasureReference && (
            <p>
              Your erasure reference is <code data-ww-erasure-reference="">{result.erasureReference}</code>. Keep it in
              case you need to ask us about this deletion.
            </p>
          )}
        </div>
      ) : scheduledNow ? (
        <div className="ww-account-deletion-scheduled" data-ww-account-deletion-state="scheduled">
          <p>
            Your account will be deleted on <strong>{formatDeletionDate(result?.scheduledFor)}</strong>. You have been
            signed out. Sign in again before then if you change your mind.
          </p>
        </div>
      ) : !status ? null : (
        <>
          {status.exportEnabled && (
            <section className="ww-account-deletion-section" data-ww-account-export="">
              <h4 className="ww-account-deletion-heading">Download my data</h4>
              <p className="ww-text-muted">A copy of the personal data we hold about you, as a JSON file.</p>
              <button
                type="button"
                className="ww-btn ww-btn-sm ww-btn-outline"
                disabled={loading}
                onClick={onDownload}
                data-ww-account-export-button=""
              >
                Download my data
              </button>
            </section>
          )}

          {pending ? (
            <section
              className="ww-account-deletion-section ww-account-deletion-pending"
              data-ww-account-deletion-state="pending"
            >
              <h4 className="ww-account-deletion-heading">Your account is scheduled for deletion</h4>
              <p>
                It will be deleted on <strong>{formatDeletionDate(pending.scheduledFor)}</strong>, with all of your
                personal data.
              </p>
              <button
                type="button"
                className="ww-btn ww-btn-sm ww-btn-primary"
                disabled={loading}
                onClick={() => void cancelDeletion()}
                data-ww-account-deletion-cancel=""
              >
                Keep my account
              </button>
            </section>
          ) : !status.enabled ? (
            <p className="ww-text-muted" data-ww-account-deletion-state="disabled">
              To delete your account, contact the app&apos;s support team.
            </p>
          ) : (
            <section className="ww-account-deletion-section" data-ww-account-deletion-state="ready">
              <h4 className="ww-account-deletion-heading">Delete my account</h4>
              <p>
                {graceDays > 0
                  ? `Your account will be deleted ${graceDays} day${graceDays === 1 ? '' : 's'} after you confirm. You will be signed out, and you can cancel by signing in again before then.`
                  : 'Your account will be deleted as soon as you confirm. This cannot be undone.'}
              </p>
              <p className="ww-text-muted">
                We delete your account and your personal data. An organization you belong to may keep the work you did
                there, no longer linked to your account. Records the law requires us to keep, such as payments, are kept
                without your name or email.
              </p>

              {confirmation === 'password' && (
                <div className="ww-form-group">
                  <label className="ww-form-label">
                    Password
                    <input
                      type="password"
                      autoComplete="current-password"
                      className="ww-form-control ww-form-control-sm"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      data-ww-account-deletion-password=""
                    />
                  </label>
                </div>
              )}

              {confirmation === 'emailCode' && (
                <div className="ww-form-group">
                  <button
                    type="button"
                    className="ww-btn ww-btn-sm ww-btn-outline"
                    disabled={loading}
                    onClick={() => void sendCode()}
                    data-ww-account-deletion-send-code=""
                  >
                    {codeSent ? 'Send another code' : 'Email me a code'}
                  </button>
                  <label className="ww-form-label">
                    Confirmation code
                    <input
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      className="ww-form-control ww-form-control-sm"
                      value={emailCode}
                      onChange={(e) => setEmailCode(e.target.value)}
                      data-ww-account-deletion-code=""
                    />
                  </label>
                </div>
              )}

              <div className="ww-form-group">
                <label className="ww-form-label">
                  Type {ACCOUNT_DELETION_CONFIRM_WORD} to confirm
                  <input
                    className="ww-form-control ww-form-control-sm"
                    autoComplete="off"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    data-ww-account-deletion-confirm=""
                  />
                </label>
              </div>

              <button
                type="button"
                className="ww-btn ww-btn-sm ww-btn-danger"
                disabled={!canDelete}
                onClick={onDelete}
                data-ww-account-deletion-submit=""
              >
                Delete my account
              </button>
            </section>
          )}
        </>
      )}
    </div>
  );
}
