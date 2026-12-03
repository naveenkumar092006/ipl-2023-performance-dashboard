const credited = new Set(["bowled", "caught", "caught and bowled", "lbw", "stumped", "hit wicket"]);
const phaseFor = (over) => over < 6 ? "Powerplay" : over < 15 ? "Middle" : "Death";
const sum = (items, get) => items.reduce((a, x) => a + get(x), 0);
const by = (items, keyOf) => {
  const map = new Map();
  items.forEach((x) => { const k = keyOf(x); map.set(k, [...(map.get(k) || []), x]); });
  return map;
};

export function buildAnalytics(data) {
  const matches = data.matches.map((m) => ({ ...m, date: new Date(`${m.date}T00:00:00Z`) }));
  const deliveries = data.deliveries.map((d) => ({ ...d, date: matches.find(m => m.id === d.matchId)?.date, phase: phaseFor(d.over) }));
  const matchMap = new Map(matches.map(m => [m.id, m]));
  const innings = [...by(deliveries, d => `${d.matchId}:${d.innings}`).entries()].map(([key, balls]) => {
    const first = balls[0], match = matchMap.get(first.matchId), batTeam = first.team;
    const totalRuns = sum(balls, d => d.total), wickets = balls.flatMap(d => d.wickets);
    const legalBalls = sum(balls, d => (d.extrasTypes.wides || 0) === 0 && (d.extrasTypes.noballs || 0) === 0 ? 1 : 0);
    const allOut = wickets.length >= 10;
    const allocatedOvers = allOut ? match.oversLimit * 6 : legalBalls;
    return { key, matchId: first.matchId, match, date: first.date, number: first.innings, team: batTeam, bowlingTeam: first.bowlingTeam, balls,
      totalRuns, batterRuns: sum(balls, d => d.runs), extras: sum(balls, d => d.extras), wickets: wickets.length,
      fours: sum(balls, d => d.runs === 4 && !d.nonBoundary ? 1 : 0), sixes: sum(balls, d => d.runs === 6 && !d.nonBoundary ? 1 : 0),
      legalBalls, overs: legalBalls / 6, runRate: legalBalls ? totalRuns / (legalBalls / 6) : 0, allOut, allocatedOvers };
  }).sort((a,b) => a.date - b.date || a.number - b.number);
  const playerBat = new Map(), playerBowl = new Map(), teamInnings = by(innings, x => x.team), venueMatches = by(matches, x => x.venue);
  const getP = (map, name) => { if (!map.has(name)) map.set(name, {name, runs:0, ballsFaced:0, fours:0, sixes:0, outs:0, bowlRuns:0, legalBalls:0, wickets:0, innings:0, matches:new Set(), dismissals:[]}); return map.get(name); };
  for (const d of deliveries) {
    const bat = getP(playerBat, d.batter); bat.runs += d.runs; bat.ballsFaced += d.extrasTypes.wides ? 0 : 1;
    bat.fours += d.runs === 4 && !d.nonBoundary ? 1 : 0; bat.sixes += d.runs === 6 && !d.nonBoundary ? 1 : 0; bat.matches.add(d.matchId);
    const bowl = getP(playerBowl, d.bowler); bowl.matches.add(d.matchId);
    bowl.bowlRuns += d.runs + (d.extrasTypes.wides || 0) + (d.extrasTypes.noballs || 0);
    bowl.legalBalls += (d.extrasTypes.wides || 0) === 0 && (d.extrasTypes.noballs || 0) === 0 ? 1 : 0;
    for (const w of d.wickets) {
      getP(playerBat, w.player_out || d.batter).outs++;
      if (credited.has((w.kind || "").toLowerCase())) { bowl.wickets++; bowl.dismissals.push(w.kind); }
    }
  }
  for (const inn of innings) for (const name of new Set(inn.balls.map(d => d.batter))) getP(playerBat, name).innings++;
  const batters = [...playerBat.values()].map(p => ({...p, matches:p.matches.size, average:p.outs ? p.runs/p.outs : null, strikeRate:p.ballsFaced ? p.runs/p.ballsFaced*100 : 0, boundaryRuns:p.fours*4+p.sixes*6}));
  const bowlers = [...playerBowl.values()].map(p => ({...p, matches:p.matches.size, overs:p.legalBalls/6, economy:p.legalBalls ? p.bowlRuns/(p.legalBalls/6) : null, average:p.wickets ? p.bowlRuns/p.wickets : null, strikeRate:p.wickets ? p.legalBalls/p.wickets : null}));
  const playerInnings = [...by(deliveries,d=>`${d.matchId}:${d.innings}:${d.batter}`).entries()].map(([key,balls])=>({key,matchId:balls[0].matchId,innings:balls[0].innings,player:balls[0].batter,team:balls[0].team,runs:sum(balls,d=>d.runs)}));
  const teamNames = [...new Set(matches.flatMap(m => m.teams))];
  const teams = teamNames.map(name => {
    const ti = teamInnings.get(name) || [], played = matches.filter(m => m.teams.includes(name));
    const won = played.filter(m => m.winner === name).length;
    const lost = played.filter(m => m.winner && m.winner !== name).length;
    const noResult = played.length - won - lost;
    const scored = sum(ti, x => x.totalRuns), concededInns = innings.filter(x => x.bowlingTeam === name);
    return {name, abbr: teamAbbr(name), matches:played.length, wins:won, losses:lost, noResults:noResult, winPct:played.length ? won/played.length*100 : 0,
      runs:scored, runsConceded:sum(concededInns, x => x.totalRuns), wicketsLost:sum(ti,x=>x.wickets), wicketsTaken:sum(concededInns,x=>x.wickets),
      avgInnings:ti.length?scored/ti.length:0, innings:ti};
  });
  const phases = ["Powerplay", "Middle", "Death"].map(phase => {
    const balls = deliveries.filter(d=>d.phase===phase);
    const legal = sum(balls,d=>(d.extrasTypes.wides||0)===0&&(d.extrasTypes.noballs||0)===0?1:0);
    const bowlingRuns = sum(balls,d=>d.runs+(d.extrasTypes.wides||0)+(d.extrasTypes.noballs||0));
    return {phase, runs:sum(balls,d=>d.total), bowlingRuns, wickets:sum(balls,d=>d.wickets.length), legalBalls:legal, runRate:legal?sum(balls,d=>d.total)/(legal/6):0,
      fours:sum(balls,d=>d.runs===4&&!d.nonBoundary?1:0), sixes:sum(balls,d=>d.runs===6&&!d.nonBoundary?1:0)};
  });
  const overs = [...by(deliveries,d=>`${d.innings}:${d.over}`).entries()].map(([key,balls])=>({key, innings:balls[0].innings, over:balls[0].over+1, runs:sum(balls,d=>d.total), wickets:sum(balls,d=>d.wickets.length)}));
  const teamMatches = teams.flatMap(t=>matches.filter(m=>m.teams.includes(t.name)).map(m=>({team:t.name,match:m,innings:innings.filter(i=>i.matchId===m.id&&i.team===t.name)})));
  const venues = [...venueMatches.entries()].map(([name,ms])=>{const ins=innings.filter(i=>i.match.venue===name), first=ins.filter(i=>i.number===1), winnersFirst=ms.filter(m=>m.winner&&ins.find(i=>i.matchId===m.id&&i.number===1)?.team===m.winner).length;return {name,matches:ms.length,avgFirst:first.length?sum(first,x=>x.totalRuns)/first.length:0,avgSecond:ins.filter(i=>i.number===2).length?sum(ins.filter(i=>i.number===2),x=>x.totalRuns)/ins.filter(i=>i.number===2).length:0,highest:Math.max(0,...ins.map(i=>i.totalRuns)),batFirstWins:winnersFirst,chaseWins:ms.filter(m=>m.winner&&ins.find(i=>i.matchId===m.id&&i.number===2)?.team===m.winner).length};}).sort((a,b)=>b.matches-a.matches);
  const topScore=[...playerInnings].sort((a,b)=>b.runs-a.runs)[0];
  const totals={matches:matches.length, innings:innings.length, runs:sum(innings,x=>x.totalRuns), wickets:sum(innings,x=>x.wickets), fours:sum(innings,x=>x.fours), sixes:sum(innings,x=>x.sixes), avgFirst:innings.filter(x=>x.number===1).length?sum(innings.filter(x=>x.number===1),x=>x.totalRuns)/innings.filter(x=>x.number===1).length:0, highestTeam:Math.max(...innings.map(x=>x.totalRuns)), highestPlayer:topScore?.runs||0, highestPlayerInfo:topScore, runRate:sum(innings,x=>x.totalRuns)/ (sum(innings,x=>x.legalBalls)/6)};
  return {matches, deliveries, innings, teams, batters, playerInnings, bowlers, phases, overs, venues, teamMatches, totals, matchMap};
}

export function teamAbbr(name) {
  return ({"Chennai Super Kings":"CSK","Gujarat Titans":"GT","Mumbai Indians":"MI","Lucknow Super Giants":"LSG","Rajasthan Royals":"RR","Royal Challengers Bangalore":"RCB","Royal Challengers Bengaluru":"RCB","Kolkata Knight Riders":"KKR","Punjab Kings":"PBKS","Kings XI Punjab":"PBKS","Delhi Capitals":"DC","Sunrisers Hyderabad":"SRH"})[name] || name.split(/\s+/).map(x=>x[0]).join("").slice(0,4).toUpperCase();
}
