// Pruebas de la liquidación (etapa E): node app/test/liquidacion.test.js
const assert = require('assert');
const L = require('../liquidacion.js');
const M = require('../motor.js');
const C = require('../contrato.js');
let ok = 0;
const t = (nombre, fn) => { fn(); ok++; console.log('✓', nombre); };
const hoy = new Date('2026-12-11');

const obra = () => ({
  titulo: 'Flor de mi corazón', iswc: 'T-034.524.680-1', registro: '03-2026-000000000001-01',
  autores: [{ nombre: 'Ana Ruiz', rol: 'letra', pct: 60 }, { nombre: 'Beto Lara', rol: 'música', pct: 40 }],
  grabaciones: [{ version: 'Original', interprete: 'Ana Ruiz', productor: 'Sello Demo, S.A.', isrc: 'MX-A12-24-00001', anio: 2024 }]
});
const talento = (extra) => Object.assign({ mandato: true, comision: '20', cuentaValidada: true, derechos: ['autor', 'interprete', 'productor'] }, extra || {});
const fila = (x) => Object.assign({ iswc: 'T-034.524.680-1', plataforma: 'Plataforma Demo', periodo: '2026-10', uso: 'comunicacion_publica', cobrado: true }, x);
const pago = (r, nombre, moneda) => r.pagos.find(p => p.nombre === nombre && p.moneda === (moneda || 'MXN'));
const res = (filas, extra) => L.liquidar(Object.assign({ obra: obra(), cruce: { moneda: 'MXN', filas }, talentos: { 'Ana Ruiz': talento(), 'Beto Lara': talento(), 'Sello Demo, S.A.': talento() } }, extra || {}));

/* ---------- números ---------- */
t('Montos exactos: texto, número y rechazo de formatos ambiguos', () => {
  assert.strictEqual(L.aUnidades('1234.5678'), 12345678000000n);
  assert.strictEqual(L.aUnidades(0.1), 1000000000n);
  assert.strictEqual(L.aUnidades('-5'), null);
  assert.strictEqual(L.aUnidades('1,000.00'), null);
  assert.strictEqual(L.aUnidades('1e3'), null);
  assert.strictEqual(L.aUnidades('0.12345678901'), null);
  assert.strictEqual(L.fmt(123456789), '1,234,567.89');
  assert.strictEqual(L.fmtExacto(L.aUnidades('0.0099')), '0.0099');
});

/* ---------- truncado y fracciones ---------- */
t('Truncado al centavo: 100.00 entre 33.3333/33.3333/33.3334 da 33.33 c/u y 0.01 de fracciones', () => {
  const o = obra();
  o.autores = [{ nombre: 'Ana Ruiz', rol: 'letra y música', pct: '33.3333' }, { nombre: 'Beto Lara', rol: 'letra y música', pct: '33.3333' }, { nombre: 'Caro Díaz', rol: 'letra y música', pct: '33.3334' }];
  const r = L.liquidar({ obra: o, cruce: { moneda: 'MXN', filas: [fila({ monto: '100.00' })] }, talentos: { 'Ana Ruiz': talento(), 'Beto Lara': talento(), 'Caro Díaz': talento() } });
  r.pagos.forEach(p => assert.strictEqual(p.bruto, 3333));
  const m = r.resumen[0];
  assert.strictEqual(m.repartido, 9999);
  assert.strictEqual(m.fraccionesExacto, '0.01');
  assert.strictEqual(m.fraccionesCentavos, 1);
  assert.ok(m.cuadra);
});
t('Nunca redondea: 0.99 al 50 % da 0.49 y 0.01 a fracciones (no 0.50)', () => {
  const o = obra(); o.autores = [{ nombre: 'Ana Ruiz', pct: 50 }, { nombre: 'Beto Lara', pct: 50 }];
  const r = L.liquidar({ obra: o, cruce: { filas: [fila({ monto: '0.99', moneda: 'MXN' })] }, talentos: { 'Ana Ruiz': talento(), 'Beto Lara': talento() } });
  assert.strictEqual(pago(r, 'Ana Ruiz').bruto, 49);
  assert.strictEqual(r.resumen[0].fraccionesExacto, '0.01');
});
t('Fracción de centavo del reporte se conserva exacta en fracciones', () => {
  const r = res([fila({ monto: '10.0099' })]);
  assert.strictEqual(pago(r, 'Ana Ruiz').bruto, 600);
  assert.strictEqual(pago(r, 'Beto Lara').bruto, 400);
  assert.strictEqual(r.resumen[0].fraccionesExacto, '0.0099');
  assert.strictEqual(r.resumen[0].fraccionesCentavos, 0);
  assert.ok(r.resumen[0].cuadra);
});
t('Comisión e IVA truncados; neto = bruto − comisión − IVA', () => {
  const o = obra(); o.autores = [{ nombre: 'Ana Ruiz', pct: '33.33' }, { nombre: 'Beto Lara', pct: '66.67' }];
  const r = L.liquidar({ obra: o, cruce: { moneda: 'MXN', filas: [fila({ monto: '100.00' })] }, talentos: { 'Ana Ruiz': talento(), 'Beto Lara': talento() } });
  const a = pago(r, 'Ana Ruiz');
  assert.strictEqual(a.bruto, 3333);
  assert.strictEqual(a.comision, 666);   // 666.6 → 666
  assert.strictEqual(a.iva, 106);        // 106.56 → 106
  assert.strictEqual(a.neto, 3333 - 666 - 106);
});
t('Art. 133: comunicación pública del fonograma sin pacto, 50/50', () => {
  const r = res([fila({ isrc: 'MX-A12-24-00001', iswc: '', monto: '800.01', plataforma: 'Radio Demo' })]);
  const ana = pago(r, 'Ana Ruiz'), sello = pago(r, 'Sello Demo, S.A.');
  assert.strictEqual(ana.bruto, 40000); assert.strictEqual(sello.bruto, 40000);
  assert.ok(ana.lineas[0].pct.startsWith('50') && ana.lineas[0].fuente === 'LFDA, art. 133');
  assert.strictEqual(r.resumen[0].fraccionesExacto, '0.01');
});
t('Streaming del fonograma sin pacto: queda sin repartir', () => {
  const r = res([fila({ isrc: 'MX-A12-24-00001', monto: '500', uso: 'puesta_a_disposicion' })]);
  assert.strictEqual(r.pagos.length, 0);
  assert.strictEqual(r.resumen[0].sinRepartir, 50000);
  assert.ok(r.alertas.some(a => a.titulo.startsWith('Sin repartir')));
  const r2 = res([fila({ isrc: 'MX-A12-24-00001', monto: '500', uso: 'puesta_a_disposicion' })], { pactos: { 'MX-A12-24-00001': '25' } });
  assert.strictEqual(pago(r2, 'Ana Ruiz').bruto, 12500);
  assert.strictEqual(pago(r2, 'Sello Demo, S.A.').bruto, 37500);
});
t('El pacto general no desplaza el art. 133 en comunicación pública; un pacto específico sí', () => {
  const f = fila({ isrc: 'MX-A12-24-00001', iswc: '', monto: '100' });
  assert.strictEqual(pago(res([f], { pactos: { 'MX-A12-24-00001': '25' } }), 'Ana Ruiz').bruto, 5000);
  assert.strictEqual(pago(res([f], { pactos: { 'MX-A12-24-00001': { general: '25', comunicacion_publica: '40' } } }), 'Ana Ruiz').bruto, 4000);
});
t('Porcentajes que no suman 100: la obra no se reparte', () => {
  const o = obra(); o.autores[1].pct = 50;
  const r = L.liquidar({ obra: o, cruce: { moneda: 'MXN', filas: [fila({ monto: '10' })] } });
  assert.strictEqual(r.pagos.length, 0);
  assert.strictEqual(r.resumen[0].sinRepartir, 1000);
});
t('Reparto legal sin porcentajes (arts. 80 y 81): letra 50 %, música 50 % entre dos', () => {
  const o = obra(); o.autores = [{ nombre: 'Ana Ruiz', rol: 'letra' }, { nombre: 'Beto Lara', rol: 'música' }, { nombre: 'Caro Díaz', rol: 'música' }];
  const r = L.liquidar({ obra: o, cruce: { moneda: 'MXN', filas: [fila({ monto: '1.00' })] }, talentos: {} });
  assert.deepStrictEqual(r.pagos.map(p => [p.nombre, p.lineas[0].centavos]).sort(), [['Ana Ruiz', 50], ['Beto Lara', 25], ['Caro Díaz', 25]]);
  assert.ok(r.alertas.some(a => a.titulo === 'Reparto legal de la obra'));
});
t('Fila de otra obra: sin repartir y no entra a ningún talento', () => {
  const r = res([fila({ iswc: 'T-999.999.999-9', monto: '5' })]);
  assert.strictEqual(r.pagos.length, 0);
  assert.strictEqual(r.sinRepartir[0].centavos, 500);
});
t('Filas inválidas se rechazan con motivo y no suman', () => {
  const r = res([fila({ monto: '-3' }), fila({ monto: '1,000.00' }), fila({ monto: '10', moneda: 'pesos' }), fila({ monto: '10' })]);
  assert.strictEqual(r.rechazadas.length, 3);
  assert.strictEqual(r.resumen[0].totalCentavos, 1000);
});

