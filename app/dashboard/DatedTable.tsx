"use client";

import { useState, type ReactNode } from "react";
import { orderByDate, type DateOrder } from "@/lib/date-order";
import DateOrderSelect from "./DateOrderSelect";

export default function DatedTable({ label, headings, rows }: { label: string; headings: string[]; rows: { id: string; date: string; content: ReactNode }[] }) {
  const [order, setOrder] = useState<DateOrder>("newest");
  return <>
    <div className="mt-3 max-w-xs"><DateOrderSelect value={order} onChange={setOrder} /></div>
    <div className="scrollable-table mt-3" role="region" aria-label={label} tabIndex={0}>
      <table className="w-full min-w-[36rem] text-left text-sm">
        <thead className="border-b border-line bg-paper-2 text-navy"><tr>{headings.map((heading, i) => <th key={i} className="px-3 py-2" scope="col">{heading || <span className="sr-only">Action</span>}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">{orderByDate(rows, row => row.date, order).map(row => row.content)}</tbody>
      </table>
    </div>
  </>;
}
