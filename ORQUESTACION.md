# Tablero de orquestación QShow

Integrador: sesión principal (LuigiBot). Una tarjeta = un dueño, una rama, un juego de archivos.

**Compuerta de unión (merge gate), igual para todas:**
1. Pruebas `node app/test/<etapa>.test.js` en verde.
2. Diablo legal 🟢 (agente `diablo`).
3. Diablo digital sin hallazgos altos (`ecc:code-reviewer` + `ecc:security-reviewer`).
4. Revisión en navegador sin errores de consola, escritorio y 375 px.
5. Sin datos reales de clientes (grep de privacidad).
6. Sí del Maestro antes de unir a `main` y antes de cada push.

| Tarjeta | Dueño | Rama | Archivos | Estado | Evidencia |
|---|---|---|---|---|---|
| B · Repertorio | principal | main | motor.js, app.js, index.html | Unida | 33 pruebas; Diablo legal 2 pasadas; Diablo digital |
| C · Contrato | principal | main | contrato*.js, contrato.html | Unida | 25 pruebas; Diablo legal 🟢 (5 pasadas); Diablo digital |
| A · Acceso del talento | qshow-etapa-a | claude/etapa-a-acceso-5bf125 | acceso*.js, acceso.html | En revisión | 49 pruebas; digital corregido; falta Diablo legal |
| D · Reportes de regalías | qshow-etapa-d | claude/etapa-d-reportes-2e281b | reportes*.js, reportes.html, datos/ | En revisión | 48 pruebas; esperando auditorías |
| E · Liquidación y pago | qshow-etapa-e | claude/etapa-e-liquidacion-647894 | liquidacion*.js, liquidacion.html | En curso | 22 pruebas |
| Integración A→E | principal | main | index.html, estilo.css, README | Pendiente | Enlaces entre etapas, prueba de punta a punta |
| Cuentas y base de datos | sin asignar | — | — | Pendiente de decisión | Falta elegir backend |
| IA | sin asignar | — | — | Pendiente de decisión | Falta definir alcance y dónde vive la llave |
| Seguridad y lanzamiento | sin asignar | — | — | Bloqueada por las anteriores | LFPDPPP, CSP, despliegue |

**Riesgo de choque:** A, D y E pueden tocar `estilo.css`, `index.html` o `README.md`. Al unir, el integrador resuelve esos tres archivos uno por uno.
