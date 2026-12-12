"""Karıştırma simülasyonu: reaktifler -> (redoks, metaller) -> denge türlemesi -> gözlemler, denklemler, ısı, gaz, renk."""
import math
from typing import Dict, List, Optional, Tuple
from app.labs.chem import data as D
from app.labs.chem import substances as SUB
from app.labs.chem.formula import molar_mass, parse, balance, pretty, equation_text, FormulaError
from app.labs.chem.solver import speciate, SolverError
from app.labs.chem.indicators import indicator_color, INDICATORS
from app.labs.chem.elements import BY_SYMBOL

R_GAS = 8.314462618
ZC = D.ZC
_SOL_EXTRA = SUB.solubility_solids()
ANBYCOMP = {v[0]: k for k, v in SUB.ANIONS.items() if v[0]}
class _Pair:
    def get(self, key):
        c, a = key
        if c is None or a is None or c not in SUB.CATIONS or a not in SUB.ANIONS: return None
        return SUB._formula(c, a)
PAIR = _Pair()

class MixError(ValueError):
    pass

# ---------------------------------------------------------------- metinler
TXT = {
 'tr': dict(
  precip='Çökelek oluştu — {name} ({formula}), renk: {color}, {mass:.3g} g', gas='Gaz çıkışı: {name} ({formula}), {vol:.3g} mL',
  color='Çözelti rengi: {color}', temp_up='Sıcaklık yaklaşık {d:.1f} °C yükseldi (ekzotermik)', temp_down='Sıcaklık yaklaşık {d:.1f} °C düştü (endotermik)',
  metal_dis='Metal çözündü: {name}', deposit='Metal birikti: {name} ({color})', solid_dis='Katı çözündü: {name}', undissolved='Çözünmeden kalan katı: {name} ({mass:.3g} g)',
  none='Gözle görülür bir tepkime olmadı', ph='Çözeltinin pH değeri ≈ {ph:.2f}', boil='Isınma çok yüksek: çözelti kaynayabilir, püskürebilir',
  complex='Kompleks iyon oluştu: {name}', turbid='Çözelti bulanıklaştı', mixing='Çözeltiler karıştırıldı', amphoteric='Amfoter hidroksit aşırı bazda çözünür (hidroksokompleks)',
  h2_test='Test: yanan çöp çıtırtıyla ("pop") söner — H₂', co2_test='Test: kireç suyunu bulandırır — CO₂', o2_test='Test: közlenmiş çöp yeniden alevlenir — O₂'),
 'en': dict(
  precip='Precipitate formed — {name} ({formula}), colour: {color}, {mass:.3g} g', gas='Gas evolved: {name} ({formula}), {vol:.3g} mL',
  color='Solution colour: {color}', temp_up='Temperature rose by about {d:.1f} °C (exothermic)', temp_down='Temperature fell by about {d:.1f} °C (endothermic)',
  metal_dis='Metal dissolved: {name}', deposit='Metal deposited: {name} ({color})', solid_dis='Solid dissolved: {name}', undissolved='Undissolved solid left: {name} ({mass:.3g} g)',
  none='No visible reaction', ph='Solution pH ≈ {ph:.2f}', boil='Very strong heating: the solution could boil and spatter', complex='Complex ion formed: {name}',
  turbid='Solution turned cloudy', mixing='Solutions mixed',
  h2_test='Test: burning splint extinguishes with a "pop" — H₂', co2_test='Test: turns limewater milky — CO₂', o2_test='Test: glowing splint relights — O₂'),
 'ru': dict(
  precip='Образовался осадок — {name} ({formula}), цвет: {color}, {mass:.3g} г', gas='Выделился газ: {name} ({formula}), {vol:.3g} мл',
  color='Цвет раствора: {color}', temp_up='Температура выросла примерно на {d:.1f} °C (экзотермическая)', temp_down='Температура упала примерно на {d:.1f} °C (эндотермическая)',
  metal_dis='Металл растворился: {name}', deposit='Выделился металл: {name} ({color})', solid_dis='Твёрдое вещество растворилось: {name}', undissolved='Нерастворившееся вещество: {name} ({mass:.3g} г)',
  none='Видимой реакции нет', ph='pH раствора ≈ {ph:.2f}', boil='Сильный нагрев: раствор может закипеть и разбрызгиваться', complex='Образовался комплексный ион: {name}',
  turbid='Раствор помутнел', mixing='Растворы смешаны',
  h2_test='Проверка: горящая лучина гаснет с хлопком — H₂', co2_test='Проверка: мутит известковую воду — CO₂', o2_test='Проверка: тлеющая лучина вспыхивает — O₂'),
}
GAS_INFO = {
 'H2': dict(name=dict(en='Hydrogen', tr='Hidrojen', ru='Водород'), test='h2_test', flammable=True),
 'O2': dict(name=dict(en='Oxygen', tr='Oksijen', ru='Кислород'), test='o2_test', flammable=False),
 'CO2': dict(name=dict(en='Carbon dioxide', tr='Karbondioksit', ru='Углекислый газ'), test='co2_test', flammable=False),
}
COLOR_NAMES = {   # basit renk adı çevirisi
 'pale blue (gelatinous)': dict(tr='açık mavi (jelimsi)', ru='голубой (студенистый)'), 'reddish-brown': dict(tr='kızıl kahverengi', ru='красно-бурый'),
 'bright yellow': dict(tr='parlak sarı', ru='ярко-жёлтый'), 'white (gelatinous)': dict(tr='beyaz (jelimsi)', ru='белый (студенистый)'),
 'brick red': dict(tr='tuğla kırmızısı', ru='кирпично-красный'), 'dark brown': dict(tr='koyu kahverengi', ru='тёмно-коричневый'),
 'apple green': dict(tr='elma yeşili', ru='яблочно-зелёный'), 'dirty green': dict(tr='kirli yeşil', ru='грязно-зелёный'),
 'pale yellow': dict(tr='soluk sarı', ru='бледно-жёлтый'), 'pale yellow (cream)': dict(tr='soluk sarı (krem)', ru='кремовый'),
 'yellow (chrome yellow)': dict(tr='sarı (krom sarısı)', ru='жёлтый (хромовый)'), 'green-blue': dict(tr='yeşilimsi mavi', ru='сине-зелёный'),
 'grey-green': dict(tr='gri-yeşil', ru='серо-зелёный'), 'off-white (turns brown in air)': dict(tr='kirli beyaz (havada kahverengileşir)', ru='грязно-белый (буреет на воздухе)'),
 'dark grey-violet crystals': dict(tr='koyu gri-mor kristal', ru='тёмно-серые с фиолетовым кристаллы'), 'black': dict(tr='siyah', ru='чёрный'),
 'dark red-brown': dict(tr='koyu kızıl kahve', ru='тёмно-красно-бурый'), 'pale yellow-white': dict(tr='soluk sarımsı beyaz', ru='бледно-жёлтоватый'),
 'copper-red': dict(tr='bakır kırmızısı', ru='медно-красный'), 'silver-grey': dict(tr='gümüş grisi', ru='серебристо-серый'), 'grey': dict(tr='gri', ru='серый'),
 'dark grey': dict(tr='koyu gri', ru='тёмно-серый'), 'colorless': dict(tr='renksiz', ru='бесцветный'), 'white': dict(tr='beyaz', ru='белый'), 'blue': dict(tr='mavi', ru='синий'),
 'deep blue': dict(tr='koyu mavi', ru='тёмно-синий'), 'yellow': dict(tr='sarı', ru='жёлтый'), 'green': dict(tr='yeşil', ru='зелёный'),
 'pale green': dict(tr='soluk yeşil', ru='бледно-зелёный'), 'purple': dict(tr='mor', ru='фиолетовый'), 'brown': dict(tr='kahverengi', ru='коричневый'),
 'yellow-brown': dict(tr='sarı-kahverengi', ru='жёлто-коричневый'), 'blood red': dict(tr='kan kırmızısı', ru='кроваво-красный'), 'orange': dict(tr='turuncu', ru='оранжевый'),
 'orange-brown': dict(tr='turuncu-kahve', ru='оранжево-коричневый'), 'violet-blue': dict(tr='mor-mavi', ru='фиолетово-синий'), 'blue-violet': dict(tr='mavimsi mor', ru='сине-фиолетовый'),
 'very pale pink': dict(tr='çok soluk pembe', ru='очень бледно-розовый'),
}
def _cname(name: str, lang: str) -> str:
    if lang == 'en': return name
    d = COLOR_NAMES.get(name)
    return d[lang] if d else name

