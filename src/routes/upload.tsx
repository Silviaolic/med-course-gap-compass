import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { FileSpreadsheet, BookOpen, Trash2, ShieldCheck, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMed } from "@/lib/med/store";
import { buildExam, parseGabarito, parseProva } from "@/lib/med/analysis";
import { readDocText, readSheet } from "@/lib/med/files";
import { COURSE_PERIODS, EXAM_YEARS } from "@/lib/med/documents";

export const Route = createFileRoute("/upload")({
  head: () => ({
    meta: [
      { title: "Importar provas · MedAnalytics" },
      { name: "description", content: "Importe por ano a planilha de respostas e o gabarito, além de ementas e caderno de questões." },
      { property: "og:title", content: "Importar provas · MedAnalytics" },
      { property: "og:description", content: "Importe por ano a planilha de respostas e o gabarito, além de ementas e caderno de questões." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: UploadPage,
});

const YEARS = EXAM_YEARS;
const SHEET = ".xlsx,.xls,.csv";

function FilePick({ accept, multiple, label, file, onFiles }: { accept: string; multiple?: boolean; label: string; file?: string | undefined; onFiles: (f: File[]) => void | Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <label className={`flex min-w-0 cursor-pointer items-center gap-3 rounded-md border-2 border-dashed p-4 text-sm transition-colors hover:border-primary ${file ? "border-success bg-secondary" : "border-border bg-muted text-muted-foreground"}`}>
      {file ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" /> : <FileSpreadsheet className="h-5 w-5 shrink-0" />}
      <span className="truncate">{busy ? "Lendo…" : file ?? label}</span>
      <input type="file" className="sr-only" aria-label={label} accept={accept} multiple={multiple}
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])]; e.target.value = "";
          if (!files.length) return;
          setBusy(true);
          try { await onFiles(files); } catch (err) { toast.error((err as Error).message); } finally { setBusy(false); }
        }} />
    </label>
  );
}

