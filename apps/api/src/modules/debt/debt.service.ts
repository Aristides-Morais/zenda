import { prisma } from "../../lib/prisma.js";
import { SaleError } from "../sale/sale.service.js";

type Db = { $queryRaw: typeof prisma.$queryRaw };

const round2 = (n: number) => Math.round(n * 100) / 100;

// Dívida = parte não paga das vendas concluídas − pagamentos recebidos
export async function balanceOf(db: Db, businessId: string, customerId: string): Promise<number> {
  const rows = await db.$queryRaw<Array<{ balance: number }>>`
    SELECT (
      COALESCE((
        SELECT SUM("total" - COALESCE("amountPaid", "total")) FROM sales
        WHERE "businessId" = ${businessId} AND "customerId" = ${customerId} AND status = 'COMPLETED'
      ), 0)
      - COALESCE((
        SELECT SUM("amount") FROM payments
        WHERE "businessId" = ${businessId} AND "customerId" = ${customerId}
      ), 0)
    )::float8 AS balance`;
  return round2(rows[0]?.balance ?? 0);
}

export async function listDebtors(businessId: string, q?: string, all = false) {
  const rows = await prisma.$queryRaw<
    Array<{ id: string; name: string; phone: string | null; balance: number; lastSaleAt: Date | null }>
  >`
    SELECT c."id", c."name", c."phone",
      (COALESCE(s.owed, 0) - COALESCE(p.paid, 0))::float8 AS "balance",
      s."lastSaleAt"
    FROM customers c
    LEFT JOIN (
      SELECT "customerId", SUM("total" - COALESCE("amountPaid", "total")) AS owed, MAX("createdAt") AS "lastSaleAt"
      FROM sales
      WHERE "businessId" = ${businessId} AND "customerId" IS NOT NULL AND status = 'COMPLETED'
      GROUP BY "customerId"
    ) s ON s."customerId" = c."id"
    LEFT JOIN (
      SELECT "customerId", SUM("amount") AS paid FROM payments
      WHERE "businessId" = ${businessId}
      GROUP BY "customerId"
    ) p ON p."customerId" = c."id"
    WHERE c."businessId" = ${businessId}
    ORDER BY (COALESCE(s.owed, 0) - COALESCE(p.paid, 0)) DESC, c."name" ASC
    LIMIT 500`;

  const term = q?.trim().toLowerCase();
  const items = rows
    .map((r) => ({ ...r, balance: round2(r.balance) }))
    .filter((r) => (all ? true : r.balance > 0.009))
    .filter((r) => !term || r.name.toLowerCase().includes(term) || (r.phone ?? "").toLowerCase().includes(term));

  const debtors = rows.filter((r) => r.balance > 0.009);
  return {
    items,
    totals: {
      totalOwed: round2(debtors.reduce((sum, r) => sum + r.balance, 0)),
      debtorsCount: debtors.length,
    },
  };
}

export async function getDebtor(businessId: string, customerId: string) {
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, businessId },
    select: { id: true, name: true, phone: true },
  });
  if (!customer) throw new SaleError("NOT_FOUND", "Cliente não encontrado", 404);

  const [balance, creditSales, payments] = await Promise.all([
    balanceOf(prisma, businessId, customerId),
    prisma.$queryRaw<
      Array<{ id: string; number: number | null; createdAt: Date; total: number; amountPaid: number }>
    >`
      SELECT "id", "number", "createdAt", "total"::float8 AS "total",
        COALESCE("amountPaid", "total")::float8 AS "amountPaid"
      FROM sales
      WHERE "businessId" = ${businessId} AND "customerId" = ${customerId}
        AND status = 'COMPLETED' AND COALESCE("amountPaid", "total") < "total"
      ORDER BY "createdAt" DESC
      LIMIT 100`,
    prisma.payment.findMany({
      where: { businessId, customerId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, amount: true, method: true, note: true, createdAt: true },
    }),
  ]);

  return {
    customer,
    balance,
    creditSales: creditSales.map((s) => ({ ...s, owed: round2(s.total - s.amountPaid) })),
    payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })),
  };
}

export async function registerPayment(
  businessId: string,
  userId: string,
  customerId: string,
  input: { amount: number; method: string; note?: string | null }
) {
  return prisma.$transaction(async (tx) => {
    // Bloqueia a linha do cliente até ao fim da transação: dois pagamentos
    // ao mesmo tempo não conseguem pagar mais do que a dívida.
    const locked = await tx.customer.updateMany({
      where: { id: customerId, businessId },
      data: { updatedAt: new Date() },
    });
    if (locked.count === 0) throw new SaleError("NOT_FOUND", "Cliente não encontrado", 404);

    const balance = await balanceOf(tx, businessId, customerId);
    const amount = round2(input.amount);

    if (balance <= 0) throw new SaleError("NO_DEBT", "Este cliente não tem dívidas", 400);
    if (amount > balance) {
      throw new SaleError("AMOUNT_TOO_HIGH", `O valor excede a dívida atual (${balance} Kz)`, 400);
    }

    const payment = await tx.payment.create({
      data: { businessId, customerId, userId, amount, method: input.method, note: input.note ?? null },
    });

    return { id: payment.id, amount, balance: round2(balance - amount) };
  });
}