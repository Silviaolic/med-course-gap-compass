import { useEffect, useState } from "react";
import type { GradeSet } from "./grades";

const KEY = "medanalytics:grades:v1";

/** Anonymized grades are kept only in this browser. */
export function useGrades() {
  const [data, setData] = useState<GradeSet | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try { const s = localStorage.getItem(KEY); if (s) setData(JSON.parse(s)); } catch { /* ignore */ }
    setLoaded(true);
  }, []);
  const save = (g: GradeSet | null) => {
    setData(g);
    try { if (g) localStorage.setItem(KEY, JSON.stringify(g)); else localStorage.removeItem(KEY); } catch { /* quota */ }
  };
  return { data, loaded, save };
}
