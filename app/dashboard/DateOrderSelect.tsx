"use client";
import type { DateOrder } from "@/lib/date-order";

export default function DateOrderSelect({ value, onChange }: { value: DateOrder; onChange: (value: DateOrder) => void }) {
  return <label className="block min-w-0 text-sm font-semibold">Date order
    <select className="login-input h-12 min-w-0 max-w-full" value={value} onChange={event => onChange(event.target.value as DateOrder)}>
      <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
    </select>
  </label>;
}
