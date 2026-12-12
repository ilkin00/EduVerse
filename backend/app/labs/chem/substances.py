"""Reaktif kataloğu: tuzlar (katyon×anyon), asitler, bazlar, metaller, oksitler, gaz. Yalnızca izinli listedeki maddeler
simüle edilir (okul/lise-üniversite laboratuvarı düzeyi; patlayıcı, zehirli gaz, uyuşturucu öncüleri vb. bilinçli olarak YOK)."""
import math
from typing import Dict, List, Optional
from app.labs.chem.formula import molar_mass
from app.labs.chem.data import ZC, SOLUBILITY_G100, KW, COMPONENTS, REAGENT_ONLY
from app.labs.chem import data as D

# katyon: bileşen, yük, formül parçası, ad_en, ad_tr, ad_ru(tamlayan hali)
CATIONS = {
 'Na': ('Na^+',1,'sodium','Sodyum','натрия'), 'K': ('K^+',1,'potassium','Potasyum','калия'), 'Li': ('Li^+',1,'lithium','Lityum','лития'),
 'NH4': ('NH3',1,'ammonium','Amonyum','аммония'), 'Ag': ('Ag^+',1,'silver','Gümüş','серебра'),
 'Ca': ('Ca^2+',2,'calcium','Kalsiyum','кальция'), 'Mg': ('Mg^2+',2,'magnesium','Magnezyum','магния'),
 'Ba': ('Ba^2+',2,'barium','Baryum','бария'), 'Sr': ('Sr^2+',2,'strontium','Stronsiyum','стронция'),
 'Zn': ('Zn^2+',2,'zinc','Çinko','цинка'), 'Fe2': ('Fe^2+',2,'iron(II)','Demir(II)','железа(II)'),
 'Fe3': ('Fe^3+',3,'iron(III)','Demir(III)','железа(III)'), 'Cu': ('Cu^2+',2,'copper(II)','Bakır(II)','меди(II)'),
 'Al': ('Al^3+',3,'aluminium','Alüminyum','алюминия'), 'Pb': ('Pb^2+',2,'lead(II)','Kurşun(II)','свинца(II)'),
 'Ni': ('Ni^2+',2,'nickel(II)','Nikel(II)','никеля(II)'), 'Mn': ('Mn^2+',2,'manganese(II)','Mangan(II)','марганца(II)'),
}
_CATSYM = {'Fe2': 'Fe', 'Fe3': 'Fe'}
# anyon: bileşen (None = OH, bileşen yok), yük, formül, çok atomlu mu, ad_en, ad_tr, ad_ru
ANIONS = {
 'Cl': ('Cl^-',1,'Cl',False,'chloride','klorür','хлорид'), 'Br': ('Br^-',1,'Br',False,'bromide','bromür','бромид'),
 'I': ('I^-',1,'I',False,'iodide','iyodür','иодид'), 'NO3': ('NO3^-',1,'NO3',True,'nitrate','nitrat','нитрат'),
 'SO4': ('SO4^2-',2,'SO4',True,'sulfate','sülfat','сульфат'), 'CO3': ('CO3^2-',2,'CO3',True,'carbonate','karbonat','карбонат'),
 'PO4': ('PO4^3-',3,'PO4',True,'phosphate','fosfat','фосфат'), 'F': ('F^-',1,'F',False,'fluoride','florür','фторид'),
 'OH': (None,1,'OH',True,'hydroxide','hidroksit','гидроксид'), 'Ac': ('CH3COO^-',1,'CH3COO',True,'acetate','asetat','ацетат'),
 'Ox': ('C2O4^2-',2,'C2O4',True,'oxalate','oksalat','оксалат'), 'CrO4': ('CrO4^2-',2,'CrO4',True,'chromate','kromat','хромат'),
 'SCN': ('SCN^-',1,'SCN',True,'thiocyanate','tiyosiyanat','роданид'), 'ClO4': ('ClO4^-',1,'ClO4',True,'perchlorate','perklorat','перхлорат'),
 'MnO4': ('MnO4^-',1,'MnO4',True,'permanganate','permanganat','перманганат'), 'S2O3': ('S2O3^2-',2,'S2O3',True,'thiosulfate','tiyosülfat','тиосульфат'),
}
ALLOWED = {
 'Na': ['Cl','Br','I','NO3','SO4','CO3','PO4','F','OH','Ac','Ox','CrO4','SCN','ClO4','MnO4','S2O3'],
 'K': ['Cl','Br','I','NO3','SO4','CO3','PO4','OH','CrO4','SCN','MnO4'], 'Li': ['Cl','NO3','CO3','OH'],
 'NH4': ['Cl','NO3','SO4','Ac','SCN','Ox'], 'Ag': ['NO3'],
 'Ca': ['Cl','NO3','OH','CO3','SO4','F','PO4','Ox'], 'Mg': ['Cl','NO3','SO4','OH','CO3','F'],
 'Ba': ['Cl','NO3','OH','SO4','CO3','CrO4'], 'Sr': ['Cl','NO3','SO4','CO3'],
 'Zn': ['Cl','NO3','SO4','OH','CO3'], 'Fe2': ['Cl','SO4','OH'], 'Fe3': ['Cl','NO3','SO4','OH','PO4'],
 'Cu': ['Cl','NO3','SO4','OH','CO3'], 'Al': ['Cl','NO3','SO4','OH','PO4'],
 'Pb': ['NO3','Cl','I','SO4','CrO4','Br'], 'Ni': ['Cl','NO3','SO4','OH'], 'Mn': ['Cl','SO4','OH'],
}
HYDRATES = {'CuSO4': 5, 'FeSO4': 7, 'MgSO4': 7, 'ZnSO4': 7, 'CaCl2': 2, 'Na2CO3': 10, 'Na2SO4': 10}

