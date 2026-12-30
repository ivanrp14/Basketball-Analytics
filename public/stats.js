export const statKeys = ['min', 'pts', 'fgm', 'fga', 'fgPct', 'threeM', 'threeA', 'threePct',
  'twoM', 'twoA', 'twoPct', 'ftm', 'fta', 'ftPct', 'oreb', 'dreb', 'reb', 'ast', 'tov', 'stl', 'def', 'blk', 'sr', 'pf',
  'pfd', 'pir', 'eff', 'plus'];

const aliases = {
  number: ['n', 'no', 'num', 'nº', 'n°', '#', 'dorsal'], name: ['jugador', 'jugadora', 'player', 'nom', 'nombre'],
  min: ['min', 'minuts', 'minutos', 'mp'], pts: ['pts', 'puntos', 'punts', 'p'],
  fgm: ['fgm', 'tcm'], fga: ['fga', 'tci', 'tca'], fgPct: ['fg%', 'tc%'],
  threeM: ['3pm', 't3m', '3m'], threeA: ['3pa', 't3i', 't3a', '3a'], threePct: ['3p%', 't3%', '3%'],
  twoM: ['2pm', 't2m', '2m'], twoA: ['2pa', 't2i', 't2a', '2a'], twoPct: ['2p%', 't2%', '2%'],
  ftm: ['ftm', 'tlm'], fta: ['fta', 'tli', 'tla'], ftPct: ['ft%', 'tl%'],
  oreb: ['oreb', 'ro'], dreb: ['dreb', 'rd'], reb: ['reb', 'trb', 'rt', 'rebotes'], ast: ['ast', 'as', 'asistencias'],
  tov: ['tov', 'to', 'per', 'perdidas'], stl: ['stl', 'rec', 'rob'], def: ['def'], blk: ['blk', 'tap', 'tapones'],
  sr: ['sr'], pf: ['pf', 'fc', 'fp'], pfd: ['pfd', 'fr'], pir: ['pir', 'val', 'valoracion'], eff: ['eff'], plus: ['+/-', '+-', '±'],
};

const shooting = [['twoM', 'twoA', 'twoPct'], ['threeM', 'threeA', 'threePct'], ['ftm', 'fta', 'ftPct'], ['fgm', 'fga', 'fgPct']];
const percentageKeys = new Set(shooting.map(([, , rate]) => rate));
const signedKeys = new Set(['pir', 'eff', 'plus']);
const normalize = (value) => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();
const headers = new Map(Object.entries(aliases).flatMap(([key, names]) => names.map((name) => [normalize(name), key])));
const totals = /^(total(?:es|s)?(?:\s.*)?|equip|equipo|team)$/;
const missing = /^(?:[-–—]+|n\/a|dnp|)$/i;
const starterMarker = /^[*•]\s*/u;

export function readDelimited(input) {
  const text = input.replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/).find((line) => /jugador|player|nombre|\bnom\b/i.test(line) && /\bpts\b|\bpuntos\b|\bpunts\b/i.test(line)) ?? text.split('\n')[0];
  const delimiter = ['\t', ';', ','].reduce((best, candidate) =>
    firstLine.split(candidate).length > firstLine.split(best).length ? candidate : best, '\t');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"' && quoted && text[index + 1] === '"') {
      field += '"';
      index += 1;
    } else if (character === '"' && (quoted || field === '')) {
      quoted = !quoted;
    } else if (!quoted && character === delimiter) {
      row.push(field);
      field = '';
    } else if (!quoted && /[\r\n]/.test(character)) {
      rows.push([...row, field]);
      row = [];
      field = '';
      if (character === '\r' && text[index + 1] === '\n') index += 1;
    } else {
      field += character;
    }
  }
  if (quoted) throw new Error('Hay una celda con comillas sin cerrar.');
  return [...rows, [...row, field]];
}

