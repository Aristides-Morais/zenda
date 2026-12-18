import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./features/auth/AuthContext";
import { ProtectedRoute, PublicOnlyRoute } from "./components/ProtectedRoute";
import { AppLayout } from "./components/AppLayout";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import ProductsPage from "./pages/ProductsPage";
import SalesPage from "./pages/SalesPage";
import ReportsPage from "./pages/ReportsPage";
import DebtsPage from "./pages/DebtsPage";
import ExpensesPage from "./pages/ExpensesPage";
import BillingPage from "./pages/BillingPage";
import KandaAdminPage from "./pages/KandaAdminPage";

function Protected({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
          <Route path="/register" element={<PublicOnlyRoute><RegisterPage /></PublicOnlyRoute>} />

          <Route path="/" element={<Protected><DashboardPage /></Protected>} />
          <Route path="/produtos" element={<Protected><ProductsPage /></Protected>} />
          <Route path="/vendas" element={<Protected><SalesPage /></Protected>} />
          <Route path="/relatorios" element={<Protected><ReportsPage /></Protected>} />
          <Route path="/dividas" element={<Protected><DebtsPage /></Protected>} />
          <Route path="/despesas" element={<Protected><ExpensesPage /></Protected>} />
          <Route path="/faturacao" element={<Protected><BillingPage /></Protected>} />
          <Route path="/kanda" element={<Protected><KandaAdminPage /></Protected>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}