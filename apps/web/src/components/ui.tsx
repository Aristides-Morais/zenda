import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { Modal } from "./Modal";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
      {children}
    </div>
  );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-px" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-16 animate-pulse bg-zinc-50 md:h-14" />
      ))}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="text-sm font-medium text-zinc-900">{title}</p>
      {text && <p className="mt-1 text-sm text-zinc-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="border-b border-zinc-200 p-3 md:p-4">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input type="search" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="input pl-9" />
      </div>
    </div>
  );
}

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  return (
    <div className="flex items-center justify-between border-t border-zinc-200 px-4 py-3 text-sm md:px-5">
      <span className="text-zinc-500">Página {page} de {totalPages}</span>
      <div className="flex gap-2">
        <button disabled={page <= 1} onClick={() => onChange(page - 1)} className="btn-secondary py-1.5!">Anterior</button>
        <button disabled={page >= totalPages} onClick={() => onChange(page + 1)} className="btn-secondary py-1.5!">Seguinte</button>
      </div>
    </div>
  );
}

export function RowActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <button onClick={onEdit} className="btn-secondary px-3! py-1.5!">Editar</button>
      <button onClick={onDelete} className="rounded-lg px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50">Apagar</button>
    </div>
  );
}

export function ConfirmDialog(props: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  loading?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal open={props.open} onClose={props.onClose} title={props.title} size="sm">
      <p className="text-sm text-zinc-600">{props.message}</p>
      {props.error && <div className="mt-3"><Alert>{props.error}</Alert></div>}
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button onClick={props.onClose} className="btn-secondary">Cancelar</button>
        <button onClick={props.onConfirm} disabled={props.loading} className="btn-danger">
          {props.loading ? "A apagar…" : props.confirmLabel}
        </button>
      </div>
    </Modal>
  );
}