/* ---------- multimoneda ---------- */
t('Multimoneda: cada moneda se liquida por separado y nunca se mezclan', () => {
  const r = res([fila({ monto: '100' }), fila({ monto: '10.5', moneda: 'USD' })]);
  assert.deepStrictEqual(r.resumen.map(m => m.moneda), ['MXN', 'USD']);
  assert.strictEqual(pago(r, 'Ana Ruiz', 'MXN').bruto, 6000);
  assert.strictEqual(pago(r, 'Ana Ruiz', 'USD').bruto, 630);
  const ec = L.estadoDeCuenta(r, 'Ana Ruiz');
  assert.deepStrictEqual(ec.monedas.map(m => m.moneda), ['MXN', 'USD']);
  r.resumen.forEach(m => assert.ok(m.cuadra));
});

/* ---------- estados del pago ---------- */
t('Cuenta no validada: el pago queda pendiente', () => {
  const r = res([fila({ monto: '100' })], { talentos: { 'Ana Ruiz': talento({ cuentaValidada: false }), 'Beto Lara': talento() } });
  assert.strictEqual(pago(r, 'Ana Ruiz').estado, 'pendiente');
  assert.ok(pago(r, 'Ana Ruiz').motivos.some(m => m.includes('cuenta bancaria')));
  assert.strictEqual(pago(r, 'Beto Lara').estado, 'por_revisar');
});
t('Sin cobro confirmado: pendiente y sin comisión', () => {
  const r = res([fila({ monto: '100', cobrado: false })]);
  const a = pago(r, 'Ana Ruiz');
  assert.strictEqual(a.estado, 'pendiente');
  assert.strictEqual(a.bruto, 0); assert.strictEqual(a.comision, 0); assert.strictEqual(a.porCobrar, 6000);
});
t('Sin mandato: pendiente y no se cobra comisión', () => {
  const r = res([fila({ monto: '100' })], { talentos: { 'Beto Lara': talento() } });
  const a = pago(r, 'Ana Ruiz');
  assert.strictEqual(a.estado, 'pendiente'); assert.strictEqual(a.comision, 0); assert.strictEqual(a.noAdministrado, 6000);
});
t('Retención activa sin tasa: pendiente; con tasa capturada, renglón separado', () => {
  const ret = [{ id: 'isr', nombre: 'Retención de ISR', tasa: '', base: 'bruto', activa: true }];
  const r = res([fila({ monto: '100' })], { retenciones: ret });
  assert.strictEqual(pago(r, 'Ana Ruiz').estado, 'pendiente');
  ret[0].tasa = '10';
  const r2 = res([fila({ monto: '100' })], { retenciones: ret });
  const a = pago(r2, 'Ana Ruiz');
  assert.strictEqual(a.retenciones[0].centavos, 600);
  assert.strictEqual(a.neto, 6000 - 1200 - 192 - 600);
});
t('Doble revisión: dos revisores distintos antes de pagado', () => {
  const r = res([fila({ monto: '100' })]);
  let p = pago(r, 'Ana Ruiz');
  assert.strictEqual(L.pagar(p, 'comprobante.pdf').ok, false);
  let x = L.revisar(p, 'Laura Méndez'); assert.ok(x.ok); p = x.pago;
  assert.strictEqual(p.estado, 'en_revision');
  assert.strictEqual(L.revisar(p, 'laura mendez').ok, false);    // mismo revisor con otra escritura
  assert.strictEqual(L.pagar(p, 'comprobante.pdf').ok, false);
  x = L.revisar(p, 'Mario Torres'); assert.ok(x.ok); p = x.pago;
  assert.strictEqual(p.estado, 'autorizado');
  assert.strictEqual(L.pagar(p, 'C:\\pagos\\comp.pdf').ok, false);
  assert.strictEqual(L.pagar(p, '../comp.pdf').ok, false);
  assert.strictEqual(L.pagar(p, '<img src=x>.pdf').ok, false);
  x = L.pagar(p, 'SPEI 0001 Ana.pdf'); assert.ok(x.ok);
  assert.strictEqual(x.pago.estado, 'pagado');
  assert.strictEqual(L.revisar(x.pago, 'Otra Persona').ok, false);
});
t('Un pago pendiente no se puede revisar', () => {
  const r = res([fila({ monto: '100', cobrado: false })]);
  assert.strictEqual(L.revisar(pago(r, 'Ana Ruiz'), 'Laura').ok, false);
});
t('Registro guardado: se reaplica; si cambian los montos, se invalida', () => {
  const r = res([fila({ monto: '100' })]);
  let p = L.revisar(pago(r, 'Ana Ruiz'), 'Laura').pago; p = L.revisar(p, 'Mario').pago; p = L.pagar(p, 'spei.pdf').pago;
  r.pagos = r.pagos.map(q => q.id === p.id ? p : q);
  const reg = L.registroDe(r);
  assert.strictEqual(pago(L.aplicarRegistro(res([fila({ monto: '100' })]), reg), 'Ana Ruiz').estado, 'pagado');
  const otro = pago(L.aplicarRegistro(res([fila({ monto: '101' })]), reg), 'Ana Ruiz');
  assert.strictEqual(otro.estado, 'pendiente');            // ya hubo un pago: no se paga dos veces
  assert.ok(otro.motivos.some(m => m.includes('spei.pdf')));
  let q = L.revisar(pago(res([fila({ monto: '100' })]), 'Beto Lara'), 'Laura').pago; q = L.revisar(q, 'Mario').pago;
  const reg2 = L.registroDe({ pagos: [q] });
  const otraCom = res([fila({ monto: '100' })], { talentos: { 'Ana Ruiz': talento(), 'Beto Lara': talento({ comision: '25' }) } });
  assert.strictEqual(pago(L.aplicarRegistro(otraCom, reg2), 'Beto Lara').estado, 'por_revisar'); // cambió la comisión: las revisiones no valen
  assert.ok(L.pagar(L.revisar(L.revisar(pago(res([fila({ monto: '100' })]), 'Ana Ruiz'), 'Rita').pago, 'Hugo').pago, 'pago [1] #2.pdf').ok);
});

