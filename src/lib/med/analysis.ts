export type Student = { id: string; name: string; period: string; attended: boolean; answers: (string | null)[] };
export type Exam = {
  year: string;
  areaQuestions: Record<string, number[]>; // normalized to 0-based indices
  gabarito: string[];
  students: Student[];
  stats?: unknown;
};
export type Disciplina = { codigo: string; nome: string; area: string; anoSem: string; nota: number | null };
export type History = Record<string, Disciplina[]>; // matricula -> disciplinas
export type TextDoc = { name: string; kind: "caderno" | "ementa"; text: string };

export type QuestionStat = {
  index: number;
  number: number;
  area: string;
  gabarito: string;
  answered: number;
  errors: number;
  errorRate: number;
  distribution: Record<string, number>;
  topDistractor: string | null;
  topDistractorCount: number;
};

const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

function toAnswers(a: unknown): (string | null)[] {
  const arr = Array.isArray(a) ? a : typeof a === "string" ? a.split("") : [];
  return arr.map((x) => {
    const v = x == null ? "" : String(x).trim().toUpperCase();
    return v && v !== "-" && v !== "*" ? v : null;
  });
}

export function parseExam(raw: unknown): Exam {
  const r = raw as Record<string, any>;
  if (!r || !Array.isArray(r.gabarito) || !Array.isArray(r.students))
    throw new Error("JSON inválido: são necessárias as chaves 'gabarito' e 'students'.");
  const gabarito = r.gabarito.map((g: unknown) => String(g ?? "").trim().toUpperCase());
  const aqRaw: Record<string, number[]> = r.areaQuestions ?? {};
  const all = Object.values(aqRaw).flat().map(Number);
  const oneBased = all.length > 0 && !all.includes(0) && Math.max(...all) >= gabarito.length;
  const areaQuestions: Record<string, number[]> = {};
  for (const [area, idx] of Object.entries(aqRaw))
    areaQuestions[area] = (idx as unknown[]).map((i) => Number(i) - (oneBased ? 1 : 0));
  // LGPD: only whitelisted fields are kept (cpf/email discarded)
  const students: Student[] = r.students.map((s: any) => ({
    id: String(s.id ?? s.matricula ?? ""),
    name: String(s.name ?? s.nome ?? ""),
    period: String(s.period ?? s.periodo ?? "—"),
    attended: s.attended !== false && s.attended !== "false" && s.attended !== 0,
    answers: toAnswers(s.answers),
  }));
  return { year: String(r.year ?? ""), areaQuestions, gabarito, students, stats: r.stats };
}

export function areaOf(exam: Exam, index: number): string {
  for (const [a, idx] of Object.entries(exam.areaQuestions)) if (idx.includes(index)) return a;
  return "Sem área";
}

export function filterStudents(exam: Exam, period: string | "all") {
  return exam.students.filter((s) => s.attended && (period === "all" || s.period === period));
}

export function periods(exam: Exam) {
  return [...new Set(exam.students.map((s) => s.period))].sort((a, b) =>
    a.localeCompare(b, "pt", { numeric: true }),
  );
}

export function questionStats(exam: Exam, students: Student[]): QuestionStat[] {
  return exam.gabarito.map((gab, i) => {
    const distribution: Record<string, number> = {};
    let answered = 0, errors = 0;
    for (const s of students) {
      const a = s.answers[i] ?? null;
      answered++;
      const key = a ?? "Branco";
      distribution[key] = (distribution[key] ?? 0) + 1;
      if (a !== gab) errors++;
    }
    let topDistractor: string | null = null, topDistractorCount = 0;
    for (const [k, v] of Object.entries(distribution))
      if (k !== gab && k !== "Branco" && v > topDistractorCount) { topDistractor = k; topDistractorCount = v; }
    return {
      index: i, number: i + 1, area: areaOf(exam, i), gabarito: gab, answered, errors,
      errorRate: answered ? errors / answered : 0, distribution, topDistractor, topDistractorCount,
    };
  });
}

export function score(exam: Exam, s: Student, indices?: number[]) {
  const idx = indices ?? exam.gabarito.map((_, i) => i);
  let c = 0;
  for (const i of idx) if (s.answers[i] === exam.gabarito[i]) c++;
  return { correct: c, total: idx.length };
}

export function summary(exam: Exam, period: string | "all") {
  const enrolled = exam.students.filter((s) => period === "all" || s.period === period);
  const present = enrolled.filter((s) => s.attended);
  const scores = present.map((s) => score(exam, s).correct);
  const mean = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  return { enrolled: enrolled.length, present: present.length, mean, pct: exam.gabarito.length ? mean / exam.gabarito.length : 0 };
}

export function areaPerformance(exam: Exam, students: Student[]) {
  return Object.entries(exam.areaQuestions).map(([area, idx]) => {
    let c = 0, t = 0;
    for (const s of students) { const r = score(exam, s, idx); c += r.correct; t += r.total; }
    return { area, pct: t ? c / t : 0, questions: idx.length };
  });
}

export function areaMatches(discArea: string, questionArea: string) {
  const a = norm(discArea), b = norm(questionArea);
  if (!a || !b) return false;
  if (a.includes(b) || b.includes(a)) return true;
  const alias: Record<string, string[]> = {
    "ginecologia e obstetricia": ["ginecologia", "obstetricia", "go"],
    "saude coletiva": ["saude publica", "epidemiologia", "coletiva"],
    mfc: ["medicina de familia", "familia e comunidade", "aps", "atencao primaria"],
    "clinica medica": ["clinica", "medicina interna"],
    cirurgia: ["cirurgia", "cirurgica"],
    pediatria: ["pediatria", "neonatologia"],
  };
  for (const [k, v] of Object.entries(alias))
    if ((b.includes(k) || k.includes(b)) && v.some((x) => a.includes(x))) return true;
  return false;
}

