import FundingRequestTable from "./FundingRequestTable";
import ActionModal from "./ActionModal";
import ReportAttachment from "./ReportAttachment";
import ReviewComments from "./ReviewComments";
import { volunteerUnits } from "@/lib/volunteer-units";
import { formatUsd } from "@/lib/fund-amounts";
import { allFundingRequests, volunteerEvents } from "@/lib/volunteer-store";
import { kigaliToday } from "@/lib/volunteer-hours";
import { approveRequest, recordRelease } from "./funding-actions";
import type { OfficerTitle } from "@/lib/session";
import { fundingReportStatuses } from "@/lib/funding-reports";

const messages: Record<string, { text: string; error?: boolean }> = {
  "funding-balance": { text: "A selected fund no longer has enough available. The release was not recorded.", error: true },
  "funding-assignment": { text: "A selected fund is no longer assigned to this volunteer or activity’s organization. Check its assignment before releasing funds.", error: true },
  "funding-receipts": { text: "Approve the volunteer’s outstanding funding reports for this funder before releasing funds for a different activity.", error: true },
  "funding-invoice": { text: "Confirm that the invoices match the requested amount and currency before approving.", error: true },
  "funding-approved": { text: "Funding request approved. Record the release once it has taken place." },
  "funding-released": { text: "Release recorded. The volunteer can now submit their report." },
  "funding-state": { text: "This request is no longer eligible for that action. Check its current status.", error: true },
  "funding-invalid": { text: "Enter a positive amount, a valid currency code, and a release date up to today.", error: true },
  "funding-write": { text: "The change could not be saved. Check the current status before trying again.", error: true },
};