t('Pacto de 0 % para el intérprete: no se reparte (art. 117 bis)', () => {
  const r = res([fila({ isrc: 'MX-A12-24-00001', iswc: '', monto: '100', uso: 'reproduccion' })], { pactos: { 'MX-A12-24-00001': '0' } });
  assert.strictEqual(r.pagos.length, 0);
  assert.ok(r.sinRepartir.some(s => /117 bis/.test(s.motivo)));
});
t('Obra por encargo: el streaming se reparte a autores con alerta; la reproducción no', () => {
  const o = obra(); o.encargo = true; o.comitente = 'Agencia Demo';
  const r = L.liquidar({ obra: o, cruce: { moneda: 'MXN', filas: [fila({ monto: '100', uso: 'puesta_a_disposicion' }), fila({ monto: '50', uso: 'reproduccion' })] }, talentos: { 'Ana Ruiz': talento(), 'Beto Lara': talento() } });
  assert.strictEqual(pago(r, 'Ana Ruiz').bruto, 6000);
  assert.ok(r.alertas.some(a => /streaming tratado como comunicación pública/.test(a.titulo)));
  assert.ok(r.sinRepartir.some(s => s.centavos === 5000 && /encargo/i.test(s.motivo)));
});
t('Dinero cobrado sin mandato: alerta roja de entrega o devolución', () => {
  const r = res([fila({ monto: '100' })], { talentos: { 'Ana Ruiz': talento() } });
  const b = pago(r, 'Beto Lara');
  assert.strictEqual(b.estado, 'pendiente');
  assert.strictEqual(b.cobradoSinMandato, 4000);
  assert.ok(r.alertas.some(a => a.nivel === 'rojo' && /sin mandato: Beto Lara/.test(a.titulo)));
});
t('Revisor con caracteres invisibles no cuenta como otro revisor; claves __proto__ ignoradas', () => {
  const p = L.revisar(pago(res([fila({ monto: '100' })]), 'Ana Ruiz'), 'Laura').pago;
  assert.strictEqual(L.revisar(p, 'Laura\u200b').ok, false);
  assert.strictEqual(L.revisar(p, '<b>x</b>').ok, false);
  const r = L.liquidar({ obra: obra(), cruce: { moneda: 'MXN', filas: [fila({ monto: '100' })] }, talentos: JSON.parse('{"__proto__":{"mandato":true,"comision":"20","cuentaValidada":true}}') });
  assert.ok(r.pagos.every(q => q.estado === 'pendiente'));
  assert.strictEqual({}.mandato, undefined);
});

t('Pacto simbólico (<1 %) avisa; retención de IVA activa no se aplica', () => {
  const r = res([fila({ isrc: 'MX-A12-24-00001', iswc: '', monto: '100', uso: 'reproduccion' })], { pactos: { 'MX-A12-24-00001': '0.5' }, retenciones: L.RETENCIONES_BASE.map(x => Object.assign({}, x, x.id === 'iva_ret' ? { activa: true, tasa: '10.6667' } : {})) });
  assert.ok(r.alertas.some(a => /pacto simbólico/.test(a.titulo)));
  assert.ok(r.alertas.some(a => a.titulo === 'Retención de IVA no aplicada'));
  assert.ok(r.pagos.every(p => p.retencionTotal === 0));
});

