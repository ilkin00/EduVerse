"""Termodinamik veri (25 °C, I→0). Değerler ders kitabı/CRC düzeyindedir (yaklaşık); aktivite katsayıları ihmal edilir.

Model: BİLEŞENLER (serbest H+, metal iyonları, anyonlar, NH3...) + ikincil TÜRLER (log K ile bileşenlerden oluşur)
+ KATI FAZLAR (log Ksp). H bileşeni: OH- = H'nin -1'i (log K = -14)."""
from typing import Dict, List, Tuple

KW = 14.0

# ---- bileşenler: anahtar -> (yük, ad_en, ad_tr, ad_ru) ----
COMPONENTS: Dict[str, Tuple[int, str, str, str]] = {
 'H^+': (1, 'hydrogen ion', 'hidrojen iyonu', 'ион водорода'),
 'Na^+': (1, 'sodium', 'sodyum', 'натрий'), 'K^+': (1, 'potassium', 'potasyum', 'калий'),
 'Li^+': (1, 'lithium', 'lityum', 'литий'), 'NH3': (0, 'ammonia', 'amonyak', 'аммиак'),
 'Ag^+': (1, 'silver', 'gümüş', 'серебро'), 'Ca^2+': (2, 'calcium', 'kalsiyum', 'кальций'),
 'Mg^2+': (2, 'magnesium', 'magnezyum', 'магний'), 'Ba^2+': (2, 'barium', 'baryum', 'барий'),
 'Sr^2+': (2, 'strontium', 'stronsiyum', 'стронций'), 'Zn^2+': (2, 'zinc', 'çinko', 'цинк'),
 'Fe^2+': (2, 'iron(II)', 'demir(II)', 'железо(II)'), 'Fe^3+': (3, 'iron(III)', 'demir(III)', 'железо(III)'),
 'Cu^2+': (2, 'copper(II)', 'bakır(II)', 'медь(II)'), 'Al^3+': (3, 'aluminium', 'alüminyum', 'алюминий'),
 'Pb^2+': (2, 'lead(II)', 'kurşun(II)', 'свинец(II)'), 'Ni^2+': (2, 'nickel(II)', 'nikel(II)', 'никель(II)'),
 'Mn^2+': (2, 'manganese(II)', 'mangan(II)', 'марганец(II)'),
 'Cl^-': (-1, 'chloride', 'klorür', 'хлорид'), 'Br^-': (-1, 'bromide', 'bromür', 'бромид'),
 'I^-': (-1, 'iodide', 'iyodür', 'иодид'), 'NO3^-': (-1, 'nitrate', 'nitrat', 'нитрат'),
 'SO4^2-': (-2, 'sulfate', 'sülfat', 'сульфат'), 'CO3^2-': (-2, 'carbonate', 'karbonat', 'карбонат'),
 'PO4^3-': (-3, 'phosphate', 'fosfat', 'фосфат'), 'F^-': (-1, 'fluoride', 'florür', 'фторид'),
 'CH3COO^-': (-1, 'acetate', 'asetat', 'ацетат'), 'C2O4^2-': (-2, 'oxalate', 'oksalat', 'оксалат'),
 'CrO4^2-': (-2, 'chromate', 'kromat', 'хромат'), 'SCN^-': (-1, 'thiocyanate', 'tiyosiyanat', 'роданид'),
 'ClO4^-': (-1, 'perchlorate', 'perklorat', 'перхлорат'), 'MnO4^-': (-1, 'permanganate', 'permanganat', 'перманганат'),
 'S2O3^2-': (-2, 'thiosulfate', 'tiyosülfat', 'тиосульфат'), 'H2O2': (0, 'hydrogen peroxide', 'hidrojen peroksit', 'пероксид водорода'),
 'I2': (0, 'iodine', 'iyot', 'иод'), 'S4O6^2-': (-2, 'tetrathionate', 'tetrationat', 'тетратионат'),
}
ZC = {k: v[0] for k, v in COMPONENTS.items()}

