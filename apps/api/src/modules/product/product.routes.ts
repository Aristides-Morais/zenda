import { Router } from "express";
import { checkProductLimit } from "../../middleware/limit.middleware.js";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { requireBusiness } from "../../middleware/business.middleware.js";
import { requireRole } from "../../middleware/role.middleware.js";
import { signUpload } from "../../lib/cloudinary.js";
import {
  createProductSchema,
  listProductsQuerySchema,
  updateProductSchema,
} from "./product.schemas.js";
import {
  createProduct,
  deleteProduct,
  getProduct,
  listProducts,
  updateProduct,
} from "./product.service.js";

export const productRouter = Router();

productRouter.use(requireAuth);
productRouter.use(requireBusiness);

productRouter.get("/", async (req, res, next) => {
  try {
    const { q, page, limit } = listProductsQuerySchema.parse(req.query);
    const result = await listProducts(req.businessId!, q, page, limit);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Assinatura para o browser enviar a foto diretamente ao Cloudinary
productRouter.post("/upload-signature", requireRole("OWNER", "MANAGER"), (req, res) => {
  const signed = signUpload(req.businessId!);
  if (!signed) {
    res.status(503).json({
      error: { code: "UPLOAD_UNAVAILABLE", message: "O envio de imagens não está configurado" },
    });
    return;
  }
  res.json(signed);
});

productRouter.get("/:id", async (req, res, next) => {
  try {
    const result = await getProduct(req.businessId!, req.params.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

productRouter.post("/", requireRole("OWNER", "MANAGER"), checkProductLimit(), async (req, res, next) => {
  try {
    const input = createProductSchema.parse(req.body);
    const result = await createProduct(req.businessId!, input);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

productRouter.patch("/:id", requireRole("OWNER", "MANAGER"), async (req, res, next) => {
  try {
    const input = updateProductSchema.parse(req.body);
    const result = await updateProduct(req.businessId!, req.params.id, input);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

productRouter.delete("/:id", requireRole("OWNER", "MANAGER"), async (req, res, next) => {
  try {
    await deleteProduct(req.businessId!, req.params.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});