/* Home page: live offline demo, engine routing demo, screenshots, downloads. */
(() => {
'use strict';
const { $, $$, t, lang, toast, copy } = window.LF;

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const attrs = (node, map) => { for (const [k, v] of Object.entries(map)) node.setAttribute(k, v); return node; };
const icon = (name) => {
  const box = document.createElement('template');
  box.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  return box.content.firstChild;
};
const iconButton = (name, label, onclick) =>
  attrs(el('button', { type: 'button', className: 'icon-btn', title: label, onclick }, icon(name)), { 'aria-label': label });

/* ---------- tabs (one tab stop, arrow keys move) ---------- */
function tabs(list, onSelect) {
  const items = $$('[role="tab"]', list);
  const select = (tab, focus) => {
    for (const item of items) {
      const on = item === tab;
      item.setAttribute('aria-selected', String(on));
      item.tabIndex = on ? 0 : -1;
      document.getElementById(item.getAttribute('aria-controls')).hidden = !on;
    }
    if (focus) tab.focus();
    onSelect?.(tab);
  };
  list.addEventListener('click', (e) => { const tab = e.target.closest('[role="tab"]'); if (tab) select(tab); });
  list.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    let next = step && items[(items.indexOf(document.activeElement) + step + items.length) % items.length];
    if (e.key === 'Home') next = items[0];
    if (e.key === 'End') next = items.at(-1);
    if (next) { e.preventDefault(); select(next, true); }
  });
}

/* ---------- read aloud ---------- */
const synth = window.speechSynthesis;
let playing = null;
synth?.getVoices(); // the first call only starts loading them in some browsers
const stopSpeaking = () => { synth?.cancel(); if (playing) delete playing.dataset.playing; playing = null; };

