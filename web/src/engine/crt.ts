/**
 * Chinese Remainder Theorem solver — a line-for-line TypeScript port of crt_solver.py.
 * BigInt everywhere, so huge moduli stay exact. Every step string matches the Python
 * program word for word (checked against shared/cases.json by the tests).
 */

export class CRTInputError extends Error {}

/** Python's a // b (rounds toward −∞). */
const floorDiv = (a: bigint, b: bigint) => {
  const q = a / b;
  return (a % b !== 0n && (a < 0n) !== (b < 0n)) ? q - 1n : q;
};
/** Python's a % b (result takes the sign of b). */
export const mod = (a: bigint, b: bigint) => a - b * floorDiv(a, b);

// ---------------------------------------------------------------------------
// 1. Extended Euclidean Algorithm and modular inverse
// ---------------------------------------------------------------------------

/** [g, s, t] with g = gcd(a, b) = s·a + t·b. */
export function extendedGcd(a: bigint, b: bigint): [bigint, bigint, bigint] {
  let [oldR, r] = [a, b];
  let [oldS, s] = [1n, 0n];
  let [oldT, t] = [0n, 1n];
  while (r !== 0n) {
    const q = floorDiv(oldR, r);
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
    [oldT, t] = [t, oldT - q * t];
  }
  if (oldR < 0n) [oldR, oldS, oldT] = [-oldR, -oldS, -oldT];
  return [oldR, oldS, oldT];
}

/** Division steps [dividend, divisor, quotient, remainder]. */
export function extendedGcdSteps(a: bigint, b: bigint): [bigint, bigint, bigint, bigint][] {
  const rows: [bigint, bigint, bigint, bigint][] = [];
  while (b !== 0n) {
    const q = floorDiv(a, b);
    const r = a - q * b;
    rows.push([a, b, q, r]);
    [a, b] = [b, r];
  }
  return rows;
}

export function modInverse(a: bigint, m: bigint): bigint {
  if (m < 1n) throw new CRTInputError(`modulus must be a positive integer, got ${m}`);
  if (m === 1n) return 0n;
  const [g, s] = extendedGcd(mod(a, m), m);
  if (g !== 1n) throw new CRTInputError(`${a} has no inverse modulo ${m} (gcd = ${g})`);
  return mod(s, m);
}

export const gcd = (a: bigint, b: bigint) => extendedGcd(a, b)[0];
export const lcm = (a: bigint, b: bigint) => floorDiv(a, gcd(a, b)) * b;

// ---------------------------------------------------------------------------
// 2. Input validation
// ---------------------------------------------------------------------------

export function parseInt_(text: string, what: string): bigint {
  const cleaned = text.trim().replace(/[,_]/g, "");
  if (cleaned === "") throw new CRTInputError(`${what} is empty - please type a whole number`);
  if (!/^[+-]?[0-9]+$/.test(cleaned))
    throw new CRTInputError(`${what} must be a whole number, got '${text.trim()}'`);
  return BigInt(cleaned.replace(/^\+/, ""));
}

export function validateSystem(residues: bigint[], moduli: bigint[]): [bigint[], bigint[]] {
  if (residues.length === 0) throw new CRTInputError("the system needs at least one congruence");
  if (residues.length !== moduli.length)
    throw new CRTInputError(
      `${residues.length} residues but ${moduli.length} moduli - each congruence needs both`,
    );
  const outA: bigint[] = [];
  const outM: bigint[] = [];
  residues.forEach((a, idx) => {
    const m = moduli[idx];
    const i = idx + 1;
    if (m === 0n) throw new CRTInputError(`modulus m${i} is 0 - a congruence modulo 0 is undefined`);
    if (m < 0n) throw new CRTInputError(`modulus m${i} = ${m} is negative - moduli must be positive`);
    outA.push(mod(a, m));
    outM.push(m);
  });
  return [outA, outM];
}

// ---------------------------------------------------------------------------
// 3. The solver
// ---------------------------------------------------------------------------

export type CRTResult = {
  consistent: boolean;
  x: bigint | null; // smallest non-negative solution
  modulus: bigint | null; // the answer is unique modulo this (the lcm)
  product: bigint; // M = m1·m2·…·mk
  coprime: boolean;
  steps: string[];
  reason: string;
};

/** All solutions in [0, M), at most `limit` of them. */
export function solutionsBelowProduct(r: CRTResult, limit = Infinity): bigint[] {
  if (!r.consistent || r.x === null || r.modulus === null) return [];
  const out: bigint[] = [];
  for (let v = r.x; v < r.product && out.length < limit; v += r.modulus) out.push(v);
  return out;
}

export const solutionCount = (r: CRTResult) =>
  r.consistent && r.modulus ? r.product / r.modulus : 0n;

export function pairwiseCoprime(moduli: bigint[]): [boolean, [bigint, bigint, bigint] | null] {
  for (let i = 0; i < moduli.length; i++)
    for (let j = i + 1; j < moduli.length; j++) {
      const g = gcd(moduli[i], moduli[j]);
      if (g !== 1n) return [false, [moduli[i], moduli[j], g]];
    }
  return [true, null];
}

/** Extended Euclid trace used to find a⁻¹ (mod m). */
export function egcdLines(a: bigint, m: bigint): string[] {
  const lines = extendedGcdSteps(m, a).map(
    ([dividend, divisor, q, r]) => `        ${dividend} = ${q}·${divisor} + ${r}`,
  );
  const [g, s, t] = extendedGcd(a, m);
  lines.push(`        back-substitute: ${g} = (${s})·${a} + (${t})·${m}  ->  ${a}⁻¹ ≡ ${mod(s, m)} (mod ${m})`);
  return lines;
}

