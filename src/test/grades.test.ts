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
import { kindFromDiscipline } from "@/lib/med/grades";
describe("relatório Definição de Currículo", () => {
  const row = (who: string, sem: string, disc: string, nota: string | number) => ["Sistema", `Nome Civil: ${who}`, "Optativa", null, sem, 1, disc, null, nota];
  const g = parseGrades([
    row("887200 - Fulano", "2025/1", "MORFOLOGIA I", 66),
    row("887200 - Fulano", "2025/2", "PRÁTICAS NA COMUNIDADE I - CAMPO", 90),
    row("887200 - Fulano", "2025/2", "GENÉTICA", "Dispensada"),
  ]);
  it("descarta nome, ignora dispensadas e converte 0–100 para 0–10", () => {
    expect(g.records).toHaveLength(2);
    expect(JSON.stringify(g)).not.toContain("Fulano");
    expect(g.records[0]!.grade).toBe(6.6);
  });
  it("período segue a ordem dos semestres do aluno", () => {
    expect(g.records.map((r) => r.period)).toEqual(["1", "2"]);
  });
  it("práticas pelo nome da disciplina", () => {
    expect(kindFromDiscipline("SEMIOLOGIA - TREINAMENTO DE HABILIDADES")).toBe("pratica");
    expect(kindFromDiscipline("MORFOLOGIA I")).toBe("teorica");
  });
});
