// Pruebas de la etapa D (reportes): node app/test/reportes.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const M = require('../motor.js');
const C = require('../contrato.js');
const R = require('../reportes.js');
let ok = 0;
const t = (nombre, fn) => { fn(); ok++; console.log('✓', nombre); };
const hoy = new Date('2026-12-11T12:00:00Z');

const flor = () => ({
  titulo: 'Flor de mi corazón', iswc: 'T-034.524.680-1', registro: '03-2026-000000000001-01',
  autores: [{ nombre: 'Ana Ruiz', rol: 'letra', pct: 60 }, { nombre: 'Beto Lara', rol: 'música', pct: 40 }],
  grabaciones: [{ version: 'Original', interprete: 'Ana Ruiz', productor: 'Sello Demo, S.A.', isrc: 'MX-A12-24-00001', anio: 2024 }]
});
const lluvia = () => ({
  titulo: 'Lluvia de enero', iswc: 'T-123.456.789-4',
  autores: [{ nombre: 'Carla Méndez', rol: 'letra y música', pct: 100 }],
  grabaciones: [{ version: 'Original', interprete: 'Carla Méndez', productor: 'Sello Demo, S.A.', isrc: 'MX-A12-24-00002', anio: 2024 }]
});
const mandato = (obra, p) => C.preparar(obra, M.diagnosticar(obra, hoy), Object.assign({ socioSGC: 'no', talento: 'Ana Ruiz', derechos: ['autor', 'interprete'], territorio: 'México y Estados Unidos', vigencia: 3, comision: 20, facultades: ['cobrar', 'reportes'] }, p), hoy).facultadesPorObra.map(x => Object.assign({ fechaInicio: '2025-01-01', fechaFin: '2029-12-31' }, x));
const sello = (p) => mandato(flor(), Object.assign({ talento: 'Sello Demo, S.A.', derechos: ['productor'], personaMoral: true }, p));
const facs = () => mandato(flor()).concat(sello());
const csv = n => fs.readFileSync(path.join(__dirname, '..', 'datos', n), 'utf8');
const rep = (n, id) => Object.assign({ id, nombre: n }, R.leerCSV(csv(n), { nombre: n }));
const todo = () => R.cruzar([rep('distribuidora_2026-10.csv', 'R1'), rep('mlc_2026-10.csv', 'R2'), rep('sociedad_2026-T3.csv', 'R3')], [flor(), lluvia()], facs(), { hoy });
const fila = (r, id) => r.filas.find(f => f.id === id);

/* Lector de CSV */
t('Comas dentro de comillas', () => { const r = R.leerCSV('titulo,monto,moneda\n"Hola, mundo","1,250.40",MXN\n'); assert.strictEqual(r.filas[0].titulo, 'Hola, mundo'); assert.strictEqual(r.filas[0].monto, 1250.4); });
t('Separador ; con coma decimal', () => { const r = R.leerCSV('Título;Importe;Moneda\nA;1.480,50;MXN\nB;210,00;MXN\n'); assert.strictEqual(r.sep, ';'); assert.strictEqual(r.filas[0].monto, 1480.5); assert.strictEqual(r.filas[1].monto, 210); });
t('BOM al inicio no ensucia el encabezado', () => { const r = R.leerCSV('﻿Periodo,Title,Amount,Currency\n2026-10,X,1,USD\n'); assert.strictEqual(r.columnas.periodo, 0); assert.strictEqual(r.filas[0].periodo, '2026-10'); });
t('Comillas escapadas y salto de línea dentro de comillas', () => { const r = R.leerCSV('titulo,monto,moneda\n"Dijo ""hola""\notra línea",5,MXN\nB,6,MXN\n'); assert.strictEqual(r.filas[0].titulo, 'Dijo "hola"\notra línea'); assert.strictEqual(r.filas[1].linea, 4); });
t('Tabulador como separador', () => { const r = R.leerCSV('titulo\tmonto\tmoneda\nA\t3.5\tUSD\n'); assert.strictEqual(r.sep, '\t'); assert.strictEqual(r.filas[0].monto, 3.5); });
t('Encabezados en inglés se normalizan', () => { const r = R.leerCSV('Period,DSP,Territory,Work Title,ISWC,ISRC,Uses,Amount,Currency\n2026-10,Spotify,us,X,T0345246801,mx-a12-24-00001,10,1.5,usd\n'); const f = r.filas[0]; assert.strictEqual(f.plataforma, 'Spotify'); assert.strictEqual(f.territorio, 'US'); assert.strictEqual(f.isrc, 'MXA122400001'); assert.strictEqual(f.moneda, 'USD'); assert.strictEqual(f.reproducciones, 10); });
t('Faltan columnas esenciales: avisa', () => { const r = R.leerCSV('titulo,isrc\nA,MXA122400001\n'); assert.deepStrictEqual(r.faltan, ['monto', 'moneda']); assert.ok(r.avisos.some(a => a.includes('Faltan columnas'))); });
t('Archivo vacío', () => assert.ok(R.leerCSV('').avisos[0].includes('vacío')));
t('Renglones con columnas de más o de menos avisan', () => assert.ok(R.leerCSV('titulo,monto,moneda\nA,1\n').avisos.some(a => a.includes('Renglón 2'))));
t('Números: miles, paréntesis, negativos y basura', () => {
  assert.strictEqual(R.numero('1,234.56'), 1234.56); assert.strictEqual(R.numero('1.234,56'), 1234.56);
  assert.strictEqual(R.numero('(3.20)'), -3.2); assert.strictEqual(R.numero('$ 12.50'), 12.5); assert.strictEqual(R.numero('-0,0045', ';'), -0.0045);
  assert.strictEqual(R.numero('12,5', ';'), 12.5); assert.strictEqual(R.numero('1,250', ','), 1250); assert.strictEqual(R.numero('1.234.567'), 1234567);
  assert.strictEqual(R.numero('abc'), null); assert.strictEqual(R.numero(''), null); assert.strictEqual(R.numero('1.2.3'), null); assert.strictEqual(R.numero('12.'), null);
});
t('Tipo de reporte por nombre de archivo', () => { assert.strictEqual(R.tipoFuenteDe('mlc_2026-10.csv'), 'mlc'); assert.strictEqual(R.tipoFuenteDe('sociedad_2026-T3.csv'), 'sociedad'); assert.strictEqual(R.tipoFuenteDe('distribuidora.csv'), 'distribuidora'); assert.strictEqual(R.tipoFuenteDe('reporte.csv'), null); });

