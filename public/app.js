import { effectiveFG, playerTotals, ratio, statKeys, sumStats } from './stats.js';
import { labelStats, installTips, glossary } from './glossary.js';
import { leadChart, dashboard, quarterDetail } from './analytics-view.js';
import { ratings } from './analytics.js';
import { downloadCsv } from './exports.js';

installTips();
const app = document.querySelector('#app');
const modal = document.querySelector('#modal');
const toast = document.querySelector('#toast');
const appName = 'Estadísticas';
const clubLogo = '<img class="brand-icon" src="/basquet-sitges.jpg" width="247" height="220" alt="Bàsquet Sitges">';
const icons = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 5h2m4 0h2"/>',
  users: '<circle cx="9" cy="7" r="3"/><path d="M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2m1-16a3 3 0 0 1 0 6m5 10v-2a5 5 0 0 0-4-4.9"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  trend: '<path d="m3 17 6-6 4 4 7-8m-6 0h6v6"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  assist: '<path d="M5 19 19 5m-8 0h8v8M5 7v4m-2-2h4m10 6v4m-2-2h4"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  pulse: '<path d="M3 12h4l3-6 4 12 3-6h4"/>',
  sort: '<path d="m8 9 4-4 4 4m-8 6 4 4 4-4"/>',
  up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  logout: '<path d="M10 17l5-5-5-5m5 5H3m9-8h8v16h-8"/>',
  link: '<path d="M13 5h6v6m0-6-9 9m7-1v6H5V7h6"/>',
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const numberFormat = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const number = (value) => value == null ? '—' : numberFormat.format(value);
const percent = (value) => value == null ? '—' : `${number(value)} %`;
const signed = (value) => `${value > 0 ? '+' : ''}${number(value).replace('-', '−')}`;
const minutes = (value) => value == null ? '—' : `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
const fixtureDate = (match) => {
  if (match.date) return dateFormat.format(new Date(match.date));
  if (match.reportDate) return `Informe del ${dateFormat.format(new Date(match.reportDate))}`;
  return match.example ? 'Partido de ejemplo' : 'Fecha sin indicar';
};
const fixtureLabel = (match) => [fixtureDate(match), match.round ? `Jornada ${match.round}` : '',
  match.phase === 'pretemporada' ? 'Pretemporada' : '', match.venue === 'home' ? 'Local' : match.venue === 'away' ? 'Visitante' : ''].filter(Boolean).join(' · ');
const initials = (name) => name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase();
const searchable = (value) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es');
const labels = { min: 'MIN', pts: 'PTS', fgm: 'FGM', fga: 'FGA', fgPct: 'TC%', threeM: '3PM', threeA: '3PA', threePct: '3P%', twoM: '2PM', twoA: '2PA', twoPct: '2P%', ftm: 'TLM', fta: 'TLA', ftPct: 'TL%', oreb: 'RO', dreb: 'RD', reb: 'REB', ast: 'AST', tov: 'PER', stl: 'ROB', def: 'DEF', blk: 'TAP', sr: 'SR', pf: 'FC', pfd: 'FR', pir: 'VAL', eff: 'EFF', plus: '+/−', games: 'PJ' };
const descriptions = { min: 'Minutos', pts: 'Puntos', reb: 'Rebotes', ast: 'Asistencias', stl: 'Robos', tov: 'Pérdidas', pir: 'Valoración', plus: 'Más/menos', fgPct: 'Porcentaje en tiros de campo', threePct: 'Porcentaje en triples', twoPct: 'Porcentaje en tiros de dos', ftPct: 'Porcentaje en tiros libres', games: 'Partidos jugados' };

let state;
let summaryScope = 'latest';
let playerScope = 'all';
let boxMode = 'total';
let analyticsScope = {tab:'general'};
let analyticsTrend = 'rating';
let analyticsSort = 'points40:desc';
let tableSort = 'pts';
let sortDirection = -1;
let showAllStats = false;
let playerQuery = '';
let toastTimeout;
let displayedPlayers = [];
let lastViewKey = '';
let chartObserver;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => { toast.hidden = true; }, 3500);
}

function allMatches() {
  return [...state.matches].sort((a, b) => Number(Boolean(a.example)) - Number(Boolean(b.example)) ||
    (b.date || b.reportDate || '').localeCompare(a.date || a.reportDate || '') || b.addedAt.localeCompare(a.addedAt));
}

function scopeMatches(scope) {
  const matches = allMatches();
  if (scope === 'latest') return matches.slice(0, 1);
  if (scope === 'all') return matches.some(({ example }) => !example) ? matches.filter(({ example }) => !example) : matches;
  return matches.filter(({ id }) => id === scope);
}

function scopeControl(scope, context) {
  if (!state.matches.length) return '';
  const option = (value, label) => `<option value="${escape(value)}" ${scope === value ? 'selected' : ''}>${escape(label)}</option>`;
  return `<select class="select" aria-label="Partidos incluidos" data-scope="${context}">${option('latest', 'Último partido')}${option('all', 'Todos los partidos')}${allMatches().map((match) => option(match.id, `${match.opponent} · ${fixtureLabel(match)}`)).join('')}</select>`;
}

function result(match) {
  const differential = match.teamStats.pts - match.opponentStats.pts;
  return differential > 0 ? ['win', 'Victoria'] : differential < 0 ? ['loss', 'Derrota'] : ['draw', 'Empate'];
}

function scoreboard(match, link = true) {
  const [className, label] = result(match);
  return `<section class="hero" aria-label="Marcador del partido">
    <div class="hero-body">
      <div class="hero-label"><b class="${className}">${label}</b> · ${escape(fixtureLabel(match))}</div>
      <div class="score"><span>${escape(state.teamName)}</span><strong class="score-number">${match.teamStats.pts}<i>:</i>${match.opponentStats.pts}</strong><small>${escape(match.opponent)}</small></div>
      <div class="hero-stats"><span><b>${number(match.teamStats.reb)}</b> REB</span><span><b>${number(match.teamStats.ast)}</b> AST</span><span><b>${percent(effectiveFG(match.teamStats))}</b> eFG</span><span><b>${signed(match.teamStats.pts-match.opponentStats.pts)}</b> DIF.</span></div>
    </div>
    ${link ? `<a class="button hero-link" href="#partidos/${escape(match.id)}">Ver ficha ${icon('arrow')}</a>` : ''}
  </section>`;
}

function resultsPanel(featured) {
  const recent = allMatches().filter(({ id, example }) => id !== featured.id && !example).slice(0, 3);
  const entries = recent.length ? recent : [featured];
  return `<section class="panel results-panel"><div class="panel-head"><h2>Resultados recientes</h2><a class="results-all" href="#partidos">Todos ${icon('arrow')}</a></div>
    <ul class="result-list">${entries.map((match) => {
      const [className, label] = result(match);
      return `<li><a href="#partidos/${escape(match.id)}"><span class="result-mark ${className}" title="${label}"><span aria-hidden="true">${label[0]}</span><span class="sr-only">${label}</span></span><span class="result-opponent"><strong>${escape(match.opponent)}</strong><small>${escape(fixtureDate(match))}</small></span><strong class="result-score">${match.teamStats.pts}<span>–</span>${match.opponentStats.pts}</strong></a></li>`;
    }).join('')}</ul></section>`;
}

function periodScores(match) {
  if (!match.periods?.length) return '';
  return `<section class="panel recent-scores"><div class="panel-head"><h2>Parciales por cuarto</h2></div><div class="table-wrap" role="region" aria-label="Parciales por cuarto" tabindex="0"><table><thead><tr><th scope="col">Equipo</th>${match.periods.map((_, index) => `<th scope="col">${index < 4 ? `C${index + 1}` : `PR${index - 3}`}</th>`).join('')}<th scope="col">Total</th></tr></thead><tbody>${[['team', state.teamName, match.teamStats.pts], ['opponent', match.opponent, match.opponentStats.pts]].map(([side, name, total]) => `<tr><th scope="row">${escape(name)}</th>${match.periods.map((quarter) => `<td>${quarter[side]}</td>`).join('')}<td class="points-cell">${total}</td></tr>`).join('')}</tbody></table></div></section>`;
}

function emptyPanel() {
  return '<section class="panel empty"><h2>Aún no hay partidos</h2><p>Las estadísticas aparecerán cuando se añada el primer partido.</p></section>';
}

function metricCards(matches) {
  const team = sumStats(matches.map(({ teamStats }) => teamStats));
  const opposition = sumStats(matches.map(({ opponentStats }) => opponentStats));
  const singular = matches.length === 1;
  const balance = matches.filter((match) => result(match)[0] === 'win').length;
  const caption = singular ? `${escape(state.teamName)} vs. ${escape(matches[0].opponent)}` : `${balance} victorias en ${matches.length} partidos · Totales`;
  const rows = [
    ...(singular ? [] : [['Puntos', team.pts, opposition.pts]]),
    ['Rebotes', team.reb, opposition.reb], ['Asistencias', team.ast, opposition.ast],
    ['eFG%', effectiveFG(team), effectiveFG(opposition)]
  ];
  return `<section class="panel compare"><div class="panel-head"><div><h2>Comparativa${singular ? ' del partido' : ''}</h2><p>${caption}</p></div></div>
    <div class="comparison-list">${rows.map(([name, ours, theirs]) => {
      const format = name === 'eFG%' ? percent : number;
      const share = ours == null || theirs == null ? 0 : ratio(ours, ours + theirs);
      return `<div><span>${name}</span><b>${format(ours)}</b><div class="meter"><span style="width:${share ?? 0}%"></span></div><b>${format(theirs)}</b></div>`;
    }).join('')}</div></section>`;
}

function analyses(matches, players) {
  const team = sumStats(matches.map(({ teamStats }) => teamStats));
  const shots = [['Tiros de 2', 'twoM', 'twoA'], ['Triples', 'threeM', 'threeA'], ['Tiros libres', 'ftm', 'fta']];
  const leaders = [['Puntos', 'pts'], ['Rebotes', 'reb'], ['Asistencias', 'ast']].flatMap(([label, key]) => {
    const highest = [...players].filter(({ stats }) => stats[key] != null).sort((a, b) => b.stats[key] - a.stats[key])[0];
    if (!highest) return [];
    const ties = players.filter(({ stats }) => stats[key] === highest.stats[key]).length;
    return [{ label, player: highest, value: highest.stats[key], ties }];
  });
  return `<div class="analyses breakdown">${metricCards(matches)}<section class="panel"><div class="panel-head"><div><h2>Eficacia de tiro</h2><p>Aciertos e intentos por tipo de lanzamiento</p></div></div>
    <div class="shot-grid">${shots.map(([label, made, attempts]) => {
      const rate = ratio(team[made], team[attempts]);
      return `<div><div class="shot-heading"><span>${label}</span><span><small>${number(team[made])}/${number(team[attempts])}</small><strong>${percent(rate)}</strong></span></div><div class="meter" aria-hidden="true"><span style="width:${rate ?? 0}%"></span></div></div>`;
    }).join('')}</div><div class="shots-legend">Acierto de ${escape(state.teamName)}</div></section>
    <section class="panel"><div class="panel-head"><div><h2>Líderes del equipo</h2><p>Máximos registros en la selección</p></div></div>
    ${leaders.length ? `<ul class="leader-list">${leaders.map(({ label, player, value, ties }) => `<li><button type="button" class="leader-button" data-player="${players.indexOf(player)}"><span class="jersey">${escape(player.number || initials(player.name))}</span><span><span class="player-name">${escape(player.name)}</span><span class="leader-category">${label}${ties > 1 ? ` · empatado con ${ties - 1}` : ''}</span></span><strong class="leader-value">${number(value)} ${{Puntos:"PTS",Rebotes:"REB",Asistencias:"AST"}[label]}</strong></button></li>`).join('')}</ul>` : '<p class="empty">Sin estadísticas individuales para comparar.</p>'}</section></div>`;
}

function recentScores(matches) {
  if (matches.length < 2) return '';
  const recent = matches.slice(0, 6);
  const maximum = Math.max(1, ...recent.flatMap((match) => [match.teamStats.pts, match.opponentStats.pts]));
  return `<section class="panel recent-scores"><div class="panel-head"><div><h2>Marcadores recientes</h2><p>${recent.length} partidos · ${escape(state.teamName)} y sus rivales</p></div></div><ul class="recent-list">${recent.map((match) => `<li><a href="#partidos/${escape(match.id)}"><strong>${escape(match.opponent)}</strong><small>${escape(fixtureDate(match))}</small></a><div class="recent-bars">${[match.teamStats.pts, match.opponentStats.pts].map((points, index) => `<div class="recent-bar" aria-label="${escape(index === 0 ? state.teamName : match.opponent)}: ${points} puntos"><div class="meter" aria-hidden="true"><span style="width:${100 * points / maximum}%"></span></div><strong>${points}</strong></div>`).join('')}</div></li>`).join('')}</ul></section>`;
}

function playerRows() {
  const activeColumns = showAllStats ? ['games', ...statKeys] : ['min', 'pts', 'reb', 'ast', 'stl', 'tov', 'pir', 'plus'];
  const sortKey = ['name', ...activeColumns].includes(tableSort) ? tableSort : 'pts';
  const sortValue = (player, key) => {
    if (key === 'games') return player.games.length;
    const value = player.stats[key];
    if (value == null || key.endsWith('Pct')) return value;
    if (boxMode === 'game') return value / player.games.length;
    if (boxMode === 'poss') {
      if (key === 'min') return null;
      let possessions = 0;
      for (const game of player.games) {
        const totalMinutes = game.match.players.reduce((sum, p) => sum + (p.stats.min || 0), 0);
        const estimate = ratings([game.match]);
        if (!estimate.games || !totalMinutes || game.stats.min == null) return null;
        possessions += estimate.possessionsPerGame * 5 * game.stats.min / totalMinutes;
      }
      return possessions ? 100 * value / possessions : null;
    }
    return value;
  };
  const query = searchable(playerQuery.trim());
  const visible = displayedPlayers.filter((player) => !query || searchable(player.name).includes(query) || String(player.number) === query.replace(/^#/, ''));
  const sorted = visible.sort((a, b) => {
    if (sortKey === 'name') return sortDirection * a.name.localeCompare(b.name, 'es');
    const first = sortValue(a, sortKey);
    const second = sortValue(b, sortKey);
    if (first == null || second == null) return Number(first == null) - Number(second == null);
    return sortDirection * (first - second) || a.name.localeCompare(b.name, 'es');
  });
  const header = (key, label) => `<th scope="col" aria-sort="${key === sortKey ? (sortDirection > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="table-sort" data-sort="${key}" title="${descriptions[key] ?? label}">${label}${key === sortKey ? icon(sortDirection > 0 ? 'up' : 'down') : icon('sort')}</button></th>`;
  return `<table aria-label="Estadísticas individuales"><thead><tr>${header('name', 'Jugador')}${activeColumns.map((key) => header(key, labels[key])).join('')}</tr></thead><tbody>${sorted.map((player) =>
    `<tr><td><button type="button" class="player-link" data-player="${displayedPlayers.indexOf(player)}"><small>${player.number ? '#' + escape(player.number) : '·'}</small><span class="player-name">${escape(player.name)}${player.games.length === 1 && player.games[0].started ? ' <span class="starter" aria-label="Titular" title="Titular">★</span>' : ''}</span></button></td>${activeColumns.map((key) => {
      const value = sortValue(player, key);
      const rendered = key === 'min' ? (value == null ? '—' : minutes(Math.round(value))) : key.endsWith('Pct') ? percent(value) : key === 'plus' && value != null ? signed(value) : number(value);
      return `<td${key === 'plus' && value != null ? ` class="${value > 0 ? 'plus-positive' : value < 0 ? 'plus-negative' : ''}"` : ''}>${rendered}</td>`;
    }).join('')}</tr>`).join('') || `<tr><td colspan="${activeColumns.length + 1}" class="empty">No hay jugadores que coincidan.</td></tr>`}</tbody></table>`;
}