function speak(text, code, button) {
  if (!synth) { toast(t('这个浏览器不支持朗读', 'This browser cannot read aloud')); return; }
  const wasPlaying = playing === button;
  stopSpeaking();
  if (wasPlaying) return;
  const tag = (v) => v.lang.replace('_', '-').toLowerCase();
  const voices = synth.getVoices();
  const matches = voices.filter((v) => tag(v).startsWith(code.toLowerCase()))
    .concat(voices.filter((v) => tag(v).split('-')[0] === code.split('-')[0].toLowerCase()));
  if (voices.length && !matches.length) {
    toast(t('你的设备没有安装这种语言的语音', 'Your device has no voice for this language'));
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = code;
  const voice = matches.find((v) => v.localService) || matches[0];
  if (voice) utterance.voice = voice;
  utterance.onend = utterance.onerror = () => { if (playing === button) stopSpeaking(); };
  playing = button;
  button.dataset.playing = 'true';
  synth.speak(utterance);
}

/* ---------- data files, same format as the app's own ---------- */
async function loadRows(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return (await res.text()).split(/\r?\n/).filter((line) => line && !line.startsWith('# ')).map((line) => line.split('\t'));
}
const loadError = (retry) => el('p', { className: 'empty' }, t('内容没有加载成功。', 'This content did not load. '),
  el('button', { type: 'button', className: 'link-btn', onclick: retry }, t('重试', 'Try again')));
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/* ---------- phrasebook ---------- */
const LANG_NAMES = {
  en: ['英语', 'English'], 'zh-CN': ['简体中文', 'Chinese (Simplified)'], 'zh-TW': ['繁体中文', 'Chinese (Traditional)'],
  ja: ['日语', 'Japanese'], ko: ['韩语', 'Korean'], fr: ['法语', 'French'], de: ['德语', 'German'], es: ['西班牙语', 'Spanish'],
  it: ['意大利语', 'Italian'], pt: ['葡萄牙语', 'Portuguese'], ru: ['俄语', 'Russian'], ar: ['阿拉伯语', 'Arabic'],
  th: ['泰语', 'Thai'], vi: ['越南语', 'Vietnamese'],
};
const book = { categories: [], phrases: [], category: '', query: '', id: 'hello' };
const phraseText = (p) => p.texts[lang() === 'en' ? 'en' : 'zh-CN'];

async function loadPhrases() {
  const list = $('#phrase-list');
  list.replaceChildren();
  try {
    let codes = [];
    for (const row of await loadRows('data/phrasebook.tsv')) {
      if (row[0] === '@category') book.categories.push({ id: row[1], icon: row[2], zh: row[3], en: row[5] });
      else if (row[0] === '#langs') codes = row.slice(1);
      else if (row.length > codes.length) {
        const texts = Object.fromEntries(codes.map((code, i) => [code, row[i + 2]]));
        book.phrases.push({ category: row[0], id: row[1], texts, haystack: fold(Object.values(texts).join('\n')) });
      }
    }
    renderPhrases();
  } catch (error) {
    console.error(error);
    book.categories = []; book.phrases = [];
    list.append(el('li', { role: 'presentation' }, loadError(loadPhrases)));
  }
}

const visiblePhrases = () => {
  const q = fold(book.query.trim());
  return book.phrases.filter((p) => (!book.category || p.category === book.category) && (!q || p.haystack.includes(q)));
};

function renderPhrases() {
  if (!book.phrases.length) return;
  $('#phrase-cats').replaceChildren(...[{ id: '', zh: '全部', en: 'All' }, ...book.categories].map((c) =>
    attrs(el('button', {
      type: 'button', className: 'chip',
      onclick: (e) => {
        const byKeyboard = e.detail === 0;
        book.category = c.id;
        renderPhrases();
        if (byKeyboard) $('#phrase-cats [aria-pressed="true"]').focus();
      },
    }, (c.icon ? c.icon + ' ' : '') + (lang() === 'en' ? c.en : c.zh)), { 'aria-pressed': String(c.id === book.category) })));

  const items = visiblePhrases();
  // Keep the right-hand side in step with what the filter shows.
  if (items.length && !items.some((p) => p.id === book.id)) book.id = items[0].id;
  $('#phrase-list').replaceChildren(...(items.length
    ? items.map((p) => { const li = attrs(el('li', { id: 'ph-' + p.id }, phraseText(p)), { role: 'option' }); li.dataset.id = p.id; return li; })
    : [el('li', { className: 'empty', role: 'presentation' }, t('没有匹配的常用语。App 里可以把任意句子交给在线引擎翻译。', 'No matching phrase. In the app, any sentence can go to an online engine.'))]));
  selectPhrase(book.id);
}

function selectPhrase(id, reveal) {
  book.id = id;
  const list = $('#phrase-list');
  let current = null;
  for (const li of $$('[role="option"]', list)) {
    const on = li.dataset.id === id;
    li.setAttribute('aria-selected', String(on));
    if (on) current = li;
  }
  if (current) list.setAttribute('aria-activedescendant', current.id); else list.removeAttribute('aria-activedescendant');
  if (current && reveal) {
    // Scroll the list only; scrollIntoView would move the page as well.
    const a = current.getBoundingClientRect(), b = list.getBoundingClientRect();
    if (a.top < b.top || a.bottom > b.bottom) list.scrollTop += a.top < b.top ? a.top - b.top - 8 : a.bottom - b.bottom + 8;
    if (a.left < b.left || a.right > b.right) list.scrollLeft += a.left < b.left ? a.left - b.left - 18 : a.right - b.right + 18;
  }
  const phrase = book.phrases.find((p) => p.id === id);
  if (!phrase) return;
  stopSpeaking();
  $('#phrase-src').textContent = phraseText(phrase);
  $('#phrase-langs').replaceChildren(...Object.entries(phrase.texts).map(([code, text]) => {
    const name = LANG_NAMES[code]?.[lang() === 'en' ? 1 : 0] || code;
    const p = attrs(el('p', {}, text), { lang: code, dir: code === 'ar' ? 'rtl' : 'ltr' });
    const say = iconButton('speaker', t(`朗读${name}`, `Listen in ${name}`), () => speak(text, code, say));
    return el('li', {}, el('div', {}, el('small', {}, name), p), say,
      iconButton('copy', t(`复制${name}`, `Copy ${name}`), () => copy(text)));
  }));
}

$('#phrase-list').addEventListener('click', (e) => { const li = e.target.closest('[role="option"]'); if (li) selectPhrase(li.dataset.id); });
$('#phrase-list').addEventListener('keydown', (e) => {
  const items = visiblePhrases();
  const at = items.findIndex((p) => p.id === book.id);
  const to = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: items.length - 1 }[e.key];
  if (to === undefined || !items.length) return;
  e.preventDefault();
  selectPhrase(items[Math.max(0, Math.min(items.length - 1, to))].id, true);
});
$('#phrase-q').addEventListener('input', (e) => {
  book.query = e.target.value;
  if (book.query.trim()) book.category = ''; // a search covers every category
  renderPhrases();
});

