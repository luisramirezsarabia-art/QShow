// Pruebas del contrato (etapa C): node app/test/contrato.test.js
const assert = require('assert');
const M = require('../motor.js');
const C = require('../contrato.js');
let ok = 0;
const t = (nombre, fn) => { fn(); ok++; console.log('✓', nombre); };
const hoy = new Date(2026, 11, 11);
const obraBase = () => ({
  titulo: 'Flor de mi corazón', iswc: 'T-034.524.680-1', registro: '03-2026-000000000001-01',
  autores: [{ nombre: 'Ana Ruiz', rol: 'letra', pct: 60 }, { nombre: 'Beto Lara', rol: 'música', pct: 40 }],
  grabaciones: [{ version: 'Original', interprete: 'Ana Ruiz', productor: 'Sello Demo', isrc: 'MX-A12-24-00001', anio: 2024 }]
});
const params = () => ({ socioSGC: 'no', talento: 'Ana Ruiz', derechos: ['autor', 'interprete'], territorio: 'Todo el mundo', vigencia: 3, comision: 20, facultades: ['cobrar', 'reportes'] });
const prep = (o, p) => C.preparar(o, M.diagnosticar(o, hoy), p, hoy);
const tit = r => r.bloqueos.concat(r.avisos).map(x => x.titulo);

