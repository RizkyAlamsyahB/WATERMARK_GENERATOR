"use client";

import { ChevronLeft, ChevronRight, Eye, FileText, LoaderCircle, Maximize, Minus, Plus, ScanFace, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PDFPageProxy } from "pdfjs-dist";
import { Button } from "@/components/ui/button";
import type { LocalDocument, PdfDocument } from "@/lib/documents";
import { canvasContext, paintWatermark } from "@/lib/watermark-canvas";
import type { Size, WatermarkSettings } from "@/lib/watermark";

const ZOOM_LEVELS = [50, 75, 100, 125, 150, 200, 250, 300];
const SAMPLE_SIZE = { width: 595, height: 780 };

function fittedSize(page: Size, stage: Size, zoom: number, demo: boolean) {
  const inset = stage.width < 420 ? 28 : 56;
  const fit = Math.min((stage.width - inset) / page.width, (stage.height - inset) / page.height, demo ? 0.53 : Infinity);
  const scale = Math.max(0.001, fit) * zoom / 100;
  return { width: page.width * scale, height: page.height * scale };
}

function pixelSize(size: Size) {
  const scale = Math.min(window.devicePixelRatio || 1, 2, 2400 / Math.max(size.width, size.height), Math.sqrt(4_000_000 / (size.width * size.height)));
  return { width: Math.max(1, Math.ceil(size.width * scale)), height: Math.max(1, Math.ceil(size.height * scale)) };
}

function WatermarkLayer({ page, display, settings }: { page: Size; display: Size; settings: WatermarkSettings }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { width, height } = page;
  const { width: displayWidth, height: displayHeight } = display;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const frame = requestAnimationFrame(() => {
      const pixels = pixelSize({ width: displayWidth, height: displayHeight });
      if (canvas.width !== pixels.width) canvas.width = pixels.width;
      if (canvas.height !== pixels.height) canvas.height = pixels.height;
      const context = canvasContext(canvas);
      context.clearRect(0, 0, pixels.width, pixels.height);
      paintWatermark(context, { width, height }, settings, pixels);
    });
    return () => cancelAnimationFrame(frame);
  }, [width, height, displayWidth, displayHeight, settings]);
  return <canvas aria-hidden="true" className="watermark-layer" ref={ref} />;
}

function PreviewSheet({ page, stage, zoom, settings, demo = false, children }: {
  page: Size; stage: Size; zoom: number; settings: WatermarkSettings; demo?: boolean; children: (display: Size) => ReactNode;
}) {
  const display = fittedSize(page, stage, zoom, demo);
  return (
    <div className="preview-sheet" style={{ width: display.width, height: display.height }}>
      {children(display)}
      <WatermarkLayer page={page} display={display} settings={settings} />
    </div>
  );
}

function ExampleDocument() {
  return (
    <div className="example-document" aria-hidden="true">
      <div className="example-top"><div className="example-emblem"><ShieldCheck /></div><span>ARSIP DOKUMEN</span></div>
      <div className="example-rule" />
      <strong>Dokumen Pribadi</strong>
      <div className="example-caption">Contoh dokumen</div>
      <div className="example-profile">
        <div className="example-photo"><ScanFace /></div>
        <div className="example-lines"><i /><i /><i /><i /></div>
      </div>
      <div className="example-lines example-body"><i /><i /><i /><i /><i /><i /></div>
      <div className="example-bottom"><div className="example-lines"><i /><i /></div><span>01</span></div>
    </div>
  );
}

function PdfCanvas({ page, display }: { page: PDFPageProxy; display: Size }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const { width, height } = display;

  useEffect(() => {
    const pixels = pixelSize({ width, height });
    const base = page.getViewport({ scale: 1 });
    const scale = pixels.width / base.width;
    const viewport = page.getViewport({ scale });
    const buffer = document.createElement("canvas");
    buffer.width = pixels.width;
    buffer.height = pixels.height;
    let active = true;
    const render = page.render({ canvas: buffer, viewport, transform: [1, 0, 0, pixels.height / viewport.height, 0, 0] });

    void render.promise.then(() => {
      if (!active || !canvas.current) return;
      canvas.current.width = pixels.width;
      canvas.current.height = pixels.height;
      canvasContext(canvas.current).drawImage(buffer, 0, 0);
      setState("ready");
    }).catch(() => {
      if (active) setState("error");
    }).finally(() => { buffer.width = 0; });

    return () => {
      active = false;
      render.cancel();
    };
  }, [page, width, height]);

  return <>
    <canvas ref={canvas} className="pdf-canvas" aria-label={`Pratinjau halaman ${page.pageNumber}`} role="img" />
    {state === "loading" && <div className="preview-render-status" role="status"><LoaderCircle className="spin" size={18} /> Merender halaman…</div>}
    {state === "error" && <div className="preview-render-status" role="alert">Halaman PDF ini tidak dapat dirender.</div>}
  </>;
}

