// ============================================================================
// THE SONG OF THE FIRST SPRING — MYTHOS, 5-ACT ARC, 11 LORE STONES & DIALOGUE
// ============================================================================
import { SQUISHIES, BIOME_MAP, CHAR_SPECS } from './config.js';

export const STORY_ACTS = [
  {
    act: 1,
    roman: 'I',
    title: 'A Quiet Valley',
    subtitle: 'The Hot Spring Cools & Old Whispers Stir',
    theme: 'Lottie notices the Central Hot Spring cooling as whispers of the old Heartspring Lullaby drift across Sparkle Springs.'
  },
  {
    act: 2,
    roman: 'II',
    title: 'The Shattered Melody',
    subtitle: 'Festival Sketches & Warm Underground Veins',
    theme: 'Mimi and Pip uncover old festival sketches revealing living warm spring veins linking all 11 realms.'
  },
  {
    act: 3,
    roman: 'III',
    title: 'Echoes of the Bathkeeper',
    subtitle: 'Who Lord Wobble Really Was Before the Frost',
    theme: 'Sunny, Barnaby, and Luna share tender memories of the gentle Royal Bathkeeper who tended the valley before the Great Frost.'
  },
  {
    act: 4,
    roman: 'IV',
    title: 'The Crystal Choir',
    subtitle: 'Warmth Heals What Frost Could Only Crack',
    theme: 'The Golden Key and Starlight Geode Grotto unveil the truth of the Crystal Prism—and how song and warm yuzu can heal a frozen heart.'
  },
  {
    act: 5,
    roman: 'V',
    title: 'The Grand Lantern Festival',
    subtitle: 'Twelve Verses Home & The First Spring Reborn',
    theme: 'Lord Wobble remembers himself, the twelve verses of the Lullaby reunite, and every realm glows for the Grand Lantern Festival.'
  }
];

// ============================================================================
// 11 ANCIENT "SPRING MEMORY" LORE STONES (1 AT A VERIFIED SCENIC SPOT PER BIOME)
// ============================================================================
export const LORE_STONES = [
  {
    index: 0,
    numeral: 'I',
    id: 'lore_hub',
    biome: 'hub',
    biomeName: 'Sparkle Springs Spa Town',
    x: 20,
    z: -16,
    col: '#ffd166',
    title: 'Stele I: The First Steam',
    subtitle: 'Sparkle Springs Overlook',
    pages: [
      'Before roads or stone lanterns crossed these hills, a single sleepy capybara wandered into a steaming puddle and refused to move an inch. Rather than shoo the napper away, a marshmallow-hearted caretaker named Lord Wobble built an entire Ryokan around the pool.',
      'Carved below in smaller letters: "Note from Wobble—if anyone asks why the east waterfall leans slightly left, I tripped carrying three stacks of warm towels. Still looks lovely. Do not tell Lottie."'
    ]
  },
  {
    index: 1,
    numeral: 'II',
    id: 'lore_meadow',
    biome: 'meadow',
    biomeName: 'Bubblegum Meadow',
    x: -304,
    z: -72,
    col: '#ff8fab',
    title: 'Stele II: Petals on Heart Lake',
    subtitle: 'Sakura Shrine Overlook',
    pages: [
      'Every Autumn Lantern Eve, blossom petals drifted from these groves onto Heart Island Lake, carrying folded paper wishes downstream. Twelve Squishy Sprites stood along the shore, weaving their voices into the Heartspring Lullaby.',
      'A tiny paw-carved postscript reads: "Wobble folded forty paper boats to apologize whenever his off-key humming startled the meadow frogs. The frogs kept every single boat as hats."'
    ]
  },
  {
    index: 2,
    numeral: 'III',
    id: 'lore_lagoon',
    biome: 'lagoon',
    biomeName: 'Sunset Sparkle Lagoon',
    x: 262,
    z: -16,
    col: '#48bfe3',
    title: 'Stele III: Tides of Warm Amber',
    subtitle: 'Golden Crescent Bay',
    pages: [
      'Even when winter clouds brushed the horizon, Sunset Lagoon stayed bathtub-warm. A deep underground vein of the First Spring surfaces beneath the coral reef, rising in golden bubbles that lull the giant clamshells to hum low bass notes.',
      'Beneath the tide-mark is etched: "The ocean remembers every song sung above it. Hum kindly to the shells, and they will answer with pearls and sunrise."'
    ]
  },
  {
    index: 3,
    numeral: 'IV',
    id: 'lore_marsh',
    biome: 'marsh',
    biomeName: 'Neon Slime Marsh',
    x: 22,
    z: 255,
    col: '#80ffdb',
    title: 'Stele IV: Lanterns in the Lavender',
    subtitle: 'Luminous Pool Terrace',
    pages: [
      'Why does the southern marsh glow like melted starlight? Where warm mineral water meets cool valley mist, lavender steam gathers in the lily pads—and tiny Glow-Tadpoles hatch with pockets of borrowed moonlight in their cheeks.',
      'Scratched lightly near the base: "Built six extra stepping stones today so nobody squishes a single tadpole on midnight walks. —Wobble, Royal Bathkeeper (and puddle enthusiast)."'
    ]
  },
  {
    index: 4,
    numeral: 'V',
    id: 'lore_cavern',
    biome: 'cavern',
    biomeName: 'Crystal Glow Cavern',
    x: 42,
    z: -268,
    col: '#72efdd',
    title: 'Stele V: The Winter That Whispered',
    subtitle: 'Amethyst Canyon Ridge',
    pages: [
      'Here begins the memory of the Great Frost. One silent night, silver rime crept over the northern ridge and froze the valley waterfalls mid-laugh. Terrified that the First Spring would go cold forever, Lord Wobble climbed this canyon alone.',
      'The final chisel marks tremble slightly: "If I build a great Crystal Prism atop the Citadel, I can catch the Lullaby and keep everyone warm forever. Forgive me if the glass grows heavy—I only want the valley safe."'
    ]
  },
  {
    index: 5,
    numeral: 'VI',
    id: 'lore_forest',
    biome: 'forest',
    biomeName: 'Whispering Emerald Forest',
    x: -742,
    z: -145,
    col: '#52b788',
    title: 'Stele VI: Roots That Remember',
    subtitle: 'Ancient Pine Sanctuary',
    pages: [
      'The giant emerald pines grew taller than clouds by drinking straight from the western spring vein. When the Crystal Prism shattered and scattered the twelve Sprites into sleepy bubbles, these trees caught the echo of Verse VI in their needles.',
      'Stand quiet by the hollow log bridge when the breeze turns west—you can still hear the forest humming its single verse, waiting patiently for eleven missing friends to join back in.'
    ]
  },
  {
    index: 6,
    numeral: 'VII',
    id: 'lore_hills',
    biome: 'hills',
    biomeName: 'Cotton-Candy Windmill Hills',
    x: -735,
    z: 475,
    col: '#ffc8dd',
    title: 'Stele VII: Sails of Sweet Steam',
    subtitle: 'Storybook Mill Crest',
    pages: [
      'Travelers often ask what grain the four pastel windmills grind. The secret? None at all! The old valley builders angled their painted sails to scoop warm blossom-scented steam from the springs and fan it gently over the outer hills.',
      'On the morning the Prism cracked, all four windmills spun backward for three whole days, blanketing the ridge in pink sakura snow that made every sheep sneeze sparkles.'
    ]
  },
  {
    index: 7,
    numeral: 'VIII',
    id: 'lore_grotto',
    biome: 'grotto',
    biomeName: 'Starlight Geode Grotto',
    x: -24,
    z: -678,
    col: '#c77dff',
    title: 'Stele VIII: The Master Key\'s Promise',
    subtitle: 'Twin Star Crater Rim',
    pages: [
      'Lord Wobble staggered down to these twin star pools on the very night a frost-splinter lodged over his heart. Feeling his gentle voice twist into booming fizzy hiccups, he locked the festival keepsakes safely inside ten Golden Chests across the land.',
      'He left his Royal Bathhouse Master Key upon the altar ahead, guarded by crystal shells that only yield to kindness and song: "When I forget my own name, please bring warm yuzu and remind me how to laugh."'
    ]
  },
  {
    index: 8,
    numeral: 'IX',
    id: 'lore_peaks',
    biome: 'peaks',
    biomeName: 'Cloudberry Alpine Peaks',
    x: 665,
    z: -590,
    col: '#9bf6ff',
    title: 'Stele IX: Snow on Warm Stone',
    subtitle: 'High Slalom Lookout',
    pages: [
      'Even at the roof of the continent, two steaming thermal pools refused to freeze during the Great Frost. Mountain travelers whispered that the First Spring must have a stubborn heart to climb this high just to warm cold toes.',
      'A cheerful note signed by Barnaby\'s grandfather adds: "Shared cloudberry cocoa here with Lord Wobble before the frost. He tried folding an origami crane in mittens and somehow invented a paper dumpling."'
    ]
  },
  {
    index: 9,
    numeral: 'X',
    id: 'lore_boardwalk',
    biome: 'boardwalk',
    biomeName: 'Starlight Carnival Pier',
    x: 774,
    z: 408,
    col: '#ffd166',
    title: 'Stele X: The Unlit Parade',
    subtitle: 'Lantern Harbor Deck',
    pages: [
      'Every paper lantern along this timber archipelago was strung for the Hundredth Autumn Lantern Eve. Lord Wobble hand-wrapped every Gachapon capsule and painted the prize wheel with real sunset-pearl shimmer the evening before opening night.',
      'When the frost fell at midnight, the harbor kept the lanterns hung anyway—promising they would light on the very first evening laughter rolled back out from Sparkle Springs.'
    ]
  },
  {
    index: 10,
    numeral: 'XI',
    id: 'lore_canyon',
    biome: 'canyon',
    biomeName: 'Misty Mushroom Canyon',
    x: 12,
    z: 688,
    col: '#ff70a6',
    title: 'Stele XI: The Heartspring Lullaby',
    subtitle: 'Great Waterfall Amphitheater',
    pages: [
      'Where the twenty-two-meter waterfall thunders into the glowing canyon basin, every underground vein of the First Spring meets at last and turns homeward—carrying blossom, sea-salt, pine-mist, and starlight back to the valley heart.',
      'Carved in gleaming gold across the final tablet is the oldest secret of Sparkle Springs: "Warmth trapped inside a crystal turns to ice; warmth poured into a friend never runs dry."'
    ]
  }
];

