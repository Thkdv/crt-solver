"""Writes shared/cases.json: the answers the website's TypeScript engine must match exactly.

    python cases.py           rewrite the file
    python cases.py --check   fail if the file is out of date (used by CI)
"""

import json
import random
import sys
from pathlib import Path

from crt_solver import (CRTInputError, DEMO_CASES, _egcd_lines, mod_inverse,
                        parse_int, solve_text, validate_system)

OUT = Path(__file__).parent / "shared" / "cases.json"


def system_case(a, m):
    a, m = [str(v) for v in a], [str(v) for v in m]
    try:
        r = solve_text(a, m)
    except CRTInputError as err:
        return {"kind": "system", "a": a, "m": m, "expect": {"error": str(err)}}
    reduced = [str(parse_int(t, "") % parse_int(u, "")) for t, u in zip(a, m)]
    return {"kind": "system", "a": a, "m": m, "expect": {
        "consistent": r.consistent,
        "x": None if r.x is None else str(r.x),
        "modulus": None if r.modulus is None else str(r.modulus),
        "product": str(r.product),
        "coprime": r.coprime,
        "reduced": reduced,
        "steps": r.steps,
        "reason": r.reason,
    }}


def inverse_case(a, m):
    a, m = str(a), str(m)
    try:
        ai, mi = parse_int(a, "a"), parse_int(m, "m")
        value = mod_inverse(ai, mi)
        lines = _egcd_lines(ai % mi, mi) if mi > 1 else []
        return {"kind": "inverse", "a": a, "m": m, "expect": {"value": str(value), "lines": lines}}
    except CRTInputError as err:
        return {"kind": "inverse", "a": a, "m": m, "expect": {"error": str(err)}}


def build():
    cases = [system_case(a, m) for _, a, m in DEMO_CASES]
    odd = [
        (["17"], ["5"]), (["0"], ["1"]), (["3", "8"], ["5", "5"]), (["3", "4"], ["5", "5"]),
        (["123456789", "987654321", "555555555"], ["1000000007", "998244353", "1000000009"]),
        (["1,000", " -7 ", "+4"], ["9", "11", "13"]),
        (["1", "2"], ["0", "5"]), (["1", "2"], ["3", "-5"]), (["1", "2", "3"], ["3", "5"]),
        (["1", "abc"], ["3", "5"]), (["", "1"], ["3", "5"]), (["1", "2"], ["3.5", "5"]),
        (["1", "2"], ["3", ""]), ([], []), (["1e3"], ["7"]), (["5", "7"], ["6", "15"]),
    ]
    cases += [system_case(a, m) for a, m in odd]
    rng = random.Random(11)
    for _ in range(300):
        k = rng.randint(1, 5)
        cases.append(system_case([rng.randint(-200, 200) for _ in range(k)],
                                 [rng.randint(1, 60) for _ in range(k)]))
    for a, m in [(3, 7), (35, 3), (-3, 7), (5, 1), (4, 6), (240, 47), (7, 0), (7, -3), ("x", 5)]:
        cases.append(inverse_case(a, m))
    return cases


if __name__ == "__main__":
    text = json.dumps(build(), ensure_ascii=False, indent=1) + "\n"
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding="utf-8") != text:
            sys.exit("shared/cases.json is out of date - run: python cases.py")
        print("shared/cases.json is up to date")
    else:
        OUT.write_text(text, encoding="utf-8")
        print(f"wrote {OUT} ({len(build())} cases)")
