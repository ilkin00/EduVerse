import React, { useMemo, useRef } from 'react';
import { ScrollView, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { usePrefs } from '../context/PrefsContext';
import { Txt } from './ui';

const ACTIONS = [
  { icon: 'text', js: "document.execCommand('bold')", label: 'B' },
  { icon: 'italic', js: "document.execCommand('italic')" },
  { icon: 'remove-outline', js: "document.execCommand('strikeThrough')" },
  { icon: 'list', js: "document.execCommand('insertUnorderedList')" },
  { icon: 'list-circle-outline', js: "document.execCommand('insertOrderedList')" },
  { icon: 'text-outline', js: "document.execCommand('formatBlock', false, 'H1')", label: 'H1' },
  { icon: 'text-outline', js: "document.execCommand('formatBlock', false, 'H2')", label: 'H2' },
  { icon: 'chatbox-outline', js: "document.execCommand('formatBlock', false, 'BLOCKQUOTE')" },
  { icon: 'arrow-undo', js: "document.execCommand('undo')" },
  { icon: 'arrow-redo', js: "document.execCommand('redo')" },
];

function buildHtml(initial, c) {
  const safe = JSON.stringify(String(initial || '')).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>
html,body{margin:0;padding:0;background:${c.bg};color:${c.text};font-family:sans-serif;font-size:16px}
#ed{min-height:100vh;box-sizing:border-box;padding:14px;outline:none;line-height:1.5;word-wrap:break-word}
#ed:empty:before{content:attr(data-ph);color:${c.muted}}
h1{font-size:1.6em;margin:.4em 0}h2{font-size:1.3em;margin:.4em 0}
blockquote{border-left:3px solid ${c.primary};margin:.5em 0;padding-left:10px;color:${c.muted}}
pre,code{background:${c.cardAlt};border-radius:4px}img{max-width:100%}
</style></head><body><div id="ed" contenteditable="true" data-ph=""></div>
<script>
var ed=document.getElementById('ed');ed.innerHTML=${safe};
function post(){window.ReactNativeWebView.postMessage(JSON.stringify({type:'html',html:ed.innerHTML}));}
ed.addEventListener('input',post);
window.ReactNativeWebView.postMessage(JSON.stringify({type:'ready'}));
</script></body></html>`;
}

export default function RichEditor({ initialHtml, onChange, placeholder }) {
  const { c } = usePrefs();
  const ref = useRef(null);
  // Başlangıç HTML'i yalnızca bir kez hesaplanır (yazarken sayfa yeniden yüklenmesin)
  const html = useMemo(() => buildHtml(initialHtml, c).replace('data-ph=""', `data-ph="${(placeholder || '').replace(/"/g, '')}"`), [c.bg]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = (js) => ref.current && ref.current.injectJavaScript(`${js};true;`);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ borderBottomWidth: 1, borderBottomColor: c.border, backgroundColor: c.card }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" contentContainerStyle={{ padding: 6 }}>
          {ACTIONS.map((a, i) => (
            <TouchableOpacity
              key={i}
              onPress={() => run(a.js)}
              style={{ paddingHorizontal: 12, paddingVertical: 8, minWidth: 40, alignItems: 'center' }}
            >
              {a.label ? <Txt size={15} weight="800">{a.label}</Txt> : <Ionicons name={a.icon} size={20} color={c.text} />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
      <WebView
        ref={ref}
        originWhitelist={['*']}
        source={{ html }}
        style={{ flex: 1, backgroundColor: c.bg }}
        javaScriptEnabled
        domStorageEnabled
        keyboardDisplayRequiresUserAction={false}
        hideKeyboardAccessoryView
        onMessage={(e) => {
          try {
            const m = JSON.parse(e.nativeEvent.data);
            if (m.type === 'html' && onChange) onChange(m.html);
          } catch (err) { /* ignore */ }
        }}
      />
    </View>
  );
}
