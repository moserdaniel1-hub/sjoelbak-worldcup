import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toasts } from './components/ui';
import { HomeButton } from './components/HomeButton';
import { UpdateBanner } from './components/UpdateBanner';
import Dashboard from './pages/Dashboard';
import Admin from './pages/Admin';
import Tv from './pages/Tv';
import Players from './pages/Players';
import Setup from './pages/Setup';
import Live from './pages/Live';
import QrPrint from './pages/QrPrint';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/tv" element={<Tv />} />
        <Route path="/players" element={<Players />} />
        <Route path="/setup" element={<Setup />} />
        <Route path="/live" element={<Live />} />
        <Route path="/qr" element={<QrPrint />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <HomeButton />
      <UpdateBanner />
      <Toasts />
    </HashRouter>
  );
}