def _hyd(m: str, n: int, logbeta: float, key: str):
    """M^z+ + n OH- ⇌ M(OH)n  (log β)  →  H cinsinden."""
    return key, {m: 1, 'H^+': -n}, logbeta - KW * n

def _cplx(m: str, lig: str, n: int, logbeta: float, key: str):
    return key, {m: 1, lig: n}, logbeta

# ikincil türler: anahtar -> (bileşen katsayıları, log K)  (OH- dahil)
_SP: List[tuple] = [
 ('OH^-', {'H^+': -1}, -KW),
 ('NH4^+', {'NH3': 1, 'H^+': 1}, 9.25),
 ('HCO3^-', {'CO3^2-': 1, 'H^+': 1}, 10.33), ('H2CO3', {'CO3^2-': 1, 'H^+': 2}, 16.68),
 ('HSO4^-', {'SO4^2-': 1, 'H^+': 1}, 1.99),
 ('HPO4^2-', {'PO4^3-': 1, 'H^+': 1}, 12.32), ('H2PO4^-', {'PO4^3-': 1, 'H^+': 2}, 19.53), ('H3PO4', {'PO4^3-': 1, 'H^+': 3}, 21.68),
 ('HF', {'F^-': 1, 'H^+': 1}, 3.17),
 ('CH3COOH', {'CH3COO^-': 1, 'H^+': 1}, 4.76),
 ('HC2O4^-', {'C2O4^2-': 1, 'H^+': 1}, 4.27), ('H2C2O4', {'C2O4^2-': 1, 'H^+': 2}, 5.52),
 ('HCrO4^-', {'CrO4^2-': 1, 'H^+': 1}, 6.49),
 # hidroliz / hidroksokompleksler
 _hyd('Fe^3+', 1, 11.81, 'FeOH^2+'), _hyd('Fe^3+', 2, 22.33, 'Fe(OH)2^+'),
 _hyd('Al^3+', 1, 9.0, 'AlOH^2+'), _hyd('Al^3+', 4, 33.9, 'Al(OH)4^-'),
 _hyd('Cu^2+', 1, 6.0, 'CuOH^+'), _hyd('Zn^2+', 1, 5.0, 'ZnOH^+'), _hyd('Zn^2+', 4, 17.0, 'Zn(OH)4^2-'),
 _hyd('Fe^2+', 1, 4.5, 'FeOH^+'), _hyd('Pb^2+', 1, 6.3, 'PbOH^+'), _hyd('Pb^2+', 3, 13.9, 'Pb(OH)3^-'),
 _hyd('Ni^2+', 1, 4.1, 'NiOH^+'), _hyd('Mn^2+', 1, 3.4, 'MnOH^+'), _hyd('Mg^2+', 1, 2.6, 'MgOH^+'), _hyd('Ca^2+', 1, 1.3, 'CaOH^+'),
 # amin kompleksleri (CRC, kümülatif)
 _cplx('Ag^+', 'NH3', 1, 3.24, 'Ag(NH3)^+'), _cplx('Ag^+', 'NH3', 2, 7.05, 'Ag(NH3)2^+'),
 _cplx('Cu^2+', 'NH3', 1, 4.31, 'Cu(NH3)^2+'), _cplx('Cu^2+', 'NH3', 2, 7.98, 'Cu(NH3)2^2+'),
 _cplx('Cu^2+', 'NH3', 3, 11.02, 'Cu(NH3)3^2+'), _cplx('Cu^2+', 'NH3', 4, 13.32, 'Cu(NH3)4^2+'),
 _cplx('Zn^2+', 'NH3', 1, 2.37, 'Zn(NH3)^2+'), _cplx('Zn^2+', 'NH3', 2, 4.81, 'Zn(NH3)2^2+'),
 _cplx('Zn^2+', 'NH3', 3, 7.31, 'Zn(NH3)3^2+'), _cplx('Zn^2+', 'NH3', 4, 9.46, 'Zn(NH3)4^2+'),
 _cplx('Ni^2+', 'NH3', 1, 2.80, 'Ni(NH3)^2+'), _cplx('Ni^2+', 'NH3', 2, 5.04, 'Ni(NH3)2^2+'),
 _cplx('Ni^2+', 'NH3', 3, 6.77, 'Ni(NH3)3^2+'), _cplx('Ni^2+', 'NH3', 4, 7.96, 'Ni(NH3)4^2+'),
 _cplx('Ni^2+', 'NH3', 5, 8.71, 'Ni(NH3)5^2+'), _cplx('Ni^2+', 'NH3', 6, 8.74, 'Ni(NH3)6^2+'),
 # diğer kompleksler
 _cplx('Ag^+', 'Cl^-', 1, 3.04, 'AgCl(aq)'), _cplx('Ag^+', 'Cl^-', 2, 5.04, 'AgCl2^-'),
 _cplx('Fe^3+', 'SCN^-', 1, 2.95, 'FeSCN^2+'),
 _cplx('Pb^2+', 'Cl^-', 1, 1.6, 'PbCl^+'),
 ('I3^-', {'I2': 1, 'I^-': 1}, 2.85),
]
SPECIES: Dict[str, Tuple[Dict[str, int], float]] = {k: (c, lk) for k, c, lk in _SP}
def species_charge(key: str) -> int:
    c, _ = SPECIES[key]
    return sum(ZC[k] * n for k, n in c.items())