export function crossQuestion(exam: Exam, history: History, index: number) {
  const area = areaOf(exam, index);
  const gab = exam.gabarito[index];
  const present = exam.students.filter((s) => s.attended);
  const byPeriod = periods(exam).map((p) => {
    const ss = present.filter((s) => s.period === p);
    const ok = ss.filter((s) => s.answers[index] === gab);
    const grades = (list: Student[]) => {
      const g = list.flatMap((s) => (history[s.id] ?? []).filter((d) => areaMatches(d.area, area) && d.nota != null).map((d) => d.nota as number));
      return g.length ? g.reduce((a, b) => a + b, 0) / g.length : null;
    };
    return { period: p, n: ss.length, correctPct: ss.length ? ok.length / ss.length : 0, gradeCorrect: grades(ok), gradeWrong: grades(ss.filter((s) => s.answers[index] !== gab)) };
  }).filter((r) => r.n > 0);
  const discMap = new Map<string, { codigo: string; nome: string; area: string; anoSem: Set<string>; notas: number[] }>();
  for (const s of present)
    for (const d of history[s.id] ?? [])
      if (areaMatches(d.area, area)) {
        const e = discMap.get(d.codigo) ?? { codigo: d.codigo, nome: d.nome, area: d.area, anoSem: new Set(), notas: [] };
        e.anoSem.add(d.anoSem); if (d.nota != null) e.notas.push(d.nota); discMap.set(d.codigo, e);
      }
  const disciplinas = [...discMap.values()].map((d) => ({
    codigo: d.codigo, nome: d.nome, area: d.area, anoSem: [...d.anoSem].sort().join(", "),
    media: d.notas.length ? d.notas.reduce((a, b) => a + b, 0) / d.notas.length : null, n: d.notas.length,
  }));
  const matched = present.filter((s) => history[s.id]).length;
  return { area, byPeriod, disciplinas, matched };
}

// ---------- History ----------
function toNum(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
function toDisc(d: any): Disciplina {
  return {
    codigo: String(d.codigo ?? d.cod ?? d.COD_DISCIPLINA ?? ""),
    nome: String(d.nome ?? d.disciplina ?? d.NOME_DISCIPLINA ?? ""),
    area: String(d.area ?? d.AREA ?? ""),
    anoSem: String(d.anoSem ?? d.ano_sem ?? d.ANOSEM ?? ""),
    nota: toNum(d.nota ?? d.NOTA),
  };
}
export function parseHistoryJson(raw: unknown): History {
  const r = raw as any;
  const list: any[] = Array.isArray(r) ? r : r?.students ?? r?.alunos ?? Object.values(r ?? {});
  const out: History = {};
  for (const a of list) {
    const id = String(a?.matricula ?? a?.id ?? "");
    const ds = a?.historico?.disciplinas ?? a?.disciplinas ?? [];
    if (id && Array.isArray(ds)) out[id] = [...(out[id] ?? []), ...ds.map(toDisc)];
  }
  if (!Object.keys(out).length) throw new Error("Nenhum histórico encontrado (esperado matricula/id e historico.disciplinas).");
  return out;
}
export function parseCsv(text: string): Record<string, string>[] {
  const lines = text.replace(/\r/g, "").split("\n").filter((l) => l.trim());
  if (!lines.length) return [];
  const header = lines[0]!;
  const sep = (header.match(/;/g)?.length ?? 0) >= (header.match(/,/g)?.length ?? 0) ? ";" : ",";
  const split = (l: string) => {
    const out: string[] = []; let cur = "", q = false;
    for (const ch of l) {
      if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ""; } else cur += ch;
    }
    out.push(cur); return out.map((x) => x.trim());
  };
  const cols = split(header);
  return lines.slice(1).map((l) => { const v = split(l); return Object.fromEntries(cols.map((c, i) => [c, v[i] ?? ""])); });
}
export function parseHistoryCsv(text: string): History {
  const rows = parseCsv(text);
  const out: History = {};
  for (const row of rows) {
    const low: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) low[norm(k).replace(/[^a-z]/g, "")] = v;
    const id = low["matricula"] ?? low["id"] ?? low["ra"];
    if (!id) continue;
    (out[id] ??= []).push({
      codigo: low["codigo"] ?? low["coddisciplina"] ?? low["cod"] ?? "",
      nome: low["nome"] ?? low["disciplina"] ?? low["nomedisciplina"] ?? "",
      area: low["area"] ?? "",
      anoSem: low["anosem"] ?? low["periodoletivo"] ?? low["semestre"] ?? "",
      nota: toNum(low["nota"] ?? low["media"]),
    });
  }
  if (!Object.keys(out).length) throw new Error("CSV sem coluna de matrícula reconhecida.");
  return out;
}

// ---------- Texts ----------
export function extractQuestion(text: string, n: number): string | null {
  const re = new RegExp(`(?:^|\\n)\\s*(?:QUEST[ÃA]O|Quest[ãa]o)\\s*0*${n}\\b([\\s\\S]*?)(?=\\n\\s*(?:QUEST[ÃA]O|Quest[ãa]o)\\s*0*\\d+\\b|$)`);
  const m = text.match(re);
  if (m) return m[1]!.trim().slice(0, 6000);
  const re2 = new RegExp(`(?:^|\\n)\\s*0*${n}[.)]\\s([\\s\\S]*?)(?=\\n\\s*0*${n + 1}[.)]\\s|$)`);
  const m2 = text.match(re2);
  return m2 ? m2[1]!.trim().slice(0, 6000) : null;
}