function refreshPlayers() {
  const table = app.querySelector('.player-table');
  table.innerHTML = playerRows();
  labelStats(table);
}

function playerTable(fullView = false) {
  return `<section class="panel"><div class="panel-head"><div><h2>Box score</h2><p>${displayedPlayers.length} jugadores · ${boxMode === 'poss' ? 'Por 100 posesiones estimadas en pista' : boxMode === 'game' ? 'Promedio por partido' : 'Totales de la selección'}</p>${boxMode === 'poss' ? '<p>Estimación según minutos jugados y posesiones del equipo. Los porcentajes mantienen sus valores acumulados.</p>' : ''}</div>
    <div class="actions"><button type="button" class="button" data-action="legend">Leyenda</button><select class="select" aria-label="Formato de estadísticas" data-box-mode><option value="total" ${boxMode === 'total' ? 'selected' : ''}>Totales</option><option value="game" ${boxMode === 'game' ? 'selected' : ''}>Por partido</option><option value="poss" ${boxMode === 'poss' ? 'selected' : ''}>Por 100 posesiones</option></select>${fullView ? `<input class="input" type="search" aria-label="Buscar jugador" placeholder="Buscar jugador" id="player-search" value="${escape(playerQuery)}">` : ''}<button type="button" class="button" data-action="toggle-columns" aria-pressed="${showAllStats}">${showAllStats ? 'Ver resumen' : 'Ver todas las columnas'}</button></div></div>
    <div class="table-wrap player-table" role="region" aria-label="Tabla de jugadores" tabindex="0">${playerRows()}</div></section>`;
}

