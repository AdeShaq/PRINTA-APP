// Sets the colour theme before the app paints, so there is no light/dark flash.
// Follows the device setting unless the person chose a theme with the toggle.
(function () {
  try {
    var saved = localStorage.getItem('theme');
    var dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.toggle('dark', dark);
  } catch (e) { /* storage blocked: keep light */ }
})();
