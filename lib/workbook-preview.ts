import { createHash } from "node:crypto";
import { privateAttachmentResponse, readIntakeJson, saveIntakeFile } from "./volunteer-store";
import { convertWorkbookToPdf, readDriveReceipt, trashDriveReceipt, uploadDriveReceipt } from "./receipt-drive";

export async function workbookPreviewResponse(name: string, bytes: Uint8Array | null, driveFileId?: string) {
  if (!/\.xlsx$/i.test(name)) return new Response(null, { status: 415 });
  if (driveFileId) {
    if (!/^[\w-]+$/.test(driveFileId)) throw new Error("Invalid workbook file ID");
    bytes = await readDriveReceipt(driveFileId);
  }
  if (!bytes) return new Response(null, { status: 404 });
  if (bytes.length > 4 * 1024 * 1024 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) return new Response(null, { status: 415 });
  const path = `workbook-pdf-previews/${createHash("sha256").update(bytes).digest("hex")}.json`;
  const saved = await readIntakeJson<{ driveFileId: string }>(path);
  let pdf = saved ? await readDriveReceipt(saved.driveFileId) : null;
  if (!pdf) {
    pdf = await convertWorkbookToPdf(name, bytes);
    const uploaded = await uploadDriveReceipt(name.replace(/\.xlsx$/i, " - preview.pdf"), Buffer.from(pdf));
    try {
      await saveIntakeFile(path, JSON.stringify({ driveFileId: uploaded }), Boolean(saved));
    } catch (error) {
      await trashDriveReceipt(uploaded);
      const concurrent = await readIntakeJson<{ driveFileId: string }>(path);
      if (!concurrent) throw error;
      pdf = await readDriveReceipt(concurrent.driveFileId);
      if (!pdf) throw error;
    }
  }
  return privateAttachmentResponse(pdf, name.replace(/\.xlsx$/i, ".pdf"), true);
}
