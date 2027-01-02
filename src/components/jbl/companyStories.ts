import type { CompanyId } from "./companies"

// Fictional histories shared by the company directory and the sports desk.
// The proposals describe what companies want to do, even without a current deal.
export type CompanyStory = {
  founded: number
  signature: string
  origin: string
  proposal: string
}

const story = (founded: number, signature: string, origin: string, proposal: string): CompanyStory =>
  ({ founded, signature, origin, proposal })

export const companyStories: Record<CompanyId, CompanyStory> = {
  star: story(1978, "Night Rail 8×42", "An astronomy club needed binoculars that members could focus without taking off their gloves. A camera repairer built the first pair.", "Lend binoculars in the upper deck and let fans follow the catcher's signs under the lights."),
  air: story(1964, "Dugout Charter", "The first crew flew newspapers up the coast overnight. On the return leg they carried touring musicians and their instruments.", "Pair flights with road series and reserve room in the hold for team trunks."),
  pop: story(1983, "Cherry No. 3", "A diner owner tried three cherry syrups in vanilla soda. Customers kept asking for the third by number.", "Let families sample two new flavors and vote with their bottle caps."),
  bay: story(2013, "Pocket Change", "Two roommates kept their spare coins in a jar marked for tickets. Their banking app turned the jar into an automatic savings account.", "Let fans round up purchases into a fund for their next pair of tickets."),
  metrova: story(1971, "Last Out Express", "Airport drivers started pooling return trips for baggage handlers who missed the last train.", "Hold a shuttle until the final out, even when a game goes into extras."),
  rail: story(1926, "Siding Nine", "A dock crew rented the ninth siding at a freight terminal and shared the cost of sending half-empty cars inland.", "Invite local shippers to a game and map new freight routes over lunch."),
  riveton: story(1948, "SpanLock", "A bridge crew kept losing fasteners to the river. A machine shop nearby started making replacements overnight.", "Take builders behind the bleachers to see how thousands of fasteners support a crowd."),
  volt: story(1997, "Reserve Bank 90", "A factory blackout spoiled a full shift of work. Its electricians built a battery cabinet that could keep a production line running.", "Show facility operators how backup batteries keep a light tower on during a power cut."),
  howlr: story(2016, "Porch Pair", "A block party stretched around a corner. Two neighbors wired their speakers together so both streets could hear the band.", "Link portable speakers across a fan gathering before the gates open."),
  peak: story(1981, "Switchback Sole", "A cobbler near a trailhead kept a drawer of worn boot soles to see where hikers lost their footing.", "Take outfielders on a winter hike and compare the wear on their boots."),
  loop: story(2018, "Return Cup", "After a street festival filled a truck with discarded cups, the cleanup crew borrowed a restaurant dishwasher for the next one.", "Put return bins at every exit and publish the share of cups that come back."),
  skyzip: story(2011, "Spoke Dispatch", "Bike mechanics put spare parcels on the racks of couriers already stopping in for repairs.", "Deliver caps and jerseys ordered on game day before the first pitch."),
  citruna: story(1957, "Grove Blend", "A citrus cooperative bought a shared press for fruit too small to sell by the box.", "Offer a flight of orange and grapefruit blends at summer day games."),
  trakko: story(2017, "First Step Clip", "A sprint coach wanted to measure the first two strides separately. A former pupil fitted a sensor to a shoelace.", "Bring a base stealer to a clinic and show how much ground the first step covers."),
  cafe: story(2009, "Ferry Cold Brew", "A coffee truck parked by the morning ferry began brewing overnight to serve the entire first boat.", "Serve cold brew to fans waiting outside the gates from a neighborhood coffee truck."),
  grain: story(1946, "Long Split Roll", "Brothers working a bakery night shift cut a deeper pocket in their lunch rolls to keep the onions in.", "Bake an extra-long bun for a ballpark hot dog that can hold a double helping of onions."),
  pine: story(1968, "Birch 27", "A cabinetmaker turned leftover birch into bats for a school team. The twenty-seventh pattern stayed on the lathe.", "Develop a bat with a young hitter and offer the same balance to amateur players."),
  finfizz: story(1988, "Dockside Fry", "A fish counter next to a soda fountain borrowed a bottle of seltzer for its batter. The lighter crust became a Friday habit.", "Serve a Friday fish basket with a coupon for the frozen version."),
  wharfly: story(1976, "Wharf Pass", "Dockworkers put a retired harbor launch back in service to cut a long trip around the river bend.", "Offer a return ferry ticket timed around the game for fans across the river."),
  tide: story(2012, "Buoy Watch", "A fishing club logged the height of waves outside its inlet and shared the readings by phone.", "Send waterfront forecasts to fans planning their trip to the park."),
  brassix: story(1908, "Pattern Library", "A foundry apprentice saved the wooden molds that customers left behind. The shelves now hold patterns for machines long out of production.", "Bring a worn bearing to a game and meet a machinist who can reproduce it."),
  kilnco: story(1933, "Red Arch Brick", "A family brickyard began firing curved bricks after a glassworks needed a new furnace arch.", "Seat trade students beside furnace builders for a night of baseball and career advice."),
  torqen: story(1975, "Clickline Wrench", "A pit mechanic built a portable calibration bench in a van so garages could check their wrenches between jobs.", "Run a torque test on groundskeeping equipment for visiting mechanics."),
  elmwick: story(1986, "Second Seat", "When a storm felled an elm outside a library, a carpenter made reading benches from its trunk.", "Restore a row of old stadium seats and show fans the original paint beneath the finish."),
  pennlo: story(1924, "Extra Frames", "A printer left room for extra innings in the ledger he made for a neighborhood scorer.", "Hand out pocket scorebooks and teach first-time scorers how to record a double play."),
  lockrun: story(1919, "Gatehouse Pump", "A canal maintenance crew began repairing pumps for mill owners during the winter navigation break.", "Walk facility managers through the route rainwater takes from the infield to the river."),
  oarwell: story(1980, "Twin Blade", "A school rowing coach carved matching oars after a donated set left one side of the boat pulling harder.", "Pair family tickets with beginner rowing lessons on the river."),
  drifta: story(2014, "Towpath Bike", "Two rental shops at opposite ends of a riverside trail agreed to accept each other's bikes.", "Set up extra bike returns near the gates and offer riders a monthly pass."),
  peakora: story(2007, "Warehouse Wall", "Climbers converted the loading bays of a vacant warehouse into short practice routes.", "Build a low climbing wall for families to try before first pitch."),
  rosellea: story(1991, "First Bloom", "Flower growers started a weekly bouquet exchange to find homes for the last stems of each harvest.", "Use flowers from nearby farms for bouquets honoring record-breaking players."),
  casken: story(1963, "Orchard Reserve", "A cider maker kept a forgotten barrel after discovering how well its vinegar cut through a rich barbecue glaze.", "Serve two barrel-aged sauces side by side at a ballpark grill."),
  gallix: story(1938, "Saddle Stitch Kit", "A saddler repaired a catcher's mitt with the leather strips left over from a bridle.", "Ask a veteran fielder to help a leatherworker relace a glove in front of fans."),
  hayloft: story(1951, "Saturday Crate", "Growers sharing a shipping shed began selling mixed crates directly to families on Saturday mornings.", "Set up a produce market outside the park and take orders for weekly deliveries."),
  vexaro: story(1992, "Crosswind Jersey", "A knitting mill made its first training shirts by combining two fabrics left over from a summer order.", "Have players test different mesh patterns through a stretch of hot afternoon games."),
  lapline: story(2010, "Split Lap", "A kart club moved into a disused depot and installed timing beams at every turn.", "Match fans against players on an indoor circuit and compare their fastest corners."),
  inkwell: story(1961, "The Local Nine", "A copy editor saved the box scores cut from the late edition and bound them into a yearbook.", "Distribute a sample chapter by a local beat writer and take yearbook reservations."),
  niteon: story(1972, "Night Cue", "A neon repair shop wired a theater marquee to change color as the curtain went up.", "Use player introductions to demonstrate how quickly stadium lights can change color."),
  bramble: story(2002, "Blackberry Pocket", "A market baker made tarts small enough to carry in one hand while shoppers held a basket in the other.", "Sell a weekend tart at the park and print directions to the bakery on the wrapper."),
  unionary: story(1935, "First Counter Loan", "Shopkeepers pooled a week's receipts to help a neighbor replace a broken bakery oven.", "Help first-time merchants try a ballpark stall and meet a small-business lender."),
  blocway: story(1989, "Upper Floor", "An architect turned empty offices above a grocery into apartments and kept the grocer downstairs.", "Show visiting retailers how vacant buildings near the ballpark could house their next store."),
  regalio: story(1912, "Crown Minute", "A watchmaker built a stopwatch with a crown large enough for a timekeeper wearing gloves.", "Engrave the precise time of a record-breaking play on a limited run of watches."),
  meloon: story(1998, "Melon Scoop", "A fruit stand began freezing ripe melons into sherbet at the end of each market day.", "Send insulated carts through the stands with a summer-only sherbet flavor."),
  swivix: story(2004, "Turnplate Cleat", "A shoe repairer designed a removable sole for a team that practiced on turf and played on dirt.", "Film an infielder turning two on both surfaces with interchangeable studs."),
  ducana: story(1985, "Corner Slice", "A tiny pizzeria by a bus stop began selling folded slices to commuters with only minutes to spare.", "Give ticket holders a basil dip with their first pickup order through the app."),
  rangel: story(1979, "Pocket Transit", "A surveyor shortened a measuring rig until it could fit in a jacket pocket on site visits.", "Measure the foul lines with fans and compare the distances to the deepest part of the park."),
  boltport: story(2015, "Dock Charge", "A delivery fleet installed chargers beside loading bays to make use of the time vans spent waiting.", "Show garage operators how to share charging capacity when a crowd arrives at once."),
  roarbit: story(2013, "Last Three Outs", "A radio producer recorded late innings for night-shift workers who missed the end of the game.", "Open the final innings of a live broadcast to listeners without a subscription."),
  flareonix: story(2001, "Walkout Sync", "A touring lighting crew built a single switch to start a video clip and the stage lights on the same beat.", "Time a player's entrance video to the first beat of the walk-up music."),
  zestivo: story(1994, "Smoked Peel", "A spice merchant mixed dried citrus peel into smoked peppers for a cook at the next market stall.", "Test a ballpark-only heat level and sell small bottles at the concession stand."),
  embera: story(1970, "Foldaway Grill", "Two campers built a charcoal grill that folded flat enough to fit beneath a trunk full of equipment.", "Teach a pregame cooking class using grills that pack into the trunk of a car."),
  frostlyn: story(1954, "Cold Log", "An ice delivery company started leaving temperature cards with each shipment of ice cream.", "Show food suppliers the temperature record of a frozen delivery all the way to a stadium freezer."),
  glinta: story(1941, "Clear Booth", "A glass cutter experimented with samples after a radio announcer complained about seeing his own reflection at dusk.", "Show the same inning filmed through treated and untreated broadcast windows."),
  mistmere: story(1966, "Spring Station", "A family bottling plant added a public tap beside its spring for passing cyclists.", "Install free refill stations and track how many bottles fans refill during a homestand."),
  quillby: story(1982, "Rain Page", "A teacher tried dozens of inks to find one that would stay legible in a damp scorebook.", "Run a scoring lesson where fans can try the pens on a rain-resistant page."),
  saltwick: story(1930, "Kettle Flakes", "A salt works packed sample flakes with potato crisps. Grocers began ordering the crisps by the case.", "Give a new snack flavor its first trial at the concession counter."),
  cobaltine: story(1996, "Daylight Panel", "An arena electrician built a display that spectators could read from the sunniest seat in the building.", "Invite venue operators to test a video board from the back row at noon."),
  orchardly: story(2015, "Front Step Box", "A fruit seller took orders from neighbors on the route home from the wholesale market.", "Offer a first box of local fruit to fans who start a weekly delivery plan."),
  zephyra: story(1977, "Breeze Row", "Ventilation engineers first directed cool air beneath the seats of a crowded neighborhood theater.", "Let facility managers compare the temperature of two seating sections during a summer game."),
  hearthen: story(1984, "Warm Room Survey", "A renovation crew drew heat-loss maps for owners of drafty row houses on a single block.", "Fund equipment for nearby youth teams and introduce families to neighborhood repair crews."),
  kestrelane: story(1958, "Rain Check Cover", "A fair organizer and a broker wrote their first policy after a weekend of rain emptied the midway.", "Walk local families through what happens to travel costs after a rainout."),
  sudsora: story(1973, "Clay Lift", "A laundry near a municipal diamond saved stained fabric scraps to test new batches of soap.", "Wash a pair of clay-stained baseball pants in front of a crowd between innings."),
  pivotly: story(2016, "Gate Turn", "A theater manager needed one seat map for the ticket window and the online store.", "Demonstrate mobile ticket scanning to smaller venues during the pregame rush."),
  larkspin: story(1990, "Soft Toss", "A playground supervisor stitched a soft cover around a foam ball for children learning to catch.", "Set aside a catch area where young fans can borrow soft balls and try their first throws."),
  granitel: story(1999, "Crowd Connect", "A group of local businesses shared the cost of running fiber down their main street.", "Offer free stadium Wi-Fi and show how the network handles a full house."),
  dawnmere: story(1949, "Morning Bottle", "Dairy farmers shared a milk truck so each household on the route could get a fresh bottle before breakfast.", "Offer drinkable yogurt at morning events and take orders for home delivery."),
}
