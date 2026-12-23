// @wildwood/react-shared - Shared hooks for @wildwood/react and @wildwood/react-native

// Provider
export { WildwoodContext } from './provider/WildwoodContext.js';

// Hooks
export { useWildwood } from './hooks/useWildwood.js';
export { useAuth } from './hooks/useAuth.js';
export type { UseAuthReturn } from './hooks/useAuth.js';
export { useSession } from './hooks/useSession.js';
export type { UseSessionReturn } from './hooks/useSession.js';
export { useAI } from './hooks/useAI.js';
export type { UseAIReturn } from './hooks/useAI.js';
// Backend-orchestrated SSE chat transport (WS6C)
export { streamOrchestratedChat, createSseParser, dispatchSseFrame } from './ai/orchestratedChat.js';
export type {
  OrchestratedChatMessage,
  OrchestratedChatRequest,
  OrchestratedChatResult,
  OrchestratedChatHandlers,
  OrchestratedPendingToolCall,
  OrchestratedToolActivity,
  StreamOrchestratedChatOptions,
  SseFrame,
} from './ai/orchestratedChat.js';
export { useAIFlow } from './hooks/useAIFlow.js';
export type { UseAIFlowOptions, UseAIFlowReturn } from './hooks/useAIFlow.js';
export { useDocuments } from './hooks/useDocuments.js';
export type { UseDocumentsOptions, UseDocumentsReturn } from './hooks/useDocuments.js';
export { useAIFlowSubscriptions } from './hooks/useAIFlowSubscriptions.js';
export type { UseAIFlowSubscriptionsOptions, UseAIFlowSubscriptionsReturn } from './hooks/useAIFlowSubscriptions.js';
export { useAppTier } from './hooks/useAppTier.js';
export type { UseAppTierReturn } from './hooks/useAppTier.js';
export { useFeatures, clearFeatureCache, invalidateFeatures } from './hooks/useFeatures.js';
export type { UseFeaturesReturn } from './hooks/useFeatures.js';
export { useMessaging } from './hooks/useMessaging.js';
export type { UseMessagingReturn } from './hooks/useMessaging.js';
export { usePayment } from './hooks/usePayment.js';
export type { UsePaymentReturn } from './hooks/usePayment.js';
export { useSubscriptionAdmin } from './hooks/useSubscriptionAdmin.js';
export type { UseSubscriptionAdminReturn } from './hooks/useSubscriptionAdmin.js';
// Subscription status display constants shared by the web and native status panels
export {
  STATUS_LABEL,
  CANCELLABLE_STATUSES,
  ACCESS_GRANTING_STATUSES,
  grantsAccess,
  pendingCancellationNotice,
} from './subscription/statusDisplay.js';
export type { EntitlementsChangedReason } from './subscription/entitlements.js';
export { useTwoFactor } from './hooks/useTwoFactor.js';
export type { UseTwoFactorReturn } from './hooks/useTwoFactor.js';
export { useTwoFactorLogic } from './hooks/useTwoFactorLogic.js';
export { useTwoFactorEnrollmentRequired } from './hooks/useTwoFactorEnrollmentRequired.js';
export { usePasskeyManagement, passkeyDisplayName } from './hooks/usePasskeyManagement.js';
export { useAccountDeletion, deletionEndedSessions, formatDeletionDate } from './hooks/useAccountDeletion.js';
export type { UseAccountDeletionOptions, UseAccountDeletionReturn } from './hooks/useAccountDeletion.js';
export { chatSessionToAdopt } from './hooks/chatSession.js';
export type {
  PasskeyCredentialCreator,
  UsePasskeyManagementOptions,
  UsePasskeyManagementReturn,
} from './hooks/usePasskeyManagement.js';
export type { UseTwoFactorEnrollmentRequiredReturn } from './hooks/useTwoFactorEnrollmentRequired.js';
export type {
  UseTwoFactorLogicOptions,
  UseTwoFactorLogicReturn,
  TwoFactorSettingsView,
} from './hooks/useTwoFactorLogic.js';
export { useDisclaimer } from './hooks/useDisclaimer.js';
export type { UseDisclaimerReturn } from './hooks/useDisclaimer.js';
export { useConsent } from './hooks/useConsent.js';
export type { UseConsentReturn } from './hooks/useConsent.js';
export { useAttribution } from './hooks/useAttribution.js';
export type { UseAttributionReturn } from './hooks/useAttribution.js';
export { useFeedback } from './hooks/useFeedback.js';
export type { UseFeedbackReturn } from './hooks/useFeedback.js';
export { useCaptcha } from './hooks/useCaptcha.js';
export type { UseCaptchaReturn } from './hooks/useCaptcha.js';
export { useNotifications } from './hooks/useNotifications.js';
export type { UseNotificationsReturn } from './hooks/useNotifications.js';
// Backend-connected notification inbox (distinct from the useNotifications toast queue)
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
export { useExternalApi } from './hooks/useExternalApi.js';
export type { ExternalApiClient, ExternalApiClientOptions } from './hooks/useExternalApi.js';
export { useUsageDashboard } from './hooks/useUsageDashboard.js';
export type { UseUsageDashboardReturn, UseUsageDashboardOptions } from './hooks/useUsageDashboard.js';
export { useWildwoodComponent } from './hooks/useWildwoodComponent.js';
export type { UseWildwoodComponentReturn } from './hooks/useWildwoodComponent.js';
export { usePlatformDetection } from './hooks/usePlatformDetection.js';
export type { UsePlatformDetectionReturn } from './hooks/usePlatformDetection.js';
export { resolveRegistrationAccess } from './authentication/registrationAccess.js';
export type { RegistrationAccess } from './authentication/registrationAccess.js';
export { shouldOfferPasskeySetup } from './authentication/passkeySignupStep.js';
export type { PasskeySignupStepInput } from './authentication/passkeySignupStep.js';
export {
  shouldShowPasskeySignIn,
  isPasskeyCancellation,
  isPasskeyProvider,
  PASSKEY_SIGN_IN_UNFINISHED_NOTE,
} from './authentication/passkeySignIn.js';
export type { PasskeyCredentialAuthenticator, PasskeySignInInput } from './authentication/passkeySignIn.js';
export { useAuthenticationLogic } from './hooks/useAuthenticationLogic.js';
export type {
  AuthView,
  UseAuthenticationLogicOptions,
  UseAuthenticationLogicReturn,
} from './hooks/useAuthenticationLogic.js';

