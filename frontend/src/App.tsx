import { Outlet, useLocation } from 'react-router-dom';
import Header from './components/Header';
import ToastContainer from './components/Toast';

export default function App() {
  const location = useLocation();
  const isFocusMode = location.pathname.startsWith('/workshop');

  return (
    <div className="min-h-screen bg-stone-50">
      {!isFocusMode && <Header />}
      <Outlet />
      <ToastContainer />
    </div>
  );
}
