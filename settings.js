const $ = s => document.querySelector(s); let S, C, page = 'apps', navQuery = '', dragEl = null, saveT, appleCalendarUnsubscribe = null, discordUnsubscribe = null;
const pageScroll = Object.create(null);
const PAGES = [['apps', 'Apps', 'apps'], ['plugins', 'Plugins', 'folder'], ['appearance', 'Appearance', 'sliders'], ['cat', 'Cat', 'cat'], ['island', 'Island', 'sliders'], ['weather', 'Weather', 'weather'], ['music', 'Music', 'equalizer'], ['discord', 'Discord', 'discord'], ['sounds', 'Sounds', 'chat'], ['launcher', 'Launcher', 'folder'], ['connect', 'Connections', 'claude'], ['general', 'General', 'sys']];
const MARKET_PAGE = ['dashboard', 'Market dashboard', 'currency'];
const hasLiveMarketPlugin = () => (S?.plugins || []).some(plugin => plugin.marketplaceId === 'live-market-updater');
const availablePages = () => hasLiveMarketPlugin() ? [...PAGES, MARKET_PAGE] : PAGES;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ico = (k, sz = 18) => { const I = C.icons; if (I.fill[k]) return `<svg viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="currentColor"><path d="${I.fill[k].f}"/></svg>`; if (I.stroke[k]) return `<svg viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${I.stroke[k]}</svg>`; return ''; };
const flush = () => {
  if (!saveT) return;
  clearTimeout(saveT);
  saveT = null;
  nib.setSettings(S).catch(e => console.error('[Nib settings] Save failed:',e));
};
const queue = () => { clearTimeout(saveT); saveT = setTimeout(flush, 350); };
window.addEventListener('beforeunload', flush);
const mk = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const row = (t, d, ctl) => { const r = mk('div', 'r', `<div class="rt"><b>${t}</b><small>${d || ''}</small></div>`); if (ctl) r.appendChild(ctl); return r; };
const card = rows => { const c = mk('div', 'card'); rows.forEach(r => c.appendChild(r)); return c; };
const tog = (get, set) => { const b = mk('button', 'tg' + (get() ? ' on' : '')); b.onclick = () => { set(!get()); b.classList.toggle('on', get()); queue(); }; return b; };
const seg = (opts, get, set, after) => { const w = mk('div', 'seg'); for (const [v, n] of opts) { const b = mk('button', get() === v ? 'on' : '', n); b.onclick = () => { set(v); [...w.children].forEach(c => c.classList.toggle('on', c === b)); queue(); if (after) after(v); }; w.appendChild(b); } return w; };
const rng = (min, max, step, get, set, f, after) => { const w = mk('div', 'rg'), i = mk('input'), l = mk('span', '', f(get())); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = get(); i.oninput = () => { set(+i.value); l.textContent = f(+i.value); queue(); }; i.onchange = () => { if (after) after(); flush(); }; w.append(i, l); return w; };
const txt = (get, set, ph, w) => { const i = mk('input'); i.type = 'text'; i.value = get() || ''; i.placeholder = ph || ''; if (w) i.style.minWidth = w; i.onchange = () => { set(i.value.trim()); queue(); }; return i; };
// key recorder: click Record, press the keys (combinations work), it fills the box
const KN = { Space: 'Space', Enter: 'Enter', NumpadEnter: 'NumEnter', Tab: 'Tab', Backspace: 'Backspace', Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
  ArrowLeft: 'Left', ArrowUp: 'Up', ArrowRight: 'Right', ArrowDown: 'Down', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'",
  Comma: ',', Period: '.', Slash: '/', CapsLock: 'CapsLock', ScrollLock: 'ScrollLock', Pause: 'Pause', PrintScreen: 'PrintScreen', NumpadAdd: 'NumAdd', NumpadSubtract: 'NumSub',
  NumpadMultiply: 'NumMul', NumpadDivide: 'NumDiv', NumpadDecimal: 'NumDec' };
const keyName = c => /^Key[A-Z]$/.test(c) ? c[3] : /^Digit\d$/.test(c) ? c[5] : /^F\d{1,2}$/.test(c) ? c : /^Numpad\d$/.test(c) ? 'Num' + c[6] : KN[c] || '';
const keyrec = (get, set, ph) => {
  const w = mk('div'), i = mk('input'), b = mk('button', 'btn', 'Record'), x = mk('button', 'btn mini', '\u2715');
  w.style.cssText = 'display:flex;gap:6px;align-items:center'; x.title = 'Clear';
  i.type = 'text'; i.value = get() || ''; i.placeholder = ph || ''; i.style.minWidth = '150px';
  i.onchange = () => { set(i.value.trim()); queue(); };
  let rec = false;
  const onKey = e => {
    e.preventDefault(); e.stopPropagation();
    if (e.code === 'Escape') { stop(); return; }
    const n = keyName(e.code); if (!n) return;   // a modifier on its own: keep waiting for the main key
    const combo = [e.ctrlKey && 'Ctrl', e.shiftKey && 'Shift', e.altKey && 'Alt', e.metaKey && 'Win'].filter(Boolean).concat(n).join('+');
    i.value = combo; set(combo); queue(); stop();
  };
  const stop = () => { rec = false; b.textContent = 'Record'; b.classList.remove('on'); window.removeEventListener('keydown', onKey, true); };
  b.onclick = () => { if (rec) { stop(); return; } rec = true; b.textContent = 'Press keys... (Esc cancels)'; b.classList.add('on'); i.blur(); window.addEventListener('keydown', onKey, true); };
  x.onclick = () => { stop(); i.value = ''; set(''); queue(); };
  window.addEventListener('blur', () => { if (rec) stop(); });
  w.append(i, b, x); return w;
};
const head = (t, s) => [mk('h1', '', t), mk('p', 'sub', s)];

