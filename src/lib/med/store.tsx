import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Exam, History, TextDoc } from "./analysis";

type State = { exam: Exam | null; history: History | null; docs: TextDoc[] };
type Ctx = State & {
  setExam: (e: Exam | null) => void;
  setHistory: (h: History | null) => void;
  addDoc: (d: TextDoc) => void;
  removeDoc: (name: string) => void;
};
const C = createContext<Ctx | null>(null);
const KEY = "medanalytics:v1";

export function MedProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ exam: null, history: null, docs: [] });
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try { const s = localStorage.getItem(KEY); if (s) setState(JSON.parse(s)); } catch { /* ignore */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota */ }
  }, [state, loaded]);
  return (
    <C.Provider value={{
      ...state,
      setExam: (exam) => setState((s) => ({ ...s, exam })),
      setHistory: (history) => setState((s) => ({ ...s, history })),
      addDoc: (d) => setState((s) => ({ ...s, docs: [...s.docs.filter((x) => x.name !== d.name), d] })),
      removeDoc: (name) => setState((s) => ({ ...s, docs: s.docs.filter((x) => x.name !== name) })),
    }}>{children}</C.Provider>
  );
}
export function useMed() {
  const c = useContext(C);
  if (!c) throw new Error("MedProvider ausente");
  return c;
}
