"""Asit-baz titrasyon eğrisi (gerçek denge çözümü ile), eşdeğerlik noktaları, indikatör seçimi, derişim hesabı."""
import math
from typing import Dict, List, Optional
from app.labs.chem import substances as SUB
from app.labs.chem.data import ZC
from app.labs.chem.solver import speciate
from app.labs.chem.indicators import indicator_color, INDICATORS, UNIVERSAL

class TitrationError(ValueError):
    pass

_PROTON_CAP = {'CO3^2-': 2, 'PO4^3-': 3, 'CH3COO^-': 1, 'F^-': 1, 'C2O4^2-': 2, 'CrO4^2-': 2, 'NH3': 1}

def _th_per_mol(sub) -> float:
    """1 mol maddenin getirdiği proton fazlası (bileşen referansına göre): -Σ z·ν  (asit > 0, baz < 0)"""
    return -sum(ZC[c] * v for c, v in sub.comps.items())

def acid_eq(sub) -> float:      # nötralleşmek için gereken OH⁻ (mol/mol)
    return max(_th_per_mol(sub), 0.0)

def base_eq(sub) -> float:      # nötralleşmek için gereken H⁺ (mol/mol)
    return max(sum(_PROTON_CAP.get(c, 0) * v for c, v in sub.comps.items()) - _th_per_mol(sub), 0.0)

def _ph(Tc: Dict[str, float], V: float) -> float:
    return speciate(Tc, V, candidates=[]).pH