/* ---------- dictionary ---------- */
const dict = { words: null, query: 'language' };

async function loadDictionary() {
  if (dict.words) return;
  try {
    dict.words = (await loadRows('data/dictionary.tsv')).map(([word, pos, sound, senses, eg, egZh]) => ({
      word, pos, sound: sound === '—' ? '' : sound, senses, eg, egZh, key: fold(word),
      zh: senses.replace(/（[^）]*）/g, '').split(/[；，]/).map((s) => s.trim()),
    }));
    renderDictionary();
  } catch (error) {
    console.error(error);
    $('#dict-out').replaceChildren(loadError(loadDictionary));
  }
}

function distance(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}

function lookUp(query) {
  const q = fold(query.trim());
  const ranked = (score) => dict.words.map((w) => [score(w), w]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).map(([, w]) => w);
  if (/[\u3400-\u9fff]/.test(q)) {
    return { hits: ranked((w) => (w.zh.includes(q) ? 3 : w.zh.some((s) => s.startsWith(q)) ? 2 : w.zh.some((s) => s.includes(q)) ? 1 : 0)).slice(0, 6) };
  }
  const forms = [q, ...(q.length > 3 ? [q.replace(/ies$/, 'y'), q.replace(/(es|ed|ing)$/, ''), q.replace(/(ed|ing)$/, 'e'), q.replace(/[sd]$/, '')] : [])];
  const hits = ranked((w) => (w.key === q ? 3 : forms.includes(w.key) ? 2 : w.key.startsWith(q) ? 1 : 0)).slice(0, 6);
  if (hits.length || q.length < 3) return { hits };
  const limit = q.length > 5 ? 2 : 1;
  const near = dict.words.map((w) => [distance(q, w.key), w.word]).filter(([d]) => d <= limit).sort((a, b) => a[0] - b[0]).slice(0, 4).map(([, w]) => w);
  return { hits, near };
}

function setQuery(word) { dict.query = word; $('#dict-q').value = word; renderDictionary(); }
const wordChip = (word) => el('button', { type: 'button', className: 'chip', onclick: () => setQuery(word) }, word);

function renderDictionary() {
  $('#dict-tips').replaceChildren(el('span', {}, t('试试', 'Try')), ...['translate', 'coffee', 'future', '人工智能', '谢谢'].map(wordChip));
  const out = $('#dict-out');
  if (!dict.words) return;
  if (!dict.query.trim()) {
    out.replaceChildren(el('p', { className: 'empty' }, t('输入一个词，结果会显示在这里。', 'Type a word and the result appears here.')));
    return;
  }
  const { hits, near } = lookUp(dict.query);
  if (hits.length) {
    out.replaceChildren(el('ul', { className: 'entries' }, ...hits.map((w) => {
      const say = iconButton('speaker', t(`朗读 ${w.word}`, `Listen to ${w.word}`), () => speak(w.word, 'en', say));
      return el('li', {},
        el('div', { className: 'entry-head' }, attrs(el('b', {}, w.word), { lang: 'en' }), el('span', {}, w.sound), say),
        el('p', {}, el('span', { className: 'pos' }, w.pos), w.senses),
        el('p', { className: 'eg' }, w.eg, el('br'), w.egZh));
    })));
  } else if (near?.length) {
    out.replaceChildren(el('p', { className: 'empty' }, t('没有这个词，你可能想查：', 'Not found. Did you mean:')), el('div', { className: 'chips' }, ...near.map(wordChip)));
  } else {
    out.replaceChildren(el('p', { className: 'empty' }, t('离线词典没有收录这个词。App 联网时会用在线引擎继续查。', 'Not in the offline dictionary. When connected, the app can look it up online.')));
  }
}
$('#dict-q').value = dict.query;
$('#dict-q').addEventListener('input', (e) => { dict.query = e.target.value; renderDictionary(); });
tabs($('#try .tabs'), (tab) => { stopSpeaking(); if (tab.id === 'tab-dict') loadDictionary(); });

