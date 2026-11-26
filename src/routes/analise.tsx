import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Sparkles, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMed } from "@/lib/med/store";
import { crossQuestion, extractQuestion, filterStudents, questionStats } from "@/lib/med/analysis";
import { EmptyState } from "@/components/med/EmptyState";
import { pct } from "@/components/med/PeriodSelect";

export const Route = createFileRoute("/analise")({
  validateSearch: (s: Record<string, unknown>): { q: number | undefined } => ({ q: s["q"] ? Number(s["q"]) : undefined }),
  head: () => ({
    meta: [
      { title: "Cruzamento & Parecer IA · MedAnalytics" },
      { name: "description", content: "Cruze questões críticas com a matriz curricular e gere pareceres pedagógicos com IA." },
      { property: "og:title", content: "Cruzamento & Parecer IA · MedAnalytics" },
      { property: "og:description", content: "Cruze questões críticas com a matriz curricular e gere pareceres pedagógicos com IA." },
    ],
  }),
  component: Analise,
});

function Analise() {
  const { exam, history, docs } = useMed();
  const { q } = Route.useSearch();
  const navigate = useNavigate({ from: "/analise" });
  const stats = useMemo(() => (exam ? questionStats(exam, filterStudents(exam, "all")).sort((a, b) => b.errorRate - a.errorRate) : []), [exam]);
  if (!exam) return <EmptyState text="Carregue uma prova para cruzar questões com a matriz curricular." />;
  const sel = stats.find((s) => s.number === q) ?? stats[0]!;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Cruzamento Matriz × Desempenho</h1>
        <p className="mt-1 text-muted-foreground">Selecione uma questão crítica.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {stats.slice(0, 15).map((s) => (
          <button key={s.index} onClick={() => navigate({ search: { q: s.number } })}
            className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${s.number === sel.number ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary"}`}>
            Q{s.number} <span className="opacity-70">{pct(s.errorRate)}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <CrossPanel key={sel.index} index={sel.index} />
        <AiPanel key={`ai-${sel.index}`} stat={sel} />
      </div>
    </div>
  );

  function CrossPanel({ index }: { index: number }) {
    const c = crossQuestion(exam!, history ?? {}, index);
    return (
      <div className="space-y-6">
        <section className="rounded-lg border bg-card p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">Q{sel.number} · {c.area}</h2>
            <span className="text-sm text-muted-foreground">Gabarito {sel.gabarito} · distrator {sel.topDistractor ?? "—"} · erro {pct(sel.errorRate)}</span>
          </div>
          <h3 className="mt-5 mb-2 text-sm font-medium text-muted-foreground">Acerto na questão por período</h3>
          <div className="h-60">
            <ResponsiveContainer>
              <BarChart data={c.byPeriod.map((p) => ({ name: `${p.period}º`, acerto: +(p.correctPct * 100).toFixed(1), n: p.n }))}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="acerto" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="rounded-lg border bg-card p-6">
          <h3 className="text-lg font-semibold">Notas nas disciplinas relacionadas</h3>
          {!history ? <p className="mt-2 text-sm text-muted-foreground">Carregue o histórico curricular para cruzar as notas.</p> : (
            <>
              <p className="mt-1 text-sm text-muted-foreground">{c.matched} alunos presentes com histórico · disciplinas da área “{c.area}”.</p>
              {c.byPeriod.some((p) => p.gradeCorrect != null || p.gradeWrong != null) && (
                <div className="mt-4 h-56">
                  <ResponsiveContainer>
                    <BarChart data={c.byPeriod.map((p) => ({ name: `${p.period}º`, "Acertaram": p.gradeCorrect?.toFixed(2), "Erraram": p.gradeWrong?.toFixed(2) }))}>
                      <CartesianGrid vertical={false} stroke="var(--border)" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} />
                      <Tooltip /><Legend />
                      <Bar dataKey="Acertaram" fill="var(--chart-4)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Erraram" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
              <table className="mt-4 w-full text-sm">
                <thead className="text-left text-xs uppercase text-muted-foreground"><tr><th className="py-2">Código</th><th>Disciplina</th><th>Ano/Sem</th><th className="text-right">Média</th></tr></thead>
                <tbody>
                  {c.disciplinas.map((d) => (
                    <tr key={d.codigo} className="border-t"><td className="py-2 font-mono text-xs">{d.codigo}</td><td>{d.nome}</td><td className="text-muted-foreground">{d.anoSem}</td><td className="text-right">{d.media?.toFixed(2) ?? "—"}</td></tr>
                  ))}
                  {!c.disciplinas.length && <tr><td colSpan={4} className="py-3 text-muted-foreground">Nenhuma disciplina com área correspondente.</td></tr>}
                </tbody>
              </table>
            </>
          )}
        </section>
      </div>
    );
  }

  function AiPanel({ stat }: { stat: typeof sel }) {
    const [text, setText] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const ctrl = useRef<AbortController | null>(null);
    const caderno = docs.filter((d) => d.kind === "caderno").map((d) => d.text).join("\n");
    const statement = caderno ? extractQuestion(caderno, stat.number) : null;
    const ementas = docs.filter((d) => d.kind === "ementa");
    const run = async () => {
      setText(""); setError(null); setLoading(true);
      ctrl.current = new AbortController();
      const c = crossQuestion(exam!, history ?? {}, stat.index);
      try {
        const res = await fetch("/api/parecer", {
          method: "POST", headers: { "content-type": "application/json" }, signal: ctrl.current.signal,
          body: JSON.stringify({
            questao: stat.number, area: stat.area, gabarito: stat.gabarito, taxaErro: pct(stat.errorRate),
            distribuicaoAlternativas: stat.distribution, distratorMaisMarcado: stat.topDistractor,
            enunciado: statement ?? "(enunciado não encontrado no caderno)",
            acertoPorPeriodo: c.byPeriod, disciplinasRelacionadasHistorico: c.disciplinas,
            ementas: ementas.map((e) => ({ arquivo: e.name, texto: e.text.slice(0, 40000 / Math.max(ementas.length, 1)) })),
          }),
        });
        if (!res.ok || !res.body) throw new Error(res.status === 402 ? "Créditos de IA esgotados." : res.status === 429 ? "Muitas solicitações, tente em instantes." : (await res.text()) || `Erro ${res.status}`);
        const reader = res.body.getReader(); const dec = new TextDecoder();
        let acc = "";
        while (true) { const { done, value } = await reader.read(); if (done) break; acc += dec.decode(value, { stream: true }); setText(acc); }
        if (!acc.trim()) setError("A IA não retornou conteúdo.");
      } catch (e) { if ((e as Error).name !== "AbortError") setError((e as Error).message); }
      finally { setLoading(false); }
    };
    return (
      <aside className="h-fit rounded-lg border bg-card p-6 xl:sticky xl:top-6">
        <div className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-warning" /><h2 className="text-lg font-semibold">Análise crítica por IA</h2></div>
        <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
          <li>{statement ? "✓ Enunciado localizado no caderno" : "✗ Enunciado não encontrado (anexe o caderno)"}</li>
          <li>{ementas.length ? `✓ ${ementas.length} ementa(s) carregada(s)` : "✗ Nenhuma ementa anexada"}</li>
        </ul>
        {statement && <details className="mt-3 text-sm"><summary className="cursor-pointer text-primary">Ver enunciado</summary><p className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-muted p-3 text-xs">{statement}</p></details>}
        <div className="mt-4 flex gap-2">
          <Button onClick={run} disabled={loading} className="flex-1">{loading ? "Gerando parecer…" : text ? "Gerar novamente" : "Gerar parecer pedagógico"}</Button>
          {loading && <Button variant="outline" size="icon" onClick={() => ctrl.current?.abort()} aria-label="Parar"><Square className="h-4 w-4" /></Button>}
        </div>
        {error && <p className="mt-4 rounded bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {text && <div className="mt-5 max-h-[70vh] overflow-auto border-t pt-4"><Markdown text={text} /></div>}
      </aside>
    );
  }
}

function Markdown({ text }: { text: string }) {
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {text.split("\n").map((l, i) => {
        const inline = (s: string) => s.split(/(\*\*[^*]+\*\*)/).map((p, j) => p.startsWith("**") ? <strong key={j}>{p.slice(2, -2)}</strong> : p);
        if (/^#{1,3}\s/.test(l)) return <h3 key={i} className="pt-3 font-display text-base font-semibold text-primary">{l.replace(/^#+\s/, "")}</h3>;
        if (/^\s*[-*]\s/.test(l)) return <p key={i} className="pl-4 before:-ml-3 before:mr-2 before:content-['•']">{inline(l.replace(/^\s*[-*]\s/, ""))}</p>;
        return l.trim() ? <p key={i}>{inline(l)}</p> : null;
      })}
    </div>
  );
}
