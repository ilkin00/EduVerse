"""Periyodik tablo (118 element). Kaynak: IUPAC standart atom ağırlıkları (kısaltılmış),
Pauling elektronegatifliği. Radyoaktif elementlerde kütle = en kararlı izotopun kütle numarası."""
from typing import Dict, List, Optional

# Z, sembol, İngilizce, Türkçe, atom kütlesi, Pauling EN
_RAW = [
(1,'H','Hydrogen','Hidrojen',1.008,2.20),(2,'He','Helium','Helyum',4.0026,None),
(3,'Li','Lithium','Lityum',6.94,0.98),(4,'Be','Beryllium','Berilyum',9.0122,1.57),
(5,'B','Boron','Bor',10.81,2.04),(6,'C','Carbon','Karbon',12.011,2.55),
(7,'N','Nitrogen','Azot',14.007,3.04),(8,'O','Oxygen','Oksijen',15.999,3.44),
(9,'F','Fluorine','Flor',18.998,3.98),(10,'Ne','Neon','Neon',20.180,None),
(11,'Na','Sodium','Sodyum',22.990,0.93),(12,'Mg','Magnesium','Magnezyum',24.305,1.31),
(13,'Al','Aluminium','Alüminyum',26.982,1.61),(14,'Si','Silicon','Silisyum',28.085,1.90),
(15,'P','Phosphorus','Fosfor',30.974,2.19),(16,'S','Sulfur','Kükürt',32.06,2.58),
(17,'Cl','Chlorine','Klor',35.45,3.16),(18,'Ar','Argon','Argon',39.948,None),
(19,'K','Potassium','Potasyum',39.098,0.82),(20,'Ca','Calcium','Kalsiyum',40.078,1.00),
(21,'Sc','Scandium','Skandiyum',44.956,1.36),(22,'Ti','Titanium','Titanyum',47.867,1.54),
(23,'V','Vanadium','Vanadyum',50.942,1.63),(24,'Cr','Chromium','Krom',51.996,1.66),
(25,'Mn','Manganese','Mangan',54.938,1.55),(26,'Fe','Iron','Demir',55.845,1.83),
(27,'Co','Cobalt','Kobalt',58.933,1.88),(28,'Ni','Nickel','Nikel',58.693,1.91),
(29,'Cu','Copper','Bakır',63.546,1.90),(30,'Zn','Zinc','Çinko',65.38,1.65),
(31,'Ga','Gallium','Galyum',69.723,1.81),(32,'Ge','Germanium','Germanyum',72.630,2.01),
(33,'As','Arsenic','Arsenik',74.922,2.18),(34,'Se','Selenium','Selenyum',78.971,2.55),
(35,'Br','Bromine','Brom',79.904,2.96),(36,'Kr','Krypton','Kripton',83.798,3.00),
(37,'Rb','Rubidium','Rubidyum',85.468,0.82),(38,'Sr','Strontium','Stronsiyum',87.62,0.95),
(39,'Y','Yttrium','İtriyum',88.906,1.22),(40,'Zr','Zirconium','Zirkonyum',91.224,1.33),
(41,'Nb','Niobium','Niyobyum',92.906,1.6),(42,'Mo','Molybdenum','Molibden',95.95,2.16),
(43,'Tc','Technetium','Teknesyum',98,1.9),(44,'Ru','Ruthenium','Rutenyum',101.07,2.2),
(45,'Rh','Rhodium','Rodyum',102.91,2.28),(46,'Pd','Palladium','Paladyum',106.42,2.20),
(47,'Ag','Silver','Gümüş',107.87,1.93),(48,'Cd','Cadmium','Kadmiyum',112.41,1.69),
(49,'In','Indium','İndiyum',114.82,1.78),(50,'Sn','Tin','Kalay',118.71,1.96),
(51,'Sb','Antimony','Antimon',121.76,2.05),(52,'Te','Tellurium','Tellür',127.60,2.1),
(53,'I','Iodine','İyot',126.90,2.66),(54,'Xe','Xenon','Ksenon',131.29,2.6),
(55,'Cs','Caesium','Sezyum',132.91,0.79),(56,'Ba','Barium','Baryum',137.33,0.89),
(57,'La','Lanthanum','Lantan',138.91,1.10),(58,'Ce','Cerium','Seryum',140.12,1.12),
(59,'Pr','Praseodymium','Praseodim',140.91,1.13),(60,'Nd','Neodymium','Neodim',144.24,1.14),
(61,'Pm','Promethium','Prometyum',145,1.13),(62,'Sm','Samarium','Samaryum',150.36,1.17),
(63,'Eu','Europium','Evropiyum',151.96,1.2),(64,'Gd','Gadolinium','Gadolinyum',157.25,1.2),
(65,'Tb','Terbium','Terbiyum',158.93,1.1),(66,'Dy','Dysprosium','Disprosyum',162.50,1.22),
(67,'Ho','Holmium','Holmiyum',164.93,1.23),(68,'Er','Erbium','Erbiyum',167.26,1.24),
(69,'Tm','Thulium','Tulyum',168.93,1.25),(70,'Yb','Ytterbium','İterbiyum',173.05,1.1),
(71,'Lu','Lutetium','Lutesyum',174.97,1.27),(72,'Hf','Hafnium','Hafniyum',178.49,1.3),
(73,'Ta','Tantalum','Tantal',180.95,1.5),(74,'W','Tungsten','Volfram',183.84,2.36),
(75,'Re','Rhenium','Renyum',186.21,1.9),(76,'Os','Osmium','Osmiyum',190.23,2.2),
(77,'Ir','Iridium','İridyum',192.22,2.20),(78,'Pt','Platinum','Platin',195.08,2.28),
(79,'Au','Gold','Altın',196.97,2.54),(80,'Hg','Mercury','Cıva',200.59,2.00),
(81,'Tl','Thallium','Talyum',204.38,1.62),(82,'Pb','Lead','Kurşun',207.2,2.33),
(83,'Bi','Bismuth','Bizmut',208.98,2.02),(84,'Po','Polonium','Polonyum',209,2.0),
(85,'At','Astatine','Astatin',210,2.2),(86,'Rn','Radon','Radon',222,None),
(87,'Fr','Francium','Fransiyum',223,0.7),(88,'Ra','Radium','Radyum',226,0.9),
(89,'Ac','Actinium','Aktinyum',227,1.1),(90,'Th','Thorium','Toryum',232.04,1.3),
(91,'Pa','Protactinium','Protaktinyum',231.04,1.5),(92,'U','Uranium','Uranyum',238.03,1.38),
(93,'Np','Neptunium','Neptünyum',237,1.36),(94,'Pu','Plutonium','Plütonyum',244,1.28),
(95,'Am','Americium','Amerisyum',243,1.13),(96,'Cm','Curium','Küriyum',247,1.28),
(97,'Bk','Berkelium','Berkelyum',247,1.3),(98,'Cf','Californium','Kaliforniyum',251,1.3),
(99,'Es','Einsteinium','Aynştaynyum',252,1.3),(100,'Fm','Fermium','Fermiyum',257,1.3),
(101,'Md','Mendelevium','Mendelevyum',258,1.3),(102,'No','Nobelium','Nobelyum',259,1.3),
(103,'Lr','Lawrencium','Lavrensiyum',266,1.3),(104,'Rf','Rutherfordium','Rutherfordiyum',267,None),
(105,'Db','Dubnium','Dubniyum',268,None),(106,'Sg','Seaborgium','Seaborgiyum',269,None),
(107,'Bh','Bohrium','Bohriyum',270,None),(108,'Hs','Hassium','Hassiyum',277,None),
(109,'Mt','Meitnerium','Meitneriyum',278,None),(110,'Ds','Darmstadtium','Darmstadtiyum',281,None),
(111,'Rg','Roentgenium','Röntgenyum',282,None),(112,'Cn','Copernicium','Kopernikyum',285,None),
(113,'Nh','Nihonium','Nihonyum',286,None),(114,'Fl','Flerovium','Flerovyum',289,None),
(115,'Mc','Moscovium','Moskovyum',290,None),(116,'Lv','Livermorium','Livermoryum',293,None),
(117,'Ts','Tennessine','Tennesin',294,None),(118,'Og','Oganesson','Oganesson',294,None),
]

