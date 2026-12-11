/* QShow · Etapa D · interfaz de reportes (datos ficticios).
   Todo texto que viene de un CSV o de localStorage es entrada no confiable: pasa por esc() antes de innerHTML. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const R = QShowReportes, C = QShowContrato, M = QShowMotor;
  const MAX_BYTES = 5 * 1024 * 1024, MAX_ARCHIVOS = 12, MAX_TOTAL = 100000;

  // Copia de app/datos/*.csv (para que el ejemplo funcione también al abrir el archivo sin servidor).
  // La prueba test/reportes.test.js verifica que coincida con los archivos.
  const EJEMPLOS = /*EJEMPLOS*/{"distribuidora_2026-10.csv":"Periodo,Plataforma,Territorio,Título,Artista,ISRC,ISWC,Reproducciones,Monto,Moneda,Tipo\r\n2026-10,Spotify,MX,\"Flor de mi corazón\",Ana Ruiz,MXA122400001,,120000,\"1,250.40\",MXN,venta\r\n2026-10,Spotify,US,Flor de mi corazón,Ana Ruiz,MXA122400001,,45000,180.25,USD,venta\r\n2026-10,Apple Music,ES,Flor de mi corazón,Ana Ruiz,MX-A12-24-00001,,8000,22.10,EUR,venta\r\n2026-10,YouTube Music,MX,Lluvia de enero,Carla Méndez,MXA122400002,,30000,310.00,MXN,venta\r\n2026-10,Spotify,MX,\"Corazón, flor (remix)\",DJ Ficticio,MXA122499999,,5000,40.00,MXN,venta\r\n2026-10,Spotify,MX,Flor de mi corazón,Ana Ruiz,MXA122400001,,-2000,-20.80,MXN,anulación\r\n2026-10,Deezer,MX,flor de mi corazon,Ana Ruiz,,,1500,12.00,MXN,venta\r\n2026-10,Tidal,MX,Flor de mi corazón,Ana Ruiz,MXA122400001,,300,,MXN,venta\r\n","mlc_2026-10.csv":"Period,DSP,Territory,Work Title,ISWC,ISRC,Uses,Amount,Currency\n2026-10,Spotify,US,FLOR DE MI CORAZON,T0345246801,MXA122400001,45000,35.60,USD\n2026-10,Amazon Music,US,Flor de mi corazón,T-034.524.680-1,,9000,7.15,USD\n2026-10,Spotify,US,Lluvia de enero,T-123.456.789-4,,12000,9.40,USD\n2026-10,Apple Music,US,Canción desconocida,T-999.000.111-1,,1000,0.80,USD\n","sociedad_2026-T3.csv":"﻿Periodo;Usuario;Territorio;Obra;ISWC;ISRC;Usos;Importe;Moneda;Derecho\r\n2026-T3;Radio Ficticia FM;MX;\"Flor de mi corazón; versión radio\";T-034.524.680-1;;350;\"1.480,50\";MXN;ejecución pública\r\n2026-T3;Bar La Esquina (ficticio);MX;Lluvia de enero;T-123.456.789-4;;40;210,00;MXN;ejecución pública\r\n2026-T3;TV Demo;MX;Flor de mi corazón;T-034.524.680-1;;10;-150,00;MXN;anulación por reclamo\r\n2026-10;Spotify;US;Flor de mi corazón;T-034.524.680-1;;45000;35,60;USD;mecánico (reciprocidad)\r\n"}/*FIN*/;
  const OBRAS_EJEMPLO = [
    { titulo: 'Flor de mi corazón', iswc: 'T-034.524.680-1', registro: '03-2026-000000000001-01 (ficticio)', encargo: false,
      autores: [{ nombre: 'Ana Ruiz', rol: 'letra', pct: 60 }, { nombre: 'Beto Lara', rol: 'música', pct: 40 }],
      grabaciones: [{ version: 'Original', interprete: 'Ana Ruiz', productor: 'Sello Demo, S.A.', isrc: 'MX-A12-24-00001', anio: 2024 }] },
    { titulo: 'Lluvia de enero', iswc: 'T-123.456.789-4', registro: '', encargo: false,
      autores: [{ nombre: 'Carla Méndez', rol: 'letra y música', pct: 100 }],
      grabaciones: [{ version: 'Original', interprete: 'Carla Méndez', productor: 'Sello Demo, S.A.', isrc: 'MX-A12-24-00002', anio: 2024 }] }
  ];
  const MANDATOS_EJEMPLO = [
    { socioSGC: 'no', talento: 'Ana Ruiz', derechos: ['autor', 'interprete'], territorio: 'México y Estados Unidos', vigencia: 3, comision: 20, facultades: ['cobrar', 'reportes'] },
    { socioSGC: 'no', talento: 'Sello Demo, S.A.', derechos: ['productor'], personaMoral: true, territorio: 'México y Estados Unidos', vigencia: 3, comision: 15, facultades: ['cobrar', 'reportes'] }
  ];

  const ESTADOS = {
    cruzada: 'Cruzada', ajuste: 'Ajuste negativo', porConfirmar: 'Por confirmar', sinFacultad: 'Sin facultades',
    sinCruce: 'Sin cruce', duplicada: 'Posible duplicado', invalida: 'Inválida'
  };
  const fmt = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtN = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 0 });
  const dinero = (n, m) => n == null ? '—' : `<span class="${n < 0 ? 'neg' : ''}">${fmt.format(n)}</span> ${esc(m)}`;
  const usos = n => n == null ? '—' : fmtN.format(n);

  let obras = [], facultades = [], origen = { repertorio: '', facultades: '', simulado: false };
  let reportes = [], sig = 1, ultimo = null, filtro = 'todas', pestana = 'obra';

  /* ───────────── Repertorio y facultades ───────────── */
  function leer(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  // localStorage es entrada no confiable: se valida la forma antes de usarla.
  const arr = x => Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : [];
  const txtArr = x => Array.isArray(x) ? x.filter(y => typeof y === 'string') : [];
  function cargarGuardados() {
    const obra = leer('qshow.etapaB.obra');
    obras = obra && typeof obra === 'object' && typeof obra.titulo === 'string' && obra.titulo.trim()
      ? [Object.assign({}, obra, { iswc: typeof obra.iswc === 'string' ? obra.iswc : '', autores: arr(obra.autores), grabaciones: arr(obra.grabaciones) })] : [];
    origen.repertorio = obras.length ? 'Etapa B (obra guardada)' : '';
    const f = leer('qshow.etapaC.facultades');
    facultades = arr(f).filter(x => typeof x.obra === 'string' && typeof x.titular === 'string')
      .map(x => Object.assign({}, x, { derechos: txtArr(x.derechos), facultades: txtArr(x.facultades), territorio: typeof x.territorio === 'string' ? x.territorio : '' }));
    origen.facultades = facultades.length ? 'Etapa C (mandato validado)' : '';
    origen.simulado = false;
  }

  function pintarRepertorio() {
    const luz = c => `<span class="luz" style="background:${c}"></span>`;
    let h = '';
    if (!obras.length) {
      h = `<div class="est">${luz('var(--gra-3)')}<div><b>No hay obra guardada en la etapa B.</b><small>Diagnostica una obra en la etapa B o usa el ejemplo ficticio.</small></div></div>`;
    } else {
      h = obras.map(o => {
        const fs = facultades.filter(f => norm(f.obra) === norm(o.titulo));
        const det = fs.length ? fs.map(f => `${f.revocado ? '<b>revocado</b> · ' : ''}${esc(f.titular)} · ${esc((f.derechos || []).join('; '))} · ${esc(f.territorio)}${(f.facultades || []).some(x => /^cobrar/i.test(x)) ? '' : ' · <b>sin facultad de cobro</b>'}`).join('<br>') : 'Sin mandato con facultades activas: sus filas no se cobran.';
        return `<div class="est">${luz(fs.length ? 'var(--ver)' : 'var(--gra-3)')}<div><b>${esc(o.titulo)}</b>${o.iswc ? ` <span style="color:var(--gra-3);font-size:12px">ISWC ${esc(o.iswc)}</span>` : ''}<small>${det}</small></div></div>`;
      }).join('');
      h += `<p class="ayuda" style="margin:8px 0 0">Repertorio: ${esc(origen.repertorio)}. Facultades: ${esc(origen.facultades || 'ninguna')}${origen.simulado ? ' (simuladas para la demostración; no sustituyen el mandato firmado y validado)' : ''}.</p>`;
    }
    $('estadoRep').innerHTML = h;
    pintarSimular();
  }
  const norm = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  // Si hay obra de la etapa B pero no hay facultades guardadas, se puede simular el mandato con las reglas de la etapa C.
  function pintarSimular() {
    const caja = $('simular');
    if (!obras.length || facultades.length) { caja.innerHTML = ''; return; }
    const o = obras[0];
    const personas = C.titularesPorPersona(M.diagnosticar(o));
    if (!personas.length) { caja.innerHTML = ''; return; }
    caja.innerHTML = `<div class="hz ambar"><b>No hay facultades guardadas de la etapa C</b><p>Puedes simular el mandato de un titular para ver el cruce. QShow aplica las mismas reglas de la etapa C.</p>
      <div class="g2"><div><label for="simTal">Talento</label><select id="simTal">${personas.map((p, i) => `<option value="${i}">${esc(p.nombre)}</option>`).join('')}</select></div>
      <div><label for="simTer">Territorio</label><input id="simTer" value="México y Estados Unidos"></div></div>
      <button class="btn o" id="simBtn" style="margin-top:10px">Simular mandato</button><div id="simMsg"></div></div>`;
    $('simBtn').onclick = () => {
      const p = personas[Number($('simTal').value)] || personas[0];
      const r = C.preparar(o, M.diagnosticar(o), { socioSGC: 'no', talento: p.nombre, derechos: Object.keys(p.tipos), territorio: $('simTer').value, vigencia: 3, comision: 20, facultades: ['cobrar', 'reportes'] });
      if (!r.puede) { $('simMsg').innerHTML = `<p class="ayuda" style="color:var(--rojo);margin-top:8px">La etapa C no permite el mandato: ${esc(r.bloqueos.map(b => b.titulo).join('; '))}. Resuélvelo en la etapa C.</p>`; return; }
      facultades = r.facultadesPorObra; origen.facultades = 'Simuladas con las reglas de la etapa C'; origen.simulado = true;
      pintarRepertorio();
    };
  }

  /* ───────────── Archivos ───────────── */
  async function leerArchivo(file) {
    const buf = await file.arrayBuffer();
    const b = new Uint8Array(buf.slice(0, 2));
    if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(buf); // "Texto Unicode" de Excel
    if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(buf);
    let texto = new TextDecoder('utf-8').decode(buf);
    // Excel en Windows suele guardar CSV en Windows-1252: si UTF-8 no cuadra, se vuelve a leer.
    if (texto.includes('�')) { try { texto = new TextDecoder('windows-1252').decode(buf); } catch (e) { /* se queda en UTF-8 */ } }
    return texto;
  }
  function agregar(nombre, texto) {
    if (reportes.length >= MAX_ARCHIVOS) { aviso(`Máximo ${MAX_ARCHIVOS} reportes por cruce.`); return; }
    const total = reportes.reduce((n, r) => n + r.leido.filas.length, 0);
    if (total >= MAX_TOTAL) { aviso(`Máximo ${MAX_TOTAL} renglones en total por cruce: divide los reportes.`); return; }
    const leido = R.leerCSV(texto, { nombre });
    const deFuente = leido.filas.map(f => f.tipoFuente).find(Boolean);
    reportes.push({ id: 'R' + sig++, nombre, texto, tipoFuente: R.tipoFuenteDe(nombre) || deFuente || '', parteDelTitular: false, fechaCobro: '', leido });
  }
  async function recibir(files) {
    for (const f of [...files]) {
      if (f.size > MAX_BYTES) { aviso(`"${f.name}" pesa más de 5 MB: divídelo en partes.`); continue; }
      try { agregar(f.name, await leerArchivo(f)); } catch (e) { aviso(`No se pudo leer "${f.name}".`); }
    }
    pintarLista();
  }
  function hoyLocal() { const h = new Date(); return h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') + '-' + String(h.getDate()).padStart(2, '0'); }
  function aviso(t) { const p = document.createElement('p'); p.className = 'arch av'; p.textContent = t; $('lista').prepend(p); setTimeout(() => p.remove(), 6000); }

  function pintarLista() {
    $('lista').innerHTML = reportes.map((r, i) => {
      const l = r.leido;
      const opts = [['', 'Elige el tipo…']].concat(Object.entries(R.TIPOS_FUENTE)).map(([k, v]) => `<option value="${k}" ${r.tipoFuente === k ? 'selected' : ''}>${esc(v)}</option>`).join('');
      const cols = Object.keys(l.columnas).join(', ');
      return `<div class="arch"><div class="cab"><span class="nom">${esc(r.id)} · ${esc(r.nombre)}</span><select data-i="${i}" aria-label="Tipo de reporte">${opts}</select><button class="x" data-quitar="${i}" title="Quitar" aria-label="Quitar">×</button></div>
        <label class="chk"><input type="checkbox" data-parte="${i}" ${r.parteDelTitular ? 'checked' : ''}> El monto ya es la parte del titular (estado de cuenta a su nombre)</label>
        <label class="chk">Fecha en que QShow recibió el depósito de este reporte <input type="date" data-fecha="${i}" max="${hoyLocal()}" value="${esc(r.fechaCobro || '')}" aria-label="Fecha de cobro del reporte ${esc(r.id)}"> <span class="ayuda" style="margin:0">Déjala vacía si QShow aún no recibe el dinero, si se depositó directo al titular o si el depósito no cuadra con el reporte (llegó en partes, con descuentos o en otra moneda): divide el CSV o concílialo aparte. Sin fecha, la etapa E deja estas filas por cobrar y sin comisión. Si la cambias, vuelve a cruzar.</span></label>
        <div class="meta">${l.filas.length} renglón(es) · separador ${l.sep === '\t' ? 'tabulador' : esc(l.sep)} · columnas reconocidas: ${esc(cols || 'ninguna')}</div>
        ${l.avisos.slice(0, 4).map(a => `<div class="av">⚠ ${esc(a)}</div>`).join('')}${l.avisos.length > 4 ? `<div class="av">… y ${l.avisos.length - 4} aviso(s) más.</div>` : ''}</div>`;
    }).join('');
    $('lista').querySelectorAll('select').forEach(s => s.onchange = () => { const r = reportes[Number(s.dataset.i)]; r.tipoFuente = s.value; r.leido = R.leerCSV(r.texto, { nombre: r.nombre, tipoFuente: s.value || undefined }); pintarLista(); });
    $('lista').querySelectorAll('[data-fecha]').forEach(c => c.onchange = () => { reportes[Number(c.dataset.fecha)].fechaCobro = c.value; if (ultimo) aviso('Cambiaste la fecha de cobro: vuelve a cruzar para que la etapa E la reciba.'); });
    $('lista').querySelectorAll('[data-parte]').forEach(c => c.onchange = () => { reportes[Number(c.dataset.parte)].parteDelTitular = c.checked; });
    $('lista').querySelectorAll('[data-quitar]').forEach(b => b.onclick = () => { reportes.splice(Number(b.dataset.quitar), 1); pintarLista(); });
  }

  /* ───────────── Cruce y resultado ───────────── */
  function cruzar() {
    if (!reportes.length) { $('res').innerHTML = '<div class="card vacio"><p><b>Primero carga al menos un reporte.</b><br>O usa el ejemplo ficticio.</p></div>'; return; }
    try {
      const entrada = reportes.map(r => ({ id: r.id, nombre: r.nombre, tipoFuente: r.tipoFuente || null, parteDelTitular: r.parteDelTitular, fechaCobro: r.fechaCobro || '', filas: r.leido.filas, avisos: r.leido.avisos }));
      const res = R.cruzar(entrada, obras, facultades, { simulado: origen.simulado });
      res.origen = Object.assign({}, origen);
      ultimo = res;
      let guardado = true;
      // Si no se puede guardar, se borra el cruce anterior para que la etapa E no lea uno viejo.
      try { localStorage.setItem(R.CLAVE, JSON.stringify(res)); } catch (e) { guardado = false; try { localStorage.removeItem(R.CLAVE); } catch (e2) { /* nada */ } }
      filtro = 'todas';
      pintarResultado(guardado);
    } catch (e) { error('No se pudo cruzar: revisa los archivos y los datos guardados de las etapas B y C.'); }
  }

  function error(t) { $('res').innerHTML = `<div class="card"><div class="hz rojo"><b>Algo falló</b><p>${esc(t)}</p></div></div>`; }

  function pintarResultado(guardado) {
    const r = ultimo, s = r.resumen;
    const cobr = r.filas.filter(f => f.cobrable).length;
    const sem = !cobr ? 'rojo' : r.pendientes.length ? 'ambar' : 'verde';
    const tit = cobr ? `${cobr} fila(s) cobrables de ${s.total}` : 'Ninguna fila se puede cobrar';
    const sub = `${s.cruzada} cruzadas · ${s.ajuste} ajustes · ${s.porConfirmar} por confirmar · ${s.sinFacultad} sin facultades · ${s.sinCruce} sin cruce · ${s.duplicada} duplicadas · ${s.invalida} inválidas`;
    const monedas = Object.keys(r.totales).sort();
    const mon = monedas.map(m => { const t = r.totales[m]; return `<div class="m"><div class="cd">${esc(m)} · NETO A LIQUIDAR</div><div class="neto">${dinero(t.neto, m)}</div>
      <dl><dt>Cobrable</dt><dd>${fmt.format(t.cobrable)}</dd><dt>Ajustes</dt><dd>${dinero(t.ajustes, '')}</dd><dt>Reproducciones</dt><dd>${usos(t.reproducciones)}</dd>
      <dt>Por confirmar</dt><dd>${fmt.format(t.porConfirmar)}</dd><dt>Sin facultades</dt><dd>${fmt.format(t.sinFacultad)}</dd><dt>Sin cruce</dt><dd>${fmt.format(t.sinCruce)}</dd><dt>Duplicado</dt><dd>${fmt.format(t.duplicada)}</dd></dl></div>`; }).join('');
    $('res').innerHTML = `<div class="anim">
      <div class="sem ${sem}"><span class="luz"></span><div><h3>${esc(tit)}</h3><p>${esc(sub)}</p></div></div>
      ${r.avisos.length ? `<div class="card"><h2>Avisos</h2>${r.avisos.slice(0, 20).map(a => `<div class="hz ambar"><p style="margin:0;color:var(--gra)">${esc(a)}</p></div>`).join('')}${r.avisos.length > 20 ? `<p class="ayuda">… y ${r.avisos.length - 20} aviso(s) más en el JSON.</p>` : ''}</div>` : ''}
      <div class="card"><h2>Totales por moneda</h2><p class="ayuda">No se convierte ninguna moneda. Sólo el neto pasa a la liquidación (etapa E); lo demás es informativo.</p>
        <div class="mon">${mon || '<p class="ayuda">Sin montos válidos.</p>'}</div></div>
      <div class="card"><div class="tabs" role="tablist">
        ${[['obra', 'Por obra'], ['grabacion', 'Por grabación'], ['plataforma', 'Por plataforma'], ['detalle', `Detalle (${s.total})`], ['pendientes', `Pendientes (${r.pendientes.length})`], ['formato', 'Para la etapa E']].map(([k, v]) => `<button role="tab" data-p="${k}" class="${pestana === k ? 'on' : ''}">${esc(v)}</button>`).join('')}
        </div><div id="panel"></div></div>
      <div class="card"><p class="aviso" style="margin-top:0">${esc(r.advertencia)}</p>
        ${fundamentos(r.fundamentos)}<p class="guardado" style="color:${!guardado ? 'var(--rojo)' : r.liquidable ? 'var(--ver)' : 'var(--amb)'}">${!guardado ? 'No se pudo guardar en este navegador: descarga el JSON.' : r.liquidable ? '✓ Cruce guardado para la etapa E (liquidación).' : 'Cruce guardado como demostrativo (liquidable: false): la etapa E no debe liquidarlo.'}</p>
        <div class="acciones" style="margin-top:10px"><button class="btn o" id="json">Descargar cruce (JSON)</button><button class="btn o" id="imprimir">Imprimir</button></div></div>
    </div>`;
    $('res').querySelectorAll('.tabs button').forEach(b => b.onclick = () => { pestana = b.dataset.p; $('res').querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b)); pintarPanel(); });
    $('json').onclick = descargar;
    $('imprimir').onclick = () => window.print();
    pintarPanel();
  }

  const fundamentos = F => F ? `<details class="fund"><summary>Fundamentos ⚖️ VALIDAR</summary>${Object.values(F).map(f => `<p><b>${esc(f.cita)}.</b> ${esc(f.texto)}</p>`).join('')}</details>` : '';
  const MAX_DETALLE = 500;
  const tabla = (cab, filas, vacio) => filas.length ? `<div class="tw"><table><thead><tr>${cab.map(c => `<th class="${c[1] || ''}">${esc(c[0])}</th>`).join('')}</tr></thead><tbody>${filas.join('')}</tbody></table></div>` : `<p class="ayuda">${esc(vacio)}</p>`;

  function pintarPanel() {
    const r = ultimo, p = $('panel');
    const nota = '<p class="ayuda">Sólo filas cobrables (cruzadas y ajustes con facultad activa), por moneda.</p>';
    if (pestana === 'obra') p.innerHTML = nota + tabla([['Obra'], ['Moneda'], ['Filas', 'n'], ['Reproducciones', 'n'], ['Monto', 'n']], r.porObra.map(g => `<tr><td>${esc(g.obra)}</td><td>${esc(g.moneda)}</td><td class="n">${g.filas}</td><td class="n">${usos(g.reproducciones)}</td><td class="n">${dinero(g.monto, '')}</td></tr>`), 'No hay filas cobrables.');
    else if (pestana === 'grabacion') p.innerHTML = nota + tabla([['Obra'], ['Grabación'], ['ISRC'], ['Moneda'], ['Filas', 'n'], ['Reproducciones', 'n'], ['Monto', 'n']], r.porGrabacion.map(g => `<tr><td>${esc(g.obra)}</td><td>${esc(g.grabacion)}</td><td>${esc(g.isrc || '—')}</td><td>${esc(g.moneda)}</td><td class="n">${g.filas}</td><td class="n">${usos(g.reproducciones)}</td><td class="n">${dinero(g.monto, '')}</td></tr>`), 'No hay filas cobrables.');
    else if (pestana === 'plataforma') p.innerHTML = nota + tabla([['Plataforma o usuario'], ['Moneda'], ['Filas', 'n'], ['Reproducciones', 'n'], ['Monto', 'n']], r.porPlataforma.map(g => `<tr><td>${esc(g.plataforma)}</td><td>${esc(g.moneda)}</td><td class="n">${g.filas}</td><td class="n">${usos(g.reproducciones)}</td><td class="n">${dinero(g.monto, '')}</td></tr>`), 'No hay filas cobrables.');
    else if (pestana === 'detalle') {
      const cuenta = Object.keys(ESTADOS).filter(e => r.resumen[e]);
      const chips = `<div class="chips"><button data-f="todas" class="${filtro === 'todas' ? 'on' : ''}">Todas (${r.resumen.total})</button>${cuenta.map(e => `<button data-f="${e}" class="${filtro === e ? 'on' : ''}">${esc(ESTADOS[e])} (${r.resumen[e]})</button>`).join('')}</div>`;
      const sel = r.filas.filter(f => filtro === 'todas' || f.estado === filtro);
      const filas = sel.slice(0, MAX_DETALLE).map(f => `<tr><td class="id">${esc(f.id)}</td><td><span class="e ${esc(f.estado)}">${esc(ESTADOS[f.estado] || f.estado)}</span></td>
        <td>${esc(f.titulo || '—')}<div class="mot">${esc(f.motivo)}${f.titulares.length ? ' Titular: ' + esc(f.titulares.map(t => `${t.nombre} (${t.tipo}${t.pct != null ? ', ' + t.pct + ' %' : ''})`).join('; ')) + '.' : ''}</div></td>
        <td>${esc(f.periodo)}</td><td>${esc(f.plataforma)}</td><td>${esc(f.territorio)}</td><td>${esc(f.isrc || f.iswc || '—')}</td><td>${esc(f.derecho === 'autor' ? 'Autor' : f.derecho === 'fonograma' ? 'Fonograma' : '—')}</td>
        <td class="n">${usos(f.reproducciones)}</td><td class="n">${dinero(f.monto, f.moneda)}</td></tr>`);
      p.innerHTML = chips + (sel.length > MAX_DETALLE ? `<p class="ayuda">Se muestran ${MAX_DETALLE} de ${sel.length} filas; el JSON las trae todas.</p>` : '') + tabla([['Fila'], ['Estado'], ['Título y motivo'], ['Periodo'], ['Plataforma'], ['Terr.'], ['ISRC / ISWC'], ['Derecho'], ['Usos', 'n'], ['Monto', 'n']], filas, 'No hay filas con ese estado.');
      p.querySelectorAll('.chips button').forEach(b => b.onclick = () => { filtro = b.dataset.f; pintarPanel(); });
    } else if (pestana === 'pendientes') {
      p.innerHTML = r.pendientes.length ? r.pendientes.slice(0, MAX_DETALLE).map(x => `<div class="hz ${x.estado === 'invalida' ? 'rojo' : 'ambar'}"><b>${esc(x.fila || 'General')} · ${esc(ESTADOS[x.estado] || 'Aviso')}</b><p>${esc(x.texto)}</p><p class="ac">${esc(x.accion)}</p></div>`).join('') : '<p class="ayuda">Sin pendientes.</p>';
    } else {
      p.innerHTML = `<p class="ayuda">La etapa E lee <b>localStorage['${esc(R.CLAVE)}']</b> (formato ${esc(r.formato)}) y liquida sólo filas con <b>cobrable: true</b>, por moneda y por titular, y sólo si <b>liquidable: true</b> (es falso con facultades simuladas o de ejemplo). El formato completo está documentado al inicio de <b>reportes.js</b>.</p>
        <div class="formato">${esc(JSON.stringify({ formato: r.formato, totales: r.totales, ejemploDeFila: r.filas.find(f => f.cobrable) || r.filas[0] || null }, null, 2))}</div>`;
    }
  }

  function descargar() {
    const blob = new Blob([JSON.stringify(ultimo, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'QShow_cruce_reportes.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ───────────── Ejemplo ficticio ───────────── */
  function cargarEjemplo() {
    obras = OBRAS_EJEMPLO.map(o => JSON.parse(JSON.stringify(o)));
    const diag = M.diagnosticar(obras[0]);
    facultades = MANDATOS_EJEMPLO.reduce((acc, p) => acc.concat(C.preparar(obras[0], diag, p).facultadesPorObra), []);
    origen = { repertorio: 'Ejemplo ficticio (2 obras)', facultades: 'Ejemplo ficticio: mandatos de Ana Ruiz (autora e intérprete) y de Sello Demo, S.A. (productor) sobre "Flor de mi corazón"', simulado: true };
    reportes = []; sig = 1;
    Object.keys(EJEMPLOS || {}).forEach(n => agregar(n, EJEMPLOS[n]));
    pintarRepertorio(); pintarLista(); cruzar();
  }
  function cargarEjemploSeguro() { try { cargarEjemplo(); } catch (e) { error('No se pudo cargar el ejemplo.'); } }

  /* ───────────── Eventos ───────────── */
  $('archivos').onchange = e => { recibir(e.target.files); e.target.value = ''; };
  const drop = $('drop');
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('sobre'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('sobre'); }));
  drop.addEventListener('drop', e => { if (e.dataTransfer && e.dataTransfer.files) recibir(e.dataTransfer.files); });
  $('cruzar').onclick = cruzar;
  $('ejemplo').onclick = cargarEjemploSeguro;
  $('limpiar').onclick = () => {
    reportes = []; sig = 1; ultimo = null; pintarLista();
    try { localStorage.removeItem(R.CLAVE); } catch (e) { /* nada */ }
    $('res').innerHTML = '<div class="card vacio"><p><b>Reportes y cruce guardado borrados.</b><br>Carga nuevos reportes para cruzar.</p></div>';
  };

  try { cargarGuardados(); pintarRepertorio(); }
  catch (e) { obras = []; facultades = []; $('estadoRep').innerHTML = '<div class="hz rojo"><b>Los datos guardados de las etapas B o C no se pueden leer.</b><p>Usa el ejemplo ficticio o vuelve a guardarlos.</p></div>'; }
})();