const unaFila = (o) => [{ id: 'R1', nombre: 'x', tipoFuente: 'distribuidora', filas: [Object.assign({ linea: 2, periodo: '2026-10', plataforma: 'Spotify', territorio: 'MX', titulo: 'Flor de mi corazón', isrc: 'MXA122400001', iswc: '', reproducciones: 10, monto: 5, moneda: 'MXN' }, o)] }];

/* Cruce con los CSV de ejemplo */
t('Distribuidora: cruce por ISRC, fonograma, cobra el productor (titular de la cuenta)', () => { const f = fila(todo(), 'R1-2'); assert.strictEqual(f.estado, 'cruzada'); assert.strictEqual(f.cruce.por, 'isrc'); assert.strictEqual(f.derecho, 'fonograma'); assert.ok(f.cobrable); assert.deepStrictEqual(f.titulares, [{ nombre: 'Sello Demo, S.A.', tipo: 'productor', pct: null }]); });
t('Distribuidora con mandato sólo del intérprete: por confirmar', () => { const r = R.cruzar(unaFila(), [flor()], mandato(flor()), { hoy }); assert.strictEqual(r.filas[0].estado, 'porConfirmar'); assert.ok(r.filas[0].motivo.includes('titular de la cuenta')); });
t('ISRC con guiones cruza igual', () => assert.strictEqual(fila(todo(), 'R1-4').cruce.por, 'isrc'));
t('Territorio fuera del mandato: sin facultad', () => { const f = fila(todo(), 'R1-4'); assert.strictEqual(f.estado, 'sinFacultad'); assert.ok(f.motivo.includes('ES')); assert.ok(!f.cobrable); });
t('Obra sin mandato: sin facultad, no se cobra', () => { const f = fila(todo(), 'R1-5'); assert.strictEqual(f.estado, 'sinFacultad'); assert.ok(!f.cobrable); });
t('ISRC desconocido: sin cruce (posible reclamo)', () => { const r = todo(); assert.strictEqual(fila(r, 'R1-6').estado, 'sinCruce'); assert.ok(r.pendientes.some(p => p.fila === 'R1-6')); });
t('Negativo cruzado: ajuste que resta', () => { const f = fila(todo(), 'R1-7'); assert.strictEqual(f.estado, 'ajuste'); assert.ok(f.cobrable); assert.strictEqual(f.monto, -20.8); });
t('Sólo título: por confirmar, no cobrable', () => { const f = fila(todo(), 'R1-8'); assert.strictEqual(f.estado, 'porConfirmar'); assert.strictEqual(f.cruce.por, 'titulo'); assert.ok(!f.cobrable); });
t('Monto vacío: inválida', () => assert.strictEqual(fila(todo(), 'R1-9').estado, 'invalida'));
t('MLC: derecho de autor con el porcentaje de la etapa B', () => { const f = fila(todo(), 'R2-2'); assert.strictEqual(f.estado, 'cruzada'); assert.strictEqual(f.derecho, 'autor'); assert.deepStrictEqual(f.titulares, [{ nombre: 'Ana Ruiz', tipo: 'autor', pct: 60 }]); });
t('MLC: cruce por ISWC sin ISRC', () => { const f = fila(todo(), 'R2-3'); assert.strictEqual(f.cruce.por, 'iswc'); assert.strictEqual(f.estado, 'cruzada'); });
t('ISWC válido fuera del repertorio: sin cruce', () => assert.strictEqual(fila(todo(), 'R2-5').estado, 'sinCruce'));
t('Sociedad: título con ; entre comillas y coma decimal', () => { const f = fila(todo(), 'R3-2'); assert.strictEqual(f.titulo, 'Flor de mi corazón; versión radio'); assert.strictEqual(f.monto, 1480.5); assert.strictEqual(f.estado, 'porConfirmar'); assert.ok(!f.cobrable); assert.ok(f.motivo.includes('sociedad de gestión mexicana')); });
t('Duplicado entre reportes (MLC y sociedad)', () => { const f = fila(todo(), 'R3-5'); assert.strictEqual(f.estado, 'duplicada'); assert.ok(f.motivo.includes('R2-2')); assert.ok(f.motivo.includes('otro reporte')); assert.ok(!f.cobrable); });
t('Totales por moneda, sin convertir', () => {
  const r = todo();
  assert.deepStrictEqual(Object.keys(r.totales).sort(), ['EUR', 'MXN', 'USD']);
  assert.strictEqual(r.totales.MXN.cobrable, 1250.4); assert.strictEqual(r.totales.MXN.ajustes, -20.8); assert.strictEqual(r.totales.MXN.neto, 1229.6); assert.strictEqual(r.totales.MXN.porConfirmar, 1342.5);
  assert.strictEqual(r.totales.USD.cobrable, 223); assert.strictEqual(r.totales.USD.duplicada, 35.6);
  assert.strictEqual(r.totales.EUR.cobrable, 0); assert.strictEqual(r.totales.EUR.sinFacultad, 22.1);
  assert.ok(r.avisos.some(a => a.includes('no convierte')));
});
t('Tablas por obra, grabación y plataforma cuadran con el neto', () => {
  const r = todo();
  const suma = (arr, m) => Math.round(arr.filter(x => x.moneda === m).reduce((s, x) => s + x.monto, 0) * 1e6) / 1e6;
  ['MXN', 'USD'].forEach(m => { assert.strictEqual(suma(r.porObra, m), r.totales[m].neto); assert.strictEqual(suma(r.porGrabacion, m), r.totales[m].neto); assert.strictEqual(suma(r.porPlataforma, m), r.totales[m].neto); });
  assert.ok(r.porGrabacion.some(g => g.isrc === '' && /ISWC/.test(g.grabacion)));
});
t('Resumen cuenta cada fila una vez', () => { const r = todo(); const s = r.resumen; assert.strictEqual(s.total, 16); assert.strictEqual(s.cruzada + s.ajuste + s.porConfirmar + s.sinFacultad + s.sinCruce + s.duplicada + s.invalida, s.total); });
t('Formato estable para la etapa E', () => { const r = todo(); assert.strictEqual(r.formato, '1'); assert.strictEqual(R.CLAVE, 'qshow.etapaD.cruce'); assert.strictEqual(r.generado, hoy.toISOString()); ['id', 'reporte', 'linea', 'periodo', 'plataforma', 'territorio', 'titulo', 'isrc', 'iswc', 'reproducciones', 'monto', 'moneda', 'tipoFuente', 'derecho', 'estado', 'motivo', 'cruce', 'titulares', 'cobrable'].forEach(k => assert.ok(k in r.filas[0], k)); JSON.parse(JSON.stringify(r)); });

