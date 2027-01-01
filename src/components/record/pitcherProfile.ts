import { habitOf } from "./swingMotion.ts"

// Keep the delivery consistent across the arsenal. Older games have no style data.
export function pitcherProfile(id: string, recorded?: number[]) {
  const unit = (trait: string) => habitOf(`${id}|${trait}`) / 2 ** 32
  const [arm = Math.round(23 + 73 * unit("slot")), tempo = Math.round(74 * unit("pace") - 32),
    kick = Math.round(22 + 68 * unit("kick")), reach = Math.round(22 + 66 * unit("stride"))] = recorded ?? []
  const slot = Math.max(-1, Math.min(1, (arm - 60) / 37))
  return {
    style: [arm, tempo, kick, reach],
    shapeFor(type: string) {
      const kind = type.toLowerCase()
      const bias = (trait: string) => 2 * unit(`${kind}|${trait}`) - 1
      const curve = kind === "curveball" || kind === "knuckle curve"
      const amount = kind === "slider" ? 0.12 : 0.28
      // High releases favour vertical break, with room for a sweeping curve from any slot.
      const sweep = Math.max(-1, Math.min(1, bias("sweep") - 0.35 * slot))
      return {
        late: 1 + amount * bias("break"),
        side: 1 + (curve ? 0.84 : amount) * sweep,
        vertical: 1 + amount * (0.75 * bias("vertical") + 0.25 * slot),
        arc: 1 + 0.82 * bias("crest"),
        sink: 1 + 0.35 * bias("drop"),
        flutter: 1 + 0.22 * bias("flutter"),
      }
    },
  }
}

export type PitchShape = ReturnType<ReturnType<typeof pitcherProfile>["shapeFor"]>
