import { Route, Switch, Router as WouterRouter } from 'wouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';

// Layouts
import AppLayout from '@/layouts/app-layout';

// Pages
import LoginPage from '@/pages/login';
import AdminDashboard from '@/pages/admin/dashboard';
import ApplicantsPage from '@/pages/admin/applicants';
import ApplicantDetailPage from '@/pages/admin/applicant-detail';
import SchedulesPage from '@/pages/admin/schedules';
import AptitudeScoresPage from '@/pages/admin/aptitude-scores';
import InterviewScoresPage from '@/pages/admin/scores';
import MeritListPage from '@/pages/admin/merit';
import ReportsPage from '@/pages/admin/reports';
import SmsPage from '@/pages/admin/sms';
import ImportApplicantsPage from '@/pages/admin/import';
import AuditLogPage from '@/pages/admin/audit';
import UsersPage from '@/pages/admin/users';
import AccommodationPage from '@/pages/admin/accommodation';
import AssessmentSettingsPage from '@/pages/admin/assessment-settings';
import PanelAssignmentPage from '@/pages/admin/panel-assignment';

import InterviewerDashboard from '@/pages/interviewer/dashboard';
import AssignedApplicantsPage from '@/pages/interviewer/assigned-applicants';
import AssessmentFormPage from '@/pages/interviewer/assessment';
import ApplicantPortal from '@/pages/portal/status';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoute({ component: Component, path, role }: { component: any, path: string, role?: string }) {
  return (
    <Route path={path}>
      <AppLayout requiredRole={role}>
        <Component />
      </AppLayout>
    </Route>
  );
}

function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center flex-col gap-4 bg-background">
      <h1 className="text-4xl font-bold text-foreground">404</h1>
      <p className="text-muted-foreground">Page not found</p>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <Switch>
          <Route path="/login" component={LoginPage} />
          
          {/* Admin Routes */}
          <ProtectedRoute path="/admin/dashboard" component={AdminDashboard} role="admin" />
          <ProtectedRoute path="/admin/applicants" component={ApplicantsPage} role="admin" />
          <ProtectedRoute path="/admin/applicants/:id" component={ApplicantDetailPage} role="admin" />
          <ProtectedRoute path="/admin/schedules" component={SchedulesPage} role="admin" />
          <ProtectedRoute path="/admin/aptitude" component={AptitudeScoresPage} role="admin" />
          <ProtectedRoute path="/admin/scores" component={InterviewScoresPage} role="admin" />
          <ProtectedRoute path="/admin/merit" component={MeritListPage} role="admin" />
          <ProtectedRoute path="/admin/reports" component={ReportsPage} role="admin" />
          <ProtectedRoute path="/admin/sms" component={SmsPage} role="admin" />
          <ProtectedRoute path="/admin/audit" component={AuditLogPage} role="admin" />
          <ProtectedRoute path="/admin/users" component={UsersPage} role="admin" />
          <ProtectedRoute path="/admin/accommodation" component={AccommodationPage} role="admin" />
          <ProtectedRoute path="/admin/settings" component={AssessmentSettingsPage} role="admin" />
          <ProtectedRoute path="/admin/panel-assignment" component={PanelAssignmentPage} role="admin" />
          <ProtectedRoute path="/admin/import" component={ImportApplicantsPage} role="admin" />
          
          {/* Interviewer Routes */}
          <ProtectedRoute path="/interviewer/dashboard" component={InterviewerDashboard} role="interviewer" />
          <ProtectedRoute path="/interviewer/applicants" component={AssignedApplicantsPage} role="interviewer" />
          <ProtectedRoute path="/interviewer/applicants/:id/score" component={AssessmentFormPage} role="interviewer" />

          {/* Accommodation Manager Routes */}
          <ProtectedRoute path="/accommodation/requests" component={AccommodationPage} role="accommodation" />
          
          {/* Applicant Portal */}
          <Route path="/portal/status">
            <ApplicantPortal />
          </Route>
          
          {/* Fallback */}
          <Route path="/" component={LoginPage} />
          <Route component={NotFound} />
        </Switch>
      </WouterRouter>
      <Toaster />
    </QueryClientProvider>
  );
}

export default App;
