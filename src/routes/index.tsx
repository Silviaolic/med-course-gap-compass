import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useMed } from "@/lib/med/store";
import { areaPerformance, filterStudents, periods, periodWeakness, questionStats, score, summary, worstPeriodForQuestion } from "@/lib/med/analysis";
import { EmptyState } from "@/components/med/EmptyState";
import { FilterSelect, pct, periodLabel } from "@/components/med/PeriodSelect";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MedAnalytics · Painel do Coordenador" },
      { name: "description", content: "Evolução 2024–2026 por grande área e período, e ranking das questões mais erradas." },
      { property: "og:title", content: "MedAnalytics · Painel do Coordenador" },
      { property: "og:description", content: "Evolução 2024–2026 por grande área e período, e ranking das questões mais erradas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--primary)", "var(--warning)"];
const tick = { fontSize: 12, fill: "var(--muted-foreground)" };

function Dashboard() {
  const { examList } = useMed();
  const [year, setYear] = useState<string>("");
  const [period, setPeriod] = useState("all");
  const [area, setArea] = useState("all");
  const exam = examList.find((e) => e.year === year) ?? examList[examList.length - 1];
  const allPeriods = periods(examList);

  const evolution = useMemo(() => {
    const areas = [...new Set(examList.flatMap((e) => Object.keys(e.areaQuestions)))];
    const byArea = examList.map((e) => {
      const row: Record<string, string | number> = { year: e.year };
      for (const a of areaPerformance(e, filterStudents(e, period))) row[a.area] = +(a.pct * 100).toFixed(1);
      return row;
    });
    const byPeriod = allPeriods.map((p) => {
      const row: Record<string, string | number> = { period: periodLabel(p) };
      for (const e of examList) {
        const ss = filterStudents(e, p);
        if (ss.length) row[e.year] = +((ss.reduce((a, s) => a + score(e, s).correct, 0) / ss.length / e.gabarito.length) * 100).toFixed(1);
      }
      return row;
    });
    return { areas, byArea, byPeriod };
  }, [examList, period, allPeriods.join()]);

  const qs = useMemo(() => {
    if (!exam) return [];
    return questionStats(exam, filterStudents(exam, period)).filter((q) => area === "all" || q.area === area).sort((a, b) => b.errorRate - a.errorRate);
  }, [exam, period, area]);

  const weak = useMemo(() => {
    if (!exam) return [];
    return periodWeakness(exam).filter((r) => period === "all" || r.period === period);
  }, [exam, period]);

  const worstPeriod = useMemo(() => {
    const m = new Map<number, { period: string; errorRate: number } | null>();
    if (!exam || period !== "all") return m;
    for (let i = 0; i < exam.gabarito.length; i++) m.set(i, worstPeriodForQuestion(exam, i));
    return m;
  }, [exam, period]);

  if (!exam) return <EmptyState text="Importe ao menos uma edição (dados-prova + gabarito) para ver o painel." />;
  const sum = summary(exam, period);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-wider text-muted-foreground">Edições {examList.map((e) => e.year).join(" · ")}</p>
          <h1 className="text-3xl font-semibold">Painel do Coordenador</h1>
        </div>
        <FilterSelect value={period} onChange={setPeriod} options={allPeriods} all="Todos os períodos" fmt={periodLabel} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border bg-card p-6">
          <h2 className="mb-4 text-lg font-semibold">Evolução por grande área</h2>
          <div className="h-72"><ResponsiveContainer>
            <LineChart data={evolution.byArea}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="year" tick={tick} /><YAxis domain={[0, 100]} unit="%" tick={tick} />
              <Tooltip formatter={(v) => `${v}%`} /><Legend wrapperStyle={{ fontSize: 12 }} />
              {evolution.areas.map((a, i) => <Line key={a} dataKey={a} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={{ r: 4 }} />)}
            </LineChart>
          </ResponsiveContainer></div>
        </section>
        <section className="rounded-lg border bg-card p-6">
          <h2 className="mb-4 text-lg font-semibold">Aproveitamento por período do curso</h2>
          <div className="h-72"><ResponsiveContainer>
            <BarChart data={evolution.byPeriod}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="period" tick={tick} /><YAxis domain={[0, 100]} unit="%" tick={tick} />
              <Tooltip formatter={(v) => `${v}%`} /><Legend wrapperStyle={{ fontSize: 12 }} />
              {examList.map((e, i) => <Bar key={e.year} dataKey={e.year} fill={COLORS[i % COLORS.length]} radius={[3, 3, 0, 0]} />)}
            </BarChart>
          </ResponsiveContainer></div>
        </section>
      </div>

      <section className="rounded-lg border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 p-6 pb-3">
          <h2 className="text-lg font-semibold">Ranking das questões mais erradas</h2>
          <div className="flex flex-wrap gap-2">
            <FilterSelect value={exam.year} onChange={setYear} options={examList.map((e) => e.year)} fmt={(y) => `Edição ${y}`} />
            <FilterSelect value={area} onChange={setArea} options={Object.keys(exam.areaQuestions)} all="Todas as áreas" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 px-6 pb-4 lg:grid-cols-4">
          <Stat label="Inscritos" value={sum.enrolled} />
          <Stat label="Presentes" value={sum.present} />
          <Stat label="Média de acertos" value={`${sum.mean.toFixed(1)} / ${exam.gabarito.length}`} />
          <Stat label="Aproveitamento" value={pct(sum.pct)} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr><th className="px-6 py-2">Questão</th><th className="px-3 py-2">Área</th><th className="px-3 py-2">% erro</th><th className="px-3 py-2">Discriminação</th><th className="px-3 py-2">Gabarito</th><th className="px-3 py-2">Distrator principal</th>{period === "all" && <th className="px-3 py-2">Período que mais erra</th>}</tr>
            </thead>
            <tbody>
              {qs.slice(0, 25).map((q) => (
                <tr key={q.index} className="border-t transition-colors hover:bg-secondary">
                  <td className="px-6 py-2.5 font-medium"><Link to="/analise" search={{ ano: exam.year, q: q.number }} className="text-primary underline-offset-2 hover:underline">Q{q.number}</Link></td>
                  <td className="px-3">{q.area}</td>
                  <td className="px-3"><span className={q.errorRate >= 0.6 ? "font-semibold text-destructive" : ""}>{pct(q.errorRate)}</span></td>
                  <td className="px-3"><span className={q.discrimination < 0.2 ? "text-warning" : ""}>{q.discrimination.toFixed(2)}</span></td>
                  <td className="px-3"><span className="rounded bg-secondary px-2 py-0.5 font-mono text-secondary-foreground">{q.gabarito}</span></td>
                  <td className="px-3">{q.topDistractor ? <><span className="rounded bg-accent px-2 py-0.5 font-mono text-accent-foreground">{q.topDistractor}</span> <span className="text-muted-foreground">{pct(q.topDistractorCount / Math.max(q.answered, 1))}</span></> : "—"}</td>
                  {period === "all" && <WorstPeriodCell w={worstPeriod.get(q.index)} />}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-6 py-3 text-xs text-muted-foreground">Discriminação = acerto dos 27% melhores − acerto dos 27% piores (abaixo de 0,20 indica questão pouco discriminativa).</p>
      </section>

      <section className="rounded-lg border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 p-6 pb-3">
          <h2 className="text-lg font-semibold">O que cada período está errando mais</h2>
          <span className="text-xs uppercase tracking-wide text-muted-foreground">Edição {exam.year}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr><th className="px-6 py-2">Período</th><th className="px-3 py-2">Presentes</th><th className="px-3 py-2">Aproveitamento</th><th className="px-3 py-2">Área que mais erra</th><th className="px-3 py-2">Questões mais erradas</th></tr>
            </thead>
            <tbody>
              {weak.map((r) => (
                <tr key={r.period} className="border-t align-top transition-colors hover:bg-secondary">
                  <td className="px-6 py-2.5 font-medium">{periodLabel(r.period)}</td>
                  <td className="px-3">{r.present}</td>
                  <td className="px-3"><span className={r.pct < 0.5 ? "font-semibold text-destructive" : ""}>{pct(r.pct)}</span></td>
                  <td className="px-3 whitespace-nowrap">{r.worstArea ? <>{r.worstArea.area} <span className="text-muted-foreground">{pct(r.worstArea.pct)}</span></> : "—"}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {r.worst.map((q) => (
                        <Link key={q.index} to="/analise" search={{ ano: exam.year, q: q.number }} className="rounded bg-secondary px-2 py-1 text-xs transition-colors hover:bg-accent">
                          <span className="font-medium">Q{q.number}</span>{" "}
                          <span className={q.errorRate >= 0.6 ? "font-semibold text-destructive" : ""}>{pct(q.errorRate)}</span>
                          {q.topDistractor && <span className="text-muted-foreground"> · {q.topDistractor}</span>}
                        </Link>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-6 py-3 text-xs text-muted-foreground">Área que mais erra = menor aproveitamento do período. Questões mais erradas = as 3 com maior % de erro no período; a letra ao lado é o distrator principal. Clique numa questão para abrir a análise.</p>
      </section>
    </div>
  );
}

function WorstPeriodCell({ w }: { w: { period: string; errorRate: number } | null | undefined }) {
  if (!w) return <td className="px-3">—</td>;
  return <td className="px-3 whitespace-nowrap">{periodLabel(w.period)} <span className="text-muted-foreground">{pct(w.errorRate)}</span></td>;
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border bg-background p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold">{value}</p>
    </div>
  );
}