_GAS = {1, 2, 7, 8, 9, 10, 17, 18, 36, 54, 86}
_LIQ = {35, 80}

def _category(z: int) -> str:
    if z in (2, 10, 18, 36, 54, 86, 118): return 'noble gas'
    if z in (9, 17, 35, 53, 85, 117): return 'halogen'
    if z in (3, 11, 19, 37, 55, 87): return 'alkali metal'
    if z in (4, 12, 20, 38, 56, 88): return 'alkaline earth metal'
    if z in (5, 14, 32, 33, 51, 52): return 'metalloid'
    if z in (1, 6, 7, 8, 15, 16, 34): return 'nonmetal'
    if 57 <= z <= 71: return 'lanthanide'
    if 89 <= z <= 103: return 'actinide'
    if 21 <= z <= 30 or 39 <= z <= 48 or 72 <= z <= 80 or 104 <= z <= 112: return 'transition metal'
    return 'post-transition metal'

def _period(z: int) -> int:
    for i, top in enumerate((2, 10, 18, 36, 54, 86, 118), 1):
        if z <= top: return i
    return 7

def _group(z: int) -> Optional[int]:
    if 57 <= z <= 71 or 89 <= z <= 103: return None      # f-blok
    if z == 1: return 1
    if z == 2: return 18
    p = _period(z)
    first = {2: 3, 3: 11, 4: 19, 5: 37, 6: 55, 7: 87}[p]
    off = z - first
    if p in (2, 3):
        return off + 1 if off < 2 else off + 11
    if p in (4, 5): return off + 1
    # p 6-7: f-bloğu atlanır
    if off < 2: return off + 1
    return off - 13 if off >= 17 else None

