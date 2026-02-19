import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { OrgProvider } from "@/contexts/OrgContext";
import { AccountProvider } from "@/contexts/AccountContext";
import { ImpersonationProvider } from "@/contexts/ImpersonationContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { OrgProtectedRoute } from "@/components/auth/OrgProtectedRoute";
import { AccountProtectedRoute } from "@/components/auth/AccountProtectedRoute";
import { PWAInstallPrompt } from "@/components/pwa/PWAInstallPrompt";
import { ImpersonationBanner } from "@/components/shared/ImpersonationBanner";

// Public pages
import LandingPage from "./pages/LandingPage";
import InstallPage from "./pages/app/InstallPage";
import LoginPage from "./pages/auth/LoginPage";
import SignupPage from "./pages/auth/SignupPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import TermsPage from "./pages/legal/TermsPage";
import PrivacyPage from "./pages/legal/PrivacyPage";
import DataDeletionPage from "./pages/legal/DataDeletionPage";

// Onboarding pages
import CreateOrgPage from "./pages/onboarding/CreateOrgPage";
import PendingApprovalPage from "./pages/onboarding/PendingApprovalPage";

// Super Admin pages
import SuperAdminDashboardPage from "./pages/superadmin/SuperAdminDashboardPage";
import SuperAdminOrgsPage from "./pages/superadmin/SuperAdminOrgsPage";
import SuperAdminOrgAccountsPage from "./pages/superadmin/SuperAdminOrgAccountsPage";
import SuperAdminAccountsPage from "./pages/superadmin/SuperAdminAccountsPage";
import SuperAdminUsersPage from "./pages/superadmin/SuperAdminUsersPage";
import SuperAdminInvitesPage from "./pages/superadmin/SuperAdminInvitesPage";
import SuperAdminPlansPage from "./pages/superadmin/SuperAdminPlansPage";
import SuperAdminFeatureFlagsPage from "./pages/superadmin/SuperAdminFeatureFlagsPage";
import SuperAdminAuditPage from "./pages/superadmin/SuperAdminAuditPage";
import SuperAdminCortexPage from "./pages/superadmin/SuperAdminCortexPage";

// Invite page
import AcceptInvitePage from "./pages/invite/AcceptInvitePage";

// Org pages
import OrgDashboardPage from "./pages/org/OrgDashboardPage";
import OrgAccountsPage from "./pages/org/OrgAccountsPage";
import OrgUsersPage from "./pages/org/OrgUsersPage";
import OrgInvitesPage from "./pages/org/OrgInvitesPage";
import OrgSettingsPage from "./pages/org/OrgSettingsPage";

// Account pages (these will be migrated from the old structure)
import OverviewPage from "./pages/app/OverviewPage";
import DailySummaryPage from "./pages/app/DailySummaryPage";
import PlanningPage from "./pages/app/PlanningPage";
import ActionPlanningPage from "./pages/app/ActionPlanningPage";
import AdsPage from "./pages/app/AdsPage";
import AccountMembersPage from "./pages/account/AccountMembersPage";
import DailyPage from "./pages/app/DailyPage";
import MonthPage from "./pages/app/MonthPage";
import YearPage from "./pages/app/YearPage";
import ForecastPage from "./pages/app/ForecastPage";
import CorrelationsPage from "./pages/app/CorrelationsPage";
import ProjectionsPage from "./pages/app/ProjectionsPage";
import InsightsPage from "./pages/app/InsightsPage";
import TasksPage from "./pages/app/TasksPage";
import SocialConsultingPage from "./pages/app/SocialConsultingPage";
import CreativeRadarPage from "./pages/app/CreativeRadarPage";
import SocialContentPage from "./pages/app/SocialContentPage";
import OrdersPage from "./pages/app/OrdersPage";
import ShippingPage from "./pages/app/ShippingPage";
import CouponsPage from "./pages/app/CouponsPage";
import CustomersPage from "./pages/app/CustomersPage";
import ProductsPage from "./pages/app/ProductsPage";
import CohortPage from "./pages/app/CohortPage";
import RetentionPage from "./pages/app/RetentionPage";
import RegionalAdsPage from "./pages/app/RegionalAdsPage";
import IntegrationsPage from "./pages/app/IntegrationsPage";
import ImportDataPage from "./pages/app/ImportDataPage";
import SettingsPage from "./pages/app/SettingsPage";
import FeesPage from "./pages/app/FeesPage";

// Ads pages
import MetaAdsPage from "./pages/app/ads/MetaAdsPage";
import GoogleAdsPage from "./pages/app/ads/GoogleAdsPage";
import AdsOverviewPage from "./pages/app/ads/AdsOverviewPage";

