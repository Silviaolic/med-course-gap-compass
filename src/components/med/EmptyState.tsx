import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed bg-card p-12 text-center">
      <p className="text-muted-foreground">{text}</p>
      <Button asChild className="mt-4"><Link to="/upload">Ir para a Central de Upload</Link></Button>
    </div>
  );
}
