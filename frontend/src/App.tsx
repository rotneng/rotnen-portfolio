import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/admin/AdminLayout';
import { GuestOnlyRoute, ProtectedRoute } from './components/auth/AuthGuards';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';

const HomePage = lazy(() => import('./pages/HomePage'));
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const AdminProjectsPage = lazy(() => import('./pages/AdminProjectsPage'));
const AdminSkillsPage = lazy(() => import('./pages/AdminSkillsPage'));
const AdminExperiencePage = lazy(() => import('./pages/AdminExperiencePage'));
const AdminEducationPage = lazy(() => import('./pages/AdminEducationPage'));
const AdminMessagesPage = lazy(() => import('./pages/AdminMessagesPage'));
const AdminSettingsPage = lazy(() => import('./pages/AdminSettingsPage'));
const AdminProfilePage = lazy(() => import('./pages/AdminProfilePage'));

function PageFallback() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--bg-main)',
        color: 'var(--text-secondary)',
        fontFamily: 'var(--font-mono)',
        fontSize: '0.85rem',
      }}
    >
      Loading...
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<HomePage />} />

              <Route element={<GuestOnlyRoute />}>
                <Route path="/admin/login" element={<AdminLoginPage />} />
              </Route>

              <Route element={<ProtectedRoute />}>
                <Route element={<AdminLayout />}>
                  <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                  <Route path="/admin/projects" element={<AdminProjectsPage />} />
                  <Route path="/admin/skills" element={<AdminSkillsPage />} />
                  <Route path="/admin/experience" element={<AdminExperiencePage />} />
                  <Route path="/admin/education" element={<AdminEducationPage />} />
                  <Route path="/admin/messages" element={<AdminMessagesPage />} />
                  <Route path="/admin/settings" element={<AdminSettingsPage />} />
                  <Route path="/admin/profile" element={<AdminProfilePage />} />
                </Route>
              </Route>

              <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
