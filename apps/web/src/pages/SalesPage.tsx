import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { PosScreen } from "../components/PosScreen";
import { EmptyState, ListSkeleton, Pagination } from "../components/ui";
import { kz } from "../lib/format";
import * as salesApi from "../features/sales/sale.api";
import type { Sale } from "../features/sales/types";

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("pt-AO");

export default function SalesPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [posOpen, setPosOpen] = useState(false);

  async function loadSales() {
    setLoading(true);
    try {
      const res = await salesApi.listSales({ page, limit: 10 });
      setSales(res.data);
      setTotalPages(res.meta.totalPages);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar as vendas.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(loadSales, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const openPos = () => setPosOpen(true);

  return (
    <>
      <PageHeader
        title="Vendas"
        subtitle="Histórico de transações"
        actions={
          <button onClick={openPos} className="btn-primary">
            <Plus className="h-4 w-4" /> Nova venda
          </button>
        }
      />

      <div className="p-4 md:p-8">
        <div className="card overflow-hidden">
          {loading ? (
            <ListSkeleton />
          ) : error ? (
            <div className="px-6 py-12 text-center text-sm text-red-600">{error}</div>
          ) : sales.length === 0 ? (
            <EmptyState
              title="Ainda não há vendas"
              text="Registe a primeira venda e o stock é atualizado automaticamente."
              action={<button onClick={openPos} className="btn-primary">Registar venda</button>}
            />
          ) : (
            <>
              <ul className="divide-y divide-zinc-100 md:hidden">
                {sales.map((s) => (
                  <li key={s.id} className="flex items-start justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-zinc-900">{s.customer?.name || "Consumidor final"}</p>
                      <p className="text-xs text-zinc-500">
                        {fmtDate(s.createdAt)} · {s._count?.items || 0} item(ns){s.user?.name ? ` · ${s.user.name}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums">{kz.format(s.total)}</span>
                  </li>
                ))}
              </ul>

              <table className="hidden w-full text-left text-sm md:table">
                <thead className="bg-zinc-50 text-xs font-medium text-zinc-500">
                  <tr>
                    <th className="px-5 py-3">Data</th>
                    <th className="px-5 py-3">Cliente</th>
                    <th className="px-5 py-3">Vendedor</th>
                    <th className="px-5 py-3 text-center">Itens</th>
                    <th className="px-5 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {sales.map((s) => (
                    <tr key={s.id} className="hover:bg-zinc-50/70">
                      <td className="whitespace-nowrap px-5 py-3 text-zinc-600">{fmtDate(s.createdAt)}</td>
                      <td className="px-5 py-3 font-medium text-zinc-900">{s.customer?.name || "Consumidor final"}</td>
                      <td className="px-5 py-3 text-zinc-600">{s.user?.name}</td>
                      <td className="px-5 py-3 text-center text-zinc-600">{s._count?.items || 0}</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums">{kz.format(s.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          <Pagination page={page} totalPages={totalPages} onChange={setPage} />
        </div>
      </div>

      {posOpen && (
        <PosScreen
          onClose={() => setPosOpen(false)}
          onDone={() => {
            setPosOpen(false);
            loadSales();
          }}
        />
      )}
    </>
  );
}