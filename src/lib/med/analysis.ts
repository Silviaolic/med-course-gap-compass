export type Student = { label: string; masked: string; period: string; attended: boolean; answers: (string | null)[] };
export type QuestionInfo = { correta: string; comentario: string; referencia: string };
export type Exam = {
  year: string;
  gabarito: string[];
  areaQuestions: Record<string, number[]>; // 0-based indices
  info: QuestionInfo[];
  students: Student[];
  discarded: string[]; // names of sensitive columns dropped
};
export type TextDoc = { name: string; kind: "caderno" | "ementa"; text: string; year?: string; period?: string };
export type QuestionStat = {
  index: number; number: number; area: string; gabarito: string; answered: number; errors: number;
  errorRate: number; discrimination: number; distribution: Record<string, number>;
  topDistractor: string | null; topDistractorCount: number;
};
import type { Cell } from "./cells";
type Rows = Cell[][];

export const norm = (s: unknown) =>
  String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[:]/g, "").trim();

export const AREAS = ["Área Básica", "Clínica Médica", "Pediatria", "Cirurgia", "Ginecologia e Obstetrícia", "Saúde Coletiva", "MFC"];
const SENSITIVE = /(cpf|e-?mail|telefone|celular|fone|whats|^nome|nome completo|rg$|endereco|nascimento)/;
const QCOL = /^(?:r|q|questao\s*)?0*(\d{1,3})$/;

function canonArea(h: string): string | null {
  const n = norm(h);
  for (const a of AREAS) if (norm(a) === n) return a;
  if (n.includes("basica")) return "Área Básica";
  if (n.includes("clinica")) return "Clínica Médica";
  if (n.includes("pediatr")) return "Pediatria";
  if (n.includes("cirurg")) return "Cirurgia";
  if (n.includes("ginec") || n.includes("obstet")) return "Ginecologia e Obstetrícia";
  if (n.includes("coletiva") || n.includes("publica")) return "Saúde Coletiva";
  if (n === "mfc" || n.includes("familia")) return "MFC";
  return null;
}

const letter = (v: Cell): string | null => {
  const s = String(v ?? "").trim().toUpperCase();
  const m = s.match(/^([A-E])(?:\)|$|\s)/);
  return m ? m[1]! : null;
};

/** Parse the "dados-prova" sheet. Sensitive columns are dropped here and never leave this function. */
export function parseProva(rows: Rows, year: string, identify?: (id: string) => string) {
  const hIdx = rows.findIndex((r) => r.filter((c) => QCOL.test(norm(c))).length >= 3);
  if (hIdx < 0) throw new Error("Não encontrei as colunas de questões (Q1, r1:, 1…) na planilha de respostas.");
  const header = rows[hIdx]!.map((c) => String(c ?? "").trim());
  const qCols: { col: number; n: number }[] = [];
  const areaCols: { col: number; area: string }[] = [];
  const discarded: string[] = [];
  let idCol = -1, periodCol = -1, attCol = -1;
  header.forEach((h, col) => {
    const n = norm(h);
    const q = n.match(QCOL);
    if (q) { qCols.push({ col, n: Number(q[1]) }); return; }
    if (SENSITIVE.test(n)) { discarded.push(h); return; }
    if (idCol < 0 && /(inscri|matric|^ra$|^id$)/.test(n)) idCol = col;
    else if (periodCol < 0 && /(periodo|turma|semestre)/.test(n)) periodCol = col;
    else if (attCol < 0 && /(compareceu|presen)/.test(n)) attCol = col;
    else { const a = canonArea(h); if (a) areaCols.push({ col, area: a }); }
  });
  qCols.sort((a, b) => a.n - b.n);
  // embedded answer key row (e.g. "GABARITO" above the header)
  let embedded: string[] | null = null;
  for (const r of rows.slice(0, hIdx + 1))
    if (r.some((c) => norm(c) === "gabarito")) embedded = qCols.map(({ col }) => letter(r[col]) ?? "");
  const students: Student[] = [];
  const areaTotals: number[][] = [];
  for (const r of rows.slice(hIdx + 1)) {
    if (!r.some((c) => c != null && String(c).trim() !== "")) continue;
    const answers = qCols.map(({ col }) => letter(r[col]));
    const att = attCol >= 0 ? !/^(nao|n|false|0|ausente)$/.test(norm(r[attCol])) : answers.some(Boolean);
    const raw = idCol >= 0 ? String(r[idCol] ?? "").trim() : "";
    if (identify && !raw) throw new Error("O arquivo permanente exige matrícula em todas as linhas de alunos.");
    students.push({
      label: identify ? identify(raw) : `Estudante #${String(students.length + 1).padStart(3, "0")}`,
      masked: identify ? "—" : raw ? `•••${raw.slice(-3)}` : "—",
      period: periodCol >= 0 ? String(r[periodCol] ?? "—").trim() || "—" : "—",
      attended: att, answers,
    });
    areaTotals.push(areaCols.map(({ col }) => Number(r[col]) || 0));
  }
  return { year, students, embedded, areaCols: areaCols.map((a) => a.area), areaTotals, discarded, nQuestions: qCols.length };
}

