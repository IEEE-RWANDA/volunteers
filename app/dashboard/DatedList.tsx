"use client";
import { useState, type ReactNode } from "react";
import { orderByDate, type DateOrder } from "@/lib/date-order";
import DateOrderSelect from "./DateOrderSelect";

export default function DatedList({ rows }: { rows: { id: string; date: string; content: ReactNode }[] }) {
  const [order, setOrder] = useState<DateOrder>("newest");
  return <><div className="mt-3 max-w-xs"><DateOrderSelect value={order} onChange={setOrder} /></div><ul className="mt-3 divide-y divide-line">{orderByDate(rows, row => row.date, order).map(row => row.content)}</ul></>;
}
