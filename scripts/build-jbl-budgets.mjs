// Write public/jbl/seasons/<season>/budgets.tsv: how much each club can spend on
// in-season moves (1 rich, 0 middling, -1 poor). The engine reads it. Run once, before
// Opening Day, and commit the file: changing it mid-season would change later moves.
//
//   node scripts/build-jbl-budgets.mjs [season]

import fs from "node:fs"
import { createServer } from "vite"

const season = Number(process.argv[2] ?? "2027")
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" })
try {
  const load = (file) => server.ssrLoadModule(file)
  const { leagueBusiness } = await load("/src/components/jbl/business.ts")
  const { feeReview } = await load("/src/components/jbl/sponsorBudget.ts")
  const { jblTeamDivision } = await load("/src/api/jbl.ts")

  const read = (year) => JSON.parse(fs.readFileSync(`public/jbl/seasons/${year}/season.json`, "utf8")).schedule
  const planned = fs.readFileSync(`public/jbl/seasons/${season}/schedule.tsv`, "utf8")
  const last = leagueBusiness(season - 1, read(season - 1), jblTeamDivision)
  // The coming season's deals only need the clubs and their parks, not its dates
  const next = leagueBusiness(season, read(season - 1).map((g) => ({ ...g, finalScore: null })),
    jblTeamDivision, last, undefined, feeReview(season, `${season}-01-01`, last))
  if (!planned || next.length !== last.length) throw new Error("The season's clubs could not be worked out")

  // Last year's takings, with this year's sponsor fees in place of last year's
  const sponsors = (club) => club.contracts.reduce((sum, c) => sum + c.annualUsd, 0)
  const ranked = last.map((club) => ({
    team: club.team,
    money: club.revenue - club.income.sponsors + sponsors(next.find((c) => c.team === club.team)),
  })).sort((a, b) => b.money - a.money)

  const third = Math.round(ranked.length / 3)
  const rows = ranked.map((club, i) => `${club.team}\t${i < third ? 1 : i >= ranked.length - third ? -1 : 0}`)
  fs.writeFileSync(`public/jbl/seasons/${season}/budgets.tsv`, `${rows.join("\n")}\n`)
  console.log(ranked.map((c, i) => `${rows[i]}  $${(c.money / 1e6).toFixed(1)}M`).join("\n"))
} finally {
  await server.close()
}
