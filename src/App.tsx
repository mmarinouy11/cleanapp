import { Navigate, Route, Routes } from 'react-router-dom';

import Admin from '@/pages/Admin';
import AdminReports from '@/pages/AdminReports';
import History from '@/pages/History';
import Home from '@/pages/Home';
import Plan from '@/pages/Plan';

export default function App() {
  return (
    <div className="flex min-h-dvh justify-center bg-neutral-100">
      <div className="flex min-h-dvh w-full max-w-[480px] flex-col bg-white shadow-sm">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/plan" element={<Plan />} />
          <Route path="/history" element={<History />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/reports" element={<AdminReports />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}
