// @wildwood/react - Public API

// Provider
export { WildwoodProvider } from './provider/WildwoodProvider.js';
export type { WildwoodProviderProps } from './provider/WildwoodProvider.js';
export { WildwoodContext } from './provider/WildwoodContext.js';

// Hooks
export { useWildwood } from './hooks/useWildwood.js';
export { useAuth } from './hooks/useAuth.js';
export type { UseAuthReturn } from './hooks/useAuth.js';
export { useSession } from './hooks/useSession.js';
export type { UseSessionReturn } from './hooks/useSession.js';
export { useNotifications } from './hooks/useNotifications.js';
export type { UseNotificationsReturn } from './hooks/useNotifications.js';
export { useNotificationInbox } from './hooks/useNotificationInbox.js';
export type { UseNotificationInboxOptions, UseNotificationInboxReturn } from './hooks/useNotificationInbox.js';
export { useNotificationPreferences } from './hooks/useNotificationPreferences.js';
export type {
  UseNotificationPreferencesOptions,
  UseNotificationPreferencesReturn,
} from './hooks/useNotificationPreferences.js';
export { useBrowserNotifications } from './hooks/useBrowserNotifications.js';
export type { UseBrowserNotificationsReturn } from './hooks/useBrowserNotifications.js';
export { useTheme } from './hooks/useTheme.js';
export type { UseThemeReturn } from './hooks/useTheme.js';
export { useAI } from './hooks/useAI.js';
export type { UseAIReturn } from './hooks/useAI.js';
export { useAIFlow } from './hooks/useAIFlow.js';
export type { UseAIFlowOptions, UseAIFlowReturn } from './hooks/useAIFlow.js';
export { useDocuments } from './hooks/useDocuments.js';
export type { UseDocumentsOptions, UseDocumentsReturn } from './hooks/useDocuments.js';
export { useAIFlowSubscriptions } from './hooks/useAIFlowSubscriptions.js';
export type { UseAIFlowSubscriptionsOptions, UseAIFlowSubscriptionsReturn } from './hooks/useAIFlowSubscriptions.js';
export { useMessaging } from './hooks/useMessaging.js';
export type { UseMessagingReturn } from './hooks/useMessaging.js';
export { usePayment } from './hooks/usePayment.js';
export type { UsePaymentReturn } from './hooks/usePayment.js';
export { useTwoFactor } from './hooks/useTwoFactor.js';
export type { UseTwoFactorReturn } from './hooks/useTwoFactor.js';
export { useTwoFactorEnrollmentRequired } from './hooks/useTwoFactorEnrollmentRequired.js';
export type { UseTwoFactorEnrollmentRequiredReturn } from './hooks/useTwoFactorEnrollmentRequired.js';
export { usePasskeyManagement, passkeyDisplayName } from './hooks/usePasskeyManagement.js';
export type {
  PasskeyCredentialCreator,
  UsePasskeyManagementOptions,
  UsePasskeyManagementReturn,
} from './hooks/usePasskeyManagement.js';
export { useAccountDeletion, deletionEndedSessions, formatDeletionDate } from './hooks/useAccountDeletion.js';
export type { UseAccountDeletionOptions, UseAccountDeletionReturn } from './hooks/useAccountDeletion.js';
export { useDisclaimer } from './hooks/useDisclaimer.js';
export type { UseDisclaimerReturn } from './hooks/useDisclaimer.js';
export { useConsent } from './hooks/useConsent.js';
export type { UseConsentReturn } from './hooks/useConsent.js';
export { useAttribution } from './hooks/useAttribution.js';
export type { UseAttributionReturn } from './hooks/useAttribution.js';
// Registration funnel events, for hosts that build their own registration form.
export {
  useSignupFunnel,
  signupErrorCategory,
  signupErrorCategoryFromCode,
  signupPlanKey,
  trackSignupFunnel,
  SIGNUP_ERROR_CATEGORIES,
} from '@wildwood/react-shared';
export type { SignupFunnel, SignupErrorCategory } from '@wildwood/react-shared';
export type { PasskeyCredentialAuthenticator } from '@wildwood/react-shared';
export { useFeedback } from './hooks/useFeedback.js';
export type { UseFeedbackReturn } from './hooks/useFeedback.js';
export { useAppTier } from './hooks/useAppTier.js';
export type { UseAppTierReturn } from './hooks/useAppTier.js';
export { useFeatures, clearFeatureCache, invalidateFeatures } from './hooks/useFeatures.js';
export type { UseFeaturesReturn } from './hooks/useFeatures.js';
export { useCaptcha } from './hooks/useCaptcha.js';
export type { UseCaptchaReturn } from './hooks/useCaptcha.js';
export { useWildwoodComponent } from './hooks/useWildwoodComponent.js';
export type { UseWildwoodComponentReturn } from './hooks/useWildwoodComponent.js';
export { usePlatformDetection } from './hooks/usePlatformDetection.js';
export type { UsePlatformDetectionReturn } from './hooks/usePlatformDetection.js';
export { useExternalApi } from './hooks/useExternalApi.js';
export type { ExternalApiClient, ExternalApiClientOptions } from './hooks/useExternalApi.js';
export { useUsageDashboard } from './hooks/useUsageDashboard.js';
export type { UseUsageDashboardReturn, UseUsageDashboardOptions } from './hooks/useUsageDashboard.js';
export { useSubscriptionAdmin } from './hooks/useSubscriptionAdmin.js';
export type { UseSubscriptionAdminReturn } from './hooks/useSubscriptionAdmin.js';
// Registration & subscription reads (the logic itself lives in @wildwood/react-shared)
export {
  usePublicCatalog,
  invalidatePublicCatalog,
  clearPublicCatalogCache,
  seedPublicCatalog,
} from './hooks/usePublicCatalog.js';
export type { UsePublicCatalogOptions, UsePublicCatalogReturn } from './hooks/usePublicCatalog.js';
export { useRegistrationMode } from './hooks/useRegistrationMode.js';
export type { UseRegistrationModeOptions, UseRegistrationModeReturn } from './hooks/useRegistrationMode.js';
export { useRegistrationSubscription } from './hooks/useRegistrationSubscription.js';
export type {
  UseRegistrationSubscriptionOptions,
  UseRegistrationSubscriptionReturn,
} from './hooks/useRegistrationSubscription.js';

