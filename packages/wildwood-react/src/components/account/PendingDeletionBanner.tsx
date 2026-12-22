'use client';

import { useState } from 'react';
import { useWildwood, formatDeletionDate } from '@wildwood/react-shared';
import { WildwoodError } from '@wildwood/core';
import type { PendingDeletion } from '@wildwood/core';

export interface PendingDeletionBannerProps {
  /** From the sign-in response (`pendingDeletion`). Nothing renders when it is empty. */
  pending?: PendingDeletion | null;
  className?: string;
  /** The user kept their account. */
  onCancelled?: () => void;
}

/**
 * Shown after sign-in while the account is scheduled for deletion, with a "Keep my account" button.
 * Port of .NET `PendingDeletionBanner`.
 */
export function PendingDeletionBanner({ pending, className, onCancelled }: PendingDeletionBannerProps) {
  const client = useWildwood();
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!pending?.requestId || dismissed) return null;

  const keep = async () => {
    setBusy(true);
    setError(null);
    try {
      await client.account.cancelDeletion();
      await client.session.clearPendingDeletion();
      setDismissed(true);
      onCancelled?.();
    } catch (err) {
      setError(
        err instanceof WildwoodError && err.message ? err.message : 'The deletion could not be cancelled. Try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`ww-alert ww-alert-warning ww-pending-deletion ${className ?? ''}`}
      role="alert"
      data-ww-pending-deletion=""
    >
      <span>
        Your account is scheduled for deletion on <strong>{formatDeletionDate(pending.scheduledFor)}</strong>.
      </span>
      <button
        type="button"
        className="ww-btn ww-btn-sm ww-btn-primary"
        disabled={busy}
        onClick={() => void keep()}
        data-ww-pending-deletion-cancel=""
      >
        Keep my account
      </button>
      {error && (
        <span className="ww-pending-deletion-error" data-ww-pending-deletion-error="">
          {error}
        </span>
      )}
    </div>
  );
}