/* ---------- segunda pasada del Diablo legal ---------- */
t('Receptor: lo que cobró el propio talento es informativo y no dispara "cobrado sin mandato"', () => {
  const r = res([fila({ monto: '100', receptor: 'talento' })], { talentos: {} });
  assert.ok(r.pagos.every(p => p.estado === 'informativo' && p.cobradoSinMandato === 0));
  assert.ok(!r.alertas.some(a => /sin mandato/.test(a.titulo)));
  assert.strictEqual(L.revisar(r.pagos[0], 'Laura').ok, false);
  const r2 = res([fila({ monto: '100', receptor: 'qshow' })], { talentos: {} });
  assert.ok(r2.alertas.some(a => /Dinero cobrado sin mandato/.test(a.titulo) && a.fund.some(x => /2073/.test(x.cita))));
});
t('Vía apoderado (socio de sociedad de gestión): comisión por cobrar al mandante, sin descontarla', () => {
  const o = obra();
  const params = { talento: 'Ana Ruiz', derechos: ['autor'], territorio: 'Todo el mundo', vigencia: 3, comision: 20, facultades: ['reportes', 'identificadores'], socioSGC: 'si', apoderado: 'Pedro Demo', oficio: 'OF-123' };
  const cfg = L.desdeContratoC(C.preparar(o, M.diagnosticar(o, hoy), params, hoy), params);
  assert.strictEqual(cfg.mandato, false); assert.strictEqual(cfg.viaApoderado, true); assert.strictEqual(cfg.apoderado, 'Pedro Demo');
  const r = L.liquidar({ obra: o, cruce: { moneda: 'MXN', filas: [fila({ monto: '100', receptor: 'apoderado' })] }, talentos: [cfg] });
  const a = pago(r, 'Ana Ruiz');
  assert.strictEqual(a.estado, 'informativo');
  assert.strictEqual(a.neto, 0); assert.strictEqual(a.comision, 0);
  assert.deepStrictEqual([a.porCobrarMandante.base, a.porCobrarMandante.comision, a.porCobrarMandante.iva], [6000, 1200, 192]);
  assert.ok(!r.alertas.some(x => /sin mandato/.test(x.titulo)));
});
t('Derechos vacíos no significan "cubre todo": pendiente y nada administrado', () => {
  const r = res([fila({ monto: '100' })], { talentos: { 'Ana Ruiz': talento({ derechos: [] }), 'Beto Lara': talento() } });
  const a = pago(r, 'Ana Ruiz');
  assert.strictEqual(a.estado, 'pendiente'); assert.strictEqual(a.bruto, 0);
  assert.ok(a.motivos.some(m => /no indica qué derechos cubre/.test(m)));
  assert.strictEqual(pago(r, 'Beto Lara').estado, 'por_revisar');
});
t('Retención extranjera informativa: no se descuenta aunque venga activa', () => {
  const rs = L.RETENCIONES_BASE.map(x => Object.assign({}, x, x.id === 'extranjero' ? { activa: true, tasa: '30' } : {}));
  const a = pago(res([fila({ monto: '100' })], { retenciones: rs }), 'Ana Ruiz');
  assert.strictEqual(a.retencionTotal, 0); assert.strictEqual(a.neto, 6000 - 1200 - 192);
});
t('Transmisión pública y radiodifusión: uso propio; encargo conserva la regalía; fonograma sin pacto no se reparte', () => {
  const o = obra(); o.encargo = true;
  const r = L.liquidar({ obra: o, cruce: { moneda: 'MXN', filas: [fila({ monto: '100', uso: 'Radiodifusión' }), fila({ isrc: 'MX-A12-24-00001', iswc: '', monto: '10', uso: 'retransmisión por cable' })] }, talentos: { 'Ana Ruiz': talento(), 'Beto Lara': talento() } });
  assert.strictEqual(pago(r, 'Ana Ruiz').bruto, 6000);
  assert.ok(pago(r, 'Ana Ruiz').lineas.every(l => l.uso === 'transmision_publica'));
  assert.ok(r.sinRepartir.some(s => s.centavos === 1000 && /transmisión pública/.test(s.motivo)));
});
t('Plazo de pago: días hábiles desde la fecha de cobro; vencido avisa y se quita al pagar', () => {
  assert.strictEqual(L.sumarHabiles(new Date(Date.UTC(2026, 10, 6)), 5).toISOString().slice(0, 10), '2026-11-13'); // viernes + 5 hábiles
  const cfg = { 'Ana Ruiz': talento({ diasPago: '5' }), 'Beto Lara': talento({ diasPago: '5' }) };
  const r = res([fila({ monto: '100', fechaCobro: '2026-11-06' })], { talentos: cfg, hoy: '2026-12-11' });
  const a = pago(r, 'Ana Ruiz');
  assert.strictEqual(a.vence, '2026-11-13'); assert.ok(a.vencido);
  assert.ok(r.alertas.some(x => x.titulo === 'Plazo de pago vencido: Ana Ruiz (MXN)'));
  let p = L.revisar(a, 'Laura').pago; p = L.revisar(p, 'Mario').pago; p = L.pagar(p, 'spei.pdf').pago;
  r.pagos = r.pagos.map(q => q.id === p.id ? p : q);
  assert.ok(!L.alertasVigentes(r).some(x => x.titulo === 'Plazo de pago vencido: Ana Ruiz (MXN)'));
  assert.ok(res([fila({ monto: '100' })]).alertas.some(x => x.titulo === 'Cobros sin fecha'));
  assert.ok(res([fila({ monto: '100', fechaCobro: '2026-02-30' })]).rechazadas.length === 1);
});
t('Fracciones por titular: se calculan exactas y se arrastran al siguiente periodo', () => {
  const r = res([fila({ monto: '10.0099' })]);
  assert.strictEqual(pago(r, 'Ana Ruiz').fraccionesPeriodoExacto, '0.00594');
  assert.strictEqual(pago(r, 'Beto Lara').fraccionesPeriodoExacto, '0.00396');
  // Pagado el periodo 1, su saldo pasa al periodo 2; los centavos completos entran al bruto.
  let p = L.revisar(pago(r, 'Ana Ruiz'), 'Laura').pago; p = L.revisar(p, 'Mario').pago; p = L.pagar(p, 'spei.pdf').pago;
  r.pagos = r.pagos.map(q => q.id === p.id ? p : q);
  const guardado = L.fraccionesDe(r);
  assert.deepStrictEqual(Object.keys(guardado), ['ana ruiz|MXN']);
  const e2 = { obra: obra(), cruce: { moneda: 'MXN', filas: [fila({ monto: '10.0099', periodo: '2026-11' })] }, talentos: { 'Ana Ruiz': talento(), 'Beto Lara': talento() } };
  const r2 = L.liquidarConSaldos(e2, guardado);
  const a2 = pago(r2, 'Ana Ruiz');
  assert.deepStrictEqual([a2.fraccionesAplicadas, a2.bruto, a2.saldoFraccionesExacto], [1, 601, '0.00188']);
  assert.ok(L.estadoDeCuenta(r2, 'Ana Ruiz').monedas[0].renglones.some(x => x.concepto === 'Fracciones acumuladas' && x.monto === '0.01'));
  // Mismo periodo ya pagado: se reproduce igual (no vuelve a sumar su propio saldo)
  const e1 = { obra: obra(), cruce: { moneda: 'MXN', filas: [fila({ monto: '10.0099' })] }, talentos: { 'Ana Ruiz': talento(), 'Beto Lara': talento() } };
  assert.strictEqual(pago(L.liquidarConSaldos(e1, guardado), 'Ana Ruiz').huella, guardado['ana ruiz|MXN'].pagos[0].huella);
});
t('Estado de cuenta: cada renglón trae total del renglón de origen, filas y fecha de cobro', () => {
  const r = res([fila({ monto: '100', fechaCobro: '2026-11-06' }), fila({ monto: '50', fechaCobro: '2026-11-06' })]);
  const rg = L.estadoDeCuenta(r, 'Ana Ruiz').monedas[0].renglones[0];
  assert.deepStrictEqual([rg.totalCubeta, rg.filas, rg.fechaCobro, rg.monto], ['150.00', ['1', '2'], '2026-11-06', '90.00']);
  assert.ok(/Código de Comercio, art. 298/.test(L.estadoDeCuenta(r, 'Ana Ruiz').rendicion));
});
t('Reparto supletorio del art. 133 avisa; beneficiario productor recibe sólo su parte', () => {
  const r = res([fila({ isrc: 'MX-A12-24-00001', iswc: '', monto: '100' })]);
  assert.ok(r.alertas.some(a => /reparto supletorio/.test(a.titulo)));
  const r2 = res([fila({ isrc: 'MX-A12-24-00001', iswc: '', monto: '100', beneficiario: 'productor' })]);
  assert.strictEqual(pago(r2, 'Sello Demo, S.A.').bruto, 10000);
  assert.strictEqual(pago(r2, 'Ana Ruiz'), undefined);
});
t('Roles de autor: compositor es música, "sin arreglo" no es arreglista, rol desconocido detiene el reparto legal', () => {
  const run = roles => { const o = obra(); o.autores = roles.map((rol, i) => ({ nombre: ['Ana Ruiz', 'Beto Lara'][i], rol })); return L.liquidar({ obra: o, cruce: { moneda: 'MXN', filas: [fila({ monto: '100' })] }, talentos: { 'Ana Ruiz': talento(), 'Beto Lara': talento() } }); };
  assert.strictEqual(pago(run(['letrista', 'compositor']), 'Beto Lara').bruto, 5000);
  assert.strictEqual(pago(run(['Letra', 'Música (sin arreglo)']), 'Beto Lara').bruto, 5000);
  assert.ok(run(['letra', 'productora']).sinRepartir.some(s => /no reconocido/.test(s.motivo)));
});
t('Territorio y vigencia del mandato: lo de fuera avisa', () => {
  const cfg = { 'Ana Ruiz': talento({ territorio: 'México', vigenciaInicio: '2026-01-01', vigenciaFin: '2026-06-30' }), 'Beto Lara': talento() };
  const r = res([fila({ monto: '100', territorio: 'ES', periodo: '2026-10' })], { talentos: cfg });
  const avisos = r.alertas.filter(a => /Ana Ruiz \(MXN\): fuera del alcance/.test(a.titulo)).map(a => a.detalle).join(' ');
  assert.ok(/territorio ES/.test(avisos) && /fuera de la vigencia/.test(avisos));
});
t('Adaptador de la etapa D (formato 1): sólo liquidable y cobrable; ajustes y parte del titular', () => {
  const d = { formato: '1', liquidable: true, filas: [
    { id: 'R1-2', derecho: 'autor', iswc: 'T-034.524.680-1', titulo: 'Flor de mi corazón', plataforma: 'MLC Demo', periodo: '2026-10', monto: 60, montoTexto: '60.00', moneda: 'MXN', tipoFuente: 'mlc', cobrable: true, fechaCobro: '2026-11-05', titulares: [{ nombre: 'Ana Ruiz', tipo: 'autor', pct: 60 }], montoEsParteDelTitular: true },
    { id: 'R1-3', derecho: 'autor', iswc: 'T-034.524.680-1', titulo: 'Flor de mi corazón', plataforma: 'MLC Demo', periodo: '2026-10', monto: -12, montoTexto: '-12', moneda: 'MXN', tipoFuente: 'mlc', cobrable: true, fechaCobro: '2026-11-05', titulares: [{ nombre: 'Ana Ruiz', tipo: 'autor', pct: 60 }], montoEsParteDelTitular: true },
    { id: 'R1-4', derecho: 'autor', iswc: 'T-034.524.680-1', titulo: 'Flor de mi corazón', plataforma: 'MLC Demo', periodo: '2026-10', monto: 32, moneda: 'MXN', tipoFuente: 'mlc', cobrable: true, fechaCobro: '2026-11-05', titulares: [{ nombre: 'Beto Lara', tipo: 'autor', pct: 40 }], montoEsParteDelTitular: true },
    { id: 'R1-5', derecho: 'autor', iswc: 'T-034.524.680-1', plataforma: 'MLC Demo', periodo: '2026-10', monto: 100, moneda: 'MXN', tipoFuente: 'mlc', cobrable: true, fechaCobro: '2026-11-05', titulares: [], montoEsParteDelTitular: false },
    { id: 'R2-2', derecho: 'fonograma', isrc: 'MX-A12-24-00001', plataforma: 'ANDI Demo', periodo: '2026-T3', monto: 50, moneda: 'MXN', tipoFuente: 'sociedadConexos', cobrable: true, fechaCobro: '2026-11-05', titulares: [{ nombre: 'Ana Ruiz', tipo: 'interprete', pct: null }], montoEsParteDelTitular: true },
    { id: 'R2-4', derecho: 'fonograma', isrc: 'MX-A12-24-00001', plataforma: 'ANDI Demo', periodo: '2026-T3', monto: 70, moneda: 'MXN', tipoFuente: 'sociedadConexos', cobrable: true, titulares: [{ nombre: 'Ana Ruiz', tipo: 'interprete', pct: null }], montoEsParteDelTitular: true },
    { id: 'R2-3', derecho: 'autor', iswc: 'T-034.524.680-1', plataforma: 'Sociedad Demo', periodo: '2026-T3', monto: 999, moneda: 'MXN', tipoFuente: 'sociedad', cobrable: false, titulares: [] }
  ] };
  const n = L.normalizarCruce(d);
  assert.strictEqual(n.filas.length, 6);
  const r = L.liquidar({ obra: obra(), cruce: d, talentos: { 'Ana Ruiz': talento(), 'Beto Lara': talento() } });
  const a = pago(r, 'Ana Ruiz');
  assert.strictEqual(a.bruto, 4800 + 5000);   // 60 - 12 de su parte de autor + 50 de intérprete
  assert.strictEqual(a.porCobrar, 7000);       // sin fecha de cobro: por cobrar, sin comisión
  assert.strictEqual(pago(r, 'Beto Lara').bruto, 3200);
  assert.ok(r.rechazadas.some(x => x.fila === 'R1-5' && /parteDelTitular/.test(x.motivo)));
  assert.ok(r.alertas.some(x => x.titulo === 'Montos numéricos de la etapa D'));
  assert.ok(r.resumen[0].cuadra);
  const no = L.liquidar({ obra: obra(), cruce: Object.assign({}, d, { liquidable: false }), talentos: {} });
  assert.ok(no.alertas.some(x => x.titulo === 'Cruce de la etapa D no liquidable')); assert.strictEqual(no.pagos.length, 0);
  const neg = L.liquidar({ obra: obra(), cruce: { formato: '1', liquidable: true, filas: [d.filas[1]] }, talentos: {} });
  const fl = L.liquidar({ obra: obra(), cruce: { formato: '1', liquidable: true, filas: [Object.assign({}, d.filas[0], { montoTexto: '', monto: 1e-7 }), Object.assign({}, d.filas[2], { montoTexto: '32.123456789012' })] }, talentos: {} });
  assert.strictEqual(fl.rechazadas.length, 0);
  assert.strictEqual(fl.resumen[0].totalExacto, '32.123456889');
  assert.ok(fl.alertas.some(x => x.titulo === 'Montos truncados a 10 decimales' && /excedente 0\.000000000012\./.test(x.detalle)));
  assert.strictEqual(neg.ajustes.length, 1); assert.strictEqual(neg.pagos.length, 0);
  assert.strictEqual(L.aUnidades('-5'), null);   // el formato propio sigue sin aceptar negativos
});

