"use client";

import { useState, type ReactNode } from "react";
import { orderByDate, type DateOrder } from "@/lib/date-order";
import DateOrderSelect from "./DateOrderSelect";

type RequestRow = { id: string; title: string; sources: string; volunteer: string; volunteerName: string; unit: string; status: string; date: string; content: ReactNode };
const field = "mt-1 h-12 w-full min-w-0 rounded-md border border-line bg-paper px-3 text-sm font-normal text-ink";

export default function FundingRequestTable({ rows }: { rows: RequestRow[] }) {
  const [dateOrder, setDateOrder] = useState<DateOrder>("newest");
  const [search, setSearch] = useState("");
  const [volunteer, setVolunteer] = useState("");
  const [unit, setUnit] = useState("");
  const [status, setStatus] = useState("");
  const query = search.trim().toLowerCase();
  const visible = orderByDate(rows.filter(row => (!query || `${row.title} ${row.sources} ${row.volunteer} ${row.volunteerName} ${row.unit}`.toLowerCase().includes(query)) && (!volunteer || row.volunteer === volunteer) && (!unit || row.unit === unit) && (!status || row.status === status)), row => row.date, dateOrder);
  const volunteers = [...new Map(rows.map(row => [row.volunteer, row.volunteerName ? `${row.volunteerName} · ${row.volunteer}` : row.volunteer])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  return <>
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <label className="min-w-0 text-sm font-semibold">Search requests<input type="search" className={field} value={search} onChange={event => setSearch(event.target.value)} placeholder="Activity or funding source" /></label>
      <label className="min-w-0 text-sm font-semibold">Volunteer<select aria-label="Volunteer" className={field} value={volunteer} onChange={event => setVolunteer(event.target.value)}><option value="">All volunteers</option>{volunteers.map(([email, label]) => <option key={email} value={email}>{label}</option>)}</select></label>
      <label className="min-w-0 text-sm font-semibold">Organization<select aria-label="Organization" className={field} value={unit} onChange={event => setUnit(event.target.value)}><option value="">All organizations</option>{[...new Set(rows.map(row => row.unit))].filter(Boolean).sort().map(value => <option key={value}>{value}</option>)}</select></label>
      <label className="min-w-0 text-sm font-semibold">Request status<select aria-label="Request status" className={field} value={status} onChange={event => setStatus(event.target.value)}><option value="">All statuses</option>{["Pending", "Approved", "Released"].map(value => <option key={value}>{value}</option>)}</select></label>
      <DateOrderSelect value={dateOrder} onChange={setDateOrder} />
    </div>
    <p role="status" className="mt-3 text-sm text-ink-soft">{visible.length} of {rows.length} requests</p>
    <div className="mt-4 scrollable-table" role="region" aria-labelledby="admin-funding" tabIndex={0}>
      <table className="w-full min-w-[48rem] text-left text-sm">
        <thead className="border-b border-line bg-paper-2 text-navy"><tr>{["Activity", "Lead volunteer", "Funding", "Status", "Review"].map(title => <th scope="col" className="px-3 py-2" key={title}>{title}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">{visible.length ? visible.map(row => row.content) : <tr><td colSpan={5} className="px-3 py-6 text-center text-ink-soft">No requests match these filters.</td></tr>}</tbody>
      </table>
    </div>
  </>;
}