# ---- katı fazlar: anahtar -> (bileşen katsayıları (H dahil), log Ksp, renk adı, renk hex) ----
def _sol(cat: str, n_c: int, an: str, n_a: int, logksp: float):
    return {cat: n_c, an: n_a}, logksp
def _oh(m: str, n: int, ksp_oh: float):
    return {m: 1, 'H^+': -n}, ksp_oh + KW * n     # [M][OH]^n=Ksp -> [M][H]^-n = Ksp/Kw^n

SOLIDS: Dict[str, dict] = {}
def _add(name, comps, logk, cname, chex, **kw):
    SOLIDS[name] = dict(comps=comps, logk=logk, color=cname, hex=chex, **kw)

# halojenürler
_add('AgCl', *_sol('Ag^+',1,'Cl^-',1,-9.75), 'white', '#F4F4F4')
_add('AgBr', *_sol('Ag^+',1,'Br^-',1,-12.27), 'pale yellow (cream)', '#F0E6B0')
_add('AgI', *_sol('Ag^+',1,'I^-',1,-16.07), 'yellow', '#F2DC38')
_add('PbCl2', *_sol('Pb^2+',1,'Cl^-',2,-4.77), 'white', '#F2F2F2')
_add('PbBr2', *_sol('Pb^2+',1,'Br^-',2,-5.18), 'white', '#F2F2EA')
_add('PbI2', *_sol('Pb^2+',1,'I^-',2,-8.01), 'bright yellow', '#F7D90E')
# sülfatlar
_add('BaSO4', *_sol('Ba^2+',1,'SO4^2-',1,-9.97), 'white', '#FAFAFA')
_add('SrSO4', *_sol('Sr^2+',1,'SO4^2-',1,-6.46), 'white', '#FAFAFA')
_add('CaSO4', *_sol('Ca^2+',1,'SO4^2-',1,-4.31), 'white', '#FAFAFA')
_add('PbSO4', *_sol('Pb^2+',1,'SO4^2-',1,-7.60), 'white', '#FAFAFA')
_add('Ag2SO4', *_sol('Ag^+',2,'SO4^2-',1,-4.92), 'white', '#F4F4F4')
# karbonatlar
for _m, _lk in (('Ca',-8.48),('Ba',-8.59),('Sr',-9.25),('Mg',-5.17),('Zn',-9.84),('Fe',-10.50),('Pb',-13.13),('Ni',-6.85),('Mn',-10.65),('Cu',-9.85)):
    _col = {'Cu':('green-blue','#5FB3A1'),'Fe':('grey-green','#A9B8A0'),'Ni':('pale green','#B7DDB0')}.get(_m, ('white','#F6F6F6'))
    _add(f'{_m}CO3', *_sol(f'{_m}^2+',1,'CO3^2-',1,_lk), *_col)
