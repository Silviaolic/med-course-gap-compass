import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";
import {
  createLovableAiGatewayRunIdFetch,
  getLovableAiGatewayRunId,
  withLovableAiGatewayRunIdHeader,
} from "./run-id.server";

export async function handleParecer(request: Request) {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return new Response("Chave de IA não configurada.", { status: 500 });
  const body = (await request.json()) as Record<string, unknown>;
  const runIdFetch = createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(request));
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });
  const instructions = `Você é um especialista em educação médica e avaliação (ENAMED/ENADE). Escreva em português do Brasil, em Markdown, um parecer pedagógico objetivo com EXATAMENTE 3 seções com estes títulos:
## 1. Competência clínica/teórica exigida e por que o distrator confundiu
## 2. Disciplinas e períodos da ementa que abordam o conteúdo
## 3. Sugestão prática de intervenção pedagógica
Baseie-se apenas nos dados fornecidos; se o enunciado ou as ementas estiverem ausentes, diga isso explicitamente e indique a limitação. Cada ementa vem marcada com o período do curso (campo "periodo"): no bloco 2, cite o período exato de cada disciplina e compare com o acerto por período. Use listas curtas.`;
  const result = streamText({
    model: provider.responses("openai/gpt-6-astra"),
    instructions,
    messages: [{ role: "user", content: `Dados da questão (JSON):\n${JSON.stringify(body).slice(0, 60000)}` }],
    abortSignal: request.signal,
    providerOptions: {
      openai: {
        store: false,
        forceReasoning: true,
        reasoningEffort: "low",
        reasoningSummary: "auto",
        include: ["reasoning.encrypted_content"],
      },
    },
    onError: ({ error }) => console.error("parecer error", error),
  });
  return withLovableAiGatewayRunIdHeader(result.toTextStreamResponse(), runIdFetch);
}
