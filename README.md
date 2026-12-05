# Chinese Remainder Theorem Solver

**Live site:** https://thkdv.github.io/crt-solver/

Enabling Assessment 3 — Kyle Donaire.

Solves systems of linear congruences x ≡ aᵢ (mod mᵢ) and finds the smallest non-negative solution.

- **Pairwise coprime moduli:** classic CRT, x = Σ aᵢ·Mᵢ·yᵢ (mod M).
- **Moduli that share factors:** congruences are merged two at a time. A merge works only if gcd(m, n) divides b − a; otherwise the system is inconsistent and the program explains why. A consistent system is unique modulo the lcm, and every solution below the product M is listed.
- **Modular inverses:** always from the Extended Euclidean Algorithm (never `pow(a, -1, m)`).
- **Input validation:** text, decimals, empty fields, modulus 0, negative moduli and mismatched lists are rejected with a message. Negative residues and residues ≥ m are reduced.

## Files

| File | What it is |
|---|---|
| `crt_solver.py` | The program (Python 3, standard library only) |
| `test_crt.py` | 14 unit tests, including brute force on 2,000 random systems |
| `SAMPLE_RUNS.txt` | Output of the 5 test cases |
| `Technical_Note.pdf` | The technical note |
| `cases.py` → `shared/cases.json` | 330 answers the website must match exactly |
| `web/` | The website: a TypeScript port of the solver (Next.js, static export) |

## Run it

```
python crt_solver.py           # menu
python crt_solver.py --demo    # the 5 test cases
python test_crt.py             # tests
```

Website: `cd web`, `npm install`, `npm test`, `npm run dev`.
