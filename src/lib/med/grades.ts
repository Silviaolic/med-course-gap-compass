import type { Cell } from "./cells";
import { norm } from "./analysis";

export type GradeKind = "teorica" | "pratica" | "geral";
export type GradeRecord = { student: string; masked: string; period: string; discipline: string; kind: GradeKind; grade: number; semester?: string };
export type GradeSet = { records: GradeRecord[]; discarded: string[]; fileName: string };

export const KIND_LABEL: Record<GradeKind, string> = { teorica: "Teórica", pratica: "Prática", geral: "Geral" };
const SENSITIVE = /(cpf|e-?mail|telefone|celular|fone|whats|rg$|endereco|nascimento)/;
const NAME = /^(nome|aluno|estudante|discente)( completo)?$/;

const toGrade = (v: Cell): number | null => {
  if (v == null || String(v).trim() === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", ".").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : null;
};
const kindOf = (s: string): GradeKind => (/prat/.test(s) ? "pratica" : /teor/.test(s) ? "teorica" : "geral");

/**
 * Parses a grades sheet in the browser. Accepts:
 * - long format: Matrícula | Período | Disciplina | Tipo (Teórica/Prática) | Nota
 * - wide format: Matrícula | Período | Disciplina | Nota Teórica | Nota Prática
 * Names, CPF, e-mail and phone are dropped; students become "Estudante #001".
 */
export function parseGrades(rows: Cell[][], fileName = "", identify?: (id: string) => string): GradeSet {
  if (rows.some((r) => r.some((c) => /^nome civil:/i.test(String(c ?? "").trim())))) return parseCurriculumReport(rows, fileName, identify);
  const hIdx = rows.findIndex((r) => r.some((c) => /(disciplin|materia|componente|modulo|unidade curricular)/.test(norm(c))));
  if (hIdx < 0) throw new Error("Não encontrei a coluna 'Disciplina' na planilha de notas.");
  const header = rows[hIdx]!.map((c) => String(c ?? "").trim());
  const discarded: string[] = [];
  let idCol = -1, nameCol = -1, periodCol = -1, discCol = -1, typeCol = -1, gradeCol = -1;
  const kindCols: { col: number; kind: GradeKind }[] = [];
  header.forEach((h, col) => {
    const n = norm(h);
    if (!n) return;
    if (SENSITIVE.test(n)) { discarded.push(h); return; }
    if (NAME.test(n) || /^nome/.test(n)) { discarded.push(h); if (nameCol < 0) nameCol = col; return; }
    if (idCol < 0 && /(matric|inscri|^ra$|^id|codigo)/.test(n)) idCol = col;
    else if (periodCol < 0 && /(periodo|semestre|turma)/.test(n)) periodCol = col;
    else if (discCol < 0 && /(disciplin|materia|componente|modulo|unidade curricular)/.test(n)) discCol = col;
    else if (typeCol < 0 && /(tipo|modalidade|avaliacao|natureza)/.test(n)) typeCol = col;
    else if (/(prat|teor)/.test(n)) kindCols.push({ col, kind: kindOf(n) });
    else if (gradeCol < 0 && /(nota|media|resultado|valor)/.test(n)) gradeCol = col;
  });
  if (!kindCols.length && gradeCol < 0) throw new Error("Não encontrei colunas de nota (Nota, Nota Teórica, Nota Prática).");
  if (idCol < 0 && nameCol < 0) throw new Error("A planilha precisa de uma coluna de matrícula (ou nome) para separar os alunos.");

  const ids = new Map<string, { label: string; masked: string }>();
  const raw: GradeRecord[] = [];
  for (const r of rows.slice(hIdx + 1)) {
    const discipline = String(r[discCol] ?? "").trim();
    const key = String((idCol >= 0 ? r[idCol] : r[nameCol]) ?? "").trim();
    if (!discipline || !key) continue;
    if (!ids.has(key)) ids.set(key, {
      label: identify ? identify(key) : `Estudante #${String(ids.size + 1).padStart(3, "0")}`,
      masked: !identify && idCol >= 0 ? `•••${key.slice(-3)}` : "—",
    });
    const who = ids.get(key)!;
    const period = periodCol >= 0 ? String(r[periodCol] ?? "").replace(/\D+$/g, "").replace(/[ºo°]/g, "").trim() || "—" : "—";
    const base = { student: who.label, masked: who.masked, period, discipline };
    if (kindCols.length) {
      for (const { col, kind } of kindCols) { const g = toGrade(r[col]); if (g != null) raw.push({ ...base, kind, grade: g }); }
    }
    if (gradeCol >= 0) {
      const g = toGrade(r[gradeCol]);
      if (g != null) raw.push({ ...base, kind: typeCol >= 0 ? kindOf(norm(r[typeCol])) : "geral", grade: g });
    }
  }
  if (!raw.length) throw new Error("Nenhuma nota encontrada na planilha.");
  const max = Math.max(...raw.map((x) => x.grade));
  const scale = max > 10 ? 10 / (max <= 100 ? 100 : max) : 1;
  const records = raw.map((x) => ({ ...x, grade: +(x.grade * scale).toFixed(2) }));
  return { records, discarded, fileName };
}

const PRACTICAL = /(pratic|treinamento de habilidades|campo$|internato|estagio|ambulatori|plantao)/;
/** Theory/practice is inferred from the discipline name (the report has no type column). */
export const kindFromDiscipline = (name: string): GradeKind => (PRACTICAL.test(norm(name)) ? "pratica" : "teorica");

/**
 * DATAPUC "Definição de Currículo" export (.ods/.xlsx): one row per student × discipline,
 * student in "Nome Civil: <matrícula> - <nome>" (name dropped), values after the "Optativa" header:
 * +2 Ano/Sem, +4 Disciplina, +6 Nota (0–100). Period = order of the student's own semesters.
 * Rows with "Dispensada"/"Aprovado" or no grade are skipped.
 */
function parseCurriculumReport(rows: Cell[][], fileName: string, identify?: (id: string) => string): GradeSet {
  const byStudent = new Map<string, { sem: string; discipline: string; grade: number }[]>();
  for (const r of rows) {
    const cells = r.map((c) => String(c ?? "").trim());
    const who = cells.find((c) => /^nome civil:/i.test(c));
    const opt = cells.findIndex((c) => norm(c) === "optativa");
    if (!who || opt < 0) continue;
    const id = who.match(/(\d{3,})/)?.[1];
    const sem = cells[opt + 2] ?? "", discipline = cells[opt + 4] ?? "";
    const grade = toGrade(/^\d+([.,]\d+)?$/.test(cells[opt + 6] ?? "") ? r[opt + 6]! : null);
    if (!id || !discipline || grade == null || !/^\d{4}\/\d$/.test(sem)) continue;
    (byStudent.get(id) ?? byStudent.set(id, []).get(id)!).push({ sem, discipline, grade });
  }
  if (!byStudent.size) throw new Error("Relatório de currículo sem notas numéricas.");
  const raw: GradeRecord[] = [];
  [...byStudent].forEach(([id, list], i) => {
    const sems = [...new Set(list.map((x) => x.sem))].sort();
    for (const x of list) raw.push({
      student: identify ? identify(id) : `Estudante #${String(i + 1).padStart(3, "0")}`, masked: identify ? "—" : `•••${id.slice(-3)}`,
      ...(identify ? { semester: x.sem } : {}),
      period: String(Math.min(sems.indexOf(x.sem) + 1, 12)), discipline: x.discipline,
      kind: kindFromDiscipline(x.discipline), grade: x.grade > 10 ? +(x.grade / 10).toFixed(2) : x.grade,
    });
  });
  return { records: raw, discarded: ["Nome Civil", "Nome Social"], fileName };
}

export type Agg = { key: string; mean: number; teorica: number | null; pratica: number | null; students: number; belowPass: number; n: number };

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Groups grades by a key. belowPass = share of student averages under the pass mark. */
export function aggregate(records: GradeRecord[], keyOf: (r: GradeRecord) => string, passMark: number): Agg[] {
  const groups = new Map<string, GradeRecord[]>();
  for (const r of records) { const k = keyOf(r); (groups.get(k) ?? groups.set(k, []).get(k)!).push(r); }
  return [...groups].map(([key, rs]) => {
    const perStudent = new Map<string, number[]>();
    for (const r of rs) (perStudent.get(r.student) ?? perStudent.set(r.student, []).get(r.student)!).push(r.grade);
    const studentMeans = [...perStudent.values()].map((g) => mean(g)!);
    return {
      key,
      mean: mean(rs.map((r) => r.grade))!,
      teorica: mean(rs.filter((r) => r.kind === "teorica").map((r) => r.grade)),
      pratica: mean(rs.filter((r) => r.kind === "pratica").map((r) => r.grade)),
      students: perStudent.size,
      belowPass: studentMeans.filter((m) => m < passMark).length / Math.max(studentMeans.length, 1),
      n: rs.length,
    };
  });
}

export type Status = "boa" | "atencao" | "ruim";
/** boa ≥ pass mark; atenção up to 1 point below; ruim beneath that. */
export function statusOf(value: number, passMark: number): Status {
  return value >= passMark ? "boa" : value >= passMark - 1 ? "atencao" : "ruim";
}
export const STATUS_LABEL: Record<Status, string> = { boa: "Boa", atencao: "Atenção", ruim: "Ruim" };
