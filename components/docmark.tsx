"use client";

import {
  BookOpen, CheckCircle2, ChevronRight, CircleAlert, Download, FileCheck2, FileText,
  Fingerprint, Image as ImageIcon, LoaderCircle, LockKeyhole, Replace, ShieldCheck,
  SlidersHorizontal, Upload, X,
} from "lucide-react";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Preview } from "@/components/preview";
import { ResetSettings, Settings, SettingsHeading } from "@/components/settings";
import { ThemeToggle } from "@/components/theme-toggle";
import { MAX_FILE_MB, displayFileSize, displayFormat, downloadDocument, exportImage, openDocument, type ImageFormat, type LocalDocument } from "@/lib/documents";
import { exportPdf } from "@/lib/pdf-export";
import { hasWatermark, INITIAL_SETTINGS } from "@/lib/watermark";

function Guide({ mobile = false }: { mobile?: boolean }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className={mobile ? "icon-button mobile-guide" : "nav-button"} aria-label="Panduan" title={mobile ? "Panduan" : undefined}>
          <BookOpen size={17} />{!mobile && "Panduan"}
        </Button>
      </DialogTrigger>
      <DialogContent className="guide-dialog">
        <div className="modal-top"><div className="settings-icon"><BookOpen size={19} /></div><DialogClose asChild><Button variant="ghost" className="icon-button" aria-label="Tutup panduan"><X size={19} /></Button></DialogClose></div>
        <DialogTitle>Panduan DocMark</DialogTitle>
        <DialogDescription>Tambahkan watermark sebelum membagikan dokumen pribadi.</DialogDescription>
        <ol>
          <li><strong>Pilih dokumen.</strong> Gunakan PDF, JPG, JPEG, atau PNG berukuran hingga {MAX_FILE_MB} MB. Untuk gambar, batasnya 40 megapiksel dan 16.384 piksel per sisi.</li>
          <li><strong>Sesuaikan watermark.</strong> Pilih pola, tulis tujuan penggunaan atau nama penerima, lalu periksa hasilnya di pratinjau. Untuk PDF, gunakan panah untuk berpindah halaman.</li>
          <li><strong>Unduh hasil.</strong> DocMark memberi nama baru dengan akhiran <code>-watermarked</code> dan menerapkan watermark ke semua halaman PDF.</li>
        </ol>
        <div className="guide-note"><LockKeyhole size={16} /><span>Dokumen diproses di browser dan data kerja dilepas saat tab ditutup.</span></div>
      </DialogContent>
    </Dialog>
  );
}

