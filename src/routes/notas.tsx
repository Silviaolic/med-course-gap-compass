import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FileSpreadsheet, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FilterSelect, pct, periodLabel } from "@/components/med/PeriodSelect";
import { readSheet } from "@/lib/med/files";
import { aggregate, parseGrades, statusOf, STATUS_LABEL, type Agg, type GradeRecord, type Status } from "@/lib/med/grades";
import { useGrades } from "@/lib/med/grades-store";

export const Route = createFileRoute("/notas")({
  head: () => ({
    meta: [
      { title: "Notas das disciplinas · MedAnalytics" },
      { name: "description", content: "Análise das notas das disciplinas por aluno, período e disciplina, separando provas teóricas e práticas." },
      { property: "og:title", content: "Notas das disciplinas · MedAnalytics" },
      { property: "og:description", content: "Análise das notas das disciplinas por aluno, período e disciplina, separando provas teóricas e práticas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NotasPage,
});

const PASS = 7;
const tick = { fontSize: 12, fill: "var(--muted-foreground)" };
const fmt = (v: number | null) => (v == null ? "—" : v.toFixed(1).replace(".", ","));
const byPeriod = (a: string, b: string) => a.localeCompare(b, "pt", { numeric: true });
const STATUS_CLASS: Record<Status, string> = {
  boa: "bg-success/15 text-success",
  atencao: "bg-warning/15 text-warning",
  ruim: "bg-destructive/15 text-destructive",
};
type View = "disciplina" | "periodo" | "aluno";

function NotasPage() {
  const { data, save } = useGrades();
  const [view, setView] = useState<View>("disciplina");
  const [period, setPeriod] = useState("all");
  const [kind, setKind] = useState("all");
  const [student, setStudent] = useState("");
  const [busy, setBusy] = useState(false);

  const records = useMemo(() => (data?.records ?? []).filter((r) =>
    (period === "all" || r.period === period) && (kind === "all" || r.kind === kind)), [data, period, kind]);
  const periodsList = useMemo(() => [...new Set((data?.records ?? []).map((r) => r.period))].sort(byPeriod), [data]);
  const students = useMemo(() => [...new Set(records.map((r) => r.student))].sort(), [records]);
  const overall = aggregate(records, () => "all", PASS)[0];

  const onFile = async (f: File) => {
    setBusy(true);
    try {
      const g = parseGrades(await readSheet(f), f.name);
      save(g);
      toast.success(`${new Set(g.records.map((r) => r.student)).size} alunos e ${new Set(g.records.map((r) => r.discipline)).size} disciplinas. Colunas descartadas: ${g.discarded.join(", ") || "nenhuma"}.`);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Notas das disciplinas</h1>
        <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
          A planilha é lida só neste navegador. Nome, CPF, e-mail e telefone são descartados; cada aluno vira “Estudante #001”.
        </p>
      </div>

      <section className="rounded-lg border bg-card p-6">
        <h2 className="text-lg font-semibold">Planilha de notas</h2>
        <p className="mt-1 text-sm text-muted-foreground">Colunas esperadas: Matrícula, Período, Disciplina e Nota Teórica / Nota Prática (ou Tipo + Nota). Também lê o relatório "Definição de Currículo" do DATAPUC. Aceita .xlsx, .xls, .ods e .csv.</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="flex min-w-0 cursor-pointer items-center gap-3 rounded-md border-2 border-dashed border-border bg-muted p-4 text-sm text-muted-foreground transition-colors hover:border-primary">
            <FileSpreadsheet className="h-5 w-5 shrink-0" />
            <span className="truncate">{busy ? "Lendo…" : data ? `${data.fileName} · enviar outra` : "Selecionar planilha de notas"}</span>
            <input type="file" className="sr-only" aria-label="Planilha de notas" accept=".xlsx,.xls,.ods,.csv"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void onFile(f); }} />
          </label>
          {data && <Button variant="ghost" onClick={() => save(null)}><Trash2 className="mr-2 h-4 w-4" />Remover notas</Button>}
        </div>
      </section>

      {data && overall && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-md border bg-card p-1" role="tablist">
              {([["disciplina", "Por disciplina"], ["periodo", "Por período"], ["aluno", "Por aluno"]] as const).map(([v, l]) => (
                <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
                  className={`rounded px-4 py-1.5 text-sm font-medium transition-colors ${view === v ? "bg-primary text-primary-foreground" : "hover:bg-secondary"}`}>{l}</button>
              ))}
            </div>
            <FilterSelect value={period} onChange={setPeriod} options={periodsList} all="Todos os períodos" fmt={periodLabel} />
            <FilterSelect value={kind} onChange={setKind} options={["teorica", "pratica"]} all="Teóricas e práticas" fmt={(k) => (k === "teorica" ? "Só provas teóricas" : "Só provas práticas")} />
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Média geral" value={fmt(overall.mean)} />
            <Stat label="Média teórica" value={fmt(overall.teorica)} />
            <Stat label="Média prática" value={fmt(overall.pratica)} />
            <Stat label={`Alunos abaixo de ${fmt(PASS)}`} value={pct(overall.belowPass)} />
          </div>

          {view === "disciplina" && <GroupView title="Disciplinas" rows={aggregate(records, (r) => r.discipline, PASS).sort((a, b) => a.mean - b.mean)} label={(k) => k} />}
          {view === "periodo" && <GroupView title="Períodos" rows={aggregate(records, (r) => r.period, PASS).sort((a, b) => byPeriod(a.key, b.key))} label={periodLabel} />}
          {view === "aluno" && <StudentView records={records} students={students} student={student || students[0] || ""} setStudent={setStudent} />}
        </>
      )}
      <p className="text-xs text-muted-foreground">Boa = média a partir de {fmt(PASS)} · Atenção = até 1 ponto abaixo · Ruim = abaixo disso. Notas de 0 a 100 são convertidas para 0 a 10.</p>
    </div>
  );
}

function GroupView({ title, rows, label }: { title: string; rows: Agg[]; label: (k: string) => string }) {
  const chart = rows.map((r) => ({ name: label(r.key), Teórica: r.teorica == null ? null : +r.teorica.toFixed(2), Prática: r.pratica == null ? null : +r.pratica.toFixed(2) }));
  const hasKinds = rows.some((r) => r.teorica != null || r.pratica != null);
  return (
    <div className="space-y-6">
      {hasKinds && (
        <section className="rounded-lg border bg-card p-6">
          <h2 className="mb-4 text-lg font-semibold">{title}: provas teóricas × práticas</h2>
          <div style={{ height: Math.max(260, rows.length * 34) }}><ResponsiveContainer>
            <BarChart data={chart} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid horizontal={false} stroke="var(--border)" />
              <XAxis type="number" domain={[0, 10]} tick={tick} />
              <YAxis type="category" dataKey="name" width={160} tick={tick} />
              <Tooltip /><Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Teórica" fill="var(--chart-1)" radius={[0, 3, 3, 0]} />
              <Bar dataKey="Prática" fill="var(--chart-2)" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer></div>
        </section>
      )}
      <section className="rounded-lg border bg-card">
        <h2 className="p-6 pb-3 text-lg font-semibold">{title} da pior para a melhor média</h2>
        <GradeTable rows={rows} label={label} />
      </section>
    </div>
  );
}

function GradeTable({ rows, label }: { rows: Agg[]; label: (k: string) => string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr><th className="px-6 py-2">Nome</th><th className="px-3 py-2">Situação</th><th className="px-3 py-2">Média</th><th className="px-3 py-2">Teórica</th><th className="px-3 py-2">Prática</th><th className="px-3 py-2">Alunos</th><th className="px-3 py-2">Abaixo de {fmt(PASS)}</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const s = statusOf(r.mean, PASS);
            return (
              <tr key={r.key} className="border-t">
                <td className="px-6 py-2.5 font-medium">{label(r.key)}</td>
                <td className="px-3"><span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_CLASS[s]}`}>{STATUS_LABEL[s]}</span></td>
                <td className="px-3 font-semibold">{fmt(r.mean)}</td>
                <td className="px-3">{fmt(r.teorica)}</td>
                <td className="px-3">{fmt(r.pratica)}</td>
                <td className="px-3">{r.students}</td>
                <td className="px-3">{pct(r.belowPass)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function StudentView({ records, students, student, setStudent }: { records: GradeRecord[]; students: string[]; student: string; setStudent: (s: string) => void }) {
  const mine = records.filter((r) => r.student === student);
  const ranking = aggregate(records, (r) => r.student, PASS).sort((a, b) => a.mean - b.mean);
  const classByDisc = new Map(aggregate(records, (r) => r.discipline, PASS).map((a) => [a.key, a.mean]));
  const disc = aggregate(mine, (r) => r.discipline, PASS).sort((a, b) => a.mean - b.mean);
  const masked = mine[0]?.masked;
  return (
    <div className="space-y-6">
      <section className="rounded-lg border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 p-6 pb-3">
          <h2 className="text-lg font-semibold">{student}{masked && masked !== "—" ? <span className="ml-2 text-sm font-normal text-muted-foreground">matrícula {masked}</span> : null}</h2>
          <FilterSelect value={student} onChange={setStudent} options={students} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr><th className="px-6 py-2">Disciplina</th><th className="px-3 py-2">Situação</th><th className="px-3 py-2">Média</th><th className="px-3 py-2">Teórica</th><th className="px-3 py-2">Prática</th><th className="px-3 py-2">Média da turma</th></tr>
            </thead>
            <tbody>
              {disc.map((r) => {
                const s = statusOf(r.mean, PASS);
                const turma = classByDisc.get(r.key) ?? 0;
                return (
                  <tr key={r.key} className="border-t">
                    <td className="px-6 py-2.5 font-medium">{r.key}</td>
                    <td className="px-3"><span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_CLASS[s]}`}>{STATUS_LABEL[s]}</span></td>
                    <td className="px-3 font-semibold">{fmt(r.mean)}</td>
                    <td className="px-3">{fmt(r.teorica)}</td>
                    <td className="px-3">{fmt(r.pratica)}</td>
                    <td className="px-3">{fmt(turma)} <span className={r.mean >= turma ? "text-success" : "text-destructive"}>({r.mean >= turma ? "+" : ""}{fmt(r.mean - turma)})</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="rounded-lg border bg-card">
        <h2 className="p-6 pb-3 text-lg font-semibold">Alunos da menor para a maior média</h2>
        <GradeTable rows={ranking} label={(k) => k} />
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold">{value}</p>
    </div>
  );
}
