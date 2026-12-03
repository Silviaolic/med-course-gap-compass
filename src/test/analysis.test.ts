import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { readFileSync, existsSync } from "node:fs";
import { buildExam, parseGabarito, parseProva, periodWeakness, questionStats, worstPeriodForQuestion } from "@/lib/med/analysis";

const rows = [
  [null, null, null, null, "GABARITO", "A", "B", "C", "D"],
  ["INSCRIÇÃO:", "NOME:", "CPF:", "E-MAIL:", "PERÍODO:", "r1:", "r2:", "r3:", "r4:", "Cirurgia:", "Pediatria:"],
  ["123456", "Ana Silva", "111", "a@x", 5, "A", "B", "D", "D", 1, 1],
  ["123457", "Bia Souza", "222", "b@x", 5, "A", "C", "D", "D", 1, 0],
  ["123458", "Caio Lima", "333", "c@x", 6, "B", "C", "D", "A", 0, 0],
];

describe("planilhas de prova", () => {
  it("descarta nome, CPF e e-mail e anonimiza o estudante", () => {
    const p = parseProva(rows, "2026");
    expect(p.discarded).toEqual(["NOME:", "CPF:", "E-MAIL:"]);
    expect(JSON.stringify(p)).not.toContain("Ana Silva");
    expect(JSON.stringify(p)).not.toContain("123456");
    expect(p.students[0]!.label).toBe("Estudante #001");
    expect(p.students[0]!.masked).toBe("•••456");
  });
  it("usa o gabarito embutido e calcula erro e distrator", () => {
    const e = buildExam(parseProva(rows, "2026"), null);
    const q3 = questionStats(e, e.students)[2]!;
    expect(q3.errorRate).toBe(1);
    expect(q3.topDistractor).toBe("D");
  });
  it("infere a área de cada bloco de questões pelos totais", () => {
    const e = buildExam(parseProva(rows, "2026"), null);
    expect(e.areaQuestions["Cirurgia"]).toEqual([0, 1]);
    expect(e.areaQuestions["Pediatria"]).toEqual([2, 3]);
  });
  it("lê a letra correta do gabarito comentado", () => {
    const g = parseGabarito([["Questão", "Correta", "Gabarito"], [1, "B) Delirium misto.", "coment"]]);
    expect(g[0]).toMatchObject({ n: 1, letter: "B" });
  });
  it("mostra o que cada período está errando mais", () => {
    const e = buildExam(parseProva(rows, "2026"), null);
    const w = periodWeakness(e);
    expect(w.map((r) => r.period)).toEqual(["5", "6"]);
    const p5 = w[0]!;
    expect(p5.present).toBe(2);
    expect(p5.pct).toBeCloseTo(0.625, 3);
    expect(p5.worstArea).toEqual({ area: "Pediatria", pct: 0.5 });
    expect(p5.worst[0]).toMatchObject({ number: 3, errorRate: 1, topDistractor: "D" });
    expect(w[1]!.present).toBe(1);
    expect(worstPeriodForQuestion(e, 1)).toEqual({ period: "6", errorRate: 1 });
  });
  const real = "/mnt/user-uploads/projects/b09eb6d3-1e33-57db-8d44-5f548d5c8271/dados-prova-2024.xlsx";  it.skipIf(!existsSync(real))("processa a planilha real de 2024", () => {
    const wb = XLSX.read(readFileSync(real));
    const r = XLSX.utils.sheet_to_json<never[]>(wb.Sheets[wb.SheetNames[0]!]!, { header: 1, defval: null });
    const e = buildExam(parseProva(r, "2024"), null);
    expect(e.gabarito.length).toBe(120);
    expect(e.areaQuestions["Cirurgia"]).toEqual(Array.from({ length: 20 }, (_, i) => i));
  });
});
