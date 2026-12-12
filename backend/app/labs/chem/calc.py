"""Laboratuvar hesaplayıcıları: stokiyometri (sınırlayıcı bileşen, verim), seyreltme, çözelti hazırlama, mol kütlesi."""
from typing import Dict, List, Optional
from app.labs.chem.formula import balance, molar_mass, equation_text, FormulaError, pretty, composition

class CalcError(ValueError):
    pass

def stoichiometry(reactants: List[str], products: List[str], amounts: Dict[str, dict], actual_yield_g: Optional[Dict[str, float]] = None) -> dict:
    """amounts: {formül: {'mol':x} | {'g':x}} — verilen reaktifler. Sınırlayıcı bileşen, teorik verim, artan reaktif."""
    try: bal = balance(reactants, products)
    except FormulaError as e: raise CalcError(str(e))
    coef = {**dict(zip(reactants, bal['reactants'])), **dict(zip(products, bal['products']))}
    moles = {}
    for sp, a in amounts.items():
        if sp not in reactants: raise CalcError(f"{sp} reaktifler arasında değil")
        if 'mol' in a: n = float(a['mol'])
        elif 'g' in a: n = float(a['g']) / molar_mass(sp)
        else: raise CalcError(f"{sp}: 'mol' veya 'g' verin")
        if n <= 0: raise CalcError(f"{sp}: miktar > 0 olmalı")
        moles[sp] = n
    if not moles: raise CalcError('En az bir reaktif miktarı gerekli')
    ratios = {sp: n / coef[sp] for sp, n in moles.items()}
    limiting = min(ratios, key=ratios.get); xi = ratios[limiting]
    prod = {p: dict(moles=xi * coef[p], mass_g=xi * coef[p] * molar_mass(p)) for p in products}
    left = {sp: dict(moles=moles[sp] - xi * coef[sp], mass_g=(moles[sp] - xi * coef[sp]) * molar_mass(sp)) for sp in moles}
    out = dict(balanced=equation_text(list(zip(bal['reactants'], reactants)), list(zip(bal['products'], products))), coefficients=coef,
               molar_masses={s: round(molar_mass(s), 4) for s in coef}, limiting_reagent=limiting, extent_mol=xi,
               theoretical_yield=prod, excess_remaining=left)
    if actual_yield_g:
        out['percent_yield'] = {p: round(g / prod[p]['mass_g'] * 100, 2) for p, g in actual_yield_g.items() if p in prod and prod[p]['mass_g'] > 0}
    return out

def dilution(c1: Optional[float] = None, v1: Optional[float] = None, c2: Optional[float] = None, v2: Optional[float] = None) -> dict:
    """C1·V1 = C2·V2: tam bir bilinmeyen verin."""
    vals = dict(c1=c1, v1=v1, c2=c2, v2=v2); missing = [k for k, v in vals.items() if v is None]
    if len(missing) != 1: raise CalcError('Dört değerden tam üçünü verin')
    m = missing[0]
    for k, v in vals.items():
        if v is not None and v <= 0: raise CalcError(f'{k} > 0 olmalı')
    if m == 'c1': c1 = c2 * v2 / v1
    elif m == 'v1': v1 = c2 * v2 / c1
    elif m == 'c2': c2 = c1 * v1 / v2
    else: v2 = c1 * v1 / c2
    if c2 > c1 + 1e-12: raise CalcError('Seyreltmede C2 ≤ C1 olmalı')
    return dict(c1=c1, v1=v1, c2=c2, v2=v2, water_to_add=v2 - v1, solved=m)

def prepare_solution(formula: str, molarity: float, volume_ml: float) -> dict:
    if molarity <= 0 or volume_ml <= 0: raise CalcError('Değerler > 0 olmalı')
    try: mm = molar_mass(formula)
    except FormulaError as e: raise CalcError(str(e))
    n = molarity * volume_ml / 1000.0
    return dict(formula=pretty(formula), molar_mass=round(mm, 4), moles=n, mass_g=n * mm,
                procedure='Hesaplanan kütleyi tartın, bir miktar suda çözün, ölçülü balona aktarıp işaret çizgisine kadar su ile tamamlayın.')

def mass_info(formula: str) -> dict:
    try: return dict(formula=pretty(formula), molar_mass=round(molar_mass(formula), 4), composition=composition(formula))
    except FormulaError as e: raise CalcError(str(e))
