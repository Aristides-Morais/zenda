import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  BarChart3,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  ShoppingCart,
  Store,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "../features/auth/AuthContext";

type Role = "OWNER" | "MANAGER" | "EMPLOYEE";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/produtos", label: "Produtos", icon: Package, roles: ["OWNER", "MANAGER"] },
  { to: "/vendas", label: "Vendas", icon: ShoppingCart },
  { to: "/relatorios", label: "Relatórios", icon: BarChart3, roles: ["OWNER", "MANAGER"] },
  { to: "/dividas", label: "Dívidas", icon: Wallet, roles: ["OWNER", "MANAGER"] },
  { to: "/despesas", label: "Despesas", icon: Receipt },
  { to: "/kanda", label: "Loja Kanda", icon: Store, roles: ["OWNER", "MANAGER"] },
  { to: "/faturacao", label: "Faturação", icon: CreditCard, roles: ["OWNER"] },
] satisfies { to: string; label: string; icon: typeof Package; end?: boolean; roles?: Role[] }[];

const ROLE_LABEL: Record<Role, string> = { OWNER: "Dono", MANAGER: "Gestor", EMPLOYEE: "Funcionário" };

function Brand() {
  return (
    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">Z</div>
  );
}

export function AppLayout({ children }: { children: ReactNode }) {
  const { user, business, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const role = (business?.role as Role) || "EMPLOYEE";
  const items = NAV.filter((i) => !("roles" in i) || (i.roles as Role[]).includes(role));

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-dvh md:flex">
      {/* Barra superior (telemóvel) */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-zinc-200 bg-white/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur md:hidden">
        <div className="flex items-center gap-2.5">
          <Brand />
          <span className="font-semibold tracking-tight">Zenda</span>
        </div>
        <button
          onClick={() => setMenuOpen(true)}
          aria-label="Abrir menu"
          aria-expanded={menuOpen}
          className="-mr-2 rounded-lg p-2 text-zinc-600 hover:bg-zinc-100"
        >
          <Menu className="h-6 w-6" />
        </button>
      </div>

      {menuOpen && <div className="fixed inset-0 z-40 bg-zinc-950/40 md:hidden" onClick={() => setMenuOpen(false)} aria-hidden />}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-zinc-200 bg-white transition-transform duration-200
          md:sticky md:top-0 md:h-dvh md:w-64 md:shrink-0 md:translate-x-0
          ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-14 items-center justify-between border-b border-zinc-200 px-4 md:h-16 md:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <Brand />
            <div className="min-w-0">
              <div className="font-semibold leading-tight tracking-tight">Zenda</div>
              <div className="flex items-center gap-1.5 truncate text-xs text-zinc-500">
                <span className="truncate">{business?.name ?? "—"}</span>
                {business?.plan === "PRO" && (
                  <span className="rounded bg-brand-50 px-1.5 py-px text-[10px] font-semibold text-brand-600">PRO</span>
                )}
              </div>
            </div>
          </div>
          <button onClick={() => setMenuOpen(false)} aria-label="Fechar menu" className="-mr-2 rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 md:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3" aria-label="Principal">
          {items.map(({ to, label, icon: Icon, ...rest }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMenuOpen(false)}
              end={"end" in rest ? rest.end : false}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors md:py-2 ${
                  isActive ? "bg-brand-600 text-white" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                }`
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-zinc-200 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-sm font-semibold text-zinc-700">
              {user?.name?.charAt(0).toUpperCase() ?? "?"}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{user?.name}</div>
              <div className="truncate text-xs text-zinc-500">{ROLE_LABEL[role]} · {user?.email}</div>
            </div>
          </div>
          <button onClick={handleLogout} className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-600 hover:bg-zinc-100 md:py-2">
            <LogOut className="h-[18px] w-[18px]" />
            Terminar sessão
          </button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}