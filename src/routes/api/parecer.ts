import { createFileRoute } from "@tanstack/react-router";
import { handleParecer } from "@/lib/ai/parecer.server";

export const Route = createFileRoute("/api/parecer")({
  server: { handlers: { POST: ({ request }) => handleParecer(request) } },
});
