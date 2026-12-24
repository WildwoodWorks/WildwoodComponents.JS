import { useState } from 'react';
import { View, Text, TextInput, Pressable, ActivityIndicator, Share, StyleSheet } from 'react-native';
import type { ViewStyle } from 'react-native';
import { useAccountDeletion, formatDeletionDate } from '@wildwood/react-shared';
import type { AccountDataExport, AccountDeletionResult } from '@wildwood/core';
import {
  accountDeletionBody,
  canSubmitDeletion,
  gracePeriodText,
  ACCOUNT_DELETION_CONFIRM_WORD,
  ACCOUNT_DELETION_TEST_IDS as IDS,
} from './accountDeletionView';

export interface AccountDeletionComponentProps {
  style?: ViewStyle;
  /** The deletion was scheduled; the local session is cleared right after unless `signOutOnDeletion` is false. */
  onDeletionScheduled?: (result: AccountDeletionResult) => void;
  /** The account was erased at once (grace period 0). `result.erasureReference` is set. */
  onDeletionCompleted?: (result: AccountDeletionResult) => void;
  /** The user kept their account. */
  onDeletionCancelled?: () => void;
  /** Clear the local session after a scheduled or completed deletion. Defaults to true. */
  signOutOnDeletion?: boolean;
  /**
   * Saves or shares the export. Defaults to the platform share sheet with the JSON as text; pass one
   * to write a file with your own file-system library instead.
   */
  onExport?: (exported: AccountDataExport) => void | Promise<void>;
}

async function shareExport(exported: AccountDataExport): Promise<void> {
  await Share.share({ title: exported.fileName, message: exported.content });
}

/**
 * "Delete my account" and "Download my data" for the signed-in user (GDPR Art. 15, 17, 20). Port of
 * .NET `AccountDeletionComponent` over the shared `useAccountDeletion` hook.
 */
