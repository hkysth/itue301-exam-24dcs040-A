import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import NavBar from './components/NavBar';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import BookParcelPage from './pages/BookParcelPage';
import MyParcelsPage from './pages/MyParcelsPage';

const AgentPanel = lazy(() => import('./pages/AgentPanel'));

function AgentRoute() {
  const { token, role } = useAuth();
  if (!token) {
    return <Navigate to="/" replace />;
  }
  if (role !== 'agent') {
    return <Navigate to="/my-parcels" replace />;
  }
  return (
    <Suspense fallback="Loading agent tools…">
      <AgentPanel />
    </Suspense>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <NavBar />
        <main className="container">
          <Routes>
            <Route path="/" element={<LoginPage />} />
            <Route
              path="/book"
              element={
                <ProtectedRoute>
                  <BookParcelPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-parcels"
              element={
                <ProtectedRoute>
                  <MyParcelsPage />
                </ProtectedRoute>
              }
            />
            <Route path="/agent" element={<AgentRoute />} />
          </Routes>
        </main>
      </BrowserRouter>
    </AuthProvider>
  );
}
