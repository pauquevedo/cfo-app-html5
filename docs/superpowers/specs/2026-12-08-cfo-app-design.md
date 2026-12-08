# CFO App HTML5 — Documento de diseño

**Fecha:** 2026-12-08 · **Estado:** pendiente de aprobación de Pau · **Autor:** Claude con Pau

---

## 1. Intención y porqué

Pau quiere dar a su CFO (y a algunos amigos) una herramienta para **entender el mercado de la IA**: en qué punto del ciclo estamos, si se está enfriando o recalentando y por dónde podría romperse (deuda de data centers, bancos, China). El CFO debe poder usarla solo, cuando quiera, sin volver a pedirle nada a Pau y sin instalar ni iniciar sesión en nada. Tiene que ser **realmente impactante y técnicamente sólida**, porque el lector es un CFO y va a detectar cualquier dato flojo.

**Propósito decidido por Pau:** entender el mercado. No sirve para tomar decisiones de tesorería ni para hacer trading.

## 2. Objetivos, no objetivos y anti-objetivos

**Objetivos**
- Un único archivo `.html` que funciona con doble clic (`file://`) en cualquier navegador moderno, en escritorio y móvil.
- Un botón «Actualizar» que carga el análisis del día. Sin cuentas ni claves para el usuario final.
- Actualización diaria **100 % automática**, sin intervención de Pau.
- Un índice compuesto «Temperatura IA» (0–100) con banda de confianza y su evolución histórica.
- Métricas en 5 bloques (sección 6), cada una con fuente, frecuencia y fecha.
- Análisis diario de Claude Fable y de Gemini por separado, más una síntesis de acuerdos y desacuerdos.
- Comparación con la burbuja puntocom (1995–2002).

**No objetivos**
- No recomienda comprar ni vender. No hay carteras ni alertas de trading.
- No hay datos intradía ni en tiempo real: la granularidad es diaria.
- No hay usuarios, login ni personalización.

**Anti-objetivos (sería un fracaso aunque funcionara)**
- Presentar datos inventados, desfasados o trimestrales como si fueran de hoy.
- Un tono sensacionalista («¡viene el crash!») que haga perder credibilidad ante un CFO.
- Exponer claves de API en el HTML o en el repositorio.
- Que un día sin datos deje la app rota o en blanco.

## 3. Restricciones

- Un HTML abierto desde `file://` no puede llamar a la mayoría de APIs financieras (CORS) ni guardar secretos. Por eso **todo el cálculo y la IA ocurren en el pipeline**, y el HTML solo lee el JSON.
- `raw.githubusercontent.com` sirve con `Access-Control-Allow-Origin: *`, así que el HTML puede leer el JSON del repo público desde `file://`. **Hay que verificarlo en la fase 0** en Chrome, Safari y Edge. Plan B: GitHub Pages, que también sirve con CORS abierto.
- Fuentes de datos gratuitas, o con un coste mínimo justificado.
- Coste de API de IA: objetivo por debajo de 15 €/mes.

## 4. Enfoques considerados

| Enfoque | Ventajas | Desventajas | Decisión |
|---|---|---|---|
| **A. Tarea programada en el Mac de Pau** (Claude Code con su suscripción) | Sin coste de API | Depende de que el Mac esté encendido; frágil | Descartado como solución final |
| **B. GitHub Actions + repo público + HTML que lee el JSON** | 100 % automático, fiable, gratis salvo la API, sin secretos en el cliente | El JSON y el código son públicos (no contienen nada sensible) | **Elegido por Pau** |
| C. Repo privado + Cloudflare Worker como intermediario | Todo privado | Más piezas para montar y mantener, a cambio de poco | Descartado |
| D. Token de GitHub dentro del HTML para leer un repo privado | — | Filtraría el token a cualquiera que reciba el archivo | Descartado (inseguro) |

**Repositorio:** `pauquevedo/cfo-app-html5`. Arranca **privado** mientras solo contiene documentación y se hace **público** al entrar en producción (fase 3). Nunca contiene secretos.

## 5. Arquitectura

```
┌──────────────── GitHub Actions (cron diario 06:30 UTC, L–V; sábado resumen semanal) ────────────────┐
│ 1. ingest/      Descarga datos (Yahoo/Stooq, FRED, ECB, datos curados)  →  data/raw/AAAA-MM-DD/      │
│ 2. metrics/     Normaliza, calcula métricas, percentiles, índice y bandas →  data/metrics.json      │
│ 3. ai/          Fable (analista) ─┐                                                                  │
│                 Gemini (contraparte) ─┴→ Fable (síntesis y acuerdos)      →  data/analysis.json     │
│ 4. publish/     Valida el esquema, ensambla y hace commit                 →  data/datos.json        │
│                                                                           +  data/history/AAAA-MM-DD.json │
└─────────────────────────────────────────────────────────────────────────────────────────────────────┘
                                   │  HTTPS (raw.githubusercontent.com o GitHub Pages)
                                   ▼
                      CFO-App.html (un solo archivo, offline-first)
                      · botón «Actualizar» → fetch datos.json
                      · guarda el último JSON válido en localStorage
                      · gráficas, índice, debate, metodología
```

