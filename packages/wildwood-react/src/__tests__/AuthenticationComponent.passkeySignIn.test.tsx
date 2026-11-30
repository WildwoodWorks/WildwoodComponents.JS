import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { AuthenticationResponse, AuthProvider } from '@wildwood/core';
import { AuthenticationComponent } from '../components/authentication/AuthenticationComponent.js';
import { getPasskeyAssertion } from '../components/security/webauthn.js';
import { createTestClient, createWrapper } from './testUtils.js';

// "Sign in with Passkey" on the login view (counterpart of .NET Blazor's HandlePasskeyLogin).

function response(): AuthenticationResponse {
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
  };
}

function setUp(
  props: { showPasskeySignIn?: boolean; withCeremony?: boolean } = {},
  { passkeyEnabled = true, providers = [] as AuthProvider[] } = {},
) {
  const { withCeremony = true, ...rest } = props;
  const client = createTestClient();
  client.auth.getAuthenticationConfiguration = vi.fn().mockResolvedValue(null);
  client.auth.getCaptchaConfiguration = vi.fn().mockResolvedValue(null);
  client.auth.getAvailableProviders = vi.fn().mockResolvedValue(providers);
  client.auth.isPasskeyEnabled = vi.fn().mockResolvedValue(passkeyEnabled);
  client.auth.getPasskeyAuthenticationOptions = vi.fn().mockResolvedValue({ challenge: 'c1' });
  client.auth.verifyPasskeyAuthentication = vi.fn().mockResolvedValue(response());
  client.session.login = vi.fn().mockResolvedValue(undefined);
  // jsdom has no WebAuthn, so the host's ceremony is what makes this device able to sign in.
  const authenticatePasskeyCredential = vi.fn().mockResolvedValue({ id: 'cred-1', response: {} });
  const onAuthenticationSuccess = vi.fn();
  const view = render(
    <AuthenticationComponent
      appId="test-app-id"
      onAuthenticationSuccess={onAuthenticationSuccess}
      authenticatePasskeyCredential={withCeremony ? authenticatePasskeyCredential : undefined}
      {...rest}
    />,
    { wrapper: createWrapper(client) },
  );
  return { client, authenticatePasskeyCredential, onAuthenticationSuccess, container: view.container };
}

describe('AuthenticationComponent: passkey sign-in', () => {
  it('shows the button and signs in with it', async () => {
    const { client, authenticatePasskeyCredential, onAuthenticationSuccess, container } = setUp();

    const button = await screen.findByRole('button', { name: 'Sign in with Passkey' });
    expect(button.hasAttribute('data-ww-passkey-signin')).toBe(true);
    expect(container.querySelector('.ww-auth-divider')).not.toBeNull();

    fireEvent.click(button);

    await waitFor(() => expect(onAuthenticationSuccess).toHaveBeenCalledTimes(1));
    expect(client.auth.getPasskeyAuthenticationOptions).toHaveBeenCalledWith('test-app-id');
    expect(authenticatePasskeyCredential).toHaveBeenCalledWith({ challenge: 'c1' });
    expect(client.auth.verifyPasskeyAuthentication).toHaveBeenCalledWith('test-app-id', {
      id: 'cred-1',
      response: {},
    });
  });

  it('shows nothing when passkeys are disabled for the app', async () => {
    const { client, container } = setUp({}, { passkeyEnabled: false });
    await waitFor(() => expect(client.auth.isPasskeyEnabled).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Sign in with Passkey' })).toBeNull();
    expect(container.querySelector('.ww-auth-divider')).toBeNull();
  });

  it('shows nothing when the host turns it off', async () => {
    const { client } = setUp({ showPasskeySignIn: false });
    await waitFor(() => expect(client.auth.getAvailableProviders).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Sign in with Passkey' })).toBeNull();
    expect(client.auth.isPasskeyEnabled).not.toHaveBeenCalled();
  });

  it('shows nothing without WebAuthn or a host ceremony', async () => {
    const { client } = setUp({ withCeremony: false });
    await waitFor(() => expect(client.auth.getAvailableProviders).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Sign in with Passkey' })).toBeNull();
  });

  it('never renders the Passkey provider as a social button', async () => {
    setUp(
      {},
      {
        providers: [
          { name: 'Google', displayName: 'Google' },
          { name: 'Passkey', displayName: 'Passkey' },
        ] as AuthProvider[],
      },
    );

    expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Sign in with Passkey' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /passkey/i })).toHaveLength(1);
  });
});

describe('getPasskeyAssertion', () => {
  const originalCredentials = Object.getOwnPropertyDescriptor(navigator, 'credentials');

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalCredentials) Object.defineProperty(navigator, 'credentials', originalCredentials);
    else delete (navigator as unknown as Record<string, unknown>).credentials;
  });

  function stubWebAuthn(get: ReturnType<typeof vi.fn>) {
    vi.stubGlobal('PublicKeyCredential', function PublicKeyCredential() {});
    Object.defineProperty(navigator, 'credentials', { value: { get }, configurable: true });
  }

  const bytes = (...b: number[]) => new Uint8Array(b).buffer;

  it('builds the request from the server options and returns base64url JSON', async () => {
    const get = vi.fn().mockResolvedValue({
      rawId: bytes(1, 2, 3),
      type: 'public-key',
      response: {
        clientDataJSON: bytes(4),
        authenticatorData: bytes(5),
        signature: bytes(6),
        userHandle: null,
      },
      getClientExtensionResults: () => ({}),
    });
    stubWebAuthn(get);

    const result = (await getPasskeyAssertion({
      challenge: 'AQID',
      rpId: 'example.com',
      allowCredentials: [{ type: 'public-key', id: 'AQID' }],
    })) as Record<string, unknown>;

    const publicKey = get.mock.calls[0][0].publicKey;
    expect(publicKey.rpId).toBe('example.com');
    expect(publicKey.userVerification).toBe('preferred');
    expect(publicKey.timeout).toBe(60000);
    expect(new Uint8Array(publicKey.challenge)).toEqual(new Uint8Array([1, 2, 3]));
    expect(publicKey.allowCredentials).toHaveLength(1);
    expect(result).toEqual({
      id: 'AQID',
      rawId: 'AQID',
      type: 'public-key',
      response: { clientDataJSON: 'BA', authenticatorData: 'BQ', signature: 'Bg', userHandle: null },
      clientExtensionResults: {},
    });
  });

  it('keeps the cancel name so the sign-in stays silent', async () => {
    const cancel = new Error('not allowed');
    cancel.name = 'NotAllowedError';
    stubWebAuthn(vi.fn().mockRejectedValue(cancel));

    await expect(getPasskeyAssertion({ challenge: 'AQID' })).rejects.toMatchObject({ name: 'NotAllowedError' });
  });

  it('treats an empty result as a cancel', async () => {
    stubWebAuthn(vi.fn().mockResolvedValue(null));

    await expect(getPasskeyAssertion({ challenge: 'AQID' })).rejects.toMatchObject({ name: 'NotAllowedError' });
  });

  it('refuses without WebAuthn', async () => {
    await expect(getPasskeyAssertion({ challenge: 'AQID' })).rejects.toThrow('WebAuthn is not supported');
  });
});
