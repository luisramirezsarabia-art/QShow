/* QShow · Etapa C · interfaz del contrato (datos ficticios) */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pend = s => esc(s).replace(/\u27E6([^\u27E7]+)\u27E7/g, '<span class="pend">[$1]</span>');
  const C = QShowContrato;

  const EJEMPLO = {
    titulo: 'Flor de mi corazón', iswc: 'T-034.524.680-1', registro: '03-2026-000000000001-01 (ficticio)', encargo: false,
    autores: [{ nombre: 'Ana Ruiz', rol: 'letra', pct: 60 }, { nombre: 'Beto Lara', rol: 'música', pct: 40 }],
    grabaciones: [{ version: 'Original', interprete: 'Ana Ruiz', productor: 'Sello Demo, S.A.', isrc: 'MX-A12-24-00001', anio: 2024 }]
  };
  let obra = null, ejemplo = false, diag = null;
  try { obra = JSON.parse(localStorage.getItem('qshow.etapaB.obra')); } catch (e) { /* sin almacenamiento */ }
  try { if (obra && obra.titulo) diag = QShowMotor.diagnosticar(obra); } catch (e) { diag = null; }
  if (!diag) { obra = EJEMPLO; ejemplo = true; diag = QShowMotor.diagnosticar(obra); }
  const personas = C.titularesPorPersona(diag);

  const COLOR = { rojo: 'var(--rojo)', ambar: '#E59A12', verde: 'var(--ver)' };
  const ETQ = { rojo: 'Diagnóstico en rojo', ambar: 'Diagnóstico con pendientes', verde: 'Diagnóstico en orden' };
  $('obraB').innerHTML = `<div class="obra-b"><span class="luz" style="background:${COLOR[diag.semaforo]}"></span>
    <div><b>${esc(obra.titulo)}</b><br><span class="ayuda" style="margin:0">${ETQ[diag.semaforo]} · ${esc(diag.resumen)}${ejemplo ? ' (obra de ejemplo: no hay diagnóstico guardado)' : ''}</span></div></div>`;

  $('talento').innerHTML = personas.map((p, i) => `<option value="${i}">${esc(p.nombre)}</option>`).join('') || '<option value="">Sin titulares en el diagnóstico</option>';
  $('derechos').innerHTML = Object.entries(C.TIPOS).map(([k, v]) => `<label data-t="${k}"><input type="checkbox" value="${k}"> ${v}</label>`).join('');
  $('facultades').innerHTML = Object.entries(C.FACULTADES).map(([k, v]) => `<label><input type="checkbox" value="${k}" ${k === 'cobrar' || k === 'reportes' ? 'checked' : ''}> ${v}</label>`).join('');

  function sincronizarDerechos() {
    const p = personas[+$('talento').value];
    document.querySelectorAll('#derechos label').forEach(l => {
      const tiene = !!(p && p.tipos[l.dataset.t]);
      l.classList.toggle('off', !tiene);
      l.querySelector('input').checked = tiene;
    });
  }
  $('talento').onchange = sincronizarDerechos;
  sincronizarDerechos();

  const marcados = sel => [...document.querySelectorAll(sel + ' input:checked')].map(i => i.value);
  const fund = arr => arr && arr.length ? `<details><summary>Fundamento: ${arr.map(f => esc(f.cita)).join(' · ')}</summary>${arr.map(f => `<p><b>${esc(f.cita)}.</b> ${esc(f.texto)}</p>`).join('')}</details>` : '';
  const hz = x => `<div class="hz ${x.nivel}"><b>${esc(x.titulo)}</b><p>${esc(x.detalle)}</p>${fund(x.fund)}</div>`;

  function armar() {
    const sel = personas[+$('talento').value];
    const p = { talento: sel ? sel.nombre : '', derechos: marcados('#derechos'), territorio: $('territorio').value, vigencia: $('vigencia').value, comision: $('comision').value, exclusiva: $('exclusiva').checked, soporteEncargo: $('soporteEncargo').checked, soporteEdicion: $('soporteEdicion').checked, socioSGC: $('socioSGC').value, apoderado: $('apoderado').value, oficio: $('oficio').value, personaMoral: $('personaMoral').checked, facultades: marcados('#facultades') };
    const r = C.preparar(obra, diag, p);
    const sem = r.puede ? (r.avisos.length ? 'ambar' : 'verde') : 'rojo';
    const tit = r.puede ? 'Listo para revisión del abogado' : 'Todavía no se puede armar';
    const sub = r.puede ? `${r.avisos.length} aviso(s) a revisar y explicar al talento.` : `${r.bloqueos.length} punto(s) impiden armar el contrato.`;
    $('res').innerHTML = `<div class="anim">
      <div class="pasos-c"><span class="on">1 Alcance</span><span class="${r.puede ? 'on' : ''}">2 Resumen y firma</span><span id="paso3">3 Validación</span></div>
      <div class="sem ${sem}"><span class="luz"></span><div><h3>${tit}</h3><p>${esc(sub)}</p></div></div>
      ${r.bloqueos.length || r.avisos.length ? `<div class="card"><h2>Antes de firmar</h2>${r.bloqueos.map(hz).join('')}${r.avisos.map(hz).join('')}</div>` : ''}
      ${r.puede ? `
      <div class="card"><h2>Resumen claro para el talento</h2><p class="ayuda">Lo que el talento lee antes de firmar, sin lenguaje jurídico.</p>
        <ul class="resumen">${r.resumen.map(x => `<li>${pend(x)}</li>`).join('')}</ul>
        <div class="firma"><label class="chk" style="margin:0"><input type="checkbox" id="leido"> ${esc(p.talento)} leyó el resumen y acepta firmar</label></div></div>
      <div class="card doc"><h3>CONTRATO DE MANDATO PARA LA ADMINISTRACIÓN DE DERECHOS</h3>
        ${r.clausulas.map(c => `<p><b>${esc(c.titulo)}.</b> ${pend(c.texto)}</p>${fund(c.fund)}`).join('')}
        <p class="aviso">${esc(r.advertencia)} Los datos en <span class="pend">[rojo]</span> faltan por llenar.</p></div>
      <div class="card"><h2>Validación del revisor</h2><p class="ayuda">Sin todas las casillas, QShow no activa las facultades.</p>
        <ul class="revisor">${r.checklist.map((x, i) => `<li><input type="checkbox" class="rv" id="rv${i}"><label for="rv${i}" style="margin:0;font-weight:500;color:var(--gra)">${esc(x)}</label></li>`).join('')}</ul>
        <p class="estado" id="estado"></p>
        <div class="acciones"><button class="btn o" id="json">Descargar expediente (JSON)</button><button class="btn o" id="imprimir">Imprimir</button></div></div>` : ''}
    </div>`;
    if (!r.puede) return;
    const actualizar = () => {
      const listos = [...document.querySelectorAll('.rv')].every(c => c.checked) && $('leido').checked;
      $('estado').textContent = listos ? '✓ Facultades activas: la obra pasa a la etapa D (reportes).' : 'Pendiente: faltan la lectura del resumen o casillas del revisor.';
      $('estado').style.color = listos ? 'var(--ver)' : 'var(--amb)';
      $('paso3').className = listos ? 'on' : '';
    };
    document.querySelectorAll('.rv, #leido').forEach(c => c.onchange = actualizar);
    actualizar();
    $('imprimir').onclick = () => print();
    $('json').onclick = () => {
      const blob = new Blob([JSON.stringify({ obra, diagnostico: diag, parametros: p, contrato: r }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `QShow_contrato_${(obra.titulo || 'obra').replace(/[^\wáéíóúñ]+/gi, '_')}.json`; a.click();
    };
  }
  $('socioSGC').onchange = () => { $('boxApoderado').style.display = $('socioSGC').value === 'si' ? 'block' : 'none'; };
  $('armar').onclick = armar;
})();
