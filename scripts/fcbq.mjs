import {readFileSync, writeFileSync} from 'node:fs';
import {readPeriod} from '../public/rotations.js';

// Read visible text from the saved "Jugada a jugada" view. Never execute the HTML.
function actions(html) {
  const marker = />(\d+)<\/span>\s*jugades<\/div><\/div>/.exec(html);
  if (!marker) throw Error('Guarda la vista «Jugada a jugada» con todos los filtros abiertos.');
  const rows = html.slice(marker.index).split(/<div [^>]*style="flex-direction: row; (?:justify-content: center; )?align-items: (?:stretch|center); min-height: 66px;">/).slice(1);
  if (rows.length !== Number(marker[1])) throw Error('No se han podido separar todas las jugadas.');
  return rows.reverse().map(row => {
    const body = row.split('>Quart<')[0].split('>Final Quart')[0];
    return Array.from(body.matchAll(/>([^<>]+)</g), m=>m[1].trim()).filter(Boolean);
  });
}

function parse(row) {
  const period = row.findIndex(z=>/^P[1-4](?: · \d+:\d\d)?$/.test(z));
  if (period < 0) throw Error('Periodo desconocido. Revisa la ficha.');
  const index = Number(row[period][1])-1;
  const clock = row.join(' ').match(/\b\d{1,2}:\d\d\b/)?.[0] ?? null;
  if (/^(Temps mort|Tècnica de banqueta|Tècnica d['’]entrenador) · /.test(row[0])) {
    const kind=row[0].startsWith('Temps')?'timeout':row[0].includes('entrenador')?'coach':'bench';
    return {index, clock, sitges:/SITGES/i.test(row[0]), kind, points:0};
  }
  const points = Number(row.find(v=>/^\+[123]$/.test(v)) || 0);
  const away = period === (points ? 2 : 0);
  // The visiting team's avatar sometimes contributes initials before the number.
  let pos = away ? period + (clock ? 2 : 1) : period - (points ? 3 : 1);
  if (away && /^[A-ZÀ-Ü.]{1,4}$/.test(row[pos])) pos++;
  const number = row[pos];
  if (!/^\d+$/.test(number)) throw Error('Dorsal inválido en P'+(index+1));
  const result = points ? row.slice(period-2,period).map(Number) : null;
  const shot = row.join(' ').match(/\bTir (lliure|de [23]) (anotat|fallat)\b/);
  const kind = shot ? 'shot' : row.includes('Entra') ? 'in' : row.includes('Surt') ? 'out' :
    row.some(x=>x.startsWith('Falta')) ? 'foul' : row.includes('Desqualificació de partit') ? 'disqualified' : null;
  if (!kind || Boolean(points) !== (shot?.[2]==='anotat')) throw Error('Acción sin identificar en P'+(index+1));
  const value = shot ? (shot[1]==='lliure' ? 1 : Number(shot[1].at(-1))) : undefined;
  if (points && points!==value) throw Error('Puntuación incompatible con el lanzamiento.');
  return {index, clock, away, number, points, result, kind, value};
}

// A player's first recorded substitution is an exit only if they started.
// Require a complete, unambiguous set and validate every later shift below.
function recoverStarters(match, rows) {
  if (!match.players.every(p=>p.started==null) && match.playSource?.starters!=='substitutions') return false;
  const first=new Map();
  for (const row of rows) {
    const {away,number,kind}=parse(row);
    if (away!==(match.venue==='away') || !['out','in'].includes(kind)) continue;
    if (!first.has(number)) first.set(number,kind);
  }
  if (first.size!==match.players.length || !match.players.every(p=>first.has(p.number)) ||
      [...first.values()].filter(kind=>kind==='out').length!==5) {
    throw Error('Las sustituciones no identifican un único quinteto titular. Revisa el acta.');
  }
  for (const p of match.players) p.started=first.get(p.number)==='out';
  console.log('Titulares según los cambios:',match.players.filter(p=>p.started).map(p=>p.name).join(', '));
  return true;
}

function populate(match, rows) {
  const inferred=recoverStarters(match,rows);
  const court = new Set(match.players.filter(p=>p.started).map(p=>p.number));
  if (court.size!==5) throw Error('Antes de continuar, confirma los cinco titulares del primer cuarto.');
  const away = match.venue==='away';
  const score = [0,0], pts = new Map(), plus = new Map();
  let active = -1, pending, seconds = false;
  for (const q of match.periods) {
    q.events=[];
    delete q.possessionsTracked;
  }
  for (const row of rows) {
    const {index,clock,away:visitor,sitges,number,points,result,kind,value} = parse(row);
    if (clock && !clock.endsWith(':00')) seconds=true;
    const team = sitges ?? (visitor===away);
    const side = team?'team':'opponent';
    const events = match.periods[index].events;
    if (index!==active) {
      if (index!==active+1 || court.size!==5) throw Error('Falta un periodo o una sustitución.');
      active=index;
      events.push({clock:'10:00',lineup:[...court]});
    }
    if (team && (kind==='in'||kind==='out')) {
      if (pending!==undefined && pending!==clock) throw Error('Relojes incompatibles en la sustitución.');
      if (kind==='out' ? !court.delete(number) : court.has(number)) throw Error('Cambio incompatible con los jugadores en pista.');
      if (kind==='in') court.add(number);
      pending=clock;
      if (court.size===5) {
        const replacement={clock,lineup:[...court]};
        // Between quarters the rival's changes can appear before ours.
        if (clock==='10:00' && events.slice(1).every(e=>e.kind==='in'||e.kind==='out')) events[0]=replacement;
        else events.push(replacement);
        pending=undefined;
      }
      continue;
    }
    if (pending!==undefined) throw Error('Cambio incompleto en P'+(index+1));
    events.push({clock,side,number,kind,value,points});
    if (points) {
      score[Number(visitor)]+=points;
      if (score.some((v,i)=>v!==result[i])) throw Error('El marcador acumulado no cuadra.');
      if (team) {
        const tally=(pts.get(number)??0)+points;
        const reported=row.join(' ').match(/\((\d+) PTS,/);
        if (!reported || Number(reported[1])!==tally) throw Error('Acumulado individual incoherente para #'+number);
        pts.set(number,tally);
      }
      for (const n of court) plus.set(n,(plus.get(n)??0)+(team?points:-points));
    }
  }
  if (pending!==undefined || score[Number(away)]!==match.teamStats.pts || score[Number(!away)]!==match.opponentStats.pts) throw Error('Final incompleto.');
  match.playSource={origin:'FCBQ',clockPrecision:seconds?'second':'minute',actions:rows.length};
  if (inferred) match.playSource.starters='substitutions';
  for (const [i,q] of match.periods.entries()) {
    const parsed=readPeriod(match,i);
    if (!parsed) throw Error('No cuadra el parcial o el reloj en C'+(i+1));
    console.log('C'+(i+1),q.team+'–'+q.opponent,parsed.shots.length,'anotaciones,',parsed.shifts.length,'tramos');
  }
  for(const p of match.players) {
    if ((pts.get(p.number)??0)!==p.stats.pts) console.log(p.name,'PTS FCBQ',pts.get(p.number)??0,'informe',p.stats.pts);
    if (plus.get(p.number)!==p.stats.plus) console.log(p.name,'+/− FCBQ',plus.get(p.number),'informe',p.stats.plus);
  }
}

const [input,option]=process.argv.slice(2);
if(!input || (option && option!=='--apply')) throw Error('Uso: node scripts/fcbq.mjs partido.html [--apply]');
const path=new URL('../public/partidos.json',import.meta.url);
const matches=JSON.parse(readFileSync(path,'utf8'));
const html=readFileSync(input,'utf8');
const savedId=html.match(/saved from url=\(\d+\)https:\/\/www\.basquetcatala\.cat\/estadistica\/partit\/([a-f0-9-]{36})/)?.[1];
const pageId=html.match(/"matchCallIdentifier"\s*:\s*"([a-f0-9-]{36})"/)?.[1];
if (savedId && pageId && savedId!==pageId) throw Error('El enlace y la ficha identifican partidos distintos.');
const uuid=savedId ?? pageId;
const match=matches.find(m=>uuid && m.source?.endsWith('/'+uuid));
if(!match || match.periods?.length!==4 || !['home','away'].includes(match.venue)) throw Error('Se necesita una ficha conocida con cuatro parciales y localía.');
if (/<div\b[^>]*\bdata-component=["']AdvancedMatchStatsPage["'][^>]*>\s*<\/div>/i.test(html) && !/>\d+<\/span>\s*jugades/.test(html)) {
  console.error(`J${match.round} · ${match.opponent} · El HTML no contiene jugadas. No se han modificado los datos.
Abre ${match.source} y selecciona «Jugada a jugada». Cuando se vean las acciones de los cuatro cuartos, usa Ctrl+S y elige «Página web, completa».`);
  process.exit(1);
}
const rows=actions(html);
if(rows.at(-1)?.join('|')==='Falta desqualificant|PRNaN') {
  console.log('Se excluye el registro PRNaN sin jugador ni periodo válido.');
  rows.pop();
}
populate(match,rows);
console.log('J'+match.round,match.opponent,rows.length,'acciones verificadas.');
if(option==='--apply') writeFileSync(path,JSON.stringify(matches,null,2)+'\n');
