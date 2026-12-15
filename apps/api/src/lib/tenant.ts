import { prisma } from "./prisma.js";

// Modelos que têm a coluna businessId.
// SaleItem e OrderItem não precisam: ficam protegidos através da venda/pedido a que pertencem.
const TENANT_MODELS = new Set([
  "Product",
  "Customer",
  "Sale",
  "Expense",
  "AuditLog",
  "Category",
  "EcomProduct",
  "Order",
]);

type Args = {
  where?: Record<string, unknown>;
  data?: unknown;
  create?: Record<string, unknown>;
};

export function forBusiness(businessId: string) {
  return prisma.$extends({
    name: "tenant-isolation",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!TENANT_MODELS.has(model)) return query(args);

          const a = (args ?? {}) as Args;

          switch (operation) {
            case "findMany":
            case "findFirst":
            case "findFirstOrThrow":
            case "findUnique":
            case "findUniqueOrThrow":
            case "count":
            case "aggregate":
            case "groupBy":
            case "update":
            case "updateMany":
            case "delete":
            case "deleteMany":
              // O nosso businessId vem por último e prevalece sobre qualquer outro
              a.where = { ...a.where, businessId };
              break;

            case "create":
              a.data = { ...(a.data as object), businessId };
              break;

            case "createMany":
            case "createManyAndReturn":
              a.data = Array.isArray(a.data)
                ? a.data.map((d: object) => ({ ...d, businessId }))
                : { ...(a.data as object), businessId };
              break;

            case "upsert":
              a.where = { ...a.where, businessId };
              a.create = { ...a.create, businessId };
              break;

            default:
              // Falha fechada: uma operação desconhecida nunca passa sem filtro.
              throw new Error(`Operação "${operation}" não permitida no cliente multi-negócio (${model}).`);
          }

          return query(a as typeof args);
        },
      },
    },
  });
}

export type TenantDb = ReturnType<typeof forBusiness>;