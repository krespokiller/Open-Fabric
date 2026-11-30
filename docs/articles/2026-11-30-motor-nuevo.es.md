<!--
Alternativas de título:
1. Me dijeron "prueba con una IA más nueva". Tenían razón. Y mi tesis perdió igual
2. Motor nuevo, mismo vicio: le dije 44 veces que estaba mal y arregló cero
3. Mi IA nueva acierta 74 de 100. Lástima que no fuera eso lo que quería probar
-->

# Le cambié la IA al experimento por una más nueva. Acertó casi el doble. Las pruebas le siguieron dando igual

![Un gatico con brazo robótico sostiene una pieza. Motor nuevo, casi el doble de aciertos, y las pruebas le siguen dando igual](img/e14-portada.png)

Alguien leyó mi artículo anterior y me escribió: prueba con un modelo más nuevo, que hasta uno pequeño le gana al que usaste.

Le dije que lo iba a probar.

Lo probé. :v

## El trato

Mismo experimento. Mismas tareas, mismas pruebas ocultas, mismo juez.

Solo cambia el modelo.

Y la regla quedó escrita antes de ver un solo dato: si con las pruebas a la vista no puede mejorar 30 puntos, la tesis cae.

100 repeticiones en mi PC viejo, de noche. Se me cortó dos veces por memoria. La tercera fue la vencida.

## Primero: sí, el modelo importa

![El modelo nuevo acertó casi el doble](img/e14-modelo.png)

El modelo viejo acertó 40 de 100.

El nuevo, 74 de 100.

Casi el doble. En la misma máquina. Gratis.

Había una función donde el viejo sacó 0 de 20: decidir qué hacer cuando llega el aviso de un pago. El nuevo sacó 16 de 20.

Mi lector tenía razón.

Un aviso, por honestidad: son dos campañas distintas y el modelo nuevo cambia en varias cosas a la vez. Esto lo puedo describir, no probar con un test.

## Segundo: las pruebas le siguieron dando igual

![Ver las pruebas tampoco lo hizo programar mejor](img/e14-correcto.png)

Esta era la tesis que quedó pendiente: con un modelo más capaz, ver las pruebas sí lo ayuda a programar mejor.

Sin las pruebas: 37 de 50.

Con las pruebas: 37 de 50.

Ni una más.

Tesis refutada. Otra vez.

Antes de mirar los datos escribí qué esperaba que pasara. Acerté las cuatro predicciones. Ya me estoy acostumbrando a que mis tesis pierdan, y no sé si eso es bueno.

## Tercero: la función que nadie saca

![La firma del pago sigue siendo el hueco](img/e14-por-funcion.png)

Queda una función que ningún modelo saca: verificar la firma de un pago.

El viejo: 0 de 20. El nuevo: 2 de 20.

Con las pruebas a la vista, el modelo nuevo usó 47 intentos entre todas sus repeticiones. 44 no pasaron las pruebas. Le mostraba cuál fallaba y volvía a intentar.

Arregló cero.

Y lo más raro: las únicas 2 que le salieron bien fueron sin ver las pruebas.

Algo sí cambió. El modelo nuevo a veces se corrige: 5 de las 15 repeticiones que volvieron a intentar terminaron bien. El viejo, 0 de 24.

Pero las 5 son el mismo arreglo en la misma función. Donde de verdad hacía falta, nada.

## Entonces, ¿para qué sirven las pruebas?

![Con las pruebas a la vista se escapan menos errores](img/e14-avisos.png)

Para enterarse.

Sin las pruebas, 13 repeticiones entregaron código malo y nadie avisó.

Con las pruebas, 6.

Las pruebas no hacen que la IA acierte más. Hacen que falle con aviso.

Y eso cuesta: cada repetición correcta sale al triple de tokens.

Para una fábrica no es poca cosa. Una pieza mala que hace sonar la alarma es un problema. Una pieza mala que pasa callada es un problema que todavía no sabes que tienes.

## Mientras tanto, abrí las respuestas del modelo viejo

![De las 40 correctas del modelo viejo, 16 lo fueron de casualidad](img/e04-suerte.png)

Antes de correr todo esto hice algo más barato: leer las 100 respuestas del experimento anterior. Una por una.

Esperaba que fallara en lo difícil. La criptografía, el redondeo raro, la contabilidad.

Pues no.

De las 60 equivocadas, 47 compilan y se dejan una regla que estaba escrita en la tarea. Las otras 13 no encajan en la pieza y el compilador las frena.

Ninguna se equivoca en la operación difícil. La firma la calculó bien en 20 de 20. Lo que no puso fue el prefijo `sha256=` que la tarea pedía. En 20 de 20.

Y aquí viene lo incómodo.

De las 40 que conté como correctas, 16 también se saltaron una regla. Las salvó el redondeo de Python, o código que ya estaba instalado y cubría el hueco.

Correctas de casualidad.

Las que de verdad siguen todas las reglas de su función son 24 de 100.

Yo celebrando 40, y en 16 el mérito era del lenguaje.

Esta lectura la hice después del experimento, sin criterio escrito antes. No es un resultado: es una hipótesis.

## Una corrección

En el artículo anterior escribí "24 reintentos". Estaba mal dicho.

Fueron 24 repeticiones que volvieron a intentar, con 120 intentos más entre todas. Y de esos 120, en 93 la IA mandó el mismo código otra vez.

No arregló nada. Solo que lo conté corto.

## Lo que me llevo

- Un modelo mejor escribe mejor. Bastante mejor
- Ponerle las pruebas delante no lo hace escribir mejor. Lo hace fallar con aviso
- Lo que no sabe, no lo aprende a punta de reintentos

