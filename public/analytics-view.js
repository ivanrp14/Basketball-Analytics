import { fourFactors, playerMetrics, quarterAverages, ratings, trueShooting } from './analytics.js';
import { sumStats, playerTotals, ratio, effectiveFG } from './stats.js';

const formatter = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
const shortDate = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const decimal = value => value == null ? '—' : value.toLocaleString('es-ES', {minimumFractionDigits:1, maximumFractionDigits:1});
const number = (value) => value == null ? '—' : formatter.format(value).replace('-', '−');
const percent = (value) => value == null ? '—' : `${number(value)} %`;
const signed = (value) => (value > 0 ? '+' : '') + number(value);
const sample = (size) => `${size} ${size === 1 ? 'partido' : 'partidos'}`;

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
    <tbody>${rows.map((row) => `<tr><td><button type="button" class="player-link" data-player="${row.index}"><span class="player-name">${escape(row.name)}</span></button></td><td>${number(row.minutes == null ? null : row.minutes / 60)}</td>${columns.map(([key]) => `<td>${['ts', 'efg'].includes(key) ? percent(row[key]) : number(row[key])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : nothing('No hay jugadores en esta selección.')}</section>`;
}


const tabs = {general:'General', attack:'Ataque', defense:'Defensa', players:'Jugadores', compare:'Evolución'};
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
  const title = `<div class="page-heading scouting"><h1>Radiografía del equipo</h1><div><strong><em>${games.length}</em> ${games.length===1?'partido':'partidos'}</strong></div></div>`;
  const bar = `<nav class="lab-tabs" aria-label="Secciones de analítica">${Object.entries(tabs).map(([k,v])=>`<button data-lab="${k}" aria-pressed="${tab===k}">${v}</button>`).join('')}</nav>
    <section class="panel lab-controls">${filterBar(all,f)}</section>`;
  let html = nothing('No hay partidos con estos filtros. Prueba otra selección.');
  if(tab==='compare') html = compare(all,games,f);
  else if(games.length) {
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
    ${data.map(([x,y,label],i)=>`<b title="${escape(label)}" style="left:${pos(x,0)}%;bottom:${pos(y,1)}%">${i+1}</b>`).join('')}</div>
    <div class="dot-key">${data.map(([x,y,label],i)=>`<span><b>${i+1}</b> ${escape(label)} · ${number(x)} / ${number(y)}</span>`).join('')}</div>`);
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
  const paired=panel('Frente al rival',units[mode],legend(name)+rows.map(([label,k])=>`<div class="duo">${label}${pairedBars(val(a[k]),val(b[k]),Math.max(1,val(a[k]),val(b[k])))}</div>`).join(''));
  const series=dated(games).reverse();
  const stat=f.shot||'three';
  const lines=series.map(m=>[m,def?m.opponentStats:m.teamStats]);
  return select('unit','Formato',units,mode)+cards(metrics.map(([l,v])=>[l,typeof v==='string'?v:number(v)]))+grid(shotPanel,paired)+
    select('shot','Lanzamiento',{three:'Triples',two:'Dos puntos',ft:'Tiros libres',fg:'Tiros de campo'},stat)+
    grid(...['Pct',stat==='ft'||stat==='fg'?'a':'A'].map((suffix,i)=>seriesBars(i?'Intentos':'Acierto (%)',lines.map(([m,t])=>[m,t[stat+suffix]]),def?'Lanzamientos del rival':'Lanzamientos de '+escape(name))))+
    (def?comparisonTable(games.filter(win),games.filter(m=>margin(m)<0),'Victorias','Derrotas'):
    scatter('Ritmo y eficiencia',series.map(m=>{const r=ratings([m]);return [r.possessionsPerGame,r.offense,m.opponent]}),'Posesiones','ORtg'));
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

function individuals(games,players,f,sort){
  const unit=f.personal||'game',key=f.metric||'pts';
  const pool=players.filter(p=>p.games.length>=Number(f.pj||0)&&p.stats.min>=60*Number(f.minutes||0));
  const names=Object.fromEntries(pool.map(p=>[p.name,p.name]));
  const first=pool.find(p=>p.name===f.first)||pool[0];
  const rest=pool.filter(p=>p!==first);
  const second=rest.find(p=>p.name===f.second)||rest[0];
  const controls=`<div class="filters">${select('personal','Formato',{...units,forty:'Por 40 min'},unit)}${select('metric','Estadística',statsMenu,key)}${input('pj','Mín. partidos',f.pj||0)}${input('minutes','Mín. minutos totales',f.minutes||0)}
    ${first?select('first','Jugador',names,first.name):''}${second?select('second','Comparar con',Object.fromEntries(rest.map(p=>[p.name,p.name])),second.name):''}</div>`;
  if(!first)return controls+nothing('Ningún jugador alcanza estos mínimos.');
  const value=p=>individualValue(p.games,key,unit);
  const ranked=pool.map(p=>[p,value(p)]).filter(([,v])=>v!=null).sort((a,b)=>b[1]-a[1]);
  const max=Math.max(1,...ranked.map(([,v])=>Math.abs(v)));
  const ranking=panel(statsMenu[key],key==='min' ? (unit==='total'?'Minutos totales':'Minutos por partido') : 'Clasificación · '+({...units,forty:'Por 40 min'})[unit],ranked.map(([p,v])=>`<button class="rank" data-player="${players.indexOf(p)}">${escape(p.name)}<span class="meter"><span style="width:${100*Math.abs(v)/max}%"></span></span><b class="${v<0?'plus-negative':''}">${number(v)}</b></button>`).join('')||nothing('Sin valores disponibles.'));
  const axes=[['PTS','pts'],['REB','reb'],['AST','ast'],['ROB','stl'],['TAP','blk'],['T3','threeM']];
  const duel=second?panel('Cara a cara','Cada eje se ajusta al mayor valor',radar(first.name,second.name,axes.map(([l,k])=>[l,...[first,second].map(p=>individualValue(p.games,k,unit))]))):nothing('Se necesitan dos jugadores para comparar.');
  const history=first.games.filter(g=>g.match.date).sort((a,b)=>a.match.date.localeCompare(b.match.date));
  const values=first.games.map(g=>individualValue([g],key,unit)).filter(Number.isFinite);
  const mean=values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
  const sd=mean==null?null:Math.sqrt(values.reduce((t,v)=>t+(v-mean)**2,0)/values.length);
  const total=statsFor(games);
  const records=['pts','reb','ast','pir','plus'].map(k=>{
    const best=pool.flatMap(p=>p.games.map(g=>({p,g,v:g.stats[k]}))).filter(row=>row.v!=null).sort((a,b)=>b.v-a.v)[0];
    return best?`<div class="duo">${statsMenu[k]}${matchup(best.g.match,`${best.p.name} · ${best.v} vs. ${best.g.match.opponent}`)}</div>`:'';
  }).join('');
  return controls+grid(ranking,duel)+
    seriesBars(escape(first.name)+' · '+statsMenu[key],history.map(g=>[g.match,individualValue([g],key,unit)]),`Media de ${sample(values.length)} · ${number(mean)} / Desviación típica · ${number(sd)}`)+
    grid(scatter('Volumen y acierto',pool.map(p=>[individualValue(p.games,'fga',unit),trueShooting(p.stats),p.name]),'Intentos de campo','TS%'),
      panel('Récords individuales','Un partido · selección actual',records))+
    panel('Peso en el equipo','Porcentaje de minutos y puntos del equipo',legend('Minutos','Puntos')+pool.map(p=>`<div class="duo">${escape(p.name)}${pairedBars(ratio(p.stats.min,players.reduce((s,p)=>s+p.stats.min,0)),ratio(p.stats.pts,total.pts),100,percent)}</div>`).join(''))+
    playerTable(pool,sort,players);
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