/** Parse the gabarito sheet: Questão | Correta ("A) texto") | Gabarito (comentário) | Referência | [Área] */
export function parseGabarito(rows: Rows) {
  const hIdx = rows.findIndex((r) => r.some((c) => /^quest/.test(norm(c))) && r.some((c) => /(correta|gabarito|resposta)/.test(norm(c))));
  if (hIdx < 0) throw new Error("Gabarito sem cabeçalho 'Questão' / 'Correta'.");
  const h = rows[hIdx]!.map(norm);
  const find = (re: RegExp) => h.findIndex((x) => re.test(x));
  const qC = find(/^quest/), cC = find(/(correta|resposta)/) >= 0 ? find(/(correta|resposta)/) : find(/gabarito/);
  const comC = h.findIndex((x, i) => i !== cC && /(gabarito|coment|justific)/.test(x));
  const refC = find(/refer/), aC = find(/(area|tema|especialidade)/);
  const out: { n: number; letter: string; info: QuestionInfo; area: string | null }[] = [];
  for (const r of rows.slice(hIdx + 1)) {
    const n = Number(String(r[qC] ?? "").replace(/\D/g, ""));
    const l = letter(r[cC]);
    if (!n || !l) continue;
    out.push({ n, letter: l, area: aC >= 0 ? canonArea(String(r[aC] ?? "")) ?? (String(r[aC] ?? "").trim() || null) : null,
      info: { correta: String(r[cC] ?? "").trim(), comentario: comC >= 0 ? String(r[comC] ?? "").trim() : "", referencia: refC >= 0 ? String(r[refC] ?? "").trim() : "" } });
  }
  if (!out.length) throw new Error("Nenhuma resposta encontrada no gabarito.");
  return out;
}

/** Infer question→area by matching contiguous blocks with each student's per-area totals. */
export function inferAreas(gab: string[], students: Student[], areaNames: string[], totals: number[][]) {
  const k = areaNames.length;
  if (!k || gab.length % k !== 0) return null;
  const size = gab.length / k;
  const att = students.map((s, i) => ({ s, t: totals[i]! })).filter((x) => x.s.attended).slice(0, 200);
  const result: Record<string, number[]> = {};
  const used = new Set<number>();
  for (let b = 0; b < k; b++) {
    let best = -1, bestErr = Infinity;
    for (let a = 0; a < k; a++) {
      if (used.has(a)) continue;
      let err = 0;
      for (const { s, t } of att) {
        let c = 0;
        for (let i = b * size; i < (b + 1) * size; i++) if (s.answers[i] === gab[i]) c++;
        err += Math.abs(c - (t[a] ?? 0));
      }
      if (err < bestErr) { bestErr = err; best = a; }
    }
    used.add(best);
    result[areaNames[best]!] = Array.from({ length: size }, (_, i) => b * size + i);
  }
  return result;
}

export function buildExam(prova: ReturnType<typeof parseProva>, gabRows: ReturnType<typeof parseGabarito> | null): Exam {
  const n = prova.nQuestions;
  const gabarito = Array.from({ length: n }, (_, i) => gabRows?.find((g) => g.n === i + 1)?.letter ?? prova.embedded?.[i] ?? "");
  if (gabarito.every((g) => !g)) throw new Error("Sem gabarito: envie a planilha de gabarito.");
  const info = Array.from({ length: n }, (_, i) => gabRows?.find((g) => g.n === i + 1)?.info ?? { correta: gabarito[i]!, comentario: "", referencia: "" });
  let areaQuestions: Record<string, number[]> = {};
  if (gabRows?.some((g) => g.area)) {
    for (const g of gabRows) if (g.area) (areaQuestions[g.area] ??= []).push(g.n - 1);
  } else {
    const realAreas = prova.areaCols.filter((a) => a);
    areaQuestions = inferAreas(gabarito, prova.students, realAreas, prova.areaTotals) ?? {};
  }
  return { year: prova.year, gabarito, areaQuestions, info, students: prova.students, discarded: prova.discarded };
}

export function areaOf(exam: Exam, index: number) {
  for (const [a, idx] of Object.entries(exam.areaQuestions)) if (idx.includes(index)) return a;
  return "Sem área";
}
export function periods(exams: Exam[]) {
  return [...new Set(exams.flatMap((e) => e.students.map((s) => s.period)))].sort((a, b) => a.localeCompare(b, "pt", { numeric: true }));
}
export function filterStudents(exam: Exam, period: string) {
  return exam.students.filter((s) => s.attended && (period === "all" || s.period === period));
}
export function score(exam: Exam, s: Student, idx?: number[]) {
  const ids = idx ?? exam.gabarito.map((_, i) => i);
  let c = 0; for (const i of ids) if (s.answers[i] === exam.gabarito[i]) c++;
  return { correct: c, total: ids.length };
}