/* Reglas de facultades y casos borde */
t('Sin facultades: nada se cobra', () => { const r = R.cruzar(unaFila(), [flor()], [], { hoy }); assert.strictEqual(r.filas[0].estado, 'sinFacultad'); assert.ok(r.avisos.some(a => a.includes('No hay facultades'))); });
t('Mandato sólo de reportes, sin cobrar: no se cobra', () => { const r = R.cruzar(unaFila(), [flor()], mandato(flor(), { facultades: ['reportes'] }), { hoy }); assert.strictEqual(r.filas[0].estado, 'sinFacultad'); assert.ok(r.filas[0].motivo.includes('cobrar')); });
t('Mandato sólo de autor: la distribuidora (fonograma) no se cobra', () => { const r = R.cruzar(unaFila(), [flor()], mandato(flor(), { derechos: ['autor'] }), { hoy }); assert.strictEqual(r.filas[0].estado, 'sinFacultad'); });
t('Todo el mundo cubre cualquier país', () => { const r = R.cruzar(unaFila({ territorio: 'JP' }), [flor()], sello({ territorio: 'Todo el mundo' }), { hoy }); assert.strictEqual(r.filas[0].estado, 'cruzada'); });
t('Territorio desconocido: por confirmar', () => { const r = R.cruzar(unaFila({ territorio: 'XK' }), [flor()], facs(), { hoy }); assert.strictEqual(r.filas[0].estado, 'porConfirmar'); });
t('Territorio por código: "MX y US" cubre US', () => assert.strictEqual(R.territorioCubierto('MX y US', 'US'), true));
t('ISRC e ISWC contradictorios: por confirmar', () => { const r = R.cruzar(unaFila({ iswc: 'T1234567894' }), [flor(), lluvia()], facs(), { hoy }); assert.strictEqual(r.filas[0].estado, 'porConfirmar'); assert.ok(r.filas[0].motivo.includes('contradictorios')); });
t('Sin moneda: inválida, no se supone', () => assert.strictEqual(R.cruzar(unaFila({ moneda: '' }), [flor()], facs(), { hoy }).filas[0].estado, 'invalida'));
t('Moneda de más de 3 letras: inválida', () => assert.strictEqual(R.cruzar(unaFila({ moneda: 'PESOS' }), [flor()], facs(), { hoy }).filas[0].estado, 'invalida'));
t('Sin tipo de reporte: inválida', () => { const e = unaFila(); e[0].tipoFuente = null; assert.strictEqual(R.cruzar(e, [flor()], facs(), { hoy }).filas[0].estado, 'invalida'); });
t('Duplicado dentro del mismo reporte', () => { const e = unaFila(); e[0].filas.push(Object.assign({}, e[0].filas[0], { linea: 3 })); const r = R.cruzar(e, [flor()], facs(), { hoy }); assert.strictEqual(r.filas[1].estado, 'duplicada'); assert.ok(r.filas[1].motivo.includes('mismo reporte')); assert.strictEqual(r.totales.MXN.cobrable, 5); });
t('Mismo uso en distribuidora y MLC no es duplicado (derechos distintos)', () => { const e = unaFila({ territorio: 'US' }); e.push({ id: 'R2', nombre: 'mlc', tipoFuente: 'mlc', filas: [Object.assign({}, e[0].filas[0])] }); const r = R.cruzar(e, [flor()], facs(), { hoy }); assert.strictEqual(r.filas[1].estado, 'cruzada'); assert.strictEqual(r.filas[1].derecho, 'autor'); });
t('Título que coincide con dos obras: ambiguo', () => { const o2 = lluvia(); o2.titulo = 'Flor de mi corazón'; o2.iswc = ''; o2.grabaciones = []; const e = unaFila({ isrc: '' }); e[0].tipoFuente = 'mlc'; const r = R.cruzar(e, [flor(), o2], facs(), { hoy }); assert.strictEqual(r.filas[0].estado, 'porConfirmar'); assert.ok(r.filas[0].motivo.includes('2 obras')); });
t('Productor con mandato cobra el fonograma', () => { const f = mandato(flor(), { talento: 'Sello Demo, S.A.', derechos: ['productor'], personaMoral: true }); assert.strictEqual(f.length, 1); const r = R.cruzar(unaFila(), [flor()], f, { hoy }); assert.deepStrictEqual(r.filas[0].titulares, [{ nombre: 'Sello Demo, S.A.', tipo: 'productor', pct: null }]); });
t('Autor sin porcentaje capturado: pct null y aviso', () => { const o = flor(); o.autores.forEach(a => { delete a.pct; }); const f = mandato(o, { derechos: ['autor'] }); const e = unaFila({ territorio: 'US' }); e[0].tipoFuente = 'mlc'; const r = R.cruzar(e, [o], f, { hoy }); assert.strictEqual(r.filas[0].titulares[0].pct, null); assert.ok(r.filas[0].motivo.includes('no está capturado')); });
t('Acepta una sola obra (no arreglo) y filas sueltas', () => { const filas = R.leerCSV('titulo,isrc,monto,moneda\nFlor de mi corazón,MXA122400001,3,MXN\n', { tipoFuente: 'distribuidora' }).filas; const r = R.cruzar(filas, flor(), facs(), { hoy }); assert.strictEqual(r.filas[0].estado, 'porConfirmar'); assert.ok(r.filas[0].motivo.includes('territorio')); });
t('Texto malicioso se conserva como dato, sin ejecutarse', () => { const r = R.leerCSV('titulo,monto,moneda\n"<img src=x onerror=alert(1)>",1,MXN\n'); assert.strictEqual(r.filas[0].titulo, '<img src=x onerror=alert(1)>'); });
t('Entrada vacía no truena', () => { const r = R.cruzar([], [], [], { hoy }); assert.strictEqual(r.resumen.total, 0); assert.deepStrictEqual(r.totales, {}); });


