/* QShow · Etapa A · interfaz del alta del talento (datos ficticios; los datos capturados no salen del navegador) */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CLAVE = 'qshow.etapaA.talento';
  const A = QShowAcceso;
  const AVISO_VERSION = A.AVISO_VERSION;

  // Fecha y hora de la aceptación del aviso; se fija al marcar la casilla y se borra al desmarcarla.
  let privFecha = null;
  let archivo = '';

  const EJEMPLOS = {
    completo: {
      nombreLegal: 'Valeria Montes Ochoa', nombreArtistico: 'Vale Montes', tipos: ['autor', 'interprete'],
      correo: 'vale.montes@ejemplo.mx', telefono: '33 1234 5678', curp: 'MOOV950412MJCNCL09', rfc: 'MOOV950412AB3',
      calidad: 'titular', mayorEdad: true, declara: true, identificacion: { tipo: 'ine', archivo: 'ine_vale_montes.pdf' }, acepta: true
    },
    menor: {
      nombreLegal: 'Mateo Ruiz Salas', nombreArtistico: 'Matt Ruiz', tipos: ['compositor', 'interprete'],
      correo: 'familia.ruiz@ejemplo.mx', telefono: '667 123 4567', curp: 'RUSM100803HSLZLTA7', rfc: '',
      calidad: 'titular', declara: true, identificacion: { tipo: 'pasaporte', archivo: 'pasaporte_mateo.jpg' }, acepta: true
    },
    sello: {
      nombreLegal: 'Sello Demo, S.A. de C.V.', nombreArtistico: 'Sello Demo', tipos: ['productor'], tipoPersona: 'moral',
      correo: 'contacto@sellodemo.ejemplo.mx', telefono: '+52 55 5555 0101', curp: '', rfc: 'SDE190101AB1',
      calidad: 'representante', representante: { nombre: 'Luis Pérez Gil', caracter: 'apoderado', documento: '' }, declara: true,
      identificacion: { tipo: 'acta', archivo: '' }, acepta: true
    },
    vacio: {}
  };

  /* ---------- formulario ---------- */
  function pintarConstancia() {
    const el = $('privConst');
    if ($('privAcepto').checked && privFecha) {
      el.textContent = `Aceptado el ${new Date(privFecha).toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'medium' })} · versión ${AVISO_VERSION}`;
      el.className = 'constancia ok';
    } else { el.textContent = 'Sin aceptar.'; el.className = 'constancia'; }
  }
  function pintarArchivo() { $('idNombre').textContent = archivo ? `Referencia guardada: ${archivo} (no se sube)` : 'Sin archivo.'; }
  function mostrarRep() { $('boxRep').hidden = calidad() !== 'representante'; $('boxMayor').hidden = calidad() !== 'titular'; }
  const calidad = () => { const r = document.querySelector('input[name=calidad]:checked'); return r ? r.value : ''; };

  const str = v => (typeof v === 'string' ? v : '');
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  // `o` puede venir de localStorage: se sanea campo por campo. `acepta` sólo lo usan los ejemplos ficticios.
  function cargar(o, esEjemplo) {
    o = obj(o);
    ['nombreLegal', 'nombreArtistico', 'correo', 'telefono', 'curp', 'rfc'].forEach(k => { $(k).value = str(o[k]); });
    const tipos = Array.isArray(o.tipos) ? o.tipos : [];
    document.querySelectorAll('input[name=tipo]').forEach(c => { c.checked = tipos.includes(c.value); });
    document.querySelectorAll('input[name=calidad]').forEach(r => { r.checked = r.value === o.calidad; });
    $('tipoPersona').value = ['fisica', 'moral'].includes(o.tipoPersona) ? o.tipoPersona : '';
    $('residencia').value = o.residencia === 'extranjero' ? 'extranjero' : 'mx';
    $('mayorEdad').checked = o.mayorEdad === true;
    const rep = obj(o.representante);
    $('repNombre').value = str(rep.nombre); $('repCaracter').value = A.CARACTER[rep.caracter] && Object.prototype.hasOwnProperty.call(A.CARACTER, rep.caracter) ? rep.caracter : ''; $('repDoc').value = str(rep.documento);
    $('declaro').checked = o.declara === true;
    const id = obj(o.identificacion);
    $('idTipo').value = Object.prototype.hasOwnProperty.call(A.IDENTIF, id.tipo) ? id.tipo : ''; $('idArchivo').value = ''; archivo = str(id.archivo);
    const p = obj(o.privacidad);
    // Una constancia guardada sólo se restaura si es de esta misma versión del aviso y su fecha es válida.
    if (p.aceptado === true && p.version === AVISO_VERSION && str(p.fecha) && !isNaN(new Date(p.fecha))) { $('privAcepto').checked = true; privFecha = p.fecha; }
    else if (esEjemplo && o.acepta) { $('privAcepto').checked = true; privFecha = new Date().toISOString(); }
    else { $('privAcepto').checked = false; privFecha = null; }
    mostrarRep(); pintarConstancia(); pintarArchivo(); pintarBorrar();
  }

  function talento() {
    return {
      nombreLegal: $('nombreLegal').value, nombreArtistico: $('nombreArtistico').value,
      tipos: [...document.querySelectorAll('input[name=tipo]:checked')].map(c => c.value),
      correo: $('correo').value, telefono: $('telefono').value, curp: $('curp').value, rfc: $('rfc').value,
      privacidad: { aceptado: $('privAcepto').checked, fecha: $('privAcepto').checked ? privFecha : null, version: AVISO_VERSION },
      tipoPersona: $('tipoPersona').value, residencia: $('residencia').value,
      calidad: calidad(), mayorEdad: calidad() === 'titular' && $('mayorEdad').checked, declara: $('declaro').checked,
      representante: calidad() === 'representante' ? { nombre: $('repNombre').value, caracter: $('repCaracter').value, documento: $('repDoc').value } : null,
      identificacion: { tipo: $('idTipo').value, archivo }
    };
  }

  /* ---------- resultado ---------- */
  const ETQ = { bloqueado: 'Bloqueado: falta información', pendiente: 'Pendiente: expediente abierto', completo: 'Completo' };
  const CAR = A.CARACTER, IDF = A.IDENTIF;
  const fund = arr => arr && arr.length ? `<details><summary>Fundamento: ${arr.map(f => esc(f.cita)).join(' · ')}</summary>${arr.map(f => `<p><b>${esc(f.cita)}.</b> ${esc(f.texto)}</p>`).join('')}</details>` : '';
  const fila = (k, v) => `<dt>${esc(k)}</dt><dd>${v ? esc(v) : '<span class="opc">—</span>'}</dd>`;

  const NIV = n => (['rojo', 'ambar', 'verde'].includes(n) ? n : 'ambar');
  function pintar(d) {
    const e = d.expediente;
    const rep = e.representante ? `${e.representante.nombre || 'Sin nombre'} · ${CAR[e.representante.caracter] || 'carácter sin definir'}${e.representante.documento ? ' · ' + e.representante.documento : ''}` : '';
    const exp = `<dl class="exp">
      ${fila('Folio', e.folio)}${fila('Nombre legal', e.nombreLegal)}${fila('Nombre artístico', e.nombreArtistico)}
      ${fila('Persona', e.persona === 'moral' ? 'Moral' : 'Física')}${fila('Tipo de talento', e.tiposTexto.join(', '))}
      ${fila('Residencia', e.residencia === 'extranjero' ? 'Extranjera sin residencia en México' : 'Mexicana o residente en México')}
      ${fila('Correo', e.correo)}${fila('Teléfono', e.telefono)}${fila('CURP', e.curp)}${fila(e.nifExtranjero ? 'Identificador fiscal extranjero' : 'RFC', e.rfc)}
      ${e.edad != null ? fila(`Edad (según ${e.fuenteEdad})`, `${e.edad} años${e.menor ? ' · menor de edad' : ''}`) : e.mayorEdadDeclarada ? fila('Edad', 'Mayor de edad (declarada, sin acreditar)') : ''}
      ${fila('Calidad', e.calidad === 'representante' ? 'Representante' : e.calidad === 'titular' ? 'Titular' : '')}${e.representante ? fila('Representante', rep) : ''}
      ${fila('Identificación', e.identificacion.archivo ? `${IDF[e.identificacion.tipo] || 'Documento'}: ${e.identificacion.archivo}` : '')}
      ${fila('Aviso de privacidad', e.privacidad.fecha ? `Aceptado ${new Date(e.privacidad.fecha).toLocaleString('es-MX')} · versión ${e.privacidad.version || 's/v'}` : 'Sin aceptar')}
    </dl>`;
    const hz = d.hallazgos.map(h => `<div class="hz ${NIV(h.nivel)}"><b>${esc(h.titulo)}</b><p>${esc(h.detalle)}</p>${h.accion ? `<div class="ac">${esc(h.accion)}</div>` : ''}${fund(h.fund)}</div>`).join('');
    const pasos = d.pasos.length ? `<ol class="pasos">${d.pasos.map(p => `<li class="${NIV(p.nivel)}">${esc(p.accion)}</li>`).join('')}</ol>` : '<p>Sin pendientes. Siguiente: repertorio (Etapa B).</p>';
    const bloq = d.semaforo === 'bloqueado';
    $('res').innerHTML = `<div class="anim"><h2 class="sr" tabindex="-1" id="resTit">Resultado de la validación</h2>
      <div class="sem ${NIV(d.color)}"><span class="luz"></span><div><h3>${ETQ[d.semaforo]}</h3><p><b>${esc(e.nombreArtistico || 'Talento sin nombre')}</b> · ${esc(d.resumen)}</p></div></div>
      <div class="card"><h2>Expediente del talento</h2><p class="ayuda">Así queda el alta. Se guarda sólo en este navegador.</p>${exp}</div>
      <div class="card"><h2>Hallazgos (${d.hallazgos.length}) <span class="reglas">Reglas, no IA</span></h2><p class="ayuda">Primero lo que impide avanzar; después lo que conviene completar.</p>${hz}</div>
      <div class="card"><h2>Ruta de acción</h2>${pasos}
        <p class="aviso">${esc(d.advertencia)} Motor de reglas v${esc(d.version)} · ${esc(new Date().toLocaleString('es-MX'))}</p>
        <div class="acciones">
          <button type="button" class="btn" id="pasar"${bloq ? ' disabled aria-describedby="motivoBloq"' : ''}>Ir al repertorio (Etapa B) →</button>
          <button type="button" class="btn o" id="json">Descargar expediente (JSON)</button>
          <button type="button" class="btn o" id="imprimir">Imprimir</button>
        </div>${bloq ? '<p class="nota" id="motivoBloq">Corrige lo marcado en rojo para ir al repertorio.</p>' : ''}</div></div>`;
    $('pasar').onclick = () => {
      if (bloq) return;
      // Se recalcula con el formulario actual: si algo cambió (por ejemplo, se retiró la aceptación del aviso) manda lo vigente.
      const actual = A.validarAlta(talento());
      if (actual.semaforo === 'bloqueado') { pintar(actual); return; }
      try { localStorage.setItem(CLAVE, JSON.stringify(Object.assign({}, actual.expediente, { borrador: talento() }))); }
      catch (err) { alert('No se pudo guardar en este navegador (almacenamiento bloqueado o lleno). El expediente no pasó a la Etapa B.'); return; }
      location.href = 'index.html';
    };
    $('json').onclick = () => {
      const blob = new Blob([JSON.stringify({ expediente: e, validacion: { semaforo: d.semaforo, hallazgos: d.hallazgos, advertencia: d.advertencia } }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `QShow_alta_${e.folio}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    $('imprimir').onclick = () => print();
    $('resTit').focus({ preventScroll: true });
    if (matchMedia('(max-width:980px)').matches) $('res').scrollIntoView({ behavior: 'smooth' });
  }

  function vacioRes(msg) { $('res').innerHTML = `<div class="card vacio"><img src="img/qshow-icono.jpg" alt=""><p><b>${esc(msg)}</b></p></div>`; }
  function borrar() {
    try { Object.keys(localStorage).filter(k => k.startsWith('qshow.')).forEach(k => localStorage.removeItem(k)); } catch (err) { /* sin almacenamiento */ }
    cargar({}); vacioRes('Datos de QShow borrados de este navegador.');
  }
  function pintarBorrar() {
    let hay = false;
    try { hay = Object.keys(localStorage).some(k => k.startsWith('qshow.')); } catch (err) { /* nada */ }
    $('borrar').hidden = !hay;
  }
  // Si el formulario cambia después de validar, el resultado deja de valer y se pide validar de nuevo.
  function invalidar() {
    if ($('pasar')) vacioRes('Cambiaste datos: presiona Validar alta otra vez.');
  }
  const validar = () => pintar(A.validarAlta(talento()));

  /* ---------- eventos ---------- */
  $('privAcepto').onchange = e => { privFecha = e.target.checked ? new Date().toISOString() : null; pintarConstancia(); };
  document.querySelectorAll('input[name=calidad]').forEach(r => { r.onchange = mostrarRep; });
  // Cancelar el selector no borra la referencia anterior; para quitarla está el botón Quitar.
  $('idArchivo').onchange = e => { const f = e.target.files && e.target.files[0]; if (f) { archivo = f.name; pintarArchivo(); invalidar(); } };
  $('idQuitar').onclick = () => { archivo = ''; $('idArchivo').value = ''; pintarArchivo(); invalidar(); };
  $('borrar').onclick = borrar;
  $('form').addEventListener('input', invalidar);
  $('form').addEventListener('change', e => { if (e.target.id !== 'idArchivo') invalidar(); });
  ['curp', 'rfc'].forEach(k => { $(k).onblur = () => { $(k).value = $(k).value.toUpperCase().replace(/\s+/g, ''); }; });
  $('validar').onclick = validar;
  document.querySelectorAll('[data-ej]').forEach(b => { b.onclick = () => {
    cargar(JSON.parse(JSON.stringify(EJEMPLOS[b.dataset.ej])), true);
    if (b.dataset.ej === 'vacio') vacioRes('Aquí aparecerá el expediente del talento.');
    else validar();
  }; });

  let guardado = null;
  try { guardado = JSON.parse(localStorage.getItem(CLAVE)); } catch (err) { /* nada */ }
  try { cargar(guardado && guardado.borrador ? guardado.borrador : guardado); }
  catch (err) { try { localStorage.removeItem(CLAVE); } catch (e2) { /* nada */ } cargar({}); }
})();