# (n, l) doldurma sırası (Madelung)
_ORDER = [(1,0),(2,0),(2,1),(3,0),(3,1),(4,0),(3,2),(4,1),(5,0),(4,2),(5,1),(6,0),(4,3),(5,2),(6,1),(7,0),(5,3),(6,2),(7,1)]
_L = 'spdf'
_CAP = {0: 2, 1: 6, 2: 10, 3: 14}
_NOBLE = [(2,'He'),(10,'Ne'),(18,'Ar'),(36,'Kr'),(54,'Xe'),(86,'Rn')]
# Madelung kuralından sapanlar (kabuk -> elektron)
_EXC = {
 24: {'3d':5,'4s':1}, 29: {'3d':10,'4s':1}, 41: {'4d':4,'5s':1}, 42: {'4d':5,'5s':1},
 44: {'4d':7,'5s':1}, 45: {'4d':8,'5s':1}, 46: {'4d':10,'5s':0}, 47: {'4d':10,'5s':1},
 57: {'4f':0,'5d':1,'6s':2}, 58: {'4f':1,'5d':1,'6s':2}, 64: {'4f':7,'5d':1,'6s':2},
 78: {'4f':14,'5d':9,'6s':1}, 79: {'4f':14,'5d':10,'6s':1},
 89: {'5f':0,'6d':1,'7s':2}, 90: {'5f':0,'6d':2,'7s':2}, 91: {'5f':2,'6d':1,'7s':2},
 92: {'5f':3,'6d':1,'7s':2}, 93: {'5f':4,'6d':1,'7s':2}, 96: {'5f':7,'6d':1,'7s':2},
 103: {'5f':14,'6d':0,'7s':2,'7p':1},
}

def electron_configuration(z: int) -> str:
    occ: Dict[str, int] = {}
    left = z
    for n, l in _ORDER:
        k = f"{n}{_L[l]}"
        e = min(_CAP[l], left); occ[k] = e; left -= e
        if left <= 0: break
    for k, v in _EXC.get(z, {}).items(): occ[k] = v
    # kısaltma: en büyük soy gaz çekirdeği
    core = ''; core_z = 0
    for cz, sym in _NOBLE:
        if cz < z: core, core_z = sym, cz
    if core:
        cocc = {}; left = core_z
        for n, l in _ORDER:
            k = f"{n}{_L[l]}"; e = min(_CAP[l], left); cocc[k] = e; left -= e
            if left <= 0: break
        for k, v in cocc.items():
            if v: occ[k] = occ.get(k, 0) - v
    order_keys = [f"{n}{_L[l]}" for n, l in _ORDER]
    # yazım sırası: n'e göre artan (kimya kitabı gösterimi)
    keys = sorted([k for k in occ if occ[k] > 0], key=lambda k: (int(k[0]), _L.index(k[1])))
    body = ' '.join(f"{k}{occ[k]}" for k in keys)
    return (f"[{core}] " if core else '') + body

def _state(z: int) -> str:
    if z in _GAS: return 'gas'
    if z in _LIQ: return 'liquid'
    if z >= 104: return 'unknown'
    return 'solid'

ELEMENTS: List[dict] = []
BY_SYMBOL: Dict[str, dict] = {}
for z, sym, en, tr, m, enr in _RAW:
    e = dict(number=z, symbol=sym, name_en=en, name_tr=tr, atomic_mass=m, electronegativity=enr,
             group=_group(z), period=_period(z), category=_category(z), state_stp=_state(z),
             electron_configuration=electron_configuration(z), radioactive=(z in (43, 61) or z >= 84))
    ELEMENTS.append(e); BY_SYMBOL[sym] = e

def atomic_mass(sym: str) -> float:
    return BY_SYMBOL[sym]['atomic_mass']
