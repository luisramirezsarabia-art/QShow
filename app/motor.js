/*
 * QShow · Motor de diagnóstico de derechos (Etapa B · Repertorio)
 * Reglas explicables, sin conexión externa. Cada hallazgo cita su fundamento.
 * ⚖️ VALIDAR: fundamentos de orientación; se verifican antes de usarse en un escrito.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QShowMotor = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LFDA = 'Ley Federal del Derecho de Autor';
  const F = {
    proteccion: { cita: 'LFDA, art. 5', texto: 'La protección nace con la fijación de la obra; el registro no es requisito para tenerla.' },
    moral: { cita: 'LFDA, arts. 18 a 21', texto: 'Derecho moral: unido al autor, inalienable, imprescriptible, irrenunciable e inembargable.' },
    patrimonial: { cita: 'LFDA, arts. 24 a 27', texto: 'Derecho patrimonial: explotar la obra o autorizar a otros (reproducción, comunicación pública, distribución, transformación, entre otros).' },
    vigenciaAutor: { cita: 'LFDA, art. 29', texto: 'Los derechos patrimoniales duran la vida del autor y cien años después de su muerte.' },
    vigenciaCoautores: { cita: 'LFDA, art. 29', texto: 'En obras de coautoría, los cien años se cuentan a partir de la muerte del último coautor.' },
    autor: { cita: 'LFDA, art. 12', texto: 'Autor es la persona física que ha creado una obra literaria y artística.' },
    transmision: { cita: 'LFDA, arts. 30 a 33 y 58', texto: 'La transmisión de derechos patrimoniales es onerosa y temporal, y debe constar por escrito o es nula de pleno derecho; el autor conserva una participación o remuneración irrenunciable; para surtir efectos contra terceros se inscribe en el Registro; sin pacto, dura cinco años (más de quince sólo excepcionalmente). El contrato de edición de obra musical tiene reglas propias desde el art. 58.' },
    coautoria: { cita: 'LFDA, art. 80', texto: 'En coautoría, los derechos corresponden a todos los autores por partes iguales, salvo pacto en contrario o que se demuestre la autoría de cada uno.' },
    derivada: { cita: 'LFDA, art. 78', texto: 'Las obras derivadas, como los arreglos, se protegen en lo que tengan de originales, pero sólo pueden explotarse con autorización del titular del derecho patrimonial sobre la obra primigenia y, en los casos del art. 21-III, con consentimiento previo del titular del derecho moral.' },
    letraMusica: { cita: 'LFDA, art. 81', texto: 'Salvo pacto en contrario, el derecho de autor sobre una obra con música y letra pertenece por partes iguales al autor de la parte literaria y al de la parte musical.' },
    encargo: { cita: 'LFDA, arts. 83 y 83 bis', texto: 'Salvo pacto en contrario, quien comisiona la obra o paga por la colaboración tiene los derechos patrimoniales y las facultades de divulgación, integridad y colección; el autor conserva el derecho a que se le mencione como autor. En obra musical, quien participa de forma remunerada conserva la regalía irrenunciable por comunicación o transmisión pública (arts. 26 bis y 117 bis). En caso de duda, el contrato se interpreta a favor del autor.' },
    interprete: { cita: 'LFDA, arts. 116, 117 bis, 118 y 133', texto: 'El artista intérprete o ejecutante tiene el derecho irrenunciable a percibir una remuneración por el uso o explotación de sus interpretaciones con fines de lucro directo o indirecto, y puede oponerse a su fijación, reproducción o comunicación pública sin autorización. Una vez que el fonograma entró legalmente al comercio, no puede oponerse a su comunicación directa al público si el usuario paga; a falta de acuerdo, el pago se divide por partes iguales entre intérpretes y productores (art. 133).' },
    vigenciaInterprete: { cita: 'LFDA, art. 122', texto: 'Los derechos del artista intérprete duran setenta y cinco años, contados desde la primera fijación de la interpretación en un fonograma.' },
    productor: { cita: 'LFDA, arts. 130, 131, 131 bis, 132 y 133', texto: 'Productor del fonograma es quien fija por primera vez los sonidos y es responsable de su edición, reproducción y publicación. Puede autorizar o prohibir su reproducción, la importación de copias no autorizadas, la distribución, la adaptación, el arrendamiento, la puesta a disposición del público y la comunicación pública, y recibe remuneración por su uso o explotación. Una vez que el fonograma entró legalmente al comercio, no puede oponerse a su comunicación directa al público si el usuario paga; a falta de acuerdo, el pago se divide por partes iguales con los intérpretes (art. 133). Se presume, salvo prueba en contrario, productor a quien aparece en los ejemplares legítimos con el símbolo ℗ seguido del año de la primera publicación.' },
    vigenciaProductor: { cita: 'LFDA, art. 134', texto: 'La protección del fonograma dura setenta y cinco años a partir de la primera fijación de los sonidos.' },
    registro: { cita: 'LFDA, arts. 162 y 168', texto: 'El Registro Público del Derecho de Autor da seguridad jurídica; sus inscripciones establecen la presunción de ser ciertos los hechos y actos que constan en ellas, salvo prueba en contrario, y dejan a salvo los derechos de terceros.' },
    iswc: { cita: 'Norma ISO 15707', texto: 'El ISWC es el identificador internacional de obras musicales. No lo regula la LFDA; lo asignan las agencias autorizadas, por lo general a través de la sociedad de gestión o la editora.' },
    gestion: { cita: 'LFDA, arts. 192 y siguientes', texto: 'Las sociedades de gestión colectiva, sin ánimo de lucro, recaudan y entregan a autores y titulares de derechos conexos las cantidades que se generan a su favor.' }
  };

  /* ---------- Identificadores ---------- */
  function limpiar(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  // ISRC: país (2 letras) + registrante (3 alfanum.) + año (2 dígitos) + designación (5 dígitos).
  function validarISRC(isrc) {
    const v = limpiar(isrc);
    if (!v) return { ok: false, vacio: true };
    const ok = /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(v);
    return { ok, valor: v, pais: ok ? v.slice(0, 2) : null, anio: ok ? v.slice(5, 7) : null };
  }

  // ISWC: T + 9 dígitos + dígito verificador. Verificador = (10 − (1 + Σ i·dᵢ) mod 10) mod 10.
  function validarISWC(iswc) {
    const v = limpiar(iswc);
    if (!v) return { ok: false, vacio: true };
    if (!/^T\d{10}$/.test(v)) return { ok: false, valor: v, motivo: 'formato' };
    const d = v.slice(1).split('').map(Number);
    let suma = 1;
    for (let i = 0; i < 9; i++) suma += (i + 1) * d[i];
    const esperado = (10 - (suma % 10)) % 10;
    return { ok: esperado === d[9], valor: v, motivo: esperado === d[9] ? null : 'verificador', esperado };
  }

  function formatearISWC(v) { v = limpiar(v); return v.length === 11 ? `T-${v.slice(1, 4)}.${v.slice(4, 7)}.${v.slice(7, 10)}-${v[10]}` : v; }

  /* ---------- Diagnóstico ---------- */
  function num(x) { const n = parseFloat(String(x).replace(',', '.')); return isNaN(n) ? null : n; }
  function norm(s) { return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  // Rol normalizado: 'arreglo', 'letra', 'musica' o 'ambos'. Un rol no reconocido se trata como letra y música.
  function rolDe(rol) {
    const x = norm(rol || 'letra y musica');
    if (/arreglo/.test(x)) return 'arreglo';
    const l = /letra/.test(x), m = /musica/.test(x);
    return l && m ? 'ambos' : l ? 'letra' : m ? 'musica' : 'ambos';
  }

  // Reparto legal sin pacto (arts. 81 y 80). Con letra y música: 50 % cada parte y, dentro de cada parte, por igual.
  // Obra instrumental (sólo música): por igual entre compositores (art. 80).
  // Sólo letra: se reparte únicamente la parte literaria (50 %); la musical queda sin autor capturado.
  // El arreglo es obra derivada (art. 78) y no entra al reparto (null).
  function repartoLegal(autores) {
    const r = autores.map(a => rolDe(a.rol));
    const L = r.filter(x => x === 'letra' || x === 'ambos').length;
    const M = r.filter(x => x === 'musica' || x === 'ambos').length;
    const pL = L ? 50 : 0, pM = M ? (L ? 50 : 100) : 0;
    const pcts = r.map(x => x === 'arreglo' ? null : ((x !== 'musica' ? pL / L : 0) + (x !== 'letra' ? pM / M : 0)));
    return { pcts, L, M, faltaMusica: L > 0 && M === 0, instrumental: L === 0 && M > 0 };
  }

  function diagnosticar(obra, hoy) {
    hoy = hoy || new Date();
    const anioHoy = hoy.getFullYear();
    const H = [];   // hallazgos: {nivel: rojo|ambar|verde, titulo, detalle, fund, accion}
    const T = [];   // titulares y derechos
    const add = (nivel, titulo, detalle, fund, accion) => H.push({ nivel, titulo, detalle, fund: fund ? [].concat(fund) : [], accion });

    const arr = x => Array.isArray(x) ? x.filter(e => e && typeof e === 'object') : [];
    const autores = arr(obra.autores).filter(a => norm(a.nombre));
    const grabs = arr(obra.grabaciones).filter(g => norm(g.version) || norm(g.isrc) || norm(g.interprete) || norm(g.productor) || norm(g.anio));
    if (arr(obra.autores).some(a => !norm(a.nombre) && num(a.pct) !== null)) add('rojo', 'Hay un porcentaje sin nombre de autor', 'Una fila tiene porcentaje pero no nombre; no se cuenta en la suma.', null, 'Escribe el nombre o borra la fila.');

    if (!norm(obra.titulo)) add('rojo', 'Falta el título de la obra', 'Sin título no se puede identificar la obra ante plataformas, sociedades ni INDAUTOR.', null, 'Captura el título tal como aparece en plataformas.');

    /* Autores y porcentajes */
    if (!autores.length) {
      add('rojo', 'No hay autores capturados', 'Toda obra musical necesita al menos un autor persona física.', F.autor, 'Agrega al menos un autor de letra o música.');
    } else {
      const nombres = autores.map(a => norm(a.nombre));
      const dup = nombres.filter((n, i) => nombres.indexOf(n) !== i);
      if (dup.length) add('ambar', 'Autor repetido', `El nombre "${autores[nombres.indexOf(dup[0])].nombre}" aparece más de una vez.`, null, 'Une las participaciones en un solo renglón.');

      const conPct = autores.filter(a => num(a.pct) !== null);
      const sinPct = autores.length - conPct.length;
      const suma = conPct.reduce((s, a) => s + num(a.pct), 0);
      const negativo = conPct.some(a => num(a.pct) <= 0 || num(a.pct) > 100);

      if (negativo) add('rojo', 'Participación fuera de rango', 'Cada participación debe ser mayor a 0 % y hasta 100 %.', null, 'Corrige los porcentajes.');
      const rep = repartoLegal(autores), legal = rep.pcts;
      const primigenios = autores.filter(a => rolDe(a.rol) !== 'arreglo');
      if (!primigenios.length) add('rojo', 'No hay autor de la obra original capturado', 'Sólo hay arreglistas. El arreglo es una obra derivada: hace falta el autor de la letra o de la música de la canción.', [F.autor, F.derivada], 'Captura al autor de la letra y al de la música.');
      if (rep.faltaMusica) add('ambar', 'Falta el autor de la música', 'El art. 81 reparte por partes iguales entre el autor de la letra y el de la música. Si la obra tiene música, falta capturar a su autor; mientras tanto sólo se reparte la parte literaria (50 %).', F.letraMusica, 'Captura al autor de la música.');
      if (sinPct === autores.length && primigenios.length === 1 && !rep.faltaMusica) {
        add('verde', 'Autor único', `${primigenios[0].nombre} es autor de toda la obra: 100 %.`, F.autor, null);
      } else if (sinPct === autores.length && primigenios.length > 1) {
        const txt = autores.map((a, i) => `${a.nombre} ${legal[i] == null ? 'sin parte (arreglo)' : legal[i].toFixed(2) + ' %'}`).join(', ');
        add('ambar', 'Coautoría sin porcentajes pactados', `Hay ${autores.length} autores y ningún porcentaje. Sin pacto, ${rep.instrumental ? 'en una obra instrumental la ley reparte por partes iguales entre los compositores' : rep.faltaMusica ? 'sólo puede repartirse la parte literaria (50 %) por partes iguales entre sus autores' : 'la ley reparte 50 % a la letra y 50 % a la música, y dentro de cada parte por igual'}: ${txt}. Salvo que se demuestre la autoría de cada uno.${obra.encargo ? ' Por ser obra por encargo, este reparto es entre autores (mención y regalía de los arts. 26 bis y 83 bis), no de la titularidad patrimonial.' : ''}`, rep.instrumental ? F.coautoria : [F.letraMusica, F.coautoria], 'Documenta por escrito el reparto acordado entre los autores (split sheet).');
      } else if (sinPct === autores.length) {
        if (primigenios.length) add('ambar', 'Participaciones sin capturar', 'Ningún autor tiene porcentaje' + (rep.faltaMusica ? ' y falta el autor de la música.' : '.'), F.coautoria, 'Captura el porcentaje de cada autor.');
      } else if (sinPct > 0) {
        add('rojo', 'Porcentajes incompletos', `${sinPct} autor(es) sin porcentaje; la suma capturada es ${suma.toFixed(2)} %.`, F.coautoria, 'Completa el porcentaje de cada autor.');
      } else if (Math.abs(suma - 100) > 0.01) {
        add('rojo', 'Las participaciones no suman 100 %', `La suma es ${suma.toFixed(2)} %. ${suma > 100 ? 'Se reparte más de lo que existe: hay conflicto de titularidad.' : 'Falta asignar ' + (100 - suma).toFixed(2) + ' %.'}`, F.coautoria, 'Revisa el split sheet y los contratos con editoras antes de registrar o cobrar.');
      } else {
        add('verde', 'Participaciones completas', `${autores.length} autor(es); la suma es 100 %.`, null, null);
      }

      const editados = autores.filter(a => a.editora && norm(a.editora));
      if (editados.length) add('ambar', 'Hay derechos cedidos a una editora', `${editados.map(a => `${a.nombre} → ${a.editora}`).join('; ')}. La editora administra la parte patrimonial pactada; QShow no puede cobrarla sin revisar ese contrato.`, F.transmision, 'Sube el contrato de edición y verifica vigencia, territorio y porcentaje cedido.');

      const arreglos = autores.filter(a => rolDe(a.rol) === 'arreglo');
      if (arreglos.length) add('ambar', 'Hay arreglistas capturados', `${arreglos.map(a => a.nombre).join(', ')}: el arreglo es una obra derivada; su participación no nace del reparto legal de letra y música y debe pactarse por escrito con autorización del titular patrimonial de la obra original.`, F.derivada, 'Documenta la autorización y el porcentaje del arreglo.');

      const varios = primigenios.length > 1;
      autores.forEach((a, i) => {
        const pct = num(a.pct) !== null ? num(a.pct) : (sinPct === autores.length ? legal[i] : null);
        if (rolDe(a.rol) === 'arreglo') {
          T.push({ tipo: 'autor', nombre: a.nombre, rol: 'Arreglo (obra derivada)', pct, derechos: ['Sobre el arreglo, en lo que tenga de original', 'Explotarlo requiere autorización del titular de la obra original'], titularPatrimonial: `${a.nombre}, sólo sobre el arreglo`, vigencia: 'Vida del arreglista + 100 años', fund: [F.derivada, F.vigenciaAutor] });
          return;
        }
        T.push({
          tipo: 'autor', nombre: a.nombre, rol: (a.rol || 'letra y música') + (obra.encargo && pct != null ? ' · % = reparto entre autores, no titularidad patrimonial' : ''), pct,
          derechos: obra.encargo
            ? ['Ser mencionado expresamente como autor', 'Regalía irrenunciable por comunicación o transmisión pública de la obra']
            : ['Derecho moral: paternidad, integridad y divulgación', 'Derechos patrimoniales: reproducción, comunicación pública, distribución, puesta a disposición y transformación'],
          titularPatrimonial: obra.encargo ? `${obra.comitente || 'Quien encargó la obra'}, salvo pacto en contrario` : (a.editora ? `${a.nombre} y su editora (${a.editora}), según contrato` : a.nombre),
          vigencia: varios ? 'Vida del último coautor + 100 años' : 'Vida del autor + 100 años',
          fund: obra.encargo ? [F.encargo] : [F.moral, F.patrimonial, varios ? F.vigenciaCoautores : F.vigenciaAutor]
        });
      });
    }

    if (obra.encargo) add('ambar', 'Obra por encargo: confirmar con el contrato', `Salvo pacto en contrario, los derechos patrimoniales corresponden a ${obra.comitente || 'quien encargó la obra'}. Los autores conservan la mención de su autoría y, en obra musical, la regalía irrenunciable por comunicación o transmisión pública. Si la obra se hizo bajo relación de trabajo aplica otra regla (art. 84: con contrato individual de trabajo por escrito, partes iguales entre empleador y empleado salvo pacto; sin contrato escrito, los derechos patrimoniales son del empleado).`, F.encargo, 'Pide el contrato de encargo: sin él no se puede dar por hecho que el autor cedió lo patrimonial. En caso de duda, se interpreta a favor del autor.');

    /* ISWC */
    const iswc = validarISWC(obra.iswc);
    if (iswc.vacio) add('ambar', 'Sin ISWC', 'La obra no tiene código internacional de obra musical. Sin él, el cruce con reportes de composición es menos confiable.', F.iswc, 'Solicítalo a través de la sociedad de gestión o la editora.');
    else if (!iswc.ok) add('rojo', 'ISWC inválido', iswc.motivo === 'verificador' ? `El dígito verificador no cuadra (se esperaba ${iswc.esperado}). Probable error de captura.` : 'El formato correcto es T-123.456.789-C.', null, 'Corrige el ISWC con el certificado de la sociedad o la editora.');
    else add('verde', 'ISWC válido', formatearISWC(iswc.valor), null, null);

    /* Registro */
    if (obra.registro && norm(obra.registro)) add('verde', 'Obra registrada ante INDAUTOR', `Número de registro: ${obra.registro}.`, F.registro, null);
    else add('ambar', 'Obra sin registro ante INDAUTOR', 'La protección existe desde la fijación, pero sin registro es más difícil probar autoría y fecha frente a terceros, plataformas y sociedades.', [F.proteccion, F.registro], 'Preparar el registro de la obra (opción de financiar la cuota).');

    /* Grabaciones */
    if (!grabs.length) add('ambar', 'Sin grabaciones asociadas', 'Sin fonograma no hay derechos de intérprete ni de productor que administrar, ni ISRC para cruzar reportes.', null, 'Agrega al menos una grabación con su ISRC.');
    const isrcs = [];
    grabs.forEach((g, i) => {
      const nom = g.version || `Grabación ${i + 1}`;
      const r = validarISRC(g.isrc);
      if (r.vacio) add('ambar', `${nom}: sin ISRC`, 'Sin ISRC la grabación no se puede identificar en reportes de plataformas.', null, 'Pide el ISRC a la distribuidora o al sello.');
      else if (!r.ok) add('rojo', `${nom}: ISRC inválido`, `"${g.isrc}" no cumple el formato de 12 caracteres (ej. MX-A12-24-00001).`, null, 'Corrige el ISRC con el reporte de la distribuidora.');
      else {
        if (isrcs.includes(r.valor)) add('rojo', `${nom}: ISRC duplicado`, `El ISRC ${r.valor} ya está en otra grabación de esta obra.`, null, 'Cada grabación lleva su propio ISRC.');
        isrcs.push(r.valor);
      }
      const anio = num(g.anio);
      if (!norm(g.productor)) add('ambar', `${nom}: productor del fonograma sin identificar`, 'Hay que saber quién fijó los sonidos por primera vez y es responsable de editar, reproducir y publicar el fonograma: es el titular de sus derechos.', F.productor, 'Revisa quién aparece con el símbolo ℗ y el año en la portada o en la distribuidora.');
      const hasta = anio ? ` (hasta ${anio + 75} aprox.)` : '';
      if (norm(g.interprete)) T.push({ tipo: 'interprete', nombre: g.interprete, rol: `Intérprete en "${nom}"`, derechos: ['Remuneración irrenunciable por el uso o explotación de su interpretación', 'Oponerse a fijación o reproducción no autorizadas (la comunicación pública del fonograma comercial se paga, art. 133)'], titularPatrimonial: g.interprete, vigencia: `75 años desde la primera fijación${hasta}`, fund: [F.interprete, F.vigenciaInterprete] });
      else add('ambar', `${nom}: intérprete sin capturar`, 'El intérprete tiene derechos propios, distintos a los del autor.', F.interprete, 'Captura al intérprete principal.');
      if (norm(g.productor)) T.push({ tipo: 'productor', nombre: g.productor, rol: `Productor del fonograma "${nom}"`, derechos: ['Autorizar o prohibir reproducción, distribución y puesta a disposición (streaming)', 'Remuneración por comunicación pública del fonograma comercial, compartida con intérpretes (art. 133)', 'Remuneración por el uso o explotación del fonograma'], titularPatrimonial: g.productor, vigencia: `75 años desde la primera fijación${hasta}`, fund: [F.productor, F.vigenciaProductor] });
      if (anio && (anio > anioHoy || anio < 1900)) add('rojo', `${nom}: año de fijación imposible`, `Año capturado: ${anio}.`, null, 'Corrige el año de la primera grabación.');
    });

    /* Semáforo */
    const rojos = H.filter(h => h.nivel === 'rojo').length, ambar = H.filter(h => h.nivel === 'ambar').length;
    const semaforo = rojos ? 'rojo' : ambar ? 'ambar' : 'verde';
    const resumen = rojos ? `${rojos} problema(s) impiden administrar la obra hasta corregirlos.` : ambar ? `Lista para revisión jurídica, con ${ambar} punto(s) por atender.` : 'Lista para pasar a contrato (Etapa C).';
    const orden = { rojo: 0, ambar: 1, verde: 2 };
    H.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
    const pasos = H.filter(h => h.accion).map(h => ({ nivel: h.nivel, accion: h.accion }));

    return { semaforo, resumen, hallazgos: H, titulares: T, pasos, rojos, ambar, version: '0.1', advertencia: 'Diagnóstico orientativo generado por reglas. No sustituye la revisión de un abogado. ⚖️ VALIDAR fundamentos.' };
  }

  return { diagnosticar, validarISRC, validarISWC, formatearISWC, FUNDAMENTOS: F, LEY: LFDA };
});
