import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
export function PeriodSelect({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-48 bg-card"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">Todos os períodos</SelectItem>
        {options.map((p) => <SelectItem key={p} value={p}>{p}º período</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
export const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