export default async function AdminFundingRequests({ status, officerTitle }: { status?: string; officerTitle?: OfficerTitle }) {
  const [requests, events, units] = await Promise.all([allFundingRequests(), volunteerEvents(), volunteerUnits()]);
  const reports = await fundingReportStatuses(requests.map(request => request.id));
  const eventsById = new Map(events.map(event => [event.id, event]));
  const unitNames = new Map(units.map(unit => [unit.id, unit.label]));
  const eventIds = new Set(events.map(event => event.id));
  const message = status && Object.hasOwn(messages, status) ? messages[status] : null;
  const today = kigaliToday();

  return (
    <section className="panel scroll-mt-5" aria-labelledby="admin-funding" id="admin-funding-panel">
      <h2 id="admin-funding" className="panel-title">Funding requests</h2>
      {message && (
        <p role={message.error ? "alert" : "status"} className={`mt-3 text-sm font-semibold ${message.error ? "text-red-700" : "text-blue"}`}>
          {message.text}
        </p>
      )}
      {requests.length ? (
        <FundingRequestTable rows={requests.map(request => {
                const approvals = request.fundingApprovals ?? [];
                const approvedRoles = new Set(approvals.map(approval => approval.officerTitle));
                const viewerApproved = officerTitle && approvedRoles.has(officerTitle);
                const sources = [
                  ...(request.fundAllocations?.map(item => `${item.name} (${formatUsd(item.cents)})`) ?? request.listedFunds?.map(item => item.name) ?? []),
                  request.fundingSource,
                ].filter(Boolean).join(", ");
                const linked = eventsById.get(request.fundingEventId ?? "");
                const unit = unitNames.get(linked?.eventUnitId ?? "") ?? linked?.committee ?? request.committee;
                const requestStatus = request.releasedAt ? "Released" : request.approvedAt ? "Approved" : "Pending";
                const reportApproved = Boolean(request.releasedAt && reports.get(request.id)?.review?.decision === "approved");
                const approvalsComplete = Number(approvedRoles.has("Chair")) + Number(approvedRoles.has("Treasurer")) + Number(approvedRoles.has("Vice Chair") || approvedRoles.has("Secretary"));
                return { id: request.id, date: request.date || request.receivedAt, title: request.title, sources, volunteer: request.email || request.submittedBy, volunteerName: request.leadVolunteerName ?? "", unit, status: requestStatus, content: (
                  <tr key={request.id} className={`align-top ${reportApproved ? "bg-emerald-50" : ""}`}>
                    <th scope="row" className="wrap-anywhere px-3 py-3 font-semibold text-navy">
                      {request.fundingEventId && eventIds.has(request.fundingEventId) ? (
                        <a className="action-link" href={`/?section=team&tab=events#activity-${request.fundingEventId}`}>
                          {request.title}
                        </a>
                      ) : request.title}
                      <p className="mt-1 font-normal text-ink-soft">{request.committee}</p>
                      <p className="mt-1 font-normal text-ink-soft">{request.date}</p>
                    </th>
                    <td className="wrap-anywhere px-3 py-3 text-ink-soft">
                      {request.leadVolunteerName && <p className="font-semibold text-navy">{request.leadVolunteerName}</p>}
                      <p>{request.email || request.submittedBy}</p>
                      {request.email && request.submittedBy !== request.email && <p className="mt-1">Submitted by {request.submittedBy}</p>}
                    </td>
                    <td className="px-3 py-3 text-ink-soft">
                      <p className="font-semibold text-navy">{request.amount}</p>
                      {sources && <p className="mt-1 wrap-anywhere">{sources}</p>}
                      {request.demo && <p className="mt-1">Demo data</p>}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex min-w-32 flex-col items-start gap-2">
                        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${request.releasedAt ? "bg-emerald-50 text-emerald-800" : request.approvedAt ? "bg-sky-50 text-sky-800" : "bg-amber-50 text-amber-900"}`}>
                          <svg aria-hidden="true" className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{request.releasedAt ? <><path d="m5 12 4 4L19 6" /><path d="M19 13v6H5V5h9" /></> : request.approvedAt ? <path d="m5 12 4 4L19 6" /> : <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}</svg>
                          {requestStatus}
                        </span>
                        {reportApproved && <span className="text-xs font-semibold text-emerald-800">✓ Report approved</span>}
                        {!request.approvedAt && !request.releasedAt && <div className="w-28"><p className="text-xs text-ink-soft">{approvalsComplete} of 3 approvals</p><div className="mt-1 flex gap-1" aria-hidden="true">{[0, 1, 2].map(step => <span key={step} className={`h-1 flex-1 rounded-full ${step < approvalsComplete ? "bg-blue" : "bg-line"}`} />)}</div></div>}
                        {request.releasedAt && <div className="text-xs leading-relaxed"><p className="font-semibold text-navy">{request.releasedAmount}</p><time className="text-ink-soft" dateTime={request.releasedAt}>{request.releasedAt.slice(0, 10)}</time></div>}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <ActionModal label={`Review ${request.title}`} title={request.title} icon="role" triggerClassName="inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-md border border-line bg-paper px-3 py-2 text-xs font-semibold text-blue transition-colors hover:border-blue hover:bg-paper-2" trigger={<><svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6m-6 4h6" /></svg>{request.releasedAt ? "View request" : "Review request"}</>}>
                        <div className="space-y-4 text-sm">
                          <ReviewComments kind="funding" id={request.id} reviewer />
                          <dl className="grid grid-cols-2 gap-3 rounded-lg border border-line bg-paper-2 p-4">
                            <div><dt className="text-xs text-ink-soft">Requested</dt><dd className="mt-1 font-semibold text-navy">{request.amount}</dd></div>
                            <div><dt className="text-xs text-ink-soft">Status</dt><dd className="mt-1 font-semibold text-navy">{requestStatus}</dd></div>
                            <div className="col-span-2"><dt className="text-xs text-ink-soft">Lead volunteer</dt><dd className="mt-1 wrap-anywhere text-navy">{request.leadVolunteerName && <>{request.leadVolunteerName}<br /></>}{request.email || request.submittedBy}</dd></div>
                            {sources && <div className="col-span-2"><dt className="text-xs text-ink-soft">Funding sources</dt><dd className="mt-1 wrap-anywhere text-navy">{sources}</dd></div>}
                            {request.releasedAt && <div className="col-span-2"><dt className="text-xs text-ink-soft">Released</dt><dd className="mt-1 font-semibold text-navy">{request.releasedAmount} · {request.releasedAt.slice(0, 10)}</dd></div>}
                          </dl>
                        {request.organizers?.length ? (
                          <p className="mt-2 wrap-anywhere text-sm text-ink-soft">
                            <strong className="text-navy">Organizers</strong> · {request.organizers.map(member => member.name).join(", ")}
                          </p>
                        ) : null}
                        {(!request.approvedAt || approvals.length > 0) && (
                          <div className="mt-3">
                            <h3 className="font-semibold text-navy">Officer approvals</h3><p className="mt-1 text-xs text-ink-soft">{approvalsComplete} of 3 required approvals</p>
                            <div className="mt-2 flex flex-wrap gap-2 text-xs">
                              {(["Chair", "Treasurer", "Vice Chair or Secretary"] as const).map(role => {
                                const complete = role === "Vice Chair or Secretary"
                                  ? approvedRoles.has("Vice Chair") || approvedRoles.has("Secretary")
                                  : approvedRoles.has(role);
                                return <span key={role} className="rounded-full bg-paper-2 px-2.5 py-1 font-semibold text-navy">{complete ? "✓ " : "○ "}{role}</span>;
                              })}
                            </div>
                          </div>
                        )}
                        <section><h3 className="font-semibold text-navy">Activity details</h3><p className="mt-2 whitespace-pre-wrap wrap-anywhere text-ink-soft">{request.details}</p></section>
                        {request.intendedUse && <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-sm text-ink-soft"><strong>Intended use of funds:</strong> {request.intendedUse}</p>}
                        {request.vtools && (
                          <p className="mt-2 text-sm">
                            <a className="action-link" href={request.vtools} target="_blank" rel="noreferrer">vTools event</a>
                          </p>
                        )}
                        {request.attachments.length > 0 && (
                          <div className="rounded-lg border border-line p-3"><h3 className="mb-2 font-semibold text-navy">Supporting documents</h3><div className="flex flex-col gap-2">
                            {request.attachments.map((file, index) => {
                              const category = request.attachmentLabels?.[index] || (
                                request.vtools && index === 0 ? "Budget expense sheet" :
                                request.vtools && index >= 1 && index <= (request.invoiceCount ?? 1) ? "Invoice" :
                                request.receiptsAcknowledgedAt && index === (request.invoiceCount ?? 1) + 1 ? "Funding approval email" :
                                request.receiptsAcknowledgedAt && index === (request.invoiceCount ?? 1) + 2 ? "One-page event description" :
                                request.receiptsAcknowledgedAt && index === (request.invoiceCount ?? 1) + 3 ? "Event poster" : ""
                              );
                              return <ReportAttachment key={index} href={`/api/funding-requests/${request.id}/${index}`} label={`${category ? `${category} · ` : ""}${file}`} pdf={/\.pdf$/i.test(file)} excel={/\.xlsx$/i.test(file)} />;
                            })}
                          </div></div>
                        )}
                        {request.receiptsAcknowledgedAt && <p className="mt-2 text-sm text-ink-soft">Receipts policy acknowledged{request.receiptFormatAcknowledged && " · EBM or POS receipts confirmed"}</p>}
                        {request.releasedAt ? null : request.approvedAt ? (
                          <form className="mt-4 space-y-3" action={recordRelease} aria-label={`Record release for ${request.title}`}>
                            <input type="hidden" name="requestId" value={request.id} />
                            <div className="grid gap-3">
                              {request.fundAllocations?.length ? (
                                <p className="text-sm text-ink-soft">Release {request.amount} from the funds above.</p>
                              ) : <>
                              <label className="block min-w-0 text-sm font-semibold">Released amount
                                <input className="login-input" type="number" name="amount" min="0.01" max="999999999999.99" step="0.01" required />
                              </label>
                              <label className="block min-w-0 text-sm font-semibold">Currency code
                                <input className="login-input uppercase" name="currency" defaultValue="USD" minLength={3} maxLength={3} pattern="[A-Za-z]{3}" required />
                              </label>
                              </>}
                              <label className="block min-w-0 text-sm font-semibold">Release date
                                <input className="login-input min-w-0" type="date" name="date" max={today} defaultValue={today} required />
                              </label>
                            </div>
                            <button className="btn btn-primary" type="submit">Record release</button>
                          </form>
                        ) : officerTitle && !viewerApproved ? (
                          <form className="mt-3 space-y-2" action={approveRequest}>
                            <input type="hidden" name="requestId" value={request.id} />
                            {request.receiptsAcknowledgedAt && (
                              <label className="flex items-start gap-2 text-sm text-navy">
                                <input type="checkbox" name="invoiceMatches" value="yes" required className="mt-0.5 size-4 shrink-0 accent-blue" />
                                <span>I verified that the invoices add up to the requested amount in the requested currency.</span>
                              </label>
                            )}
                            <button className="btn btn-primary" type="submit">Approve as {officerTitle}</button>
                          </form>
                        ) : !request.approvedAt ? <p className="mt-3 text-sm text-ink-soft">{viewerApproved ? `Approved by you as ${officerTitle}.` : "Officer approval required."}</p> : null}
                        </div>
                      </ActionModal>
                    </td>
                  </tr>
                ) };
              })} />
      ) : <p className="mt-4 text-sm text-ink-soft">No funding requests yet.</p>}
    </section>
  );
}
