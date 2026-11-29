"use client";

import { useState, type ReactNode } from "react";

type ReportRow = { id: string; title: string; documents: string; volunteer: string; unit: string; status: string; content: ReactNode };
const field = "mt-1 h-11 w-full min-w-0 rounded-md border border-line bg-paper px-3 text-sm font-normal text-ink";

export default function FundingReportTable({ rows }: { rows: ReportRow[] }) {
  const [search, setSearch] = useState("");
  const [volunteer, setVolunteer] = useState("");
  const [unit, setUnit] = useState("");
  const [status, setStatus] = useState("");
  const query = search.trim().toLowerCase();
  const visible = rows.filter(row => (!query || `${row.title} ${row.documents} ${row.volunteer} ${row.unit}`.toLowerCase().includes(query)) && (!volunteer || row.volunteer === volunteer) && (!unit || row.unit === unit) && (!status || row.status === status));
  const volunteers = [...new Map(rows.map(row => [row.volunteer, row.volunteer])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  return <>
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <label className="min-w-0 text-sm font-semibold">Search reports<input type="search" className={field} value={search} onChange={event => setSearch(event.target.value)} placeholder="Activity or document" /></label>
      <label className="min-w-0 text-sm font-semibold">Volunteer<select aria-label="Volunteer" className={field} value={volunteer} onChange={event => setVolunteer(event.target.value)}><option value="">All volunteers</option>{volunteers.map(([email, label]) => <option key={email} value={email}>{label}</option>)}</select></label>
      <label className="min-w-0 text-sm font-semibold">Organization<select aria-label="Organization" className={field} value={unit} onChange={event => setUnit(event.target.value)}><option value="">All organizations</option>{[...new Set(rows.map(row => row.unit))].filter(Boolean).sort().map(value => <option key={value}>{value}</option>)}</select></label>
      <label className="min-w-0 text-sm font-semibold">Report status<select aria-label="Report status" className={field} value={status} onChange={event => setStatus(event.target.value)}><option value="">All statuses</option>{["Report submitted", "Report approved", "Changes requested"].map(value => <option key={value}>{value}</option>)}</select></label>
    </div>
    <p role="status" className="mt-3 text-sm text-ink-soft">{visible.length} of {rows.length} reports</p>
    <div className="mt-4 scrollable-table" role="region" aria-labelledby="admin-reports" tabIndex={0}>
      <table className="w-full min-w-[44rem] text-left text-sm">
        <thead className="border-b border-line bg-paper-2 text-navy"><tr>{["Activity", "Submitted by", "Status", "Version", "Review"].map(title => <th scope="col" className="px-3 py-2" key={title}>{title}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">{visible.length ? visible.map(row => row.content) : <tr><td colSpan={5} className="px-3 py-6 text-center text-ink-soft">No reports match these filters.</td></tr>}</tbody>
      </table>
    </div>
  </>;
}
