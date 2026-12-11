import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Archive, Download, FileUp, FolderOpen, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { adminArchiveQuery, readArchive, saveArchive } from "@/lib/med/archive.functions";
import { archiveIdentity, archiveInput, archivedGrade, documentSchema, packArchive, unpackExam, type ArchiveInput } from "@/lib/med/archive";
import { buildExam, parseProva, parseGabarito } from "@/lib/med/analysis";
import { parseGrades } from "@/lib/med/grades";
import { readSheet, readDocText } from "@/lib/med/files";
import { COURSE_PERIODS, EXAM_YEARS } from "@/lib/med/documents";
import { useMed } from "@/lib/med/store";
import { useGrades } from "@/lib/med/grades-store";

const adminOptions = queryOptions({ queryKey: ["admin-archive"], queryFn: () => adminArchiveQuery() });
export const Route = createFileRoute("/_authenticated/admin")({
  loader: ({ context }) => context.queryClient.ensureQueryData(adminOptions),
  head: () => ({ meta: [ { title: "Administração · MedAnalytics" }, { name: "description", content: "Gerencie o arquivo pedagógico permanente, as provas, as ementas e as notas com atualização incremental." }, { property: "og:title", content: "Administração · MedAnalytics" }, { property: "og:description", content: "Arquivo pedagógico protegido e atualização de avaliações." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "noindex" } ] }),
  component: AdminPage,
});

