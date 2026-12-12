"""Formül ayrıştırma, mol kütlesi, denklem dengeleme (atom + yük korunumu, tam rasyonel aritmetik)."""
import re
from fractions import Fraction
from math import gcd
from functools import reduce
from typing import Dict, List, Tuple
from app.labs.chem.elements import BY_SYMBOL

class FormulaError(ValueError):
    pass

_TOKEN = re.compile(r'([A-Z][a-z]?)(\d*)|(\()|(\))(\d*)')

def _split_charge(f: str) -> Tuple[str, int]:
    f = f.strip()
    if '^' in f:
        body, ch = f.rsplit('^', 1)
        m = re.fullmatch(r'(\d*)([+-])', ch)
        if not m: raise FormulaError(f"Geçersiz yük: {f}")
        n = int(m.group(1) or 1)
        return body, n if m.group(2) == '+' else -n
    return f, 0

def parse(formula: str) -> Tuple[Dict[str, int], int]:
    """'Ca(OH)2' -> ({'Ca':1,'O':2,'H':2}, 0); 'SO4^2-' -> ({'S':1,'O':4}, -2); 'CuSO4.5H2O' desteklenir."""
    body, charge = _split_charge(formula)
    total: Dict[str, int] = {}
    for part in re.split(r'[.·]', body):
        part = part.strip()
        if not part: raise FormulaError(f"Geçersiz formül: {formula}")
        m = re.match(r'(\d+)(.*)', part)
        mult, part = (int(m.group(1)), m.group(2)) if m else (1, part)
        for k, v in _parse_group(part, formula).items():
            total[k] = total.get(k, 0) + v * mult
    if not total: raise FormulaError(f"Boş formül: {formula}")
    return total, charge

def _parse_group(s: str, orig: str) -> Dict[str, int]:
    stack: List[Dict[str, int]] = [{}]
    i = 0
    while i < len(s):
        m = _TOKEN.match(s, i)
        if not m or m.end() == i: raise FormulaError(f"Geçersiz formül: {orig}")
        i = m.end()
        if m.group(1):
            if m.group(1) not in BY_SYMBOL: raise FormulaError(f"Bilinmeyen element '{m.group(1)}' ({orig})")
            stack[-1][m.group(1)] = stack[-1].get(m.group(1), 0) + int(m.group(2) or 1)
        elif m.group(3):
            stack.append({})
        else:
            if len(stack) < 2: raise FormulaError(f"Parantez hatası: {orig}")
            grp = stack.pop(); mult = int(m.group(5) or 1)
            for k, v in grp.items(): stack[-1][k] = stack[-1].get(k, 0) + v * mult
    if len(stack) != 1: raise FormulaError(f"Parantez hatası: {orig}")
    return stack[0]

def molar_mass(formula: str) -> float:
    atoms, _ = parse(formula)
    return sum(BY_SYMBOL[a]['atomic_mass'] * n for a, n in atoms.items())

def composition(formula: str) -> List[dict]:
    atoms, _ = parse(formula); mm = molar_mass(formula)
    return [dict(symbol=a, count=n, mass_fraction=round(BY_SYMBOL[a]['atomic_mass'] * n / mm, 5)) for a, n in atoms.items()]

def balance(reactants: List[str], products: List[str]) -> Dict[str, List[int]]:
    """Denklemi dengeler. Atom ve yük korunumunu doğrusal sistemle çözer (redoks dahil)."""
    species = list(reactants) + list(products)
    if not reactants or not products: raise FormulaError("Her iki tarafta da en az bir tür gerekir")
    parsed = [parse(s) for s in species]
    elems = sorted({a for atoms, _ in parsed for a in atoms})
    rows = []
    for e in elems:
        rows.append([Fraction(atoms.get(e, 0)) * (1 if j < len(reactants) else -1) for j, (atoms, _) in enumerate(parsed)])
    if any(ch for _, ch in parsed):
        rows.append([Fraction(ch) * (1 if j < len(reactants) else -1) for j, (_, ch) in enumerate(parsed)])
    n = len(species)
    # indirgenmiş satır basamak formu
    M = [r[:] for r in rows]; piv = []; r = 0
    for c in range(n):
        p = next((i for i in range(r, len(M)) if M[i][c] != 0), None)
        if p is None: continue
        M[r], M[p] = M[p], M[r]
        M[r] = [x / M[r][c] for x in M[r]]
        for i in range(len(M)):
            if i != r and M[i][c] != 0:
                f = M[i][c]; M[i] = [a - f * b for a, b in zip(M[i], M[r])]
        piv.append(c); r += 1
    free = [c for c in range(n) if c not in piv]
    if len(free) != 1:
        raise FormulaError("Denklem dengelenemiyor (çözüm yok ya da birden fazla bağımsız çözüm var)")
    f = free[0]; sol = [Fraction(0)] * n; sol[f] = Fraction(1)
    for i, c in enumerate(piv): sol[c] = -M[i][f]
    den = reduce(lambda a, b: a * b // gcd(a, b), [x.denominator for x in sol], 1)
    ints = [int(x * den) for x in sol]
    g = reduce(gcd, [abs(x) for x in ints])
    ints = [x // g for x in ints]
    if all(x <= 0 for x in ints): ints = [-x for x in ints]
    if any(x <= 0 for x in ints): raise FormulaError("Denklem dengelenemiyor (negatif katsayı: tepkime bu yönde yazılamaz)")
    return dict(reactants=ints[:len(reactants)], products=ints[len(reactants):])

_SUB = str.maketrans('0123456789+-', '₀₁₂₃₄₅₆₇₈₉₊₋')
_SUP = str.maketrans('0123456789+-', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻')

def pretty(formula: str) -> str:
    """'SO4^2-' -> 'SO₄²⁻', 'Ca(OH)2' -> 'Ca(OH)₂'  (sadece gösterim)."""
    body, _, ch = formula.partition('^')
    body = re.sub(r'(?<=[A-Za-z\)])(\d+)', lambda m: m.group(1).translate(_SUB), body)
    body = body.replace('.', '·')
    if ch:
        digits = re.match(r'(\d*)([+-])', ch)
        body += (digits.group(1) if digits.group(1) not in ('', '1') else '').translate(_SUP) + digits.group(2).translate(_SUP)
    return body

def equation_text(reactants: List[Tuple[int, str]], products: List[Tuple[int, str]], arrow='→') -> str:
    def side(items): return ' + '.join((f"{c} " if c != 1 else '') + pretty(s) for c, s in items)
    return f"{side(reactants)} {arrow} {side(products)}"