# GHS piktogramları: GHS01 patlayıcı, 02 alevlenir, 03 yükseltgen, 05 aşındırıcı, 06 zehirli, 07 tahriş/zararlı, 08 sağlık tehlikesi, 09 çevre
_HAZ = {
 'HCl': ['GHS05', 'GHS07'], 'HNO3': ['GHS03', 'GHS05'], 'H2SO4': ['GHS05'], 'H3PO4': ['GHS05'], 'HF': ['GHS05', 'GHS06'],
 'CH3COOH': ['GHS02', 'GHS05'], 'NaOH': ['GHS05'], 'KOH': ['GHS05', 'GHS07'], 'LiOH': ['GHS05'], 'NH3': ['GHS05', 'GHS09'],
 'Ba(OH)2': ['GHS05', 'GHS07'], 'Ca(OH)2': ['GHS05', 'GHS07'], 'AgNO3': ['GHS03', 'GHS05', 'GHS09'],
 'KMnO4': ['GHS03', 'GHS07', 'GHS09'], 'H2O2': ['GHS03', 'GHS05', 'GHS07'], 'K2CrO4': ['GHS06', 'GHS08', 'GHS09'],
 'Na': ['GHS02', 'GHS05'], 'K': ['GHS02', 'GHS05'], 'Li': ['GHS02', 'GHS05'], 'Ca': ['GHS02'], 'Mg': ['GHS02'],
 'CaO': ['GHS05'], 'MgO': [], 'CuO': ['GHS09'],
}
_CAT_HAZ = {'Pb': ['GHS06', 'GHS08', 'GHS09'], 'Ba': ['GHS06'], 'Cu': ['GHS07', 'GHS09'], 'Ni': ['GHS07', 'GHS08', 'GHS09'],
            'Zn': ['GHS07', 'GHS09'], 'Ag': ['GHS09'], 'Mn': ['GHS07'], 'Fe3': ['GHS05', 'GHS07'], 'Al': ['GHS07'], 'Sr': []}

class Substance:
    def __init__(self, id: str, formula: str, kind: str, comps: Dict[str, float], names: Dict[str, str], forms: List[str],
                 hazards: Optional[List[str]] = None, note: str = '', max_conc: float = 6.0, hydrate_n: int = 0,
                 anhydrous: Optional[str] = None, strong: Optional[bool] = None, metal: Optional[str] = None):
        self.id = id; self.formula = formula; self.kind = kind; self.comps = comps; self.names = names; self.forms = forms
        self.hazards = hazards or []; self.note = note; self.max_conc = max_conc
        self.hydrate_n = hydrate_n; self.anhydrous = anhydrous or formula; self.strong = strong; self.metal = metal
        self.molar_mass = molar_mass(formula)
        self.solubility_g100 = SOLUBILITY_G100.get(self.anhydrous)
    def public(self, lang: str = 'tr') -> dict:
        return dict(id=self.id, formula=self.formula, kind=self.kind, name=self.names.get(lang) or self.names['en'], names=self.names,
                    molar_mass=round(self.molar_mass, 3), forms=self.forms, hazards=self.hazards, note=self.note,
                    max_conc_mol_l=self.max_conc, solubility_g_per_100g_water=self.solubility_g100)