/* ---------- engine routing demo ---------- */
const engines = [
  { name: 'Google', free: true, up: false },
  { name: 'MyMemory', free: true, up: true },
  { name: 'LibreTranslate', free: true, up: true },
  { name: 'DeepL', free: false, up: false },
  { name: 'OpenAI', label: ['大模型（OpenAI 兼容）', 'LLM (OpenAI-compatible)'], free: false, up: false },
  { name: 'Baidu', label: ['百度翻译', 'Baidu Translate'], free: false, up: false },
];
const engineName = (e) => (e.label ? e.label[lang() === 'en' ? 1 : 0] : e.name);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const engineRows = new Map();
let routeTimers = [];

function buildEngines() {
  for (const e of engines) {
    const name = engineName(e);
    const move = (dir) => attrs(el('button', { type: 'button', onclick: () => moveEngine(e, dir) }, icon(dir < 0 ? 'up' : 'down')),
      { 'aria-label': dir < 0 ? t(`上移 ${name}`, `Move ${name} up`) : t(`下移 ${name}`, `Move ${name} down`) });
    const row = {
      up: move(-1), down: move(1), status: el('small'),
      toggle: attrs(el('button', { type: 'button', className: 'switch', onclick: () => { e.up = !e.up; runRoute(true); } }), { role: 'switch', 'aria-label': t(`${name} 可用`, `${name} available`) }),
    };
    row.li = el('li', {}, el('div', { className: 'move' }, row.up, row.down),
      el('div', { className: 'engine-name' }, el('b', {}, name),
        el('span', { className: e.free ? 'tag' : 'tag key' }, e.free ? t('免费', 'Free') : t('需要密钥', 'Key required')), row.status),
      row.toggle);
    engineRows.set(e, row);
  }
  $('#engine-list').replaceChildren(...engines.map((e) => engineRows.get(e).li));
}

function moveEngine(e, dir) {
  const from = engines.indexOf(e);
  const to = from + dir;
  if (to < 0 || to >= engines.length) return;
  const { li, up, down } = engineRows.get(e);
  const other = engineRows.get(engines[to]).li;
  const before = [li, other].map((n) => n.getBoundingClientRect().top);
  engines.splice(to, 0, ...engines.splice(from, 1));
  // Move the neighbour, not the pressed row, so keyboard focus is not lost.
  if (dir < 0) li.after(other); else li.before(other);
  if (!calm.matches) [li, other].forEach((n, i) => n.animate([{ translate: `0 ${before[i] - n.getBoundingClientRect().top}px` }, { translate: '0 0' }], { duration: 200, easing: 'ease-out' }));
  runRoute(true);
  const button = dir < 0 ? up : down;
  if (button.disabled) (dir < 0 ? down : up).focus();
}

