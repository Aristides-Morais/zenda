import { apiFetch } from "../../lib/api";

export type Debtor = {
  id: string;
  name: string;
  phone: string | null;
  balance: number;
  lastSaleAt: string | null;
};

export type DebtList = {
  items: Debtor[];
  totals: { totalOwed: number; debtorsCount: number };
};

export type DebtDetail = {
  customer: { id: string; name: string; phone: string | null };
  balance: number;
  creditSales: { id: string; number: number | null; createdAt: string; total: number; amountPaid: number; owed: number }[];
  payments: { id: string; amount: number; method: string; note: string | null; createdAt: string }[];
};

export const listDebts = (q: string, all: boolean) => {
  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (all) params.set("all", "1");
  return apiFetch<DebtList>(`/api/v1/debts?${params.toString()}`);
};

export const getDebt = (customerId: string) =>
  apiFetch<DebtDetail>(`/api/v1/debts/${encodeURIComponent(customerId)}`);

export const registerPayment = (
  customerId: string,
  input: { amount: number; method: "Dinheiro" | "Multicaixa Express" | "Transferência"; note?: string }
) =>
  apiFetch<{ id: string; amount: number; balance: number }>(`/api/v1/debts/${encodeURIComponent(customerId)}/payments`, {
    method: "POST",
    body: JSON.stringify(input),
  });