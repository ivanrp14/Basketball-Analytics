import {gameFlow,closingScore,sharedCourt} from './play-analysis.js';
import { fourFactors, onOff, playerMetrics, quarterAverages, ratings, trueShooting } from './analytics.js';
import { sumStats, playerTotals, ratio, effectiveFG } from './stats.js';

import { readPeriod, rotations } from './rotations.js';
const formatter = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
const shortDate = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const decimal = value => value == null ? '—' : value.toLocaleString('es-ES', {minimumFractionDigits:1, maximumFractionDigits:1});
const number = (value) => value == null ? '—' : formatter.format(value).replace('-', '−');
const percent = (value) => value == null ? '—' : `${number(value)} %`;
const signed = (value) => (value > 0 ? '+' : '') + number(value);
const sample = (size) => `${size} ${size === 1 ? 'partido' : 'partidos'}`;

const shirt = p => `${p.number == null || p.number === '' ? '' : '#' + p.number + ' '}${p.name}`;
const columns = [
  ['games', 'PJ', 'Partidos jugados'], ['ts', 'TS%', 'Tiro verdadero'], ['efg', 'eFG%', 'Tiro efectivo'], ['points40', 'PTS/40', 'Puntos por 40 minutos'],
  ['rebounds40', 'REB/40', 'Rebotes por 40 minutos'], ['assists40', 'AST/40', 'Asistencias por 40 minutos'], ['astTov', 'AST/PER', 'Asistencias por pérdida'],
];

function header(title, description = '', control = '') {
  return `<div class="panel-head"><div><h2>${title}</h2>${description ? `<p>${description}</p>` : ''}</div>${control}</div>`;
}

function nothing(message) { return `<p class="empty">${message}</p>`; }

function pairedBars(first, second, maximum, format = number) {
  return `<div class="paired-bars">${[first, second].map((value, index) => `<div class="paired-row"><div class="meter" aria-hidden="true"><span class="series-${index}" style="width:${100 * (value ?? 0) / maximum}%"></span></div><strong>${format(value)}</strong></div>`).join('')}</div>`;
}

function legend(teamName, opposition = 'Rivales') {
  return `<div class="analytics-legend"><span>${escape(teamName)}</span><span>${escape(opposition)}</span></div>`;
}

function rateCards(matches) {
  const data = ratings(matches);
  const team = sumStats(matches.map(({ teamStats }) => teamStats));
  const cards = [
    ['ORtg', 'Ataque', decimal(data.offense)], ['DRtg', 'Defensa', decimal(data.defense)],
    ['POS', 'Por partido', decimal(data.possessionsPerGame)], ['TS%', 'Tiro verdadero', percent(trueShooting(team)).replace(' ', '')]
  ];
  return `<div class="ratings"><div class="net"><b>${signed(data.net)}</b> <span>Net <br>rating</span></div><div class="rates">
    ${cards.map(([code, title, value]) => `<div><strong>${code}</strong> <small>${title}</small><b>${value}</b></div>`).join('')}
  </div></div>${data.games === matches.length ? '' : `<p class="analytics-sample">Ratings estimados con ${sample(data.games)} de ${matches.length}.</p>`}`;
}

function factorChart(matches, teamName) {
  const factors = fourFactors(matches);
  const maximum = Math.max(100, ...factors.flatMap(({ team, opponent }) => [team ?? 0, opponent ?? 0]));
  return `<section class="panel">${header('Cuatro factores', 'Comparación con los rivales en la misma muestra')}
    <div class="factor-list">${factors.map(({ label, name, team, opponent, games }) => `<div class="factor"><div class="factor-label"><strong>${label}</strong> ${name}<small>${sample(games)}</small></div>${pairedBars(team, opponent, maximum, percent)}</div>`).join('')}</div>${legend(teamName)}</section>`;
}

function timeline(matches, kind) {
  const rating = kind !== 'score';
  const control = `<select class="select" aria-label="Métrica de la evolución" data-advanced="trend"><option value="rating" ${kind==='rating' ? 'selected' : ''}>Por 100 posesiones</option><option value="rolling" ${kind==='rolling'?'selected':''}>Media móvil · 3 partidos</option><option value="score" ${rating ? '' : 'selected'}>Marcador</option></select>`;
  const dated = matches.filter(m => m.date).toSorted((a,b) => a.date.localeCompare(b.date));
  const raw = dated.map(m => {
    const {offense, defense} = ratings([m]);
    return {m, values: rating ? [offense, defense] : [m.teamStats.pts, m.opponentStats.pts]};
  });
  const series = (kind==='rolling' ? raw.slice(2).map(({m},i)=>{
    const trio=raw.slice(i,i+3);
    return {m,values:[0,1].map(k=>trio.every(r=>Number.isFinite(r.values[k]))?trio.reduce((s,r)=>s+r.values[k],0)/3:null)};
  }) : raw).filter(row => row.values.every(Number.isFinite));
  const top = header('Pulso de la temporada', kind==='rolling' ? `Media de tres partidos hasta cada jornada · ${series.length} ventanas` : `${sample(series.length)} por fecha de juego`, control);
  if (!series.length) return `<section class="panel">${top}${nothing('Faltan partidos con fecha y estadísticas para esta vista.')}</section>`;
  const values = series.flatMap(row => row.values);
  const low = Math.floor((Math.min(...values)-2)/10)*10;
  const step = Math.max(5, Math.ceil((Math.max(...values)+2-low)/30)*5);
  const x = i => (i+.5)*100/series.length;
  const y = v => 100 - (v-low)*100/(6*step);
  const labels = rating ? ['ORtg','DRtg'] : ['PF','PC'];
  return `<section class="panel pulse">${top}${legend('Ataque · '+labels[0], 'Defensa · '+labels[1])}
    <div class="plot-scroll"><div class="plot" style="min-width:${series.length*47+46}px">
    ${Array.from({length:7},(_,i)=>`<div class="gridline" style="bottom:${100*i/6}%"><span>${low+i*step}</span></div>`).join('')}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${labels.map((_,k)=>`<polyline vector-effect="non-scaling-stroke" points="${series.map(({values},i)=>x(i)+','+y(values[k])).join(' ')}"/>`).join('')}</svg>
    <div class="plot-key">${labels[0]}<br>${labels[1]}</div>
    ${series.map(({m,values},i)=>`<a href="#partidos/${escape(m.id)}" style="width:${100/series.length}%" title="${escape(m.opponent)} · ${shortDate.format(new Date(m.date))}" aria-label="${escape(m.opponent)}, ${labels[0]} ${number(values[0])}, ${labels[1]} ${number(values[1])}">
      ${values.map(v=>`<i style="top:${y(v)}%"></i>`).join('')}<span><b>${m.round ? 'J'+escape(m.round) : shortDate.format(new Date(m.date))}</b><br>${values.map(rating ? decimal : number).join('<br>')}</span></a>`).join('')}
    </div></div></section>`;
}

function divergingBars(rows) {
  const max = Math.max(1, ...rows.map(({ difference }) => Math.abs(difference)));
  return `<div class="difference-chart">${rows.map(({ label, difference }) => `<div class="difference-row"><strong>${label}</strong><div class="difference-scale" aria-hidden="true"><span class="${difference < 0 ? 'is-negative' : 'is-positive'}" style="width:${50 * Math.abs(difference) / max}%"></span></div><b>${signed(difference)}</b></div>`).join('')}</div>`;
}

