import { statKeys } from './stats.js';
import { fourFactors, playerMetrics, ratings, trueShooting } from './analytics.js';
const exportMetadata = ['Fecha de juego', 'Fecha del informe', 'Rival', 'Tipo', 'Jornada', 'Localía'];
const csvMetadata = (match) => [match.date, match.reportDate, match.opponent, match.phase, match.round,
  match.venue === 'home' ? 'Local' : match.venue === 'away' ? 'Visitante' : ''];

function matchCsvRows(records) {
  return [[...exportMetadata, 'Puntos a favor', 'Puntos en contra', 'Posesiones estimadas', 'ORtg', 'DRtg', 'NetRtg', 'TS%',
    ...['eFG%', 'TOV%', 'ORB%', 'FTr'].flatMap((key) => [`${key} equipo`, `${key} rival`]), 'Enlace de origen', 'Contraste'],
  ...records.map((match) => {
    const rating = ratings([match]);
    return [...csvMetadata(match), match.teamStats.pts, match.opponentStats.pts, rating.possessionsPerGame, rating.offense, rating.defense, rating.net,
      trueShooting(match.teamStats), ...fourFactors([match]).flatMap(({ team, opponent }) => [team, opponent]), match.source, match.calendarSource];
  })];
}

function playerCsvRows(records) {
  return [[...exportMetadata, 'Dorsal', 'Jugador', 'Titular', 'Minutos', ...statKeys.slice(1), 'TS%', 'eFG%', 'PTS/40', 'REB/40', 'AST/40', 'AST/PER'],
    ...records.flatMap((match) => match.players.map(({ name, number, started, stats }) => {
      const { ts, efg, points40, rebounds40, assists40, astTov } = playerMetrics(stats);
      const minutes = stats.min == null ? null : `${Math.floor(stats.min / 60)}:${String(stats.min % 60).padStart(2, '0')}`;
      return [...csvMetadata(match), number, name, started == null ? null : started ? 'Sí' : 'No', minutes,
        ...statKeys.slice(1).map((key) => stats[key]), ts, efg, points40, rebounds40, assists40, astTov];
    }))];
}


export function downloadCsv(matches, kind) {
  const records = matches.filter(match => !match.example);
  const rows = kind === 'matches' ? matchCsvRows(records) : playerCsvRows(records);
  const cell = value => {
    if (value == null) return '';
    if (typeof value === 'number') return String(Math.round(value * 10000) / 10000).replace('.', ',');
    const text = /^[\s]*[=+@-]/.test(value) || /^[\t\r\n]/.test(value) ? "'" + value : value;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  const blob = new Blob(['\uFEFF' + rows.map(row => row.map(cell).join(';')).join('\r\n') + '\r\n'], {type:'text/csv;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = kind === 'matches' ? 'sitges-partidos.csv' : 'sitges-jugadores.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