def _t(lang, key, **kw): return TXT.get(lang, TXT['en'])[key].format(**kw)

# ---------------------------------------------------------------- redoks kuralları
RULES = [
 dict(id='mno4_fe2', react=['MnO4^-', 'Fe^2+', 'H^+'], prod=['Mn^2+', 'Fe^3+', 'H2O'], E=0.74,
      note=dict(tr='Permanganat (mor) Mn²⁺ (neredeyse renksiz)’e indirgenir: titrasyon dönüm noktası.', en='Purple permanganate is reduced to nearly colourless Mn²⁺ (titration end-point).', ru='Фиолетовый перманганат восстанавливается до почти бесцветного Mn²⁺.')),
 dict(id='mno4_h2o2', react=['MnO4^-', 'H2O2', 'H^+'], prod=['Mn^2+', 'O2', 'H2O'], E=0.81, note=dict(tr='H₂O₂ indirgen olarak davranır, O₂ çıkar.', en='H₂O₂ acts as reductant; O₂ is released.', ru='H₂O₂ — восстановитель, выделяется O₂.')),
 dict(id='mno4_ox', react=['MnO4^-', 'C2O4^2-', 'H^+'], prod=['Mn^2+', 'CO2', 'H2O'], E=2.00, note=dict(tr='Oda sıcaklığında yavaştır (Mn²⁺ ile otokatalitik); ~60 °C’de hızlanır.', en='Slow at room temperature (autocatalysed by Mn²⁺); fast near 60 °C.', ru='Медленно при комнатной температуре (автокатализ Mn²⁺).')),
 dict(id='fe2_h2o2', react=['Fe^2+', 'H2O2', 'H^+'], prod=['Fe^3+', 'H2O'], E=1.00, note=dict(tr='Fenton tipi yükseltgenme.', en='Fenton-type oxidation.', ru='Окисление типа Фентона.')),
 dict(id='fe3_i', react=['Fe^3+', 'I^-'], prod=['Fe^2+', 'I2'], E=0.23, note=dict(tr='Fe³⁺ iyodürü I₂’ye yükseltger (kahverengi).', en='Fe³⁺ oxidises iodide to brown I₂.', ru='Fe³⁺ окисляет иодид до бурого I₂.')),
 dict(id='h2o2_i', react=['H2O2', 'I^-', 'H^+'], prod=['I2', 'H2O'], E=1.23, note=dict(tr='Asidik ortamda H₂O₂ iyodürü yükseltger.', en='H₂O₂ oxidises iodide in acid.', ru='В кислой среде H₂O₂ окисляет иодид.')),
 dict(id='i2_s2o3', react=['I2', 'S2O3^2-'], prod=['I^-', 'S4O6^2-'], E=0.46, note=dict(tr='İyodometri: kahverengi iyot renksizleşir.', en='Iodometry: brown iodine is decolourised.', ru='Иодометрия: бурый иод обесцвечивается.')),
]
def _check_balanced(react, rc, prod, pc):
    tot = {}
    for sgn, sp, c in [(1, a, b) for a, b in zip(react, rc)] + [(-1, a, b) for a, b in zip(prod, pc)]:
        atoms, ch = parse(sp)
        for k, v in list(atoms.items()) + [('charge', ch)]: tot[k] = tot.get(k, 0) + sgn * c * v
    if any(v for v in tot.values()): raise FormulaError('dengesiz kural: ' + str(tot))

