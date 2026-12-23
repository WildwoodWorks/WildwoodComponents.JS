import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { AccountDeletionStatus } from '@wildwood/core';
import { WildwoodError } from '@wildwood/core';
import { AccountDeletionComponent } from '../components/account/AccountDeletionComponent.js';
import { PendingDeletionBanner } from '../components/account/PendingDeletionBanner.js';
import { createTestClient, createWrapper } from './testUtils.js';

// Port of .NET AccountDeletionComponent: status, confirmation, typed DELETE guard, pending + cancel, export.

const ready: AccountDeletionStatus = {
  enabled: true,
  gracePeriodDays: 7,
  exportEnabled: true,
  confirmation: 'password',
  pending: null,
};

function setUp(status: Partial<AccountDeletionStatus> = {}, props: Record<string, unknown> = {}) {
  const client = createTestClient();
  client.account.getDeletionStatus = vi.fn().mockResolvedValue({ ...ready, ...status });
  client.account.requestDeletion = vi
    .fn()
    .mockResolvedValue({ requestId: 'r1', status: 'Scheduled', scheduledFor: '2026-12-26T00:00:00Z' });
  client.account.cancelDeletion = vi.fn().mockResolvedValue(undefined);
  client.account.sendDeletionCode = vi.fn().mockResolvedValue(undefined);
  client.account.exportData = vi
    .fn()
    .mockResolvedValue({ content: '{}', fileName: 'export.json', contentType: 'application/json' });
  client.session.logout = vi.fn().mockResolvedValue(undefined);
  client.auth.logout = vi.fn().mockResolvedValue(undefined);
  client.session.clearPendingDeletion = vi.fn().mockResolvedValue(undefined);
  const onExport = vi.fn();
  const callbacks = {
    onDeletionScheduled: vi.fn(),
    onDeletionCompleted: vi.fn(),
    onDeletionCancelled: vi.fn(),
  };
  const view = render(<AccountDeletionComponent onExport={onExport} {...callbacks} {...props} />, {
    wrapper: createWrapper(client),
  });
  return { client, onExport, callbacks, view };
}

const typeInto = (selector: string, value: string) => {
  const input = document.querySelector(selector) as HTMLInputElement;
  fireEvent.change(input, { target: { value } });
};
const el = (selector: string) => {
  const found = document.querySelector(selector);
  if (!found) throw new Error(`not rendered yet: ${selector}`);
  return found as HTMLButtonElement;
};
const submit = () => document.querySelector('[data-ww-account-deletion-submit]') as HTMLButtonElement;

