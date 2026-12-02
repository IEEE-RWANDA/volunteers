"use client";

import { useEffect, useState } from "react";

export default function ExcelPreview({ href, label }: { href: string; label: string }) {
  const [viewerUrl, setViewerUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`${href}${href.includes("?") ? "&" : "?"}preview=workbook`, { credentials: "same-origin", cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("The original workbook preview is unavailable. Download the file to view it.");
        const { viewerUrl } = await response.json();
        if (typeof viewerUrl !== "string" || !/^https:\/\/drive\.google\.com\/file\/d\/[\w-]+\/preview$/.test(viewerUrl)) throw new Error("The workbook preview could not be opened.");
        if (!controller.signal.aborted) setViewerUrl(viewerUrl);
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "The workbook preview could not be opened.");
      }
    })();
    return () => controller.abort();
  }, [href]);
  return <section aria-label={`Excel preview for ${label}`} className="min-w-0 overflow-hidden rounded-lg border border-line">
    {error ? <p role="alert" className="p-3 text-sm text-red-700">{error}</p> : !viewerUrl ? <p role="status" className="p-3 text-sm">Loading original workbook…</p> : <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper-2 p-3 text-xs">
        <p>Original workbook · Read-only. Sign in with a Google account that has Treasury folder access.</p>
        <a className="action-link" href={viewerUrl} target="_blank" rel="noreferrer">Open full-size preview</a>
      </div>
      <iframe src={viewerUrl} title={`Original Excel workbook: ${label}`} className="h-[65dvh] min-h-80 w-full border-0" referrerPolicy="no-referrer" />
    </>}
  </section>;
}