function runRoute(animate) {
  routeTimers.forEach(clearTimeout);
  routeTimers = [];
  const hit = engines.findIndex((e) => e.up);
  const offline = $('#engine-offline');
  const by = $('#engine-by');
  const steps = [];
  engines.forEach((e, i) => {
    const row = engineRows.get(e);
    row.up.disabled = i === 0;
    row.down.disabled = i === engines.length - 1;
    row.toggle.setAttribute('aria-checked', String(e.up));
    const tried = hit < 0 || i <= hit;
    const show = (state, text) => { row.li.dataset.state = state; row.status.textContent = text; };
    if (!tried) show('idle', t('不用再试', 'Not needed'));
    else {
      if (animate) show('wait', t('等待中…', 'Waiting…'));
      steps.push(() => (i === hit ? show('hit', t('返回译文', 'Answered')) : show('fail', t('不可用，换下一个', 'Unavailable, moving on'))));
    }
  });
  offline.dataset.state = 'idle';
  offline.textContent = t('全部不可用时，还有离线词典和常用语', 'If all of them fail, the offline dictionary and phrasebook remain');
  steps.push(() => {
    if (hit >= 0) { by.textContent = t(`由 ${engineName(engines[hit])} 返回`, `Answered by ${engineName(engines[hit])}`); return; }
    offline.dataset.state = 'hit';
    offline.textContent = t('在离线常用语里找到了这句', 'Found in the offline phrasebook');
    by.textContent = t('由离线常用语返回', 'Answered by the offline phrasebook');
  });
  if (!animate || calm.matches) { steps.forEach((step) => step()); return; }
  by.textContent = t('翻译中…', 'Translating…');
  routeTimers = steps.map((step, i) => setTimeout(step, 180 * (i + 1)));
}

/* ---------- screenshots ---------- */
const describeShot = () => { $('#shot-text').textContent = $$('.screen-tabs [aria-selected="true"] .d > span').find((s) => s.classList.contains(lang())).textContent; };
tabs($('.screen-tabs'), describeShot);
$('#screens').addEventListener('click', (e) => {
  const button = e.target.closest('[data-zoom]');
  if (!button) return;
  const img = $('#zoom-img');
  img.src = button.dataset.zoom;
  img.alt = $('img', button).alt.replace(/(，点击放大|, click to enlarge)$/, '');
  img.className = button.closest('.shot').classList.contains('tall') ? 'tall' : 'wide';
  $('#zoom').showModal();
});

/* ---------- dialogs ---------- */
for (const dialog of $$('dialog')) {
  dialog.addEventListener('click', (e) => {
    const outside = e.target === dialog || e.target.classList.contains('zoom-scroll') || e.target.id === 'zoom-img';
    if (outside || e.target.closest('[data-close]')) dialog.close();
  });
}

/* ---------- downloads ---------- */
const ua = navigator.userAgent;
const isWeChat = /MicroMessenger/i.test(ua);
// iPadOS reports itself as a Mac; the touch screen gives it away.
const device = /Android/i.test(ua) ? 'android'
  : /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios'
  : /Macintosh/.test(ua) ? 'macos' : 'other';
let intelMac = false;
let published = null;

function adaptToDevice() {
  const buttons = { android: $('#cta [data-dl="android"]'), macos: $('#cta [data-dl="macos"]'), try: $('#cta-try') };
  const best = device === 'ios' ? 'try' : device === 'macos' && !intelMac ? 'macos' : 'android';
  buttons.try.hidden = best !== 'try';
  for (const [key, node] of Object.entries(buttons)) node.classList.toggle('primary', key === best);
  $('#cta').prepend(buttons[best]);
  $('#build-android').classList.toggle('yours', device === 'android');
  $('#build-macos').classList.toggle('yours', device === 'macos' && !intelMac);
  const note = {
    android: ['Android 7.0 及以上。', 'Android 7.0 or later.'],
    macos: intelMac
      ? ['你的 Mac 是 Intel 芯片，目前的版本只支持 Apple 芯片。', 'Your Mac has an Intel chip. The current build needs Apple silicon.']
      : ['需要 Apple 芯片的 Mac。首次打开要多两步，下载时会告诉你怎么做。', 'Needs a Mac with Apple silicon. The first launch takes two extra steps, shown when you download.'],
    ios: ['iOS 版即将上架 App Store。', 'The iOS app is coming to the App Store.'],
    other: ['Android 7.0 及以上，或 Apple 芯片的 Mac。目前没有 Windows 版。', 'Android 7.0 or later, or a Mac with Apple silicon. There is no Windows version.'],
  }[device];
  const version = published?.version || $('[data-rel="version"]').textContent;
  $('#cta-note').textContent = `${t('版本', 'Version')} ${version}${t('，', '. ')}${t(...note)}`;
}

