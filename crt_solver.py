"""
Chinese Remainder Theorem (CRT) Solver
Enabling Assessment 3 - Kyle Donaire
Live website: https://thkdv.github.io/crt-solver/
Source code:  https://github.com/Thkdv/crt-solver

Solves a system of linear congruences

    x ≡ a1 (mod m1)
    x ≡ a2 (mod m2)
    ...
    x ≡ ak (mod mk)

* Pairwise coprime moduli  -> classic CRT:  x = Σ ai·Mi·yi  (mod M),
  where M = m1·m2·…·mk, Mi = M / mi and yi = Mi⁻¹ (mod mi).
  Every inverse yi is found with the Extended Euclidean Algorithm.
* Moduli NOT pairwise coprime -> the congruences are merged two at a time.
  A pair can be merged only if  gcd(m1, m2) divides (a2 - a1);
  otherwise the system is inconsistent (no solution).
  A consistent system has one solution modulo lcm(m1, …, mk); modulo the
  product M it has M / lcm solutions, and we report the smallest.

Run:
    python crt_solver.py            interactive menu
    python crt_solver.py --demo     the 5 test cases used in the live demo
"""

from __future__ import annotations

import sys
from dataclasses import dataclass, field
from math import prod

# Windows consoles default to cp1252, which cannot print ≡ or ⁻¹.
try:
    sys.stdout.reconfigure(encoding="utf-8")
except (AttributeError, ValueError):
    pass


class CRTInputError(ValueError):
    """Raised for input the solver refuses (bad numbers, bad moduli, ...)."""


# ---------------------------------------------------------------------------
# 1. Extended Euclidean Algorithm and modular inverse
# ---------------------------------------------------------------------------

def extended_gcd(a: int, b: int) -> tuple[int, int, int]:
    """Return (g, s, t) with g = gcd(a, b) = s·a + t·b  (iterative version)."""
    old_r, r = a, b
    old_s, s = 1, 0
    old_t, t = 0, 1
    while r != 0:
        q = old_r // r
        old_r, r = r, old_r - q * r
        old_s, s = s, old_s - q * s
        old_t, t = t, old_t - q * t
    if old_r < 0:                      # keep the gcd positive
        old_r, old_s, old_t = -old_r, -old_s, -old_t
    return old_r, old_s, old_t


def extended_gcd_steps(a: int, b: int) -> list[tuple[int, int, int, int]]:
    """Division steps (dividend, divisor, quotient, remainder) for display."""
    rows = []
    while b != 0:
        q, r = divmod(a, b)
        rows.append((a, b, q, r))
        a, b = b, r
    return rows


def mod_inverse(a: int, m: int) -> int:
    """Inverse of a modulo m via the Extended Euclidean Algorithm.

    Raises CRTInputError when gcd(a, m) != 1 (no inverse exists).
    """
    if m < 1:
        raise CRTInputError(f"modulus must be a positive integer, got {m}")
    if m == 1:
        return 0                       # everything is ≡ 0 (mod 1)
    g, s, _ = extended_gcd(a % m, m)
    if g != 1:
        raise CRTInputError(f"{a} has no inverse modulo {m} (gcd = {g})")
    return s % m


def gcd(a: int, b: int) -> int:
    return extended_gcd(a, b)[0]


def lcm(a: int, b: int) -> int:
    return a // gcd(a, b) * b


# ---------------------------------------------------------------------------
# 2. Input validation
# ---------------------------------------------------------------------------

def parse_int(text: str, what: str) -> int:
    """Turn user text into an int, or raise a friendly CRTInputError."""
    cleaned = str(text).strip().replace(",", "").replace("_", "")
    if cleaned == "":
        raise CRTInputError(f"{what} is empty - please type a whole number")
    try:
        return int(cleaned)
    except ValueError:
        raise CRTInputError(f"{what} must be a whole number, got '{text.strip()}'") from None


def validate_system(residues: list, moduli: list) -> tuple[list[int], list[int]]:
    """Check the system and return (residues reduced into [0, m), moduli)."""
    if not isinstance(residues, (list, tuple)) or not isinstance(moduli, (list, tuple)):
        raise CRTInputError("residues and moduli must be lists of integers")
    if len(residues) == 0:
        raise CRTInputError("the system needs at least one congruence")
    if len(residues) != len(moduli):
        raise CRTInputError(
            f"{len(residues)} residues but {len(moduli)} moduli - each congruence needs both")
    out_a, out_m = [], []
    for i, (a, m) in enumerate(zip(residues, moduli), start=1):
        if isinstance(a, bool) or not isinstance(a, int):
            raise CRTInputError(f"residue a{i} must be an integer, got {a!r}")
        if isinstance(m, bool) or not isinstance(m, int):
            raise CRTInputError(f"modulus m{i} must be an integer, got {m!r}")
        if m == 0:
            raise CRTInputError(f"modulus m{i} is 0 - a congruence modulo 0 is undefined")
        if m < 0:
            raise CRTInputError(f"modulus m{i} = {m} is negative - moduli must be positive")
        out_a.append(a % m)            # Python's % already gives 0 <= a % m < m
        out_m.append(m)
    return out_a, out_m


