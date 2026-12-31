/* Shared by every page: language switch, theme switch, mobile menu, toast, copy. */
window.LF = (() => {
  'use strict';
  const root = document.documentElement;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* private mode */ } };
  const lang = () => root.dataset.lang;
  const t = (zh, en) => (lang() === 'en' ? en : zh);

  /* Text lives in the HTML as .zh / .en pairs and CSS shows one of them. Attributes and the
     title can't do that, so elements with data-zh / data-en are filled in here:
     data-attr names the attribute to set, no data-attr means the text itself. */
  function applyLang() {
    $$('[data-zh][data-en]').forEach((el) => {
      const value = el.dataset[lang()];
      if (el.dataset.attr) el.setAttribute(el.dataset.attr, value);
      else el.textContent = value;
    });
    $$('[data-set-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.setLang === lang())));
  }

  function setLang(next) {
    root.dataset.lang = next;
    root.lang = next === 'zh' ? 'zh-CN' : 'en';
    save('lf-lang', next);
    // An explicit choice wins over a ?lang= link the visitor arrived with.
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) { url.searchParams.delete('lang'); history.replaceState(null, '', url); }
    applyLang();
    document.dispatchEvent(new CustomEvent('lf:lang'));
  }

  const darkQuery = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => (root.dataset.theme || (darkQuery.matches ? 'dark' : 'light')) === 'dark';
  function toggleTheme() {
    const next = isDark() ? 'light' : 'dark';
    // Choosing what the system already uses goes back to following the system.
    if ((next === 'dark') === darkQuery.matches) {
      delete root.dataset.theme;
      try { localStorage.removeItem('lf-theme'); } catch { /* private mode */ }
    } else {
      root.dataset.theme = next;
      save('lf-theme', next);
    }
  }

  let toastTimer;
  function toast(message) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  async function copy(text) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.cssText = 'position:fixed;opacity:0';
      // A modal dialog makes everything outside it inert, so copy from inside it.
      ($('dialog[open]') || document.body).append(area);
      area.select();
      try { ok = document.execCommand('copy'); } catch { /* reported below */ }
      area.remove();
    }
    toast(ok ? t('已复制', 'Copied') : t('复制失败，请手动选择文字', 'Copy failed. Select the text instead.'));
  }

  applyLang();
  $$('[data-set-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.setLang)));
  $('#theme')?.addEventListener('click', toggleTheme);

  const menu = $('#menu');
  const nav = $('#nav');
  if (menu && nav) {
    const open = (state) => { menu.setAttribute('aria-expanded', String(state)); nav.classList.toggle('open', state); };
    menu.addEventListener('click', () => open(menu.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) open(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('open')) { open(false); menu.focus(); }
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.site-head')) open(false); });
  }

  return { $, $$, t, lang, toast, copy };
})();