for _r in RULES:
    if _r['id'] == 'mno4_h2o2':     # O2 hem MnO4⁻ hem H2O2'den gelebileceği için doğrusal çözüm tek değil: bilinen denklem
        _r['coef'] = dict(reactants=[2, 5, 6], products=[2, 5, 8]); _check_balanced(_r['react'], [2, 5, 6], _r['prod'], [2, 5, 8])
    else:
        _r['coef'] = balance([x for x in _r['react']], [x for x in _r['prod']])
    _r['eq'] = equation_text(list(zip(_r['coef']['reactants'], _r['react'])), list(zip(_r['coef']['products'], _r['prod'])))

OXIDANTS = [  # (bileşen, E°, e- sayısı, çökelen/oluşan, kind)
 ('Ag^+', 0.80, 1, 'Ag', 'metal'), ('Fe^3+', 0.77, 1, 'Fe^2+', 'ion'), ('Cu^2+', 0.34, 2, 'Cu', 'metal'), ('Pb^2+', -0.13, 2, 'Pb', 'metal'),
 ('Ni^2+', -0.26, 2, 'Ni', 'metal'), ('Fe^2+', -0.44, 2, 'Fe', 'metal'), ('Zn^2+', -0.76, 2, 'Zn', 'metal'),
]
METAL_COLOR = {'Cu': ('copper-red', '#B87333'), 'Ag': ('silver-grey', '#C0C0C0'), 'Pb': ('grey', '#7A7A7A'), 'Ni': ('silver-grey', '#A8A8A8'),
               'Fe': ('dark grey', '#5A5A5A'), 'Zn': ('grey', '#9A9A9A')}
METAL_LIMIT_G = {'Li': 1.0, 'Na': 1.0, 'K': 0.5, 'Ca': 5.0}
SOLID_LIMIT_G = 1000.0

# ---------------------------------------------------------------- yardımcılar
def _prettify_key(k: str) -> str:
    if k.endswith('(g)'): return pretty(k[:-3]) + '(g)'
    return pretty(k)

def _t_h(T: Dict[str, float]) -> float:
    """Toplam proton fazlası (H bileşeni): -Σ z·T"""
    return -sum(ZC[c] * v for c, v in T.items() if c in ZC)

_EST_USED: List[str] = []
def _estimate_hf(key: str) -> Optional[float]:
    """Tablosu olmayan sulu türler için kaba tahmin: bileşen ΔHf toplamı + sabit bağlanma entalpisi
    (hidroliz +40 kJ/mol OH başına; amin/diğer ligand −15 kJ/mol; protonlanma ≈ 0)."""
    if key not in D.SPECIES: return None
    comps, _ = D.SPECIES[key]
    tot = 0.0
    for c, n in comps.items():
        if c == 'H^+':
            if n < 0: tot += (-n) * (D.HF['H2O'] + 40.0)       # M + nH2O -> M(OH)n + nH+
            continue
        h = D.HF.get(c)
        if h is None: return None
        if c == 'NH3' or c in ('SCN^-', 'Cl^-'):
            tot += n * (h - 15.0) if len(comps) > 1 and not (len(comps) == 2 and 'H^+' in comps) else n * h
        else:
            tot += n * h
    _EST_USED.append(key)
    return tot

def _hf_atoms(key: str, solid: bool = False):
    k = key[:-3] if key.endswith(('(g)', '(s)')) else (key[:-4] if key.endswith('(aq)') else key)
    atoms, _ = parse(k)
    if solid: return D.HF.get(key + '(s)', D.HF.get(key)), atoms
    hf = D.HF.get(key, D.HF.get(k))
    if hf is None: hf = _estimate_hf(key)
    return hf, atoms

def _color_of_solution(sol_conc: Dict[str, float]) -> Tuple[str, str, float]:
    ws, cols = [], []
    for k, c in sol_conc.items():
        ic = D.ION_COLORS.get(k)
        if ic and c > 1e-7:
            ws.append(ic[2] * c); cols.append((ic[1], ic[0], ic[2] * c))
    tot = sum(ws)
    if tot <= 0: return '#FFFFFF', 'colorless', 0.0
    r = g = b = 0.0
    for hx, nm, w in cols:
        r += int(hx[1:3], 16) * w / tot; g += int(hx[3:5], 16) * w / tot; b += int(hx[5:7], 16) * w / tot
    alpha = 1 - math.exp(-tot)
    out = [255 + (v - 255) * alpha for v in (r, g, b)]
    dom = max(cols, key=lambda x: x[2])[1]
    return '#%02X%02X%02X' % tuple(round(v) for v in out), (dom if alpha > 0.06 else 'colorless'), alpha

def _reagent_phases(rids) -> Dict[str, dict]:
    extra = dict(_SOL_EXTRA)
    for sid in rids:
        if sid in D.REAGENT_ONLY: extra[sid] = D.REAGENT_ONLY[sid]
    return extra

