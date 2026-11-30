import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { AuthenticationResponse } from '@wildwood/core';
import { shouldOfferPasskeySetup, useAuthenticationLogic } from '@wildwood/react-shared';
import type { UseAuthenticationLogicOptions } from '@wildwood/react-shared';
import { createTestClient, createWrapper } from './testUtils.js';

// The optional passkey step a new user sees after registering, before onAuthenticationSuccess.
// Port of .NET PasskeySignupStep / AuthenticationComponent.PasskeyOnboarding (WildwoodComponents.Net #37).

function authResponse(overrides: Partial<AuthenticationResponse> = {}): AuthenticationResponse {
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
    ...overrides,
  };
}

function setUp(options: Partial<UseAuthenticationLogicOptions> = {}, registerResponse = authResponse()) {
  const client = createTestClient();
  client.auth.getAuthenticationConfiguration = vi.fn().mockResolvedValue(null);
  client.auth.getCaptchaConfiguration = vi.fn().mockResolvedValue(null);
  client.auth.getAvailableProviders = vi.fn().mockResolvedValue([]);
  client.auth.register = vi.fn().mockResolvedValue(registerResponse);
  client.auth.login = vi.fn().mockResolvedValue(authResponse());
  client.auth.isPasskeyEnabled = vi.fn().mockResolvedValue(true);
  const onAuthenticationSuccess = vi.fn();
  const hook = renderHook(
    () =>
      useAuthenticationLogic({
        appId: 'test-app-id',
        platform: 'web',
        deviceInfo: 'test',
        canCreatePasskey: true,
        onAuthenticationSuccess,
        ...options,
      }),
    { wrapper: createWrapper(client) },
  );
  return { client, onAuthenticationSuccess, hook };
}

async function register(hook: ReturnType<typeof setUp>['hook']) {
  act(() => {
    hook.result.current.setRegEmail('nia@example.com');
    hook.result.current.setRegPassword('password1');
    hook.result.current.setRegConfirmPassword('password1');
  });
  await act(async () => {
    await hook.result.current.handleRegister();
  });
}

describe('shouldOfferPasskeySetup', () => {
  const all = { isNewSignup: true, offerPasskeySetup: true, canCreatePasskey: true, appPasskeyEnabled: true };

  it('offers the step when every condition holds', () => {
    expect(shouldOfferPasskeySetup(all)).toBe(true);
  });

  it.each([
    ['an existing user signing in', { isNewSignup: false }],
    ['host opted out', { offerPasskeySetup: false }],
    ['device cannot create passkeys', { canCreatePasskey: false }],
    ['passkeys disabled for the app', { appPasskeyEnabled: false }],
    [
      'nothing holds',
      { isNewSignup: false, offerPasskeySetup: false, canCreatePasskey: false, appPasskeyEnabled: false },
    ],
  ])('skips the step when %s', (_label, change) => {
    expect(shouldOfferPasskeySetup({ ...all, ...change })).toBe(false);
  });
});

