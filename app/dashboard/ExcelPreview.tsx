"use client";

import PdfPreview from "./PdfPreview";

export default function ExcelPreview({ href, label }: { href: string; label: string }) {
  return <PdfPreview href={`${href}${href.includes("?") ? "&" : "?"}preview=workbook`} label={label} />;
}