const product = (xs: bigint[]) => xs.reduce((p, v) => p * v, 1n);

export function solveCoprime(a: bigint[], m: bigint[]): CRTResult {
  const M = product(m);
  const steps = [`Step 1. M = ${m.join(" · ")} = ${M}`];
  let total = 0n;
  steps.push("Step 2. For each congruence: Mi = M / mi, yi = Mi⁻¹ (mod mi) by Extended Euclid");
  a.forEach((ai, idx) => {
    const mi = m[idx];
    const i = idx + 1;
    const Mi = M / mi;
    const yi = modInverse(Mi, mi);
    steps.push(`  i=${i}: M${i} = ${M}/${mi} = ${Mi};  ${Mi} mod ${mi} = ${mod(Mi, mi)}`);
    if (mi > 1n) steps.push(...egcdLines(mod(Mi, mi), mi));
    steps.push(`        y${i} = ${yi}   (check: ${Mi}·${yi} = ${Mi * yi} ≡ ${mod(Mi * yi, mi)} mod ${mi})`);
    const term = ai * Mi * yi;
    steps.push(`        a${i}·M${i}·y${i} = ${ai}·${Mi}·${yi} = ${term}`);
    total += term;
  });
  const x = mod(total, M);
  steps.push(`Step 3. x = Σ ai·Mi·yi = ${total} ≡ ${x} (mod ${M})`);
  return { consistent: true, x, modulus: M, product: M, coprime: true, steps, reason: "" };
}

export function solveGeneral(a: bigint[], m: bigint[]): CRTResult {
  const M = product(m);
  const steps = [
    "Moduli are NOT pairwise coprime, so merge the congruences two at a time:",
    "  x ≡ a (mod m), x ≡ b (mod n) has a solution  ⟺  gcd(m, n) | (b - a)",
  ];
  let curA = a[0];
  let curM = m[0];
  for (let k = 1; k < a.length; k++) {
    const b = a[k];
    const n = m[k];
    if (n === 1n) {
      steps.push(`  x ≡ ${b} (mod 1) holds for every integer - nothing to merge`);
      continue;
    }
    const g = gcd(curM, n);
    const diff = b - curA;
    steps.push(`  Merge x ≡ ${curA} (mod ${curM}) with x ≡ ${b} (mod ${n}):`);
    steps.push(`    gcd(${curM}, ${n}) = ${g};  ${b} - ${curA} = ${diff}`);
    if (mod(diff, g) !== 0n) {
      const reason =
        `gcd(${curM}, ${n}) = ${g} does not divide ${b} - ${curA} = ${diff}, ` +
        `so x ≡ ${curA} (mod ${curM}) and x ≡ ${b} (mod ${n}) contradict each other`;
      steps.push(`    ${g} ∤ ${diff}  ->  INCONSISTENT`);
      return { consistent: false, x: null, modulus: null, product: M, coprime: false, steps, reason };
    }
    const mG = floorDiv(curM, g);
    const nG = floorDiv(n, g);
    const dG = floorDiv(diff, g);
    const inv = modInverse(mG, nG);
    const t = mod(dG * inv, nG);
    steps.push(`    ${g} | ${diff}  ✓.  Write x = ${curA} + ${curM}t, need ${curM}t ≡ ${diff} (mod ${n})`);
    steps.push(`    divide by ${g}: ${mG}t ≡ ${dG} (mod ${nG})`);
    if (nG > 1n) {
      steps.push(`    inverse of ${mG} ≡ ${mod(mG, nG)} (mod ${nG}) by Extended Euclid:`);
      steps.push(...egcdLines(mod(mG, nG), nG));
    }
    steps.push(`    ${mG}⁻¹ ≡ ${inv} (mod ${nG}),  t ≡ ${dG}·${inv} ≡ ${t} (mod ${nG})`);
    const newM = lcm(curM, n);
    const newA = mod(curA + curM * t, newM);
    steps.push(`    x = ${curA} + ${curM}·${t} = ${curA + curM * t}  ->  x ≡ ${newA} (mod lcm = ${newM})`);
    [curA, curM] = [newA, newM];
  }
  return { consistent: true, x: curA, modulus: curM, product: M, coprime: false, steps, reason: "" };
}

export function solveCrt(residues: bigint[], moduli: bigint[]): CRTResult {
  const [a, m] = validateSystem(residues, moduli);
  const [ok, pair] = pairwiseCoprime(m);
  if (ok) return solveCoprime(a, m);
  const result = solveGeneral(a, m);
  result.steps.unshift(`gcd(${pair![0]}, ${pair![1]}) = ${pair![2]} ≠ 1`);
  return result;
}

/** Same as solveCrt, but from typed text (what the web form sends). */
export function solveText(residueTexts: string[], modulusTexts: string[]): CRTResult {
  if (residueTexts.length !== modulusTexts.length)
    throw new CRTInputError(
      `${residueTexts.length} residues but ${modulusTexts.length} moduli - each congruence needs both`,
    );
  const residues = residueTexts.map((t, i) => parseInt_(t, `residue a${i + 1}`));
  const moduli = modulusTexts.map((t, i) => parseInt_(t, `modulus m${i + 1}`));
  return solveCrt(residues, moduli);
}

export const verify = (residues: bigint[], moduli: bigint[], x: bigint) =>
  residues.every((a, i) => mod(x - a, moduli[i]) === 0n);