CATALOG: Dict[str, Substance] = {}

def _formula(cat: str, an: str) -> str:
    zc = CATIONS[cat][1]; za = ANIONS[an][1]
    from math import gcd
    g = gcd(zc, za); nc, na = za // g, zc // g
    cf = _CATSYM.get(cat, cat); af = ANIONS[an][2]; poly = ANIONS[an][3]
    cs = cf if nc == 1 else (f"({cf}){nc}" if cat == 'NH4' else f"{cf}{nc}")
    if cat == 'NH4': cs = 'NH4' if nc == 1 else f"(NH4){nc}"
    as_ = af if na == 1 else (f"({af}){na}" if poly else f"{af}{na}")
    if an == 'Ac' and nc == 1 and na == 1: return af + cs          # CH3COONa, CH3COONH4
    return cs + as_

def _add(s: Substance): CATALOG[s.id] = s

def _salt_names(cat: str, an: str) -> Dict[str, str]:
    c = CATIONS[cat]; a = ANIONS[an]
    en = f"{c[2].capitalize()} {a[4]}"; tr = f"{c[3]} {a[5]}"; ru = f"{a[6].capitalize()} {c[4]}"
    return dict(en=en, tr=tr, ru=ru)

for cat, ans in ALLOWED.items():
    for an in ans:
        f = _formula(cat, an); zc = CATIONS[cat][1]; za = ANIONS[an][1]
        from math import gcd
        g = gcd(zc, za); nc, na = za // g, zc // g
        comps = {CATIONS[cat][0]: nc}
        if ANIONS[an][0]: comps[ANIONS[an][0]] = na
        is_base = an == 'OH'
        hz = list(_HAZ.get(f, []) or _CAT_HAZ.get(cat, []))
        forms = ['solid', 'solution']
        if an == 'OH' and f in ('Mg(OH)2', 'Zn(OH)2', 'Fe(OH)3', 'Fe(OH)2', 'Al(OH)3', 'Ni(OH)2', 'Mn(OH)2', 'Cu(OH)2'): forms = ['solid']
        if f in D.SOLIDS and f not in SOLUBILITY_G100 and 'solution' in forms and f not in ('CaCO3',):
            forms = ['solid']       # az çözünen tuz: katı olarak eklenir (çözelti hazırlanamaz)
        mc = 6.0
        if f == 'Ca(OH)2': forms, mc = ['solid', 'solution'], 0.02
        sub = Substance(f, f, 'base' if is_base else 'salt', comps, _salt_names(cat, an), forms, hz,
                        strong=True if is_base and cat in ('Na', 'K', 'Li', 'Ba', 'Sr', 'Ca') else None, max_conc=mc)
        sub.cat, sub.an = cat, an
        _add(sub)
        if f in HYDRATES and False: pass
# hidratlar
for base, n in HYDRATES.items():
    b = CATALOG.get(base)
    if not b: continue
    hf = f"{base}.{n}H2O"
    nm = {k: f"{v} {{}}-hydrate".replace('{}', str(n)) if k == 'en' else (f"{v} {n} sulu" if k == 'tr' else f"{v} {n}-водный") for k, v in b.names.items()}
    _add(Substance(hf, hf, 'salt', dict(b.comps), nm, ['solid'], list(b.hazards), hydrate_n=n, anhydrous=base))