t('Revisión de código: fracciones sólo de lo cobrado por QShow; saldo previo inválido; códigos de país; vigencia desde C', () => {
  const via = { 'Ana Ruiz': talento({ mandato: false, viaApoderado: true }), 'Beto Lara': talento() };
  const r = res([fila({ monto: '10.0099', receptor: 'apoderado' })], { talentos: via });
  assert.strictEqual(pago(r, 'Ana Ruiz').saldoFraccionesExacto, '0.00');
  assert.ok(!('ana ruiz|MXN' in L.fraccionesDe(r)));
  assert.strictEqual(pago(r, 'Ana Ruiz').fraccionesAplicadas, 0);
  const r2 = res([fila({ monto: '100' })], { fraccionesPrevias: { 'ana ruiz|MXN': 'abc' } });
  assert.ok(r2.alertas.some(a => /Saldo de fracciones previo no válido/.test(a.titulo)));
  const mx = { 'Ana Ruiz': talento({ territorio: 'México y Estados Unidos' }), 'Beto Lara': talento() };
  assert.ok(!res([fila({ monto: '100', territorio: 'MX' }), fila({ monto: '100', territorio: 'US', plataforma: 'Otra' })], { talentos: mx }).alertas.some(a => /fuera del alcance/.test(a.titulo)));
  assert.ok(res([fila({ monto: '100', territorio: 'ES' })], { talentos: mx }).alertas.some(a => /fuera del alcance/.test(a.titulo)));
  const cfg = L.desdeContratoC({ puede: true, facultadesPorObra: [{ titular: 'Ana Ruiz', facultades: ['Cobrar y recibir las regalías'], territorio: 'México', vigencia: '3 años' }] }, { comision: 20, derechos: ['autor'], vigencia: 3, fechaInicio: '2026-01-15' });
  assert.deepStrictEqual([cfg.vigenciaInicio, cfg.vigenciaFin], ['2026-01-15', '2029-01-14']);
  assert.ok(res([fila({ monto: '1', receptor: 'constructor' })]).rechazadas.length === 1);
  const sinDer = res([fila({ monto: '100', receptor: 'talento' })], { talentos: { 'Ana Ruiz': talento({ derechos: [] }) } });
  assert.strictEqual(pago(sinDer, 'Ana Ruiz').estado, 'informativo');
  const venc = res([fila({ monto: '100', fechaCobro: '2026-11-06' })], { talentos: { 'Ana Ruiz': talento({ diasPago: '5' }), 'Beto Lara': talento() }, hoy: '2026-12-11' });
  let p = L.revisar(pago(venc, 'Ana Ruiz'), 'Laura').pago; p = L.revisar(p, 'Mario').pago; p = L.pagar(p, 'spei.pdf').pago;
  assert.deepStrictEqual([p.vencido, p.pagadoTarde], [false, true]);
});
t('Tercera pasada: sin mandato en renglón mixto, apoderado sin derechos, estado de cuenta del apoderado, plazo y citas', () => {
  // 1: mandato de autor; QShow cobró también la parte de intérprete
  const r = res([fila({ monto: '100' }), fila({ isrc: 'MX-A12-24-00001', iswc: '', monto: '40', uso: 'puesta_a_disposicion', beneficiario: 'interprete' })], { talentos: { 'Ana Ruiz': talento({ derechos: ['autor'] }), 'Beto Lara': talento() } });
  const a = pago(r, 'Ana Ruiz');
  assert.strictEqual(a.estado, 'por_revisar'); assert.strictEqual(a.cobradoSinMandato, 4000);
  assert.ok(r.alertas.some(x => x.nivel === 'rojo' && x.titulo === 'Dinero cobrado sin mandato: Ana Ruiz (MXN)'));
  assert.ok(r.alertas.some(x => x.nivel === 'ambar' && /se trata como gestión sin mandato/.test(x.detalle)));
  // 7: apoderado con derechos vacíos: motivo y no pierde la comisión en silencio
  const vacio = res([fila({ monto: '100', receptor: 'apoderado' })], { talentos: { 'Ana Ruiz': talento({ mandato: false, viaApoderado: true, derechos: [] }) } });
  assert.ok(pago(vacio, 'Ana Ruiz').motivos.some(m => /no indica qué derechos cubre/.test(m)));
  // 8: estado de cuenta vía apoderado
  const via = res([fila({ monto: '1000', receptor: 'apoderado' })], { talentos: { 'Ana Ruiz': talento({ mandato: false, viaApoderado: true, apoderado: 'Juan Pérez', derechos: ['autor'] }) } });
  const ec = L.estadoDeCuenta(via, 'Ana Ruiz');
  assert.strictEqual(ec.monedas[0].renglones[0].cobradoPor, 'cobrado por Juan Pérez');
  assert.strictEqual(ec.monedas[0].deducciones.length, 0);
  assert.ok(/cláusula tercera bis/.test(ec.rendicion));
  assert.deepStrictEqual([ec.monedas[0].porCobrarMandante.comision, ec.monedas[0].porCobrarMandante.iva], ['120.00', '19.20']);
  // 6 y 10: citas
  assert.ok(/art\. 362/.test(L.FUNDAMENTOS.plazo.texto) && /supletoriamente/.test(L.FUNDAMENTOS.plazo.cita));
  assert.ok(/273/.test(L.FUNDAMENTOS.cuentas.cita));
  assert.ok(/^\(Fragmento\)/.test(L.FUNDAMENTOS.gestion.texto));
  assert.ok(/área geográfica/.test(L.RETENCIONES_BASE[0].nota) && /UMA/.test(L.RETENCIONES_BASE[0].nota));
  // 5: cuadre con el nuevo tope de fracciones
  assert.ok(res([fila({ monto: '0.019' }), fila({ isrc: 'MX-A12-24-00001', iswc: '', monto: '0.0333' })]).resumen[0].cuadra);
});
t('Fracciones encadenadas con el registro: el periodo nuevo se paga; un cambio en el periodo pagado se bloquea sin doble conteo', () => {
  const ent = (periodo, extra) => ({ obra: obra(), cruce: { moneda: 'MXN', filas: [fila({ monto: '10.0099', periodo })] }, talentos: { 'Ana Ruiz': talento(extra) } });
  const pagarAna = r => { let p = L.revisar(pago(r, 'Ana Ruiz'), 'Laura').pago; p = L.revisar(p, 'Mario').pago; p = L.pagar(p, 'spei.pdf').pago; r.pagos = r.pagos.map(q => q.id === p.id ? p : q); return r; };
  let fr = {}, reg = {};
  const r1 = pagarAna(L.aplicarRegistro(L.liquidarConSaldos(ent('2026-10'), fr), reg));
  reg = L.registroDe(r1, reg); fr = L.fraccionesDe(r1, fr);
  // Periodo 2: no lo bloquea el comprobante del periodo 1 y parte del saldo de salida
  const r2 = L.aplicarRegistro(L.liquidarConSaldos(ent('2026-11'), fr), reg);
  const a2 = pago(r2, 'Ana Ruiz');
  assert.deepStrictEqual([a2.estado, a2.bruto, a2.saldoFraccionesExacto], ['por_revisar', 601, '0.00188']);
  pagarAna(r2); reg = L.registroDe(r2, reg); fr = L.fraccionesDe(r2, fr);
  // Periodo 3: la cadena sigue
  assert.strictEqual(pago(L.aplicarRegistro(L.liquidarConSaldos(ent('2026-12'), fr), reg), 'Ana Ruiz').saldoFraccionesExacto, '0.00782');
  // Cambio de comisión en el periodo 2 ya pagado: se reproduce con su saldo de entrada y se bloquea (sin sumar de nuevo)
  const r2b = L.aplicarRegistro(L.liquidarConSaldos(ent('2026-11', { comision: '25' }), fr), reg);
  const b = pago(r2b, 'Ana Ruiz');
  assert.deepStrictEqual([b.estado, b.bruto, b.fraccionPreviaExacto], ['pendiente', 601, '0.00594']);
  assert.ok(b.motivos.some(m => /Ya se marcó un pago anterior/.test(m)));
});
t('Historial por titular: pagar julio, agosto y septiembre; recargar agosto idéntico no vuelve a pagar ni consume saldo', () => {
  const o = obra(); o.autores = [{ nombre: 'Ana Ruiz', rol: 'letra', pct: '33.3333' }, { nombre: 'Beto Lara', rol: 'música', pct: '66.6667' }];
  const per = (periodo, monto) => ({ obra: o, hoy: '2026-12-11', cruce: { moneda: 'MXN', filas: [fila({ periodo, monto: monto || '0.10', fechaCobro: '2026-12-01' })] }, talentos: { 'Ana Ruiz': talento() } });
  let fr = {}, reg = {};
  const ciclo = (periodo, monto) => {
    const r = L.aplicarRegistro(L.liquidarConSaldos(per(periodo, monto), fr), reg);
    let p = pago(r, 'Ana Ruiz');
    if (p.estado === 'por_revisar') {
      p = L.revisar(p, 'Laura').pago; p = L.revisar(p, 'Mario').pago; p = L.pagar(p, 'c' + periodo + '.pdf').pago;
      r.pagos = r.pagos.map(q => q.id === p.id ? p : q);
      reg = L.registroDe(r, reg); fr = L.fraccionesDe(r, fr);
    }
    return p;
  };
  const jul = ciclo('2026-07'), ago = ciclo('2026-08'), sep = ciclo('2026-09');
  assert.deepStrictEqual([jul.bruto, ago.bruto, sep.bruto], [3, 3, 3]);   // 0.0033333 por periodo: tres juntan 0.0099999, aún sin centavo
  assert.strictEqual(fr['ana ruiz|MXN'].pagos.length, 3);
  assert.strictEqual(reg['ana ruiz|MXN'].pagos.length, 3);
  const ago2 = ciclo('2026-08');
  assert.deepStrictEqual([ago2.estado, ago2.bruto, ago2.fraccionPreviaExacto, ago2.huella], ['pagado', 3, '0.0033333', ago.huella]);
  const ago3 = ciclo('2026-08', '0.20');
  assert.strictEqual(ago3.estado, 'pendiente');
  assert.ok(ago3.motivos.some(m => /Ya se marcó un pago anterior/.test(m)));
  const oct = ciclo('2026-10');                                            // parte de la salida de septiembre
  assert.deepStrictEqual([oct.estado, oct.fraccionPreviaExacto], ['pagado', sep.saldoFraccionesExacto]);
  // Forma antigua (un solo pago guardado) sigue leyéndose
  const viejo = { 'ana ruiz|MXN': { huella: ago.huella, periodos: ['2026-08'], entrada: '0.0033333', salida: '0.0066666' } };
  assert.strictEqual(pago(L.liquidarConSaldos(per('2026-08'), viejo), 'Ana Ruiz').fraccionPreviaExacto, '0.0033333');
});
t('Historial: fuera de orden, trimestre contra mes, pago que abarca varios y periodo sin orden se bloquean', () => {
  const per = filas => ({ obra: obra(), cruce: { moneda: 'MXN', filas: filas.map(([periodo, monto]) => fila({ periodo, monto: monto || '0.10', fechaCobro: '2026-12-01' })) }, talentos: { 'Ana Ruiz': talento() } });
  let fr = {}, reg = {};
  const ciclo = (...filas) => {
    const r = L.aplicarRegistro(L.liquidarConSaldos(per(filas), fr), reg);
    let p = pago(r, 'Ana Ruiz');
    if (p.estado === 'por_revisar') {
      p = L.revisar(p, 'Laura').pago; p = L.revisar(p, 'Mario').pago; p = L.pagar(p, 'c.pdf').pago;
      r.pagos = r.pagos.map(q => q.id === p.id ? p : q); reg = L.registroDe(r, reg); fr = L.fraccionesDe(r, fr);
    }
    return p;
  };
  assert.strictEqual(ciclo(['2026-T1']).estado, 'pagado');
  assert.strictEqual(ciclo(['2026-T3']).estado, 'pagado');
  const t2 = ciclo(['2026-T2']);                                            // anterior a uno ya pagado
  assert.strictEqual(t2.estado, 'pendiente');
  assert.ok(t2.motivos.some(m => /periodos posteriores/.test(m)));
  const ago = ciclo(['2026-08', '0.20']);                                   // agosto está dentro del T3 pagado
  assert.strictEqual(ago.estado, 'pendiente');
  assert.ok(ago.motivos.some(m => /Ya se marcó un pago anterior/.test(m)));
  const ambos = ciclo(['2026-T1'], ['2026-T3']);                            // abarca dos pagos guardados
  assert.ok(ambos.motivos.some(m => /se pagaron por separado/.test(m)));
  const raro = ciclo(['otoño 2026']);
  assert.ok(raro.motivos.some(m => /no se puede ordenar/.test(m)));
  assert.strictEqual(ciclo(['2026-T4']).estado, 'pagado');                   // el siguiente en orden sí se paga
});
/* ---------- estado de cuenta ---------- */
t('Estado de cuenta: ocultar porcentajes no muestra % ni comisión desglosada', () => {
  const r = res([fila({ monto: '100' }), fila({ isrc: 'MX-A12-24-00001', iswc: '', monto: '50' })]);
  const con = L.estadoDeCuenta(r, 'Ana Ruiz');
  assert.ok(JSON.stringify(con).includes('%'));
  assert.ok(con.monedas[0].deducciones.some(d => d.concepto.startsWith('Comisión de QShow')));
  const sin = L.estadoDeCuenta(r, 'ana ruiz', { ocultarPorcentajes: true });
  assert.ok(!JSON.stringify(sin).includes('%'));
  assert.ok(!sin.monedas[0].renglones.some(x => 'participacion' in x));
  assert.deepStrictEqual(sin.monedas[0].deducciones.map(d => d.concepto), ['Administración de QShow (comisión e IVA)']);
  assert.strictEqual(sin.monedas[0].neto, con.monedas[0].neto);
  const m = con.monedas[0];
  assert.strictEqual(m.bruto, '85.00');     // 60.00 de la obra + 25.00 de la mitad del fonograma
});

