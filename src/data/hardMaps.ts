import { Direction, HardMapFloor, HardMapRoom } from '../types/phenom';

/**
 * Three deterministic, fixed ("hard") dungeon grid maps rooted in
 * "The Testament of Want, Servant of Bellalial".
 * Every corridor and exit is bidirectionally wired so there are zero deadlocks.
 */
export const HARD_MAPS: Record<1 | 2 | 3, HardMapFloor> = {
  1: {
    level: 1,
    title: 'Level 1 — The Vale of Summoning & The Thorn Root',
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
        name: 'The Ruined Pentagram',
        kind: 'start',
        exits: ['N', 'E', 'S'],
        description:
          'Scorched salt and broken charcoal mark the circle where Malcor the dark sorcerer summoned Bellalial to consume the Man. Here, the demon lord’s fury froze as green vines sprouted upon his iron brow, and the Man spoke softly: "Oh! Hello! Don\'t hurt me, silly."',
        pointsOfInterest: [
          'cracked charcoal wards of Malcor’s broken summoning circle',
          'a low hearth where the Man first offered lukewarm spring water and bread',
          'wild green vines stubbornly growing through rusted blade-iron',
        ],
        takeableItems: [
          'a crust of dried barley bread',
          'a fallen thorn from Bellalial’s vine-crowned brow',
        ],
      },
      {
        id: 'L1-0-1',
        x: 0,
        y: 1,
        code: '·',
        name: 'North Bramble Way',
        kind: 'corridor',
        exits: ['N', 'S'],
        description:
          'Dark brambles woven of demonic iron and living leaves flank a sunlit dirt track winding toward the summoning altar.',
        pointsOfInterest: [
          'twisted bramble arches blooming with pale white flowers',
          'scorched spell-parchments discarded by Malcor in flight',
        ],
        takeableItems: ['a chipped clay tea cup'],
      },
      {
        id: 'L1-0-0',
        x: 0,
        y: 0,
        code: 'Q1',
        name: 'Altar of the Riven Pentacle',
        kind: 'quest',
        questSlot: 0,
        exits: ['E', 'S'],
        description:
          'A raised stone slab where Malcor sought to bind Bellalial’s uncounted blades. An unsealed ritual vessel still hums with ancestral power.',
        pointsOfInterest: [
          'the ancient Altar of Binding carved with Malcor’s broken runes',
          'an unsealed bronze brazier smoking with frankincense and myrrh',
        ],
        takeableItems: ['a scorched page from Malcor’s grimoire'],
      },
      {
        id: 'L1-1-0',
        x: 1,
        y: 0,
        code: 'Δ1',
        name: 'The Threshold of First Recognition',
        kind: 'dilemma',
        dilemmaSlot: 0,
        exits: ['E', 'W'],
        description:
          'A minor demon from Bellalial’s former vanguard stands trembling at the crossroads, unsure whether to draw its rusted blade or accept a shared crust of bread.',
        pointsOfInterest: [
          'the trembling demon sentinel leaning on a notch-scarred broadsword',
          'a moss-covered way-stone carved with the ancient symbol of Lack',
          'a shared wooden trencher waiting between two stones',
        ],
        takeableItems: ['a tarnished brass coin of Malcor’s tribute'],
      },
      {
        id: 'L1-2-0',
        x: 2,
        y: 0,
        code: 'A1',
        name: 'The Seer’s Birth-Cry Crypt',
        kind: 'adventure',
        adventureSlot: 0,
        exits: ['S', 'W'],
        description:
          'A secluded rock sanctuary where the Seer gave birth to the Man as Malcor forced the Names of Power into her dying throat. The stones still hum with structural reality.',
        pointsOfInterest: [
          'the hollowed stone cradle draped in faded swaddling linen',
          'a cleft in the rock where the first Name of Power settled into the child',
        ],
        takeableItems: ['a strand of Seer-spun silver thread'],
      },
      {
        id: 'L1-1-2',
        x: 1,
        y: 2,
        code: '·',
        name: 'The Thorn Spine',
        kind: 'corridor',
        exits: ['E', 'W'],
        description:
          'A long pathway of iron-threaded earth. Rusted scythes and broken halberds lie half-buried in blooming clover and wild thyme.',
        pointsOfInterest: [
          'broken halberd shafts repurposed as beanpoles',
          'a dry stone wall built from disarmed demonic armor plates',
          'sweet clover humming with small golden bees',
        ],
        takeableItems: ['a rusted iron scythe ring'],
      },
      {
        id: 'L1-2-2',
        x: 2,
        y: 2,
        code: '+',
        name: 'The Hearth of First Bread',
        kind: 'shrine',
        exits: ['N', 'E', 'S', 'W'],
        description:
          'A circular stone hearth where the Man baked flatbread over dry cedar twigs for all who came to harm him. The scent of baked yeast and warm chamomile lingers.',
        pointsOfInterest: [
          'the glowing circular stone hearth with warm baking stones',
          'a wooden pitcher of clear well-water resting on an ash stump',
          'four stone stools arranged in a circle of quiet fellowship',
        ],
        takeableItems: ['a pinch of sea salt folded in wax paper'],
      },
      {
        id: 'L1-2-1',
        x: 2,
        y: 1,
        code: '·',
        name: 'The Seer’s Trail',
        kind: 'corridor',
        exits: ['N', 'S'],
        description:
          'A mossy footway between grey boulders where the pregnant Seer fled the wizard’s towers before the birth.',
        pointsOfInterest: [
          'weathered stone steps cut into granite',
          'a small spring trickling through a fern-lined fissure',
        ],
        takeableItems: ['a smooth river pebble carved with a protective ward'],
      },
      {
        id: 'L1-0-3',
        x: 0,
        y: 3,
        code: '·',
        name: 'South Orchard of Blades',
        kind: 'corridor',
        exits: ['N', 'S'],
        description:
          'Ancient fruit trees lean over rows of disarmed swords stuck hilt-down into the rich loam.',
        pointsOfInterest: [
          'wild apple boughs laden with small bitter-sweet fruit',
          'blade-hilts wrapped in ivy and purple morning glory',
        ],
        takeableItems: ['a crisp wild green apple'],
      },
      {
        id: 'L1-0-4',
        x: 0,
        y: 4,
        code: 'Q2',
        name: 'The Tea Pavilion of Bellalial',
        kind: 'quest',
        questSlot: 1,
        exits: ['E', 'N'],
        description:
          'A canvas tent open to the breeze where Bellalial first sat upon a stump, his massive demonic shoulders bowed, sipping warm tea from a cracked bowl while the Man mended a torn hem.',
        pointsOfInterest: [
          'the iron kettle sitting on cold river rocks',
          'Bellalial’s discarded war gauntlet, now holding dried tea leaves',
        ],
        takeableItems: ['a packet of dried wild mountain mint'],
      },
      {
        id: 'L1-1-4',
        x: 1,
        y: 4,
        code: 'Δ2',
        name: 'Malcor’s Trapped Courier',
        kind: 'dilemma',
        dilemmaSlot: 1,
        exits: ['E', 'W'],
        description:
          'A terrified human familiar dispatched by Malcor is tangled in demonic briars, holding an urgent curse-scroll and begging for mercy while clutching a poisoned dagger.',
        pointsOfInterest: [
          'the shivering familiar caught in thorny vine-snare',
          'an unsealed bone cylinder containing Malcor’s curse',
          'a glinting iron stiletto concealed in the familiar’s sleeve',
        ],
        takeableItems: ['a bone needle dipped in ink'],
      },
      {
        id: 'L1-2-4',
        x: 2,
        y: 4,
        code: 'Q3',
        name: 'The Vault of the Uncounted Blades',
        kind: 'quest',
        questSlot: 2,
        exits: ['N', 'W'],
        description:
          'A subterranean vault where the demon lord stacked his thousands of blades forged from unfulfilled human desire, turning them from weapons into pillars of silent remembrance.',
        pointsOfInterest: [
          'towers of interlocking black iron broadswords woven like wicker',
          'a plinth bearing the seal of Bellalial: a thorn pierced through an open palm',
        ],
        takeableItems: ['a shard of desire-forged black iron'],
      },
      {
        id: 'L1-2-3',
        x: 2,
        y: 3,
        code: 'A2',
        name: 'The Brood-Hollow of Want',
        kind: 'adventure',
        adventureSlot: 1,
        exits: ['N', 'S'],
        description:
          'A tiny alcove in the roots of a great oak where Want, smallest among the brood of hunger, hid in terror until the Man knelt and held out an open palm with crumbs of sweet bread.',
        pointsOfInterest: [
          'a hollowed moss nest lined with dry oak leaves',
          'the smooth stone where Want first ceased to bite and learned to speak',
        ],
        takeableItems: ['a small silver thimble filled with dried elderberries'],
      },
      {
        id: 'L1-3-2',
        x: 3,
        y: 2,
        code: 'B',
        name: 'The Breach of Malcor',
        kind: 'boss',
        exits: ['E', 'W'],
        description:
          'A fractured stone amphitheater where Malcor the Sorcerer has manifested an iron construct of vengeance, screaming that his sacrifice must be devoured and the natural laws of hatred restored.',
        pointsOfInterest: [
          'the summoning fissure crackling with vengeful blue lightning',
          'Malcor’s animated armor construct swinging a chained morningstar',
          'the eastern stone arch leading toward the higher encampments',
        ],
      },
      {
        id: 'L1-4-2',
        x: 4,
        y: 2,
        code: 'G',
        name: 'The Gateway of First Recognition',
        kind: 'gateway',
        exits: ['W'],
        description:
          'A soaring stone arch entwined with blooming wild vines. Two Key Sockets shaped like open palms await the testimony shards before unsealing the path to the Encampment.',
        pointsOfInterest: [
          'two open-palm Key Sockets radiating gentle emerald warmth',
          'an inscription carved in the Language of Creation: "Lack ceases where you are welcomed"',
          'the wide road ascending into the second sphere',
        ],
      },
    ],
  },

  2: {
    level: 2,
    title: 'Level 2 — The Encampment of Riven Chains',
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
        name: 'Threshold of the Thousand Guests',
        kind: 'start',
        exits: ['N', 'E', 'S'],
        description:
          'A vast wind-swept plateau ringed by watchfires. Here the host gathered: princes of the Djinn, the Seraph of Thundering Witness, the angel with wings like blistered night, and the Legion of Riven Chains, all having arrived to destroy the Man and stayed to sit by his side.',
        pointsOfInterest: [
          'a cedar trestle table where angels, demons, and mortals shared roasted barley',
          'a circle of blackened fire-pits still radiating gentle heat',
          'a row of banners made from shattered celestial standards',
        ],
        takeableItems: [
          'a link from the Riven Chain turned into a wind-chime',
          'a dark feather shed by the angel of blistered night',
        ],
      },
      {
        id: 'L2-0-1',
        x: 0,
        y: 1,
        code: 'Δ1',
        name: 'The Bridge of the Blistered Angel',
        kind: 'dilemma',
        dilemmaSlot: 0,
        exits: ['N', 'S'],
        description:
          'A plague angel with wings like burnt coal perches above a chasm, torn between its ancient commission to bring pestilence and the peace it found while sharing broth with the Man.',
        pointsOfInterest: [
          'the weeping plague angel wrapped in charred feathers',
          'a narrow stone arch bridging the sulfurous abyss',
          'two stone bowls: one filled with cleansing water, one with dry ash',
        ],
        takeableItems: ['a vial of soothed pestilence water'],
      },
      {
        id: 'L2-0-0',
        x: 0,
        y: 0,
        code: 'Q1',
        name: 'The Pavilion of the Djinn Princes',
        kind: 'quest',
        questSlot: 0,
        exits: ['E', 'S'],
        description:
          'Silken tapestries dyed in lapis lazuli billow inside a rocky alcove where the Princes of the Djinn laid down their fire-pacts after tasting cold spring water from the Man’s earthen cup.',
        pointsOfInterest: [
          'a hammered copper samovar humming with cinnamon tea',
          'the ancient bronze seal of the Seven Djinn, unknotted and resting in sand',
        ],
        takeableItems: ['a carved carnelian signet ring of the Djinn'],
      },
      {
        id: 'L2-1-0',
        x: 1,
        y: 0,
        code: '·',
        name: 'The Upper Terrace of Fires',
        kind: 'corridor',
        exits: ['E', 'W'],
        description:
          'A broad stone terrace overlooking the valley, dotted with small cooking hearths where demonic warriors learned to chop onions and sing mortal ballads.',
        pointsOfInterest: [
          'iron cooking pots stacked neatly beside stacks of birch wood',
          'a weathered lute with silk strings resting against a boulder',
        ],
        takeableItems: ['a wooden soup ladle carved with dancing vines'],
      },
      {
        id: 'L2-2-0',
        x: 2,
        y: 0,
        code: 'A1',
        name: 'The Seraph’s Wheel Sanctuary',
        kind: 'adventure',
        adventureSlot: 0,
        exits: ['S', 'W'],
        description:
          'A sheltered cavern bathed in blinding golden embers where the Seraph of Thundering Witness rested its interlocking wheels of eyes and fire, weeping because for the first time it was beheld without terror.',
        pointsOfInterest: [
          'the great burning wheel of celestial amber resting against the limestone wall',
          'a polished brass bowl filled with pure olive oil and burning wicks',
        ],
        takeableItems: ['a luminous golden ember that does not burn flesh'],
      },
      {
        id: 'L2-1-2',
        x: 1,
        y: 2,
        code: '+',
        name: 'The Well of Shared Mercy',
        kind: 'shrine',
        exits: ['E', 'W'],
        description:
          'A deep stone cistern fed by mountain snows where exhausted warriors, fallen seraphim, and wandering seekers wash their faces and drink without price.',
        pointsOfInterest: [
          'the deep stone well with an oak bucket and hemp rope',
          'a stone trough flanked by blooming white lilies',
        ],
        takeableItems: ['a linen towel hemmed in indigo thread'],
      },
      {
        id: 'L2-2-2',
        x: 2,
        y: 2,
        code: '·',
        name: 'The Crossroads of the Host',
        kind: 'corridor',
        exits: ['N', 'E', 'S', 'W'],
        description:
          'Four wide footways meet beneath an ancient cedar tree hung with countless silver bells and prayer ribbons from every converted beast and celestial emissary.',
        pointsOfInterest: [
          'the great cedar tree murmuring with the sound of wind-struck silver',
          'a circular stone bench carved with inscriptions of gratitude',
        ],
      },
      {
        id: 'L2-2-1',
        x: 2,
        y: 1,
        code: 'Q2',
        name: 'The Armory of Beaten Plowshares',
        kind: 'quest',
        questSlot: 1,
        exits: ['N', 'S'],
        description:
          'An open-air forge where demon smiths and mortal artisans heated celestial spears and infernal scythes, hammering them into pruning hooks, grain sickles, and garden hoes.',
        pointsOfInterest: [
          'a heavy stone anvil ringing with resonant harmonic peace',
          'stacks of gleaming plowshares forged from archangelic lances',
        ],
        takeableItems: ['a miniature bronze sickle pendant'],
      },
      {
        id: 'L2-0-3',
        x: 0,
        y: 3,
        code: '·',
        name: 'The Western Watchway',
        kind: 'corridor',
        exits: ['N', 'S'],
        description:
          'A quiet clifftop path where sentinels watched the horizon not for armies, but for lost and frightened wanderers seeking refuge.',
        pointsOfInterest: [
          'a brass spyglass mounted on a stone tripod',
          'a low brazier kept lit through rain to guide night travelers',
        ],
      },
      {
        id: 'L2-0-4',
        x: 0,
        y: 4,
        code: 'Q3',
        name: 'The Table of the Broken Bread',
        kind: 'quest',
        questSlot: 2,
        exits: ['E', 'N'],
        description:
          'A long table carved from living limestone where the Man sat at the center, dividing coarse loaves among fiends and cherubim, calling each by their forgotten true names.',
        pointsOfInterest: [
          'the long limestone communion table',
          'a stone plate bearing crumbs of barley bread that never spoil',
        ],
        takeableItems: ['a crumb of the Unfailing Loaf'],
      },
      {
        id: 'L2-1-4',
        x: 1,
        y: 4,
        code: 'Δ2',
        name: 'The Standoff of the Finality Legion',
        kind: 'dilemma',
        dilemmaSlot: 1,
        exits: ['E', 'W'],
        description:
          'An advance vanguard of the Angels of Finality stands frozen with drawn blazing swords, commanded by the High Thrones to execute the apostate host, yet trembling as they smell the scent of baking bread.',
        pointsOfInterest: [
          'the stern angelic captain holding a scroll of celestial judgment',
          'a boundary line drawn in flour and salt on the stone floor',
          'a steaming basket of fresh rolls left on the boundary by the host',
        ],
      },
      {
        id: 'L2-2-4',
        x: 2,
        y: 4,
        code: '·',
        name: 'The Southern Descent',
        kind: 'corridor',
        exits: ['N', 'W'],
        description:
          'A shadowed canyon path descending toward the high arena, flanked by towering cliffs of basalt and white marble.',
        pointsOfInterest: [
          'towering cliff faces carved with ancient oaths of allegiance',
          'cold mountain ferns drinking from seeping wall springs',
        ],
      },
      {
        id: 'L2-2-3',
        x: 2,
        y: 3,
        code: 'A2',
        name: 'The Archive of Whispered Vows',
        kind: 'adventure',
        adventureSlot: 1,
        exits: ['N', 'S'],
        description:
          'A quiet library of parchment scrolls where Bellalial, the Seraph, and the Djinn recorded their secret pact: that none would ever speak of the Man’s private agony or the tears he wept in secret.',
        pointsOfInterest: [
          'a cedar chest bound in brass and sealed with seven silent seals',
          'scroll racks holding testimonies of demonic repentance',
        ],
        takeableItems: ['a sealed scroll wrapped in black ribbon'],
      },
      {
        id: 'L2-3-2',
        x: 3,
        y: 2,
        code: 'B',
        name: 'The Inquest of the High Thrones',
        kind: 'boss',
        exits: ['E', 'W'],
        description:
          'A grand celestial pavilion where the Archon of Finality descends with wings of blinding sapphire and iron decrees, demanding that the holy order of mutual condemnation be re-established by force.',
        pointsOfInterest: [
          'the Archon of Finality hovering above a dais of blue flame',
          'the Decree of Total Condemnation inscribed on diamond tablets',
          'the eastern gateway arch shimmering with the stark light of the Solitudes',
        ],
      },
      {
        id: 'L2-4-2',
        x: 4,
        y: 2,
        code: 'G',
        name: 'The Archway to the Cracked Solitudes',
        kind: 'gateway',
        exits: ['W'],
        description:
          'A towering arch of unhewn granite leading out of the encampment toward the desolate wastes where the Man walked alone in his darkest hour.',
        pointsOfInterest: [
          'two Key Sockets carved with tears and wild vines',
          'the stark salt trail stretching outward into the barren wilderness',
        ],
      },
    ],
  },

  3: {
    level: 3,
    title: 'Level 3 — The Solitude of the Unmaking & The Freestanding Door',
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
        name: 'The Threshold of Cracked Earth',
        kind: 'start',
        exits: ['N', 'E', 'S'],
        description:
          'Here the great fellowship ends. The earth is split and white with salt. In this desolate waste, the Man who loved demons, angels, and stars crept away in secret to tear his flesh, weeping in unbearable self-loathing, whispering to the stones that he was clumsy, monstrous, and unlovable.',
        pointsOfInterest: [
          'the salt-encrusted stones dark with the dried tears of the Man',
          'a discarded homespun mantle stained with grief and dust',
          'distant whispers in the Language of Creation echoing from the eastern sky',
        ],
        takeableItems: [
          'a salt-crusted pebble marked by a tear',
          'a torn swatch of the Man’s rough woolen tunic',
        ],
      },
      {
        id: 'L3-0-1',
        x: 0,
        y: 1,
        code: 'Q1',
        name: 'The Waste of the Secret Weeping',
        kind: 'quest',
        questSlot: 0,
        exits: ['N', 'S'],
        description:
          'A depression in the limestone where the Man collapsed in the dark, clutching his knees, asking why every beast was worthy of love except the vessel that carried them.',
        pointsOfInterest: [
          'the circular depression in the limestone worn smooth by his weeping',
          'an altar of rough rocks raised by Want in silent mourning',
        ],
        takeableItems: ['a dried rose petal pressed between two salt stones'],
      },
      {
        id: 'L3-0-0',
        x: 0,
        y: 0,
        code: 'Δ1',
        name: 'The Mirror of Self-Loathing',
        kind: 'dilemma',
        dilemmaSlot: 0,
        exits: ['E', 'S'],
        description:
          'A terrifying phantom born of the Man’s private despair rises from the salt, sneering that all his kindness was weakness, cowardice, and an apology for his very existence.',
        pointsOfInterest: [
          'the weeping obsidian phantom formed of guilt and unworthiness',
          'a pool of black water reflecting one’s deepest hidden shame',
          'two offering plinths: one for Condemnation, one for Compassion',
        ],
      },
      {
        id: 'L3-1-0',
        x: 1,
        y: 0,
        code: '·',
        name: 'The Path of the Loosened Stars',
        kind: 'corridor',
        exits: ['E', 'W'],
        description:
          'The sky here is violet and unstable. The stars stutter and loosen in their sockets as the structural load of the Names of Power begins to yield.',
        pointsOfInterest: [
          'stuttering constellations shifting slowly in the twilight vault',
          'cracks in the horizon glowing with raw harmonic light',
        ],
        takeableItems: ['a shard of sky-glass fallen from a loosened star'],
      },
      {
        id: 'L3-2-0',
        x: 2,
        y: 0,
        code: 'A1',
        name: 'The Altar of the First Word',
        kind: 'adventure',
        adventureSlot: 0,
        exits: ['S', 'W'],
        description:
          'A monolithic pillar where the Language of Creation was first spoken into the womb of the Seer. The syllables here do not describe reality—they ARE reality.',
        pointsOfInterest: [
          'the Monolith of Creation vibrating with the low primordial drone',
          'deeply incised glyphs that shift as they are read',
        ],
        takeableItems: ['a stylus of petrified starlight'],
      },
      {
        id: 'L3-1-2',
        x: 1,
        y: 2,
        code: '·',
        name: 'The Causeway of the Unmaking',
        kind: 'corridor',
        exits: ['E', 'W'],
        description:
          'A straight road of white marble running between yawning rifts of silent space. The laws of causality bend gently around each footprint.',
        pointsOfInterest: [
          'the white marble pavers humming with quiet release',
          'rifts of violet void on either side where shadows cease to exist',
        ],
      },
      {
        id: 'L3-2-2',
        x: 2,
        y: 2,
        code: '+',
        name: 'The Well of Self-Forgiveness',
        kind: 'shrine',
        exits: ['N', 'E', 'S', 'W'],
        description:
          'A pool of crystalline water surrounded by blooming wild vines. Here the Man spoke the words that freed his soul: "I was never monstrous. I was never broken."',
        pointsOfInterest: [
          'the glowing crystalline pool reflecting a clear, whole sky',
          'a low stone bench where Want sat as its hunger turned into wonder',
        ],
        takeableItems: ['a vial of the Waters of Forgiveness'],
      },
      {
        id: 'L3-2-1',
        x: 2,
        y: 1,
        code: 'Q2',
        name: 'The Dismantling of the Spine-Names',
        kind: 'quest',
        questSlot: 1,
        exits: ['N', 'S'],
        description:
          'An altar where Bellalial took the demonic blades and began to speak the Language of Creation backward, carefully lifting the load-bearing Names of Power out of the Man’s spine without crushing his breath.',
        pointsOfInterest: [
          'the Altar of the Spine-Names surrounded by discarded iron syllables',
          'the cradle of moss where the Man lay as his burden was lifted',
        ],
        takeableItems: ['an inert syllable of unmade Power'],
      },
      {
        id: 'L3-0-3',
        x: 0,
        y: 3,
        code: '·',
        name: 'The Echo Waste',
        kind: 'corridor',
        exits: ['N', 'S'],
        description:
          'A canyon of resonant white quartz where every spoken word echoes not as sound, but as feeling.',
        pointsOfInterest: [
          'quartz canyon walls chiming like distant glass bells',
          'a soft breeze carrying the scent of rain on dry sage',
        ],
      },
      {
        id: 'L3-0-4',
        x: 0,
        y: 4,
        code: 'Q3',
        name: 'The Anchor of Discorporation',
        kind: 'quest',
        questSlot: 2,
        exits: ['E', 'N'],
        description:
          'A circular dais where the physical flesh of the Man began to dissolve into luminous coherence, passing beyond the cage of bone and blood into pure presence.',
        pointsOfInterest: [
          'the Dais of Coherence glowing with warm pearlescent light',
          'the outline of the Man’s form lingering like a sunlit cloud',
        ],
        takeableItems: ['a pearlescent fiber of discorporated light'],
      },
      {
        id: 'L3-1-4',
        x: 1,
        y: 4,
        code: 'Δ2',
        name: 'The Threshold of Want’s Stride',
        kind: 'dilemma',
        dilemmaSlot: 1,
        exits: ['E', 'W'],
        description:
          'Want stands before the threshold of coherence, weeping because it understands that lack cannot enter a world that is whole. It must choose whether to cling to hunger or surrender to peace.',
        pointsOfInterest: [
          'Want sitting upon a salt stone, gazing at its own transparent hands',
          'the shimmering border where lack dissolves into abundance',
        ],
      },
      {
        id: 'L3-2-4',
        x: 2,
        y: 4,
        code: '·',
        name: 'The Approach to the Mirror Kingdom',
        kind: 'corridor',
        exits: ['N', 'W'],
        description:
          'A radiant pathway where the ground ceases to be rock and becomes warm understanding. Every step feels like returning to a home one has never left.',
        pointsOfInterest: [
          'a road of pale gold light that supports without touching',
          'gentle breezes carrying the song of creation unburdened',
        ],
      },
      {
        id: 'L3-2-3',
        x: 2,
        y: 3,
        code: 'A2',
        name: 'The Sanctuary of the Final Vowel',
        kind: 'adventure',
        adventureSlot: 1,
        exits: ['N', 'S'],
        description:
          'A quiet space outside of time where the last sound of the Language of Creation is kept: the vowel of pure release that allows all summoned things to rest.',
        pointsOfInterest: [
          'a floating drop of molten gold containing the final vowel',
          'a ring of dormant white flame',
        ],
        takeableItems: ['a chime that rings with the vowel of release'],
      },
      {
        id: 'L3-3-2',
        x: 3,
        y: 2,
        code: 'B',
        name: 'The Load-Bearing Names of Power',
        kind: 'boss',
        exits: ['E', 'W'],
        description:
          'A colossal entity formed of the raw, unmade Names of Power that were forced into the child at birth. It writhes like a tower of black lightning and shattered grammar, threatening to collapse all creation unless pacified through total forgiveness.',
        pointsOfInterest: [
          'the towering vortex of black lightning and screaming Names',
          'the core of the storm where the Man’s forgiven silhouette shines like a star',
          'the Freestanding Door waiting just beyond the threshold',
        ],
      },
      {
        id: 'L3-4-2',
        x: 4,
        y: 2,
        code: 'G',
        name: 'The Freestanding Door into the Mirror Kingdom',
        kind: 'gateway',
        exits: ['W'],
        description:
          'A simple wooden door standing alone upon the salt, without walls, hinges, or keyhole. Beyond its open frame lies the Mirror Kingdom—a realm of complete coherence where lack has no footing, and all who were unmade are home.',
        pointsOfInterest: [
          'the unkeyed wooden door frame standing freestanding under the open sky',
          'the threshold where shadows turn to living light',
          'the open country of the Mirror Kingdom visible through the doorway',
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
