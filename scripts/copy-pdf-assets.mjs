import { cp, mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

const source = resolve("node_modules/pdfjs-dist");
const { version } = JSON.parse(await readFile(resolve(source, "package.json"), "utf8"));
const destination = resolve("public/pdfjs", version);
await mkdir(destination, { recursive: true });
await cp(resolve(source, "legacy/build/pdf.worker.min.mjs"), resolve(destination, "pdf.worker.min.mjs"));
for (const folder of ["cmaps", "standard_fonts", "wasm"]) {
  await cp(resolve(source, folder), resolve(destination, folder), { recursive: true });
}
await cp(resolve(source, "LICENSE"), resolve(destination, "LICENSE"));