export const CHRONICLER_FINALE = {
  speaker: 'The First Spring',
  role: 'Chronicler of the First Spring (11/11)',
  col: '#ffd166',
  gill: '#72efdd',
  text: 'Every ancient stone across all 11 realms now shines in harmony! From the sleepy first capybara to Lord Wobble\'s hidden promise, you have pieced together the whole Heartspring Lullaby. Speak with Lottie or Luna to hear their Chronicler blessing!'
};

// ============================================================================
// 12 PERSONAL 3-ACT SPRITE STORIES (TIED TO THE HEARTSPRING LULLABY & WOBBLE)
// ============================================================================
export const SPRITE_STORIES = [
  {
    sqIndex: 0,
    biome: 'meadow',
    rewardStar: 'hat:bow',
    verseNum: 1,
    lullabyLine: '"Warmth wakes in a whisper..."',
    title: "Mochi's Festival Ribbon",
    acts: [
      'Purr-psst! Before the Prism Bubble caught me, Lord Wobble tied my strawberry ribbon into a giant lopsided bow for the Lantern Eve parade. The frost-wind blew it into Bubblegum Meadow—could you follow the sparkle trail to catch its memory?',
      'My strawberry ribbon memory is still fluttering out in Bubblegum Meadow! Follow the golden star marker to catch the blossom wisp, then come tell me right here by the spring!',
      'Purr-yay!! You caught it! Holding this ribbon, I remember Verse I of the Heartspring Lullaby—and how Wobble giggled when his bow looked bigger than my whole head!'
    ],
    epilogue: 'Verse I restored: "Warmth wakes in a whisper." Wobble was never scary, you know—he just got so worried about the winter cold that he forgot how to ask for help.'
  },
  {
    sqIndex: 1,
    biome: 'forest',
    rewardStar: 'fur:mint',
    verseNum: 2,
    lullabyLine: '"Roots drink where the river dreams..."',
    title: "Peaches' Clover Crown",
    acts: [
      'Oh! I just remembered where my favorite silver-clover grew! Every autumn, Lord Wobble and I gathered clover in Whispering Emerald Forest to weave crowns for the Ryokan lanterns. Could you chase a petal-wish out among the tall pines for me?',
      'The silver-clover memory is glowing deep in Whispering Emerald Forest! Hop out to the star spot under the pines, then bring the scent of clover back to me in Spa Town!',
      'Ears-up hooray! That fresh pine-clover sparkle brought my whole melody rushing back! Wobble used to wear a clover crown crooked over one eyebrow so the bunnies would laugh!'
    ],
    epilogue: 'Verse II restored: "Roots drink where the river dreams." The forest pines told me their roots are warming up again—they can feel you healing the valley!'
  },
  {
    sqIndex: 2,
    biome: 'marsh',
    rewardStar: 'trail:slime',
    verseNum: 3,
    lullabyLine: '"Soft beats keep the puddles bright..."',
    title: 'Puddles & The Raindrop Drum',
    acts: [
      'Ribbit-listen! Long ago, the Heartspring Lullaby needed a bouncy beat, so I played a giant hollow lily drum in Neon Slime Marsh while Lord Wobble conducted with a wooden bath ladle! Could you wake up that drum memory out in the marsh?',
      'That hollow lily-drum rhythm is still bouncing out in Neon Slime Marsh! Catch the glowing memory wisp there and hop back to the pool so we can jam!',
      'Ribbit-boing!! Listen to that steady thump-thump-splash! My marsh frogs are tapping in rhythm again, just like the night Wobble accidentally launched his ladle into a willow tree!'
    ],
    epilogue: 'Verse III restored: "Soft beats keep the puddles bright." Even the grumpy marsh critters calm right down when the old drumbeat rolls through the water!'
  },
  {
    sqIndex: 3,
    biome: 'canyon',
    rewardStar: 'makeup:goldstar',
    verseNum: 4,
    lullabyLine: '"Sweet drops fall where shadows smile..."',
    title: "Gummy's Starlight Honey",
    acts: [
      'Mmm... my nose remembers something super sweet! In Misty Mushroom Canyon, glowing toadstool dew drips into honey pools. Lord Wobble used to stir a spoonful into midnight grape treats for anyone who felt homesick. Would you find that honey-glow for me?',
      'The starlight toadstool dew is shimmering down in Misty Mushroom Canyon! Visit the star trail near the canyon cliffs, then bring a sweet story back to Spa Town!',
      'Yum-sparkle!! One whiff of canyon grape-dew and Verse IV popped right back into my tummy! Wobble always sneaked extra honey jars to the shy bears before bedtime.'
    ],
    epilogue: 'Verse IV restored: "Sweet drops fall where shadows smile." Whenever you face something prickly, remember there is usually something sweet hiding underneath!'
  },
  {
    sqIndex: 4,
    biome: 'hills',
    rewardStar: 'hat:cupcake',
    verseNum: 5,
    lullabyLine: '"Sweet wind turns the sleepy sails..."',
    title: "Boba's Windmill Tea",
    acts: [
      'Before the Great Frost, I brewed taro milk tea up on Cotton-Candy Windmill Hills—the pastel windmill sails cooled every cup to silky perfection! Lord Wobble loved visiting on windy afternoons. Will you chase a breeze-memory across the ridge?',
      'The sweet taro breeze is swirling high on Cotton-Candy Windmill Hills! Catch the memory wisp by the ridge and roll back to Spa Town for our tea party!',
      'Taro-riffic!! That dreamy hilltop wind brought back the exact melody of the spinning sails! Wobble once tried to catch floating pink pollen in his teacup and ended up with a pink mustache!'
    ],
    epilogue: 'Verse V restored: "Sweet wind turns the sleepy sails." Funny how the hills stayed quiet until someone came along willing to race the breeze again.'
  },
  {
    sqIndex: 5,
    biome: 'lagoon',
    rewardStar: 'blush:pearl',
    verseNum: 6,
    lullabyLine: '"Gold waves rock the quiet shore..."',
    title: "Jiggly's Sunset Shell",
    acts: [
      'Quack-ooh! At Sunset Sparkle Lagoon, I buried a lemon-bright singing shell that recorded our whole Lantern Eve rehearsal! Lord Wobble cheered from a giant pink floatie while we practiced. Could you check the shoreline sparkle for me?',
      'My singing sunset shell memory is twinkling out by Sunset Sparkle Lagoon! Catch its wisp along the shore, then waddle back to Spa Town to tell me what it played!',
      'Quack-tastic!! That shell still holds the warm amber chord from our rehearsal! I can practically hear Wobble splashing off his floatie and yelling "Encore, little duckie!"'
    ],
    epilogue: 'Verse VI restored: "Gold waves rock the quiet shore." The tide feels warmer already—like the whole bay just remembered a good dream!'
  },
  {
    sqIndex: 6,
    biome: 'grotto',
    rewardStar: 'trail:galaxy',
    verseNum: 7,
    lullabyLine: '"Stars hum deep beneath the stone..."',
    title: "Fizz's Nebula Sketch",
    acts: [
      'Pop-glimmer! Eight arms are great for painting, and I used to sketch glowing star-maps inside Starlight Geode Grotto while Lord Wobble named constellations after snacks! Could you peek into the crater and catch my lost nebula ink?',
      'My nebula ink-wisp is dancing inside Starlight Geode Grotto! Go catch its cosmic sparkle up north, then swim right back to Spa Town!',
      'Eight tentacles up!! You found my star-map! Look—right there in the corner is "The Great Steamed Dumpling," which Wobble insisted was the bravest constellation in the sky!'
    ],
    epilogue: 'Verse VII restored: "Stars hum deep beneath the stone." Under the map, Wobble drew tiny arrows pointing to the Golden Key Altar—he really hoped a friend would find it.'
  },
  {
    sqIndex: 7,
    biome: 'boardwalk',
    rewardStar: 'makeup:mermaid',
    verseNum: 8,
    lullabyLine: '"Lanterns dance above the tide..."',
    title: "Sunny-Bun's Pier Parade",
    acts: [
      'Arf-arf! Starlight Carnival Pier was supposed to throw the biggest Lantern Parade of the century! Lord Wobble even painted giant cardboard applause signs for my flipper-dance. Could you visit the boardwalk stage and wake up the parade spirit?',
      'The parade sparkle is waiting right on Starlight Carnival Pier! Catch the lantern wisp on the boardwalk, then come back to Spa Town so we can rehearse the finale!',
      'Arf-hooray!! The boardwalk lanterns practically winked at you! Hearing that pier melody again makes my whiskers tingle—now the whole harbor is ready for the celebration!'
    ],
    epilogue: 'Verse VIII restored: "Lanterns dance above the tide." Wobble stayed up three nights wrapping prizes for that pier—he wanted every single visitor to go home smiling.'
  },
  {
    sqIndex: 8,
    biome: 'peaks',
    rewardStar: 'hat:tiara',
    verseNum: 9,
    lullabyLine: '"Even snow holds secret fire..."',
    title: "Starla's Glacier Spring",
    acts: [
      'Shimmer-splash! High on Cloudberry Alpine Peaks sits a frosted thermal pool that never froze, not even when the Great Frost struck! Lord Wobble called it the valley\'s highest musical note. Would you gather its alpine memory for me?',
      'The frosted thermal memory is glistening up on Cloudberry Alpine Peaks! Catch the snow-spark wisp up on the ridge and meet me back at the Central Spa!',
      'Glacier-mint magic!! My narwhal horn is humming like a silver bell! That mountain pool proves the First Spring\'s warmth reaches even the coldest peaks when someone cares.'
    ],
    epilogue: 'Verse IX restored: "Even snow holds secret fire." Remember that when you climb north—even the chillest crown melts when kindness knocks.'
  },
  {
    sqIndex: 9,
    biome: 'hills',
    rewardStar: 'hat:unicorn',
    verseNum: 10,
    lullabyLine: '"Seven ribbons tie the sky..."',
    title: "Twinkle's Rainbow Arc",
    acts: [
      'Zoom-sparkle! Every Lantern Eve began when sunlight hit the mist atop Cotton-Candy Windmill Hills and painted a full rainbow across the valley—that was my cue to dash and wake the bells! Could you chase my sunrise arc on the high crest?',
      'My sunrise rainbow wisp is darting across the top crest of Cotton-Candy Windmill Hills! Dash up to catch its trail, then gallop back to tell me how bright the sky looked!',
      'Dazzling!! Seven pastel ribbons shining clear across the clouds again! Lord Wobble always clapped so hard at the rainbow cue that he dropped his teacup into his lap!'
    ],
    epilogue: 'Verse X restored: "Seven ribbons tie the sky." With ten verses singing together, you can almost feel the whole continent smiling back!'
  },
  {
    sqIndex: 10,
    biome: 'grotto',
    rewardStar: 'makeup:lilac',
    verseNum: 11,
    lullabyLine: '"One true note can mend the glass..."',
    title: "Glimmer's Tuning Fork",
    acts: [
      'Listen closely, friend. On the night the Great Frost fell, Lord Wobble came to Starlight Geode Grotto to borrow my amethyst tuning fork. His paws were shaking—not from anger, from fear of losing the valley. Will you resonate with that crystal memory?',
      'My amethyst tuning memory is still humming deep in Starlight Geode Grotto! Catch its crystal resonance and bring that clear note back to Spa Town.',
      'What a pure, heartbreakingly gentle chord... Now I remember his eyes when the prism cracked. He wasn\'t trying to be a cruel king—he was trying to hold onto everyone he loved.'
    ],
    epilogue: 'Verse XI restored: "One true note can mend the glass." Don\'t fight Wobble with anger—warm yuzu fruit and a kind melody will melt the frost right off his heart!'
  },
  {
    sqIndex: 11,
    biome: 'peaks',
    rewardStar: 'fur:galaxy',
    verseNum: 12,
    lullabyLine: '"Shared warmth never turns to frost."',
    title: "Princess Lumi's Lantern Promise",
    acts: [
      'Dearest hero... Before the Fizzy Curse closed around him, Lord Wobble whispered the twelfth and final verse to me and asked me to keep it safe where the stars touch Cloudberry Summit. Would you climb the peaks to claim our Starlight Emblem?',
      'The Starlight Emblem waits high upon Cloudberry Summit! Bring home its royal sparkle so we can weave the twelfth verse back into Sparkle Springs forever!',
      'By royal axolotl decree—all twelve verses of the Heartspring Lullaby are whole again!! You didn\'t just rescue us; you gave Lord Wobble back his own heart!'
    ],
    epilogue: 'Verse XII restored: "Shared warmth never turns to frost." Thank you for proving that the bravest heroes in Sparkle Springs are the gentlest ones.'
  }
];