_add('Ag2CO3', *_sol('Ag^+',2,'CO3^2-',1,-11.07), 'pale yellow', '#E6E0A8')
# florürler
for _m, _lk in (('Ca',-10.46),('Ba',-6.74),('Mg',-10.29),('Sr',-8.36),('Pb',-7.48)):
    _add(f'{_m}F2', *_sol(f'{_m}^2+',1,'F^-',2,_lk), 'white', '#F6F6F6')
# fosfatlar
_add('Ca3(PO4)2', *_sol('Ca^2+',3,'PO4^3-',2,-32.68), 'white', '#F6F6F6')
_add('Mg3(PO4)2', *_sol('Mg^2+',3,'PO4^3-',2,-23.98), 'white', '#F6F6F6')
_add('Zn3(PO4)2', *_sol('Zn^2+',3,'PO4^3-',2,-32.05), 'white', '#F6F6F6')
_add('Ba3(PO4)2', *_sol('Ba^2+',3,'PO4^3-',2,-38.2), 'white', '#F6F6F6')
_add('Pb3(PO4)2', *_sol('Pb^2+',3,'PO4^3-',2,-42.1), 'white', '#F6F6F6')
_add('Ag3PO4', *_sol('Ag^+',3,'PO4^3-',1,-16.05), 'yellow', '#E8D84A')
_add('FePO4', *_sol('Fe^3+',1,'PO4^3-',1,-21.9), 'pale yellow-white', '#EDE6C4')
_add('AlPO4', *_sol('Al^3+',1,'PO4^3-',1,-20.0), 'white', '#F6F6F6')
# kromatlar
_add('Ag2CrO4', *_sol('Ag^+',2,'CrO4^2-',1,-11.95), 'brick red', '#A3302A')
_add('BaCrO4', *_sol('Ba^2+',1,'CrO4^2-',1,-9.93), 'yellow', '#EAD83A')
_add('PbCrO4', *_sol('Pb^2+',1,'CrO4^2-',1,-12.55), 'yellow (chrome yellow)', '#F2C80F')
_add('SrCrO4', *_sol('Sr^2+',1,'CrO4^2-',1,-4.66), 'yellow', '#EAD83A')
# oksalatlar
for _m, _lk in (('Ca',-8.63),('Ba',-6.8),('Mg',-5.32),('Pb',-9.32),('Zn',-8.86),('Fe',-6.68),('Ni',-9.4),('Mn',-6.77)):
    _add(f'{_m}C2O4', *_sol(f'{_m}^2+',1,'C2O4^2-',1,_lk), 'white' if _m not in ('Fe',) else 'pale yellow', '#F6F6F6' if _m != 'Fe' else '#EAE29A')
_add('Ag2C2O4', *_sol('Ag^+',2,'C2O4^2-',1,-11.27), 'white', '#F4F4F4')
# hidroksitler (log Ksp OH cinsinden verilir -> H cinsinden dönüştürülür)
for _name, _m, _n, _lk, _cn, _hx in (
    ('Mg(OH)2','Mg^2+',2,-11.25,'white','#F6F6F6'), ('Ca(OH)2','Ca^2+',2,-5.30,'white','#F6F6F6'),
    ('Cu(OH)2','Cu^2+',2,-19.66,'pale blue (gelatinous)','#6FA8DC'), ('Zn(OH)2','Zn^2+',2,-16.52,'white','#F2F2F2'),
    ('Fe(OH)2','Fe^2+',2,-16.31,'dirty green','#8FA67A'), ('Fe(OH)3','Fe^3+',3,-37.1,'reddish-brown','#8B4A1C'),
    ('Al(OH)3','Al^3+',3,-32.9,'white (gelatinous)','#F2F2F2'), ('Ni(OH)2','Ni^2+',2,-15.26,'apple green','#8FD16A'),
    ('Mn(OH)2','Mn^2+',2,-12.7,'off-white (turns brown in air)','#E9DFD0'), ('Pb(OH)2','Pb^2+',2,-14.84,'white','#F2F2F2')):
    _c, _k = _oh(_m, _n, _lk); _add(_name, _c, _k, _cn, _hx)