function AdminPage() {
  const { data } = useSuspenseQuery(adminOptions);
  const cache = useQueryClient();
  const saveFn = useServerFn(saveArchive);
  const readFn = useServerFn(readArchive);
  const navigate = useNavigate();
  const med = useMed();
  const grades = useGrades();
  const [kind, setKind] = useState("exam");
  const [year, setYear] = useState("2026");
  const [period, setPeriod] = useState("1");
  const [evaluation, setEvaluation] = useState("2026-2");
  const [file, setFile] = useState<File | null>(null);
  const [answerKey, setAnswerKey] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<ArchiveInput | null>(null);
  const [result, setResult] = useState<{ added: number; changed: number; kept: number } | null>(null);
  const [error, setError] = useState("");
  if (!data.authorized) return <section className="max-w-xl space-y-4 py-8"><ShieldCheck className="h-10 w-10 text-primary"/><h1 className="text-3xl font-semibold">Acesso aguardando autorização</h1><p className="text-muted-foreground">Sua conta está conectada, mas ainda não foi autorizada pela coordenação para administrar os arquivos.</p></section>;

  function reset() { setPending(null); setResult(null); setError(""); }
  async function prepare() {
    if (!file) return;
    setBusy(true); reset();
    try {
      let input: ArchiveInput;
      if (kind === "exam" || kind === "grades") {
        const rows = await readSheet(file);
        const identify = await archiveIdentity(rows, data.secret);
        if (kind === "exam") input = { kind: "exam", exam: buildExam(parseProva(rows, year, identify), answerKey ? parseGabarito(await readSheet(answerKey)) : null) };
        else input = { kind: "grades", evaluation, records: parseGrades(rows, "", identify).records };
      } else {
        input = { kind: "document", document: { name: file.name, kind: kind === "caderno" ? "caderno" : "ementa", text: await readDocText(file), ...(kind === "caderno" ? { year } : { period }) } };
      }
      const validated = archiveInput.parse(input);
      if (validated.kind === "grades" && new Set(packArchive(validated).items ? Object.keys(packArchive(validated).items) : []).size !== validated.records.length) throw new Error("Há notas repetidas para o mesmo aluno, disciplina e avaliação. Separe as avaliações em arquivos próprios.");
      setPending(validated);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível ler o arquivo."); }
    finally { setBusy(false); }
  }
  async function persist() {
    if (!pending) return;
    setBusy(true); setError("");
    try { const counts = await saveFn({ data: pending }); setResult(counts); setPending(null); setFile(null); setAnswerKey(null); await cache.invalidateQueries({ queryKey: ["admin-archive"] }); toast.success("Arquivo salvo para próximas avaliações."); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); }
    finally { setBusy(false); }
  }
  async function openDataset(id: string, download: boolean) {
    setBusy(true);
    try {
      const saved = await readFn({ data: { id } });
      if (download) {
        const url = URL.createObjectURL(new Blob([JSON.stringify(saved, null, 2)], { type: "application/json" }));
        const a = document.createElement("a"); a.href = url; a.download = "medanalytics-arquivo-anonimizado.json"; a.click(); URL.revokeObjectURL(url); return;
      }
      const items = saved.items;
      if (!items || typeof items !== "object" || Array.isArray(items)) throw new Error("Arquivo inválido.");
      if (saved.kind === "exam") { med.setExam(unpackExam(items)); await navigate({ to: "/" }); }
      else if (saved.kind === "grades") { grades.save({ records: Object.values(items).map((item) => archivedGrade.parse(item)), fileName: saved.title, discarded: [] }); await navigate({ to: "/notas" }); }
      else { med.addDoc(documentSchema.parse(items['document'])); toast.success("Documento carregado para análise."); }
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível abrir."); }
    finally { setBusy(false); }
  }
  const inputClass = "mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm";
  return <div className="space-y-8">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-3xl font-semibold">Administração</h1><p className="mt-2 text-muted-foreground">Arquivo pedagógico · MedAnalytics</p></div><span className="flex items-center gap-2 text-sm text-success"><ShieldCheck className="h-4 w-4"/>Acesso autorizado</span></header>
    <section className="space-y-4 border-t pt-6"><h2 className="flex items-center gap-2 text-xl font-semibold"><FileUp className="h-5 w-5 text-primary"/>Enviar ou atualizar arquivos</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm font-medium">Categoria<select className={inputClass} value={kind} disabled={busy} onChange={(e) => { setKind(e.target.value); setFile(null); reset(); }}><option value="exam">Respostas e gabarito</option><option value="grades">Notas das disciplinas</option><option value="caderno">Questões das provas</option><option value="ementa">Ementas por período</option></select></label>
        {(kind === "exam" || kind === "caderno") && <label className="text-sm font-medium">Ano da prova<select className={inputClass} value={year} disabled={busy} onChange={(e) => { setYear(e.target.value); reset(); }}>{EXAM_YEARS.map((y) => <option key={y}>{y}</option>)}</select></label>}
        {kind === "grades" && <label className="text-sm font-medium">Avaliação / turma<input className={inputClass} value={evaluation} maxLength={100} disabled={busy} onChange={(e) => { setEvaluation(e.target.value); reset(); }}/></label>}
        {kind === "ementa" && <label className="text-sm font-medium">Período do curso<select className={inputClass} value={period} disabled={busy} onChange={(e) => { setPeriod(e.target.value); reset(); }}>{COURSE_PERIODS.map((p) => <option key={p} value={p}>{p}º período</option>)}</select></label>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2"><label className="min-w-0 text-sm">{kind === "exam" ? "Planilha de respostas" : "Arquivo"}<input type="file" aria-label="Arquivo administrativo" className="mt-2 block w-full min-w-0 text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-muted file:px-3 file:py-2 file:text-foreground" disabled={busy} accept={kind === "exam" || kind === "grades" ? ".xlsx,.xls,.csv,.ods" : ".pdf,.txt,.csv"} onChange={(e) => { setFile(e.target.files?.[0] ?? null); reset(); }}/></label>
        {kind === "exam" && <label className="min-w-0 text-sm">Gabarito (opcional se incluído nas respostas)<input type="file" aria-label="Gabarito administrativo" className="mt-2 block w-full min-w-0 text-sm" disabled={busy} accept=".xlsx,.xls,.csv" onChange={(e) => { setAnswerKey(e.target.files?.[0] ?? null); reset(); }}/></label>}
      </div>
      <p className="text-sm text-muted-foreground">Planilhas são tratadas neste navegador. Somente a versão anonimizada é salva; nomes, CPF, e-mails e matrículas originais não são arquivados.</p>
      <Button disabled={!file || busy} onClick={prepare}><FileUp/>{busy ? "Aguarde…" : "Conferir arquivo"}</Button>
      {pending && <div className="space-y-3 border-l-2 border-primary pl-4"><p className="font-medium">{pending.kind === "exam" ? `${pending.exam.students.length} alunos · Prova ${pending.exam.year}` : pending.kind === "grades" ? `${pending.records.length} notas · ${pending.evaluation}` : pending.document.name}</p><p className="text-sm text-muted-foreground">Os registros iguais permanecem, os alterados são substituídos e os novos são acrescentados. Registros ausentes no reenvio não são apagados.</p><Button disabled={busy} onClick={persist}><Archive/>Salvar no arquivo permanente</Button></div>}
      {result && <p role="status" className="text-sm text-success">Salvo: {result.added} novos · {result.changed} atualizados · {result.kept} mantidos.</p>}
      {error && <p role="alert" className="break-words text-sm text-destructive">{error}</p>}
    </section>
    <section className="space-y-4 border-t pt-6"><h2 className="flex items-center gap-2 text-xl font-semibold"><Archive className="h-5 w-5 text-primary"/>Arquivos salvos</h2>
      {!data.datasets.length ? <p className="py-6 text-sm text-muted-foreground">Nenhum arquivo salvo ainda.</p> : <ul className="divide-y">{data.datasets.map((dataset) => <li key={dataset.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="break-words font-medium">{dataset.title}</p><p className="mt-1 text-xs text-muted-foreground">Atualizado em {new Date(dataset.updated_at).toLocaleString("pt-BR")}</p></div><div className="flex shrink-0 gap-2"><Button variant="outline" size="sm" disabled={busy} onClick={() => openDataset(dataset.id, false)}><FolderOpen/>Abrir nos painéis</Button><Button variant="ghost" size="icon" title="Baixar versão anonimizada" aria-label={`Baixar ${dataset.title}`} disabled={busy} onClick={() => openDataset(dataset.id, true)}><Download/></Button></div></li>)}</ul>}
    </section>
  </div>;
}