// ============================================================================
// TOWN-FLAVORED NOTICE BOARD QUEST STORY HOOKS (KEYED BY BOARD QUEST ID)
// ============================================================================
export const BOARD_QUEST_FLAVOR = {
  qb_hub_pearls:   'Lottie\'s Ledger: Warm spring pearls brighten the Ryokan lanterns! Collect 15 Sparkle Pearls around Spa Town.',
  qb_hub_toys:     'Mimi\'s Festival Prep: A lively pool warms old spring veins faster! Unlock or play with a Spa Toy from the Toy Box.',
  qb_meadow_hops:  'Sakura Scouts: Bouncing on meadow pads shakes frost-dust off the blossom roots! Bounce on Slime Pads 5 times in Bubblegum Meadow.',
  qb_meadow_cure:  'Meadow Caretakers: Fizzy critters caught stray prism-sparks! Gently cure 4 grumpy critters in Bubblegum Meadow.',
  qb_lagoon_swim:  'Sunny\'s Tide Report: Stirring the amber shoals keeps the bay cozy! Swim through 3 Ocean Speed Rings.',
  qb_lagoon_clam:  'Harbor Shell Club: The singing clams love a friendly audience! Play Clamshell Shuffle at the Lagoon booth.',
  qb_forest_choir: 'Luna\'s Whisper: The ancient pines are missing their harmony! Solve the Whispering Forest Choir puzzle.',
  qb_forest_cave:  'Woodland Watch: Fizzy echoes have nested beneath the elder roots! Clear the Mossy Hollow Den cave arena.',
  qb_hills_glide:  'Millkeeper\'s Note: Help spin the warm steam-sails forward again! Complete the Windmill Ridge Glide minigame.',
  qb_hills_crit:   'Pastel Pastures: Prickly prism-sparks startled the hillside meadow! Cure 6 grumpy critters in Windmill Hills.',
  qb_grotto_gems:  'Geode Archivists: Resonant prism-echoes are shaking the star pools! Clear the Amethyst Prism Sanctum arena.',
  qb_grotto_chest: 'Bathkeeper\'s Vault: Use the Royal Master Key to recover a festival keepsake! Open the Golden Chest in Starlight Geode Grotto.',
  qb_peaks_slide:  'Barnaby\'s Cocoa Run: Carve a warm trail down the mountain chute! Finish the Cloudberry Alpine Slalom course.',
  qb_peaks_cave:   'Summit Wardens: Frost-fizzy critters are chilling the thermal vents! Clear the Frostberry Yeti Cavern arena.',
  qb_bw_gacha:     'Pier Lantern Guild: Test the festival booths Wobble built for opening night! Spin a Gachapon or Prize Wheel at Carnival Pier.',
  qb_bw_cave:      'Harbor Lighthouse Crew: Restless sea-sparks are rumbling beneath the timber pilings! Clear the Sunken Kraken Grotto arena.',
  qb_canyon_orbs:  'Waterfall Keepers: Harmonize the glowing basin where all spring veins meet! Solve the Dew Orbs puzzle in Mushroom Canyon.',
  qb_canyon_cave:  'Elder Cap Council: Calm the final Fizzy echo guarding the canyon heart! Clear the Sporecrown Elder Temple arena.'
};

