import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { SaleReceiptModal } from "../components/SaleReceiptModal";
import { Alert, EmptyState } from "../components/ui";
import { compactNumber, formatDateTime, kz } from "../lib/format";
import { getSalesReport, type Period, type ReportData } from "../features/reports/reports.api";

const PERIODS: { key: Period; label: string }[] = [
  { key: "day", label: "Dia" },
  { key: "month", label: "Mês" },
  { key: "year", label: "Ano" },
];

const AXIS_TICK = { fontSize: 11, fill: "#71717a" };

// "Hoje" em Luanda (UTC+1)
const todayLuanda = () => new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);

function shift(period: Period, anchor: string, delta: number): string {
  const d = new Date(`${anchor}T12:00:00Z`);
  if (period === "day") d.setUTCDate(d.getUTCDate() + delta);
  else if (period === "month") {
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + delta);
  } else {
    d.setUTCMonth(0, 1);
    d.setUTCFullYear(d.getUTCFullYear() + delta);
  }
  return d.toISOString().slice(0, 10);
}

function periodLabel(period: Period, anchor: string): string {
  const d = new Date(`${anchor}T12:00:00Z`);
  if (period === "day") return d.toLocaleDateString("pt-AO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  if (period === "month") return d.toLocaleDateString("pt-AO", { month: "long", year: "numeric", timeZone: "UTC" });
  return String(d.getUTCFullYear());
}

function Stat({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "green" }) {
  return (
    <div className="card p-4 md:p-5">
      <div className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</div>
      <div className={`truncate text-lg font-semibold tabular-nums sm:text-2xl ${tone === "green" ? "text-emerald-600" : "text-zinc-900"}`}>
        {value}
      </div>
    </div>
  );
}

export default function ReportsPage() {
  const [period, setPeriod] = useState<Period>("day");
  const [anchor, setAnchor] = useState(todayLuanda);
  const [result, setResult] = useState<{ key: string; data?: ReportData; error?: string } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const key = `${period}|${anchor}`;

  useEffect(() => {
    let cancelled = false;
    getSalesReport(period, anchor)
      .then((data) => {
        if (!cancelled) setResult({ key, data });
      })
      .catch((err: unknown) => {
        if (!cancelled) setResult({ key, error: err instanceof Error ? err.message : "Não foi possível carregar o relatório." });
      });
    return () => {
      cancelled = true;
    };
  }, [period, anchor, key]);

  const current = result?.key === key ? result : null;
  const data = current?.data;

  return (
    <>
      <PageHeader title="Relatórios" subtitle="Vendas por dia, mês e ano" />

      <div className="space-y-5 p-4 md:p-8">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex self-start rounded-full border border-zinc-200 bg-white p-1">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                onClick={() => setPeriod(p.key)}
                className={`rounded-full px-5 py-2 text-sm font-medium transition-colors ${
                  period === p.key ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setAnchor(shift(period, anchor, -1))} aria-label="Anterior" className="btn-secondary px-3!">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-40 text-center text-sm font-semibold first-letter:uppercase">{periodLabel(period, anchor)}</span>
            <button onClick={() => setAnchor(shift(period, anchor, 1))} aria-label="Seguinte" className="btn-secondary px-3!">
              <ChevronRight className="h-4 w-4" />
            </button>

            {period === "day" && (
              <input
                type="date"
                value={anchor}
                max={todayLuanda()}
                onChange={(e) => e.target.value && setAnchor(e.target.value)}
                aria-label="Escolher dia"
                className="input w-auto"
              />
            )}
            {period === "month" && (
              <input
                type="month"
                value={anchor.slice(0, 7)}
                onChange={(e) => e.target.value && setAnchor(`${e.target.value}-01`)}
                aria-label="Escolher mês"
                className="input w-auto"
              />
            )}
            {period === "year" && (
              <input
                type="number"
                min={2000}
                max={2100}
                value={anchor.slice(0, 4)}
                onChange={(e) => {
                  const y = Number(e.target.value);
                  if (y >= 2000 && y <= 2100) setAnchor(`${y}-01-01`);
                }}
                aria-label="Escolher ano"
                className="input w-28"
              />
            )}

            <button onClick={() => setAnchor(todayLuanda())} className="btn-secondary">Hoje</button>
          </div>
        </div>

        {current?.error && <Alert>{current.error}</Alert>}

        {!current ? (
          <div className="space-y-4" aria-busy="true">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-white" />)}
            </div>
            <div className="h-64 animate-pulse rounded-xl bg-white" />
          </div>
        ) : data ? (
          <>
            <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
              <Stat label="Total vendido" value={kz.format(data.summary.total)} />
              <Stat label="Vendas" value={String(data.summary.count)} />
              <Stat label="Ticket médio" value={kz.format(data.summary.averageTicket)} />
              <Stat label="Lucro estimado" value={kz.format(data.summary.profit)} tone="green" />
            </div>

            <div className="card p-4 md:p-5">
              <h2 className="mb-4 font-semibold text-zinc-900">
                {period === "day" ? "Vendas por hora" : period === "month" ? "Vendas por dia" : "Vendas por mês"}
              </h2>
              <div className="h-56 md:h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.series} margin={{ left: 0, right: 8, top: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" vertical={false} />
                    <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={14} />
                    <YAxis width={52} tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={(v) => compactNumber.format(Number(v))} />
                    <Tooltip
                      formatter={(v) => kz.format(Number(v))}
                      cursor={{ fill: "#f4f4f5" }}
                      contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e4e4e7" }}
                    />
                    <Bar dataKey="total" name="Vendas" fill="#2e7d32" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 md:px-5">
                <h2 className="font-semibold text-zinc-900">Vendas do período</h2>
                <span className="text-xs text-zinc-500">{data.summary.itemsSold} unidade(s) vendida(s)</span>
              </div>

              {data.sales.length === 0 ? (
                <EmptyState title="Sem vendas neste período" text="Escolha outro dia, mês ou ano." />
              ) : (
                <>
                  <ul className="divide-y divide-zinc-100 md:hidden">
                    {data.sales.map((s) => (
                      <li key={s.id}>
                        <button onClick={() => setOpenId(s.id)} className="flex w-full items-start justify-between gap-3 p-4 text-left hover:bg-zinc-50">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-zinc-900">{s.customerName || "Consumidor final"}</p>
                            <p className="text-xs text-zinc-500">
                              {formatDateTime(s.createdAt)} · {s.itemsCount} item(ns)
                            </p>
                          </div>
                          <span className="shrink-0 font-semibold tabular-nums">{kz.format(s.total)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>

                  <table className="hidden w-full text-left text-sm md:table">
                    <thead className="bg-zinc-50 text-xs font-medium text-zinc-500">
                      <tr>
                        <th className="px-5 py-3">Data e hora</th>
                        <th className="px-5 py-3">Cliente</th>
                        <th className="px-5 py-3">Vendedor</th>
                        <th className="px-5 py-3 text-center">Itens</th>
                        <th className="px-5 py-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {data.sales.map((s) => (
                        <tr
                          key={s.id}
                          tabIndex={0}
                          onClick={() => setOpenId(s.id)}
                          onKeyDown={(e) => e.key === "Enter" && setOpenId(s.id)}
                          className="cursor-pointer hover:bg-zinc-50/70"
                        >
                          <td className="whitespace-nowrap px-5 py-3 text-zinc-600">{formatDateTime(s.createdAt)}</td>
                          <td className="px-5 py-3 font-medium text-zinc-900">{s.customerName || "Consumidor final"}</td>
                          <td className="px-5 py-3 text-zinc-600">{s.sellerName}</td>
                          <td className="px-5 py-3 text-center text-zinc-600">{s.itemsCount}</td>
                          <td className="px-5 py-3 text-right font-semibold tabular-nums">{kz.format(s.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}

              {data.truncated && (
                <p className="border-t border-zinc-200 px-5 py-3 text-xs text-zinc-500">
                  Mostradas as 5000 vendas mais recentes. Os totais acima incluem todas.
                </p>
              )}
            </div>
          </>
        ) : null}
      </div>

      <SaleReceiptModal saleId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}