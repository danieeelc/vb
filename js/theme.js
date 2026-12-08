/* ViMedic · Tema y marca de JavaScript
   Se carga en el <head> (sin defer) para aplicar el tema guardado antes de
   que se pinte la página y así evitar el parpadeo claro/oscuro. */
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  try {
    var saved = localStorage.getItem('theme');
    if (saved === 'dark' || saved === 'light') root.dataset.theme = saved;
  } catch (e) { /* sin acceso a localStorage: se usa el tema del sistema */ }
})();