# ---------------------------------------------------------------- ana fonksiyon
def mix(reagents: List[dict], temperature_c: float = 25.0, pressure_kpa: float = 101.325, lang: str = 'tr',
        indicator: Optional[str] = None) -> dict:
    lang = lang if lang in TXT else 'en'
    if not reagents: raise MixError('En az bir reaktif gerekli')
    if len(reagents) > 12: raise MixError('En fazla 12 reaktif')
    if not (0.0 <= temperature_c <= 90.0): raise MixError('Sıcaklık 0–90 °C aralığında olmalı')
    TK = temperature_c + 273.15
    T: Dict[str, float] = {}
    metals: Dict[str, float] = {}
    V_ml = 0.0; gas_in: Dict[str, float] = {}
    infos = []; warnings: List[str] = []; hazards: set = set(); rids = []
    init_h: List[Tuple[Optional[float], dict, float]] = []   # (hf, atoms, mol)
    heat_ok = True
    for r in reagents:
        sid = r.get('substance')
        sub = SUB.CATALOG.get(sid)
        if not sub: raise MixError(f"Bilinmeyen madde: {sid!r} (katalogda yok)")
        form = r.get('form') or sub.forms[0]
        if form not in sub.forms: raise MixError(f"{sid} için '{form}' biçimi desteklenmiyor (izin verilen: {', '.join(sub.forms)})")
        hazards.update(sub.hazards); rids.append(sid)
        n = 0.0; mass = None
        if form == 'solution':
            v = float(r.get('volume_ml') or 0); c = float(r.get('concentration_m') or 0)
            if not (0 < v <= 2000): raise MixError(f"{sid}: hacim 0–2000 mL arasında olmalı")
            if not (0 < c <= sub.max_conc): raise MixError(f"{sid}: derişim 0–{sub.max_conc} mol/L arasında olmalı (model seyreltik/orta derişimli çözeltiler içindir)")
            n = c * v / 1000.0; V_ml += v
        elif form == 'liquid':
            v = float(r.get('volume_ml') or 0)
            if not (0 < v <= 2000): raise MixError('Su hacmi 0–2000 mL arasında olmalı')
            V_ml += v; infos.append(dict(id=sid, form=form, mol=0.0, mass_g=v)); continue
        elif form == 'gas':
            if r.get('moles') is not None: n = float(r['moles'])
            else:
                v = float(r.get('volume_ml') or 0); n = pressure_kpa * 1000.0 * (v * 1e-6) / (R_GAS * TK)
            if not (0 < n <= 5): raise MixError(f"{sid}: gaz miktarı 0–5 mol arasında olmalı")
            gas_in[sid] = gas_in.get(sid, 0) + n
        elif form == 'solid':
            if r.get('mass_g') is not None:
                mass = float(r['mass_g']); n = mass / sub.molar_mass
            elif r.get('moles') is not None:
                n = float(r['moles']); mass = n * sub.molar_mass
            else: raise MixError(f"{sid}: katı için mass_g veya moles gerekli")
            lim = METAL_LIMIT_G.get(sid, SOLID_LIMIT_G)
            if not (0 < mass <= lim): raise MixError(f"{sid}: kütle 0–{lim} g arasında olmalı" + (' (güvenlik sınırı: bu madde suyla şiddetli tepkimeye girer)' if sid in METAL_LIMIT_G else ''))
        # toplamlara ekle
        if sub.kind == 'metal': metals[sub.metal] = metals.get(sub.metal, 0) + n
        else:
            for c_, k in sub.comps.items(): T[c_] = T.get(c_, 0.0) + k * n
        infos.append(dict(id=sid, form=form, mol=n, mass_g=(mass if mass is not None else n * sub.molar_mass), kind=sub.kind))
        # başlangıç entalpisi
        if form == 'solution':
            try:
                s0 = speciate({c_: k * n for c_, k in sub.comps.items()}, r['volume_ml'] / 1000.0, candidates=[])
                for sp, cc in s0.conc.items():
                    if cc * r['volume_ml'] / 1000.0 < 1e-12: continue
                    hf, at = _hf_atoms(sp); init_h.append((hf, at, cc * r['volume_ml'] / 1000.0))
            except Exception: heat_ok = False
        elif form == 'gas':
            hf, at = _hf_atoms('CO2(g)'); init_h.append((hf, at, n))
        else:
            hf, at = _hf_atoms(sid, solid=(sub.kind != 'metal' or True)); init_h.append((hf, at, n))
    if V_ml <= 0: raise MixError('Çözücü gerekli: en az bir çözelti ya da su ekleyin (hacim > 0)')
    if V_ml > 5000: raise MixError('Toplam hacim en fazla 5000 mL olabilir')
    V = V_ml / 1000.0

    # güvenlik: tehlikeli kombinasyonlar (simüle edilmez)
    if T.get('MnO4^-', 0) > 0 and T.get('Cl^-', 0) > 0 and _t_h(T) > 0:
        raise MixError('Güvenlik: permanganat + HCl/klorür asidik ortamda zehirli klor gazı (Cl₂) açığa çıkarabilir. Bu karışım simüle edilmez; asitlendirme için H₂SO₄ kullanın.')
    if any(i['id'] in ('HNO3',) for i in infos) and any(i.get('kind') == 'metal' and i['id'] in ('Cu', 'Ag', 'Pb') for i in infos):
        raise MixError('Güvenlik: bakır/gümüş/kurşun + nitrik asit zehirli azot oksitleri (NO/NO₂) üretir. Bu tepkime simüle edilmez.')
    if T.get('Ag^+', 0) > 0 and T.get('NH3', 0) > 0 and _t_h(T) < 0:
        warnings.append('Uyarı: amonyaklı gümüş çözeltisi bekletilirse patlayıcı gümüş azotürü/fülminat oluşabilir. Hazırlanır hazırlanmaz uygun şekilde atın.')
    if any(i['id'] in ('Li', 'Na', 'K', 'Ca') for i in infos): warnings.append('Uyarı: alkali/toprak alkali metaller suyla şiddetle tepkir; H₂ tutuşabilir. Yalnızca eğitmen gözetiminde, çok küçük miktarla.')

    phases = _reagent_phases(rids)
    co2_sat = 0.034 if 'CO2' in gas_in else 1.4e-5
    def spec(Tx): return speciate(Tx, V, extra_solids=phases, co2_sat=co2_sat)

    reactions: List[dict] = []
    gases: Dict[str, float] = {}
    deposits: Dict[str, float] = {}
    T0 = dict(T); _EST_USED.clear()

    # 1) redoks kuralları
    for rule in RULES:
        co = dict(zip(rule['react'], rule['coef']['reactants']))
        pr = dict(zip(rule['prod'], rule['coef']['products']))
        lims = []
        for sp, a in co.items():
            if sp == 'H^+': continue
            lims.append(T.get(sp, 0.0) / a)
        if not lims or min(lims) <= 1e-12: continue
        xi = min(lims)
        if 'H^+' in co:
            th = _t_h(T)
            if th <= 1e-12:
                warnings.append(f"{rule['eq']}: asidik ortam gerekir, bu tepkime atlandı"); continue
            xi = min(xi, th / co['H^+'])
        if xi <= 1e-12: continue
        for sp, a in co.items():
            if sp != 'H^+': T[sp] = T.get(sp, 0) - a * xi
        for sp, a in pr.items():
            if sp == 'H2O': continue
            if sp in ('O2', 'CO2'): gases[sp] = gases.get(sp, 0) + a * xi
            else: T[sp] = T.get(sp, 0) + a * xi
        reactions.append(dict(type='redox', net_ionic=rule['eq'], extent_mol=xi, delta_e_cell_v=rule['E'], note=rule['note'].get(lang) or rule['note']['en']))

    # 2) metaller
    deposit_info = []
    order = sorted(metals, key=lambda m: D.METALS[m]['E'])
    unreacted: Dict[str, float] = {}
    def ph_of(Tx): return spec(Tx).pH
    for m in order:
        md = D.METALS[m]; left = metals[m]; cat = md['cat']; nM = md['n']
        # a) kendinden daha soy katyonlarla yer değiştirme
        for ox, Eox, ne, prod, kind in OXIDANTS:
            if left <= 1e-12: break
            if Eox <= md['E'] or ox == cat or T.get(ox, 0) <= 1e-12: continue
            xi = min(left, T[ox] * ne / nM)      # tüketilen M mol
            if xi <= 1e-12: continue
            ox_used = xi * nM / ne
            T[ox] -= ox_used; T[cat] = T.get(cat, 0) + xi; left -= xi
            if kind == 'metal':
                deposits[prod] = deposits.get(prod, 0) + ox_used
                eq = balance([m, ox], [cat, prod])
                reactions.append(dict(type='displacement', net_ionic=equation_text(list(zip(eq['reactants'], [m, ox])), list(zip(eq['products'], [cat, prod]))),
                                      delta_e_cell_v=round(Eox - md['E'], 2), extent_mol=xi))
            else:
                T[prod] = T.get(prod, 0) + ox_used
                eq = balance([m, ox], [cat, prod])
                reactions.append(dict(type='redox', net_ionic=equation_text(list(zip(eq['reactants'], [m, ox])), list(zip(eq['products'], [cat, prod]))),
                                      delta_e_cell_v=round(Eox - md['E'], 2), extent_mol=xi))
        # b) su / asit ile (H2 çıkışı)
        if left > 1e-12 and md['E'] < 0:
            n_e = nM
            def dissolve(xi):
                Tx = dict(T); Tx[cat] = Tx.get(cat, 0) + xi; return Tx
            xi = 0.0
            if md['stop_pH'] >= 90:        # alkali/toprak alkali: sudan bile H2 çıkarır
                xi = left
            else:
                try:
                    p0 = ph_of(T)
                    if md.get('amphoteric') and p0 >= 12.0:
                        xi = left        # amfoter metal derişik bazda zinkat/alüminat verir
                    elif p0 <= md['stop_pH']:
                        if ph_of(dissolve(left)) <= md['stop_pH']: xi = left
                        else:
                            lo, hi = 0.0, left
                            for _ in range(28):
                                mid = 0.5 * (lo + hi)
                                if ph_of(dissolve(mid)) <= md['stop_pH']: lo = mid
                                else: hi = mid
                            xi = lo
                except SolverError:
                    xi = 0.0
            if xi > 1e-10:
                T[cat] = T.get(cat, 0) + xi; left -= xi
                gases['H2'] = gases.get('H2', 0) + xi * n_e / 2.0
                if md['stop_pH'] >= 90: ionics, prods = [m, 'H2O'], [cat, 'OH^-', 'H2']
                elif md.get('amphoteric') and ph_of(T) >= 11.0 and 'OH^-' in ():
                    ionics, prods = [m, 'H^+'], [cat, 'H2']
                else: ionics, prods = [m, 'H^+'], [cat, 'H2']
                eq = balance(ionics, prods)
                reactions.append(dict(type='metal+acid' if 'H^+' in ionics else 'metal+water',
                                      net_ionic=equation_text(list(zip(eq['reactants'], ionics)), list(zip(eq['products'], prods))), delta_e_cell_v=round(0.0 - md['E'], 2), extent_mol=xi))
                if m == 'Al' and md['stop_pH'] < 90: warnings.append('Alüminyum yüzeyindeki Al₂O₃ tabakası nedeniyle gerçekte tepkime başlangıçta yavaştır.')
        if left > 1e-10: unreacted[m] = left

    # 3) denge türlemesi
    try:
        sol = spec(T)
    except SolverError as e:
        raise MixError(f'Denge hesaplanamadı: {e}')
    if not sol.converged: warnings.append('Denge çözümü tam yakınsamadı; sonuçlar yaklaşıktır.')
    if T.get('S2O3^2-', 0) > 1e-9 and sol.pH < 3.0:
        warnings.append('Uyarı: tiyosülfat güçlü asidik ortamda kükürt ve SO₂ vererek bozunur (modellenmedi). İyodometride çözeltiyi hafif asidik/nötr tutun.')
    if sol.co2_gas_mol > 0: gases['CO2'] = gases.get('CO2', 0) + sol.co2_gas_mol

    # sonuç alanları
    solids_out, prec_list = [], []
    reagent_solid_ids = {i['id'] for i in infos if i['form'] == 'solid'}
    reagent_solid_ids |= {SUB.CATALOG[i['id']].anhydrous for i in infos if i['form'] == 'solid' and i['id'] in SUB.CATALOG}
    precipitates, undissolved = [], []
    for name, mol in sol.solids.items():
        if mol < 1e-6: continue
        try: mm = molar_mass(name)
        except FormulaError: mm = 0
        base = SOLIDS_INFO(name, phases)
        item = dict(formula=name, formula_pretty=pretty(name), moles=mol, mass_g=mol * mm, color=_cname(base['color'], lang), color_en=base['color'], hex=base['hex'],
                    name=SUB.solid_names(name, base.get('comps', {})).get(lang) or pretty(name))
        (undissolved if name in reagent_solid_ids and name not in ('I2',) and name in {i['id'] for i in infos} or name in reagent_solid_ids else precipitates).append(item)
    # ısı
    h_ok = heat_ok
    final_species = {}
    for sp, c in sol.conc.items():
        if c * V > 1e-12: final_species[sp] = final_species.get(sp, 0) + c * V
    solid_keys = set()
    for name, mol in sol.solids.items(): final_species['S:' + name] = mol
    for m_, mol in unreacted.items(): final_species['S:' + m_] = final_species.get('S:' + m_, 0) + mol
    for m_, mol in deposits.items(): final_species['S:' + m_] = final_species.get('S:' + m_, 0) + mol
    for g_, mol in gases.items(): final_species[g_ + '(g)'] = final_species.get(g_ + '(g)', 0) + mol
    # çözünmüş OH^- ve H^+ zaten türlerde; çözünen su sayılmaz
    Hf = 0.0; Hi = 0.0; Of = Oi = 0.0; Hatf = Hati = 0.0
    big = max([m for m in final_species.values()] + [1e-9])
    for sp, mol in final_species.items():
        try: hf, at = _hf_atoms(sp[2:], solid=True) if sp.startswith('S:') else _hf_atoms(sp)
        except FormulaError: h_ok = False; continue
        if hf is None:
            if mol > max(1e-7, 1e-4 * big): h_ok = False
            continue
        Hf += hf * mol; Of += at.get('O', 0) * mol; Hatf += at.get('H', 0) * mol
    for hf, at, mol in init_h:
        if hf is None:
            if mol > 1e-7: h_ok = False
            continue
        Hi += hf * mol; Oi += at.get('O', 0) * mol; Hati += at.get('H', 0) * mol
    dH = None; dT = None; T_end = temperature_c
    if h_ok:
        w_o = Oi - Of; w_h = (Hati - Hatf) / 2.0
        # su dengesi tutarlılığı (eksik tür varsa entalpi güvenilmez)
        if abs(w_o - w_h) <= 1e-6 + 1e-4 * max(abs(w_o), abs(w_h), 1e-9) * 10:
            dH = Hf + w_o * D.HF['H2O'] - Hi
            m_tot = V_ml * 1.0 + sum(i['mass_g'] for i in infos if i['form'] == 'solid') * 0.0
            heat_cap = 4.18 * (V_ml * 1.0)   # J/K  (1 g/mL, c = 4.18 J/g·K)
            dT = -dH * 1000.0 / heat_cap
            T_end = temperature_c + dT
        else:
            h_ok = False
    # gaz hacmi
    gas_out = []
    for g_, mol in gases.items():
        if mol < 1e-9: continue
        info = GAS_INFO[g_]
        vol = mol * R_GAS * TK / (pressure_kpa * 1000.0) * 1e6
        gas_out.append(dict(formula=g_, formula_pretty=pretty(g_), name=info['name'][lang], moles=mol, volume_ml=vol, color=('renksiz' if lang == 'tr' else 'бесцветный' if lang == 'ru' else 'colorless'),
                            flammable=info['flammable'], test=_t(lang, info['test'])))
    # çözelti rengi ve bulanıklık
    hx, cname, alpha = _color_of_solution(sol.conc)
    solid_conc_g_l = sum(p['mass_g'] for p in precipitates) / V
    turb = 1 - math.exp(-solid_conc_g_l / 2.0)
    # renkli çökelek varsa görünür rengi karıştır
    vis = hx
    if precipitates and turb > 0.05:
        big = max(precipitates, key=lambda p: p['mass_g']); a = min(0.85, turb)
        ra, rb = [int(vis[i:i + 2], 16) for i in (1, 3, 5)], [int(big['hex'][i:i + 2], 16) for i in (1, 3, 5)]
        vis = '#%02X%02X%02X' % tuple(round(ra[i] * (1 - a) + rb[i] * a) for i in range(3))
    # gözlemler
    obs = []
    if len(reagents) > 1 or True:
        pass
    for p in precipitates:
        obs.append(dict(code='precipitate', text=_t(lang, 'precip', color=p['color'], name=p['name'], formula=p['formula_pretty'], mass=p['mass_g'])))
    for g_ in gas_out:
        obs.append(dict(code='gas', text=_t(lang, 'gas', name=g_['name'], formula=g_['formula_pretty'], vol=g_['volume_ml'])))
        obs.append(dict(code='gas_test', text=g_['test']))
    for m_, mol in deposits.items():
        cn, _hx = METAL_COLOR.get(m_, ('grey', '#888'))
        obs.append(dict(code='deposit', text=_t(lang, 'deposit', name=SUB.CATALOG[m_].names[lang], color=_cname(cn, lang))))
    for m_, tot in metals.items():
        if m_ not in unreacted or unreacted[m_] < tot * 0.9:
            obs.append(dict(code='metal_dissolves', text=_t(lang, 'metal_dis', name=SUB.CATALOG[m_].names[lang])))
    for i in infos:
        if i['form'] == 'solid' and i.get('kind') in ('salt', 'base', 'oxide'):
            left_mol = sol.solids.get(i['id'], 0) + (sol.solids.get(SUB.CATALOG[i['id']].anhydrous, 0) if i['id'] != SUB.CATALOG[i['id']].anhydrous else 0)
            if left_mol < i['mol'] * 0.05 and i['id'] not in D.SOLIDS or (i['id'] in D.SOLIDS and sol.solids.get(i['id'], 0) < i['mol'] * 0.5 and i['mol'] > 0):
                obs.append(dict(code='solid_dissolves', text=_t(lang, 'solid_dis', name=SUB.CATALOG[i['id']].names[lang])))
    for u in undissolved:
        obs.append(dict(code='undissolved', text=_t(lang, 'undissolved', name=u['name'], mass=u['mass_g'])))
    cplx = _complexes(sol)
    for k, c in cplx[:1]:
        obs.append(dict(code='complex', text=_t(lang, 'complex', name=pretty(k))))
        if k in ('Al(OH)4^-', 'Zn(OH)4^2-', 'Pb(OH)3^-'): obs.append(dict(code='amphoteric', text=_t(lang, 'amphoteric')))
    if cname != 'colorless': obs.append(dict(code='solution_color', text=_t(lang, 'color', color=_cname(cname, lang))))
    if turb > 0.2 and not precipitates: obs.append(dict(code='turbid', text=_t(lang, 'turbid')))
    if dT is not None and abs(dT) >= 0.3:
        obs.append(dict(code='temperature', text=_t(lang, 'temp_up' if dT > 0 else 'temp_down', d=abs(dT))))
        if T_end >= 95: obs.append(dict(code='boil', text=_t(lang, 'boil')))
    obs.append(dict(code='ph', text=_t(lang, 'ph', ph=sol.pH)))
    if not any(o['code'] not in ('ph', 'solution_color') for o in obs) and not reactions:
        obs.insert(0, dict(code='no_reaction', text=_t(lang, 'none')))

    # tepkimeler (net iyonik + moleküler)
    reactions += _acid_base_reactions(infos, lang)
    for p in precipitates + undissolved:
        eq = _ppt_equation(p['formula'], phases)
        if eq: reactions.append(dict(type='precipitation' if p in precipitates else 'saturation', net_ionic=eq, mass_g=p['mass_g']))
    reactions += _metathesis(infos, precipitates)
    cx = [k for k, c in _complexes(sol)]
    for k in cx[:1]:
        ions = [c_ for c_ in D.SPECIES[k][0] if c_ != 'H^+']
        try:
            eq = balance(ions, [k]); reactions.append(dict(type='complexation', net_ionic=equation_text(list(zip(eq['reactants'], ions)), [(1, k)])))
        except FormulaError: pass
    # seyrek: net iyonik tekrarları temizle
    seen = set(); uniq = []
    for r_ in reactions:
        key = (r_.get('type'), r_.get('net_ionic'), r_.get('molecular'))
        if key in seen: continue
        seen.add(key); uniq.append(r_)
    reactions = uniq

    dissolved = sorted([dict(species=k, formula_pretty=pretty(k), molarity=c, charge=_charge(k)) for k, c in sol.conc.items() if c > 1e-6 and k not in ('H^+',) or k == 'H^+'],
                       key=lambda d: -d['molarity'])[:25]
    out = dict(
        total_volume_ml=V_ml, temperature_start_c=temperature_c, temperature_end_c=(round(T_end, 2) if dT is not None else None),
        delta_t_c=(round(dT, 2) if dT is not None else None), enthalpy_kj=(round(dH, 3) if dH is not None else None), heat_complete=dH is not None, heat_estimated=bool(_EST_USED), 
        ph=round(sol.pH, 3), ionic_strength=round(sol.ionic_strength, 4),
        solution=dict(color_hex=hx, visible_hex=vis, color_name=_cname(cname, lang), color_intensity=round(alpha, 3), turbidity=round(turb, 3),
                      clarity=('opaque' if turb > 0.7 else 'cloudy' if turb > 0.15 else 'clear')),
        precipitates=[_round_item(p) for p in precipitates], undissolved_solids=[_round_item(u) for u in undissolved],
        gases=[{k: (round(v, 6) if isinstance(v, float) else v) for k, v in g.items()} for g in gas_out],
        deposits=[dict(formula=k, name=SUB.CATALOG[k].names[lang], moles=round(v, 6), mass_g=round(v * SUB.CATALOG[k].molar_mass, 4), color=_cname(METAL_COLOR.get(k, ('grey', ''))[0], lang), hex=METAL_COLOR.get(k, ('', '#888'))[1]) for k, v in deposits.items() if v > 1e-8],
        unreacted_metals=[dict(formula=k, name=SUB.CATALOG[k].names[lang], moles=round(v, 6), mass_g=round(v * SUB.CATALOG[k].molar_mass, 4)) for k, v in unreacted.items()],
        reactions=reactions, observations=obs, dissolved=[{k: (round(v, 8) if isinstance(v, float) else v) for k, v in d.items()} for d in dissolved],
        warnings=warnings, hazards=sorted(hazards), converged=sol.converged,
        model=dict(name='aqueous speciation (mass-action) + redox rules', activity='Davies (I ≤ 0.7 M)', temperature_note='Sabitler 25 °C için; sıcaklık yalnızca gaz hacmi ve ısı hesabında kullanılır', assumptions=[
            'Sabit 25 °C denge sabitleri', 'Seyreltik/orta derişimli sulu çözelti (ideal-benzeri, Davies aktivite düzeltmesi)', 'Çözelti yoğunluğu 1 g/mL, ısı kapasitesi 4.18 J/(g·K), ısı kaybı yok',
            'Redoks ve metal tepkimeleri seçili kinetik kurallarla modellenir']))
    if indicator:
        if indicator != 'universal' and indicator not in INDICATORS: raise MixError('Bilinmeyen indikatör')
        out['indicator'] = indicator_color(indicator, sol.pH)
    return out

