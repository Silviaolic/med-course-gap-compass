import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useMed } from "@/lib/med/store";
import { areaPerformance, filterStudents, periods, questionStats, summary } from "@/lib/med/analysis";
import { EmptyState } from "@/components/med/EmptyState";
import { PeriodSelect, pct } from "@/components/med/PeriodSelect";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MedAnalytics · Dashboard do Coordenador" },
      { name: "description", content: "Desempenho por grande área e ranking de questões críticas da prova." },
      { property: "og:title", content: "MedAnalytics · Dashboard do Coordenador" },
      { property: "og:description", content: "Desempenho por grande área e ranking de questões críticas da prova." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { exam } = useMed();
  const [period, setPeriod] = useState("all");
  const data = useMemo(() => {
    if (!exam) return null;
    const ss = filterStudents(exam, period);
    return {
      sum: summary(exam, period),
      areas: areaPerformance(exam, ss),
      qs: questionStats(exam, ss).sort((a, b) => b.errorRate - a.errorRate),
    };
  }, [exam, period]);

  if (!exam || !data) return <EmptyState text="Carregue uma prova (JSON) para ver o dashboard." />;
  const { sum, areas, qs } = data;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-wider text-muted-foreground">Prova {exam.year}</p>
          <h1 className="text-3xl font-semibold">Dashboard Executivo</h1>
        </div>
        <PeriodSelect value={period} onChange={setPeriod} options={periods(exam)} />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total de inscritos" value={sum.enrolled} />
        <Stat label="Presentes" value={sum.present} />
        <Stat label="Média geral" value={`${sum.mean.toFixed(1)} / ${exam.gabarito.length}`} />
        <Stat label="Aproveitamento" value={pct(sum.pct)} />
      </div>
      <section className="rounded-lg border bg-card p-6">
        <h2 className="mb-4 text-lg font-semibold">Desempenho por grande área</h2>
        <div className="h-72">
          <ResponsiveContainer>
            <BarChart data={areas.map((a) => ({ ...a, v: +(a.pct * 100).toFixed(1) }))}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="area" tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} interval={0} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
              <Tooltip formatter={(v) => [`${v}%`, "Acerto"]} contentStyle={{ borderRadius: 8, border: "1px solid var(--border)" }} />
              <Bar dataKey="v" radius={[4, 4, 0, 0]}>
                {areas.map((a) => <Cell key={a.area} fill={a.pct < 0.5 ? "var(--chart-3)" : a.pct < 0.65 ? "var(--chart-2)" : "var(--chart-1)"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="rounded-lg border bg-card">
        <div className="flex items-center justify-between p-6 pb-3">
          <h2 className="text-lg font-semibold">Ranking de questões críticas</h2>
          <span className="text-xs text-muted-foreground">Clique para cruzar com a matriz</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr><th className="px-6 py-2">Questão</th><th className="px-3 py-2">Área</th><th className="px-3 py-2">% erro</th><th className="px-3 py-2">Gabarito</th><th className="px-3 py-2">Distrator principal</th><th className="px-3 py-2">Distribuição</th></tr>
            </thead>
            <tbody>
              {qs.slice(0, 20).map((q) => (
                <tr key={q.index} className="border-t transition-colors hover:bg-secondary">
                  <td className="px-6 py-2.5 font-medium"><Link to="/analise" search={{ q: q.number }} className="text-primary underline-offset-2 hover:underline">Q{q.number}</Link></td>
                  <td className="px-3">{q.area}</td>
                  <td className="px-3"><span className={q.errorRate >= 0.6 ? "font-semibold text-destructive" : ""}>{pct(q.errorRate)}</span></td>
                  <td className="px-3"><span className="rounded bg-secondary px-2 py-0.5 font-mono text-secondary-foreground">{q.gabarito}</span></td>
                  <td className="px-3">{q.topDistractor ? <><span className="rounded bg-accent px-2 py-0.5 font-mono text-accent-foreground">{q.topDistractor}</span> <span className="text-muted-foreground">{q.answered ? pct(q.topDistractorCount / q.answered) : ""}</span></> : "—"}</td>
                  <td className="px-3"><Dist d={q.distribution} gab={q.gabarito} total={q.answered} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function Dist({ d, gab, total }: { d: Record<string, number>; gab: string; total: number }) {
  return (
    <div className="flex h-2.5 w-40 overflow-hidden rounded-full bg-muted">
      {Object.entries(d).sort().map(([k, v]) => (
        <div key={k} title={`${k}: ${v}`} style={{ width: `${(v / Math.max(total, 1)) * 100}%` }}
          className={k === gab ? "bg-success" : k === "Branco" ? "bg-border" : "bg-chart-3 opacity-70 even:opacity-40"} />
      ))}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border bg-card p-5">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 font-display text-3xl font-semibold">{value}</p>
    </div>
  );
}
