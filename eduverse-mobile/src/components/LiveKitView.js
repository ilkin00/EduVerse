import React, { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { usePrefs } from '../context/PrefsContext';
import { Txt } from './ui';

const LK_SRC = 'https://cdn.jsdelivr.net/npm/livekit-client@2.5.7/dist/livekit-client.umd.min.js';

function buildHtml({ url, token, audio, video, labels }) {
  const cfg = JSON.stringify({ url, token, audio, video, labels }).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>
*{box-sizing:border-box}html,body{margin:0;height:100%;background:#0A0A0F;color:#fff;font-family:sans-serif}
#grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px;padding:6px;height:calc(100% - 64px);overflow:auto;align-content:start}
.tile{position:relative;background:#1A1A2E;border-radius:12px;overflow:hidden;aspect-ratio:4/3}
.tile video{width:100%;height:100%;object-fit:cover}
.name{position:absolute;left:6px;bottom:6px;background:rgba(0,0,0,.6);padding:2px 8px;border-radius:8px;font-size:12px}
.ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:700;color:#6366F1}
#bar{position:fixed;left:0;right:0;bottom:0;height:64px;display:flex;gap:14px;align-items:center;justify-content:center;background:#12121C}
button{width:46px;height:46px;border-radius:23px;border:0;background:#2A2A3E;color:#fff;font-size:20px}
button.off{background:#EF4444}button.end{background:#EF4444}
#msg{position:fixed;top:0;left:0;right:0;text-align:center;padding:8px;font-size:13px;color:#F59E0B}
</style></head><body>
<div id="msg"></div><div id="grid"></div>
<div id="bar"><button id="mic">&#127908;</button><button id="cam">&#128247;</button><button id="end" class="end">&#10005;</button></div>
<script>var CFG=${cfg};
function send(o){window.ReactNativeWebView.postMessage(JSON.stringify(o));}
function msg(t){document.getElementById('msg').textContent=t||'';}
window.onerror=function(m){send({type:'error',message:String(m)});};
function start(){
 if(!window.LivekitClient){send({type:'error',message:CFG.labels.libFail});return;}
 var L=window.LivekitClient;
 var room=new L.Room({adaptiveStream:true,dynacast:true});
 var tiles={};
 function tile(p){
  var id=p.identity;
  if(tiles[id])return tiles[id];
  var d=document.createElement('div');d.className='tile';
  var ph=document.createElement('div');ph.className='ph';ph.textContent=(p.name||p.identity||'?').charAt(0).toUpperCase();d.appendChild(ph);
  var n=document.createElement('div');n.className='name';n.textContent=p.name||p.identity;d.appendChild(n);
  document.getElementById('grid').appendChild(d);tiles[id]={el:d,ph:ph};return tiles[id];
 }
 function attach(track,p){
  var t=tile(p);
  if(track.kind==='video'){var v=track.attach();v.setAttribute('playsinline','');t.el.insertBefore(v,t.el.firstChild);t.ph.style.display='none';}
  else{var a=track.attach();a.style.display='none';document.body.appendChild(a);}
 }
 function detach(track,p){
  track.detach().forEach(function(e){if(e.parentNode)e.parentNode.removeChild(e);});
  if(track.kind==='video'){var t=tiles[p.identity];if(t)t.ph.style.display='flex';}
 }
 room.on(L.RoomEvent.TrackSubscribed,function(tr,pub,p){attach(tr,p);});
 room.on(L.RoomEvent.TrackUnsubscribed,function(tr,pub,p){detach(tr,p);});
 room.on(L.RoomEvent.ParticipantConnected,function(p){tile(p);});
 room.on(L.RoomEvent.ParticipantDisconnected,function(p){var t=tiles[p.identity];if(t){t.el.remove();delete tiles[p.identity];}});
 room.on(L.RoomEvent.Disconnected,function(){send({type:'disconnected'});});
 var micOn=CFG.audio,camOn=CFG.video;
 var mic=document.getElementById('mic'),cam=document.getElementById('cam');
 function paint(){mic.className=micOn?'':'off';cam.className=camOn?'':'off';}paint();
 mic.onclick=function(){micOn=!micOn;room.localParticipant.setMicrophoneEnabled(micOn).catch(function(e){micOn=false;msg(String(e.message||e));});paint();};
 cam.onclick=function(){camOn=!camOn;room.localParticipant.setCameraEnabled(camOn).catch(function(e){camOn=false;msg(String(e.message||e));});paint();};
 document.getElementById('end').onclick=function(){room.disconnect();};
 msg(CFG.labels.connecting);
 room.connect(CFG.url,CFG.token).then(function(){
  msg('');tile(room.localParticipant);
  room.remoteParticipants.forEach(function(p){tile(p);p.trackPublications.forEach(function(pub){if(pub.track)attach(pub.track,p);});});
  var lp=room.localParticipant;
  if(CFG.audio)lp.setMicrophoneEnabled(true).catch(function(e){micOn=false;paint();msg(String(e.message||e));});
  if(CFG.video)lp.setCameraEnabled(true).then(function(){
    var pub=lp.getTrackPublication(L.Track.Source.Camera);
    if(pub&&pub.track){var t=tile(lp);var v=pub.track.attach();v.muted=true;v.setAttribute('playsinline','');t.el.insertBefore(v,t.el.firstChild);t.ph.style.display='none';}
  }).catch(function(e){camOn=false;paint();msg(String(e.message||e));});
  send({type:'connected'});
 }).catch(function(e){send({type:'error',message:String(e&&e.message||e)});});
}
var s=document.createElement('script');s.src='${LK_SRC}';s.onload=start;s.onerror=function(){send({type:'error',message:CFG.labels.libFail});};document.head.appendChild(s);
</script></body></html>`;
}

/**
 * LiveKit görüşmesi WebView içinde çalışır (resmi RN SDK'sı Expo Go'da çalışmaz ve native
 * build gerektirir). baseUrl https olduğundan sayfa "güvenli bağlam" sayılır → getUserMedia çalışır;
 * ws:// bağlantı için mixedContentMode="always" gerekir.
 */
export default function LiveKitView({ url, token, audio, video, onClose, onError }) {
  const { c, t } = usePrefs();
  const [ready, setReady] = useState(false);
  const html = useMemo(
    () => buildHtml({ url, token, audio, video, labels: { libFail: t('rooms.libFail'), connecting: t('rooms.connecting') } }),
    [url, token, audio, video] // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <View style={{ flex: 1, backgroundColor: '#0A0A0F' }}>
      <WebView
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://eduverse.app/' }}
        style={{ flex: 1, backgroundColor: '#0A0A0F' }}
        javaScriptEnabled
        domStorageEnabled
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        mediaCapturePermissionGrantType="grant"
        mixedContentMode="always"
        allowsFullscreenVideo
        onMessage={(e) => {
          try {
            const m = JSON.parse(e.nativeEvent.data);
            if (m.type === 'connected') setReady(true);
            else if (m.type === 'disconnected') onClose && onClose();
            else if (m.type === 'error') onError && onError(m.message);
          } catch (err) { /* ignore */ }
        }}
      />
      {!ready ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: 12, alignSelf: 'center' }}>
          <ActivityIndicator color={c.primary} />
        </View>
      ) : null}
    </View>
  );
}
