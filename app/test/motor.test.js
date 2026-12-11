// Pruebas del motor: node app/test/motor.test.js
const assert = require('assert');
const M = require('../motor.js');
let ok = 0;
const t = (nombre, fn) => { fn(); ok++; console.log('✓', nombre); };
const hoy = new Date('2026-12-11');
const base = () => ({
  titulo: 'Flor de mi corazón', iswc: 'T-034.524.680-1', registro: '03-2026-111111111111-01',
  autores: [{ nombre: 'Ana Ruiz', rol: 'letra', pct: 50 }, { nombre: 'Beto Lara', rol: 'música', pct: 50 }],
  grabaciones: [{ version: 'Original', interprete: 'Ana Ruiz', productor: 'Sello Demo', isrc: 'MX-A12-24-00001', anio: 2024 }]
});
const titulos = d => d.hallazgos.map(h => h.titulo);

t('ISWC con verificador válido', () => assert.ok(M.validarISWC('T-034.524.680-1').ok));
t('ISWC con verificador inválido', () => { const r = M.validarISWC('T-034.524.680-2'); assert.ok(!r.ok); assert.strictEqual(r.esperado, 1); });
t('ISWC con formato inválido', () => assert.strictEqual(M.validarISWC('12345').motivo, 'formato'));
t('ISRC válido con guiones', () => assert.ok(M.validarISRC('MX-A12-24-00001').ok));
t('ISRC inválido', () => assert.ok(!M.validarISRC('MXA1224001').ok));

