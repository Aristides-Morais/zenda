import { useEffect, useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { Modal } from "../components/Modal";
import { Alert, EmptyState, Field, ListSkeleton, Pagination } from "../components/ui";
import * as salesApi from "../features/sales/sale.api";
import * as productsApi from "../features/products/products.api";
import * as customersApi from "../features/customers/customer.api";
import type { Sale } from "../features/sales/types";
import type { Product } from "../features/products/types";
import type { Customer } from "../features/customers/types";

const kz = new Intl.NumberFormat("pt-AO", { style: "currency", currency: "AOA", maximumFractionDigits: 0 });
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("pt-AO");

type CartItem = { product: Product; quantity: number };

export default function SalesPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState("1");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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

  async function openModal() {
    setModalOpen(true);
    setFormError(null);
    setCart([]);
    setCustomerId("");
    setProductId("");
    setQty("1");
    setLookupLoading(true);
    try {
      const [c, p] = await Promise.all([
        customersApi.listCustomers({ limit: 100 }),
        productsApi.listProducts({ limit: 100 }),
      ]);
      setCustomers(c.data);
      setProducts(p.data);
    } catch {
      setFormError("Não foi possível carregar clientes e produtos. Feche e tente novamente.");
    } finally {
      setLookupLoading(false);
    }
  }

  function addToCart() {
    const product = products.find((p) => p.id === productId);
    if (!product) { setFormError("Escolha um produto."); return; }
    const q = Math.floor(Number(qty));
    if (!q || q < 1) { setFormError("Indique uma quantidade válida."); return; }

    const inCart = cart.find((i) => i.product.id === product.id)?.quantity ?? 0;
    if (inCart + q > product.stock) {
      setFormError(`Stock insuficiente. Ainda pode adicionar ${Math.max(product.stock - inCart, 0)} un.`);
      return;
    }

    setCart((prev) =>
      inCart
        ? prev.map((i) => (i.product.id === product.id ? { ...i, quantity: i.quantity + q } : i))
        : [...prev, { product, quantity: q }]
    );
    setProductId("");
    setQty("1");
    setFormError(null);
  }

  const removeFromCart = (id: string) => setCart((prev) => prev.filter((i) => i.product.id !== id));
  const total = cart.reduce((sum, i) => sum + i.product.price * i.quantity, 0);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (cart.length === 0) { setFormError("Adicione pelo menos um produto."); return; }
    setSubmitting(true);
    setFormError(null);
    try {
      await salesApi.createSale({
        customerId: customerId || undefined,
        items: cart.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
      });
      setModalOpen(false);
      loadSales();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Não foi possível registar a venda.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Vendas"
        subtitle="Histórico de transações"
        actions={<button onClick={openModal} className="btn-primary"><Plus className="h-4 w-4" /> Nova venda</button>}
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
              action={<button onClick={openModal} className="btn-primary">Registar venda</button>}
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Registar venda" size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && <Alert>{formError}</Alert>}

          <Field label="Cliente (opcional)">
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="input" disabled={lookupLoading}>
              <option value="">Consumidor final</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>

          <div className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 sm:p-4">
            <Field label="Produto">
              <select value={productId} onChange={(e) => setProductId(e.target.value)} className="input" disabled={lookupLoading}>
                <option value="">{lookupLoading ? "A carregar…" : "Selecione um produto"}</option>
                {products.filter((p) => p.stock > 0).map((p) => (
                  <option key={p.id} value={p.id}>{p.name} · {kz.format(p.price)} · stock {p.stock}</option>
                ))}
              </select>
            </Field>
            <div className="flex items-end gap-3">
              <div className="w-28">
                <Field label="Quantidade">
                  <input type="number" inputMode="numeric" min="1" value={qty} onChange={(e) => setQty(e.target.value)} className="input" />
                </Field>
              </div>
              <button type="button" onClick={addToCart} className="btn-secondary flex-1">Adicionar à venda</button>
            </div>
          </div>

          {cart.length > 0 && (
            <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
              {cart.map((i) => (
                <li key={i.product.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-zinc-900">{i.product.name}</p>
                    <p className="text-xs text-zinc-500">{i.quantity} × {kz.format(i.product.price)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-medium tabular-nums">{kz.format(i.product.price * i.quantity)}</span>
                    <button type="button" onClick={() => removeFromCart(i.product.id)} aria-label={`Remover ${i.product.name}`} className="rounded-md p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-col gap-3 border-t border-zinc-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs text-zinc-500">Total</p>
              <p className="text-xl font-semibold tabular-nums">{kz.format(total)}</p>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
              <button type="submit" disabled={submitting || cart.length === 0} className="btn-primary">
                {submitting ? "A processar…" : "Finalizar venda"}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </>
  );
}