# Web: Lab Mağazası + Kimya Lab'ı

Bu paket **yalnızca Lab ile ilgili dosyaları** içerir; `eduverse-web/` klasörünün üstüne açılır:

    unzip -o eduverse-web-lab.zip -d eduverse-web

Yeni: `src/pages/Labs.tsx` (mağaza), `src/pages/ChemLab.tsx`, `src/components/chem/*`, `src/lib/lab.ts`, `src/locales/lab_{tr,en,ru}.ts`
Değişen: `src/App.tsx` (2 route), `src/components/Layout.tsx` (menüde "Laboratuvarlar"), `src/lib/i18n.ts` (lab çevirilerini birleştirir)

Yeni npm bağımlılığı yok. Backend'de Lab migration'ı (`d4f1a8b2c7e5`) uygulanmış olmalı.
Derleme: `docker run --rm --network host -v "$PWD/eduverse-web":/app -w /app node:18-alpine sh -c "npm install && npm run build"`
