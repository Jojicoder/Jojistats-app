// The direction the world is steered in. This is the only thing a person decides:
// what actually happens is left to chance.

export type Plan = {
  /** "growth" brings more booms and more busts; "steady" is quieter. */
  pace: "growth" | "steady"
  /** Build new things around the parks, or look after what is there. */
  building: "build" | "keep"
  /** Court big newcomers, or grow the companies already here. */
  companies: "newcomers" | "local"
}

export const PLANS: Record<number, Plan> = {
  2027: { pace: "growth", building: "keep", companies: "local" },
}

/** The plan of a season; a season without one keeps the last one chosen. */
export function planFor(season: number): Plan {
  const chosen = Object.keys(PLANS).map(Number).filter((year) => year <= season)
  return PLANS[chosen.length ? Math.max(...chosen) : Number(Object.keys(PLANS)[0])]
}

export const PLAN_LABELS = {
  pace: { growth: "Growth first", steady: "Stability first" },
  building: { build: "Build new", keep: "Look after the old parks" },
  companies: { newcomers: "Court newcomers", local: "Grow local firms" },
} as const
