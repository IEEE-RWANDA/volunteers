"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getTeamAccess } from "@/lib/session";
import { assignTreasuryFund } from "@/lib/treasury-assignments";
import { treasuryHistoryOwner } from "./TreasuryHistory";
import { releaseEditContext } from "@/lib/treasury-release-edit";
import { releaseAmountCents, validateEventAllocations, validReleaseEventEdit } from "@/lib/release-history-filters";
import { readIntakeJson, saveIntakeFile } from "@/lib/volunteer-store";
import { parseIncomingFund } from "@/lib/treasury-incoming-funds";

export async function addIncomingFund(form: FormData) {
  const access = await getTeamAccess();
  if (access?.role !== "admin" || access.email !== treasuryHistoryOwner) redirect("/");
  const fund = parseIncomingFund(form);
  let status = "incoming-fund-invalid";
  if (fund) {
    const baseline = await readIntakeJson<{ rows: { id: string; reference?: string }[]; includedFundIds: string[]; includedRequestIds: string[]; includedPaymentIds: number[] }>("treasury-history/fund-balances.json");
    if (baseline && !baseline.rows.some(row => row.id === fund.id || row.reference === fund.reference)) {
      await saveIntakeFile("treasury-history/fund-balances.json", JSON.stringify({ ...baseline, rows: [...baseline.rows, fund] }), true);
      status = "incoming-fund-added";
    } else if (baseline) status = "incoming-fund-duplicate";
    else status = "incoming-fund-write";
  }
  revalidatePath("/");
  redirect(`/?section=team&tab=balances&team=${status}#fund-balances`);
}

export async function assignReleaseEvent(form: FormData) {
  const access = await getTeamAccess();
  if (access?.role !== "admin" || access.email !== treasuryHistoryOwner) redirect("/");
  let status = "release-event-invalid";
  try {
    const releaseId = String(form.get("releaseId") ?? "");
    const eventIds = form.getAll("eventId").map(String);
    const context = await releaseEditContext(releaseId, eventIds);
    const release = context?.release;
    const actor = String(form.get("actor") ?? release?.actor ?? "unknown");
    const eventAllocations = validateEventAllocations(eventIds, form.getAll("amount").map(String),
      release ? releaseAmountCents(release.amount) : null, new Set(context?.events ?? []));
    if (release && eventAllocations && validReleaseEventEdit(release, eventAllocations) && ["kip", "cyiza", "unknown"].includes(actor)) {
      await saveIntakeFile(`release-event-links/${releaseId}.json`, JSON.stringify({ releaseId, eventAllocations, actor,
        recordedBy: access.email, recordedAt: new Date().toISOString() }), true);
      status = "release-event-saved";
    }
  } catch { status = "release-event-write"; }
  revalidatePath("/");
  redirect(`/?section=team&tab=balances&view=releases&team=${status}#fund-balances`);
}

export async function assignBalanceFundInline(form: FormData) {
  const access = await getTeamAccess();
  if (access?.role !== "admin" || access.email !== treasuryHistoryOwner) return "forbidden";
  try {
    return await assignTreasuryFund(String(form.get("rowId") ?? ""), String(form.get("volunteerEmail") ?? ""),
      String(form.get("unitId") ?? ""), access.email, String(form.get("eventId") ?? "")) ? "saved" : "invalid";
  } catch { return "error"; }
}
