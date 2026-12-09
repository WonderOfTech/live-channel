export const MAX_FILES = 10;
export const MAX_BYTES = 5 * 1024 * 1024;
const OK_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const OK_EXT = /\.(jpe?g|png|webp)$/i;
const TYPE_MSG = "Chỉ nhận ảnh JPG/PNG/WebP (ảnh HEIC từ iPhone hãy chuyển sang JPG trước)";

/** Vietnamese error message, or null when the file type is acceptable. */
export function validateImage(file: File): string | null {
  if (OK_TYPES.has(file.type)) return null;
  if (!file.type && OK_EXT.test(file.name)) return null;
  return `"${file.name}": ${TYPE_MSG}`;
}

const TOO_BIG = "Ảnh quá lớn sau khi nén (tối đa 5MB)";

function load(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Không đọc được ảnh này")); };
    img.src = url;
  });
}

/** Resize longest side to maxDim and re-encode as WebP 0.85. */
export async function compressImage(file: File, maxDim = 1600): Promise<Blob> {
  const invalid = validateImage(file);
  if (invalid) throw new Error(invalid);
  const img = await load(file);
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ nén ảnh");
  ctx.drawImage(img, 0, 0, w, h);
  const out = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", 0.85));
  // Prefer the original if re-encoding did not help and it is already acceptable.
  if (!out || (out.size > file.size && file.size <= MAX_BYTES && scale === 1)) {
    if (file.size > MAX_BYTES) throw new Error(TOO_BIG);
    return file;
  }
  if (out.size > MAX_BYTES) throw new Error(TOO_BIG);
  return out;
}
