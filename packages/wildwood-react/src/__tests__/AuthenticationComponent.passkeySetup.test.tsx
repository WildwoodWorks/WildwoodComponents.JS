import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { AuthenticationResponse } from '@wildwood/core';
import { AuthenticationComponent } from '../components/authentication/AuthenticationComponent.js';
import { createTestClient, createWrapper } from './testUtils.js';

// The optional passkey step a newly registered user sees before onAuthenticationSuccess
// (port of .NET AuthenticationComponent OfferPasskeySetupOnSignup, WildwoodComponents.Net #37).

function response(): AuthenticationResponse {
  return {
    id: 'r1',
    userId: 'user-1',
    firstName: 'Nia',
    lastName: 'New',
    email: 'nia@example.com',
    jwtToken: 'header.e30.sig',
    refreshToken: 'refresh-1',
    requiresTwoFactor: false,
    requiresTwoFactorEnrollment: false,
    requiresPasswordReset: false,
    requiresDisclaimerAcceptance: false,
    roles: [],
    permissions: [],
  };
}

function setUp(props: { offerPasskeySetupOnSignup?: boolean } = {}) {
  const client = createTestClient();
  client.auth.getAuthenticationConfiguration = vi.fn().mockResolvedValue(null);
  client.auth.getCaptchaConfiguration = vi.fn().mockResolvedValue(null);
  client.auth.getAvailableProviders = vi.fn().mockResolvedValue([]);
  client.auth.register = vi.fn().mockResolvedValue(response());
  client.auth.login = vi.fn().mockResolvedValue(response());
  client.auth.isPasskeyEnabled = vi.fn().mockResolvedValue(true);
  client.auth.listPasskeys = vi.fn().mockResolvedValue([]);
  client.auth.getPasskeyRegistrationOptions = vi.fn().mockResolvedValue({ challenge: 'c' });
  client.auth.completePasskeyRegistration = vi.fn().mockResolvedValue(undefined);
  // jsdom has no WebAuthn, so the host's ceremony is what makes this device "able to create" one.
  const createPasskeyCredential = vi.fn().mockResolvedValue({ id: 'new' });
  const onAuthenticationSuccess = vi.fn();
  const view = render(
    <AuthenticationComponent
      appId="test-app-id"
      onAuthenticationSuccess={onAuthenticationSuccess}
      createPasskeyCredential={createPasskeyCredential}
      {...props}
    />,
    { wrapper: createWrapper(client) },
  );
  return { client, onAuthenticationSuccess, createPasskeyCredential, container: view.container };
}

async function registerThroughForm() {
  fireEvent.click(await screen.findByRole('button', { name: 'Sign up' }));
  fireEvent.change(await screen.findByLabelText('First Name'), { target: { value: 'Nia' } });
  fireEvent.change(screen.getByLabelText('Last Name'), { target: { value: 'New' } });
  fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'nia@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password1' } });
  fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: 'password1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
}

describe('AuthenticationComponent: passkey setup after sign-up', () => {
  it('offers the passkey step to a new user and reports success once on Skip', async () => {
    const { onAuthenticationSuccess, container } = setUp();

    await registerThroughForm();

    expect(await screen.findByText('Sign in faster next time')).toBeTruthy();
    expect(container.querySelector('[data-ww-passkey-onboarding="offer"]')).not.toBeNull();
    expect(onAuthenticationSuccess).not.toHaveBeenCalled();

    const skip = container.querySelector('[data-ww-passkey-onboarding-action="skip"]') as HTMLButtonElement;
    expect(skip.textContent).toBe('Skip for now');
    fireEvent.click(skip);

    expect(onAuthenticationSuccess).toHaveBeenCalledOnce();
    expect(onAuthenticationSuccess.mock.calls[0][0].userId).toBe('user-1');
    expect(container.querySelector('[data-ww-passkey-onboarding]')).toBeNull();
  });

  it('turns Skip into Continue once a passkey is added', async () => {
    const { onAuthenticationSuccess, createPasskeyCredential, container } = setUp();

    await registerThroughForm();
    fireEvent.click(await screen.findByRole('button', { name: 'Add a passkey' }));

    await waitFor(() => expect(createPasskeyCredential).toHaveBeenCalled());
    const cont = await waitFor(() => {
      const el = container.querySelector('[data-ww-passkey-onboarding-action="continue"]');
      expect(el).not.toBeNull();
      return el as HTMLButtonElement;
    });
    expect(cont.textContent).toBe('Continue');
    fireEvent.click(cont);

    expect(onAuthenticationSuccess).toHaveBeenCalledOnce();
  });

  it('reports success straight after registration when the host opts out', async () => {
    const { onAuthenticationSuccess, container, client } = setUp({ offerPasskeySetupOnSignup: false });

    await registerThroughForm();

    await waitFor(() => expect(onAuthenticationSuccess).toHaveBeenCalledOnce());
    expect(container.querySelector('[data-ww-passkey-onboarding]')).toBeNull();
    expect(client.auth.isPasskeyEnabled).not.toHaveBeenCalled();
  });

  it('never offers the step on a plain sign-in', async () => {
    const { onAuthenticationSuccess, container } = setUp();

    fireEvent.change(await screen.findByLabelText('Username'), { target: { value: 'nia@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => expect(onAuthenticationSuccess).toHaveBeenCalledOnce());
    expect(container.querySelector('[data-ww-passkey-onboarding]')).toBeNull();
  });
});
