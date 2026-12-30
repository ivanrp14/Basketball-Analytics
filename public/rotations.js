// Events use the remaining game clock. At equal times the input order is significant.
export function readPeriod(match, index) {
  const period = match.periods[index];
  if (!Array.isArray(period.events) || !period.events.length) return null;
  const roster = new Map(match.players.map(p => [String(p.number), p]));
  const scores = {team:0, opponent:0};
  const shots = [], shifts = [], plays = [];
  const duration = index < 4 ? 600 : 300;
  const federation = match.playSource?.origin === 'FCBQ';
  let previous = duration, start, shift;
  for (const e of period.events) {
    // Keep the acta's order. A bad substitution clock affects only adjacent stints.
    let time = null;
    if (e?.clock !== null) {
      if (!/^\d{1,2}:[0-5]\d$/.test(e?.clock)) return null;
      const [min,sec] = e.clock.split(':').map(Number);
      time = min*60 + sec;
      if (time > duration) return null;
    }
    const conflict = time != null && time > previous;
    if ((time == null || conflict) && !federation) return null;
    if (time != null && !conflict) previous = time;
    if (e.lineup) {
      if (!Array.isArray(e.lineup) || e.lineup.length !== 5) return null;
      const players = e.lineup.map(n => roster.get(String(n)));
      if (players.includes(undefined) || new Set(players).size !== 5) return null;
      if (!shift && (time !== duration || shots.length)) return null;
      plays.push({...scores,clock:e.clock,conflict,kind:'lineup',players,prior:shift?.players});
      const end = conflict ? null : time;
      if (shift) shift.seconds = start == null || end == null ? null : start-end;
      start = end;
      shift = {players, seconds:0, team:0, opponent:0, attacks:0, defenses:0};
      shifts.push(shift);
    }
    if (e.side == null && e.lineup && !e.points && !e.endPossession) continue;
    if (!['team','opponent'].includes(e.side) || ![0,1,2,3].includes(e.points)) return null;
    const scorer = e.side === 'team' && e.number != null ? roster.get(String(e.number)) : null;
    // A foul may be recorded after a substitution at the same clock reading.
    const sameClockFoul = federation && e.kind==='foul' && !e.points && time!=null &&
      shift && time===start && shifts.at(-2)?.players.includes(scorer);
    if (e.side === 'team' && e.number != null && (!scorer || (shift && !shift.players.includes(scorer) && !sameClockFoul))) return null;
    scores[e.side] += e.points;
    if (shift) {
      shift[e.side] += e.points;
      if (e.endPossession === true) shift[e.side === 'team' ? 'attacks' : 'defenses']++;
    }
    const play={...scores,clock:e.clock,conflict,side:e.side,points:e.points,scorer,players:shift?.players,kind:e.kind,number:e.number,value:e.value};
    plays.push(play);
    if (e.points) shots.push(play);
  }
  if (scores.team !== period.team || scores.opponent !== period.opponent) return null;
  if (shift) shift.seconds = start;
  return {shots, shifts, plays};
}

export function rotations(matches, indexes) {
  const groups = new Map();
  let periods = 0;
  for (const match of matches) {
    for (const i of indexes) {
      const period = match.periods?.[i];
      const data = period && readPeriod(match,i);
      if (!data?.shifts.length) continue;
      periods++;
      for (const shift of data.shifts) {
        const names = shift.players.map(p => p.name).sort();
        const key = JSON.stringify(names);
        if (!groups.has(key)) groups.set(key, {names,seconds:0,team:0,opponent:0,attacks:0,defenses:0,complete:true});
        const line = groups.get(key);
        for (const k of ['team','opponent','attacks','defenses']) line[k] += shift[k];
        line.seconds = line.seconds == null || shift.seconds == null ? null : line.seconds + shift.seconds;
        if (match.playSource?.clockPrecision==='minute') line.approx = true;
        if (period.possessionsTracked !== true) line.complete = false;
      }
    }
  }
  const lines = [...groups.values()].sort((a,b) => b.seconds-a.seconds);
  for (const row of lines) {
    row.offense = row.complete && row.attacks ? 100*row.team/row.attacks : null;
    row.defense = row.complete && row.defenses ? 100*row.opponent/row.defenses : null;
    row.net = row.offense != null && row.defense != null ? row.offense-row.defense : null;
  }
  return {periods, lines};
}