# ---------------------------------------------------------------------------
# 3. The solver
# ---------------------------------------------------------------------------

@dataclass
class CRTResult:
    consistent: bool
    x: int | None = None              # smallest non-negative solution
    modulus: int | None = None        # solution is unique modulo this (the lcm)
    product: int | None = None        # M = m1·m2·…·mk
    coprime: bool = True
    steps: list[str] = field(default_factory=list)
    reason: str = ""

    def solutions_below_product(self) -> list[int]:
        """All solutions in [0, M) - there are M / lcm of them."""
        if not self.consistent:
            return []
        return list(range(self.x, self.product, self.modulus))


def pairwise_coprime(moduli: list[int]) -> tuple[bool, tuple[int, int, int] | None]:
    """True if every pair has gcd 1; otherwise also return a failing pair."""
    for i in range(len(moduli)):
        for j in range(i + 1, len(moduli)):
            g = gcd(moduli[i], moduli[j])
            if g != 1:
                return False, (moduli[i], moduli[j], g)
    return True, None


def _show(a: list[int], m: list[int]) -> list[str]:
    return [f"    x ≡ {ai} (mod {mi})" for ai, mi in zip(a, m)]


def _egcd_lines(a: int, m: int) -> list[str]:
    """Extended Euclid trace used to find a⁻¹ (mod m)."""
    lines = []
    for dividend, divisor, q, r in extended_gcd_steps(m, a):
        lines.append(f"        {dividend} = {q}·{divisor} + {r}")
    g, s, t = extended_gcd(a, m)
    lines.append(f"        back-substitute: {g} = ({s})·{a} + ({t})·{m}  ->  {a}⁻¹ ≡ {s % m} (mod {m})")
    return lines


def solve_coprime(a: list[int], m: list[int]) -> CRTResult:
    """Classic CRT construction for pairwise coprime moduli."""
    M = prod(m)
    steps = [f"Step 1. M = {' · '.join(map(str, m))} = {M}"]
    total = 0
    steps.append("Step 2. For each congruence: Mi = M / mi, yi = Mi⁻¹ (mod mi) by Extended Euclid")
    for i, (ai, mi) in enumerate(zip(a, m), start=1):
        Mi = M // mi
        yi = mod_inverse(Mi, mi)
        steps.append(f"  i={i}: M{i} = {M}/{mi} = {Mi};  {Mi} mod {mi} = {Mi % mi}")
        if mi > 1:
            steps.extend(_egcd_lines(Mi % mi, mi))
        steps.append(f"        y{i} = {yi}   (check: {Mi}·{yi} = {Mi * yi} ≡ {Mi * yi % mi} mod {mi})")
        term = ai * Mi * yi
        steps.append(f"        a{i}·M{i}·y{i} = {ai}·{Mi}·{yi} = {term}")
        total += term
    x = total % M
    steps.append(f"Step 3. x = Σ ai·Mi·yi = {total} ≡ {x} (mod {M})")
    return CRTResult(True, x, M, M, True, steps)