_add('Ag2O', {'Ag^+': 2, 'H^+': -2}, -15.54 + 28.0, 'dark brown', '#5A3A22')
_add('I2', {'I2': 1}, -2.88, 'dark grey-violet crystals', '#4B3A5C')
# mavi renkli CuI yok (Cu+ bileşen değil); I- + Cu2+ ayrı ele alınmaz.

# ---- yalnızca reaktif olarak eklenirse dikkate alınan (metastabil olmayan, kinetik) katılar ----
REAGENT_ONLY: Dict[str, dict] = {
 'CuO': dict(comps={'Cu^2+': 1, 'H^+': -2}, logk=7.64 - 0.0, color='black', hex='#1C1C1C'),
 'ZnO': dict(comps={'Zn^2+': 1, 'H^+': -2}, logk=11.2, color='white', hex='#F6F6F6'),
 'Fe2O3': dict(comps={'Fe^3+': 2, 'H^+': -6}, logk=-3.0, color='dark red-brown', hex='#7A2E1B'),
 'MgO': dict(comps={'Mg^2+': 1, 'H^+': -2}, logk=21.3, color='white', hex='#F6F6F6'),
}
# CuO: CuO + 2H+ -> Cu2+ + H2O  ->  Cu2+ ... H cinsinden: bileşen {Cu2+:1, H+:-2}, logK_çözünme=7.64
# (çözünme sabiti = [Cu2+]/[H+]^2 ; Ksp_H = bu)

# ---- çok çözünür tuzlar: doygunluk (g / 100 g su, 25 °C, susuz tuz) -> katı faz olarak ----
SOLUBILITY_G100: Dict[str, float] = {
 'NaCl': 36.0, 'KCl': 34.4, 'NaNO3': 91.2, 'KNO3': 38.3, 'NaOH': 111.0, 'KOH': 121.0, 'LiOH': 12.8,
 'Na2SO4': 28.1, 'K2SO4': 12.0, 'Na2CO3': 30.7, 'K2CO3': 111.0, 'NaHCO3': 9.6, 'KHCO3': 33.7,
 'NaBr': 94.6, 'KBr': 67.8, 'NaI': 184.0, 'KI': 144.0, 'CaCl2': 81.3, 'MgCl2': 54.6, 'MgSO4': 35.1,
 'ZnSO4': 57.7, 'ZnCl2': 432.0, 'CuSO4': 22.0, 'CuCl2': 75.7, 'FeSO4': 29.5, 'FeCl3': 91.9, 'FeCl2': 68.5,
 'AlCl3': 45.8, 'Al2(SO4)3': 36.4, 'AgNO3': 256.0, 'Pb(NO3)2': 59.7, 'Cu(NO3)2': 138.0, 'Ba(NO3)2': 10.4,
 'Ba(OH)2': 3.9, 'BaCl2': 35.8, 'Ca(NO3)2': 129.0, 'NH4Cl': 37.2, '(NH4)2SO4': 74.4, 'NH4NO3': 211.0,
 'Na3PO4': 14.5, 'KMnO4': 6.4, 'K2CrO4': 63.0, 'NaF': 4.2, 'Na2S2O3': 70.0, 'KSCN': 217.0, 'NaSCN': 139.0,
 'Na2C2O4': 3.7, 'CH3COONa': 46.4, 'NiSO4': 40.4, 'NiCl2': 64.0, 'MnSO4': 52.0, 'Sr(NO3)2': 71.0,
 'Zn(NO3)2': 118.0, 'Fe(NO3)3': 138.0, 'Al(NO3)3': 73.0, 'Mg(NO3)2': 71.0, 'LiCl': 83.0, 'LiNO3': 70.0,
 'SrCl2': 53.9, 'Li2CO3': 1.3, 'NH4SCN': 170.0, 'K3PO4': 90.0,
}