- **Lenguaje del pipeline:** Python 3.12 (pandas, numpy, yfinance o pandas-datareader, requests, jsonschema, SDK `anthropic` y `google-genai`). *Decisión de Claude: es el ecosistema estándar para datos financieros.*
- **HTML:** un único archivo con CSS y JS en línea. Para gráficas, una librería incrustada (Apache ECharts o lightweight-charts de TradingView) **inlineada dentro del HTML** para que funcione sin CDN. *Decisión de Claude.*
- **Secretos:** `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` y `FRED_API_KEY` en GitHub Secrets.
- **Fallos:** si un paso falla, el workflow no sobrescribe `datos.json`, abre un issue automático (que le llega a Pau por email) y el HTML sigue mostrando el último dato válido con el aviso «Datos del DD/MM».
- **Datos sin IA:** si fallan las APIs de IA pero los datos están bien, se publican las métricas con el análisis marcado como «no disponible hoy».

## 6. Métricas (5 bloques)

Cada métrica lleva en el JSON: `valor`, `fecha_dato`, `frecuencia`, `fuente`, `percentil_10a` (percentil frente a su histórico de 10 años, o el máximo disponible) y `señal` (frío, neutral o caliente).

### Bloque 1 — Precio y momentum (diario)
- **Cesta IA:** SMH, SOXX, AIQ, BOTZ, NVDA, AVGO, AMD, TSM, MSFT, GOOGL, AMZN, META, ORCL, CRWV (CoreWeave), PLTR.
- Rendimiento relativo de la cesta frente al S&P 500 (SPY) y al equiponderado (RSP).
- Distancia a la media de 200 sesiones (en %) y su z-score.
- **Amplitud:** % de la cesta por encima de su MM200.
- **Concentración:** peso del top 10 en el S&P 500 (aproximado con los pesos de SPY frente a RSP). Fuente: datos de holdings del emisor o cálculo propio. Frecuencia: semanal.
- Drawdown desde máximos de 52 semanas.

### Bloque 2 — Valoración y fundamentales (diario o trimestral)
- PER adelantado de SMH y de NVDA frente a su histórico. Si no hay fuente gratuita fiable, se usa un dato **curado trimestral**.
- **Brecha capex/ingresos IA:** capex agregado de los hiperescaladores (MSFT, GOOGL, AMZN, META, ORCL) frente a ingresos atribuibles a IA. Fuente: resultados trimestrales. **Curado trimestral.**
- Ratio precio/ventas de la cesta.

### Bloque 3 — Crédito y financiación de data centers (diario o trimestral)
- **Diario (FRED):** OAS high yield EE. UU. (`BAMLH0A0HYM2`), OAS investment grade (`BAMLC0A0CM`) y bono a 10 años (`DGS10`).
- **Private credit:** BIZD (ETF de BDCs) y ARCC; su descuento o prima sobre valor liquidativo es un proxy de estrés en crédito privado. Diario.
- **Bonos de emisores IA:** diferencial de los bonos de Oracle y CoreWeave frente al Treasury, si hay fuente gratuita. Si no, se usa como proxy el precio de las acciones y del ETF de HY (HYG) con su correlación.
- **Exposición bancaria (curado trimestral, citado):** financiación de data centers y de IA en bancos de EE. UU. (JPM, MS, MUFG…) y europeos, según informes trimestrales, informes de la Fed y del BCE, y prensa financiera de referencia. Incluye un gráfico «quién tiene la deuda»: bancos, private credit, mercado de bonos y vehículos fuera de balance (SPV, como el de Meta–Blue Owl).
- **Bancos:** índice bancario europeo (SX7E o su ETF equivalente) y KBE/KRE en EE. UU., más su correlación móvil de 60 días con la cesta IA. Si la correlación sube, hay más riesgo de contagio.

### Bloque 4 — Estrés y sentimiento (diario)
- VIX (FRED `VIXCLS`), volatilidad realizada a 30 días de NVDA y SMH, y la distancia entre ambas.
- Ratio put/call. Si no hay fuente gratuita, se descarta.
- Skew de la cesta (opcional, fase 2+).