def solve_general(a: list[int], m: list[int]) -> CRTResult:
    """Merge congruences two at a time - works for any moduli."""
    M = prod(m)
    steps = ["Moduli are NOT pairwise coprime, so merge the congruences two at a time:",
             "  x ≡ a (mod m), x ≡ b (mod n) has a solution  ⟺  gcd(m, n) | (b - a)"]
    cur_a, cur_m = a[0], m[0]
    for k in range(1, len(a)):
        b, n = a[k], m[k]
        if n == 1:
            steps.append(f"  x ≡ {b} (mod 1) holds for every integer - nothing to merge")
            continue
        g = gcd(cur_m, n)
        diff = b - cur_a
        steps.append(f"  Merge x ≡ {cur_a} (mod {cur_m}) with x ≡ {b} (mod {n}):")
        steps.append(f"    gcd({cur_m}, {n}) = {g};  {b} - {cur_a} = {diff}")
        if diff % g != 0:
            reason = (f"gcd({cur_m}, {n}) = {g} does not divide {b} - {cur_a} = {diff}, "
                      f"so x ≡ {cur_a} (mod {cur_m}) and x ≡ {b} (mod {n}) contradict each other")
            steps.append(f"    {g} ∤ {diff}  ->  INCONSISTENT")
            return CRTResult(False, None, None, M, False, steps, reason)
        # cur_a + cur_m·t ≡ b (mod n)  ->  (cur_m/g)·t ≡ diff/g (mod n/g)
        m_g, n_g, d_g = cur_m // g, n // g, diff // g
        inv = mod_inverse(m_g, n_g)
        t = (d_g * inv) % n_g
        steps.append(f"    {g} | {diff}  ✓.  Write x = {cur_a} + {cur_m}t, need {cur_m}t ≡ {diff} (mod {n})")
        steps.append(f"    divide by {g}: {m_g}t ≡ {d_g} (mod {n_g})")
        if n_g > 1:
            steps.append(f"    inverse of {m_g} ≡ {m_g % n_g} (mod {n_g}) by Extended Euclid:")
            steps.extend(_egcd_lines(m_g % n_g, n_g))
        steps.append(f"    {m_g}⁻¹ ≡ {inv} (mod {n_g}),  t ≡ {d_g}·{inv} ≡ {t} (mod {n_g})")
        new_m = lcm(cur_m, n)
        new_a = (cur_a + cur_m * t) % new_m
        steps.append(f"    x = {cur_a} + {cur_m}·{t} = {cur_a + cur_m * t}  ->  x ≡ {new_a} (mod lcm = {new_m})")
        cur_a, cur_m = new_a, new_m
    return CRTResult(True, cur_a, cur_m, M, False, steps)


def solve_crt(residues: list, moduli: list) -> CRTResult:
    """Validate, then solve. Returns a CRTResult (never crashes on a valid list)."""
    a, m = validate_system(residues, moduli)
    ok, pair = pairwise_coprime(m)
    if ok:
        return solve_coprime(a, m)
    result = solve_general(a, m)
    result.steps.insert(0, f"gcd({pair[0]}, {pair[1]}) = {pair[2]} ≠ 1")
    return result


def solve_text(residue_texts: list[str], modulus_texts: list[str]) -> CRTResult:
    """Same as solve_crt, but from typed text (used by the menu and the website)."""
    if len(residue_texts) != len(modulus_texts):
        raise CRTInputError(
            f"{len(residue_texts)} residues but {len(modulus_texts)} moduli - each congruence needs both")
    residues = [parse_int(t, f"residue a{i}") for i, t in enumerate(residue_texts, start=1)]
    moduli = [parse_int(t, f"modulus m{i}") for i, t in enumerate(modulus_texts, start=1)]
    return solve_crt(residues, moduli)


def verify(residues: list[int], moduli: list[int], x: int) -> bool:
    """Plug x back into every original congruence."""
    return all((x - a) % m == 0 for a, m in zip(residues, moduli))


# ---------------------------------------------------------------------------
# 4. Pretty printing
# ---------------------------------------------------------------------------

def report(residues: list, moduli: list, title: str = "") -> CRTResult | None:
    """Solve one system and print everything. Returns None on invalid input."""
    bar = "=" * 70
    print(bar)
    if title:
        print(title)
        print("-" * 70)
    try:
        a, m = validate_system(residues, moduli)
    except CRTInputError as err:
        print(f"Input: residues = {residues}, moduli = {moduli}")
        print(f"INVALID INPUT: {err}")
        print(bar)
        return None
    print("System:")
    for ra, ma in zip(residues, moduli):
        print(f"    x ≡ {ra} (mod {ma})")
    if list(a) != list(residues):
        print("Residues reduced into 0..m-1:")
        print("\n".join(_show(a, m)))
    result = solve_crt(residues, moduli)
    print()
    for line in result.steps:
        print(line)
    print()
    if not result.consistent:
        print("RESULT: NO SOLUTION (inconsistent system)")
        print(f"  Why: {result.reason}")
    else:
        sols = result.solutions_below_product()
        print(f"RESULT: x ≡ {result.x} (mod {result.modulus})")
        print(f"  Smallest non-negative solution: x = {result.x}")
        if result.coprime:
            print(f"  Unique modulo the product M = {result.product}")
        else:
            print(f"  Unique modulo lcm = {result.modulus}; modulo the product M = {result.product} "
                  f"there are {len(sols)} solutions:")
            shown = ", ".join(map(str, sols[:12])) + (" ..." if len(sols) > 12 else "")
            print(f"  {shown}")
        checks = ", ".join(f"{result.x} mod {mi} = {result.x % mi}" for mi in moduli)
        print(f"  Check: {checks}  ->  {'VERIFIED' if verify(residues, moduli, result.x) else 'FAILED'}")
    print(bar)
    return result


