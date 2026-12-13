"""Uygulama içi Lab Mağazası kataloğu. Yeni lab eklemek için buraya bir LabManifest ekle ve (varsa) kendi router'ını bağla.
status: 'available' kurulabilir | 'coming_soon' yakında (kurulamaz).  min_plan: free | premium | pro | edu (plan 'rank'ına göre)."""
from typing import Dict, List, Optional

LABS: List[dict] = [
    dict(
        slug='chemistry', category='science', status='available', version='1.0.0', min_plan='free', price_kopeks=0, icon='flask', color='#0EA5A4',
        name=dict(tr='Kimya Laboratuvarı', en='Chemistry Lab', ru='Химическая лаборатория'),
        tagline=dict(tr='Gerçek denge hesabıyla sanal kimya laboratuvarı', en='A virtual lab driven by real equilibrium chemistry', ru='Виртуальная лаборатория на основе реальных расчётов'),
        description=dict(
            tr='Maddeleri karıştır; çökelme (Ksp), asit-baz (pH), kompleks oluşumu, gaz çıkışı, redoks ve metal tepkimelerini gerçek termodinamik sabitlerle simüle et. Tepkime denklemleri, ısı (ΔH, ΔT), gaz hacmi, renk ve gözlemler otomatik hesaplanır. Titrasyon eğrisi, indikatörler, alev testi, denklem dengeleme ve stokiyometri araçları içerir.',
            en='Mix substances and simulate precipitation (Ksp), acid–base (pH), complexation, gas evolution, redox and metal reactions using real thermodynamic constants. Equations, heat (ΔH, ΔT), gas volumes, colours and observations are computed automatically. Includes titration curves, indicators, flame tests, equation balancing and stoichiometry tools.',
            ru='Смешивайте вещества и моделируйте осаждение (Ksp), кислотно-основные реакции (pH), комплексообразование, выделение газов, окислительно-восстановительные реакции. Автоматически считаются уравнения, тепловой эффект, объём газа, цвет и наблюдения.'),
        features=['mix', 'equilibrium', 'titration', 'indicators', 'flame_tests', 'balancing', 'stoichiometry', 'curriculum', 'periodic_table', 'saved_experiments'],
        tags=['kimya', 'chemistry', 'химия', 'pH', 'titration'],
        api_prefix='/labs/chemistry', author='Eduvers',
    ),
    dict(
        slug='programming', category='programming', status='available', version='1.0.0', min_plan='premium', price_kopeks=0, icon='code', color='#6366F1',
        name=dict(tr='Programlama Laboratuvarı', en='Programming Lab', ru='Лаборатория программирования'),
        tagline=dict(tr='İzole ortamda kod çalıştır, otomatik test edilen görevler çöz', en='Run code in an isolated sandbox and solve auto-graded exercises', ru='Запускайте код в изолированной среде и решайте задачи с автопроверкой'),
        description=dict(tr='Python ve JavaScript kodunu ağ erişimi olmayan, kaynak sınırlı bir sandbox’ta çalıştır. 20 kademeli egzersizi (girdi/çıktı tabanlı, gizli testlerle) otomatik değerlendirmeyle çöz; gönderimlerin ve ilerlemen kaydedilir.',
                         en='Run Python and JavaScript in a network-isolated, resource-limited sandbox. Solve 20 graded exercises with hidden tests and automatic judging; your submissions and progress are saved.', ru='Запускайте Python и JavaScript в изолированной песочнице без сети и с лимитами ресурсов. Решайте 20 задач с автоматической проверкой и скрытыми тестами; отправки и прогресс сохраняются.'),
        features=['sandbox', 'exercises', 'submissions', 'progress'], tags=['programming', 'python', 'javascript', 'code', 'yazılım', 'программирование'], api_prefix='/labs/programming', author='Eduvers',
    ),
    dict(
        slug='physics', category='science', status='coming_soon', version='0.0.0', min_plan='free', price_kopeks=0, icon='atom', color='#F59E0B',
        name=dict(tr='Fizik Laboratuvarı', en='Physics Lab', ru='Физическая лаборатория'),
        tagline=dict(tr='Mekanik, elektrik ve optik simülasyonları (yakında)', en='Mechanics, circuits and optics (coming soon)', ru='Механика, электричество, оптика (скоро)'),
        description=dict(tr='Hareket, devre ve optik deneyleri için gerçek denklemlerle çalışan simülasyonlar.', en='Simulations for motion, circuits and optics.', ru='Симуляции движения, цепей и оптики.'),
        features=['mechanics', 'circuits', 'optics'], tags=['physics', 'fizik'], api_prefix='/labs/physics', author='Eduvers',
    ),
]
BY_SLUG: Dict[str, dict] = {l['slug']: l for l in LABS}

def get(slug: str) -> Optional[dict]:
    return BY_SLUG.get(slug)

def localize(l: dict, lang: str) -> dict:
    pick = lambda d: d.get(lang) or d.get('en')
    return dict(slug=l['slug'], category=l['category'], status=l['status'], version=l['version'], min_plan=l['min_plan'], price=l['price_kopeks'] / 100,
                icon=l['icon'], color=l['color'], name=pick(l['name']), tagline=pick(l['tagline']), description=pick(l['description']),
                features=l['features'], tags=l['tags'], author=l['author'], api_prefix=l['api_prefix'])
