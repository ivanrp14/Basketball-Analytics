import { effectiveFG, ratio } from './stats.js';

const known = (...values) => values.every(Number.isFinite);
const total = (matches, select) => matches.reduce((sum, match) => sum + select(match), 0);

export function estimatedPossessions({ fga, fta, oreb, tov }) {
  if (!known(fga, fta, oreb, tov)) return null;
  const estimate = fga + 0.44 * fta - oreb + tov;
  return estimate > 0 ? estimate : null;
}

export function ratings(matches) {
  const eligible = matches.flatMap(({ teamStats, opponentStats }) => {
    const teamPossessions = estimatedPossessions(teamStats);
    const opponentPossessions = estimatedPossessions(opponentStats);
    if (!known(teamPossessions, opponentPossessions, teamStats.pts, opponentStats.pts)) return [];
    return [{ possessions: (teamPossessions + opponentPossessions) / 2, scored: teamStats.pts, allowed: opponentStats.pts }];
  });
  const possessions = total(eligible, (game) => game.possessions);
  const offense = ratio(total(eligible, (game) => game.scored), possessions);
  const defense = ratio(total(eligible, (game) => game.allowed), possessions);
  return { games: eligible.length, offense, defense, net: offense === null ? null : offense - defense,
    possessionsPerGame: eligible.length ? possessions / eligible.length : null };
}

export function shootingVolume({ fga, fta }) {
  return known(fga, fta) ? fga + 0.44 * fta : null;
}

export function trueShooting(stats) {
  const volume = shootingVolume(stats);
  return volume === null ? null : ratio(stats.pts, 2 * volume);
}

const factorDefinitions = [
  { label: 'eFG%', name: 'Tiro efectivo', values: ({ fgm, threeM, fga }) => known(fgm, threeM, fga) ? [fgm + 0.5 * threeM, fga] : null },
  { label: 'TOV%', name: 'Pérdidas por jugada', values: (stats) => {
    const volume = shootingVolume(stats);
    return known(volume, stats.tov) ? [stats.tov, volume + stats.tov] : null;
  } },
  { label: 'ORB%', name: 'Rebote ofensivo', values: ({ oreb }, { dreb }) => known(oreb, dreb) ? [oreb, oreb + dreb] : null },
  { label: 'FTr', name: 'Frecuencia de tiros libres', values: ({ fta, fga }) => known(fta, fga) ? [fta, fga] : null },
];

export function fourFactors(matches) {
  return factorDefinitions.map(({ label, name, values }) => {
    const comparable = matches.flatMap(({ teamStats, opponentStats }) => {
      const team = values(teamStats, opponentStats);
      const opponent = values(opponentStats, teamStats);
      return team && opponent ? [{ team, opponent }] : [];
    });
    const calculate = (side) => ratio(total(comparable, (match) => match[side][0]), total(comparable, (match) => match[side][1]));
    return { label, name, team: calculate('team'), opponent: calculate('opponent'), games: comparable.length };
  });
}

export function per40(value, seconds) {
  return known(value, seconds) && seconds > 0 ? 2400 * value / seconds : null;
}


export function onOff(games) {
  let on = 0, off = 0, seconds = 0, rest = 0, count = 0;
  for (const {match,stats} of games) {
    if (!(match.periods?.length >= 4) || !Number.isFinite(stats.plus)) continue;
    const duration = 2400 + 300 * (match.periods.length-4);
    if (!Number.isFinite(stats.min) || stats.min <= 0 || stats.min > duration) continue;
    const margin = match.teamStats.pts - match.opponentStats.pts;
    if (!Number.isFinite(margin) || (stats.min === duration && stats.plus !== margin)) continue;
    on += stats.plus;
    off += margin - stats.plus;
    seconds += stats.min;
    rest += duration - stats.min;
    count++;
  }
  const on40 = per40(on,seconds), off40 = per40(off,rest);
  return {count,seconds,rest,on40,off40,delta:on40 == null || off40 == null ? null : on40-off40};
}

export function playerMetrics(stats) {
  return { ts: trueShooting(stats), efg: effectiveFG(stats),
    points40: per40(stats.pts, stats.min), rebounds40: per40(stats.reb, stats.min), assists40: per40(stats.ast, stats.min),
    astTov: known(stats.ast, stats.tov) && stats.tov ? stats.ast / stats.tov : null };
}

export function quarterAverages(matches) {
  const withPeriods = matches.filter(({ periods }) => periods?.length >= 4);
  const quarters = [0, 1, 2, 3].map((index) => ({
    label: `C${index + 1}`,
    team: withPeriods.length ? total(withPeriods, ({ periods }) => periods[index].team) / withPeriods.length : null,
    opponent: withPeriods.length ? total(withPeriods, ({ periods }) => periods[index].opponent) / withPeriods.length : null,
  }));
  return { games: withPeriods.length, quarters };
}