# özel tuzlar
_add(Substance('NaHCO3', 'NaHCO3', 'salt', {'Na^+': 1, 'CO3^2-': 1}, dict(en='Sodium hydrogencarbonate (baking soda)', tr='Sodyum bikarbonat (karbonat)', ru='Гидрокарбонат натрия'), ['solid', 'solution']))
_add(Substance('KHCO3', 'KHCO3', 'salt', {'K^+': 1, 'CO3^2-': 1}, dict(en='Potassium hydrogencarbonate', tr='Potasyum bikarbonat', ru='Гидрокарбонат калия'), ['solid', 'solution']))
# asitler (bileşen = anyon; H+ yük dengesinden gelir)
_acids = [
 ('HCl', 'Cl^-', 'Hydrochloric acid', 'Hidroklorik asit (tuz ruhu)', 'Соляная кислота', True),
 ('HBr', 'Br^-', 'Hydrobromic acid', 'Hidrobromik asit', 'Бромоводородная кислота', True),
 ('HI', 'I^-', 'Hydroiodic acid', 'Hidroiyodik asit', 'Иодоводородная кислота', True),
 ('HNO3', 'NO3^-', 'Nitric acid', 'Nitrik asit', 'Азотная кислота', True),
 ('H2SO4', 'SO4^2-', 'Sulfuric acid', 'Sülfürik asit', 'Серная кислота', True),
 ('HClO4', 'ClO4^-', 'Perchloric acid', 'Perklorik asit', 'Хлорная кислота', True),
 ('H3PO4', 'PO4^3-', 'Phosphoric acid', 'Fosforik asit', 'Фосфорная кислота', False),
 ('CH3COOH', 'CH3COO^-', 'Acetic acid', 'Asetik asit (sirke asidi)', 'Уксусная кислота', False),
 ('HF', 'F^-', 'Hydrofluoric acid', 'Hidroflorik asit', 'Плавиковая кислота', False),
 ('H2C2O4', 'C2O4^2-', 'Oxalic acid', 'Okzalik asit', 'Щавелевая кислота', False),
]
for f, comp, en, tr, ru, strong in _acids:
    mc = 3.0 if f == 'HF' else 6.0
    _add(Substance(f, f, 'acid', {comp: 1}, dict(en=en, tr=tr, ru=ru), ['solution'], _HAZ.get(f, ['GHS05']), strong=strong, max_conc=mc,
                   note='Zayıf asit' if not strong else 'Güçlü asit'))
_add(Substance('NH3', 'NH3', 'base', {'NH3': 1}, dict(en='Ammonia solution', tr='Amonyak çözeltisi', ru='Раствор аммиака'), ['solution'], _HAZ['NH3'], strong=False, max_conc=6.0, note='Zayıf baz; çeker ocakta kullanılır'))
_add(Substance('H2O2', 'H2O2', 'neutral', {'H2O2': 1}, dict(en='Hydrogen peroxide', tr='Hidrojen peroksit', ru='Пероксид водорода'), ['solution'], _HAZ['H2O2'], max_conc=1.0))
_add(Substance('H2O', 'H2O', 'solvent', {}, dict(en='Water', tr='Su', ru='Вода'), ['liquid'], []))
_add(Substance('CO2', 'CO2', 'gas', {'CO3^2-': 1}, dict(en='Carbon dioxide', tr='Karbondioksit', ru='Углекислый газ'), ['gas'], [], note='Kireç suyu testi için'))
# metaller
for sym, nm in (('Li', ('Lithium', 'Lityum', 'Литий')), ('Na', ('Sodium', 'Sodyum', 'Натрий')), ('K', ('Potassium', 'Potasyum', 'Калий')),
                ('Ca', ('Calcium', 'Kalsiyum', 'Кальций')), ('Mg', ('Magnesium', 'Magnezyum', 'Магний')), ('Al', ('Aluminium', 'Alüminyum', 'Алюминий')),
                ('Zn', ('Zinc', 'Çinko', 'Цинк')), ('Fe', ('Iron', 'Demir', 'Железо')), ('Ni', ('Nickel', 'Nikel', 'Никель')),
                ('Pb', ('Lead', 'Kurşun', 'Свинец')), ('Cu', ('Copper', 'Bakır', 'Медь')), ('Ag', ('Silver', 'Gümüş', 'Серебро'))):
    _add(Substance(sym, sym, 'metal', {}, dict(en=nm[0], tr=nm[1], ru=nm[2]), ['solid'], _HAZ.get(sym, ['GHS09'] if sym in ('Pb', 'Ni') else []),
                   metal=sym, note='Alkali/toprak alkali metaller için kütle sınırı vardır' if sym in ('Li', 'Na', 'K', 'Ca') else ''))