// ============================================================================
// SAFE SAVE / PROGRESS HELPERS (ZERO BREAKAGE ON LEGACY SAVES)
// ============================================================================
export function ensureLoreFound(G) {
  if (!G) return Array(LORE_STONES.length).fill(false);
  if (!G.puzzlesSolved || typeof G.puzzlesSolved !== 'object') G.puzzlesSolved = {};
  if (!Array.isArray(G.loreFound) || G.loreFound.length < LORE_STONES.length) {
    const prev = Array.isArray(G.loreFound) ? G.loreFound : [];
    G.loreFound = LORE_STONES.map((_, i) => Boolean(prev[i] || G.puzzlesSolved[`lore_${i}`]));
  } else {
    for (let i = 0; i < LORE_STONES.length; i++) {
      if (G.puzzlesSolved[`lore_${i}`] && !G.loreFound[i]) G.loreFound[i] = true;
      else if (G.loreFound[i] && !G.puzzlesSolved[`lore_${i}`]) G.puzzlesSolved[`lore_${i}`] = true;
    }
  }
  return G.loreFound;
}

export function getLoreCount(G) {
  return ensureLoreFound(G).filter(Boolean).length;
}

export function getStoryContext(app) {
  const G = app?.G || {};
  const rescued = typeof app?.sqCount === 'function' ? app.sqCount() : (G.squishies || []).filter(Boolean).length;
  const bossCured = Boolean(app?.Boss?.cured || G.party || G.squishies?.[11]);
  const loreFound = ensureLoreFound(G);
  const loreCount = loreFound.filter(Boolean).length;
  const cavesCleared = Array.isArray(G.cavesCleared) ? G.cavesCleared : [];
  const cavesCount = cavesCleared.filter(Boolean).length;
  const waystonesCount = (G.waystones || []).filter(Boolean).length;
  const storiesDoneCount = (G.storyDone || []).filter(Boolean).length;
  const hasKey = Boolean(G.goldenKey);
  const hasSwim = typeof app?.hasSwim === 'function' ? app.hasSwim() : rescued >= 3;
  const hasSing = typeof app?.hasSing === 'function' ? app.hasSing() : rescued >= 6;
  const playerName = G.name || 'Mochi';
  const activeChar = G.activeChar || 'capy';
  const activeCharName = CHAR_SPECS[activeChar]?.name || playerName;

  let act = 1;
  if (bossCured || rescued >= 12) act = 5;
  else if (rescued >= 9) act = 4;
  else if (rescued >= 6) act = 3;
  else if (rescued >= 3) act = 2;

  return {
    act,
    actInfo: STORY_ACTS[act - 1],
    rescued,
    loreFound,
    loreCount,
    cavesCleared,
    cavesCount,
    waystonesCount,
    storiesDoneCount,
    hasKey,
    bossCured,
    hasSwim,
    hasSing,
    playerName,
    activeChar,
    activeCharName,
    G
  };
}

