import { describe, expect, it } from "vitest";
import type { TextDoc } from "@/lib/med/analysis";
import { questionBookForYear, sameDocument, upsertDocument } from "@/lib/med/documents";

const docs: TextDoc[] = [
  { name: "prova.txt", kind: "caderno", year: "2024", text: "Questões 2024" },
  { name: "prova.txt", kind: "caderno", year: "2025", text: "Questões 2025" },
  { name: "prova.txt", kind: "caderno", year: "2026", text: "Questões 2026" },
  { name: "antigo.txt", kind: "caderno", text: "Sem ano" },
  { name: "ementa.txt", kind: "ementa", text: "Ementa" },
];

describe("questões por ano", () => {
  it("usa somente as questões de 2024 na prova 2024", () => {
    expect(questionBookForYear(docs, "2024")).toBe("Questões 2024");
  });
  it("usa somente as questões de 2025 na prova 2025", () => {
    expect(questionBookForYear(docs, "2025")).toBe("Questões 2025");
  });
  it("usa somente as questões de 2026 na prova 2026", () => {
    expect(questionBookForYear(docs, "2026")).toBe("Questões 2026");
  });
  it("preserva arquivos com o mesmo nome em outros anos", () => {
    const updated = upsertDocument(docs, { name: "prova.txt", kind: "caderno", year: "2025", text: "Novo 2025" });
    expect(questionBookForYear(updated, "2024")).toBe("Questões 2024");
    expect(questionBookForYear(updated, "2025")).toBe("Novo 2025");
    expect(questionBookForYear(updated, "2026")).toBe("Questões 2026");
  });
  it("remove somente o documento do ano escolhido", () => {
    const target: TextDoc = { name: "prova.txt", kind: "caderno", year: "2025", text: "" };
    const remaining = docs.filter((doc) => !sameDocument(doc, target));
    expect(questionBookForYear(remaining, "2025")).toBe("");
    expect(questionBookForYear(remaining, "2024")).toBe("Questões 2024");
    expect(questionBookForYear(remaining, "2026")).toBe("Questões 2026");
  });
  it("não atribui automaticamente cadernos antigos sem ano", () => {
    expect(questionBookForYear([{ name: "antigo.txt", kind: "caderno", text: "Sem ano" }], "2026")).toBe("");
  });
});
import { syllabiByPeriod } from "@/lib/med/documents";
describe("ementas por período", () => {
  const ementas: TextDoc[] = [
    { name: "a.txt", kind: "ementa", period: "3", text: "Semio" },
    { name: "a.txt", kind: "ementa", period: "1", text: "Anato" },
    { name: "sem.txt", kind: "ementa", text: "x" },
  ];
  it("mesmo arquivo em períodos diferentes são documentos distintos", () => {
    expect(sameDocument(ementas[0]!, ementas[1]!)).toBe(false);
  });
  it("ordena por período e marca o período de cada ementa", () => {
    expect(syllabiByPeriod(ementas).map((e) => e.periodo)).toEqual(["1º período", "3º período", "período não informado"]);
  });
});
