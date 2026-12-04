import { describe, expect, it } from "vitest";
import { aggregate, parseGrades, statusOf } from "@/lib/med/grades";

const wide = [
  ["Matrícula", "Nome", "CPF", "Período", "Disciplina", "Nota Teórica", "Nota Prática"],
  ["2021001", "Ana Silva", "111", "3º", "Semiologia", "8,0", "9"],
  ["2021002", "Bia Souza", "222", "3", "Semiologia", 4, 6],
  ["2021001", "Ana Silva", "111", "3", "Farmacologia", 5, null],
];

describe("notas das disciplinas", () => {
  it("descarta nome e CPF e anonimiza o aluno", () => {
    const g = parseGrades(wide);
    expect(g.discarded).toEqual(["Nome", "CPF"]);
    expect(JSON.stringify(g)).not.toContain("Ana Silva");
    expect(JSON.stringify(g)).not.toContain("2021001");
    expect(g.records[0]).toMatchObject({ student: "Estudante #001", masked: "•••001", period: "3", discipline: "Semiologia", kind: "teorica", grade: 8 });
    expect(g.records.filter((r) => r.student === "Estudante #001")).toHaveLength(3);
  });
  it("lê o formato longo com coluna Tipo e converte nota de 0 a 100", () => {
    const g = parseGrades([["RA", "Período", "Disciplina", "Tipo", "Nota"], ["1", "1", "Anatomia", "Prova prática", 80], ["1", "1", "Anatomia", "Teórica", 55]]);
    expect(g.records.map((r) => [r.kind, r.grade])).toEqual([["pratica", 8], ["teorica", 5.5]]);
  });
  it("calcula média teórica, prática e % abaixo da média por disciplina", () => {
    const d = aggregate(parseGrades(wide).records, (r) => r.discipline, 7);
    const sem = d.find((x) => x.key === "Semiologia")!;
    expect(sem.teorica).toBe(6);
    expect(sem.pratica).toBe(7.5);
    expect(sem.mean).toBe(6.75);
    expect(sem.students).toBe(2);
    expect(sem.belowPass).toBe(0.5);
  });
  it("classifica a disciplina como boa, atenção ou ruim pela nota de corte", () => {
    expect(statusOf(7, 7)).toBe("boa");
    expect(statusOf(6.2, 7)).toBe("atencao");
    expect(statusOf(5.9, 7)).toBe("ruim");
  });
});