function quarterChart(matches) {
  const { quarters, games } = quarterAverages(matches);
  const values = quarters.map(q => q.team - q.opponent);
  const peak = Math.max(1,...values.map(Math.abs));
  const worst = Math.min(...values);
  const weak = quarters.filter((q,i) => values[i] === worst).map(q => q.label).join(' · ');
  return `<section class="panel quarters">${header('Diferencial por cuarto', `Margen medio en puntos · ${sample(games)} con parciales`)}
    ${games ? `<div class="quarter-wrap"><div class="columns">${values.map((v,i)=>`<div class="${worst < 0 && v === worst ? 'weak' : ''}"><span class="${v<0?'below':''}" style="height:${36*Math.abs(v)/peak}%"><b>${signed(v)}</b></span><strong>C${i+1}</strong></div>`).join('')}</div>
    <aside>${worst < 0 ? 'Mayor déficit' : 'Menor margen'}<br><em>${weak}</em></aside></div>` : nothing('No hay parciales para esta selección.')}</section>`;
}

export function leadChart(match) {
  if (!match.periods?.length) return '';
  let difference = 0;
  const rows = match.periods.map(({ team, opponent }, index) => {
    difference += team - opponent;
    return { label: index < 4 ? `C${index + 1}` : `PR${index - 3}`, difference };
  });
  return `<section class="panel match-lead">${header('Diferencia en el marcador', 'Ventaja o desventaja al cierre de cada cuarto')}${divergingBars(rows)}</section>`;
}

function locationChart(matches) {
  const splits = [['Local', 'home'], ['Visitante', 'away']].map(([label, side]) => {
    const games = matches.filter(({ venue }) => venue === side);
    const wins = games.filter(({ teamStats, opponentStats }) => teamStats.pts > opponentStats.pts).length;
    const losses = games.filter(({ teamStats, opponentStats }) => teamStats.pts < opponentStats.pts).length;
    return { label, games: games.length, wins, losses, draws: games.length - wins - losses, net: ratings(games).net };
  });
  return `<section class="panel">${header('Local y visitante', 'Balance y diferencia estimada por 100 posesiones')}
    <div class="location-list">${splits.map(({ label, games, wins, losses, draws, net }) => `<div><div class="location-heading"><strong>${label}</strong><span>${sample(games)}</span></div>${games ? `<div class="location-meter" aria-hidden="true"><span style="width:${100 * wins / games}%"></span></div><p>${wins} V · ${losses} D${draws ? ` · ${draws} E` : ''} <strong>${signed(net)} NetRtg</strong></p>` : '<p>Sin partidos</p>'}</div>`).join('')}</div></section>`;
}

