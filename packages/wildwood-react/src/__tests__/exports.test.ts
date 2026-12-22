import { describe, it, expect } from 'vitest';
import * as WildwoodReact from '../index.js';

describe('@wildwood/react exports', () => {
  // Provider
  it('exports WildwoodProvider', () => {
    expect(WildwoodReact.WildwoodProvider).toBeDefined();
  });

  // Hooks
  it('exports useWildwood', () => {
    expect(WildwoodReact.useWildwood).toBeDefined();
  });
  it('exports useAuth', () => {
    expect(WildwoodReact.useAuth).toBeDefined();
  });
  it('exports useSession', () => {
    expect(WildwoodReact.useSession).toBeDefined();
  });
  it('exports useAI', () => {
    expect(WildwoodReact.useAI).toBeDefined();
  });
  it('exports useMessaging', () => {
    expect(WildwoodReact.useMessaging).toBeDefined();
  });
  it('exports usePayment', () => {
    expect(WildwoodReact.usePayment).toBeDefined();
  });
  it('exports useTwoFactor', () => {
    expect(WildwoodReact.useTwoFactor).toBeDefined();
  });
  it('exports useDisclaimer', () => {
    expect(WildwoodReact.useDisclaimer).toBeDefined();
  });
  it('exports useFeedback', () => {
    expect(WildwoodReact.useFeedback).toBeDefined();
  });
  it('exports the registration funnel helpers', () => {
    expect(typeof WildwoodReact.useSignupFunnel).toBe('function');
    expect(typeof WildwoodReact.signupErrorCategory).toBe('function');
    expect(typeof WildwoodReact.signupErrorCategoryFromCode).toBe('function');
    expect(typeof WildwoodReact.signupPlanKey).toBe('function');
    expect(typeof WildwoodReact.trackSignupFunnel).toBe('function');
    expect(WildwoodReact.SIGNUP_ERROR_CATEGORIES).toContain('email_taken');
  });

  it('exports useAttribution', () => {
    expect(WildwoodReact.useAttribution).toBeDefined();
  });
  it('exports useAppTier', () => {
    expect(WildwoodReact.useAppTier).toBeDefined();
  });
  it('exports useNotifications', () => {
    expect(WildwoodReact.useNotifications).toBeDefined();
  });
  it('exports useNotificationInbox', () => {
    expect(WildwoodReact.useNotificationInbox).toBeDefined();
  });
  it('exports useNotificationPreferences', () => {
    expect(WildwoodReact.useNotificationPreferences).toBeDefined();
  });
  it('exports useBrowserNotifications', () => {
    expect(WildwoodReact.useBrowserNotifications).toBeDefined();
  });
  it('exports NotificationsBell', () => {
    expect(WildwoodReact.NotificationsBell).toBeDefined();
  });
  it('exports NotificationList', () => {
    expect(WildwoodReact.NotificationList).toBeDefined();
  });
  it('exports NotificationPreferences', () => {
    expect(WildwoodReact.NotificationPreferences).toBeDefined();
  });
  it('exports useTheme', () => {
    expect(WildwoodReact.useTheme).toBeDefined();
  });
  it('exports useCaptcha', () => {
    expect(WildwoodReact.useCaptcha).toBeDefined();
  });
  it('exports useWildwoodComponent', () => {
    expect(WildwoodReact.useWildwoodComponent).toBeDefined();
  });
  it('exports usePlatformDetection', () => {
    expect(WildwoodReact.usePlatformDetection).toBeDefined();
  });

  // Components
  it('exports AuthenticationComponent', () => {
    expect(WildwoodReact.AuthenticationComponent).toBeDefined();
  });
  it('exports AIChatComponent', () => {
    expect(WildwoodReact.AIChatComponent).toBeDefined();
  });
  it('exports AIProxyComponent', () => {
    expect(WildwoodReact.AIProxyComponent).toBeDefined();
  });
  it('exports AIFlowComponent', () => {
    expect(WildwoodReact.AIFlowComponent).toBeDefined();
  });
  it('exports useAIFlow', () => {
    expect(WildwoodReact.useAIFlow).toBeDefined();
  });
  it('exports SecureMessagingComponent', () => {
    expect(WildwoodReact.SecureMessagingComponent).toBeDefined();
  });
  it('exports PaymentComponent', () => {
    expect(WildwoodReact.PaymentComponent).toBeDefined();
  });
  it('exports PaymentFormComponent', () => {
    expect(WildwoodReact.PaymentFormComponent).toBeDefined();
  });
  it('exports SubscriptionAdminComponent', () => {
    expect(WildwoodReact.SubscriptionAdminComponent).toBeDefined();
  });
  it('exports NotificationComponent', () => {
    expect(WildwoodReact.NotificationComponent).toBeDefined();
  });
  it('exports NotificationToastComponent', () => {
    expect(WildwoodReact.NotificationToastComponent).toBeDefined();
  });
  it('exports TwoFactorSettingsComponent', () => {
    expect(WildwoodReact.TwoFactorSettingsComponent).toBeDefined();
  });
  it('exports DisclaimerComponent', () => {
    expect(WildwoodReact.DisclaimerComponent).toBeDefined();
  });
  it('exports FeedbackComponent', () => {
    expect(WildwoodReact.FeedbackComponent).toBeDefined();
  });
  it('exports AppTierComponent', () => {
    expect(WildwoodReact.AppTierComponent).toBeDefined();
  });
  it('exports TokenRegistrationComponent', () => {
    expect(WildwoodReact.TokenRegistrationComponent).toBeDefined();
  });
  it('exports RegistrationAndSubscriptionComponent', () => {
    expect(WildwoodReact.RegistrationAndSubscriptionComponent).toBeDefined();
  });
  it('exports RegistrationSubscriptionPricing', () => {
    expect(WildwoodReact.RegistrationSubscriptionPricing).toBeDefined();
  });
  it('exports RegistrationSubscriptionSignup', () => {
    expect(WildwoodReact.RegistrationSubscriptionSignup).toBeDefined();
  });
  it('exports RegistrationSubscriptionManage', () => {
    expect(WildwoodReact.RegistrationSubscriptionManage).toBeDefined();
  });
  it('exports PaymentModal', () => {
    expect(WildwoodReact.PaymentModal).toBeDefined();
  });
  it('exports usePlanChangeFlow', () => {
    expect(WildwoodReact.usePlanChangeFlow).toBeDefined();
  });
  it('exports CancelResultNotice', () => {
    expect(WildwoodReact.CancelResultNotice).toBeDefined();
  });
  it('exports ClosedNotice', () => {
    expect(WildwoodReact.ClosedNotice).toBeDefined();
  });
  it('exports the registration + subscription label defaults', () => {
    expect(WildwoodReact.DEFAULT_REGISTRATION_SUBSCRIPTION_LABELS.pricingUnavailable).toBe(
      'Pricing is unavailable right now',
    );
    expect(WildwoodReact.formatRegistrationSubscriptionLabel).toBeDefined();
  });
  it('exports the registration + subscription hooks', () => {
    expect(WildwoodReact.usePublicCatalog).toBeDefined();
    expect(WildwoodReact.invalidatePublicCatalog).toBeDefined();
    expect(WildwoodReact.seedPublicCatalog).toBeDefined();
    expect(WildwoodReact.clearPublicCatalogCache).toBeDefined();
    expect(WildwoodReact.useRegistrationMode).toBeDefined();
    expect(WildwoodReact.useRegistrationSubscription).toBeDefined();
    expect(WildwoodReact.useSubscriptionAdmin).toBeDefined();
  });
  it('exports LoadingSpinner', () => {
    expect(WildwoodReact.LoadingSpinner).toBeDefined();
  });
  it('exports ErrorBoundary', () => {
    expect(WildwoodReact.ErrorBoundary).toBeDefined();
  });
  // Account deletion
  it('exports the account deletion component, banner, hook and download helper', () => {
    expect(WildwoodReact.AccountDeletionComponent).toBeDefined();
    expect(WildwoodReact.PendingDeletionBanner).toBeDefined();
    expect(WildwoodReact.useAccountDeletion).toBeDefined();
    expect(WildwoodReact.downloadAccountExport).toBeDefined();
  });
});
