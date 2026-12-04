import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Exam, TextDoc } from "./analysis";
import { sameDocument, upsertDocument } from "./documents";

type State = { exams: Record<string, Exam>; docs: TextDoc[] };
type Ctx = State & {
  setExam: (e: Exam) => void;
  removeExam: (year: string) => void;
  addDoc: (d: TextDoc) => void;
  removeDoc: (doc: TextDoc) => void;
  assignDocYear: (doc: TextDoc, year: string) => void;
  assignDocPeriod: (doc: TextDoc, period: string) => void;
  examList: Exam[];
};
const C = createContext<Ctx | null>(null);
const KEY = "medanalytics:v2";

/** Only anonymized data is kept, and only in this browser. */
export function MedProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ exams: {}, docs: [] });
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try { localStorage.removeItem("medanalytics:v1"); const s = localStorage.getItem(KEY); if (s) setState(JSON.parse(s)); } catch { /* ignore */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota */ }
  }, [state, loaded]);
  const examList = Object.values(state.exams).sort((a, b) => a.year.localeCompare(b.year));
  return (
    <C.Provider value={{
      ...state, examList,
      setExam: (e) => setState((s) => ({ ...s, exams: { ...s.exams, [e.year]: e } })),
      removeExam: (y) => setState((s) => { const exams = { ...s.exams }; delete exams[y]; return { ...s, exams }; }),
      addDoc: (d) => setState((s) => ({ ...s, docs: upsertDocument(s.docs, d) })),
      removeDoc: (doc) => setState((s) => ({ ...s, docs: s.docs.filter((x) => !sameDocument(x, doc)) })),
      assignDocYear: (doc, year) => setState((s) => ({ ...s, docs: upsertDocument(s.docs.filter((x) => !sameDocument(x, doc)), { ...doc, year }) })),
      assignDocPeriod: (doc, period) => setState((s) => ({ ...s, docs: upsertDocument(s.docs.filter((x) => !sameDocument(x, doc)), { ...doc, period }) })),
    }}>{children}</C.Provider>
  );
}
export function useMed() {
  const c = useContext(C);
  if (!c) throw new Error("MedProvider ausente");
  return c;
}
