import { useEffect, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { Modal } from "../components/Modal";
import { Alert, EmptyState, Field, ListSkeleton } from "../components/ui";
import { apiFetch } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import { kz } from "../lib/format";
import { KandaStoreLink } from "../components/KandaStoreLink";

type OrderItem = { id: string; quantity: number; unitPrice: number; product: { name: string } };
type Order = {
  id: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  total: number;
  status: string;
  createdAt: string;
  items: OrderItem[];
};
type EcomProduct = { id: string; name: string; price: number; stock: number };

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("pt-AO");

const STATUS: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "Pendente", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  PAID: { label: "Pago", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  SHIPPED: { label: "Enviado", cls: "bg-purple-50 text-purple-700 border-purple-200" },
  DELIVERED: { label: "Entregue", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  CANCELLED: { label: "Cancelado", cls: "bg-red-50 text-red-700 border-red-200" },
};
const STATUS_KEYS = Object.keys(STATUS);
const EMPTY_FORM = { name: "", description: "", price: "", stock: "0" };

function StatusSelect({ order, onChange }: { order: Order; onChange: (status: string) => void }) {
  const s = STATUS[order.status] ?? { label: order.status, cls: "bg-zinc-50 text-zinc-700 border-zinc-200" };
  return (
    <select
      value={order.status}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Estado do pedido"
      className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none ${s.cls}`}
    >
      {STATUS_KEYS.map((k) => (
        <option key={k} value={k}>{STATUS[k].label}</option>
      ))}
    </select>
  );
}

export default function KandaAdminPage() {
  const { business } = useAuth();
  const [tab, setTab] = useState<"orders" | "products">("orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<EcomProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Order | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  async function loadData() {
    setLoading(true);
    try {
      if (tab === "orders") {
        setOrders(await apiFetch<Order[]>("/api/v1/ecom/orders"));
      } else {
        setProducts(await apiFetch<EcomProduct[]>("/api/v1/ecom/products"));
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar os dados.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  // Todos os hooks ficam acima deste ponto.
  if (business?.role === "EMPLOYEE") {
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <h2 className="mb-2 text-lg font-semibold text-red-700">Acesso negado</h2>
          <p className="text-sm text-red-600">Precisa de permissões de Gestor ou Dono para aceder à loja online.</p>
        </div>
      </div>
    );
  }

  async function handleUpdateStatus(order: Order, status: string) {
    setError(null);
    try {
      await apiFetch(`/api/v1/ecom/orders/${order.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status } : o)));
      setSelected((prev) => (prev && prev.id === order.id ? { ...prev, status } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível atualizar o estado do pedido.");
    }
  }

  async function handleCreateProduct(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      await apiFetch("/api/v1/ecom/products", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          description: form.description || undefined,
          price: Number(form.price),
          stock: Number(form.stock),
        }),
      });
      setModalOpen(false);
      setForm(EMPTY_FORM);
      loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Não foi possível criar o produto.");
    } finally {
      setSubmitting(false);
    }
  }

  const set = (k: keyof typeof EMPTY_FORM) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function openCreate() {
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  }

  return (
    <>
      <PageHeader
        title="Kanda"
        subtitle="Gestão da loja online"
        actions={
          tab === "products" && (
            <button onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" /> Novo produto
            </button>
          )
        }
      />

      <div className="p-4 md:p-8">
        <KandaStoreLink />
        <div className="mb-5 flex gap-1 border-b border-zinc-200">
          {(
            [
              ["orders", "Pedidos recebidos"],
              ["products", "Produtos na loja"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`-mb-px border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                tab === key ? "border-zinc-900 text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && <div className="mb-4"><Alert>{error}</Alert></div>}

        <div className="card overflow-hidden">
          {loading ? (
            <ListSkeleton />
          ) : tab === "orders" ? (
            orders.length === 0 ? (
              <EmptyState title="Nenhum pedido recebido" text="Os pedidos feitos na loja Kanda aparecem aqui." />
            ) : (
              <>
                <ul className="divide-y divide-zinc-100 md:hidden">
                  {orders.map((o) => (
                    <li key={o.id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-zinc-900">{o.customerName}</p>
                          <p className="text-xs text-zinc-500">{o.customerPhone} · {fmtDate(o.createdAt)}</p>
                        </div>
                        <span className="shrink-0 font-semibold tabular-nums">{kz.format(o.total)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <StatusSelect order={o} onChange={(s) => handleUpdateStatus(o, s)} />
                        <button onClick={() => setSelected(o)} className="btn-secondary px-3! py-1.5!">Detalhes</button>
                      </div>
                    </li>
                  ))}
                </ul>

                <table className="hidden w-full text-left text-sm md:table">
                  <thead className="bg-zinc-50 text-xs font-medium text-zinc-500">
                    <tr>
                      <th className="px-5 py-3">Data</th>
                      <th className="px-5 py-3">Cliente</th>
                      <th className="px-5 py-3 text-right">Total</th>
                      <th className="px-5 py-3">Estado</th>
                      <th className="px-5 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {orders.map((o) => (
                      <tr key={o.id} className="hover:bg-zinc-50/70">
                        <td className="whitespace-nowrap px-5 py-3 text-zinc-600">{fmtDate(o.createdAt)}</td>
                        <td className="px-5 py-3">
                          <span className="font-medium text-zinc-900">{o.customerName}</span>
                          <span className="block text-xs text-zinc-500">{o.customerPhone}</span>
                        </td>
                        <td className="px-5 py-3 text-right font-semibold tabular-nums">{kz.format(o.total)}</td>
                        <td className="px-5 py-3"><StatusSelect order={o} onChange={(s) => handleUpdateStatus(o, s)} /></td>
                        <td className="px-5 py-3 text-right">
                          <button onClick={() => setSelected(o)} className="btn-secondary px-3! py-1.5!">Ver detalhes</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )
          ) : products.length === 0 ? (
            <EmptyState
              title="Nenhum produto na loja"
              text="Adicione produtos para os clientes poderem comprar na Kanda."
              action={<button onClick={openCreate} className="btn-primary">Adicionar produto</button>}
            />
          ) : (
            <>
              <ul className="divide-y divide-zinc-100 md:hidden">
                {products.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-zinc-900">{p.name}</p>
                      <p className="text-sm tabular-nums text-zinc-500">{kz.format(p.price)}</p>
                    </div>
                    <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${p.stock > 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                      {p.stock} un.
                    </span>
                  </li>
                ))}
              </ul>

              <table className="hidden w-full text-left text-sm md:table">
                <thead className="bg-zinc-50 text-xs font-medium text-zinc-500">
                  <tr>
                    <th className="px-5 py-3">Produto</th>
                    <th className="px-5 py-3 text-right">Preço</th>
                    <th className="px-5 py-3">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-zinc-50/70">
                      <td className="px-5 py-3 font-medium text-zinc-900">{p.name}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{kz.format(p.price)}</td>
                      <td className="px-5 py-3">
                        <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${p.stock > 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                          {p.stock} un.
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>

      {/* Detalhes do pedido */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title="Detalhes do pedido">
        {selected && (
          <div className="space-y-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Cliente</p>
              <p className="mt-1 font-medium text-zinc-900">{selected.customerName}</p>
              <p className="text-sm text-zinc-600">{selected.customerPhone}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Endereço de entrega</p>
              <p className="mt-1 text-sm text-zinc-900">{selected.customerAddress}</p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
              <p className="mb-3 text-xs font-medium uppercase tracking-wide text-zinc-500">Produtos</p>
              <ul className="space-y-2">
                {selected.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3 text-sm">
                    <span className="text-zinc-700">{item.quantity} × {item.product.name}</span>
                    <span className="font-medium tabular-nums">{kz.format(item.quantity * item.unitPrice)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex justify-between border-t border-zinc-200 pt-3 font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{kz.format(selected.total)}</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <StatusSelect order={selected} onChange={(s) => handleUpdateStatus(selected, s)} />
              <button onClick={() => setSelected(null)} className="btn-secondary">Fechar</button>
            </div>
          </div>
        )}
      </Modal>

      {/* Novo produto */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Novo produto para a loja">
        <form onSubmit={handleCreateProduct} className="space-y-4">
          {formError && <Alert>{formError}</Alert>}
          <Field label="Nome do produto"><input required maxLength={120} value={form.name} onChange={set("name")} className="input" /></Field>
          <Field label="Descrição (opcional)"><textarea rows={3} maxLength={500} value={form.description} onChange={set("description")} className="input resize-none" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Preço (Kz)"><input type="number" inputMode="decimal" required min="0" value={form.price} onChange={set("price")} className="input" /></Field>
            <Field label="Stock inicial"><input type="number" inputMode="numeric" required min="0" value={form.stock} onChange={set("stock")} className="input" /></Field>
          </div>
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={submitting} className="btn-primary">{submitting ? "A guardar…" : "Criar produto"}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}