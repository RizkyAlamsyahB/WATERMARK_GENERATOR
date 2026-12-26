import { makeStamp, encodeCanvas } from "./watermark-canvas";
import type { Size, WatermarkSettings } from "./watermark";

export interface PdfExportRequest {
  input: ArrayBuffer;
  stamp: Size & { png: ArrayBuffer };
  settings: WatermarkSettings;
}

export type PdfExportResponse =
  | { type: "progress"; completed: number; total: number }
  | { type: "done"; bytes: ArrayBuffer }
  | { type: "error"; message: string };

export async function exportPdf(
  file: File,
  settings: WatermarkSettings,
  onProgress: (completed: number, total: number) => void,
) {
  const stamp = makeStamp(settings);
  if (!stamp) throw new Error("Isi teks watermark dan atur opasitas di atas 0%.");
  let png: ArrayBuffer;
  try {
    const blob = await encodeCanvas(stamp.canvas, "image/png");
    png = await blob.arrayBuffer();
  } finally {
    stamp.canvas.width = 0;
  }
  const input = await file.arrayBuffer();
  const worker = new Worker(new URL("./pdf-export.worker.ts", import.meta.url), { type: "module" });

  try {
    return await new Promise<Blob>((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<PdfExportResponse>) => {
        if (data.type === "done") resolve(new Blob([data.bytes], { type: "application/pdf" }));
        if (data.type === "error") reject(new Error(data.message));
        if (data.type === "progress") onProgress(data.completed, data.total);
      };
      worker.onerror = () => reject(new Error("Pemrosesan PDF gagal dijalankan. Coba muat ulang halaman."));
      worker.onmessageerror = () => reject(new Error("Hasil PDF tidak dapat dibaca browser."));
      const request: PdfExportRequest = { input, stamp: { width: stamp.width, height: stamp.height, png }, settings };
      worker.postMessage(request, [input, png]);
    });
  } finally {
    worker.terminate();
  }
}
