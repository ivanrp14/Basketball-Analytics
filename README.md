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
| Pendiente |  | 66–56 | Vendrell, pretemporada según la captura |

No se ha verificado una descarga oficial de las estadísticas de los partidos en CSV ni una API pública de la FCBQ.
