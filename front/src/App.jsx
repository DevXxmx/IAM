import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Dashboard from './pages/Dashboard'
import Person from './pages/Person'
import Student from './pages/Student'
import Faculty from './pages/Faculty'
import Staff from './pages/Staff'
import External from './pages/External'
import Search from './pages/Search'
import Login from './pages/Login'
import ConfirmOTP from './pages/ConfirmOTP'
import SetPassword from './pages/SetPassword'
import SecurityQuestion from './pages/SecurityQuestion'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import AccountManagement from './pages/AccountManagement'
import LoginHistory from './pages/LoginHistory'

function App() {
  const location = useLocation();
  const authRoutes = ['/login', '/confirm-otp', '/set-password', '/verify-security-question', '/forgot-password', '/reset-password'];
  const isAuthPage = authRoutes.includes(location.pathname);

  // Simple token check
  const isAuthenticated = !!localStorage.getItem('token');

  if (!isAuthenticated && !isAuthPage) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {!isAuthPage && <Sidebar />}
      <main className={`flex-1 ${!isAuthPage ? 'p-8 overflow-y-auto' : ''}`}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/confirm-otp" element={<ConfirmOTP />} />
          <Route path="/set-password" element={<SetPassword />} />
          <Route path="/verify-security-question" element={<SecurityQuestion />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          
          <Route path="/admin/accounts" element={<AccountManagement />} />
          <Route path="/admin/login-history" element={<LoginHistory />} />
          
          <Route path="/" element={<Dashboard />} />
          <Route path="/persons" element={<Person />} />
          <Route path="/students" element={<Student />} />
          <Route path="/faculty" element={<Faculty />} />
          <Route path="/staff" element={<Staff />} />
          <Route path="/external" element={<External />} />
          <Route path="/search" element={<Search />} />
        </Routes>
      </main>
    </div>
  )
}

export default App