O sea: lo que le falta no se lo voy a meter a gritos. Tiene que venir dentro de la pieza.

Esa es la siguiente tesis.

## ¿Qué sigue?

Nada de esto ha corrido todavía. Lo cuento como plan, no como resultado.

**Qué reglas dejan pasar los calibres.** Quitarle a la pieza correcta una regla a la vez y ver qué calibre lo detecta. Sin modelo.

**La escalera de libertad.** Cuánta libertad le doy al trabajador:

- El servicio entero
- El archivo de una función
- Solo el cuerpo, con la regla escrita al lado
- Solo los parámetros del negocio

Un escalón a la vez. Si la tesis es cierta, entre más estrecho el hueco, mejor sale. Y si no, también lo publico.

## Ficha técnica

A quien le interese

**Modelo**

- Qwen3.5 9B, 9,2 mil millones de parámetros, cuantizado a 4 bits (GGUF Q4_K_M, 5,74 GiB)
- Contexto de 32.768 tokens, temperatura 0,2, máximo 8.192 tokens de salida, razonamiento activado, semilla fija por repetición e intento
- Servido con llama.cpp (Docker Model Runner)
- Se compara con Qwen2.5-Coder 7B Instruct, el modelo del experimento anterior

**Máquina**

- Tarjeta gráfica NVIDIA RTX 2070 de 8 GB
- Procesador AMD Ryzen 5 2600, 16 GB de RAM
- Entre 46 y 49 tokens por segundo al generar; 5,3 minutos por repetición

**Diseño**

- El mismo del experimento anterior, con el mismo código congelado: un servicio de checkout en Next.js y Django, y cinco funciones (descuento, validación del carrito, firma del pago, decisión del webhook y asientos contables)
- 2 tecnologías x 5 funciones x 2 condiciones x 5 veces cada una = 100 repeticiones, hasta 6 intentos por repetición
- Juez: 47 pruebas ocultas en dos baterías, una de ellas escrita aparte a partir de la tarea
- Las reglas quedaron congeladas antes de los datos, con una sola mirada al final

**Regla de decisión**

- Prueba exacta de Cochran-Mantel-Haenszel, estratificada por tecnología y función, unilateral, alfa 0,025
- La tesis cae si el límite superior de la diferencia queda por debajo de 30 puntos

**Resultados**

- Código correcto: 37 de 50 con pruebas contra 37 de 50 sin ellas. Diferencia de 0,0 puntos, intervalo de -17,7 a +17,7, p = 0,6348. **Refutada**
- En el primer intento: 34 de 50 contra 35 de 50
- Decisión acertada (sin veredicto en este experimento): 44 de 50 contra 37 de 50, +14,0 puntos, intervalo de -2,3 a +29,7
- Reintentos (sin veredicto): el resultado cambió en 5 de 15 repeticiones que volvieron a intentar, todas en el carrito de Next.js
- Tokens por repetición correcta: 18.971 con pruebas y 6.352 sin ellas. La razón es 2,99, con un intervalo de 1,08 a 7,13

**Qué pasó con cada repetición, de 50**

- Correcta y aprobada: 37 con pruebas, 37 sin ellas
- Mala y detectada: 7 con pruebas, 0 sin ellas
- Mala y entregada sin aviso: 6 con pruebas, 13 sin ellas
- Correcta y rechazada por error: 0 en ambas

**Por función, código correcto de 20**

- Modelo nuevo: asientos contables 20, carrito 19, descuento 17, webhook 16, firma 2
- Modelo anterior: asientos contables 18, carrito 13, descuento 9, webhook 0, firma 0

**Integridad de los datos**

- Dos cortes por memoria durante la campaña. Se retomó con el mismo comando y ninguna repetición terminada se repitió
- Ninguna repetición se apartó y las 100 construyeron
- El código que da los veredictos es idéntico al que quedó congelado antes de los datos

**La lectura del modelo anterior**

- Se leyó la primera respuesta de cada una de las 100 repeticiones del experimento anterior, con marcas mecánicas y una lectura a ojo al lado del código de referencia. Las pruebas ocultas no se leyeron
- 60 equivocadas: 47 compilan y omiten una regla de la tarea, 13 no encajan en la pieza
- 40 correctas: 16 omiten una regla y las salva otra cosa; 24 de 100 muestran todas las reglas de su función
- Es posterior a los veredictos y no tiene criterio fijado antes: no respalda ni refuta nada

**Límites**

- La comparación entre los dos modelos es entre dos campañas: se describe, no se prueba
- El modelo nuevo cambia en cuatro cosas a la vez: generación, tamaño, que no es especializado en código y que razona antes de responder
- Sigue siendo un modelo pequeño. Esto no dice nada de los modelos grandes
- Cinco funciones, dos tecnologías, una tarea
- Las dos condiciones tienen calibres de distinto tamaño, y el experimento no separa "ver las pruebas" de "tener un calibre más grande"

## Todo es público

- Repositorio: https://github.com/krespokiller/Open-Fabric
- Las reglas, congeladas antes de los datos: https://github.com/krespokiller/Open-Fabric/tree/prereg/E14
- El registro completo del experimento: https://github.com/krespokiller/Open-Fabric/blob/main/experiments/E14-engine/README.md
- Los datos de las 100 repeticiones: https://github.com/krespokiller/Open-Fabric/tree/main/experiments/E14-engine/data/confirmatory
- La lectura del experimento anterior: https://github.com/krespokiller/Open-Fabric/blob/main/experiments/E04-slot-gauge/README.md

*"Del fracaso se aprende, del éxito no mucho." Aunt Billie, La familia del futuro*
