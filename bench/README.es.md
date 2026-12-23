# openfabric-bench

Experimento para medir una sola cosa: **¿un modelo pequeño construye software correcto con menos tokens cuando trabaja con piezas verificadas de OpenFabric, en lugar de escribir todo desde cero o con documentación?**

[English](README.md)

## El diseño

Todos los brazos reciben la misma tarea ([task/task.md](task/task.md)): un servicio de checkout con descuento a cliente nuevo (redondeo half-even y tope), idempotencia, stock que no queda negativo bajo concurrencia, webhook de pago firmado con HMAC, ledger balanceado y autorización. Mismo modelo, mismo máximo de llamadas y mismo proyecto de partida en cada stack.

| Brazo | Qué recibe el modelo además de la tarea | Feedback después de cada intento |
| --- | --- | --- |
| `bare` | nada | build/arranque + 4 checks de humo |
| `docs` | documentación de las librerías del stack, al estilo Context7 ([arms/docs](arms/docs)) | build/arranque + humo |
| `tests` | la lista de tests públicos | build/arranque + humo + 8 tests públicos |
| `of-spec` | la pieza OpenFabric `commerce.checkout`: reglas, ejemplos, invariantes y diseño de referencia ([piece.md](arms/openfabric/piece.md)) | build/arranque + humo + 8 tests públicos |
| `of-code` | la pieza **ya instalada como código** (de solo lectura); el modelo la monta y llena el slot del descuento | build/arranque + humo + 8 tests públicos |

**Regla de parada (igual para todos):** un run termina cuando pasan todos los checks que ese brazo puede ver, o cuando se acaban las llamadas. Por eso los brazos que ven más checks pueden usar más llamadas. **El brazo `tests` es el control:** tiene el mismo feedback y la misma regla de parada que `of-spec`, pero sin la pieza. Así, `of-spec` contra `tests` mide el valor de la pieza y no el de tener tests.

**El juez** es una suite oculta de 23 tests HTTP de caja negra ([suites/hidden.mjs](suites/hidden.mjs)) que ningún modelo ve nunca. Una segunda suite oculta de 26 tests ([suites/hidden2.mjs](suites/hidden2.mjs)) la escribió un agente que solo leyó la tarea y los helpers de las suites, sin ver la pieza ni la primera suite; su puntaje sale aparte en el reporte y sirve para comprobar que el resultado no depende de quién escribió el juez. Se corre al final de cada run, sobre un arranque limpio con la base de datos vacía. Sus valores son distintos a los de la tarea, la pieza y los tests públicos.

**Stacks:** Next.js 16 + Postgres (el principal, el único con pieza en código), Django 5.2, Spring Boot 3.5 y Laravel 12, todos con PostgreSQL.

**Métricas por run:** tokens de entrada y de salida, llamadas, intentos, tests ocultos pasados, tiempo y por qué terminó. **Métrica principal:** tokens totales por test oculto pasado.

## Agentes de código

Desde el 2026-12-22 el modelo también puede ser un agente de código que ejecuta comandos. El modelo es un adaptador detrás de un puerto (`src/solvers/`), y el catálogo de piezas también (`src/catalog/`): un agente y un modelo local responden la misma tarea y enfrentan el mismo juez.

