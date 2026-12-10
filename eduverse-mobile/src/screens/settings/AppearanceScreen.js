import React from 'react';
import { Card, Screen, Segmented, Txt } from '../../components/ui';
import { LANGS } from '../../lib/i18n';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';

export default function AppearanceScreen() {
  const { t, lang, theme, fontSize, setLang, setTheme, setFontSize } = usePrefs();

  // Yerel olarak anında uygula, sunucuya en iyi çabayla yaz
  const sync = (patch) => { api.put('/settings/appearance', { theme, language: lang, font_size: fontSize, ...patch }).catch(() => {}); };

  return (
    <Screen scroll edges={['left', 'right', 'bottom']}>
      <Card>
        <Txt weight="700" style={{ marginBottom: 10 }}>{t('set.theme')}</Txt>
        <Segmented
          value={theme}
          onChange={(v) => { setTheme(v); sync({ theme: v }); }}
          items={['dark', 'light', 'system'].map((x) => ({ id: x, label: t(`set.theme.${x}`) }))}
        />
      </Card>
      <Card>
        <Txt weight="700" style={{ marginBottom: 10 }}>{t('set.language')}</Txt>
        <Segmented value={lang} onChange={(v) => { setLang(v); sync({ language: v }); }} items={LANGS.map((l) => ({ id: l.code, label: l.label }))} />
      </Card>
      <Card>
        <Txt weight="700" style={{ marginBottom: 10 }}>{t('set.fontSize')}</Txt>
        <Segmented
          value={fontSize}
          onChange={(v) => { setFontSize(v); sync({ font_size: v }); }}
          items={['small', 'medium', 'large'].map((x) => ({ id: x, label: t(`set.font.${x}`) }))}
        />
        <Txt muted style={{ marginTop: 4 }}>{t('set.fontPreview')}</Txt>
      </Card>
    </Screen>
  );
}
