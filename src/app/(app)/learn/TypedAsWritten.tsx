"use client";

// A phone must not "correct" what the learner types in the course: the shared engine switches off automatic capitals, this switches off
// autocorrect and the red lines. src/teach is a copy and is never changed here.
import { useEffect } from "react";

export function TypedAsWritten() {
  useEffect(() => {
    const look = () => document.querySelectorAll<HTMLInputElement>(".teach input:not([autocorrect])").forEach((f) => { f.setAttribute("autocorrect", "off"); f.spellcheck = false; });
    look();
    const o = new MutationObserver(look);
    o.observe(document.body, { childList: true, subtree: true });
    return () => o.disconnect();
  }, []);
  return null;
}
