import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { reportRouter } from "./modules/report/report.routes.js";
import { debtRouter } from "./modules/debt/debt.routes.js";

// Módulos do Zenda
import { authRouter } from "./modules/auth/auth.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { productRouter } from "./modules/product/product.routes.js";
import { customerRouter } from "./modules/customer/customer.routes.js";
import { saleRouter } from "./modules/sale/sale.routes.js";
import { expenseRouter } from "./modules/expense/expense.routes.js";
import { businessRouter } from "./modules/business/business.routes.js";
import { analyticsRouter } from "./modules/analytics/analytics.routes.js";

// Módulos do Kanda
import { storeRouter, ecomAdminRouter } from "./modules/ecommerce/ecommerce.routes.js";

// Middlewares
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";
import {
  apiLimiter,
  loginLimiter,
  registerLimiter,
  checkoutLimiter,
} from "./middleware/rate-limit.js";

const app = express();

// Necessário no Render: sem isto todos os utilizadores parecem ter o mesmo IP
app.set("trust proxy", 1);
app.disable("x-powered-by");

const allowedOrigins = env.CORS_ORIGIN.split(",")
  .map((o) => o.trim())
  .filter(Boolean);

// Defesa contra CSRF nas rotas que usam o cookie de sessão
function requireTrustedOrigin(req: Request, res: Response, next: NextFunction): void {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    next();
    return;
  }
  const origin = req.headers.origin;
  if (origin && !allowedOrigins.includes(origin)) {
    res.status(403).json({
      error: { code: "FORBIDDEN_ORIGIN", message: "Origem não permitida" },
    });
    return;
  }
  next();
}

app.use(helmet());
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

// Health check (antes dos limites, para os pings do Render não gastarem quota)
app.get("/api/v1/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "zenda-api",
    time: new Date().toISOString(),
  });
});

// Limites de pedidos
app.use("/api/v1", apiLimiter);
app.use("/api/v1/auth/login", loginLimiter);
app.use("/api/v1/auth/register", registerLimiter);
app.use("/api/v1/store/checkout", checkoutLimiter);
app.use("/api/v1/auth", requireTrustedOrigin);

// Zenda (Gestão)
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/dashboard", dashboardRouter);
app.use("/api/v1/products", productRouter);
app.use("/api/v1/customers", customerRouter);
app.use("/api/v1/sales", saleRouter);
app.use("/api/v1/expenses", expenseRouter);
app.use("/api/v1/business", businessRouter);
app.use("/api/v1/analytics", analyticsRouter);
app.use("/api/v1/reports", reportRouter);
app.use("/api/v1/debts", debtRouter);

// Kanda (E-commerce)
app.use("/api/v1/store", storeRouter);
app.use("/api/v1/ecom", ecomAdminRouter);

// Erros (têm de ser os últimos)
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(env.PORT, "0.0.0.0", () => {
  console.log(`Zenda API a correr na porta ${env.PORT}`);
});