export function readBoxScore(rows) {
  const isHeader = (columns) => columns.includes('name') && columns.includes('pts');
  let columns = [];
  const players = [];
  const summaries = [];
  for (const [index, rawRow] of rows.entries()) {
    const row = rawRow.map((cell) => String(cell ?? '').trim());
    const possibleHeader = row.map((cell) => headers.get(normalize(cell)));
    if (isHeader(possibleHeader)) {
      columns = possibleHeader;
      continue;
    }
    if (!columns.length) continue;
    const name = row[columns.indexOf('name')];
    if (!name || missing.test(name)) continue;
    const number = row[columns.indexOf('number')] ?? '';
    const values = Object.fromEntries(columns.flatMap((column, cell) =>
      statKeys.includes(column) ? [[column, row[cell]]] : []));
    const isTotal = totals.test(normalize(name));
    if (!isTotal && Object.values(values).every((value) => missing.test(value ?? ''))) continue;
    const stats = cleanStats(values, `fila ${index + 1} (${name})`);
    if (isTotal && stats.pts !== null) summaries.push({ index, stats });
    else if (!isTotal) players.push({ index, name: name.replace(starterMarker, ''), started: starterMarker.test(name), number: missing.test(number) ? '' : number, stats });
  }
  if (!columns.length) throw new Error('La tabla debe incluir las columnas Jugador y PTS.');
  if (!players.length) throw new Error('No se han encontrado filas de jugadores con estadísticas.');
  const first = players[0].index;
  const last = players.at(-1).index;
  if (summaries.length > 2 || summaries.some(({ index }) => index > first && index < last)) {
    throw new Error('La tabla contiene más de un bloque de jugadores. Copia solo el de tu equipo y las filas de totales.');
  }

  const playerTotals = sumStats(players.map(({ stats }) => stats));
  const totalsByFit = [...summaries].sort((a, b) => {
    const difference = (summary) => Math.abs((playerTotals.pts ?? summary.stats.pts) - summary.stats.pts);
    return difference(a) - difference(b) || b.index - a.index;
  });
  // A single total that does not match the players may be the opposing team.
  const teamSummary = totalsByFit.length === 2 || totalsByFit[0]?.stats.pts === playerTotals.pts ? totalsByFit[0] : null;
  const totalsWithFallback = Object.fromEntries(statKeys.map((key) => [key, teamSummary?.stats[key] ?? playerTotals[key]]));
  return {
    players: players.map(({ name, number, started, stats }) => ({ name, number, started: started || null, stats })),
    teamStats: cleanStats(totalsWithFallback, 'total del equipo', false),
    opponentStats: (totalsByFit.find((summary) => summary !== teamSummary))?.stats ?? null,
  };
}

function parseValue(value, key, label, fromTable) {
  if (value === null || value === undefined || missing.test(String(value).trim())) return null;
  const raw = String(value).trim().replace('−', '-');
  if (key === 'min' && /^\d{1,4}:[0-5]\d$/.test(raw)) {
    const [minutes, seconds] = raw.split(':').map(Number);
    return minutes * 60 + seconds;
  }
  const numberText = percentageKeys.has(key) ? raw.replace('%', '').replace(',', '.') : raw.replace(',', '.');
  const valueNumber = /^[-+]?\d+(?:\.\d+)?$/.test(numberText) ? Number(numberText) : NaN;
  const maximum = percentageKeys.has(key) ? 100 : 1000000;
  const allowsDecimal = percentageKeys.has(key) || (key === 'min' && fromTable);
  if (!Number.isFinite(valueNumber) || Math.abs(valueNumber) > maximum || (!allowsDecimal && !Number.isInteger(valueNumber)) || (valueNumber < 0 && !signedKeys.has(key))) {
    throw new Error(`Valor de ${key} no válido en ${label}.`);
  }
  return key === 'min' && fromTable ? Math.round(valueNumber * 60) : valueNumber;
}

function completeStats(stats) {
  for (const [total, first, second] of [['reb', 'oreb', 'dreb'], ['fgm', 'twoM', 'threeM'], ['fga', 'twoA', 'threeA']]) {
    if (stats[total] === null && stats[first] !== null && stats[second] !== null) stats[total] = stats[first] + stats[second];
  }
  if (stats.pts === null && [stats.twoM, stats.threeM, stats.ftm].every((value) => value !== null)) {
    stats.pts = 2 * stats.twoM + 3 * stats.threeM + stats.ftm;
  }
  for (const [made, attempts, rate] of shooting) {
    if (stats[made] !== null && stats[attempts] !== null) stats[rate] = ratio(stats[made], stats[attempts]);
  }
  return stats;
}

function cleanStats(values, label, fromTable = true) {
  const stats = completeStats(Object.fromEntries(statKeys.map((key) => [key, parseValue(values?.[key], key, label, fromTable)])));
  for (const [made, attempts] of shooting) {
    if (stats[made] !== null && stats[attempts] !== null && stats[made] > stats[attempts]) {
      throw new Error(`Hay más tiros anotados que intentados en ${label}.`);
    }
  }
  return stats;
}