/* ---------- integración con la etapa C ---------- */
t('Mandato desde QShowContrato.preparar: facultad de cobrar y derechos', () => {
  const o = obra();
  const params = { talento: 'Ana Ruiz', derechos: ['autor'], territorio: 'Todo el mundo', vigencia: 3, comision: 20, facultades: ['cobrar', 'reportes'], socioSGC: 'no' };
  const prep = C.preparar(o, M.diagnosticar(o, hoy), params, hoy);
  const cfg = L.desdeContratoC(prep, params, { cuentaValidada: true });
  assert.strictEqual(cfg.mandato, true); assert.strictEqual(cfg.comision, '20');
  const r = L.liquidar({ obra: o, cruce: { moneda: 'MXN', filas: [fila({ monto: '100' }), fila({ isrc: 'MX-A12-24-00001', iswc: '', monto: '50' })] }, talentos: [cfg] });
  const a = pago(r, 'Ana Ruiz');
  assert.strictEqual(a.bruto, 6000);          // sólo la parte de autor
  assert.strictEqual(a.noAdministrado, 2500); // la de intérprete no está en el mandato
  assert.strictEqual(a.estado, 'por_revisar');   // lo no mandatado no congela lo mandatado
  assert.ok(r.alertas.some(x => x.nivel === 'ambar' && /parte fuera del mandato/.test(x.titulo)));
  const sinCobrar = L.desdeContratoC(C.preparar(o, M.diagnosticar(o, hoy), Object.assign({}, params, { facultades: ['reportes'] }), hoy), params);
  assert.strictEqual(sinCobrar.mandato, false);
});
t('Monto total fuera de rango: alerta controlada, sin excepción', () => {
  const r = res(Array.from({ length: 100 }, () => fila({ monto: '999999999999.99' })));
  assert.ok(r.alertas.some(a => a.titulo === 'No se pudo liquidar'));
});
t('Autor con 0 % pactado: no bloquea la obra y no genera renglón', () => {
  const o = obra(); o.autores[0].pct = 100; o.autores[1].pct = 0;
  const r = L.liquidar({ obra: o, cruce: { moneda: 'MXN', filas: [fila({ monto: '10' })] }, talentos: { 'Ana Ruiz': talento() } });
  assert.strictEqual(pago(r, 'Ana Ruiz').bruto, 1000); assert.ok(!pago(r, 'Beto Lara'));
});
t('Moneda en blanco toma la del cruce; nombres con distinta escritura avisan', () => {
  const o = obra(); o.grabaciones[0].interprete = 'Ana  Ruíz';
  const r = L.liquidar({ obra: o, cruce: { moneda: 'MXN', filas: [fila({ monto: '10', moneda: ' ' }), fila({ isrc: 'MX-A12-24-00001', iswc: '', monto: '10' })] } });
  assert.strictEqual(r.rechazadas.length, 0);
  assert.ok(r.alertas.some(a => a.titulo === 'Mismo titular con distinta escritura'));
});
t('Sin obra ni cruce: no truena y avisa', () => {
  const r = L.liquidar({});
  assert.strictEqual(r.pagos.length, 0);
  assert.ok(r.alertas.some(a => a.titulo === 'Sin cruce de reportes'));
  assert.doesNotThrow(() => JSON.stringify(r));
});
console.log(`\n${ok} pruebas aprobadas`);
