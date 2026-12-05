"use client";

import { useState, type FormEvent } from "react";
import {
  CRTInputError,
  mod,
  parseInt_,
  solutionCount,
  solutionsBelowProduct,
  solveText,
  verify,
  type CRTResult,
} from "@/engine/crt";

type Row = { a: string; m: string };
type Example = { label: string; note: string; rows: Row[] };

const rows = (a: string[], m: string[]) => a.map((v, i) => ({ a: v, m: m[i] }));

/** The five test cases from the assignment demo, plus one bad input. */
export const EXAMPLES: Example[] = [
  { label: "Test 1", note: "Coprime (Sun Zi)", rows: rows(["2", "3", "2"], ["3", "5", "7"]) },
  { label: "Test 2", note: "Coprime, 4 congruences", rows: rows(["1", "2", "3", "4"], ["5", "7", "9", "11"]) },
  { label: "Test 3", note: "Non-coprime, compatible", rows: rows(["3", "5", "7"], ["4", "6", "10"]) },
  { label: "Test 4", note: "Non-coprime, inconsistent", rows: rows(["1", "2"], ["4", "6"]) },
  { label: "Test 5", note: "Edge cases", rows: rows(["-1", "25", "4"], ["10", "12", "1"]) },
  { label: "Bad input", note: "Modulus 0", rows: rows(["1", "2"], ["0", "5"]) },
];

const MAX_ROWS = 50;
const SHOW_SOLUTIONS = 12;

type Outcome =
  | { kind: "ok"; result: CRTResult; rows: Row[] }
  | { kind: "error"; message: string };

function run(input: Row[]): Outcome {
  try {
    const result = solveText(
      input.map((r) => r.a),
      input.map((r) => r.m),
    );
    return { kind: "ok", result, rows: input };
  } catch (error) {
    if (error instanceof CRTInputError) return { kind: "error", message: error.message };
    throw error;
  }
}

const control =
  "h-11 w-full min-w-0 rounded-md border border-border bg-background px-3 font-mono text-base text-foreground transition-colors placeholder:text-muted/50 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 sm:text-sm";

