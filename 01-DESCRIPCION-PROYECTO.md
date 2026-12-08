# CFO App HTML5 — Descripción del proyecto

> Texto para pegar en el campo **Descripción** del proyecto en Claude.

---

**Monitor diario del ciclo de la IA en bolsa, en un único archivo HTML5.**

Un dashboard de nivel institucional que se abre con doble clic, sin instalar nada ni iniciar sesión, y que con un botón «Actualizar» descarga el análisis del día. Está pensado para un CFO: sirve para entender en qué punto del ciclo está la IA, si se está enfriando o recalentando y dónde están los riesgos de contagio. Es un monitor de riesgo, no una herramienta de inversión.

**Cómo funciona.** Cada mañana, GitHub Actions descarga datos de mercado y crédito y calcula un índice compuesto, «Temperatura IA» (0–100), con bandas de confianza. Después Claude Fable y Gemini analizan los datos por separado y se contrastan. Todo se publica como un `datos.json` que el HTML lee. El usuario final no necesita cuentas ni claves.

**Qué mide.** Precio y momentum de ETFs y acciones de IA, valoración y brecha capex/ingresos, crédito y financiación de data centers (spreads, private credit, exposición bancaria en EE. UU. y Europa), estrés y sentimiento, y China/Taiwán.

**Qué lo hace especial.** El debate Claude contra Gemini (posturas, acuerdos y desacuerdos), las bandas de confianza en todo, la trazabilidad de cada dato (fuente y frecuencia) y la comparación con la burbuja puntocom.

Repositorio: `github.com/pauquevedo/cfo-app-html5`