describe('useAuthenticationLogic: passkey setup after sign-up', () => {
  it('holds a new signup on the passkey step and reports success once on finish', async () => {
    const { hook, onAuthenticationSuccess, client } = setUp();

    await register(hook);

    expect(hook.result.current.view).toBe('passkeySetup');
    expect(client.auth.isPasskeyEnabled).toHaveBeenCalledWith('test-app-id');
    expect(onAuthenticationSuccess).not.toHaveBeenCalled();

    act(() => hook.result.current.finishPasskeySetup());
    act(() => hook.result.current.finishPasskeySetup());

    expect(onAuthenticationSuccess).toHaveBeenCalledOnce();
    expect(onAuthenticationSuccess.mock.calls[0][0].userId).toBe('user-1');
    expect(hook.result.current.view).toBe('login');
  });

  it('switches Skip to Continue once a passkey changes', async () => {
    const { hook } = setUp();
    await register(hook);

    expect(hook.result.current.passkeyAdded).toBe(false);
    act(() => hook.result.current.handlePasskeySetupChanged());
    expect(hook.result.current.passkeyAdded).toBe(true);
  });

  it('never offers the step to an existing user signing in', async () => {
    const { hook, onAuthenticationSuccess, client } = setUp();
    act(() => {
      hook.result.current.setUsername('nia@example.com');
      hook.result.current.setPassword('password1');
    });
    await act(async () => {
      await hook.result.current.handleLogin();
    });

    expect(onAuthenticationSuccess).toHaveBeenCalledOnce();
    expect(client.auth.isPasskeyEnabled).not.toHaveBeenCalled();
    expect(hook.result.current.view).toBe('login');
  });

  it.each([
    ['the host opted out', { offerPasskeySetupOnSignup: false }],
    ['the device cannot create passkeys', { canCreatePasskey: false }],
  ])('reports success straight after registration when %s', async (_label, options) => {
    const { hook, onAuthenticationSuccess } = setUp(options);
    await register(hook);

    expect(onAuthenticationSuccess).toHaveBeenCalledOnce();
    expect(hook.result.current.view).not.toBe('passkeySetup');
  });

  it("falls back to the client's appId, as the embedded passkey manager does", async () => {
    const { hook, client } = setUp({ appId: undefined });
    await register(hook);

    expect(client.auth.isPasskeyEnabled).toHaveBeenCalledWith('test-app-id');
    expect(hook.result.current.view).toBe('passkeySetup');
  });

  it('reports success when passkeys are disabled for the app', async () => {
    const { hook, onAuthenticationSuccess, client } = setUp();
    client.auth.isPasskeyEnabled = vi.fn().mockResolvedValue(false);
    await register(hook);

    expect(onAuthenticationSuccess).toHaveBeenCalledOnce();
    expect(hook.result.current.view).not.toBe('passkeySetup');
  });

  it('reports success when the enabled check fails, so sign-in is never blocked', async () => {
    const { hook, onAuthenticationSuccess, client } = setUp();
    client.auth.isPasskeyEnabled = vi.fn().mockRejectedValue(new Error('network'));
    await register(hook);

    expect(onAuthenticationSuccess).toHaveBeenCalledOnce();
    expect(hook.result.current.errorMessage).toBe('');
  });

  it('runs required two-factor enrollment first, then offers the passkey', async () => {
    const { hook, onAuthenticationSuccess, client } = setUp({}, authResponse({ requiresTwoFactorEnrollment: true }));
    client.session.completeTwoFactorEnrollment = vi.fn().mockResolvedValue(true);

    await register(hook);
    expect(hook.result.current.view).toBe('twoFactorEnrollment');
    expect(client.auth.isPasskeyEnabled).not.toHaveBeenCalled();

    await act(async () => {
      await hook.result.current.handleTwoFactorEnrollmentComplete();
    });

    await waitFor(() => expect(hook.result.current.view).toBe('passkeySetup'));
    expect(onAuthenticationSuccess).not.toHaveBeenCalled();
  });

  it('drops the signup mark when the host takes over two-factor enrollment', async () => {
    const onTwoFactorEnrollmentRequired = vi.fn();
    const { hook, onAuthenticationSuccess, client } = setUp(
      { onTwoFactorEnrollmentRequired },
      authResponse({ requiresTwoFactorEnrollment: true }),
    );

    await register(hook);
    expect(onTwoFactorEnrollmentRequired).toHaveBeenCalledOnce();

    // A later sign-in in the same component is not a signup.
    await act(async () => {
      await client.session.logout();
    });
    act(() => {
      hook.result.current.setUsername('nia@example.com');
      hook.result.current.setPassword('password1');
    });
    await act(async () => {
      await hook.result.current.handleLogin();
    });

    expect(client.auth.isPasskeyEnabled).not.toHaveBeenCalled();
    expect(onAuthenticationSuccess).toHaveBeenCalledOnce();
  });

  it('does not treat a sign-in by a different user as the signup', async () => {
    const { hook, onAuthenticationSuccess, client } = setUp(
      {},
      authResponse({
        requiresDisclaimerAcceptance: true,
        pendingDisclaimers: [{ disclaimerId: 'd1', versionId: 'v1' } as never],
      }),
    );

    await register(hook);
    expect(hook.result.current.view).toBe('disclaimers');

    // The new user walks away; someone else signs in.
    client.auth.login = vi.fn().mockResolvedValue(authResponse({ userId: 'user-2' }));
    act(() => hook.result.current.setView('login'));
    await act(async () => {
      await hook.result.current.handleLogin();
    });

    expect(client.auth.isPasskeyEnabled).not.toHaveBeenCalled();
    expect(onAuthenticationSuccess).toHaveBeenCalledOnce();
    expect(onAuthenticationSuccess.mock.calls[0][0].userId).toBe('user-2');
  });
});