// Routing
export { ProtectedRoute } from './components/routing/ProtectedRoute.js';
export type { ProtectedRouteProps } from './components/routing/ProtectedRoute.js';

// Components
export { AuthenticationComponent } from './components/authentication/AuthenticationComponent.js';
export type { AuthenticationComponentProps } from './components/authentication/AuthenticationComponent.js';
export { NotificationComponent } from './components/notifications/NotificationComponent.js';
export type { NotificationComponentProps } from './components/notifications/NotificationComponent.js';
export { NotificationToastComponent } from './components/notifications/NotificationToastComponent.js';
export type { NotificationToastComponentProps } from './components/notifications/NotificationToastComponent.js';
// Backend-connected notification inbox (bell + list + preferences)
export { NotificationsBell } from './components/notifications/NotificationsBell.js';
export type { NotificationsBellProps } from './components/notifications/NotificationsBell.js';
export { NotificationList } from './components/notifications/NotificationList.js';
export type { NotificationListProps } from './components/notifications/NotificationList.js';
export { NotificationPreferences } from './components/notifications/NotificationPreferences.js';
export type { NotificationPreferencesProps } from './components/notifications/NotificationPreferences.js';
export { TwoFactorSettingsComponent } from './components/twofactor/TwoFactorSettingsComponent.js';
export type { TwoFactorSettingsComponentProps } from './components/twofactor/TwoFactorSettingsComponent.js';
export { PasskeyManagementComponent } from './components/security/PasskeyManagementComponent.js';
export type { PasskeyManagementComponentProps } from './components/security/PasskeyManagementComponent.js';

