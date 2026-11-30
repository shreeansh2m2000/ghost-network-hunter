// Pure: turns a vision model's text reply into a JSON value. Never throws.
// Imported by api/extract.ts, so relative imports in this folder use explicit ".js" extensions.

export type ParseJsonResult = { ok: true; value: unknown } | { ok: false; error: string };

/** Strips reasoning blocks, Markdown code fences and any prose around the outermost JSON object or array. */
export function extractJsonText(text: string): string {
  let s = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fence = /```(?:json|JSON)?\s*([\s\S]*?)```/.exec(s);
  if (fence?.[1] !== undefined) s = fence[1].trim();
  const firstObj = s.indexOf("{");
  const firstArr = s.indexOf("[");
  const starts = [firstObj, firstArr].filter((i) => i >= 0);
  if (starts.length === 0) return s;
  const start = Math.min(...starts);
  const close = s[start] === "{" ? "}" : "]";
  const end = s.lastIndexOf(close);
  return end > start ? s.slice(start, end + 1) : s.slice(start);
}

const cc = (...codes: number[]) => String.fromCharCode(...codes);
const BOM = new RegExp(`^${cc(0xfeff)}`);
const SMART_DOUBLE = new RegExp(`[${cc(0x201c, 0x201d, 0x201e, 0x201f)}]`, "g");
const SMART_SINGLE = new RegExp(`[${cc(0x2018, 0x2019)}]`, "g");

/** Repairs trivial JSON mistakes: smart quotes, trailing commas, a BOM, and missing closing brackets. */
export function repairJson(s: string): string {
  let out = s
    .replace(BOM, "")
    .replace(SMART_DOUBLE, String.fromCharCode(34))
    .replace(SMART_SINGLE, String.fromCharCode(39))
    .replace(/,\s*([}\]])/g, "$1");
  // Close any brackets left open (e.g. a reply cut off by max_tokens, after a complete value).
  const stack: string[] = [];
  let inStr = false;
  let esc = false;
  for (const ch of out) {
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") stack.push("}");
    else if (ch === "[") stack.push("]");
    else if ((ch === "}" || ch === "]") && stack[stack.length - 1] === ch) stack.pop();
  }
  if (!inStr && stack.length > 0 && stack.length <= 8) {
    out = out.replace(/,\s*$/, "") + stack.reverse().join("");
  }
  return out;
}

/** Parses model output as JSON, after stripping fences and repairing trivial issues. Never throws. */
export function parseModelJson(text: unknown): ParseJsonResult {
  try {
    if (typeof text !== "string" || text.trim() === "") return { ok: false, error: "The reply was empty." };
    const core = extractJsonText(text);
    for (const candidate of [core, repairJson(core)]) {
      try {
        return { ok: true, value: JSON.parse(candidate) as unknown };
      } catch {
        // try the next candidate
      }
    }
    return { ok: false, error: "The reply wasn't valid JSON." };
  } catch {
    return { ok: false, error: "The reply couldn't be read." };
  }
}
