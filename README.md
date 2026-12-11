<p align="center">
  <img src="assets/qshow-logo.jpg" alt="¿QShow?" width="520">
</p>

# ¿QShow? — LEGAL AI HACKATHON BY LAWGIC

Herramienta digital para el cumplimiento normativo de las **regalías musicales** y la **administración de derechos patrimoniales** de autores, compositores, cantantes, intérpretes y ejecutantes en México.

## El problema

Quien crea o interpreta música rara vez sabe qué derechos tiene, quién los cobra, cuánto le corresponde y ante qué entidad reclamarlos. Las regalías se reparten entre distribuidoras, sociedades de gestión colectiva y contratos que el artista no siempre entiende.

## Qué hará QShow

- Identificar qué derechos genera cada obra y cada fonograma (autor, intérprete, productor).
- Orientar sobre su registro y cobro ante las entidades que correspondan.
- Revisar repartos y reportes de regalías con reglas claras y verificables.
- Señalar riesgos en contratos de distribución, edición y representación.

## Marco normativo de referencia

- Ley Federal del Derecho de Autor y su Reglamento.
- Disposiciones del INDAUTOR.
- Régimen fiscal aplicable a las regalías.

> Proyecto en desarrollo para el Legal AI Hackathon by Lawgic (11 de diciembre de 2026).

## Propuesta visual

20 láminas conceptuales de la plataforma, para web y móvil, con datos ficticios:

- [Presentación en HTML](propuesta-visual/index.html) (se avanza con las flechas del teclado).
- [Versión en PDF](propuesta-visual/QShow_Propuesta_Visual_Web_y_Movil_v1.0_2026-12-11.pdf).

## Ruta de trabajo

Diagrama de flujo por responsable (talento, QShow, equipo jurídico y revisor), etapas A–E y ruta de implementación:

- [Diagrama en HTML](flujo/index.html) · [PDF](flujo/QShow_Ruta_de_trabajo_Flujo_v1.0_2026-12-11.pdf) · [PNG](flujo/QShow_Ruta_de_trabajo_Flujo_v1.0_2026-12-11.png)

## MVP · Etapa A: Acceso

Alta del talento: [`app/acceso.html`](app/acceso.html).

- Registro con aviso de privacidad, identificación, persona física o moral, residencia y representante de menores.
- Semáforo con hallazgos y ruta de acción; al aprobar pasa el expediente a la etapa B.
- Pruebas: `node app/test/acceso.test.js`.
- **Demo: usa sólo datos ficticios.** El expediente queda en el almacenamiento local del navegador, sin cifrar.

## MVP · Etapa B: Repertorio

Diagnóstico de derechos de una obra musical: [`app/index.html`](app/index.html).

- Captura la obra, sus autores con porcentajes y editoras, y sus grabaciones (intérprete, productor, ISRC, año de la primera fijación).
- Devuelve un semáforo, los titulares de cada derecho con su vigencia, los hallazgos con su fundamento en la LFDA y una ruta de acción.
- Valida ISWC (dígito verificador ISO 15707), ISRC, sumas de participaciones, duplicados, obra por encargo (arts. 83 y 83 bis) y reparto legal sin pacto (arts. 81 y 80).
- Motor de reglas en [`app/motor.js`](app/motor.js), sin dependencias. Pruebas: `node app/test/motor.test.js`.
- Funciona abriendo el HTML o con cualquier servidor estático. Datos ficticios; no guarda nada fuera del navegador.

Es un diagnóstico orientativo por reglas, no asesoría legal. ⚖️ Los fundamentos deben validarse contra el texto vigente de la ley.

## MVP · Etapa C: Contrato

`app/contrato.html` toma la obra diagnosticada en la etapa B y arma un borrador de **mandato de administración** (comisión mercantil) entre el talento y QShow.

- Sólo se arma con derechos propios del talento; la obra por encargo y la editora exigen su contrato de soporte y restringen el alcance.
- Si el talento es socio de una sociedad de gestión colectiva, el poder se otorga a un apoderado persona física autorizado por INDAUTOR (LFDA art. 196; RLFDA arts. 109 a 113) y QShow sólo presta servicios de reportes y cálculo.
- Resumen en lenguaje claro para el talento, cláusulas con fundamento, datos pendientes en rojo y lista de revisión para el abogado.
- Auditado por el Diablo legal (5 pasadas) y el Diablo digital. Pruebas: `node app/test/contrato.test.js`.

> Borrador para revisión del abogado. ⚖️ VALIDAR fundamentos antes de usarlo con un talento real.

## MVP · Etapa D: Reportes

Cruce de reportes de regalías: [`app/reportes.html`](app/reportes.html).

- Importa CSV de distribuidoras, The MLC y sociedades de gestión; los cruza por ISRC, ISWC o título con el repertorio (B) y las facultades del mandato (C).
- Separa lo cobrable de lo que está por confirmar, sin facultades, sin cruce, duplicado o inválido; no convierte monedas.
- Pruebas: `node app/test/reportes.test.js`.

## MVP · Etapa E: Liquidación y pago

Del cobro reportado al estado de cuenta del talento: [`app/liquidacion.html`](app/liquidacion.html).

- Toma lo cobrable de la etapa D (sólo con fecha de cobro), aplica comisión, IVA y retenciones, y arma el estado de cuenta por titular y moneda.
- Trunca al centavo sin redondear; las fracciones se acumulan en renglón propio y entran al bruto cuando suman un centavo.
- Doble revisión antes de pagar e historial por periodo que bloquea el doble pago.
- Pruebas: `node app/test/liquidacion.test.js`.

Las páginas A a E están ligadas por una barra de etapas.

## Estado

🚧 En desarrollo durante el hackathon. Etapas A (acceso), B (repertorio), C (contrato), D (reportes) y E (liquidación) con MVP funcional; las demás etapas siguen la [ruta de trabajo](flujo/index.html).

---

Ingeniería Jurídica Digital · Lic. Luis Ramírez
