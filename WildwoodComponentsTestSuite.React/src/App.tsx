import { Routes, Route } from 'react-router-dom';
import { WildwoodProvider } from '@wildwood/react';
import { MainLayout } from './components/layout/MainLayout';
import { Home } from './pages/Home';
import { AuthenticationTest } from './pages/AuthenticationTest';
import { NotificationTest } from './pages/NotificationTest';
import { ThemeTest } from './pages/ThemeTest';
import { TwoFactorTest } from './pages/TwoFactorTest';
import { AccountDeletionTest } from './pages/AccountDeletionTest';
import { TokenRegistrationTest } from './pages/TokenRegistrationTest';
import { DisclaimerTest } from './pages/DisclaimerTest';
import { ConsentTest } from './pages/ConsentTest';
import { AttributionTest } from './pages/AttributionTest';
import { FeedbackTest } from './pages/FeedbackTest';
import { AppTierTest } from './pages/AppTierTest';
import { AIChatTest } from './pages/AIChatTest';
import { AIFlowTest } from './pages/AIFlowTest';
import { MessagingTest } from './pages/MessagingTest';
import { PaymentTest } from './pages/PaymentTest';
import { PricingDisplayTest } from './pages/PricingDisplayTest';
import { SubscriptionAdminTest } from './pages/SubscriptionAdminTest';
import { NotificationToastTest } from './pages/NotificationToastTest';
import { PaymentFormTest } from './pages/PaymentFormTest';
import { SignupWithSubscriptionTest } from './pages/SignupWithSubscriptionTest';
import { RegistrationAndSubscriptionTest } from './pages/RegistrationAndSubscriptionTest';
import { UsageDashboardTest } from './pages/UsageDashboardTest';

const config = {
  // Same origin when no API base URL is configured: the dev server proxies /api, which keeps the
  // harness usable (and its requests interceptable by an end-to-end run) without an .env file.
  // An undefined baseUrl would make every request throw before it was sent.
  baseUrl: import.meta.env.VITE_API_BASE_URL || window.location.origin,
  appId: import.meta.env.VITE_APP_ID || '',
  enableAutoTokenRefresh: true,
  sessionExpirationMinutes: 60,
};

export function App() {
  return (
    <WildwoodProvider config={config}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route index element={<Home />} />
          <Route path="authentication" element={<AuthenticationTest />} />
          <Route path="notifications" element={<NotificationTest />} />
          <Route path="theme" element={<ThemeTest />} />
          <Route path="twofactor" element={<TwoFactorTest />} />
          <Route path="account-deletion" element={<AccountDeletionTest />} />
          <Route path="token-registration" element={<TokenRegistrationTest />} />
          <Route path="disclaimer" element={<DisclaimerTest />} />
          <Route path="consent" element={<ConsentTest />} />
          <Route path="attribution" element={<AttributionTest />} />
          <Route path="feedback" element={<FeedbackTest />} />
          <Route path="app-tier" element={<AppTierTest />} />
          <Route path="ai-chat" element={<AIChatTest />} />
          <Route path="ai-flow" element={<AIFlowTest />} />
          <Route path="messaging" element={<MessagingTest />} />
          <Route path="payment" element={<PaymentTest />} />
          <Route path="pricing-display" element={<PricingDisplayTest />} />
          <Route path="subscription-admin" element={<SubscriptionAdminTest />} />
          <Route path="notification-toast" element={<NotificationToastTest />} />
          <Route path="payment-form" element={<PaymentFormTest />} />
          <Route path="signup-with-subscription" element={<SignupWithSubscriptionTest />} />
          <Route path="registration-subscription" element={<RegistrationAndSubscriptionTest />} />
          <Route path="usage-dashboard" element={<UsageDashboardTest />} />
        </Route>
      </Routes>
    </WildwoodProvider>
  );
}