| Puerto | Adaptadores | Opción |
| --- | --- | --- |
| Quien resuelve | `chat` (cualquier servidor compatible con OpenAI), `claude-code`, `codex` (`--model local:NOMBRE` usa un modelo local con Ollama) | `--solver` |
| Catálogo | `sqlite` (un archivo local), `engram` ([Engram](https://github.com/Gentleman-Programming/engram), se busca en `PATH` o en `ENGRAM_BIN`) | `--catalog` |

`codex` se escribió a partir de la ayuda de su línea de comandos y todavía no ha corrido una tarea real.

| Brazo para agentes | Qué recibe el agente además de la tarea |
| --- | --- |
| `workshop` | nada |
| `checklist` | una lista corta de los riesgos que cubre la pieza, como texto ([arms/checklist.md](arms/checklist.md)) |
| `line` | el comando `pieces`: un catálogo local con 11 piezas revisadas ([arms/catalog](arms/catalog)) |
| `workshop-gauge` | el comando `gauge`: pruebas contra su propio servicio en marcha, escritas por un autor que no vio las piezas ni el juez ([arms/gauge](arms/gauge)) |
| `line-gauge` | los dos comandos |
| `workshop-contract`, `line-contract` | lo mismo que `workshop` y `line`, con un `gauge` hecho con contratos que otros agentes escribieron a partir del encargo. `--contracts DIR` guarda `<tarea>-<corrida>.mjs`, y `<tarea>-<corrida>.2.mjs`, `.3.mjs` si hay más autores |

| Tarea (`--task`) | Qué es | Juez |
| --- | --- | --- |
| `checkout` | la tarea de esta página | `hidden`, `hidden2` |
| `extended` | la misma más [extension.md](task/extension.md): reglas que ninguna pieza trae | los mismos y `hidden3` |
| `brief` | [brief.md](task/brief.md): lo que escribiría un cliente, sin los riesgos | `functional` y `hazards` de `suites/brief.mjs` |
| `booking`, `giftcards`, `dispatch` | tres encargos de otros negocios, en [task](task): citas con depósito, tarjetas de regalo, mensajeros con efectivo. Las únicas tareas con `gauge` | `functional` y `hazards` de `suites/<tarea>.mjs` |
| `stock`, `rental`, `invoices`, `classes`, `timesheets`, `takeaway` | los exámenes reservados de [gauge-lab](gauge-lab/heldout). Quien trabaja en el kit abre solo `brief.md`. No tienen referencia aquí, así que `validate-gold` no los acepta; cada examen se prueba con su propia referencia | `judge.mjs` de su carpeta, una suite |

```bash
node src/cli.mjs run --solver claude-code --model haiku --task brief --stacks nextjs --arms workshop,checklist,line \
  --runs 5 --budget 1 --max-cost-usd 3 --runtime native --pg-admin-url postgres://... --catalog engram
```

El agente corre en un sandbox de Linux donde este repositorio se ve vacío, sin herramientas web y con secretos distintos a los del juez. Necesita root o user namespaces, y todas las tareas menos `checkout` tienen referencia solo en Next.js. Desde la noche del 2026-12-22 el agente recibe además un `/tmp` propio y vacío. **Una corrida con agente cuesta dinero: `--max-cost-usd` es un límite por corrida.**

`runs.csv` termina con `solver`, `task`, `cost_usd`, `turns`, `hidden3_passed` e `hidden3_total`. En `brief` y en los tres encargos, las columnas `hidden_*` guardan `functional` e `hidden2_*` guardan `hazards`.

### Memoria del proyecto

Las decisiones y los resultados del proyecto también están en Engram, proyecto `open-fabric`. Para cargarlos en una máquina, desde la raíz del repositorio: `engram sync --import`, y después `engram search "<palabras>" --project open-fabric`. La fuente son los registros de `experiments/` y `docs/`; la memoria solo apunta a ellos.

`engram sync` escribe el nombre del usuario y la carpeta de trabajo en lo que exporta. Guarda desde `/`, exporta con `USER=openfabric` y lee el resultado antes de subirlo.

## Qué está validado y qué no

| Stack | Implementación de referencia | Validación |
| --- | --- | --- |
| Next.js | 61/61 tests (humo, públicos y las dos suites ocultas) | Docker (2026-11-30) |
| Django | 61/61 | Docker (2026-11-30) |
| Spring Boot | 61/61 | Docker (2026-11-30) |
| Laravel | 61/61 | Docker (2026-11-30) |

También verifiqué que el juez detecta bugs reales: una carrera de stock (falla H15), una firma sin verificar (H16), un replay que crea otra orden (H09, H10) y un descuento sin tope ni half-even (H05 a H07). Además, una revisión independiente buscó sesgos y bugs, y sus hallazgos ya están corregidos. El modo Docker ya se validó con los cuatro stacks, pero el paso 1 sigue siendo obligatorio en cada máquina nueva.

## Requisitos

- Node.js 22 o superior (el harness no tiene dependencias npm).
- Docker con Compose v2. La primera construcción de cada stack baja imágenes y dependencias.
- Docker Model Runner, o cualquier servidor compatible con la API de OpenAI (Ollama, LM Studio, vLLM o una API en la nube).
- Unos 15 GB de disco libre. El harness borra la imagen de cada intento al terminar, pero la caché de build crece.
- macOS o Linux. En Windows, usa WSL2.

## Paso a paso

### 1. Validar el juez en tu máquina (obligatorio)

```bash
node src/cli.mjs validate-gold
```

Construye cada stack con su implementación de referencia en Docker y corre las cuatro suites. **Los cuatro stacks deben dar 61/61**, y la línea de cada stack debe mostrar más de 0 `charge requests`. Si Spring o Laravel fallan, el problema está en la referencia o en el Dockerfile, no en los modelos: no corras el experimento en ese stack hasta arreglarlo. Si quieres, me pegas el error y lo corregimos.

### 2. Probar el harness sin gastar tokens

```bash
node src/cli.mjs selftest --stacks nextjs,django
```

Usa un modelo falso que devuelve la referencia: el primer intento rompe el build a propósito y el brazo `bare` recibe un bug plantado. Debes ver `bare` con 18 o 19 de 21 y los demás con 21 de 21.

### 3. Preparar el modelo

En Docker Desktop: Settings → AI → **Enable Docker Model Runner** y **Enable host-side TCP support** (puerto 12434). En Docker Engine, instala `docker-model-plugin`; el TCP viene activo en el 12434.

```bash
docker model pull hf.co/bartowski/Qwen2.5-Coder-7B-Instruct-GGUF:Q4_K_M
docker model configure --context-size 32768 hf.co/bartowski/Qwen2.5-Coder-7B-Instruct-GGUF:Q4_K_M
```

`hf.co/bartowski/Qwen2.5-Coder-7B-Instruct-GGUF:Q4_K_M` ya no está en Docker Hub. Usa un GGUF de **un solo archivo**: los GGUF partidos en varios archivos (como el repo oficial `Qwen/Qwen2.5-Coder-7B-Instruct-GGUF`) fallan al cargar en Docker Model Runner con `invalid split file name`.

En CPU un modelo de 7B es inviable para el piloto: en una máquina de 12 núcleos medimos ~2 tokens/s de salida, unos 40 minutos por llamada. Activa la GPU (Settings → AI → **Enable GPU-backed inference**).

El contexto por defecto de llama.cpp es de 4.096 tokens, y no alcanza: el primer prompt pesa entre 2.400 y 4.300 tokens, y los siguientes incluyen el código que el modelo ya escribió. Usa 16.384 como mínimo; mejor 32.768. Si el contexto se desborda, el harness detiene la corrida y te lo dice, en vez de contarlo como un fallo del modelo. Elige el modelo según tu máquina en [hub.docker.com/u/ai](https://hub.docker.com/u/ai): con 16 GB de RAM, uno de 7B a 8B cuantizado en 4 bits; con más, uno de 14B.

### 4. Correr un piloto (para el lunes)

```bash
node src/cli.mjs run \
  --model hf.co/bartowski/Qwen2.5-Coder-7B-Instruct-GGUF:Q4_K_M \
  --stacks nextjs,django \
  --runs 3 --budget 6 \
  --label "piloto qwen2.5-coder"
```

Por defecto `--base-url` es `http://localhost:12434/engines/v1`. Son 9 celdas (5 brazos en Next.js y 4 en Django) × 3 runs = 27 runs. Con un modelo local, cuenta entre 15 y 40 minutos por run según la máquina: una noche larga. Para algo más corto, usa `--arms bare,tests,of-spec,of-code`.

Si el proceso se corta, o si algún run falló por el entorno (el servidor del modelo caído, Docker sin disco, el reloj desfasado), vuelve a correr el mismo comando con `--out results/<la-carpeta>`. Salta los runs terminados y reintenta los que fallaron por el entorno, que nunca se cuentan en el reporte. Si cambias el modelo, la temperatura, el presupuesto o cualquier archivo del experimento, se niega a reanudar para no mezclar resultados.

### 5. Corrida completa (para publicar)

```bash
node src/cli.mjs run --model hf.co/bartowski/Qwen2.5-Coder-7B-Instruct-GGUF:Q4_K_M --runs 5 --budget 8
```

Son 4 stacks y 5 brazos: 17 celdas × 5 runs = 85 runs, uno o dos días de máquina. Para la tesis "un modelo chico con OpenFabric le gana a uno grande sin él", corre además `bare` y `docs` con un modelo grande por API:

```bash
node src/cli.mjs run --model <modelo-grande> --base-url https://api.openai.com/v1 --api-key $OPENAI_API_KEY --arms bare,docs --runs 5 --label "modelo grande"
```

### 6. Leer el reporte

Cada corrida deja en `results/<carpeta>/`:

- `report.md`: tablas por stack y por brazo (media ± desviación), tasa de acierto por test, cómo terminó cada run, runs no contados, hashes y datos de la máquina.
- `runs.csv`: una fila por run, para hacer gráficos.
- `attempts.csv`: una fila por intento de cada run.
- `runs/<stack>__<brazo>__<n>/`: `metrics.json`, `transcript.jsonl` (cada prompt y cada respuesta) y `workspace/` (el código que produjo el modelo).

`node src/cli.mjs report results/<carpeta>` regenera el reporte.

### Las suites ocultas después de cada intento

Las dos suites ocultas también corren después de cada intento, sobre la misma app en marcha que acaban de usar los checks visibles, y el resultado se guarda (`judgeCorrect`, `judgeTestsRun`, `judgeFirstFail` y `judgeMs` en la entrada del intento dentro de `metrics.json`). Sirve para comparar brazos con las llamadas igualadas (todos puntuados en su primer intento) y para estimar la sensibilidad y la especificidad del indicador por intento. El modelo no ve nada de esto: el juicio corre después de leer los logs que se le muestran, se detiene en el primer test que falla, no entra en el feedback, el historial ni el transcript, y la regla de parada sigue leyendo solo los checks visibles, así que los prompts y el número de llamadas no cambian. El juicio final sobre un build limpio y con la base de datos vacía, que corre todos los tests, sigue siendo la métrica principal. Si el último intento y el juicio final discrepan sobre el mismo código, el reporte avisa y el selftest falla.

Columnas de `runs.csv`: `stack`, `arm`, `run` (desde 1), `calls`, `prompt_tokens`, `completion_tokens` y `total_tokens` (entrada, salida y total; `tokens_estimated` es `true` si el servidor no informó el uso y se estimó como caracteres / 4), `hidden_passed` y `hidden_total`, `stop_reason`, `built_final`, `wall_ms`, `model_ms`, `build_ms`, `hidden2_passed` y `hidden2_total`. Se añaden al final, sin cambiar las anteriores: `slot` (la ranura que llena un run de kit, vacía en los brazos de tarea completa), `gauge_pass` (`1` si todos los checks visibles para ese brazo pasaron en el último intento, `0` si no; coincide con `stop_reason = visible_checks_pass`) y `correct` (`1` si el run pasa todos los tests de las dos suites ocultas, `0` si no; es lo que cuenta la columna «Runs passing both suites» del reporte), `first_correct` (`1` si las suites ocultas pasaron completas sobre el estado tras el intento 1, `0` si no; vacía en resultados anteriores al juicio por intento), `first_correct_attempt` (el número del primer intento cuyo estado pasó las dos suites completas; vacía si ninguno lo hizo y en resultados anteriores) y `judge_agrees` (`1` si el juicio oculto del último intento coincide con el juicio final, `0` si no; un `0` significa que el juez dio dos respuestas sobre el mismo código y hay que revisar el instrumento; vacía en resultados anteriores).

`attempts.csv` queda junto a `runs.csv` con una fila por intento de cada run y solo contadores y marcas, nunca el id ni el nombre de un test oculto: `stack`, `arm`, `slot`, `run` (como en `runs.csv`; un brazo de kit es `kit-bare.<ranura>`), `attempt` (desde 1), `built` (`1` si la app construyó y arrancó), `visible_passed` y `visible_total` (checks visibles pasados y corridos en ese intento), `gauge_pass` (`1` si la app construyó y todos los checks visibles pasaron en ese intento), `judge_correct` (`1` si las suites ocultas pasaron completas sobre el estado de ese intento, `0` si no; vacía en resultados anteriores al juicio por intento), `prompt_tokens` y `completion_tokens` (tokens de la llamada de ese intento).

### Controles

Un control responde una pregunta que el método exige antes de cualquier experimento (`docs/method.md`). `controls/unfilled-slots.mjs` es el control "Vacío" de los brazos kit: para cada slot de cada stack instala la referencia, deja ese único slot como su stub sin rellenar (justo el punto de partida de un run kit), arranca la app con la base de datos vacía, reinicia el proveedor de pagos simulado y corre `smoke`, `public`, `hidden` y `hidden2` sobre esa misma instancia. Imprime una fila por stack y slot con los conteos de cada suite, escribe las mismas filas en `<out>/unfilled-slots.csv` y nunca imprime ni escribe el id, el nombre o un valor de un test oculto.

```bash
node controls/unfilled-slots.mjs --stacks nextjs,django [--slots cart,ledger] [--out results/<carpeta>]
```

Necesita Docker y tarda entre 15 y 25 minutos con dos stacks y cinco slots. Cómo leer el código de salida: `0` significa que todos los controles construyeron, arrancaron y fallaron al menos un test en cada suite oculta, así que ningún slot sin rellenar es correcto por construcción; `1` significa que un control pasó una suite oculta completa, o no construyó o no arrancó (entonces no dice nada), o los argumentos eran incorrectos, con una línea por problema en stderr; `2` significa un error de entorno (Docker, base de datos). La primera y la última línea de stdout son el hash del experimento antes y después; el script sale con `1` si difieren.

`controls/` queda fuera del hash del experimento a propósito (el hash cubre `task/`, `arms/`, `suites/`, `src/` y `stacks/`), así que se puede añadir o cambiar un control sin cambiar el instrumento. El script solo importa de `src/`; rechaza un `--out` dentro de una carpeta con hash. El control se puede interrumpir y volver a correr con el mismo `--out`; continúa donde se quedó (cada fila se añade al CSV en cuanto se juzga su celda, las celdas terminadas se saltan, y un CSV registrado con otro hash del experimento se rechaza).

`controls/rebuild-audit.mjs` aplica la regla de auditoría a los runs que terminaron sin construir: para cada carpeta de run cuyo `metrics.json` tiene `builtFinal` en false, construye y arranca de nuevo el `workspace/` final con la función del propio harness (`startApp`) y luego lo detiene. Uso, desde `bench/`: `node controls/rebuild-audit.mjs --runs results/<carpeta>/runs [--csv <archivo>]`. Si el workspace construye y arranca, la fila dice `machine failure` (el fallo registrado fue de la máquina y el run se repite); si vuelve a fallar, dice `model error`. Imprime una fila por run auditado, una última línea `audited N, machine failures M, model errors K, skipped S`, y escribe `rebuild-audit.csv` junto al directorio de `--runs` (o en `--csv`). Código de salida: `0` ningún fallo de máquina, `1` al menos uno, `2` argumentos incorrectos, un directorio inexistente o un error de entorno (un problema de máquina no reconocido no se clasifica). Necesita Docker y nunca modifica una carpeta de run: construye desde una copia en un directorio temporal y lo elimina al terminar.

`controls/answer-marks.mjs` lee lo que el modelo escribió en una campaña de kit. Para la primera respuesta de cada run busca en el código las reglas del slot: si una respuesta de `signature` maneja el prefijo `sha256=`, si una de `webhook` lee el estado de la orden, si una de `discount` usa el redondeo por defecto del lenguaje, y así. Una marca dice que la regla está escrita en el código, no que el código esté bien. Uso, desde `bench/`: `node controls/answer-marks.mjs --results results/<carpeta> [--csv <archivo>]`. Imprime una línea por stack, slot y marca, y el CSV tiene una fila por run y marca. Lee `runs.csv` y las transcripciones, nunca `metrics.json` ni las suites ocultas, y no necesita Docker ni modelo. Sus pruebas unitarias comprueban las marcas contra la referencia de cada slot (`test/answer-marks.test.mjs`).

`controls/rule-coverage.mjs` es la etapa 1 de E11: ¿qué calibre se da cuenta cuando falta una regla de la tarea? Para cada una de las 27 reglas de `controls/mutants/rules.json` instala la referencia con un slot reemplazado por un mutante al que le falta esa regla (54 mutantes en `controls/mutants/<stack>/<slot>/`), lo construye, lo arranca con la base vacía y lo juzga con los 4 checks básicos, los 12 checks públicos y las dos suites ocultas. Con `--answers results/<carpeta>` también repite las primeras respuestas incorrectas distintas de una campaña de kit, con el número de runs que representa cada una. Primero corre la referencia de cada stack sin quitar nada y se detiene con código de salida 1 si no pasa todos los calibres. Escribe `rule-coverage.csv` (conteos por suite y un resultado por calibre: `caught`, `let through` o `build stops it`) e imprime, bajo "The judge cannot see it", los mutantes que todos los calibres dejan pasar. Necesita Docker y ningún modelo, nunca imprime el nombre de una prueba oculta, y continúa donde se quedó si se lanza de nuevo con el mismo `--out`. Uso, desde `bench/`: `node controls/rule-coverage.mjs --stacks nextjs,django [--slots a,b] [--rules S1,W1] [--answers results/<carpeta>] --out results/<carpeta>`.

`controls/rejudge.mjs` juzga servicios que ya están construidos con una suite más, escrita después de las corridas. No cuesta ninguna corrida de modelo. Toda suite que use debe pasar antes entera en la referencia. `controls/outage.mjs` es una de esas suites: el proveedor de pagos se cae durante una compra y vuelve.

`controls/campaign.mjs` ejecuta un comando como proceso hijo y vigila la memoria libre de la máquina mientras corre. Uso, desde `bench/`: `node controls/campaign.mjs [--free-gb 5.5] [--poll-seconds 20] [--process com.docker.llama-server] [--log <archivo>] -- <comando> [args...]`. Cuando la memoria libre baja del umbral pide a Windows que libere las páginas inactivas del servidor del modelo (`EmptyWorkingSet`), y si en la consulta siguiente sigue baja vacía la caché de archivos de la máquina virtual de Docker. Si el lanzador pierde su proceso padre o lo interrumpen, detiene al hijo y a todo su árbol de procesos, para que una campaña huérfana no registre runs falsos (`--ignore-parent` apaga esa vigilancia en un lanzamiento separado). Sale con el código del hijo e imprime cuántas veces liberó memoria, cuántas vació la caché y la memoria libre más baja que vio. Son los dos arreglos que E04 necesitó para terminar su campaña. Hay que lanzarlo en una ventana de terminal propia, no como comando de fondo de una sesión de asistente: la sesión detiene sus comandos de fondo inactivos cuando queda libre cerca de un cuarto de la memoria, y eso detuvo dos veces a E04 y dos veces a E14. Desde PowerShell: `Start-Process powershell -WorkingDirectory <repo>\bench -ArgumentList "-NoExit","-Command","node controls/campaign.mjs --log results/<dir>.launcher.log -- node src/cli.mjs run ..."`. La ventana debe quedar abierta hasta que la campaña termine.

## Reglas para que el resultado sea creíble

1. **Fija el criterio antes de correr y publícalo antes de los números:** usa la regla de decisión de [`docs/method.md`](../docs/method.md) (sección «The decision rule»), con su diferencia mínima que importa preregistrada.
2. **No toques ningún archivo del experimento después de ver resultados.** El reporte imprime el hash del experimento y el de cada suite.
3. **Publica todo, incluidos los runs donde OpenFabric pierde:** transcripts, código generado y `runs.csv`.
4. **Al menos 3 runs por celda, idealmente 5.** La misma tarea puede variar hasta 30 veces en tokens entre corridas.
5. **Revisa el aviso de tokens del reporte.** Algunos servidores basados en llama.cpp reportan solo los tokens de prompt que no estaban en caché. Si el reporte avisa, compara `promptTokens` con `promptEstimate` en `metrics.json` antes de publicar.

## Limitaciones (dilas tú antes de que te las digan)

- **Es una sola pieza.** Mide el checkout, no el catálogo completo.
- **El mismo autor escribió la pieza y la primera suite oculta.** Mitigación: los valores ocultos son distintos, la tarea que reciben todos los brazos describe las mismas reglas, las referencias pasan el 100% y la segunda suite (`hidden2`) la escribió un agente sin ver la pieza. Antes de eso, lo ideal era que otra persona, sin ver la pieza, escribiera una segunda suite oculta.
- **`of-code` es correcto en parte por construcción:** su código instalado es la misma referencia validada contra el juez. Su resultado mide qué tan bien el modelo monta la pieza y llena el slot, no si la pieza es correcta.
- **La documentación del brazo `docs` la escogimos nosotros.** Es generosa a propósito (incluye concurrencia en PostgreSQL y redondeo), para que la alternativa compita en su mejor versión. Context7 real podría devolver más o menos.
- **El agente es mínimo:** cada llamada recibe la tarea, el contexto del brazo, los archivos actuales y el feedback, y el modelo no puede correr comandos. Agentes como Claude Code o Cursor trabajan distinto, así que el resultado aplica a este ciclo, no a todos los agentes.
- **`of-code` solo existe en Next.js.** En los stacks legacy, OpenFabric aporta la especificación y los tests, no código: justamente la capa que debe funcionar en cualquier stack.
- **Versiones no fijadas del todo:** Laravel se instala con `composer create-project laravel/laravel:^12.0` y las imágenes base usan tags de versión menor. Corre todas las celdas que compares en la misma máquina y en los mismos días.
- **Tokens estimados:** si el servidor no reporta `usage`, el harness estima caracteres / 4 y el reporte lo marca.

## Modo nativo (sin Docker)

Para desarrollar el harness. Necesita PostgreSQL local y las herramientas de cada stack (Node, Python 3, Maven y Java 21); Laravel no tiene modo nativo. La app usa el puerto 8080 del host, que tiene que estar libre. El modo nativo no reemplaza la validación en Docker: solo Docker reproduce el entorno real de los runs.

```bash
node src/cli.mjs validate-gold --runtime native --stacks nextjs,django --pg-admin-url postgres://postgres@127.0.0.1:5432/postgres
```

## Estructura

```
task/task.md                 la tarea, idéntica para todos los brazos
arms/docs/                   documentación por stack (brazo docs)
arms/openfabric/piece.md     la pieza commerce.checkout (brazos tests, of-spec y of-code)
arms/openfabric/code/nextjs  la pieza como código instalable (brazo of-code)
stacks/<stack>/skeleton      el proyecto de partida
stacks/<stack>/gold          la implementación de referencia (solo para validate-gold y selftest)
stacks/<stack>/stack.json    cómo construir, arrancar y mostrar el proyecto
suites/                      humo, públicos y ocultos (el juez)
src/                         el harness; src/psp.mjs es el proveedor de pagos simulado
controls/                    controles que se corren antes de un experimento; fuera del hash del experimento
```

En Docker, cada intento levanta tres contenedores: PostgreSQL, el proveedor de pagos simulado y la app. Al terminar se borran, junto con la imagen de la app.

## Problemas comunes

- **"container clock is ... away from the host clock":** el reloj de la VM de Docker Desktop se desfasó, típico después de suspender el Mac. Reinicia Docker Desktop y reanuda con `--out`.
- **Se llena el disco:** `docker builder prune` entre corridas largas.
- **El harness se detiene por contexto:** súbelo con `docker model configure --context-size` y reanuda.
- **Ctrl+C:** el harness apaga los contenedores y borra las bases de datos que tenga abiertos antes de salir.
