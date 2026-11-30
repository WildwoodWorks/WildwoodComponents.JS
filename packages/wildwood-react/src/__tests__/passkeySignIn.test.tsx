import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { AuthenticationResponse, AuthProvider } from '@wildwood/core';
import {
  isPasskeyCancellation,
  isPasskeyProvider,
  shouldShowPasskeySignIn,
  useAuthenticationLogic,
} from '@wildwood/react-shared';
import type { UseAuthenticationLogicOptions } from '@wildwood/react-shared';
import { createTestClient, createWrapper } from './testUtils.js';

// Passkey sign-in on the login view. Counterpart of .NET Blazor's HandlePasskeyLogin, gated on the
// server's isPasskeyEnabled answer rather than Blazor's DefaultProvider/provider-list test.

function authResponse(overrides: Partial<AuthenticationResponse> = {}): AuthenticationResponse {
  return {
    id: 'r1',
    userId: 'user-1',
    firstName: 'Pat',
    lastName: 'Key',
    email: 'pat@example.com',
    jwtToken: 'header.e30.sig',
    refreshToken: 'refresh-1',
    requiresTwoFactor: false,
    requiresTwoFactorEnrollment: false,
    requiresPasswordReset: false,
    requiresDisclaimerAcceptance: false,
    roles: [],
    permissions: [],
    ...overrides,
  };
}

function cancelError(name: string): Error {
  const err = new Error('The operation either timed out or was not allowed.');
  err.name = name;
  return err;
}

function setUp(
  options: Partial<UseAuthenticationLogicOptions> = {},
  { verifyResponse = authResponse(), passkeyEnabled = true as boolean | Error, providers = [] as AuthProvider[] } = {},
) {
  const client = createTestClient();
  client.auth.getAuthenticationConfiguration = vi.fn().mockResolvedValue(null);
  client.auth.getCaptchaConfiguration = vi.fn().mockResolvedValue(null);
  client.auth.getAvailableProviders = vi.fn().mockResolvedValue(providers);
  client.auth.isPasskeyEnabled =
    passkeyEnabled instanceof Error
      ? vi.fn().mockRejectedValue(passkeyEnabled)
      : vi.fn().mockResolvedValue(passkeyEnabled);
  client.auth.getPasskeyAuthenticationOptions = vi.fn().mockResolvedValue({ challenge: 'c1', sessionId: 's1' });
  client.auth.verifyPasskeyAuthentication = vi.fn().mockResolvedValue(verifyResponse);
  client.session.login = vi.fn().mockResolvedValue(undefined);
  const authenticatePasskeyCredential = vi.fn().mockResolvedValue({ id: 'cred-1', response: {} });
  const onAuthenticationSuccess = vi.fn();
  const onAuthenticationError = vi.fn();
  const hook = renderHook(
    () =>
      useAuthenticationLogic({
        appId: 'test-app-id',
        platform: 'web',
        deviceInfo: 'test',
        canCreatePasskey: true,
        authenticatePasskeyCredential,
        onAuthenticationSuccess,
        onAuthenticationError,
        ...options,
      }),
    { wrapper: createWrapper(client) },
  );
  return { client, authenticatePasskeyCredential, onAuthenticationSuccess, onAuthenticationError, hook };
}

async function signIn(hook: ReturnType<typeof setUp>['hook']) {
  await act(async () => {
    await hook.result.current.handlePasskeySignIn();
  });
}

describe('shouldShowPasskeySignIn', () => {
  const all = { showPasskeySignIn: true, canAuthenticateWithPasskey: true, appPasskeyEnabled: true };

  it('shows the button when every condition holds', () => {
    expect(shouldShowPasskeySignIn(all)).toBe(true);
  });

  it.each([
    ['the host turned it off', { showPasskeySignIn: false }],
    ['the device cannot run the ceremony', { canAuthenticateWithPasskey: false }],
    ['passkeys are disabled for the app', { appPasskeyEnabled: false }],
  ])('hides the button when %s', (_label, change) => {
    expect(shouldShowPasskeySignIn({ ...all, ...change })).toBe(false);
  });
});

describe('isPasskeyCancellation / isPasskeyProvider', () => {
  it('treats NotAllowedError and AbortError as a cancel, anything else as a failure', () => {
    expect(isPasskeyCancellation(cancelError('NotAllowedError'))).toBe(true);
    expect(isPasskeyCancellation(cancelError('AbortError'))).toBe(true);
    expect(isPasskeyCancellation(new Error('boom'))).toBe(false);
    expect(isPasskeyCancellation('NotAllowedError')).toBe(false);
    expect(isPasskeyCancellation(null)).toBe(false);
  });

  it('recognises the Passkey provider case-insensitively', () => {
    expect(isPasskeyProvider({ name: 'Passkey' })).toBe(true);
    expect(isPasskeyProvider({ name: 'passkey' })).toBe(true);
    expect(isPasskeyProvider({ name: 'Google' })).toBe(false);
    expect(isPasskeyProvider({ name: null })).toBe(false);
  });
});