export function AccountDeletionComponent({
  style,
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
  const [shareError, setShareError] = useState<string | null>(null);

  const body = accountDeletionBody({ loaded, status, result });
  const confirmation = status?.confirmation ?? 'password';
  const canDelete = canSubmitDeletion({ loading, confirmation, password, emailCode, typed });

  const onDownload = async () => {
    setShareError(null);
    const exported = await exportData();
    if (!exported) return;
    try {
      await (onExport ?? shareExport)(exported);
    } catch {
      setShareError('Your data was downloaded but could not be shared from this device.');
    }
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

  const shownError = error ?? shareError;

  return (
    <View style={[styles.container, style]} testID={IDS.root}>
      {shownError ? (
        <View style={styles.alertError} testID={IDS.error} accessibilityRole="alert">
          <Text style={styles.alertErrorText}>{shownError}</Text>
        </View>
      ) : null}
      {successMessage && body !== 'erased' ? (
        <View style={styles.alertSuccess} testID={IDS.success}>
          <Text style={styles.alertSuccessText}>{successMessage}</Text>
        </View>
      ) : null}

      {body === 'loading' && (
        <View style={styles.loading}>
          <ActivityIndicator accessibilityLabel="Loading account settings..." />
        </View>
      )}

      {body === 'erased' && (
        <View testID={IDS.state('erased')}>
          <Text style={styles.text}>Your account and personal data have been deleted.</Text>
          {result?.erasureReference ? (
            <Text style={[styles.text, styles.spaced]}>
              Your erasure reference is{' '}
              <Text style={styles.mono} selectable testID={IDS.reference}>
                {result.erasureReference}
              </Text>
              . Keep it in case you need to ask us about this deletion.
            </Text>
          ) : null}
        </View>
      )}

      {body === 'scheduled' && (
        <View testID={IDS.state('scheduled')}>
          <Text style={styles.text}>
            Your account will be deleted on {formatDeletionDate(result?.scheduledFor)}. You have been signed out. Sign
            in again before then if you change your mind.
          </Text>
        </View>
      )}

      {(body === 'pending' || body === 'disabled' || body === 'ready') && status?.exportEnabled ? (
        <View style={styles.section}>
          <Text style={styles.heading}>Download my data</Text>
          <Text style={styles.muted}>A copy of the personal data we hold about you, as JSON.</Text>
          <Pressable
            style={[styles.btn, styles.btnOutline, styles.action, loading && styles.disabled]}
            disabled={loading}
            onPress={() => void onDownload()}
            accessibilityRole="button"
            testID={IDS.exportButton}
          >
            <Text style={styles.btnOutlineText}>Download my data</Text>
          </Pressable>
        </View>
      ) : null}

      {body === 'pending' && status?.pending ? (
        <View style={[styles.section, styles.divider]} testID={IDS.state('pending')}>
          <Text style={styles.heading}>Your account is scheduled for deletion</Text>
          <Text style={styles.text}>
            It will be deleted on {formatDeletionDate(status.pending.scheduledFor)}, with all of your personal data.
          </Text>
          <Pressable
            style={[styles.btn, styles.btnPrimary, styles.action, loading && styles.disabled]}
            disabled={loading}
            onPress={() => void cancelDeletion()}
            accessibilityRole="button"
            testID={IDS.cancel}
          >
            <Text style={styles.btnPrimaryText}>Keep my account</Text>
          </Pressable>
        </View>
      ) : null}

      {body === 'disabled' && (
        <Text style={[styles.muted, styles.section]} testID={IDS.state('disabled')}>
          To delete your account, contact the app&apos;s support team.
        </Text>
      )}

      {body === 'ready' && status ? (
        <View style={[styles.section, status.exportEnabled && styles.divider]} testID={IDS.state('ready')}>
          <Text style={styles.heading}>Delete my account</Text>
          <Text style={styles.text}>{gracePeriodText(status.gracePeriodDays)}</Text>
          <Text style={[styles.muted, styles.spaced]}>
            We delete your account and your personal data. An organization you belong to may keep the work you did
            there, no longer linked to your account. Records the law requires us to keep, such as payments, are kept
            without your name or email.
          </Text>

          {confirmation === 'password' && (
            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                secureTextEntry
                autoComplete="password"
                accessibilityLabel="Password"
                value={password}
                onChangeText={setPassword}
                testID={IDS.password}
              />
            </View>
          )}

          {confirmation === 'emailCode' && (
            <View style={styles.field}>
              <Pressable
                style={[styles.btn, styles.btnOutline, styles.action, loading && styles.disabled]}
                disabled={loading}
                onPress={() => void sendCode()}
                accessibilityRole="button"
                testID={IDS.sendCode}
              >
                <Text style={styles.btnOutlineText}>{codeSent ? 'Send another code' : 'Email me a code'}</Text>
              </Pressable>
              <Text style={[styles.label, styles.spaced]}>Confirmation code</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                accessibilityLabel="Confirmation code"
                value={emailCode}
                onChangeText={setEmailCode}
                testID={IDS.code}
              />
            </View>
          )}

          <View style={styles.field}>
            <Text style={styles.label}>Type {ACCOUNT_DELETION_CONFIRM_WORD} to confirm</Text>
            <TextInput
              style={styles.input}
              autoCapitalize="characters"
              autoCorrect={false}
              accessibilityLabel={`Type ${ACCOUNT_DELETION_CONFIRM_WORD} to confirm`}
              value={typed}
              onChangeText={setTyped}
              testID={IDS.confirm}
            />
          </View>

          <Pressable
            style={[styles.btn, styles.btnDanger, styles.action, !canDelete && styles.disabled]}
            disabled={!canDelete}
            onPress={() => void onDelete()}
            accessibilityRole="button"
            testID={IDS.submit}
          >
            <Text style={styles.btnPrimaryText}>Delete my account</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  loading: { alignItems: 'center', paddingVertical: 24 },
  section: { paddingVertical: 12 },
  divider: { borderTopWidth: 1, borderTopColor: '#E5E7EB' },
  heading: { fontSize: 16, fontWeight: '600', color: '#1a1a1a', marginBottom: 6 },
  text: { fontSize: 14, color: '#1a1a1a' },
  muted: { color: '#666', fontSize: 14 },
  spaced: { marginTop: 8 },
  mono: { fontFamily: 'Courier', fontSize: 13 },
  field: { marginTop: 12 },
  label: { fontSize: 13, color: '#374151', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: '#1a1a1a',
  },
  alertError: {
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
  },
  alertErrorText: { color: '#991B1B', fontSize: 14 },
  alertSuccess: {
    backgroundColor: '#DCFCE7',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#22C55E',
  },
  alertSuccessText: { color: '#166534', fontSize: 14 },
  action: { marginTop: 10, alignSelf: 'flex-start' },
  btn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, alignItems: 'center' },
  btnPrimary: { backgroundColor: '#2563EB' },
  btnPrimaryText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  btnDanger: { backgroundColor: '#DC2626' },
  btnOutline: { borderWidth: 1, borderColor: '#D1D5DB' },
  btnOutlineText: { color: '#374151', fontSize: 14 },
  disabled: { opacity: 0.5 },
});
