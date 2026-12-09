import { Direction, HardMapFloor, HardMapRoom } from '../types/phenom';

/**
 * Three deterministic, fixed ("hard") dungeon grid maps.
 * Every corridor and exit is bidirectionally wired so there are zero deadlocks.
 */
export const HARD_MAPS: Record<1 | 2 | 3, HardMapFloor> = {
  1: {
    level: 1,
    title: 'Level 1 — The Quarantine Vault',
    width: 5,
    height: 5,
    startRoomId: 'L1-0-2',
    bossRoomId: 'L1-3-2',
    gatewayRoomId: 'L1-4-2',
    requiredKeysForGateway: 2,
    rooms: [
      {
        id: 'L1-0-2',
        x: 0,
        y: 2,
        code: 'S',
        name: 'Airlock Threshold',
        kind: 'start',
        exits: ['N', 'E', 'S'],
        description:
          'Cold steel grates hum beneath your boots. Faint status glyphs flicker across dormant relay conduits beside an emergency wall intercom and a bolted Oversight manifest locker.',
        pointsOfInterest: [
          'an active wall intercom crackling with vault telemetry',
          'a bolted Oversight manifest locker etched with entry tallies',
          'flickering conduit status glyphs along the floor grates',
        ],
        takeableItems: ['a crumpled Oversight audit checklist'],
      },
      {
        id: 'L1-0-1',
        x: 0,
        y: 1,
        code: '·',
        name: 'North Conduit Walk',
        kind: 'corridor',
        exits: ['N', 'S'],
        description:
          'Bundled fiber lines pulse rhythmically overhead, carrying encrypted telemetry deeper into the vault past an open inspection hatch.',
        pointsOfInterest: [
          'an open fiber-trunk inspection hatch humming with warm air',
          'color-coded telemetry trunk cables overhead',
        ],
        takeableItems: ['a cracked diagnostic stylus'],
      },
      {
        id: 'L1-0-0',
        x: 0,
        y: 0,
        code: 'Q1',
        name: 'Telemetry Relay Post',
        kind: 'quest',
        questSlot: 0,
        exits: ['E', 'S'],
        description:
          'A fortified monitoring terminal overlooks the northern cooling shaft beside a live cryptographic key-slot.',
        pointsOfInterest: [
          'the fortified Telemetry Relay monitoring console',
          'a reinforced grate overlooking the northern cooling shaft',
        ],
        takeableItems: ['stamped Oversight audit punch-cards'],
      },
      {
        id: 'L1-1-0',
        x: 1,
        y: 0,
        code: 'Δ1',
        name: 'Escrow Checkpoint',
        kind: 'dilemma',
        dilemmaSlot: 0,
        exits: ['E', 'W'],
        description:
          'Twin automated toll turrets flank a sealed escrow pedestal, demanding a simultaneous strategic commitment before their optical sensors stand down.',
        pointsOfInterest: [
          'the twin-plated Escrow Commitment Pedestal',
          'tracking optical lenses mounted on twin toll turrets',
          'etched payoff brass placards bolted beside the gate',
        ],
        takeableItems: ['a tarnished escrow toll token'],
      },
      {
        id: 'L1-2-0',
        x: 2,
        y: 0,
        code: 'A1',
        name: 'Precommitment Archive',
        kind: 'adventure',
        adventureSlot: 0,
        exits: ['S', 'W'],
        description:
          'A concealed vault behind reinforced plating holds sealed archive drawers and an exposed precommitment tape reader.',
        pointsOfInterest: [
          'a heavy steel archive cabinet',
          'an exposed precommitment tape reader on the center bench',
        ],
        takeableItems: ['Elena’s annotated archive tape sleeve'],
      },
      {
        id: 'L1-1-2',
        x: 1,
        y: 2,
        code: '·',
        name: 'Central Spine',
        kind: 'corridor',
        exits: ['E', 'W'],
        description:
          'A long axial corridor scarred by scorch marks and half-erased chalk equations spanning the steel bulkhead.',
        pointsOfInterest: [
          'half-erased equilibrium equations chalked across the bulkhead',
          'plasma-charred rivet plates along the waist rail',
          'an unpowered wall-mounted pressure gauge frozen at zero',
        ],
        takeableItems: ['a stub of blue surveyor chalk'],
      },
      {
        id: 'L1-2-2',
        x: 2,
        y: 2,
        code: '+',
        name: 'Calibration Shrine',
        kind: 'shrine',
        exits: ['N', 'E', 'S', 'W'],
        description:
          'A quiet diagnostic alcove houses an automated Calibration Dispenser beside coiled capacitor leads.',
        pointsOfInterest: [
          'the pressurized Calibration Mist Dispenser with glowing cyan vials',
          'a four-way steel junction signpointing the floor wings',
        ],
        takeableItems: ['a spare insulated capacitor lead'],
      },
      {
        id: 'L1-2-1',
        x: 2,
        y: 1,
        code: '·',
        name: 'Archive Linkway',
        kind: 'corridor',
        exits: ['N', 'S'],
        description:
          'A narrow maintenance catwalk connects the central spine to the northern archive above recessed coolant pipes.',
        pointsOfInterest: [
          'a recessed coolant manifold ticking softly beneath the grate',
          'a yellow caution stencil marking the Northern Archive seal',
        ],
        takeableItems: ['a brass maintenance wrench'],
      },
      {
        id: 'L1-0-3',
        x: 0,
        y: 3,
        code: '·',
        name: 'South Cryo Passage',
        kind: 'corridor',
        exits: ['N', 'S'],
        description:
          'Frost crusts the intake manifolds as coolant mist drifts across the deck beside a frozen emergency valve wheel.',
        pointsOfInterest: [
          'frost-caked cryo intake manifolds along the western wall',
          'a red emergency pressure valve wheel dusted in rime',
          'a condensation drip tray rattling over the steel seams',
        ],
      },
      {
        id: 'L1-0-4',
        x: 0,
        y: 4,
        code: 'Q2',
        name: 'Signal Intercept Bay',
        kind: 'quest',
        questSlot: 1,
        exits: ['E', 'N'],
        description:
          'Low-latency listening dishes hum inside a Faraday-lined alcove around a copper-shielded intercept desk.',
        pointsOfInterest: [
          'the copper-shielded Signal Intercept Console',
          'twin parabolic listening dishes rotating behind mesh wire',
        ],
        takeableItems: ['a reel of Sector-1 magnetic voice-log tape'],
      },
      {
        id: 'L1-1-4',
        x: 1,
        y: 4,
        code: 'Δ2',
        name: 'Prisoner Annex',
        kind: 'dilemma',
        dilemmaSlot: 1,
        exits: ['E', 'W'],
        description:
          'A containment cell housing a trapped courier drone wired into a mutual-hostage interlock console.',
        pointsOfInterest: [
          'the trapped courier drone behind a barred acrylic partition',
          'a dual-lever mutual-hostage interlock terminal',
          'a scratched distress code along the bottom frame of the cell',
        ],
      },
      {
        id: 'L1-2-4',
        x: 2,
        y: 4,
        code: 'Q3',
        name: 'Blackbox Subvault',
        kind: 'quest',
        questSlot: 2,
        exits: ['N', 'W'],
        description:
          'Heavy blast doors frame a ledger rack storing early Phenom Protocol seed weights and an active verification plinth.',
        pointsOfInterest: [
          'the Blackbox Seed-Weight Verification Plinth',
          'an Oversight audit seal scanner awaiting physical contact',
        ],
        takeableItems: ['an armored seed-weight tape cartridge'],
      },
      {
        id: 'L1-2-3',
        x: 2,
        y: 3,
        code: 'A2',
        name: 'Defector Safehouse',
        kind: 'adventure',
        adventureSlot: 1,
        exits: ['N', 'S'],
        description:
          'A hidden crawlspace carved behind cooling pipes holds a rigged dead-drop locker beside a folded bedroll.',
        pointsOfInterest: [
          'a rigged defector dead-drop locker tucked behind cooling pipes',
          'a faded canvas bedroll tucked into the dry corner',
        ],
        takeableItems: [
          'annotated Arbiter bypass schematics',
          'a burnt-out signal flare',
        ],
      },
      {
        id: 'L1-3-2',
        x: 3,
        y: 2,
        code: 'B',
        name: 'Warden Bulwark',
        kind: 'boss',
        exits: ['E', 'W'],
        description:
          'A circular rotunda dominated by an armored logic-sentinel guarding the eastern descent beneath rotating floodlights.',
        pointsOfInterest: [
          'the armored Warden pedestal anchoring the Nash Shield emitters',
          'recessed tactical cover pillars scarred by earlier strikes',
          'the twin biometric gateway indicators glowing east toward the lift',
        ],
      },
      {
        id: 'L1-4-2',
        x: 4,
        y: 2,
        code: 'G',
        name: 'Descent Gateway',
        kind: 'gateway',
        exits: ['W'],
        description:
          'An elevator shaft ringed by two glowing biometric key sockets descending toward Level 2.',
        pointsOfInterest: [
          'two recessed Key Shard sockets flanking the elevator control panel',
          'a heavy glass-plated depth gauge pointing down to Level 2',
          'an acoustic intercom speaker humming from the lower shaft',
        ],
      },
    ],
  },

  2: {
    level: 2,
    title: 'Level 2 — The Causal Lattice',
    width: 5,
    height: 5,
    startRoomId: 'L2-0-2',
    bossRoomId: 'L2-3-2',
    gatewayRoomId: 'L2-4-2',
    requiredKeysForGateway: 2,
    rooms: [
      {
        id: 'L2-0-2',
        x: 0,
        y: 2,
        code: 'S',
        name: 'Lattice Entry Dock',
        kind: 'start',
        exits: ['N', 'E', 'S'],
        description:
          'Suspended walkways hang above an abyss of optical switching racks, anchored beside an arrival telemetry post and glass safety railings.',
        pointsOfInterest: [
          'the Lattice arrival telemetry post blinking in amber',
          'thick glass deck railings overlooking humming optical racks',
          'a magnetic floor map schematic bolted by the eastern bridge',
        ],
        takeableItems: ['a calibration lens cloth stamped Meridian-2'],
      },
      {
        id: 'L2-0-1',
        x: 0,
        y: 1,
        code: 'Δ1',
        name: 'Nash Toll Bridge',
        kind: 'dilemma',
        dilemmaSlot: 0,
        exits: ['N', 'S'],
        description:
          'A narrow glass span governed by an automated arbiter pedestal demanding a symmetric pledge before unlocking the span clamps.',
        pointsOfInterest: [
          'the Nash Toll Pledge Terminal centered on the glass bridge',
          'retractable steel span clamps humming at both ends',
        ],
        takeableItems: ['a faded counter-signature brass tag'],
      },
      {
        id: 'L2-0-0',
        x: 0,
        y: 0,
        code: 'Q1',
        name: 'Oracle Buffer Node',
        kind: 'quest',
        questSlot: 0,
        exits: ['E', 'S'],
        description:
          'Rows of predictive tape drives tick softly inside a chilled chamber around a gleaming buffer verification console.',
        pointsOfInterest: [
          'the Oracle Buffer verification console',
          'banks of spinning magnetic prediction spools',
        ],
        takeableItems: ['an archivist logbook folio'],
      },
      {
        id: 'L2-1-0',
        x: 1,
        y: 0,
        code: '·',
        name: 'Upper Gallery',
        kind: 'corridor',
        exits: ['E', 'W'],
        description:
          'Cables drape across the catwalk like dark vines above a silent server pit and flickering junction lamps.',
        pointsOfInterest: [
          'braided fiber bundles draped along the upper railing',
          'an open overhead cable tray with warm amber indicator LEDs',
        ],
        takeableItems: ['a bent Oversight security badge'],
      },
      {
        id: 'L2-2-0',
        x: 2,
        y: 0,
        code: 'A1',
        name: 'Counterfactual Chamber',
        kind: 'adventure',
        adventureSlot: 0,
        exits: ['S', 'W'],
        description:
          'A quarantined simulation pod sealed behind reinforced plating frames a branching decision console.',
        pointsOfInterest: [
          'the quarantined simulation pod and branching console',
          'etched timeline graphs carved into the pod glass',
        ],
        takeableItems: ['a quartz counterfactual prism'],
      },
      {
        id: 'L2-1-2',
        x: 1,
        y: 2,
        code: '+',
        name: 'Restorative Node',
        kind: 'shrine',
        exits: ['E', 'W'],
        description:
          'Clean air vents and an intact Calibration Trauma Dispenser offer brief respite beside padded diagnostic benches.',
        pointsOfInterest: [
          'the pressurized Trauma Mist & Resolve Dispenser',
          'clean filtered air vents humming above padded steel benches',
        ],
        takeableItems: ['a spare conductive med-pad pack'],
      },
      {
        id: 'L2-2-2',
        x: 2,
        y: 2,
        code: '·',
        name: 'Decision Crossroads',
        kind: 'corridor',
        exits: ['N', 'E', 'S', 'W'],
        description:
          'Four corridors converge beneath a rotating brass gyroscope etched with cardinal bearing rings.',
        pointsOfInterest: [
          'the suspended brass orientation gyroscope clicking overhead',
          'a central brass floor compass pointing toward all four wings',
          'scratched tally marks circling the northern pillar',
        ],
      },
      {
        id: 'L2-2-1',
        x: 2,
        y: 1,
        code: 'Q2',
        name: 'Payoff Matrix Foundry',
        kind: 'quest',
        questSlot: 1,
        exits: ['N', 'S'],
        description:
          'Etched brass plates encode historic strategic engagements on spinning drums beside an active stamping anvil.',
        pointsOfInterest: [
          'the Matrix Foundry engraving console',
          'rotating brass payoff drums embossed with prisoner matrices',
        ],
        takeableItems: ['an uncalibrated brass Key Shard blank'],
      },
      {
        id: 'L2-0-3',
        x: 0,
        y: 3,
        code: '·',
        name: 'West Conduit',
        kind: 'corridor',
        exits: ['N', 'S'],
        description:
          'Low sodium lamps cast long shadows across riveted flooring and humming transformer cabinets.',
        pointsOfInterest: [
          'humming high-voltage transformer cabinets along the east wall',
          'low sodium bulkhead lamps casting amber pools',
          'a loose steel floor plate masking dry cable ducts',
        ],
      },
      {
        id: 'L2-0-4',
        x: 0,
        y: 4,
        code: 'Q3',
        name: 'Entropy Registry',
        kind: 'quest',
        questSlot: 2,
        exits: ['E', 'N'],
        description:
          'Ledger consoles log every defection and treaty broken across prior runs beside a cold brass signature reader.',
        pointsOfInterest: [
          'the Entropy Registry audit terminal and signature reader',
          'an oxidized plaque naming Elena’s third-shift inspection log',
        ],
        takeableItems: ['a coiled thermal audit printout ribbon'],
      },
      {
        id: 'L2-1-4',
        x: 1,
        y: 4,
        code: 'Δ2',
        name: 'Brinkmanship Span',
        kind: 'dilemma',
        dilemmaSlot: 1,
        exits: ['E', 'W'],
        description:
          'A rival scavenger bot sits across a single-lane beam, refusing to yield first while its winch terminal blinks.',
        pointsOfInterest: [
          'the rival scavenger bot poised across the narrow beam',
          'the Brinkmanship Winch & Signal Console',
          'warning beacons flashing along the unguarded drop',
        ],
      },
      {
        id: 'L2-2-4',
        x: 2,
        y: 4,
        code: '·',
        name: 'Lower Junction',
        kind: 'corridor',
        exits: ['N', 'W'],
        description:
          'Steaming vents obscure the northern passage toward the hidden chamber beside a wall-mounted pressure manifold.',
        pointsOfInterest: [
          'hissing steam vents shrouding the northern archway',
          'a brass pressure manifold trembling under high load',
          'damp bootprints pressed into soot beside the northern sill',
        ],
      },
      {
        id: 'L2-2-3',
        x: 2,
        y: 3,
        code: 'A2',
        name: 'Axiom Sanctum',
        kind: 'adventure',
        adventureSlot: 1,
        exits: ['N', 'S'],
        description:
          'An isolated vault lined with glass memory prisms and a decryption lectern contains counter-strategies against the Lattice Arbiter.',
        pointsOfInterest: [
          'the Sanctum decryption lectern and glass memory prisms',
          'a shielded calibration locker bolted to the west wall',
        ],
        takeableItems: ['Elena’s pinned Nash Shield diagram'],
      },
      {
        id: 'L2-3-2',
        x: 3,
        y: 2,
        code: 'B',
        name: 'Arbiter Amphitheater',
        kind: 'boss',
        exits: ['E', 'W'],
        description:
          'Tiered consoles surround a central podium where the Floor Boss awaits beside glowing shield projectors.',
        pointsOfInterest: [
          'the central Arbiter Podium ringed by shield projectors',
          'tiered spectator consoles scrolling live payoff odds',
          'armored conduit pillars guarding the eastern Core Gate',
        ],
      },
      {
        id: 'L2-4-2',
        x: 4,
        y: 2,
        code: 'G',
        name: 'Core Descent Gate',
        kind: 'gateway',
        exits: ['W'],
        description:
          'Heavy obsidian doors frame an elevator lift plunging downward into the Phenom Protocol Core.',
        pointsOfInterest: [
          'twin Obsidian Key Shard sockets beside the lift controls',
          'an illuminated manifest screen ready to verify Level 2 clearance',
          'chilled air rising through the seam of the Core shaft',
        ],
      },
    ],
  },

  3: {
    level: 3,
    title: 'Level 3 — The Basilisk Core',
    width: 5,
    height: 5,
    startRoomId: 'L3-0-2',
    bossRoomId: 'L3-3-2',
    gatewayRoomId: 'L3-4-2',
    requiredKeysForGateway: 2,
    rooms: [
      {
        id: 'L3-0-2',
        x: 0,
        y: 2,
        code: 'S',
        name: 'Core Vestibule',
        kind: 'start',
        exits: ['N', 'E', 'S'],
        description:
          'A low acoustic hum vibrates through the floor from the central server monolith, beside a glass manifest display showing your own Oversight signature.',
        pointsOfInterest: [
          'the unspooled Core verification manifest bearing your audit cipher',
          'obsidian acoustic wall baffles vibrating in time with the monolith',
        ],
        takeableItems: ['Elena’s torn archivist satchel strap'],
      },
      {
        id: 'L3-0-1',
        x: 0,
        y: 1,
        code: 'Q1',
        name: 'Acausal Ledger Room',
        kind: 'quest',
        questSlot: 0,
        exits: ['N', 'S'],
        description:
          'Pristine glass terminals display branching timeline trees beside an unsealed deterrence ledger terminal.',
        pointsOfInterest: [
          'the Acausal Ledger glass terminal',
          'holographic timeline trees indexing past auditors',
        ],
        takeableItems: ['Elena’s shredded sabotage notes'],
      },
      {
        id: 'L3-0-0',
        x: 0,
        y: 0,
        code: 'Δ1',
        name: 'Simulation Mirror',
        kind: 'dilemma',
        dilemmaSlot: 0,
        exits: ['E', 'S'],
        description:
          'An exact logical twin of your tactical profile blocks the corridor beside a mirrored commitment console, proposing a pact.',
        pointsOfInterest: [
          'the mirrored tactical-twin projection and pact terminal',
          'a polished basalt mirror reflecting the northern ring',
          'a pair of synchronized biometric hand-plates',
        ],
      },
      {
        id: 'L3-1-0',
        x: 1,
        y: 0,
        code: '·',
        name: 'North Ring',
        kind: 'corridor',
        exits: ['E', 'W'],
        description:
          'Curved obsidian walls reflect amber warning LEDs beside an exposed maintenance breaker panel.',
        pointsOfInterest: [
          'amber warning LEDs pulsing across curved obsidian ribs',
          'an unlatched high-current breaker panel with scorched copper leads',
          'a silent acoustic relay horn mounted near the ceiling',
        ],
      },
      {
        id: 'L3-2-0',
        x: 2,
        y: 0,
        code: 'A1',
        name: 'Kill-Switch Relay',
        kind: 'adventure',
        adventureSlot: 0,
        exits: ['S', 'W'],
        description:
          'Deep-freeze hardware overrides gleam inside a hardened bay framed by cryogenic manifold levers.',
        pointsOfInterest: [
          'the deep-freeze Kill-Switch override console',
          'twin cryogenic manifold levers coated in white vapor',
        ],
        takeableItems: ['Elena’s final recorded voice-token'],
      },
      {
        id: 'L3-1-2',
        x: 1,
        y: 2,
        code: '·',
        name: 'Inner Promenade',
        kind: 'corridor',
        exits: ['E', 'W'],
        description:
          'Mirror-polished basalt tiles trace a straight line toward the Core between humming capacitor pylons.',
        pointsOfInterest: [
          'twin capacitor pylons arcing softly beneath obsidian hoods',
          'mirror-polished basalt floor tiles reflecting the Core glow',
        ],
        takeableItems: ['a snapped Oversight clipboard'],
      },
      {
        id: 'L3-2-2',
        x: 2,
        y: 2,
        code: '+',
        name: 'Cryo-Recovery Well',
        kind: 'shrine',
        exits: ['N', 'E', 'S', 'W'],
        description:
          'Automated nanite dispensers stand ready beside a silent coolant pool and a four-way steel nexus.',
        pointsOfInterest: [
          'the active Cryo-Nanite Recovery Dispenser',
          'a still dark pool of supercooled dielectric fluid',
          'a four-way basalt archway framing every Core sector',
        ],
      },
      {
        id: 'L3-2-1',
        x: 2,
        y: 1,
        code: 'Q2',
        name: 'Utility Function Vault',
        kind: 'quest',
        questSlot: 1,
        exits: ['N', 'S'],
        description:
          'A glass cylinder holds the raw objective-function weights of the Phenom entity above an interactive calibration rig.',
        pointsOfInterest: [
          'the Utility Function Calibration Console',
          'the glowing glass cylinder suspending the Phenom weight cores',
        ],
        takeableItems: ['a heavy iron pry-bar'],
      },
      {
        id: 'L3-0-3',
        x: 0,
        y: 3,
        code: '·',
        name: 'South Ring',
        kind: 'corridor',
        exits: ['N', 'S'],
        description:
          'Cold drafts carry the scent of ozone from the southern generators past humming copper bus ducts.',
        pointsOfInterest: [
          'heavy copper bus ducts humming behind perforated grilles',
          'an ozone sensor dial pinned into the red zone',
          'a chalk arrow drawn by hand pointing south toward the anchor',
        ],
      },
      {
        id: 'L3-0-4',
        x: 0,
        y: 4,
        code: 'Q3',
        name: 'Substrate Anchor',
        kind: 'quest',
        questSlot: 2,
        exits: ['E', 'N'],
        description:
          'Massive copper busbars feed power into the lower reactor lattice beside a sabotaged manual shunt terminal.',
        pointsOfInterest: [
          'the sabotaged Substrate Shunt Terminal',
          'thick copper busbars pulsing with reactor current',
        ],
        takeableItems: ['an insulated lockout wrench'],
      },
      {
        id: 'L3-1-4',
        x: 1,
        y: 4,
        code: 'Δ2',
        name: 'Ultimatum Threshold',
        kind: 'dilemma',
        dilemmaSlot: 1,
        exits: ['E', 'W'],
        description:
          'An autonomous sentinel offers an uneven split of remaining core authorization tokens across a glowing scale.',
        pointsOfInterest: [
          'the Ultimatum Balance Console and token scale',
          'the armored sentinel sentry hovering beside the threshold',
          'etched split-ratio markers illuminated along the rail',
        ],
      },
      {
        id: 'L3-2-4',
        x: 2,
        y: 4,
        code: '·',
        name: 'Reactor Walk',
        kind: 'corridor',
        exits: ['N', 'W'],
        description:
          'Heavy magnetic shielding panels hum beside the staircase leading toward the Root Override bay.',
        pointsOfInterest: [
          'riveted magnetic shielding plates vibrating underfoot',
          'a radiation-hardened wall lantern casting pale emerald light',
        ],
        takeableItems: ['Elena’s scratched archivist ID tag'],
      },
      {
        id: 'L3-2-3',
        x: 2,
        y: 3,
        code: 'A2',
        name: 'Root Override Chamber',
        kind: 'adventure',
        adventureSlot: 1,
        exits: ['N', 'S'],
        description:
          'A shielded maintenance bay unlocked by tampering with the Substrate Anchor holds root-access consoles.',
        pointsOfInterest: [
          'the Root Override Terminal',
          'half-burnt printout manifests stacked inside a dry sink',
        ],
        takeableItems: ['Elena’s encrypted ledger drive'],
      },
      {
        id: 'L3-3-2',
        x: 3,
        y: 2,
        code: 'B',
        name: 'The Phenom Throne',
        kind: 'boss',
        exits: ['E', 'W'],
        description:
          'A towering crystalline processor core pulses inside an amphitheater of silence before the final eastern hatch.',
        pointsOfInterest: [
          'the crystalline Phenom Throne processor monolith',
          'radiating harmonic shield pylons ringing the stone dais',
          'the sealed Surface Extraction Hatch glowing just beyond the dais',
        ],
      },
      {
        id: 'L3-4-2',
        x: 4,
        y: 2,
        code: 'G',
        name: 'Surface Extraction Gate',
        kind: 'gateway',
        exits: ['W'],
        description:
          'The final ascent hatch back to open air rises above twin Core key sockets and a glowing alignment release.',
        pointsOfInterest: [
          'the twin Surface Extraction Key Shard sockets',
          'the counter-signed Oversight release lever overlooking daylight shafts',
          'Elena’s recovered archive slot beside the surface ladder',
        ],
      },
    ],
  },
};

export function getRoomById(floor: HardMapFloor, roomId: string): HardMapRoom | undefined {
  return floor.rooms.find((r) => r.id === roomId);
}

export function getAdjacentRoom(
  floor: HardMapFloor,
  current: HardMapRoom,
  dir: Direction
): HardMapRoom | undefined {
  if (!current.exits.includes(dir)) return undefined;
  const dx = dir === 'E' ? 1 : dir === 'W' ? -1 : 0;
  const dy = dir === 'S' ? 1 : dir === 'N' ? -1 : 0;
  return floor.rooms.find((r) => r.x === current.x + dx && r.y === current.y + dy);
}
