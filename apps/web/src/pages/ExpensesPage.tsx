import { useEffect, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { Modal } from "../components/Modal";
import { Alert, ConfirmDialog, EmptyState, Field, ListSkeleton, Pagination, RowActions, SearchInput } from "../components/ui";
import * as expensesApi from "../features/expenses/expense.api";
import type { Expense } from "../features/expenses/types";

const kz = new Intl.NumberFormat("pt-AO", { style: "currency", currency: "AOA", maximumFractionDigits: 0 });
const CATEGORIES = ["Renda", "Salários", "Transporte", "Água e Luz", "Fornecedor", "Outro"];
const today = () => new Date().toISOString().split("T")[0];
const emptyForm = () => ({ description: "", amount: "", category: CATEGORIES[0], date: today() });
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("pt-AO");

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [toDelete, setToDelete] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await expensesApi.listExpenses({ q: search, page, limit: 10 });
      setExpenses(res.data);
      setTotalPages(res.meta.totalPages);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar as despesas.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
  const t = setTimeout(load, 300);
  return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, page]);

  const set = (k: keyof ReturnType<typeof emptyForm>) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(x: Expense) {
    setEditing(x);
    setForm({ description: x.description, amount: String(x.amount), category: x.category, date: x.date.split("T")[0] });
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const payload = {
        description: form.description,
        amount: Number(form.amount),
        category: form.category,
        date: new Date(form.date).toISOString(),
      };
      if (editing) await expensesApi.updateExpense(editing.id, payload);
      else await expensesApi.createExpense(payload);
      setModalOpen(false);
      load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Não foi possível guardar a despesa.");
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await expensesApi.deleteExpense(toDelete.id);
      setToDelete(null);
      load();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Não foi possível apagar a despesa.");
    } finally {
      setDeleting(false);
    }
  }

  const askDelete = (x: Expense) => { setDeleteError(null); setToDelete(x); };

  return (
    <>
      <PageHeader
        title="Despesas"
        subtitle="Custos do seu negócio"
        actions={<button onClick={openCreate} className="btn-primary"><Plus className="h-4 w-4" /> Nova despesa</button>}
      />

      <div className="p-4 md:p-8">
        <div className="card overflow-hidden">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Pesquisar despesa" />

          {loading ? (
            <ListSkeleton />
          ) : error ? (
            <div className="px-6 py-12 text-center text-sm text-red-600">{error}</div>
          ) : expenses.length === 0 ? (
            <EmptyState
              title={search ? "Nenhum resultado" : "Ainda não registou despesas"}
              text={search ? "Tente outra pesquisa." : "Registe rendas, salários e fornecedores para ver o lucro real no Dashboard."}
              action={!search && <button onClick={openCreate} className="btn-primary">Registar despesa</button>}
            />
          ) : (
            <>
              <ul className="divide-y divide-zinc-100 md:hidden">
                {expenses.map((x) => (
                  <li key={x.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-zinc-900">{x.description}</p>
                        <p className="text-xs text-zinc-500">{x.category} · {fmtDate(x.date)}</p>
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums text-red-600">{kz.format(x.amount)}</span>
                    </div>
                    <RowActions onEdit={() => openEdit(x)} onDelete={() => askDelete(x)} />
                  </li>
                ))}
              </ul>

              <table className="hidden w-full text-left text-sm md:table">
                <thead className="bg-zinc-50 text-xs font-medium text-zinc-500">
                  <tr>
                    <th className="px-5 py-3">Data</th>
                    <th className="px-5 py-3">Descrição</th>
                    <th className="px-5 py-3">Categoria</th>
                    <th className="px-5 py-3 text-right">Valor</th>
                    <th className="px-5 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {expenses.map((x) => (
                    <tr key={x.id} className="hover:bg-zinc-50/70">
                      <td className="whitespace-nowrap px-5 py-3 text-zinc-600">{fmtDate(x.date)}</td>
                      <td className="px-5 py-3 font-medium text-zinc-900">{x.description}</td>
                      <td className="px-5 py-3 text-zinc-600">{x.category}</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums text-red-600">{kz.format(x.amount)}</td>
                      <td className="px-5 py-3"><div className="flex justify-end"><RowActions onEdit={() => openEdit(x)} onDelete={() => askDelete(x)} /></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          <Pagination page={page} totalPages={totalPages} onChange={setPage} />
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Editar despesa" : "Nova despesa"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && <Alert>{formError}</Alert>}
          <Field label="Descrição"><input required maxLength={160} value={form.description} onChange={set("description")} className="input" autoComplete="off" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Valor (Kz)"><input type="number" inputMode="decimal" required min="0" step="0.01" value={form.amount} onChange={set("amount")} className="input" /></Field>
            <Field label="Data"><input type="date" required value={form.date} onChange={set("date")} className="input" /></Field>
          </div>
          <Field label="Categoria">
            <select value={form.category} onChange={set("category")} className="input">
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={submitting} className="btn-primary">{submitting ? "A guardar…" : "Guardar despesa"}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!toDelete}
        title="Apagar despesa"
        message={<>Vai apagar <strong className="text-zinc-900">{toDelete?.description}</strong>. O lucro estimado será recalculado.</>}
        confirmLabel="Apagar despesa"
        loading={deleting}
        error={deleteError}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}