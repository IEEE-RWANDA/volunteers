import { randomUUID } from "node:crypto";
import { getTeamAccess, getVolunteer } from "@/lib/session";
import { calendarReviewAccess } from "@/lib/calendar-reviewers";
import { listIntakeRecords, readIntakeJson, saveIntakeFile, submissionIdPattern } from "@/lib/volunteer-store";
import type { Submission } from "@/lib/volunteer-intake";

type Comment = { comments: string; reviewedBy: string; reviewedAt: string };
type Context = { params: Promise<{ kind: string; id: string }> };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

async function context(params: Context["params"]) {
  const { kind, id } = await params;
  if (!["event", "funding", "report"].includes(kind) || !submissionIdPattern.test(id)) return null;
  const email = await getVolunteer();
  if (!email) return null;
  const record = await readIntakeJson<Submission>(`records/${id}.json`);
  if (!record || record.kind !== (kind === "report" ? "funding" : kind)) return null;
  if (kind === "report" && !await readIntakeJson(`funding-reports/${id}.json`)) return null;
  const access = await getTeamAccess();
  const canWrite = kind === "event" ? (await calendarReviewAccess(email)).canReview : access?.role === "admin";
  if (!canWrite && access?.role !== "admin" && record.submittedBy !== email) return null;
  return { email, canWrite, prefix: `review-comments/${kind}/${id}` };
}

export async function GET(_: Request, { params }: Context) {
  const access = await context(params);
  if (!access) return new Response(null, { status: 404 });
  const paths = await listIntakeRecords(access.prefix);
  const comments = (await Promise.all(paths.map(path => readIntakeJson<Comment>(path))))
    .filter(comment => comment !== null).sort((a, b) => b.reviewedAt.localeCompare(a.reviewedAt));
  return json({ comments, canWrite: access.canWrite });
}

export async function POST(request: Request, { params }: Context) {
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      (origin && new URL(origin).host !== (request.headers.get("host") ?? new URL(request.url).host))) return new Response(null, { status: 403 });
  const access = await context(params);
  if (!access?.canWrite) return new Response(null, { status: 404 });
  const data = await request.json().catch(() => null);
  const comments = typeof data?.comments === "string" ? data.comments.trim() : "";
  if (!comments || comments.length > 2000) return json({ error: "Enter a review comment of up to 2,000 characters." }, 400);
  const comment: Comment = { comments, reviewedBy: access.email, reviewedAt: new Date().toISOString() };
  await saveIntakeFile(`${access.prefix}/${randomUUID()}.json`, JSON.stringify(comment));
  return json({ comment }, 201);
}