// ---------------------------------------------------------------------------
// Registration & Subscription — the DOM-free logic layer
// ---------------------------------------------------------------------------

// How a signup screen may offer registration, from the app's live authentication settings.
export { resolveSignupRegistrationMode } from './authentication/registrationMode.js';
export type {
  SignupTokenMode,
  SignupRegistrationMode,
  SignupRegistrationSettings,
  ResolveSignupRegistrationModeOptions,
} from './authentication/registrationMode.js';
export { useRegistrationMode } from './hooks/useRegistrationMode.js';
export type { UseRegistrationModeOptions, UseRegistrationModeReturn } from './hooks/useRegistrationMode.js';
export {
  usePublicCatalog,
  invalidatePublicCatalog,
  clearPublicCatalogCache,
  seedPublicCatalog,
} from './hooks/usePublicCatalog.js';
export type { UsePublicCatalogOptions, UsePublicCatalogReturn } from './hooks/usePublicCatalog.js';
export { useRegistrationSubscription } from './hooks/useRegistrationSubscription.js';
export type {
  UseRegistrationSubscriptionOptions,
  UseRegistrationSubscriptionReturn,
} from './hooks/useRegistrationSubscription.js';

// Pure state machines. No React, no client — the hooks and views drive them, and step tokens make
// StrictMode double-invocations and duplicated callbacks no-ops.
export { issueStepToken, isCurrentStep } from './registrationSubscription/stepTokens.js';
export type { StepToken } from './registrationSubscription/stepTokens.js';
export {
  signupTransition,
  initialSignupState,
  signupPlanNeedsPayment,
} from './registrationSubscription/signupMachine.js';
export type {
  SignupStep,
  SignupState,
  SignupEvent,
  SignupSelection,
  SignupTokenGrant,
  SignupPackStatus,
  SignupPackOutcome,
  SignupOutcome,
  SignupOutcomeTier,
  SignupCatalogNames,
  SignupMachineOptions,
  SignupPaymentOrder,
  ResolvedSignupOptions,
} from './registrationSubscription/signupMachine.js';
export {
  packCheckoutTransition,
  initialPackCheckoutState,
  currentPackCheckoutItem,
} from './registrationSubscription/packCheckoutMachine.js';
export type {
  PackCheckoutStep,
  PackCheckoutState,
  PackCheckoutEvent,
  PackCheckoutMachineOptions,
} from './registrationSubscription/packCheckoutMachine.js';
export {
  planChangeTransition,
  initialPlanChangeState,
  MAX_PLAN_CHANGE_COMPLETE_ATTEMPTS,
} from './registrationSubscription/planChangeMachine.js';
export type {
  PlanChangeStep,
  PlanChangeState,
  PlanChangeEvent,
  PlanChangeMachineOptions,
} from './registrationSubscription/planChangeMachine.js';

// Copy. Every string the registration + subscription surfaces say, and the two functions that
// layer a host's overrides onto it and fill its `{placeholder}` slots.
export {
  DEFAULT_LABELS as DEFAULT_REGISTRATION_SUBSCRIPTION_LABELS,
  formatLabel as formatRegistrationSubscriptionLabel,
  resolveLabels as resolveRegistrationSubscriptionLabels,
} from './registrationSubscription/labels.js';
export type { RegistrationSubscriptionLabels } from './registrationSubscription/labels.js';

// The shapes the flows speak in. A view's own props stay in the package that renders them.
export type {
  RegistrationSubscriptionError,
  PricingBilling,
  SignupPlanSelection,
  SignupPlanDefault,
  SignupPackSelection,
  PaymentRequiredArgs,
  TierSelectedEventArgs,
} from './registrationSubscription/types.js';

// The seam a stack with no payment SDK plugs into. See `paymentActions.ts` for what "no adapter"
// means for each flow.
export type { PaymentActionAdapter, PaymentActionOutcome } from './registrationSubscription/paymentActions.js';

// The drivers: the half of each flow that touches the world, shared by every React stack.
export {
  useSignupFunnel,
  signupErrorCategory,
  signupErrorCategoryFromCode,
  signupPlanKey,
  trackSignupFunnel,
  SIGNUP_ERROR_CATEGORIES,
} from './registrationSubscription/signupFunnel.js';
export type { SignupFunnel, SignupErrorCategory } from './registrationSubscription/signupFunnel.js';
export { useSignupFlow } from './registrationSubscription/useSignupFlow.js';
export type { SignupFlow, SignupFlowOptions, ResolvedPlan } from './registrationSubscription/useSignupFlow.js';
export { usePlanChangeFlow, COMPLETE_RETRY_DELAY_MS } from './registrationSubscription/usePlanChangeFlow.js';
export type { PlanChangeFlow, PlanChangeFlowOptions } from './registrationSubscription/usePlanChangeFlow.js';
export { usePackCheckoutFlow, toPackOutcomes } from './registrationSubscription/usePackCheckoutFlow.js';
export type { PackCheckoutFlow, PackCheckoutFlowOptions } from './registrationSubscription/usePackCheckoutFlow.js';
