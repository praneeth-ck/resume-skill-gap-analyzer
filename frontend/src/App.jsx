import { useState } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import Navbar from './components/Navbar'
import Sidebar from './components/Sidebar'
import ProtectedRoute from './components/ProtectedRoute'
import LoadingSpinner from './components/LoadingSpinner'
import { useAuth } from './context/AuthContext'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import ResumeManagement from './pages/ResumeManagement'
import JobManagement from './pages/JobManagement'
import NewAnalysis from './pages/NewAnalysis'
import AnalysisResult from './pages/AnalysisResult'
import AnalysisHistory from './pages/AnalysisHistory'
import AiResumeImprovement from './pages/AiResumeImprovement'
import LearningRoadmap from './pages/LearningRoadmap'
import AiInterviewPreparation from './pages/AiInterviewPreparation'
import MockInterview from './pages/MockInterview'
import Profile from './pages/Profile'
import NotFound from './pages/NotFound'

function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  return (
    <div className="min-h-screen">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:pl-64">
        <Navbar onToggleSidebar={() => setSidebarOpen(true)} />
        <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function GuestRoute({ children }) {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return <LoadingSpinner />
  if (isAuthenticated) return <Navigate to="/dashboard" replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
      <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/resumes" element={<ResumeManagement />} />
          <Route path="/jobs" element={<JobManagement />} />
          <Route path="/analyses/new" element={<NewAnalysis />} />
          <Route path="/analyses/:id" element={<AnalysisResult />} />
          <Route path="/analyses" element={<AnalysisHistory />} />
          <Route path="/ai/resume-improvement" element={<AiResumeImprovement />} />
          <Route path="/learning" element={<LearningRoadmap />} />
          <Route path="/interview/prepare" element={<AiInterviewPreparation />} />
          <Route path="/interview/mock" element={<MockInterview />} />
          <Route path="/interview/mock/:sessionId" element={<MockInterview />} />
          <Route path="/profile" element={<Profile />} />
        </Route>
      </Route>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
