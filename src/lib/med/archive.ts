import { z } from "zod";
import { norm, type Exam } from "./analysis";
import type { Cell } from "./cells";

const text = z.string().max(500);
const studentId = z.string().regex(/^Estudante #[a-f0-9]{64}$/);
export const archivedGrade = z.object({ student: studentId, masked: z.literal("—"), period: text, discipline: text, kind: z.enum(["teorica", "pratica", "geral"]), grade: z.number().min(0).max(10), semester: text.optional() }).strict();
export const archivedStudent = z.object({ label: studentId, masked: z.literal("—"), period: text, attended: z.boolean(), answers: z.array(z.enum(["A", "B", "C", "D", "E"]).nullable()).max(300) }).strict();
export const examSchema = z.object({ year: z.enum(["2024", "2025", "2026"]), gabarito: z.array(z.string().max(1)).max(300), areaQuestions: z.record(text, z.array(z.number().int().min(0).max(299))), info: z.array(z.object({ correta: z.string().max(10000), comentario: z.string().max(30000), referencia: z.string().max(10000) }).strict()).max(300), students: z.array(archivedStudent).max(20000), discarded: z.array(text).max(100) }).strict();
export const documentSchema = z.object({ name: z.string().min(1).max(250), kind: z.enum(["caderno", "ementa"]), text: z.string().min(1).max(400000), year: z.enum(["2024", "2025", "2026"]).optional(), period: z.string().regex(/^(?:[1-9]|1[0-2])$/).optional() }).strict().refine((d) => d.kind === "caderno" ? Boolean(d.year) : Boolean(d.period), "Defina o ano ou período do documento.");
export const archiveInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("exam"), exam: examSchema }).strict(),
  z.object({ kind: z.literal("grades"), evaluation: z.string().trim().min(1).max(100), records: z.array(archivedGrade).min(1).max(50000) }).strict(),
  z.object({ kind: z.literal("document"), document: documentSchema }).strict(),
]);
export type ArchiveInput = z.infer<typeof archiveInput>;
export const mergeResultSchema = z.object({ added: z.number(), changed: z.number(), kept: z.number() });

export function packArchive(input: ArchiveInput) {
  if (input.kind === "exam") {
    const { students, ...meta } = input.exam;
    return { key: `exam:${meta.year}`, kind: input.kind, title: `Prova ${meta.year}`, items: { __meta: meta, ...Object.fromEntries(students.map((s) => [s.label, s])) } };
  }
  if (input.kind === "grades") return { key: `grades:${norm(input.evaluation)}`, kind: input.kind, title: `Notas · ${input.evaluation}`, items: Object.fromEntries(input.records.map((r) => [JSON.stringify([r.student, r.semester ?? r.period, norm(r.discipline), r.kind]), r])) };
  const d = input.document;
  return { key: `document:${JSON.stringify([d.kind, norm(d.name), d.year ?? "", d.period ?? ""])}`, kind: input.kind, title: `${d.kind === "caderno" ? `Questões ${d.year}` : `Ementa ${d.period}º período`} · ${d.name}`, items: { document: d } };
}

/** Stable keyed pseudonyms are calculated in the browser; raw identities never enter archive requests. */
export async function archiveIdentity(rows: Cell[][], secret: string) {
  const ids = new Set<string>();
  for (const r of rows) for (const c of r) {
    const value = String(c ?? "").trim();
    if (value) ids.add(value);
    const id = value.match(/^nome civil:\s*(\d{3,})/i)?.[1];
    if (id) ids.add(id);
  }
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const identities = new Map<string, string>();
  await Promise.all([...ids].map(async (id) => {
    const hash = await crypto.subtle.sign("HMAC", key, encoder.encode(id));
    identities.set(id, `Estudante #${Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("")}`);
  }));
  return (id: string) => {
    const label = identities.get(id.trim());
    if (!label) throw new Error("Não foi possível anonimizar a identificação do aluno.");
    return label;
  };
}

export function unpackExam(items: Record<string, unknown>): Exam {
  const meta = items['__meta'];
  if (!meta || typeof meta !== "object") throw new Error("Prova arquivada sem informações da edição.");
  return examSchema.parse({ ...meta, students: Object.entries(items).filter(([key]) => key !== "__meta").map(([, value]) => value) });
}

export function compareItems(previous: Record<string, unknown>, incoming: Record<string, unknown>) {
  let added = 0, changed = 0, kept = 0;
  for (const [key, value] of Object.entries(incoming)) {
    if (key === "__meta") continue;
    if (!(key in previous)) added++;
    else if (JSON.stringify(previous[key]) === JSON.stringify(value)) kept++;
    else changed++;
  }
  return { added, changed, kept, items: { ...previous, ...incoming } };
}