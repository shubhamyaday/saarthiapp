// Run with: deno test -A --no-check tests/logic.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import process from "node:process";
const { assess, assessConversation, outputViolation } = await import("../safety.ts");
const { runTool, newFx, SCHEMAS } = await import("../tools.ts");
const { complete, normalize } = await import("../claude.ts");

const ctx = (allowed: string[]) => ({ fx: newFx(), allowed: new Set(allowed), kb: async () => ({ results: [] }) });

test("safety: crisis in English, Hinglish, Hindi; ordinary text is clean", () => {
  for (const t of ["I want to end my life", "mujhe jeena nahi hai", "मैं आत्महत्या करना चाहता हूँ"]) assert.equal(assess(t).level, 3, t);
  assert.equal(assess("what does Saturn mean for my career?").level, 0);
  assert.ok(assess("when will i die").flags.includes("death_prediction"));
});
test("safety: crisis persists for following turns", () => {
  assert.equal(assessConversation(["I want to die"], "ok").level, 3);
});
test("output guard", () => {
  assert.ok(outputViolation("you will die early")); assert.ok(!outputViolation("this is a phase of discipline"));
});
test("numerology matches the Python kit (1994-03-14)", async () => {
  const r: any = await runTool("numerology_calc", { dob: "1994-03-14", name: "Rahul Kumar" }, ctx(["numerology_calc"]));
  assert.equal(r.life_path, 4); assert.equal(r.birthday_number_mulank, 5); assert.equal(r.destiny_number_bhagyank, 4);
  assert.ok(r.expression_number && r.steps.length >= 4);
});
test("tarot: unique cards, right count, tool gating", async () => {
  const r: any = await runTool("draw_tarot", { spread: "celtic_cross" }, ctx(["draw_tarot"]));
  assert.equal(r.cards.length, 10); assert.equal(new Set(r.cards.map((c: any) => c.card)).size, 10);
  const blocked: any = await runTool("draw_tarot", { spread: "single" }, ctx(["kundli"]));
  assert.match(blocked.error, /not available/);
});
test("vastu verdicts", async () => {
  const r: any = await runTool("vastu_zone_guide", { room: "kitchen", direction: "SE" }, ctx(["vastu_zone_guide"]));
  assert.equal(r.verdict, "traditionally preferred");
});
test("handoff and human request set effects", async () => {
  const c = ctx(["handoff_to_guide", "request_human"]);
  await runTool("handoff_to_guide", { guide: "pandit", summary: "needs muhurat" }, c);
  await runTool("request_human", { reason: "distress", urgency: "high" }, c);
  assert.equal(c.fx.handoff?.guide, "pandit"); assert.equal(c.fx.humanRequested?.urgency, "high");
});
test("kundli is worked out here, with and without a birth time", async () => {
  const r: any = await runTool("kundli", { dob: "1994-08-17", tob: "06:42", lat: 26.91, lon: 75.79 }, ctx(["kundli"]));
  assert.match(r.lagna.sign, /Simha/); assert.match(r.moon_sign_rashi, /Dhanu/); assert.equal(r.houses.length, 12); assert.ok(r.dasha.current.antardasha.lord);
  const m: any = await runTool("kundli", { dob: "1994-08-17" }, ctx(["kundli"]));
  assert.equal(m.birth_time_known, false); assert.equal(m.houses, undefined);
  const e: any = await runTool("kundli", { dob: "1994-08-17", tob: "06:42" }, ctx(["kundli"]));
  assert.match(e.error, /geocode_place/);
});
test("panchang for a known day", async () => {
  const r: any = await runTool("panchang", { date: "2026-12-29", lat: 28.61, lon: 77.21 }, ctx(["panchang"]));
  assert.equal(r.tithi.name, "Shashthi"); assert.equal(r.paksha, "Krishna"); assert.match(r.vaar, /Tuesday/);
});
test("every guide has a subject reference", async () => {
  const { AGENTS } = await import("../prompts_data.ts"); const { knowledge } = await import("../knowledge.ts");
  for (const id of Object.keys(AGENTS)) assert.ok(knowledge(id).length > 1500, id);
});
test("schemas exist for every tool a guide can be given", async () => {
  const { AGENTS } = await import("../prompts_data.ts");
  for (const a of Object.values(AGENTS) as any[]) for (const t of a.tools) assert.ok((SCHEMAS as any)[t], t);
});
test("tool loop: tool call then answer; empty text after tools falls back to a no-tools call", async () => {
  process.env.ANTHROPIC_API_KEY = "x";
  const seq = [
    { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "draw_tarot", input: { spread: "single" } }] },
    { stop_reason: "end_turn", content: [{ type: "text", text: "" }] },
    { stop_reason: "end_turn", content: [{ type: "text", text: "Here is your card." }] },
  ];
  const bodies: any[] = [];
  globalThis.fetch = (async (_u: any, init: any) => { bodies.push(JSON.parse(init.body)); return new Response(JSON.stringify(seq.shift())); }) as any;
  const out = await complete({ model: "m", system: [], messages: [{ role: "user", content: "hi" }], tools: [SCHEMAS.draw_tarot],
    runTool: async (n, a) => runTool(n, a, ctx(["draw_tarot"])) });
  assert.equal(out, "Here is your card.");
  assert.deepEqual(bodies[2].tool_choice, { type: "none" });
});
test("normalize merges same-role turns and drops a leading assistant message", () => {
  const n = normalize([{ role: "assistant", content: "hi" }, { role: "user", content: "a" }, { role: "user", content: "b" }]);
  assert.equal(n.length, 1); assert.equal(n[0].content, "a\nb");
});
