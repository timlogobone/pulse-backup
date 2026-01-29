import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { AppProvider } from "@/contexts/AppContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PWAInstallPrompt } from "@/components/pwa/PWAInstallPrompt";

// Public pages
import LandingPage from "./pages/LandingPage";
import InstallPage from "./pages/app/InstallPage";
import LoginPage from "./pages/auth/LoginPage";
import SignupPage from "./pages/auth/SignupPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import PendingPage from "./pages/auth/PendingPage";
import BlockedPage from "./pages/auth/BlockedPage";
import TermsPage from "./pages/legal/TermsPage";
import PrivacyPage from "./pages/legal/PrivacyPage";
import DataDeletionPage from "./pages/legal/DataDeletionPage";

// Admin pages
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import AdminUsersPage from "./pages/admin/AdminUsersPage";
import AdminOrgsPage from "./pages/admin/AdminOrgsPage";
import AdminAccountsPage from "./pages/admin/AdminAccountsPage";
import AdminInvitesPage from "./pages/admin/AdminInvitesPage";
import AdminPlansPage from "./pages/admin/AdminPlansPage";

// App pages
import OrgsPage from "./pages/app/OrgsPage";
import OrgDashboardPage from "./pages/app/OrgDashboardPage";
import AccountsPage from "./pages/app/AccountsPage";
import OrgSettingsPage from "./pages/app/OrgSettingsPage";
import OrgInvitesPage from "./pages/app/OrgInvitesPage";
import OverviewPage from "./pages/app/OverviewPage";
import PlanningPage from "./pages/app/PlanningPage";
import ActionPlanningPage from "./pages/app/ActionPlanningPage";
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
import CustomersPage from "./pages/app/CustomersPage";
import CohortPage from "./pages/app/CohortPage";
import RetentionPage from "./pages/app/RetentionPage";
import IntegrationsPage from "./pages/app/IntegrationsPage";
import ImportDataPage from "./pages/app/ImportDataPage";
import SettingsPage from "./pages/app/SettingsPage";

import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <AppProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <PWAInstallPrompt />
          <BrowserRouter>
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/install" element={<InstallPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/pending" element={<PendingPage />} />
              <Route path="/blocked" element={<BlockedPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/data-deletion" element={<DataDeletionPage />} />

              {/* Admin routes (superadmin only) */}
              <Route path="/admin" element={<ProtectedRoute requireSuperadmin><AdminDashboardPage /></ProtectedRoute>} />
              <Route path="/admin/users" element={<ProtectedRoute requireSuperadmin><AdminUsersPage /></ProtectedRoute>} />
              <Route path="/admin/orgs" element={<ProtectedRoute requireSuperadmin><AdminOrgsPage /></ProtectedRoute>} />
              <Route path="/admin/accounts" element={<ProtectedRoute requireSuperadmin><AdminAccountsPage /></ProtectedRoute>} />
              <Route path="/admin/invites" element={<ProtectedRoute requireSuperadmin><AdminInvitesPage /></ProtectedRoute>} />
              <Route path="/admin/plans" element={<ProtectedRoute requireSuperadmin><AdminPlansPage /></ProtectedRoute>} />

              {/* App routes (approved users only) */}
              <Route path="/app" element={<Navigate to="/app/orgs" replace />} />
              <Route path="/app/orgs" element={<ProtectedRoute><OrgsPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/dashboard" element={<ProtectedRoute><OrgDashboardPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/accounts" element={<ProtectedRoute><AccountsPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/invites" element={<ProtectedRoute><OrgInvitesPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/settings" element={<ProtectedRoute><OrgSettingsPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/overview" element={<ProtectedRoute><OverviewPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/planning/:year" element={<ProtectedRoute><PlanningPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/action-planning" element={<ProtectedRoute><ActionPlanningPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/daily" element={<ProtectedRoute><DailyPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/month/:month" element={<ProtectedRoute><MonthPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/year" element={<ProtectedRoute><YearPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/forecast" element={<ProtectedRoute><ForecastPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/correlations" element={<ProtectedRoute><CorrelationsPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/projections" element={<ProtectedRoute><ProjectionsPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/insights" element={<ProtectedRoute><InsightsPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/tasks" element={<ProtectedRoute><TasksPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/social-consulting" element={<ProtectedRoute><SocialConsultingPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/social-content" element={<ProtectedRoute><SocialContentPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/creative-radar" element={<ProtectedRoute><CreativeRadarPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/orders" element={<ProtectedRoute><OrdersPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/shipping" element={<ProtectedRoute><ShippingPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/customers" element={<ProtectedRoute><CustomersPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/cohort" element={<ProtectedRoute><CohortPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/retention" element={<ProtectedRoute><RetentionPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/integrations" element={<ProtectedRoute><IntegrationsPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/import-data" element={<ProtectedRoute><ImportDataPage /></ProtectedRoute>} />
              <Route path="/app/org/:orgId/account/:accountId/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AppProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