function heading(title, description, actions = '') {
  return `<div class="page-heading"><div><h1>${title}</h1>${description ? `<p>${description}</p>` : ''}</div>${actions ? `<div class="actions">${actions}</div>` : ''}</div>`;
}

function summaryPage() {
  const matches = scopeMatches(summaryScope);
  displayedPlayers = playerTotals(matches);
  if (!matches.length) return emptyPanel();
  const featured = matches[0];
  return '<h1 class="sr-only">Resumen del equipo</h1>' + scoreboard(featured) +
    analyses(matches, displayedPlayers) + playerTable() + recentScores(matches) + resultsPanel(featured);
}

function matchesPage(id) {
  const matches = allMatches();
  const match = matches.find((entry) => entry.id === id);
  if (match) {
    displayedPlayers = playerTotals([match]);
    const context = match.context;
    const matchInfo = context ? `<section class="panel"><div class="panel-head"><div><h2>Información del partido</h2>
      <p>Horario de calendario · <a href="${escape(context.scheduleSource)}">${escape(context.time)}</a></p>
      <p>${escape(context.statsSource)} · ${escape(context.note)} <a href="${escape(context.noteSource)}">Ràdio Maricel</a></p>
    </div></div></section>` : '';
    const actions = (match.source ? `<a class="button" href="${escape(match.source)}" target="_blank" rel="noopener noreferrer">${icon('link')} Ficha FCBQ</a>` : '') +
      (match.actaSource ? `<a class="button" href="${escape(match.actaSource)}" target="_blank" rel="noopener noreferrer">Acta FCBQ</a>` : '') +
      (match.boxSource ? `<a class="button" href="${escape(match.boxSource)}" target="_blank" rel="noopener noreferrer">Dorsales y parciales</a>` : '') +
      (match.calendarSource && match.calendarSource!==match.boxSource ? `<a class="button" href="${escape(match.calendarSource)}" target="_blank" rel="noopener noreferrer">${icon('link')} Contraste del calendario</a>` : '');
    return heading(`vs. ${escape(match.opponent)}`, escape(fixtureLabel(match)), '<a href="#partidos" class="button">Volver a partidos</a>' + actions) +
      scoreboard(match, false) + (match.periods?.length ? `<div class="analyses quarter-detail">${periodScores(match)}${leadChart(match)}</div>` : '') + quarterDetail(match) + analyses([match], displayedPlayers) + playerTable() + matchInfo;
  }
  const title = heading('Partidos', `${matches.length} ${matches.length === 1 ? 'partido registrado' : 'partidos registrados'}`, '<button class="button" data-action="csv-matches">CSV de partidos</button><a class="button" href="/partidos.json" download>Copia JSON</a>');
  if (!matches.length) return title + emptyPanel();
  return title + `<div class="match-list">${matches.map((entry) => {
    const [className, label] = result(entry);
    return `<a class="panel match-row" href="#partidos/${escape(entry.id)}"><span><strong>${escape(entry.opponent)}</strong><small>${escape(fixtureLabel(entry))}</small></span><span class="tag ${className}">${label}</span><span class="match-score">${entry.teamStats.pts}–${entry.opponentStats.pts} ${icon('chevron')}</span></a>`;
  }).join('')}</div>`;
}

