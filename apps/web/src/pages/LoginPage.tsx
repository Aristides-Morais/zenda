import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "../features/auth/AuthContext";
import { Alert } from "../components/ui";

const POINTS = [
  "Vendas e stock sempre atualizados",
  "Despesas e lucro num só painel",
  "Feito para pequenos negócios em Angola",
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login({ email, password });
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível entrar. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-2">
      {/* Painel de marca (apenas ecrãs largos) */}
      <aside className="hidden flex-col justify-between bg-zinc-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 font-bold">Z</div>
          <span className="text-lg font-semibold tracking-tight">Zenda</span>
        </div>
        <div>
          <h2 className="max-w-md text-4xl font-semibold leading-tight tracking-tight">
            Saiba quanto o seu negócio realmente lucra.
          </h2>
          <ul className="mt-8 space-y-3 text-zinc-300">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-zinc-500">© {new Date().getFullYear()} Zenda</p>
      </aside>

      <main className="flex min-h-dvh items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 font-bold text-white">Z</div>
            <span className="text-lg font-semibold tracking-tight">Zenda</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Entrar na sua conta</h1>
          <p className="mt-1.5 text-sm text-zinc-500">Introduza o seu email e a sua password.</p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4" noValidate={false}>
            {error && <Alert>{error}</Alert>}

            <div>
              <label htmlFor="email" className="label">Email</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="o.seu@email.com"
                autoComplete="email"
                inputMode="email"
                autoCapitalize="none"
              />
            </div>

            <div>
              <label htmlFor="password" className="label">Password</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input pr-11"
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Esconder password" : "Mostrar password"}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-2 text-zinc-400 hover:text-zinc-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3!">
              {submitting ? "A entrar…" : "Entrar"}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-zinc-500">
            Ainda não tem conta?{" "}
            <Link to="/register" className="font-medium text-zinc-900 hover:underline">Criar conta</Link>
          </p>
        </div>
      </main>
    </div>
  );
}