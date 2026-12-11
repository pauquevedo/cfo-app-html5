# CFO App HTML5 — Monitor del ciclo IA

Monitor diario del ciclo de la IA en bolsa, entregado como un único archivo HTML5 para un CFO.
**Estado (2026-12-09, tarde):** la página está publicada como artefacto privado en claude.ai y se alimenta de un job diario (el único programado). Hechas las tres fases del Re-Entry Cockpit: 1, semáforo de cinco luces en cierre semanal, amplitud, VIX/VIX3M, fuerza relativa y efecto dólar, más el rediseño de lectura; 2, valoración, capex frente a flujo de caja, liquidez neta de la Fed y pulso del euro; 3, Entravision (cohorte de ad-tech, short interest, deuda y caja de la SEC), filas de dated research con fecha y fuente en `page/data/analysis.json`, y el lector opcional del reparto (`tools/tranches.py`; `config/allocation.json` no existe por defecto y nunca se publica).

## Cómo está montado
| Rama | Qué lleva |
|---|---|
| `main` | El workflow diario (`.github/workflows/daily-refresh.yml`), el código de la página (`page/`), el export estático (`export/`) y los documentos |
| `live-data` | El pipeline (`live/`), sus pruebas y los datos que genera cada día (`live/out/`) |

Dos jobs al día (08:20 y 21:20 UTC: 09:20 tras los cierres de Asia y 22:20 tras los de Europa y EE. UU., hora de Berlín en invierno) ejecutan el pipeline en `live-data`; si el cron de GitHub falla, una tarea de Claude lo lanza a mano. Una tarea programada de Claude copia `latest.json` y `news.json` a la página.

## Archivos
| Archivo | Para qué |
|---|---|
| [`01-DESCRIPCION-PROYECTO.md`](01-DESCRIPCION-PROYECTO.md) | Texto para el campo «Descripción» del proyecto en Claude |
| [`02-INSTRUCCIONES-PROYECTO.md`](02-INSTRUCCIONES-PROYECTO.md) | Texto para el campo «Instrucciones» del proyecto en Claude |
| [`docs/superpowers/specs/2026-12-08-cfo-app-design.md`](docs/superpowers/specs/2026-12-08-cfo-app-design.md) | Documento de diseño completo (fuente de verdad) |
| [`prompts/`](prompts/) | Prompts del análisis diario: Fable (analista), Gemini (contraparte), síntesis y resumen semanal |
| [`page/`](page/) | Código de la página (HTML5 de un solo archivo con ECharts); ver [`page/README.md`](page/README.md) |
| [`export/`](export/) | Export estático sin scripts, para leerlo una persona o un modelo, y sus comprobaciones |

## Cómo seguir en otro ordenador
```bash
git clone https://github.com/pauquevedo/cfo-app-html5.git
```

> Herramienta informativa. No constituye asesoramiento de inversión.
