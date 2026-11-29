<!--
Alternativas de título:
1. Le escribí la regla en la tarea. La IA ni la miró. Y las que acertaron, acertaron de pura suerte
2. Resulta que mi IA sí sabe firmar un pago. Lo que no sabe es leer
3. Abrí las respuestas de la IA y encontré el error. Era mío: pensé que fallaba en lo difícil
-->

# La regla estaba escrita y la IA no la leyó. Y las que acertaron, acertaron de casualidad

Mi artículo anterior terminó con tres tesis por probar.

Antes de gastar en un experimento nuevo hice algo más barato: abrir las respuestas que la IA pequeña ya había escrito.

Las 100 repeticiones. Una por una. A leer por qué fallaba cada una.

## Lo que esperaba

Esperaba que fallara en lo difícil. Una firma criptográfica, un redondeo raro, cuentas contables.

Pues no.

## Lo que encontré

De las 60 repeticiones equivocadas, 47 compilan y se dejan una regla que estaba escrita en la tarea. Las otras 13 no encajan en la pieza y el compilador las frena.

Ninguna se equivoca en una operación difícil. La firma HMAC la calculó bien en 20 de 20.

Lo que le falla es otra cosa:

- **La firma sin `sha256=`.** La tarea lo decía. En 20 de 20 no lo puso.
- **El webhook que nunca mira el estado.** Si la orden no está pendiente, no debe cambiar nada. En Django, 10 de 10 ni se fijaron.
- **El descuento.** La regla pedía un redondeo concreto. La IA usó el de siempre del lenguaje, la misma idea en los dos. En Python salió bien 9 de 10 veces. En JavaScript, 0 de 10.
- **La función que no escribió.** Le pedí la función y escribió el código que la llama. En Next.js, 10 de 10. Me escribió al cliente y se olvidó del cocinero.

## Lo incómodo

Aquí viene lo que no quería encontrar.

De las 40 repeticiones que conté como correctas, 16 también se saltaron una regla. Las salvó otra cosa: el redondeo de Python o código que ya estaba instalado y que cubría el hueco.

Correctas por casualidad.

Las que de verdad siguen todas las reglas de su función son 24 de 100.

Yo celebrando 40 de 100 y en 16 de esas el mérito no era de la IA. Era del lenguaje, o del código que ya estaba instalado.

## Qué significa

Los números del negocio casi siempre los puso. En el descuento, el 10% está en 20 de 20 respuestas, el umbral en 20 de 20 y el tope en 19 de 20. Los 300 segundos de la firma, en 20 de 20.

Lo que soltó fue la letra pequeña genérica: el prefijo, el estado, el redondeo, la validación que cualquier servicio serio lleva.

Entonces la pregunta cambia. Si la IA no lee la letra pequeña, ¿por qué se la pido? La fábrica debería ser dueña de eso. Al trabajador solo le pido lo que es del negocio.

## Una corrección

En el artículo anterior escribí "24 reintentos". Estaba mal dicho.

Fueron 24 repeticiones que volvieron a intentar, con 120 intentos más entre todas. Y de esos 120, en 93 la IA mandó el mismo código otra vez.

No arregló nada. Solo que lo conté corto.

## Lo que esto es y lo que no es

Esto es una lectura hecha después del experimento. Nadie escribió un criterio antes. Por eso no es un resultado: es una hipótesis.

Pero es de donde sale el siguiente experimento. Y por eso la publico igual.

## ¿Qué sigue?

Nada de esto se ha corrido todavía. Lo cuento como plan, no como resultado.

**La escalera de libertad.** Cuánta libertad le doy al trabajador:

- El servicio entero
- El archivo de una función
- Solo el cuerpo, con la regla escrita al lado
- Solo los parámetros del negocio

Mismo modelo, mismas tareas, un escalón a la vez. Si la tesis es cierta, entre más estrecho el hueco, mejor sale. Y si no, también lo publico.

**El mismo experimento con un modelo más nuevo.** Alguien que leyó el artículo me lo sugirió. Es el dato más barato y le responde bien.

**Qué reglas dejan pasar los calibres.** Quitarle a la pieza correcta una regla a la vez y ver cuál calibre lo detecta. Sin modelo.

El resto de los experimentos que tenía en la lista quedó en pausa hasta que estos reporten.

## Ficha técnica

A quien le interese

**Modelo**

- Qwen2.5-Coder 7B Instruct, 7,6 mil millones de parámetros
- Cuantizado a 4 bits (GGUF Q4_K_M, 4,7 GB)
- Contexto de 32.768 tokens, temperatura 0,2, máximo 8.192 tokens de salida, semilla fija por repetición e intento
- Servido con llama.cpp (Docker Model Runner)

**Máquina**

- Tarjeta gráfica NVIDIA RTX 2070 de 8 GB
- Procesador AMD Ryzen 5 2600, 16 GB de RAM
- Unos 50 tokens por segundo al generar

**Qué se leyó**

- La primera respuesta de cada una de las 100 repeticiones del experimento E04. Se toma la primera porque ninguna repetición cambió su resultado después
- Marcas mecánicas: un script busca en cada respuesta las reglas de su función, por ejemplo si una firma contiene el texto `sha256=`. Una marca dice que la regla está escrita en el código, no que el código sea correcto
- Una lectura a ojo de las respuestas distintas de cada pareja de tecnología y función que tiene alguna repetición equivocada, al lado del código de referencia. Las pruebas ocultas del juez no se leyeron
- 100 repeticiones: 50 sin pruebas a la vista y 50 con ellas; 40 correctas, 60 equivocadas

**Conteos**

- 60 equivocadas: 47 compilan y omiten una regla de la tarea, 13 no encajan en la pieza y el compilador las frena
- 40 correctas: 16 omiten una regla y las salva otra cosa; 24 de 100 muestran todas las reglas de su función
- Reintentos: 24 repeticiones, 120 intentos adicionales, 93 con el mismo código que el intento anterior

**Límites**

- La lectura es posterior a los veredictos y no tiene criterio fijado antes: no puede respaldar ni refutar nada
- Un solo modelo, y pequeño. Cinco funciones, dos tecnologías
- Las marcas miran que la regla esté escrita, no que esté bien escrita
- Los conteos se rehicieron el 2026-11-29. Las transcripciones completas no están en el repositorio, así que alguien que lo revise solo puede comprobar algunos de ellos con los archivos de datos

**Todo es público**

- Datos y registro del experimento: `experiments/E04-slot-gauge/` (la lectura está en la sección 4, "Read after the verdicts" y "What the model wrote, slot by slot")
- Script de las marcas: `bench/controls/answer-marks.mjs`
- Las marcas de las 100 repeticiones: `experiments/E04-slot-gauge/data/confirmatory/answer-marks.csv`
