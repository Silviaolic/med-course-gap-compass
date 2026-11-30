import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
export function FilterSelect({ value, onChange, options, all, fmt }: { value: string; onChange: (v: string) => void; options: string[]; all?: string; fmt?: (v: string) => string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-48 bg-card"><SelectValue /></SelectTrigger>
      <SelectContent>
        {all && <SelectItem value="all">{all}</SelectItem>}
        {options.map((p) => <SelectItem key={p} value={p}>{fmt ? fmt(p) : p}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
export const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
export const periodLabel = (p: string) => (/^\d+$/.test(p) ? `${p}º período` : p);
