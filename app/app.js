/* QShow · Etapa B · interfaz de captura y diagnóstico (datos ficticios) */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CLAVE = 'qshow.etapaB.obra';

  const EJEMPLOS = {
    limpia: {
      titulo: 'Flor de mi corazón', iswc: 'T-034.524.680-1', registro: '03-2026-000000000001-01 (ficticio)', encargo: false,
      autores: [{ nombre: 'Ana Ruiz', rol: 'letra', pct: 60 }, { nombre: 'Beto Lara', rol: 'música', pct: 40 }],
      grabaciones: [{ version: 'Original', interprete: 'Ana Ruiz', productor: 'Sello Demo, S.A.', isrc: 'MX-A12-24-00001', anio: 2024 }]
    },
    conflicto: {
      titulo: 'Luz de regreso', iswc: 'T-034.524.680-2', registro: '', encargo: false,
      autores: [{ nombre: 'Carla Soto', rol: 'letra y música', pct: 50 }, { nombre: 'Diego Paz', rol: 'música', pct: 40 }, { nombre: 'Eli Mora', rol: 'letra', pct: 25, editora: 'Editora Ejemplo' }],
      grabaciones: [{ version: 'Original', interprete: 'Carla Soto', productor: 'Sello Demo, S.A.', isrc: 'MX-A12-23-00007', anio: 2023 }, { version: 'En vivo', interprete: 'Carla Soto', productor: '', isrc: 'MX-A12-23-00007', anio: 2025 }]
    },
    pendiente: {
      titulo: 'Otra orilla', iswc: '', registro: '', encargo: false,
      autores: [{ nombre: 'Fer Ibarra', rol: 'letra y música', pct: '' }, { nombre: 'Gina Vela', rol: 'letra', pct: '' }],
      grabaciones: [{ version: 'Demo de estudio', interprete: 'Fer Ibarra', productor: 'Fer Ibarra', isrc: '', anio: 2025 }]
    },
    vacio: { titulo: '', iswc: '', registro: '', encargo: false, autores: [{}], grabaciones: [{}] }
  };

  /* ---------- filas dinámicas ---------- */
  function filaAutor(a = {}) {
    const d = document.createElement('div'); d.className = 'fila a';
    d.innerHTML = `<div><label>Nombre</label><input aria-label="Nombre" data-k="nombre" value="${esc(a.nombre)}" placeholder="Nombre legal"></div>
      <div><label>Aporta</label><select aria-label="Aporta" data-k="rol">${(['letra y música', 'letra', 'música', 'arreglo'].includes(a.rol) || !a.rol ? [] : [a.rol]).concat(['letra y música', 'letra', 'música', 'arreglo']).map(r => `<option ${a.rol === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select></div>
      <div><label>%</label><input aria-label="%" data-k="pct" type="number" step="0.01" min="0" max="100" value="${esc(a.pct)}" placeholder="%"></div>
      <div><label>Editora (si cedió)</label><input aria-label="Editora (si cedió)" data-k="editora" value="${esc(a.editora)}" placeholder="Ninguna"></div>
      <button class="x" title="Quitar autor" aria-label="Quitar autor">×</button>`;
    d.querySelector('.x').onclick = () => { d.remove(); actualizarSuma(); };
    d.querySelector('[data-k=pct]').oninput = actualizarSuma;
    return d;
  }
  function filaGrab(g = {}) {
    const d = document.createElement('div'); d.className = 'fila g';
    d.innerHTML = `<div><label>Versión</label><input aria-label="Versión" data-k="version" value="${esc(g.version)}" placeholder="Original"></div>
      <div><label>Intérprete</label><input aria-label="Intérprete" data-k="interprete" value="${esc(g.interprete)}" placeholder="Quién la canta"></div>
      <div><label>Productor / sello</label><input aria-label="Productor / sello" data-k="productor" value="${esc(g.productor)}" placeholder="Quién la fijó"></div>
      <div><label>ISRC</label><input aria-label="ISRC" data-k="isrc" value="${esc(g.isrc)}" placeholder="MX-A12-24-00001"></div>
      <div><label title="Año de la primera fijación (grabación), no de lanzamiento">Año 1.ª grabación</label><input data-k="anio" type="number" value="${esc(g.anio)}" placeholder="2024"></div>
      <button class="x" title="Quitar grabación" aria-label="Quitar grabación">×</button>`;
    d.querySelector('.x').onclick = () => d.remove();
    return d;
  }
  const leer = sel => [...document.querySelectorAll(sel)].map(f => Object.fromEntries([...f.querySelectorAll('[data-k]')].map(i => [i.dataset.k, i.value.trim()])));

  function actualizarSuma() {
    const ps = leer('#autores .fila').map(a => parseFloat(a.pct)).filter(n => !isNaN(n));
    const s = ps.reduce((x, y) => x + y, 0), el = $('suma');
    if (!ps.length) { el.textContent = ''; return; }
    el.textContent = `Suma de participaciones: ${s.toFixed(2)} %`;
    el.style.color = Math.abs(s - 100) < 0.01 ? 'var(--ver)' : 'var(--rojo)';
  }

  function cargar(o) {
    $('titulo').value = o.titulo || ''; $('iswc').value = o.iswc || ''; $('registro').value = o.registro || '';
    $('encargo').checked = !!o.encargo; $('comitente').value = o.comitente || ''; $('boxComitente').style.display = o.encargo ? 'block' : 'none';
    $('autores').innerHTML = ''; (o.autores && o.autores.length ? o.autores : [{}]).forEach(a => $('autores').append(filaAutor(a)));
    $('grabaciones').innerHTML = ''; (o.grabaciones && o.grabaciones.length ? o.grabaciones : [{}]).forEach(g => $('grabaciones').append(filaGrab(g)));
    actualizarSuma();
  }
  function obra() {
    return {
      titulo: $('titulo').value.trim(), iswc: $('iswc').value.trim(), registro: $('registro').value.trim(),
      encargo: $('encargo').checked, comitente: $('comitente').value.trim(),
      autores: leer('#autores .fila'), grabaciones: leer('#grabaciones .fila')
    };
  }

  /* ---------- resultado ---------- */
  const ETQ = { rojo: 'No se puede administrar todavía', ambar: 'Requiere atención', verde: 'Lista para contrato' };
  const TIPO = { autor: 'Autor', interprete: 'Artista intérprete', productor: 'Productor del fonograma' };
  const fund = arr => arr && arr.length ? `<details><summary>Fundamento: ${arr.map(f => esc(f.cita)).join(' · ')}</summary>${arr.map(f => `<p><b>${esc(f.cita)}.</b> ${esc(f.texto)}</p>`).join('')}</details>` : '';

  function pintar(o, d) {
    const titu = d.titulares.map(t => `<div class="tt ${t.tipo}"><span class="tp">${TIPO[t.tipo]}</span>${t.pct != null ? `<span class="pct">${(+t.pct).toFixed(t.pct % 1 ? 2 : 0)} %</span>` : ''}
      <h4>${esc(t.nombre)}</h4><div class="rl">${esc(t.rol)}</div>
      <ul>${t.derechos.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="meta">Titular de lo patrimonial: <b>${esc(t.titularPatrimonial)}</b><br>Vigencia: <b>${esc(t.vigencia)}</b></div>
      <div class="fd">${t.fund.map(f => esc(f.cita)).join(' · ')}</div></div>`).join('');
    const hz = d.hallazgos.map(h => `<div class="hz ${h.nivel}"><b>${esc(h.titulo)}</b><p>${esc(h.detalle)}</p>${h.accion ? `<div class="ac">${esc(h.accion)}</div>` : ''}${fund(h.fund)}</div>`).join('');
    const pasos = d.pasos.length ? `<ol class="pasos">${d.pasos.map(p => `<li class="${p.nivel}">${esc(p.accion)}</li>`).join('')}</ol>` : '<p>Sin pendientes. Siguiente: contrato de administración (Etapa C).</p>';
    $('res').innerHTML = `<div class="anim">
      <div class="sem ${d.semaforo}"><span class="luz"></span><div><h3>${ETQ[d.semaforo]}</h3><p><b>${esc(o.titulo || 'Obra sin título')}</b> · ${esc(d.resumen)}</p></div></div>
      <div class="card"><h2>Quién tiene derechos sobre esta obra</h2><p class="ayuda">La obra y cada grabación generan derechos distintos, con titulares y vigencias propias.</p><div class="tit">${titu || '<p class="ayuda">Captura autores y grabaciones para ver a los titulares.</p>'}</div></div>
      <div class="card"><h2>Hallazgos (${d.hallazgos.length})</h2><p class="ayuda">Primero lo que impide avanzar; después lo que conviene atender.</p>${hz}</div>
      <div class="card"><h2>Ruta de acción</h2>${pasos}
        <p class="aviso">${esc(d.advertencia)} Motor de reglas v${esc(d.version)} · ${new Date().toLocaleString('es-MX')}</p>
        <div class="acciones">${d.semaforo !== 'rojo' ? '<a class="btn" href="contrato.html" style="text-decoration:none">Pasar a contrato (Etapa C) →</a>' : ''}<button class="btn o" id="json">Descargar expediente (JSON)</button><button class="btn o" id="imprimir">Imprimir</button></div></div></div>`;
    $('imprimir').onclick = () => print();
    $('json').onclick = () => {
      const blob = new Blob([JSON.stringify({ obra: o, diagnostico: d }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `QShow_diagnostico_${(o.titulo || 'obra').replace(/[^\wáéíóúñ]+/gi, '_')}.json`; a.click();
    };
    if (matchMedia('(max-width:980px)').matches) $('res').scrollIntoView({ behavior: 'smooth' });
  }

  function diagnosticar() {
    const o = obra();
    try { localStorage.setItem(CLAVE, JSON.stringify(o)); } catch (e) { /* sin almacenamiento local */ }
    pintar(o, QShowMotor.diagnosticar(o));
  }

  /* ---------- eventos ---------- */
  $('addAutor').onclick = () => $('autores').append(filaAutor());
  $('addGrab').onclick = () => $('grabaciones').append(filaGrab());
  $('encargo').onchange = e => { $('boxComitente').style.display = e.target.checked ? 'block' : 'none'; };
  $('diag').onclick = diagnosticar;
  document.querySelectorAll('[data-ej]').forEach(b => b.onclick = () => {
    cargar(JSON.parse(JSON.stringify(EJEMPLOS[b.dataset.ej])));
    if (b.dataset.ej === 'vacio') $('res').innerHTML = '<div class="card vacio"><img src="img/qshow-icono.jpg" alt=""><p><b>Aquí aparecerá el diagnóstico.</b></p></div>';
    else diagnosticar();
  });

  /* ---------- talento dado de alta en la Etapa A ---------- */
  try {
    const t = JSON.parse(localStorage.getItem('qshow.etapaA.talento'));
    if (t && typeof t === 'object' && (t.nombreArtistico || t.nombreLegal)) {
      const box = $('talentoA');
      const b = document.createElement('b'); b.textContent = String(t.nombreArtistico || t.nombreLegal);
      box.append('Talento dado de alta en la Etapa A: ', b, t.folio ? ` · folio ${String(t.folio)}` : '', '. Captura aquí las obras en que participa como autor, intérprete o productor.');
      box.hidden = false;
    }
  } catch (e) { /* sin alta previa o almacenamiento bloqueado */ }

  let guardada = null;
  try { guardada = JSON.parse(localStorage.getItem(CLAVE)); } catch (e) { /* nada */ }
  try { cargar(guardada && typeof guardada === 'object' ? guardada : EJEMPLOS.vacio); } catch (e) { cargar(EJEMPLOS.vacio); }
})();