def titrate(analyte: dict, titrant: dict, indicator: Optional[str] = None, points: int = 90,
            observed_endpoint_ml: Optional[float] = None) -> dict:
    a = SUB.CATALOG.get(analyte.get('substance')); t = SUB.CATALOG.get(titrant.get('substance'))
    if not a or not t or 'solution' not in a.forms or 'solution' not in t.forms: raise TitrationError('Geçersiz analit/titrant (çözelti olarak hazırlanabilen madde seçin)')
    va = float(analyte.get('volume_ml', 0)); ca = float(analyte.get('concentration_m', 0)); ct = float(titrant.get('concentration_m', 0))
    if not (1 <= va <= 500) or not (0 < ca <= a.max_conc) or not (0 < ct <= t.max_conc): raise TitrationError('Hacim 1–500 mL, derişimler izinli aralıkta olmalı')
    t_is_base = base_eq(t) > 0 and acid_eq(t) == 0
    t_is_acid = acid_eq(t) > 0 and base_eq(t) == 0
    if not (t_is_base or t_is_acid): raise TitrationError('Titrant güçlü/zayıf bir asit ya da baz olmalı')
    tha = acid_eq(a) if t_is_base else base_eq(a)
    tht = base_eq(t) if t_is_base else acid_eq(t)
    if tha <= 0: raise TitrationError('Titrant, analite zıt karakterli olmalı (asit ↔ baz)')
    n_a = ca * va / 1000.0; eq_equiv = n_a * abs(tha)
    v_eq = eq_equiv / (ct * abs(tht)) * 1000.0                     # mL (toplam nötralleşme)
    if v_eq > 500: raise TitrationError('Gerekli titrant hacmi çok büyük (>500 mL)')
    if indicator and indicator != 'universal' and indicator not in INDICATORS: raise TitrationError('Bilinmeyen indikatör')
    # hacim ızgarası: kaba + eşdeğerlik çevresinde yoğun
    grid = set(round(v_eq * 2.0 * i / max(points - 1, 1), 4) for i in range(points))
    for k in range(-30, 31):
        grid.add(round(max(v_eq * (1 + k * 0.002 * (1 if abs(k) < 10 else 4)), 0.0), 4))
    # yarı eşdeğerlik ve (çok değerlikli için) ara eşdeğerlikler
    nprot = int(round(abs(tha)))
    for j in range(1, nprot + 1):
        for f in (j - 0.5, j):
            grid.add(round(v_eq * f / nprot, 4))
            for k in range(-6, 7): grid.add(round(max(v_eq * f / nprot * (1 + k * 0.004), 0), 4))
    grid = sorted(v for v in grid if 0 <= v <= v_eq * 2.0 + 1e-9)
    curve = []
    for v in grid:
        Tc = {}
        for c_, k in a.comps.items(): Tc[c_] = Tc.get(c_, 0) + k * n_a
        nt = ct * v / 1000.0
        for c_, k in t.comps.items(): Tc[c_] = Tc.get(c_, 0) + k * nt
        ph = _ph(Tc, (va + v) / 1000.0)
        row = dict(v_ml=v, ph=round(ph, 3))
        if indicator: row['indicator_hex'] = indicator_color(indicator, ph)['hex']
        curve.append(row)
    # eşdeğerlik noktaları: dpH/dV tepeleri
    eqs = []
    slopes = []
    for i in range(1, len(curve)):
        dv = curve[i]['v_ml'] - curve[i - 1]['v_ml']
        if dv > 0: slopes.append(((curve[i]['v_ml'] + curve[i - 1]['v_ml']) / 2, abs(curve[i]['ph'] - curve[i - 1]['ph']) / dv, curve[i]['ph'], curve[i - 1]['ph']))
    for j in range(1, nprot + 1):
        target = v_eq * j / nprot
        near = [s for s in slopes if abs(s[0] - target) <= v_eq * 0.08 / nprot]
        if near:
            m = max(near, key=lambda s: s[1])
            # eşdeğerlik: yaklaşık kimyasal değer + eğriden pH
            ph_at = min(curve, key=lambda r: abs(r['v_ml'] - target))['ph']
            eqs.append(dict(index=j, v_ml=round(target, 3), ph=ph_at, max_slope_ph_per_ml=round(m[1], 2), sharp=m[1] > 1.0))
    eqs = [e for e in eqs if e['sharp'] or e['index'] == nprot]
    # yarı eşdeğerlik (zayıf elektrolit): pKa tahmini
    half = []
    for j in range(1, nprot + 1):
        vh = v_eq * (j - 0.5) / nprot
        ph_h = min(curve, key=lambda r: abs(r['v_ml'] - vh))['ph']
        half.append(dict(v_ml=round(vh, 3), ph=ph_h, note='pH ≈ pKa (tampon bölgesi ortası, zayıf asit/baz için)'))
    strong_pair = (a.strong and t.strong and a.kind in ('acid', 'base') and t.kind in ('acid', 'base'))
    if strong_pair: half = []
    # indikatör önerisi: son eşdeğerlikteki pH sıçraması
    rec = []
    if eqs:
        last = eqs[-1]; vt = last['v_ml']
        lo = min(curve, key=lambda r: abs(r['v_ml'] - vt * 0.995))['ph']; hi = min(curve, key=lambda r: abs(r['v_ml'] - vt * 1.005))['ph']
        lo, hi = min(lo, hi), max(lo, hi)
        mid = (lo + hi) / 2
        for k, d in INDICATORS.items():
            r0, r1 = d['range']
            if r1 >= lo - 0.2 and r0 <= hi + 0.2 and lo - 0.7 <= d['pka'] <= hi + 0.7: rec.append(k)
        rec = sorted(rec, key=lambda k: abs(INDICATORS[k]['pka'] - mid))[:5]
        if not rec:
            rec = [min(INDICATORS, key=lambda k: abs(INDICATORS[k]['pka'] - mid))]
    out = dict(analyte=dict(substance=a.id, volume_ml=va, concentration_m=ca, moles=n_a, proton_equivalents_per_mol=abs(tha)),
               titrant=dict(substance=t.id, concentration_m=ct), equivalence_volume_ml=round(v_eq, 4), initial_ph=curve[0]['ph'],
               equivalence_points=eqs, half_equivalence=half, recommended_indicators=rec, curve=curve,
               type=('strong-strong' if (a.strong is not False and t.strong is not False and a.kind in ('acid', 'base') and t.kind in ('acid', 'base') and a.strong and t.strong) else 'weak analyte' if not a.strong else 'weak titrant'))
    if observed_endpoint_ml is not None:
        v_obs = float(observed_endpoint_ml)
        c_calc = ct * abs(tht) * v_obs / (va * abs(tha))
        out['endpoint_analysis'] = dict(observed_endpoint_ml=v_obs, calculated_analyte_molarity=round(c_calc, 6), true_analyte_molarity=ca,
                                        relative_error_percent=round((c_calc - ca) / ca * 100, 3))
    return out
