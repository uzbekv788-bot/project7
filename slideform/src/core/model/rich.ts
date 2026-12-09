import type { Paragraph, Run } from "./types";

/** Parses inline **bold** and *italic* markers into runs. Unmatched markers are kept as text. */
export function parseInline(source: string): Run[] {
  const runs: Run[] = [];
  const re = /(\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source))) {
    if (m.index > last) runs.push({ text: source.slice(last, m.index) });
    if (m[2] !== undefined) runs.push({ text: m[2], bold: true });
    else runs.push({ text: m[3], italic: true });
    last = m.index + m[0].length;
  }
  if (last < source.length) runs.push({ text: source.slice(last) });
  return runs.length ? runs : [{ text: "" }];
}

export function textToParagraphs(text: string, list?: Paragraph["list"]): Paragraph[] {
  return text
    .split(/\n{2,}|\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => ({ runs: parseInline(p), list }));
}

export function bulletsToParagraphs(items: string[], list: Paragraph["list"] = "bullet"): Paragraph[] {
  return items.filter((s) => s.trim()).map((s) => ({ runs: parseInline(s.trim()), list }));
}

export function paragraphsToPlain(paragraphs: Paragraph[]): string {
  return paragraphs.map((p) => p.runs.map((r) => r.text).join("")).join("\n");
}

/** Serialises runs back to the inline markdown used in SlideContent. */
export function runsToInline(runs: Run[]): string {
  return runs.map((r) => (r.bold ? `**${r.text}**` : r.italic ? `*${r.text}*` : r.text)).join("");
}
