import { forEachWatermark, hasWatermark, watermarkAngle, watermarkSurface, type Size, type WatermarkSettings } from "./watermark";

const fontStacks = {
  sans: 'Arial, sans-serif',
  serif: 'Georgia, serif',
  mono: '"Courier New", monospace',
};

export interface CanvasStamp extends Size {
  canvas: HTMLCanvasElement;
}

export function canvasContext(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Browser tidak dapat menyiapkan kanvas. Coba muat ulang halaman.");
  return context;
}

export function makeStamp(settings: WatermarkSettings, density = 3): CanvasStamp | null {
  if (!hasWatermark(settings)) return null;

  const canvas = document.createElement("canvas");
  const context = canvasContext(canvas);
  const primary = settings.text.trim();
  const secondary = settings.secondary.trim();
  const lines = [
    { text: primary, size: settings.fontSize },
    { text: secondary, size: primary ? Math.max(7, settings.fontSize * 0.59) : settings.fontSize },
  ].filter(({ text }) => text);

  const measured = lines.map(({ text, size }) => {
    const font = `${settings.fontWeight} ${size}px ${fontStacks[settings.fontFamily]}`;
    context.font = font;
    context.textAlign = "left";
    const metrics = context.measureText(text);
    const left = Math.max(0, metrics.actualBoundingBoxLeft);
    const right = Math.max(metrics.width, metrics.actualBoundingBoxRight);
    const ascent = Math.max(size * 0.75, metrics.actualBoundingBoxAscent);
    const descent = Math.max(size * 0.18, metrics.actualBoundingBoxDescent);
    return { text, font, width: left + right, left, ascent, descent };
  });

  const gap = settings.fontSize * 0.16;
  const width = Math.ceil(Math.max(...measured.map((line) => line.width)) + 4);
  const height = Math.ceil(measured.reduce((sum, line) => sum + line.ascent + line.descent, 4) + gap * (lines.length - 1));
  const scale = Math.min(density, 8192 / width, Math.sqrt(4_000_000 / (width * height)));
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  context.scale(canvas.width / width, canvas.height / height);
  context.fillStyle = settings.color;
  context.textAlign = "left";
  context.textBaseline = "alphabetic";

  let top = 2;
  for (const line of measured) {
    context.font = line.font;
    context.fillText(line.text, (width - line.width) / 2 + line.left, top + line.ascent);
    top += line.ascent + line.descent + gap;
  }

  return { canvas, width, height };
}

export function paintWatermark(
  context: CanvasRenderingContext2D,
  page: Size,
  settings: WatermarkSettings,
  output: Size = page,
) {
  const surface = watermarkSurface(page.width, page.height);
  const scaleX = output.width / surface.width;
  const scaleY = output.height / surface.height;
  const stamp = makeStamp(settings, Math.max(1, Math.min(4, Math.max(scaleX, scaleY))));
  if (!stamp) return;

  context.save();
  context.scale(scaleX, scaleY);
  context.globalAlpha = settings.opacity / 100;
  const angle = watermarkAngle(settings);
  forEachWatermark(surface, stamp, settings, (x, y) => {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.drawImage(stamp.canvas, -stamp.width / 2, -stamp.height / 2, stamp.width, stamp.height);
    context.restore();
  });
  context.restore();
  stamp.canvas.width = 0;
}

export function encodeCanvas(canvas: HTMLCanvasElement, type: "image/png" | "image/jpeg") {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob && blob.type === type) resolve(blob);
      else reject(new Error("Gambar tidak dapat diekspor. Coba dokumen dengan resolusi lebih kecil."));
    }, type, 0.94);
  });
}