document.addEventListener('click', (e) => {
  const link = e.target.closest('[data-dl]');
  if (!link) return;
  if (isWeChat) { e.preventDefault(); $('#wechat').showModal(); return; }
  // The download starts by itself. This is when people need the install steps.
  const target = link.dataset.dl;
  $('#install-title').textContent = target === 'android' ? t('Android 版开始下载了', 'Your Android download has started') : t('macOS 版开始下载了', 'Your macOS download has started');
  $('#install-body').replaceChildren(...$(`#steps-${target}`).cloneNode(true).childNodes);
  $('#install-retry').href = link.href;
  $('#install').showModal();
});
$('#wechat-copy').addEventListener('click', () => copy(location.href.split('#')[0] + '#download'));
$$('[data-copy-sha]').forEach((b) => b.addEventListener('click', () => copy($(`[data-rel="${b.dataset.copySha}-sha"]`).textContent)));

/* The HTML names the version it was written for, with links that keep working.
   If GitHub has something newer, switch the page over to it. */
async function checkRelease() {
  const written = $('[data-rel="version"]').textContent;
  try {
    const cached = JSON.parse(sessionStorage.getItem('lf-release') || 'null');
    const data = cached || await fetch('https://api.github.com/repos/qinhzy/linguaflow-site/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`GitHub: HTTP ${r.status}`))))
      .then((r) => ({
        version: r.tag_name.replace(/^v/, ''), date: r.published_at.slice(0, 10),
        assets: r.assets.map((a) => ({ name: a.name, size: a.size, digest: a.digest, url: a.browser_download_url })),
      }));
    if (!cached) sessionStorage.setItem('lf-release', JSON.stringify(data));
    if (!isNewer(data.version, written)) return;
    const files = {
      android: data.assets.find((a) => /\.apk$/i.test(a.name)),
      macos: data.assets.find((a) => /mac.*\.(zip|dmg)$/i.test(a.name)),
    };
    // A half-uploaded release would leave a dead button, so wait until both files are there.
    if (!files.android || !files.macos) return;
    published = data;
    $$('[data-rel="version"]').forEach((n) => { n.textContent = data.version; });
    $$('[data-rel="date"]').forEach((n) => { n.textContent = data.date; });
    for (const [key, file] of Object.entries(files)) {
      $$(`[data-dl="${key}"]`).forEach((a) => { a.href = file.url; });
      $(`[data-rel="${key}-size"]`).textContent = `${(file.size / 1e6).toFixed(1)} MB`;
      const sha = $(`[data-rel="${key}-sha"]`);
      if (file.digest) sha.textContent = file.digest.replace(/^sha256:/, ''); else sha.parentElement.hidden = true;
    }
    $('#newer').hidden = false;
    adaptToDevice();
  } catch (error) {
    console.info('Release check skipped:', error.message);
  }
}
function isNewer(a, b) {
  const [x, y] = [a, b].map((v) => v.split('.').map((n) => parseInt(n, 10) || 0));
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

/* ---------- start ---------- */
function renderAll() {
  buildEngines();
  runRoute(false);
  renderPhrases();
  renderDictionary();
  describeShot();
  adaptToDevice();
}
document.addEventListener('lf:lang', () => { stopSpeaking(); renderAll(); });
addEventListener('pagehide', stopSpeaking);
renderAll();
loadPhrases();
checkRelease();
if (device === 'macos') {
  navigator.userAgentData?.getHighEntropyValues?.(['architecture']).then(({ architecture }) => {
    if (architecture === 'x86') { intelMac = true; adaptToDevice(); }
  }).catch(() => {});
}
})();
