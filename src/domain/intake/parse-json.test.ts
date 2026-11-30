import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { extractJsonText, parseModelJson, repairJson } from "./parse-json";

describe("parseModelJson (Intake Req 4.3, Property 1)", () => {
  it("parses plain JSON, fenced JSON and JSON wrapped in prose", () => {
    expect(parseModelJson('{"a":1}')).toEqual({ ok: true, value: { a: 1 } });
    expect(parseModelJson('```json\n{"a": [1, 2]}\n```')).toEqual({ ok: true, value: { a: [1, 2] } });
    expect(parseModelJson('Here you go:\n{"a": "b"}\nHope that helps!')).toEqual({ ok: true, value: { a: "b" } });
    expect(parseModelJson('<think>hmm {no}</think>{"a":true}')).toEqual({ ok: true, value: { a: true } });
  });

  it("repairs trailing commas, smart quotes and a cut-off tail", () => {
    expect(parseModelJson('{"a": 1, "b": [1, 2,],}')).toEqual({ ok: true, value: { a: 1, b: [1, 2] } });
    const smart = `{${String.fromCharCode(0x201c)}a${String.fromCharCode(0x201d)}: 1}`;
    expect(parseModelJson(smart)).toEqual({ ok: true, value: { a: 1 } });
    expect(parseModelJson('{"clinicians": [{"name": "A"}, {"name": "B"}')).toEqual({
      ok: true,
      value: { clinicians: [{ name: "A" }, { name: "B" }] },
    });
  });

  it("returns a structured failure for non-JSON and non-strings", () => {
    expect(parseModelJson("I can't read this image.")).toMatchObject({ ok: false });
    expect(parseModelJson("")).toMatchObject({ ok: false });
    expect(parseModelJson(42)).toMatchObject({ ok: false });
    expect(parseModelJson(null)).toMatchObject({ ok: false });
  });

  it("property: never throws, for any string", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 300 }), (s) => {
        const r = parseModelJson(s);
        return typeof r.ok === "boolean";
      }),
      { numRuns: 1000 },
    );
  });

  it("property: round-trips any JSON object, even inside fences or prose", () => {
    fc.assert(
      fc.property(
        fc.dictionary(fc.string({ maxLength: 8 }), fc.jsonValue({ maxDepth: 2 })),
        fc.constantFrom((j: string) => j, (j: string) => "```json\n" + j + "\n```", (j: string) => `Result:\n${j}\nDone.`),
        (obj, wrap) => {
          const j = JSON.stringify(obj);
          const r = parseModelJson(wrap(j));
          return r.ok && JSON.stringify(r.value) === j;
        },
      ),
    );
  });

  it("helpers are total", () => {
    fc.assert(fc.property(fc.string(), (s) => typeof extractJsonText(s) === "string" && typeof repairJson(s) === "string"));
  });
});