# ---- standart elektrot potansiyelleri (V, 25 °C) ----
METALS: Dict[str, dict] = {
 # sembol: E°(M^n+/M), n, katyon bileşeni, su/asitle reaksiyon üst pH sınırı (kinetik), notlar
 'Li': dict(E=-3.04, n=1, cat='Li^+', stop_pH=99), 'K': dict(E=-2.93, n=1, cat='K^+', stop_pH=99),
 'Ca': dict(E=-2.87, n=2, cat='Ca^2+', stop_pH=99), 'Na': dict(E=-2.71, n=1, cat='Na^+', stop_pH=99),
 'Mg': dict(E=-2.37, n=2, cat='Mg^2+', stop_pH=9.5), 'Al': dict(E=-1.66, n=3, cat='Al^3+', stop_pH=4.0, amphoteric=True),
 'Zn': dict(E=-0.76, n=2, cat='Zn^2+', stop_pH=6.0), 'Fe': dict(E=-0.44, n=2, cat='Fe^2+', stop_pH=5.0),
 'Ni': dict(E=-0.26, n=2, cat='Ni^2+', stop_pH=3.0), 'Pb': dict(E=-0.13, n=2, cat='Pb^2+', stop_pH=1.0),
 'Cu': dict(E=0.34, n=2, cat='Cu^2+', stop_pH=-99), 'Ag': dict(E=0.80, n=1, cat='Ag^+', stop_pH=-99),
}
MOLAR = {'Fe3+/Fe2+': 0.77}

# ---- oluşum entalpileri ΔHf° (kJ/mol, 25 °C) ----
HF: Dict[str, float] = {
 'H^+': 0.0, 'OH^-': -230.0, 'H2O': -285.8, 'Na^+': -240.1, 'K^+': -252.4, 'Li^+': -278.5, 'NH4^+': -132.5, 'NH3': -80.3,
 'Ag^+': 105.6, 'Ca^2+': -542.8, 'Mg^2+': -466.9, 'Ba^2+': -537.6, 'Sr^2+': -550.9, 'Zn^2+': -153.9, 'Fe^2+': -89.1,
 'Fe^3+': -48.5, 'Cu^2+': 64.8, 'Al^3+': -531.0, 'Pb^2+': -1.7, 'Ni^2+': -54.0, 'Mn^2+': -220.8,
 'Cl^-': -167.2, 'Br^-': -121.6, 'I^-': -55.2, 'NO3^-': -205.0, 'SO4^2-': -909.3, 'HSO4^-': -887.3,
 'CO3^2-': -677.1, 'HCO3^-': -692.0, 'H2CO3': -699.6, 'PO4^3-': -1277.4, 'HPO4^2-': -1292.1, 'H2PO4^-': -1296.3,
 'H3PO4': -1288.3, 'F^-': -332.6, 'HF': -320.1, 'CH3COO^-': -486.0, 'CH3COOH': -485.8, 'C2O4^2-': -825.1,
 'HC2O4^-': -818.4, 'CrO4^2-': -881.2, 'SCN^-': 76.4, 'ClO4^-': -129.3, 'MnO4^-': -541.4, 'S2O3^2-': -648.5,
 'H2O2': -191.2, 'I2': 22.6, 'I3^-': -51.5, 'AgCl(aq)': -61.6, 'AgCl2^-': -245.2,  'S4O6^2-': -1224.0, 'Cu(NH3)4^2+': -348.5, 'Ag(NH3)2^+': -111.3, 'Zn(NH3)4^2+': -533.5, 'Al(OH)4^-': -1502.5,
 # katılar / gazlar
 'H2(g)': 0.0, 'O2(g)': 0.0, 'CO2(g)': -393.5, 'I2(s)': 0.0,
 'AgCl': -127.0, 'AgBr': -100.4, 'AgI': -61.8, 'PbI2': -175.5, 'PbCl2': -359.4, 'PbSO4': -920.0, 'BaSO4': -1473.2,
 'BaCO3': -1213.0, 'CaCO3': -1207.6, 'CaSO4': -1434.5, 'Ca(OH)2': -985.2, 'Mg(OH)2': -924.5, 'Cu(OH)2': -449.8,
 'Zn(OH)2': -641.9, 'Fe(OH)3': -823.0, 'Fe(OH)2': -569.0, 'Al(OH)3': -1277.0, 'Ni(OH)2': -529.7, 'Mn(OH)2': -695.4,
 'Ag2CrO4': -731.7, 'BaCrO4': -1446.0, 'CaC2O4': -1360.6, 'FeCO3': -740.6, 'ZnCO3': -812.8, 'PbCO3': -699.1,
 'MgCO3': -1095.8, 'SrSO4': -1453.1, 'SrCO3': -1220.1, 'Ag2CO3': -505.8, 'Ag2SO4': -715.9, 'Ca3(PO4)2': -4120.8,
 'CaF2': -1219.6, 'Ag2O': -31.1, 'CuO': -157.3, 'ZnO': -350.5, 'MgO': -601.6, 'Fe2O3': -824.2,
 # çözünür katı reaktifler
 'NaCl': -411.2, 'KCl': -436.5, 'NaOH': -425.6, 'KOH': -424.8, 'Na2CO3': -1130.7, 'NaHCO3': -950.8, 'CaO': -635.1,
 'CuSO4': -771.4, 'CuSO4.5H2O': -2279.7, 'NH4Cl': -314.4, 'NH4NO3': -365.6, 'AgNO3': -124.4, 'Na2SO4': -1387.1,
 'KNO3': -494.6, 'NaNO3': -467.9, 'Pb(NO3)2': -451.9, 'BaCl2': -858.6, 'CaCl2': -795.4, 'MgSO4': -1284.9,
 'ZnSO4': -982.8, 'FeSO4': -928.4, 'KMnO4': -837.2, 'KI': -327.9, 'NaI': -287.8, 'NaBr': -361.1, 'KBr': -393.8, 'NaF': -576.6,
 'Mg': 0.0, 'Zn': 0.0, 'Fe': 0.0, 'Cu': 0.0, 'Ag': 0.0, 'Al': 0.0, 'Pb': 0.0, 'Ni': 0.0, 'Na': 0.0, 'K': 0.0, 'Li': 0.0, 'Ca': 0.0,
}

