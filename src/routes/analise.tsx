import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Sparkles, Square, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useMed } from "@/lib/med/store";
import { extractQuestion, filterStudents, periodPerformance, questionStats, type Exam, type QuestionStat } from "@/lib/med/analysis";
import { EmptyState } from "@/components/med/EmptyState";
import { FilterSelect, pct } from "@/components/med/PeriodSelect";
import { questionBookForYear, syllabiByPeriod } from "@/lib/med/documents";

export const Route = createFileRoute("/analise")({
  validateSearch: (s: Record<string, unknown>): { ano: string | undefined; q: number | undefined } => ({
    ano: s["ano"] ? String(s["ano"]) : undefined,
    q: s["q"] ? Number(s["q"]) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Análise crítica com IA · MedAnalytics" },
      { name: "description", content: "Cruze questões com alto índice de erro com as ementas e gere um parecer pedagógico com IA." },
      { property: "og:title", content: "Análise crítica com IA · MedAnalytics" },
      { property: "og:description", content: "Cruze questões com alto índice de erro com as ementas e gere um parecer pedagógico com IA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Analise,
});

function Analise() {
  const { examList } = useMed();
  const { ano, q } = Route.useSearch();
  const navigate = useNavigate({ from: "/analise" });
  const exam = examList.find((e) => e.year === ano) ?? examList[examList.length - 1];
  const stats = useMemo(() => (exam ? questionStats(exam, filterStudents(exam, "all")).sort((a, b) => b.errorRate - a.errorRate) : []), [exam]);
  if (!exam || !stats.length) return <EmptyState text="Importe uma edição para analisar as questões." />;
  const sel = stats.find((s) => s.number === q) ?? stats[0]!;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Análise crítica assistida por IA</h1>
          <p className="mt-1 text-muted-foreground">Questões com maior erro na edição {exam.year}.</p>
        </div>
        <FilterSelect value={exam.year} onChange={(y) => navigate({ search: { ano: y, q: undefined } })} options={examList.map((e) => e.year)} fmt={(y) => `Edição ${y}`} />
      </div>
      <div className="flex flex-wrap gap-2">
        {stats.slice(0, 15).map((s) => (
          <button key={s.index} onClick={() => navigate({ search: { ano: exam.year, q: s.number } })}
            className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${s.number === sel.number ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary"}`}>
            Q{s.number} <span className="opacity-70">{pct(s.errorRate)}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_440px]">
        <Detail exam={exam} stat={sel} />
        <AiPanel key={`${exam.year}-${sel.index}`} exam={exam} stat={sel} />
      </div>
    </div>
  );
}

function Detail({ exam, stat }: { exam: Exam; stat: QuestionStat }) {
  const info = exam.info[stat.index];
  const byPeriod = periodPerformance(exam, stat.index);
  const dist = Object.entries(stat.distribution).sort(([a], [b]) => a.localeCompare(b));
  return (
    <div className="space-y-6">
      <section className="rounded-lg border bg-card p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Q{stat.number} · {stat.area}</h2>
          <span className="text-sm text-muted-foreground">Erro {pct(stat.errorRate)} · discriminação {stat.discrimination.toFixed(2)}</span>
        </div>
        {info?.correta && <p className="mt-2 text-sm"><strong>Correta:</strong> {info.correta}</p>}
        <h3 className="mt-5 mb-2 text-sm font-medium text-muted-foreground">Alternativas marcadas</h3>
        <div className="space-y-1.5">
          {dist.map(([k, v]) => (
            <div key={k} className="flex items-center gap-3 text-sm">
              <span className="w-14 font-mono">{k}</span>
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                <div className={`h-full ${k === stat.gabarito ? "bg-success" : k === stat.topDistractor ? "bg-destructive" : "bg-border"}`} style={{ width: `${(v / Math.max(stat.answered, 1)) * 100}%` }} />
              </div>
              <span className="w-14 text-right text-muted-foreground">{pct(v / Math.max(stat.answered, 1))}</span>
            </div>
          ))}
        </div>
        <h3 className="mt-6 mb-2 text-sm font-medium text-muted-foreground">Acerto por período do curso</h3>
        <div className="h-56"><ResponsiveContainer>
          <BarChart data={byPeriod.map((p) => ({ name: `${p.period}º`, acerto: +(p.pct * 100).toFixed(1) }))}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} /><YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
            <Tooltip formatter={(v) => `${v}%`} />
            <Bar dataKey="acerto" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer></div>
      </section>
      {info?.comentario && (
        <section className="rounded-lg border bg-card p-6 text-sm">
          <h3 className="font-semibold">Comentário do gabarito</h3>
          <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{info.comentario}</p>
          {info.referencia && <p className="mt-3 text-xs text-muted-foreground">Ref.: {info.referencia}</p>}
        </section>
      )}
    </div>
  );
}

function AiPanel({ exam, stat }: { exam: Exam; stat: QuestionStat }) {
  const { docs } = useMed();
  const caderno = questionBookForYear(docs, exam.year);
  const ementas = syllabiByPeriod(docs);
  const [enunciado, setEnunciado] = useState(() => (caderno ? extractQuestion(caderno, stat.number) ?? "" : ""));
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const run = async () => {
    setText(""); setError(null); setLoading(true);
    ctrl.current = new AbortController();
    try {
      // Only aggregated, non-identifiable data is sent.
      const res = await fetch("/api/parecer", {
        method: "POST", headers: { "content-type": "application/json" }, signal: ctrl.current.signal,
        body: JSON.stringify({
          edicao: exam.year, questao: stat.number, area: stat.area, gabarito: stat.gabarito,
          alternativaCorreta: exam.info[stat.index]?.correta, comentarioGabarito: exam.info[stat.index]?.comentario,
          taxaErro: pct(stat.errorRate), indiceDiscriminacao: stat.discrimination.toFixed(2),
          distribuicaoAlternativas: stat.distribution, distratorMaisMarcado: stat.topDistractor,
          acertoPorPeriodo: periodPerformance(exam, stat.index).map((p) => ({ periodo: p.period, acerto: pct(p.pct) })),
          enunciado: enunciado.trim() || "(enunciado não informado)",
          ementas: ementas.map((e) => ({ periodo: e.periodo, arquivo: e.arquivo, texto: e.text.slice(0, 40000 / Math.max(ementas.length, 1)) })),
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
      <div className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-warning" /><h2 className="text-lg font-semibold">Parecer pedagógico</h2></div>
      <label htmlFor="enunciado" className="mt-4 block text-sm font-medium">Enunciado da questão · Prova {exam.year}</label>
      <Textarea id="enunciado" value={enunciado} onChange={(e) => setEnunciado(e.target.value)} rows={6} className="mt-1 text-xs"
        placeholder={caderno ? `Não localizado no caderno de ${exam.year} — cole aqui.` : `Cole o enunciado ou importe o caderno da prova ${exam.year}.`} />
      <p className="mt-2 text-xs text-muted-foreground">{ementas.length ? `${ementas.length} ementa(s) serão cruzadas (${[...new Set(ementas.map((e) => e.periodo))].join(", ")}).` : "Nenhuma ementa anexada — o bloco 2 ficará limitado."}</p>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5 text-success" />Só dados agregados são enviados, nunca dados de alunos.</p>
      <div className="mt-4 flex gap-2">
        <Button onClick={run} disabled={loading} className="flex-1">{loading ? "Gerando…" : text ? "Gerar novamente" : "Gerar parecer"}</Button>
        {loading && <Button variant="outline" size="icon" onClick={() => ctrl.current?.abort()} aria-label="Parar"><Square className="h-4 w-4" /></Button>}
      </div>
      {error && <p className="mt-4 rounded bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      {text && <div className="mt-5 max-h-[70vh] overflow-auto border-t pt-4"><Markdown text={text} /></div>}
    </aside>
  );
}

function Markdown({ text }: { text: string }) {
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*)/).map((p, j) => (p.startsWith("**") ? <strong key={j}>{p.slice(2, -2)}</strong> : p));
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {text.split("\n").map((l, i) => {
        if (/^#{1,3}\s/.test(l)) return <h3 key={i} className="pt-3 font-display text-base font-semibold text-primary">{l.replace(/^#+\s/, "")}</h3>;
        if (/^\s*[-*]\s/.test(l)) return <p key={i} className="pl-4">• {inline(l.replace(/^\s*[-*]\s/, ""))}</p>;
        return l.trim() ? <p key={i}>{inline(l)}</p> : null;
      })}
    </div>
  );
}
