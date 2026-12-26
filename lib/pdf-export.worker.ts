import {
  PDFDocument, PDFName, PDFNumber, type PDFPage, clip, concatTransformationMatrix, drawObject,
  endPath, popGraphicsState, pushGraphicsState, rectangle, setGraphicsState,
} from "pdf-lib";
import type { PdfExportRequest, PdfExportResponse } from "./pdf-export";
import { forEachWatermark, watermarkAngle, watermarkSurface } from "./watermark";

function visibleBox(page: PDFPage) {
  const media = page.getMediaBox();
  const crop = page.getCropBox();
  const x = Math.max(media.x, crop.x);
  const y = Math.max(media.y, crop.y);
  const width = Math.min(media.x + media.width, crop.x + crop.width) - x;
  const height = Math.min(media.y + media.height, crop.y + crop.height) - y;
  return width > 0 && height > 0 ? { x, y, width, height } : media;
}

async function processPdf({ input, stamp, settings }: PdfExportRequest) {
  const pdf = await PDFDocument.load(input, { updateMetadata: false });
  const image = await pdf.embedPng(stamp.png);
  const opacity = pdf.context.register(pdf.context.obj({ Type: "ExtGState", ca: settings.opacity / 100 }));
  const angle = -watermarkAngle(settings);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const pages = pdf.getPages();

  for (const [index, page] of pages.entries()) {
    const { x, y, width, height } = visibleBox(page);
    if (!(width > 0 && height > 0)) throw new Error(`Ukuran halaman ${index + 1} tidak valid.`);
    const rotation = ((page.getRotation().angle % 360) + 360) % 360;
    const swap = rotation === 90 || rotation === 270;
    const displayWidth = swap ? height : width;
    const displayHeight = swap ? width : height;
    const userUnit = page.node.lookupMaybe(PDFName.of("UserUnit"), PDFNumber)?.asNumber() || 1;
    const surface = watermarkSurface(displayWidth * userUnit, displayHeight * userUnit);
    const unit = surface.unit / userUnit;

    // Map the reader's rotated, bottom-left coordinate system to original page coordinates.
    const transform = rotation === 90 ? concatTransformationMatrix(0, 1, -1, 0, x + width, y)
      : rotation === 180 ? concatTransformationMatrix(-1, 0, 0, -1, x + width, y + height)
      : rotation === 270 ? concatTransformationMatrix(0, -1, 1, 0, x, y + height)
      : concatTransformationMatrix(1, 0, 0, 1, x, y);

    const imageName = page.node.newXObject("DocMark", image.ref);
    const stateName = page.node.newExtGState("DocMarkOpacity", opacity);
    const operators = [pushGraphicsState(), rectangle(x, y, width, height), clip(), endPath(), transform, setGraphicsState(stateName)];

    const a = cos * stamp.width * unit;
    const b = sin * stamp.width * unit;
    const c = -sin * stamp.height * unit;
    const d = cos * stamp.height * unit;
    forEachWatermark(surface, stamp, settings, (centerX, centerY) => {
      const left = centerX * unit - (a + c) / 2;
      const bottom = displayHeight - centerY * unit - (b + d) / 2;
      operators.push(pushGraphicsState(), concatTransformationMatrix(a, b, c, d, left, bottom), drawObject(imageName), popGraphicsState());
    });
    operators.push(popGraphicsState());
    // Compress each page's added operators before moving on to keep export memory bounded.
    const stream = pdf.context.flateStream(`${operators.join("\n")}\n`);
    page.node.addContentStream(pdf.context.register(stream));

    const completed = index + 1;
    if (completed === 1 || completed % 10 === 0 || completed === pages.length) {
      self.postMessage({ type: "progress", completed, total: pages.length } satisfies PdfExportResponse);
    }
  }

  return pdf.save({ updateFieldAppearances: false });
}

self.onmessage = async ({ data }: MessageEvent<PdfExportRequest>) => {
  try {
    const bytes = (await processPdf(data)).buffer as ArrayBuffer;
    self.postMessage({ type: "done", bytes } satisfies PdfExportResponse, { transfer: [bytes] });
  } catch (error) {
    let message = "PDF gagal diproses. File mungkin rusak atau terlalu kompleks untuk perangkat ini.";
    if (error instanceof Error) {
      if (error.constructor.name === "EncryptedPDFError" || /encrypted/i.test(error.message)) {
        message = "PDF terenkripsi. Buka kunci PDF terlebih dahulu sebelum menambahkan watermark.";
      } else if (error.message.startsWith("Ukuran halaman")) {
        message = error.message;
      }
    }
    self.postMessage({ type: "error", message } satisfies PdfExportResponse);
  }
};
