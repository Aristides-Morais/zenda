import { apiFetch } from "../../lib/api";

export type Period = "day" | "month" | "year";

export type SaleRow = {
  id: string;
  number: number | null;
  createdAt: string;
  total: number;
  customerName: string | null;
  sellerName: string | null;
  itemsCount: number;
};

export type ReportData = {
  period: Period;
  from: string;
  to: string;
  summary: { total: number; count: number; itemsSold: number; averageTicket: number; profit: number };
  series: { label: string; total: number }[];
  sales: SaleRow[];
  truncated: boolean;
};

export type SaleDetail = {
  id: string;
  number: number | null;
  createdAt: string;
  total: number;
  paymentMethod: string | null;
  amountPaid: number;
  businessName: string;
  customerName: string | null;
  customerPhone: string | null;
  sellerName: string | null;
  items: { name: string; sku: string | null; quantity: number; unitPrice: number; subtotal: number }[];
};

export const getSalesReport = (period: Period, date: string) =>
  apiFetch<ReportData>(`/api/v1/reports/sales?period=${period}&date=${date}`);

export const getSaleReceipt = (id: string) =>
  apiFetch<SaleDetail>(`/api/v1/reports/sales/${encodeURIComponent(id)}`);