import { useMemo } from "react"
import { habitOf } from "../record/swingMotion"
import type { JblGameJson } from "../../sim/jblJsonTypes"

// How a player looks on the field, in words. The numbers are the engine's style values (from the game files,
// 2027 on); the habits are chosen from them the same way the replay does, so the page and the replay agree.
// None of it changes a result.

type Row = [label: string, value: string]

function pitcherRows(style: readonly number[]): Row[] {
  const [arm = 60, tempo = 0, kick = 50, reach = 50] = style
  const habit = habitOf(style.join(","))
  const glove = ["Glove at the chest", "Glove up by the chin", "Hands low at the belt"][habit % 3]
  const tilt = ["head tipped left", "head level", "head tipped right"][(habit >>> 4) % 3]
  const routine = ["Touches the cap", "Works the glove", "Nods to the catcher"][(habit >>> 3) % 3]
  const windup = (arm + 3 * kick + reach) % 5 < 2
  return [
    ["Arm slot", arm >= 75 ? "Over the top" : arm >= 50 ? "Three-quarters" : arm >= 27 ? "Low three-quarters" : "Sidearm"],
    ["Tempo", tempo >= 24 ? "Slow, pauses at the top of the lift" : tempo < -30 ? "Quick" : "Steady"],
    ["Leg lift", kick >= 65 ? "High" : kick < 45 ? "Low" : "Medium"],
    ["Stride", reach >= 68 ? "Long" : reach < 46 ? "Short" : "Medium"],
    ["Start", windup ? "Full windup with the bases empty" : "Straight from the set"],
    ["In the set", `${glove}, ${tilt}`],
    ["Between pitches", `${routine} now and then`],
  ]
}

function batterRows(name: string, style: readonly number[]): Row[] {
  const [stance = 0, crouch = 50, hands = 50, kick = 50, swing = 0, height = 50, bulk = 50] = style
  const waggle = ["Stands still", "Waggles the bat", "Rocks side to side", "Pumps the hands"][habitOf(name) % 4]
  return [
    ["Stance", stance > 30 ? "Open" : stance < -30 ? "Closed" : "Square"],
    ["Posture", crouch > 60 ? "Deep crouch" : crouch < 35 ? "Upright" : "Slight crouch"],
    ["Hands", hands > 60 ? "Held high" : hands < 40 ? "Held low" : "At the shoulder"],
    ["Stride", kick > 60 ? "Big leg kick" : kick < 30 ? "Toe tap" : "Small kick"],
    ["Swing", swing > 30 ? "Uppercut" : swing < -30 ? "Level and short" : "Even"],
    ["Build", `${height > 65 ? "Tall" : height < 35 ? "Short" : "Average height"}, ${bulk > 65 ? "thick" : bulk < 35 ? "slight" : "average"} build`],
    ["While waiting", waggle],
  ]
}

export default function PlayerStyleCard({ games, name, mode }: { games: JblGameJson[]; name: string; mode: "hitting" | "pitching" }) {
  const rows = useMemo(() => {
    for (let i = games.length - 1; i >= 0; i--) {
      const entry = games[i].styles?.[name]
      const style = mode === "pitching" ? entry?.pitch : entry?.bat
      if (style?.length) return mode === "pitching" ? pitcherRows(style) : batterRows(name, style)
    }
    return null
  }, [games, name, mode])
  if (!rows) return null
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <p className="mb-3 text-xs font-bold uppercase tracking-widest text-green-700">{mode === "pitching" ? "Pitching Style" : "Batting Style"}</p>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 border-b border-gray-100 pb-1.5">
            <dt className="text-[11px] font-bold uppercase tracking-widest text-gray-400">{label}</dt>
            <dd className="text-right font-semibold text-gray-800">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs leading-5 text-gray-500">How he looks in the replay. It does not change any result.</p>
    </section>
  )
}
