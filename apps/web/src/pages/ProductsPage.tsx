import { useEffect, useState, type FormEvent } from "react";
import { Plus, Search } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { Modal } from "../components/Modal";
import * as productsApi from "../features/products/products.api";
import type { Product } from "../features/products/types";

const kz = new Intl.NumberFormat("pt-AO", { style: "currency", currency: "AOA", maximumFractionDigits: 0 });
const EMPTY_FORM = { name: "", sku: "", price: "", cost: "", stock: "0", minStock: "5" };

function StockBadge({ p }: { p: Product }) {
  const low = p.stock <= p.minStock;
  return (
    <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${low ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
      {p.stock} un.
    </span>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function loadProducts() {
    setLoading(true);
    try {
      const res = await productsApi.listProducts({ q: search, page, limit: 10 });
      setProducts(res.data);
      setTotalPages(res.meta.totalPages);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar os produtos.");
    } finally {
      setLoading(false);
    }
  }

 useEffect(() => {
  const t = setTimeout(loadProducts, 300);
  return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [search, page]);

  const set = (k: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(p: Product) {
    setEditing(p);
    setForm({
      name: p.name,
      sku: p.sku || "",
      price: String(p.price),
      cost: String(p.cost),
      stock: String(p.stock),
      minStock: String(p.minStock),
    });
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const payload = {
        name: form.name,
        sku: form.sku || undefined,
        price: Number(form.price),
        cost: Number(form.cost),
        stock: Number(form.stock),
        minStock: Number(form.minStock),
      };
      if (editing) await productsApi.updateProduct(editing.id, payload);
      else await productsApi.createProduct(payload);
      setModalOpen(false);
      loadProducts();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Não foi possível guardar o produto.");
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await productsApi.deleteProduct(toDelete.id);
      setToDelete(null);
      loadProducts();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Não foi possível apagar o produto.");
    } finally {
      setDeleting(false);
    }
  }

  const RowActions = ({ p }: { p: Product }) => (
    <div className="flex items-center gap-2">
      <button onClick={() => openEdit(p)} className="btn-secondary !px-3 !py-1.5">Editar</button>
      <button onClick={() => { setDeleteError(null); setToDelete(p); }} className="rounded-lg px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50">
        Apagar
      </button>
    </div>
  );

  return (
    <>
      <PageHeader
        title="Produtos"
        subtitle="Catálogo e controlo de stock"
        actions={
          <button onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" /> Novo produto
          </button>
        }
      />

      <div className="p-4 md:p-8">
        <div className="card overflow-hidden">
          <div className="border-b border-zinc-200 p-3 md:p-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                placeholder="Pesquisar por nome ou SKU"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="input pl-9"
              />
            </div>
          </div>

          {loading ? (
            <div className="space-y-px" aria-busy="true">
              {[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-16 animate-pulse bg-zinc-50 md:h-14" />)}
            </div>
          ) : error ? (
            <div className="px-6 py-12 text-center text-sm text-red-600">{error}</div>
          ) : products.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-zinc-900">{search ? "Nenhum resultado" : "Ainda não tem produtos"}</p>
              <p className="mt-1 text-sm text-zinc-500">
                {search ? "Tente outro nome ou SKU." : "Adicione o primeiro produto para começar a registar vendas."}
              </p>
              {!search && <button onClick={openCreate} className="btn-primary mt-4">Adicionar produto</button>}
            </div>
          ) : (
            <>
              {/* Telemóvel: cartões */}
              <ul className="divide-y divide-zinc-100 md:hidden">
                {products.map((p) => (
                  <li key={p.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-zinc-900">{p.name}</p>
                        <p className="text-xs text-zinc-500">{p.sku || "Sem SKU"}</p>
                      </div>
                      <StockBadge p={p} />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold tabular-nums">{kz.format(p.price)}</span>
                      <RowActions p={p} />
                    </div>
                  </li>
                ))}
              </ul>

              {/* Desktop: tabela */}
              <table className="hidden w-full text-left text-sm md:table">
                <thead className="bg-zinc-50 text-xs font-medium text-zinc-500">
                  <tr>
                    <th className="px-5 py-3">Produto</th>
                    <th className="px-5 py-3">SKU</th>
                    <th className="px-5 py-3 text-right">Preço</th>
                    <th className="px-5 py-3">Stock</th>
                    <th className="px-5 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-zinc-50/70">
                      <td className="px-5 py-3 font-medium text-zinc-900">{p.name}</td>
                      <td className="px-5 py-3 text-zinc-500">{p.sku || "—"}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{kz.format(p.price)}</td>
                      <td className="px-5 py-3"><StockBadge p={p} /></td>
                      <td className="px-5 py-3"><div className="flex justify-end"><RowActions p={p} /></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          <div className="flex items-center justify-between border-t border-zinc-200 px-4 py-3 text-sm md:px-5">
            <span className="text-zinc-500">Página {page} de {totalPages}</span>
            <div className="flex gap-2">
              <button disabled={page === 1} onClick={() => setPage((p) => p - 1)} className="btn-secondary !py-1.5">Anterior</button>
              <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="btn-secondary !py-1.5">Seguinte</button>
            </div>
          </div>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Editar produto" : "Novo produto"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>}
          <Field label="Nome"><input required value={form.name} onChange={set("name")} className="input" /></Field>
          <Field label="SKU (opcional)"><input value={form.sku} onChange={set("sku")} className="input" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Preço (Kz)"><input type="number" inputMode="decimal" required min="0" step="0.01" value={form.price} onChange={set("price")} className="input" /></Field>
            <Field label="Custo (Kz)"><input type="number" inputMode="decimal" required min="0" step="0.01" value={form.cost} onChange={set("cost")} className="input" /></Field>
            <Field label="Stock"><input type="number" inputMode="numeric" required min="0" value={form.stock} onChange={set("stock")} className="input" /></Field>
            <Field label="Stock mínimo"><input type="number" inputMode="numeric" required min="0" value={form.minStock} onChange={set("minStock")} className="input" /></Field>
          </div>
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={submitting} className="btn-primary">{submitting ? "A guardar…" : "Guardar produto"}</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!toDelete} onClose={() => setToDelete(null)} title="Apagar produto" size="sm">
        <p className="text-sm text-zinc-600">
          Vai apagar <strong className="text-zinc-900">{toDelete?.name}</strong>. Esta ação não pode ser desfeita.
        </p>
        {deleteError && <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{deleteError}</div>}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button onClick={() => setToDelete(null)} className="btn-secondary">Cancelar</button>
          <button onClick={confirmDelete} disabled={deleting} className="btn-danger">{deleting ? "A apagar…" : "Apagar produto"}</button>
        </div>
      </Modal>
    </>
  );
}