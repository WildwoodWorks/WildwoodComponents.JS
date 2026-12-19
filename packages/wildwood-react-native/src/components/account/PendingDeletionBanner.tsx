import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import type { ViewStyle } from 'react-native';
import { useWildwood, formatDeletionDate } from '@wildwood/react-shared';
import { WildwoodError } from '@wildwood/core';
import type { PendingDeletion } from '@wildwood/core';
import { ACCOUNT_DELETION_TEST_IDS as IDS } from './accountDeletionView';

export interface PendingDeletionBannerProps {
  /** From the sign-in response (`pendingDeletion`). Nothing renders when it is empty. */
  pending?: PendingDeletion | null;
  style?: ViewStyle;
  /** The user kept their account. */
  onCancelled?: () => void;
}

/** Shown after sign-in while the account is scheduled for deletion. Port of .NET `PendingDeletionBanner`. */
export function PendingDeletionBanner({ pending, style, onCancelled }: PendingDeletionBannerProps) {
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
    <View style={[styles.banner, style]} testID={IDS.banner} accessibilityRole="alert">
      <Text style={styles.text}>
        Your account is scheduled for deletion on {formatDeletionDate(pending.scheduledFor)}.
      </Text>
      <Pressable
        style={[styles.btn, busy && styles.disabled]}
        disabled={busy}
        onPress={() => void keep()}
        accessibilityRole="button"
        testID={IDS.bannerCancel}
      >
        <Text style={styles.btnText}>Keep my account</Text>
      </Pressable>
      {error ? (
        <Text style={styles.error} testID={IDS.bannerError}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
    gap: 8,
  },
  text: { color: '#92400E', fontSize: 14 },
  btn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  error: { color: '#991B1B', fontSize: 13 },
  disabled: { opacity: 0.5 },
});
