import { createServer } from 'node:http';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readBoxScore, readDelimited, statKeys, validateMatch } from './public/stats.js';
import { fourFactors, playerMetrics, ratings, trueShooting } from './public/analytics.js';

const root = dirname(fileURLToPath(import.meta.url));
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const adminCode = process.env.ADMIN_CODE || '';
const teamCode = process.env.TEAM_CODE || '';
const demo = !adminCode && !teamCode;
const teamName = process.env.TEAM_NAME?.trim().slice(0, 90) || 'Sitges';
const database = resolve(process.env.DATA_FILE || resolve(root, 'data/partidos.json'));
const sessionKey = randomBytes(32);
const sessionSeconds = 12 * 60 * 60;
const limits = new Map();
const exampleCSV = await readFile(resolve(root, 'data/ejemplo.csv'), 'utf8');

if (demo && !['127.0.0.1', '::1', 'localhost'].includes(host)) {
  throw new Error('Configura ADMIN_CODE y TEAM_CODE para abrir el servidor fuera de localhost.');
}
if (!demo && (adminCode.length < 16 || teamCode.length < 16 || adminCode === teamCode)) {
  throw new Error('Configura dos claves distintas de al menos 16 caracteres en ADMIN_CODE y TEAM_CODE.');
}

const example = {
  ...validateMatch({ ...readBoxScore(readDelimited(exampleCSV)), opponent: 'Equipo rival',
    source: 'https://www.basquetcatala.cat/estadistica/partit/d1de98ce-e566-4a1c-9db2-5e5c91a7dd15' }),
  id: 'ejemplo', example: true, addedAt: '2026-01-01T00:00:00.000Z',
};

let matches;
try {
  matches = JSON.parse(await readFile(database, 'utf8'));
  if (!Array.isArray(matches)) throw new Error('El archivo de partidos debe contener una lista.');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  matches = demo || process.env.INCLUDE_EXAMPLE === '1' ? [example] : [];
}

const staticFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/stats.js', ['stats.js', 'text/javascript; charset=utf-8']],
  ['/analytics.js', ['analytics.js', 'text/javascript; charset=utf-8']],
  ['/analytics-view.js', ['analytics-view.js', 'text/javascript; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/grain.svg', ['grain.svg', 'image/svg+xml']],
  ['/anton.woff2', ['anton.woff2', 'font/woff2']],
  ['/cancha.png', ['cancha.png', 'image/png']],
  ['/basquet-sitges.jpg', ['basquet-sitges.jpg', 'image/jpeg']],
]);

function send(response, status, content, type = 'application/json; charset=utf-8', headers = {}) {
  response.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    ...headers,
  });
  response.end(type.startsWith('application/json') ? JSON.stringify(content) : content);
}

function sendCsv(response, filename, rows) {
  const cell = (value) => {
    if (value == null) return '';
    if (typeof value === 'number') return String(Math.round(value * 10000) / 10000).replace('.', ',');
    const text = /^[\s]*[=+@-]/.test(value) || /^[\t\r\n]/.test(value) ? `'${value}` : value;
    return `"${text.replaceAll('"', '""')}"`;
  };
  const csv = '\uFEFF' + rows.map((row) => row.map(cell).join(';')).join('\r\n') + '\r\n';
  return send(response, 200, csv, 'text/csv; charset=utf-8', { 'Content-Disposition': `attachment; filename="${filename}"` });
}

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

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

async function readJson(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) {
    throw httpError(415, 'Se esperaba un envío JSON.');
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > 512_000) throw httpError(413, 'El envío supera los 512 KB.');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw httpError(400, 'No se pudo leer el envío.'); }
}

function constantMatch(first, second) {
  const digest = (value) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(first), digest(second));
}

function sign(payload) {
  return createHmac('sha256', sessionKey).update(payload).digest('base64url');
}

function getRole(request) {
  if (demo) return 'admin';
  const cookie = request.headers.cookie?.match(/(?:^|;\s*)basket_session=([^;]+)/)?.[1];
  const [role, expires, signature] = cookie?.split('.') ?? [];
  if (['admin', 'viewer'].includes(role) && Number(expires) > Date.now() && signature && constantMatch(signature, sign(`${role}.${expires}`))) return role;
  return null;
}

function sessionCookie(value, lifetime) {
  return `basket_session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${lifetime}${demo ? '' : '; Secure'}`;
}

async function logIn(request, response) {
  const ip = request.socket.remoteAddress;
  const now = Date.now();
  for (const [address, entry] of limits) if (entry.expires <= now) limits.delete(address);
  const entry = limits.get(ip) ?? { failures: 0, expires: now + 5 * 60 * 1000 };
  if (entry.failures >= 10) throw httpError(429, 'Demasiados intentos. Prueba de nuevo en unos minutos.');
  const input = await readJson(request);
  const code = typeof input?.code === 'string' ? input.code : '';
  const role = demo || constantMatch(code, adminCode) ? 'admin' : constantMatch(code, teamCode) ? 'viewer' : null;
  if (!role) {
    entry.failures += 1;
    limits.set(ip, entry);
    throw httpError(401, 'La clave de acceso no es correcta.');
  }
  limits.delete(ip);
  const payload = `${role}.${now + sessionSeconds * 1000}`;
  send(response, 200, { role }, undefined, { 'Set-Cookie': sessionCookie(`${payload}.${sign(payload)}`, sessionSeconds) });
}

const server = createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (request.method === 'GET' && staticFiles.has(pathname)) {
      const [file, type] = staticFiles.get(pathname);
      return send(response, 200, await readFile(resolve(root, 'public', file)), type);
    }
    if (request.method === 'POST' && request.headers['sec-fetch-site'] === 'cross-site') {
      throw httpError(403, 'Abre la aplicación para realizar esta acción.');
    }
    if (pathname === '/api/login' && request.method === 'POST') return await logIn(request, response);
    if (pathname === '/api/logout' && request.method === 'POST') {
      return send(response, 200, {}, undefined, { 'Set-Cookie': sessionCookie('', 0) });
    }
    const role = getRole(request);
    if (pathname === '/api/state' && request.method === 'GET') {
      return send(response, 200, { role, teamName, demo, matches: role ? matches : [] });
    }
    if (pathname === '/api/backup.json' && request.method === 'GET') {
      if (role !== 'admin') throw httpError(403, 'Necesitas la clave de administración para descargar la copia de seguridad.');
      return send(response, 200, matches, undefined, { 'Content-Disposition': 'attachment; filename="partidos.json"' });
    }
    if ((pathname === '/api/partidos.csv' || pathname === '/api/jugadores.csv') && request.method === 'GET') {
      if (!role) throw httpError(403, 'Inicia sesión para descargar las estadísticas.');
      const records = matches.filter(({ example }) => !example);
      return pathname === '/api/partidos.csv' ? sendCsv(response, 'sitges-partidos.csv', matchCsvRows(records)) :
        sendCsv(response, 'sitges-jugadores.csv', playerCsvRows(records));
    }
    return send(response, 404, { error: 'Ruta no encontrada.' });
  } catch (error) {
    if (!error.status) console.error(error);
    return send(response, error.status ?? 500, { error: error.status ? error.message : 'El servidor no pudo completar la operación.' });
  }
});

server.listen(port, host, () => console.log(`Estadísticas disponible en http://${host}:${server.address().port}`));
