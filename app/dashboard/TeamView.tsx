import { formatUsd, usdCents } from "@/lib/fund-amounts";
import FundingReportTable from "./FundingReportTable";
import ActionModal from "./ActionModal";
import AdminFundBalances from "./AdminFundBalances";
import { treasuryHistoryOwner } from "./TreasuryHistory";
import ReportAttachment from "./ReportAttachment";
import ReviewComments from "./ReviewComments";
import AdminWorkflowTabs from "./AdminWorkflowTabs";
import type { getTeamAccess } from "@/lib/session";
import { listFundingReports, reportStatus } from "@/lib/funding-reports";
import { teamRoster } from "@/lib/volunteer-roster";
import { formatHours, teamHourTotals } from "@/lib/volunteer-hours";
import { reviewReport } from "./report-review-actions";
import AdminAccessRequests from "./AdminAccessRequests";
import AdminFundingRequests from "./AdminFundingRequests";
import AdminEvents from "./AdminEvents";
import VolunteerUnits from "./VolunteerUnits";
import { addVolunteer } from "./team-actions";
import { volunteerExperiences, volunteerUnits } from "@/lib/volunteer-units";
import { allFundingRequests, volunteerEvents } from "@/lib/volunteer-store";

type Access = NonNullable<Awaited<ReturnType<typeof getTeamAccess>>>;

const messages: Record<string, { text: string; error?: boolean }> = {
  "volunteer-added": { text: "Volunteer added to the directory." },
  "invalid-volunteer": { text: "Enter a name, committee, and valid email.", error: true },
  duplicate: { text: "A volunteer with that email is already listed.", error: true },
  unavailable: { text: "The change could not be saved. Try again.", error: true },
};

