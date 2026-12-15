import { useEffect, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { Modal } from "../components/Modal";
import { Alert, ConfirmDialog, EmptyState, Field, ListSkeleton, Pagination, RowActions, SearchInput } from "../components/ui";
import * as customersApi from "../features/customers/customer.api";
import type { Customer } from "../features/customers/types";

const EMPTY = { name: "", phone: "", email: "", notes: "" };

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [toDelete, setToDelete] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await customersApi.listCustomers({ q: search, page, limit: 10 });
      setCustomers(res.data);
      setTotalPages(res.meta.totalPages);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar os clientes.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
  const t = setTimeout(load, 300);
  return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, page]);

  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function openCreate() {
    setEditing(null);
    setForm(EMPTY);
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(c: Customer) {
    setEditing(c);
    setForm({ name: c.name, phone: c.phone || "", email: c.email || "", notes: c.notes || "" });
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
        phone: form.phone || undefined,
        email: form.email || undefined,
        notes: form.notes || undefined,
      };
      if (editing) await customersApi.updateCustomer(editing.id, payload);
      else await customersApi.createCustomer(payload);
      setModalOpen(false);
      load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Não foi possível guardar o cliente.");
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await customersApi.deleteCustomer(toDelete.id);
      setToDelete(null);
      load();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Não foi possível apagar o cliente.");
    } finally {
      setDeleting(false);
    }
  }

  const askDelete = (c: Customer) => { setDeleteError(null); setToDelete(c); };

  return (
    <>
      <PageHeader
        title="Clientes"
        subtitle="A sua base de clientes"
        actions={<button onClick={openCreate} className="btn-primary"><Plus className="h-4 w-4" /> Novo cliente</button>}
      />

      <div className="p-4 md:p-8">
        <div className="card overflow-hidden">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Pesquisar por nome, email ou telefone" />

          {loading ? (
            <ListSkeleton />
          ) : error ? (
            <div className="px-6 py-12 text-center text-sm text-red-600">{error}</div>
          ) : customers.length === 0 ? (
            <EmptyState
              title={search ? "Nenhum resultado" : "Ainda não tem clientes"}
              text={search ? "Tente outro nome, email ou telefone." : "Guarde os dados dos seus clientes para os associar às vendas."}
              action={!search && <button onClick={openCreate} className="btn-primary">Adicionar cliente</button>}
            />
          ) : (
            <>
              <ul className="divide-y divide-zinc-100 md:hidden">
                {customers.map((c) => (
                  <li key={c.id} className="space-y-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-zinc-900">{c.name}</p>
                      <p className="truncate text-sm text-zinc-500">{c.phone || "Sem telefone"}</p>
                      {c.email && <p className="truncate text-sm text-zinc-500">{c.email}</p>}
                    </div>
                    <RowActions onEdit={() => openEdit(c)} onDelete={() => askDelete(c)} />
                  </li>
                ))}
              </ul>

              <table className="hidden w-full text-left text-sm md:table">
                <thead className="bg-zinc-50 text-xs font-medium text-zinc-500">
                  <tr>
                    <th className="px-5 py-3">Nome</th>
                    <th className="px-5 py-3">Telefone</th>
                    <th className="px-5 py-3">Email</th>
                    <th className="px-5 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-zinc-50/70">
                      <td className="px-5 py-3 font-medium text-zinc-900">{c.name}</td>
                      <td className="px-5 py-3 text-zinc-600">{c.phone || "—"}</td>
                      <td className="px-5 py-3 text-zinc-600">{c.email || "—"}</td>
                      <td className="px-5 py-3"><div className="flex justify-end"><RowActions onEdit={() => openEdit(c)} onDelete={() => askDelete(c)} /></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          <Pagination page={page} totalPages={totalPages} onChange={setPage} />
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Editar cliente" : "Novo cliente"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && <Alert>{formError}</Alert>}
          <Field label="Nome"><input required maxLength={120} value={form.name} onChange={set("name")} className="input" autoComplete="off" /></Field>
          <Field label="Telefone (opcional)"><input type="tel" inputMode="tel" value={form.phone} onChange={set("phone")} className="input" /></Field>
          <Field label="Email (opcional)"><input type="email" inputMode="email" value={form.email} onChange={set("email")} className="input" /></Field>
          <Field label="Notas (opcional)"><textarea value={form.notes} onChange={set("notes")} rows={3} maxLength={500} className="input resize-none" /></Field>
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={submitting} className="btn-primary">{submitting ? "A guardar…" : "Guardar cliente"}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!toDelete}
        title="Apagar cliente"
        message={<>Vai apagar <strong className="text-zinc-900">{toDelete?.name}</strong>. As vendas associadas ficam registadas como "Consumidor final".</>}
        confirmLabel="Apagar cliente"
        loading={deleting}
        error={deleteError}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}