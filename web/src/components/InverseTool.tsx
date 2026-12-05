"use client";

import { useState, type FormEvent } from "react";
import { CRTInputError, egcdLines, mod, modInverse, parseInt_ } from "@/engine/crt";

type Outcome = { a: bigint; m: bigint; inv: bigint; lines: string[] } | { error: string };

function run(aText: string, mText: string): Outcome {
  try {
    const a = parseInt_(aText, "a");
    const m = parseInt_(mText, "m");
    const inv = modInverse(a, m);
    return { a, m, inv, lines: m > 1n ? egcdLines(mod(a, m), m) : [] };
  } catch (error) {
    if (error instanceof CRTInputError) return { error: error.message };
    throw error;
  }
}

const control =
  "h-11 w-full rounded-md border border-border bg-background px-3 font-mono text-base text-foreground transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 sm:text-sm";

/** Menu option 3 of the Python program: a⁻¹ (mod m) by the Extended Euclidean Algorithm. */
export default function InverseTool() {
  const [a, setA] = useState("35");
  const [m, setM] = useState("3");
  const [out, setOut] = useState<Outcome>(() => run("35", "3"));

  function submit(event: FormEvent) {
    event.preventDefault();
    setOut(run(a, m));
  }

  return (
    <section aria-labelledby="inverse-title" className="mt-6 rounded-lg border border-border bg-surface p-5 sm:p-6">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">Helper</p>
      <h2 id="inverse-title" className="mt-2 text-xl font-semibold tracking-tight">
        Modular inverse (Extended Euclidean Algorithm)
      </h2>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
        Finds a⁻¹ (mod m), the number y with a·y ≡ 1 (mod m). It exists only when gcd(a, m) = 1.
      </p>

      <form onSubmit={submit} noValidate className="mt-5 flex flex-wrap items-end gap-3">
        <label className="flex min-w-24 flex-1 flex-col gap-1.5">
          <span className="text-xs font-medium text-muted">a</span>
          <input inputMode="numeric" value={a} onChange={(e) => setA(e.target.value)} className={control} />
        </label>
        <label className="flex min-w-24 flex-1 flex-col gap-1.5">
          <span className="text-xs font-medium text-muted">m</span>
          <input inputMode="numeric" value={m} onChange={(e) => setM(e.target.value)} className={control} />
        </label>
        <button
          type="submit"
          className="h-11 rounded-md bg-accent px-6 text-sm font-medium text-background transition-opacity hover:opacity-90"
        >
          Find inverse
        </button>
      </form>

      {"error" in out ? (
        <p role="alert" className="mt-4 text-sm text-red-700 dark:text-red-400">
          {out.error}
        </p>
      ) : (
        <div className="mt-4 rounded-lg border border-border bg-background p-4">
          <p className="text-lg font-semibold [overflow-wrap:anywhere]">
            {out.a.toString()}⁻¹ ≡ {out.inv.toString()} (mod {out.m.toString()})
          </p>
          <p className="mt-1 font-mono text-xs text-muted [overflow-wrap:anywhere]">
            check: {out.a.toString()}·{out.inv.toString()} mod {out.m.toString()} = {mod(out.a * out.inv, out.m).toString()}
          </p>
          {out.lines.length > 0 && (
            <pre className="mt-3 overflow-x-auto rounded-md bg-surface p-3 font-mono text-[12.5px] leading-relaxed">
              {out.lines.join("\n")}
            </pre>
          )}
        </div>
      )}
    </section>
  );
}