function ResultView({ outcome }: { outcome: Outcome }) {
  if (outcome.kind === "error") {
    return (
      <div role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 px-5 py-4 dark:border-red-900 dark:bg-red-950/40">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-red-700 dark:text-red-400">
          Invalid input
        </p>
        <p className="mt-2 text-sm text-red-800 dark:text-red-300">{outcome.message}</p>
      </div>
    );
  }

  const { result: r, rows: input } = outcome;
  const a = input.map((row) => parseInt_(row.a, ""));
  const m = input.map((row) => parseInt_(row.m, ""));
  const reduced = a.map((v, i) => mod(v, m[i]));
  const changed = reduced.some((v, i) => v !== a[i]);
  const sols = solutionsBelowProduct(r, SHOW_SOLUTIONS);
  const count = solutionCount(r);

  return (
    <section aria-label="Solution" className="mt-4 overflow-hidden rounded-lg border border-border">
      <header className="px-5 py-5 sm:px-6">
        <h3 className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-muted">Solution</h3>
        {r.consistent ? (
          <>
            <p className="mt-3 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-3xl">
              x ≡ {r.x!.toString()} (mod {r.modulus!.toString()})
            </p>
            <dl className="mt-3 space-y-1.5 text-sm leading-relaxed text-muted">
              <div>
                <dt className="inline">Smallest non-negative solution: </dt>
                <dd className="inline font-mono text-foreground [overflow-wrap:anywhere]">x = {r.x!.toString()}</dd>
              </div>
              {r.coprime ? (
                <div>The moduli are pairwise coprime, so the answer is unique modulo the product M = {r.product.toString()}.</div>
              ) : (
                <div className="[overflow-wrap:anywhere]">
                  Unique modulo lcm = {r.modulus!.toString()}. Modulo the product M = {r.product.toString()} there{" "}
                  {count === 1n ? "is 1 solution" : `are ${count} solutions`}:{" "}
                  <span className="font-mono text-foreground">
                    {sols.join(", ")}
                    {count > BigInt(sols.length) ? ", …" : ""}
                  </span>
                </div>
              )}
              <div className="[overflow-wrap:anywhere]">
                Check:{" "}
                <span className="font-mono">
                  {m.map((mi) => `${r.x} mod ${mi} = ${mod(r.x!, mi)}`).join(", ")}
                </span>{" "}
                {verify(a, m, r.x!) ? (
                  <span className="font-medium text-emerald-600 dark:text-emerald-400">✓ verified</span>
                ) : (
                  <span className="font-medium text-red-600">✗ failed</span>
                )}
              </div>
            </dl>
          </>
        ) : (
          <>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-red-600 dark:text-red-400 sm:text-3xl">
              No solution
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted [overflow-wrap:anywhere]">
              The system is inconsistent: {r.reason}.
            </p>
          </>
        )}
      </header>

      {changed && (
        <div className="border-t border-border px-5 py-4 sm:px-6">
          <h4 className="text-sm font-medium">Residues reduced into 0 … m − 1</h4>
          <div className="mt-2 space-y-1 font-mono text-[13px]">
            {reduced.map((v, i) => (
              <p key={i}>
                x ≡ {v.toString()} (mod {m[i].toString()})
              </p>
            ))}
          </div>
        </div>
      )}

      <div className="border-t border-border px-5 py-4 sm:px-6">
        <h4 className="text-sm font-medium">Working (same output as crt_solver.py)</h4>
        <pre className="mt-3 overflow-x-auto rounded-md bg-surface p-4 font-mono text-[12.5px] leading-relaxed text-foreground">
          {r.steps.map((line, i) => {
            const bad = line.includes("INCONSISTENT");
            const head = /^(Step \d|gcd\(|Moduli are|  Merge)/.test(line);
            return (
              <span
                key={i}
                className={`block ${bad ? "text-red-600 dark:text-red-400" : head ? "font-semibold" : ""}`}
              >
                {line}
              </span>
            );
          })}
        </pre>
      </div>
    </section>
  );
}

export default function Solver() {
  const [input, setInput] = useState<Row[]>(EXAMPLES[0].rows);
  const [outcome, setOutcome] = useState<Outcome>(() => run(EXAMPLES[0].rows));
  const [active, setActive] = useState<string | null>(EXAMPLES[0].label);

  function edit(i: number, key: keyof Row, value: string) {
    setInput(input.map((row, k) => (k === i ? { ...row, [key]: value } : row)));
    setActive(null);
  }

  function load(example: Example) {
    setInput(example.rows);
    setOutcome(run(example.rows));
    setActive(example.label);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setOutcome(run(input));
  }

  return (
    <section aria-labelledby="solver-title" className="rounded-lg border border-border bg-surface p-5 sm:p-6">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">Solver</p>
      <h2 id="solver-title" className="mt-2 text-xl font-semibold tracking-tight">
        System of linear congruences
      </h2>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
        Type each congruence x ≡ a (mod m). Coprime moduli use the classic CRT formula; moduli that share a
        factor are merged two at a time, which only works when gcd(m, n) divides b − a. Every modular inverse
        comes from the Extended Euclidean Algorithm.
      </p>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Examples">
        {EXAMPLES.map((ex) => (
          <button
            key={ex.label}
            type="button"
            onClick={() => load(ex)}
            aria-pressed={active === ex.label}
            className={`rounded-md border px-3 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              active === ex.label
                ? "border-accent bg-accent-soft text-foreground"
                : "border-border bg-background text-muted hover:border-accent hover:text-foreground"
            }`}
          >
            <span className="font-medium">{ex.label}</span>
            <span className="text-muted"> · {ex.note}</span>
          </button>
        ))}
      </div>

      <form onSubmit={submit} noValidate className="mt-5">
        <ol className="space-y-2">
          {input.map((row, i) => (
            <li key={i} className="flex items-center gap-2 font-mono text-sm">
              <span className="w-6 shrink-0 text-right text-xs text-muted">{i + 1}.</span>
              <span className="shrink-0">x ≡</span>
              <input
                aria-label={`residue a${i + 1}`}
                inputMode="numeric"
                value={row.a}
                onChange={(e) => edit(i, "a", e.target.value)}
                placeholder="a"
                className={`${control} max-w-32`}
              />
              <span className="shrink-0">(mod</span>
              <input
                aria-label={`modulus m${i + 1}`}
                inputMode="numeric"
                value={row.m}
                onChange={(e) => edit(i, "m", e.target.value)}
                placeholder="m"
                className={`${control} max-w-32`}
              />
              <span className="shrink-0">)</span>
              <button
                type="button"
                onClick={() => {
                  setInput(input.filter((_, k) => k !== i));
                  setActive(null);
                }}
                disabled={input.length === 1}
                aria-label={`Remove congruence ${i + 1}`}
                className="ml-1 rounded-md p-2 text-muted transition-colors hover:text-red-600 disabled:opacity-30 disabled:hover:text-muted"
              >
                ✕
              </button>
            </li>
          ))}
        </ol>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="submit"
            className="h-11 rounded-md bg-accent px-6 text-sm font-medium text-background transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Solve
          </button>
          <button
            type="button"
            onClick={() => {
              setInput([...input, { a: "", m: "" }]);
              setActive(null);
            }}
            disabled={input.length >= MAX_ROWS}
            className="h-11 rounded-md border border-border bg-background px-4 text-sm font-medium text-muted transition-colors hover:border-accent hover:text-foreground disabled:opacity-40"
          >
            + Add congruence
          </button>
        </div>
      </form>

      <ResultView outcome={outcome} />
    </section>
  );
}
