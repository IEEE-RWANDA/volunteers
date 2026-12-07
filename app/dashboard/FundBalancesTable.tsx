"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { orderByDate, type DateOrder } from "@/lib/date-order";
import DateOrderSelect from "./DateOrderSelect";
import { formatUsd } from "@/lib/fund-amounts";
import { fundReleaseStatus } from "@/lib/fund-release-status";

type Assignment = { volunteerEmail: string; unitId: string; unitName: string; eventId?: string; eventTitle?: string };
const FundAssignments = createContext<{ assignments: Record<string, Assignment>; update: (id: string, assignment: Assignment) => void }>({ assignments: {}, update: () => {} });
export const useFundAssignments = () => useContext(FundAssignments);

type Option = { id: string; label: string };
type Row = { id: string; name: string; reference: string; date: string; volunteerEmail?: string; unitId?: string; eventId?: string; eventTitle?: string; incoming: number; released: number; balance: number; content: ReactNode };

export default function FundBalancesTable({ rows, volunteers, units }: { rows: Row[]; volunteers: Option[]; units: Option[] }) {
  const [assignments, setAssignments] = useState<Record<string, Assignment>>({});
  const [dateOrder, setDateOrder] = useState<DateOrder>("newest");
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const [volunteer, setVolunteer] = useState("");
  const [unit, setUnit] = useState("");
  const [releaseStatus, setReleaseStatus] = useState("");
  const visible = orderByDate(rows.map(row => ({ ...row, ...assignments[row.id] })).filter(row => (!query || `${row.name} ${row.reference} ${row.eventTitle ?? ""}`.toLowerCase().includes(query)) &&
    (!volunteer || (volunteer === "unassigned" ? !row.volunteerEmail : row.volunteerEmail === volunteer)) &&
    (!unit || (unit === "unassigned" ? !row.unitId : row.unitId === unit)) &&
    (!releaseStatus || fundReleaseStatus(row) === releaseStatus)), row => row.date, dateOrder);
  const totals = visible.reduce((sum, row) => ({ incoming: sum.incoming + row.incoming, released: sum.released + row.released, balance: sum.balance + row.balance }), { incoming: 0, released: 0, balance: 0 });

  return <FundAssignments.Provider value={{ assignments, update: (id, assignment) => setAssignments(previous => ({ ...previous, [id]: assignment })) }}>
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <label className="min-w-0 text-sm font-semibold">Search funds
        <input type="search" className="login-input h-12 min-w-0 max-w-full" placeholder="Funding source or activity name" value={search} onChange={event => setSearch(event.target.value)} />
      </label>
      <label className="min-w-0 text-sm font-semibold">Filter by volunteer
        <select className="login-input h-12 min-w-0 max-w-full" value={volunteer} onChange={event => setVolunteer(event.target.value)}>
          <option value="">All volunteers</option>
          <option value="unassigned">Unassigned</option>
          {volunteers.map(person => <option key={person.id} value={person.id}>{person.label}</option>)}
        </select>
      </label>
      <label className="min-w-0 text-sm font-semibold">Filter by unit
        <select className="login-input h-12 min-w-0 max-w-full" value={unit} onChange={event => setUnit(event.target.value)}>
          <option value="">All units</option>
          <option value="unassigned">Unassigned</option>
          {units.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </label>
      <label className="min-w-0 text-sm font-semibold">Release status
        <select className="login-input h-12 min-w-0 max-w-full" value={releaseStatus} onChange={event => setReleaseStatus(event.target.value)}>
          <option value="">All release statuses</option>
          <option value="fully-released">Fully released</option>
          <option value="partially-released">Partially released</option>
          <option value="not-released">Not released yet</option>
        </select>
      </label>
      <DateOrderSelect value={dateOrder} onChange={setDateOrder} />
      {(query || volunteer || unit || releaseStatus) && <button type="button" className="self-end rounded-md px-3 py-3 text-sm font-semibold text-blue" onClick={() => { setSearch(""); setVolunteer(""); setUnit(""); setReleaseStatus(""); }}>Clear filters</button>}
    </div>
    <div className="mt-4 scrollable-table" role="region" aria-label="Fund balances table" tabIndex={0}>
      <table className="w-full min-w-[60rem] text-left text-sm">
        <thead className="border-b border-line bg-paper-2 text-navy">
          <tr>{["Funding source", "Received", "Incoming", "Released", "Balance", "Assign funds"].map((label, index) => <th key={label} scope="col" className={`px-3 py-2 ${index >= 2 && index <= 4 ? "text-right" : ""}`}>{label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {visible.map(row => row.content)}
          {!visible.length && <tr><td colSpan={6} className="px-3 py-6 text-center text-ink-soft">{rows.length ? "No funds match these filters." : "No funding ledger has been imported."}</td></tr>}
        </tbody>
        <tfoot className="border-t border-line font-semibold text-navy">
          <tr>
            <th scope="row" colSpan={2} className="px-3 py-3">{query || volunteer || unit || releaseStatus ? "Filtered total" : "Total"}</th>
            <td className="px-3 py-3 text-right">{formatUsd(totals.incoming)}</td>
            <td className="px-3 py-3 text-right">{formatUsd(totals.released)}</td>
            <td className="px-3 py-3 text-right">{formatUsd(totals.balance)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  </FundAssignments.Provider>;
}
