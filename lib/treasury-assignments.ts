import { createHash } from "node:crypto";
import { combineTreasuryBalances, treasuryBalances, type TreasuryBalanceRow } from "./treasury-balances";
import { roster } from "./volunteer-roster";
import { volunteerUnits } from "./volunteer-units";
import { allocatedReleases, listIntakeRecords, ownVolunteerEvent, readIntakeJson, saveIntakeFile } from "./volunteer-store";
import { listFundingReports } from "./funding-reports";

type Fund = { id: string; name: string; cents?: number; amount?: string; receivedAt?: string; treasuryRowId?: string; eventId?: string; eventTitle?: string };

export async function assignTreasuryFund(rowId: string, volunteerEmail: string, unitId: string, assignedBy: string, eventId = "") {
  const [volunteers, units, paths, baseline] = await Promise.all([
    roster(), volunteerUnits(), listIntakeRecords("listed-funds"),
    readIntakeJson<{ rows: TreasuryBalanceRow[]; includedFundIds?: string[]; includedRequestIds?: string[]; includedPaymentIds?: number[] }>("treasury-history/fund-balances.json"),
  ]);
  if (!volunteers.some(person => person.email === volunteerEmail) || !units.some(unit => unit.id === unitId)) return false;
  const funds = await Promise.all(paths.map(path => readIntakeJson<Fund>(path)));
  const existing = funds.find(fund => fund && (fund.id === rowId || fund.treasuryRowId === rowId));
  const event = eventId ? await ownVolunteerEvent(eventId, volunteerEmail) : null;
  if (eventId && (!event || event.eventUnitId !== unitId)) return false;
  if (eventId || existing?.eventId) {
    const approved = (await listFundingReports()).filter(report => report.review?.decision === "approved");
    const approvedEvents = await Promise.all(approved.map(async report => report.eventId ??
      (await readIntakeJson<{ fundingEventId?: string }>(`records/${report.requestId}.json`))?.fundingEventId));
    if (approvedEvents.some(id => id && (id === eventId || id === existing?.eventId))) return false;
  }
  const imported = baseline?.rows.find(item => item.id === rowId);
  let row = imported;
  if (imported && baseline && existing) {
    const releases = (await allocatedReleases()).filter(release => release.allocations.some(allocation => allocation.id === existing.id));
    const requests = await Promise.all(releases.map(release => readIntakeJson<{ id: string; title: string; sourceReference?: { paymentId?: number } }>(`records/${release.requestId}.json`)));
    row = combineTreasuryBalances({ ...baseline, includedFundIds: baseline.includedFundIds ?? [], includedRequestIds: baseline.includedRequestIds ?? [], includedPaymentIds: baseline.includedPaymentIds ?? [] },
      [existing], releases, requests.filter(request => request !== null)).rows.find(item => item.id === rowId);
  } else if (!imported && existing) {
    row = (await treasuryBalances()).rows.find(item => item.id === rowId);
  }
  if (!row || row.incoming <= 0 || (row.balance <= 0 && !eventId) || !Number.isSafeInteger(row.balance)) return false;
  if (!existing && !imported) return false;
  // One deterministic fund per imported row prevents duplicate assignment balances.
  const hash = createHash("sha256").update(`treasury-row:${row.id}`).digest("hex");
  const id = existing?.id ?? `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;
  const fund = {
    ...(existing ?? { id, name: row.name, cents: Math.max(0, row.balance), receivedAt: row.date, treasuryRowId: row.id }),
    volunteerEmail, unitId, unitName: units.find(unit => unit.id === unitId)!.label,
    eventId: event?.id, eventTitle: event?.title, assignedBy, assignedAt: new Date().toISOString(),
  };
  await saveIntakeFile(`listed-funds/${id}.json`, JSON.stringify(fund), Boolean(existing));
  return true;
}
