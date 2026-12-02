import { createHash } from "node:crypto";
import { readIntakeJson, saveIntakeFile } from "./volunteer-store";
import { trashDriveReceipt, uploadDriveReceipt } from "./receipt-drive";

export async function workbookPreviewResponse(name: string, bytes: Uint8Array | null, driveFileId?: string) {
  if (!/\.xlsx$/i.test(name)) return new Response(null, { status: 415 });
  if (!driveFileId) {
    if (!bytes) return new Response(null, { status: 404 });
    if (bytes.length > 4 * 1024 * 1024 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) return new Response(null, { status: 415 });
    const path = `workbook-previews/${createHash("sha256").update(bytes).digest("hex")}.json`;
    const saved = await readIntakeJson<{ driveFileId: string }>(path);
    if (saved) driveFileId = saved.driveFileId;
    else {
      const uploaded = await uploadDriveReceipt(name, Buffer.from(bytes));
      try {
        await saveIntakeFile(path, JSON.stringify({ driveFileId: uploaded }));
        driveFileId = uploaded;
      } catch (error) {
        await trashDriveReceipt(uploaded);
        const concurrent = await readIntakeJson<{ driveFileId: string }>(path);
        if (!concurrent) throw error;
        driveFileId = concurrent.driveFileId;
      }
    }
  }
  if (!/^[\w-]+$/.test(driveFileId)) throw new Error("Invalid workbook file ID");
  return Response.json({ viewerUrl: `https://drive.google.com/file/d/${driveFileId}/preview` }, { headers: { "Cache-Control": "private, no-store" } });
}
