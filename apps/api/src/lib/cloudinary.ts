import { createHash } from "node:crypto";
import { env } from "../config/env.js";

const ALLOWED_FORMATS = "jpg,png,webp";

export function signUpload(businessId: string) {
  const cloudName = env.CLOUDINARY_CLOUD_NAME;
  const apiKey = env.CLOUDINARY_API_KEY;
  const apiSecret = env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return null;

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `zenda/${businessId}/products`;

  // Parâmetros em ordem alfabética, como o Cloudinary exige
  const toSign = `allowed_formats=${ALLOWED_FORMATS}&folder=${folder}&timestamp=${timestamp}`;
  const signature = createHash("sha1")
    .update(toSign + apiSecret)
    .digest("hex");

  return { cloudName, apiKey, timestamp, folder, allowedFormats: ALLOWED_FORMATS, signature };
}