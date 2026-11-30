"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";

export default function PdfPreview({ href, label }: { href: string; label: string }) {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [width, setWidth] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");
  const [renderedPage, setRenderedPage] = useState("");
  const [pageText, setPageText] = useState("");
  const renderKey = `${pageNumber}:${zoom}:${width}`;
  const rendering = !document || renderedPage !== renderKey;

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    let task: PDFDocumentLoadingTask | undefined;
    void (async () => {
      try {
        const [pdfjs, bytes] = await Promise.all([
          import("pdfjs-dist/legacy/build/pdf.mjs"),
          fetch(href, { credentials: "same-origin", cache: "no-store", signal: controller.signal }).then(async response => {
            if (!response.ok) throw new Error("PDF download failed");
            return new Uint8Array(await response.arrayBuffer());
          }),
        ]);
        if (cancelled) return;
        const assets = `/pdfjs/${pdfjs.version}/`;
        pdfjs.GlobalWorkerOptions.workerSrc = assets + "pdf.worker.min.mjs";
        task = pdfjs.getDocument({
          data: bytes,
          cMapUrl: assets + "cmaps/", cMapPacked: true,
          standardFontDataUrl: assets + "standard_fonts/", wasmUrl: assets + "wasm/",
          disableWorkerRendering: true,
        });
        const pdf = await task.promise;
        if (!cancelled) setDocument(pdf);
      } catch {
        if (!cancelled) setError("The PDF could not be displayed. Close and reopen the preview, or download the document.");
      }
    })();
    return () => { cancelled = true; controller.abort(); void task?.destroy().catch(() => {}); };
  }, [href]);

  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(entries => setWidth(Math.floor(entries[0].contentRect.width)));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!document || !width) return;
    let cancelled = false;
    let task: RenderTask | undefined;
    void (async () => {
      try {
        const page = await document.getPage(pageNumber);
        if (cancelled || !canvas.current) return;
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: (Math.max(160, width - 18) / base.width) * zoom });
        const density = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(8_000_000 / (viewport.width * viewport.height)), 16384 / Math.max(viewport.width, viewport.height));
        const target = canvas.current;
        target.width = Math.ceil(viewport.width * density);
        target.height = Math.ceil(viewport.height * density);
        target.style.width = `${viewport.width}px`;
        target.style.height = `${viewport.height}px`;
        task = page.render({ canvas: target, viewport, transform: [density, 0, 0, density, 0, 0] });
        await task.promise;
        const text = await page.getTextContent();
        if (!cancelled) {
          setPageText(text.items.map(item => "str" in item ? item.str : "").join(" "));
          setRenderedPage(renderKey);
        }
      } catch {
        if (!cancelled) setError("This page could not be displayed. Download the document to view it.");
      }
    })();
    return () => { cancelled = true; task?.cancel(); };
  }, [document, pageNumber, zoom, width, renderKey]);

  const button = "min-h-9 rounded-md border border-line bg-paper px-2.5 text-xs font-semibold text-blue hover:bg-paper-2 disabled:opacity-40";
  return <section aria-label={`PDF preview for ${label}`} className="min-w-0 overflow-hidden rounded-lg border border-line">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper-2 p-2">
      <div className="flex items-center gap-2">
        <button type="button" className={button} aria-label="Previous PDF page" disabled={rendering || pageNumber === 1} onClick={() => setPageNumber(pageNumber - 1)}>←</button>
        <span className="text-xs font-semibold tabular-nums text-navy">{document ? `Page ${pageNumber} of ${document.numPages}` : "Loading PDF…"}</span>
        <button type="button" className={button} aria-label="Next PDF page" disabled={rendering || !document || pageNumber === document.numPages} onClick={() => setPageNumber(pageNumber + 1)}>→</button>
      </div>
      <label className="text-xs font-semibold text-navy">Zoom <select aria-label="PDF zoom" className="min-h-9 rounded-md border border-line bg-paper px-1 text-xs" value={zoom} onChange={event => setZoom(Number(event.target.value))}>
        <option value={1}>Fit width</option><option value={1.5}>150%</option><option value={2}>200%</option><option value={3}>300%</option><option value={4}>400%</option>
      </select></label>
    </div>
    {error ? <p role="alert" className="p-3 text-sm text-red-700">{error}</p> : <>
      {rendering && <p role="status" className="p-2 text-xs text-ink-soft">Rendering PDF…</p>}
      <div ref={container} className="max-h-[65dvh] overflow-auto bg-slate-100 p-2" aria-busy={rendering}>
        <canvas ref={canvas} role="img" aria-label={`${label}, page ${pageNumber}`} className="mx-auto bg-white shadow-sm" />
      </div>
      <p className="sr-only">{pageText}</p>
    </>}
  </section>;
}