describe('AccountDeletionComponent', () => {
  it('keeps the delete button off until the password and the typed DELETE are both given', async () => {
    setUp();
    await screen.findByText('Delete my account', { selector: 'h4' });
    expect(screen.getByText(/7 days after you confirm/)).toBeTruthy();

    expect(submit().disabled).toBe(true);
    typeInto('[data-ww-account-deletion-password]', 'secret');
    expect(submit().disabled).toBe(true);
    typeInto('[data-ww-account-deletion-confirm]', 'delete');
    expect(submit().disabled).toBe(true);
    typeInto('[data-ww-account-deletion-confirm]', 'DELETE');
    expect(submit().disabled).toBe(false);
  });

  it('schedules the deletion, fires onDeletionScheduled, then clears the local session', async () => {
    const { client, callbacks } = setUp();
    await screen.findByText('Delete my account', { selector: 'h4' });
    typeInto('[data-ww-account-deletion-password]', 'secret');
    typeInto('[data-ww-account-deletion-confirm]', 'DELETE');
    fireEvent.click(submit());

    await waitFor(() => expect(callbacks.onDeletionScheduled).toHaveBeenCalled());
    expect(client.account.requestDeletion).toHaveBeenCalledWith({ password: 'secret', emailCode: undefined });
    await waitFor(() => expect(client.session.logout).toHaveBeenCalled());
    expect(client.auth.logout).toHaveBeenCalled();
    expect(document.querySelector('[data-ww-account-deletion-state="scheduled"]')).toBeTruthy();
  });

  it('shows the erasure reference after an immediate erasure', async () => {
    const { client, callbacks } = setUp({ gracePeriodDays: 0, confirmation: 'none' });
    client.account.requestDeletion = vi
      .fn()
      .mockResolvedValue({ requestId: 'r1', status: 'Completed', erasureReference: 'ref-123' });
    await screen.findByText(/as soon as you confirm/);
    typeInto('[data-ww-account-deletion-confirm]', 'DELETE');
    fireEvent.click(submit());

    await waitFor(() => expect(callbacks.onDeletionCompleted).toHaveBeenCalled());
    expect((await screen.findByText('ref-123')).getAttribute('data-ww-erasure-reference')).toBe('');
    expect(client.account.requestDeletion).toHaveBeenCalledWith({ password: undefined, emailCode: undefined });
  });

  it('keeps the session when an immediate erasure is still processing', async () => {
    const { client, callbacks } = setUp({ gracePeriodDays: 0, confirmation: 'none' });
    client.account.requestDeletion = vi.fn().mockResolvedValue({ requestId: 'r1', status: 'Processing' });
    await screen.findByText(/as soon as you confirm/);
    typeInto('[data-ww-account-deletion-confirm]', 'DELETE');
    fireEvent.click(submit());

    await screen.findByText(/being deleted/);
    expect(client.session.logout).not.toHaveBeenCalled();
    expect(client.auth.logout).not.toHaveBeenCalled();
    expect(callbacks.onDeletionScheduled).not.toHaveBeenCalled();
    expect(callbacks.onDeletionCompleted).not.toHaveBeenCalled();
  });

  it('shows the API message when the password is wrong and keeps the session', async () => {
    const { client } = setUp();
    client.account.requestDeletion = vi.fn().mockRejectedValue(
      new WildwoodError('That confirmation did not match.', 401, 'Unauthorized', {
        code: 'CONFIRMATION_INVALID',
        message: 'That confirmation did not match.',
      }),
    );
    await screen.findByText('Delete my account', { selector: 'h4' });
    typeInto('[data-ww-account-deletion-password]', 'wrong');
    typeInto('[data-ww-account-deletion-confirm]', 'DELETE');
    fireEvent.click(submit());

    expect(await screen.findByText('That confirmation did not match.')).toBeTruthy();
    expect(client.session.logout).not.toHaveBeenCalled();
  });

  it('asks for an emailed code when the user has no password', async () => {
    const { client } = setUp({ confirmation: 'emailCode' });
    const send = await waitFor(() => el('[data-ww-account-deletion-send-code]'));
    fireEvent.click(send);
    await screen.findByText('We emailed you a confirmation code.');
    expect(client.account.sendDeletionCode).toHaveBeenCalled();

    typeInto('[data-ww-account-deletion-code]', '123456');
    typeInto('[data-ww-account-deletion-confirm]', 'DELETE');
    fireEvent.click(submit());
    await waitFor(() =>
      expect(client.account.requestDeletion).toHaveBeenCalledWith({ password: undefined, emailCode: '123456' }),
    );
  });

  it('offers Keep my account while a deletion is pending', async () => {
    const { client, callbacks } = setUp({
      pending: { requestId: 'r1', scheduledFor: '2026-12-26T00:00:00Z' },
    });
    const keep = await waitFor(() => el('[data-ww-account-deletion-cancel]'));
    client.account.getDeletionStatus = vi.fn().mockResolvedValue(ready);
    fireEvent.click(keep);

    await screen.findByText('Your account will not be deleted.');
    expect(client.account.cancelDeletion).toHaveBeenCalled();
    expect(client.session.clearPendingDeletion).toHaveBeenCalled();
    expect(callbacks.onDeletionCancelled).toHaveBeenCalled();
  });

  it('hands the export to onExport', async () => {
    const { onExport } = setUp();
    const button = await waitFor(() => el('[data-ww-account-export-button]'));
    fireEvent.click(button);
    await waitFor(() =>
      expect(onExport).toHaveBeenCalledWith({
        content: '{}',
        fileName: 'export.json',
        contentType: 'application/json',
      }),
    );
  });

  it('explains the export limit on a 429', async () => {
    const { client } = setUp();
    client.account.exportData = vi.fn().mockRejectedValue(new WildwoodError('Too many', 429, 'RateLimited'));
    const button = await waitFor(() => el('[data-ww-account-export-button]'));
    fireEvent.click(button);
    expect(await screen.findByText(/once every 10 minutes/)).toBeTruthy();
  });

  it('tells the user to contact support when self-service deletion is off', async () => {
    setUp({ enabled: false });
    expect(await screen.findByText(/contact the app/)).toBeTruthy();
    expect(submit()).toBeNull();
  });
});

describe('PendingDeletionBanner', () => {
  it('renders nothing without a pending deletion', () => {
    const client = createTestClient();
    const { container } = render(<PendingDeletionBanner pending={null} />, { wrapper: createWrapper(client) });
    expect(container.querySelector('[data-ww-pending-deletion]')).toBeNull();
  });

  it('cancels the deletion and hides itself', async () => {
    const client = createTestClient();
    client.account.cancelDeletion = vi.fn().mockResolvedValue(undefined);
    client.session.clearPendingDeletion = vi.fn().mockResolvedValue(undefined);
    const onCancelled = vi.fn();
    const { container } = render(
      <PendingDeletionBanner
        pending={{ requestId: 'r1', scheduledFor: '2026-12-26T00:00:00Z' }}
        onCancelled={onCancelled}
      />,
      { wrapper: createWrapper(client) },
    );
    fireEvent.click(container.querySelector('[data-ww-pending-deletion-cancel]') as HTMLButtonElement);
    await waitFor(() => expect(onCancelled).toHaveBeenCalled());
    expect(client.session.clearPendingDeletion).toHaveBeenCalled();
    expect(container.querySelector('[data-ww-pending-deletion]')).toBeNull();
  });
});
