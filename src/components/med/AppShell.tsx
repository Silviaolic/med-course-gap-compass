import { Link } from "@tanstack/react-router";
import { BarChart3, Upload, Microscope, Stethoscope, GraduationCap } from "lucide-react";
import type { ReactNode } from "react";
import { useMed } from "@/lib/med/store";

const nav = [
  { to: "/", label: "Dashboard", icon: BarChart3 },
  { to: "/upload", label: "Importar provas", icon: Upload },
  { to: "/analise", label: "Cruzamento & IA", icon: Microscope },
  { to: "/notas", label: "Notas das disciplinas", icon: GraduationCap },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { examList, docs } = useMed();
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col bg-sidebar p-5 text-sidebar-foreground md:flex">
        <div className="mb-8 flex items-center gap-2">
          <Stethoscope className="h-6 w-6 text-sidebar-primary" />
          <span className="font-display text-xl font-semibold">MedAnalytics</span>
        </div>
        <nav className="flex flex-col gap-1">
          {nav.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} search={to === "/analise" ? { ano: undefined, q: undefined } : {}}
              activeOptions={{ exact: to === "/" }}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-sidebar-accent"
              activeProps={{ className: "bg-sidebar-accent text-sidebar-primary" }}>
              <Icon className="h-4 w-4" /> {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-1.5 border-t border-sidebar-border pt-4 text-xs opacity-80">
          {["2024", "2025", "2026"].map((y) => <Status key={y} ok={examList.some((e) => e.year === y)} label={`Edição ${y}`} />)}
          <Status ok={docs.length > 0} label={`${docs.length} documento(s) de texto`} />
        </div>
      </aside>
      <div className="flex-1 min-w-0">
        <header className="flex gap-2 overflow-x-auto border-b bg-sidebar px-4 py-3 text-sidebar-foreground md:hidden">
          {nav.map(({ to, label }) => (
            <Link key={to} to={to} search={to === "/analise" ? { ano: undefined, q: undefined } : {}} className="whitespace-nowrap text-sm">{label}</Link>
          ))}
        </header>
        <main className="mx-auto max-w-7xl p-5 md:p-8">{children}</main>
      </div>
    </div>
  );
}
function Status({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`h-2 w-2 rounded-full ${ok ? "bg-success" : "bg-sidebar-border"}`} />
      {label}
    </div>
  );
}
