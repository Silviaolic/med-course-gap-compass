import { describe, expect, it } from "vitest";
import { parseExam, questionStats, summary, parseHistoryCsv, extractQuestion } from "@/lib/med/analysis";

const raw = {
  year: 2026, areaQuestions: { Pediatria: [1, 2], Cirurgia: [3] }, gabarito: ["A", "B", "C"],
  students: [
    { id: "1", name: "Ana", cpf: "000", email: "a@x", period: "8", attended: true, answers: ["A", "C", "C"] },
    { id: "2", name: "Bia", period: "9", attended: true, answers: ["B", "C", "C"] },
    { id: "3", name: "Caio", period: "9", attended: false, answers: [] },
  ],
};

describe("análise da prova", () => {
  it("descarta cpf e email", () => {
    const s = parseExam(raw).students[0] as Record<string, unknown>;
    expect(s["cpf"]).toBeUndefined();
    expect(s["email"]).toBeUndefined();
  });
  it("converte índices 1-based de areaQuestions", () => {
    expect(parseExam(raw).areaQuestions["Pediatria"]).toEqual([0, 1]);
  });
  it("calcula taxa de erro e distrator mais marcado", () => {
    const e = parseExam(raw);
    const q2 = questionStats(e, e.students.filter((s) => s.attended))[1]!;
    expect(q2.errorRate).toBe(1);
    expect(q2.topDistractor).toBe("C");
  });
  it("resume inscritos e presentes por período", () => {
    const s = summary(parseExam(raw), "9");
    expect(s.enrolled).toBe(2);
    expect(s.present).toBe(1);
  });
  it("lê CSV com ; e matrícula", () => {
    const h = parseHistoryCsv("MATRICULA;CODIGO;NOME;AREA;ANOSEM;NOTA\n1;MED01;Pediatria I;Pediatria;2024/1;7,5");
    expect(h["1"]?.[0]?.nota).toBe(7.5);
  });
  it("extrai enunciado numerado", () => {
    expect(extractQuestion("QUESTÃO 1\nfoo\nQUESTÃO 2\nbar", 2)).toBe("bar");
  });
});
