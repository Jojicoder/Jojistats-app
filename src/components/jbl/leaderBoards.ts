import type { JblSeasonStats } from "../../api/jbl"

export type Entry = { name: string; team: string; value: string; sort: number }
export type Board = { key: string; label: string; entries: Entry[] }

const fmtAvg = (n: number) => n.toFixed(3).replace(/^0/, "")
const fmtIp = (outs: number) => `${Math.floor(outs / 3)}.${outs % 3}`

export function leaderBoards(stats: JblSeasonStats): { batting: Board[]; pitching: Board[] } {
  const qb = stats.batters.filter((b) => b.ab + b.bb >= stats.qualifying.pa)
  const qp = stats.pitchers.filter((p) => p.outs >= stats.qualifying.outs)
  const top = (list: Entry[], dir: 1 | -1 = 1) =>
    [...list].sort((a, b) => dir * (b.sort - a.sort) || a.name.localeCompare(b.name)).slice(0, 5)

  const bat = (key: string, label: string, pool: typeof stats.batters, f: (b: (typeof stats.batters)[number]) => number, show: (n: number) => string): Board => ({
    key, label,
    entries: top(pool.map((b) => ({ name: b.name, team: b.team, sort: f(b), value: show(f(b)) }))),
  })
  const pit = (key: string, label: string, pool: typeof stats.pitchers, f: (p: (typeof stats.pitchers)[number]) => number, show: (n: number) => string, dir: 1 | -1 = 1): Board => ({
    key, label,
    entries: top(pool.map((p) => ({ name: p.name, team: p.team, sort: f(p), value: show(f(p)) })), dir),
  })
  const int = (n: number) => String(n)
  const obp = (b: (typeof stats.batters)[number]) => (b.ab + b.bb > 0 ? (b.h + b.bb) / (b.ab + b.bb) : 0)

  return {
    batting: [
      bat("hr", "Home runs", stats.batters, (b) => b.hr, int),
      bat("avg", "Batting average", qb, (b) => (b.ab ? b.h / b.ab : 0), fmtAvg),
      bat("rbi", "RBI", stats.batters, (b) => b.rbi, int),
      bat("h", "Hits", stats.batters, (b) => b.h, int),
      bat("r", "Runs", stats.batters, (b) => b.r, int),
      bat("obp", "On-base %", qb, obp, fmtAvg),
    ],
    pitching: [
      pit("era", "ERA", qp, (p) => (p.outs ? (p.er * 27) / p.outs : 99), (n) => n.toFixed(2), -1),
      pit("so", "Strikeouts", stats.pitchers, (p) => p.so, int),
      pit("w", "Wins", stats.pitchers, (p) => p.w, int),
      pit("sv", "Saves", stats.pitchers, (p) => p.sv, int),
      pit("whip", "WHIP", qp, (p) => (p.outs ? ((p.h + p.bb) * 3) / p.outs : 99), (n) => n.toFixed(2), -1),
      pit("ip", "Innings pitched", stats.pitchers, (p) => p.outs, (n) => fmtIp(n)),
    ],
  }
}
