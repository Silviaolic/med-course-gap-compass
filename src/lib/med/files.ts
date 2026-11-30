import type { Cell } from "./cells";
export async function decodeText(file: File) {
  const buf = await file.arrayBuffer();
  const utf = new TextDecoder("utf-8").decode(buf);
  return utf.includes("\uFFFD") ? new TextDecoder("latin1").decode(buf) : utf;
}
/** Reads xlsx/xls/csv entirely in the browser into a matrix of cells. */
export async function readSheet(file: File): Promise<Cell[][]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv") || name.endsWith(".txt")) {
    const Papa = (await import("papaparse")).default;
    const text = await decodeText(file);
    return Papa.parse<Cell[]>(text, { delimiter: "", skipEmptyLines: true }).data;
  }
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]!]!;
  return XLSX.utils.sheet_to_json<Cell[]>(ws, { header: 1, defval: null, raw: true });
}
export async function readPdf(file: File) {
  const pdfjs = await import("pdfjs-dist");
  const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    let line = "", out = "", lastY: number | null = null;
    for (const it of c.items as { str: string; transform: number[] }[]) {
      const y = it.transform[5] ?? 0;
      if (lastY !== null && Math.abs(y - lastY) > 2) { out += line + "\n"; line = ""; }
      line += it.str; lastY = y;
    }
    pages.push(out + line);
  }
  return pages.join("\n");
}
export async function readDocText(file: File) {
  return file.name.toLowerCase().endsWith(".pdf") ? readPdf(file) : decodeText(file);
}
