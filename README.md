# Estad?sticas

Aplicaci?n p?blica de solo lectura para consultar los partidos y estad?sticas del B?squet Sitges. Los c?lculos y las descargas se realizan en el navegador.

## Ejecutar en local

Con Node.js 22 o superior, ejecuta `npm start` y abre http://127.0.0.1:3000/. Tambi?n se puede servir la carpeta `public` con cualquier servidor web est?tico. Abrir el HTML directamente desde el disco puede impedir la carga del JSON.

## Actualizar los partidos

El archivo publicado es `public/partidos.json`. Sustit?yelo por una lista JSON con la misma estructura y vuelve a publicar la web. El archivo y sus estad?sticas son p?blicos. `data/partidos.json` es la copia anterior local y no se usa en la web. Las descargas CSV y JSON est?n disponibles para todos los visitantes.

## Publicar en Cloudflare

El archivo `wrangler.jsonc` configura `public` como carpeta de archivos est?ticos. Conecta el repositorio en Workers & Pages, selecciona la rama principal, deja vac?o el comando de compilaci?n y usa `npx wrangler deploy` como comando de despliegue. Una vez conectado, cada push de esa rama actualizar? la web. Tambi?n puedes desplegar directamente la carpeta `public` con `npx wrangler deploy`, tras iniciar sesi?n en Cloudflare. Consulta la [integraci?n con Git](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/) y la [configuraci?n de archivos est?ticos](https://developers.cloudflare.com/workers/static-assets/binding/).

El logotipo procede del [documento de matr?cula del club](https://www.clubbasquetsitges.com/wp-content/uploads/2024/09/2.-Info-matricula-24-25-Std.-pdf.pdf#page=1).

## Contraste del calendario de Sitges

La FCBQ pide verificación de seguridad al consultar este grupo desde el navegador de investigación. Las fechas, jornadas, localías y nombres de los rivales se contrastaron con el calendario de Basquet Hero y fuentes locales. Las estadísticas individuales y de equipo se toman de las capturas aportadas. Algunas difieren de las fichas públicas, por ejemplo los intentos de campo del partido contra Vilabàsquet. Cuando una captura indica fecha de informe, se conserva por separado de la fecha de juego. [Grupo en la FCBQ](https://www.basquetcatala.cat/competicions/resultats/23333/3) · [Calendario del grupo en Basquet Hero](https://stats.basquethero.cat/liga/cc-1a-m-grup-02-2026-27/calendario)

| Fecha de juego | J | Sitges | Rival y fuente |
| --- | ---: | ---: | --- |
| 26 sep 2026 | 1 | 78–64 local | [CB Valls BNA](https://stats.basquethero.cat/liga/cc-1a-m-grup-02-2026-27/calendario) |
| 10 oct 2026 | 3 | 51–65 local | [Invoga CBT](https://whistlepath.com/a/albert-rivas-pomerol) |
| 17 oct 2026 | 4 | 71–60 visitante | [Reus Deportiu - Hybrid Mind](https://stats.basquethero.cat/liga/cc-1a-m-grup-02-2026-27/partido/9f7af1d6-edb2-467d-b6f1-5d45cc2b8053) |
| 24 oct 2026 | 5 | 85–73 local | [CB Sant Just](https://stats.basquethero.cat/liga/cc-1a-m-grup-02-2026-27/partido/0b090fc5-d9cd-44ee-b039-c0bbd2873f56) |
| 8 nov 2026 | 6 | 73–75 visitante | [Bàsquet Sant Boi A](https://stats.basquethero.cat/liga/cc-1a-m-grup-02-2026-27/partido/c3a11f16-d44a-4b9f-932c-0175c87f2dc4) |
| 14 nov 2026 | 7 | 71–51 local | [AD Torreforta](https://continguts.radiomaricel.cat/continguts/esports/basquet.pdf#page=1) |
| 21 nov 2026 | 8 | 68–76 visitante | [Basket Almeda](https://rebot.cat/cronica/partit/305994) |
| 28 nov 2026 | 9 | 82–67 local | [BC Sant Joan Despí A](https://stats.basquethero.cat/liga/cc-1a-m-grup-02-2026-27/partido/d5807c0f-d7ea-4eef-90c5-4d5ac9a4c297) |
| 3 dic 2026 | 2 | 76–91 visitante | [Vallcuerba Ploms Salle Reus A](https://rebot.cat/cronica/partit/309494) |
| 13 dic 2026 | 10 | 59–71 visitante | [Vilabàsquet Viladecans SMA](https://stats.basquethero.cat/liga/cc-1a-m-grup-02-2026-27/partido/d1de98ce-e566-4a1c-9db2-5e5c91a7dd15) |
| 19 dic 2026 | 11 | 82–61 visitante | [Sant Josep Obrer A en Basquet Hero](https://stats.basquethero.cat/liga/cc-1a-m-grup-02-2026-27/partido/985a1958-15c0-4e64-a043-a642e5bcd8b9) · [Horario en El Rebot](https://rebot.cat/club/52?week=2026-12-14) |
| Pendiente |  | 66–56 | Vendrell, pretemporada según la captura |

No se ha verificado una descarga oficial de las estadísticas de los partidos en CSV ni una API pública de la FCBQ.

## Cuartos y dorsales

Se contrastaron los 44 parciales y los dorsales de J1 a J11 con las fichas de [Bàsquet Hero](https://stats.basquethero.cat/liga/cc-1a-m-grup-02-2026-27/calendario). Cada partido de liga incluye los enlaces a la ficha consultada (`boxSource`), la página de estadísticas (`source`) y el acta enlazada (`actaSource`). La FCBQ pidió verificación de seguridad. Las fichas públicas disponibles no contenían el reloj de las canastas ni las rotaciones.

En liga, `number` guarda el dorsal de la ficha pública y `reportNumber` conserva el del informe original. Se asoció Uri con Oriol Camprubi y Bustos con Juan Bustos. Los acumulados agrupan por nombre y muestran el último dorsal de liga de la selección. Los partidos de pretemporada mantienen los números de sus informes.

**Analítica → Cuartos** permite filtrar por cuarto o mitad. El margen corresponde al tramo y «Al cierre» incluye todos los puntos desde el inicio. La tabla de titulares identifica a los cinco que empezaron el partido según las capturas. En **Analítica → Jugadores** el diferencial por 40 minutos usa el más/menos de las capturas y el tiempo registrado. Fuera de pista se usa el margen final menos el más/menos del jugador. Solo cuentan partidos con duración conocida por los parciales. Los tiempos individuales tienen pequeñas discrepancias de registro y las muestras cortas amplifican los resultados.

### Rachas y rotaciones

Las jornadas 1 a 11 tienen jugada a jugada, con 4.007 acciones en 44 cuartos. Las jornadas 6 a 10 aportan 1.741 acciones tras descartar una fila final de la J9 sin jugador ni periodo válido (`PRNaN`). En la J7 la Federación atribuye 24 puntos a Uri y 6 a Max. El box score mantiene 23 y 7 según el informe del equipo. Las fichas muestran las diferencias de más/menos entre ambas fuentes.

En J6, J8 y J10 se reconstruyó el quinteto inicial con las sustituciones. La primera sustitución de cada uno de los cinco titulares es una salida y la de cada suplente es una entrada. La aplicación señala estas alineaciones como reconstruidas.

- **Analítica → Rachas** recorre el marcador por anotaciones. La distancia horizontal representa el orden de las anotaciones. Una racha de puntos sin respuesta puede continuar entre cuartos. Un empate intermedio no interrumpe el recuento de cambios de líder. El selector de partido afecta al gráfico y a los momentos clave. Los filtros generales también afectan a la comparación de rachas y cierres.
- Los cierres incluyen las anotaciones desde el instante exacto elegido hasta el final del C4. Se excluyen partidos sin reloj en segundos para todas las anotaciones de ese cuarto o con discrepancias de reloj en ellas. La J11 aporta rachas pero no se incluye en cierres.
- **Analítica → Rotaciones** permite elegir parejas, tríos o quintetos. Cada tramo mide el tiempo continuo que coincidió el grupo en un cuarto, incluidos los cambios de otros compañeros. Los grupos se solapan y sus puntos no se deben sumar. Los minutos con reloj redondeado llevan «≈». Si falta el tiempo de entrada o salida, la duración acumulada aparece como «—». El margen por 40 minutos requiere tiempos completos con precisión de segundos y es sensible a muestras pequeñas.

### Probar una ficha HTML guardada

Las jornadas 1, 2, 3 y 5 añaden 1.510 acciones de las fichas guardadas del equipo. Los archivos se asocian por la dirección de la ficha original, independientemente de su nombre. Los 16 parciales coinciden con los del equipo. En la J5, la FCBQ asigna 6 puntos a Angel y 9 a Ignacio. El box score mantiene 8 y 7 respectivamente según el informe del equipo.

Estas cuatro fichas incluyen segundos. El asterisco identifica horas que contradicen la secuencia del acta. Se respeta el orden registrado para calcular los puntos de los quintetos. Cuando un cambio carece de reloj fiable, los tramos adyacentes y los acumulados de tiempo afectados se muestran con un guion.

La J11 incorpora la vista «Jugada a jugada» de la FCBQ guardada por el equipo. Se conservaron 342 acciones válidas, agrupando sustituciones simultáneas. Se descartó una fila final sin jugador y con periodo `PRNaN`. Los 74 registros con puntos cuadran con los parciales y el total de cada jugador. El reloj solo indica minutos enteros y falta en 11 anotaciones. Los minutos por quinteto son aproximados. Sin posesiones completas no se calculan ratings por quinteto. El más/menos de las jugadas da +29 a Marçal y +10 a Uri. El informe del equipo conserva +24 y +15.

Guarda la vista «Jugada a jugada» completa con todos los jugadores, tipos de acción y cuartos seleccionados. Mantén el HTML fuera de `public`. Para probar otro archivo del mismo formato, ejecuta desde la raíz del proyecto

```powershell
node scripts/fcbq.mjs "C:\ruta\partido.html"
```

El comando lee un solo archivo local, sin conectarse a la Federación. Necesita que la ficha ya esté identificada por su enlace en `source`, con localía, cuatro parciales y dorsales. Si todos los valores de `started` son nulos, exige que las sustituciones identifiquen a los cinco titulares y a todos los suplentes. Comprueba los avisos antes de repetir el comando con `--apply`. Esa opción sustituye las jugadas del encuentro en `public/partidos.json` y guarda los titulares reconstruidos cuando corresponda. Después ejecuta `node --test`. El conversor depende del formato HTML de la ficha y puede requerir ajustes si cambia.

### Cómo añadir jugadas desde un acta disponible

En `public/partidos.json`, cada elemento de `periods` admite una lista opcional `events` en orden de juego. Este ejemplo ficticio muestra un periodo de 3–2 y no forma parte de las estadísticas publicadas.

```json
{
  "team": 3,
  "opponent": 2,
  "events": [
    {"clock":"10:00","lineup":[14,91,10,2,0]},
    {"clock":"09:10","side":"team","number":10,"points":3},
    {"clock":"08:55","side":"opponent","points":2},
    {"clock":"06:00","lineup":[14,91,10,7,0]}
  ]
}
```

- El reloj indica tiempo restante. El orden de la lista decide qué ocurre primero si dos acciones tienen la misma marca. Los puntos deben sumar el parcial de ambos equipos.
- Si solo hay anotaciones, omite todas las filas de `lineup`. La ficha mostrará las canastas y el marcador acumulado. Para calcular rotaciones incluye los cinco dorsales al inicio del cuarto y los cinco tras cada cambio. Si falta algún cambio, omite las alineaciones del periodo.
- Solo si constan **todas** las posesiones, añade `"possessionsTracked":true` al periodo y `"endPossession":true` al evento que finalice cada una. Incluye las posesiones sin canasta con `"points":0`. El cálculo por 100 exige cobertura completa de los tramos del quinteto. Sin ella se muestran tiempo, puntos y más/menos.
- Ejecuta `node --test` para comprobar los datos y las fórmulas.