describe('useAuthenticationLogic: passkey sign-in', () => {
  it('is available when a ceremony is supplied and the server enables passkeys', async () => {
    const { hook, client } = setUp();
    await waitFor(() => expect(hook.result.current.passkeySignInAvailable).toBe(true));
    expect(client.auth.isPasskeyEnabled).toHaveBeenCalledWith('test-app-id');
  });

  it('is unavailable without a ceremony, and never asks the server', async () => {
    const { hook, client } = setUp({ authenticatePasskeyCredential: undefined });
    await waitFor(() => expect(client.auth.getAvailableProviders).toHaveBeenCalled());
    expect(hook.result.current.passkeySignInAvailable).toBe(false);
    expect(client.auth.isPasskeyEnabled).not.toHaveBeenCalled();
  });

  it('is unavailable when the host turns it off', async () => {
    const { hook, client } = setUp({ showPasskeySignIn: false });
    await waitFor(() => expect(client.auth.getAvailableProviders).toHaveBeenCalled());
    expect(hook.result.current.passkeySignInAvailable).toBe(false);
    expect(client.auth.isPasskeyEnabled).not.toHaveBeenCalled();
  });

  it('is unavailable when passkeys are disabled for the app', async () => {
    const { hook, client } = setUp({}, { passkeyEnabled: false });
    await waitFor(() => expect(client.auth.isPasskeyEnabled).toHaveBeenCalled());
    expect(hook.result.current.passkeySignInAvailable).toBe(false);
  });

  it('is unavailable when the enabled check fails', async () => {
    const { hook, client } = setUp({}, { passkeyEnabled: new Error('offline') });
    await waitFor(() => expect(client.auth.isPasskeyEnabled).toHaveBeenCalled());
    expect(hook.result.current.passkeySignInAvailable).toBe(false);
  });

  it('falls back to the client appId when no appId prop is given', async () => {
    const { hook, client } = setUp({ appId: undefined });
    await waitFor(() => expect(hook.result.current.passkeySignInAvailable).toBe(true));
    expect(client.auth.isPasskeyEnabled).toHaveBeenCalledWith(client.config.appId);
  });

  it('signs in: options, ceremony, verify, then success', async () => {
    const response = authResponse();
    const { hook, client, authenticatePasskeyCredential, onAuthenticationSuccess } = setUp(
      {},
      { verifyResponse: response },
    );

    await signIn(hook);

    expect(client.auth.getPasskeyAuthenticationOptions).toHaveBeenCalledWith('test-app-id');
    expect(authenticatePasskeyCredential).toHaveBeenCalledWith({ challenge: 'c1', sessionId: 's1' });
    expect(client.auth.verifyPasskeyAuthentication).toHaveBeenCalledWith('test-app-id', {
      id: 'cred-1',
      response: {},
    });
    expect(client.session.login).toHaveBeenCalledWith(response);
    expect(onAuthenticationSuccess).toHaveBeenCalledTimes(1);
    expect(onAuthenticationSuccess).toHaveBeenCalledWith(response);
    expect(hook.result.current.view).toBe('login');
    expect(hook.result.current.isLoading).toBe(false);
  });

  it('never offers the post-sign-up passkey step to an existing user', async () => {
    const { hook, client, onAuthenticationSuccess } = setUp();

    await signIn(hook);

    expect(hook.result.current.view).not.toBe('passkeySetup');
    expect(onAuthenticationSuccess).toHaveBeenCalledTimes(1);
    // isPasskeyEnabled was asked for the button only, never for the sign-up offer.
    expect(client.auth.isPasskeyEnabled).toHaveBeenCalledTimes(1);
  });

  it('sends a two-factor challenge to the two-factor view, as a password sign-in does', async () => {
    const { hook, onAuthenticationSuccess } = setUp(
      {},
      {
        verifyResponse: authResponse({
          requiresTwoFactor: true,
          twoFactorSessionId: 'tfa-1',
          jwtToken: '',
        }),
      },
    );

    await signIn(hook);

    expect(hook.result.current.view).toBe('twoFactor');
    expect(hook.result.current.twoFactorSessionId).toBe('tfa-1');
    expect(onAuthenticationSuccess).not.toHaveBeenCalled();
  });

  it('says nothing when the user cancels the prompt', async () => {
    const { hook, authenticatePasskeyCredential, onAuthenticationError, onAuthenticationSuccess, client } = setUp();
    authenticatePasskeyCredential.mockRejectedValue(cancelError('NotAllowedError'));

    await signIn(hook);

    expect(hook.result.current.errorMessage).toBe('');
    expect(onAuthenticationError).not.toHaveBeenCalled();
    expect(onAuthenticationSuccess).not.toHaveBeenCalled();
    expect(client.auth.verifyPasskeyAuthentication).not.toHaveBeenCalled();
    expect(hook.result.current.isLoading).toBe(false);
  });

  it('reports a failed verification', async () => {
    const { hook, client, onAuthenticationError, onAuthenticationSuccess } = setUp();
    client.auth.verifyPasskeyAuthentication = vi.fn().mockRejectedValue(new Error('Passkey not recognised'));

    await signIn(hook);

    expect(hook.result.current.errorMessage).toBe('Passkey not recognised');
    expect(onAuthenticationError).toHaveBeenCalledWith('Passkey not recognised');
    expect(onAuthenticationSuccess).not.toHaveBeenCalled();
    expect(hook.result.current.isLoading).toBe(false);
  });

  it('does nothing without a ceremony', async () => {
    const { hook, client } = setUp({ authenticatePasskeyCredential: undefined });

    await signIn(hook);

    expect(client.auth.getPasskeyAuthenticationOptions).not.toHaveBeenCalled();
  });

  it('drops the Passkey provider from the social provider list', async () => {
    const providers = [
      { name: 'Google', displayName: 'Google' },
      { name: 'Passkey', displayName: 'Passkey' },
    ] as AuthProvider[];
    const { hook } = setUp({}, { providers });

    await waitFor(() => expect(hook.result.current.providers).toHaveLength(1));
    expect(hook.result.current.providers[0].name).toBe('Google');
  });
});
