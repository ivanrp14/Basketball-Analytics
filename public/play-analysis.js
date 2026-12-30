import {readPeriod} from './rotations.js';

const seconds = clock => {
  const [m,s]=clock.split(':').map(Number);
  return 60*m+s;
};

// Only complete games can establish score margins or unanswered runs.
export function gameFlow(match) {
  if (!Array.isArray(match.periods) || match.periods.length < 4) return null;
  let team=0, opponent=0, changes=0, ties=0, leader=0;
  let run;
  const best={team:null,opponent:null};
  const scores=[], quarters=[];
  for (const [i,q] of match.periods.entries()) {
    const period=readPeriod(match,i);
    if (!period) return null;
    const start=scores.length;
    for (const s of period.shots) {
      if (s.side==='team') team+=s.points;
      else opponent+=s.points;
      const diff=team-opponent;
      if (!diff) ties++;
      else {
        const sign=Math.sign(diff);
        if (leader && sign!==leader) changes++;
        leader=sign;
      }
      const entry={...s,team,opponent,diff,index:i};
      scores.push(entry);
      if (run?.side!==s.side) run={side:s.side,points:0,first:entry};
      run.points+=s.points;
      run.last=entry;
      if (!best[s.side] || run.points>best[s.side].points) best[s.side]=run;
    }
    quarters.push({start,end:scores.length,team:q.team,opponent:q.opponent});
  }
  if (!scores.length || team!==match.teamStats.pts || opponent!==match.opponentStats.pts) return null;
  const margins=scores.map(s=>s.diff);
  return {match,scores,quarters,best,changes,ties,high:Math.max(0,...margins),low:Math.min(0,...margins)};
}

// Include shots on the boundary. Do not assign untimed or rounded shots to a window.
export function closingScore(flow,minutes) {
  if (flow.match.playSource?.clockPrecision==='minute') return null;
  const fourth=flow.scores.filter(s=>s.index===3);
  if (fourth.some(s=>!s.clock || s.conflict)) return null;
  const shots=fourth.filter(s=>seconds(s.clock)<=minutes*60);
  const pts=side=>shots.reduce((n,s)=>n+(s.side===side?s.points:0),0);
  const team=pts('team'),opponent=pts('opponent');
  const end=flow.scores[flow.quarters[3].end-1];
  return {match:flow.match,team,opponent,diff:team-opponent,before:end.diff-team+opponent,shots};
}

function combinations(names,size) {
  if (size>names.length) return [];
  if (names.length===size) return [names];
  if (!size) return [[]];
  return names.flatMap((name,i)=>combinations(names.slice(i+1),size-1).map(rest=>[name,...rest]));
}

// Track continuous overlap: substitutions of other teammates do not split a pair's minutes.
export function sharedCourt(matches,size,indexes) {
  if (![2,3,5].includes(size)) throw new RangeError('Se necesitan 2, 3 o 5 jugadores.');
  const groups=new Map();
  let periods=0,games=0;
  for (const match of matches) {
    let counted=false;
    for (const i of indexes) {
      const data=match.periods?.[i] && readPeriod(match,i);
      if (!data?.shifts.length) continue;
      if (!counted) games++;
      counted=true;
      periods++;
      const active=new Map();
      function leave(key,end) {
        const {row,start}=active.get(key);
        if (start==null || end==null) row.seconds=null;
        else if (row.seconds!=null) row.seconds+=start-end;
        active.delete(key);
      }
      for (const play of data.plays) {
        if (play.kind==='lineup') {
          const time=play.clock && !play.conflict ? seconds(play.clock) : null;
          const sets=combinations(play.players.map(p=>p.name).sort(),size);
          const next=new Map(sets.map(names=>[JSON.stringify(names),names]));
          for (const key of active.keys()) if (!next.has(key)) leave(key,time);
          for (const [key,names] of next) {
            if (active.has(key)) continue;
            if (!groups.has(key)) groups.set(key,{names,matches:new Set(),seconds:0,team:0,opponent:0,stints:0});
            const row=groups.get(key);
            row.matches.add(match);
            row.stints++;
            if (match.playSource?.clockPrecision==='minute') row.approx=true;
            active.set(key,{row,start:time});
          }
        } else if (play.points) {
          for (const {row} of active.values()) row[play.side]+=play.points;
        }
      }
      for (const key of active.keys()) leave(key,0);
    }
  }
  const lines=Array.from(groups.values(),({matches,...row})=>{
    const diff=row.team-row.opponent;
    return {...row,games:matches.size,diff,per40:row.seconds && !row.approx ? 2400*diff/row.seconds : null};
  });
  return {lines,periods,games};
}
