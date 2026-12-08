/* ViMedic El Salvador · Lógica del catálogo y la cotización

   Contenido
   1. Utilidades y datos
   2. Lista "Mi cotización"
   3. Ventanas (lista y datos de contacto) y envío por WhatsApp
   4. Búsqueda y filtros del catálogo
   5. Cambio de tema claro / oscuro
*/
(() => {
  'use strict';

  /* ---- 1. Utilidades y datos ------------------------------------------- */

  const $ = id => document.getElementById(id);
  const WA = 'https://wa.me/50371652494';
  const MAX_QTY = 999;

  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);

  const SP = {
    gen: 'Medicina general',
    ped: 'Pediatría',
    gin: 'Ginecología y obstetricia',
    den: 'Odontología',
    cir: 'Cirugía y quirófano',
    tra: 'Traumatología y ortopedia',
    enf: 'Enfermería y hospitalización',
    lab: 'Laboratorio clínico',
    ter: 'Terapia respiratoria y anestesia'
  };


  /* ---- 2. Lista "Mi cotización" ---------------------------------------- */

  const lines = [...document.querySelectorAll('#out .ln')];
  const T = {};                                   // clave de línea -> nombre completo
  lines.forEach(l => { T[l.dataset.k] = l.dataset.t; });

  let cart = {};                                  // clave de línea -> cantidad
  try {
    const saved = JSON.parse(localStorage.getItem('cotizacion') || '{}');
    for (const k in saved) if (T[k] && saved[k] > 0) cart[k] = Math.min(MAX_QTY, saved[k] | 0);
  } catch (e) { /* lista guardada inválida: se empieza vacía */ }

  const stepper = (k, n) =>
    `<span class="step">` +
      `<button type="button" class="m" aria-label="Quitar uno: ${esc(T[k])}">−</button>` +
      `<output>${n}</output>` +
      `<button type="button" class="p" aria-label="Agregar uno: ${esc(T[k])}">+</button>` +
    `</span>`;

  const save = () => {
    try { localStorage.setItem('cotizacion', JSON.stringify(cart)); } catch (e) { /* sin almacenamiento */ }
  };

  const selectedKeys = () => lines.map(l => l.dataset.k).filter(k => cart[k]);

  function render() {
    // Cantidad en cada línea del catálogo
    lines.forEach(l => {
      const n = cart[l.dataset.k] || 0;
      l.classList.toggle('on', n > 0);
      l.querySelector('output').textContent = n;
    });

    // Etiqueta "N en lista" en cada desplegable de medidas
    document.querySelectorAll('.dt').forEach(dt => {
      let total = 0;
      dt.querySelectorAll('.ln').forEach(l => { total += cart[l.dataset.k] || 0; });
      const badge = dt.querySelector('.sel');
      badge.hidden = !total;
      badge.textContent = total + ' en lista';
    });

    // Botón flotante y ventana de la lista
    const ks = selectedKeys();
    const units = ks.reduce((sum, k) => sum + cart[k], 0);
    $('cb').hidden = !units;
    $('cc').textContent = units;
    $('dl').innerHTML = ks.map(k => `<li data-k="${k}"><span>${esc(T[k])}</span>${stepper(k, cart[k])}</li>`).join('');
    $('emp').hidden = units > 0;
    $('send').hidden = $('clr').hidden = !units;
  }

  function setQty(k, n) {
    n = Math.max(0, Math.min(MAX_QTY, n));
    if (n) cart[k] = n; else delete cart[k];
    save();
    render();
  }

  // Un solo oyente para todos los botones − y + (catálogo y ventana de lista)
  document.addEventListener('click', e => {
    const b = e.target.closest('.step button');
    if (!b) return;
    const k = b.closest('[data-k]').dataset.k;
    setQty(k, (cart[k] || 0) + (b.classList.contains('p') ? 1 : -1));
  });


  /* ---- 3. Ventanas y envío por WhatsApp -------------------------------- */

  const listDialog = $('cd');
  const dataDialog = $('qd');

  // Cerrar al tocar fuera de la ventana
  const closeOnBackdrop = dlg => dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  $('cb').addEventListener('click', () => listDialog.showModal());
  $('cx').addEventListener('click', () => listDialog.close());
  closeOnBackdrop(listDialog);

  $('clr').addEventListener('click', () => { cart = {}; save(); render(); });

  $('send').addEventListener('click', () => {
    const ks = selectedKeys();
    if (!ks.length) return;
    const units = ks.reduce((sum, k) => sum + cart[k], 0);
    $('qn').textContent = plural(units, 'unidad', 'unidades') + ' en ' + plural(ks.length, 'producto', 'productos');
    listDialog.close();
    dataDialog.showModal();
  });

  $('qx').addEventListener('click', () => dataDialog.close());
  closeOnBackdrop(dataDialog);
  $('qb').addEventListener('click', () => { dataDialog.close(); listDialog.showModal(); });

  $('quoteForm').addEventListener('submit', e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) return;

    const fd = new FormData(form);
    const ks = selectedKeys();
    if (!ks.length) return;

    const msg = [
      'Hola, quiero solicitar una cotización con ViMedic.',
      '',
      '*Datos del cliente*',
      `Nombre: ${fd.get('nombre').trim()}`,
      `Clínica: ${fd.get('clinica').trim()}`,
      `Teléfono / WhatsApp: ${fd.get('telefono').trim()}`,
      '',
      '*Productos solicitados*',
      ...ks.map(k => `• ${cart[k]} × ${T[k]}`)
    ].join('\n');

    window.open(WA + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
    dataDialog.close();
  });


  /* ---- 4. Búsqueda y filtros del catálogo ------------------------------ */

  const STOP = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'para', 'con', 'sin', 'y', 'en', 'un', 'una', 'por', 'al']);

  const items = [...document.querySelectorAll('#out .it')];
  items.forEach(it => {
    it._s = it.dataset.s;                                   // nombre y medidas
    it._y = it.dataset.y;                                   // sinónimos
    it._sp = ' ' + it.dataset.sp + ' ';                     // especialidades
    it._c = +it.closest('.grp').dataset.i;                  // categoría
    it._h = it.querySelector('.hit');                       // pista "Coincide con…"
    it._w = (it._s + ' ' + it._y).split(/[\s,;.]+/).filter(w => w.length > 3);
  });

  // Singular y plural aproximados de lo que escribe la persona
  const forms = t => {
    const f = [t];
    if (t.length > 3) {
      if (t.endsWith('es')) f.push(t.slice(0, -2));
      if (t.endsWith('s')) f.push(t.slice(0, -1));
    }
    return f;
  };

  // Distancia de edición con tope, para tolerar errores de escritura
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let rowMin = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < rowMin) rowMin = cur[j];
      }
      if (rowMin > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }

  // 1 = coincide en nombre/medidas · 2 = por sinónimo · 3 = parecido · 0 = no coincide
  function hit(it, t, fuzzy) {
    const f = forms(t);
    if (f.some(v => it._s.includes(v))) return 1;
    if (f.some(v => it._y.includes(v))) return 2;
    if (fuzzy && t.length >= 4) {
      const max = t.length >= 8 ? 2 : 1;
      for (const w of it._w) for (const v of f) {
        if (v.length >= 4 && lev(v, w.slice(0, v.length + 1), max) <= max) return 3;
      }
    }
    return 0;
  }

  let cat = -1, q = '', sp = '';

  function run(tokens, fuzzy) {
    const per = {};
    let total = 0;
    items.forEach(it => {
      let ok = !sp || it._sp.includes(' ' + sp + ' ');
      const via = [];
      if (ok) {
        for (const t of tokens) {
          const r = hit(it, t, fuzzy);
          if (!r) { ok = false; break; }
          if (r === 2) via.push(t);
        }
      }
      it._ok = ok;
      it._via = ok ? via : [];
      if (ok) { per[it._c] = (per[it._c] || 0) + 1; total++; }
    });
    return { per, total };
  }

  function apply() {
    const tokens = q.split(/\s+/).filter(t => t && !STOP.has(t));
    let r = run(tokens, false);
    let fuzzy = false;
    if (!r.total && tokens.length) { r = run(tokens, true); fuzzy = r.total > 0; }

    let shown = 0;
    document.querySelectorAll('#out .grp').forEach(g => {
      let n = 0;
      g.querySelectorAll('.it').forEach(it => {
        const visible = it._ok && (cat < 0 || it._c === cat);
        it.hidden = !visible;
        if (visible) n++;
        if (it._h) {
          if (visible && it._via.length) {
            it._h.textContent = 'Coincide con «' + it._via.join(' ') + '»';
            it._h.hidden = false;
          } else it._h.hidden = true;
        }
      });
      g.hidden = !n;
      g.querySelector('h3 span').textContent = plural(n, 'producto', 'productos');
      shown += n;
    });

    document.querySelectorAll('#fl button').forEach(b => {
      const k = +b.dataset.k;
      const n = k < 0 ? r.total : (r.per[k] || 0);
      b.querySelector('small').textContent = n;
      b.classList.toggle('zero', n === 0);
    });

    let txt = plural(shown, 'producto', 'productos');
    if (sp) txt += ` recomendados para <b>${esc(SP[sp])}</b> <button type="button" class="lnk" data-clear="1">Ver todos</button>`;
    if (fuzzy) txt += ' · sin coincidencias exactas, mostramos resultados parecidos';
    $('cnt').innerHTML = txt;
    $('none').hidden = shown > 0;
    $('sp').classList.toggle('on', !!sp);
  }

  $('fl').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    cat = +b.dataset.k;
    document.querySelectorAll('#fl button').forEach(x => x.setAttribute('aria-pressed', x === b));
    apply();
  });
  $('q').addEventListener('input', e => { q = norm(e.target.value.trim()); apply(); });
  $('sp').addEventListener('change', e => { sp = e.target.value; apply(); });
  $('cnt').addEventListener('click', e => {
    if (e.target.closest('[data-clear]')) { sp = ''; $('sp').value = ''; apply(); }
  });


  /* ---- 5. Tema claro / oscuro ------------------------------------------ */
  // El tema guardado ya se aplicó en js/theme.js; aquí solo se alterna.

  $('tm').addEventListener('click', () => {
    const root = document.documentElement;
    const dark = root.dataset.theme
      ? root.dataset.theme === 'dark'
      : matchMedia('(prefers-color-scheme:dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) { /* sin almacenamiento */ }
  });

  apply();
  render();
})();
