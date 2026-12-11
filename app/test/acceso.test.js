// Pruebas del motor de alta (Etapa A): node app/test/acceso.test.js
const assert = require('assert');
const A = require('../acceso.js');
let ok = 0;
const t = (nombre, fn) => { fn(); ok++; console.log('✓', nombre); };
const hoy = new Date('2026-12-11T12:00:00');
// Datos 100 % ficticios.
const base = () => ({
  nombreLegal: 'Valeria Montes Ochoa', nombreArtistico: 'Vale Montes', tipos: ['autor', 'interprete'],
  correo: 'vale.montes@ejemplo.mx', telefono: '33 1234 5678', curp: 'MOOV950412MJCNCL09', rfc: 'MOOV950412AB3',
  privacidad: { aceptado: true, fecha: '2026-12-11T10:00:00.000Z', version: 'A-0.1' },
  calidad: 'titular', declara: true, identificacion: { tipo: 'ine', archivo: 'C:\\fakepath\\ine_vale.pdf' }
});
const titulos = d => d.hallazgos.map(h => h.titulo);
const tiene = (d, x) => titulos(d).includes(x);

/* Identificadores */
t('CURP válida con verificador', () => { const r = A.validarCURP('MOOV950412MJCNCL09', hoy); assert.ok(r.ok && r.verificadorOk); assert.strictEqual(r.edad, 31); assert.strictEqual(r.menor, false); });
t('CURP con verificador erróneo: formato ok, verificador no', () => { const r = A.validarCURP('MOOV950412MJCNCL01', hoy); assert.ok(r.ok); assert.strictEqual(r.verificadorOk, false); assert.strictEqual(r.esperado, 9); });
t('CURP de 17 caracteres: longitud', () => assert.strictEqual(A.validarCURP('MOOV950412MJCNCL0', hoy).motivo, 'longitud'));
t('CURP con entidad inexistente', () => assert.strictEqual(A.validarCURP('MOOV950412MXXNCL09', hoy).motivo, 'entidad'));
t('CURP con fecha imposible (31 de febrero)', () => assert.strictEqual(A.validarCURP('MOOV950231MJCNCL09', hoy).motivo, 'fecha'));
t('CURP siglo XXI por diferenciador letra: menor', () => { const r = A.validarCURP('RUSM100803HSLZLTA7', hoy); assert.ok(r.ok && r.verificadorOk); assert.strictEqual(r.nacimiento, '2010-08-03'); assert.strictEqual(r.edad, 16); assert.ok(r.menor); });
t('CURP con fecha futura', () => assert.strictEqual(A.validarCURP('RUSM301231HSLZLTA0', hoy).motivo, 'futura'));
t('CURP acepta minúsculas y guiones', () => assert.ok(A.validarCURP('moov-950412-mjcncl09', hoy).ok));
t('Edad exacta: cumple 18 hoy', () => { const r = A.validarCURP('RUSM081211HSLZLTA0', hoy); assert.strictEqual(r.edad, 18); assert.strictEqual(r.menor, false); });
t('Edad exacta: cumple 18 mañana', () => { const r = A.validarCURP('RUSM081212HSLZLTA0', hoy); assert.strictEqual(r.edad, 17); assert.ok(r.menor); });
t('CURP de mañana es futura aunque en UTC ya sea mañana', () => { const r = A.validarCURP('MOOV261211MJCNCLA0', new Date(2026, 11, 10, 23, 30)); assert.strictEqual(r.motivo, 'futura'); });
t('CURP de hoy: edad 0', () => { const r = A.validarCURP('MOOV261211MJCNCLA0', new Date(2026, 11, 11, 0, 30)); assert.ok(r.ok); assert.strictEqual(r.edad, 0); });
t('Teléfono con +52 1 (formato móvil anterior)', () => assert.strictEqual(A.validarTelefono('+52 1 33 1234 5678').valor, '3312345678'));
t('RFC con Ñ descompuesta (NFD)', () => assert.ok(A.validarRFC('MUN\u0303O950412AB3'.normalize('NFD')).ok));
t('RFC persona física (13)', () => { const r = A.validarRFC('MOOV950412AB3'); assert.ok(r.ok); assert.strictEqual(r.persona, 'fisica'); });
t('RFC persona moral (12) con &', () => { const r = A.validarRFC('S&D190101AB1'); assert.ok(r.ok); assert.strictEqual(r.persona, 'moral'); });
t('RFC con 11 caracteres: longitud', () => assert.strictEqual(A.validarRFC('MOOV950412A').motivo, 'longitud'));
t('RFC con mes 13: fecha', () => assert.strictEqual(A.validarRFC('MOOV951312AB3').motivo, 'fecha'));
t('Correo válido e inválidos', () => { assert.ok(A.validarCorreo('a.b@ejemplo.com.mx').ok); ['a@b', 'a b@c.mx', 'a@@c.mx', 'a..b@c.mx', '.a@c.mx'].forEach(c => assert.ok(!A.validarCorreo(c).ok, c)); });
t('Teléfono: 10 dígitos, +52 y separadores', () => { assert.ok(A.validarTelefono('(33) 1234-5678').ok); assert.strictEqual(A.validarTelefono('+52 33 1234 5678').valor, '3312345678'); assert.ok(!A.validarTelefono('1234567').ok); assert.ok(!A.validarTelefono('33-1234-567a').ok); assert.ok(!A.validarTelefono('5233123456789').ok); });

