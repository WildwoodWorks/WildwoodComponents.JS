/**
 * "Sign in with Passkey" on the React Native login view. The shared hook's behaviour (the rule, the
 * flow, a silent cancel, the Passkey provider filter) is tested in @wildwood/react, which renders
 * the hook. This package ships no component renderer under vitest, so these are source guards that
 * the view wires the hook the way the rule says, as testIdContract.test.ts does for the signup view.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(resolve(here, '../components/AuthenticationComponent.tsx'), 'utf8');

describe('AuthenticationComponent: passkey sign-in (React Native)', () => {
  it('hands the host ceremony and opt-out to the shared hook', () => {
    expect(source).toMatch(
      /useAuthenticationLogic\(\{[\s\S]*showPasskeySignIn,[\s\S]*authenticatePasskeyCredential,[\s\S]*\}\)/,
    );
    expect(source).toMatch(/showPasskeySignIn = true/);
  });

  it('renders the button only when the hook says passkey sign-in is available', () => {
    const button = source.indexOf('testID="passkey-sign-in"');
    expect(button).toBeGreaterThan(-1);
    const gate = source.lastIndexOf('{passkeySignInAvailable && (', button);
    expect(gate).toBeGreaterThan(-1);
    expect(source.slice(gate, button)).not.toMatch(/\)\}/);
  });

  it('runs the shared sign-in when pressed', () => {
    const button = source.indexOf('testID="passkey-sign-in"');
    const press = source.indexOf('handlePasskeySignIn()', button);
    expect(press).toBeGreaterThan(button);
    expect(source.slice(button, press)).not.toMatch(/<\/Pressable>/);
  });

  it('shows the divider for the passkey button even when no social provider is wired', () => {
    expect(source).toMatch(/\(passkeySignInAvailable \|\| showSocialProviders\) && \(/);
  });

  it('keeps social providers behind the host browser step', () => {
    expect(source).toMatch(/const showSocialProviders = providers\.length > 0 && !!onProviderSignIn;/);
  });
});
