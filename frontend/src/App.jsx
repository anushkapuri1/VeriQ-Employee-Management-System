import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import AppLayout from './layouts/AppLayout';
import Login from './pages/Login';
import RegisterSelection from './pages/RegisterSelection';
import RegisterCompany from './pages/RegisterCompany';
import RegisterHR from './pages/RegisterHR';
import RegisterEmployee from './pages/RegisterEmployee';
import RegisterAnalyst from './pages/RegisterAnalyst';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import Employees from './pages/Employees';
import Departments from './pages/Departments';
import DataQuality from './pages/DataQuality';
import ValidationLab from './pages/ValidationLab';
import TqmStudio from './pages/TqmStudio';
import AuditTrail from './pages/AuditTrail';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import EmployeeDashboard from './pages/employee/EmployeeDashboard';
import EmployeeProfile from './pages/employee/EmployeeProfile';
import EmployeeDataQuality from './pages/employee/EmployeeDataQuality';
import CorrectionRequests from './pages/employee/CorrectionRequests';
import CorrectionRequestsReview from './pages/hr/CorrectionRequestsReview';
import SuperAdminDashboard from './pages/superadmin/SuperAdminDashboard';
import UserManagement from './pages/admin/UserManagement';
import AcceptInvitation from './pages/AcceptInvitation';
import VerifyEmail from './pages/VerifyEmail';
import Payroll from './pages/Payroll';
import MyPayslips from './pages/employee/MyPayslips';
import ApprovalCenter from './pages/ApprovalCenter';
import WorkspaceConfig from './pages/industry/WorkspaceConfig';
import LocationsManagement from './pages/industry/LocationsManagement';
import TeamsAndWork from './pages/industry/TeamsAndWork';
import SkillsAndCerts from './pages/industry/SkillsAndCerts';
import AttendanceLeave from './pages/attendance/AttendanceLeave';
import RolesPermissions from './pages/admin/RolesPermissions';

// Route guard requiring authenticated user
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-ivory dark:bg-charcoal-900 flex items-center justify-center p-4">
        <div className="w-16 h-16 rounded-2xl bg-plum-900 border border-lime/40 text-lime font-mono text-2xl font-bold flex items-center justify-center animate-pulse">
          V
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

// Route guard redirecting already authenticated users away from /login
function PublicRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-plum-950 flex items-center justify-center p-4">
        <div className="w-16 h-16 rounded-2xl bg-plum-900 border border-lime/40 text-lime font-mono text-2xl font-bold flex items-center justify-center animate-pulse">
          V
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return children;
}

// Dynamic Home Page Switcher based on authenticated Role
function RoleAwareHome() {
  const { isSuperAdmin, isEmployee } = useAuth();
  if (isSuperAdmin) {
    return <SuperAdminDashboard />;
  }
  if (isEmployee) {
    return <EmployeeDashboard />;
  }
  return <Dashboard />;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Authentication Routes */}
              <Route
                path="/login"
                element={
                  <PublicRoute>
                    <Login />
                  </PublicRoute>
                }
              />
              <Route
                path="/forgot-password"
                element={
                  <PublicRoute>
                    <ForgotPassword />
                  </PublicRoute>
                }
              />
              <Route
                path="/reset-password"
                element={
                  <PublicRoute>
                    <ResetPassword />
                  </PublicRoute>
                }
              />
              <Route
                path="/reset-password/:token"
                element={
                  <PublicRoute>
                    <ResetPassword />
                  </PublicRoute>
                }
              />
              <Route
                path="/register"
                element={
                  <PublicRoute>
                    <RegisterSelection />
                  </PublicRoute>
                }
              />
              <Route
                path="/register/company"
                element={
                  <PublicRoute>
                    <RegisterCompany />
                  </PublicRoute>
                }
              />
              <Route
                path="/register/hr-manager"
                element={
                  <PublicRoute>
                    <RegisterHR />
                  </PublicRoute>
                }
              />
              <Route
                path="/register/employee"
                element={
                  <PublicRoute>
                    <RegisterEmployee />
                  </PublicRoute>
                }
              />
              <Route
                path="/register/data-quality-analyst"
                element={
                  <PublicRoute>
                    <RegisterAnalyst />
                  </PublicRoute>
                }
              />
              <Route path="/invitation/:token" element={<AcceptInvitation />} />
              <Route path="/accept-invitation" element={<AcceptInvitation />} />
              <Route path="/verify-email" element={<VerifyEmail />} />

              {/* Protected Application Routes */}
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                {/* Role-Aware Index Dashboard */}
                <Route index element={<RoleAwareHome />} />

                {/* Employee Self-Service Routes */}
                <Route path="my-profile" element={<EmployeeProfile />} />
                <Route path="my-quality" element={<EmployeeDataQuality />} />
                <Route path="my-requests" element={<CorrectionRequests />} />
                <Route path="my-corrections" element={<CorrectionRequests />} />
                <Route path="my-payslips" element={<MyPayslips />} />

                {/* HR & Management Routes */}
                <Route path="departments" element={<Departments />} />
                <Route path="corrections" element={<CorrectionRequestsReview />} />
                <Route path="approvals" element={<ApprovalCenter />} />
                <Route path="users" element={<UserManagement />} />
                <Route path="invitations" element={<UserManagement />} />
                <Route path="employees" element={<Employees />} />
                <Route path="payroll" element={<Payroll />} />

                {/* Quality & Validation Engineering */}
                <Route path="analytics" element={<DataQuality />} />
                <Route path="quality" element={<DataQuality />} />
                <Route path="defects" element={<DataQuality />} />
                <Route path="validation-lab" element={<ValidationLab />} />
                <Route path="tqm" element={<TqmStudio />} />

                {/* Corporate Governance & Analytics */}
                <Route path="audit" element={<AuditTrail />} />
                <Route path="reports" element={<Reports />} />
                <Route path="settings" element={<Settings />} />

                {/* Multi-Industry Operations & RBAC */}
                <Route path="workspace-config" element={<WorkspaceConfig />} />
                <Route path="locations" element={<LocationsManagement />} />
                <Route path="teams" element={<TeamsAndWork />} />
                <Route path="skills" element={<SkillsAndCerts />} />
                <Route path="attendance" element={<AttendanceLeave />} />
                <Route path="roles" element={<RolesPermissions />} />

                {/* Super Admin Platform Routes */}
                <Route path="super-admin" element={<SuperAdminDashboard />} />
                <Route path="super-admin/companies" element={<SuperAdminDashboard />} />
                <Route path="super-admin/pending" element={<SuperAdminDashboard />} />
                <Route path="super-admin/activity" element={<SuperAdminDashboard />} />
                <Route path="super-admin/health" element={<SuperAdminDashboard />} />
                <Route path="super-admin/audit" element={<SuperAdminDashboard />} />
              </Route>

              {/* Catch-all route */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
