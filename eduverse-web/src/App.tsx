import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { RealtimeProvider } from './context/RealtimeContext';
import Layout from './components/Layout';
import { Loading } from './components/ui';
import Login from './pages/Login';
import Register from './pages/Register';
import Home from './pages/Home';
import Notes from './pages/Notes';
import NoteEditor from './pages/NoteEditor';
import AI from './pages/AI';
import Rooms from './pages/Rooms';
import RoomDetail from './pages/RoomDetail';
import Friends from './pages/Friends';
import Profile from './pages/Profile';
import Chats from './pages/Chats';
import Files from './pages/Files';
import Notifications from './pages/Notifications';
import Achievements from './pages/Achievements';
import SettingsPage from './pages/Settings';
import Payment from './pages/Payment';
import Subscription from './pages/Subscription';
import Labs from './pages/Labs';
import ChemLab from './pages/ChemLab';
import CodeLab from './pages/CodeLab';
import AdminLayout from './pages/admin/AdminLayout';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminPromos from './pages/admin/AdminPromos';
import AdminPayments from './pages/admin/AdminPayments';

function Protected() {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  return (
    <RealtimeProvider>
      <Layout />
    </RealtimeProvider>
  );
}

function Public({ children }: { children: JSX.Element }) {
  const { user, loading, afterAuth } = useAuth();
  if (loading) return <Loading />;
  if (user) return <Navigate to={afterAuth || (user.role === 'admin' ? '/admin' : '/')} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Public><Login /></Public>} />
      <Route path="/register" element={<Public><Register /></Public>} />
      <Route element={<Protected />}>
        <Route index element={<Home />} />
        <Route path="notes" element={<Notes />} />
        <Route path="notes/new/:type" element={<NoteEditor />} />
        <Route path="notes/:id" element={<NoteEditor />} />
        <Route path="ai" element={<AI />} />
        <Route path="rooms" element={<Rooms />} />
        <Route path="rooms/:id" element={<RoomDetail />} />
        <Route path="friends" element={<Friends />} />
        <Route path="users/:id" element={<Profile />} />
        <Route path="chats" element={<Chats />} />
        <Route path="chats/:userId" element={<Chats />} />
        <Route path="files" element={<Files />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="achievements" element={<Achievements />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="labs" element={<Labs />} />
        <Route path="labs/chemistry" element={<ChemLab />} />
        <Route path="labs/programming" element={<CodeLab />} />
        <Route path="subscription" element={<Subscription />} />
        <Route path="pay/:id" element={<Payment />} />
      </Route>
      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="promos" element={<AdminPromos />} />
        <Route path="payments" element={<AdminPayments />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
