"""Kimya lab motoru testleri (saf Python; FastAPI/DB gerekmez).   Çalıştır:  python -m pytest tests -q   ya da   python tests/test_chemistry_lab.py"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from app.labs.chem import data as D
from app.labs.chem import substances as SUB
from app.labs.chem.calc import dilution, stoichiometry
from app.labs.chem.elements import ELEMENTS, BY_SYMBOL
from app.labs.chem.engine import MixError, RULES, mix
from app.labs.chem.formula import FormulaError, balance, molar_mass, parse
from app.labs.chem.solver import speciate
from app.labs.chem.titration import TitrationError, titrate
from app.labs.chem.experiments import EXPERIMENTS


def sol(s, v, c): return dict(substance=s, form='solution', volume_ml=v, concentration_m=c)
def solid(s, g): return dict(substance=s, form='solid', mass_g=g)
def water(v): return dict(substance='H2O', form='liquid', volume_ml=v)
def near(a, b, tol): assert abs(a - b) <= tol, f"{a} != {b} (±{tol})"


# ------------------------------------------------------------- veri bütünlüğü
def test_elements():
    assert len(ELEMENTS) == 118 and [e['number'] for e in ELEMENTS] == list(range(1, 119))
    near(molar_mass('H2O'), 18.015, 0.01); near(molar_mass('CuSO4.5H2O'), 249.68, 0.05); near(molar_mass('Al2(SO4)3'), 342.13, 0.05)
    assert BY_SYMBOL['Fe']['electron_configuration'] == '[Ar] 3d6 4s2' and BY_SYMBOL['Cu']['electron_configuration'] == '[Ar] 3d10 4s1'
    assert BY_SYMBOL['Au']['group'] == 11 and BY_SYMBOL['Og']['group'] == 18 and BY_SYMBOL['Hf']['group'] == 4


def test_species_charges_match_formulas():
    for k, (comps, _lk) in D.SPECIES.items():
        atoms, ch = parse(k.replace('(aq)', ''))
        assert ch == D.species_charge(k), f"{k}: formül yükü {ch} != bileşen yükü {D.species_charge(k)}"
        # atom korunumu: bileşenlerin atom toplamı (H^+ negatifse OH^- = H2O - H+)
        tot = {}
        for c, n in comps.items():
            if c == 'H^+': tot['H'] = tot.get('H', 0) + n; continue
            a, _ = parse(c)
            for e, m in a.items(): tot[e] = tot.get(e, 0) + m * n
        for e, m in atoms.items():
            if e == 'O' and comps.get('H^+', 0) < 0: tot['O'] = tot.get('O', 0) + (-comps['H^+']); continue
            assert tot.get(e, 0) == m or (e == 'H' and comps.get('H^+', 0) < 0), f"{k}: {e} atom sayısı tutmuyor"


def test_solids_charge_neutral_and_formula_consistent():
    allsolids = dict(D.SOLIDS); allsolids.update(D.REAGENT_ONLY); allsolids.update(SUB.solubility_solids())
    for name, d in allsolids.items():
        q = sum(D.ZC[c] * n for c, n in d['comps'].items() if c != 'H^+') + d['comps'].get('H^+', 0)
        assert q == 0 or name == 'I2', f"{name}: yük nötr değil ({q})"
        molar_mass(name)                         # formül ayrıştırılabilmeli


def test_substance_catalog():
    assert len(SUB.CATALOG) > 100
    for s in SUB.CATALOG.values():
        assert s.molar_mass > 0 and set(s.names) >= {'en', 'tr', 'ru'}
        for c in s.comps: assert c in D.COMPONENTS, (s.id, c)
    assert SUB.CATALOG['CH3COONa'].formula == 'CH3COONa' and SUB.CATALOG['Al2(SO4)3'].molar_mass > 342


def test_balance():
    assert balance(['Fe', 'O2'], ['Fe2O3']) == dict(reactants=[4, 3], products=[2])
    assert balance(['MnO4^-', 'Fe^2+', 'H^+'], ['Mn^2+', 'Fe^3+', 'H2O']) == dict(reactants=[1, 5, 8], products=[1, 5, 4])
    assert balance(['C3H8', 'O2'], ['CO2', 'H2O']) == dict(reactants=[1, 5], products=[3, 4])
    try: balance(['H2'], ['O2']); assert False
    except FormulaError: pass
    for r in RULES: assert r['eq']


# ------------------------------------------------------------- denge (pH, çözünürlük)
def test_ph_known_values():
    near(speciate({'Cl^-': 0.1}, 1.0).pH, 1.107, 0.02)
    near(speciate({'CH3COO^-': 0.1}, 1.0).pH, 2.88, 0.03)
    near(speciate({'NH3': 0.1}, 1.0).pH, 11.12, 0.05)
    near(speciate({'Na^+': 0.1}, 1.0).pH, 12.9, 0.1)
    near(speciate({'PO4^3-': 0.1}, 1.0).pH, 1.64, 0.1)
    near(speciate({'Na^+': 0.1, 'CH3COO^-': 0.2}, 1.0).pH, 4.76, 0.15)          # tampon
    near(speciate({'Mg^2+': 0.01}, 1.0).pH, 10.4, 0.15)                          # doymuş Mg(OH)2


def test_precipitation_and_solubility():
    s = speciate({'Ag^+': 0.01, 'NO3^-': 0.01, 'Na^+': 0.01, 'Cl^-': 0.01}, 1.0)
    assert 'AgCl' in s.solids and s.solids['AgCl'] > 0.00995
    near(s.free['Ag^+'], 1.3e-5, 0.5e-5)
    near((1.711 - speciate({'Na^+': 1.711, 'Cl^-': 1.711}, 0.1, extra_solids=SUB.solubility_solids()).solids['NaCl']) / 0.1, 5.4, 0.3)   # NaCl doygunluğu
    s = speciate({'Al^3+': 0.01, 'Cl^-': 0.03, 'Na^+': 0.05}, 1.0)
    assert not s.solids and s.conc['Al(OH)4^-'] > 0.009                          # amfoter çözünme


# ------------------------------------------------------------- karıştırma
def test_mix_precipitation_agcl():
    r = mix([sol('AgNO3', 50, 0.1), sol('NaCl', 50, 0.1)])
    p = r['precipitates'][0]
    assert p['formula'] == 'AgCl'; near(p['mass_g'], 0.7164, 0.01); near(r['delta_t_c'], 0.78, 0.1)
    assert any('AgCl' in (x.get('molecular') or '') for x in r['reactions'])


def test_neutralization_heat():
    r = mix([sol('HCl', 50, 1.0), sol('NaOH', 50, 1.0)])
    near(r['ph'], 7.0, 0.05); near(r['enthalpy_kj'], -2.79, 0.1); near(r['delta_t_c'], 6.7, 0.3)


def test_gas_volumes():
    r = mix([solid('CaCO3', 5.0), sol('HCl', 100, 1.0)])
    near(r['gases'][0]['volume_ml'], 1220, 40)
    r = mix([solid('Mg', 0.5), sol('HCl', 100, 1.0)])
    near(r['gases'][0]['volume_ml'], 503, 15); assert r['gases'][0]['formula'] == 'H2'
    r = mix([solid('Zn', 1.0), sol('HCl', 100, 1.0)])
    near(r['gases'][0]['volume_ml'], 374, 15)


def test_displacement():
    r = mix([solid('Zn', 1.0), sol('CuSO4', 100, 0.1)])
    assert r['deposits'][0]['formula'] == 'Cu'; near(r['deposits'][0]['moles'], 0.01, 0.0005); near(r['enthalpy_kj'], -2.19, 0.15)
    r = mix([solid('Cu', 1.0), sol('HCl', 100, 1.0)])
    assert not r['gases'] and r['unreacted_metals']                      # Cu asitle tepkimez


def test_complexes_and_colors():
    r = mix([sol('CuSO4', 50, 0.1), sol('NH3', 50, 6.0)])
    assert r['solution']['color_name'] in ('koyu mavi', 'deep blue') and not r['precipitates']
    r = mix([sol('FeCl3', 10, 0.1), sol('KSCN', 10, 0.1), water(80)])
    assert 'kan' in r['solution']['color_name']
    r = mix([sol('Pb(NO3)2', 50, 0.1), sol('KI', 50, 0.2)])
    assert r['precipitates'][0]['formula'] == 'PbI2'
    r = mix([sol('Al2(SO4)3', 20, 0.1), sol('NaOH', 100, 1.0)])
    assert any(o['code'] == 'amphoteric' for o in r['observations'])


def test_redox_rule():
    r = mix([sol('KMnO4', 10, 0.02), sol('FeSO4', 20, 0.05), sol('H2SO4', 20, 1.0)])
    assert any('MnO' in x['net_ionic'] for x in r['reactions'] if x['type'] == 'redox')
    assert r['solution']['color_name'] != 'mor'                            # mor renk kaybolur


def test_safety_blocks():
    for bad in ([sol('KMnO4', 10, 0.02), sol('HCl', 20, 1.0)],
                [solid('Cu', 1.0), sol('HNO3', 50, 1.0)],
                [solid('Na', 5.0), water(100)],
                [sol('NaOH', 50, 50.0)],
                [dict(substance='TNT', form='solid', mass_g=1)],
                [sol('HCl', 50, 1.0), dict(substance='NaOH', form='gas', moles=1)],
                [{'substance': 'HCl', 'form': 'solution', 'volume_ml': 0, 'concentration_m': 1}],
                []):
        try: mix(bad); assert False, bad
        except MixError: pass
    try: mix([sol('HCl', 50, 1.0)], temperature_c=200); assert False
    except MixError: pass


def test_i18n_and_indicator():
    for lang in ('tr', 'en', 'ru'):
        r = mix([sol('HCl', 50, 1.0), sol('NaOH', 60, 1.0)], lang=lang, indicator='phenolphthalein')
        assert r['observations'] and r['indicator']['state'] == 'pink'


def test_no_reaction():
    r = mix([sol('NaCl', 50, 0.1), sol('KNO3', 50, 0.1)])
    assert any(o['code'] == 'no_reaction' for o in r['observations']) and not r['precipitates']


# ------------------------------------------------------------- titrasyon / hesap
def test_titration():
    r = titrate(dict(substance='HCl', volume_ml=25, concentration_m=0.1), dict(substance='NaOH', concentration_m=0.1), 'phenolphthalein', observed_endpoint_ml=25.3)
    near(r['equivalence_volume_ml'], 25.0, 1e-6); near(r['equivalence_points'][0]['ph'], 7.0, 0.1); near(r['endpoint_analysis']['relative_error_percent'], 1.2, 0.05)
    r = titrate(dict(substance='CH3COOH', volume_ml=25, concentration_m=0.1), dict(substance='NaOH', concentration_m=0.1))
    near(r['half_equivalence'][0]['ph'], 4.76, 0.15); near(r['equivalence_points'][0]['ph'], 8.7, 0.3)
    r = titrate(dict(substance='Na2CO3', volume_ml=25, concentration_m=0.1), dict(substance='HCl', concentration_m=0.1))
    near(r['equivalence_volume_ml'], 50.0, 1e-6)
    r = titrate(dict(substance='NH3', volume_ml=25, concentration_m=0.1), dict(substance='HCl', concentration_m=0.1))
    near(r['equivalence_points'][0]['ph'], 5.3, 0.3)
    try: titrate(dict(substance='HCl', volume_ml=25, concentration_m=0.1), dict(substance='HNO3', concentration_m=0.1)); assert False
    except TitrationError: pass


def test_calc():
    near(dilution(c1=12, v1=10, c2=1)['v2'], 120.0, 1e-9)
    r = stoichiometry(['Al', 'H2SO4'], ['Al2(SO4)3', 'H2'], {'Al': {'g': 5.4}, 'H2SO4': {'mol': 0.2}})
    assert r['limiting_reagent'] == 'H2SO4'; near(r['theoretical_yield']['H2']['moles'], 0.2, 1e-6)


def test_curriculum_runs():
    for e in EXPERIMENTS:
        for key in ('request', 'follow_up'):
            rq = e.get(key)
            if not rq: continue
            if e['kind'] == 'mix': assert mix(**rq)['ph'] is not None
            elif e['kind'] == 'titration': assert titrate(**rq)['equivalence_points']


if __name__ == '__main__':
    fails = 0
    for name, fn in sorted(globals().items()):
        if name.startswith('test_') and callable(fn):
            try: fn(); print('ok  ', name)
            except Exception as ex: fails += 1; print('FAIL', name, '->', repr(ex))
    sys.exit(1 if fails else 0)