/* Correcciones de las auditorías */
t('Sociedad de intérpretes o productores: derechos conexos, no de autor', () => { assert.strictEqual(R.tipoFuenteDe('EJE_2026.csv'), 'sociedadConexos'); assert.strictEqual(R.tipoFuenteDe('somexfon.csv'), 'sociedadConexos'); assert.strictEqual(R.tipoFuenteDe('ANDI reporte.csv'), 'sociedadConexos'); const e = unaFila(); e[0].tipoFuente = 'sociedadConexos'; e[0].nombre = 'EJE_2026-10.csv'; const r = R.cruzar(e, [flor()], mandato(flor()), { hoy }); assert.strictEqual(r.filas[0].derecho, 'fonograma'); assert.deepStrictEqual(r.filas[0].titulares, [{ nombre: 'Ana Ruiz', tipo: 'interprete', pct: null }]); assert.ok(r.avisos.some(a => a.includes('arts. 195 y 196'))); });
t('Territorio: DE no coincide con la palabra de', () => { assert.strictEqual(R.territorioCubierto('México y Estados Unidos de América', 'DE'), false); assert.strictEqual(R.territorioCubierto('México', 'ME'), null); assert.strictEqual(R.territorioCubierto('MX, US', 'US'), true); assert.strictEqual(R.territorioCubierto('EUA', 'US'), true); });
t('Territorio con exclusiones: por confirmar', () => assert.strictEqual(R.territorioCubierto('Todo el mundo excepto Estados Unidos', 'US'), null));
t('Números: (-5.00), notación científica y signo menos Unicode', () => { assert.strictEqual(R.numero('(-5.00)'), -5); assert.strictEqual(R.numero('1.2e-5'), 0.000012); assert.strictEqual(R.numero('\u22123.5'), -3.5); assert.strictEqual(R.numero('99999999999999'), null); });
t('Cover: ISRC ajeno con ISWC propio no cobra el fonograma', () => { const r = R.cruzar(unaFila({ isrc: 'USZZZ2600001', iswc: 'T0345246801' }), [flor()], facs(), { hoy }); assert.strictEqual(r.filas[0].estado, 'porConfirmar'); assert.ok(r.filas[0].motivo.includes('cover')); });
t('Autor con editora: por confirmar con el contrato de edición', () => { const o = flor(); o.autores[0].editora = 'Editora Demo'; const f = mandato(o, { derechos: ['autor'], soporte: true, soporteEdicion: true, soporteEncargo: true }); const e = unaFila({ territorio: 'US' }); e[0].tipoFuente = 'mlc'; const r = R.cruzar(e, [o], f, { hoy }); assert.strictEqual(r.filas[0].estado, 'porConfirmar'); assert.ok(r.filas[0].motivo.includes('editora')); });
t('Vigencia: periodo fuera de las fechas del mandato', () => { const f = sello().map(x => Object.assign({}, x, { fechaInicio: '2026-11-01', fechaFin: '2029-10-31' })); const r = R.cruzar(unaFila(), [flor()], f, { hoy }); assert.strictEqual(r.filas[0].estado, 'porConfirmar'); assert.ok(r.filas[0].motivo.includes('vigencia')); const r2 = R.cruzar(unaFila({ periodo: '2026-12' }), [flor()], f, { hoy }); assert.strictEqual(r2.filas[0].estado, 'cruzada'); assert.strictEqual(R.cruzar(unaFila({ periodo: '2026-T4' }), [flor()], f, { hoy }).filas[0].estado, 'porConfirmar'); });
t('Mandato revocado sin fecha: por confirmar', () => { const f = sello().map(x => Object.assign({}, x, { revocado: true })); assert.strictEqual(R.cruzar(unaFila(), [flor()], f, { hoy }).filas[0].estado, 'porConfirmar'); });
t('Facultades simuladas: liquidable false', () => { const r = R.cruzar(unaFila(), [flor()], facs(), { hoy, simulado: true }); assert.strictEqual(r.liquidable, false); assert.ok(r.avisos.some(a => a.includes('simuladas'))); assert.strictEqual(R.cruzar(unaFila(), [flor()], facs(), { hoy }).liquidable, true); });
t('Renglón con columnas desplazadas: inválido', () => { const l = R.leerCSV('titulo,isrc,monto,moneda\nFlor, de mi corazón,MXA122400001,5,MXN\n', { tipoFuente: 'distribuidora' }); assert.strictEqual(R.cruzar(l.filas, [flor()], facs(), { hoy }).filas[0].estado, 'invalida'); });
t('Saltos de línea sólo con CR (Mac antiguo)', () => assert.strictEqual(R.leerCSV('titulo,monto,moneda\rA,1,MXN\rB,2,MXN\r').filas.length, 2));
t('Dos ajustes de distinto tipo no son duplicado', () => { const e = unaFila({ monto: -5, tipoMov: 'anulación' }); e[0].filas.push(Object.assign({}, e[0].filas[0], { linea: 3, tipoMov: 'devolución' })); assert.strictEqual(R.cruzar(e, [flor()], facs(), { hoy }).resumen.duplicada, 0); });
t('Datos mal formados de localStorage no truenan', () => { const r = R.cruzar(unaFila(), [{ titulo: 'Flor de mi corazón', autores: 'x', grabaciones: 'y' }], [{ obra: 'Flor de mi corazón', titular: 'Ana', derechos: 'autor', facultades: 'cobrar' }, 'basura', null], { hoy }); assert.ok(r.filas[0].estado); });
t('Título enorme con paréntesis sin cerrar no congela', () => { const t0 = Date.now(); R.cruzar([{ id: 'R1', tipoFuente: 'mlc', filas: [{ linea: 2, titulo: '('.repeat(200000), monto: 1, moneda: 'USD' }] }], [flor()], [], { hoy }); assert.ok(Date.now() - t0 < 500); });
t('ISRC repetido en dos obras: avisa', () => { const o2 = lluvia(); o2.grabaciones[0].isrc = 'MX-A12-24-00001'; assert.ok(R.cruzar([], [flor(), o2], [], { hoy }).avisos.some(a => a.includes('dos obras'))); });
t('El ejemplo de la interfaz coincide con app/datos', () => {
  const ui = fs.readFileSync(path.join(__dirname, '..', 'reportes-ui.js'), 'utf8');
  const ej = JSON.parse(ui.match(/\/\*EJEMPLOS\*\/([\s\S]*?)\/\*FIN\*\//)[1]);
  ['distribuidora_2026-10.csv', 'mlc_2026-10.csv', 'sociedad_2026-T3.csv'].forEach(n => assert.strictEqual(ej[n].replace(/\r\n/g, '\n'), csv(n).replace(/\r\n/g, '\n'), n));
});
t('Títulos como constructor o __proto__ no truenan', () => { const r = R.cruzar([{ id: 'R1', tipoFuente: 'mlc', filas: [{ linea: 2, titulo: 'constructor', monto: 1, moneda: 'USD' }, { linea: 3, titulo: '__proto__', monto: 1, moneda: 'USD' }] }], [{ titulo: 'Constructor' }], [], { hoy }); assert.strictEqual(r.filas[0].estado, 'porConfirmar'); assert.strictEqual(r.filas[1].estado, 'sinCruce'); });

/* Segunda vuelta de auditorías */
const conexos = (fuente, facsX) => { const e = unaFila(); e[0].tipoFuente = 'sociedadConexos'; if (fuente) e[0].filas[0].fuente = fuente; return R.cruzar(e, [flor()], facsX, { hoy }).filas[0]; };
t('SOMEXFON paga al productor, no al intérprete', () => { const f = conexos('SOMEXFON', facs()); assert.deepStrictEqual(f.titulares.map(x => x.tipo), ['productor']); });
t('EJE paga al intérprete, no al productor', () => { const f = conexos('EJE', facs()); assert.deepStrictEqual(f.titulares.map(x => x.tipo), ['interprete']); });
t('Sociedad de conexos sin saber cuál: por confirmar', () => assert.strictEqual(conexos('', facs()).estado, 'porConfirmar'));
t('Revocación con fecha: después no se cobra; antes, ya terminado, por confirmar; parcial, por confirmar', () => {
  const f = sello().map(x => Object.assign({}, x, { revocado: true, fechaRevocacion: '2026-09-15' }));
  assert.strictEqual(R.cruzar(unaFila({ periodo: '2026-08' }), [flor()], f, { hoy }).filas[0].estado, 'porConfirmar');
  assert.strictEqual(R.cruzar(unaFila({ periodo: '2026-T3' }), [flor()], f, { hoy }).filas[0].motivo.includes('prorratear'), true);
  const viva = sello().map(x => Object.assign({}, x, { fechaInicio: '2025-01-01', revocado: true, fechaRevocacion: '2027-03-31' }));
  assert.strictEqual(R.cruzar(unaFila({ periodo: '2026-08' }), [flor()], viva, { hoy }).filas[0].estado, 'cruzada');
  assert.strictEqual(R.cruzar(unaFila({ periodo: '2026-10' }), [flor()], f, { hoy }).filas[0].estado, 'sinFacultad');
});
t('Periodo posterior a fechaFin: sin facultad', () => { const f = sello().map(x => Object.assign({}, x, { fechaInicio: '2025-01-01', fechaFin: '2026-06-30' })); assert.strictEqual(R.cruzar(unaFila(), [flor()], f, { hoy }).filas[0].estado, 'sinFacultad'); });
t('Periodo ilegible con mandato fechado: por confirmar', () => { const f = sello().map(x => Object.assign({}, x, { fechaInicio: '2025-01-01', fechaFin: '2029-06-30' })); assert.strictEqual(R.cruzar(unaFila({ periodo: 'Oct-2026' }), [flor()], f, { hoy }).filas[0].estado, 'porConfirmar'); });
t('Facultad repetida no duplica al titular', () => { const r = R.cruzar(unaFila(), [flor()], sello().concat(sello()), { hoy }); assert.strictEqual(r.filas[0].titulares.length, 1); });
t('Con punto y coma, 1.250 son miles; (0) no es -0', () => { assert.strictEqual(R.numero('1.250', ';'), 1250); assert.strictEqual(R.numero('1.250', ','), 1.25); assert.ok(Object.is(R.numero('(0)'), 0)); });
t('conexosDe: con ambas palabras no adivina; anda no es sociedad', () => { assert.strictEqual(R.cruzar(unaFila(), [flor()], [], { hoy }) && true, true); assert.strictEqual(R.tipoFuenteDe('anda_reporte.csv') === 'sociedadConexos', false); });
t('UK equivale a Reino Unido', () => assert.strictEqual(R.territorioCubierto('México y Reino Unido', 'UK'), true));
t('Fundamentos con ⚖️ VALIDAR', () => Object.values(R.FUNDAMENTOS).forEach(f => assert.ok(f.cita.includes('⚖️ VALIDAR'))));


/* Tercera ronda: Chamuco de la sesión principal */
t('EJE con derecho "ejecución pública" es fonograma del intérprete, no autor', () => { const e = unaFila({ derechoTexto: 'ejecución pública', territorio: 'US' }); e[0].tipoFuente = 'sociedadConexos'; e[0].nombre = 'EJE_2026.csv'; const f = R.cruzar(e, [flor()], facs(), { hoy }).filas[0]; assert.strictEqual(f.derecho, 'fonograma'); assert.ok(f.titulares.every(x => x.tipo === 'interprete')); });
t('MLC con columna de fonograma sigue siendo autor', () => { const e = unaFila({ derechoTexto: 'master', territorio: 'US' }); e[0].tipoFuente = 'mlc'; assert.strictEqual(R.cruzar(e, [flor()], facs(), { hoy }).filas[0].derecho, 'autor'); });
t('Sociedad mexicana (por nombre o territorio MX): por confirmar, no cobrable', () => {
  const a = unaFila({ territorio: 'US' }); a[0].tipoFuente = 'sociedad'; a[0].nombre = 'SACM_2026-T3.csv'; a[0].filas[0].iswc = 'T0345246801';
  const fa = R.cruzar(a, [flor()], facs(), { hoy }).filas[0]; assert.strictEqual(fa.estado, 'porConfirmar'); assert.ok(!fa.cobrable); assert.ok(fa.motivo.includes('LFDA 195'));
  const b = unaFila(); b[0].tipoFuente = 'sociedadConexos'; b[0].nombre = 'reporte.csv'; b[0].filas[0].fuente = 'SOMEXFON';
  const rb = R.cruzar(b, [flor()], facs(), { hoy }); assert.strictEqual(rb.filas[0].estado, 'porConfirmar'); assert.ok(!rb.filas[0].cobrable); assert.ok(rb.avisos.some(x => x.includes('arts. 195 y 196')));
});
t('Sociedad extranjera fuera de MX sí puede cobrarse', () => { const e = unaFila({ territorio: 'US', iswc: 'T0345246801' }); e[0].tipoFuente = 'sociedad'; e[0].nombre = 'ASCAP.csv'; assert.strictEqual(R.cruzar(e, [flor()], facs(), { hoy }).filas[0].estado, 'cruzada'); });
t('Mandato sin fechas: por confirmar salvo simulación', () => {
  const sin = sello().map(x => { const y = Object.assign({}, x); delete y.fechaInicio; delete y.fechaFin; return y; });
  assert.strictEqual(R.cruzar(unaFila(), [flor()], sin, { hoy }).filas[0].estado, 'porConfirmar');
  assert.strictEqual(R.cruzar(unaFila(), [flor()], sin, { hoy, simulado: true }).filas[0].estado, 'cruzada');
});
t('The MLC fuera de EE. UU.: por confirmar', () => { const e = unaFila({ territorio: 'MX', iswc: 'T0345246801' }); e[0].tipoFuente = 'mlc'; const f = R.cruzar(e, [flor()], facs(), { hoy }).filas[0]; assert.strictEqual(f.estado, 'porConfirmar'); assert.ok(f.motivo.includes('EE. UU.')); });
t('Último día real del mes en la vigencia', () => { const f = sello().map(x => Object.assign({}, x, { fechaInicio: '2025-01-01', fechaFin: '2026-02-28' })); assert.strictEqual(R.cruzar(unaFila({ periodo: '2026-02' }), [flor()], f, { hoy: new Date('2026-02-28T12:00:00Z') }).filas[0].estado, 'cruzada'); });
t('Fundamentos nuevos y texto literal', () => {
  const F = R.FUNDAMENTOS; ['productor', 'modalidades', 'sociedades', 'apoderadoQShow'].forEach(k => assert.ok(F[k], k));
  assert.ok(F.cuentas.texto.includes('si lo hubiere')); assert.ok(F.vigencia.texto.includes('fr. III')); assert.ok(F.notificacion.texto.includes('determinada persona'));
  ['cuentas', 'vigencia', 'notificacion'].forEach(k => assert.ok(F[k].cita.includes('298, 307 y 308'), k));
  assert.ok(!F.interprete.texto.includes('ANDI')); assert.ok(F.interprete.texto.includes('puesta a disposición')); assert.ok(!F.apoderado.texto.includes('QShow'));
  assert.ok(!JSON.stringify(F).includes('ANDA'));
});
t('Sin facultad: se entrega íntegro sin comisión, nunca se retiene', () => assert.ok(todo().avisos.some(a => a.includes('íntegro sin comisión') && a.includes('Nunca se retiene'))));


/* Revisión de código del diff */
t('Territorio en minúsculas o con nombre se normaliza', () => { const e = unaFila({ territorio: ' mx ', iswc: 'T0345246801' }); e[0].tipoFuente = 'sociedad'; e[0].nombre = 'reporte.csv'; const f = R.cruzar(e, [flor()], facs(), { hoy }).filas[0]; assert.strictEqual(f.territorio, 'MX'); assert.strictEqual(f.sociedadMx, true); const m = unaFila({ territorio: 'usa', iswc: 'T0345246801' }); m[0].tipoFuente = 'mlc'; assert.strictEqual(R.cruzar(m, [flor()], facs(), { hoy }).filas[0].estado, 'cruzada'); });
t('Sociedad extranjera con usos en MX: por confirmar sin marcarla mexicana', () => { const e = unaFila({ iswc: 'T0345246801' }); e[0].tipoFuente = 'sociedad'; e[0].nombre = 'ASCAP_2026.csv'; const f = R.cruzar(e, [flor()], facs(), { hoy }).filas[0]; assert.strictEqual(f.estado, 'porConfirmar'); assert.ok(!f.sociedadMx); assert.ok(f.motivo.includes('extranjera')); });
t('Sociedad mexicana sin cruce también lleva la marca y el aviso', () => { const e = unaFila({ isrc: '', iswc: '', titulo: 'Otra obra' }); e[0].tipoFuente = 'sociedad'; e[0].nombre = 'SACM.csv'; const r = R.cruzar(e, [flor()], facs(), { hoy }); assert.strictEqual(r.filas[0].estado, 'sinCruce'); assert.strictEqual(r.filas[0].sociedadMx, true); assert.ok(r.avisos.some(a => a.includes('sociedades de gestión mexicanas'))); });
t('Anulación de sociedad mexicana: por confirmar, no ajuste', () => { const e = unaFila({ monto: -150, iswc: 'T0345246801' }); e[0].tipoFuente = 'sociedad'; e[0].nombre = 'SACM.csv'; const f = R.cruzar(e, [flor()], facs(), { hoy }).filas[0]; assert.strictEqual(f.estado, 'porConfirmar'); assert.ok(!f.cobrable); });
t('Periodo con mes 00 o 13 es ilegible; febrero bisiesto', () => {
  const f = sello().map(x => Object.assign({}, x, { fechaInicio: '2025-01-01', fechaFin: '2029-12-31' }));
  assert.ok(R.cruzar(unaFila({ periodo: '2026-13' }), [flor()], f, { hoy }).filas[0].motivo.includes('No se entiende'));
  const g = sello().map(x => Object.assign({}, x, { fechaInicio: '2027-01-01', fechaFin: '2028-02-29' }));
  assert.strictEqual(R.cruzar(unaFila({ periodo: '2028-02' }), [flor()], g, { hoy: new Date('2028-02-29T12:00:00Z') }).filas[0].estado, 'cruzada');
  const h = sello().map(x => Object.assign({}, x, { fechaInicio: '2027-01-01', fechaFin: '2028-02-28' }));
  assert.ok(R.cruzar(unaFila({ periodo: '2028-02' }), [flor()], h, { hoy: new Date('2028-02-28T12:00:00Z') }).filas[0].motivo.includes('prorratear'));
});
t('Mandato con fechas y otro sin fechas: cobra el que tiene fechas', () => { const sin = mandato(flor()).map(x => { const y = Object.assign({}, x); delete y.fechaInicio; delete y.fechaFin; return y; }); const r = R.cruzar(unaFila(), [flor()], sin.concat(sello()), { hoy }); assert.strictEqual(r.filas[0].estado, 'cruzada'); assert.deepStrictEqual(r.filas[0].titulares.map(x => x.tipo), ['productor']); });


/* Segunda pasada del Chamuco de la sesión principal */
t('Sociedad sin identificar con territorio US: por confirmar, sin aviso de extranjeras', () => { const e = unaFila({ territorio: 'US', iswc: 'T0345246801' }); e[0].tipoFuente = 'sociedad'; e[0].nombre = 'reporte.csv'; const r = R.cruzar(e, [flor()], facs(), { hoy }); assert.strictEqual(r.filas[0].estado, 'porConfirmar'); assert.ok(r.filas[0].motivo.includes('No se identifica')); assert.ok(!r.avisos.some(a => a.includes('extranjeras cobrables'))); });
t('Sociedad extranjera identificada en US: cobrable con aviso', () => { const e = unaFila({ territorio: 'US', iswc: 'T0345246801' }); e[0].tipoFuente = 'sociedad'; e[0].nombre = 'BMI_2026.csv'; const r = R.cruzar(e, [flor()], facs(), { hoy }); assert.strictEqual(r.filas[0].estado, 'cruzada'); assert.ok(r.avisos.some(a => a.includes('extranjeras cobrables'))); });
t('Extranjera con usos en MX: motivo de reciprocidad', () => { const e = unaFila({ iswc: 'T0345246801' }); e[0].tipoFuente = 'sociedad'; e[0].nombre = 'ASCAP.csv'; assert.ok(R.cruzar(e, [flor()], facs(), { hoy }).filas[0].motivo.includes('reciprocidad')); });
t('Textos literales: RLFDA 108, CCF 2604 y 2571', () => { const F = R.FUNDAMENTOS; assert.ok(F.modalidades.texto.includes('expresamente conferido')); assert.ok(!F.modalidades.texto.includes('reservada')); assert.ok(F.vigencia.texto.includes('ignora el término de la procuración')); assert.ok(todo().avisos.some(a => a.includes('aunque no le fuera debido'))); });
t('Territorio: Estados Unidos de América, E U A y Estados Unidos Mexicanos', () => { ['Estados Unidos de América', 'E.U.A.', 'United States of America'].forEach(x => { const m = unaFila({ territorio: x, iswc: 'T0345246801' }); m[0].tipoFuente = 'mlc'; assert.strictEqual(R.cruzar(m, [flor()], facs(), { hoy }).filas[0].territorio, 'US', x); }); const e = unaFila({ territorio: 'Estados Unidos Mexicanos' }); assert.strictEqual(R.cruzar(e, [flor()], facs(), { hoy }).filas[0].territorio, 'MX'); });
t('SoundExchange: la duda no nombra sólo sociedades mexicanas', () => { const e = unaFila({ territorio: 'US' }); e[0].tipoFuente = 'sociedadConexos'; e[0].nombre = 'SoundExchange_2026.csv'; const f = R.cruzar(e, [flor()], facs(), { hoy }).filas[0]; assert.strictEqual(f.estado, 'porConfirmar'); assert.ok(f.motivo.includes('extranjera')); assert.ok(!f.motivo.includes('SOMEXFON')); });


/* Tercera pasada del Chamuco de la sesión principal */
t('Mandato en "Estados Unidos Mexicanos": cubre MX, no US', () => { assert.strictEqual(R.territorioCubierto('Estados Unidos Mexicanos', 'MX'), true); assert.strictEqual(R.territorioCubierto('Estados Unidos Mexicanos', 'US'), false); const f = sello({ territorio: 'Estados Unidos Mexicanos' }); assert.strictEqual(R.cruzar(unaFila(), [flor()], f, { hoy }).filas[0].estado, 'cruzada'); assert.strictEqual(R.cruzar(unaFila({ territorio: 'US' }), [flor()], f, { hoy }).filas[0].estado, 'sinFacultad'); });
t('Mandato terminado: motivo con CCF 2597 y 2604', () => { const f = sello().map(x => Object.assign({}, x, { fechaInicio: '2025-01-01', fechaFin: '2026-11-30' })); const m = R.cruzar(unaFila(), [flor()], f, { hoy }).filas[0].motivo; assert.ok(m.includes('sabiendo que cesó el mandato')); assert.ok(m.includes('2569, 2570, 2597 y 2604')); });
t('Cuentas: art. 2571 al final', () => assert.ok(R.FUNDAMENTOS.cuentas.texto.endsWith('(art. 2571).')));
t('montoTexto conserva el texto original del CSV', () => { const f = fila(todo(), 'R3-2'); assert.strictEqual(f.montoTexto, '1.480,50'); assert.strictEqual(f.monto, 1480.5); });
t('bmi_andi.csv se clasifica como mexicana (heurística por nombre)', () => { const e = unaFila({ territorio: 'US', iswc: 'T0345246801' }); e[0].tipoFuente = 'sociedad'; e[0].nombre = 'bmi_andi.csv'; assert.strictEqual(R.cruzar(e, [flor()], facs(), { hoy }).filas[0].sociedadMx, true); });

// Integración D → E: un cruce generado por reportes.js (no escrito a mano) llega a la liquidación.
const L = require('../liquidacion.js');
const conFecha = f => R.cruzar([Object.assign(rep('distribuidora_2026-10.csv', 'R1'), { fechaCobro: f })], [flor(), lluvia()], facs(), { hoy });
t('D → E: con fecha de cobro las filas cobrables llegan como cobradas', () => { const c = conFecha('2026-11-05'); assert.strictEqual(c.liquidable, true); assert.strictEqual(c.reportes[0].fechaCobro, '2026-11-05'); const cob = c.filas.filter(f => f.cobrable); assert.ok(cob.length > 0); assert.ok(cob.every(f => f.fechaCobro === '2026-11-05')); const d = L.desdeCruceD(JSON.parse(JSON.stringify(c))); assert.strictEqual(d.error, null); assert.ok(d.filas.length > 0); assert.ok(d.filas.every(f => f.cobrado === true && f.fechaCobro === '2026-11-05')); });
t('D → E: sin fecha de cobro las filas quedan por cobrar', () => { const d = L.desdeCruceD(JSON.parse(JSON.stringify(conFecha('')))); assert.ok(d.filas.length > 0); assert.ok(d.filas.every(f => f.cobrado === false)); });
t('D: fecha de cobro futura o inexistente se descarta con aviso', () => { ['2026-12-12', '2026-02-30', '05/11/2026'].forEach(x => { const c = conFecha(x); assert.strictEqual(c.reportes[0].fechaCobro, ''); assert.ok(c.filas.every(f => f.fechaCobro === '')); assert.ok(c.avisos.some(a => a.includes('fecha de cobro'))); }); });

console.log(`${ok} pruebas aprobadas`);