// Account (delete my account, download my data)
export {
  AccountDeletionComponent,
  ACCOUNT_DELETION_CONFIRM_WORD,
} from './components/account/AccountDeletionComponent.js';
export type { AccountDeletionComponentProps } from './components/account/AccountDeletionComponent.js';
export { PendingDeletionBanner } from './components/account/PendingDeletionBanner.js';
export type { PendingDeletionBannerProps } from './components/account/PendingDeletionBanner.js';
export { downloadAccountExport } from './components/account/downloadExport.js';
export { DisclaimerComponent } from './components/disclaimer/DisclaimerComponent.js';
export type { DisclaimerComponentProps } from './components/disclaimer/DisclaimerComponent.js';
export { ConsentBanner } from './components/consent/ConsentBanner.js';
export type { ConsentBannerProps } from './components/consent/ConsentBanner.js';
export { FeedbackComponent } from './components/feedback/FeedbackComponent.js';
export type { FeedbackComponentProps } from './components/feedback/FeedbackComponent.js';
export { AppTierComponent } from './components/apptier/AppTierComponent.js';
export type { AppTierComponentProps } from './components/apptier/AppTierComponent.js';
export { AIChatComponent } from './components/ai/AIChatComponent.js';
export type { AIChatComponentProps } from './components/ai/AIChatComponent.js';
export { AIProxyComponent } from './components/ai/AIProxyComponent.js';
export type { AIProxyComponentProps } from './components/ai/AIProxyComponent.js';
export { AIFlowComponent } from './components/ai/AIFlowComponent.js';
export type { AIFlowComponentProps } from './components/ai/AIFlowComponent.js';
export { SecureMessagingComponent } from './components/messaging/SecureMessagingComponent.js';
export type { SecureMessagingComponentProps } from './components/messaging/SecureMessagingComponent.js';
export { PaymentComponent } from './components/payment/PaymentComponent.js';
export type { PaymentComponentProps } from './components/payment/PaymentComponent.js';
export { PaymentFormComponent } from './components/payment/PaymentFormComponent.js';
export type { PaymentFormComponentProps } from './components/payment/PaymentFormComponent.js';
export { SubscriptionAdminComponent } from './components/subscription/admin/SubscriptionAdminComponent.js';
export type {
  SubscriptionAdminComponentProps,
  SubscriptionAdminDisplayMode,
} from './components/subscription/admin/SubscriptionAdminComponent.js';
export { SubscriptionStatusPanel } from './components/subscription/admin/SubscriptionStatusPanel.js';
export type { SubscriptionStatusPanelProps } from './components/subscription/admin/SubscriptionStatusPanel.js';
export { TierPlansPanel } from './components/subscription/admin/TierPlansPanel.js';
export type { TierPlansPanelProps, TierSelectedEventArgs } from './components/subscription/admin/TierPlansPanel.js';
export { TierChangeConfirmationModal } from './components/subscription/TierChangeConfirmationModal.js';
export type { TierChangeConfirmationModalProps } from './components/subscription/TierChangeConfirmationModal.js';
export { CancelResultNotice } from './components/subscription/CancelResultNotice.js';
export type { CancelResultNoticeProps } from './components/subscription/CancelResultNotice.js';
export { FeaturesPanel } from './components/subscription/admin/FeaturesPanel.js';
export type { FeaturesPanelProps } from './components/subscription/admin/FeaturesPanel.js';
export { AddOnsPanel } from './components/subscription/admin/AddOnsPanel.js';
export type { AddOnsPanelProps, AddOnsPanelLabels } from './components/subscription/admin/AddOnsPanel.js';
export { UsageLimitsPanel } from './components/subscription/admin/UsageLimitsPanel.js';
export type { UsageLimitsPanelProps } from './components/subscription/admin/UsageLimitsPanel.js';
export { OverridesPanel } from './components/subscription/admin/OverridesPanel.js';
export type { OverridesPanelProps } from './components/subscription/admin/OverridesPanel.js';
export { TokenRegistrationComponent } from './components/registration/TokenRegistrationComponent.js';
export type { TokenRegistrationComponentProps } from './components/registration/TokenRegistrationComponent.js';
export { SignupWithSubscriptionComponent } from './components/registration/SignupWithSubscriptionComponent.js';
export type { SignupWithSubscriptionComponentProps } from './components/registration/SignupWithSubscriptionComponent.js';
export { UsageDashboardComponent } from './components/usage/UsageDashboardComponent.js';
export type { UsageDashboardComponentProps } from './components/usage/UsageDashboardComponent.js';
export { OverageSummaryComponent } from './components/usage/OverageSummaryComponent.js';
export type { OverageSummaryComponentProps } from './components/usage/OverageSummaryComponent.js';
export { PricingDisplayComponent } from './components/pricing/PricingDisplayComponent.js';
export type { PricingDisplayComponentProps } from './components/pricing/PricingDisplayComponent.js';

