"""Automated checks for crt_solver.py  -  run:  python test_crt.py"""

import random
import unittest

from crt_solver import (CRTInputError, extended_gcd, mod_inverse, parse_int,
                        solve_crt, verify)


def brute_force(a, m):
    """Smallest x in [0, lcm) that satisfies every congruence, or None."""
    L = 1
    for mi in m:
        from math import gcd
        L = L * mi // gcd(L, mi)
    for x in range(L):
        if all((x - ai) % mi == 0 for ai, mi in zip(a, m)):
            return x, L
    return None, L


class ExtendedEuclid(unittest.TestCase):
    def test_bezout_identity(self):
        for a, b in [(240, 46), (17, 5), (35, 64), (1, 1), (0, 7), (99, 0)]:
            g, s, t = extended_gcd(a, b)
            self.assertEqual(g, __import__("math").gcd(a, b))
            self.assertEqual(s * a + t * b, g)

    def test_inverse(self):
        self.assertEqual(mod_inverse(3, 7), 5)
        self.assertEqual(mod_inverse(35, 3), 2)
        self.assertEqual(mod_inverse(-3, 7), 2)        # -3 ≡ 4, 4·2 = 8 ≡ 1
        self.assertEqual(mod_inverse(5, 1), 0)
        with self.assertRaises(CRTInputError):
            mod_inverse(4, 6)


class Coprime(unittest.TestCase):
    def test_sun_zi(self):
        r = solve_crt([2, 3, 2], [3, 5, 7])
        self.assertEqual((r.x, r.modulus, r.product), (23, 105, 105))
        self.assertTrue(r.coprime)

    def test_four(self):
        r = solve_crt([1, 2, 3, 4], [5, 7, 9, 11])
        self.assertEqual((r.x, r.modulus), (1731, 3465))

    def test_single(self):
        r = solve_crt([17], [5])
        self.assertEqual((r.x, r.modulus), (2, 5))

    def test_big_numbers(self):
        m = [1_000_000_007, 998_244_353, 1_000_000_009]
        a = [123456789, 987654321, 555555555]
        r = solve_crt(a, m)
        self.assertTrue(verify(a, m, r.x))
        self.assertTrue(0 <= r.x < r.product)


class NonCoprime(unittest.TestCase):
    def test_compatible(self):
        r = solve_crt([3, 5, 7], [4, 6, 10])
        self.assertTrue(r.consistent)
        self.assertEqual((r.x, r.modulus, r.product), (47, 60, 240))
        self.assertEqual(r.solutions_below_product(), [47, 107, 167, 227])

    def test_inconsistent(self):
        r = solve_crt([1, 2], [4, 6])
        self.assertFalse(r.consistent)
        self.assertIsNone(r.x)
        self.assertIn("does not divide", r.reason)

    def test_same_modulus(self):
        self.assertEqual(solve_crt([3, 8], [5, 5]).x, 3)
        self.assertFalse(solve_crt([3, 4], [5, 5]).consistent)

    def test_random_against_brute_force(self):
        rng = random.Random(3)
        for _ in range(2000):
            k = rng.randint(1, 4)
            m = [rng.randint(1, 30) for _ in range(k)]
            a = [rng.randint(-50, 50) for _ in range(k)]
            want, L = brute_force(a, m)
            r = solve_crt(a, m)
            if want is None:
                self.assertFalse(r.consistent, (a, m))
            else:
                self.assertEqual((r.x, r.modulus), (want, L), (a, m))


class EdgeCases(unittest.TestCase):
    def test_negative_and_large_residues(self):
        r = solve_crt([-1, 25, 4], [10, 12, 1])
        self.assertEqual((r.x, r.modulus), (49, 60))

    def test_modulus_one(self):
        self.assertEqual(solve_crt([0], [1]).x, 0)

    def test_rejects_bad_input(self):
        bad = [([1, 2], [0, 5]), ([1, 2], [3, -5]), ([1, 2, 3], [3, 5]), ([], []),
               ([1, 2.5], [3, 5]), ([1, "2"], [3, 5]), ([True], [3]), ("12", "35")]
        for a, m in bad:
            with self.assertRaises(CRTInputError, msg=(a, m)):
                solve_crt(a, m)

    def test_parse_int(self):
        self.assertEqual(parse_int(" -42 ", "a"), -42)
        self.assertEqual(parse_int("1,000", "a"), 1000)
        for text in ["", "abc", "3.7", "1e3"]:
            with self.assertRaises(CRTInputError):
                parse_int(text, "a")


if __name__ == "__main__":
    unittest.main(verbosity=2)
