<p align="center">
  <img src="assets/qshow-logo.jpg" alt="¿QShow?" width="520">
</p>

# ¿QShow? — LEGAL AI HACKATHON BY LAWGIC

Herramienta digital para el cumplimiento normativo de las **regalías musicales** y la **administración de derechos patrimoniales** de autores, compositores, cantantes, intérpretes y ejecutantes en México.

> **Aviso.** Demostración con datos ficticios. No captures ni subas datos o reportes reales de personas: todo se guarda sin cifrar en el almacenamiento local del navegador. QShow orienta con reglas; no es asesoría legal ni fiscal, ni sustituye la revisión de un abogado o contador. ⚖️ VALIDAR todo fundamento antes de usarlo con un caso real.

## El problema

Quien crea o interpreta música rara vez sabe qué derechos tiene, quién los cobra, cuánto le corresponde y ante qué entidad reclamarlos. Las regalías se reparten entre distribuidoras, sociedades de gestión colectiva y contratos que el artista no siempre entiende.

## Qué hará QShow

- Identificar qué derechos genera cada obra y cada fonograma (autor, intérprete, productor).
- Orientar sobre su registro y cobro ante las entidades que correspondan.
- Revisar repartos y reportes de regalías con reglas claras y verificables.
- Señalar riesgos en contratos de distribución, edición y representación.

## Marco normativo de referencia

- Ley Federal del Derecho de Autor (última reforma DOF 14-05-2026) y su Reglamento (DOF 24-09-2026).
- Disposiciones del INDAUTOR.
- Ley Federal de Protección de Datos Personales en Posesión de los Particulares (DOF 20-03-2025).
- Código Civil Federal y Código de Comercio (mandato, comisión, capacidad y representación).
- Ley del IVA y Ley del ISR, en lo que toca a la comisión y las retenciones.

⚖️ VALIDAR

> Proyecto en desarrollo para el Legal AI Hackathon by Lawgic (11 de diciembre de 2026).

## Propuesta visual

20 láminas conceptuales de la plataforma, para web y móvil, con datos ficticios:

- [Presentación en HTML](propuesta-visual/index.html) (se avanza con las flechas del teclado).
- [Versión en PDF](propuesta-visual/QShow_Propuesta_Visual_Web_y_Movil_v1.0_2026-12-11.pdf).

## Ruta de trabajo

Diagrama de flujo por responsable (talento, QShow, equipo jurídico y revisor), etapas A–E y ruta de implementación:

- [Diagrama en HTML](flujo/index.html)

El diagrama describe la plataforma objetivo, con IA asistida y validación humana. En este MVP no hay IA: todo el diagnóstico es por reglas explicables.

## MVP · Etapa A: Alta del talento

Alta del talento: [`app/acceso.html`](app/acceso.html).

- Registro con aviso de privacidad, identificación, persona física o moral, residencia y representante de menores.
- Semáforo con hallazgos y ruta de acción; al aprobar pasa el expediente a la etapa B.
- Pruebas: `node app/test/acceso.test.js`.
- **Demo: usa sólo datos ficticios.** El expediente queda en el almacenamiento local del navegador, sin cifrar.

## MVP · Etapa B: Repertorio

Diagnóstico de derechos de una obra musical: [`app/index.html`](app/index.html).

- Captura la obra, sus autores con porcentajes y editoras, y sus grabaciones (intérprete, productor, ISRC, año de la primera fijación).
- Devuelve un semáforo, los titulares de cada derecho con su vigencia, los hallazgos con su fundamento en la LFDA y una ruta de acción.
- Valida ISWC (dígito verificador ISO 15707), ISRC, sumas de participaciones y duplicados; señala la obra por encargo (LFDA, arts. 83 y 83 bis) y calcula el reparto legal sin pacto (arts. 81 y 80).
- Motor de reglas en [`app/motor.js`](app/motor.js), sin dependencias. Pruebas: `node app/test/motor.test.js`.
- Funciona abriendo el HTML o con cualquier servidor estático. Datos ficticios; no guarda nada fuera del navegador.

