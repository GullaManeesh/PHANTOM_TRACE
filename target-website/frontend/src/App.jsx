import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import Navbar from './components/Navbar'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Grades from './pages/Grades'
import Assignments from './pages/Assignments'
import Profile from './pages/Profile'
import Notices from './pages/Notices'
import AdminStudents from './pages/AdminStudents'
import AdminLogs from './pages/AdminLogs'
import { useAuth } from './context/AuthContext'

function AppShell({ children }) {
  return (
    <>
      <Navbar />
      <main className="container main">{children}</main>
    </>
  )
}

export default function App() {
  const { isAuthenticated } = useAuth()

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/register" element={isAuthenticated ? <Navigate to="/" replace /> : <Register />} />

      <Route path="/" element={<ProtectedRoute><AppShell><Dashboard /></AppShell></ProtectedRoute>} />
      <Route path="/grades" element={<ProtectedRoute><AppShell><Grades /></AppShell></ProtectedRoute>} />
      <Route path="/assignments" element={<ProtectedRoute><AppShell><Assignments /></AppShell></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><AppShell><Profile /></AppShell></ProtectedRoute>} />
      <Route path="/notices" element={<ProtectedRoute><AppShell><Notices /></AppShell></ProtectedRoute>} />
      <Route path="/admin/students" element={<ProtectedRoute><AppShell><AdminStudents /></AppShell></ProtectedRoute>} />
      <Route path="/admin/logs" element={<ProtectedRoute><AppShell><AdminLogs /></AppShell></ProtectedRoute>} />

      <Route path="*" element={<Navigate to={isAuthenticated ? '/' : '/login'} replace />} />
    </Routes>
  )
}
