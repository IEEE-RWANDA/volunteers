"use client";

import { useEffect, useState } from "react";
import { excelPreviewSheets } from "@/lib/excel-preview";

export default function ExcelPreview({ href, label }: { href: string; label: string }) {
  const [sheets, setSheets] = useState<ReturnType<typeof excelPreviewSheets>>([]);
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(href, { credentials: "same-origin", cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("The workbook could not be loaded. Download it or sign in again.");
        const bytes = await response.arrayBuffer();
        if (bytes.byteLength > 4 * 1024 * 1024) throw new Error("This workbook is too large to preview. Download it to view it.");
        const Excel = await import("exceljs");
        const workbook = new Excel.Workbook();
        await workbook.xlsx.load(bytes);
        const result = excelPreviewSheets(workbook);
        if (!result.length) throw new Error("This workbook has no visible worksheets.");
        if (!controller.signal.aborted) setSheets(result);
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "The workbook could not be displayed. Download it to view it.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [href]);
  return <section aria-label={`Excel preview for ${label}`} className="min-w-0 overflow-hidden rounded-lg border border-line">
    <div className="border-b border-line bg-paper-2 p-3">
      {sheets.length > 0 && <label className="flex flex-wrap items-center gap-2 text-xs font-semibold text-navy">Worksheet
        <select aria-label={`Worksheet for ${label}`} className="min-h-9 max-w-full rounded-md border border-line bg-paper px-2" value={selected} onChange={event => setSelected(Number(event.target.value))}>
          {sheets.map((sheet, index) => <option key={sheet.name} value={index}>{sheet.name}</option>)}
        </select>
      </label>}
      <p className="mt-1 text-xs text-ink-soft">Read-only preview. Formula results are the values saved in the uploaded workbook.</p>
    </div>
    {loading ? <p role="status" className="p-3 text-sm">Loading workbook…</p> : error ? <p role="alert" className="p-3 text-sm text-red-700">{error}</p> : <div className="max-h-[65dvh] overflow-auto" tabIndex={0} role="region" aria-label={`${sheets[selected].name} worksheet`}>
      <table className="w-max min-w-full border-collapse text-left text-xs" aria-label={`${sheets[selected].name} budget`}>
        <tbody>{sheets[selected].rows.map((row, r) => <tr key={r}>{row.map((cell, c) => cell && <td key={c} rowSpan={cell.rowSpan} colSpan={cell.colSpan} className="min-w-24 max-w-80 whitespace-pre-wrap break-words border border-line px-3 py-2 align-top" style={{ backgroundColor: cell.fill, color: cell.color, fontWeight: cell.bold ? 700 : undefined }}>{cell.text}</td>)}</tr>)}</tbody>
      </table>
    </div>}
  </section>;
}