function PdfPreview({ document, pageNumber, stage, zoom, settings }: {
  document: PdfDocument; pageNumber: number; stage: Size; zoom: number; settings: WatermarkSettings;
}) {
  const [page, setPage] = useState<PDFPageProxy | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let current: PDFPageProxy | undefined;
    void document.pdf.getPage(pageNumber).then((next) => {
      if (active) {
        current = next;
        setPage(next);
      } else next.cleanup();
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; current?.cleanup(); };
  }, [document, pageNumber]);

  if (failed) return <div className="preview-message" role="alert">Halaman PDF ini tidak dapat dibuka.</div>;
  if (!page) return <div className="preview-message" role="status"><LoaderCircle className="spin" size={18} /> Memuat halaman…</div>;
  return <PreviewSheet page={page.getViewport({ scale: 1 })} stage={stage} zoom={zoom} settings={settings}>
    {(display) => <PdfCanvas page={page} display={display} />}
  </PreviewSheet>;
}

export function Preview({ document, settings, page, setPage, zoom, setZoom, loading }: {
  document: LocalDocument | null; settings: WatermarkSettings; page: number; setPage: (value: number) => void;
  zoom: number; setZoom: (value: number) => void; loading: boolean;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<Size>({ width: 620, height: 455 });
  const pdf = document?.format === "pdf" ? document : null;
  const total = pdf?.pdf.numPages ?? 1;
  const zoomIndex = ZOOM_LEVELS.indexOf(zoom);

  useEffect(() => {
    if (!stage.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width && entry.contentRect.height) setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="preview-card" aria-label="Pratinjau dokumen">
      <div className="preview-header">
        <div className="preview-title"><Eye size={17} /><h2>Pratinjau dokumen</h2></div>
        <div className="preview-tools">
          {pdf && <div className="tool-group" aria-label="Navigasi halaman">
            <Button variant="ghost" className="icon-button" disabled={page <= 1} aria-label="Halaman sebelumnya" title="Halaman sebelumnya" onClick={() => setPage(page - 1)}><ChevronLeft size={16} /></Button>
            <span className="tool-value" aria-live="polite">{page} / {total}</span>
            <Button variant="ghost" className="icon-button" disabled={page >= total} aria-label="Halaman berikutnya" title="Halaman berikutnya" onClick={() => setPage(page + 1)}><ChevronRight size={16} /></Button>
          </div>}
          <div className="tool-group" aria-label="Perbesaran pratinjau">
            <Button variant="ghost" className="icon-button" disabled={zoomIndex === 0} aria-label="Perkecil" title="Perkecil" onClick={() => setZoom(ZOOM_LEVELS[zoomIndex - 1])}><Minus size={16} /></Button>
            <span className="tool-value" aria-live="polite">{zoom}%</span>
            <Button variant="ghost" className="icon-button" disabled={zoomIndex === ZOOM_LEVELS.length - 1} aria-label="Perbesar" title="Perbesar" onClick={() => setZoom(ZOOM_LEVELS[zoomIndex + 1])}><Plus size={16} /></Button>
          </div>
          <Button className="icon-button fit-button" aria-label="Sesuaikan ukuran pratinjau" title="Sesuaikan ukuran pratinjau" onClick={() => setZoom(100)}><Maximize size={15} /></Button>
        </div>
      </div>
      <div className="preview-stage" ref={stage} aria-busy={loading}>
        <div className="preview-inner">
          {pdf ? <PdfPreview key={page} document={pdf} pageNumber={page} stage={stageSize} zoom={zoom} settings={settings} />
            : document && document.format !== "pdf" ? <PreviewSheet page={document} stage={stageSize} zoom={zoom} settings={settings}>
              {/* A local blob URL is already decoded and needs no optimization service. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {() => <img src={document.url} alt={`Pratinjau ${document.file.name}`} draggable={false} />}
            </PreviewSheet> : <PreviewSheet page={SAMPLE_SIZE} stage={stageSize} zoom={zoom} settings={settings} demo>{() => <ExampleDocument />}</PreviewSheet>}
        </div>
        {loading && <div className="preview-loading" role="status"><LoaderCircle className="spin" size={19} /> Membuka dokumen…</div>}
      </div>
      <div className="preview-footer"><FileText size={14} />
        {document ? <><span className="truncate">{document.file.name}</span><span className="preview-detail">{pdf ? `${total} halaman` : document.format !== "pdf" ? `${document.width} × ${document.height} px` : ""}</span></>
          : <span>Contoh tampilan <span className="footer-dot">·</span> Unggah file untuk memulai</span>}
      </div>
    </section>
  );
}
