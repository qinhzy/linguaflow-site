/* Runs before first paint: picks language and theme so the page never flashes the wrong one. */
(function () {
  var root = document.documentElement;
  function saved(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function known(value) { return value === 'zh' || value === 'en' ? value : null; }

  var fromUrl = known((/[?&]lang=(zh|en)\b/.exec(location.search) || [])[1]);
  var fromBrowser = /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
  var lang = fromUrl || known(saved('lf-lang')) || fromBrowser;
  root.setAttribute('data-lang', lang);
  root.lang = lang === 'zh' ? 'zh-CN' : 'en';

  var theme = saved('lf-theme');
  if (theme === 'light' || theme === 'dark') root.setAttribute('data-theme', theme);
  root.classList.add('js');
})();