function playersPage() {
  const matches = scopeMatches(playerScope);
  displayedPlayers = playerTotals(matches);
  const title = heading('Jugadores', 'Estadísticas individuales por partido o acumuladas', scopeControl(playerScope, 'players') + '<button class="button" data-action="csv-players">CSV de jugadores</button>');
  return title + (matches.length ? playerTable(true) : emptyPanel());
}

function renderAnalyticsPage() {
  const all = scopeMatches('all');
  analyticsScope.phase ??= all.some(m=>m.phase==='liga')?'liga':'all';
  const page = dashboard(all,analyticsScope,state.teamName,analyticsTrend,analyticsSort);
  displayedPlayers = page.players;
  return page.html;
}

function refreshLab(selector) {
  for (const range of app.querySelectorAll('[data-range]')) analyticsScope[range.dataset.range]=range.open;
  render();
  app.querySelector(selector)?.focus({preventScroll:true});
}

function animateCharts(workspace, enter) {
  chartObserver?.disconnect();
  if (!enter || reduceMotion.matches || typeof IntersectionObserver !== 'function') return;
  chartObserver = new IntersectionObserver((entries, observer) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      target.classList.add('chart-motion');
      observer.unobserve(target);
    }
  });
  for (const track of workspace.querySelectorAll('.meter, .difference-scale, .location-meter')) chartObserver.observe(track);
}

