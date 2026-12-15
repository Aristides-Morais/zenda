import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageHeader } from "../components/PageHeader";
import { kz, compactNumber } from "../lib/format";
import * as dashboardApi from "../features/dashboard/dashboard.api";
import type {
  LowStockProduct,
  SalesChartPoint,
  Summary,
  TopProduct,
} from "../features/dashboard/types";

const formatKz = (v: number) => kz.format(v);

function formatDateShort(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

const BRAND = "#2e7d32";
const BAR_COLORS = ["#2e7d32", "#3d8b40", "#55a05a", "#76b87a", "#a3d1a6"];
const TOOLTIP_STYLE = { fontSize: 12, borderRadius: 8, border: "1px solid #e4e4e7" };
const AXIS_TICK = { fontSize: 11, fill: "#71717a" };

type KpiCardProps = {
  label: string;
  value: string;
  hint?: string;
  accent?: "default" | "green" | "red";
};

function KpiCard({ label, value, hint, accent = "default" }: KpiCardProps) {
  const valueColor =
    accent === "green" ? "text-emerald-600" : accent === "red" ? "text-red-600" : "text-zinc-900";

  return (
    <div className="card p-4 md:p-5">
      <div className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</div>
      <div className={`truncate text-lg font-semibold tabular-nums sm:text-2xl ${valueColor}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-zinc-500">{hint}</div>}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-white" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="h-80 animate-pulse rounded-xl bg-white lg:col-span-2" />
        <div className="h-80 animate-pulse rounded-xl bg-white" />
      </div>
      <div className="h-80 animate-pulse rounded-xl bg-white" />
    </div>
  );
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [chart, setChart] = useState<SalesChartPoint[]>([]);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [lowStock, setLowStock] = useState<LowStockProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [s, c, t, l] = await Promise.all([
          dashboardApi.getSummary(),
          dashboardApi.getSalesChart(30),
          dashboardApi.getTopProducts(5),
          dashboardApi.getLowStock(),
        ]);
        if (cancelled) return;
        setSummary(s);
        setChart(c);
        setTopProducts(t);
        setLowStock(l);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Não foi possível carregar os dados.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Visão geral do seu negócio" />

      <div className="space-y-6 p-4 md:p-8">
        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <DashboardSkeleton />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
              <KpiCard
                label="Vendas hoje"
                value={formatKz(summary?.todaySales ?? 0)}
                hint={`${summary?.todaySalesCount ?? 0} venda(s)`}
              />
              <KpiCard label="Vendas do mês" value={formatKz(summary?.monthSales ?? 0)} />
              <KpiCard label="Despesas do mês" value={formatKz(summary?.monthExpenses ?? 0)} accent="red" />
              <KpiCard
                label="Lucro estimado"
                value={formatKz(summary?.estimatedProfit ?? 0)}
                accent={(summary?.estimatedProfit ?? 0) >= 0 ? "green" : "red"}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="card p-4 md:p-5 lg:col-span-2">
                <div className="mb-4">
                  <h2 className="font-semibold text-zinc-900">Vendas dos últimos 30 dias</h2>
                  <p className="mt-0.5 text-xs text-zinc-500">Receita diária</p>
                </div>
                <div className="h-64 md:h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chart} margin={{ left: 0, right: 8, top: 4 }}>
                      <defs>
                        <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={BRAND} stopOpacity={0.25} />
                          <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
                      <XAxis
                        dataKey="date"
                        tickFormatter={formatDateShort}
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        interval="preserveStartEnd"
                        minTickGap={24}
                      />
                      <YAxis
                        width={52}
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => compactNumber.format(Number(v))}
                      />
                      <Tooltip
                        formatter={(value) => formatKz(Number(value))}
                        labelFormatter={(label) => `Dia ${formatDateShort(String(label))}`}
                        contentStyle={TOOLTIP_STYLE}
                      />
                      <Area type="monotone" dataKey="total" stroke={BRAND} strokeWidth={2} fill="url(#salesFill)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card p-4 md:p-5">
                <h2 className="mb-4 font-semibold text-zinc-900">Stock baixo</h2>
                {lowStock.length === 0 ? (
                  <div className="py-8 text-center text-sm text-zinc-500">Tudo em ordem. Nenhum produto com stock baixo.</div>
                ) : (
                  <ul className="space-y-3">
                    {lowStock.slice(0, 6).map((p) => (
                      <li key={p.id} className="flex items-center justify-between text-sm">
                        <span className="truncate pr-2 text-zinc-700">{p.name}</span>
                        <span className="shrink-0 font-medium tabular-nums text-red-600">
                          {p.stock} / {p.minStock}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="card p-4 md:p-5">
              <h2 className="mb-4 font-semibold text-zinc-900">Produtos mais vendidos</h2>
              {topProducts.length === 0 ? (
                <div className="py-10 text-center text-sm text-zinc-500">Ainda não há vendas para mostrar.</div>
              ) : (
                <div className="h-64 md:h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topProducts} layout="vertical" margin={{ left: 0, right: 12 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" horizontal={false} />
                      <XAxis type="number" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        width={96}
                        tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 13)}…` : v)}
                      />
                      <Tooltip
                        formatter={(v) => [`${v} un.`, "Quantidade"]}
                        contentStyle={TOOLTIP_STYLE}
                        cursor={{ fill: "#f4f4f5" }}
                      />
                      <Bar dataKey="quantitySold" radius={[0, 6, 6, 0]}>
                        {topProducts.map((_, i) => (
                          <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}