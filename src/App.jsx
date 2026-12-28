import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import RouteProtegee from './components/RouteProtegee';
import Login from './pages/Login';
import DashboardCourtier from './pages/DashboardCourtier';
import SuiviClient from './pages/SuiviClient';
import ResetPassword from './pages/ResetPassword';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<Login />} />
        <Route
          path="/dashboard"
          element={
            <RouteProtegee>
              <DashboardCourtier />
            </RouteProtegee>
          }
        />
        <Route path="/suivi" element={<SuiviClient />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}