# ---------------------------------------------------------------------------
# 5. The 5 demo test cases
# ---------------------------------------------------------------------------

DEMO_CASES = [
    ("Test 1 - Pairwise coprime (Sun Zi's classic problem)",
     [2, 3, 2], [3, 5, 7]),
    ("Test 2 - Pairwise coprime, four congruences",
     [1, 2, 3, 4], [5, 7, 9, 11]),
    ("Test 3 - Non-coprime moduli, COMPATIBLE system",
     [3, 5, 7], [4, 6, 10]),
    ("Test 4 - Non-coprime moduli, INCONSISTENT system",
     [1, 2], [4, 6]),
    ("Test 5 - Edge cases: negative residue, residue >= modulus, modulus 1",
     [-1, 25, 4], [10, 12, 1]),
]

INVALID_INPUTS = [
    ("modulus 0", [1, 2], [0, 5]),
    ("negative modulus", [1, 2], [3, -5]),
    ("count mismatch", [1, 2, 3], [3, 5]),
    ("empty system", [], []),
    ("non-integer value", [1, 2.5], [3, 5]),
]


def run_demo() -> None:
    for title, a, m in DEMO_CASES:
        report(a, m, title)
        print()
    print("=" * 70)
    print("Test 5 (continued) - invalid input is rejected, not crashed on")
    print("-" * 70)
    for label, a, m in INVALID_INPUTS:
        try:
            solve_crt(a, m)
            print(f"  {label:<18} -> accepted?!")
        except CRTInputError as err:
            print(f"  {label:<18} -> rejected: {err}")
    for text in ["abc", "", "3.7"]:
        try:
            parse_int(text, "modulus m1")
        except CRTInputError as err:
            print(f"  typed {text!r:<12} -> rejected: {err}")
    print("=" * 70)


# ---------------------------------------------------------------------------
# 6. Interactive menu
# ---------------------------------------------------------------------------

def ask(prompt: str) -> str:
    try:
        return input(prompt)
    except EOFError:
        raise SystemExit("\nInput closed - goodbye.") from None


def read_system() -> tuple[list[int], list[int]] | None:
    while True:
        try:
            k = parse_int(ask("How many congruences? "), "number of congruences")
            if k < 1:
                raise CRTInputError("you need at least 1 congruence")
            if k > 50:
                raise CRTInputError("please keep it to 50 congruences or fewer")
            break
        except CRTInputError as err:
            print(f"  ! {err}")
    residues, moduli = [], []
    for i in range(1, k + 1):
        print(f"Congruence {i}:  x ≡ a{i} (mod m{i})")
        while True:
            try:
                a = parse_int(ask(f"  a{i} = "), f"residue a{i}")
                break
            except CRTInputError as err:
                print(f"  ! {err}")
        while True:
            try:
                m = parse_int(ask(f"  m{i} = "), f"modulus m{i}")
                validate_system([a], [m])
                break
            except CRTInputError as err:
                print(f"  ! {err.args[0].replace('m1', f'm{i}')}")
        residues.append(a)
        moduli.append(m)
    return residues, moduli


def menu() -> None:
    print("CHINESE REMAINDER THEOREM SOLVER")
    while True:
        print("\n  1. Solve a system of congruences")
        print("  2. Run the 5 demo test cases")
        print("  3. Find a modular inverse (Extended Euclid)")
        print("  0. Exit")
        choice = ask("Choose: ").strip()
        if choice == "1":
            a, m = read_system()
            report(a, m, "Your system")
        elif choice == "2":
            run_demo()
        elif choice == "3":
            try:
                a = parse_int(ask("  a = "), "a")
                m = parse_int(ask("  m = "), "m")
                inv = mod_inverse(a, m)
                if m > 1:
                    print("\n".join(_egcd_lines(a % m, m)))
                print(f"  {a}⁻¹ ≡ {inv} (mod {m})   check: {a}·{inv} mod {m} = {a * inv % m}")
            except CRTInputError as err:
                print(f"  ! {err}")
        elif choice == "0":
            print("Goodbye!")
            return
        else:
            print("  ! please type 1, 2, 3 or 0")


if __name__ == "__main__":
    if "--demo" in sys.argv:
        run_demo()
    else:
        try:
            menu()
        except KeyboardInterrupt:
            print("\nGoodbye!")
