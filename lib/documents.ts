import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import { canvasContext, encodeCanvas, paintWatermark } from "./watermark-canvas";
import type { Size, WatermarkSettings } from "./watermark";

export const MAX_FILE_MB = 100;
export const MAX_IMAGE_PIXELS = 40_000_000;
const MAX_IMAGE_SIDE = 16_384;

export type ImageFormat = "png" | "jpg";
type Format = "pdf" | ImageFormat;

export interface PdfDocument {
  format: "pdf";
  file: File;
  pdf: PDFDocumentProxy;
  dispose: () => void;
}

export interface ImageDocument extends Size {
  format: ImageFormat;
  file: File;
  image: HTMLImageElement;
  url: string;
  dispose: () => void;
}

export type LocalDocument = PdfDocument | ImageDocument;

export const displayFormat = (format: Format) => format === "jpg" ? "JPEG" : format.toUpperCase();

export function displayFileSize(size: number) {
  if (size < 1024) return `${size} B`;
  const divisor = size < 1024 ** 2 ? 1024 : 1024 ** 2;
  return `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(size / divisor)} ${divisor === 1024 ? "KB" : "MB"}`;
}

async function validateFile(file: File): Promise<Format> {
  if (!file.size) throw new Error("File kosong. Pilih dokumen yang berisi data.");
  if (file.size > MAX_FILE_MB * 1024 ** 2) throw new Error(`Ukuran file melebihi ${MAX_FILE_MB} MB. Pilih file yang lebih kecil.`);

  const extension = file.name.split(".").pop()?.toLowerCase();
  const supported = ["pdf", "png", "jpg", "jpeg"];
  if (!extension || !supported.includes(extension)) throw new Error("Gunakan file PDF, JPG, JPEG, atau PNG.");

  const header = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const pdf = new TextDecoder().decode(header).includes("%PDF-");
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => header[index] === byte);
  const jpg = header[0] === 255 && header[1] === 216 && header[2] === 255;
  const format = extension === "jpeg" ? "jpg" : extension as Format;
  if (!{ pdf, png, jpg }[format]) throw new Error("Isi file tidak cocok dengan ekstensinya. Pilih file asli dengan format yang sesuai.");
  return format;
}

export async function openDocument(file: File, signal: AbortSignal): Promise<LocalDocument> {
  const format = await validateFile(file);
  signal.throwIfAborted();

  if (format === "pdf") {
    let task: PDFDocumentLoadingTask | undefined;
    let requiresPassword = false;
    const dispose = () => { void task?.destroy().catch(() => undefined); };
    signal.addEventListener("abort", dispose, { once: true });

    try {
      const [{ getDocument, GlobalWorkerOptions }, data] = await Promise.all([
        import("pdfjs-dist/legacy/build/pdf.mjs"),
        file.arrayBuffer(),
      ]);
      signal.throwIfAborted();
      const assets = new URL("/pdfjs/", window.location.href);
      GlobalWorkerOptions.workerSrc = new URL("pdf.worker.min.mjs", assets).href;
      task = getDocument({
        data,
        cMapUrl: new URL("cmaps/", assets).href,
        cMapPacked: true,
        standardFontDataUrl: new URL("standard_fonts/", assets).href,
        wasmUrl: new URL("wasm/", assets).href,
        iccUrl: new URL("iccs/", assets).href,
      });
      task.onPassword = () => { requiresPassword = true; dispose(); };
      const pdf = await task.promise;
      signal.throwIfAborted();
      if (!pdf.numPages) throw new Error("PDF tidak berisi halaman.");
      return { format, file, pdf, dispose };
    } catch (error) {
      dispose();
      signal.throwIfAborted();
      if (requiresPassword || (error instanceof Error && error.name === "PasswordException")) {
        throw new Error("PDF dilindungi kata sandi. Buka kunci PDF terlebih dahulu, lalu pilih ulang file.");
      }
      throw new Error("PDF tidak dapat dibuka. File mungkin rusak atau tidak didukung browser ini.");
    } finally {
      signal.removeEventListener("abort", dispose);
    }
  }

  const image = new Image();
  const url = URL.createObjectURL(file);
  const dispose = () => URL.revokeObjectURL(url);
  signal.addEventListener("abort", dispose, { once: true });
  try {
    image.src = url;
    await image.decode();
    signal.throwIfAborted();
  } catch {
    dispose();
    signal.throwIfAborted();
    throw new Error("Gambar tidak dapat dibuka. Periksa apakah file JPG atau PNG masih bisa dibaca.");
  } finally {
    signal.removeEventListener("abort", dispose);
  }
  const { naturalWidth: width, naturalHeight: height } = image;
  if (!width || !height || width * height > MAX_IMAGE_PIXELS || Math.max(width, height) > MAX_IMAGE_SIDE) {
    dispose();
    throw new Error("Resolusi gambar melebihi 40 megapiksel atau 16.384 piksel per sisi. Pilih gambar yang lebih kecil.");
  }
  return { format, file, image, url, width, height, dispose };
}

export async function exportImage(document: ImageDocument, settings: WatermarkSettings, format: ImageFormat) {
  if (window.document.visibilityState === "visible") {
    await new Promise<void>((resolve) => requestAnimationFrame(() => window.setTimeout(resolve, 0)));
  }
  const canvas = window.document.createElement("canvas");
  canvas.width = document.width;
  canvas.height = document.height;
  try {
    const context = canvasContext(canvas);
    if (format === "jpg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(document.image, 0, 0);
    paintWatermark(context, document, settings);
    return await encodeCanvas(canvas, format === "png" ? "image/png" : "image/jpeg");
  } finally {
    canvas.width = 0;
  }
}

export function downloadDocument(blob: Blob, filename: string, format: Format) {
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  const base = filename.replace(/\.[^.]+$/, "") || "dokumen";
  link.href = url;
  link.download = `${base}-watermarked.${format}`;
  window.document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
