// Background on each club. Fictional, and it changes nothing on the field.
export type TeamFacts = {
  founded: number
  home: string
  mascot: string
  rival: string
  story: string
}

const f = (founded: number, home: string, mascot: string, rival: string, story: string): TeamFacts =>
  ({ founded, home, mascot, rival, story })

export const TEAM_FACTS: Record<string, TeamFacts> = {
  "Newark Knights": f(1958, "Newark, NJ", "Sir Dash", "Brooklyn Hammers",
    "A club of rail-yard workers took the name Knights for the caps they wore, quartered like a shield."),
  "Queens Titans": f(1964, "Flushing, Queens", "Atlas", "Bronx Wolves",
    "Opened alongside a new fairground, the club wanted a name as big as the buildings around it."),
  "Brooklyn Hammers": f(1949, "Red Hook, Brooklyn", "Rivet", "Bronx Wolves",
    "Dockworkers founded the club and rang the start of each game by striking a ship plate."),
  "Bronx Wolves": f(1947, "The Bronx", "Howl", "Brooklyn Hammers",
    "Fans who waited out cold nights in packs gave the team its name before the club made it official."),
  "Harlem Eagles": f(1952, "Harlem, Manhattan", "Soar", "Bronx Wolves",
    "The first park sat below a church tower where the players watched hawks, and called them eagles."),
  "Staten Island Foxes": f(1977, "St. George, Staten Island", "Ferry Fox", "Brooklyn Hammers",
    "A fox that wandered onto the field during the first practice became the emblem."),
  "Fishtown Ferals": f(1983, "Fishtown, Philadelphia", "Scraps", "Kensington Iron",
    "Named for the stray cats of the fish market, which still find their way into the bullpen."),
  "Kensington Iron": f(1961, "Kensington, Philadelphia", "Anvil Al", "Fishtown Ferals",
    "Foundry shifts ended just in time for first pitch, and the crowd came straight from work."),
  "Germantown Colonials": f(1969, "Germantown, Philadelphia", "The Drummer", "Manayunk Runners",
    "The club takes its name from the old stone houses along its main street."),
  "Manayunk Runners": f(1988, "Manayunk, Philadelphia", "Towpath", "Germantown Colonials",
    "Founded by a running club that trained on the canal path and wanted a ball team."),
  "Fairmount Rams": f(1956, "Fairmount, Philadelphia", "Ramsey", "South Philly Stallions",
    "A ram's head carved over the first grandstand gate gave the players their name."),
  "South Philly Stallions": f(1954, "South Philadelphia", "Bronco", "Fairmount Rams",
    "Produce haulers who once drove horse carts to market started the club."),
  "Georgetown Ravens": f(1972, "Georgetown, Washington", "Quill", "Capitol Hill Senators",
    "Students and booksellers picked the raven after a favorite poem read at the first meeting."),
  "Capitol Hill Senators": f(1946, "Capitol Hill, Washington", "The Gavel", "Anacostia Kings",
    "The oldest club in the South keeps a name that once belonged to a staffers' weekend league."),
  "Anacostia Kings": f(1974, "Anacostia, Washington", "Crown", "Capitol Hill Senators",
    "Neighborhood champions of the river leagues, who called themselves Kings and then had to prove it."),
  "Alexandria Cannons": f(1966, "Old Town Alexandria", "Boomer", "Georgetown Ravens",
    "A cannon on the waterfront is still fired, quietly, after every home run."),
  "Bethesda Blaze": f(1994, "Bethesda, MD", "Ember", "Silver Spring Ghosts",
    "The newest club in the capital area let schoolchildren choose the name."),
  "Silver Spring Ghosts": f(1981, "Silver Spring, MD", "Wisp", "Bethesda Blaze",
    "Early-morning mist over the outfield made the players in white hard to see."),
}