# ---- iyon renkleri (sulu): anahtar -> (renk adı, hex, göreli yoğunluk ε) ----
ION_COLORS = {
 'Cu^2+': ('blue', '#3A8FD6', 8), 'Cu(NH3)4^2+': ('deep blue', '#1F3FBF', 120), 'Cu(NH3)3^2+': ('blue', '#2F59C9', 35),
 'Cu(NH3)2^2+': ('blue', '#3A74D0', 25), 'Cu(NH3)^2+': ('blue', '#3A8FD6', 15),
 'Fe^3+': ('yellow-brown', '#D9A441', 10), 'FeOH^2+': ('orange-brown', '#C98A2E', 60), 'Fe(OH)2^+': ('brown', '#A9651F', 60),
 'Fe^2+': ('pale green', '#B7D7B0', 2), 'FeOH^+': ('pale green', '#B7D7B0', 2),
 'Ni^2+': ('green', '#6FBF73', 3), 'Ni(NH3)6^2+': ('violet-blue', '#6A5ACD', 12), 'Ni(NH3)4^2+': ('blue-violet', '#5F6ED0', 12),
 'Mn^2+': ('very pale pink', '#F2DCE0', 0.5), 'MnO4^-': ('purple', '#7A1FA2', 2000),
 'CrO4^2-': ('yellow', '#E8D820', 400), 'HCrO4^-': ('orange', '#F0A020', 400),
 'FeSCN^2+': ('blood red', '#B3121B', 3000), 'I2': ('brown', '#7B4B1F', 700), 'I3^-': ('brown', '#7B4B1F', 900),
}
