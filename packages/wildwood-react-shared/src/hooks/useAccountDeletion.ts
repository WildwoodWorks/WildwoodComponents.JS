'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { WildwoodError } from '@wildwood/core';
import type {
  AccountDataExport,
  AccountDeletionRequest,
  AccountDeletionResult,
  AccountDeletionStatus,
} from '@wildwood/core';
import { useWildwood } from './useWildwood.js';

export interface UseAccountDeletionOptions {
  /**
   * The deletion was scheduled. The API has already signed the user out everywhere; unless
   * `signOutOnDeletion` is false the hook then clears the local session too.
   */
  onDeletionScheduled?: (result: AccountDeletionResult) => void;
  /** The account was erased at once (grace period 0). `result.erasureReference` is set. */
  onDeletionCompleted?: (result: AccountDeletionResult) => void;
  /** The user kept their account. */
  onDeletionCancelled?: () => void;
  /**
   * Clear the local session after a scheduled or completed deletion, once the callbacks above have
   * run (so a host can navigate away with the result first). Defaults to true.
   */
  signOutOnDeletion?: boolean;
}

export interface UseAccountDeletionReturn {
  /** The first status load has finished. */
  loaded: boolean;
  status: AccountDeletionStatus | null;
  loading: boolean;
  error: string | null;
  successMessage: string | null;
  /** A confirmation code was emailed (`emailCode` confirmation). */
  codeSent: boolean;
  /** The last deletion result, kept so the erasure reference can be shown after an immediate erasure. */
  result: AccountDeletionResult | null;
  refresh: () => Promise<void>;
  sendCode: () => Promise<boolean>;
  requestDeletion: (request: AccountDeletionRequest) => Promise<AccountDeletionResult | null>;
  cancelDeletion: () => Promise<boolean>;
  /** Downloads the export through the API; the caller saves or shares it. Null on failure. */
  exportData: () => Promise<AccountDataExport | null>;
  clearMessages: () => void;
}

/** The API's own message when it sent one, else the fallback. */
function messageFor(err: unknown, fallback: string): string {
  if (err instanceof WildwoodError) {
    const body = err.details;
    const apiSaidSomething =
      !!body &&
      typeof body === 'object' &&
      ['message', 'errorMessage', 'error'].some((k) => typeof (body as Record<string, unknown>)[k] === 'string');
    return apiSaidSomething && err.message ? err.message : fallback;
  }
  return fallback;
}

/** "Scheduled" or "Completed": the API ended every session. "Processing" leaves them intact. */
export function deletionEndedSessions(result: AccountDeletionResult): boolean {
  const s = (result.status ?? '').toLowerCase();
  return s === 'scheduled' || s === 'completed';
}

/** The date a deletion runs, for display. Empty when the value is missing or not a date. */
export function formatDeletionDate(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString();
}

/**
 * Delete my account and download my data (GDPR Art. 15, 17, 20) for the signed-in user. Port of
 * .NET `AccountDeletionComponent` + `AccountDeletionService`; DOM-free, so React and React Native share it.
 */
export function useAccountDeletion(options: UseAccountDeletionOptions = {}): UseAccountDeletionReturn {
  const client = useWildwood();
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<AccountDeletionStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [codeSent, setCodeSent] = useState(false);
  const [result, setResult] = useState<AccountDeletionResult | null>(null);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    try {
      const next = await client.account.getDeletionStatus();
      if (mounted.current) setStatus(next);
    } catch (err) {
      if (mounted.current) setError(messageFor(err, 'Could not load your account settings.'));
    }
  }, [client]);

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    setError(null);
    (async () => {
      await load();
      if (!cancelled && mounted.current) setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  const begin = () => {
    setLoading(true);
    setError(null);
    setSuccessMessage(null);
  };
  const end = () => {
    if (mounted.current) setLoading(false);
  };

  const refresh = useCallback(async () => {
    setError(null);
    await load();
  }, [load]);

  const sendCode = useCallback(async () => {
    begin();
    try {
      await client.account.sendDeletionCode();
      if (mounted.current) {
        setCodeSent(true);
        setSuccessMessage('We emailed you a confirmation code.');
      }
      return true;
    } catch (err) {
      if (mounted.current) setError(messageFor(err, 'The confirmation code could not be sent. Try again shortly.'));
      return false;
    } finally {
      end();
    }
  }, [client]);

  const requestDeletion = useCallback(
    async (request: AccountDeletionRequest) => {
      begin();
      let outcome: AccountDeletionResult | null = null;
      try {
        outcome = await client.account.requestDeletion(request);
      } catch (err) {
        if (mounted.current) setError(messageFor(err, 'Your account could not be deleted.'));
        end();
        return null;
      }
      if (mounted.current) setResult(outcome);
      const s = (outcome.status ?? '').toLowerCase();
      const opts = optionsRef.current;
      if (s === 'completed') {
        opts.onDeletionCompleted?.(outcome);
      } else if (s === 'processing') {
        // An immediate erasure hit a temporary problem; the platform retries it and the session is intact.
        if (mounted.current) {
          setSuccessMessage(
            "Your account is being deleted. This can take a few minutes, and we'll email you when it's done.",
          );
        }
        await load();
      } else {
        if (mounted.current) {
          setSuccessMessage("Your account is scheduled for deletion. We've emailed you the details.");
        }
        opts.onDeletionScheduled?.(outcome);
      }
      if (deletionEndedSessions(outcome) && opts.signOutOnDeletion !== false) {
        // The same full sign-out as useAuth().logout: AuthService clears the stored user and refresh
        // token and emits authChanged (its server revoke is best-effort, and the API has already
        // revoked every session), then SessionManager clears the session. SessionManager alone would
        // leave the stored user behind, so the app would still look signed in.
        try {
          await client.auth.logout();
        } catch {
          // The tokens are dead either way.
        }
        try {
          await client.session.logout();
        } catch {
          // As above.
        }
      }
      end();
      return outcome;
    },
    [client, load],
  );

  const cancelDeletion = useCallback(async () => {
    begin();
    try {
      await client.account.cancelDeletion();
      await client.session.clearPendingDeletion();
      await load();
      if (mounted.current) setSuccessMessage('Your account will not be deleted.');
      optionsRef.current.onDeletionCancelled?.();
      return true;
    } catch (err) {
      if (mounted.current) setError(messageFor(err, 'The deletion could not be cancelled.'));
      return false;
    } finally {
      end();
    }
  }, [client, load]);

  const exportData = useCallback(async () => {
    begin();
    try {
      return await client.account.exportData();
    } catch (err) {
      // The export's own limit. The other calls share the API's sign-in rate limiter, whose message is about that.
      const limited = err instanceof WildwoodError && err.status === 429;
      if (mounted.current) {
        setError(
          limited
            ? 'You can download your data once every 10 minutes. Try again shortly.'
            : messageFor(err, 'Your data could not be downloaded.'),
        );
      }
      return null;
    } finally {
      end();
    }
  }, [client]);

  const clearMessages = useCallback(() => {
    setError(null);
    setSuccessMessage(null);
  }, []);

  return {
    loaded,
    status,
    loading,
    error,
    successMessage,
    codeSent,
    result,
    refresh,
    sendCode,
    requestDeletion,
    cancelDeletion,
    exportData,
    clearMessages,
  };
}