// Registration & Subscription — one component, three views
export { RegistrationAndSubscriptionComponent } from './components/registrationSubscription/RegistrationAndSubscriptionComponent.js';
export { RegistrationSubscriptionPricing } from './components/registrationSubscription/views/PricingView.js';
export { RegistrationSubscriptionSignup } from './components/registrationSubscription/views/SignupView.js';
export { RegistrationSubscriptionManage } from './components/registrationSubscription/views/ManageView.js';
export { ClosedNotice } from './components/registrationSubscription/parts/ClosedNotice.js';
export type { ClosedNoticeProps } from './components/registrationSubscription/parts/ClosedNotice.js';
// The card an upgrade needs, for a host building its own plan surface around the flow.
export { PaymentModal } from './components/registrationSubscription/parts/PaymentModal.js';
export type { PaymentModalProps } from './components/registrationSubscription/parts/PaymentModal.js';
export { usePlanChangeFlow } from './components/registrationSubscription/views/usePlanChangeFlow.js';
export type {
  PlanChangeFlow,
  PlanChangeFlowOptions,
} from './components/registrationSubscription/views/usePlanChangeFlow.js';
export {
  DEFAULT_LABELS as DEFAULT_REGISTRATION_SUBSCRIPTION_LABELS,
  formatLabel as formatRegistrationSubscriptionLabel,
} from './components/registrationSubscription/labels.js';
export type { RegistrationSubscriptionLabels } from './components/registrationSubscription/labels.js';
export type {
  RegistrationAndSubscriptionComponentProps,
  RegistrationSubscriptionView,
  RegistrationSubscriptionError,
  RegistrationSubscriptionCommonProps,
  RegistrationSubscriptionPricingProps,
  RegistrationSubscriptionSignupProps,
  RegistrationSubscriptionManageProps,
  PricingSelection,
  PricingBilling,
  PricingPackSelection,
  AddOnGroup,
  AddOnPresentation,
  SignupPlanSelection,
  SignupPlanDefault,
  SignupPackSelection,
  RegistrationClosedInfo,
  ManageLayout,
  ManageSection,
} from './components/registrationSubscription/types.js';
export { FeatureGate } from './components/gating/FeatureGate.js';
export type { FeatureGateProps } from './components/gating/FeatureGate.js';

// Tier Card (shared sub-components)
export { TierCard } from './components/tier/TierCard.js';
export type { TierCardProps } from './components/tier/TierCard.js';
export { TierCardHeader } from './components/tier/TierCardHeader.js';
export type { TierCardHeaderProps } from './components/tier/TierCardHeader.js';
export { TierCardFeatures } from './components/tier/TierCardFeatures.js';
export type { TierCardFeaturesProps } from './components/tier/TierCardFeatures.js';
export { TierCardLimits } from './components/tier/TierCardLimits.js';
export type { TierCardLimitsProps } from './components/tier/TierCardLimits.js';
export { TierCardFooter } from './components/tier/TierCardFooter.js';
export type { TierCardFooterProps } from './components/tier/TierCardFooter.js';

// Common Components
export { LoadingSpinner } from './components/common/LoadingSpinner.js';
export type { LoadingSpinnerProps } from './components/common/LoadingSpinner.js';
export { ErrorBoundary } from './components/common/ErrorBoundary.js';
export type { ErrorBoundaryProps } from './components/common/ErrorBoundary.js';

// Re-export core types that React consumers commonly need
export type {
  WildwoodConfig,
  WildwoodClient,
  AuthenticationResponse,
  LoginRequest,
  RegistrationRequest,
  RegistrationFormData,
  ThemeName,
  TwoFactorMethodInfo,
  TwoFactorVerifyResponse,
  AuthProvider,
  AuthenticationConfiguration,
  PendingDisclaimerModel,
  ToastNotification,
  NotificationType,
  AppNotification,
  AppNotificationStatus,
  UserNotificationPreference,
  AppTierModel,
  UserTierSubscriptionModel,
  PendingDisclaimersResponse,
  AIChatRequest,
  AIChatResponse,
  AISession,
  AISessionSummary,
  AIConfiguration,
  SpeechTranscriptionResult,
  MessageThread,
  SecureMessage,
  PlatformInfo,
  AppTierPricingModel,
  AppTierAddOnModel,
  UserAddOnSubscriptionModel,
  AppTierLimitStatusModel,
  AppFeatureDefinitionModel,
  PaymentCompletionResult,
  FeedbackWidgetConfig,
  SubmitFeedbackInput,
  SystemFeedback,
  FeedbackDuplicateCheck,
  FeedbackVoteResult,
} from '@wildwood/core';
