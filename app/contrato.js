/* QShow · Etapa C · Contrato de administración (mandato). Motor de reglas, sin dependencias.
   Toma la obra y el diagnóstico de la etapa B y arma: bloqueos, avisos, resumen claro,
   borrador de contrato y lista de validación del revisor. Borrador orientativo: ⚖️ VALIDAR. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QShowContrato = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const F = {
    mandato: { cita: 'Código Civil Federal, art. 2546', texto: 'El mandato es un contrato por el que el mandatario se obliga a ejecutar por cuenta del mandante los actos jurídicos que éste le encarga.' },
    apoderado: { cita: 'LFDA, art. 195; Reglamento de la LFDA, art. 9', texto: 'Los derechos patrimoniales pueden ejercerse de manera directa, por conducto de apoderado o a través de una sociedad de gestión colectiva.' },
    apoderadoAutorizado: { cita: 'LFDA, art. 196; Reglamento de la LFDA, arts. 109 a 113', texto: 'Cuando los socios de una sociedad de gestión colectiva optan por ejercer sus derechos por conducto de apoderado, éste debe ser persona física autorizada por INDAUTOR; el poder no es sustituible ni delegable, debe señalar las facultades por modalidad de explotación, la prohibición de sustituirlo, su vigencia, la rendición de cuentas por cada derecho, la remuneración del apoderado y que es revocable en todo tiempo, el apoderado avisa al Instituto de inmediato y a más tardar dentro de 30 días, y no puede realizar las actividades reservadas a las sociedades de gestión.' },
    mercantil: { cita: 'Código de Comercio, arts. 75, fr. X, 273 y 274; LFDA, art. 10', texto: 'El mandato aplicado a actos concretos de comercio se reputa comisión mercantil; son mercantiles las empresas de comisiones y agencias, y basta que la comisión conste por escrito. La LFDA remite, en lo no previsto, al Código de Comercio y al Código Civil Federal.' },
    derivada: { cita: 'LFDA, art. 78', texto: 'Las obras derivadas, como los arreglos, se protegen en lo que tengan de originales y requieren autorización del titular del derecho patrimonial sobre la obra primigenia.' },
    sgc: { cita: 'LFDA, art. 195', texto: 'Cuando el socio dio mandato a una sociedad de gestión colectiva, no puede efectuar por sí mismo el cobro de las regalías, a menos que lo revoque.' },
    gastos: { cita: 'Código Civil Federal, arts. 2577 a 2579; Código de Comercio, arts. 305 y 306', texto: 'Salvo pacto, el mandante debe anticipar los gastos si el mandatario lo pide y reembolsarlos aunque el negocio no salga bien, con tal que el mandatario esté exento de culpa; debe indemnizarlo de daños y perjuicios, y el mandatario puede retener lo que es objeto del mandato hasta que se le pague. En la comisión mercantil, los gastos se pagan de contado con interés y los efectos en poder del comisionista quedan afectos a su pago.' },
    forma: { cita: 'Código Civil Federal, arts. 2555 y 2556; Código de Comercio, art. 274', texto: 'En el mandato civil, si es general o el interés del negocio excede de mil veces el salario mínimo, se otorga en escritura pública o en carta poder firmada ante dos testigos, con ratificación de las firmas del otorgante y de los testigos ante notario, juez o autoridad administrativa; por debajo basta escrito privado ante dos testigos. En la comisión mercantil basta el escrito.' },
    pleitos: { cita: 'Código Civil Federal, arts. 2554 y 2587', texto: 'Para pleitos y cobranzas se requiere poder con esa facultad, y cláusula especial para desistirse o transigir, entre otros actos.' },
    jurisdiccion: { cita: 'LFDA, arts. 10 y 213', texto: 'En lo no previsto rigen el Código de Comercio y el Código Civil Federal; en controversias son competentes los tribunales federales y, cuando sólo afecten intereses particulares, a elección del actor, los locales.' },
    lesion: { cita: 'Código Civil Federal, art. 17', texto: 'Hay lesión cuando alguien, explotando la suma ignorancia, notoria inexperiencia o extrema miseria de otro, obtiene un lucro excesivo evidentemente desproporcionado; el perjudicado puede pedir la nulidad o la reducción equitativa, más daños y perjuicios, dentro de un año.' },
    cuentas: { cita: 'Código Civil Federal, art. 2569', texto: 'El mandatario debe dar al mandante cuentas exactas de su administración.' },
    revocacion: { cita: 'Código Civil Federal, arts. 2595 a 2597; Código de Comercio, art. 307', texto: 'El mandato termina, entre otras causas, por revocación; el mandante puede revocarlo cuando y como le parezca, salvo excepciones legales, pero quien revoca en tiempo inoportuno debe indemnizar. La revocación debe notificarse a los terceros con quienes trataba el mandatario; en la comisión, la revocación comunicada sólo al comisionista no se opone a terceros que la ignoren.' },
    transmision: { cita: 'LFDA, arts. 30 a 33', texto: 'Si en lugar de administrar se transmiten o licencian derechos patrimoniales, el acto debe ser oneroso, temporal y por escrito, y las transmisiones se inscriben en el Registro Público del Derecho de Autor para surtir efectos contra terceros.' },
    encargo: { cita: 'LFDA, arts. 26 bis, 83 y 83 bis', texto: 'En obra por encargo, lo patrimonial corresponde a quien la encargó, salvo pacto; el autor de obra musical conserva la regalía irrenunciable por comunicación o transmisión pública.' },
    edicion: { cita: 'LFDA, arts. 58 y siguientes', texto: 'La parte cedida a una editora se rige por el contrato de edición de obra musical.' },
    interprete: { cita: 'LFDA, arts. 117 bis y 133', texto: 'La remuneración del intérprete es irrenunciable; la comunicación pública del fonograma comercial se paga y, sin acuerdo, se divide por partes iguales entre intérpretes y productores.' },
    datos: { cita: 'Ley Federal de Protección de Datos Personales en Posesión de los Particulares (2025), arts. 14 a 16', texto: 'El tratamiento de datos personales del talento requiere aviso de privacidad.' }
  };

  const TIPOS = { autor: 'Derechos de autor sobre la composición', interprete: 'Derechos de artista intérprete', productor: 'Derechos de productor del fonograma' };
  const FACULTADES = {
    cobrar: 'Cobrar y recibir las regalías y remuneraciones que se generen',
    reportes: 'Solicitar y revisar reportes de plataformas, distribuidoras y sociedades de gestión',
    registrar: 'Hacer trámites de registro ante INDAUTOR a nombre del talento',
    reclamar: 'Reclamar extrajudicialmente ante plataformas usos no autorizados o pagos omitidos',
    identificadores: 'Gestionar y corregir ISWC e ISRC y metadatos de las obras'
  };
  const LIMITES = [
    'No puede ceder, vender ni gravar los derechos del talento.',
    'No puede otorgar licencias exclusivas ni firmar contratos a nombre del talento sin su autorización por escrito para cada caso.',
    'No puede renunciar a remuneraciones que la ley declara irrenunciables.',
    'No puede aceptar anticipos ni descuentos a cargo del talento sin su autorización por escrito.'
  ];

  const norm = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const num = x => { const n = parseFloat(String(x).replace(',', '.')); return isNaN(n) ? null : n; };
  const P = t => `\u27E6${t}\u27E7`; // dato pendiente ⟦…⟧: la interfaz lo pinta en rojo

  // Qué tipos de derecho tiene cada persona según el diagnóstico de la etapa B.
  function titularesPorPersona(diag) {
    const m = {};
    (diag.titulares || []).forEach(t => {
      const k = norm(t.nombre); if (!k) return;
      m[k] = m[k] || { nombre: t.nombre, tipos: {} };
      (m[k].tipos[t.tipo] = m[k].tipos[t.tipo] || []).push(t);
    });
    return Object.values(m);
  }

  function preparar(obra, diag, p, hoy) {
    hoy = hoy || new Date();
    p = p || {};
    const B = [], A = [];
    const bloq = (titulo, detalle, fund) => B.push({ nivel: 'rojo', titulo, detalle, fund: fund ? [].concat(fund) : [] });
    const aviso = (titulo, detalle, fund) => A.push({ nivel: 'ambar', titulo, detalle, fund: fund ? [].concat(fund) : [] });

    const talento = (p.talento || '').trim();
    const derechos = (p.derechos || []).filter(d => TIPOS[d]);
    const territorio = (p.territorio || '').trim();
    const vig = num(p.vigencia), com = num(p.comision);
    const facultades = (p.facultades || []).filter(f => FACULTADES[f]);
    let ed = null, esArreglo = false;

    if (!obra || !diag) { bloq('Falta el diagnóstico de la etapa B', 'Primero diagnostica la obra en la etapa B.'); return salida(); }
    if (diag.semaforo === 'rojo') bloq('La obra tiene problemas sin resolver', `El diagnóstico de la etapa B está en rojo (${diag.rojos} problema(s)). No se contrata la administración de una obra con titularidad en duda.`);

    const persona = titularesPorPersona(diag).find(x => norm(x.nombre) === norm(talento));
    if (!talento) bloq('Falta el talento', 'Elige a la persona que otorga el mandato.');
    else if (!persona) bloq('El talento no aparece como titular', `${talento} no figura como autor, intérprete ni productor en el diagnóstico de la obra.`);

    if (!derechos.length) bloq('No se eligió ningún derecho', 'Indica qué derechos administrará QShow.');
    if (persona) derechos.forEach(d => {
      if (!persona.tipos[d]) bloq(`${talento} no es titular de: ${TIPOS[d].toLowerCase()}`, 'Sólo se puede encargar la administración de derechos propios.', null);
    });

    // Matices por tipo de titular
    const comoAutor = persona && persona.tipos.autor ? persona.tipos.autor : [];
    ed = (obra.autores || []).find(a => norm(a.nombre) === norm(talento) && norm(a.editora));
    esArreglo = comoAutor.length > 0 && comoAutor.every(t => /arreglo/.test(norm(t.rol)));
    if (derechos.includes('autor') && comoAutor.length) {
      if (obra.encargo) {
        aviso('Obra por encargo', `Lo patrimonial es de ${obra.comitente || 'quien encargó la obra'}, salvo pacto. El mandato de ${talento} sólo cubre su regalía por comunicación o transmisión pública.`, F.encargo);
        if (!p.soporteEncargo) bloq('Falta el contrato de encargo', 'Sin él no se sabe qué conservó el autor. Adjúntalo antes de armar el mandato.', F.encargo);
      }
      if (ed) {
        aviso('Hay una editora', `La parte cedida a ${ed.editora} la administra la editora. El mandato sólo cubre lo que ${talento} conservó.`, F.edicion);
        if (!p.soporteEdicion) bloq('Falta el contrato de edición', 'Sin él no se sabe qué porcentaje conservó el autor. Adjúntalo antes de armar el mandato.', F.edicion);
      }
      if (esArreglo) aviso('Es arreglista', 'El mandato cubre sólo el arreglo, no la obra original; explotarlo requiere autorización del titular de la obra original.', F.derivada);
    }
    if (derechos.includes('interprete')) aviso('Remuneración irrenunciable del intérprete', 'QShow puede cobrarla por cuenta del talento, pero nunca puede renunciar a ella; y no puede pactar montos por debajo sin su autorización por escrito.', F.interprete);
    if (derechos.includes('interprete') && obra.encargo) aviso('Interpretación por encargo', 'Si el talento participó en la grabación de forma remunerada por encargo, lo patrimonial puede ser de quien lo contrató, salvo pacto; revisa ese contrato.', F.encargo);

    // Alcance
    if (!territorio) bloq('Falta el territorio', 'Indica dónde aplica el mandato (por ejemplo, todo el mundo o México y Estados Unidos).');
    if (p.socioSGC === 'si') {
      if (!(p.apoderado || '').trim() || !(p.oficio || '').trim()) bloq('Falta el apoderado autorizado', 'El talento es socio de una sociedad de gestión colectiva: quien cobre por él debe ser un apoderado persona física autorizado por INDAUTOR. Captura su nombre y el número de oficio de autorización.', F.apoderadoAutorizado);
      aviso('Mandato previo a una sociedad de gestión', 'Si el talento ya dio mandato a una sociedad de gestión colectiva (por ejemplo SACM, ANDI o SOMEXFON), ni el talento ni su apoderado pueden cobrar lo que ésta administra salvo que el talento revoque ese mandato.', F.sgc);
    } else if (p.socioSGC !== 'no') {
      bloq('Falta definir si es socio de una sociedad de gestión', 'De eso depende si se necesita un apoderado persona física autorizado por INDAUTOR (LFDA art. 196) y si hay un mandato previo que impida cobrar.', [F.apoderadoAutorizado, F.sgc]);
    }
    aviso('Forma del mandato', 'Como comisión mercantil basta el escrito; si se tratara como mandato civil, la cuantía de las regalías es indeterminada y conviene ratificar ante notario, juez o autoridad administrativa.', F.forma);
    aviso('Tratamiento fiscal', 'Lo que QShow recibe por cuenta del talento no es ingreso propio; definir con contador la facturación por cuenta de terceros, el IVA de la comisión y las retenciones aplicables.', null);
    if (vig === null || vig <= 0) bloq('Falta la vigencia', 'Indica cuántos años dura el mandato.');
    else if (vig > 5) aviso('Vigencia larga', `${vig} años. Conviene un plazo corto con renovación, y explicarlo en el resumen al talento.`, null);
    if (com === null) bloq('Falta la comisión de QShow', 'Indica el porcentaje que cobra QShow sobre lo efectivamente cobrado.');
    else if (com <= 0 || com >= 100) bloq('Comisión fuera de rango', 'Debe ser mayor a 0 % y menor a 100 %.');
    else if (com > 30) aviso('Comisión alta', `${com} %. Conviene justificarla por escrito: un lucro desproporcionado frente a un talento inexperto puede alegarse como lesión.`, F.lesion);
    if (p.socioSGC === 'si' && facultades.length && facultades.every(f => f === 'cobrar' || f === 'reclamar')) bloq('Sin facultades para QShow', 'Si el talento es socio de una sociedad de gestión, el cobro y los reclamos los hace el apoderado; marca al menos reportes, registro o identificadores para QShow.');
    if (!facultades.length) bloq('No se eligió ninguna facultad', 'Indica qué puede hacer QShow por el talento.');
    if (facultades.includes('registrar')) aviso('Trámites ante INDAUTOR', 'Además del contrato, el instituto pide acreditar la representación con el documento que exija para cada trámite (por ejemplo, carta poder).', null);
    if (p.exclusiva) aviso('Mandato exclusivo', 'El talento no podrá encargar la misma administración a otro mientras dure. Debe quedar claro en el resumen y con una salida pactada.', F.revocacion);
    if (diag.semaforo === 'ambar') aviso('El diagnóstico tiene pendientes', `La etapa B dejó ${diag.ambar} punto(s) por atender. Pueden firmar, pero los pendientes deben quedar en el expediente.`, null);

    return salida();

    function salida() {
      const puede = !B.length;
      const t = talento || P('NOMBRE DEL TALENTO');
      const titulo = (obra && obra.titulo) || P('TÍTULO DE LA OBRA');
      const ders = derechos.map(d => TIPOS[d].toLowerCase());
      const ders1 = ders.length ? ders.join('; ') : P('DERECHOS');
      const terr = territorio || P('TERRITORIO');
      const anios = vig && vig > 0 ? `${vig} año${vig === 1 ? '' : 's'}` : P('VIGENCIA');
      const pct = com !== null && com > 0 && com < 100 ? `${com} %` : P('COMISIÓN');
      const sgc = p.socioSGC === 'si';
      const facs = facultades.filter(f => !(sgc && (f === 'cobrar' || f === 'reclamar'))).map(f => FACULTADES[f]);
      const grabs = ((obra && obra.grabaciones) || []).filter(g => talento && ((derechos.includes('interprete') && norm(g.interprete) === norm(talento)) || (derechos.includes('productor') && norm(g.productor) === norm(talento))));
      const restringe = derechos.includes('autor') && (obra && obra.encargo || ed || esArreglo);
      const alcanceAutor = !derechos.includes('autor') ? '' : obra && obra.encargo ? ' En cuanto a la composición, únicamente la regalía por comunicación o transmisión pública (LFDA, arts. 26 bis y 83 bis).' : esArreglo ? ' En cuanto a la composición, sólo el arreglo.' : ed ? ` En cuanto a la composición, salvo la parte cedida a ${ed.editora} conforme al contrato de edición.` : '';
      const fecha = hoy.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });

      const resumen = [
        p.socioSGC === 'si' ? `Tus regalías las cobra ${(p.apoderado || '').trim() || P('APODERADO')}, apoderado autorizado por INDAUTOR, con el apoyo de QShow. Tus derechos siguen siendo tuyos.` : restringe ? 'QShow cobra por ti sólo lo que te corresponde: por el encargo, la editora o el arreglo, no administra toda la canción. Lo que es tuyo no lo vendes ni lo cedes.' : 'QShow cobra tus regalías por ti. Tus derechos siguen siendo tuyos: no los vendes ni los cedes.',
        `Cubre la obra "${titulo}"${grabs.length ? ` y ${grabs.length === 1 ? 'la grabación' : 'las ' + grabs.length + ' grabaciones'} en que participas` : ''}, sólo en: ${ders1}.`,
        `Aplica en ${terr} durante ${anios}.`,
        (sgc ? `QShow se queda con ${pct} más IVA de lo que el apoderado cobre efectivamente por ti. Si no se cobra nada, no pagas comisión,` : `QShow se queda con ${pct} más IVA de lo que efectivamente cobre. Si no cobra nada, no pagas comisión,`) + ` y los gastos de gestión corren por cuenta de QShow salvo que tú autorices otros por escrito.`,
        'Cada mes recibes un estado de cuenta con lo cobrado, de dónde vino y lo que te toca.',
        'QShow no puede firmar licencias exclusivas ni pedir anticipos a tu nombre sin tu permiso por escrito, y nunca puede renunciar a lo que la ley dice que es irrenunciable.',
        (p.exclusiva ? 'Es exclusivo: mientras dure, nadie más puede administrar lo mismo. ' : 'No es exclusivo. ') + 'Puedes terminarlo cuando quieras, por escrito. Lo que ya se generó y ' + (sgc ? 'el apoderado' : 'QShow') + ' cobre después lleva la misma comisión, y si lo terminas en un momento inoportuno que cause daño, la ley permite reclamarte una indemnización.'
      ];

      const clausulas = [
        { titulo: 'Partes', texto: `Mandante: ${t}${p.personaMoral ? `, representada por ${P('REPRESENTANTE DEL MANDANTE')}` : ''}, con RFC ${P('RFC')} y domicilio en ${P('DOMICILIO')}. Mandatario: ${P('RAZÓN SOCIAL DE QSHOW')}, representada por ${P('REPRESENTANTE')}.` },
        { titulo: 'Primera. Objeto', texto: 'El mandante encarga al mandatario, que acepta, administrar por cuenta y en nombre del mandante los derechos indicados en la cláusula segunda. Por tratarse de actos de comercio, este mandato se reputa comisión mercantil. Este contrato no transmite, cede ni licencia derechos patrimoniales; el mandante conserva su titularidad.', fund: [F.mandato, F.mercantil, F.apoderado, F.transmision] },
        { titulo: 'Segunda. Obras y derechos', texto: `Obra: "${titulo}"${obra && obra.iswc ? `, ISWC ${obra.iswc}` : ''}${obra && obra.registro ? `, registro INDAUTOR ${obra.registro}` : ''}. Derechos: ${ders1}.${alcanceAutor}${grabs.length ? ' Grabaciones: ' + grabs.map(g => `${g.version || 'sin nombre'}${g.isrc ? ' (ISRC ' + g.isrc + ')' : ''}`).join('; ') + '.' : ''}` },
        { titulo: 'Tercera. Facultades', texto: (facs.length ? facs.map((f, i) => `${i + 1}. ${f}.`).join(' ') : P('FACULTADES')) + ' Este mandato no incluye facultades para pleitos, desistimiento ni transacción; para litigar se otorgará poder especial.', fund: [F.pleitos] },
        ...(p.socioSGC === 'si' ? [{ titulo: 'Tercera bis. Poder especial al apoderado autorizado', texto: `Por ser el mandante socio de una sociedad de gestión colectiva, el mandante otorga directamente a ${(p.apoderado || '').trim() || P('APODERADO')}, persona física autorizada por INDAUTOR con oficio ${(p.oficio || '').trim() || P('OFICIO')}, poder especial para el cobro y la administración de las modalidades de explotación siguientes: reproducción, comunicación pública y puesta a disposición${ders.length ? ', respecto de: ' + ders1 : ''}. Las facultades de cobro sobre esos derechos corresponden exclusivamente al apoderado; el mandatario sólo le presta servicios de reportes, cálculo y estados de cuenta. Vigencia: la de la cláusula quinta. El apoderado rendirá al mandante, cada mes y por cada derecho encomendado, cuenta del origen y monto de lo cobrado. Remuneración del apoderado: ${P('REMUNERACIÓN DEL APODERADO')}. Este poder no es sustituible ni delegable, es revocable en todo tiempo, y el apoderado dará aviso por escrito a INDAUTOR de inmediato y a más tardar dentro de los 30 días siguientes a su otorgamiento.`, fund: [F.apoderadoAutorizado, F.sgc] }] : []),
        { titulo: 'Cuarta. Límites', texto: LIMITES.join(' ') },
        { titulo: 'Quinta. Territorio y vigencia', texto: `Territorio: ${terr}. Vigencia: ${anios} a partir de la firma${p.exclusiva ? ', con carácter exclusivo' : ', sin exclusividad'}.` },
        { titulo: 'Sexta. Contraprestación', texto: (sgc ? `El mandatario cobrará ${pct} más IVA sobre las cantidades que el apoderado cobre efectivamente por cuenta del mandante; el mandante la pagará contra la entrega del estado de cuenta, o el apoderado la entregará por instrucción escrita del mandante.` : `El mandatario cobrará ${pct} de las cantidades efectivamente recibidas por cuenta del mandante, más el IVA correspondiente.`) + ` El mandatario absorbe los gastos de ejecución del mandato y renuncia al reembolso, indemnización y retención previstos en los arts. 2577 a 2579 del Código Civil Federal y 305 y 306 del Código de Comercio, salvo gastos que el mandante autorice por escrito.` + (sgc ? '' : ' La renuncia no impide que el mandatario descuente su comisión de lo cobrado al liquidar conforme a la cláusula séptima.'), fund: [F.gastos] },
        { titulo: 'Séptima. Cuentas y pagos', texto: sgc ? `El mandatario elaborará cada mes, con la información del apoderado, un estado de cuenta con el origen y monto de lo cobrado; el apoderado pagará al mandante su parte dentro de los ${P('DÍAS')} días hábiles siguientes a que el pago se acredite, a la cuenta que el mandante designe por escrito.` : `El mandatario entregará cada mes un estado de cuenta con el origen y monto de lo cobrado y pagará al mandante su parte dentro de los ${P('DÍAS')} días hábiles siguientes a que el pago se acredite, a la cuenta que el mandante designe por escrito.`, fund: [F.cuentas] },
        { titulo: 'Octava. Terminación', texto: `El mandante puede revocar este mandato en todo tiempo, por escrito. El aviso de ${P('DÍAS DE AVISO')} días naturales sirve para ordenar la liquidación y no condiciona la revocación. Las regalías generadas antes de la revocación y cobradas por el ${sgc ? 'apoderado' : 'mandatario'} después se liquidan conforme a la cláusula séptima, con la misma comisión. El mandatario notificará la revocación a plataformas, distribuidoras y sociedades con las que haya tratado.`, fund: [F.revocacion] },
        { titulo: 'Novena. Datos personales', texto: 'El mandatario tratará los datos del mandante conforme a su aviso de privacidad, que el mandante declara conocer.', fund: [F.datos] },
        { titulo: 'Décima. Ley y jurisdicción', texto: `Este contrato se rige por la Ley Federal del Derecho de Autor y su Reglamento y, en lo no previsto, por el Código de Comercio y, supletoriamente, por el Código Civil Federal. Son competentes los tribunales federales y, cuando sólo se afecten intereses particulares, a elección del actor, los locales de ${P('CIUDAD')}.`, fund: [F.jurisdiccion] },
        { titulo: 'Firmas', texto: `Firmado en ${P('CIUDAD')} el ${P('FECHA DE FIRMA')} (borrador generado el ${fecha}). Mandante: ${t}. Mandatario: ${P('REPRESENTANTE')}.${p.socioSGC === 'si' ? ` Apoderado: ${(p.apoderado || '').trim() || P('APODERADO')}.` : ''} Testigos: ${P('TESTIGO 1')} y ${P('TESTIGO 2')}.`, fund: [F.forma] }
      ];

      const checklist = [
        'La identificación oficial coincide con el nombre del titular en el diagnóstico.',
        'El talento leyó el resumen claro antes de firmar (queda constancia).',
        'Firmas autógrafas del mandante, del mandatario y de dos testigos, con fecha (o ratificación ante notario si el interés lo exige).',
        ...(p.socioSGC === 'si' ? ['Oficio de autorización del apoderado verificado; el apoderado firma el poder y da aviso a INDAUTOR de inmediato y a más tardar en 30 días (Reglamento de la LFDA, arts. 111 y 113).', 'Constancia de la sociedad de gestión de que no hay mandato vigente sobre las modalidades del poder, o de su revocación (LFDA, art. 195).'] : ['Confirmado por escrito que el talento no es socio de una sociedad de gestión colectiva.']),
        'Las facultades y derechos firmados coinciden con el diagnóstico de la etapa B.',
        'Aviso de privacidad aceptado.',
        'Se llenaron todos los datos en rojo del contrato.'
      ];
      if (A.some(a => a.titulo === 'Hay una editora')) checklist.push('Contrato de edición revisado: porcentaje que conservó el autor.');
      if (A.some(a => a.titulo === 'Obra por encargo')) checklist.push('Contrato de encargo revisado.');
      if (facultades.includes('registrar')) checklist.push('Documento de representación ante INDAUTOR firmado.');

      const facultadesPorObra = puede ? [{ obra: titulo, titular: talento, derechos: ders, facultades: facs, territorio: terr, vigencia: anios, exclusiva: !!p.exclusiva }] : [];

      return { puede, bloqueos: B, avisos: A, resumen, clausulas, checklist, facultadesPorObra, version: '0.1',
        advertencia: 'Borrador para revisión del abogado, generado por reglas. No sustituye la revisión de un abogado. ⚖️ VALIDAR fundamentos y redacción.' };
    }
  }

  return { preparar, norm, titularesPorPersona, TIPOS, FACULTADES, LIMITES, FUNDAMENTOS: F };
});
