# Estadísticas

Panel de estadísticas de solo lectura para un equipo de baloncesto. El servidor carga un archivo JSON para que el equipo pueda consultar los mismos partidos.

El logotipo del Bàsquet Sitges procede de su [documento de matrícula](https://www.clubbasquetsitges.com/wp-content/uploads/2024/09/2.-Info-matricula-24-25-Std.-pdf.pdf#page=1).

## Probar en este ordenador

Con Node.js 22 o superior, ejecuta `npm.cmd start` desde PowerShell y abre [el panel local](http://127.0.0.1:3000/). No requiere instalar paquetes. Si el archivo de datos no existe, el modo local incluye el ejemplo **59–71** de la primera captura, con 12 jugadores. El equipo predeterminado es Sitges y se puede cambiar mediante `TEAM_NAME`.

## Actualizar el historial

Actualiza el JSON en `DATA_FILE` y reinicia el servicio para cargarlo. En local, el archivo predeterminado es `data/partidos.json` y está excluido de Git. Puedes obtenerlo desde **Partidos → Copia JSON** con la clave de administración.

En **Resumen**, cambia de **Último partido** a **Todos los partidos** para consultar acumulados y comparar marcadores. Si ya hay datos reales, los acumulados omiten el ejemplo, que sigue disponible como partido individual. **Jugadores** reúne los registros por nombre, así que conviene mantener el mismo nombre de un partido al siguiente.

El marcador y los resultados recientes están juntos en el resumen. Las transiciones de vista, marcador y gráficos respetan la preferencia del dispositivo de reducir el movimiento.

## Analítica y exportación

- **Analítica** compara el tiro efectivo, las pérdidas, el rebote ofensivo y la frecuencia de tiros libres con los rivales. Incluye ataque, defensa y balance por 100 posesiones estimadas, evolución por partido, diferencial por cuarto, comparación local/visitante y tasas individuales por 40 minutos. Puedes filtrar por liga, pretemporada o localía. Las fórmulas y los tamaños de muestra aparecen en el panel. Las posesiones se estiman con las estadísticas de partido. [Glosario de estadísticas NBA](https://www.nba.com/stats/help/glossary?hidenav=true)
- **Partidos → CSV de partidos** y **Jugadores → CSV de jugadores** descargan el historial registrado con métricas avanzadas. La tabla individual del CSV tiene una fila por jugador y partido. **Partidos → Copia JSON** descarga el archivo completo con la clave de administración para respaldarlo o llevarlo a otro servidor.

## Compartir con el equipo

El proyecto incluye dos claves de consulta. La clave de administración habilita además la descarga de la copia JSON. Configura estas variables en un alojamiento para Node.js con HTTPS y almacenamiento persistente. El modo local escucha únicamente en el propio ordenador.

| Variable | Uso |
| --- | --- |
| `TEAM_NAME` | Nombre que verá el equipo |
| `ADMIN_CODE` | Clave de consulta y copia JSON de al menos 16 caracteres |
| `TEAM_CODE` | Clave de consulta de al menos 16 caracteres y distinta de la anterior |
| `HOST` | Usa `0.0.0.0` si el alojamiento lo requiere |
| `PORT` | Puerto, con `3000` por defecto |
| `DATA_FILE` | Ruta del archivo JSON en un volumen persistente para una instancia del servidor |
| `INCLUDE_EXAMPLE` | Usa `1` para incluir el ejemplo al iniciar una base nueva con acceso por clave |

1. Sube el código al servidor. El proyecto arranca con `npm start` y no necesita compilar el frontend. Si configuras las variables en un archivo `.env` local, puedes iniciar con `node --env-file=.env server.js`. Usa una versión LTS de Node.js compatible. [Versiones de Node.js](https://nodejs.org/en/about/previous-releases)
2. Coloca el JSON descargado en la ruta indicada por `DATA_FILE` antes de iniciar el servicio. Usa una carpeta persistente y da al proceso de Node permiso de lectura sobre el archivo.
3. Configura HTTPS. En un VPS puedes dejar Node en `127.0.0.1` detrás de un proxy inverso. En un alojamiento gestionado como Render, configura un servicio web de Node con `HOST=0.0.0.0`, el `PORT` que entregue la plataforma y un disco persistente para el JSON. Se necesita un alojamiento que ejecute Node.js. [Servicio web de Render](https://render.com/docs/web-services) · [Discos persistentes](https://render.com/docs/disks)

El ZIP de código se puede desplegar sin el historial. Para llevar también los partidos, usa la copia JSON por separado.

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