import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <OrgProvider>
        <AccountProvider>
          <ImpersonationProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <PWAInstallPrompt />
              <BrowserRouter>
              <ImpersonationBanner />
              <Routes>
                {/* Public routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/install" element={<InstallPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/data-deletion" element={<DataDeletionPage />} />

                {/* Invite route (public for info, auth required to accept) */}
                <Route path="/invite/:slug/:token" element={<AcceptInvitePage />} />
                <Route path="/invite/:token" element={<AcceptInvitePage />} />

                {/* Onboarding routes */}
                <Route path="/onboarding/create-org" element={<ProtectedRoute><CreateOrgPage /></ProtectedRoute>} />
                <Route path="/onboarding/pending-approval" element={<ProtectedRoute><PendingApprovalPage /></ProtectedRoute>} />

                {/* Super Admin routes */}
                <Route path="/superadmin" element={<ProtectedRoute requireSuperadmin><SuperAdminDashboardPage /></ProtectedRoute>} />
                <Route path="/superadmin/orgs" element={<ProtectedRoute requireSuperadmin><SuperAdminOrgsPage /></ProtectedRoute>} />
                <Route path="/superadmin/orgs/:orgId/accounts" element={<ProtectedRoute requireSuperadmin><SuperAdminOrgAccountsPage /></ProtectedRoute>} />
                <Route path="/superadmin/accounts" element={<ProtectedRoute requireSuperadmin><SuperAdminAccountsPage /></ProtectedRoute>} />
                <Route path="/superadmin/users" element={<ProtectedRoute requireSuperadmin><SuperAdminUsersPage /></ProtectedRoute>} />
                <Route path="/superadmin/invites" element={<ProtectedRoute requireSuperadmin><SuperAdminInvitesPage /></ProtectedRoute>} />
                <Route path="/superadmin/plans" element={<ProtectedRoute requireSuperadmin><SuperAdminPlansPage /></ProtectedRoute>} />
                <Route path="/superadmin/cortex" element={<ProtectedRoute requireSuperadmin><SuperAdminCortexPage /></ProtectedRoute>} />
                <Route path="/superadmin/feature-flags" element={<ProtectedRoute requireSuperadmin><SuperAdminFeatureFlagsPage /></ProtectedRoute>} />
                <Route path="/superadmin/audit" element={<ProtectedRoute requireSuperadmin><SuperAdminAuditPage /></ProtectedRoute>} />

                {/* Organization routes */}
                <Route path="/org" element={<OrgProtectedRoute><OrgDashboardPage /></OrgProtectedRoute>} />
                <Route path="/org/accounts" element={<OrgProtectedRoute><OrgAccountsPage /></OrgProtectedRoute>} />
                <Route path="/org/users" element={<OrgProtectedRoute><OrgUsersPage /></OrgProtectedRoute>} />
                <Route path="/org/invites" element={<OrgProtectedRoute><OrgInvitesPage /></OrgProtectedRoute>} />
                <Route path="/org/settings" element={<OrgProtectedRoute><OrgSettingsPage /></OrgProtectedRoute>} />

                {/* Account routes - new structure */}
                <Route path="/account/:accountId/daily-summary" element={<AccountProtectedRoute><DailySummaryPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/overview" element={<AccountProtectedRoute><OverviewPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/planning/:year" element={<AccountProtectedRoute><PlanningPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/action-planning" element={<AccountProtectedRoute><ActionPlanningPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/daily" element={<AccountProtectedRoute><DailyPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/month/:month" element={<AccountProtectedRoute><MonthPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/year" element={<AccountProtectedRoute><YearPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/forecast" element={<AccountProtectedRoute><ForecastPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/correlations" element={<AccountProtectedRoute><CorrelationsPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/projections" element={<AccountProtectedRoute><ProjectionsPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/insights" element={<AccountProtectedRoute><InsightsPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/tasks" element={<AccountProtectedRoute><TasksPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/social-consulting" element={<AccountProtectedRoute><SocialConsultingPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/social-content" element={<AccountProtectedRoute><SocialContentPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/creative-radar" element={<AccountProtectedRoute><CreativeRadarPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/orders" element={<AccountProtectedRoute><OrdersPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/shipping" element={<AccountProtectedRoute><ShippingPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/coupons" element={<AccountProtectedRoute><CouponsPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/products" element={<AccountProtectedRoute><ProductsPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/customers" element={<AccountProtectedRoute><CustomersPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/cohort" element={<AccountProtectedRoute><CohortPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/retention" element={<AccountProtectedRoute><RetentionPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/regional-ads" element={<AccountProtectedRoute><RegionalAdsPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/integrations" element={<AccountProtectedRoute><IntegrationsPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/import-data" element={<AccountProtectedRoute><ImportDataPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/members" element={<AccountProtectedRoute><AccountMembersPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/settings" element={<AccountProtectedRoute><SettingsPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/operations/fees" element={<AccountProtectedRoute><FeesPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/ads" element={<AccountProtectedRoute><AdsPage /></AccountProtectedRoute>} />
                {/* Legacy ads routes redirect to unified page */}
                <Route path="/account/:accountId/ads/meta" element={<AccountProtectedRoute><AdsPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/ads/google" element={<AccountProtectedRoute><AdsPage /></AccountProtectedRoute>} />
                <Route path="/account/:accountId/ads/overview" element={<AccountProtectedRoute><AdsPage /></AccountProtectedRoute>} />

                {/* Legacy redirects - redirect old routes to new structure */}
                <Route path="/admin" element={<Navigate to="/superadmin" replace />} />
                <Route path="/admin/*" element={<Navigate to="/superadmin" replace />} />
                <Route path="/app" element={<Navigate to="/org" replace />} />
                <Route path="/app/orgs" element={<Navigate to="/org" replace />} />
                <Route path="/app/org/:orgId/*" element={<Navigate to="/org" replace />} />
                <Route path="/pending" element={<Navigate to="/onboarding/pending-approval" replace />} />
                <Route path="/blocked" element={<Navigate to="/login" replace />} />

                <Route path="*" element={<NotFound />} />
              </Routes>
            </BrowserRouter>
          </TooltipProvider>
          </ImpersonationProvider>
        </AccountProvider>
      </OrgProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