function UploadPage() {
  const { exams, setExam, removeExam, docs, addDoc, removeDoc, assignDocYear, assignDocPeriod } = useMed();
  const [year, setYear] = useState("2026");
  const [prova, setProva] = useState<File | null>(null);
  const [gab, setGab] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const process = async () => {
    if (!prova) return;
    setBusy(true);
    try {
      const p = parseProva(await readSheet(prova), year);
      const g = gab ? parseGabarito(await readSheet(gab)) : null;
      const exam = buildExam(p, g);
      setExam(exam);
      toast.success(`Edição ${year}: ${exam.students.length} estudantes, ${exam.gabarito.length} questões. Colunas descartadas: ${exam.discarded.join(", ") || "nenhuma"}.`);
      setProva(null); setGab(null);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Importador por edição</h1>
        <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
          As planilhas são lidas só neste navegador. Nome, CPF, e-mail e telefone são descartados na leitura; cada aluno vira “Estudante #001” com matrícula mascarada.
        </p>
      </div>
      <section className="rounded-lg border bg-card p-6">
        <h2 className="text-lg font-semibold">1. Escolha o ano/edição</h2>
        <div className="mt-3 flex gap-2">
          {YEARS.map((y) => (
            <button key={y} onClick={() => setYear(y)}
              className={`rounded-md border px-4 py-2 text-sm font-medium transition-colors ${y === year ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary"}`}>
              {y}{exams[y] ? " ✓" : ""}
            </button>
          ))}
        </div>
        <h2 className="mt-6 text-lg font-semibold">2. Envie o par de planilhas</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <FilePick accept={SHEET} label={`dados-prova-${year} (.xlsx, .xls, .csv)`} file={prova?.name} onFiles={([f]) => setProva(f!)} />
          <FilePick accept={SHEET} label={`gabarito-${year} (opcional se a planilha já traz a linha GABARITO)`} file={gab?.name} onFiles={([f]) => setGab(f!)} />
        </div>
        <Button className="mt-4" disabled={!prova || busy} onClick={process}>{busy ? "Processando…" : `Processar edição ${year}`}</Button>
      </section>

      {Object.keys(exams).length > 0 && (
        <section className="rounded-lg border bg-card p-6">
          <h2 className="text-lg font-semibold">Edições carregadas</h2>
          <ul className="mt-3 divide-y text-sm">
            {Object.values(exams).sort((a, b) => a.year.localeCompare(b.year)).map((e) => (
              <li key={e.year} className="flex items-center justify-between gap-3 py-2">
                <span><strong>{e.year}</strong> · {e.students.length} estudantes · {e.students.filter((s) => s.attended).length} presentes · {e.gabarito.length} questões · {Object.keys(e.areaQuestions).length} áreas</span>
                <Button size="icon" variant="ghost" onClick={() => removeExam(e.year)} aria-label={`Remover ${e.year}`}><Trash2 className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="border-t pt-6" aria-labelledby="titulo-questoes">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 shrink-0 text-primary" />
          <h2 id="titulo-questoes" className="text-lg font-semibold">Importação das questões das provas</h2>
        </div>
        <div className="mt-4 grid gap-6 lg:grid-cols-3">
          {YEARS.map((edition) => (
            <section key={edition} className="min-w-0 space-y-3" aria-labelledby={`questoes-${edition}`}>
              <h3 id={`questoes-${edition}`} className="font-semibold">Prova {edition}</h3>
              <FilePick accept=".pdf,.txt" multiple label={`Selecionar questões de ${edition} (PDF, TXT)`}
                onFiles={async (files) => {
                  for (const file of files) addDoc({ name: file.name, kind: "caderno", year: edition, text: (await readDocText(file)).slice(0, 400000) });
                  toast.success(`${files.length} arquivo(s) de questões anexado(s) à prova ${edition}.`);
                }} />
              <ul className="space-y-1 text-sm">
                {docs.filter((doc) => doc.kind === "caderno" && doc.year === edition).map((doc) => (
                  <li key={doc.name} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate" title={doc.name}>{doc.name}</span>
                    <Button size="icon" variant="ghost" className="shrink-0" onClick={() => removeDoc(doc)} aria-label={`Remover ${doc.name} de ${edition}`}><Trash2 className="h-4 w-4" /></Button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {docs.some((doc) => doc.kind === "caderno" && !doc.year) && (
          <div className="mt-6 border-t pt-4">
            <h3 className="font-semibold">Questões sem ano definido</h3>
            <ul className="mt-3 space-y-3 text-sm">
              {docs.filter((doc) => doc.kind === "caderno" && !doc.year).map((doc) => (
                <li key={doc.name} className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 break-all">{doc.name}</span>
                  <span className="text-muted-foreground">Ano da prova:</span>
                  {YEARS.map((edition) => <Button key={edition} size="sm" variant="outline" onClick={() => assignDocYear(doc, edition)} aria-label={`Vincular ${doc.name} a ${edition}`}>{edition}</Button>)}
                  <Button size="icon" variant="ghost" onClick={() => removeDoc(doc)} aria-label={`Remover ${doc.name}`}><Trash2 className="h-4 w-4" /></Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="border-t pt-6" aria-labelledby="titulo-ementa">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 shrink-0 text-primary" />
          <h2 id="titulo-ementa" className="text-lg font-semibold">Importação de ementas por período</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Envie as ementas das disciplinas de cada período. A análise com IA indica em qual período o conteúdo da questão é ensinado.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {COURSE_PERIODS.map((p) => (
            <section key={p} className="min-w-0 space-y-2 rounded-lg border bg-card p-4" aria-labelledby={`ementa-${p}`}>
              <h3 id={`ementa-${p}`} className="font-semibold">{p}º período</h3>
              <FilePick accept=".pdf,.txt,.csv" multiple label={`Ementas do ${p}º período (PDF, TXT, CSV)`}
                onFiles={async (files) => {
                  for (const f of files) addDoc({ name: f.name, kind: "ementa", period: p, text: (await readDocText(f)).slice(0, 400000) });
                  toast.success(`${files.length} ementa(s) anexada(s) ao ${p}º período.`);
                }} />
              <ul className="space-y-1 text-sm">
                {docs.filter((d) => d.kind === "ementa" && d.period === p).map((d) => (
                  <li key={d.name} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate" title={d.name}>{d.name}</span>
                    <Button size="icon" variant="ghost" className="shrink-0" onClick={() => removeDoc(d)} aria-label={`Remover ${d.name} do ${p}º período`}><Trash2 className="h-4 w-4" /></Button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {docs.some((d) => d.kind === "ementa" && !d.period) && (
          <div className="mt-6 border-t pt-4">
            <h3 className="font-semibold">Ementas sem período definido</h3>
            <ul className="mt-3 space-y-3 text-sm">
              {docs.filter((d) => d.kind === "ementa" && !d.period).map((d) => (
                <li key={d.name} className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 break-all">{d.name}</span>
                  <span className="text-muted-foreground">Período:</span>
                  <select className="rounded-md border bg-card px-2 py-1" aria-label={`Período de ${d.name}`} defaultValue=""
                    onChange={(e) => e.target.value && assignDocPeriod(d, e.target.value)}>
                    <option value="" disabled>Escolher…</option>
                    {COURSE_PERIODS.map((p) => <option key={p} value={p}>{p}º período</option>)}
                  </select>
                  <Button size="icon" variant="ghost" onClick={() => removeDoc(d)} aria-label={`Remover ${d.name}`}><Trash2 className="h-4 w-4" /></Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
