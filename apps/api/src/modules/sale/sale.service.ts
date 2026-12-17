import { prisma } from "../../lib/prisma.js";
import type { CreateSaleInput } from "./sale.schemas.js";

export class SaleError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = "SaleError";
  }
}

export async function listSales(businessId: string, page = 1, limit = 20) {
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    prisma.sale.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: {
        customer: { select: { name: true } },
        user: { select: { name: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.sale.count({ where: { businessId } }),
  ]);

  return {
    data: items.map((s) => ({
      ...s,
      total: Number(s.total),
    })),
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getSale(businessId: string, id: string) {
  const sale = await prisma.sale.findFirst({
    where: { id, businessId },
    include: {
      customer: true,
      user: { select: { name: true } },
      items: {
        include: {
          product: { select: { name: true, sku: true } },
        },
      },
    },
  });

  if (!sale) {
    throw new SaleError("NOT_FOUND", "Venda não encontrada", 404);
  }

  return {
    ...sale,
    total: Number(sale.total),
    items: sale.items.map((i) => ({
      ...i,
      unitPrice: Number(i.unitPrice),
      subtotal: Number(i.subtotal),
    })),
  };
}

export async function createSale(
  businessId: string,
  userId: string,
  input: CreateSaleInput
) {
  return prisma.$transaction(async (tx) => {
    // 1) Validar customerId (se fornecido) — previne IDOR
    if (input.customerId) {
      const customer = await tx.customer.findFirst({
        where: { id: input.customerId, businessId },
        select: { id: true },
      });
      if (!customer) {
        throw new SaleError("CUSTOMER_NOT_FOUND", "Cliente não encontrado", 404);
      }
    }

    let total = 0;
    const saleItemsData: Array<{
      productId: string;
      quantity: number;
      unitPrice: number;
      unitCost: number;
      subtotal: number;
    }> = [];

    for (const item of input.items) {
      const product = await tx.product.findFirst({
        where: { id: item.productId, businessId, active: true },
      });

      if (!product) {
        throw new SaleError("PRODUCT_NOT_FOUND", "Produto não encontrado", 404);
      }

      // Decremento atómico: duas vendas ao mesmo tempo nunca deixam o stock negativo
      const result = await tx.product.updateMany({
        where: {
          id: product.id,
          businessId,
          active: true,
          stock: { gte: item.quantity },
        },
        data: { stock: { decrement: item.quantity } },
      });

      if (result.count === 0) {
        const current = await tx.product.findUnique({
          where: { id: product.id },
          select: { name: true, stock: true },
        });
        throw new SaleError(
          "INSUFFICIENT_STOCK",
          `Stock insuficiente para o produto ${current?.name ?? product.name}. Disponível: ${current?.stock ?? product.stock}`,
          400
        );
      }

      const unitPrice = Number(product.price);
      const subtotal = Math.round(unitPrice * item.quantity * 100) / 100;
      total += subtotal;

      saleItemsData.push({
        productId: product.id,
        quantity: item.quantity,
        unitPrice,
        unitCost: Number(product.cost),
        subtotal,
      });
    }

    total = Math.round(total * 100) / 100;

    // 2) Pagamento: por omissão paga na totalidade; menos que o total = venda a crédito
    const amountPaid = Math.round((input.amountPaid ?? total) * 100) / 100;
    if (amountPaid > total) {
      throw new SaleError("INVALID_PAYMENT", "O valor pago não pode ser maior que o total", 400);
    }
    if (amountPaid < total && !input.customerId) {
      throw new SaleError("CUSTOMER_REQUIRED", "Escolha um cliente para registar uma venda a crédito", 400);
    }

    // 3) Número sequencial da venda, por negócio (atómico)
    const counter = await tx.business.update({
      where: { id: businessId },
      data: { saleCounter: { increment: 1 } },
      select: { saleCounter: true },
    });

    // 4) Criar a venda (tudo dentro da mesma transação)
    const sale = await tx.sale.create({
      data: {
        businessId,
        userId,
        customerId: input.customerId || null,
        total,
        status: "COMPLETED",
        number: counter.saleCounter,
        paymentMethod: input.paymentMethod ?? null,
        amountPaid,
        items: { create: saleItemsData },
      },
      include: {
        customer: { select: { name: true } },
        items: { include: { product: { select: { name: true } } } },
      },
    });

    return {
      ...sale,
      total: Number(sale.total),
      amountPaid: Number(sale.amountPaid ?? sale.total),
      items: sale.items.map((i) => ({
        ...i,
        unitPrice: Number(i.unitPrice),
        unitCost: i.unitCost === null ? null : Number(i.unitCost),
        subtotal: Number(i.subtotal),
      })),
    };
  });
}
