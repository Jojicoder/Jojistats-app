// Permanent player identities. An ID is issued once and never reassigned or deleted.
//
// Game files identify players only by team and name, so the registry maps those to a person:
//   - a drafted rookie (origin "draft-<season>-<prospectId>") is always a new person;
//   - otherwise the latest player who held that name on that team by that season.
// To record a transfer, add { "team": "<new team>", "from": <season> } to the player's stints.

/** @returns the player holding team + name in that season, or undefined. */
export function findPlayer(registry, { team, name, season }) {
  let found, since = -Infinity
  for (const player of registry.players) {
    if (player.name !== name) continue
    for (const stint of player.stints) {
      if (stint.team === team && stint.from <= season && stint.from >= since) [found, since] = [player, stint.from]
    }
  }
  return found
}

/** Adds unseen players to the registry (without a face yet) and returns them. */
export function register(registry, observations) {
  // Within a season, rookies go first so their game appearances resolve to them.
  const ordered = [...observations].sort((a, b) =>
    a.season - b.season || !a.origin - !b.origin || (a.team + ":" + a.name).localeCompare(b.team + ":" + b.name))
  const added = []
  for (const seen of ordered) {
    const known = seen.origin
      ? registry.players.some(player => player.origin === seen.origin)
      : findPlayer(registry, seen)
    if (known) continue
    const player = {
      id: "p" + String(registry.nextId++).padStart(5, "0"),
      name: seen.name,
      origin: seen.origin ?? null,
      born: null,
      stints: [{ team: seen.team, from: seen.season }],
    }
    registry.players.push(player)
    added.push(player)
  }
  return added
}

/** Records each player's birth season the first time the data gives an age. It never changes afterwards. */
export function recordAges(registry, observations) {
  for (const seen of [...observations].sort((a, b) => a.season - b.season)) {
    const player = seen.age ? findPlayer(registry, seen) : undefined
    if (player) player.born ??= seen.season - seen.age
  }
}

/** Compact "team:name" → [[fromSeason, id, bornSeason, skin], …] lookup bundled into the site. */
export function playerIndex(registry) {
  const index = {}
  for (const player of registry.players) {
    for (const stint of player.stints) (index[stint.team + ":" + player.name] ??= []).push([stint.from, player.id, player.born ?? null, player.face?.skin ?? null])
  }
  for (const list of Object.values(index)) list.sort((a, b) => a[0] - b[0])
  return Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b)))
}
