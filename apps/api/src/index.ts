import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";

// Importação de todos os módulos do Zenda
import { authRouter } from "./modules/auth/auth.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { productRouter } from "./modules/product/product.routes.js";
import { customerRouter } from "./modules/customer/customer.routes.js";
import { saleRouter } from "./modules/sale/sale.routes.js";
import { expenseRouter } from "./modules/expense/expense.routes.js";
import { businessRouter } from "./modules/business/business.routes.js";
import { analyticsRouter } from "./modules/analytics/analytics.routes.js"; // <-- NOVO: Panorama

// Importação dos módulos do Kanda (E-commerce)
import { storeRouter, ecomAdminRouter } from "./modules/ecommerce/ecommerce.routes.js";

// Middlewares de erro
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";

const app = express();

// Necessário para o rate limiting e proxies no Render
app.set("trust proxy", 1);

app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN.split(","),
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// Rota de Health Check
app.get("/api/v1/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "zenda-api",
    time: new Date().toISOString(),
  });
});

// ==========================================
// Registo das Rotas
// ==========================================

// Zenda (Gestão)
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/dashboard", dashboardRouter);
app.use("/api/v1/products", productRouter);
app.use("/api/v1/customers", customerRouter);
app.use("/api/v1/sales", saleRouter);
app.use("/api/v1/expenses", expenseRouter);
app.use("/api/v1/business", businessRouter);
app.use("/api/v1/analytics", analyticsRouter); // <-- NOVO: Panorama

// Kanda (E-commerce)
app.use("/api/v1/store", storeRouter);
app.use("/api/v1/ecom", ecomAdminRouter);

// ==========================================
// Middlewares de Erro (Devem ser os últimos)
// ==========================================
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(env.PORT, "0.0.0.0", () => {
  console.log(`Zenda API a correr na porta ${env.PORT}`);
});