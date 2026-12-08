const MAX_IMAGE_EDGE = 1800;
const COMPRESS_FROM = 512 * 1024;

function imageFile(file: File) {
  return file.type === "image/jpeg" || file.type === "image/png";
}

/** Compresses upload containers when it can do so without changing their visible content. */
export async function compressUpload(file: File): Promise<File> {
  if (typeof window === "undefined" || file.size <= COMPRESS_FROM) return file;
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    try {
      const { PDFDocument } = await import("pdf-lib");
      const pdf = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      const bytes = await pdf.save({ useObjectStreams: true, addDefaultPage: false });
      if (bytes.length >= file.size) return file;
      const output = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(output).set(bytes);
      return new File([output], file.name, { type: "application/pdf", lastModified: file.lastModified });
    } catch {
      return file;
    }
  }
  // shortcut: XLSX is already a ZIP container; shrinking it safely needs a ZIP rewrite, when to upgrade: add a ZIP library if workbook archives become a real source of over-limit uploads.
  if (!imageFile(file)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", .82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.(png|jpe?g)$/i, ".jpg"), { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file;
  }
}

export async function compressFormFiles(data: FormData, keys: string[]) {
  for (const key of keys) {
    const values = data.getAll(key);
    if (!values.some(value => value instanceof File && value.size > 0)) continue;
    data.delete(key);
    for (const value of values) data.append(key, value instanceof File ? await compressUpload(value) : value);
  }
}