/* Alta */
t('Alta completa: semáforo completo', () => { const d = A.validarAlta(base(), hoy); assert.strictEqual(d.semaforo, 'completo', titulos(d).join(' | ')); assert.strictEqual(d.color, 'verde'); });
t('Expediente: folio, datos y sólo nombre del archivo', () => { const e = A.validarAlta(base(), hoy).expediente; assert.ok(/^QS-A-[0-9A-Z]{7}$/.test(e.folio)); assert.strictEqual(e.identificacion.archivo, 'ine_vale.pdf'); assert.strictEqual(e.telefono, '3312345678'); assert.deepStrictEqual(e.tipos, ['autor', 'interprete']); assert.strictEqual(e.privacidad.fecha, '2026-12-11T10:00:00.000Z'); });
t('Folio estable para el mismo talento en días distintos', () => assert.strictEqual(A.validarAlta(base(), hoy).expediente.folio, A.validarAlta(base(), new Date('2027-03-01T12:00:00')).expediente.folio));
t('Sin aviso aceptado: bloqueado', () => { const o = base(); o.privacidad = { aceptado: false }; const d = A.validarAlta(o, hoy); assert.strictEqual(d.semaforo, 'bloqueado'); assert.ok(tiene(d, 'Falta aceptar el aviso de privacidad')); assert.ok(d.hallazgos[0].fund.some(f => f.cita.includes('LFPDPPP'))); });
t('Aviso aceptado sin fecha: bloqueado', () => { const o = base(); o.privacidad = { aceptado: true }; assert.ok(tiene(A.validarAlta(o, hoy), 'Constancia del aviso sin fecha válida')); });
t('Aviso con fecha futura: bloqueado', () => { const o = base(); o.privacidad.fecha = '2027-01-01T00:00:00Z'; assert.strictEqual(A.validarAlta(o, hoy).semaforo, 'bloqueado'); });
t('Sin nombre ni tipo: bloqueado', () => { const o = base(); o.nombreLegal = ' '; o.tipos = []; const d = A.validarAlta(o, hoy); assert.ok(tiene(d, 'Falta el nombre legal') && tiene(d, 'Falta el tipo de talento')); });
t('Tipo desconocido se ignora', () => { const o = base(); o.tipos = ['dj']; assert.ok(tiene(A.validarAlta(o, hoy), 'Falta el tipo de talento')); });
t('Acepta tipo único en `tipo`', () => { const o = base(); delete o.tipos; o.tipo = 'Productor'; assert.deepStrictEqual(A.validarAlta(o, hoy).expediente.tipos, ['productor']); });
t('Correo y teléfono inválidos: bloqueado', () => { const o = base(); o.correo = 'vale@'; o.telefono = '123'; const d = A.validarAlta(o, hoy); assert.ok(tiene(d, 'Correo electrónico inválido') && tiene(d, 'Teléfono inválido')); });
t('Sin CURP ni RFC: pendiente', () => { const o = base(); o.curp = ''; o.rfc = ''; const d = A.validarAlta(o, hoy); assert.strictEqual(d.semaforo, 'pendiente'); assert.ok(tiene(d, 'Sin CURP') && tiene(d, 'Sin RFC')); });
t('CURP inválida: bloqueado', () => { const o = base(); o.curp = 'XXXX'; assert.ok(tiene(A.validarAlta(o, hoy), 'CURP inválida')); });
t('Verificador CURP erróneo: pendiente, no bloqueado', () => { const o = base(); o.curp = 'MOOV950412MJCNCL01'; const d = A.validarAlta(o, hoy); assert.strictEqual(d.semaforo, 'pendiente'); });
t('RFC y CURP de personas distintas: pendiente', () => { const o = base(); o.rfc = 'PEGL880215AB3'; assert.ok(tiene(A.validarAlta(o, hoy), 'RFC y CURP no coinciden')); });
t('Menor como titular: bloqueado', () => { const o = base(); o.curp = 'RUSM100803HSLZLTA7'; o.rfc = ''; const d = A.validarAlta(o, hoy); assert.strictEqual(d.semaforo, 'bloqueado'); assert.ok(tiene(d, 'Persona menor de edad sin representante')); assert.ok(d.expediente.menor); });
t('Menor con patria potestad documentada: pendiente por revisión', () => {
  const o = base(); o.curp = 'RUSM100803HSLZLTA7'; o.rfc = ''; o.calidad = 'representante';
  o.representante = { nombre: 'Elena Salas Ruiz', caracter: 'patria', documento: 'Acta de nacimiento' };
  const d = A.validarAlta(o, hoy); assert.strictEqual(d.semaforo, 'pendiente', titulos(d).join(' | ')); assert.ok(tiene(d, 'Persona menor de edad representada')); assert.ok(tiene(d, 'Sin RFC (menor de edad)') && d.hallazgos.find(h => h.titulo === 'Sin RFC (menor de edad)').nivel === 'ambar');
});
t('Patria potestad sobre adulto: bloqueado (art. 443)', () => { const o = base(); o.calidad = 'representante'; o.representante = { nombre: 'X', caracter: 'patria', documento: 'Acta' }; const d = A.validarAlta(o, hoy); assert.ok(tiene(d, 'Patria potestad sobre una persona mayor de edad')); assert.ok(d.hallazgos[0].fund.some(f => f.cita.includes('443'))); });
t('Representante sin nombre ni carácter: bloqueado', () => { const o = base(); o.calidad = 'representante'; const d = A.validarAlta(o, hoy); assert.ok(tiene(d, 'Falta el nombre del representante') && tiene(d, 'Falta el carácter del representante') && tiene(d, 'Falta el documento que acredita la representación')); });
t('Sin declaración de veracidad: bloqueado', () => { const o = base(); o.declara = false; assert.ok(tiene(A.validarAlta(o, hoy), 'Falta la declaración de veracidad')); });
t('Sin calidad declarada: bloqueado', () => { const o = base(); delete o.calidad; assert.ok(tiene(A.validarAlta(o, hoy), 'Falta declarar en qué calidad se registra')); });
t('Persona moral autora: bloqueado (LFDA art. 12)', () => { const o = base(); o.curp = ''; o.rfc = 'SDE190101AB1'; o.calidad = 'representante'; o.representante = { nombre: 'Luis Pérez', caracter: 'apoderado', documento: 'Poder notarial' }; const d = A.validarAlta(o, hoy); assert.ok(tiene(d, 'Una persona moral no puede ser autora ni intérprete')); assert.strictEqual(d.expediente.persona, 'moral'); });
t('Productor persona moral con apoderado: completo sin pedir CURP', () => { const o = base(); o.nombreLegal = 'Sello Demo, S.A. de C.V.'; o.tipos = ['productor']; o.curp = ''; o.rfc = 'SDE190101AB1'; o.calidad = 'representante'; o.representante = { nombre: 'Luis Pérez Gil', caracter: 'apoderado', documento: 'Acta constitutiva y poder notarial' }; const d = A.validarAlta(o, hoy); assert.strictEqual(d.semaforo, 'completo', titulos(d).join(' | ')); assert.ok(!tiene(d, 'Sin CURP')); });
t('Persona moral como titular directa: bloqueado (CCF art. 27)', () => { const o = base(); o.tipos = ['productor']; o.curp = ''; o.rfc = 'SDE190101AB1'; assert.ok(tiene(A.validarAlta(o, hoy), 'Una persona moral se registra por medio de su representante')); });
t('Sin identificación: pendiente', () => { const o = base(); o.identificacion = {}; const d = A.validarAlta(o, hoy); assert.strictEqual(d.semaforo, 'pendiente'); assert.ok(tiene(d, 'Falta la referencia de identificación')); });
t('Rojos primero', () => { const o = base(); o.correo = ''; o.identificacion = {}; assert.strictEqual(A.validarAlta(o, hoy).hallazgos[0].nivel, 'rojo'); });
t('Claves de prototipo no se aceptan como tipo o carácter', () => { const o = base(); o.tipos = ['constructor', '__proto__']; o.calidad = 'representante'; o.representante = { nombre: 'X', caracter: 'constructor', documento: 'Y' }; o.identificacion.tipo = 'constructor'; const d = A.validarAlta(o, hoy); assert.ok(tiene(d, 'Falta el tipo de talento') && tiene(d, 'Falta el carácter del representante')); assert.strictEqual(d.expediente.identificacion.tipo, null); });
t('Entrada vacía o nula no truena', () => { assert.strictEqual(A.validarAlta(null, hoy).semaforo, 'bloqueado'); assert.strictEqual(A.validarAlta({}, hoy).semaforo, 'bloqueado'); });
t('Todo hallazgo con fundamento trae cita y texto', () => { const o = base(); o.privacidad = {}; o.curp = ''; o.calidad = 'representante'; A.validarAlta(o, hoy).hallazgos.forEach(h => h.fund.forEach(f => assert.ok(f.cita && f.texto))); });
t('Advertencia: reglas, no IA, y ⚖️ VALIDAR', () => { const a = A.validarAlta(base(), hoy).advertencia; assert.ok(a.includes('no por IA') && a.includes('⚖️ VALIDAR')); });
t('Titular derivado persona moral no se bloquea', () => { const o = base(); o.curp = ''; o.rfc = 'SDE190101AB1'; o.tipos = ['derivado']; o.calidad = 'representante'; o.representante = { nombre: 'Luis Pérez Gil', caracter: 'apoderado', documento: 'Poder notarial 123' }; const d = A.validarAlta(o, hoy); assert.ok(!tiene(d, 'Una persona moral no puede ser autora ni intérprete')); assert.strictEqual(d.rojos, 0, titulos(d).join(' | ')); });
t('Tutela sobre persona moral: rojo', () => { const o = base(); o.curp = ''; o.rfc = 'SDE190101AB1'; o.tipos = ['productor']; o.calidad = 'representante'; o.representante = { nombre: 'Luis Pérez Gil', caracter: 'tutela', documento: 'x' }; const d = A.validarAlta(o, hoy); assert.ok(tiene(d, 'La tutela no aplica a una persona moral')); assert.strictEqual(d.semaforo, 'bloqueado'); });
console.log(`${ok} pruebas aprobadas`);