export function questionStats(exam: Exam, students: Student[]): QuestionStat[] {
  const ranked = [...students].sort((a, b) => score(exam, b).correct - score(exam, a).correct);
  const g = Math.max(1, Math.round(ranked.length * 0.27));
  const upper = ranked.slice(0, g), lower = ranked.slice(-g);
  return exam.gabarito.map((gab, i) => {
    const distribution: Record<string, number> = {};
    let errors = 0;
    for (const s of students) {
      const a = s.answers[i] ?? null;
      distribution[a ?? "Branco"] = (distribution[a ?? "Branco"] ?? 0) + 1;
      if (a !== gab) errors++;
    }
    let topDistractor: string | null = null, topDistractorCount = 0;
    for (const [k, v] of Object.entries(distribution))
      if (k !== gab && k !== "Branco" && v > topDistractorCount) { topDistractor = k; topDistractorCount = v; }
    const p = (l: Student[]) => (l.length ? l.filter((s) => s.answers[i] === gab).length / l.length : 0);
    return {
      index: i, number: i + 1, area: areaOf(exam, i), gabarito: gab, answered: students.length, errors,
      errorRate: students.length ? errors / students.length : 0,
      discrimination: ranked.length >= 4 ? p(upper) - p(lower) : 0,
      distribution, topDistractor, topDistractorCount,
    };
  });
}

export function summary(exam: Exam, period: string) {
  const enrolled = exam.students.filter((s) => period === "all" || s.period === period);
  const present = enrolled.filter((s) => s.attended);
  const mean = present.length ? present.reduce((a, s) => a + score(exam, s).correct, 0) / present.length : 0;
  return { enrolled: enrolled.length, present: present.length, mean, pct: exam.gabarito.length ? mean / exam.gabarito.length : 0 };
}
export function areaPerformance(exam: Exam, students: Student[]) {
  return Object.entries(exam.areaQuestions).map(([area, idx]) => {
    let c = 0, t = 0;
    for (const s of students) { const r = score(exam, s, idx); c += r.correct; t += r.total; }
    return { area, pct: t ? c / t : 0 };
  });
}
export function periodPerformance(exam: Exam, index: number) {
  return periods([exam]).map((p) => {
    const ss = filterStudents(exam, p);
    return { period: p, n: ss.length, pct: ss.length ? ss.filter((s) => s.answers[index] === exam.gabarito[index]).length / ss.length : 0 };
  }).filter((r) => r.n > 0);
}

/** Per-period view of what each period is missing the most. */
export type PeriodWeakness = {
  period: string; present: number; pct: number;
  worstArea: { area: string; pct: number } | null;
  worst: QuestionStat[];
};
export function periodWeakness(exam: Exam): PeriodWeakness[] {
  return periods([exam]).flatMap((p) => {
    const ss = filterStudents(exam, p);
    if (!ss.length) return [];
    const stats = questionStats(exam, ss).sort((a, b) => b.errorRate - a.errorRate);
    const areas = areaPerformance(exam, ss).sort((a, b) => a.pct - b.pct);
    const mean = ss.reduce((a, s) => a + score(exam, s).correct, 0) / ss.length;
    return [{
      period: p,
      present: ss.length,
      pct: exam.gabarito.length ? mean / exam.gabarito.length : 0,
      worstArea: areas[0] ?? null,
      worst: stats.slice(0, 3),
    }];
  });
}

/** Which period misses this question the most, among all present students of the edition. */
export function worstPeriodForQuestion(exam: Exam, index: number) {
  let best: { period: string; errorRate: number } | null = null;
  for (const p of periods([exam])) {
    const ss = filterStudents(exam, p);
    if (!ss.length) continue;
    const errorRate = ss.filter((s) => s.answers[index] !== exam.gabarito[index]).length / ss.length;
    if (!best || errorRate > best.errorRate) best = { period: p, errorRate };
  }
  return best;
}

export function extractQuestion(text: string, n: number): string | null {
  const re = new RegExp(`(?:^|\\n)\\s*(?:QUEST[ÃA]O|Quest[ãa]o)\\s*0*${n}\\b([\\s\\S]*?)(?=\\n\\s*(?:QUEST[ÃA]O|Quest[ãa]o)\\s*0*\\d+\\b|$)`);
  const m = text.match(re);
  if (m) return m[1]!.trim().slice(0, 6000);
  const m2 = text.match(new RegExp(`(?:^|\\n)\\s*0*${n}[.)]\\s([\\s\\S]*?)(?=\\n\\s*0*${n + 1}[.)]\\s|$)`));
  return m2 ? m2[1]!.trim().slice(0, 6000) : null;
}
