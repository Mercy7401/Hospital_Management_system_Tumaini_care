import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Home from "./pages/Home";
import AdminDashboard from "./pages/AdminDashboard";
import Departments from "./pages/Departments";
import Doctors from "./pages/Doctors";
import Patients from "./pages/Patients";
import Appointments from "./pages/Appointments";
import AppointmentDetail from "./pages/AppointmentDetail";
import MedicalRecords from "./pages/MedicalRecords";
import MedicalRecordDetail from "./pages/MedicalRecordDetail";
import Prescriptions from "./pages/Prescriptions";
import ChangePassword from "./pages/ChangePassword";
import Billing from "./pages/Billing";
import Wards from "./pages/Wards";

function Protected() {
  const { user } = useAuth();
  const loc = useLocation();
  if (!user) return <Navigate to={`/login?redirect=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Protected />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/dashboard" element={<Home />} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/departments" element={<Departments />} />
          <Route path="/admin/doctors" element={<Doctors />} />
          <Route path="/admin/patients" element={<Patients />} />
          <Route path="/admin/appointments" element={<Appointments />} />
          <Route path="/admin/appointments/:id" element={<AppointmentDetail />} />
          <Route path="/admin/medical-records" element={<MedicalRecords />} />
          <Route path="/admin/medical-records/:id" element={<MedicalRecordDetail />} />
          <Route path="/admin/prescriptions" element={<Prescriptions />} />
          <Route path="/change-password" element={<ChangePassword />} />
          <Route path="/admin/billing" element={<Billing />} />
          <Route path="/admin/wards" element={<Wards />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
