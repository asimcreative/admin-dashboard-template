// Runs in <head> before the page paints, so there is no flash of the wrong
// theme. Keep it a classic script (not a module) and keep it tiny.
(function () {
  var root = document.documentElement;
  var pref = 'system';
  try {
    pref = localStorage.getItem('orbit-theme') || 'system';
    if (localStorage.getItem('orbit-sidebar') === 'collapsed') root.setAttribute('data-sidebar', 'collapsed');
  } catch (error) {
    // Storage can be blocked (private mode, strict settings). Fall back to the system theme.
  }
  var dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  root.setAttribute('data-theme-pref', pref);
  root.classList.add('js');
})();