t('Caso completo: se puede firmar', () => { const r = prep(obraBase(), params()); assert.ok(r.puede, tit(r).join('|')); assert.strictEqual(r.facultadesPorObra.length, 1); });
t('Resumen dice que no cede derechos', () => assert.ok(prep(obraBase(), params()).resumen[0].includes('no los vendes ni los cedes')));
t('Diagnóstico B en rojo bloquea', () => { const o = obraBase(); o.autores[1].pct = 60; assert.ok(!prep(o, params()).puede); });
t('Talento que no es titular bloquea', () => { const p = params(); p.talento = 'Zoe Paz'; assert.ok(tit(prep(obraBase(), p)).includes('El talento no aparece como titular')); });
t('Derecho que no tiene bloquea', () => { const p = params(); p.derechos = ['productor']; const r = prep(obraBase(), p); assert.ok(!r.puede); assert.ok(tit(r).some(x => x.includes('no es titular de'))); });
t('Sin comisión bloquea', () => { const p = params(); delete p.comision; assert.ok(tit(prep(obraBase(), p)).includes('Falta la comisión de QShow')); });
t('Comisión 100 bloquea', () => { const p = params(); p.comision = 100; assert.ok(tit(prep(obraBase(), p)).includes('Comisión fuera de rango')); });
t('Vigencia larga avisa', () => { const p = params(); p.vigencia = 10; const r = prep(obraBase(), p); assert.ok(r.puede); assert.ok(tit(r).includes('Vigencia larga')); });
t('Editora avisa y entra al checklist', () => { const o = obraBase(); o.autores[0].editora = 'Editora Demo'; const r0 = prep(o, params()); assert.ok(tit(r0).includes('Falta el contrato de edición')); const p = params(); p.soporteEdicion = true; const r = prep(o, p); assert.ok(r.puede); assert.ok(tit(r).includes('Hay una editora')); assert.ok(r.checklist.some(x => x.includes('edición'))); });
t('Encargo avisa', () => { const o = obraBase(); o.encargo = true; o.comitente = 'Agencia X'; o.autores = [{ nombre: 'Ana Ruiz', rol: 'letra y música', pct: 100 }]; const p = params(); p.derechos = ['autor']; assert.ok(!prep(o, p).puede); p.soporteEncargo = true; const r = prep(o, p); assert.ok(tit(r).includes('Obra por encargo')); assert.ok(r.clausulas[2].texto.includes('únicamente la regalía')); assert.ok(!r.resumen[0].includes('siguen siendo tuyos')); });
t('Sólo autor: no lista grabaciones', () => { const p = params(); p.derechos = ['autor']; const r = prep(obraBase(), p); assert.ok(!r.clausulas[2].texto.includes('Grabaciones')); });
t('Resumen: comisión más IVA', () => assert.ok(prep(obraBase(), params()).resumen[3].includes('más IVA')));
t('Aviso art. 196 y testigos', () => { const r = prep(obraBase(), params());  assert.ok(r.clausulas.at(-1).texto.includes('\u27E6TESTIGO 1\u27E7')); });
t('Comisión 40 avisa lesión', () => { const p = params(); p.comision = 40; assert.ok(tit(prep(obraBase(), p)).includes('Comisión alta')); });
t('Intérprete: aviso de irrenunciable', () => assert.ok(tit(prep(obraBase(), params())).includes('Remuneración irrenunciable del intérprete')));
t('Pendientes en corchetes en el contrato', () => assert.ok(prep(obraBase(), params()).clausulas[0].texto.includes('\u27E6RFC\u27E7')));
t('Sin diagnóstico: bloqueo', () => assert.ok(!C.preparar(null, null, params(), hoy).puede));
t('Título con corchetes no se toma como pendiente', () => { const o = obraBase(); o.titulo = 'Corrido [En Vivo]'; const r = prep(o, params()); assert.ok(r.clausulas[2].texto.includes('Corrido [En Vivo]')); assert.ok(!r.clausulas[2].texto.includes('\u27E6En Vivo')); });
t('Dos espacios en el nombre = misma persona', () => { const o = obraBase(); o.autores[0].nombre = 'Ana  Ruiz'; assert.ok(prep(o, params()).puede); });
t('Socio de SGC sin apoderado bloquea; con él, cláusula y aviso', () => { const p = params(); p.socioSGC = 'si'; assert.ok(tit(prep(obraBase(), p)).includes('Falta el apoderado autorizado')); p.apoderado = 'Luz Mar'; p.oficio = 'OF-1'; const r = prep(obraBase(), p); assert.ok(r.puede); assert.ok(r.clausulas.some(c => c.texto.includes('no es sustituible ni delegable'))); assert.ok(tit(r).includes('Mandato previo a una sociedad de gestión')); });
t('Sin definir SGC bloquea', () => { const p = params(); delete p.socioSGC; assert.ok(!prep(obraBase(), p).puede); });
t('Resumen: irrenunciable sin excepción', () => assert.ok(prep(obraBase(), params()).resumen.some(x => x.includes('nunca puede renunciar'))));
t('Socio: poder directo al apoderado, firma y constancia SGC', () => { const p = params(); p.socioSGC = 'si'; p.apoderado = 'Luz Mar'; p.oficio = 'OF-1'; const r = prep(obraBase(), p); assert.ok(r.clausulas.some(c => c.texto.includes('otorga directamente a Luz Mar'))); assert.ok(r.clausulas.at(-1).texto.includes('Apoderado: Luz Mar')); assert.ok(r.resumen[0].includes('Luz Mar')); assert.ok(r.checklist.some(x => x.includes('art. 195'))); });
t('Socio: QShow no cobra; poder completo art. 111', () => { const p = params(); p.socioSGC = 'si'; p.apoderado = 'Luz Mar'; p.oficio = 'OF-1'; p.facultades = ['cobrar', 'reportes', 'reclamar']; const r = prep(obraBase(), p); const ter = r.clausulas.find(c => c.titulo.startsWith('Tercera.')).texto; assert.ok(!ter.includes('Cobrar y recibir')); const bis = r.clausulas.find(c => c.titulo.startsWith('Tercera bis')).texto; assert.ok(bis.includes('Vigencia') && bis.includes('rendirá') && bis.includes('REMUNERACIÓN DEL APODERADO')); assert.ok(r.clausulas.find(c => c.titulo.startsWith('Sexta')).texto.includes('que el apoderado cobre')); assert.ok(r.clausulas.find(c => c.titulo.startsWith('Octava')).texto.includes('cobradas por el apoderado')); });
t('Socio sólo con cobrar: bloquea', () => { const p = params(); p.socioSGC = 'si'; p.apoderado = 'L'; p.oficio = 'O'; p.facultades = ['cobrar']; assert.ok(!prep(obraBase(), p).puede); });
console.log(`\n${ok} pruebas aprobadas`);