export function getStoryAct(app) {
  const ctx = getStoryContext(app);
  return {
    ...ctx.actInfo,
    rescued: ctx.rescued,
    loreCount: ctx.loreCount,
    cavesCount: ctx.cavesCount,
    hasKey: ctx.hasKey,
    bossCured: ctx.bossCured
  };
}

export function getNoticeBoardStoryHook(questId, fallbackDesc = '') {
  return BOARD_QUEST_FLAVOR[questId] || fallbackDesc;
}

// ============================================================================
// PROGRESSIVE MULTI-BEAT DIALOGUE FOR ALL 7 NPCS (5 ACTS x 3+ BEATS + REACTIONS)
// ============================================================================
function nextNpcBeat(G, npcId, act, poolLen) {
  if (!G) return 0;
  if (!G.puzzlesSolved || typeof G.puzzlesSolved !== 'object') G.puzzlesSolved = {};
  if (!G.npcBeats || typeof G.npcBeats !== 'object') G.npcBeats = {};
  const key = `npc_beat_${npcId}`;
  const actKey = `npc_act_${npcId}`;
  const storedAct = G.npcBeats[actKey] ?? G.puzzlesSolved[actKey];
  let idx = G.npcBeats[key] ?? G.puzzlesSolved[key] ?? 0;
  if (storedAct !== act) {
    idx = 0;
  }
  const picked = ((idx % poolLen) + poolLen) % poolLen;
  const next = (picked + 1) % poolLen;
  G.npcBeats[actKey] = act;
  G.npcBeats[key] = next;
  G.puzzlesSolved[actKey] = act;
  G.puzzlesSolved[key] = next;
  return picked;
}

function latestRescuedName(G) {
  if (!Array.isArray(G?.squishies)) return null;
  for (let i = SQUISHIES.length - 1; i >= 0; i--) {
    if (G.squishies[i]) return SQUISHIES[i].name;
  }
  return null;
}