### Bloque 5 — Geopolítica y China (diario)
- KWEB, FXI, TSM frente a SMH y el diferencial de TSMC.
- USD/CNY.
- **Registro de eventos curado:** controles de exportación, aranceles, tensiones en Taiwán. Es una lista fechada que se anota sobre las gráficas.

### Panel especial — «Analogía puntocom»
- Nasdaq 100 entre 1995 y 2002 alineado (día 0 = inicio del rally) frente a la cesta IA desde noviembre de 2022 (lanzamiento de ChatGPT). Con un aviso claro: «una analogía no es una predicción».

## 7. Índice «Temperatura IA» y bandas de confianza

**Construcción**
1. Cada métrica se convierte en un **percentil frente a su histórico**, orientado para que 100 signifique «más caliente o arriesgado».
2. Puntuación por bloque = media de sus métricas.
3. **Índice = media ponderada de los bloques.** Pesos iniciales: Precio 25 %, Valoración 20 %, Crédito 25 %, Estrés 15 %, Geopolítica 15 %.
4. Zonas: 0–30 frío · 30–60 normal · 60–80 caliente · 80–100 extremo.

**Banda de confianza del índice (P10–P90)**
- Se calcula con un Monte Carlo de 1.000 simulaciones que perturba los pesos (Dirichlet centrado en los pesos base) y aplica bootstrap sobre la ventana histórica usada para los percentiles. Resultado: índice central más banda.
- Las métricas curadas o antiguas reciben un peso de incertidumbre mayor: cuanto más viejo el dato, más ancha la banda.

**Bandas en las series de precio**
- Bandas de ±1σ y ±2σ sobre la MM200, con volatilidad móvil de 60 días.
- **Cono de escenarios a 30, 60 y 90 días:** percentiles P5, P25, P50, P75 y P95 obtenidos por bootstrap de rendimientos históricos (bloques de 20 días) de la cesta. Se presenta como «rango plausible», no como previsión.

**Backtest:** el índice se recalcula hacia atrás tanto como permitan los datos, y la app muestra cómo se habría comportado en 2000, 2008, 2020 y 2022. *Es la prueba de credibilidad ante el CFO.*

## 8. Análisis con IA (debate Claude contra Gemini)

**Flujo diario**
1. **Fable, analista principal** (`prompts/01-analista-fable.md`). Recibe `metrics.json` y los cambios frente a ayer y frente a hace una semana. Devuelve un JSON estructurado: tesis, diagnóstico por bloque, probabilidades de escenario, señales a vigilar y confianza.
2. **Gemini, contraparte** (`prompts/02-contraparte-gemini.md`). Recibe **los mismos datos y no ve el análisis de Fable**, para que la opinión sea independiente. Mismo formato de salida.
3. **Fable, síntesis** (`prompts/03-sintesis.md`). Recibe ambos análisis y produce: puntos de acuerdo, desacuerdos con el argumento de cada uno, un veredicto conjunto, el «dato del día» y un titular.
4. **Resumen semanal** (sábados, `prompts/04-resumen-semanal.md`): un análisis en profundidad de la semana, con más extensión y razonamiento extendido.

**Reglas**
- Las IAs solo pueden citar números presentes en los datos de entrada. La validación posterior comprueba que cada cifra citada existe en `metrics.json` (con tolerancia de redondeo). Si no existe, se reintenta una vez; si vuelve a fallar, se marca.
- Las probabilidades de escenario de cada modelo deben sumar 100.
- Temperatura baja y salida JSON validada contra un esquema.
- Se guardan los prompts versionados y su `prompt_version` dentro del JSON.

**Escenarios estándar (iguales cada día, para poder compararlos):**
- **Expansión continúa:** el índice sube y el crédito está estable.
- **Corrección ordenada:** caída de la cesta del 15–25 % sin estrés de crédito.
- **Desapalancamiento:** caída superior al 30 % con ampliación de spreads o estrés en private credit.
- **Shock geopolítico:** evento Taiwán o China domina.

## 9. Contrato de datos (`data/datos.json`, resumen)

