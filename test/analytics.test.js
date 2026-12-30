import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dashboard,quarterDetail} from '../public/analytics-view.js';
import {readPeriod,rotations} from '../public/rotations.js';
import {playerTotals} from '../public/stats.js';
import {onOff} from '../public/analytics.js';

const games = JSON.parse(readFileSync(new URL('../public/partidos.json', import.meta.url)));
const league = games.filter(m=>m.round && m.round<=11);
const render = (tab,filters={}) => dashboard(games,{phase:'liga',tab,...filters},'Sitges','rating','points40:desc').html;

test('Parciales y dorsales de J1 a J11',()=>{
  assert.equal(new Set(league.map(m=>m.round)).size,11);
  for (const m of league) {
    assert.equal(m.periods.length,4);
    for(const side of ['team','opponent']) assert.equal(m.periods.reduce((s,q)=>s+q[side],0),m[side+'Stats'].pts);
    assert.equal(new Set(m.players.map(p=>p.number)).size,m.players.length);
    assert.ok(m.players.every(p=>/^\d+$/.test(p.number) && p.reportNumber!=null));
    assert.match(quarterDetail(m),new RegExp(m.teamStats.pts+'–'+m.opponentStats.pts));
  }
});

test('El dorsal de cada punto corresponde al partido filtrado y conserva el cero',()=>{
  const one=league.find(m=>m.round===1);
  const players=playerTotals([one]);
  assert.equal(players.find(p=>p.name==='Gabriele').number,'52');
  assert.equal(playerTotals(league).find(p=>p.name==='Gabriele').number,'1');
  const html=render('players',{opponent:one.opponent});
  assert.match(html,/data-tip="0 · Marçal .*?>0<\/b>/);
  assert.match(html,/data-tip="10 · Joan .*?>10<\/b>/);
  assert.match(html,/data-tip="52 · Gabriele .*?>52<\/b>/);
});

test('Tramo y acumulado se calculan por separado',()=>{
  const html=render('quarters',{quarter:'c3',start:11,end:11});
  assert.match(html,/22–10/);
  assert.match(html,/63–49/);
  assert.match(html,/Quintetos en pista/);
  assert.match(render('quarters',{start:1,end:1}),/Quintetos en pista/);
  const withoutEvents=games.map(m=>({...m,periods:m.periods?.map(({team,opponent})=>({team,opponent}))}));
  assert.doesNotMatch(dashboard(withoutEvents,{phase:'liga',tab:'quarters'},'Sitges','rating','points40:desc').html,/Quintetos en pista/);
});

test('J1, J2, J3 y J5 mantienen los parciales y el orden del acta',()=>{
  for (const [round,actions] of [[1,333],[2,392],[3,406],[5,379]]) {
    const m=league.find(g=>g.round===round);
    assert.equal(m.playSource.actions,actions);
    assert.equal(m.playSource.clockPrecision,'second');
    const periods=m.periods.map((_,i)=>readPeriod(m,i));
    for (const [i,data] of periods.entries()) {
      assert.ok(data?.shifts.length);
      for (const side of ['team','opponent']) {
        assert.equal(data.shifts.reduce((s,r)=>s+r[side],0),m.periods[i][side]);
      }
      assert.ok(data.shifts.every(r=>r.seconds==null || r.seconds>=0));
      if (data.shifts.every(r=>r.seconds!=null)) assert.equal(data.shifts.reduce((n,r)=>n+r.seconds,0),600);
    }
    const html=quarterDetail(m);
    assert.equal(html.match(/Solo anotaciones/g).length,4);
    assert.doesNotMatch(html,/NaN|undefined|Secuencia incompleta/);
    for (const p of m.players) {
      const points=periods.flatMap(q=>q.shots).reduce((s,e)=>s+(e.scorer===p?e.points:0),0);
      const exception=round===5 ? {Angel:6,Ignacio:9}[p.name] : undefined;
      assert.equal(points,exception??p.stats.pts);
    }
    if (round===5) assert.match(html,/Angel 6 frente a 8 y Ignacio 9 frente a 7/);
    if (round===3) {
      assert.ok(periods[0].shifts.some(s=>s.seconds===null));
      assert.ok(periods[3].plays.some(e=>e.conflict && e.clock==='7:55'));
      assert.ok(rotations([m],[3]).lines.some(r=>r.seconds===null));
    }
  }
});

test('J6 a J10 conservan los parciales, titulares y anotadores de las fichas',()=>{
  const expected=[
    [6,350,[1,7,8,13,91]],
    [7,282,[2,7,14,21,91]],
    [8,369,[1,2,7,14,91]],
    [9,408,[0,7,8,10,91]],
    [10,332,[0,5,7,8,10]]
  ];
  for (const [round,actions,starters] of expected) {
    const m=league.find(g=>g.round===round);
    assert.equal(m.playSource.actions,actions);
    assert.equal(m.playSource.starters==='substitutions',[6,8,10].includes(round));
    assert.deepEqual(m.players.filter(p=>p.started).map(p=>Number(p.number)).sort((a,b)=>a-b),starters);
    const periods=m.periods.map((_,i)=>readPeriod(m,i));
    for (const [i,q] of periods.entries()) {
      assert.ok(q?.shifts.length);
      assert.ok(q.shifts.every(s=>new Set(s.players).size===5));
      for (const side of ['team','opponent']) {
        assert.equal(q.shifts.reduce((sum,s)=>sum+s[side],0),m.periods[i][side]);
      }
    }
    const shots=periods.flatMap(q=>q.shots);
    for(const p of m.players) {
      const points=shots.reduce((sum,s)=>sum+(s.scorer===p?s.points:0),0);
      const fcbq=round===7?{Uri:24,Max:6}[p.name]:undefined;
      assert.equal(points,fcbq??p.stats.pts);
    }
    const html=quarterDetail(m);
    if (round===7) assert.match(html,/Uri 24 frente a 23 y Max 6 frente a 7/);
    assert.equal(html.includes('reconstruido a partir de los cambios'),[6,8,10].includes(round));
  }
});

test('J11 reproduce el marcador y los puntos de los once jugadores sin inventar posesiones',()=>{
  const m=league.find(m=>m.round===11);
  const periods=m.periods.map((_,i)=>readPeriod(m,i));
  const shots=periods.flatMap(p=>p.shots);
  assert.equal(shots.length,74);
  assert.equal(shots.filter(s=>s.clock===null).length,11);
  for (const p of m.players) {
    assert.equal(shots.reduce((sum,s)=>sum+(s.scorer===p?s.points:0),0),p.stats.pts);
  }
  for(const period of periods) {
    assert.equal(period.shifts.reduce((sum,s)=>sum+s.seconds,0),600);
    assert.ok(period.shifts.every(s=>s.players.length===5));
  }
  const {lines}=rotations([m],[0,1,2,3]);
  assert.equal(lines.reduce((sum,s)=>sum+s.team,0),82);
  assert.equal(lines.reduce((sum,s)=>sum+s.opponent,0),61);
  assert.ok(lines.every(s=>s.net===null));
  const html=quarterDetail(m);
  assert.match(html,/Marçal \+29 frente a \+24/);
  assert.match(html,/Uri \+10 frente a \+15/);
  assert.equal(html.match(/Solo anotaciones/g).length,4);
});

test('Diferencial de pista y banquillo ponderado por minutos',()=>{
  const match={periods:Array(4),teamStats:{pts:80},opponentStats:{pts:75}};
  const r=onOff([{match,stats:{min:600,plus:2}}]);
  assert.equal(r.on40,8);
  assert.equal(r.off40,4);
  assert.equal(r.delta,4);
  assert.equal(onOff([{match,stats:{min:2400,plus:5}}]).delta,null);
});

test('Reloj, cambios y posesiones en un periodo sintético',()=>{
  const match={players:[0,1,2,3,4,5].map(number=>({number,name:String(number)})),
    periods:[{team:3,opponent:2,possessionsTracked:true,events:[
      {clock:'10:00',lineup:[0,1,2,3,4]},
      {clock:'09:10',side:'team',number:0,points:3,endPossession:true},
      {clock:'08:55',side:'opponent',points:2,endPossession:true},
      {clock:'06:00',lineup:[5,1,2,3,4]}
    ]}]};
  const data=readPeriod(match,0);
  assert.equal(data.shots[0].scorer.number,0);
  assert.deepEqual(data.shifts.map(s=>s.seconds),[240,360]);
  assert.equal(rotations([match],[0]).lines[1].net,100);
  match.periods[0].possessionsTracked=false;
  assert.equal(rotations([match],[0]).lines[1].net,null);
  match.periods[0].events[1].number=5;
  assert.equal(readPeriod(match,0),null);
  match.periods[0].events[1].number=0;
  match.periods[0].team=8;
  assert.equal(readPeriod(match,0),null);
});