# oksitler
_add(Substance('CaO', 'CaO', 'oxide', {'Ca^2+': 1}, dict(en='Calcium oxide (quicklime)', tr='Kalsiyum oksit (sönmemiş kireç)', ru='Оксид кальция'), ['solid'], _HAZ['CaO'], note='Suyla Ca(OH)2 oluşturur (ekzotermik)'))
for f, comp_, en, tr, ru in (('CuO', {}, 'Copper(II) oxide', 'Bakır(II) oksit', 'Оксид меди(II)'), ('ZnO', {}, 'Zinc oxide', 'Çinko oksit', 'Оксид цинка'),
                               ('MgO', {}, 'Magnesium oxide', 'Magnezyum oksit', 'Оксид магния'), ('Fe2O3', {}, 'Iron(III) oxide', 'Demir(III) oksit', 'Оксид железа(III)')):
    cat = {'CuO': 'Cu^2+', 'ZnO': 'Zn^2+', 'MgO': 'Mg^2+', 'Fe2O3': 'Fe^3+'}[f]; n = 2 if f == 'Fe2O3' else 1
    _add(Substance(f, f, 'oxide', {cat: n}, dict(en=en, tr=tr, ru=ru), ['solid'], _HAZ.get(f, []), note='Su ile reaksiyon vermez; asitte çözünür'))

# çok çözünür tuzlar için doygunluk katı fazları
def solubility_solids() -> Dict[str, dict]:
    out = {}
    for f, g in SOLUBILITY_G100.items():
        s = CATALOG.get(f)
        if not s or not s.comps: continue
        w = g / (100.0 + g); rho = 1.0 + 0.75 * w
        M = min((g / molar_mass(f)) * 10.0 / ((100.0 + g) / (100.0 * rho)), 1e3)      # doygun molarite
        q = sum(ZC[k] * v for k, v in s.comps.items())
        h = -q                                    # H+ katsayısı (OH⁻ için negatif, NH4⁺/HCO3⁻ için pozitif)
        comps = dict(s.comps)
        if h: comps['H^+'] = h
        logk = sum(v * math.log10(v * M) for k, v in s.comps.items())
        if f in ('NaHCO3', 'KHCO3'):
            logk += math.log10(M) - 10.33          # [Na][HCO3] = M², HCO3 = CO3·H·10^10.33
        elif getattr(s, 'cat', None) == 'NH4':
            n4 = s.comps.get('NH3', 0)
            logk += n4 * (math.log10(M) - 9.25)    # NH4⁺ = NH3·H·10^9.25
        elif s.kind == 'base':
            n_oh = -h
            logk += n_oh * (math.log10(n_oh * M) + KW)
        from app.labs.chem.solver import _gamma
        logk += sum(v * math.log10(_gamma(ZC[k], 0.7)) for k, v in comps.items())   # doygunlukta derişim-tabanlı K'ya denk gelsin
        out[f] = dict(comps=comps, logk=logk, color='white', hex='#F2F2F2', soluble=True)
    return out

def get(sid: str) -> Substance:
    if sid not in CATALOG: raise KeyError(sid)
    return CATALOG[sid]

def all_substances() -> List[Substance]:
    return list(CATALOG.values())


CATBYCOMP = {v[0]: k for k, v in CATIONS.items()}
_NAME_OVERRIDE = {'Ag2O': dict(en='Silver oxide', tr='Gümüş oksit', ru='Оксид серебра'), 'I2': dict(en='Iodine', tr='İyot', ru='Иод')}

def solid_names(name: str, comps: Dict[str, float]) -> Dict[str, str]:
    """Katı faz adı (en/tr/ru): katyon + anyon bileşenlerinden."""
    if name in CATALOG: return CATALOG[name].names
    if name in _NAME_OVERRIDE: return _NAME_OVERRIDE[name]
    cats = [k for k in comps if k != 'H^+' and ZC.get(k, 0) > 0 or k == 'NH3']
    ans = [k for k in comps if k != 'H^+' and ZC.get(k, 0) < 0]
    if comps.get('H^+', 0) < 0: ans = ['OH']
    else: ans = [ANBYCOMP_[k] for k in ans if k in ANBYCOMP_]
    if len(cats) == 1 and len(ans) == 1 and cats[0] in CATBYCOMP:
        c = CATIONS[CATBYCOMP[cats[0]]]; a = ANIONS[ans[0]] if ans[0] in ANIONS else None
        if a: return dict(en=f"{c[2].capitalize()} {a[4]}", tr=f"{c[3]} {a[5]}", ru=f"{a[6].capitalize()} {c[4]}")
    return dict(en=name, tr=name, ru=name)

ANBYCOMP_ = {v[0]: k for k, v in ANIONS.items() if v[0]}
