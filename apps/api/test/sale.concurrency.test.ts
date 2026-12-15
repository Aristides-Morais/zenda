// @ts-ignore Vitest is provided by the test runner, even when its types aren't installed.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { createSale } from "../src/modules/sale/sale.service.js";

// Ajusta estes IDs ao teu seed
let businessId: string;
let userId: string;
let productId: string;

beforeAll(async () => {
  const b = await prisma.business.create({
    data: { name: "Teste concorrência" },
  });
  businessId = b.id;
  const u = await prisma.user.create({
    data: {
      email: `test-${Date.now()}@teste.ao`,
      name: "Tester",
      passwordHash: "x",
    },
  });
  userId = u.id;
  await prisma.membership.create({
    data: { userId, businessId, role: "OWNER" },
  });
  const p = await prisma.product.create({
    data: {
      businessId,
      name: "Produto teste",
      price: 100,
      cost: 50,
      stock: 10,
    },
  });
  productId = p.id;
});

afterAll(async () => {
  await prisma.saleItem.deleteMany({ where: { sale: { businessId } } });
  await prisma.sale.deleteMany({ where: { businessId } });
  await prisma.product.deleteMany({ where: { businessId } });
  await prisma.membership.deleteMany({ where: { businessId } });
  await prisma.business.delete({ where: { id: businessId } });
  await prisma.user.delete({ where: { id: userId } });
  await prisma.$disconnect();
});

it("não deixa stock negativo em vendas concorrentes", async () => {
  // 5 vendas simultâneas de 3 unidades cada (stock inicial = 10)
  const results = await Promise.allSettled(
    Array.from({ length: 5 }, () =>
      createSale(businessId, userId, {
        customerId: null,
        items: [{ productId, quantity: 3 }],
      }),
    ),
  );

  const sucessos = results.filter((r) => r.status === "fulfilled").length;
  const falhas = results.filter((r) => r.status === "rejected").length;

  const produto = await prisma.product.findUnique({ where: { id: productId } });

  // Stock inicial 10, cada venda tira 3 → só 3 vendas podem passar (9 unidades)
  expect(sucessos).toBe(3);
  expect(falhas).toBe(2);
  expect(produto!.stock).toBe(1); // 10 - 9
  expect(produto!.stock).toBeGreaterThanOrEqual(0);
});