function buildNpcActLines(npcId, ctx) {
  const { act, playerName: nm, rescued, loreCount, cavesCount, waystonesCount, hasKey, storiesDoneCount, G } = ctx;
  const latestSq = latestRescuedName(G);

  const scripts = {
    lottie: {
      1: [
        `Welcome to Sparkle Springs, ${nm}! Dip a paw in the pool and tell me—does the water feel two degrees cooler to you? Ever since the twelve Squishy Sprites vanished into Prism Bubbles, the valley has been holding its breath. Start by checking Mochi's bubble just West of here!`,
        `Between us, ${nm}, I count the floating yuzu peels when I worry—there were twelve this morning, one for each verse of the old Heartspring Lullaby. Before the frost, all twelve Sprites sang here every Autumn Lantern Eve!`,
        `Have you spotted the carved stone Lore Lanterns tucked at scenic overlooks in each of the 11 realms? There's one right across our own garden! Reading them might tell us why the spring began to chill.`
      ],
      2: [
        `Oh, my gills are tingling—the pool warmed up a whole degree the moment you reached ${rescued} rescues, ${nm}! With Aqua-Swim and Glitter Slide unlocked, the whole continent is opening up to you!`,
        `I pulled out the dusty steam-pipe blueprint behind the Ryokan last night. Every single one of the 11 realms is linked by warm underground veins flowing straight from our hot spring—and Mimi says her old sketchbook proves it!`,
        `If you visit Pip south in Neon Slime Marsh or Sunny east at Sunset Lagoon, ask them what the water has been humming lately. The Shattered Melody isn't gone, ${nm}—it's waiting to be gathered back home!`
      ],
      3: [
        `With ${rescued} Sprites back around our pool, the old Lullaby is half-awake—and your Sparkle Sing (E) can finally melt Crystal Barriers! Wait... before you head north, ${nm}, can I confess something quiet?`,
        `Everyone calls him "King Wobble" now, like some booming storm-king atop the Northern Citadel. But I still keep his brass yuzu-tea kettle polished on my back shelf. He used to be Lord Wobble, our Royal Bathkeeper—so clumsy he once dyed every towel pink with hibiscus tea!`,
        `Something broke his heart the winter the Great Frost came, ${nm}. Ask Sunny, Barnaby, or Luna about him on your travels—the valley still remembers the friend hiding behind those grumpy hiccups.`
      ],
      4: [
        `Listen to the Ryokan waterfalls, ${nm}—with ${rescued} Sprites home, the steam is practically humming in chorus! We are so close to the Crystal Choir finale atop the Northern Citadel!`,
        `Piecing together what Kiki and the Sprites remembered, I finally understand: you can't bonk frost out of a lonely heart with anger. Sing (E) at the living Yuzu Buds in Wobble's courtyard and share warm yuzu fruit—that will melt the Fizzy Curse gently!`,
        hasKey
          ? `You actually found Lord Wobble's Royal Bathhouse Master Key in Starlight Geode Grotto! He hid it for someone gentle enough to sing instead of smash—now all 10 Golden Chests will open for you, ${nm}!`
          : `If you haven't ventured far north to Starlight Geode Grotto yet, seek out the Golden Key Altar! Rumor says Lord Wobble left his own Bathhouse Master Key there before the frost closed in.`
      ],
      5: [
        `Sparkle Springs is glowing brighter than a hundred sunrises because of you, ${nm}!! Guess what showed up on the Ryokan steps at dawn? A basket of slightly lopsided honey-yuzu scones and a note signed: "Sorry about the hiccups. —Wobble."`,
        `My gills won't stop happy-wiggling! The twelve verses of the Heartspring Lullaby are weaving through every warm vein from the Emerald Forest to Alpine Peaks. Tonight's Grand Lantern Festival is officially yours, Co-Keeper ${nm}!`,
        loreCount >= 11
          ? `Wait—you uncovered ALL 11 Ancient Lore Stones, ${nm}?! Chronicler of the First Spring! Even I didn't know Wobble built the Ryokan just so one sleepy capybara wouldn't have to end its nap. That explains everything!`
          : `All ${rescued}/12 Sprites are splashing happily, and you've uncovered ${loreCount}/11 Ancient Lore Stones across the continent. Take your time soaking in every vista—the festival lanterns never run out of glow!`
      ]
    },

    mimi: {
      1: [
        `Darling ${nm}, welcome to the Rose Pavilion! A stylist can read a valley's heart just by its colors—and lately the sakura petals look positively shy. Bring back a few Squishy friends and watch the whole palette bloom!`,
        `I still keep my pink linen sketchbook under the vanity mirror, full of watercolors from the old Autumn Lantern Eves. Every Sprite had a signature ribbon—Mochi's strawberry bow was my proudest stitch!`,
        `Whenever you collect Sparkle Pearls or unlock new Friends, pop right over to my pavilion for a fresh look. After all, nobody unravels an ancient valley mystery without fabulous blush!`
      ],
      2: [
        `Ooh, ${nm}, you're glowing! Look at my old festival sketches—see those golden brush strokes connecting Spa Town to Meadow, Lagoon, and Windmill Hills? That's where the warm spring veins used to make flowers bloom in winter!`,
        `Fun gossip from the sketchbook: before anyone called him "King Wobble," Lord Wobble ordered a brand-new velvet bathrobe for every festival. His favorite was lavender with tiny embroidered rubber duckies!`,
        `Pip down in Slime Marsh swears the glowing puddles are pulsing in rhythm with our spa again. Go strut your new Aqua-Swim moves out east and south—and bring me back tales of the outer styles!`
      ],
      3: [
        `Honestly, ${nm}, it breaks my fashionable little heart hearing folks talk about "scary King Wobble." I still keep his freshly pressed bath-cape hanging behind my curtain—size extra-marshmallow!`,
        `You know what I think happened when the Great Frost rolled in? Wobble panicked like a stylist who dropped glitter on velvet, tried to trap the warmth in crystal, and accidentally froze himself inside his own worry.`,
        `With ${rescued} Squishy Sprites home and Sparkle Sing (E) unlocked, your aura is practically shimmering, ${nm}. Keep bringing the band back together—even a grumpy crown can't resist good harmony!`
      ],
      4: [
        `Stop everything, ${nm}—do you see that starlight sheen on your fur?! Nine-plus Sprites singing in the spa has lit up the whole Rose Pavilion like opening night!`,
        `Princess Lumi's spare satin bow is freshly ironed and waiting on my top shelf. Head up past the Crystal Gate when you're ready—show Wobble that warmth looks infinitely better shared than bottled up!`,
        hasKey
          ? `And oh my stars, the Golden Key! Those 10 Golden Chests hold festival treasures Wobble picked out himself—each one upgrades your wardrobe stars so you'll sparkle across all 11 realms!`
          : `Psst—if you want ultimate runway shimmer, visit Starlight Geode Grotto far north for the Golden Key. Wobble tucked gorgeous star upgrades inside every Golden Chest!`
      ],
      5: [
        `DARLING ${nm}!! You cured him!! Lord Wobble actually tiptoed up to my pavilion before breakfast asking if I could hem his old Royal Bathkeeper apron—and whispered "maybe just two tiny sparkles?"`,
        `The whole continent is dressed in lantern gold tonight! Between the 12 Sprites' stories and all the outfits we've styled, this is the most dazzling Lantern Festival Sparkle Springs has ever seen!`,
        `Come strike a pose anytime, ${nm}! Whether you roam as a capybara or swap into your Squishy besties, you're officially the trendsetter of all 11 realms!`
      ]
    },

    pip: {
      1: [
        `Whoa, ${nm}!! Keep your paws light—I'm logging luminous ripples in my mud-notebook! My 3 Glow-Tadpoles wandered off into the lavender pools, and I think leading them home will crack Boba's Prism Bubble!`,
        `Field Note #14: Neon Slime Marsh isn't spooky at all—it glows because warm water from Sparkle Springs sneaks underground and tickles the moon-moss! Just watch out for those ticklish Slime Geysers!`,
        `If you see a tall mossy stone lantern tucked on the terrace east of here, read it! My tail wags every time I hear the old stories about the marsh boardwalks.`
      ],
      2: [
        G.squishies?.[4]
          ? `Awooo-yay, ${nm}! All 3 Glow-Tadpoles are doing victory loops around my boots, and Boba is safely home! Plus I measured the marsh pulses—they match the Central Hot Spring beat for beat!`
          : `Okay, giant discovery, ${nm}!! I mapped the glowing puddles with muddy pawprints, and they form a glowing river vein pointing straight back to Sparkle Springs! Help me corral those 3 skittish Glow-Tadpoles with Shift-Slide!`,
        `Mimi told me the marsh used to host midnight frog-and-tadpole lantern concerts during the old festival. Puddles played a hollow lily drum so loud you could hear it from Bubblegum Meadow!`,
        `Wait till you follow the southern trail past the marsh into Misty Mushroom Canyon—rumor says all eleven underground spring veins crash together under a waterfall as tall as five Ryokans!`
      ],
      3: [
        `Psst, ${nm}—check out what I found carved under a giant lily pad! Before the Great Frost, Lord Wobble used to wade out here in ridiculous yellow galoshes just to untangle baby tadpoles from the reeds!`,
        `He hummed completely off-key the whole time, so the frogs had to croak louder to stay in tune—and he STILL brought everyone peppermint marsh-biscuits afterward. Does that sound like a villain to you?!`,
        `Now that you have Sparkle Sing (E), the jelly wall west of here can't hold out anymore! Melt it open and check on Fizz—the neon slimes are bouncing way smoother since you started singing!`
      ],
      4: [
        `Field Note #88: EMERGENCY HAPPINESS! The marsh pools are humming in 3/4 waltz time, ${nm}! With ${rescued} Sprites back in Spa Town, the underground warm vein is practically singing under my paws!`,
        `You're heading up toward the Northern Citadel soon, right? Tell Lord Wobble that Pip and the Glow-Tadpoles saved his spare yellow galoshes by the marsh dock—size colossal!`,
        cavesCount > 0
          ? `Word travels fast through the frog grapevine—you already cleared ${cavesCount}/6 Fizzy Cave Arenas! Every cave you calm takes more static out of the spring veins!`
          : `Watch out for the 6 Cave Arenas scattered across the outer frontiers too—my field notes say Fizzy Critters gather wherever a spring vein gets a knot in it!`
      ],
      5: [
        `BREAKING MARSH NEWS, ${nm}!! The 3 Glow-Tadpoles formed a synchronized swimming squad for the Grand Lantern Festival, and Lord Wobble judged from the dry bank—he held up a hand-painted sign saying "11 OUT OF 10"!`,
        `Every lily pad in Neon Slime Marsh is glowing soft lantern-mint tonight! My mud-notebook is officially out of pages, so I started writing happy notes on floating leaves instead.`,
        `Thanks for being the bravest trail buddy a baby wolf could ask for, ${nm}! If you ever hear the marsh humming at dusk, that's Verse III cheering your name!`
      ]
    },

    sunny: {
      1: [
        `Aloha, little wave! Welcome to Sunset Sparkle Lagoon, ${nm}! Those 3 Giant Clamshells north of the beach fell right asleep mid-chorus—once you learn Sparkle Sing (E), one sweet melody will wake 'em right up!`,
        `Catch the vibe of this bay, sport: golden sand, turquoise shallows, and warm amber currents that never go chilly. Try not to splash the sleepy crabs before they've had their nap!`,
        `If you hike up to the golden sandbar overlook near the Waystone, there's an old carved Lore Stone watching the bay. Even an old beach walrus gets misty reading that one.`
      ],
      2: [
        G.squishies?.[7]
          ? `Surf's up, ${nm}! Those 3 Giant Clamshells are belting out bass harmonies like a seaside choir! Feel like riding the boardwalk southeast to Starlight Carnival Pier?`
          : `Righteous moves with Aqua-Swim, ${nm}! Feel how warm the reef current is out by the Ocean Speed Rings? That heat travels all the way underground from Sparkle Springs!`,
        `Before the frost hit, I used to paddle past Carnival Pier at sunset when all the paper lanterns reflected on the water like floating tangerines. One day soon we'll get those lights glowing again, sport.`,
        `Pro lifeguard tip: if you're chasing Starla through the Lagoon Speed Rings, tap Shift to Aqua-Dash right past any fizzy reef urchins—smooth as butter on warm sand!`
      ],
      3: [
        `Hey, ${nm}... mind sitting by the tide a sec? Everybody up the road keeps calling him "King Wobble," like he's some big bad tide-monster. Let me tell you about my actual buddy Wobble.`,
        `After long shifts scrubbing tubs at the Ryokan, Lord Wobble used to waddle out here at dusk, float on his back with a yuzu balanced on his belly, and freak out if one drop of seawater touched his ears. Took him twenty minutes just to climb back onto his floatie!`,
        `That big marshmallow isn't a king, kiddo—he's just freezing and scared that everyone forgot the song. Bring that Sparkle Sing north and remind him how warm the lagoon feels, okay?`
      ],
      4: [
        `Whoa, look north over the horizon, ${nm}! Even from the beach I can see the starlight clearing over Crystal Cavern—${rescued} Sprites singing together is turning the whole tide warm!`,
        `You've got the whole bay riding behind you for the Citadel finale, little wave. Remember: Wobble's hiccups throw big ripple waves, so hop clean over 'em and share those warm yuzu oranges!`,
        hasKey
          ? `Heard you scored Wobble's old Bathhouse Master Key up in Starlight Geode Grotto! Check the Coral Tide Chest out on the eastern reef—bet he hid something shiny for our beach crew!`
          : `Before you wrap up your tour, keep an eye out for the Coral Tide Chest on the far reef—once you grab the Golden Key up in Geode Grotto, it pops right open!`
      ],
      5: [
        `ALOHA, CHAMPION ${nm}!! Guess who paddled out to Sunset Lagoon this morning in giant striped swim trunks? Lord Wobble himself! Challenged me to a sunset float-off—we both fell asleep in four minutes flat!`,
        `The Carnival Pier lanterns are shining all the way to Lighthouse Isle, the clamshells are singing doo-wop, and the tide feels like a warm hug. You nailed the biggest wave of all, sport!`,
        `Anytime you need a breather from saving continents, my cabana hammock and a cold coconut smoothie have your name on 'em, ${nm}!`
      ]
    },

    kiki: {
      1: [
        `Map check, ${nm}! I'm Kiki—Waystone tracker and shortcut nerd! Eleven ancient Waystones link every biome on this 2,400-meter continent (${waystonesCount}/11 attuned). Press [M] anytime to open your Atlas and Fast-Travel to any glowing stone!`,
        `See those big bouncy Rainbow Launch Flowers ringing Spa Town? They follow the exact underground warm-vein highways! Every biome they point to also hides a glowing Ancient Lore Stone (${loreCount}/11 discovered so far)!`,
        `My satchel's bursting with sketches—start in Bubblegum Meadow west of here, and keep your eyes peeled for Notice Boards whenever you reach a new town!`
      ],
      2: [
        `Ooh, telemetry update, ${nm}! You've attuned ${waystonesCount}/11 Waystones and uncovered ${loreCount}/11 Ancient Lore Stones! With Aqua-Swim active, the outer frontier realms are totally reachable now!`,
        `Funny map quirk I just spotted: the six outer frontiers—Emerald Forest, Windmill Hills, Geode Grotto, Alpine Peaks, Carnival Pier, and Mushroom Canyon—form a giant blossom ring around Sparkle Springs!`,
        `Want a secret explorer tip? Starlight Geode Grotto lies far north past Crystal Cavern. My compass goes haywire pointing at an ancient Altar tucked between its Twin Star Pools!`
      ],
      3: [
        `Hold your scarf, ${nm}—I overlaid all 6 Fizzy Cave Arenas (${cavesCount}/6 cleared) onto my vein map, and EVERY SINGLE ONE sits right on top of a pinched warm-spring artery!`,
        `That means when the Crystal Prism shattered up at the Citadel, the shockwave didn't just bubble the Sprites—it rattled the underground pipes clear out to Mushroom Canyon!`,
        `Have you chatted with Luna in Whispering Emerald Forest or Barnaby up on Cloudberry Alpine Peaks yet? Their Waystones are way out on the frontiers, and they both knew Lord Wobble before the frost!`
      ],
      4: [
        `My compass needle is spinning like a happy puppy tail, ${nm}!! ${rescued} Sprites rescued, ${waystonesCount}/11 Waystones lit, ${loreCount}/11 Lore Stones logged—every spring line on my map is glowing gold toward the Northern Citadel!`,
        hasKey
          ? `You unlocked the Golden Key in Starlight Geode Grotto!! Now I finally get why Wobble guarded it with crystal shells instead of an iron lock—he wanted a guardian who led with music, not muscle!`
          : `Before the grand Citadel finale, swing far north to Starlight Geode Grotto's Key Altar! Cure its three crystal crab guards and claim Lord Wobble's Golden Key!`,
        `Once all 12 voices unite, I bet even the oldest steles in the outer frontiers will sing back. Good luck up north, ${nm}—I'm drawing a giant star on the Citadel just for you!`
      ],
      5: [
        `EDITION TWO OF THE CONTINENT ATLAS IS COMPLETE, ${nm}!! Status check: ${rescued}/12 Sprites home, ${waystonesCount}/11 Waystones lit, ${loreCount}/11 Lore Stones found, ${cavesCount}/6 Caves cleared, and ${storiesDoneCount}/12 Sprite Stories finished!`,
        `Lord Wobble stopped by my Waystone with a brass compass and helped me label every secret hot-spring vent across all 11 realms! Turns out he built half the shortcuts himself when he was late for tea!`,
        loreCount >= 11
          ? `AND you discovered all 11 Lore Stones—officially the greatest explorer in Sparkle Springs history! I'm framing your map right beside Lottie's front desk!`
          : `Still hungry for adventure? There are ${11 - loreCount} Ancient Lore Stones left waiting at scenic overlooks across the continent—follow the golden chime glow!`
      ]
    },

    barnaby: {
      1: [
        `Brrr-avo, ${nm}! Making it all the way up Cloudberry Alpine Peaks takes true marshmallow-grade grit! Warm your paws by my cocoa mug—snow problem if you need a breather!`,
        `Notice those two steaming thermal pools tucked right into the snowdrifts? Even during the sharpest blizzards, the First Spring pushes warmth all the way up the mountain rocks. Nature loves a good hot tub!`,
        `Watch your footing along the Alpine Slalom chute and timber Sky-Bridge—and peek at the carved Lore Stone overlooking the ridge if you want a laugh about my grandfather!`
      ],
      2: [
        `Well chill my whiskers, ${nm}! You're already swimming and sliding like a mountain otter! Listen close to the thermal pools—can you hear faint musical bubbles popping under the snow?`,
        `That's the mountain spring vein answering back as you wake up the Sprites down in the valley! Every time a Prism Bubble pops below, my hot cocoa gets ten percent frothier—scientific fact!`,
        `If you spot Frostberry Yeti Cavern higher up the summit, don't let the name spook you—just a bunch of chilly Fizzy critters who forgot how to share the mountain sauna!`
      ],
      3: [
        `Pull up a snowbank, ${nm}, and let an old cocoa walrus tell you a story. Folks down south whisper about "King Wobble" like he's made of icicles. Truth? I knew Lord Wobble before the frost.`,
        `One winter, he hiked all the way up these cliffs just to check that our summit pools stayed warm for lost travelers. Right at the top, he tripped over his own scarf, rolled into a colossal snowball, and laughed so hard he melted a whole drift!`,
        `Trust these old tusks, ${nm}: nobody who laughs like that turns mean on purpose. The frost-shard on his heart just made him scared of losing everyone. Bring him warmth, not worry.`
      ],
      4: [
        `Look out from the summit ridge, ${nm}! The frost-clouds brooding over the Northern Citadel are finally thinning—you can practically see the pink lantern-glow rising from Sparkle Springs!`,
        `With ${rescued} Sprites back in the choir, you're carrying the whole continent's courage up that canyon road. Keep your knees bouncy for his jelly ripples and toss those golden yuzu straight to his heart!`,
        `And hey—if you spot Starla or Princess Lumi's star memories sparkling up on these cliffs later, come say hi! My marshmallows never freeze while a hero is visiting!`
      ],
      5: [
        `BRRR-ILLIANT WORK, ${nm}!! Raise a mug to the Grand Lantern Festival! Lord Wobble sent a whole crate of fresh valley yuzu up the Sky-Bridge this morning to zest into our summit cocoa!`,
        `He wrote a postcard asking if we could go sledding again next week—promised he'd tuck his scarf in this time so he doesn't become a runaway snowball. (I'm bringing two extra towels just in case!)`,
        `From the highest snowy peak to the warmest valley bath, the whole continent is cheering your name, ${nm}. Stay cozy out there!`
      ]
    },

    luna: {
      1: [
        `*Awooo~* Softly, friend ${nm}... welcome beneath the canopy of Whispering Emerald Forest. Stand still a moment by the river—can you hear the pines humming a melody that stops halfway through?`,
        `Long ago, twelve Sprites sang the Heartspring Lullaby while the forest roots carried the harmony west. Now the giant trees remember only Verse VI, repeating it gently in the wind until their chorus returns.`,
        `Follow the warm stone lanterns past the hollow log bridge, and pause by our mossy Lore Stone on the terrace—the old forest keeps its secrets kindly for those who listen.`
      ],
      2: [
        `*Awooo~* The emerald needles rustled the instant you crossed the bridge, ${nm}—they say ${rescued} voices have already returned to the central spring!`,
        `Deep in my glade sits the ancient Song Choir ring. The earliest Sprites carved those stones to rehearse before Autumn Lantern Eve, letting the wind carry each note across Cotton-Candy Hills.`,
        `Whenever you walk through Mossy Hollow Den or trace the glowing riverbanks, remember: every hidden glade in the outer frontiers holds a piece of the valley's memory.`
      ],
      3: [
        `Come closer under the boughs, ${nm}. The oldest pine in this forest—tall enough to brush twilight—just shared what it heard on the night the Crystal Prism broke.`,
        `When the glass fractured atop the Northern Citadel, Lord Wobble did not roar in triumph or anger. The wind carried his true voice all the way to these woods—crying out, "Wait... please don't go cold!" as the twelve melodies scattered like fireflies.`,
        `He tried to lock summer inside crystal because he feared losing the warmth everyone loved. Your Sparkle Sing (E) carries the gentleness this valley has been waiting for, ${nm}.`
      ],
      4: [
        `Look up through the pine needles, ${nm}—even the moon-blossom by my ear is glowing brighter! Nine or more verses are weaving back into the Crystal Choir!`,
        `Healing a frightened heart takes patience, laughter, and steady footsteps when storms hiccup across the stone. When you meet Lord Wobble, sing so clearly that he remembers his own gentle name.`,
        loreCount >= 8
          ? `Your paws carry the dust of ${loreCount} Ancient Lore Stones, ${nm}... the forest whispers that you are very close to unlocking the complete secret of the First Spring.`
          : `Before the final curtain falls, listen to the carved Lore Stones across the 11 realms (${loreCount}/11 read). Together they spell the oldest truth of Sparkle Springs.`
      ],
      5: [
        `*Awooo~!* Listen to the forest tonight, ${nm}... the pines, the canyon waterfall, the lagoon clams, and the Central Hot Spring are finally breathing in one single radiant chord!`,
        `Lord Wobble walked quietly across the hollow log bridge at twilight and bowed to the tallest pine, thanking it for keeping Verse VI safe while he was lost in the frost. The tree dropped a single golden pine-cone right onto his nose.`,
        loreCount >= 11
          ? `And you—Chronicler of the First Spring, reader of all 11 Ancient Steles—receive the Moon-Blossom Blessing! "Warmth kept in a crystal turns to ice; warmth poured into a friend never runs dry." May your trails always stay bright, ${nm}.`
          : `May the lanterns of Sparkle Springs always guide your paws, ${nm}. If you seek the last ${11 - loreCount} Lore Stones across the continent, the forest will sing a secret blessing when all 11 shine!`
      ]
    }
  };

  const npcActs = scripts[npcId];
  if (!npcActs) {
    return [
      `Mmm~ the Sparkle Springs hot water is extra cozy today! Enjoy exploring as ${ctx.activeCharName}!`,
      `Listen closely to the steam—when all twelve Squishy Sprites hum together, the whole valley glows like sunset!`,
      `Remember to soak in the Central Hot Spring whenever you need a warm speed boost for your travels across all 11 realms!`
    ];
  }
  const baseLines = [...(npcActs[act] || npcActs[1])];

  // Weave in 1 dynamic world-reactive beat so talking again always notices live progress!
  if (latestSq && act < 5 && npcId === 'lottie') {
    baseLines.push(`Did you see ${latestSq} splashing happily by the hot spring? Walk right up and chat with rescued Sprites at the pool edge—every single one remembers a secret story about Lord Wobble and their lost Lullaby verse!`);
  } else if (cavesCount >= 6 && npcId === 'kiki') {
    baseLines.push(`WAIT A SECOND—you cleared ALL SIX Fizzy Cave Arenas across the outer frontiers?! Every single underground spring artery is running smooth as silk now, ${nm}!`);
  } else if (loreCount > 0 && loreCount < 11 && (npcId === 'luna' || npcId === 'lottie')) {
    baseLines.push(`You've already decoded ${loreCount} of the 11 Ancient Spring Memory Steles! Every glowing lantern stone you find brings another warm piece of the First Spring back into focus.`);
  } else if (storiesDoneCount >= 6 && (npcId === 'mimi' || npcId === 'sunny')) {
    baseLines.push(`I heard you've already completed ${storiesDoneCount} of the 12 Sprite personal stories! Watching everyone remember the old Autumn Lantern Eve is making the whole continent glow, ${nm}!`);
  }

  return baseLines;
}

export function getNpcStoryDialogue(npc, app) {
  const ctx = getStoryContext(app);
  const id = npc?.id || 'spa';
  if (id === 'lottie' && app?.G) {
    app.G.talkedLottie = true;
  }
  const pool = buildNpcActLines(id, ctx);
  const idx = nextNpcBeat(app?.G, id, ctx.act, pool.length);
  app?.saveGame?.();
  return pool[idx];
}

export function getLoreStoneByBiome(biomeId) {
  return LORE_STONES.find(s => s.biome === biomeId) || null;
}

export function getLoreProgressSummary(G) {
  const found = ensureLoreFound(G);
  const count = found.filter(Boolean).length;
  return {
    count,
    total: LORE_STONES.length,
    complete: count >= LORE_STONES.length,
    items: LORE_STONES.map((st, i) => ({
      ...st,
      biomeLabel: BIOME_MAP[st.biome]?.name || st.biomeName,
      found: Boolean(found[i])
    }))
  };
}
