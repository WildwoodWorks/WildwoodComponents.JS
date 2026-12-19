import { useState } from 'react';
import { AccountDeletionComponent } from '@wildwood/react';
import type { AccountDeletionResult } from '@wildwood/core';
import { ComponentTestPage } from '../components/shared/ComponentTestPage';

export function AccountDeletionTest() {
  const [lastEvent, setLastEvent] = useState<string | null>(null);
  const record = (name: string, result?: AccountDeletionResult) =>
    setLastEvent(result ? `${name}: ${JSON.stringify(result)}` : name);

  return (
    <ComponentTestPage
      title="Account Deletion"
      description="Delete my account (scheduled or immediate, with cancel) and download my data. Use a throwaway account: a deletion here is real."
    >
      <AccountDeletionComponent
        signOutOnDeletion={false}
        onDeletionScheduled={(r) => record('onDeletionScheduled', r)}
        onDeletionCompleted={(r) => record('onDeletionCompleted', r)}
        onDeletionCancelled={() => record('onDeletionCancelled')}
      />

      {lastEvent && (
        <div className="status-card" style={{ marginTop: 16 }}>
          <h3>Last event</h3>
          <pre>{lastEvent}</pre>
        </div>
      )}
    </ComponentTestPage>
  );
}
