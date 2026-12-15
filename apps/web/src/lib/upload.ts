import { apiFetch } from "./api";

type UploadSignature = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  allowedFormats: string;
  signature: string;
};

const MAX_INPUT_BYTES = 15 * 1024 * 1024;
const MAX_SIDE = 1000;

async function resizeToJpeg(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Formato de imagem não suportado. Use JPG, PNG ou WebP.");
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível processar a imagem.");

  ctx.fillStyle = "#ffffff"; // fundo branco para PNGs transparentes
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Não foi possível processar a imagem."))),
      "image/jpeg",
      0.85
    )
  );
}

export async function uploadProductImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Escolha um ficheiro de imagem.");
  if (file.size > MAX_INPUT_BYTES) throw new Error("A imagem é demasiado grande (máx. 15 MB).");

  const [blob, sig] = await Promise.all([
    resizeToJpeg(file),
    apiFetch<UploadSignature>("/api/v1/products/upload-signature", { method: "POST" }),
  ]);

  const body = new FormData();
  body.append("file", blob, "produto.jpg");
  body.append("api_key", sig.apiKey);
  body.append("timestamp", String(sig.timestamp));
  body.append("folder", sig.folder);
  body.append("allowed_formats", sig.allowedFormats);
  body.append("signature", sig.signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, {
    method: "POST",
    body,
  });
  if (!res.ok) throw new Error("Não foi possível enviar a imagem. Tente novamente.");

  const data = (await res.json()) as { secure_url?: string };
  if (!data.secure_url) throw new Error("Resposta inválida do servidor de imagens.");
  return data.secure_url;
}

// Miniatura leve (o Cloudinary recorta e comprime ao entregar)
export function thumb(url: string | null | undefined, size = 160): string | null {
  if (!url) return null;
  return url.replace("/upload/", `/upload/c_fill,w_${size},h_${size},f_auto,q_auto/`);
}