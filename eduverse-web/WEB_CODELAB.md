# Web: Programlama Lab'ı arayüzü
`eduverse-web/` üstüne açılır: `unzip -o eduverse-web-programming.zip -d eduverse-web`
Yeni: `src/pages/CodeLab.tsx`, `src/components/code/CodeEditor.tsx`. Değişen: `src/App.tsx` (route `labs/programming`), `src/pages/Labs.tsx` (mağazadan açma), `src/locales/lab_{tr,en,ru}.ts` (yeni çeviriler).
Sonra: `docker run --rm --network host -v "$PWD/eduverse-web":/app -w /app node:18-alpine sh -c "npm install && npm run build"` ve `docker-compose restart nginx`.