function playerTable(players, sort, original = players) {
  const rows = players.map((player, index) => ({ index: original.indexOf(player), name: player.name, games: player.games.length, minutes: player.stats.min, ...playerMetrics(player.stats) }));
  const [sortKey, direction] = sort.split(':');
  rows.sort((a, b) => {
    if (sortKey === 'name') return direction === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
    if (a[sortKey] == null || b[sortKey] == null) return Number(a[sortKey] == null) - Number(b[sortKey] == null);
    return (direction === 'asc' ? 1 : -1) * (a[sortKey] - b[sortKey]);
  });
  const head = (key, label, title) => `<th scope="col" aria-sort="${key === sortKey ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}"><button type="button" class="table-sort" data-advanced-sort="${key}" title="${title}">${label}${key === sortKey ? direction === 'asc' ? ' ↑' : ' ↓' : ''}</button></th>`;
  return `<section class="panel">${header('Rendimiento individual', 'Ordena las columnas para comparar eficiencia y producción. Los minutos jugados dan contexto a las tasas.')}
    ${rows.length ? `<div class="table-wrap" role="region" aria-label="Estadísticas avanzadas de jugadores" tabindex="0"><table><thead><tr>${head('name', 'Jugador', 'Jugador')}${head('minutes', 'MIN', 'Minutos acumulados')}${columns.map(([key, label, title]) => head(key, label, title)).join('')}</tr></thead>
    <tbody>${rows.map((row) => `<tr><td><button type="button" class="player-link" data-player="${row.index}"><small>#${escape(original[row.index].number)}</small><span class="player-name">${escape(row.name)}</span></button></td><td>${number(row.minutes == null ? null : row.minutes / 60)}</td>${columns.map(([key]) => `<td>${['ts', 'efg'].includes(key) ? percent(row[key]) : number(row[key])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : nothing('No hay jugadores en esta selección.')}</section>`;
}


const tabs = {general:'General', attack:'Ataque', defense:'Defensa', quarters:'Cuartos', runs:'Rachas', groups:'Rotaciones', players:'Jugadores', compare:'Evolución'};
const units = {game:'Por partido', total:'Totales', poss:'Por 100 posesiones'};
const select = (key,label,options,value) => `<label>${label}<select data-filter="${key}">${Object.entries(options).map(([v,name])=>`<option value="${escape(v)}" ${String(value)===v?'selected':''}>${escape(name)}</option>`).join('')}</select></label>`;
const input = (key,label,value,type='number') => `<label>${label}<input type="${type}" ${type==='number'?'min="0" step="1"':''} value="${escape(value)}" data-filter="${key}"></label>`;
const phaseOptions = {all:'Todas',liga:'Liga',pretemporada:'Pretemporada'};
const courtOptions = {all:'Ambas',home:'Local',away:'Visitante'};
const resultOptions = {all:'Todos',win:'Victorias',loss:'Derrotas'};
const win = m => m.teamStats.pts > m.opponentStats.pts;
const dated = games => games.filter(m=>m.date).toSorted((a,b)=>b.date.localeCompare(a.date));

function filterBar(all,f,prefix='') {
  const options = Object.fromEntries([...new Set(all.map(m=>m.opponent))].sort().map(name=>[name,name]));
  const key = k => prefix+k;
  const pick = (k,label,options) => select(key(k),label,options,f[key(k)]??'all');
  return `<div class="filters">
    ${pick('phase','Competición',phaseOptions)}${pick('venue','Pista',courtOptions)}${pick('result','Resultado',resultOptions)}
    ${pick('last','Periodo',{all:'Completo',last3:'Últimos 3',last5:'Últimos 5',last10:'Últimos 10'})}
    ${pick('opponent','Rival',{all:'Todos',...options})}
    ${prefix?'':`<button class="button" data-lab="reset">Restablecer</button>`}
    </div><details class="ranges" ${f[key('open')]?'open':''} data-range="${key('open')}"><summary>Fechas y jornadas${['from','until','start','end'].some(k=>f[key(k)])?' · filtro activo':''}</summary>
    <div class="filters">${input(key('from'),'Desde',f[key('from')],'date')}${input(key('until'),'Hasta',f[key('until')],'date')}${input(key('start'),'Jornada inicial',f[key('start')])}${input(key('end'),'Jornada final',f[key('end')])}</div></details>`;
}

function subset(all,f,prefix='') {
  const get = k => f[prefix+k];
  const accepts = (k,v) => !get(k)||get(k)==='all'||get(k)===v;
  const games = all.filter(m=>accepts('phase',m.phase)&&accepts('venue',m.venue)&&accepts('opponent',m.opponent)&&
    accepts('result',win(m)?'win':m.teamStats.pts===m.opponentStats.pts?'draw':'loss')&&
    (!get('from')||m.date&&m.date>=get('from'))&&(!get('until')||m.date&&m.date<=get('until'))&&
    (!get('start')||m.round!=null&&m.round>=+get('start'))&&(!get('end')||m.round!=null&&m.round<=+get('end')));
  return get('last')?.startsWith('last')?dated(games).slice(0,+get('last').slice(4)):games;
}

function dashboard(all,f,teamName,trend,sort){
  const games = subset(all,f);
  const players = playerTotals(games);
  const tab = f.tab;
  const title = `<div class="page-heading scouting"><h1>Radiografía del equipo</h1><button class="button" data-action="legend">Leyenda</button><div><strong><em>${games.length}</em> ${games.length===1?'partido':'partidos'}</strong></div></div>`;
  const bar = `<nav class="lab-tabs" aria-label="Secciones de analítica">${Object.entries(tabs).map(([k,v])=>`<button data-lab="${k}" aria-pressed="${tab===k}">${v}</button>`).join('')}</nav>
    <section class="panel lab-controls">${filterBar(all,f)}</section>`;
  let html = nothing('No hay partidos con estos filtros. Prueba otra selección.');
  if(tab==='compare') html = compare(all,games,f);
  else if(games.length) {
    if(tab==='runs') html = runsView(games,f);
    if(tab==='groups') html = rotationsView(games,f);
    if(tab==='quarters') html = quartersView(games,f);
    if(tab==='general') html = overview(games,trend,teamName);
    if(tab==='players') html = individuals(games,players,f,sort);
    if(tab==='attack'||tab==='defense') html = sidePanel(games,tab==='defense',f,teamName);
  }
  return {players,html:title+bar+`<div class="lab-body">${html}</div>`+formulas()};
}


const statsFor = (games,other=false)=>sumStats(games.map(m=>other?m.opponentStats:m.teamStats));
const panel = (title,note,body)=>`<section class="panel lab-panel">${header(title,note)}<div class="lab-content">${body}</div></section>`;
const grid = (...parts)=>`<div class="analyses lab-grid">${parts.join('')}</div>`;
const cards = rows=>`<div class="tiles">${rows.map(([label,value])=>`<div><small>${label}</small><strong>${value}</strong></div>`).join('')}</div>`;
const margin = m=>m.teamStats.pts-m.opponentStats.pts;
const record = games=>`${games.filter(win).length} V · ${games.filter(m=>margin(m)<0).length} D`;
const signClass = v=>v>0?'plus-positive':v<0?'plus-negative':'';
const matchup = (m,label)=>`<a href="#partidos/${escape(m.id)}" title="${escape(m.opponent)}">${escape(label)}</a>`;

function radar(a,b,rows) {
  const valid=rows.filter(([,x,y])=>Number.isFinite(x)&&Number.isFinite(y));
  if(valid.length<3) return nothing('Faltan datos para comparar.');
  const point=(i,r)=>{
    const angle=i*2*Math.PI/valid.length;
    return `${160+r*Math.sin(angle)},${128-r*Math.cos(angle)}`;
  };
  const shape=fn=>valid.map((row,i)=>point(i,fn(row))).join(' ');
  return `${legend(a,b)}<svg class="radar" viewBox="0 0 320 256" aria-hidden="true">
    ${[25,50,75,100].map(r=>`<polygon points="${shape(()=>r)}"/>`).join('')}
    ${[1,2].map(k=>`<polygon class="shape${k}" points="${shape(row=>100*row[k]/Math.max(row[1],row[2],1))}"/>`).join('')}
    ${valid.map(([label],i)=>`<text x="${point(i,116).split(',')[0]}" y="${point(i,116).split(',')[1]}">${label}</text>`).join('')}</svg>
    <div class="radar-values">${valid.map(([k,x,y])=>`<span>${k} <b>${number(x)}</b> / ${number(y)}</span>`).join('')}</div>`;
}

function findings(games){
  const a=statsFor(games),b=statsFor(games,true);
  const rows=fourFactors(games).map(f=>[f.name,f.team,f.opponent,f.label==='TOV%'?-1:1]);
  for(const [name,k] of [['Acierto de dos','twoPct'],['Acierto de tres','threePct'],['Tiros libres','ftPct']]) rows.push([name,a[k],b[k],1]);
  const ranked=rows.filter(([,x,y])=>x!=null&&y!=null).map(([name,x,y,d])=>({name,x,y,score:(x-y)*d})).sort((a,b)=>b.score-a.score);
  return `<section class="panel insights"><h2>Lo que dicen los datos</h2>${[1,-1].map(s=>{
    const list=(s===1?ranked:ranked.toReversed()).filter(r=>r.score*s>=.05).slice(0,3);
    return `<article><h3>${s===1?'Fortalezas':'Áreas de mejora'}</h3>${list.map(({name,x,y})=>`<p>${name} <em>${signed(x-y)} pp</em><small>${percent(x)} frente a ${percent(y)}</small></p>`).join('')||'Sin diferencias destacadas'}</article>`;
  }).join('')}</section>`;
}

function heat(games){
  const rows=games.toReversed().map(m=>[m,[margin(m),...fourFactors([m]).map(f=>f.team),m.teamStats.ast]]);
  const labels=['Dif.','eFG%','TOV%','ORB%','FTr%','AST'];
  const ranges=labels.map((_,i)=>rows.map(([,v])=>v[i]).filter(Number.isFinite));
  return panel('Partido a partido','Verde más intenso indica mejor rendimiento en cada columna. En pérdidas, menos es mejor.',
    `<div class="table-wrap"><table><thead><tr><th>Rival</th>${labels.map(l=>`<th>${l}</th>`).join('')}</tr></thead><tbody>${rows.map(([m,v])=>`<tr><td>${matchup(m,(m.round?'J'+m.round+' · ':'')+m.opponent)}</td>${v.map((n,i)=>{
      const lo=Math.min(...ranges[i]),hi=Math.max(...ranges[i]);
      const t=hi===lo ? .5 : (i===2?hi-n:n-lo)/(hi-lo);
      return `<td style="background:rgba(13,114,64,${n==null?0:.03+.37*t})">${i===0?signed(n):number(n)}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`);
}

function overview(games,trend,name){
  const a=statsFor(games),b=statsFor(games,true),n=games.length;
  const close=games.filter(m=>Math.abs(margin(m))<=5);
  const {quarters,games:count}=quarterAverages(games);
  const halves=[0,2].map(i=>({label:i?'2ª':'1ª',difference:quarters.slice(i,i+2).reduce((s,q)=>s+q.team-q.opponent,0)}));
  const rows=[['PTS','pts'],['REB','reb'],['AST','ast'],['ROB','stl'],['TAP','blk'],['T3','threeM']].map(([l,k])=>[l,a[k]==null?null:a[k]/n,b[k]==null?null:b[k]/n]);
  return rateCards(games)+cards([['Balance',record(games)],['Victorias',percent(ratio(games.filter(win).length,n))],['A favor / PJ',number(a.pts/n)],['En contra / PJ',number(b.pts/n)],['Margen / PJ',signed((a.pts-b.pts)/n)],['Ajustados · ±5',close.length?record(close):'—']])+
    `<div class="analyses primary-plots">${timeline(games,trend)}${findings(games)}</div>`+
    grid(quarterChart(games),factorChart(games,name))+
    grid(panel('Perfil del equipo','Media por partido · cada eje se ajusta al mayor valor',radar(name,'Rivales',rows)),
    `<div class="stack">${panel('Primera y segunda parte',sample(count)+' con parciales · margen medio',count?divergingBars(halves):nothing('Sin parciales'))}${locationChart(games)}</div>`)+heat(games);
}


function seriesBars(title,rows,note){
  const max=Math.max(1,...rows.map(([,v])=>Math.abs(v)));
  return panel(title,note,rows.length?`<div class="spark">${rows.map(([m,v])=>`<a href="#partidos/${escape(m.id)}" title="${escape(m.opponent)}"><b class="${signClass(v<0?v:0)}">${number(v)}</b><i style="height:${95*Math.abs(v)/max}px;background:${v<0?'#b3322b':'var(--green)'}"></i>${escape(m.round?'J'+m.round:shortDate.format(new Date(m.date)))}</a>`).join('')}</div>`:nothing('Faltan partidos con fecha y datos suficientes.'));
}

function scatter(title,points,xLabel,yLabel){
  const data=points.filter(([x,y])=>Number.isFinite(x)&&Number.isFinite(y));
  if(!data.length)return panel(title,'',nothing('Datos insuficientes.'));
  const bounds=[0,1].map(k=>{
    const values=data.map(p=>p[k]);
    return [Math.floor(Math.min(...values))-1,Math.ceil(Math.max(...values))+1];
  });
  const pos=(n,k)=>100*(n-bounds[k][0])/(bounds[k][1]-bounds[k][0]);
  return panel(title,`Horizontal · ${xLabel} / Vertical · ${yLabel}`,`<div class="cloud"><span>${bounds[1][1]}</span><span>${bounds[1][0]}</span><span>${bounds[0][0]}</span><span>${bounds[0][1]}</span>
    ${data.map(([x,y,label,marker])=>`<b tabindex="0" data-tip="${escape(marker)} · ${escape(label)} · ${escape(xLabel)} ${number(x)} · ${escape(yLabel)} ${number(y)}" style="left:${pos(x,0)}%;bottom:${pos(y,1)}%">${escape(marker)}</b>`).join('')}</div>
    <div class="dot-key">${data.map(([x,y,label,marker])=>`<span><b>${escape(marker)}</b> ${escape(label)} · ${number(x)} / ${number(y)}</span>`).join('')}</div>`);
}

function scaled(v,mode,count,poss,seconds){
  if(v==null)return null;
  if(mode==='poss')return ratio(v,poss);
  if(mode==='forty')return seconds?2400*v/seconds:null;
  return mode==='total'?v:count?v/count:null;
}

function sidePanel(games,def,f,name){
  const a=statsFor(games),b=statsFor(games,true),s=def?b:a;
  const mode=f.unit||'game', r=ratings(games), poss=r.games===games.length?r.games*r.possessionsPerGame:null;
  const val=v=>scaled(v,mode,games.length,poss);
  const shots=[['Dos puntos','twoM','twoA',2],['Triples','threeM','threeA',3],['Libres','ftm','fta',1]];
  const shares=shots.map(([,k,,weight])=>s[k]==null?null:ratio(s[k]*weight,s.pts));
  const shotPanel=panel(def?'Puntos recibidos':'Origen de los puntos','Distribución de puntos · aciertos e intentos acumulados',
    `<div class="shot-profile">${shares.every(Number.isFinite)?`<div class="ring" style="background:conic-gradient(#14612e ${shares[0]}%,#ec681b 0 ${shares[0]+shares[1]}%,#477694 0)"><strong>${number(s.pts)}<small>PTS</small></strong></div>`:''}
    <div>${shots.map(([l,k,j],i)=>`<p>${l} · ${percent(shares[i])}<br><b>${number(s[k])}/${number(s[j])} · ${percent(ratio(s[k],s[j]))}</b></p>`).join('')}</div></div>`);
  const metrics=def?[['Recibidos',val(b.pts)],['DRtg',r.defense],['Rebote def.',percent(ratio(a.dreb,a.dreb!=null&&b.oreb!=null?a.dreb+b.oreb:null))],['Robos',val(a.stl)],['Tapones',val(a.blk)],['Faltas',val(a.pf)],['TL rival',val(b.fta)],['Pérdidas rival',val(b.tov)]]:
    [['Puntos',val(a.pts)],['PTS / posesión',r.offense==null?'—':(r.offense/100).toFixed(2).replace('.',',')],['TS%',percent(trueShooting(a))],['eFG%',percent(effectiveFG(a))],['T3 / TC',percent(ratio(a.threeA,a.fga))],['TL / TC',percent(ratio(a.fta,a.fga))],['AST / PER',a.tov&&a.ast!=null?decimal(a.ast/a.tov):'—'],['AST / canastas',percent(ratio(a.ast,a.fgm))],['Reb. ofensivos',val(a.oreb)]];
  const rows=[['Puntos','pts'],['Rebotes','reb'],['Asistencias','ast'],['Pérdidas','tov'],['Robos','stl'],['Tapones','blk']];
  const paired=panel('Frente al rival',units[mode],legend(name)+rows.map(([label,k])=>`<div class="duo"><span>${label}</span>${pairedBars(val(a[k]),val(b[k]),Math.max(1,val(a[k]),val(b[k])))}</div>`).join(''));
  const series=dated(games).reverse();
  const stat=f.shot||'three';
  const lines=series.map(m=>[m,def?m.opponentStats:m.teamStats]);
  return select('unit','Formato',units,mode)+cards(metrics.map(([l,v])=>[l,typeof v==='string'?v:number(v)]))+grid(shotPanel,paired)+
    select('shot','Lanzamiento',{three:'Triples',two:'Dos puntos',ft:'Tiros libres',fg:'Tiros de campo'},stat)+
    grid(...['Pct',stat==='ft'||stat==='fg'?'a':'A'].map((suffix,i)=>seriesBars(i?'Intentos':'Acierto (%)',lines.map(([m,t])=>[m,t[stat+suffix]]),def?'Lanzamientos del rival':'Lanzamientos de '+escape(name))))+
    (def?comparisonTable(games.filter(win),games.filter(m=>margin(m)<0),'Victorias','Derrotas'):
    scatter('Ritmo y eficiencia',series.map(m=>{const r=ratings([m]);return [r.possessionsPerGame,r.offense,m.opponent,m.round ? 'J'+m.round : 'P']}),'Posesiones','ORtg'));
}


const statsMenu={pts:'Puntos',reb:'Rebotes',ast:'Asistencias',stl:'Robos',blk:'Tapones',tov:'Pérdidas',pir:'Valoración',plus:'+/−',min:'Minutos',fgPct:'TC%',threePct:'3P%',ftPct:'TL%',twoPct:'2P%',eff:'Eficiencia',oreb:'Reb. ofensivo',dreb:'Reb. defensivo',fgm:'TC anotados',fga:'TC intentados',twoM:'T2 anotados',twoA:'T2 intentados',threeM:'T3 anotados',threeA:'T3 intentados',ftm:'TL anotados',fta:'TL intentados',pf:'Faltas',pfd:'Faltas recibidas',sr:'Tapones recibidos',def:'DEF',ts:'TS%',efg:'eFG%',astTov:'AST / PER'};
function individualValue(games,key,unit){
  const s=sumStats(games.map(g=>g.stats));
  if(key==='min')return s.min==null?null:s.min/60/(unit==='total'?1:games.length);
  if(key.endsWith('Pct'))return s[key];
  if(['ts','efg','astTov'].includes(key))return playerMetrics(s)[key];
  let poss=0;
  if(unit==='poss')for(const g of games){
    const time=sumStats(g.match.players.map(p=>p.stats)).min;
    const r=ratings([g.match]);
    if(!time||!r.games||g.stats.min==null)return null;
    poss+=5*g.stats.min/time*r.possessionsPerGame;
  }
  return scaled(s[key],unit,games.length,poss,s.min);
}


function playerImpact(players) {
  const values = players.map(p=>({p,...onOff(p.games)})).filter(r=>r.count);
  if (!values.length) return '';
  const render = v=>v==null?'—':`<span class="${signClass(v)}">${signed(v)}</span>`;
  return panel('En pista y en el banquillo',
    'Margen del equipo por 40 minutos en los partidos con parciales. Las muestras cortas pueden dar valores extremos. Incluye el efecto de compañeros y rivales.',
    table(['Jugador','PJ','MIN pista','MIN fuera','En pista / 40','Fuera / 40','Cambio / 40'],values.map(r=>
      `<tr><td>${escape(shirt(r.p))}</td><td>${r.count}</td><td>${clock(r.seconds)}</td><td>${clock(r.rest)}</td><td>${render(r.on40)}</td><td>${render(r.off40)}</td><td>${render(r.delta)}</td></tr>`)));
}

function individuals(games,players,f,sort){
  const unit=f.personal||'game',key=f.metric||'pts';
  const pool=players.filter(p=>p.games.length>=Number(f.pj||0)&&p.stats.min>=60*Number(f.minutes||0));
  const names=Object.fromEntries(pool.map(p=>[p.name,shirt(p)]));
  const first=pool.find(p=>p.name===f.first)||pool[0];
  const rest=pool.filter(p=>p!==first);
  const second=rest.find(p=>p.name===f.second)||rest[0];
  const controls=`<div class="filters">${select('personal','Formato',{...units,forty:'Por 40 min'},unit)}${select('metric','Estadística',statsMenu,key)}${input('pj','Mín. partidos',f.pj||0)}${input('minutes','Mín. minutos totales',f.minutes||0)}
    ${first?select('first','Jugador',names,first.name):''}${second?select('second','Comparar con',Object.fromEntries(rest.map(p=>[p.name,shirt(p)])),second.name):''}</div>`;
  if(!first)return controls+nothing('Ningún jugador alcanza estos mínimos.');
  const value=p=>individualValue(p.games,key,unit);
  const ranked=pool.map(p=>[p,value(p)]).filter(([,v])=>v!=null).sort((a,b)=>b[1]-a[1]);
  const max=Math.max(1,...ranked.map(([,v])=>Math.abs(v)));
  const ranking=panel(statsMenu[key],key==='min' ? (unit==='total'?'Minutos totales':'Minutos por partido') : 'Clasificación · '+({...units,forty:'Por 40 min'})[unit],ranked.map(([p,v])=>`<button class="rank" data-player="${players.indexOf(p)}">${escape(shirt(p))}<span class="meter"><span style="width:${100*Math.abs(v)/max}%"></span></span><b class="${v<0?'plus-negative':''}">${number(v)}</b></button>`).join('')||nothing('Sin valores disponibles.'));
  const axes=[['PTS','pts'],['REB','reb'],['AST','ast'],['ROB','stl'],['TAP','blk'],['T3','threeM']];
  const duel=second?panel('Cara a cara','Cada eje se ajusta al mayor valor',radar(shirt(first),shirt(second),axes.map(([l,k])=>[l,...[first,second].map(p=>individualValue(p.games,k,unit))]))):nothing('Se necesitan dos jugadores para comparar.');
  const history=first.games.filter(g=>g.match.date).sort((a,b)=>a.match.date.localeCompare(b.match.date));
  const values=first.games.map(g=>individualValue([g],key,unit)).filter(Number.isFinite);
  const mean=values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
  const sd=mean==null?null:Math.sqrt(values.reduce((t,v)=>t+(v-mean)**2,0)/values.length);
  const total=statsFor(games);
  const records=['pts','reb','ast','pir','plus'].map(k=>{
    const best=pool.flatMap(p=>p.games.map(g=>({p,g,v:g.stats[k]}))).filter(row=>row.v!=null).sort((a,b)=>b.v-a.v)[0];
    return best?`<div class="duo">${statsMenu[k]}${matchup(best.g.match,`${shirt({name:best.p.name,number:best.g.number})} · ${best.v} vs. ${best.g.match.opponent}`)}</div>`:'';
  }).join('');
  return controls+grid(ranking,duel)+
    seriesBars(escape(shirt(first))+' · '+statsMenu[key],history.map(g=>[g.match,individualValue([g],key,unit)]),`Media de ${sample(values.length)} · ${number(mean)} / Desviación típica · ${number(sd)}`)+
    grid(scatter('Volumen y acierto',pool.map(p=>[individualValue(p.games,'fga',unit),trueShooting(p.stats),p.name,p.number ?? '–']),'Intentos de campo','TS%'),
      panel('Récords individuales','Un partido · selección actual',records))+
    panel('Peso en el equipo','Porcentaje de minutos y puntos del equipo',legend('Minutos','Puntos')+pool.map(p=>`<div class="duo">${escape(shirt(p))}${pairedBars(ratio(p.stats.min,players.reduce((s,p)=>s+p.stats.min,0)),ratio(p.stats.pts,total.pts),100,percent)}</div>`).join(''))+
    playerImpact(pool)+playerTable(pool,sort,players);
}


function comparisonTable(a,b,left,right){
  const summary=games=>{
    const r=ratings(games),s=statsFor(games),o=statsFor(games,true);
    return [s.pts/games.length,o.pts/games.length,r.offense,r.defense,r.net,r.possessionsPerGame,trueShooting(s),...fourFactors(games).map(f=>f.team),effectiveFG(o),o.tov==null?null:o.tov/games.length];
  };
  if(!a.length||!b.length)return nothing(`${left} · ${sample(a.length)} / ${right} · ${sample(b.length)}. Se necesitan partidos en ambas selecciones.`);
  const x=summary(a),y=summary(b);
  const names=['PTS / PJ','Recibidos / PJ','ORtg','DRtg','Net Rating','Posesiones / PJ','TS%','eFG%','TOV%','ORB%','FTr%','eFG% rival','Pérdidas rival / PJ'];
  return panel('Comparación',`${left} · ${record(a)} / ${right} · ${record(b)} · diferencia A − B`,
    `<div class="table-wrap"><table><thead><tr><th>Indicador</th><th>A · ${left} (${a.length})</th><th>B · ${right} (${b.length})</th><th>Diferencia</th></tr></thead><tbody>${names.map((l,i)=>{
      const d=x[i]==null||y[i]==null?null:x[i]-y[i];
      const direction=i===5?0:[1,3,8,11].includes(i)?-1:1;
      return `<tr><td>${l}</td><td>${decimal(x[i])}</td><td>${decimal(y[i])}</td><td class="${signClass(direction*d)}">${signed(d)}${d!=null&&l.includes('%')?' pp':''}</td></tr>`;
    }).join('')}</tbody></table></div>`);
}

function moving(games){
  const rows=dated(games).reverse();
  return seriesBars('Net Rating · media móvil',rows.slice(2).map((m,i)=>{
    const trio=rows.slice(i,i+3).map(g=>ratings([g]).net);
    return [m,trio.every(Number.isFinite)?trio.reduce((a,b)=>a+b)/3:null];
  }),'Media de tres partidos con fecha, hasta la jornada indicada');
}

function compare(all,games,f){
  const preset=f.preset||'five';
  const recent=dated(games);
  const pairs={
    five:[recent.slice(0,5),recent.slice(5,10),'Últimos 5','5 anteriores'],
    result:[games.filter(win),games.filter(m=>margin(m)<0),'Victorias','Derrotas'],
    venue:[games.filter(m=>m.venue==='home'),games.filter(m=>m.venue==='away'),'Local','Visitante'],
    phase:[subset(all,{...f,phase:'liga'}),subset(all,{...f,phase:'pretemporada'}),'Liga','Pretemporada'],
    custom:[games,subset(all,f,'b'),'Filtro superior','Segundo filtro']
  };
  return select('preset','Comparar',{five:'Últimos 5 vs. 5 anteriores',result:'Victorias vs. derrotas',venue:'Local vs. visitante',phase:'Liga vs. pretemporada',custom:'Dos selecciones independientes'},preset)+
    (preset==='custom'?panel('Selección B','La selección A utiliza el filtro superior',filterBar(all,f,'b')):'')+
    (preset==='phase'?'<p>La comparación sustituye el filtro de competición para incluir ambas fases.</p>':'')+
    (preset==='five'&&recent.length<10 ? nothing('Se necesitan diez partidos con fecha. Elige otra comparación o amplía la selección.') : comparisonTable(...pairs[preset]))+
    (games.length?moving(games)+heat(games):'');
}


const quarterName = i => i < 4 ? `C${i+1}` : `PR${i-3}`;
const periodEnd = i => i < 4 ? (i+1)*10 : 40+(i-3)*5;
const standings = (a,b) => `<span class="${signClass(a-b)}">${signed(a-b)}</span>`;
const table = (labels,rows) => `<div class="table-wrap" tabindex="0"><table><thead><tr>${labels.map(l=>`<th scope="col">${l}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const clock = seconds => `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
const names = players => players.map(p=>escape(shirt(p))).join(' · ');

function lineupTable(matches, indexes) {
  const {periods,lines} = rotations(matches,indexes);
  if (!lines.length) return '';
  const approx=lines.some(r=>r.approx);
  const rated=lines.some(r=>r.offense!=null || r.defense!=null);
  const note = `${periods} periodos con rotaciones · ${approx?'≈ minutos aproximados. ':''}Un guion indica duración indeterminada. ${rated?'Ratings por 100 posesiones registradas.':'Sin recuento completo de posesiones.'}`;
  const roster=new Map(playerTotals(matches).map(p=>[p.name,p]));
  return panel('Quintetos en pista',note,
    table(['Quinteto','MIN','PF','PC','+/−',...(rated?['ORtg','DRtg','NetRtg']:[])], lines.map(r=>{
      const duration=!r.seconds ? '—' : r.approx ? '≈ '+number(r.seconds/60) : clock(r.seconds);
      const ratings=rated ? `<td>${number(r.offense)}</td><td>${number(r.defense)}</td><td>${r.net==null?'—':signed(r.net)}</td>` : '';
      return `<tr><td class="five">${names(r.names.map(n=>roster.get(n)))}</td><td>${duration}</td><td>${r.team}</td><td>${r.opponent}</td><td>${standings(r.team,r.opponent)}</td>${ratings}</tr>`;
    })));
}

function playerPeriods(match, data) {
  if (!data.every(q=>q?.shots.length && q.shots.every(s=>s.side!=='team'||s.scorer))) return '';
  const hasLineups=data.every(q=>q.shifts.length);
  const differences=[], pointsDiff=[];
  const rows=match.players.map(p=>{
    const values=data.map(q=>q.shots.reduce((pts,s)=>pts+(s.scorer===p?s.points:0),0));
    const total=values.reduce((a,b)=>a+b,0);
    if(p.stats.pts!=null && total!==p.stats.pts) pointsDiff.push(`${escape(p.name)} ${total} frente a ${p.stats.pts}`);
    const plus=data.flatMap(q=>q.shifts).reduce((sum,s)=>sum+(s.players.includes(p)?s.team-s.opponent:0),0);
    if (hasLineups && p.stats.plus!=null && p.stats.plus!==plus) differences.push(`${escape(p.name)} ${signed(plus)} frente a ${signed(p.stats.plus)}`);
    return `<tr><td>${escape(shirt(p))}</td>${values.map(v=>`<td>${v}</td>`).join('')}<td><b>${total}</b></td>${hasLineups?`<td>${standings(plus,0)}</td>`:''}</tr>`;
  });
  const note=[
    pointsDiff.length ? 'Puntos de la FCBQ frente al informe del equipo · '+pointsDiff.join(' y ')+'.' : '',
    differences.length ? 'El +/− reconstruido difiere del informe en '+differences.join(', ')+'.' : '',
    pointsDiff.length || differences.length ? 'El box score conserva el informe del equipo.' : ''
  ].filter(Boolean).map(text=>`<p class="rotation-note">${text}</p>`).join('');
  return panel('Puntos por jugador y cuarto','Anotaciones del registro de jugadas'+(hasLineups?' · +/− según los cambios registrados':''),
    table(['Jugador',...data.map((_,i)=>quarterName(i)),'PTS',...(hasLineups?['+/−']:[])],rows)+note);
}

function playText(s) {
  if (s.kind==='lineup') {
    if (!s.prior) return 'Cinco inicial del cuarto';
    return `Entra ${names(s.players.filter(p=>!s.prior.includes(p)))} · Sale ${names(s.prior.filter(p=>!s.players.includes(p)))}`;
  }
  const who=s.side==='team' ? (s.scorer?escape(shirt(s.scorer)):'Sitges') : 'Rival'+(s.number!=null?' #'+escape(s.number):'');
  const label={in:'Entra',out:'Sale',foul:'Falta',bench:'Técnica al banquillo',coach:'Técnica al entrenador',timeout:'Tiempo muerto',disqualified:'Descalificación'};
  if (s.kind==='shot') return `${who} · ${{1:'Libre',2:'Tiro de dos',3:'Triple'}[s.value]} ${s.points?'anotado':'fallado'}`;
  return `${who} · ${label[s.kind]??(s.points?'Canasta':'Fin de posesión')}`;
}

function playLog(data,i,a,b,approx) {
  const rows=data.plays.map(s=>{
    const time=s.clock==null?'—':(approx?'≈ ':'')+escape(s.clock)+(s.conflict?' *':'');
    return `<tr class="${s.points?'made':'other-play'}"><td>${time}</td><td class="five">${playText(s)}</td><td class="${s.side==='team'?'plus-positive':'plus-negative'}">${s.points?'+'+s.points:''}</td><td>${a+s.team}–${b+s.opponent}</td><td class="five">${s.players?names(s.players):'—'}</td></tr>`;
  });
  return `<details class="plays"><summary>${quarterName(i)} · Jugada a jugada · ${data.shots.length} anotaciones</summary>
    <label><input type="checkbox"> Solo anotaciones</label>
    ${table(['Reloj','Acción','PTS','Marcador','Sitges en pista'],rows)}</details>`;
}

const inferredStarters = match => match.playSource?.starters==='substitutions';

export function quarterDetail(match) {
  if (!match.periods?.length) return '';
  let a=0, b=0;
  const starters=match.players.filter(p=>p.started);
  const periods=match.periods.map((_,i)=>readPeriod(match,i));
  const approx=match.playSource?.clockPrecision==='minute';
  const conflicts=periods.some(p=>p?.plays.some(s=>s.conflict));
  const info=match.playSource?.origin==='FCBQ' ?
    `<p class="play-note">FCBQ · Reloj restante${approx?' aproximado en minutos':''}. El guion indica que falta el reloj.${conflicts?' * Marca un tiempo fuera de secuencia. Se conserva el orden del acta.':''}</p>` : '';
  const blocks=match.periods.map((q,i)=>{
    const data=periods[i];
    const before=`${a}–${b}`;
    const log=data ? playLog(data,i,a,b,approx) : q.events ? '<small>Secuencia incompleta. Revisa los eventos.</small>' : '';
    a+=q.team;
    b+=q.opponent;
    return `<article><small>${quarterName(i)} · min ${i ? periodEnd(i-1) : 0}–${periodEnd(i)}</small>
      <strong>${q.team}–${q.opponent} ${standings(q.team,q.opponent)}</strong>
      <div class="split-score"><i style="width:${100*q.team/(q.team+q.opponent || 1)}%"></i></div>
      <span>${before} → ${a}–${b}</span></article>`+
      log;
  });
  const groups=lineupTable([match],match.periods.map((_,i)=>i));
  return panel('Evolución por cuartos','Parcial y marcador acumulado · Sitges primero',
    `${info}<div class="score-steps">${blocks.join('')}</div>${starters.length===5?`<p class="rotation-note"><b>Quinteto titular</b>${inferredStarters(match)?' (reconstruido a partir de los cambios)':''} · ${names(starters)}</p>`:''}
    ${!groups?'<p class="rotation-note">Sin rotaciones verificadas para calcular la eficiencia por quinteto.</p>':''}`)+playerPeriods(match,periods)+groups;
}

function quartersView(games,f) {
  const complete=games.filter(m=>m.periods?.length>=4);
  if (!complete.length) return nothing('No hay parciales para estos partidos.');
  const pick=f.quarter || 'all';
  const ranges={all:[0,1,2,3],first:[0,1],second:[2,3],c1:[0],c2:[1],c3:[2],c4:[3]};
  const indices=ranges[pick];
  const options={all:'Cuatro cuartos',first:'Primera parte',second:'Segunda parte',c1:'C1',c2:'C2',c3:'C3',c4:'C4'};
  const rows=complete.map(m=>{
    const parts=indices.map(i=>m.periods[i]);
    const sum=k=>parts.reduce((s,p)=>s+p[k],0);
    return {m,parts,a:sum('team'),b:sum('opponent')};
  });
  const mean=k=>rows.reduce((s,r)=>s+r[k],0)/rows.length;
  const metrics=cards([['A favor / PJ',number(mean('a'))],['En contra / PJ',number(mean('b'))],['Margen / PJ',signed(mean('a')-mean('b'))],
    ['Ganados',rows.filter(r=>r.a>r.b).length],['Empatados',rows.filter(r=>r.a===r.b).length],['Perdidos',rows.filter(r=>r.a<r.b).length]]);
  const scores=table(['Rival',...indices.map(quarterName),'DIF.','Al cierre'],rows.map(({m,parts,a,b})=>{
    const end=m.periods.slice(0,indices.at(-1)+1);
    const total=k=>end.reduce((s,p)=>s+p[k],0);
    return `<tr><td>${matchup(m,`J${m.round} · ${m.opponent}`)}</td>${parts.map(q=>`<td class="${signClass(q.team-q.opponent)}">${q.team}–${q.opponent}</td>`).join('')}<td>${standings(a,b)}</td><td>${total('team')}–${total('opponent')}</td></tr>`;
  }));
  const chart=indices.map(i=>{
    const avg=k=>complete.reduce((s,m)=>s+m.periods[i][k],0)/complete.length;
    return `<div class="duo">${quarterName(i)}${pairedBars(avg('team'),avg('opponent'),Math.max(1,...complete.flatMap(m=>[m.periods[i].team,m.periods[i].opponent])))}</div>`;
  });
  const groups=lineupTable(complete,indices);
  const starters=complete.filter(m=>m.players.filter(p=>p.started).length===5);
  return select('quarter','Tramo de juego',options,pick)+metrics+
    grid(panel('Puntos por cuarto',`${sample(rows.length)} con parciales de ${games.length} · media`,legend('Sitges')+chart.join('')),
      panel('Margen del tramo',options[pick],divergingBars(rows.map(({m,a,b})=>({label:'J'+m.round,difference:a-b})))))+
    panel('Todos los parciales','Sitges primero · diferencia del tramo y marcador acumulado al cierre · abre el rival para ver la ficha',scores)+
    groups+panel('Quintetos titulares',`${sample(starters.length)} con cinco titulares identificados · ${groups?'Consulta arriba las rotaciones registradas.':'Faltan los cambios con reloj para medir el rendimiento conjunto.'}`,
      starters.length ? table(['Partido','Cinco inicial'],starters.map(m=>`<tr><td>${matchup(m,'J'+m.round)}</td><td class="five">${names(m.players.filter(p=>p.started))}${inferredStarters(m)?'<br><small>Según las sustituciones</small>':''}</td></tr>`)) : nothing('Sin quintetos titulares confirmados.'));
}

const flowScore = s=>`${s.team}–${s.opponent}`;
function stamp(match,s) {
  const approx=match.playSource?.clockPrecision==='minute';
  return quarterName(s.index)+(s.clock ? ` ${approx?'≈':''}${s.clock}${s.conflict?'*':''}`:' · sin reloj');
}

function flowPlot(flow) {
  const {match,scores,quarters,high,low}=flow;
  const bound=Math.max(5,Math.ceil(Math.max(high,-low)/5)*5);
  const x=k=>1000*k/scores.length;
  const y=d=>100-95*d/bound;
  const path='M0 100 '+scores.map((s,i)=>`H${x(i+1)} V${y(s.diff)}`).join(' ');
  const steps=[{score:'0–0',label:'Inicio del partido'},...scores.map(s=>{
    const who=s.side==='team' ? (s.scorer ? shirt(s.scorer) : 'Sitges') : 'Rival'+(s.number!=null?' #'+s.number:'');
    return {score:flowScore(s),label:`${stamp(match,s)} · ${who} +${s.points} · Margen ${signed(s.diff)}`};
  })];
  const last=steps.at(-1);
  const id='score-'+String(match.id).replace(/[^a-z0-9-]/gi,'');
  return `<div class="flow-chart" data-steps="${escape(JSON.stringify(steps))}">
    <div class="flow-readout"><strong>${last.score}</strong><span>${escape(last.label)}</span></div>
    <div class="flow-axis"><small>+${bound}</small><small>0</small><small>−${bound}</small></div>
    <div class="flow-track">
      <svg viewBox="0 0 1000 200" preserveAspectRatio="none" role="img" aria-label="Diferencia de puntos después de cada anotación">
        <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="200" gradientUnits="userSpaceOnUse"><stop offset="50%" stop-color="var(--green)"/><stop offset="50%" stop-color="var(--orange)"/></linearGradient></defs>
        ${quarters.map(({start,end},i)=>`<rect x="${x(start)}" y="0" width="${x(end-start)}" height="200" fill="${i%2?'#0c412509':'transparent'}" stroke="#163c241f"/>`).join('')}
        <path d="M0 100H1000" stroke="#64736c" stroke-dasharray="6 4"/>
        <path d="${path} V100 H0 Z" fill="url(#${id})" opacity=".14"/>
        <path d="${path}" fill="none" stroke="url(#${id})" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
      </svg><i></i>
    </div>
    <div class="flow-ticks">${quarters.map(({start,end},i)=>`<span style="width:${x(end-start)/10}%">${quarterName(i)}</span>`).join('')}</div>
    <input type="range" min="0" max="${scores.length}" value="${scores.length}" step="1" aria-label="Recorrer anotaciones" aria-valuetext="${escape(last.score+' · '+last.label)}">
    <small>Desliza para recorrer las anotaciones en orden. Sitges primero · verde por delante · naranja por detrás.</small>
  </div>`;
}

function runLabel(flow,side) {
  const run=flow.best[side];
  if (!run) return '—';
  return `<strong>${side==='team'?run.points+'–0':'0–'+run.points}</strong><small>${escape(stamp(flow.match,run.first))} → ${escape(stamp(flow.match,run.last))}</small>`;
}

function runsView(games,f) {
  const flows=games.map(gameFlow).filter(Boolean);
  if (!flows.length) return nothing('No hay partidos con jugada a jugada completo en esta selección.');
  const focus=flows.find(r=>r.match.id===f.flowGame) ?? flows[0];
  const options=Object.fromEntries(flows.map(({match:m})=>[m.id,`J${m.round} · ${m.opponent}`]));
  const {match,high,low,changes,ties}=focus;
  const control=select('flowGame','Partido del gráfico',options,match.id);
  const plot=panel('Evolución del marcador',`J${match.round} · ${escape(match.opponent)} · cada paso representa una anotación`,flowPlot(focus));
  const stats=panel('Momentos clave',`J${match.round} · reloj restante · * indica una hora fuera de secuencia`,
    cards([['Mayor ventaja',signed(high)],['Mayor desventaja',signed(low)],['Cambios de líder',changes],['Empates',ties]])+
    `<div class="run-pair"><div><b>Mejor racha</b>${runLabel(focus,'team')}</div><div><b>Racha rival</b>${runLabel(focus,'opponent')}</div></div>
    <a class="button" href="#partidos/${escape(match.id)}">Ver jugada a jugada</a>`);
  const peak=Math.max(1,...flows.flatMap(r=>[r.best.team?.points??0,r.best.opponent?.points??0]));
  const runs=panel('Rachas sin respuesta',`${flows.length} de ${games.length} partidos · la racha continúa entre cuartos hasta que anota el otro equipo`,
    legend('Sitges')+flows.map(r=>`<div class="duo">${matchup(r.match,'J'+r.match.round+' · '+r.match.opponent)}${pairedBars(r.best.team?.points??0,r.best.opponent?.points??0,peak)}</div>`).join(''));
  const minutes=Number(f.finishMinutes||5);
  const windows=flows.map(r=>closingScore(r,minutes)).filter(Boolean);
  const rows=windows.map(w=>`<tr><td>${matchup(w.match,'J'+w.match.round)}</td><td>${signed(w.before)}</td><td>${w.team}–${w.opponent}</td><td>${standings(w.team,w.opponent)}</td><td>${signed(w.before+w.diff)}</td></tr>`);
  const delta=windows.reduce((sum,w)=>sum+w.diff,0);
  const finish=panel('Cierres de partido',`${windows.length} de ${games.length} partidos · C4 con reloj en segundos para todas las anotaciones`,
    `<div class="filters">${select('finishMinutes','Tramo del último cuarto',{2:'Últimos 2 minutos',3:'Últimos 3 minutos',5:'Últimos 5 minutos'},minutes)}</div>`+
    (rows.length?`<p class="end-result">Margen medio del tramo <strong class="${signClass(delta)}">${signed(delta/windows.length)}</strong></p>`+
      table(['Partido','Margen inicial','Parcial','DIF.','Margen final'],rows):nothing('Sin cierres con reloj suficiente.')));
  return `<div class="filters">${control}</div>`+grid(plot,stats)+grid(runs,finish);
}

function rotationsView(games,f) {
  const size=Number(f.groupSize||2);
  const section=f.groupPeriod||'all';
  const indexes=section==='all'?[0,1,2,3]:[Number(section)-1];
  const {lines,periods,games:count}=sharedCourt(games,size,indexes);
  const roster=new Map(playerTotals(games).map(p=>[p.name,p]));
  const players=Object.fromEntries([...roster].map(([name,p])=>[name,shirt(p)]));
  const who=roster.has(f.partner)?f.partner:'all';
  const order=f.groupSort||'seconds';
  const min=Number(f.sharedMinutes||0);
  const controls=`<div class="filters">
    ${select('groupSize','Combinaciones',{2:'Parejas',3:'Tríos',5:'Quintetos'},size)}
    ${select('partner','En pista con',{all:'Cualquier jugador',...players},who)}
    ${select('groupPeriod','Cuarto',{all:'Todos',1:'C1',2:'C2',3:'C3',4:'C4'},section)}
    ${input('sharedMinutes','Mín. minutos juntos',min)}
    ${select('groupSort','Ordenar por',{seconds:'Tiempo juntos',diff:'Mayor margen',lowest:'Menor margen',per40:'Margen por 40 min',games:'Partidos'},order)}
    </div>`;
  if (!periods) return controls+nothing('No hay rotaciones registradas para estos filtros.');
  const rank=r=>order==='lowest'?-r.diff:r[order];
  const rows=lines.filter(r=>(who==='all'||r.names.includes(who))&&(!min||r.seconds>=min*60))
    .sort((a,b)=>(rank(b)??-Infinity)-(rank(a)??-Infinity)||b.seconds-a.seconds||b.diff-a.diff);
  const note=`${count} de ${games.length} partidos · ${periods} cuartos con rotaciones · ${rows.length} combinaciones`;
  if (!rows.length) return controls+nothing('Ninguna combinación alcanza los mínimos elegidos.');
  const label=r=>names(r.names.map(n=>roster.get(n)));
  const time=r=>!r.seconds?'—':r.approx?'≈ '+number(r.seconds/60):clock(r.seconds);
  const top=rows.slice(0,8);
  const peak=Math.max(1,...top.map(r=>Math.abs(r.diff)));
  const bars=panel('Margen en pista',note+' · primeras combinaciones en el orden elegido',
    top.map(r=>`<div class="combo-bar"><span>${label(r)}<small>${time(r)} min · ${r.games} PJ</small>
      <div class="difference-scale"><span class="${r.diff<0?'is-negative':'is-positive'}" style="width:${50*Math.abs(r.diff)/peak}%"></span></div>
      <b class="${signClass(r.diff)}">${signed(r.diff)}</b></div>`).join(''));
  const render=group=>table(['Jugadores','PJ','Tramos','MIN','PF','PC','+/−','+/− / 40'],group.map(r=>
    `<tr><td class="five">${label(r)}</td><td>${r.games}</td><td>${r.stints}</td><td>${time(r)}</td><td>${r.team}</td><td>${r.opponent}</td><td>${standings(r.team,r.opponent)}</td><td>${r.per40==null?'—':standings(r.per40,0)}</td></tr>`));
  return controls+bars+panel('Rendimiento conjunto','Los grupos se solapan. Los minutos aproximados (≈) o incompletos (—) se excluyen del margen por 40 minutos. Las muestras cortas pueden dar valores extremos.',
    render(rows.slice(0,15))+(rows.length>15?`<details class="ranges"><summary>Ver las ${rows.length-15} combinaciones restantes</summary>${render(rows.slice(15))}</details>`:''));
}

export { dashboard };
function formulas(){ return `<details class="panel formula-notes"><summary>Fórmulas y cobertura</summary><dl>
      <dt>Posesiones estimadas</dt><dd>Promedio de las dos estimaciones por partido. Cada estimación usa tiros de campo intentados + 0,44 × tiros libres intentados − rebotes ofensivos + pérdidas.</dd>
      <dt>ORtg, DRtg y NetRtg</dt><dd>Puntos a favor y en contra por 100 posesiones estimadas. NetRtg es la diferencia entre ambos. El acumulado pondera por posesiones.</dd>
      <dt>Cuatro factores</dt><dd>eFG% añade medio acierto por triple anotado. TOV% divide las pérdidas entre tiros de campo intentados + 0,44 × tiros libres intentados + pérdidas. ORB% divide los rebotes ofensivos entre esos rebotes más los defensivos del rival. FTr divide los tiros libres intentados entre los tiros de campo intentados.</dd>
      <dt>TS% y tasas individuales</dt><dd>TS% divide los puntos entre 2 × (tiros de campo intentados + 0,44 × tiros libres intentados). Las tasas por 40 dividen la producción entre los minutos jugados y multiplican por 40. Un guion indica datos insuficientes o un denominador de cero.</dd>
      <dt>Comparaciones</dt><dd>Las diferencias porcentuales se expresan en puntos porcentuales. La regularidad usa la desviación típica poblacional de los valores por partido. Las posesiones individuales se estiman según la fracción de minutos en pista. Los porcentajes se calculan sobre aciertos e intentos acumulados.</dd>
      <dt>Parciales y localía</dt><dd>Los promedios por cuarto usan los cuatro cuartos reglamentarios de los partidos con parciales. La comparación por localía utiliza las fichas que indican local o visitante.</dd>
    </dl></details>`;
}