function render() {
  const [section, detail] = location.hash.slice(1).split('/');
  const page = ['partidos', 'jugadores', 'analiticas'].includes(section) ? section : 'resumen';
  if (page !== 'jugadores') playerQuery = '';
  const items = [['resumen', 'Resumen', 'grid'], ['partidos', 'Partidos', 'calendar'], ['jugadores', 'Jugadores', 'users'], ['analiticas', 'Analítica', 'trend']];
  const pages = { partidos: () => matchesPage(detail), jugadores: playersPage, analiticas: renderAnalyticsPage, resumen: summaryPage };
  const content = pages[page]();
  const viewKey = JSON.stringify([page, detail, state.matches[0]?.addedAt, summaryScope, playerScope, analyticsScope, analyticsTrend]);
  const enter = lastViewKey !== viewKey;
  lastViewKey = viewKey;
  const first = allMatches().filter(m => m.date).at(-1)?.date;
  const year = first && Number(first.slice(0,4)) - Number(first.slice(5,7) < '07');
  const season = year ? `Temporada ${year}/${String(year + 1).slice(-2)}` : '';
  app.innerHTML = `<div class="layout ${page}"><header class="mast"><div>
    <a href="#resumen" class="brand">${clubLogo}<span>${escape(state.teamName)}<small>${appName}</small></span></a>
    <nav class="tabs" aria-label="Menú principal">${items.map(([id, label]) => `<a href="#${id}" ${page === id ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    <div class="tools">${page === 'resumen' ? scopeControl(summaryScope, 'summary') : `<span>${escape(season)}</span>`}</div>
    </div></header><main class="workspace${enter ? ' view-motion' : ''}" tabindex="-1">${content}</main></div>`;
  labelStats(app);
  animateCharts(app.querySelector('.workspace'), enter);
}

function modalShell(title, body) {
  modal.innerHTML = `<div class="modal-head"><h2 id="modal-title">${title}</h2><button type="button" class="button" data-action="close" aria-label="Cerrar">${icon('close')}</button></div>${body}`;
  labelStats(modal);
  if (!modal.open) modal.showModal();
}

function showPlayer(index) {
  const player = displayedPlayers[index];
  if (!player) return;
  const cards = [['PTS', player.stats.pts], ['REB', player.stats.reb], ['AST', player.stats.ast], ['VAL', player.stats.pir]];
  modalShell((player.number != null ? '#' + escape(player.number) + ' ' : '') + escape(player.name), `<div class="modal-body">${player.games.length>1 ? '<p class="muted">Dorsal del último partido de liga en la selección, si lo hay. Cada fila conserva el dorsal de ese día.</p>' : ''}<div class="player-summary">${cards.map(([label, value]) => `<div><strong>${number(value)}</strong><span>${label}</span></div>`).join('')}</div><div class="table-wrap" tabindex="0" role="region" aria-label="Partidos del jugador"><table><thead><tr><th scope="col">Partido</th><th scope="col">Dorsal</th><th scope="col">MIN</th><th scope="col">PTS</th><th scope="col">REB</th><th scope="col">AST</th></tr></thead><tbody>${player.games.map(({ match, stats, number: jersey }) => `<tr><td><a href="#partidos/${escape(match.id)}" data-action="close">${escape(match.opponent)}</a><br><small class="muted">${escape(fixtureDate(match))}</small></td><td>#${escape(jersey)}</td><td>${minutes(stats.min)}</td><td>${number(stats.pts)}</td><td>${number(stats.reb)}</td><td>${number(stats.ast)}</td></tr>`).join('')}</tbody></table></div></div>`);
}

document.addEventListener('click', async (event) => {
  const lab = event.target.closest('[data-lab]')?.dataset.lab;
  if (lab) {
    if (lab==='reset') {
      analyticsScope={tab:analyticsScope.tab};
      analyticsTrend='rating';
      render();
    } else {
      analyticsScope.tab=lab;
      refreshLab('[data-lab="'+lab+'"]');
    }
    return;
  }
  const control = event.target.closest('[data-action], [data-player], [data-sort], [data-advanced-sort]');
  if (!control) return;
  if (control.dataset.player !== undefined) return showPlayer(Number(control.dataset.player));
  if (control.dataset.advancedSort) {
    const key = control.dataset.advancedSort;
    analyticsSort = `${key}:${analyticsSort === `${key}:desc` || (key === 'name' && !analyticsSort.startsWith('name:')) ? 'asc' : 'desc'}`;
    render();
    app.querySelector(`[data-advanced-sort="${key}"]`)?.focus();
    return;
  }
  if (control.dataset.sort) {
    const key = control.dataset.sort;
    sortDirection = tableSort === key ? -sortDirection : key === 'name' ? 1 : -1;
    tableSort = key;
    refreshPlayers();
    app.querySelector(`[data-sort="${key}"]`)?.focus();
    return;
  }
  switch (control.dataset.action) {
    case 'csv-matches': downloadCsv(state.matches, 'matches'); break;
    case 'csv-players': downloadCsv(state.matches, 'players'); break;
    case 'legend': modalShell('Leyenda de estadísticas', glossary()); break;
    case 'close': modal.close(); break;
    case 'toggle-columns': {
      showAllStats = !showAllStats;
      refreshPlayers();
      control.setAttribute('aria-pressed', showAllStats);
      control.textContent = showAllStats ? 'Ver resumen' : 'Ver todas las columnas';
      break;
    }
  }
});

app.addEventListener('change', (event) => {
  if (event.target.hasAttribute('data-box-mode')) { boxMode = event.target.value; render(); app.querySelector('[data-box-mode]')?.focus(); return; }
  const filter = event.target.dataset.filter;
  if (filter) {
    analyticsScope[filter]=event.target.validity.valid?event.target.value:'';
    refreshLab('[data-filter="'+filter+'"]');
    return;
  }
  const advanced = event.target.dataset.advanced;
  if (advanced) {
    analyticsTrend = event.target.value;
    render();
    app.querySelector(`[data-advanced="${advanced}"]`)?.focus();
    return;
  }
  if (!event.target.dataset.scope) return;
  const scope = event.target.dataset.scope;
  if (scope === 'summary') summaryScope = event.target.value;
  else playerScope = event.target.value;
  render();
  app.querySelector(`[data-scope="${scope}"]`)?.focus();
});

app.addEventListener('input', (event) => {
  const chart = event.target.closest('.flow-chart');
  if (chart && event.target.type==='range') {
    const slider=event.target;
    const step=JSON.parse(chart.dataset.steps)[slider.valueAsNumber];
    chart.querySelector('.flow-readout strong').textContent=step.score;
    chart.querySelector('.flow-readout span').textContent=step.label;
    chart.style.setProperty('--pos',100*slider.valueAsNumber/Number(slider.max)+'%');
    slider.setAttribute('aria-valuetext',step.score+' · '+step.label);
    return;
  }
  if (event.target.id !== 'player-search') return;
  playerQuery = event.target.value;
  refreshPlayers();
});

window.addEventListener('hashchange', () => {
  if (state) {
    render();
    app.querySelector('.workspace')?.focus({ preventScroll: true });
  }
  window.scrollTo(0, 0);
});

async function load() {
  const response = await fetch('/partidos.json');
  if (!response.ok) throw new Error('No se pudo cargar el archivo de partidos.');
  const matches = await response.json();
  if (!Array.isArray(matches)) throw new Error('El archivo de partidos tiene un formato incorrecto.');
  state = { role: 'viewer', teamName: 'Sitges', demo: true, matches };
  app.setAttribute('aria-busy', 'false');
  render();
}

load().catch((error) => {
  app.setAttribute('aria-busy', 'false');
  app.innerHTML = `<main class="screen-center"><div class="panel empty"><h2>No se pudo cargar el panel</h2><p>${escape(error.message)}</p><a class="button" href="/">Reintentar</a></div></main>`;
});