Es un diagnóstico orientativo por reglas explicables, sin IA en este MVP; no es asesoría legal. ⚖️ VALIDAR los fundamentos contra el texto vigente de la ley.

## MVP · Etapa C: Contrato

`app/contrato.html` toma la obra diagnosticada en la etapa B y arma un borrador de **mandato de administración** entre el talento y QShow, que se propone como comisión mercantil (Código de Comercio, arts. 75, fr. X, y 273 ⚖️ VALIDAR).

- Sólo se arma con derechos propios del talento; la obra por encargo y la editora exigen su contrato de soporte y restringen el alcance.
- Si el talento es socio de una sociedad de gestión colectiva, el poder se otorga a un apoderado persona física autorizado por INDAUTOR (LFDA, art. 196; RLFDA, arts. 109 a 113 ⚖️ VALIDAR); por eso QShow, persona moral, sólo presta servicios de reportes, cálculo y estados de cuenta (conclusión de QShow ⚖️ VALIDAR).
- Resumen en lenguaje claro para el talento, cláusulas con fundamento, datos pendientes en rojo y lista de revisión para el abogado.
- Revisión adversarial interna: cinco rondas de auditoría legal y una revisión de código; no sustituye la validación de un abogado. Pruebas: `node app/test/contrato.test.js`.

> Borrador para revisión del abogado. ⚖️ VALIDAR fundamentos antes de usarlo con un talento real.

## MVP · Etapa D: Reportes

Cruce de reportes de regalías: [`app/reportes.html`](app/reportes.html).

- Importa CSV con columnas reconocibles (distribuidoras, The MLC y sociedades de gestión; probado sólo con reportes de muestra ficticios) y los cruza por ISRC, ISWC o título con la obra de la etapa B.
- En este MVP la etapa C todavía no guarda el mandato firmado: las facultades se simulan con las reglas de C y el cruce queda marcado como no liquidable.
- Cada reporte lleva la fecha en que QShow recibió su depósito. Si el dinero no ha llegado o el depósito no cuadra con el reporte, la fecha se deja vacía y la etapa E deja esas filas por cobrar y sin comisión. QShow no verifica el depósito: el cotejo contra el comprobante bancario queda para el piloto.
- Separa lo cobrable de lo que está por confirmar, sin facultades, sin cruce, duplicado o inválido; no convierte monedas.
- Pruebas: `node app/test/reportes.test.js`.

## MVP · Etapa E: Liquidación y pago

Del cobro reportado al estado de cuenta del talento: [`app/liquidacion.html`](app/liquidacion.html).

- Liquida un cruce con el formato de la etapa D (en este MVP, el cruce de ejemplo ficticio, porque un cruce con facultades simuladas no se liquida); sólo toma filas con fecha de cobro y arma el estado de cuenta por titular y moneda.
- Aplica la comisión y su IVA (Ley del IVA, arts. 1, fr. II, 14, fr. IV, y 18 ⚖️ VALIDAR); las retenciones vienen como renglones sin tasa que define el contador, y la retención de IVA no se calcula en este MVP.
- Trunca al centavo sin redondear; las fracciones se acumulan en renglón propio y entran al bruto cuando suman un centavo.
- Simula la doble revisión antes de pagar (dos nombres de revisor, sin autenticación) y guarda en este navegador un historial por periodo que bloquea pagar dos veces el mismo periodo.
- Pruebas: `node app/test/liquidacion.test.js`.

Las páginas A a E están ligadas por una barra de etapas. Pasan datos de A a B, de B a C, D y E, y de D a E; el paso del mandato de C a D está pendiente.

## Estado

🚧 En desarrollo durante el hackathon. Etapas A (alta), B (repertorio), C (contrato), D (reportes) y E (liquidación) con MVP funcional por separado y datos ficticios; falta ligar el mandato de C con D y E. Lo pendiente (cuentas, IA, seguridad y piloto) sigue la [ruta de trabajo](flujo/index.html).

---

Ingeniería Jurídica Digital · Lic. Luis Ramírez