_SIMPLE = {'OH^-', 'NH4^+', 'HCO3^-', 'H2CO3', 'HSO4^-', 'HPO4^2-', 'H2PO4^-', 'H3PO4', 'HF', 'CH3COOH', 'HC2O4^-', 'H2C2O4', 'HCrO4^-', 'I3^-'}
def _complexes(sol):
    out = []
    for k, c in sol.conc.items():
        if k in D.SPECIES and k not in _SIMPLE and c > 1e-4:
            comps = D.SPECIES[k][0]
            nh = comps.get('H^+', 0)
            hydroxo_single = nh == -1                    # MOH⁺: hidroliz ürünü, kompleks sayılmaz
            if hydroxo_single: continue
            if 'H^+' in comps and nh > 0: continue
            out.append((k, c))
    return sorted(out, key=lambda x: -x[1])

def _charge(k: str) -> int:
    try: return parse(k)[1]
    except FormulaError: return 0

def _round_item(d):
    return {k: (round(v, 6) if isinstance(v, float) else v) for k, v in d.items()}

def SOLIDS_INFO(name, phases):
    if name in D.SOLIDS: return D.SOLIDS[name]
    if name in D.REAGENT_ONLY: return D.REAGENT_ONLY[name]
    if name in phases: return dict(color='white', hex='#F2F2F2')
    return dict(color='white', hex='#F2F2F2')