t('Obra completa: semáforo verde', () => { const d = M.diagnosticar(base(), hoy); assert.strictEqual(d.semaforo, 'verde', titulos(d).join(' | ')); assert.strictEqual(d.titulares.length, 4); });
t('Suma 110 %: rojo por conflicto', () => { const o = base(); o.autores[1].pct = 60; const d = M.diagnosticar(o, hoy); assert.strictEqual(d.semaforo, 'rojo'); assert.ok(titulos(d).includes('Las participaciones no suman 100 %')); });
t('Coautoría sin porcentajes: partes iguales', () => { const o = base(); o.autores.forEach(a => delete a.pct); const d = M.diagnosticar(o, hoy); assert.ok(titulos(d).includes('Coautoría sin porcentajes pactados')); assert.strictEqual(d.titulares[0].pct, 50); });
t('Porcentaje faltante en uno: rojo', () => { const o = base(); delete o.autores[1].pct; assert.strictEqual(M.diagnosticar(o, hoy).semaforo, 'rojo'); });
t('Sin registro: ámbar', () => { const o = base(); o.registro = ''; const d = M.diagnosticar(o, hoy); assert.strictEqual(d.semaforo, 'ambar'); assert.ok(titulos(d).includes('Obra sin registro ante INDAUTOR')); });
t('Obra por encargo: autor sin patrimoniales', () => { const o = base(); o.encargo = true; o.comitente = 'Agencia X'; const d = M.diagnosticar(o, hoy); assert.ok(d.titulares[0].titularPatrimonial.startsWith('Agencia X')); });
t('ISRC duplicado: rojo', () => { const o = base(); o.grabaciones.push({ ...o.grabaciones[0], version: 'Acústica' }); assert.ok(titulos(M.diagnosticar(o, hoy)).some(x => x.includes('ISRC duplicado'))); });
t('Año futuro: rojo', () => { const o = base(); o.grabaciones[0].anio = 2030; assert.strictEqual(M.diagnosticar(o, hoy).semaforo, 'rojo'); });
t('Vigencia del fonograma desde fijación', () => { const d = M.diagnosticar(base(), hoy); assert.ok(d.titulares.find(x => x.tipo === 'productor').vigencia.includes('2099')); });
t('Editora: ámbar y titular compartido', () => { const o = base(); o.autores[0].editora = 'Editora Demo'; const d = M.diagnosticar(o, hoy); assert.ok(titulos(d).includes('Hay derechos cedidos a una editora')); });
t('Rojos primero en hallazgos', () => { const o = base(); o.autores[1].pct = 10; o.registro = ''; const d = M.diagnosticar(o, hoy); assert.strictEqual(d.hallazgos[0].nivel, 'rojo'); });
t('Art. 81: dos letristas y un compositor = 25/25/50', () => { const o = base(); o.autores = [{ nombre: 'A', rol: 'letra' }, { nombre: 'B', rol: 'letra' }, { nombre: 'C', rol: 'música' }]; const d = M.diagnosticar(o, hoy); assert.deepStrictEqual(d.titulares.filter(x => x.tipo === 'autor').map(x => x.pct), [25, 25, 50]); });
t('Art. 81: letra y música + música = 75/25', () => { const o = base(); o.autores = [{ nombre: 'A', rol: 'letra y música' }, { nombre: 'B', rol: 'música' }]; const d = M.diagnosticar(o, hoy); assert.deepStrictEqual(d.titulares.filter(x => x.tipo === 'autor').map(x => x.pct), [75, 25]); });
t('Arreglista fuera del reparto legal', () => { const o = base(); o.autores = [{ nombre: 'A', rol: 'letra y música' }, { nombre: 'B', rol: 'arreglo' }]; const d = M.diagnosticar(o, hoy); assert.strictEqual(d.titulares[1].pct, null); assert.ok(titulos(d).includes('Hay arreglistas capturados')); });
t('Encargo: conserva regalía irrenunciable', () => { const o = base(); o.encargo = true; const d = M.diagnosticar(o, hoy); assert.ok(d.titulares[0].derechos.some(x => x.includes('irrenunciable'))); });
t('Coautoría: vigencia del último coautor', () => assert.ok(M.diagnosticar(base(), hoy).titulares[0].vigencia.includes('último coautor')));
t('Registro cita art. 168', () => { const o = base(); o.registro = ''; assert.ok(M.diagnosticar(o, hoy).hallazgos.some(h => h.fund.some(f => f.cita.includes('168')))); });
// Segunda pasada del Diablo
const aut = d => d.titulares.filter(x => x.tipo === 'autor');
t('Autor único sin %: verde y 100', () => { const o = base(); o.autores = [{ nombre: 'A', rol: 'letra y música' }]; const d = M.diagnosticar(o, hoy); assert.strictEqual(d.semaforo, 'verde', titulos(d).join('|')); assert.strictEqual(aut(d)[0].pct, 100); });
t('Sólo letristas: falta música, reparte 50', () => { const o = base(); o.autores = [{ nombre: 'A', rol: 'letra' }, { nombre: 'B', rol: 'letra' }]; const d = M.diagnosticar(o, hoy); assert.ok(titulos(d).includes('Falta el autor de la música')); assert.deepStrictEqual(aut(d).map(x => x.pct), [25, 25]); });
t('Instrumental: partes iguales entre compositores', () => { const o = base(); o.autores = [{ nombre: 'A', rol: 'música' }, { nombre: 'B', rol: 'música' }]; assert.deepStrictEqual(aut(M.diagnosticar(o, hoy)).map(x => x.pct), [50, 50]); });
t('Arreglista no vuelve coautor al autor único', () => { const o = base(); o.autores = [{ nombre: 'A', rol: 'letra y música' }, { nombre: 'B', rol: 'arreglo' }]; const d = M.diagnosticar(o, hoy); assert.strictEqual(aut(d)[0].vigencia, 'Vida del autor + 100 años'); assert.strictEqual(aut(d)[1].rol, 'Arreglo (obra derivada)'); });
t('Sólo arreglista: rojo sin obra original', () => { const o = base(); o.autores = [{ nombre: 'B', rol: 'arreglo' }]; assert.ok(titulos(M.diagnosticar(o, hoy)).includes('No hay autor de la obra original capturado')); });
t('Rol no reconocido = letra y música', () => { const o = base(); o.autores = [{ nombre: 'A', rol: 'compositor' }, { nombre: 'B', rol: 'compositor' }]; assert.deepStrictEqual(aut(M.diagnosticar(o, hoy)).map(x => x.pct), [50, 50]); });
t('Art. 133 en intérprete y productor', () => { const d = M.diagnosticar(base(), hoy); assert.ok(d.titulares.filter(x => x.tipo !== 'autor').every(x => x.fund[0].cita.includes('133'))); });
t('Autor único sólo letra sin %: ámbar, no rojo', () => { const o = base(); o.autores = [{ nombre: 'Ana', rol: 'letra' }]; const d = M.diagnosticar(o, hoy); assert.notStrictEqual(d.semaforo, 'rojo', titulos(d).join('|')); });
t('Porcentaje sin nombre: rojo', () => { const o = base(); o.autores.push({ nombre: '', pct: 50 }); assert.ok(titulos(M.diagnosticar(o, hoy)).includes('Hay un porcentaje sin nombre de autor')); });
t('Grabación sólo con productor se conserva', () => { const o = base(); o.grabaciones = [{ productor: 'S', anio: 2020 }]; assert.ok(M.diagnosticar(o, hoy).titulares.some(x => x.tipo === 'productor')); });
t('Datos corruptos no truenan', () => { M.diagnosticar({ titulo: 'x', autores: 'abc', grabaciones: [null] }, hoy); M.diagnosticar({ titulo: 'x', autores: [null], grabaciones: {} }, hoy); });
console.log(`${ok} pruebas aprobadas`);
