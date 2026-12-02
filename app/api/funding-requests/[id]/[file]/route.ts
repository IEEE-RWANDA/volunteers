import { getTeamAccess } from "@/lib/session";
import { privateAttachmentResponse, readIntakeFile, readIntakeJson, submissionIdPattern } from "@/lib/volunteer-store";
import type { Submission } from "@/lib/volunteer-intake";
import { workbookPreviewResponse } from "@/lib/workbook-preview";

export async function GET(incoming: Request, { params }: { params: Promise<{ id: string; file: string }> }) {
  const access = await getTeamAccess();
  if (access?.role !== "admin") return new Response(null, { status: 404 });
  const { id, file } = await params;
  if (!submissionIdPattern.test(id) || !/^[0-5]$/.test(file)) return new Response(null, { status: 404 });
  const request = await readIntakeJson<Submission>(`records/${id}.json`);
  const name = request?.kind === "funding" ? request.attachments[Number(file)] : undefined;
  if (!name) return new Response(null, { status: 404 });
  const bytes = await readIntakeFile(`files/${id}/${file}`);
  const preview = new URL(incoming.url).searchParams.get("preview");
  if (preview === "workbook") return workbookPreviewResponse(name, bytes);
  return privateAttachmentResponse(bytes, name, preview === "1");
}