function nav() {
  const navScrollTop = $('#side .nav-groups')?.scrollTop || 0;
  const marketAvailable = hasLiveMarketPlugin();
  const groups = [
    ['Workspace', ['apps', 'plugins', ...(marketAvailable ? ['dashboard'] : []), 'launcher']],
    ['Appearance', ['appearance', 'island', 'cat', 'sounds']],
    ['Weather', ['weather']],
    ['Integrations', ['music', 'discord', 'connect']],
    ['System', ['general']]
  ];
  const terms = { apps: 'widgets tiles', plugins: 'extensions custom website web widget plugin', dashboard: 'market dashboard favorite crypto stock price buy sell alert notification island eyes home', appearance: 'dashboard theme light dark night appearance color', cat: 'cat companion personality fur eyes accessories pet sleep playful animation', launcher: 'custom apps shortcuts', island: 'size transparency', weather: 'live conditions forecast wind air quality pollution temperature uv day progress location privacy refresh', sounds: 'volume notification sound', music: 'spotify lyrics media', discord: 'discord voice participants microphone mute deafen account', connect: 'apple calendar icloud public link claude', general: 'name files folders drop zones' };
  const byId = new Map(availablePages().map(item => [item[0], item]));
  const groupMarkup = groups.map(([label, ids]) => `<section class="nav-group" role="group" aria-label="${label}"><div class="nav-label">${label}</div>${ids.map(id => {
    const [key, name, icon] = byId.get(id);
    return `<button class="ni ${key === page ? 'on' : ''}" data-p="${key}" data-search="${name} ${terms[key]}" aria-current="${key === page ? 'page' : 'false'}">${ico(icon, 18)}<span>${name}</span></button>`;
  }).join('')}</section>`).join('');
  const logo = '<img class="brand-mark" src="assets/icon.png" alt="">';
  $('#side').innerHTML = `<div class="brand">${logo}<div>Nib<small>Settings</small></div></div><label class="nav-search"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 4.2 4.2"/></svg><input id="nav-page-search" type="search" aria-label="Search settings" placeholder="Find a setting…" value="${esc(navQuery)}"></label><div class="nav-groups">${groupMarkup}</div><div class="nav-empty" hidden>No matching setting.</div><div class="nav-foot">Changes save automatically</div>`;
  $('#side .nav-groups').scrollTop = navScrollTop;
  const applyFilter = () => {
    const query = navQuery.trim().toLowerCase();
    let visible = 0;
    $('#side').querySelectorAll('.nav-group').forEach(group => {
      let groupVisible = 0;
      group.querySelectorAll('.ni').forEach(button => {
        const show = button.dataset.search.toLowerCase().includes(query);
        button.hidden = !show;
        if (show) groupVisible++;
      });
      group.hidden = groupVisible === 0;
      visible += groupVisible;
    });
    $('#side .nav-empty').hidden = visible > 0;
  };
  const search = $('#nav-page-search');
  search.oninput = () => { navQuery = search.value; applyFilter(); };
  search.onkeydown = event => {
    if (event.key === 'Escape' && search.value) { search.value = ''; navQuery = ''; applyFilter(); }
  };
  applyFilter();
  $('#side').querySelectorAll('.ni').forEach(button => button.onclick = () => {
    const nextPage = button.dataset.p;
    if (nextPage === page) return;
    pageScroll[page] = $('#main').scrollTop;
    page = nextPage;
    show();
  });
}
function applyDashboardTheme() {
  const theme = ['dark', 'light', 'night'].includes(S.dashboardTheme) ? S.dashboardTheme : 'dark';
  document.documentElement.dataset.theme = theme;
  const fallback = theme === 'light' ? '#c5d6eb' : theme === 'night' ? '#9eb6d5' : '#f2f2f2';
  const hasCustomAccent = /^#[0-9a-f]{6}$/i.test(S.themeColor || '');
  const accent = hasCustomAccent ? S.themeColor : fallback;
  const rgb = [1, 3, 5].map(i => parseInt(accent.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  const luminance = .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
  document.documentElement.style.setProperty('--ac', accent);
  document.documentElement.style.setProperty('--ac-ink', luminance > .179 ? '#10130a' : '#fff');
  const picker = $('.dashboard-accent-picker');
  if (picker && !hasCustomAccent) picker.value = fallback;
}
function show() { if (appleCalendarUnsubscribe) { appleCalendarUnsubscribe(); appleCalendarUnsubscribe = null; } if (discordUnsubscribe) { discordUnsubscribe(); discordUnsubscribe = null; } applyDashboardTheme(); nav(); const m = $('#main'); m.innerHTML = ''; PG[page]().forEach(n => m.appendChild(n)); m.scrollTop = pageScroll[page] || 0; if (page === 'dashboard') updateMarketPriceLabels(); }
function updateMarketPriceLabels() {
  $('#main').querySelectorAll('.market-pref').forEach(entry => {
    const key = entry.dataset.key, match = /^(crypto|stock):([A-Z][A-Z0-9.-]{0,9})$/.exec(key || '');
    if (!match) return;
    const quote = (match[1] === 'crypto' ? S.marketDashboard?.latest?.crypto : S.marketDashboard?.latest?.stocks)?.find(item => item.symbol === match[2]);
    const label = entry.querySelector('.market-current');
    const price = entry.querySelector('.market-price');
    const change = entry.querySelector('.market-change');
    const graph = entry.querySelector('.market-sparkline polyline');
    if (label) label.textContent = quote ? `${quote.period === '24h' ? '24-hour' : 'Today'} quote` : 'Waiting for a quote';
    if (price) price.textContent = quote && Number.isFinite(quote.price)
      ? new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: quote.price < 1 ? 6 : 2 }).format(quote.price)
      : '—';
    if (change) {
      change.textContent = quote && Number.isFinite(quote.change) ? `${quote.change > 0 ? '+' : ''}${quote.change.toFixed(2)}%` : '—';
      change.className = `market-change${quote && Number.isFinite(quote.change) ? quote.change >= 0 ? ' positive' : ' negative' : ''}`;
    }
    if (graph) {
      const series = quote && Array.isArray(quote.trend) ? quote.trend.filter(Number.isFinite) : [];
      const low = Math.min(...series), spread = Math.max(...series) - low || 1;
      graph.setAttribute('points', series.length > 1
        ? series.map((value, index) => `${(index * 100 / (series.length - 1)).toFixed(1)},${(25 - (value - low) / spread * 20).toFixed(1)}`).join(' ')
        : '');
      graph.setAttribute('stroke', quote && Number.isFinite(quote.change) && quote.change < 0 ? '#f06e76' : '#3dce91');
    }
  });
  const updated = $('#main').querySelector('.market-dashboard-updated');
  if (updated) updated.textContent = S.marketDashboard?.latest?.updatedAt
    ? `Last updated ${new Date(S.marketDashboard.latest.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : 'Waiting for live quotes';
}

function themeColorEditor(){
 const fallback=S.dashboardTheme==='light'?'#c5d6eb':S.dashboardTheme==='night'?'#9eb6d5':'#f2f2f2';
 const box=mk('div','seg');const inp=mk('input');inp.type='color';inp.className='dashboard-accent-picker';inp.value=/^#[0-9a-f]{6}$/i.test(S.themeColor||'')?S.themeColor:fallback;inp.title='Custom dashboard accent';
 const label=mk('input');label.type='text';label.style.minWidth='115px';label.style.width='115px';label.value=S.themeColor||'';label.placeholder=fallback.toUpperCase();
 const reset=mk('button','btn','Use default');const apply=v=>{if(!/^#[0-9a-f]{6}$/i.test(v))return;S.themeColor=v.toUpperCase();inp.value=S.themeColor;label.value=S.themeColor;applyDashboardTheme();queue();};
 inp.oninput=()=>apply(inp.value);label.onchange=()=>apply(label.value.trim());reset.onclick=()=>{S.themeColor='';label.value='';applyDashboardTheme();queue();};box.append(inp,label,reset);return box;
}
function notchColorEditor(){
 const wrap=mk('div','seg');
 const picker=mk('input');picker.type='color';picker.title='Notch background color';
 const hex=mk('input');hex.type='text';hex.placeholder='#7948C8';hex.style.cssText='width:112px;min-width:100px';hex.maxLength=7;
 const presets=[['Purple','#7948C8'],['Blue','#2563EB'],['Pink','#DB2777'],['Mint','#0F766E'],['Black','#171717'],['White','#F8FAFC']];
 const current=()=>/^#[0-9a-f]{6}$/i.test(S.notchColor||'')?S.notchColor:'#7948C8';
 picker.value=current();hex.value=current().toUpperCase();
 const apply=value=>{if(!/^#[0-9a-f]{6}$/i.test(value))return;S.notchColor=value.toUpperCase();picker.value=S.notchColor;hex.value=S.notchColor;queue();};
 picker.oninput=()=>apply(picker.value);hex.onchange=()=>{if(/^#[0-9a-f]{6}$/i.test(hex.value.trim()))apply(hex.value.trim());else hex.value=current().toUpperCase();};
 const palette=mk('div','seg');palette.style.flexWrap='wrap';
 for(const [name,color] of presets){const b=mk('button','btn',name);b.title=color;b.style.borderBottom='3px solid '+color;b.onclick=()=>apply(color);palette.append(b);}
 wrap.append(picker,hex,palette);return wrap;
}
function combinedThemeEditor(){
 // Keep the color controls next to the Custom option, not in a separate settings card.
 const wrap=mk('div');wrap.style.cssText='width:100%';
 const palette=row('Notch background','Choose the color of the notch when Custom is selected.',notchColorEditor());
 palette.style.cssText='border-top:1px solid var(--line,rgba(255,255,255,.09));margin-top:12px;padding-top:12px';
 const buttons=seg([['dark','Dark'],['light','Light'],['night','Night'],['custom','Custom']],()=>S.theme||'dark',v=>{S.theme=v},v=>{palette.hidden=v!=='custom';});
 const top=row('Island theme','Choose the appearance of Nib Island.',buttons);
 palette.hidden=S.theme!=='custom';
 wrap.append(top,palette);
 return wrap;
}
function customProfilesEditor(){
 const box=mk('div');const list=mk('div');const name=mk('input');name.type='text';name.maxLength=48;name.placeholder='My profile name';name.style.minWidth='180px';const save=mk('button','btn','Save current');
 const redraw=()=>{list.innerHTML='';for(const item of S.customProfiles||[]){const line=mk('div','arow');const title=mk('span','nm',esc(item.name));const load=mk('button','btn','Load');const rename=mk('button','btn','Rename');const del=mk('button','btn','Delete');
 load.onclick=()=>{S.widgets=[...(item.widgets||[])];S.widgetOrder=[...(item.widgetOrder||[])];S.island={...S.island,...(item.island||{}),pos:S.island.pos};S.theme=item.theme||S.theme;S.notchColor=item.notchColor||'#7948C8';S.profile='custom';queue();show();};
 rename.onclick=()=>{const v=prompt('Rename profile',item.name);if(v&&v.trim()){item.name=v.trim().slice(0,48);queue();redraw();}};
 del.onclick=()=>{if(confirm('Delete profile '+item.name+'?')){S.customProfiles=S.customProfiles.filter(x=>x.id!==item.id);queue();redraw();}};
 line.append(title,load,rename,del);list.append(line);}};
 save.onclick=()=>{const v=name.value.trim();if(!v)return;S.customProfiles=S.customProfiles||[];if(S.customProfiles.length>=30){alert('Maximum 30 profiles');return;}S.customProfiles.push({id:'p'+Date.now(),name:v,widgets:[...(S.widgets||[])],widgetOrder:[...(S.widgetOrder||[])],island:{...S.island,pos:null},theme:S.theme,notchColor:S.notchColor||'#7948C8'});name.value='';queue();redraw();};
 box.append(list,name,save);redraw();return box;
}
const SLOTS = [['nothing', 'Nothing'], ['time', 'Time'], ['dayProgress', 'Day progress'], ['battery', 'Battery'], ['cpu', 'CPU'], ['ram', 'RAM'], ['event', 'Next event'], ['gpuTemp','GPU temp'], ['weather','Weather']];
const islandSlots = () => hasLiveMarketPlugin() ? [...SLOTS, ['market', 'Market favorite']] : SLOTS;
const STYLES = [['off', 'Off'], ['chime', 'Chime'], ['bell', 'Bell'], ['pop', 'Pop'], ['soft', 'Soft'], ['marimba', 'Marimba'], ['ping', 'Ping']];
// Cat appearance is saved with the existing Nib settings, no new IPC or dependency.
const CAT_PRESETS = [['Original', ''], ['Midnight', '#263448'], ['Orange', '#e88c3f'], ['Cream', '#f3d8ae'], ['Pink', '#f2a9c0'], ['White', '#f5f5f4'], ['Black', '#22242c'], ['Blue', '#649ddd'], ['Purple', '#a48bd3'], ['Mint', '#88c9aa']];
function catColorEditor() {
  const wrap=mk('div'); wrap.style.cssText='width:100%;padding:4px 2px 8px';
  const preview=mk('div'); preview.style.cssText='display:flex;align-items:center;gap:14px;margin:0 0 12px';
  const sample=mk('div'); sample.style.cssText='height:64px;width:70px;display:grid;place-items:center;background:#222832;border-radius:14px';
  const svg=mk('div'); svg.innerHTML='<svg viewBox="0 0 64 64" width="54" height="54" aria-label="Cat color preview"><path d="M10 27L12 6L29 19Z M54 27L52 6L35 19Z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><ellipse cx="32" cy="37" rx="25" ry="21" fill="currentColor"/><ellipse cx="23" cy="36" rx="3.5" ry="5" fill="var(--preview-eyes,#fff)"/><ellipse cx="41" cy="36" rx="3.5" ry="5" fill="var(--preview-eyes,#fff)"/><path d="M29.5 46h5L32 49z" fill="#c96f86"/></svg>';
  sample.append(svg);
  const label=mk('div','hint','Original (follows theme)');
  const picker=mk('input');picker.type='color';picker.value='#2a2f3c';picker.title='Choose a custom cat color';picker.style.cssText='height:38px;width:56px;padding:2px;border:1px solid #384253;border-radius:9px;background:#222832;cursor:pointer';
  preview.append(sample,label,picker);
  const buttons=mk('div');buttons.style.cssText='display:flex;flex-wrap:wrap;gap:7px';
  const readable=(hex)=>{const n=hex.replace('#','');const c=[0,2,4].map(i=>parseInt(n.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722>.48?'#172033':'#fff'};
  const paint=()=>{const color=/^#[0-9a-f]{6}$/i.test(S.catColor||'')?S.catColor:'';const shown=color||'#2a2f3c';svg.style.color=shown;svg.style.setProperty('--preview-eyes',readable(shown));picker.value=shown;label.textContent=color?'Custom: '+color.toUpperCase():'Original (follows theme)';buttons.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.color===color));};
  const update=color=>{S.catColor=color;paint();queue();};
  CAT_PRESETS.forEach(([name,color])=>{const b=mk('button','btn',name);b.dataset.color=color;b.title=color||'Use theme default';if(color)b.style.borderBottom='3px solid '+color;b.onclick=()=>update(color);buttons.append(b)});
  picker.oninput=()=>update(picker.value);
  wrap.append(preview,buttons,mk('div','hint','Changes save automatically and update the cat without affecting blink, eye tracking or expressions.'));
  paint();return wrap;
}

// Cat companion controls persist through Nib's existing settings: no new IPC.
function catStudio(){
 const wrap=mk('div');wrap.style.cssText='display:flex;flex-direction:column;gap:10px;width:100%';
 const section=(title,description,control)=>{const block=mk('div');block.style.cssText='padding:9px 0;border-bottom:1px solid #2c3340';block.append(mk('div','',`<b>${title}</b><div class="hint">${description}</div>`),control);wrap.append(block)};
 const choice=(options,key,defaultValue)=>{
  const el=mk('div','seg');
  const paint=()=>[...el.children].forEach(b=>b.classList.toggle('on',b.dataset.value===(S[key]??defaultValue)));
  options.forEach(([value,label])=>{const b=mk('button','btn',label);b.dataset.value=value;b.onclick=()=>{S[key]=value;paint();queue()};el.append(b)});paint();return el;
 };
 section('Personality','Changes the cat’s expression and idle behavior.',choice([['friendly','Friendly'],['playful','Playful'],['sleepy','Sleepy'],['grumpy','Grumpy'],['minimal','Minimal']], 'catPersonality','friendly'));
 const personalityHint=mk('p','hint','');
 const personalityCopy={friendly:'Warm smiles, gentle blinks, and happy greetings when you visit.',playful:'Quick curious glances, playful winks, and a cheeky tongue.',sleepy:'Slower blinks and relaxed sleepy behavior after a quiet spell.',grumpy:'A tiny frown and expressive eyebrows, but still happy to be petted.',minimal:'A calm, clean look with fewer expressive flourishes.'};
 const updatePersonalityHint=()=>{personalityHint.textContent=personalityCopy[S.catPersonality||'friendly'];};
 wrap.appendChild(personalityHint);
 updatePersonalityHint();
 wrap.querySelector('.seg').querySelectorAll('button').forEach(button=>button.addEventListener('click',updatePersonalityHint));
 section('Accessories','Decorations shown on the expanded cat.',choice([['none','None'],['headphones','Headphones'],['glasses','Glasses'],['bow','Bow'],['crown','Crown'],['flower','Flower'],['halo','Halo'],['wizard','Wizard hat'],['ufo','Tiny UFO'],['sparkles','Sparkles']], 'catAccessory','none'));
 const eye=mk('div');eye.style.cssText='display:flex;align-items:center;gap:10px;flex-wrap:wrap';
 const ep=mk('input');ep.type='color';ep.value=/^#[0-9a-f]{6}$/i.test(S.catEyeColor||'')?S.catEyeColor:'#ffffff';ep.title='Select cat eye color';
 const reset=mk('button','btn','Automatic eyes');const lbl=mk('span','hint');
 const draw=()=>{lbl.textContent=S.catEyeColor?S.catEyeColor.toUpperCase():'Theme / fur contrast'};
 ep.oninput=()=>{S.catEyeColor=ep.value;draw();queue()};reset.onclick=()=>{S.catEyeColor='';draw();queue()};draw();eye.append(ep,reset,lbl);
 section('Eye color','Choose any eye color or return to automatic contrast.',eye);
 section('Pet interaction','Click the cat for a happy reaction.',tog(()=>S.catPetting!==false,v=>S.catPetting=v));
 const playButton=mk('button','btn','♡  Pet Nib');
 playButton.type='button';
 playButton.setAttribute('aria-label','Pet Nib on the island');
 playButton.onclick=()=>{S.catPlaySignal=(Number(S.catPlaySignal)||0)+1;queue();};
 section('Say hello','Send a pet to Nib on the island. Make sure Nib is visible.',playButton);
 section('Idle sleep','Cat closes its eyes after a period of inactivity.',tog(()=>S.catSleepEnabled!==false,v=>S.catSleepEnabled=v));
 section('Random animations','Enable blinks, playful winks, ear twitches and idle gaze.',tog(()=>S.catAnimations!==false,v=>S.catAnimations=v));
 const range=rng(1,30,1,()=>S.catSleepMinutes||3,v=>S.catSleepMinutes=v,v=>v+' min');
 section('Sleep after','Idle time until the cat sleeps (1–30 minutes).',range);
 return wrap;
}

function appleCalendarPanel() {
  const panel = mk('section', 'apple-calendar');
  panel.innerHTML = `<div class="apple-cal-top">
    <div class="apple-cal-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M7.5 3v4M16.5 3v4M4 9.5h16M8 13h3M8 16h3M14 13h2"/></svg></div>
    <div class="apple-cal-copy"><div class="apple-cal-eyebrow">APPLE CALENDAR / PUBLIC LINK</div><h2 class="apple-cal-title">Your week, in one quiet place.</h2><p>Paste a public iCloud calendar link. Nib reads the events directly; no Apple ID sign-in or password is needed.</p></div>
    <div class="apple-cal-state" role="status"><i class="apple-cal-dot"></i><span>Checking</span></div>
  </div>
  <div class="apple-cal-form">
    <div class="apple-cal-field"><label for="apple-cal-url">Public iCloud calendar link</label><input id="apple-cal-url" type="text" autocomplete="off" spellcheck="false" placeholder="webcal://…icloud.com/published/…"></div>
  </div>
  <div class="apple-cal-actions"><button class="apple-cal-connect" type="button">Connect &amp; sync</button><button class="apple-cal-disconnect" type="button" hidden>Disconnect</button></div>
  <div class="apple-cal-message" aria-live="polite">In Apple Calendar, enable “Public Calendar” in the calendar’s sharing options and copy its link. Anyone with that link can read its events, so keep it private.</div>
  <div class="apple-cal-foot"><span>Link encrypted on this PC</span><span>Read-only access</span><span>30-second updates</span></div>`;

  const url = panel.querySelector('#apple-cal-url');
  const state = panel.querySelector('.apple-cal-state');
  const stateText = state.querySelector('span');
  const message = panel.querySelector('.apple-cal-message');
  const connect = panel.querySelector('.apple-cal-connect');
  const disconnect = panel.querySelector('.apple-cal-disconnect');
  const setStatus = s => {
    const connected = !!s.connected;
    state.classList.toggle('connected', connected);
    stateText.textContent = connected ? 'Connected' : 'Not connected';
    connect.textContent = connected ? 'Update calendar link' : 'Connect & sync';
    disconnect.hidden = !connected;
    if (s.error) {
      message.className = 'apple-cal-message error';
      message.textContent = s.error;
    } else if (connected) {
      message.className = 'apple-cal-message';
      const last = s.lastSync ? ' Last sync: ' + new Date(s.lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '.' : '';
      message.textContent = `Connected to your public Apple Calendar link.${last} Anyone who has this link can read its events.`;
    } else {
      message.className = 'apple-cal-message';
      message.textContent = 'In Apple Calendar, enable “Public Calendar” in the calendar’s sharing options and copy its link. Anyone with that link can read its events, so keep it private.';
    }
  };
  const busy = on => {
    connect.disabled = on;
    disconnect.disabled = on;
    connect.textContent = on ? 'Connecting…' : state.classList.contains('connected') ? 'Update calendar link' : 'Connect & sync';
  };
  connect.onclick = async () => {
    busy(true);
    message.className = 'apple-cal-message';
    message.textContent = 'Checking the public iCloud link…';
    try {
      const result = await nib.calendarConnect({ url: url.value.trim() });
      if (!result.ok) {
        message.className = 'apple-cal-message error';
        message.textContent = result.error;
        return;
      }
      url.value = '';
      setStatus(result.status);
    } catch (error) {
      message.className = 'apple-cal-message error';
      message.textContent = error.message || 'Apple Calendar connection failed.';
    } finally { busy(false); }
  };
  disconnect.onclick = async () => {
    busy(true);
    try {
      const result = await nib.calendarDisconnect();
      if (!result.ok) {
        message.className = 'apple-cal-message error';
        message.textContent = result.error;
        return;
      }
      url.value = '';
      setStatus(result.status);
    } catch (error) {
      message.className = 'apple-cal-message error';
      message.textContent = error.message || 'Could not disconnect Apple Calendar.';
    } finally { busy(false); }
  };
  nib.calendarStatus().then(setStatus).catch(error => {
    message.className = 'apple-cal-message error';
    message.textContent = error.message || 'Could not read Apple Calendar connection status.';
  });
  appleCalendarUnsubscribe = nib.onCalendarUpdate(result => {
    if (result.status) setStatus(result.status);
    if (!result.ok && result.error) {
      message.className = 'apple-cal-message error';
      message.textContent = result.error;
    }
  });
  return panel;
}

function googleCalendarPanel() {
  const panel = mk('section', 'google-calendar');
  panel.innerHTML = `<div class="google-cal-head">
    <div class="google-cal-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="25" height="25"><path fill="#4285F4" d="M21.6 12.23c0-.72-.06-1.42-.18-2.1H12v3.98h5.39a4.62 4.62 0 0 1-2 3.03v2.48h3.24c1.9-1.75 2.97-4.33 2.97-7.39Z"/><path fill="#34A853" d="M12 22c2.7 0 4.97-.9 6.63-2.43l-3.24-2.48c-.9.6-2.05.96-3.39.96-2.6 0-4.8-1.76-5.58-4.12H3.08v2.56A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.42 13.93a6 6 0 0 1 0-3.86V7.5H3.08a10 10 0 0 0 0 9Z"/><path fill="#EA4335" d="M12 5.95c1.47 0 2.8.5 3.84 1.5l2.88-2.88A9.64 9.64 0 0 0 12 2a10 10 0 0 0-8.92 5.5l3.34 2.57C7.2 7.71 9.4 5.95 12 5.95Z"/></svg></div>
    <div class="google-cal-copy"><div class="google-cal-eyebrow">GOOGLE CALENDAR / YOUR ACCOUNT</div><h2 class="google-cal-title">Bring your Google calendar in.</h2><p>Sign in with your Google account to view and manage its events. Events you create in Nib are saved locally and also added to Google when connected.</p></div>
    <div class="google-cal-state" role="status"><i class="google-cal-dot"></i><span>Checking</span></div>
  </div>
  <div class="google-cal-field"><label for="google-cal-client-id">Google OAuth Client ID <span style="font-weight:400;color:#858585">(public app ID, not a password)</span></label><input id="google-cal-client-id" type="text" autocomplete="off" spellcheck="false" placeholder="…apps.googleusercontent.com"></div>
  <div class="google-cal-actions"><button class="google-cal-connect" type="button">Connect Google</button><button class="google-cal-disconnect" type="button" hidden>Disconnect</button><button class="google-cal-open" type="button">Open Nib Calendar</button><button class="google-cal-setup" type="button">OAuth setup</button></div>
  <div class="google-cal-message" aria-live="polite">Set up a Desktop OAuth client in Google Cloud, enable the Google Calendar API, then paste its Client ID here. Each person signs in to their own account; Nib encrypts the refresh token on this PC.</div>`;

  const clientId = panel.querySelector('#google-cal-client-id');
  const state = panel.querySelector('.google-cal-state');
  const stateText = state.querySelector('span');
  const message = panel.querySelector('.google-cal-message');
  const connect = panel.querySelector('.google-cal-connect');
  const disconnect = panel.querySelector('.google-cal-disconnect');
  const open = panel.querySelector('.google-cal-open');
  let disabledBySupport = false;
  clientId.value = String(S.googleCalendarClientId || '');
  const setStatus = s => {
    disabledBySupport = !!s.disabled;
    state.classList.toggle('connected', !!s.connected);
    stateText.textContent = s.disabled ? 'Disabled by Nib support' : s.connected ? 'Connected' : s.configured ? 'Not connected' : 'Needs setup';
    disconnect.hidden = !s.connected;
    connect.disabled = !!s.disabled;
    clientId.disabled = !!s.connected;
    if (s.error) {
      message.className = 'google-cal-message error';
      message.textContent = s.error;
    } else if (s.disabled) {
      message.className = 'google-cal-message error';
      message.textContent = 'Google Calendar access is temporarily disabled by Nib support. Your saved connection has not been deleted.';
    } else if (s.connected) {
      message.className = 'google-cal-message';
      message.textContent = 'Connected to your Google account. New Nib events will also be created in Google Calendar.';
    } else if (!s.configured) {
      message.className = 'google-cal-message';
      message.textContent = 'Add a Google OAuth Client ID above. It is an app identifier, not a personal key or password.';
    }
  };
  const busy = on => {
    connect.disabled = on || disabledBySupport;
    disconnect.disabled = on;
    clientId.disabled = on || state.classList.contains('connected');
    connect.textContent = on ? 'Waiting for Google…' : state.classList.contains('connected') ? 'Reconnect Google' : 'Connect Google';
  };
  clientId.addEventListener('input', () => { S.googleCalendarClientId = clientId.value.trim(); queue(); });
  connect.onclick = async () => {
    S.googleCalendarClientId = clientId.value.trim();
    clearTimeout(saveT);
    busy(true);
    message.className = 'google-cal-message';
    message.textContent = 'Opening Google sign-in in your browser…';
    try {
      await nib.setSettings(S);
      const result = await nib.googleCalendarConnect();
      if (!result.ok) {
        message.className = 'google-cal-message error';
        message.textContent = result.error;
        return;
      }
      setStatus(result.status);
      if (result.warning) message.textContent = result.warning;
    } catch (error) {
      message.className = 'google-cal-message error';
      message.textContent = error.message || 'Google Calendar connection failed.';
    } finally { busy(false); }
  };
  disconnect.onclick = async () => {
    busy(true);
    try {
      const result = await nib.googleCalendarDisconnect();
      if (!result.ok) {
        message.className = 'google-cal-message error';
        message.textContent = result.error;
        return;
      }
      setStatus(result.status);
      if (result.warning) message.textContent = result.warning;
    } catch (error) {
      message.className = 'google-cal-message error';
      message.textContent = error.message || 'Could not disconnect Google Calendar.';
    } finally { busy(false); }
  };
  open.onclick = () => nib.openCalendar();
  panel.querySelector('.google-cal-setup').onclick = () => nib.launch('https://console.cloud.google.com/apis/credentials');
  nib.googleCalendarStatus().then(setStatus).catch(error => {
    message.className = 'google-cal-message error';
    message.textContent = error.message || 'Could not read Google Calendar connection status.';
  });
  return panel;
}

const PG = {
  appearance() {
    const buttons = seg([['dark', 'Dark'], ['light', 'Light'], ['night', 'Night']], () => S.dashboardTheme || 'dark', value => { S.dashboardTheme = value; }, applyDashboardTheme);
    return [...head('Appearance', 'Choose a comfortable look for your Nib dashboard.'),
      card([row('Dashboard mode', 'Independent from your Nib Island theme and background.', buttons),
        row('Custom accent color', 'Color for buttons, sliders and highlights in the Settings dashboard only.', themeColorEditor())]),
      mk('p', 'hint', 'Light mode brightens the Settings dashboard. Night mode uses deeper, softer colors. This choice never changes your island.')
    ];
  },
  dashboard() {
    S.marketDashboard = S.marketDashboard || { showHomeTile: true, showNearEyes: false, favorites: [], alerts: {} };
    const prefs = S.marketDashboard;
    const favorites = mk('div', 'market-favorites');
    const message = mk('p', 'hint', 'Star an asset in Plugins → Live Market Watch to add it here.');
    const toolbar = mk('div', 'market-toolbar');
    const refresh = mk('button', 'btn', 'Refresh prices');
    const updated = mk('span', 'market-dashboard-updated');
    const actionStatus = mk('span', 'market-action-status');
    const showNearEyes = tog(() => prefs.showNearEyes === true, value => { prefs.showNearEyes = value; });
    const homeToggle = tog(() => prefs.showHomeTile !== false, value => { prefs.showHomeTile = value; });
    const eyesToggle = showNearEyes;
    const refreshMarket = async () => {
      if (!prefs.favorites?.length) return;
      refresh.disabled = true;
      actionStatus.className = 'market-action-status';
      actionStatus.textContent = 'Fetching quotes…';
      const watchlist = { crypto: [], stocks: [] };
      for (const key of prefs.favorites) {
        const match = /^(crypto|stock):([A-Z][A-Z0-9.-]{0,9})$/.exec(key);
        if (match) watchlist[match[1] === 'crypto' ? 'crypto' : 'stocks'].push(match[2]);
      }
      try {
        const result = await nib.marketGet({
          crypto: [...new Set(watchlist.crypto)],
          stocks: [...new Set(watchlist.stocks)]
        });
        if (!result?.ok) throw new Error(result?.error || 'Market quotes could not be refreshed.');
        actionStatus.className = result.errors?.length ? 'market-action-status err' : 'market-action-status ok';
        actionStatus.textContent = result.errors?.length ? result.errors.join(' ') : 'Quotes refreshed.';
        updateMarketPriceLabels();
      } catch (error) {
        actionStatus.className = 'market-action-status err';
        actionStatus.textContent = error.message || 'Market quotes could not be refreshed.';
      } finally {
        refresh.disabled = !prefs.favorites?.length;
      }
    };
    refresh.type = 'button';
    refresh.onclick = refreshMarket;
    toolbar.append(updated, actionStatus, refresh);
    function renderFavorites() {
      favorites.replaceChildren();
      const entries = (prefs.favorites || []).map(key => {
        const match = /^(crypto|stock):([A-Z][A-Z0-9.-]{0,9})$/.exec(key);
        if (!match) return null;
        const [, kind, symbol] = match;
        const alert = prefs.alerts?.[key] || {};
        const entry = mk('div', 'market-pref');
        entry.dataset.key = key;
        const header = mk('div', 'market-pref-head');
        const identity = mk('div');
        const title = mk('b', '', `${symbol} · ${kind === 'crypto' ? 'Crypto' : 'Stock'}`);
        const period = mk('small', 'market-current', 'Waiting for a quote');
        identity.append(title, period);
        const remove = mk('button', 'btn', 'Remove');
        remove.type = 'button';
        remove.onclick = () => {
          prefs.favorites = prefs.favorites.filter(item => item !== key);
          if (prefs.alerts) delete prefs.alerts[key];
          queue();
          renderFavorites();
          refresh.disabled = !prefs.favorites.length;
        };
        header.append(identity, remove);
        const quoteRow = mk('div', 'market-quote-view');
        const quotePrice = mk('strong', 'market-price', '—');
        const quoteChange = mk('span', 'market-change', '—');
        const chart = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        chart.setAttribute('viewBox', '0 0 100 28');
        chart.setAttribute('role', 'img');
        chart.setAttribute('aria-label', `${symbol} recent price trend`);
        chart.classList.add('market-sparkline');
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        line.setAttribute('fill', 'none');
        line.setAttribute('stroke-width', '2');
        line.setAttribute('stroke-linecap', 'round');
        line.setAttribute('stroke-linejoin', 'round');
        chart.append(line);
        quoteRow.append(quotePrice, quoteChange, chart);
        const fields = mk('div', 'market-alert-fields');
        for (const [direction, label] of [['buy', 'Notify at or below'], ['sell', 'Notify at or above']]) {
          const field = mk('label', 'market-alert-field');
          const caption = mk('span', '', label);
          const input = mk('input');
          input.type = 'number';
          input.min = '0';
          input.step = 'any';
          input.inputMode = 'decimal';
          input.placeholder = 'Off';
          input.setAttribute('aria-label', `${symbol} ${label} price in USD`);
          input.value = typeof alert[direction] === 'number' ? String(alert[direction]) : '';
          input.onchange = () => {
            const value = input.value.trim() ? Number(input.value) : null;
            if (value !== null && (!Number.isFinite(value) || value < 0 || value > 1e12)) {
              input.setCustomValidity('Enter a USD price between 0 and 1,000,000,000,000.');
              input.reportValidity();
              return;
            }
            input.setCustomValidity('');
            prefs.alerts = prefs.alerts || {};
            const updated = { ...(prefs.alerts[key] || { buy: null, sell: null }), [direction]: value };
            if (updated.buy === null && updated.sell === null) delete prefs.alerts[key];
            else prefs.alerts[key] = updated;
            queue();
          };
          field.append(caption, input);
          fields.append(field);
        }
        entry.append(header, quoteRow, fields);
        return entry;
      }).filter(Boolean);
      entries.forEach(entry => favorites.append(entry));
      message.hidden = entries.length > 0;
      refresh.disabled = entries.length === 0;
    }
    renderFavorites();
    return [...head('Market dashboard', 'A temporary live view of your saved crypto and stock favorites.'),
      card([
        row('Show market favorites on Home', 'Display your saved assets on the Island Home view.', homeToggle),
        row('Show a favorite by Nib’s eyes', 'Add one saved price beside the eyes in the collapsed Island.', eyesToggle)
      ]),
      mk('h3', '', 'Live watchlist'),
      toolbar,
      message,
      favorites,
      mk('p', 'hint', 'Buy alerts notify when a quote is at or below your target; sell alerts notify at or above it. Saved favorites refresh every minute while Nib is running. Quotes may be delayed and are not financial advice.')
    ];
  },
  cat() {
    return [...head('Cat companion', 'Pick a personality, dress up your cat, and give Nib a little attention.'),
      card([row('Fur color', 'Choose a coat or let it follow the island theme.', catColorEditor())]),
      card([row('Cat behavior and style', 'Personalities now have distinct expressions and idle behaviors.', catStudio())])];
  },
  plugins() {
    const installed=mk('div','plugin-installed'), marketplace=mk('div','plugin-marketplace'), onlineMarketplace=mk('div','plugin-marketplace'), status=mk('p','plugin-status');
    const pluginIconMarkup=(plugin,size=22)=>{
      if(typeof plugin.icon==='string'&&plugin.icon.length<=300000&&/^data:image\/(?:png|jpeg|webp|x-icon|svg\+xml);base64,[a-z0-9+/]+={0,2}$/i.test(plugin.icon))return `<img class="plugin-icon-image" width="${size}" height="${size}" src="${esc(plugin.icon)}" alt="">`;
      const legacyKeys={'live-market-updater':'currency','pomodoro-focus':'focus','quick-checklist':'checklist','breathing-break':'breathing','tiny-island-garden':'flower','purrsonality-oracle':'sparkles','tiny-island-quest':'compass'};
      const presetKeys={'Focus timer':'focus','Quick checklist':'checklist','Useful links':'link','Nib’s Cat Café':'coffee','Live Market Watch':'currency'};
      const candidate=plugin.iconKey||legacyKeys[plugin.marketplaceId]||presetKeys[plugin.name];
      const key=typeof candidate==='string'&&C.icons.stroke[candidate]?candidate:'apps';
      return ico(key,size);
    };
    const pluginIconNode=plugin=>{const icon=mk('span','plugin-item-icon');icon.innerHTML=pluginIconMarkup(plugin);return icon;};
    const marketplaceSearch=mk('input');marketplaceSearch.type='search';marketplaceSearch.placeholder='Search Nib-curated plugins…';marketplaceSearch.setAttribute('aria-label','Search online plugins');
    const marketplaceRefresh=mk('button','btn','Refresh marketplace');marketplaceRefresh.type='button';
    const marketplaceBar=mk('div');marketplaceBar.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0 12px';marketplaceSearch.style.flex='1 1 240px';marketplaceBar.append(marketplaceSearch,marketplaceRefresh);
    let onlinePlugins=[];
    const liveMarketCode=`
const title=document.createElement('h3'),note=document.createElement('p'),controls=document.createElement('div'),cryptoInput=document.createElement('input'),stockInput=document.createElement('input'),refresh=document.createElement('button'),status=document.createElement('p'),rows=document.createElement('div');
title.textContent='Live Market Watch';
title.style.cssText='font-size:14px;margin:0 0 3px';
note.textContent='USD · crypto 24h · stocks today · not financial advice';
note.style.cssText='font-size:10px;opacity:.72;margin:0 0 5px';
controls.style.cssText='display:flex;gap:5px;align-items:center;margin-bottom:5px';
cryptoInput.value='BTC, ETH, SOL';cryptoInput.placeholder='BTC, ETH, SOL';cryptoInput.setAttribute('aria-label','Crypto symbols');
stockInput.value='AAPL, MSFT, NVDA';stockInput.placeholder='AAPL, MSFT, NVDA';stockInput.setAttribute('aria-label','Stock symbols');
for(const input of [cryptoInput,stockInput])input.style.cssText='box-sizing:border-box;min-width:0;width:40%;height:28px;flex:1;padding:4px 7px;border-radius:8px;border:1px solid currentColor;background:transparent;color:inherit;font:11px system-ui';
refresh.textContent='Refresh';refresh.style.cssText='height:28px;padding:0 9px;white-space:nowrap';
status.textContent='Loading quotes…';status.setAttribute('aria-live','polite');status.style.cssText='font-size:10px;opacity:.72;margin:4px 0 0;min-height:13px';
rows.setAttribute('aria-live','polite');
function show(items,period,kind){for(const item of items){const line=document.createElement('div'),name=document.createElement('button'),graph=document.createElementNS('http://www.w3.org/2000/svg','svg'),price=document.createElement('span'),change=document.createElement('span'),key=kind+':'+item.symbol;let favorite=nibTheme.marketFavorites.includes(key);const positive=Number.isFinite(item.change)&&item.change>=0,color=item.change==null?'#9ca3af':positive?'#22c55e':'#ef4444';line.style.cssText='display:grid;grid-template-columns:42px 42px minmax(55px,1fr) 78px;align-items:center;gap:5px;min-height:23px;border-bottom:1px solid currentColor;font-size:11px';name.type='button';name.style.cssText='width:42px;padding:0;border:0;background:transparent;color:inherit;text-align:left;font:600 10px system-ui';name.title='Toggle favorite';name.setAttribute('aria-label',(favorite?'Remove':'Add')+' '+item.symbol+' '+kind+' favorite');name.textContent=(favorite?'★ ':'☆ ')+item.symbol;name.onclick=async()=>{name.disabled=true;try{const result=await window.nibMarket.favorite(key,!favorite);if(!result.ok)throw new Error(result.error||'Favorite could not be saved.');favorite=!favorite;nibTheme.marketFavorites=result.favorites;name.textContent=(favorite?'★ ':'☆ ')+item.symbol;name.setAttribute('aria-label',(favorite?'Remove':'Add')+' '+item.symbol+' '+kind+' favorite')}catch(error){status.textContent=error.message}finally{name.disabled=false}};graph.setAttribute('viewBox','0 0 42 18');graph.setAttribute('aria-hidden','true');graph.style.cssText='width:42px;height:18px';const series=Array.isArray(item.trend)?item.trend.filter(Number.isFinite):[];if(series.length>1){const low=Math.min(...series),spread=Math.max(...series)-low||1,points=series.map((value,index)=>(index*42/(series.length-1)).toFixed(1)+','+(17-(value-low)/spread*14).toFixed(1)).join(' '),path=document.createElementNS('http://www.w3.org/2000/svg','polyline');path.setAttribute('points',points);path.setAttribute('fill','none');path.setAttribute('stroke',color);path.setAttribute('stroke-width','2');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');graph.append(path)}price.textContent=new Intl.NumberFormat(undefined,{style:'currency',currency:'USD',maximumFractionDigits:item.price<1?5:2}).format(item.price);price.style.textAlign='right';change.textContent=item.change==null?'—':(item.change>0?'+':'')+item.change.toFixed(2)+'%';change.title=period;change.style.cssText='text-align:right;color:'+color+';font-variant-numeric:tabular-nums';line.append(name,graph,price,change);rows.append(line)}}
let busy=false;
async function update(){if(busy)return;busy=true;refresh.disabled=true;status.textContent='Updating…';rows.replaceChildren();try{const result=await window.nibMarket.get({crypto:cryptoInput.value.split(',').map(value=>value.trim()).filter(Boolean),stocks:stockInput.value.split(',').map(value=>value.trim()).filter(Boolean)});if(!result.ok)throw new Error(result.error||'Market data unavailable.');show(result.crypto,'24h','crypto');show(result.stocks,'today','stock');status.textContent='Updated '+new Date(result.updatedAt).toLocaleTimeString()+' · stocks may be delayed'+(result.errors.length?' · '+result.errors.join(' '):'')}catch(error){status.textContent=error.message}finally{busy=false;refresh.disabled=false}}
refresh.onclick=update;controls.append(cryptoInput,stockInput,refresh);root.append(title,note,controls,rows,status);update();setInterval(update,60000);
`;
    const presets=[
      {name:'Focus timer',desc:'A quiet 25-minute timer. No network or permissions.',iconKey:'focus',code:'const b=document.createElement("button"),t=document.createElement("p");let end=0;b.textContent="Start 25 min";t.textContent="Ready";b.onclick=()=>{end=Date.now()+1500000;b.disabled=true;const tick=()=>{let left=Math.max(0,end-Date.now());t.textContent=Math.floor(left/60000)+":"+String(Math.floor(left/1000)%60).padStart(2,"0");if(left)setTimeout(tick,250);else{b.disabled=false;b.textContent="Start again"}};tick()};root.append(t,b);'},
      {name:'Quick checklist',desc:'A temporary task list. Nothing leaves this widget.',iconKey:'checklist',code:'const input=document.createElement("input"),button=document.createElement("button"),list=document.createElement("ul");input.placeholder="Add a task";button.textContent="Add";button.onclick=()=>{if(!input.value.trim())return;const li=document.createElement("li");li.textContent=input.value.trim();li.onclick=()=>li.remove();list.append(li);input.value=""};root.append(input,button,list);'},
      {name:'Useful links',desc:'A small launchpad for Calendar, GitHub and weather.',iconKey:'link',code:'const h=document.createElement("h3");h.textContent="Useful links";root.append(h);for(const [n,u] of [["Calendar","https://calendar.google.com"],["GitHub","https://github.com"],["Weather","https://weather.gov"]]){const a=document.createElement("a");a.textContent=n;a.href=u;a.target="_blank";a.rel="noopener noreferrer";a.style.display="block";root.append(a)}'},
      {name:'Nib’s Cat Café',desc:'Nib picks a cozy drink with the same look as your island cat.',iconKey:'coffee',code:'const title=document.createElement("h3"),cat=document.createElement("div"),avatar=document.createElementNS("http://www.w3.org/2000/svg","svg"),order=document.createElement("p"),button=document.createElement("button");const drinks=["warm milk ☕","a tiny tuna latte 🐟","catnip tea 🌿","a sunbeam smoothie ☀️","cloud cocoa ☁️"],moods=["sleepy","curious","very fancy","mischievous","extra cuddly"];title.textContent="Nib’s Cat Café";cat.style.cssText="display:flex;justify-content:center;margin:8px";avatar.id="nib-cat";avatar.setAttribute("viewBox","0 0 64 64");avatar.setAttribute("role","img");avatar.setAttribute("aria-label","Nib");avatar.setAttribute("width","64");avatar.setAttribute("height","64");avatar.dataset.accessory=nibTheme.catAccessory;avatar.dataset.personality=nibTheme.catPersonality;avatar.innerHTML=`<g id="bot"><g id="earL"><path d="M10 27L12 6L29 19Z" class="cat-ear" stroke-width="3" stroke-linejoin="round"/></g><g id="earR"><path d="M54 27L52 6L35 19Z" class="cat-ear" stroke-width="3" stroke-linejoin="round"/></g><ellipse class="cat-face" cx="32" cy="37" rx="25" ry="21"/><rect class="eye" x="20" y="33" width="6" height="7" rx="3"/><rect class="eye" x="38" y="33" width="6" height="7" rx="3"/><path class="hp" d="M14 40Q22 28 30 40M34 40Q42 28 50 40"/><path class="xx" d="M16 30l12 12M28 30L16 42M36 30l12 12M48 30L36 42"/><path class="cat-nose" d="M29.5 46h5L32 49z"/><path id="cat-mouth" d="M29.5 51.5Q32 54.5 34.5 51.5"/><path id="cat-tongue" d="M30 53Q32 55 34 53Q34 57 32 57Q30 57 30 53Z" fill="#ef8da7"/><path class="cat-brow" d="M17 29L27 32M47 29L37 32"/></g><g id="cat-headphones" class="cat-accessory" fill="none" stroke="#8ab9ff" stroke-width="5"><path d="M9 38V27C9 11 55 11 55 27V38"/><rect x="6" y="30" width="7" height="15" rx="3" fill="#426aab"/><rect x="51" y="30" width="7" height="15" rx="3" fill="#426aab"/></g><g id="cat-glasses" class="cat-accessory" fill="none" stroke="#6cc8d0" stroke-width="2.8"><circle cx="22" cy="36" r="9"/><circle cx="42" cy="36" r="9"/><path d="M31 35Q32 33 33 35M13 34L7 32M51 34L57 32"/></g><g id="cat-bow" class="cat-accessory"><path d="M29 12Q15 1 17 17Q24 22 31 16Q39 22 48 12Q47 1 33 12Z" fill="#ee8fb5" stroke="#9e456d" stroke-width="1.5"/><circle cx="32" cy="14" r="4" fill="#b65c85"/></g><g id="cat-crown" class="cat-accessory"><path d="M18 21L16 4L26 13L32 2L38 13L48 4L46 21Z" fill="#ffd36f" stroke="#bd852a" stroke-width="2"/><circle cx="32" cy="15" r="2.5" fill="#ec6b8b"/></g><g id="cat-hearts"><path d="M48 10C45 5 40 9 44 13L49 17L54 12C58 6 51 5 48 10" fill="#ed709e"/></g><text class="cat-sleep" x="48" y="10">Zz</text></svg>`;cat.append(avatar);order.textContent="The café cat is choosing…";order.setAttribute("aria-live","polite");button.textContent="Get today’s order";button.onclick=()=>{order.textContent="A "+moods[Math.floor(Math.random()*moods.length)]+" Nib recommends "+drinks[Math.floor(Math.random()*drinks.length)]};root.append(title,cat,order,button);'}
    ];
    presets.push({name:'Live Market Watch',desc:'Live crypto and stock quotes, with a personal watchlist.',iconKey:'currency',code:liveMarketCode,marketplaceId:'live-market-updater'});
    const oldMarket=(S.plugins||[]).find(p=>p.marketplaceId==='live-market-updater'&&p.code!==liveMarketCode);
    if(oldMarket){oldMarket.code=liveMarketCode;queue();}
    const cafePreset=presets.find(p=>p.name==='Nib’s Cat Café');
    const cafeBaseCode=cafePreset?.code;
    const extraAccessories=[
      ['flower','<g id="cat-flower" class="cat-accessory"><circle cx="16" cy="7" r="3" fill="#fb83b2"/><circle cx="21" cy="11" r="3" fill="#f3a0d2"/><circle cx="19" cy="17" r="3" fill="#fb83b2"/><circle cx="13" cy="17" r="3" fill="#f3a0d2"/><circle cx="11" cy="11" r="3" fill="#fb83b2"/><circle cx="16" cy="12" r="2.5" fill="#ffda67"/></g>'],
      ['halo','<g id="cat-halo" class="cat-accessory" fill="none" stroke="#ffdc72" stroke-width="2.5"><ellipse cx="32" cy="4" rx="9" ry="3"/></g>'],
      ['wizard','<g id="cat-wizard" class="cat-accessory"><path d="M17 19L29 3Q32 -1 35 3L47 19Q32 24 17 19Z" fill="#7254b4" stroke="#443173" stroke-width="1.5"/><ellipse cx="32" cy="20" rx="17" ry="3.5" fill="#9475d5" stroke="#443173" stroke-width="1.5"/><path class="wizard-star" d="M32 7l1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5Z" fill="#ffdd73"/></g>'],
      ['ufo','<g id="cat-ufo" class="cat-accessory"><path class="ufo-beam" d="M25 14L39 14L35 29H29Z" fill="#70eaff" opacity=".2"/><path d="M25 11C26 3 38 3 39 11Z" fill="#8fd7ff" stroke="#347ba0" stroke-width="1.2"/><ellipse cx="32" cy="12" rx="14" ry="4.3" fill="#b9f1e8" stroke="#347ba0" stroke-width="1.5"/><ellipse cx="32" cy="12" rx="7" ry="2" fill="#eafffb"/><circle class="ufo-light" cx="22" cy="13" r="1.5" fill="#ff75b7"/><circle class="ufo-light" cx="32" cy="15" r="1.5" fill="#ffd45c"/><circle class="ufo-light" cx="42" cy="13" r="1.5" fill="#8bff9a"/></g>'],
      ['sparkles','<g id="cat-sparkles" class="cat-accessory" fill="#ffe27a"><path class="sparkle sparkle-a" d="M12 24l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5Z"/><path class="sparkle sparkle-b" d="M52 24l1.2 3.2 3.2 1.2-3.2 1.2-1.2 3.2-1.2-3.2-3.2-1.2 3.2-1.2Z"/><path class="sparkle sparkle-c" d="M31 3l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1Z"/></g>']
    ].map(([name,markup])=>markup.replace('<g ',`<g style="display:\${nibTheme.catAccessory==="${name}"?"inline":"none"}" `)).join('');
    const cafeAccessoryMotion = `<style>
      #nib-cat #cat-flower{transform-box:fill-box;transform-origin:center;animation:flower-sway 3s ease-in-out infinite}
      #nib-cat #cat-halo{animation:halo-float 2.4s ease-in-out infinite}
      #nib-cat #cat-wizard{transform-box:fill-box;transform-origin:50% 100%;animation:hat-wiggle 4s ease-in-out infinite}
      #nib-cat .wizard-star{transform-box:fill-box;transform-origin:center;animation:star-twinkle 1.4s ease-in-out infinite}
      #nib-cat #cat-ufo{transform-box:fill-box;transform-origin:center;animation:ufo-hover 2.1s ease-in-out infinite}
      #nib-cat .ufo-beam{animation:ufo-beam .9s ease-in-out infinite}
      #nib-cat .ufo-light{animation:ufo-light .7s ease-in-out infinite alternate}
      #nib-cat .sparkle{transform-box:fill-box;transform-origin:center;animation:sparkle-twinkle 1.6s ease-in-out infinite}
      #nib-cat .sparkle-b{animation-delay:.4s}
      #nib-cat .sparkle-c{animation-delay:.8s}
      @keyframes flower-sway{50%{transform:rotate(18deg) translateY(-2px)}}
      @keyframes halo-float{50%{transform:translateY(-7px) scale(1.12);opacity:.5}}
      @keyframes hat-wiggle{50%{transform:rotate(-7deg)}}
      @keyframes star-twinkle{0%,100%{opacity:1;transform:scale(.65)}50%{opacity:.15;transform:scale(1.45)}}
      @keyframes ufo-hover{50%{transform:translateY(-5px) rotate(3deg)}}
      @keyframes ufo-beam{50%{opacity:.65}}
      @keyframes ufo-light{to{opacity:.2}}
      @keyframes sparkle-twinkle{0%,100%{opacity:1;transform:scale(.55)}50%{opacity:.08;transform:scale(1.5) rotate(45deg)}}
      @media(prefers-reduced-motion:reduce){#nib-cat #cat-flower,#nib-cat #cat-halo,#nib-cat #cat-wizard,#nib-cat .wizard-star,#nib-cat #cat-ufo,#nib-cat .ufo-beam,#nib-cat .ufo-light,#nib-cat .sparkle{animation:none!important}}
    </style>`;
    if(cafePreset)cafePreset.code=cafePreset.code.replace('</svg>',()=>cafeAccessoryMotion+extraAccessories+'</svg>');
    const oldCafe=(S.plugins||[]).find(p=>p.name==='Nib’s Cat Café'&&(p.code===cafeBaseCode||p.code?.includes('cat.textContent="🐱"')||p.code?.includes('cat-butterfly')));
    if(oldCafe&&cafePreset){oldCafe.code=cafePreset.code;queue();}
    const idFor=prefix=>{let id=prefix+'-'+Date.now();while((S.plugins||[]).some(p=>p.id===id))id=prefix+'-'+(Number(id.slice(prefix.length+1))+1);return id;};
    const remove=p=>{S.plugins=S.plugins.filter(x=>x.id!==p.id);C.widgets=C.widgets.filter(w=>w.id!==p.id);S.widgets=S.widgets.filter(id=>id!==p.id);S.widgetOrder=S.widgetOrder.filter(id=>id!==p.id);queue();drawInstalled();drawMarketplace();drawOnlineMarketplace();nav();};
    const add=(p)=>{if((S.plugins||[]).length>=20){status.textContent='Plugin limit reached (20). Remove one before adding another.';return;}S.plugins=[...(S.plugins||[]),p];C.widgets.push({id:p.id,name:p.name,desc:p.desc,ik:p.iconKey||'apps',icon:p.icon,iconKey:p.iconKey,isPlugin:true});S.widgets=[...S.widgets,p.id];S.widgetOrder=[...(S.widgetOrder||[]),p.id];status.textContent=p.name+' added to your Island.';queue();drawInstalled();drawMarketplace();drawOnlineMarketplace();nav();};
    const drawInstalled=()=>{installed.replaceChildren();if(!(S.plugins||[]).length){installed.append(mk('p','plugin-empty','No plugins installed yet. Pick one below to get started.'));return;}for(const p of S.plugins){const item=mk('article','plugin-item'),details=mk('div','plugin-item-details'),kind=p.id.startsWith('web-')?'Website widget':'Sandboxed code',source=p.marketplaceId?' · Nib marketplace':'';details.append(mk('b','',p.name),mk('small','',`${kind}${source} · ${p.desc||''}`));item.append(pluginIconNode(p),details);if(!p.marketplaceId){const uploadButton=mk('button','btn','Upload icon');uploadButton.onclick=async()=>{const icon=await nib.pickLogo();if(!icon)return;if(icon.length>300000||!/^data:image\/(?:png|jpeg|webp|x-icon|svg\+xml);base64,[a-z0-9+/]+={0,2}$/i.test(icon)){status.textContent='Choose a supported image under 300 KB.';return;}p.icon=icon;queue();drawInstalled();status.textContent='Plugin icon updated.';};item.append(uploadButton);}const removeButton=mk('button','btn','Remove');removeButton.onclick=()=>remove(p);item.append(removeButton);installed.append(item);}};
    const drawMarketplace=()=>{marketplace.replaceChildren();for(const p of presets){const item=mk('article','plugin-item'),details=mk('div','plugin-item-details');details.append(mk('b','',p.name),mk('small','',p.desc));item.append(pluginIconNode(p),details);const button=mk('button','btn',(S.plugins||[]).some(x=>x.name===p.name)?'Added':'Add to Island');button.disabled=(S.plugins||[]).some(x=>x.name===p.name);button.onclick=()=>add({id:idFor('code'),...p});item.append(button);marketplace.append(item);}};
    const drawOnlineMarketplace=()=>{
      onlineMarketplace.innerHTML='';
      const query=marketplaceSearch.value.trim().toLowerCase();
      const matches=onlinePlugins.filter(p=>`${p.name} ${p.desc}`.toLowerCase().includes(query));
      if(!matches.length){onlineMarketplace.append(mk('p','plugin-empty',onlinePlugins.length?'No curated plugins match your search.':'No plugins are available in the Nib marketplace yet.'));return;}
      for(const p of matches){
        const installedPlugin=(S.plugins||[]).some(x=>x.marketplaceId===p.id);
        const item=mk('article','plugin-item'),details=mk('div','plugin-item-details');details.append(mk('b','',p.name),mk('small','','Nib curated · Sandboxed code · '+p.desc));item.append(pluginIconNode(p),details);
        const button=mk('button','btn',installedPlugin?'Installed':'Install');button.disabled=installedPlugin;
        button.onclick=()=>add({id:idFor('code'),name:p.name,desc:p.desc,code:p.code,marketplaceId:p.id,iconKey:p.iconKey});
        item.append(button);onlineMarketplace.append(item);
      }
    };
    const loadOnlineMarketplace=async()=>{
      marketplaceRefresh.disabled=true;marketplaceRefresh.textContent='Loading…';status.textContent='Loading the Nib-curated online marketplace…';
      try{
        const response=await fetch(NibMarketplace.MARKETPLACE_URL,{cache:'no-store'});
        if(!response.ok)throw new Error(`Marketplace returned HTTP ${response.status}.`);
        const body=await response.text();
        if(body.length>1000000)throw new Error('Marketplace registry exceeds the 1 MB size limit.');
        const registry=JSON.parse(body);
        if(registry?.version!==1||!Array.isArray(registry.plugins))throw new Error('Marketplace registry format is invalid.');
        onlinePlugins=NibMarketplace.cleanMarketplace(registry.plugins);
        drawOnlineMarketplace();
        status.textContent=`Loaded ${onlinePlugins.length} Nib-curated plugin${onlinePlugins.length===1?'':'s'}. Code runs in an isolated sandbox without network access.`;
      }catch(error){status.textContent=`Could not load the trusted Nib marketplace: ${error.message}`;}
      finally{marketplaceRefresh.disabled=false;marketplaceRefresh.textContent='Refresh marketplace';}
    };
    marketplaceSearch.oninput=drawOnlineMarketplace;
    marketplaceRefresh.onclick=loadOnlineMarketplace;
    const details=mk('details','plugin-custom'), summary=mk('summary','','Build your own plugin'), form=mk('div','plugin-form'), name=mk('input'), type=mk('select'), url=mk('input'), code=mk('textarea'), desc=mk('input'), iconKey=mk('select'), iconPreview=mk('span','plugin-item-icon'), iconUpload=mk('button','btn','Upload image'), iconControls=mk('div','plugin-icon-controls'), submit=mk('button','btn','Add to Island');
    let customIcon='';
    name.type=desc.type=url.type='text';name.maxLength=32;desc.maxLength=80;name.placeholder='e.g. Reading list';desc.placeholder='A short description';url.placeholder='https://example.com/widget';code.placeholder='JavaScript that renders into a root element';code.maxLength=20000;code.rows=8;
    type.innerHTML='<option value="code">Small JavaScript widget</option><option value="web">Website widget</option>';
    const field=(label,control,hint)=>{const wrap=mk('label','plugin-field');wrap.append(mk('span','',label),control);if(hint)wrap.append(mk('small','',hint));return wrap;};
    const iconChoices=['apps','focus','checklist','link','coffee','cat','weather','currency','breathing','flower','sparkles','compass'];
    iconKey.innerHTML=iconChoices.filter(key=>C.icons.stroke[key]).map(key=>`<option value="${key}">${key.charAt(0).toUpperCase()+key.slice(1)}</option>`).join('');
    const refreshIconPreview=()=>{iconPreview.innerHTML=pluginIconMarkup({icon:customIcon,iconKey:iconKey.value});};
    iconUpload.type='button';
    iconUpload.onclick=async()=>{try{const picked=await nib.pickLogo();if(!picked)return;if(picked.length>300000||!/^data:image\/(?:png|jpeg|webp|x-icon|svg\+xml);base64,[a-z0-9+/]+={0,2}$/i.test(picked)){status.textContent='Choose a supported image under 300 KB.';return;}customIcon=picked;refreshIconPreview();status.textContent='Custom plugin icon selected.';}catch(error){status.textContent='Could not select the plugin icon: '+error.message;}};
    iconKey.onchange=refreshIconPreview;
    iconControls.append(iconPreview,iconKey,iconUpload);refreshIconPreview();
    type.onchange=()=>{url.hidden=type.value!=='web';code.hidden=type.value!=='code';};type.onchange();
    submit.onclick=()=>{const n=name.value.trim(),description=desc.value.trim(),iconData={iconKey:iconKey.value,...(customIcon?{icon:customIcon}:{})};if(!n||n.length>32){status.textContent='Enter a name of up to 32 characters.';name.focus();return;}if(type.value==='web'){let parsed;try{parsed=new URL(url.value.trim())}catch{}if(!parsed||parsed.protocol!=='https:'||!parsed.hostname||parsed.username||parsed.password){status.textContent='Enter a valid HTTPS address without embedded credentials.';url.focus();return;}add({id:idFor('web'),name:n,desc:description||'Website widget',url:parsed.href,...iconData});}else{if(!code.value.trim()||code.value.length>20000){status.textContent='Add JavaScript code (up to 20,000 characters).';code.focus();return;}add({id:idFor('code'),name:n,desc:description||'Code plugin',code:code.value,...iconData});}name.value=desc.value=url.value=code.value='';customIcon='';refreshIconPreview();details.open=false;};
    form.append(field('Plugin name',name),field('Plugin type',type),field('Plugin icon',iconControls,'Choose a built-in icon or upload PNG, JPG, WEBP, ICO, or SVG under 300 KB.'),field('Website address',url,'Only HTTPS links are accepted.'),field('Widget code',code,'Runs in a restricted sandbox. Up to 20,000 characters.'),field('Description',desc),submit);details.append(summary,form);
    drawInstalled();
    drawMarketplace();
    drawOnlineMarketplace();
    loadOnlineMarketplace();
    return [...head('Plugins','Add a useful tool to your Island.'),mk('p','plugin-safety','Nib-curated plugins come from the official Nib repository. Marketplace code runs in a restricted sandbox without network access.'),mk('h3','','Your plugins'),installed,mk('h3','','Recommended'),marketplace,mk('h3','','Nib online marketplace'),marketplaceBar,onlineMarketplace,status,details];
  },
  apps() {
    const g = mk('div', 'cards');
    const sorted = [...C.widgets].sort((a,b) => { const x=(S.widgetOrder||[]).indexOf(a.id), y=(S.widgetOrder||[]).indexOf(b.id); return (x<0?999:x)-(y<0?999:y); });
    for (const w of sorted) {
      const c = mk('div', 'ac', `<div class="h"><span class="draghandle" title="Drag to rearrange">⠿</span><div class="ic">${ico(w.id === 'screen' ? 'screen' : w.ik, 20)}</div><div><b>${esc(w.name)}</b><span class="st"></span></div></div><p>${esc(w.desc)}</p>`);
      const st = c.querySelector('.st'), paint = () => { const o = S.widgets.includes(w.id); st.textContent = o ? 'In your island' : 'Off'; st.className = 'st' + (o ? '' : ' off'); };
      c.querySelector('.h').appendChild(tog(() => S.widgets.includes(w.id), v => { S.widgets = v ? [...S.widgets, w.id] : S.widgets.filter(x => x !== w.id); paint(); })); paint(); c.dataset.widget = w.id; c.draggable = false;
      const controls = mk('div','appmove'); controls.style.cssText='display:flex;gap:4px;margin-top:10px;justify-content:flex-end';
      const move = (delta) => {const cards=[...g.querySelectorAll('.ac')];const i=cards.indexOf(c);const j=i+delta;if(j<0||j>=cards.length)return;if(delta<0)g.insertBefore(c,cards[j]);else g.insertBefore(cards[j],c);saveOrder();};
      const up=mk('button','btn mini','↑'),down=mk('button','btn mini','↓');up.title='Move up';down.title='Move down';up.onclick=()=>move(-1);down.onclick=()=>move(1);controls.append(up,down);c.appendChild(controls);g.appendChild(c);
    }
    const saveOrder=()=>{S.widgetOrder=[...g.querySelectorAll('.ac')].map(c=>c.dataset.widget);queue();};
    let dragged=null;
    g.addEventListener('mousedown',e=>{const h=e.target.closest('.draghandle');if(h){h.closest('.ac').draggable=true;}});
    g.addEventListener('dragstart',e=>{const c=e.target.closest('.ac');if(!c||!c.draggable){e.preventDefault();return;}dragged=c;c.classList.add('dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',c.dataset.widget);});
    g.addEventListener('dragover',e=>{if(!dragged)return;e.preventDefault();const c=e.target.closest('.ac');if(!c||c===dragged)return;c.classList.add('drop-target');});
    g.addEventListener('dragleave',e=>{const c=e.target.closest('.ac');if(c)c.classList.remove('drop-target');});
    g.addEventListener('drop',e=>{if(!dragged)return;e.preventDefault();const target=e.target.closest('.ac');if(target&&target!==dragged){const cards=[...g.children];const from=cards.indexOf(dragged),to=cards.indexOf(target);g.insertBefore(dragged,to>from?target.nextSibling:target);saveOrder();} });
    g.addEventListener('dragend',()=>{g.querySelectorAll('.ac').forEach(c=>{c.draggable=false;c.classList.remove('dragging','drop-target')});dragged=null;});
    return [...head('Apps', 'Drag using ⠿ or use ↑ ↓ to reorder. Changes save automatically.'), g];
  },
  weather() {
    const control = mk('div');
    const button = mk('button', 'btn', S.weather?.enabled ? 'Live weather on' : 'Enable live weather');
    const status = mk('span', 'hint');
    const seasonalControl = mk('div');
    const seasonalButton = mk('button', 'btn');
    const seasonalStatus = mk('span', 'hint');
    const effectGrid = mk('div');
    const effectChoices = [
      ['snowfall', '❄ Snowfall', 'Add falling snow whenever you like.'],
      ['snowbanks', '☃ Snow banks', 'Pile soft snow along the island edges.'],
      ['icicles', '🧊 Glacier edges', 'Add icy ledges and hanging icicles.'],
      ['blossoms', '🌸 Cherry blossoms', 'Let pink petals drift across the island.'],
      ['leaves', '🍂 Falling leaves', 'Add warm autumn leaves, whatever the season.'],
      ['summerGlow', '☀ Summer glow', 'Keep a soft golden sunbeam on the island.'],
      ['rain', '🌧 Rain', 'Add a gentle shower over the island.'],
      ['thunderstorm', '⛈ Thunderstorm', 'Bring dramatic rain and occasional lightning.'],
      ['fog', '🌫 Fog', 'Wrap the island in a drifting mist.'],
      ['aurora', '🌌 Aurora', 'Paint a slow-moving northern-light glow.']
    ];
    const effectButtons = new Map();
    const paint = () => {
      button.textContent = S.weather?.enabled ? 'Live weather on' : 'Enable live weather';
      button.classList.toggle('on', !!S.weather?.enabled);
      status.textContent = S.weather?.last
        ? `${S.weather.last.temperature}°C · ${S.weather.last.description} · wind ${S.weather.last.windSpeed} km/h · AQI ${S.weather.last.airQuality?.usAqi ?? '—'}`
        : S.weather?.enabled ? 'Waiting for location and current conditions…' : 'Off';
    };
    const paintEffects = () => {
      const selected = new Set(Array.isArray(S.weather?.islandEffects) ? S.weather.islandEffects : []);
      for (const [id, effectButton] of effectButtons) {
        const enabled = selected.has(id);
        effectButton.classList.toggle('on', enabled);
        effectButton.setAttribute('aria-pressed', String(enabled));
      }
    };
    const paintSeasonal = () => {
      const enabled = S.weather?.seasonalEffects !== false;
      const season = S.weather?.last?.season;
      seasonalButton.textContent = `Seasonal effects ${enabled ? 'on' : 'off'}`;
      seasonalButton.classList.toggle('on', enabled);
      seasonalButton.setAttribute('aria-pressed', String(enabled));
      seasonalStatus.textContent = season
        ? `Live season near you: ${season[0].toUpperCase() + season.slice(1)}${S.weather.last.mode === 'snow' ? ' · snow detected' : ''}.`
        : S.weather?.enabled ? 'Waiting for your first weather update…' : 'Enable live weather to detect your local season.';
    };
    button.onclick = async () => {
      const enabled = !S.weather?.enabled;
      if (enabled && !confirm('Nib will request your location and send its coordinates to Open-Meteo weather and air-quality services. Continue?')) return;
      S.weather = { ...(S.weather || {}), enabled };
      paint();
      try {
        await nib.setSettings({ weather: S.weather });
        queue();
      } catch (error) {
        S.weather.enabled = !enabled;
        paint();
        status.textContent = error.message || 'Could not change the live-weather setting.';
      }
    };
    seasonalButton.onclick = () => {
      S.weather = { ...(S.weather || {}), seasonalEffects: S.weather?.seasonalEffects === false };
      paintSeasonal();
      queue();
    };
    effectGrid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:7px;min-width:min(100%,420px)';
    for (const [id, label, description] of effectChoices) {
      const effectButton = mk('button', 'btn', label);
      effectButton.type = 'button';
      effectButton.title = description;
      effectButton.style.cssText = 'min-height:38px;white-space:normal;text-align:left';
      effectButton.onclick = () => {
        const selected = new Set(Array.isArray(S.weather?.islandEffects) ? S.weather.islandEffects : []);
        if (selected.has(id)) selected.delete(id);
        else selected.add(id);
        S.weather = { ...(S.weather || {}), islandEffects: [...selected] };
        paintEffects();
        queue();
      };
      effectButtons.set(id, effectButton);
      effectGrid.appendChild(effectButton);
    }
    control.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap';
    control.append(button, status);
    seasonalControl.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap';
    seasonalControl.append(seasonalButton, seasonalStatus);
    paintSeasonal();
    paintEffects();
    return [...head('Weather', 'Local conditions, air quality, forecasts, and what appears beside the island eyes.'),
      card([row('Live weather', 'Fetch weather and pollution only after you enable it. Your coordinates are kept in memory, not saved.', control)]),
      row('Seasonal island effects', 'Follow your live season and current rain, snow, fog, or storm conditions. Manual effects below stay independent.', seasonalControl),
      mk('h3', '', 'Choose your island look'),
      mk('p', 'hint', 'These stay on until you switch them off. Mix and match any time, even when live weather has no snow, rain, storms, fog, or aurora.'),
      card([row('Always-on effects', 'Select any combination; click an active button again to remove it.', effectGrid)]),
      mk('h3', '', 'Island weather view'),
      mk('p', 'hint', 'Open Weather from the island home screen or its tab bar for temperature, feels-like, wind and gusts, humidity, rain and snow, pressure, visibility, UV, sunrise and sunset, air-quality indices and pollutants, and hourly / five-day forecasts.')
    ];
  },
  island() {
    const I = S.island;
    return [...head('Island', 'How it looks and what it shows'),
      mk('h3', '', 'Custom profiles'),
      card([row('Save and manage profiles','Save your current widgets, theme and island settings. Load, rename or delete them later.',customProfilesEditor())]),
      card([combinedThemeEditor(),row('Profile','Optimized widget presets for different activities',seg([['normal','Normal'],['gamer','Gamer'],['working','Working'],['streamer','Streamer']],()=>S.profile||'normal',v=>{S.profile=v; const p={gamer:['music','discord','sys','focus','apps'],working:['focus','notes','calendar','files','clip','apps'],streamer:['music','discord','sys','voice','apps']};if(p[v]){S.widgets=[...new Set([...p[v],...S.widgets.filter(id=>!p[v].includes(id))])];S.widgetOrder=[...p[v],...C.widgets.map(w=>w.id).filter(id=>!p[v].includes(id))];} })),row('Friendly greetings','Greet you based on time of day',tog(()=>S.greetings!==false,v=>S.greetings=v))]),
      card([row('Size', 'How big the island is', seg([['compact', 'Compact'], ['normal', 'Normal'], ['large', 'Large']], () => I.size, v => I.size = v)),
        row('Style', 'Attached to the top edge like a laptop notch, or floating just below it', seg([['attached', 'Attached'], ['float', 'Floating']], () => I.style, v => I.style = v)),
        row('See-through', 'How much you see through the island', rng(0, 60, 5, () => I.alpha, v => I.alpha = v, v => v + '%')),
        row('Open', 'Opens when your mouse moves over it, or only when you click it', seg([['hover', 'On hover'], ['click', 'On click']], () => I.open, v => I.open = v)),
        row('Game Mode shortcut', 'Toggle Game Mode while gaming', keyrec(() => S.gameModeShortcut || 'Ctrl+Alt+G', v => S.gameModeShortcut = v, 'Ctrl+Alt+G')),
        row('Open Nib shortcut', 'Bring the island into view immediately', keyrec(() => S.openShortcut, v => S.openShortcut = v, 'Optional')),
        row('Collapse Nib shortcut', 'Hide the expanded island immediately', keyrec(() => S.collapseShortcut, v => S.collapseShortcut = v, 'Optional'))]),
      mk('h3', '', 'System panel metrics'),
      card([row('Visible system information', 'Choose exactly what appears in System', (()=>{const w=mk('div','seg');const available=[['cpu','CPU'],['ram','RAM'],['battery','Battery'],['gpuTemp','GPU temp'],['gpuLoad','GPU usage'],['vram','VRAM'],['gpuPower','Power'],['gpuFan','Fan']];for(const [id,label] of available){const b=mk('button','btn',label);const paint=()=>b.classList.toggle('on',(S.systemMetrics||['cpu','ram','battery','gpuTemp','gpuLoad','vram']).includes(id));b.onclick=()=>{const a=new Set(S.systemMetrics||['cpu','ram','battery','gpuTemp','gpuLoad','vram']);if(a.has(id))a.delete(id);else a.add(id);S.systemMetrics=[...a];paint();queue();};paint();w.appendChild(b)}return w;})())]),
      mk('h3', '', 'Resting island'),
      card([row('Left of the eyes', 'What it shows when nothing is going on', seg(islandSlots(), () => I.left === 'market' && !hasLiveMarketPlugin() ? 'nothing' : I.left || 'nothing', v => I.left = v)),
        row('Eyes', 'In the middle, like a camera', tog(() => I.eyes !== false, v => I.eyes = v)),
        row('Right of the eyes', 'What it shows when nothing is going on', seg(islandSlots(), () => I.right === 'market' && !hasLiveMarketPlugin() ? 'time' : I.right || 'time', v => I.right = v)),
        row('Clock', 'How the time looks, in the island', seg([['auto', 'Automatic'], ['12', '12-hour'], ['24', '24-hour']], () => I.clock, v => I.clock = v)),
      ]),
      mk('h3', '', 'While music plays'),
      card([row('Song on the island', 'Shows the song with its logo and the line being sung', tog(() => I.music !== false, v => I.music = v)),
        row('Lyrics', 'Synced lyrics from lrclib.net (only the song, artist and length are sent)', tog(() => I.lyrics !== false, v => I.lyrics = v))])];
  },
  music() {
    const st = mk('div', 'rt', '<b>Spotify</b><small id="sps">Checking...</small>'), b = mk('button', 'btn', 'Connect'), msg = mk('div', 'hint');
    const paint = on => { $('#sps').textContent = on ? 'Connected for Spotify lyric timing. Playback controls use Windows media sessions.' : 'Optional: sign in for more precise Spotify lyric timing. Playback controls do not need an account.'; b.textContent = on ? 'Disconnect' : 'Connect'; b.onclick = async () => { if (on) { await nib.spotifyDisconnect(); paint(false); return; } await nib.setSettings({ spotifyId: S.spotifyId }); const r = await nib.spotifyConnect(); msg.className = r.ok ? 'ok' : 'err'; msg.textContent = r.ok ? 'Finish signing in in your browser.' : r.error; }; };
    const top = mk('div', 'r'); top.append(st, b);
    const idRow = row('Client ID', 'From your app at developer.spotify.com/dashboard', txt(() => S.spotifyId, v => S.spotifyId = v, 'paste it here', '300px'));
    const how = mk('div', 'hint', 'How: open developer.spotify.com/dashboard, create an app, and add this Redirect URI: <code>http://127.0.0.1:47821/spotify/callback</code>. Paste the app\'s Client ID above, save, then press Connect. No secret is needed.');
    setTimeout(async () => { const on = await nib.spotifyStatus(); paint(on); nib.onSpotify(paint); }, 0);
    return [...head('Media', 'Choose an active Windows media session to control.'),
      card([top, idRow]), how, msg,
      card([row('Lyrics timing', 'Nudge if lines come a bit early or late (+ shows them earlier)', rng(-3, 3, .1, () => +S.lyricOffset || 0, v => S.lyricOffset = v, v => (v > 0 ? '+' : '') + v.toFixed(1) + 's'))]),
      mk('div', 'hint', 'Nib lists active Windows media sessions, including Spotify and supported browsers. Choose a player in the media panel to direct playback and seek controls to that app. Spotify sign-in is optional and only improves lyric timing.')];
  },
  sounds() {
    const o = S.sounds, ev = [['ask', 'Needs you', 'When Claude wants permission or has a question'], ['done', 'Claude is done', 'When a Claude Code task finishes'], ['focus', 'Focus finished', 'When your focus timer ends'], ['event', 'Calendar event', 'When an event starts']];
    return [...head('Sounds', 'Notification sounds and volume'),
      card([row('Sounds', 'Turn all island sounds on or off', tog(() => o.on, v => o.on = v)),
        row('Volume', 'How loud the sounds are', rng(0, 1, .05, () => o.vol, v => o.vol = v, v => Math.round(v * 100) + '%', () => nib.preview({ style: o.done === 'off' ? 'chime' : o.done, vol: o.vol })))]),
      mk('h3', '', 'Sound for each event (click to hear it)'),
      card(ev.map(([k, n, d]) => row(n, d, seg(STYLES, () => o[k], v => o[k] = v, v => v !== 'off' && nib.preview({ style: v, vol: o.vol })))))];
  },
  launcher() {
    const list = mk('div', 'card'), chips = mk('div', 'card'), have = () => new Set([...list.querySelectorAll('.arow')].map(r => r.dataset.id));
    const logo = (a, ik) => a.logo || a.icon ? `<img src="${a.logo || a.icon}">` : ik ? ico(ik, 22) : `<b>${esc((a.name || '?')[0].toUpperCase())}</b>`;
    const commit = () => { const rows = [...list.querySelectorAll('.arow')]; S.apps = rows.map(r => r.dataset.id); S.custom = rows.filter(r => r.dataset.c === '1').map(r => ({ id: r.dataset.id, name: r.querySelector('.n').value.trim(), target: r.querySelector('.t').value.trim(), ...(r.dataset.logo ? { logo: r.dataset.logo } : {}) })).filter(a => a.name && a.target); S.apps = S.apps.filter(id => C.apps.some(a => a.id === id) || S.custom.some(c => c.id === id)); queue(); };
    function addRow(a, custom) {
      const r = mk('div', 'arow'); r.dataset.id = a.id; r.dataset.c = custom ? 1 : 0; r.dataset.logo = a.logo || '';
      r.innerHTML = `<span class="h">&#8942;&#8942;</span><span class="lg">${logo(a, a.ik)}</span>` + (custom ? `<input type="text" class="n" value="${esc(a.name)}" placeholder="Name"><input type="text" class="t" value="${esc(a.target)}" placeholder="Path, link or command"><button class="btn bb">Browse</button><button class="btn bl"></button>` : `<span class="nm">${esc(a.name)}</span>`) + '<button class="btn mini u">&#9650;</button><button class="btn mini d">&#9660;</button><button class="btn mini x">x</button>';
      const lb = r.querySelector('.bl'), lg = r.querySelector('.lg'), paint = () => { lg.innerHTML = logo({ logo: r.dataset.logo, icon: a.icon, name: (r.querySelector('.n') || {}).value || a.name }, a.ik); if (lb) lb.textContent = r.dataset.logo ? 'Remove logo' : 'Add logo (optional)'; };
      paint();
      r.querySelector('.x').onclick = () => { r.remove(); commit(); drawChips(); }; r.querySelector('.u').onclick = () => { r.previousElementSibling && list.insertBefore(r, r.previousElementSibling); commit(); }; r.querySelector('.d').onclick = () => { r.nextElementSibling && list.insertBefore(r.nextElementSibling, r); commit(); };
      if (custom) { r.querySelectorAll('input').forEach(i => i.onchange = () => { paint(); commit(); }); r.querySelector('.bb').onclick = async () => { const p = await nib.pick('file'); if (p) { r.querySelector('.t').value = p; commit(); } }; lb.onclick = async () => { if (r.dataset.logo) r.dataset.logo = ''; else { const d = await nib.pickLogo(); if (d) r.dataset.logo = d; } paint(); commit(); }; }
      list.appendChild(r); return r;
    }
    function drawChips() { chips.innerHTML = ''; const h = have(), c = mk('div', 'chips'); C.apps.filter(a => !h.has(a.id)).forEach(a => { const b = mk('button', 'btn', '+ ' + esc(a.name)); b.onclick = () => { addRow(a, false); commit(); drawChips(); }; c.appendChild(b); }); chips.appendChild(c.children.length ? c : mk('div', 'hint', 'Everything built in is already added.')); }
    for (const id of S.apps) { const b = C.apps.find(a => a.id === id), c = S.custom.find(a => a.id === id); if (b) addRow(b, false); else if (c) addRow(c, true); }
    list.addEventListener('mousedown', e => { const r = e.target.closest('.arow'); if (r) r.draggable = !!e.target.closest('.h'); });
    list.addEventListener('dragstart', e => { dragEl = e.target.closest('.arow'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'x'); });
    list.addEventListener('dragover', e => { e.preventDefault(); const r = e.target.closest('.arow'); if (!dragEl || !r || r === dragEl) return; const b = r.getBoundingClientRect(); list.insertBefore(dragEl, e.clientY < b.top + b.height / 2 ? r : r.nextSibling); });
    list.addEventListener('dragend', () => { if (dragEl) dragEl.draggable = false; dragEl = null; commit(); });
    drawChips();
    const add = mk('button', 'btn', 'Add your own app'); add.onclick = () => { const r = addRow({ id: 'c' + Date.now(), name: '', target: '' }, true); r.querySelector('.n').focus(); };
    return [...head('Launcher', 'The apps in your island. Drag to reorder.'), list, mk('h3', '', 'Add a built-in app'), chips, mk('div', '', ''), add,
      mk('div', 'hint', 'Your own app: a program path, a website, an app link like spotify:, or a command like notepad. A logo is optional. If you skip it, the program\'s own icon is used when it can be found.')];
  },
  discord() {
    const discordSetup = (() => {
      S.discordRpc = S.discordRpc || { clientId: '', redirectUri: '', showAvatarChip: false, avatarCount: 4 };
      const clientId = txt(() => S.discordRpc.clientId, value => S.discordRpc.clientId = value, 'Discord application Client ID', '260px');
      const redirectUri = txt(() => S.discordRpc.redirectUri, value => S.discordRpc.redirectUri = value, 'Registered redirect URI', '260px');
      const avatarChipToggle = tog(() => S.discordRpc.showAvatarChip === true, value => { S.discordRpc.showAvatarChip = value; });
      const avatarCount = rng(1, 8, 1, () => S.discordRpc.avatarCount || 4, value => { S.discordRpc.avatarCount = value; }, value => `${value} photos`);
      const message = mk('div', 'hint', 'Not connected to Discord.');
      const connect = mk('button', 'btn', 'Connect Discord');
      const disconnect = mk('button', 'btn', 'Disconnect Discord');
      const buttons = mk('div', 'r'); buttons.append(connect, disconnect);
      const paintDiscord = status => {
        message.textContent = status.error || (status.authorized
          ? status.channel ? `Connected to ${status.channel.name} · ${status.users.length} here` : 'Connected. Join a voice channel in Discord to see activity.'
          : status.connecting ? 'Connecting to Discord…' : status.connected ? 'Discord is open. Authorize Nib to continue.' : 'Not connected to Discord.');
        connect.disabled = !!status.connecting || !!status.authorized;
        connect.textContent = status.connecting ? 'Waiting for Discord…' : status.authorized ? 'Connected to Discord' : 'Connect Discord';
        disconnect.disabled = !!status.connecting;
        disconnect.hidden = !status.authorized;
        clientId.disabled = !!status.connecting || !!status.authorized;
        redirectUri.disabled = !!status.connecting || !!status.authorized;
      };
      connect.onclick = async () => {
        S.discordRpc = { ...S.discordRpc, clientId: clientId.value.trim(), redirectUri: redirectUri.value.trim() };
        clearTimeout(saveT);
        connect.disabled = true;
        message.textContent = 'Opening Discord authorization…';
        try {
          await nib.setSettings(S);
          const result = await nib.discordConnect();
          paintDiscord(result.status || await nib.discordStatus());
          if (!result.ok) message.textContent = result.error || 'Discord connection failed.';
        } catch (error) {
          message.textContent = error.message || 'Discord connection failed.';
        } finally {
          try { paintDiscord(await nib.discordStatus()); }
          catch { connect.disabled = false; }
        }
      };
      disconnect.onclick = async () => {
        disconnect.disabled = true;
        try { paintDiscord(await nib.discordDisconnect()); }
        catch (error) { message.textContent = error.message || 'Discord connection could not be removed.'; }
        finally { disconnect.disabled = false; }
      };
      discordUnsubscribe = nib.onDiscord(paintDiscord);
      nib.discordStatus().then(paintDiscord).catch(error => { message.textContent = error.message; });
      return [
        row('Application Client ID', 'Copy the Application ID from your app in the Discord Developer Portal.', clientId),
        row('Redirect URI', 'Enter the exact redirect URI registered in your Discord app’s OAuth2 settings.', redirectUri),
        row('Show voice avatars in the notch', 'Show profile pictures only while connected to a voice channel.', avatarChipToggle),
        row('Participant photos', 'Maximum number of profile pictures to show in the notch.', avatarCount),
        buttons,
        message,
        mk('div', 'hint', 'Setup: create an app in the Discord Developer Portal, copy its Application ID, register a redirect URI in OAuth2 settings, and add your Discord account to the app’s approved testers. Enter the ID and exact URI above, keep the Discord desktop app open on this PC, then choose Connect Discord and approve Nib. No bot or hosting is needed.'),
        mk('div', 'hint', 'Disconnecting here clears Nib’s saved authorization but does not revoke app access; revoke it separately in Discord’s Authorized Apps. Discord may restore voice settings when Nib disconnects.')
      ];
    })();
    return [...head('Discord', 'Voice activity and mic controls'), card(discordSetup)];
  },
  connect() {
    const cl = mk('div', 'rt', '<b>Claude Code</b><small id="cls">Checking...</small>'), cb = mk('button', 'btn', '...'), top = mk('div', 'r'); top.append(cl, cb);
    const paint = s => { $('#cls').textContent = s.connected ? 'Connected. The eyes show what Claude is doing.' : 'Not connected'; cb.textContent = s.connected ? 'Disconnect' : 'Connect'; cb.onclick = async () => paint(await nib.claudeSet({ connect: !s.connected })); };
    setTimeout(async () => paint(await nib.claude()), 0);
    return [...head('Connections', 'Calendar and Claude Code'),
      appleCalendarPanel(), googleCalendarPanel(),
      mk('h3', '', 'Claude Code'), card([top])];
  },
  general() {
    return [...head('General', 'Names and files'),
      card([row('Companion name', 'What your island buddy is called', txt(() => S.name, v => S.name = v || 'Nib', 'Nib', '200px')), row('Your name', 'Used in greetings', txt(() => S.you, v => S.you = v, '', '200px'))]),
      mk('h3', '', 'File drop zones'),
      (() => { const z = mk('div'); const c = mk('div', 'card'); const base = row('Sort by type folder', 'Where "Sort by type" puts files (default: Documents\\Sorted)', null); const bi = txt(() => S.sortBase, v => S.sortBase = v, 'Documents\\Sorted', '260px'); bi.readOnly = true; const bb = mk('button', 'btn', 'Choose'); bb.onclick = async () => { const p = await nib.pick('folder'); if (p) { S.sortBase = p; bi.value = p; queue(); } }; base.append(bi, bb); c.appendChild(base);
        const draw = () => { c.querySelectorAll('.zr').forEach(x => x.remove()); (S.zones || []).forEach((zn, i) => { const r = mk('div', 'r zr'); const n = txt(() => zn.name, v => zn.name = v, 'Zone name', '160px'); const p = txt(() => zn.path, () => {}, '', '260px'); p.readOnly = true; const x = mk('button', 'btn', 'Remove'); x.onclick = () => { S.zones.splice(i, 1); queue(); draw(); }; r.append(n, p, x); c.appendChild(r); }); };
        draw(); const add = mk('button', 'btn', 'Add drop zone'); add.onclick = async () => { const p = await nib.pick('folder'); if (!p) return; S.zones = [...(S.zones || []), { name: p.split(/[\\/]/).filter(Boolean).pop() || 'Zone', path: p }]; queue(); draw(); }; z.append(c, mk('div'), add, mk('div', 'hint', 'Drag files onto the island and drop them on a zone. Nothing is overwritten, and Undo is in the Files tab.')); return z; })()];
  }
};
nib.onSettings(settings => {
  if (!S) return;
  S = { ...S, ...settings, marketDashboard: settings.marketDashboard || S.marketDashboard };
  applyDashboardTheme();
  if (page === 'dashboard' && !hasLiveMarketPlugin()) page = 'plugins';
  if (page === 'dashboard') { pageScroll[page] = $('#main').scrollTop; show(); }
  else if (page === 'island') { pageScroll[page] = $('#main').scrollTop; show(); }
  else nav();
});
nib.onMarketUpdate(latest => {
  if (!S) return;
  S.marketDashboard = { ...S.marketDashboard, latest };
  if (page === 'dashboard') updateMarketPriceLabels();
});
nib.getSettings().then(r => { S = r.settings; C = r.catalog; S.island = S.island || {}; S.sounds = S.sounds || {}; S.discordRpc = S.discordRpc || { clientId: '', redirectUri: '', showAvatarChip: false, avatarCount: 4 }; show(); });
