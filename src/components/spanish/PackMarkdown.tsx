// RR-425 · shows a pack's own blocks exactly as written: headings, paragraphs, lists, quotes and tables, with the pack's light
// markdown (**bold**, *italic*). Rendered as React elements, never as raw HTML. No server-only import, so the task page (server) and
// the model view (client, after submit) both use it.
import type { ReactNode } from "react";
import type { Block } from "@/lib/rr425/packs";

export function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(m[1] !== undefined ? <strong key={k++}>{m[1]}</strong> : <em key={k++}>{m[2]}</em>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function One({ b }: { b: Block }) {
  switch (b.t) {
    case "h":
      return b.level <= 2 ? <h3 className="mt-4 text-base font-semibold text-almi-ink">{inline(b.text)}</h3> : <h4 className="mt-3 text-sm font-semibold text-almi-ink">{inline(b.text)}</h4>;
    case "p":
      return <p className="whitespace-pre-line text-sm leading-relaxed text-almi-ink">{inline(b.text)}</p>;
    case "quote":
      return <blockquote className="space-y-2 border-l-4 border-almi-accent/50 bg-almi-bg px-4 py-3"><PackMarkdown blocks={b.blocks} /></blockquote>;
    case "list":
      return (
        <ul className="space-y-1 text-sm text-almi-ink">
          {b.items.map((it, i) => (
            <li key={i} className="flex gap-2" style={{ paddingLeft: `${it.depth * 1.25}rem` }}>
              <span aria-hidden className="text-almi-text-muted">{it.ordered ? `${i + 1}.` : "•"}</span>
              <span>{inline(it.text)}</span>
            </li>
          ))}
        </ul>
      );
    case "table":
      return (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[18rem] border-collapse text-left text-sm">
            <thead>
              <tr>{b.head.map((h, i) => <th key={i} className="border-b border-almi-bg-peach px-2 py-1 font-semibold text-almi-ink">{inline(h)}</th>)}</tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i} className="align-top">{r.map((c, j) => <td key={j} className="border-b border-almi-bg-peach/60 px-2 py-1 text-almi-ink">{inline(c)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return null;
  }
}

export function PackMarkdown({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-3" lang="es">
      {blocks.map((b, i) => <One key={i} b={b} />)}
    </div>
  );
}
