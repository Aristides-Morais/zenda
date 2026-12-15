import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ImagePlus, Plus } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { Modal } from "../components/Modal";
import { Alert, ConfirmDialog, EmptyState, Field, ListSkeleton, Pagination, RowActions, SearchInput } from "../components/ui";
import { kz } from "../lib/format";
import { thumb, uploadProductImage } from "../lib/upload";
import * as productsApi from "../features/products/products.api";
import type { Product } from "../features/products/types";

const EMPTY_FORM = { name: "", sku: "", price: "", cost: "", stock: "0", minStock: "5" };

function StockBadge({ p }: { p: Product }) {
  const low = p.stock <= p.minStock;
  return (
    <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${low ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
      {p.stock} un.
    </span>
  );
}

function Thumb({ product, className }: { product: Product; className: string }) {
  const src = thumb(product.imageUrl, 160);
  return src ? (
    <img src={src} alt="" loading="lazy" className={`${className} object-cover`} />
  ) : (
    <div className={`${className} flex items-center justify-center bg-brand-50 font-semibold text-brand-600/60`}>
      {product.name.charAt(0).toUpperCase()}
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
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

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

  const set = (k: keyof typeof EMPTY_FORM) => (e: ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setImageUrl(null);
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
    setImageUrl(p.imageUrl ?? null);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setFormError(null);
    try {
      setImageUrl(await uploadProductImage(file));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Não foi possível enviar a imagem.");
    } finally {
      setUploading(false);
    }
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
        imageUrl,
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

  const askDelete = (p: Product) => {
    setDeleteError(null);
    setToDelete(p);
  };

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
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Pesquisar por nome ou SKU" />

          {loading ? (
            <ListSkeleton />
          ) : error ? (
            <div className="px-6 py-12 text-center text-sm text-red-600">{error}</div>
          ) : products.length === 0 ? (
            <EmptyState
              title={search ? "Nenhum resultado" : "Ainda não tem produtos"}
              text={search ? "Tente outro nome ou SKU." : "Adicione o primeiro produto para começar a registar vendas."}
              action={!search && <button onClick={openCreate} className="btn-primary">Adicionar produto</button>}
            />
          ) : (
            <>
              <ul className="divide-y divide-zinc-100 md:hidden">
                {products.map((p) => (
                  <li key={p.id} className="space-y-3 p-4">
                    <div className="flex items-start gap-3">
                      <Thumb product={p} className="h-14 w-14 shrink-0 rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-zinc-900">{p.name}</p>
                        <p className="text-xs text-zinc-500">{p.sku || "Sem SKU"}</p>
                        <p className="mt-1 font-semibold tabular-nums">{kz.format(p.price)}</p>
                      </div>
                      <StockBadge p={p} />
                    </div>
                    <RowActions onEdit={() => openEdit(p)} onDelete={() => askDelete(p)} />
                  </li>
                ))}
              </ul>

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
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Thumb product={p} className="h-10 w-10 shrink-0 rounded-lg" />
                          <span className="font-medium text-zinc-900">{p.name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-zinc-500">{p.sku || "—"}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{kz.format(p.price)}</td>
                      <td className="px-5 py-3"><StockBadge p={p} /></td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end"><RowActions onEdit={() => openEdit(p)} onDelete={() => askDelete(p)} /></div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          <Pagination page={page} totalPages={totalPages} onChange={setPage} />
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => !submitting && setModalOpen(false)} title={editing ? "Editar produto" : "Novo produto"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && <Alert>{formError}</Alert>}

          <Field label="Nome"><input required maxLength={120} value={form.name} onChange={set("name")} className="input" /></Field>

          <div>
            <label className="label">Foto do produto (opcional)</label>
            <div className="flex items-center gap-3">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50">
                {imageUrl ? (
                  <img src={thumb(imageUrl, 200) ?? imageUrl} alt="Pré-visualização" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-zinc-400"><ImagePlus className="h-6 w-6" /></div>
                )}
                {uploading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-white/80 text-xs font-medium text-zinc-700">A enviar…</div>
                )}
              </div>
              <div className="flex flex-col items-start gap-2">
                <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="btn-secondary px-3! py-1.5!">
                  {imageUrl ? "Trocar foto" : "Escolher da galeria"}
                </button>
                {imageUrl && !uploading && (
                  <button type="button" onClick={() => setImageUrl(null)} className="text-sm font-medium text-red-600 hover:underline">
                    Remover foto
                  </button>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
            </div>
          </div>

          <Field label="SKU (opcional)"><input maxLength={50} value={form.sku} onChange={set("sku")} className="input" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Preço (Kz)"><input type="number" inputMode="decimal" required min="0" step="0.01" value={form.price} onChange={set("price")} className="input" /></Field>
            <Field label="Custo (Kz)"><input type="number" inputMode="decimal" required min="0" step="0.01" value={form.cost} onChange={set("cost")} className="input" /></Field>
            <Field label="Stock"><input type="number" inputMode="numeric" required min="0" value={form.stock} onChange={set("stock")} className="input" /></Field>
            <Field label="Stock mínimo"><input type="number" inputMode="numeric" required min="0" value={form.minStock} onChange={set("minStock")} className="input" /></Field>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setModalOpen(false)} disabled={submitting} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={submitting || uploading} className="btn-primary">
              {submitting ? "A guardar…" : "Guardar produto"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!toDelete}
        title="Apagar produto"
        message={<>Vai apagar <strong className="text-zinc-900">{toDelete?.name}</strong>. Esta ação não pode ser desfeita.</>}
        confirmLabel="Apagar produto"
        loading={deleting}
        error={deleteError}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}