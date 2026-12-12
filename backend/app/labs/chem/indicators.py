"""Asit-baz indikatörleri (Henderson–Hasselbalch ile renk karışımı) ve alev testi."""
from typing import Dict, Optional

def _rgb(h: str): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def _hex(c): return '#%02X%02X%02X' % tuple(max(0, min(255, round(v))) for v in c)
def mix(a: str, b: str, t: float) -> str:
    ra, rb = _rgb(a), _rgb(b); return _hex([ra[i] + (rb[i] - ra[i]) * t for i in range(3)])

INDICATORS: Dict[str, dict] = {
 'methyl_orange': dict(name_en='Methyl orange', name_tr='Metil oranj', name_ru='Метиловый оранжевый', pka=3.7, range=(3.1, 4.4), acid='#E8381C', base='#F7D52E', acid_name='red', base_name='yellow', use='strong acid–weak base titrations'),
 'methyl_red': dict(name_en='Methyl red', name_tr='Metil kırmızısı', name_ru='Метиловый красный', pka=5.1, range=(4.4, 6.2), acid='#D6262B', base='#F4D63A', acid_name='red', base_name='yellow', use='weak base titrations'),
 'bromocresol_green': dict(name_en='Bromocresol green', name_tr='Bromkresol yeşili', name_ru='Бромкрезоловый зелёный', pka=4.7, range=(3.8, 5.4), acid='#F2D91F', base='#2A8FBD', acid_name='yellow', base_name='blue', use='weak base titrations'),
 'bromothymol_blue': dict(name_en='Bromothymol blue', name_tr='Bromtimol mavisi', name_ru='Бромтимоловый синий', pka=7.0, range=(6.0, 7.6), acid='#F2D91F', base='#2552C8', acid_name='yellow', base_name='blue', use='strong acid–strong base titrations'),
 'litmus': dict(name_en='Litmus', name_tr='Turnusol', name_ru='Лакмус', pka=6.5, range=(4.5, 8.3), acid='#D32F2F', base='#3F51B5', acid_name='red', base_name='blue', use='quick acid/base test'),
 'phenolphthalein': dict(name_en='Phenolphthalein', name_tr='Fenolftalein', name_ru='Фенолфталеин', pka=9.4, range=(8.2, 10.0), acid='#FFFFFF', base='#D81B7A', acid_name='colourless', base_name='pink', use='weak acid–strong base titrations'),
}
UNIVERSAL = [(1, '#E3262B'), (2, '#E8402A'), (3, '#EE6A25'), (4, '#F5A623'), (5, '#F9D423'), (6, '#D6DE2D'), (7, '#7CC24A'),
             (8, '#2FA866'), (9, '#1E9E9B'), (10, '#2A6FB5'), (11, '#3E4FA8'), (12, '#5B3C9A'), (13, '#6A2B8C'), (14, '#701F80')]

def indicator_color(ind_id: str, pH: float) -> dict:
    if ind_id == 'universal':
        pts = UNIVERSAL
        if pH <= pts[0][0]: hx = pts[0][1]
        elif pH >= pts[-1][0]: hx = pts[-1][1]
        else:
            for (p1, c1), (p2, c2) in zip(pts, pts[1:]):
                if p1 <= pH <= p2: hx = mix(c1, c2, (pH - p1) / (p2 - p1)); break
        return dict(id='universal', hex=hx, fraction_base=None)
    d = INDICATORS[ind_id]
    frac = 1.0 / (1.0 + 10 ** (d['pka'] - pH))
    return dict(id=ind_id, hex=mix(d['acid'], d['base'], frac), fraction_base=round(frac, 4),
                state=d['base_name'] if frac > 0.5 else d['acid_name'])

def list_indicators():
    out = [dict(id=k, name=dict(en=v['name_en'], tr=v['name_tr'], ru=v['name_ru']), pka=v['pka'], transition_range=list(v['range']),
                acid_color=v['acid'], base_color=v['base'], acid_name=v['acid_name'], base_name=v['base_name'], best_for=v['use']) for k, v in INDICATORS.items()]
    out.append(dict(id='universal', name=dict(en='Universal indicator', tr='Üniversal indikatör', ru='Универсальный индикатор'), pka=None, transition_range=[1, 14], best_for='approximate pH 1–14'))
    return out

FLAME = {
 'Li': ('crimson red', 'kırmızı (karmin)', 'карминово-красный', '#DC143C', 670.8), 'Na': ('intense golden yellow', 'yoğun altın sarısı', 'ярко-жёлтый', '#FFC400', 589.0),
 'K': ('lilac / pale violet', 'leylak / açık mor', 'бледно-фиолетовый', '#B39DDB', 766.5), 'Rb': ('red-violet', 'kırmızımsı mor', 'красно-фиолетовый', '#9C27B0', 780.0),
 'Cs': ('blue-violet', 'mavimsi mor', 'голубовато-фиолетовый', '#6A5ACD', 455.5), 'Ca': ('orange-red (brick red)', 'turuncu-kırmızı (tuğla)', 'кирпично-красный', '#E8590C', 622.0),
 'Sr': ('crimson red', 'koyu kırmızı', 'карминово-красный', '#C21807', 606.0), 'Ba': ('pale apple green', 'soluk elma yeşili', 'яблочно-зелёный', '#9ACD32', 553.5),
 'Cu': ('blue-green', 'mavi-yeşil', 'сине-зелёный', '#00A896', 520.0), 'B': ('green', 'yeşil', 'зелёный', '#7CFC00', 548.0),
 'Pb': ('pale blue-white', 'soluk mavimsi beyaz', 'бледно-голубой', '#A9C6E8', 405.8), 'Mg': ('bright white (MgO glow)', 'parlak beyaz', 'ярко-белый', '#FFFFFF', None),
 'Zn': ('pale blue-green / weak white', 'soluk mavi-yeşil', 'бледно-зелёный', '#C8E6D5', 481.0), 'Fe': ('golden-yellow sparks', 'altın sarısı kıvılcım', 'золотистые искры', '#D4A017', None),
 'Ag': ('no characteristic colour', 'karakteristik renk yok', 'нет характерной окраски', '#FFFFFF', None), 'Al': ('no characteristic colour', 'karakteristik renk yok', 'нет характерной окраски', '#FFFFFF', None),
}
def flame_tests():
    return [dict(element=k, color=dict(en=v[0], tr=v[1], ru=v[2]), hex=v[3], dominant_wavelength_nm=v[4]) for k, v in FLAME.items()]