def _ppt_equation(name: str, phases: Dict[str, dict]) -> Optional[str]:
    d = D.SOLIDS.get(name) or D.REAGENT_ONLY.get(name) or phases.get(name)
    if not d or name == 'I2': return None
    ions = [c for c in d['comps'] if c != 'H^+']
    h = d['comps'].get('H^+', 0)
    # H^+ katsayısı: negatif -> OH^-, pozitif -> H^+
    left = list(ions)
    if h < 0: left.append('OH^-')
    elif h > 0: left.append('H^+')
    try:
        if name in D.REAGENT_ONLY and h < 0:     # oksit asitte çözünme gösterimi yerine su ile oluşum gösterme
            return None
        eq = balance(left, [name])
    except FormulaError:
        return None
    return equation_text(list(zip(eq['reactants'], left)), [(1, name)]).replace('→', '↓ ←').replace(' ↓ ← ', ' → ') + ' ↓' if False else equation_text(list(zip(eq['reactants'], left)), [(1, name + '(s)')])

def _acid_base_reactions(infos, lang) -> List[dict]:
    out = []
    acids = [i for i in infos if i.get('kind') == 'acid' and i['mol'] > 0]
    bases = [i for i in infos if i.get('kind') == 'base' and i['mol'] > 0]
    carbs = [i for i in infos if i['id'] in SUB.CATALOG and i.get('kind') == 'salt' and 'CO3^2-' in SUB.CATALOG[i['id']].comps and i['mol'] > 0]
    oxides = [i for i in infos if i.get('kind') == 'oxide' and i['mol'] > 0]
    metals = [i for i in infos if i.get('kind') == 'metal']
    def salt_of(cat, an):
        return PAIR.get((cat, an))
    for a in acids:
        asub = SUB.CATALOG[a['id']]
        an_key = ANBYCOMP.get(list(asub.comps)[0])
        for b in bases:
            bs = SUB.CATALOG[b['id']]
            cat = getattr(bs, 'cat', 'NH4' if b['id'] == 'NH3' else None)
            if b['id'] == 'NH3': cat = 'NH4'
            s = salt_of(cat, an_key)
            if not s: continue
            prods = [s] if b['id'] == 'NH3' else [s, 'H2O']
            try:
                eq = balance([a['id'], b['id']], prods)
                out.append(dict(type='neutralization', molecular=equation_text(list(zip(eq['reactants'], [a['id'], b['id']])), list(zip(eq['products'], prods))),
                                net_ionic=('H^+ + OH^- → H2O'.replace('^', '^') if asub.strong and bs.strong else None)))
                if out[-1]['net_ionic']: out[-1]['net_ionic'] = equation_text([(1, 'H^+'), (1, 'OH^-')], [(1, 'H2O')])
                else: out[-1].pop('net_ionic')
            except FormulaError: pass
        for c in carbs:
            cs = SUB.CATALOG[c['id']]
            salt = salt_of(getattr(cs, 'cat', None), an_key) if getattr(cs, 'cat', None) else None
            if c['id'] in ('NaHCO3', 'KHCO3'): salt = salt_of('Na' if c['id'][0] == 'N' else 'K', an_key)
            if not salt: continue
            try:
                eq = balance([a['id'], c['id']], [salt, 'CO2', 'H2O'])
                out.append(dict(type='gas evolution', molecular=equation_text(list(zip(eq['reactants'], [a['id'], c['id']])), list(zip(eq['products'], [salt, 'CO2', 'H2O'])))))
            except FormulaError: pass
        for o in oxides:
            os_ = SUB.CATALOG[o['id']]
            cat = {'CaO': 'Ca', 'CuO': 'Cu', 'ZnO': 'Zn', 'MgO': 'Mg', 'Fe2O3': 'Fe3'}[o['id']]
            salt = salt_of(cat, an_key)
            if not salt: continue
            try:
                eq = balance([a['id'], o['id']], [salt, 'H2O'])
                out.append(dict(type='oxide+acid', molecular=equation_text(list(zip(eq['reactants'], [a['id'], o['id']])), list(zip(eq['products'], [salt, 'H2O'])))))
            except FormulaError: pass
        for mt in metals:
            md = D.METALS[mt['id']]
            if md['E'] >= 0: continue
            cat = {'Fe': 'Fe2', 'Cu': 'Cu'}.get(mt['id'], mt['id'])
            salt = salt_of(cat, an_key)
            if not salt: continue
            try:
                eq = balance([mt['id'], a['id']], [salt, 'H2'])
                out.append(dict(type='metal+acid', molecular=equation_text(list(zip(eq['reactants'], [mt['id'], a['id']])), list(zip(eq['products'], [salt, 'H2'])))))
            except FormulaError: pass
    return out

def _metathesis(infos, precipitates) -> List[dict]:
    out = []
    salts = [i for i in infos if i['id'] in SUB.CATALOG and getattr(SUB.CATALOG[i['id']], 'cat', None) and i['form'] in ('solution', 'solid')]
    ppt_names = {p['formula'] for p in precipitates}
    for i, A in enumerate(salts):
        for B in salts[i + 1:]:
            a, b = SUB.CATALOG[A['id']], SUB.CATALOG[B['id']]
            P = PAIR.get((a.cat, b.an)); Q = PAIR.get((b.cat, a.an))
            if not P or not Q or P in (A['id'], B['id']): continue
            if P not in ppt_names and Q not in ppt_names: continue
            try:
                eq = balance([A['id'], B['id']], [P, Q])
                out.append(dict(type='precipitation', molecular=equation_text(list(zip(eq['reactants'], [A['id'], B['id']])), list(zip(eq['products'], [P + ('(s)' if P in ppt_names else ''), Q + ('(s)' if Q in ppt_names else '')])))))
            except FormulaError: pass
    return out
