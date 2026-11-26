import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import RangerPortal from './pages/RangerPortal'
import ControlRoomDashboard from './pages/ControlRoomDashboard'
import ReportDetail from './pages/ReportDetail'
import RangersPage from './pages/RangersPage'
import VerificationHistory from './pages/VerificationHistory'
import AnalyticsPage from './pages/AnalyticsPage'
import { AuthProvider, useAuth } from './context/AuthContext'

function ProtectedRoute({ children, role }: { children: React.ReactNode; role?: string }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (role && user.role !== role) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/ranger" element={
            <ProtectedRoute role="ranger"><RangerPortal /></ProtectedRoute>
          } />
          <Route path="/dashboard" element={
            <ProtectedRoute role="officer"><ControlRoomDashboard /></ProtectedRoute>
          } />
          <Route path="/report/:id" element={
            <ProtectedRoute role="officer"><ReportDetail /></ProtectedRoute>
          } />
          <Route path="/rangers" element={
            <ProtectedRoute role="officer"><RangersPage /></ProtectedRoute>
          } />
          <Route path="/verification-history" element={
            <ProtectedRoute role="officer"><VerificationHistory /></ProtectedRoute>
          } />
          <Route path="/analytics" element={
            <ProtectedRoute role="officer"><AnalyticsPage /></ProtectedRoute>
          } />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