export function validateMatch(body) {
  const label = (value, limit) => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, limit) : '';
  const opponent = label(body?.opponent, 90);
  const date = label(body?.date, 20);
  const reportDate = label(body?.reportDate, 20);
  const phase = ['liga', 'pretemporada'].includes(body?.phase) ? body.phase : '';
  const venue = ['home', 'away'].includes(body?.venue) ? body.venue : '';
  const round = body?.round ?? null;
  const source = label(body?.source, 400);
  const calendarSource = label(body?.calendarSource, 400);
  if (!opponent) throw new Error('Indica el nombre del rival.');
  for (const [value, field] of [[date, 'del partido'], [reportDate, 'del informe']]) {
    if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) {
      throw new Error(`La fecha ${field} no es válida.`);
    }
  }
  if ([source, calendarSource].some((url) => url && !/^https?:\/\/[^\s]+$/i.test(url))) throw new Error('Usa un enlace http o https.');
  if (round !== null && (!Number.isInteger(round) || round < 1 || round > 150)) throw new Error('La jornada debe ser un número entre 1 y 150.');
  if (!Array.isArray(body.players) || body.players.length < 1 || body.players.length > 50) throw new Error('Incluye entre 1 y 50 jugadores.');
  const players = body.players.map((player) => {
    const name = label(player?.name, 90);
    if (!name) throw new Error('Cada jugador debe tener nombre.');
    const started = typeof player.started === 'boolean' ? player.started : null;
    return { name, number: label(player.number, 10), started, stats: cleanStats(player.stats, name, false) };
  });
  if (new Set(players.map(({ name }) => normalize(name))).size !== players.length) {
    throw new Error('Hay nombres repetidos en la tabla. Usa nombres distintos para identificar a los jugadores.');
  }
  const teamStats = cleanStats(body.teamStats, 'total del equipo', false);
  const opponentStats = cleanStats(body.opponentStats, 'total del rival', false);
  if (teamStats.pts === null || opponentStats.pts === null) throw new Error('Faltan puntos del marcador.');
  const periods = body.periods ?? [];
  if (!Array.isArray(periods) || (periods.length && (periods.length < 4 || periods.length > 12)) ||
    periods.some((score) => !score || ![score.team, score.opponent].every((points) => Number.isInteger(points) && points >= 0))) {
    throw new Error('Introduce un parcial válido para cada equipo y cuarto, incluidas las prórrogas.');
  }
  if (periods.length && (periods.reduce((sum, score) => sum + score.team, 0) !== teamStats.pts ||
    periods.reduce((sum, score) => sum + score.opponent, 0) !== opponentStats.pts)) {
    throw new Error('Los parciales deben sumar el marcador final.');
  }
  return { opponent, date, reportDate, phase, venue, round, source, calendarSource, players, teamStats, opponentStats, periods };
}

export function ratio(numerator, denominator) {
  return numerator == null || !denominator ? null : 100 * numerator / denominator;
}

export function effectiveFG({ fgm, threeM, fga }) {
  return fgm == null || threeM == null ? null : ratio(fgm + 0.5 * threeM, fga);
}

export function sumStats(lines) {
  const stats = Object.fromEntries(statKeys.map((key) => {
    const known = lines.length && lines.every((line) => line[key] != null);
    return [key, known && !percentageKeys.has(key) ? lines.reduce((sum, line) => sum + line[key], 0) : null];
  }));
  return completeStats(stats);
}

export function playerTotals(matches) {
  const players = new Map();
  for (const match of matches) {
    for (const player of match.players) {
      const key = normalize(player.name);
      if (!players.has(key)) players.set(key, { name: player.name, number: player.number, games: [] });
      players.get(key).games.push({ match, stats: player.stats, number: player.number, started: player.started });
    }
  }
  return [...players.values()].map(player => {
    const { games } = player;
    // En un acumulado, usar el último dorsal de liga conocido dentro de la muestra.
    const dated = games.filter(g => g.match.date && g.number != null);
    const latest = dated.sort((a,b) => b.match.date.localeCompare(a.match.date));
    const shirt = latest.find(g => g.match.phase === 'liga') ?? latest[0] ?? games[0];
    return { ...player, number: shirt.number, stats: games.length === 1 ? games[0].stats : sumStats(games.map(g => g.stats)) };
  });
}
