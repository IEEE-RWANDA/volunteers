"use client";

import { useState } from "react";
import PdfPreview from "./PdfPreview";
import ExcelPreview from "./ExcelPreview";

export default function ReportAttachment({ href, label, pdf, excel = false }: { href: string; label: string; pdf: boolean; excel?: boolean }) {
  const [preview, setPreview] = useState(false);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <a className="action-link wrap-anywhere" href={href}>{label}</a>
        {(pdf || excel) && (
          <button type="button" className="action-link" aria-expanded={preview} aria-label={`${preview ? "Close preview" : "Preview"} ${label}`} onClick={() => setPreview(!preview)}>
            {preview ? "Close preview" : "Preview"}
          </button>
        )}
      </div>
      {preview && (excel ? <ExcelPreview key={href} href={href} label={label} /> : <PdfPreview key={href} href={`${href}${href.includes("?") ? "&" : "?"}preview=1`} label={label} />)}
    </div>
  );
}
