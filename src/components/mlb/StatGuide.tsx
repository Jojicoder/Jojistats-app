import ScoreHeader from "../layout/ScoreHeader"

const SECTIONS: { title: string; note?: string; stats: [string, string, string][] }[] = [
  {
    title: "Batting",
    stats: [
      ["AVG", "Batting Average", "Hits divided by at-bats. How often a hitter gets a hit."],
      ["OBP", "On-base Percentage", "How often a hitter reaches base by hit, walk or hit by pitch."],
      ["SLG", "Slugging Percentage", "Total bases per at-bat. Extra-base hits count for more."],
      ["OPS", "On-base Plus Slugging", "OBP plus SLG. A quick measure of overall hitting."],
    ],
  },
  {
    title: "Pitching",
    stats: [
      ["ERA", "Earned Run Average", "Earned runs allowed per nine innings. Lower is better."],
      ["WHIP", "Walks + Hits per Inning", "Baserunners allowed by walk or hit. Lower is better."],
      ["K/9", "Strikeouts per 9", "Strikeouts per nine innings."],
      ["IP", "Innings Pitched", ".1 and .2 mean one and two outs, not tenths."],
    ],
  },
  {
    title: "Statcast",
    note: "Player pages rank these against the rest of MLB, where 100 is best and 50 is the middle.",
    stats: [
      ["xwOBA", "Expected Weighted On-base", "What a hitter's contact, walks and strikeouts would usually produce."],
      ["Barrel %", "Barrels", "Batted balls hit hard at the best angles for extra bases."],
      ["Hard-Hit %", "Hard-Hit Rate", "Share of batted balls at 95 mph or faster."],
      ["Whiff %", "Swing and Miss", "Share of swings that miss the ball."],
    ],
  },
]

/** Shown on the Players tab before a team is chosen. */
export default function StatGuide() {
  return (
    <div className="space-y-4">
      <ScoreHeader eyebrow="Players" title="How to read the stats">
        <p className="mt-2 text-sm">Choose a team from the menu at the top to see its players.</p>
      </ScoreHeader>
      {SECTIONS.map(({ title, note, stats }) => (
        <section key={title} className="rounded-2xl bg-white p-3 shadow-sm sm:p-4">
          <h2 className="text-base font-bold text-gray-900">{title}</h2>
          {note && <p className="mt-1 text-xs text-gray-600">{note}</p>}
          <dl className="mt-3 grid gap-2 sm:grid-cols-2 sm:gap-3 xl:grid-cols-4">
            {stats.map(([key, name, meaning]) => (
              <div key={key} className="rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-black/5">
                <dt>
                  <span className="display-type text-2xl text-green-900">{key}</span>
                  <span className="ml-2 text-xs font-semibold text-gray-700">{name}</span>
                </dt>
                <dd className="mt-1 text-xs leading-5 text-gray-600">{meaning}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}
