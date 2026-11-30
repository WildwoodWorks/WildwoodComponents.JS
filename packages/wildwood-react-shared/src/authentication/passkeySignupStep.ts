/**
 * Decides whether AuthenticationComponent offers the optional "add a passkey" step after a new
 * account signs in for the first time. Kept pure so the rule can be pinned without a renderer.
 * Port of .NET `PasskeySignupStep.ShouldOffer`.
 */
export interface PasskeySignupStepInput {
  /** The completing sign-in came from this component's registration path. */
  isNewSignup: boolean;
  /** The component's `offerPasskeySetupOnSignup` prop. */
  offerPasskeySetup: boolean;
  /**
   * This device can create a passkey: on the web, WebAuthn is available (or the host supplied a
   * creation ceremony); on React Native and Swift, the host injected a creation ceremony.
   */
  canCreatePasskey: boolean;
  /** The server reports passkeys enabled for the app (system, company and app layers all agree). */
  appPasskeyEnabled: boolean;
}

/** The step is offered only when every condition holds. */
export function shouldOfferPasskeySetup(input: PasskeySignupStepInput): boolean {
  return input.isNewSignup && input.offerPasskeySetup && input.canCreatePasskey && input.appPasskeyEnabled;
}
