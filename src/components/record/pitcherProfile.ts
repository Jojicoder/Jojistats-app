import { habitOf } from "./swingMotion.ts"

/** How a pitcher starts with the bases empty; with runners on everyone pitches from the set. */
export type PitchForm = "windup" | "compact" | "set"

export type ArmSlot = "over" | "threeQuarter" | "side" | "under"

/** From the simulator's arm number: 0 low .. 50 three-quarter .. 100 over the top. */
export function armSlotOf(arm: number): ArmSlot {
  return arm >= 75 ? "over" : arm >= 50 ? "threeQuarter" : arm >= 27 ? "side" : "under"
}

/** Something a pitcher does before starting his motion. */
export type SignQuirk = "none" | "behindBack" | "shake" | "breath" | "dangle" | "gloveFlap" | "cap"
/** Something that marks out his delivery. */
export type MotionQuirk = "none" | "twoStep" | "tornado" | "highKick" | "crouch" | "hop"

const SIGNS: SignQuirk[] = ["none", "behindBack", "shake", "breath", "dangle", "gloveFlap", "cap"]

/**
 * Extra time the sign quirk takes before this pitch, at 1x. `count` is the pitches seen so far in the
 * at-bat: he doesn't repeat it before every pitch, and shakes off a sign only now and then.
 */
export function quirkMs(sign: SignQuirk, count: number, habit: number) {
  if (sign === "none") return 0
  // Reading the sign with the hand behind his back is how he stands, so it is there every time.
  if (sign === "behindBack") return 400
  return (count + habit) % (sign === "shake" ? 4 : 2) === 0 ? 600 : 0
}

/**
 * Extra time at 1x for the quirks that are shown in the leg lift, which is then performed slowly
 * before the throw. With runners on he can't hang there, so they are dropped.
 */
export function liftMs(motion: MotionQuirk, runners: boolean) {
  if (runners) return 0
  return motion === "twoStep" ? 900 : motion === "tornado" || motion === "highKick" ? 750 : 0
}

/** Time spent on the motion before the delivery itself, at 1x speed. */
export function preludeMs(form: PitchForm, runners: boolean) {
  return runners ? 350 : form === "windup" ? 900 : form === "set" ? 750 : 500
}

// Keep the delivery consistent across the arsenal. Older games have no style data.
export function pitcherProfile(id: string, recorded?: number[]) {
  const unit = (trait: string) => habitOf(`${id}|${trait}`) / 2 ** 32
  const [arm = Math.round(23 + 73 * unit("slot")), tempo = Math.round(74 * unit("pace") - 32),
    kick = Math.round(22 + 68 * unit("kick")), reach = Math.round(22 + 66 * unit("stride"))] = recorded ?? []
  const slot = Math.max(-1, Math.min(1, (arm - 60) / 37))
  const pick = unit("form")
  const form: PitchForm = pick < 0.4 ? "windup" : pick < 0.72 ? "compact" : "set"
  const motionPick = unit("motion")
  const motion: MotionQuirk = motionPick < 0.34 ? "none" : motionPick < 0.48 ? "twoStep" : motionPick < 0.56 ? "tornado"
    : motionPick < 0.72 ? "highKick" : motionPick < 0.86 ? "crouch" : "hop"
  return {
    form,
    motion,
    sign: SIGNS[Math.floor(unit("sign") * SIGNS.length)],
    habit: habitOf(id),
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