export default async function TeamView({ access, status }: { access: Access; status?: string }) {
  const members = await teamRoster(access);
  const emails = members.map(member => member.email);
  const [totals, experiences] = await Promise.all([teamHourTotals(emails), volunteerExperiences(emails)]);
  const reports = access.role === "admin" ? await listFundingReports() : [];
  const [requests, events, units] = access.role === "admin" ? await Promise.all([allFundingRequests(), volunteerEvents(), volunteerUnits()]) : [[], [], []];
  const requestsById = new Map(requests.map(request => [request.id, request]));
  const eventsById = new Map(events.map(event => [event.id, event]));
  const unitNames = new Map(units.map(unit => [unit.id, unit.label]));
  const eventIds = new Set(events.map(event => event.id));
  const reportActivities = new Map(requests.filter(request => request.fundingEventId && eventIds.has(request.fundingEventId))
    .map(request => [request.id, request.fundingEventId]));
  const reviewMessages: Record<string, string> = {
    "report-approved": "Report approved.",
    "report-returned": "Report sent back. The volunteer can see your comments and resubmit.",
    "report-comments": "Add comments before sending the report back. Use up to 2,000 characters.",
    "report-state": "This report has changed or could not be saved. Check its status before trying again.",
  };
  const reviewMessage = status && Object.hasOwn(reviewMessages, status) ? reviewMessages[status] : null;
  const message = status && Object.hasOwn(messages, status) ? messages[status] : null;

  const volunteerRoster = (
      <div className={access.role === "admin" ? "grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]" : "max-w-3xl"}>
        <section className="panel" aria-labelledby="team-hours">
          <h2 id="team-hours" className="panel-title">{access.role === "lead" ? access.committee : "Volunteer roster"}</h2>
          <p className="mt-2 text-sm text-ink-soft">See each volunteer’s total. Event leads and student branch chairs log hours from the Volunteers page.</p>
          {members.length ? (
            <div className="mt-5">
                <ul className="mt-2 divide-y divide-line rounded-md border border-line">
                  {members.map(member => {
                    const roles = [
                      ...(member.officerTitle ? [member.officerTitle] : []),
                      ...(experiences.get(member.email) ?? []).map(item => `${item.title} · ${item.unit.name}`),
                    ];
                    const primary = roles[0] ?? member.committee;
                    return <li key={member.email}>
                      <div className="flex items-center gap-3 px-3 py-2.5">
                        <span className="min-w-0 flex-1">
                          <span className="block wrap-anywhere font-semibold text-navy">{member.name}</span>
                          {primary && (
                            <span className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft" title={roles.length ? roles.join(", ") : undefined} aria-label={roles.length ? roles.join(", ") : undefined}>
                              <span>{primary}</span>
                              {roles.length > 1 && <span className="rounded-full bg-paper-2 px-1.5 py-0.5 font-semibold text-navy">+{roles.length - 1}</span>}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 text-sm font-semibold text-navy">{formatHours(totals.get(member.email) ?? 0)}</span>
                      </div>
                    </li>;
                  })}
                </ul>
            </div>
          ) : <p className="mt-4 text-sm text-ink-soft">No volunteers are listed in this committee.</p>}
        </section>
        {access.role === "admin" && (
          <section className="panel" aria-labelledby="add-volunteer">
            <h2 id="add-volunteer" className="panel-title">Add a volunteer</h2>
            <p className="mt-2 text-sm text-ink-soft">Add a directory profile and assign it to a committee.</p>
            <form action={addVolunteer} className="mt-4 space-y-4">
              <label className="block text-sm font-semibold">Full name
                <input name="name" className="login-input" maxLength={120} required />
              </label>
              <label className="block text-sm font-semibold">Email address
                <input name="email" type="email" className="login-input" maxLength={254} required />
              </label>
              <label className="block text-sm font-semibold">Committee
                <input name="committee" className="login-input" maxLength={120} required />
              </label>
              <button className="btn btn-primary" type="submit">Add volunteer</button>
            </form>
          </section>
        )}
      </div>
  );

  return (
    <div className="space-y-5">
      {message && (
        <p role={message.error ? "alert" : "status"} className={`panel font-semibold ${message.error ? "text-red-700" : "text-blue"}`}>
          {message.text}
        </p>
      )}
      {access.role === "admin" && <AdminAccessRequests status={status} />}
      {access.role === "admin" && (
        <AdminWorkflowTabs panels={{
          organizations: <VolunteerUnits members={members} viewer={access.email} admin />,
          roster: volunteerRoster,
          balances: access.email === treasuryHistoryOwner ? <AdminFundBalances email={access.email} status={status} /> : null,
          events: <AdminEvents viewer={access.email} status={status} />,
          funding: <AdminFundingRequests status={status} officerTitle={access.officerTitle} />,
          reporting: (
            <section className="panel" aria-labelledby="admin-reports">
              <h2 id="admin-reports" className="panel-title">Funding reports</h2>
              {reviewMessage && <p role="status" className="mt-2 text-sm font-semibold text-blue">{reviewMessage}</p>}
              {reports.length ? (
                <FundingReportTable rows={reports.map(report => {
                  const status = reportStatus(report.review).label;
                  const request = requestsById.get(report.requestId);
                  const event = eventsById.get(request?.fundingEventId ?? "");
                  const unit = event?.eventUnitIds?.map(id => unitNames.get(id)).filter(Boolean).join(", ") || unitNames.get(event?.eventUnitId ?? "") || event?.committee || report.committee;
                  const date = (value: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Kigali" }).format(new Date(value));
                  return { id: report.requestId, date: report.receivedAt, title: report.title, volunteer: report.submittedBy, unit, status, documents: report.attachments.map(file => file.name).join(" "), content: (

                        <tr key={report.requestId} className="align-top">
                          <th scope="row" className="wrap-anywhere px-3 py-3 font-semibold text-navy">
                            {reportActivities.has(report.requestId) ? (
                              <a className="action-link" href={`/?section=team&tab=events#activity-${reportActivities.get(report.requestId)}`}>
                                {report.title}
                              </a>
                            ) : report.title}
                            <p className="mt-1 font-normal text-ink-soft">{report.committee}</p>
                          </th>
                          <td className="wrap-anywhere px-3 py-3 text-ink-soft">{report.submittedBy}</td>
                          <td className="px-3 py-3">
                            <div className="flex min-w-36 flex-col items-start gap-2">
                              <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${report.review?.decision === "approved" ? "bg-emerald-50 text-emerald-800" : report.review?.decision === "returned" ? "bg-amber-50 text-amber-900" : "bg-sky-50 text-sky-800"}`}>
                                <svg aria-hidden="true" className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{report.review?.decision === "approved" ? <path d="m5 12 4 4L19 6" /> : report.review?.decision === "returned" ? <><path d="m9 5-5 5 5 5M4 10h9a6 6 0 0 1 6 6v3" /></> : <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}</svg>
                                {status}
                              </span>
                              <time dateTime={report.review?.reviewedAt ?? report.receivedAt} className="text-xs text-ink-soft">{date(report.review?.reviewedAt ?? report.receivedAt)}</time>
                            </div>
                          </td>
                          <td className="px-3 py-3"><span className="inline-flex rounded-md bg-paper-2 px-2 py-1 text-xs font-semibold tabular-nums text-navy">v{report.version}</span></td>
                          <td className="px-3 py-3">
                            <ActionModal label={`Review report for ${report.title}`} title={report.title} icon="role" triggerClassName="inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-md border border-line bg-paper px-3 py-2 text-xs font-semibold text-blue transition-colors hover:border-blue hover:bg-paper-2" trigger={<><svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6m-6 4h6" /></svg>{report.review ? "View report" : "Review report"}</>}>
                              <div className="space-y-4 text-sm">
                                <dl className="grid grid-cols-2 gap-3 rounded-lg border border-line bg-paper-2 p-4">
                                  <div><dt className="text-xs text-ink-soft">Status</dt><dd className="mt-1 font-semibold text-navy">{status}</dd></div>
                                  <div><dt className="text-xs text-ink-soft">Version</dt><dd className="mt-1 font-semibold text-navy">{report.version}</dd></div>
                                  <div className="col-span-2"><dt className="text-xs text-ink-soft">Submitted by</dt><dd className="mt-1 wrap-anywhere text-navy">{report.submittedBy}</dd></div>
                                  <div className="col-span-2"><dt className="text-xs text-ink-soft">Organization</dt><dd className="mt-1 wrap-anywhere text-navy">{unit}</dd></div>
                                  <div className="col-span-2"><dt className="text-xs text-ink-soft">Submitted (CAT)</dt><dd className="mt-1 text-navy">{date(report.receivedAt)}</dd></div>
                                </dl>
                                {report.coveredReleases && <section className="rounded-lg border border-line p-3"><h3 className="font-semibold text-navy">Releases covered by this activity report</h3><ul className="mt-2 divide-y divide-line">{[...report.coveredReleases].sort((a, b) => b.releasedAt.localeCompare(a.releasedAt)).map(release => <li key={release.requestId} className="flex flex-wrap justify-between gap-2 py-2"><span>{release.releasedAt}{release.paymentId && ` · Payment ${release.paymentId}`}</span><strong>{release.amount}</strong></li>)}</ul><p className="mt-2 border-t border-line pt-2 font-semibold text-navy">Total released: {formatUsd(report.coveredReleases.reduce((total, release) => total + usdCents(release.amount.replace(/\s*USD$/, "")), 0))}</p></section>}
                                <section><h3 className="mb-2 font-semibold text-navy">Activity links</h3><div className="flex flex-wrap gap-x-4 gap-y-2">
                                  <a className="action-link" href={report.photos} target="_blank" rel="noreferrer">Event photos</a>
                                  <a className="action-link" href={report.vtools} target="_blank" rel="noreferrer">vTools event</a>
                                  {report.socialPost && <a className="action-link" href={report.socialPost} target="_blank" rel="noreferrer">Social media post</a>}
                                </div></section>
                                <section className="rounded-lg border border-line p-3"><h3 className="mb-3 font-semibold text-navy">Report documents</h3><div className="space-y-3">
                                  {report.attachments.map((file, index) => (
                                    <ReportAttachment
                                      key={file.path}
                                      href={`/api/funding-reports/${report.requestId}/${index}?version=${report.version}`}
                                      label={`${file.type} · ${file.name}`}
                                      pdf={/\.pdf$/i.test(file.name)}
                                      excel={/\.xlsx$/i.test(file.name)}
                                    />
                                  ))}
                                </div>{!report.attachments.length && <p className="text-ink-soft">No documents attached.</p>}</section>
                                {report.review?.comments && (
                                  <section className={`rounded-lg border p-3 ${report.review.decision === "returned" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}><h3 className="font-semibold">Review comments</h3><p className="mt-2 whitespace-pre-wrap wrap-anywhere">{report.review.comments}</p></section>
                                )}
                                {report.review && <ReviewComments kind="report" id={report.requestId} reviewer />}
                                {!report.review && (
                                  <form action={reviewReport} className="space-y-3 pt-2" aria-label={`Review report for ${report.title}`}>
                                    <input type="hidden" name="requestId" value={report.requestId} />
                                    <input type="hidden" name="version" value={report.version} />
                                    <label className="block text-sm font-semibold">Review comments
                                      <textarea className="login-input" name="comments" rows={4} maxLength={2000} placeholder="Explain the decision and any changes the volunteer needs to make." />
                                    </label>
                                    <p className="text-xs text-ink-soft">Comments are required when sending a report back.</p>
                                    <div className="flex flex-wrap gap-2">
                                      <button className="btn btn-primary" type="submit" name="decision" value="approved">Approve report</button>
                                      <button className="btn border border-line text-blue hover:bg-paper-2" type="submit" name="decision" value="returned">Send back</button>
                                    </div>
                                  </form>
                                )}
                              </div>
                            </ActionModal>
                          </td>
                        </tr>
                  ) };})} />
              ) : <p className="mt-3 text-sm text-ink-soft">Submitted funding reports will appear here.</p>}
            </section>
          ),
        }} />
      )}
      {access.role !== "admin" && volunteerRoster}
    </div>
  );
}
