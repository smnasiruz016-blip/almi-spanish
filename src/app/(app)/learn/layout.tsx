import { TypedAsWritten } from "./TypedAsWritten";

// The course pages. The shared teaching engine (src/teach) is a copy and is never changed here; where it names a fill colour for text,
// globals.css gives these pages this site's readable text colour (.teach, checked by scripts/gates/rr400-health-gate.mjs).
export default function LearnLayout({ children }: { children: React.ReactNode }) {
  return <><div className="teach">{children}</div><TypedAsWritten /></>;
}
