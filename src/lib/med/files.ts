export async function readText(file: File, encoding = "utf-8") {
  const buf = await file.arrayBuffer();
  return new TextDecoder(encoding).decode(buf);
}
export async function readPdf(file: File) {
  const pdfjs = await import("pdfjs-dist");
  const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const c = await page.getTextContent();
    let line = "", out = "";
    let lastY: number | null = null;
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
  if (file.name.toLowerCase().endsWith(".pdf")) return readPdf(file);
  const utf = await readText(file);
  return utf.includes("\uFFFD") ? readText(file, "latin1") : utf;
}
