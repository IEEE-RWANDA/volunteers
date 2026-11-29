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

export default function FundAssignment({ rowId, name, available, initial, volunteers, units }: {
  rowId: string; name: string; available: boolean;
  initial?: { volunteerEmail?: string; unitId?: string; unitName?: string };
  volunteers: Option[]; units: Option[];
}) {
  const { assignments, update } = useFundAssignments();
  const assigned = assignments[rowId] ?? initial;
  const form = useRef<HTMLFormElement>(null);
  const [error, setError] = useState("");
  return <>
    {assigned?.volunteerEmail && <div className="mb-2 text-sm"><p>{volunteers.find(person => person.id === assigned.volunteerEmail)?.label ?? assigned.volunteerEmail}</p>{assigned.unitName && <p className="mt-1 text-xs text-ink-soft">{assigned.unitName}</p>}</div>}
    {available ? <ActionModal compact icon={assigned?.volunteerEmail ? "edit" : "plus"} label={`${assigned?.volunteerEmail ? "Edit assignment for" : "Assign funds from"} ${name}`} title={assigned?.volunteerEmail ? "Edit fund assignment" : "Assign funds"}>
      <p className="mb-4 text-sm text-ink-soft">{name}</p>
      <form ref={form} className="space-y-3" action={async data => {
        setError("");
        try {
          const result = await assignBalanceFundInline(data);
          if (result !== "saved") { setError(result === "invalid" ? "Check the selected volunteer, unit and available balance." : "The assignment could not be saved. Please try again."); return; }
          const volunteerEmail = String(data.get("volunteerEmail")), unitId = String(data.get("unitId"));
          update(rowId, { volunteerEmail, unitId, unitName: units.find(unit => unit.id === unitId)?.label ?? "" });
          form.current?.closest("dialog")?.close();
        } catch { setError("The assignment could not be confirmed. Refresh to check before retrying."); }
      }}>
        <input type="hidden" name="rowId" value={rowId} />
        <label className="block text-sm font-semibold">Volunteer<select key={`volunteer-${assigned?.volunteerEmail}`} name="volunteerEmail" required defaultValue={assigned?.volunteerEmail ?? ""} className="login-input"><option value="" disabled>Select volunteer</option>{volunteers.map(person => <option key={person.id} value={person.id}>{person.label}</option>)}</select></label>
        <label className="block text-sm font-semibold">Unit<select key={`unit-${assigned?.unitId}`} name="unitId" required defaultValue={assigned?.unitId ?? ""} className="login-input"><option value="" disabled>Select unit</option>{units.map(unit => <option key={unit.id} value={unit.id}>{unit.label}</option>)}</select></label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <SaveButton assigned={Boolean(assigned?.volunteerEmail)} />
      </form>
    </ActionModal> : <span className="text-ink-soft">No available balance</span>}
  </>;
}
