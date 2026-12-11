import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { accountQuery } from "@/components/med/AccountAccess";

export const Route = createFileRoute("/auth")({ head: () => ({ meta: [
  { title: "Acesso administrativo · MedAnalytics" }, { name: "description", content: "Acesso protegido à administração e aos arquivos pedagógicos do MedAnalytics." },
  { property: "og:title", content: "Acesso administrativo · MedAnalytics" }, { property: "og:description", content: "Acesso protegido aos arquivos pedagógicos." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "noindex" },
] }), component: AuthPage });

function AuthPage() {
  const { data: user } = useQuery(accountQuery);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function signIn(provider: "google" | "lovable") {
    setBusy(true); setError("");
    try {
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/auth` });
      if (result.error) { setError("Não foi possível entrar. Tente novamente."); return; }
      if (result.redirected) return;
      await navigate({ to: "/admin" });
    } catch { setError("Não foi possível entrar. Tente novamente."); }
    finally { setBusy(false); }
  }
  return <section className="mx-auto max-w-lg space-y-6 py-8">
    <ShieldCheck className="h-10 w-10 text-primary" />
    <div><h1 className="text-3xl font-semibold">Acesso administrativo</h1><p className="mt-2 text-muted-foreground">MedAnalytics · Arquivo pedagógico</p></div>
    {user ? <div className="space-y-4"><p className="break-all text-sm">Você está conectado como {user.email}.</p><Button asChild><Link to="/admin">Abrir administração</Link></Button></div> : <div className="space-y-3">
      <Button variant="outline" className="google-sign-in h-11 w-full" disabled={busy} onClick={() => signIn("google")}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98 3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>Continuar com Google
      </Button>
      <Button variant="outline" className="h-11 w-full" disabled={busy} onClick={() => signIn("lovable")}><LovableMark />Continuar com Lovable</Button>
    </div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <p className="border-t pt-4 text-sm text-muted-foreground">Somente pessoas autorizadas pela coordenação podem consultar e atualizar os arquivos salvos.</p>
  </section>;
}