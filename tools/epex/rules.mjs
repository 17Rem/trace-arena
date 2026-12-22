// Both modes use the number of eliminations. Deaths only order equal rows
// on the scoreboard, they never break a tie for the match.
export function shouldSettle(game) {
  if (!game.mpLocalSim || game.mpLocalEnded || game.state !== 'playing') return false
  if (!Number.isFinite(game.goal) || game.goal <= 0) return false
  if (game.mpMode === 'tdm') {
    const totals = game.mpLocalTeamScores()
    return totals[0] >= game.goal || totals[1] >= game.goal
  }
  return (!game.watching && game.kills >= game.goal) || game.bots.some(b => b.mpLocalBot && b.kills >= game.goal)
}

export function outcome(mode, rows, limit, playerId, watching=false) {
  const team = mode === 'tdm'
  const scores = rows.map(r => ({ ...r }))
  const me = scores.find(r => r.id === playerId)
  if (!me && !watching) throw new Error('本地计分板中缺少玩家')
  const teamScores = [0, 0]
  if (team) for (const row of scores) teamScores[row.team] += row.kills
  const best = team ? Math.max(...teamScores) : Math.max(...scores.map(r => r.kills))
  if (best < limit) throw new RangeError('尚未达到目标击杀数')
  const leaders = scores.filter(r => r.kills === best)
  const draw = team ? teamScores[0] === teamScores[1] : leaders.length !== 1
  const winner = team || draw ? null : leaders[0].id
  const winnerTeam = !team || draw ? null : teamScores.indexOf(best)
  if(watching)return {
    mode,scores,teamScores,winner,winnerTeam,watching:true,reason:'killLimit',verdict:draw?'draw':'watch',
    title:draw?'平局':team?(winnerTeam===0?'蓝队获胜':'红队获胜'):leaders[0].nickname+' 获胜'
  }
  const won = team ? winnerTeam === me.team : winner === me.id
  return {
    mode, scores, teamScores, winner, winnerTeam,
    reason: 'killLimit',
    verdict: draw ? 'draw' : won ? 'win' : 'loss',
    title: draw ? '平局' : team ? (won ? '蓝队获胜' : '红队获胜')
      : won ? '你获得了第一名' : leaders[0].nickname + ' 获胜',
    rank: 1 + scores.filter(r => r.kills > me.kills).length,
    sharedRank: scores.some(r => r.id !== playerId && r.kills === me.kills)
  }
}
