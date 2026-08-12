import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { SseProvider } from "./context/SseContext";
import Layout from "./components/Layout";
import LoginPage from "./pages/LoginPage";
import ClientsPage from "./pages/ClientsPage";
import TradesPage from "./pages/TradesPage";
import IncentivesPage from "./pages/IncentivesPage";
import AdminSyncPanel from "./components/AdminSyncPanel";

// Protected Route wrapper
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return (
    <>
      {/* Management sees the Sync Panel at the top of protected pages */}
      {user?.role === "MANAGEMENT" && (
        <div style={{ padding: "24px 24px 0 24px" }}>
          <AdminSyncPanel />
        </div>
      )}
      {children}
    </>
  );
}

// Inner app that consumes auth context
function AppContent() {
  const { token } = useAuth();
  
  return (
    <SseProvider token={token}>
      <Layout>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<ProtectedRoute><ClientsPage /></ProtectedRoute>} />
          <Route path="/trades" element={<ProtectedRoute><TradesPage /></ProtectedRoute>} />
          <Route path="/incentives" element={<ProtectedRoute><IncentivesPage /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </SseProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </AuthProvider>
  );
}
