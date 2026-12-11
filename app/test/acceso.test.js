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
  privacidad: { aceptado: true, fecha: '2026-12-11T10:00:00.000Z', version: A.AVISO_VERSION },
  calidad: 'titular', declara: true, identificacion: { tipo: 'ine', archivo: 'C:\\fakepath\\ine_vale.pdf' }
});
const titulos = d => d.hallazgos.map(h => h.titulo);
const tiene = (d, x) => titulos(d).includes(x);
const nivel = (d, x) => (d.hallazgos.find(h => h.titulo === x) || {}).nivel;
// Mientras el aviso sea de demostración, un alta sin otros pendientes queda en ámbar sólo por eso.
const soloDemo = d => d.rojos === 0 && d.hallazgos.filter(h => h.nivel === 'ambar').map(h => h.titulo).join('|') === 'Aviso en versión de demostración';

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
t('Alta completa: sólo queda el aviso de demostración', () => { const d = A.validarAlta(base(), hoy); assert.ok(A.AVISO_DEMO); assert.ok(soloDemo(d), titulos(d).join(' | ')); assert.strictEqual(d.semaforo, 'pendiente'); });
t('Expediente: folio, datos y sólo nombre del archivo', () => { const e = A.validarAlta(base(), hoy).expediente; assert.ok(/^QS-A-[0-9A-Z]{7}$/.test(e.folio)); assert.strictEqual(e.identificacion.archivo, 'ine_vale.pdf'); assert.strictEqual(e.telefono, '3312345678'); assert.deepStrictEqual(e.tipos, ['autor', 'interprete']); assert.strictEqual(e.privacidad.fecha, '2026-12-11T10:00:00.000Z'); });
t('Folio estable para el mismo talento en días distintos', () => assert.strictEqual(A.validarAlta(base(), hoy).expediente.folio, A.validarAlta(base(), new Date('2027-03-01T12:00:00')).expediente.folio));
t('Sin aviso aceptado: bloqueado', () => { const o = base(); o.privacidad = { aceptado: false }; const d = A.validarAlta(o, hoy); assert.strictEqual(d.semaforo, 'bloqueado'); assert.ok(tiene(d, 'Falta aceptar el aviso de privacidad')); assert.ok(d.hallazgos[0].fund.some(f => f.cita.includes('LFPDPPP'))); });
t('Aviso aceptado sin fecha: bloqueado', () => { const o = base(); o.privacidad = { aceptado: true }; assert.ok(tiene(A.validarAlta(o, hoy), 'Constancia del aviso sin fecha válida')); });
t('Aviso con fecha futura: bloqueado', () => { const o = base(); o.privacidad.fecha = '2027-01-01T00:00:00Z'; assert.strictEqual(A.validarAlta(o, hoy).semaforo, 'bloqueado'); });
t('Sin nombre ni tipo: bloqueado', () => { const o = base(); o.nombreLegal = ' '; o.tipos = []; const d = A.validarAlta(o, hoy); assert.ok(tiene(d, 'Falta el nombre legal') && tiene(d, 'Falta el tipo de talento')); });
t('Tipo desconocido se ignora', () => { const o = base(); o.tipos = ['dj']; assert.ok(tiene(A.validarAlta(o, hoy), 'Falta el tipo de talento')); });
t('Acepta tipo único en `tipo`', () => { const o = base(); delete o.tipos; o.tipo = 'Productor'; assert.deepStrictEqual(A.validarAlta(o, hoy).expediente.tipos, ['productor']); });
t('Correo y teléfono inválidos: bloqueado', () => { const o = base(); o.correo = 'vale@'; o.telefono = '123'; const d = A.validarAlta(o, hoy); assert.ok(tiene(d, 'Correo electrónico inválido') && tiene(d, 'Teléfono inválido')); });
t('Sin CURP ni RFC, mayoría declarada: pendiente', () => { const o = base(); o.curp = ''; o.rfc = ''; o.mayorEdad = true; const d = A.validarAlta(o, hoy); assert.strictEqual(d.semaforo, 'pendiente'); assert.ok(tiene(d, 'Sin CURP') && tiene(d, 'Sin RFC')); });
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
t('Productor persona moral con apoderado: completo sin pedir CURP', () => { const o = base(); o.nombreLegal = 'Sello Demo, S.A. de C.V.'; o.tipos = ['productor']; o.curp = ''; o.rfc = 'SDE190101AB1'; o.calidad = 'representante'; o.representante = { nombre: 'Luis Pérez Gil', caracter: 'apoderado', documento: 'Acta constitutiva y poder notarial' }; const d = A.validarAlta(o, hoy); assert.ok(soloDemo(d), titulos(d).join(' | ')); assert.ok(!tiene(d, 'Sin CURP')); });
t('Persona moral como titular directa: bloqueado (CCF art. 27)', () => { const o = base(); o.tipos = ['productor']; o.curp = ''; o.rfc = 'SDE190101AB1'; assert.ok(tiene(A.validarAlta(o, hoy), 'Una persona moral se registra por medio de su representante')); });
t('Sin identificación: pendiente', () => { const o = base(); o.identificacion = {}; const d = A.validarAlta(o, hoy); assert.strictEqual(d.semaforo, 'pendiente'); assert.ok(tiene(d, 'Falta la referencia de identificación')); });
t('Rojos primero', () => { const o = base(); o.correo = ''; o.identificacion = {}; assert.strictEqual(A.validarAlta(o, hoy).hallazgos[0].nivel, 'rojo'); });
t('Claves de prototipo no se aceptan como tipo o carácter', () => { const o = base(); o.tipos = ['constructor', '__proto__']; o.calidad = 'representante'; o.representante = { nombre: 'X', caracter: 'constructor', documento: 'Y' }; o.identificacion.tipo = 'constructor'; const d = A.validarAlta(o, hoy); assert.ok(tiene(d, 'Falta el tipo de talento') && tiene(d, 'Falta el carácter del representante')); assert.strictEqual(d.expediente.identificacion.tipo, null); });
t('Entrada vacía o nula no truena', () => { assert.strictEqual(A.validarAlta(null, hoy).semaforo, 'bloqueado'); assert.strictEqual(A.validarAlta({}, hoy).semaforo, 'bloqueado'); });
t('Todo hallazgo con fundamento trae cita y texto', () => { const o = base(); o.privacidad = {}; o.curp = ''; o.calidad = 'representante'; A.validarAlta(o, hoy).hallazgos.forEach(h => h.fund.forEach(f => assert.ok(f.cita && f.texto))); });
t('Advertencia: reglas, no IA, y ⚖️ VALIDAR', () => { const a = A.validarAlta(base(), hoy).advertencia; assert.ok(a.includes('no por IA') && a.includes('⚖️ VALIDAR')); });
t('Titular derivado persona moral no se bloquea', () => { const o = base(); o.curp = ''; o.rfc = 'SDE190101AB1'; o.tipos = ['derivado']; o.calidad = 'representante'; o.representante = { nombre: 'Luis Pérez Gil', caracter: 'apoderado', documento: 'Poder notarial 123' }; const d = A.validarAlta(o, hoy); assert.ok(!tiene(d, 'Una persona moral no puede ser autora ni intérprete')); assert.strictEqual(d.rojos, 0, titulos(d).join(' | ')); });
t('Tutela sobre persona moral: rojo', () => { const o = base(); o.curp = ''; o.rfc = 'SDE190101AB1'; o.tipos = ['productor']; o.calidad = 'representante'; o.representante = { nombre: 'Luis Pérez Gil', caracter: 'tutela', documento: 'x' }; const d = A.validarAlta(o, hoy); assert.ok(tiene(d, 'La tutela no aplica a una persona moral')); assert.strictEqual(d.semaforo, 'bloqueado'); });
/* Correcciones del Chamuco (segunda ronda) */
// 1. Mayoría de edad
t('Titular sin CURP ni RFC ni declaración: rojo mayoría no acreditada', () => { const o = base(); o.curp = ''; o.rfc = ''; const d = A.validarAlta(o, hoy); assert.strictEqual(nivel(d, 'Mayoría de edad no acreditada'), 'rojo'); assert.ok(d.hallazgos.find(h => h.titulo === 'Mayoría de edad no acreditada').detalle.includes('646')); });
t('Titular sin CURP con RFC de menor: edad por RFC y bloqueado', () => { const o = base(); o.curp = ''; o.rfc = 'RUSM100803AB1'; const d = A.validarAlta(o, hoy); assert.strictEqual(d.expediente.edad, 16); assert.strictEqual(d.expediente.fuenteEdad, 'RFC'); assert.ok(tiene(d, 'Persona menor de edad sin representante')); });
t('Titular sin CURP con RFC de adulto: edad por RFC, sin rojo de mayoría', () => { const o = base(); o.curp = ''; const d = A.validarAlta(o, hoy); assert.strictEqual(d.expediente.edad, 31); assert.ok(!tiene(d, 'Mayoría de edad no acreditada')); assert.ok(tiene(d, 'Edad tomada del RFC')); });
t('Mayoría declarada sin claves: ámbar, no rojo', () => { const o = base(); o.curp = ''; o.rfc = ''; o.mayorEdad = true; assert.strictEqual(nivel(A.validarAlta(o, hoy), 'Mayoría de edad declarada, sin acreditar'), 'ambar'); });
t('Menor por CURP aunque se declare mayor: sigue bloqueado', () => { const o = base(); o.curp = 'RUSM100803HSLZLTA7'; o.rfc = ''; o.mayorEdad = true; const d = A.validarAlta(o, hoy); assert.ok(tiene(d, 'Persona menor de edad sin representante')); assert.ok(d.hallazgos[0].detalle.includes('aunque se declaró mayor')); });
// 2. Tutela
t('Tutela sobre adulto: ámbar con 1a./J. 142/2022 y CNPCyF', () => { const o = base(); o.calidad = 'representante'; o.representante = { nombre: 'Luis', caracter: 'tutela', documento: 'auto' }; const d = A.validarAlta(o, hoy); const h = d.hallazgos.find(x => x.titulo === 'Tutela de una persona mayor de edad'); assert.strictEqual(h.nivel, 'ambar'); assert.ok(h.detalle.includes('142/2022') && h.detalle.includes('445 a 451') && h.detalle.includes('⚖️ VALIDAR')); });
t('Tutela de menor: auto de discernimiento', () => { const o = base(); o.curp = 'RUSM100803HSLZLTA7'; o.rfc = ''; o.calidad = 'representante'; o.representante = { nombre: 'Luis', caracter: 'tutela', documento: 'auto' }; const d = A.validarAlta(o, hoy); assert.ok(tiene(d, 'Persona menor de edad bajo tutela')); assert.ok(d.hallazgos.find(h => h.titulo === 'Persona menor de edad bajo tutela').fund.some(f => f.cita.includes('462'))); });
// 3. Extranjeros
t('Teléfono internacional (+1) válido; +52 sigue nacional', () => { const r = A.validarTelefono('+1 213 555 0101'); assert.ok(r.ok && r.internacional); assert.strictEqual(r.valor, '+12135550101'); assert.ok(!A.validarTelefono('+44 12').ok); assert.ok(!A.validarTelefono('+0 1234 5678').ok); assert.ok(!A.validarTelefono('12+3456789012').ok); assert.strictEqual(A.validarTelefono('+52 33 1234 5678').valor, '3312345678'); });
t('Extranjero sin CURP con NIF y pasaporte: sin rojos', () => { const o = base(); o.residencia = 'extranjero'; o.curp = ''; o.rfc = '123-45-6789'; o.telefono = '+1 213 555 0101'; o.mayorEdad = true; o.identificacion = { tipo: 'pasaporte', archivo: 'p.pdf' }; const d = A.validarAlta(o, hoy); assert.strictEqual(d.rojos, 0, titulos(d).join(' | ')); assert.strictEqual(nivel(d, 'Sin CURP (persona extranjera)'), 'verde'); assert.strictEqual(nivel(d, 'Identificador fiscal extranjero no verificado'), 'ambar'); assert.strictEqual(d.expediente.nifExtranjero, '123456789'); });
t('Extranjero sin RFC ni NIF: ámbar con CFF 27 apartado D', () => { const o = base(); o.residencia = 'extranjero'; o.curp = ''; o.rfc = ''; o.mayorEdad = true; const d = A.validarAlta(o, hoy); const h = d.hallazgos.find(x => x.titulo === 'Sin RFC ni identificador fiscal'); assert.strictEqual(h.nivel, 'ambar'); assert.ok(h.fund.some(f => f.cita.includes('apartado D'))); });
// 4. Tipo de persona
t('Nombre de sociedad sin RFC: parece persona moral', () => { ['Sello SA de CV', 'Editora Demo, S.A. de C.V.', 'Música Viva A.C.', 'Disquera X S. de R.L.', 'Ritmo SAS', 'Grupo Sonoro S.A.B. de C.V.', 'Fondo X S.A.P.I.B. de C.V.', 'Cooperativa Son S.C.L.', 'Fundación Y I.A.P.', 'Coro Z Asociación Civil', 'Editora Demo, SA'].forEach(n => { const o = base(); o.nombreLegal = n; o.curp = ''; o.rfc = ''; assert.strictEqual(nivel(A.validarAlta(o, hoy), 'Parece persona moral sin RFC'), 'ambar', n); }); });
t('Nombres de persona no parecen sociedad', () => { ['Valeria Montes Ochoa', 'Ana Sac Ruiz', 'Luis Sá', 'Ana Sa', 'Carlos Sc', 'Pedro Sánchez Ac'].forEach(n => { const o = base(); o.nombreLegal = n; assert.ok(!tiene(A.validarAlta(o, hoy), 'Parece persona moral sin RFC'), n); }); });
t('Tipo de persona explícito moral sin RFC aplica reglas de moral', () => { const o = base(); o.tipoPersona = 'moral'; o.curp = ''; o.rfc = ''; const d = A.validarAlta(o, hoy); assert.strictEqual(d.expediente.persona, 'moral'); assert.ok(tiene(d, 'Una persona moral no puede ser autora ni intérprete')); });
t('Tipo de persona y RFC contradictorios: rojo', () => { const o = base(); o.tipoPersona = 'moral'; assert.strictEqual(nivel(A.validarAlta(o, hoy), 'Tipo de persona y RFC no coinciden'), 'rojo'); });
// 6 y 12. Aviso
t('Aviso de otra versión: rojo', () => { const o = base(); o.privacidad.version = 'A-0.1'; assert.strictEqual(nivel(A.validarAlta(o, hoy), 'Aceptación de otra versión del aviso'), 'rojo'); });
t('Aviso de demostración: ámbar, nunca verde', () => { const d = A.validarAlta(base(), hoy); assert.strictEqual(nivel(d, 'Aviso en versión de demostración'), 'ambar'); assert.ok(!tiene(d, 'Aviso de privacidad aceptado')); assert.ok(d.hallazgos.find(h => h.titulo === 'Aviso en versión de demostración').detalle.includes('15, fracc. I')); });
// 7, 8 y 10. Menores
t('Menor con patria potestad: firman ambos padres, regalías y datos (LGDNNA 76)', () => { const o = base(); o.curp = 'RUSM100803HSLZLTA7'; o.rfc = ''; o.calidad = 'representante'; o.representante = { nombre: 'Elena Salas Ruiz', caracter: 'patria', documento: 'Acta' }; const h = A.validarAlta(o, hoy).hallazgos.find(x => x.titulo === 'Persona menor de edad representada'); assert.ok(/ambos padres/.test(h.detalle) && /414/.test(h.detalle) && /abuelos/.test(h.detalle)); assert.ok(/art\. 429/.test(h.detalle) && /15 años/.test(h.detalle)); assert.ok(/LGDNNA, art\. 76/.test(h.detalle) && !/por analogía/.test(h.detalle)); assert.ok(h.fund.some(f => f.cita.includes('Niñas'))); });
t('Carácter de patria potestad incluye abuelos', () => assert.ok(/abuelos/.test(A.CARACTER.patria)));
// 9. Intérprete menor de 15
t('Intérprete menor de 15: ámbar LFT 175 Bis', () => { const o = base(); o.curp = 'RUSM130803HSLZLTA7'; o.rfc = ''; o.calidad = 'representante'; o.representante = { nombre: 'Elena', caracter: 'patria', documento: 'Acta' }; const d = A.validarAlta(o, hoy); assert.strictEqual(d.expediente.edad, 13); const h = d.hallazgos.find(x => x.titulo === 'Intérprete menor de 15 años'); assert.strictEqual(h.nivel, 'ambar'); assert.ok(h.fund[0].cita.includes('175 Bis')); });
t('Compositor menor de 15 sin interpretar: sin regla LFT', () => { const o = base(); o.tipos = ['compositor']; o.curp = 'RUSM130803HSLZLTA7'; o.rfc = ''; o.calidad = 'representante'; o.representante = { nombre: 'Elena', caracter: 'patria', documento: 'Acta' }; assert.ok(!tiene(A.validarAlta(o, hoy), 'Intérprete menor de 15 años')); });
// 11. Mandato y UMA
t('Mandato menciona la UMA con ⚖️ VALIDAR', () => { assert.ok(/UMA/.test(A.FUNDAMENTOS.mandato.texto) && /VALIDAR/.test(A.FUNDAMENTOS.mandato.texto)); const o = base(); o.calidad = 'representante'; o.representante = { nombre: 'L', caracter: 'apoderado', documento: '' }; assert.ok(/UMA/.test(A.validarAlta(o, hoy).hallazgos.find(h => h.titulo === 'Falta el documento que acredita la representación').detalle)); });
// 13. RFC genéricos
t('RFC genéricos del SAT: inválidos', () => { ['XAXX010101000', 'XEXX010101000'].forEach(r => { assert.strictEqual(A.validarRFC(r).motivo, 'generico'); const o = base(); o.rfc = r; const h = A.validarAlta(o, hoy).hallazgos.find(x => x.titulo === 'RFC inválido'); assert.ok(h && /genérico/.test(h.detalle)); }); });
t('RFC genérico tampoco pasa como NIF de extranjero', () => { const o = base(); o.residencia = 'extranjero'; o.rfc = 'XEXX010101000'; assert.ok(tiene(A.validarAlta(o, hoy), 'RFC inválido')); });
// 15. Texto del aviso
t('F.aviso distingue datos sensibles y finalidades con consentimiento', () => { const x = A.FUNDAMENTOS.aviso.texto; assert.ok(x.includes('identificando aquéllos que son sensibles') && x.includes('distinguiendo aquéllas que requieren el consentimiento')); });
t('Sin comillas angulares en los fundamentos', () => Object.values(A.FUNDAMENTOS).forEach(f => assert.ok(!/[«»]/.test(f.cita + f.texto))));
t('NIF: no acepta basura ni RFC mal capturado', () => { [['ABCDE', false], ['PEPJ991340AB3', false], ['12.345.678/0001-90', true], ['DE123456789', true]].forEach(([v, esNif]) => { const o = base(); o.residencia = 'extranjero'; o.curp = ''; o.rfc = v; o.mayorEdad = true; const d = A.validarAlta(o, hoy); assert.strictEqual(!!d.expediente.nifExtranjero, esNif, v); if (!esNif) assert.ok(tiene(d, 'RFC inválido'), v); }); });
t('Teléfono con (+1) o (+52) entre paréntesis', () => { assert.ok(A.validarTelefono('(+1) 213 555 0101').internacional); assert.strictEqual(A.validarTelefono('(+52) 55 1234 5678').valor, '5512345678'); assert.strictEqual(A.validarTelefono('+52 1 55 1234 5678').valor, '5512345678'); });
t('Siglo del RFC: aa ≤ año en curso es 2000; mayor, 1900', () => { const e = r => { const o = base(); o.curp = ''; o.rfc = r; return A.validarAlta(o, hoy).expediente.edad; }; assert.strictEqual(e('PEPJ000101AB3'), 26); assert.strictEqual(e('PEPJ261201AB3'), 0); assert.strictEqual(e('PEPJ270101AB3'), 99); });
t('Menor por RFC: el rojo advierte que la edad es aproximada', () => { const o = base(); o.curp = ''; o.rfc = 'RUSM100803AB1'; const h = A.validarAlta(o, hoy).hallazgos.find(x => x.titulo === 'Persona menor de edad sin representante'); assert.ok(/aproximada/.test(h.detalle)); });
t('Persona moral explícita con CURP: ámbar, sin edad', () => { const o = base(); o.tipoPersona = 'moral'; o.rfc = 'SDE190101AB1'; o.tipos = ['productor']; o.calidad = 'representante'; o.representante = { nombre: 'L', caracter: 'apoderado', documento: 'Poder' }; const d = A.validarAlta(o, hoy); assert.ok(tiene(d, 'CURP en un alta de persona moral')); assert.strictEqual(d.expediente.edad, null); });
console.log(`${ok} pruebas aprobadas`);
