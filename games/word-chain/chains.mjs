// Word Chain's library (JC, Dec 17 2026: "It is 8 [words] vertical on the page. Here are two examples.
// Can you build a library of 40 combos?"). Eight words a chain; every word makes a compound word or a
// common two-word phrase with the word under it (FIRE + FLY = firefly, FLY + PAPER = flypaper...).
// One word a line, a space between: no hyphens, no spaces inside a word, letters only.
//
// JC's two examples are the warm-ups (never a daily); the 40 below are dealt one a day (logic.mjs).
// Adding a chain: put it at the END of CHAINS (the days already played keep their chain only if the
// list before it doesn't move), check every link reads as a real compound or phrase, and run the test.

const parse = (rows) => rows.map(([id, line]) => ({ id, words: line.trim().split(/\s+/) }));

export const WARMUPS = parse([
  ['pumpkin', 'Pumpkin Patch Work Out Side Kick Stand Off'],
  ['coffee', 'Coffee Table Tennis Court House Plant Food Chain'],
]);

export const CHAINS = parse([
  ['fire', 'Fire Fly Paper Back Yard Stick Shift Work'],                  // firefly, flypaper, paperback, backyard, yardstick, stick shift, shift work
  ['snow', 'Snow Ball Park Way Side Car Pool Table'],                     // snowball, ballpark, parkway, wayside, sidecar, carpool, pool table
  ['sun', 'Sun Flower Pot Hole Punch Line Dance Floor'],                  // sunflower, flowerpot, pothole, hole punch, punchline, line dance, dance floor
  ['rain', 'Rain Drop Kick Ball Game Night Light House'],                 // raindrop, drop kick, kickball, ball game, game night, nightlight, lighthouse
  ['foot', 'Foot Ball Point Guard Rail Road Trip Wire'],                  // football, ballpoint, point guard, guardrail, railroad, road trip, tripwire
  ['tea', 'Tea Cup Cake Pop Corn Bread Box Office'],                      // teacup, cupcake, cake pop, popcorn, cornbread, breadbox, box office
  ['book', 'Book Shelf Life Guard Dog House Boat Race'],                  // bookshelf, shelf life, lifeguard, guard dog, doghouse, houseboat, boat race
  ['dragon', 'Dragon Fly Wheel Chair Lift Off Shore Line'],               // dragonfly, flywheel, wheelchair, chairlift, liftoff, offshore, shoreline
  ['honey', 'Honey Bee Line Up Beat Box Car Wash'],                       // honeybee, beeline, lineup, upbeat, beatbox, boxcar, car wash
  ['water', 'Water Fall Back Pack Rat Race Track Meet'],                  // waterfall, fallback, backpack, pack rat, rat race, racetrack, track meet
  ['star', 'Star Fish Tank Top Hat Trick Shot Clock'],                    // starfish, fish tank, tank top, top hat, hat trick, trick shot, shot clock
  ['butter', 'Butter Milk Shake Up Town Hall Way Out'],                   // buttermilk, milkshake, shake-up, uptown, town hall, hallway, way out
  ['pea', 'Pea Nut Shell Fish Net Work Shop Talk'],                       // peanut, nutshell, shellfish, fishnet, network, workshop, shop talk
  ['fore', 'Fore Head Band Wagon Wheel House Party Time'],                // forehead, headband, bandwagon, wagon wheel, wheelhouse, house party, party time
  ['bird', 'Bird Brain Storm Door Bell Pepper Mint Condition'],           // birdbrain, brainstorm, storm door, doorbell, bell pepper, peppermint, mint condition
  ['sand', 'Sand Bag Pipe Line Cook Book Mark Down'],                     // sandbag, bagpipe, pipeline, line cook, cookbook, bookmark, markdown
  ['master', 'Master Key Chain Saw Dust Pan Cake Walk'],                  // master key, keychain, chainsaw, sawdust, dustpan, pancake, cakewalk
  ['jelly', 'Jelly Bean Bag Lunch Box Spring Break Fast'],                // jellybean, beanbag, bag lunch, lunchbox, box spring, spring break, breakfast
  ['corn', 'Corn Field Goal Post Card Board Room Mate'],                  // cornfield, field goal, goalpost, postcard, cardboard, boardroom, roommate
  ['basket', 'Basket Ball Hog Wash Room Key Card Shark'],                 // basketball, ball hog, hogwash, washroom, room key, key card, card shark
  ['hand', 'Hand Book Case Study Hall Pass Word Play'],                   // handbook, bookcase, case study, study hall, hall pass, password, wordplay
  ['moon', 'Moon Light Year Book Store Front Door Mat'],                  // moonlight, light-year, yearbook, bookstore, storefront, front door, doormat
  ['over', 'Over Time Out Field Day Dream Team Spirit'],                  // overtime, timeout, outfield, field day, daydream, dream team, team spirit
  ['ear', 'Ear Ring Leader Board Game Show Time Zone'],                   // earring, ringleader, leaderboard, board game, game show, showtime, time zone
  ['sweet', 'Sweet Tooth Brush Fire Place Kick Back Drop'],               // sweet tooth, toothbrush, brushfire, fireplace, placekick, kickback, backdrop
  ['head', 'Head Phone Book End Zone Out Cast Iron'],                      // headphone, phone book, bookend, end zone, zone out, outcast, cast iron
  ['gold', 'Gold Rush Hour Hand Writing Desk Top Spin'],                  // gold rush, rush hour, hour hand, handwriting, writing desk, desktop, topspin
  ['cat', 'Cat Nap Time Table Spoon Fed Up Hill'],                        // catnap, naptime, timetable, tablespoon, spoon-fed, fed up, uphill
  ['ice', 'Ice Cream Cheese Steak House Fly Trap Door'],                  // ice cream, cream cheese, cheesesteak, steakhouse, housefly, flytrap, trapdoor
  ['black', 'Black Bird Bath Room Service Dog Bone Dry'],                 // blackbird, birdbath, bathroom, room service, service dog, dog bone, bone dry
  ['super', 'Super Star Light Switch Back Stage Coach Class'],            // superstar, starlight, light switch, switchback, backstage, stagecoach, coach class
  ['relay', 'Relay Race Horse Shoe String Bean Pole Vault'],              // relay race, racehorse, horseshoe, shoestring, string bean, beanpole, pole vault
  ['hot', 'Hot Sauce Pan Handle Bar Code Name Tag'],                      // hot sauce, saucepan, panhandle, handlebar, barcode, code name, name tag
  ['sea', 'Sea Bed Rock Candy Cane Sugar Coat Hanger'],                   // seabed, bedrock, rock candy, candy cane, cane sugar, sugarcoat, coat hanger
  ['arm', 'Arm Pit Stop Watch Dog Park Bench Press'],                     // armpit, pit stop, stopwatch, watchdog, dog park, park bench, bench press
  ['petty', 'Petty Cash Cow Boy Friend Ship Yard Sale'],                  // petty cash, cash cow, cowboy, boyfriend, friendship, shipyard, yard sale
  ['tool', 'Tool Box Kite String Cheese Stick Figure Skate'],             // toolbox, box kite, kite string, string cheese, cheese stick, stick figure, figure skate
  ['lime', 'Lime Stone Wall Paper Clip Board Walk Way'],                  // limestone, stonewall, wallpaper, paper clip, clipboard, boardwalk, walkway
  ['play', 'Play Ground Floor Lamp Post Office Space Bar'],               // playground, ground floor, floor lamp, lamppost, post office, office space, space bar
  ['wind', 'Wind Mill Stone Fruit Salad Bar Bell Hop'],                   // windmill, millstone, stone fruit, fruit salad, salad bar, barbell, bellhop
]);
