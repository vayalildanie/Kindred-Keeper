/** Roll history for export (v1.01): receipts appended as YAML comments, so the file still opens unchanged. */
export interface HistoryLine {
  input: string;
  text: string;
  time: number;
}

const pad = (n: number) => String(n).padStart(2, "0");
const clock = (t: number) => {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const day = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const oneLine = (s: string) => s.replace(/\s*[\r\n]+\s*/g, " ").trim();

/** `entries` newest first (as the log keeps them); written oldest first. */
export function withHistory(text: string, entries: readonly HistoryLine[], now: number = Date.now()): string {
  if (entries.length === 0) return text;
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = [
    `# --- Roll history, exported ${day(now)} ${clock(now)} (comments only; the app ignores them) ---`,
    ...[...entries].reverse().map((e) => `# ${clock(e.time)}  ${oneLine(e.input)}  →  ${oneLine(e.text)}`),
  ];
  const body = text.endsWith("\n") ? text : text + eol;
  return body + eol + lines.join(eol) + eol;
}
