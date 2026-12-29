const API = "https://api.anthropic.com/v1/messages";

export type Msg = { role: "user" | "assistant"; content: unknown };

async function call(body: Record<string, unknown>): Promise<any> {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
  const r = await fetch(API, {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`anthropic ${r.status}`);
  return r.json();
}

const textOf = (content: any[]) => (content ?? []).filter((b) => b.type === "text").map((b) => b.text).join("").trim();

// Merge same-role neighbours and make sure the list starts with a user turn (API requirement).
export function normalize(msgs: Msg[]): Msg[] {
  const out: Msg[] = [];
  for (const m of msgs) {
    const last = out[out.length - 1];
    if (last && last.role === m.role && typeof last.content === "string" && typeof m.content === "string") last.content += "\n" + m.content;
    else out.push({ ...m });
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}

export async function complete(o: {
  model: string; system: unknown[]; messages: Msg[]; tools: unknown[];
  runTool: (name: string, input: any) => Promise<unknown>; maxRounds?: number; maxTokens?: number;
}): Promise<string> {
  const messages = [...o.messages];
  const base = { model: o.model, max_tokens: o.maxTokens ?? 1100, system: o.system, ...(o.tools.length ? { tools: o.tools } : {}) };
  for (let round = 0; round < (o.maxRounds ?? 5); round++) {
    const res = await call({ ...base, messages });
    const uses = (res.content ?? []).filter((b: any) => b.type === "tool_use");
    if (!uses.length || res.stop_reason !== "tool_use") {
      const t = textOf(res.content);
      if (t) return t;
      if (!uses.length && round === 0) return "";
      break;
    }
    messages.push({ role: "assistant", content: res.content });
    const results = [];
    for (const u of uses) {
      let out: unknown;
      try { out = await o.runTool(u.name, u.input ?? {}); } catch (e) { out = { error: String(e).slice(0, 200) }; }
      results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(out) });
    }
    messages.push({ role: "user", content: results });
  }
  // Tools ran but no words came back: ask once, with tools switched off, for a plain answer.
  if (o.tools.length) {
    const res = await call({ ...base, tool_choice: { type: "none" }, messages: [...messages, { role: "user", content: "Now answer the user in plain words, using what you have found." }] });
    return textOf(res.content);
  }
  return "";
}

export async function classify(model: string, system: string, text: string): Promise<boolean> {
  try {
    const res = await call({ model, max_tokens: 60, system, messages: [{ role: "user", content: text.slice(0, 1500) }] });
    const raw = textOf(res.content);
    const j = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    return j.risk === true;
  } catch { return false; }
}
