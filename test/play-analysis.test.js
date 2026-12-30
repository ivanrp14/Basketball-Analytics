import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dashboard} from '../public/analytics-view.js';
import {gameFlow,closingScore,sharedCourt} from '../public/play-analysis.js';

const games=JSON.parse(readFileSync(new URL('../public/partidos.json',import.meta.url)));
const reus=games.find(m=>m.round===4);
const all=[0,1,2,3];

test('La J4 cuadra por cuarto, por dorsal y por tramo de cierre',()=>{
  const flow=gameFlow(reus);
  assert.equal(reus.playSource.actions,414);
  assert.deepEqual(flow.quarters.map(q=>[q.team,q.opponent]),[[24,18],[20,13],[15,20],[12,9]]);
  for (const p of reus.players) {
    assert.equal(flow.scores.reduce((sum,s)=>sum+(s.scorer===p?s.points:0),0),p.stats.pts);
  }
  assert.equal(flow.scores.at(-1).diff,11);
  const close=closingScore(flow,5);
  assert.equal(close.diff+close.before,11);
  assert.equal(flow.best.team.points,12);
  assert.equal(flow.best.opponent.points,14);
});

test('El marcador conserva la continuidad entre cuartos y separa empates de cambios de líder',()=>{
  const event=(side,points,clock='5:00')=>({side,points,clock});
  const match={players:[],teamStats:{pts:5},opponentStats:{pts:6},periods:[
    {team:2,opponent:0,events:[event('team',2)]},
    {team:2,opponent:1,events:[event('team',2),event('opponent',1)]},
    {team:0,opponent:3,events:[event('opponent',3)]},
    {team:1,opponent:2,events:[event('opponent',2),event('team',1,'0:10')]}
  ]};
  const flow=gameFlow(match);
  assert.deepEqual([flow.high,flow.low,flow.ties,flow.changes],[4,-2,1,1]);
  assert.deepEqual([flow.best.team.points,flow.best.opponent.points],[4,6]);
  assert.equal(closingScore(flow,5).diff,-1);
  assert.equal(closingScore(flow,2).diff,1);
  assert.equal(closingScore(gameFlow(games.find(m=>m.round===11)),5),null);
  delete match.periods[0].events;
  assert.equal(gameFlow(match),null);
});

test('Una pareja comparte un solo tramo aunque roten los otros tres jugadores',()=>{
  const m={players:[0,1,2,3,4,5].map(number=>({number,name:String(number)})),
    periods:[{team:3,opponent:2,events:[
      {clock:'10:00',lineup:[0,1,2,3,4]},
      {clock:'9:30',side:'team',number:0,points:3},
      {clock:'6:00',lineup:[0,1,2,3,5]},
      {clock:'2:45',side:'opponent',points:2}
    ]}]};
  const pair=()=>sharedCourt([m],2,[0]).lines.find(r=>r.names.join()==='0,1');
  assert.deepEqual([pair().seconds,pair().stints,pair().diff,pair().per40],[600,1,1,4]);
  m.playSource={origin:'FCBQ',clockPrecision:'second'};
  m.periods[0].events[2].clock=null;
  assert.equal(pair().seconds,600);
  assert.ok(sharedCourt([m],5,[0]).lines.every(r=>r.seconds===null && r.per40===null));
  m.playSource.clockPrecision='minute';
  assert.equal(pair().per40,null);
});

test('Cada canasta suma a un quinteto, diez parejas y diez tríos',()=>{
  for (const g of games.filter(m=>m.playSource)) {
    for (const size of [2,3,5]) {
      const result=sharedCourt([g],size,all);
      assert.equal(result.periods,4);
      for (const k of ['team','opponent']) {
        assert.equal(result.lines.reduce((a,r)=>a+r[k],0),g[k+'Stats'].pts*(size===5?1:10));
      }
    }
  }
});

test('Filtros de ambas vistas y estado sin jugadas',()=>{
  const render=f=>dashboard(games,{phase:'liga',...f},'Sitges','rating','points40:desc').html;
  const h=render({tab:'groups',partner:'Ivan',groupSize:'3',groupSort:'diff',sharedMinutes:'5'});
  assert.match(h,/combo-bar/);
  assert.doesNotMatch(h,/NaN|undefined|Infinity/);
  assert.match(render({tab:'runs',flowGame:reus.id}),/71–60/);
  for(const tab of ['groups','runs'])assert.match(render({tab,phase:'pretemporada'}),/No hay/);
});