```json
{
  "schema_version": "1.0",
  "generado": "2026-12-09T06:52:00Z",
  "estado": "ok | parcial | ia_no_disponible",
  "indice": { "valor": 72.4, "p10": 66.1, "p90": 78.0, "zona": "caliente",
              "delta_1d": 1.2, "delta_1s": -3.4, "bloques": { "precio": 81, "...": 0 },
              "historico": [["2026-12-08", 71.2, 65.0, 77.1]] },
  "metricas": [ { "id": "hy_oas", "bloque": "credito", "nombre": "OAS High Yield EE. UU.",
                  "valor": 3.12, "unidad": "%", "fecha_dato": "2026-12-08",
                  "frecuencia": "diaria", "fuente": "FRED BAMLH0A0HYM2",
                  "percentil_10a": 18, "senal": "frio", "serie": [["2026-01-02", 3.4]] } ],
  "conos": { "cesta_ia": { "h30": [-14.2, -5.1, 1.0, 6.8, 15.3], "...": 0 } },
  "analisis": { "claude": {}, "gemini": {}, "sintesis": {}, "prompt_version": "1.0" },
  "eventos": [ { "fecha": "2026-11-20", "tipo": "china", "texto": "..." } ],
  "puntocom": { "nasdaq_1995": [], "cesta_2022": [] },
  "metodologia_version": "1.0"
}
```

El esquema JSON completo (`schema/datos.schema.json`) lo define el builder en la fase 1. El HTML debe tolerar campos ausentes.

## 10. La app HTML5 (experiencia del CFO)

**Estructura (una sola página, de arriba abajo)**
1. **Cabecera:** título, fecha y hora del dato, botón «Actualizar» y estado (verde = hoy, ámbar = dato antiguo, rojo = error).
2. **Hero:** termómetro o gauge de la «Temperatura IA» con banda P10–P90, variación diaria y semanal, y el **titular del día** de la síntesis.
3. **Veredicto dual:** dos columnas, «Claude (Fable)» y «Gemini», con su tesis y las probabilidades de los 4 escenarios. Debajo, una franja de **acuerdos** y otra de **desacuerdos**.
4. **Histórico del índice** con banda y marcas de eventos.
5. **Cinco bloques en pestañas o secciones:** cada uno con un mini-índice, sus gráficas y la lectura de la IA.
6. **Mapa «¿quién tiene la deuda?»:** un sankey o barras apiladas de bancos EE. UU., bancos UE, private credit, bonos y SPV.
7. **Analogía puntocom.**
8. **Cono de escenarios a 30, 60 y 90 días.**
9. **Metodología y fuentes:** cómo se calcula todo, tabla de fuentes con frecuencia y aviso legal.

**Interacción:** tooltips con valor, fecha y fuente; clic en una métrica para ver la serie completa con sus bandas; botón «Exportar a PDF» (impresión del navegador con hoja de estilos de impresión).

**Visual:** terminal financiera oscura con modo claro opcional, tipografía mono para cifras, colores semánticos accesibles (frío azul, neutral gris, caliente ámbar, extremo rojo), diseño responsive y carga en menos de 1 s.

**Offline-first:** el último JSON válido se guarda en `localStorage`, así que el archivo abre al instante aunque no haya red.

**Aviso fijo:** «Herramienta informativa. No constituye asesoramiento de inversión.»

## 11. Fases

| Fase | Entregable | Puerta de calidad |
|---|---|---|
| **0. Verificación** | Prueba de CORS desde `file://` en Chrome, Safari y Edge; inventario real de fuentes (qué es gratis y fiable) | Tabla de fuentes confirmada; si alguna métrica no tiene fuente, se marca curada o se descarta |
| **1. Pipeline de datos** | `ingest` + `metrics` + índice + bandas + backtest; `datos.json` sin IA | Backtest razonable en 2000, 2008, 2020 y 2022; esquema validado |
| **2. Capa de IA** | Prompts 01–04, validación de cifras, síntesis | 5 días de prueba con salidas revisadas por Pau |
| **3. App HTML5** | `CFO-App.html` completa | Revisión visual en escritorio y móvil; funciona offline y con dato antiguo |
| **4. Producción** | Repo público, cron activo, issues de alerta, guía para el CFO | 7 días seguidos sin intervención |

## 12. Pasos que solo puede hacer Pau
1. Crear la clave de API de Anthropic (console.anthropic.com) y la de Gemini (aistudio.google.com).
2. Crear la clave gratuita de FRED (fred.stlouisfed.org → My Account → API Keys).
3. Pegar las tres en GitHub → repo → Settings → Secrets and variables → Actions.
4. Hacer público el repo al llegar a la fase 4.
5. Enviar el HTML al CFO.

## 13. Lo que queda a criterio del builder
- La librería de gráficas concreta (ECharts o lightweight-charts) y el diseño visual detallado, aplicando la skill de diseño frontend.
- La fuente exacta para cada serie, tras la verificación de la fase 0.
- El esquema JSON completo y la estructura de carpetas del pipeline.
- El ajuste fino de los pesos del índice, justificado con el backtest y documentado en Metodología.
