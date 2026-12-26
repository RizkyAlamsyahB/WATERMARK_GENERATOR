import { cp, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const source = dirname(require.resolve("pdfjs-dist/package.json"));
const target = fileURLToPath(new URL("../public/pdfjs/", import.meta.url));

await mkdir(target, { recursive: true });
await Promise.all([
  cp(join(source, "legacy/build/pdf.worker.min.mjs"), join(target, "pdf.worker.min.mjs")),
  ...["cmaps", "standard_fonts", "wasm", "iccs"].map((folder) =>
    cp(join(source, folder), join(target, folder), { recursive: true }),
  ),
]);
