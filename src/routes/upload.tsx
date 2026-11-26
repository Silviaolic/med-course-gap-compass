import { createFileRoute } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { FileJson, GraduationCap, BookOpen, Trash2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMed } from "@/lib/med/store";
import { parseExam, parseHistoryCsv, parseHistoryJson } from "@/lib/med/analysis";
import { readDocText, readText } from "@/lib/med/files";

export const Route = createFileRoute("/upload")({
  head: () => ({
    meta: [
      { title: "Central de Upload · MedAnalytics" },
      { name: "description", content: "Envie provas, históricos curriculares, cadernos de prova e ementas." },
      { property: "og:title", content: "Central de Upload · MedAnalytics" },
      { property: "og:description", content: "Envie provas, históricos curriculares, cadernos de prova e ementas." },
    ],
  }),
  component: UploadPage,
});

function Drop({ accept, multiple, onFiles, children }: { accept: string; multiple?: boolean; onFiles: (f: File[]) => Promise<void>; children: ReactNode }) {
  const [busy, setBusy] = useState(false);
  return (
    <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed border-border bg-muted p-6 text-center text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground">
      {busy ? "Processando…" : children}
      <input type="file" className="sr-only" accept={accept} multiple={multiple}
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])]; e.target.value = "";
          if (!files.length) return;
          setBusy(true);
          try { await onFiles(files); } catch (err) { toast.error((err as Error).message); } finally { setBusy(false); }
        }} />
    </label>
  );
}

function Panel({ icon, title, desc, children }: { icon: ReactNode; title: string; desc: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-6">
      <div className="flex items-center gap-3">
        <div className="rounded-md bg-secondary p-2 text-primary">{icon}</div>
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{desc}</p>
      {children}
    </section>
  );
}

function UploadPage() {
  const { exam, setExam, history, setHistory, docs, addDoc, removeDoc } = useMed();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Central de Upload e Tratamento</h1>
        <p className="mt-1 text-muted-foreground">Os arquivos são processados no seu navegador.</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel icon={<FileJson className="h-5 w-5" />} title="Prova / Simulado" desc="JSON com year, areas, areaQuestions, gabarito, students e stats.">
          <Drop accept=".json,application/json" onFiles={async ([f]) => {
            const e = parseExam(JSON.parse(await readText(f!)));
            setExam(e); toast.success(`Prova ${e.year} carregada: ${e.students.length} alunos, ${e.gabarito.length} questões.`);
          }}>Selecionar arquivo .json</Drop>
          {exam && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <span>Prova {exam.year} · {exam.gabarito.length} questões · {exam.students.length} alunos</span>
              <Button size="icon" variant="ghost" onClick={() => setExam(null)} aria-label="Remover prova"><Trash2 className="h-4 w-4" /></Button>
            </div>
          )}
          <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />CPF e e-mail são descartados na leitura (LGPD).</p>
        </Panel>
        <Panel icon={<GraduationCap className="h-5 w-5" />} title="Histórico Curricular" desc="JSON (enamed.json) ou CSV DATAPUC em Latin-1, cruzado pela matrícula.">
          <Drop accept=".json,.csv" onFiles={async ([f]) => {
            const h = f!.name.toLowerCase().endsWith(".csv")
              ? parseHistoryCsv(await readText(f!, "latin1"))
              : parseHistoryJson(JSON.parse(await readText(f!)));
            setHistory(h);
            const ids = new Set(exam?.students.map((s) => s.id));
            const match = Object.keys(h).filter((k) => ids.has(k)).length;
            toast.success(`${Object.keys(h).length} históricos carregados${exam ? ` · ${match} cruzados com a prova` : ""}.`);
          }}>Selecionar .json ou .csv</Drop>
          {history && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <span>{Object.keys(history).length} alunos · {Object.values(history).reduce((a, d) => a + d.length, 0)} disciplinas</span>
              <Button size="icon" variant="ghost" onClick={() => setHistory(null)} aria-label="Remover histórico"><Trash2 className="h-4 w-4" /></Button>
            </div>
          )}
        </Panel>
        <Panel icon={<BookOpen className="h-5 w-5" />} title="Caderno de Prova e Ementas" desc="PDF, TXT ou CSV com as questões numeradas e as ementas da matriz.">
          {(["caderno", "ementa"] as const).map((kind) => (
            <Drop key={kind} accept=".pdf,.txt,.csv" multiple onFiles={async (files) => {
              for (const f of files) addDoc({ name: f.name, kind, text: (await readDocText(f)).slice(0, 400000) });
              toast.success(`${files.length} arquivo(s) anexado(s).`);
            }}>{kind === "caderno" ? "Anexar caderno de prova" : "Anexar ementas"}</Drop>
          ))}
          <ul className="mt-4 space-y-1 text-sm">
            {docs.map((d) => (
              <li key={d.name} className="flex items-center justify-between gap-2">
                <span className="truncate"><span className="mr-2 rounded bg-accent px-1.5 py-0.5 text-xs text-accent-foreground">{d.kind}</span>{d.name}</span>
                <Button size="icon" variant="ghost" onClick={() => removeDoc(d.name)} aria-label="Remover"><Trash2 className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
