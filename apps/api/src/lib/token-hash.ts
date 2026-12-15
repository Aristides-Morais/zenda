import { createHash } from "node:crypto";

// SHA-256 é adequado aqui: o refresh token já é um valor aleatório e longo (não é uma password).
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}