export function DocMark() {
  const [document, setDocument] = useState<LocalDocument | null>(null);
  const [revision, setRevision] = useState(0);
  const [settings, setSettings] = useState(INITIAL_SETTINGS);
  const [resetCount, setResetCount] = useState(0);
  const [format, setFormat] = useState<ImageFormat>("png");
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [status, setStatus] = useState<{ type: "error" | "success"; message: string } | null>(null);
  const [drawer, setDrawer] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const fileTask = useRef<AbortController | null>(null);
  const activeDocument = useRef<LocalDocument | null>(null);
  const dragDepth = useRef(0);
  const exporting = useRef(false);

  useEffect(() => {
    const preventDrop = (event: globalThis.DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    window.addEventListener("dragover", preventDrop);
    window.addEventListener("drop", preventDrop);
    return () => {
      window.removeEventListener("dragover", preventDrop);
      window.removeEventListener("drop", preventDrop);
      fileTask.current?.abort();
      activeDocument.current?.dispose();
    };
  }, []);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1121px)");
    const closeOnDesktop = ({ matches }: MediaQueryListEvent) => { if (matches) setDrawer(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  async function loadFile(file: File) {
    if (exporting.current) return;
    fileTask.current?.abort();
    const task = new AbortController();
    fileTask.current = task;
    setStatus(null);
    setLoading(true);
    try {
      const next = await openDocument(file, task.signal);
      if (task.signal.aborted) {
        next.dispose();
        return;
      }
      activeDocument.current?.dispose();
      activeDocument.current = next;
      setDocument(next);
      setRevision((value) => value + 1);
      if (next.format !== "pdf") setFormat(next.format);
      setPage(1);
      setZoom(100);
    } catch (error) {
      if (!task.signal.aborted) setStatus({ type: "error", message: error instanceof Error ? error.message : "Dokumen tidak dapat dibuka." });
    } finally {
      if (!task.signal.aborted) {
        fileTask.current = null;
        setLoading(false);
      }
    }
  }

  function removeFile() {
    fileTask.current?.abort();
    fileTask.current = null;
    activeDocument.current?.dispose();
    activeDocument.current = null;
    setDocument(null);
    setStatus(null);
    setLoading(false);
    setPage(1);
    setZoom(100);
    requestAnimationFrame(() => window.document.getElementById("browse-document")?.focus());
  }

  function dropFile(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (!event.dataTransfer.files.length || exporting.current) return;
    if (event.dataTransfer.files.length > 1) {
      setStatus({ type: "error", message: "Pilih satu dokumen setiap kali." });
      return;
    }
    void loadFile(event.dataTransfer.files[0]);
  }

  async function download() {
    if (!document || !hasWatermark(settings) || exporting.current || fileTask.current) return;
    exporting.current = true;
    setStatus(null);
    setProgress("Menyiapkan dokumen…");
    try {
      const output = document.format === "pdf" ? "pdf" : format;
      const blob = document.format === "pdf"
        ? await exportPdf(document.file, settings, (completed, total) => setProgress(completed === total ? "Menyimpan PDF…" : `Memproses ${completed} dari ${total} halaman…`))
        : await exportImage(document, settings, format);
      downloadDocument(blob, document.file.name, output);
      setDrawer(false);
      setStatus({ type: "success", message: "Dokumen ber-watermark siap. Unduhan dimulai." });
    } catch (error) {
      setDrawer(false);
      setStatus({ type: "error", message: error instanceof Error ? error.message : "Dokumen gagal diproses." });
    } finally {
      exporting.current = false;
      setProgress(null);
    }
  }

  const reset = () => { setSettings(INITIAL_SETTINGS); setResetCount((value) => value + 1); };
  const busy = Boolean(progress);
  const downloadDisabled = !document || loading || busy || !hasWatermark(settings);
  const FileIcon = document?.format === "pdf" ? FileText : ImageIcon;

  function exportControls(suffix: string) {
    return (
      <div className="export-controls">
        {document && document.format !== "pdf" && <div className="export-format">
          <label htmlFor={`format-${suffix}`}>Format unduhan</label>
          <Select value={format} onValueChange={(value: ImageFormat) => setFormat(value)} disabled={busy}>
            <SelectTrigger id={`format-${suffix}`}><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="png">PNG</SelectItem><SelectItem value="jpg">JPEG</SelectItem></SelectContent>
          </Select>
        </div>}
        <Button variant="primary" className="download-button" onClick={() => void download()} disabled={downloadDisabled}>
          {busy ? <LoaderCircle className="spin" size={17} /> : <Download size={17} />}
          {progress ?? "Unduh hasil"}
        </Button>
        {busy && <span className="sr-only" role="status">{progress}</span>}
        <p>{!document ? "Pilih dokumen untuk mengunduh hasil." : !hasWatermark(settings) ? "Isi teks dan atur opasitas di atas 0%." : "File asli tetap utuh."}</p>
      </div>
    );
  }

  return (
    <div className="app-grid">
      <aside className="sidebar" aria-label="Navigasi utama">
        <div className="sidebar-brand"><div className="brand-mark"><FileCheck2 size={22} strokeWidth={1.8} /></div><span>DocMark<small>Watermark Dokumen</small></span></div>
        <nav className="sidebar-nav">
          <p>RUANG KERJA</p>
          <a className="nav-button nav-current" aria-current="page" href="#editor"><Fingerprint size={18} />Editor watermark</a>
          <Guide />
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-card">
            <div className="privacy-icon"><ShieldCheck size={19} /></div>
            <strong>Privasi terjaga</strong>
            <p>Dokumen Anda diproses langsung di perangkat ini.</p>
          </div>
        </div>
      </aside>

      <header className="topbar">
        <div className="breadcrumbs"><span>Ruang kerja</span><ChevronRight size={13} /><strong>Editor watermark</strong></div>
        <div className="mobile-brand"><div className="brand-mark"><FileCheck2 size={20} /></div><span>DocMark</span></div>
        <div className="topbar-actions">
          <div className="local-status"><LockKeyhole size={13} />Mode lokal</div>
          <ThemeToggle />
          <Guide mobile />
        </div>
      </header>

      <main id="editor" className="workspace">
        <div className="workspace-inner">
          <div className="workspace-intro">
            <div><h1>Watermark dokumen</h1><p>Tambahkan watermark pada PDF dan gambar sebelum dibagikan.</p></div>
            <Dialog open={drawer} onOpenChange={setDrawer}>
              <DialogTrigger asChild><Button className="mobile-settings"><SlidersHorizontal size={17} /> Pengaturan</Button></DialogTrigger>
              <DialogContent className="settings-drawer">
                <div className="drawer-handle" />
                <div className="settings-heading">
                  <div className="settings-heading-copy"><div className="settings-icon"><SlidersHorizontal size={18} /></div><div><DialogTitle>Pengaturan</DialogTitle><DialogDescription>Sesuaikan watermark Anda</DialogDescription></div></div>
                  <div className="settings-heading-actions"><ResetSettings onReset={reset} /><DialogClose asChild><Button variant="ghost" className="icon-button" aria-label="Tutup pengaturan"><X size={18} /></Button></DialogClose></div>
                </div>
                <div className="settings-scroll"><Settings key={resetCount} settings={settings} onChange={setSettings} /></div>
                {exportControls("drawer")}
              </DialogContent>
            </Dialog>
          </div>

          <input ref={input} className="hidden" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void loadFile(file);
          }} />

          <section className="upload-zone" data-dragging={dragging} data-loaded={Boolean(document)} aria-label="Unggah dokumen"
            onDragEnter={(event) => {
              if (event.dataTransfer.types.includes("Files") && !busy) {
                dragDepth.current += 1;
                setDragging(true);
              }
            }}
            onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = busy ? "none" : "copy"; }}
            onDragLeave={() => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false); }}
            onDrop={dropFile}>
            <div className="upload-icon">{loading ? <LoaderCircle className="spin" size={22} /> : document ? <FileIcon size={23} strokeWidth={1.8} /> : <Upload size={22} strokeWidth={1.8} />}</div>
            <div className="upload-copy">
              <h2 title={document?.file.name}>{dragging ? "Lepaskan dokumen di sini" : document?.file.name ?? "Unggah dokumen"}</h2>
              {document ? <p><span className="format-tag">{displayFormat(document.format)}</span><span>{displayFileSize(document.file.size)}</span></p>
                : <><p>Seret dan lepas file di sini, atau pilih dari perangkat.</p><span className="upload-formats">PDF, JPG, JPEG, PNG <span>·</span> Maks. {MAX_FILE_MB} MB</span></>}
            </div>
            <div className="upload-actions">
              <Button id="browse-document" className="browse-button" disabled={busy || loading} onClick={() => input.current?.click()}>
                {document && <Replace size={15} />}{document ? "Ganti file" : "Pilih file"}
              </Button>
              {document && <Button variant="ghost" className="icon-button remove-button" disabled={busy} aria-label="Hapus file" title="Hapus file" onClick={removeFile}><X size={17} /></Button>}
            </div>
          </section>

          {status && <div className={`notice notice-${status.type}`} role={status.type === "error" ? "alert" : "status"}>
            {status.type === "error" ? <CircleAlert size={17} /> : <CheckCircle2 size={17} />}<span>{status.message}</span>
            <Button variant="ghost" className="icon-button" onClick={() => setStatus(null)} aria-label="Tutup pemberitahuan"><X size={15} /></Button>
          </div>}

          <Preview key={revision} document={document} settings={settings} page={page} setPage={setPage} zoom={zoom} setZoom={setZoom} loading={loading} />
          <div className="mobile-export">{exportControls("mobile")}</div>
        </div>
      </main>

      <aside className="settings-panel" aria-label="Pengaturan watermark">
        <div className="settings-heading"><SettingsHeading /><ResetSettings onReset={reset} /></div>
        <div className="settings-scroll"><Settings key={resetCount} settings={settings} onChange={setSettings} /></div>
        {exportControls("desktop")}
      </aside>
    </div>
  );
}
