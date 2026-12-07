"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import ActionModal from "./ActionModal";
import { useFundAssignments } from "./FundBalancesTable";
import { assignBalanceFundInline } from "./treasury-actions";

type Option = { id: string; label: string };
function SaveButton({ assigned }: { assigned: boolean }) {
  const { pending } = useFormStatus();
  return <button className="btn btn-primary disabled:opacity-60" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Saving…" : assigned ? "Save" : "Assign"}</button>;
}

export default function FundAssignment({ rowId, name, available, initial, volunteers, units, events }: {
  rowId: string; name: string; available: boolean;
  initial?: { volunteerEmail?: string; unitId?: string; unitName?: string; eventId?: string; eventTitle?: string };
  volunteers: Option[]; units: Option[];
  events: { id: string; label: string; volunteerEmail: string; unitId?: string }[];
}) {
  const { assignments, update } = useFundAssignments();
  const assigned = assignments[rowId] ?? initial;
  const form = useRef<HTMLFormElement>(null);
  const [error, setError] = useState("");
  const [volunteerEmail, setVolunteerEmail] = useState(assigned?.volunteerEmail ?? "");
  const [unitId, setUnitId] = useState(assigned?.unitId ?? "");
  const [eventId, setEventId] = useState(assigned?.eventId ?? "");
  return <>
    {assigned?.volunteerEmail && <div className="mb-2 text-sm"><p>{volunteers.find(person => person.id === assigned.volunteerEmail)?.label ?? assigned.volunteerEmail}</p>{assigned.unitName && <p className="mt-1 text-xs text-ink-soft">{assigned.unitName}</p>}</div>}
    {assigned?.eventId && <a className="action-link mb-2 block text-xs" href={`/?section=team&tab=events#activity-${assigned.eventId}`}>{assigned.eventTitle ?? "View activity"}</a>}
    {available ? <ActionModal compact icon={assigned?.volunteerEmail ? "edit" : "plus"} label={`${assigned?.volunteerEmail ? "Edit assignment for" : "Assign funds from"} ${name}`} title={assigned?.volunteerEmail ? "Edit fund assignment" : "Assign funds"}>
      <p className="mb-4 text-sm text-ink-soft">{name}</p>
      <form ref={form} onReset={event => event.preventDefault()} className="space-y-3" action={async data => {
        setError("");
        try {
          const result = await assignBalanceFundInline(data);
          if (result !== "saved") { setError(result === "invalid" ? "Select an activity led by this volunteer in this unit. Assignments cannot change after an activity report is approved. A fund must have a balance unless assigning an activity." : "The assignment could not be saved. Please try again."); return; }
          const volunteerEmail = String(data.get("volunteerEmail")), unitId = String(data.get("unitId"));
          const eventId = String(data.get("eventId") ?? "");
          update(rowId, { volunteerEmail, unitId, unitName: units.find(unit => unit.id === unitId)?.label ?? "", eventId, eventTitle: events.find(event => event.id === eventId)?.label ?? "" });
          form.current?.closest("dialog")?.close();
        } catch { setError("The assignment could not be confirmed. Refresh to check before retrying."); }
      }}>
        <input type="hidden" name="rowId" value={rowId} />
        <label className="block text-sm font-semibold">Volunteer<select name="volunteerEmail" required value={volunteerEmail} onChange={event => { setVolunteerEmail(event.target.value); setEventId(""); }} className="login-input"><option value="" disabled>Select volunteer</option>{volunteers.map(person => <option key={person.id} value={person.id}>{person.label}</option>)}</select></label>
        <label className="block text-sm font-semibold">Unit<select name="unitId" required value={unitId} onChange={event => { setUnitId(event.target.value); setEventId(""); }} className="login-input"><option value="" disabled>Select unit</option>{units.map(unit => <option key={unit.id} value={unit.id}>{unit.label}</option>)}</select></label>
        <label className="block text-sm font-semibold">Event or activity (optional)<select name="eventId" value={eventId} onChange={event => setEventId(event.target.value)} className="login-input"><option value="">No specific activity</option>{events.filter(event => event.volunteerEmail === volunteerEmail && event.unitId === unitId).map(event => <option key={event.id} value={event.id}>{event.label}</option>)}</select></label>
        <p className="text-xs text-ink-soft">Choose the volunteer and unit to see their activities. Assignments lock once an activity report is approved.</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <SaveButton assigned={Boolean(assigned?.volunteerEmail)} />
      </form>
    </ActionModal> : <span className="text-ink-soft">No available balance</span>}
  </>;
}
