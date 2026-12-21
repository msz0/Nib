'use strict';

const { parseInstrumentKey } = require('./market-dashboard');
const ICONS = require('./icons');

const PLUGIN_ICON_DATA = /^data:image\/(?:png|jpeg|webp|x-icon|svg\+xml);base64,[a-z0-9+/]+={0,2}$/i;
const pluginIconKey = key => typeof key === 'string' && Object.prototype.hasOwnProperty.call(ICONS.stroke, key) ? key : '';
const pluginIconData = icon => typeof icon === 'string' && icon.length <= 300000 && PLUGIN_ICON_DATA.test(icon) ? icon : '';

function cleanPlugins(plugins) {
  return (Array.isArray(plugins) ? plugins : []).filter(p => {
    if (!p || typeof p !== 'object' || typeof p.id !== 'string' || typeof p.name !== 'string' || p.name.trim().length < 1 || p.name.trim().length > 32) return false;
    if (/^web-[0-9]+$/.test(p.id) && typeof p.url === 'string') {
      try { const u = new URL(p.url); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; }
    }
    return /^code-[0-9]+$/.test(p.id) && typeof p.code === 'string' && p.code.length <= 20000;
  }).slice(0, 20).map(p => ({
    id: p.id, name: p.name.trim(), desc: String(p.desc || 'Nib plugin').slice(0, 80),
    ...(typeof p.marketplaceId === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.marketplaceId) ? { marketplaceId: p.marketplaceId } : {}),
    ...(pluginIconKey(p.iconKey) ? { iconKey: pluginIconKey(p.iconKey) } : {}),
    ...(pluginIconData(p.icon) ? { icon: p.icon } : {}),
    ...(p.id.startsWith('web-') ? { url: new URL(p.url).href } : { code: p.code })
  }));
}

function pluginDocument(code, theme = {}) {
  const source = JSON.stringify(code).replace(/</g, '\\u003c');
  const foreground = typeof theme.foreground === 'string' && /^(#[\da-f]{3,8}|rgba?\([\d.,%\s]+\))$/i.test(theme.foreground) ? theme.foreground : '#eceef3';
  const light = theme.light === true;
  const buttonBackground = light ? 'rgba(15,23,42,.08)' : 'rgba(255,255,255,.1)';
  const catFace = typeof theme.catFace === 'string' && /^#[\da-f]{6}$/i.test(theme.catFace) ? theme.catFace : light ? '#263448' : '#2a2f3c';
  const catEyes = typeof theme.catEyes === 'string' && /^#[\da-f]{6}$/i.test(theme.catEyes) ? theme.catEyes : '#f8fafc';
  const accessories = ['none', 'headphones', 'glasses', 'bow', 'crown', 'flower', 'halo', 'wizard', 'ufo', 'sparkles'];
  const personalities = ['friendly', 'playful', 'sleepy', 'grumpy', 'minimal'];
  const themeSource = JSON.stringify({
    catFace, catEyes,
    catAccessory: accessories.includes(theme.catAccessory) ? theme.catAccessory : 'none',
    catPersonality: personalities.includes(theme.catPersonality) ? theme.catPersonality : 'friendly',
    marketFavorites: Array.isArray(theme.marketFavorites) ? [...new Set(theme.marketFavorites.map(parseInstrumentKey).filter(Boolean).map(item => item.key))].slice(0, 16) : []
  }).replace(/</g, '\\u003c');
  const marketBridge = theme.marketAccess === true
    ? `window.nibMarket=(()=>{let sequence=0;const pending=new Map();window.addEventListener('message',event=>{if(event.source!==window.parent||event.data?.type!=='nib-market-response')return;const item=pending.get(event.data.requestId);if(!item)return;clearTimeout(item.timer);pending.delete(event.data.requestId);event.data.error?item.reject(new Error(event.data.error)):item.resolve(event.data.result)});const request=(type,data)=>new Promise((resolve,reject)=>{const requestId=String(++sequence)+'-'+Date.now();const timer=setTimeout(()=>{pending.delete(requestId);reject(new Error('Market request timed out.'))},15000);pending.set(requestId,{resolve,reject,timer});window.parent.postMessage({type,requestId,...data},'*')});return{get:watchlist=>request('nib-market-request',{watchlist}),favorite:(key,favorite)=>request('nib-market-favorite',{key,favorite})}})();` : '';
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; img-src data:"><meta charset="utf-8"><style>:root{--nib-cat-face:${catFace};--nib-cat-eyes:${catEyes}}html,body{margin:0;min-height:100%;background:transparent!important;color:${foreground};color-scheme:${light ? 'light' : 'dark'};font:13px/1.4 'Segoe UI',system-ui,sans-serif}button{font:600 12px 'Segoe UI',sans-serif;color:${foreground};background:${buttonBackground};border:0;border-radius:12px;padding:8px 12px;cursor:pointer}button:hover{filter:brightness(1.12)}:focus-visible{outline:2px solid ${foreground};outline-offset:2px}#nib-cat{overflow:visible}#nib-cat .cat-face,#nib-cat .cat-ear{fill:var(--nib-cat-face)}#nib-cat .cat-ear{stroke:var(--nib-cat-face)}#nib-cat .eye{fill:var(--nib-cat-eyes)}#nib-cat .hp,#nib-cat .xx{display:none;fill:none;stroke:var(--nib-cat-eyes);stroke-width:2.4;stroke-linecap:round}#nib-cat .cat-nose{fill:#c96f86}#nib-cat #cat-mouth{fill:none;stroke:var(--nib-cat-eyes);stroke-width:1.7;stroke-linecap:round}#nib-cat #cat-tongue,#nib-cat .cat-brow,#nib-cat .cat-accessory,#nib-cat .cat-sleep{display:none}#nib-cat[data-personality="playful"] #cat-tongue,#nib-cat[data-accessory="headphones"] #cat-headphones,#nib-cat[data-accessory="glasses"] #cat-glasses,#nib-cat[data-accessory="bow"] #cat-bow,#nib-cat[data-accessory="crown"] #cat-crown{display:inline}#nib-cat[data-personality="grumpy"] .cat-brow,#nib-cat[data-personality="sleepy"] .cat-brow{display:inline}#nib-cat[data-personality="sleepy"] .cat-sleep{display:block}#nib-cat[data-personality="grumpy"] #cat-mouth{transform:translateY(1px) scaleY(-1);transform-box:fill-box;transform-origin:center}#nib-cat[data-personality="sleepy"] #cat-mouth{transform:translateY(1px) scaleY(.55);transform-box:fill-box;transform-origin:center}#nib-cat[data-personality="minimal"] #cat-mouth{transform:scaleY(.25);transform-box:fill-box;transform-origin:center}</style><div id="root"></div><script>window.nibTheme=${themeSource};${marketBridge}const root=document.getElementById('root');window.addEventListener('error',event=>{root.textContent='Plugin error: '+event.message});const plugin=document.createElement('script');plugin.textContent=${source};document.body.appendChild(plugin)</script>`;
}

module.exports = { cleanPlugins, pluginDocument };
