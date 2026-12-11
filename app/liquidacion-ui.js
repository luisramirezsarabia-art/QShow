/* QShow · Etapa E · interfaz de liquidación y pago (datos ficticios) */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = QShowLiquidacion;
  const K = { obra: 'qshow.etapaB.obra', cruce: 'qshow.etapaD.cruce', config: 'qshow.etapaE.config', registro: 'qshow.etapaE.registro', fracciones: 'qshow.etapaE.fracciones' };
  const leerLS = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const guardarLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento local */ } };
  const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  const propio = (o, k) => obj(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
  const TOPE = { filas: 5000, autores: 200, grabaciones: 200, tabla: 300 };
  const norm = s => String(s == null ? '' : s).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');

  /* ---------- datos ficticios ---------- */
  const OBRA_EJEMPLO = {
    titulo: 'Flor de mi corazón', iswc: 'T-034.524.680-1', registro: '03-2026-000000000001-01 (ficticio)', encargo: false,
    autores: [{ nombre: 'Ana Ruiz', rol: 'letra', pct: 60 }, { nombre: 'Beto Lara', rol: 'música', pct: 40 }],
    grabaciones: [{ version: 'Original', interprete: 'Ana Ruiz', productor: 'Sello Demo, S.A.', isrc: 'MX-A12-24-00001', anio: 2024 }]
  };
  const CRUCE_EJEMPLO = {
    moneda: 'MXN',
    filas: [
      { isrc: 'MX-A12-24-00001', titulo: 'Flor de mi corazón', plataforma: 'Plataforma Demo Streaming', periodo: '2026-10', monto: '1234.5678', uso: 'puesta_a_disposicion', cobrado: true, fechaCobro: '2026-12-08' },
      { isrc: 'MX-A12-24-00001', titulo: 'Flor de mi corazón', plataforma: 'Radio Demo', periodo: '2026-T3', monto: '800.01', uso: 'comunicacion_publica', cobrado: true, fechaCobro: '2026-12-08' },
      { iswc: 'T-034.524.680-1', titulo: 'Flor de mi corazón', plataforma: 'Usuario Demo (pago directo por comunicación pública)', periodo: '2026-T3', monto: '1000.00', uso: 'comunicacion_publica', cobrado: true, fechaCobro: '2026-12-08' },
      { iswc: 'T-034.524.680-1', titulo: 'Flor de mi corazón', plataforma: 'Plataforma Demo Streaming', periodo: '2026-10', monto: '333.33', uso: 'reproduccion', cobrado: false },
      { isrc: 'MX-ZZZ-24-99999', titulo: 'Otra canción (no es de esta obra)', plataforma: 'Plataforma Demo Streaming', periodo: '2026-10', monto: '75.50', uso: 'puesta_a_disposicion', cobrado: true },
      { isrc: 'MX-A12-24-00001', titulo: 'Flor de mi corazón', plataforma: 'Plataforma Extranjera Demo', periodo: '2026-10', monto: '150.125', moneda: 'USD', uso: 'puesta_a_disposicion', cobrado: true, fechaCobro: '2026-12-09' },
      { iswc: 'T-034.524.680-1', titulo: 'Flor de mi corazón', plataforma: 'Plataforma Extranjera Demo', periodo: '2026-10', monto: '45.67', moneda: 'USD', uso: 'puesta_a_disposicion', cobrado: true, fechaCobro: '2026-12-09' }
    ]
  };
  const CONFIG_EJEMPLO = {
    talentos: {
      'Ana Ruiz': { mandato: true, comision: '20', cuentaValidada: true, derechos: ['autor', 'interprete'], diasPago: '5' },
      'Beto Lara': { mandato: true, comision: '20', cuentaValidada: false, derechos: ['autor'], diasPago: '5' },
      'Sello Demo, S.A.': { mandato: false, comision: '', cuentaValidada: false, derechos: [], diasPago: '' }
    },
    pactos: { 'MX-A12-24-00001': '25' }
  };

  /* ---------- estado ---------- */
  // Lo leído de localStorage puede venir de otra etapa con otra forma: se valida antes de usarlo.
  const avisosCarga = [];
  function sanearObra(o) {
    if (!obj(o) || !o.titulo) return null;
    const lista = (v, tope, nombre) => {
      if (v == null) return [];
      if (!Array.isArray(v)) { avisosCarga.push(`La obra guardada trae ${nombre} con un formato no válido: se ignoraron.`); return []; }
      const ok = v.filter(obj);
      if (ok.length > tope) { avisosCarga.push(`La obra guardada trae más de ${tope} ${nombre}: no se liquida hasta depurarla.`); return null; }
      return ok;
    };
    const autores = lista(o.autores, TOPE.autores, 'autores'), grabaciones = lista(o.grabaciones, TOPE.grabaciones, 'grabaciones');
    if (!autores || !grabaciones) return null;
    return Object.assign({}, o, { autores, grabaciones });
  }
  let obra = sanearObra(leerLS(K.obra)), obraEjemplo = false;
  if (!obra) { obra = OBRA_EJEMPLO; obraEjemplo = true; }
  let cruce = leerLS(K.cruce), origen = cruce ? 'D' : '';
  let config = Object.assign({ talentos: {}, pactos: {}, iva: '16', retenciones: null }, obj(leerLS(K.config)) ? leerLS(K.config) : {});
  if (!obj(config.talentos)) config.talentos = {};
  if (!obj(config.pactos)) config.pactos = {};
  if (typeof config.iva !== 'string' && typeof config.iva !== 'number') config.iva = '16';
  if (!Array.isArray(config.retenciones) || !config.retenciones.every(obj)) config.retenciones = null;
  // Saldos de fracciones de pagos ya pagados: { id: { pagos: [{ periodos, huella, entrada, salida }] } } (sólo textos decimales).
  const DEC_OK = /^\d{1,12}(\.\d{1,10})?$/;
  let fracciones = leerLS(K.fracciones);
  const CLAVE_OK = k => k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
  const listaPagos = x => obj(x) ? (Array.isArray(x.pagos) ? x.pagos : [x]).filter(obj).slice(-500) : [];
  const periodosOk = x => Array.isArray(x.periodos) ? x.periodos.filter(y => typeof y === 'string').slice(0, 100) : [];
  fracciones = obj(fracciones) ? Object.fromEntries(Object.keys(fracciones).filter(CLAVE_OK).map(k => [k, { pagos: listaPagos(fracciones[k])
    .filter(x => DEC_OK.test(String(x.entrada)) && DEC_OK.test(String(x.salida)) && typeof x.huella === 'string')
    .map(x => ({ periodos: periodosOk(x), huella: x.huella, entrada: x.entrada, salida: x.salida })) }]).filter(([, v]) => v.pagos.length)) : {};
  let registro = leerLS(K.registro);
  registro = obj(registro) ? Object.fromEntries(Object.keys(registro).filter(CLAVE_OK).map(k => [k, { pagos: listaPagos(registro[k]).filter(x => typeof x.huella === 'string')
    .map(x => ({ periodos: periodosOk(x), huella: x.huella, revisores: Array.isArray(x.revisores) ? x.revisores.filter(y => typeof y === 'string').slice(0, 2) : [], comprobante: typeof x.comprobante === 'string' ? x.comprobante : '' })) }]).filter(([, v]) => v.pagos.length)) : {};
  let res = null;

  const titulares = () => {
    const m = new Map();
    const add = (n, tipo) => { if (!norm(n)) return; const k = norm(n); if (!m.has(k)) m.set(k, { nombre: String(n).trim(), tipos: new Set() }); m.get(k).tipos.add(tipo); };
    (obra.autores || []).forEach(a => add(a.nombre, 'autor'));
    (obra.grabaciones || []).forEach(g => { add(g.interprete, 'intérprete'); add(g.productor, 'productor'); });
    return [...m.values()];
  };

  /* ---------- formulario ---------- */
  function pintarFuentes() {
    const f = L.normalizarCruce(cruce);
    const monedas = [...new Set(f.filas.map(x => String(x.moneda || f.moneda || '').toUpperCase()).filter(Boolean))];
    $('fuentes').innerHTML = `
      <div class="fuente"><span class="luz" style="background:${obraEjemplo ? '#E59A12' : 'var(--ver)'}"></span><div><b>Obra (etapa B):</b> ${esc(obra.titulo)}${obraEjemplo ? ' · obra de ejemplo: no hay diagnóstico guardado' : ''}</div></div>
      <div class="fuente"><span class="luz" style="background:${f.filas.length ? 'var(--ver)' : 'var(--rojo)'}"></span><div><b>Cruce de reportes (etapa D):</b> ${f.error ? esc(f.error) : f.filas.length ? `${f.filas.length} fila(s) · ${esc(monedas.join(', ') || 'sin moneda')} · ${origen === 'D' ? 'de la etapa D' : 'ejemplo ficticio'}` : 'sin datos: carga el ejemplo o genera el cruce en la etapa D'}</div></div>
      ${avisosCarga.map(a => `<div class="fuente"><span class="luz" style="background:var(--rojo)"></span><div>${esc(a)}</div></div>`).join('')}`;
    $('filas').innerHTML = f.filas.length ? `<table class="t"><thead><tr><th>#</th><th>Identificador</th><th>Plataforma</th><th>Periodo</th><th>Uso</th><th class="m">Monto</th><th>Cobrado</th><th>Recibió</th></tr></thead><tbody>${f.filas.slice(0, TOPE.tabla).map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.isrc || x.iswc || x.titulo)}</td><td>${esc(x.plataforma)}</td><td>${esc(x.periodo)}</td><td>${esc(x.uso)}</td><td class="m">${esc(x.monto)} ${esc(x.moneda || f.moneda)}</td><td>${x.cobrado === true ? '✓ ' + esc(x.fechaCobro || '') : '—'}</td><td>${esc(L.RECEPTORES[String(x.receptor || 'qshow').toLowerCase()] || x.receptor)}</td></tr>`).join('')}</tbody></table>${f.filas.length > TOPE.tabla ? `<p class="ayuda">Se muestran las primeras ${TOPE.tabla} de ${f.filas.length} filas.</p>` : ''}` : '';
  }

  function pintarConfig() {
    const ts = titulares();
    $('talentos').innerHTML = `<table class="t"><thead><tr><th>Titular</th><th>Comisión %</th><th>Mandato firmado</th><th>Apoderado (socio de sociedad de gestión)</th><th>Derechos que cubre</th><th>Plazo de pago (días hábiles)</th><th>Vigencia del mandato</th><th>Cuenta validada</th></tr></thead><tbody>${ts.map((t, i) => {
      const c = obj(propio(config.talentos, t.nombre)) ? propio(config.talentos, t.nombre) : {};
      return `<tr data-t="${i}"><td><b>${esc(t.nombre)}</b><br><span class="ayuda" style="margin:0">${esc([...t.tipos].join(', '))}</span></td>
        <td><input data-k="comision" inputmode="decimal" value="${esc(c.comision)}" placeholder="20" aria-label="Comisión de ${esc(t.nombre)}" style="width:80px"></td>
        <td><input type="checkbox" data-k="mandato" ${c.mandato ? 'checked' : ''} aria-label="Mandato firmado de ${esc(t.nombre)}"></td>
        <td><input data-k="apoderado" value="${esc(c.apoderado)}" placeholder="Sólo si cobra un apoderado" aria-label="Apoderado de ${esc(t.nombre)}" style="width:170px"></td>
        <td style="white-space:nowrap">${['autor', 'interprete', 'productor'].map(d => `<label class="chk" style="margin:0 8px 0 0;display:inline-flex;gap:4px;font-size:12px"><input type="checkbox" data-der="${d}" ${Array.isArray(c.derechos) && c.derechos.includes(d) ? 'checked' : ''} aria-label="${esc(L.TIPOS[d])} en el mandato de ${esc(t.nombre)}">${esc(L.TIPOS[d].split(' ')[0])}</label>`).join('')}</td>
        <td><input data-k="diasPago" inputmode="numeric" value="${esc(c.diasPago)}" placeholder="Cláusula 7a" aria-label="Plazo de pago de ${esc(t.nombre)}" style="width:90px"></td>
        <td style="white-space:nowrap"><input type="date" data-k="vigenciaInicio" value="${esc(c.vigenciaInicio)}" aria-label="Inicio de vigencia del mandato de ${esc(t.nombre)}" style="width:140px"> a <input type="date" data-k="vigenciaFin" value="${esc(c.vigenciaFin)}" aria-label="Fin de vigencia del mandato de ${esc(t.nombre)}" style="width:140px"></td>
        <td><input type="checkbox" data-k="cuentaValidada" ${c.cuentaValidada ? 'checked' : ''} aria-label="Cuenta validada de ${esc(t.nombre)}"></td></tr>`;
    }).join('')}</tbody></table>`;
    const gs = (obra.grabaciones || []).filter(g => g && g.isrc);
    $('pactos').innerHTML = gs.length ? `<table class="t"><thead><tr><th>Grabación</th><th>% del intérprete</th></tr></thead><tbody>${gs.map(g => `<tr><td><b>${esc(g.version || 'Grabación')}</b><br><span class="ayuda" style="margin:0">ISRC ${esc(g.isrc)} · ${esc(g.interprete || 'sin intérprete')} / ${esc(g.productor || 'sin productor')}</span></td>
      <td><input data-isrc="${esc(g.isrc)}" inputmode="decimal" value="${esc(propio(config.pactos, g.isrc))}" placeholder="Sin pacto" aria-label="Porcentaje del intérprete en ${esc(g.version)}" style="width:110px"></td></tr>`).join('')}</tbody></table>` : '<p class="ayuda">La obra no tiene grabaciones con ISRC.</p>';
    $('iva').value = config.iva == null ? '16' : config.iva;
    const rs = config.retenciones || L.RETENCIONES_BASE;
    $('retenciones').innerHTML = `<table class="t"><thead><tr><th>Renglón</th><th>Tasa %</th><th>Base</th><th>Activa</th></tr></thead><tbody>${rs.map((r, i) => `<tr data-r="${i}"><td><b>${esc(r.nombre)}</b></td>
      <td><input data-k="tasa" inputmode="decimal" value="${esc(r.tasa)}" placeholder="Por validar" aria-label="Tasa de ${esc(r.nombre)}" style="width:100px"></td>
      <td><select data-k="base" aria-label="Base de ${esc(r.nombre)}"><option value="bruto" ${r.base !== 'bruto_menos_comision' ? 'selected' : ''}>Bruto</option><option value="bruto_menos_comision" ${r.base === 'bruto_menos_comision' ? 'selected' : ''}>Bruto menos comisión</option></select></td>
      <td><input type="checkbox" data-k="activa" ${r.activa && r.id !== 'iva_ret' && r.id !== 'extranjero' ? 'checked' : ''} ${r.id === 'iva_ret' || r.id === 'extranjero' ? 'disabled title="No se descuenta en este MVP"' : ''} aria-label="Activar ${esc(r.nombre)}"></td></tr><tr><td colspan="4" class="nota" style="border-bottom:1px solid var(--lin)">${esc(r.nota)}</td></tr>`).join('')}</tbody></table>`;
  }

  function leerConfig() {
    const ts = titulares();
    const talentos = Object.create(null);
    document.querySelectorAll('#talentos tr[data-t]').forEach(tr => {
      const t = ts[+tr.dataset.t]; if (!t) return;
      talentos[t.nombre] = { comision: tr.querySelector('[data-k=comision]').value.trim(), mandato: tr.querySelector('[data-k=mandato]').checked, cuentaValidada: tr.querySelector('[data-k=cuentaValidada]').checked,
        derechos: [...tr.querySelectorAll('[data-der]')].filter(x => x.checked).map(x => x.dataset.der), diasPago: tr.querySelector('[data-k=diasPago]').value.trim(),
        vigenciaInicio: tr.querySelector('[data-k=vigenciaInicio]').value, vigenciaFin: tr.querySelector('[data-k=vigenciaFin]').value };
      const ap = tr.querySelector('[data-k=apoderado]').value.trim();
      Object.assign(talentos[t.nombre], { apoderado: ap, viaApoderado: !!ap });
    });
    const pactos = Object.create(null);
    document.querySelectorAll('#pactos input[data-isrc]').forEach(i => { if (i.value.trim()) pactos[i.dataset.isrc] = i.value.trim(); });
    const base = config.retenciones || L.RETENCIONES_BASE;
    const retenciones = [...document.querySelectorAll('#retenciones tr[data-r]')].map(tr => Object.assign({}, base[+tr.dataset.r], {
      tasa: tr.querySelector('[data-k=tasa]').value.trim(), base: tr.querySelector('[data-k=base]').value, activa: tr.querySelector('[data-k=activa]').checked
    }));
    config = { talentos: Object.assign({}, talentos), pactos: Object.assign({}, pactos), iva: $('iva').value.trim(), retenciones };
    guardarLS(K.config, config);
    return config;
  }

  /* ---------- resultado ---------- */
  const f = c => L.fmt(c);
  const SEM = { rojo: 'Hay montos que no se pueden repartir', ambar: 'Liquidación con puntos por revisar', verde: 'Liquidación en orden' };
  const fund = arr => arr && arr.length ? `<details><summary>Fundamento: ${arr.map(x => esc(x.cita)).join(' · ')}</summary>${arr.map(x => `<p><b>${esc(x.cita)}.</b> ${esc(x.texto)}</p>`).join('')}</details>` : '';

  function liquidar() {
    const c = leerConfig();
    const nf = L.normalizarCruce(cruce).filas.length;
    if (nf > TOPE.filas) return error(`El cruce trae ${nf} filas; este MVP liquida hasta ${TOPE.filas} por corrida. Divide el cruce por periodo o plataforma.`);
    try {
      res = L.liquidarConSaldos({ obra, cruce, talentos: c.talentos, pactos: c.pactos, ivaComision: c.iva, retenciones: c.retenciones }, fracciones);
      L.aplicarRegistro(res, registro);
      pintar();
    } catch (e) { res = null; error('No se pudo liquidar: ' + (e && e.message ? e.message : 'error inesperado') + '. Revisa los datos de entrada.'); }
  }
  function error(m) {
    $('res').innerHTML = `<div class="card"><div class="hz rojo"><b>Liquidación detenida</b><p>${esc(m)}</p></div></div>`;
  }

  function pintar(ecNombre, ocultar) {
    res.resumen.forEach(m => { m.porPagar = res.pagos.filter(p => p.moneda === m.moneda && p.estado !== 'pendiente' && p.estado !== 'pagado').reduce((t, p) => t + p.neto, 0); });
    res.alertas = L.alertasVigentes(res);
    const rojos = res.alertas.filter(a => a.nivel === 'rojo').length, ambar = res.alertas.length - rojos;
    const sem = rojos ? 'rojo' : ambar ? 'ambar' : 'verde';
    const resumen = res.resumen.map(m => `<div class="card"><h2><span class="mon">${esc(m.moneda)}</span>Resumen en ${esc(m.moneda)}</h2>
      <div class="tabla-w"><table class="t"><tbody>
        <tr><td>Total reportado (exacto)</td><td class="m">${esc(m.totalExacto)}</td></tr>
        <tr><td>· Cobro confirmado</td><td class="m">${esc(m.cobradoExacto)}</td></tr>
        <tr><td>· Reportado, por cobrar</td><td class="m">${esc(m.porCobrarExacto)}</td></tr>
        <tr><td>Repartido a titulares</td><td class="m">${f(m.repartido)}</td></tr>
        <tr><td>Sin repartir</td><td class="m">${f(m.sinRepartir)}</td></tr>
        <tr class="frac"><td>Fracciones por truncado: saldo a favor de los titulares, que debe entregárseles (CCF, art. 2570). No es ingreso de QShow; se lleva por titular y se arrastra al siguiente periodo</td><td class="m">${esc(m.fraccionesExacto)}</td></tr>
        <tr class="tot"><td>Cuadre</td><td class="m">${m.cuadra ? '✓ cuadra exacto' : '✗ no cuadra'}</td></tr>
        <tr><td>Bruto de talentos administrados (cobrado)</td><td class="m">${f(m.bruto)}</td></tr>
        <tr><td>Comisiones de QShow</td><td class="m">${f(m.comision)}</td></tr>
        <tr><td>IVA de las comisiones</td><td class="m">${f(m.iva)}</td></tr>
        <tr><td>Retenciones</td><td class="m">${f(m.retenciones)}</td></tr>
        <tr class="tot"><td>Neto a talentos</td><td class="m">${f(m.neto)}</td></tr>
        <tr><td>Neto en revisión o autorizado, aún sin pagar</td><td class="m">${f(m.porPagar)}</td></tr>
        ${m.porCobrarMandante ? `<tr><td>Comisión e IVA por cobrar a mandantes (cobró su apoderado)</td><td class="m">${f(m.porCobrarMandante)}</td></tr>` : ''}
      </tbody></table></div></div>`).join('');
    const alertas = res.alertas.length ? `<div class="card"><h2>Alertas (${res.alertas.length})</h2>${res.alertas.map(a => `<div class="hz ${esc(a.nivel)}"><b>${esc(a.titulo)}</b><p>${esc(a.detalle)}</p>${fund(a.fund)}</div>`).join('')}</div>` : '';
    const pagos = res.pagos.map(p => {
      const ret = p.retenciones.length ? f(p.retencionTotal) : '0.00';
      let acc = '';
      if (p.estado === 'por_revisar' || p.estado === 'en_revision') acc = `<div class="acc-pago"><input data-rev="${esc(p.id)}" placeholder="Nombre del revisor ${p.revisores.length + 1}" aria-label="Revisor"><button class="btn" data-accion="revisar" data-id="${esc(p.id)}">Registrar revisión</button></div>`;
      if (p.estado === 'autorizado') acc = `<div class="acc-pago"><input type="file" data-comp="${esc(p.id)}" accept=".pdf,.png,.jpg,.jpeg,.xml" aria-label="Comprobante (sólo se guarda el nombre)"><button class="btn" data-accion="pagar" data-id="${esc(p.id)}">Marcar pagado</button></div>`;
      return `<div class="pago"><div class="cab"><div><span class="mon">${esc(p.moneda)}</span><b>${esc(p.nombre)}</b></div><span class="chip ${esc(p.estado)}">${esc(L.ESTADOS[p.estado])}</span></div>
        <div class="cifras"><div><span>Bruto cobrado</span><b>${f(p.bruto)}</b></div><div><span>Comisión ${esc(p.comisionPct || '')} + IVA</span><b>${f(p.comision + p.iva)}</b></div><div><span>Retenciones</span><b>${ret}</b></div><div><span>Neto</span><b>${f(p.neto)}</b></div></div>
        ${p.porCobrar ? `<div class="revs">Reportado por cobrar (no se paga ni causa comisión): ${f(p.porCobrar)}</div>` : ''}
        ${p.noAdministrado ? `<div class="revs">Fuera del mandato (no administrado): ${f(p.noAdministrado)}${p.cobradoSinMandato ? ` · de ello ya cobrado: ${f(p.cobradoSinMandato)}, a entregar o devolver` : ''}</div>` : ''}
        ${p.porCobrarMandante ? `<div class="revs">Vía apoderado: ${esc(p.porCobrarMandante.nota)} Comisión ${f(p.porCobrarMandante.comision)} + IVA ${f(p.porCobrarMandante.iva)} sobre ${f(p.porCobrarMandante.base)}.</div>` : ''}
        ${p.vence ? `<div class="revs" style="${p.vencido && p.estado !== 'pagado' ? 'color:var(--rojo);font-weight:700' : ''}">Plazo de pago: ${esc(p.vence)} (${esc(p.diasPago)} días hábiles desde el cobro)${p.vencido && p.estado !== 'pagado' ? ' · VENCIDO' : ''}</div>` : ''}
        <div class="revs">${p.fraccionesAplicadas ? `Fracciones acumuladas sumadas al bruto: ${f(p.fraccionesAplicadas)} · ` : ''}Saldo en fracciones a su favor: ${esc(p.saldoFraccionesExacto)}</div>
        ${p.motivos.length ? `<ul class="motivos">${p.motivos.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
        ${p.revisores.length ? `<div class="revs">Revisó: ${p.revisores.map(esc).join(' · ')}</div>` : ''}
        ${p.comprobante ? `<div class="revs">Comprobante: ${esc(p.comprobante)}</div>` : ''}
        ${acc}<div class="err" id="err-${esc(p.id)}" role="alert"></div></div>`;
    }).join('');
    const nombres = [...new Map(res.pagos.map(p => [p.clave, p.nombre])).values()];
    const sel = nombres.find(n => norm(n) === norm(ecNombre)) || nombres[0];
    $('res').innerHTML = `<div class="anim">
      <div class="sem ${sem}"><span class="luz"></span><div><h3>${SEM[sem]}</h3><p><b>${esc(res.obra || 'Sin obra')}</b> · ${res.resumen.length} moneda(s) · ${res.pagos.length} pago(s) · ${res.alertas.length} alerta(s)</p></div></div>
      ${resumen}${alertas}
      <div class="card"><h2>Pagos por talento y moneda</h2><p class="ayuda">Se registran dos nombres de revisor distintos (MVP sin autenticación de usuarios: es una simulación del control, no un control real). Después se adjunta el comprobante: sólo se guarda el nombre del archivo, sin su contenido, así que no lo pongas con datos personales ni bancarios.</p>${pagos || '<p class="ayuda">No hay pagos: revisa las alertas.</p>'}</div>
      <div class="card"><h2>Avisos fiscales</h2><ul class="resumen" style="font-size:12.5px;margin-left:16px">${L.AVISOS_FISCALES.map(a => `<li>${esc(a)}</li>`).join('')}</ul><p class="aviso">${esc(res.advertencia)} Motor v${esc(res.version)} · ${esc(new Date().toLocaleString('es-MX'))}</p></div>
      ${nombres.length ? `<div class="card" id="ecCard"><h2>Estado de cuenta del talento</h2>
        <div class="ec-ctl"><select id="ecSel" aria-label="Talento">${nombres.map(n => `<option value="${esc(norm(n))}" ${n === sel ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
          <label class="chk"><input type="checkbox" id="ecOcultar" ${ocultar ? 'checked' : ''}> Ocultar porcentajes</label>
          <button class="btn o" id="ecImprimir">Imprimir estado de cuenta</button><button class="btn o" id="ecJson">Estado de cuenta (JSON)</button><button class="btn o" id="json">Liquidación completa (JSON, uso interno)</button></div>
        <div id="ec"></div></div>` : ''}
    </div>`;
    if (nombres.length) {
      const render = () => pintarEC($('ecSel').value, $('ecOcultar').checked);
      $('ecSel').onchange = render; $('ecOcultar').onchange = render;
      $('ecImprimir').onclick = () => { document.body.classList.add('solo-ec'); print(); setTimeout(() => document.body.classList.remove('solo-ec'), 1500); };
      $('json').onclick = descargar;
      $('ecJson').onclick = () => bajar(L.estadoDeCuenta(res, $('ecSel').value, { ocultarPorcentajes: $('ecOcultar').checked }), 'estado_de_cuenta_' + $('ecSel').value);
      render();
    }
  }

  function pintarEC(nombre, ocultar) {
    const ec = L.estadoDeCuenta(res, nombre, { ocultarPorcentajes: ocultar });
    $('ec').innerHTML = `<div class="ec">
      <div class="ec-cab"><div><h3>Estado de cuenta</h3><div class="ayuda" style="margin:0">${esc(ec.talento)} · Obra "${esc(ec.obra)}" · ${esc(new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }))}</div></div><img src="img/qshow-logo.jpg" alt="¿QShow?"></div>
      ${ec.monedas.map(m => `<h4><span class="mon">${esc(m.moneda)}</span>Estado: ${esc(m.estado)}</h4>
        <div class="tabla-w"><table class="t"><thead><tr><th>Concepto</th>${ocultar ? '' : '<th class="m">Participación</th>'}<th class="m">Monto</th></tr></thead><tbody>
        ${m.renglones.map(r => `<tr><td><b>${esc(r.concepto)}</b><br><span class="ayuda" style="margin:0">${esc(r.detalle)}<br>${r.totalCubeta ? `Del renglón reportado de ${esc(r.totalCubeta)} · fila(s) ${esc(r.filas.join(', '))}` : ''}${r.fechaCobro ? ' · cobrado el ' + esc(r.fechaCobro) : ''}${r.cobradoPor ? ' · ' + esc(r.cobradoPor) : ''}</span></td>${ocultar ? '' : `<td class="m">${esc(r.participacion)}</td>`}<td class="m">${esc(r.monto)}</td></tr>`).join('') || `<tr><td colspan="${ocultar ? 2 : 3}">Sin cobros confirmados en este periodo.</td></tr>`}
        <tr class="tot"><td${ocultar ? '' : ' colspan="2"'}>Total cobrado a tu favor</td><td class="m">${esc(m.bruto)}</td></tr>
        ${m.deducciones.map(d => `<tr><td${ocultar ? '' : ' colspan="2"'}>Menos: ${esc(d.concepto)}</td><td class="m">${esc(d.monto)}</td></tr>`).join('')}
        <tr class="tot"><td${ocultar ? '' : ' colspan="2"'}>Neto a pagar</td><td class="m">${esc(m.neto)} ${esc(m.moneda)}</td></tr>
        </tbody></table></div>
        <p class="revs">Saldo en fracciones a tu favor: ${esc(m.saldoFracciones)} ${esc(m.moneda)} (se acumula de un periodo a otro).${m.vence ? ' Fecha límite de pago: ' + esc(m.vence) + '.' : ''}</p>
        ${m.porCobrarMandante ? `<p class="revs">${esc(m.porCobrarMandante.nota)} Sobre ${esc(m.porCobrarMandante.base)}: ${m.porCobrarMandante.comision ? 'comisión ' + esc(m.porCobrarMandante.comision) + ' + IVA ' + esc(m.porCobrarMandante.iva) + ' = ' : ''}${esc(m.porCobrarMandante.total)} ${esc(m.moneda)}.</p>` : ''}
        ${m.porCobrar ? `<p class="revs">Reportado, aún por cobrar: ${esc(m.porCobrar)} ${esc(m.moneda)}. Se liquidará cuando se reciba.</p>` : ''}
        ${m.motivos.length ? `<ul class="motivos">${m.motivos.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${m.comprobante ? `<p class="revs">Pagado. Comprobante: ${esc(m.comprobante)}</p>` : ''}`).join('')}
      <p class="pie">${esc(ec.nota)} QShow administra tus derechos por mandato: no los compra ni los cede. ${esc(ec.rendicion)} ⚖️ VALIDAR. Datos ficticios.</p></div>`;
  }

  // Exportación interna: sólo la liquidación y la identificación de la obra (no se vuelcan los datos crudos de otras etapas).
  function descargar() {
    bajar({ uso: 'INTERNO de QShow: contiene los pagos de todos los titulares. No se envía a un talento; para él, usa su estado de cuenta.', obra: { titulo: obra.titulo, iswc: obra.iswc || '' }, liquidacion: res }, 'liquidacion_' + (obra.titulo || 'obra'));
  }
  function bajar(datos, nombre) {
    const blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `QShow_${String(nombre).replace(/[^\wáéíóúñ]+/gi, '_').slice(0, 80)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ---------- acciones de pago ---------- */
  $('res').addEventListener('click', ev => {
    const b = ev.target.closest('[data-accion]'); if (!b || !res) return;
    const id = b.dataset.id, i = res.pagos.findIndex(p => p.id === id); if (i < 0) return;
    const sel = $('ecSel') ? $('ecSel').value : null, oc = $('ecOcultar') ? $('ecOcultar').checked : false;
    const campo = sel2 => [...document.querySelectorAll(sel2)].find(x => (x.dataset.rev || x.dataset.comp) === id);
    let r;
    if (b.dataset.accion === 'revisar') r = L.revisar(res.pagos[i], (campo('[data-rev]') || {}).value);
    else { const inp = campo('[data-comp]'); r = L.pagar(res.pagos[i], inp && inp.files && inp.files[0] ? inp.files[0].name : ''); }
    if (!r.ok) { const e = [...document.querySelectorAll('.err')].find(x => x.id === 'err-' + id); if (e) e.textContent = r.error; return; }
    res.pagos[i] = r.pago;
    registro = L.registroDe(res, registro);
    guardarLS(K.registro, registro);
    if (r.pago.estado === 'pagado') { fracciones = L.fraccionesDe(res, fracciones); guardarLS(K.fracciones, fracciones); }
    pintar(sel, oc);
  });
  addEventListener('afterprint', () => document.body.classList.remove('solo-ec'));

  /* ---------- eventos ---------- */
  $('ejemplo').onclick = () => {
    cruce = JSON.parse(JSON.stringify(CRUCE_EJEMPLO)); origen = 'ejemplo';
    if (obraEjemplo || norm(obra.titulo) === norm(OBRA_EJEMPLO.titulo)) config = Object.assign({ iva: '16', retenciones: null }, JSON.parse(JSON.stringify(CONFIG_EJEMPLO)));
    pintarFuentes(); pintarConfig(); liquidar();
  };
  $('usarD').onclick = () => {
    cruce = leerLS(K.cruce); origen = cruce ? 'D' : '';
    pintarFuentes();
    if (!cruce) $('res').innerHTML = '<div class="card vacio"><img src="img/qshow-icono.jpg" alt=""><p><b>La etapa D todavía no guarda un cruce.</b><br>Carga el cruce de ejemplo para ver la liquidación.</p></div>';
    else liquidar();
  };
  $('borrarReg').onclick = () => { registro = {}; guardarLS(K.registro, registro); fracciones = {}; guardarLS(K.fracciones, fracciones); if (res) liquidar(); };
  $('liquidar').onclick = liquidar;

  pintarFuentes(); pintarConfig();
  if (cruce) liquidar();
})();
