import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as crt from "../src/engine/crt";

type Expect = Record<string, unknown>;
type Case = { kind: "system" | "inverse"; a: string[] | string; m: string[] | string; expect: Expect };

const cases: Case[] = JSON.parse(readFileSync(new URL("../../shared/cases.json", import.meta.url), "utf8"));
const str = (v: bigint | null) => (v === null ? null : v.toString());

describe("matches the Python program on every shared case", () => {
  cases.forEach((c, i) => {
    it(`case ${i}: ${c.kind} ${JSON.stringify(c.a)} / ${JSON.stringify(c.m)}`, () => {
      if (c.kind === "inverse") {
        try {
          const a = crt.parseInt_(c.a as string, "a");
          const m = crt.parseInt_(c.m as string, "m");
          const value = crt.modInverse(a, m);
          const lines = m > 1n ? crt.egcdLines(crt.mod(a, m), m) : [];
          expect({ value: value.toString(), lines }).toEqual(c.expect);
        } catch (e) {
          if (!(e instanceof crt.CRTInputError)) throw e;
          expect({ error: e.message }).toEqual(c.expect);
        }
        return;
      }
      const a = c.a as string[];
      const m = c.m as string[];
      try {
        const r = crt.solveText(a, m);
        const reduced = a.map((t, k) => crt.mod(crt.parseInt_(t, ""), crt.parseInt_(m[k], "")).toString());
        expect({
          consistent: r.consistent,
          x: str(r.x),
          modulus: str(r.modulus),
          product: r.product.toString(),
          coprime: r.coprime,
          reduced,
          steps: r.steps,
          reason: r.reason,
        }).toEqual(c.expect);
        if (r.x !== null) {
          const nums = a.map((t) => crt.parseInt_(t, ""));
          expect(crt.verify(nums, m.map((t) => crt.parseInt_(t, "")), r.x)).toBe(true);
        }
      } catch (e) {
        if (!(e instanceof crt.CRTInputError)) throw e;
        expect({ error: e.message }).toEqual(c.expect);
      }
    });
  });
});

describe("the five demo answers", () => {
  it("gives 23, 1731, 47, none, 49", () => {
    const x = (a: string[], m: string[]) => str(crt.solveText(a, m).x);
    expect(x(["2", "3", "2"], ["3", "5", "7"])).toBe("23");
    expect(x(["1", "2", "3", "4"], ["5", "7", "9", "11"])).toBe("1731");
    expect(x(["3", "5", "7"], ["4", "6", "10"])).toBe("47");
    expect(x(["1", "2"], ["4", "6"])).toBe(null);
    expect(x(["-1", "25", "4"], ["10", "12", "1"])).toBe("49");
  });

  it("lists every solution below the product", () => {
    const r = crt.solveText(["3", "5", "7"], ["4", "6", "10"]);
    expect(crt.solutionsBelowProduct(r).map(String)).toEqual(["47", "107", "167", "227"]);
    expect(crt.solutionCount(r)).toBe(4n);
  });
});
