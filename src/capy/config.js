// ============================================================================
// CAPYBARA & THE SPARKLE SPRINGS 3D - CONFIG, CONSTANTS & HELPERS
// ============================================================================
export const SAVE_KEY = 'capy_sparkle_springs_3d_v3';
export const QUALITY_KEY = 'capy_sparkle_quality_v1';
export const QUALITY_TIERS = ['Low', 'Medium', 'High', 'Ultra'];

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist2 = (x1, z1, x2, z2) => Math.hypot(x2 - x1, z2 - z1);
export const rand = (a, b) => a + Math.random() * (b - a);

export function seeded(s) {
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export function lerpColor(h1, h2, t) {
  const p = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const a = p(h1), b = p(h2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}

export function rrect(c, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}

export function elli(c, x, y, rx, ry, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
}

export function circ(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
}

export function drawHeart(c, x, y, s, col) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y + s * 0.6);
  c.bezierCurveTo(x - s * 1.2, y - s * 0.2, x - s * 0.6, y - s * 1.1, x, y - s * 0.4);
  c.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.2, y - s * 0.2, x, y + s * 0.6);
  c.fill();
}

export function drawStar(c, x, y, r, col) {
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    if (i === 0) c.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    else c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  c.closePath();
  c.fill();
}

export const WATER_Y = -0.35;

export const WATERS = [
  { x: -92, z: -42, r: 17 }, { x: -98, z: -46, r: 11 }, { x: -86, z: -46, r: 11 },
  { x: 46,  z: 0,   r: 13 }, { x: 46,  z: -14, r: 13 }, { x: 46,  z: 14,  r: 13 },
  { x: 112, z: 8,   r: 25 }, { x: 126, z: 18,  r: 16 },
  { x: -32, z: -68, r: 18 }
];

export const BRIDGES = [
  { x: -92, z: -42, r: 6.5 },
  { x: 126, z: 18,  r: 7.5 },
  { x: -40, z: -72, r: 7.5 }
];

export const COSMETICS = {
  fur: [
    { id: 'cocoa',     name: 'Classic Cocoa',      cost: 0,   main: '#b57c52', dark: '#875433', belly: '#e3b891', nose: '#4a2c1d' },
    { id: 'pink',      name: 'Strawberry Milk',    cost: 0,   main: '#f9a8c9', dark: '#d6739d', belly: '#ffe0ee', nose: '#87365a' },
    { id: 'cow',       name: 'Strawberry Cow',     cost: 18,  main: '#fff7f2', dark: '#ff7aa8', belly: '#ffe3ee', nose: '#d95b8a', pattern: 'cow' },
    { id: 'tuxedo',    name: 'Dapper Tuxedo',      cost: 24,  main: '#252230', dark: '#14111c', belly: '#fffdf9', nose: '#463f57', pattern: 'tuxedo' },
    { id: 'lavender',  name: 'Lavender Dream',     cost: 28,  main: '#c8a8f9', dark: '#9872d4', belly: '#efe3ff', nose: '#5b398f' },
    { id: 'mint',      name: 'Mint Choco-Chip',    cost: 32,  main: '#95ebd5', dark: '#4f3328', belly: '#dcfff5', nose: '#316b5b', pattern: 'cookies' },
    { id: 'tiger',     name: 'Bengal Marmalade',   cost: 36,  main: '#ff9642', dark: '#3b1d11', belly: '#fff2de', nose: '#5c2614', pattern: 'tiger' },
    { id: 'matcha',    name: 'Matcha Cream',       cost: 38,  main: '#a3d9a5', dark: '#68a86b', belly: '#f0fae9', nose: '#2f5e34' },
    { id: 'cookies',   name: 'Cookies & Cream',    cost: 42,  main: '#f5efe6', dark: '#2c2229', belly: '#ffffff', nose: '#3b2835', pattern: 'cookies' },
    { id: 'blueberry', name: 'Blueberry Milk',     cost: 44,  main: '#9bc4ff', dark: '#5f8ee0', belly: '#e6f0ff', nose: '#2d4a8a' },
    { id: 'calico',    name: 'Lucky Calico',       cost: 48,  main: '#fff6ea', dark: '#e07a38', belly: '#ffffff', nose: '#3a242b', pattern: 'calico' },
    { id: 'honey',     name: 'Golden Peach',       cost: 52,  main: '#ffc285', dark: '#d98e4e', belly: '#fff0db', nose: '#7a4419' },
    { id: 'leopard',   name: 'Snow Leopard',       cost: 58,  main: '#e8ecf2', dark: '#495066', belly: '#ffffff', nose: '#5c3c52', pattern: 'leopard' },
    { id: 'cherry',    name: 'Cherry Blossom',     cost: 64,  main: '#ffb3c6', dark: '#e06c8e', belly: '#fff0f5', nose: '#7d2846' },
    { id: 'confetti',  name: 'Birthday Sprinkles', cost: 72,  main: '#fff4dc', dark: '#ff69eb', belly: '#ffffff', nose: '#ff4d88', pattern: 'confetti' },
    { id: 'magma',     name: 'Molten Lava Fudge',  cost: 80,  main: '#592536', dark: '#ff5400', belly: '#ffb703', nose: '#ff2a5f', pattern: 'magma' },
    { id: 'galaxy',    name: 'Rainbow Shimmer',    cost: 88,  main: '#ff9ebb', dark: '#9b87f5', belly: '#fff5fa', nose: '#5c2d91', rainbow: true },
    { id: 'aurora',    name: 'Aurora Borealis',    cost: 96,  main: '#64dfdf', dark: '#7400b8', belly: '#d8f3dc', nose: '#4ea8de', rainbow: true, pattern: 'aurora' },
    { id: 'starlight', name: 'Starlight Opal',     cost: 105, main: '#d0bfff', dark: '#845ef7', belly: '#f8f0ff', nose: '#42217d', rainbow: true },
    { id: 'gold24k',   name: '24K Imperial Gold',  cost: 125, main: '#ffd659', dark: '#c98a18', belly: '#fff7cc', nose: '#7a4e08', pattern: 'gold24k' }
  ],
  makeup: [
    { id: 'natural',      name: 'Sweet & Natural',     cost: 0,   shadow: null,      lashes: 1 },
    { id: 'pinkglam',     name: 'Pink Doll Lashes',    cost: 0,   shadow: '#ff7eb9', lashes: 3 },
    { id: 'cucumber',     name: 'Spa Cucumber Slices', cost: 16,  shadow: '#74c69d', lashes: 0, special: 'cucumber' },
    { id: 'starshades',   name: 'Elton Star Shades',   cost: 22,  shadow: '#ff4d88', lashes: 0, special: 'starshades' },
    { id: 'lilac',        name: 'Fairy Wing Liner',    cost: 25,  shadow: '#b388ff', lashes: 3, wing: true },
    { id: 'heartglasses', name: 'Rose Heart Frames',   cost: 30,  shadow: '#ff85a1', lashes: 0, special: 'heartglasses' },
    { id: 'rosegold',     name: 'Rose-Gold Shimmer',   cost: 32,  shadow: '#f4a261', lashes: 3 },
    { id: 'monocle',      name: 'Baron Gold Monocle',  cost: 38,  shadow: '#e9c46a', lashes: 2, special: 'monocle' },
    { id: 'mermaid',      name: 'Aqua Shimmer',        cost: 40,  shadow: '#48bfe3', lashes: 3 },
    { id: 'berrywing',    name: 'Berry Cat-Eye',       cost: 48,  shadow: '#ff4d88', lashes: 4, wing: true },
    { id: 'cybervisor',   name: 'Neon Cyber Visor',    cost: 54,  shadow: '#00f5d4', lashes: 0, special: 'cybervisor' },
    { id: 'goldstar',     name: 'Starlight Eyes',      cost: 58,  shadow: '#ffd166', lashes: 3, starEye: true },
    { id: 'cleopatra',    name: 'Royal Pharaoh Liner', cost: 66,  shadow: '#f5b700', lashes: 4, wing: true, special: 'cleopatra' },
    { id: 'masquerade',   name: 'Venetian Opera Mask', cost: 72,  shadow: '#c9184a', lashes: 3, special: 'masquerade' },
    { id: 'rainbow',      name: 'Prism Heart Glam',    cost: 76,  shadow: 'rainbow', lashes: 4, wing: true, heartEye: true },
    { id: 'shoujo',       name: 'Ultra Anime Sparkle', cost: 86,  shadow: '#ff9ebb', lashes: 4, wing: true, special: 'shoujo' },
    { id: 'celestial',    name: 'Celestial Starry',    cost: 92,  shadow: '#72efdd', lashes: 4, wing: true, starEye: true }
  ],
  blush: [
    { id: 'rosy',      name: 'Rosy Peaches',        cost: 0,  color: '#ff7aa2', sticker: null },
    { id: 'hearts',    name: 'Pink Love Hearts',    cost: 0,  color: '#ff8fab', sticker: 'heart' },
    { id: 'mustache',  name: 'Dapper Mustache',     cost: 16, color: '#ff9ebb', sticker: 'mustache' },
    { id: 'bandaid',   name: 'Scraped-Knee Plaster',cost: 20, color: '#ff8fab', sticker: 'bandaid' },
    { id: 'stars',     name: 'Starlight Specks',    cost: 24, color: '#ffa6c1', sticker: 'stars' },
    { id: 'whiskers',  name: 'Curled Kitty Whiskers',cost: 28, color: '#ff9ebb', sticker: 'whiskers' },
    { id: 'sunshine',  name: 'Peach Sunbeams',      cost: 30, color: '#ffb482', sticker: 'stars' },
    { id: 'cherries',  name: 'Twin Sweet Cherries', cost: 34, color: '#ff5d8f', sticker: 'cherries' },
    { id: 'pearl',     name: 'Pearl Dewdrops',      cost: 38, color: '#f4a4ff', sticker: 'pearls' },
    { id: 'kiss',      name: 'Ruby Smooch Print',   cost: 42, color: '#ff2a5f', sticker: 'kiss' },
    { id: 'berry',     name: 'Strawberry Cheek',    cost: 45, color: '#ff6b8b', sticker: 'berry' },
    { id: 'rainbowst', name: 'Rainbow Cheek Paint', cost: 50, color: '#ff85a1', sticker: 'rainbowst' },
    { id: 'sugar',     name: 'Sugarplum Hearts',    cost: 52, color: '#d78cff', sticker: 'heart' },
    { id: 'butterfly', name: 'Fairy Butterfly Art', cost: 60, color: '#c77dff', sticker: 'butterfly' },
    { id: 'glitter',   name: 'Holo Sparkles',       cost: 68, color: '#ff85d0', sticker: 'sparkle' },
    { id: 'lightning', name: 'Glam Rock Bolts',     cost: 76, color: '#ffd166', sticker: 'lightning' },
    { id: 'rainbow',   name: 'Rainbow Prism',       cost: 84, color: '#ff9ebb', sticker: 'sparkle' }
  ],
  hat: [
    { id: 'yuzu',        name: 'Spa Yuzu Orange',       cost: 0 },
    { id: 'bow',         name: 'Satin Pink Bow',        cost: 0 },
    { id: 'pancakes',    name: 'Syrup Pancake Stack',   cost: 24 },
    { id: 'cupcake',     name: 'Sprinkle Cupcake',      cost: 30 },
    { id: 'frog',        name: 'Lilypad Frog Hat',      cost: 36 },
    { id: 'shark',       name: 'Chompy Plush Shark',    cost: 40 },
    { id: 'straw',       name: 'Sunny Straw Hat',       cost: 44 },
    { id: 'sundae',      name: 'Mega Banana Split',     cost: 48 },
    { id: 'axolotl',     name: 'Baby Axolotl Pal',      cost: 55 },
    { id: 'jacuzzi',     name: 'Duckie Onsen Hot-Tub',  cost: 58 },
    { id: 'ramen',       name: 'Floating Ramen Bowl',   cost: 62 },
    { id: 'tiara',       name: 'Princess Tiara',        cost: 68 },
    { id: 'pirate',      name: 'Captain & Mini Parrot', cost: 72 },
    { id: 'bunny',       name: 'Floppy Bunny Ears',     cost: 74 },
    { id: 'octopusChef', name: 'Sous-Chef Octo Toque',  cost: 78 },
    { id: 'teapot',      name: 'Pouring Tea Party',     cost: 82 },
    { id: 'wizard',      name: 'Astral Wizard Spire',   cost: 86 },
    { id: 'halo',        name: 'Golden Angel Halo',     cost: 90 },
    { id: 'disco',       name: 'Fever Disco Ball',      cost: 95 },
    { id: 'cake',        name: '3-Tier Birthday Cake',  cost: 100 },
    { id: 'unicorn',     name: 'Unicorn Crown',         cost: 105 },
    { id: 'ufo',         name: 'Alien UFO Abduction',   cost: 112 },
    { id: 'solar',       name: 'Orbiting Solar System', cost: 118 },
    { id: 'chandelier',  name: 'Grand Palace Chandelier', cost: 130 }
  ],
  trail: [
    { id: 'bubbles',     name: 'Soap Bubbles',         cost: 0 },
    { id: 'petals',      name: 'Sakura Petals',        cost: 0 },
    { id: 'hearts',      name: 'Floating Hearts',      cost: 28 },
    { id: 'donuts',      name: 'Sprinkle Donuts',      cost: 32 },
    { id: 'stars',       name: 'Rainbow Stars',        cost: 38 },
    { id: 'boba',        name: 'Boba Milk-Tea Pearls', cost: 42 },
    { id: 'butterflies', name: 'Pastel Butterflies',   cost: 46 },
    { id: 'notes',       name: 'Symphony Music Notes', cost: 52 },
    { id: 'slime',       name: 'Neon Slime Drops',     cost: 56 },
    { id: 'duckies',     name: 'Mini Rubber Duckies',  cost: 60 },
    { id: 'snowflakes',  name: 'Alpine Snowflakes',    cost: 64 },
    { id: 'coins',       name: 'Spinning Gold Coins',  cost: 72 },
    { id: 'confetti',    name: 'Party Confetti',       cost: 78 },
    { id: 'rainbows',    name: 'Neon Prism Shards',    cost: 86 },
    { id: 'galaxy',      name: 'Fairy Pixie Dust',     cost: 95 },
    { id: 'crowns',      name: 'Royal Gold Crowns',    cost: 110 }
  ]
};

export const SQUISHIES = [
  { id: 0,  name: 'Mochi',         title: 'Strawberry Cat Squishy',    sp: 'cat',     col: '#ff9ebb', acc: '#ff4d88', x: -24,  z: 15,   q: 'Purr-boing! My strawberry ears are extra squishy today!' },
  { id: 1,  name: 'Peaches',       title: 'Blossom Bunny Squishy',     sp: 'bunny',   col: '#ffc2d1', acc: '#ff8fab', x: -72,  z: -12,  q: 'Yay! You lit up every petal in the Fairy Flower Ring!' },
  { id: 2,  name: 'Puddles',       title: 'Minty Frog Squishy',        sp: 'frog',    col: '#95f2d9', acc: '#38b000', x: -112, z: 16,   q: 'Ribbit-squish! You bounced up the Meadow Cliff like a pro!' },
  { id: 3,  name: 'Gummy',         title: 'Grape Bear Squishy',        sp: 'bear',    col: '#d0a9f5', acc: '#9d4edd', x: -92,  z: -42,  q: 'Swimming out to Heart Island was so refreshing!' },
  { id: 4,  name: 'Boba',          title: 'Taro Panda Squishy',        sp: 'panda',   col: '#e5d4ff', acc: '#5a189a', x: -16,  z: 66,   q: 'Thank you for bringing the 3 little Glow-Tadpoles home!' },
  { id: 5,  name: 'Jiggly',        title: 'Lemon Duckie Squishy',      sp: 'duck',    col: '#ffe97f', acc: '#ff9f1c', x: 34,   z: 88,   q: 'Quack-boing! Giant slime pads are the bounciest beds ever!' },
  { id: 6,  name: 'Fizz',          title: 'Cotton-Candy Octo Squishy', sp: 'octo',    col: '#9bf6ff', acc: '#ff70a6', x: -46,  z: 94,   q: 'Pop!! Your Sparkle Song melted that giant bubble right open!' },
  { id: 7,  name: 'Sunny-Bun',     title: 'Pineapple Seal Squishy',    sp: 'seal',    col: '#ffd6a5', acc: '#ff9770', x: 82,   z: -24,  q: 'Arf-arf! Waking up the 3 Pearl Clamshells was magical!' },
  { id: 8,  name: 'Starla',        title: 'Mermaid Narwhal Squishy',   sp: 'narwhal', col: '#a0c4ff', acc: '#ff85d0', x: 126,  z: 18,   q: 'Whoooosh! Riding those Ocean Speed Rings was awesome!' },
  { id: 9,  name: 'Twinkle',       title: 'Pastel Unicorn Squishy',    sp: 'unicorn', col: '#ffccf9', acc: '#ffd166', x: 110,  z: 50,   q: 'Zoom-sparkle! You dashed through every Beach Hoop!' },
  { id: 10, name: 'Glimmer',       title: 'Amethyst Fox Squishy',      sp: 'fox',     col: '#c77dff', acc: '#72efdd', x: -40,  z: -72,  q: 'Your singing made the Crystal Lotuses bloom like stars!' },
  { id: 11, name: 'Princess Lumi', title: 'Royal Axolotl Squishy',     sp: 'axolotl', col: '#ffafcc', acc: '#ffd166', x: 0,    z: -106, q: 'Hooray!! King Wobble’s hiccups are cured—SPA PARTY TIME!!' }
];

// ============================================================================
// V2 EXPANSION CONTRACTS: 11 BIOMES, PLAYABLE CAST, CAVES, CHESTS & ARCADE
// ============================================================================
export const WORLD_W = 960;
export const WORLD_D = 840;
export const PLAY_LIMIT_X = 462;
export const PLAY_LIMIT_Z = 402;

const BIOME_ENTRIES = [
  { id: 'hub',       code: 0,  name: 'Sparkle Springs Spa Town',   subtitle: 'Cozy Central Hot Springs & Boutique',     center: [0, 0],     recLevel: 1, waystone: [0, 18],     questBoard: [12, 16],    color: '#ffd6e7', accent: '#ff4d88' },
  { id: 'meadow',    code: 1,  name: 'Bubblegum Meadow',           subtitle: 'Sakura Petals & Fairy Flower Rings',      center: [-90, 0],   recLevel: 1, waystone: [-82, 8],    questBoard: [-74, 10],   color: '#c7f2cb', accent: '#ff7eb9' },
  { id: 'lagoon',    code: 2,  name: 'Sunset Sparkle Lagoon',      subtitle: 'Golden Beaches, Speed Rings & Clams',     center: [95, 10],   recLevel: 2, waystone: [86, -6],    questBoard: [78, 8],     color: '#ffe5b4', accent: '#48bfe3' },
  { id: 'marsh',     code: 3,  name: 'Neon Slime Marsh',           subtitle: 'Bouncy Gel Pads & Glow-Tadpoles',         center: [0, 75],    recLevel: 2, waystone: [-12, 68],   questBoard: null,        color: '#dec9ff', accent: '#80ffdb' },
  { id: 'cavern',    code: 4,  name: 'Crystal Glow Cavern',        subtitle: 'Aurora Shards & King Wobble’s Keep',      center: [0, -80],   recLevel: 3, waystone: [12, -70],   questBoard: null,        color: '#5a3d8a', accent: '#72efdd' },
  { id: 'forest',    code: 5,  name: 'Whispering Emerald Forest',  subtitle: 'Sunlit Canopy, Moss Ruins & Song Choir',  center: [-310, -70],recLevel: 4, waystone: [-260, -50], questBoard: [-275, -42], color: '#95d5b2', accent: '#52b788' },
  { id: 'hills',     code: 6,  name: 'Cotton-Candy Windmill Hills',subtitle: 'Breezy Pastel Ridges & Sky Updrafts',     center: [-300, 265],recLevel: 5, waystone: [-250, 220], questBoard: [-260, 232], color: '#ffc8dd', accent: '#cdb4db' },
  { id: 'grotto',    code: 7,  name: 'Starlight Geode Grotto',     subtitle: 'Luminous Amethyst Vaults & Star Pools',   center: [-20, -280],recLevel: 6, waystone: [10, -220],  questBoard: [-12, -230], color: '#7b2cbf', accent: '#c77dff' },
  { id: 'peaks',     code: 8,  name: 'Cloudberry Alpine Peaks',    subtitle: 'Snow-Capped Slopes & Frosted Springs',    center: [310, -265],recLevel: 7, waystone: [245, -205], questBoard: [260, -215], color: '#bde0fe', accent: '#ff9ebb' },
  { id: 'boardwalk', code: 9,  name: 'Starlight Carnival Pier',    subtitle: 'Lantern Boardwalk, Wheel & Gachapon',     center: [320, 155], recLevel: 8, waystone: [255, 130],  questBoard: [272, 138],  color: '#ffcdb2', accent: '#ffd166' },
  { id: 'canyon',    code: 10, name: 'Misty Mushroom Canyon',      subtitle: 'Giant Glowing Toadstools & Dew Orbs',     center: [10, 275],  recLevel: 9, waystone: [-18, 225],  questBoard: [18, 232],   color: '#b8e0d2', accent: '#ff70a6' }
];

export const BIOME_DEFS = BIOME_ENTRIES;
export const BIOME_LIST = BIOME_ENTRIES;
export const BIOME_MAP = Object.fromEntries(BIOME_ENTRIES.map(b => [b.id, b]));
for (const b of BIOME_ENTRIES) {
  Object.defineProperty(BIOME_DEFS, b.id, { value: b, enumerable: false, configurable: true });
}

export const CHAR_SPECS = {
  capy: {
    id: 'capy', sqIndex: -1, name: 'Capybara', species: 'capy', title: 'Cozy Spa Guardian',
    perkName: 'Spa Harmony', perkDesc: 'Balanced speed, smooth swim, & full glam wardrobe!',
    speedMul: 1.0, jumpVel: 14.5, swimSpdMul: 1.0, slideSpd: 28, singR: 16, magnetR: 2.6,
    gait: 'trot', submergeY: -0.45, hatOffset: [0, 1.55, 0.45], accent: '#ff85a1'
  },
  sq_0: {
    id: 'sq_0', sqIndex: 0, name: SQUISHIES[0].name, species: SQUISHIES[0].sp, title: SQUISHIES[0].title,
    perkName: 'Berry Pounce', perkDesc: 'Nimble sprint & springy cat jump!',
    speedMul: 1.12, jumpVel: 15.8, swimSpdMul: 0.96, slideSpd: 30, singR: 15, magnetR: 3.0,
    gait: 'pounce', submergeY: -0.25, hatOffset: [0, 1.05, 0.0], accent: SQUISHIES[0].acc
  },
  sq_1: {
    id: 'sq_1', sqIndex: 1, name: SQUISHIES[1].name, species: SQUISHIES[1].sp, title: SQUISHIES[1].title,
    perkName: 'Blossom Leap', perkDesc: 'Highest bunny hop to reach tall ledges!',
    speedMul: 1.06, jumpVel: 17.5, swimSpdMul: 0.96, slideSpd: 29, singR: 15, magnetR: 3.0,
    gait: 'hop', submergeY: -0.25, hatOffset: [0, 1.15, 0.0], accent: SQUISHIES[1].acc
  },
  sq_2: {
    id: 'sq_2', sqIndex: 2, name: SQUISHIES[2].name, species: SQUISHIES[2].sp, title: SQUISHIES[2].title,
    perkName: 'Ribbit Rocket', perkDesc: 'High frog jump & swift pond paddle!',
    speedMul: 1.04, jumpVel: 16.8, swimSpdMul: 1.25, slideSpd: 28, singR: 16, magnetR: 2.8,
    gait: 'hop', submergeY: -0.32, hatOffset: [0, 0.95, 0.0], accent: SQUISHIES[2].acc
  },
  sq_3: {
    id: 'sq_3', sqIndex: 3, name: SQUISHIES[3].name, species: SQUISHIES[3].sp, title: SQUISHIES[3].title,
    perkName: 'Gummy Magnet', perkDesc: 'Pulls nearby Sparkle Pearls from far away!',
    speedMul: 0.98, jumpVel: 14.5, swimSpdMul: 1.05, slideSpd: 28, singR: 18, magnetR: 6.5,
    gait: 'waddle', submergeY: -0.28, hatOffset: [0, 1.05, 0.0], accent: SQUISHIES[3].acc
  },
  sq_4: {
    id: 'sq_4', sqIndex: 4, name: SQUISHIES[4].name, species: SQUISHIES[4].sp, title: SQUISHIES[4].title,
    perkName: 'Boba Roll', perkDesc: 'Super fast Glitter Slide & pearl attraction!',
    speedMul: 1.02, jumpVel: 14.8, swimSpdMul: 1.05, slideSpd: 33, singR: 16, magnetR: 4.5,
    gait: 'waddle', submergeY: -0.28, hatOffset: [0, 1.05, 0.0], accent: SQUISHIES[4].acc
  },
  sq_5: {
    id: 'sq_5', sqIndex: 5, name: SQUISHIES[5].name, species: SQUISHIES[5].sp, title: SQUISHIES[5].title,
    perkName: 'Splash Paddle', perkDesc: 'Buoyant duck swim & cheerful waddle!',
    speedMul: 1.03, jumpVel: 15.0, swimSpdMul: 1.30, slideSpd: 30, singR: 17, magnetR: 3.2,
    gait: 'waddle', submergeY: -0.22, hatOffset: [0, 1.02, 0.0], accent: SQUISHIES[5].acc
  },
  sq_6: {
    id: 'sq_6', sqIndex: 6, name: SQUISHIES[6].name, species: SQUISHIES[6].sp, title: SQUISHIES[6].title,
    perkName: 'Bubble Chorus', perkDesc: 'Extra-wide Sparkle Sing & buoyant float!',
    speedMul: 1.02, jumpVel: 15.2, swimSpdMul: 1.25, slideSpd: 29, singR: 21, magnetR: 3.8,
    gait: 'float', submergeY: -0.30, hatOffset: [0, 1.05, 0.0], accent: SQUISHIES[6].acc
  },
  sq_7: {
    id: 'sq_7', sqIndex: 7, name: SQUISHIES[7].name, species: SQUISHIES[7].sp, title: SQUISHIES[7].title,
    perkName: 'Belly Surf', perkDesc: 'Fast sea-glide & slick coastal slide!',
    speedMul: 1.04, jumpVel: 14.4, swimSpdMul: 1.35, slideSpd: 32, singR: 16, magnetR: 3.4,
    gait: 'slide', submergeY: -0.30, hatOffset: [0, 0.96, 0.1], accent: SQUISHIES[7].acc
  },
  sq_8: {
    id: 'sq_8', sqIndex: 8, name: SQUISHIES[8].name, species: SQUISHIES[8].sp, title: SQUISHIES[8].title,
    perkName: 'Tidal Glide', perkDesc: 'Fastest swimmer across oceans & lagoons!',
    speedMul: 1.05, jumpVel: 15.0, swimSpdMul: 1.45, slideSpd: 31, singR: 18, magnetR: 3.6,
    gait: 'float', submergeY: -0.26, hatOffset: [0, 1.08, 0.0], accent: SQUISHIES[8].acc
  },
  sq_9: {
    id: 'sq_9', sqIndex: 9, name: SQUISHIES[9].name, species: SQUISHIES[9].sp, title: SQUISHIES[9].title,
    perkName: 'Comet Dash', perkDesc: 'Top land speed & dazzling rainbow slide!',
    speedMul: 1.18, jumpVel: 16.0, swimSpdMul: 1.08, slideSpd: 35, singR: 17, magnetR: 3.8,
    gait: 'gallop', submergeY: -0.28, hatOffset: [0, 1.12, 0.0], accent: SQUISHIES[9].acc
  },
  sq_10: {
    id: 'sq_10', sqIndex: 10, name: SQUISHIES[10].name, species: SQUISHIES[10].sp, title: SQUISHIES[10].title,
    perkName: 'Starlight Resonance', perkDesc: 'Wide crystal song & speedy fox trot!',
    speedMul: 1.12, jumpVel: 15.6, swimSpdMul: 1.10, slideSpd: 31, singR: 22, magnetR: 5.5,
    gait: 'trot', submergeY: -0.28, hatOffset: [0, 1.08, 0.0], accent: SQUISHIES[10].acc
  },
  sq_11: {
    id: 'sq_11', sqIndex: 11, name: SQUISHIES[11].name, species: SQUISHIES[11].sp, title: SQUISHIES[11].title,
    perkName: 'Royal Aura', perkDesc: 'Amplifies speed, swim, sing radius & magnet!',
    speedMul: 1.10, jumpVel: 15.8, swimSpdMul: 1.30, slideSpd: 33, singR: 24, magnetR: 6.0,
    gait: 'float', submergeY: -0.30, hatOffset: [0, 1.10, 0.0], accent: SQUISHIES[11].acc
  }
};

export const CAVE_DEFS = [
  { id: 'cave_forest',    name: 'Mossy Hollow Den',        biome: 'forest',    x: -355, z: -125, recLevel: 1,  waves: 2, rewardPearls: 25, rewardTokens: 3,  flavor: 'Sleepy moss puffs hide behind ancient emerald roots.' },
  { id: 'cave_hills',     name: 'Sugarplum Windmill Vault',biome: 'hills',     x: -350, z: 310,  recLevel: 3,  waves: 2, rewardPearls: 30, rewardTokens: 4,  flavor: 'Breezy cotton-candy gusts swirl inside the hilltop cellar.' },
  { id: 'cave_grotto',    name: 'Amethyst Prism Sanctum',  biome: 'grotto',    x: -55,  z: -335, recLevel: 5,  waves: 3, rewardPearls: 40, rewardTokens: 5,  flavor: 'Resonant geode pillars hum with starlight harmonies.' },
  { id: 'cave_peaks',     name: 'Frostberry Yeti Cavern',  biome: 'peaks',     x: 365,  z: -315, recLevel: 7,  waves: 3, rewardPearls: 50, rewardTokens: 6,  flavor: 'Shimmering ice crystals frame a cozy thermal grotto.' },
  { id: 'cave_boardwalk', name: 'Sunken Kraken Grotto',    biome: 'boardwalk', x: 375,  z: 215,  recLevel: 9,  waves: 3, rewardPearls: 60, rewardTokens: 7,  flavor: 'Neon carnival lanterns echo beneath the moonlit pier.' },
  { id: 'cave_canyon',    name: 'Sporecrown Elder Temple', biome: 'canyon',    x: 45,   z: 335,  recLevel: 10, waves: 4, rewardPearls: 80, rewardTokens: 10, flavor: 'Bioluminescent caps guard the grand finale trial.' }
];

export const GOLDEN_CHEST_SPOTS = [
  { id: 'chest_hub',       biome: 'hub',       x: 24,   z: -22,  label: 'Spa Terrace Vault',        pearls: 20, tokens: 2, starUpgradeId: 'fur:galaxy' },
  { id: 'chest_meadow',    biome: 'meadow',    x: -122, z: -32,  label: 'Sakura Shrine Chest',      pearls: 25, tokens: 2, starUpgradeId: 'hat:tiara' },
  { id: 'chest_lagoon',    biome: 'lagoon',    x: 132,  z: -35,  label: 'Coral Tide Chest',         pearls: 25, tokens: 3, starUpgradeId: 'makeup:mermaid' },
  { id: 'chest_cavern',    biome: 'cavern',    x: 46,   z: -98,  label: 'Prism Overlook Chest',     pearls: 30, tokens: 3, starUpgradeId: 'trail:galaxy' },
  { id: 'chest_forest',    biome: 'forest',    x: -230, z: -130, label: 'Emerald Canopy Chest',     pearls: 35, tokens: 4, starUpgradeId: 'fur:mint' },
  { id: 'chest_hills',     biome: 'hills',     x: -225, z: 310,  label: 'Pinwheel Ridge Chest',     pearls: 40, tokens: 4, starUpgradeId: 'hat:cupcake' },
  { id: 'chest_grotto',    biome: 'grotto',    x: 85,   z: -310, label: 'Geode Altar Chest',        pearls: 45, tokens: 5, starUpgradeId: 'makeup:rainbow' },
  { id: 'chest_peaks',     biome: 'peaks',     x: 280,  z: -325, label: 'Cloudberry Summit Chest',  pearls: 50, tokens: 5, starUpgradeId: 'hat:unicorn' },
  { id: 'chest_boardwalk', biome: 'boardwalk', x: 345,  z: 75,   label: 'Starlight Pier Strongbox', pearls: 55, tokens: 6, starUpgradeId: 'blush:glitter' },
  { id: 'chest_canyon',    biome: 'canyon',    x: -60,  z: 310,  label: 'Toadstool Vault Chest',    pearls: 60, tokens: 6, starUpgradeId: 'trail:stars' }
];

export const ARCADE_SPOTS = {
  gachapon: [
    { id: 'gacha_hub',       biome: 'hub',       x: 22,  z: 10 },
    { id: 'gacha_boardwalk', biome: 'boardwalk', x: 295, z: 145 }
  ],
  clamshell: [
    { id: 'clam_lagoon',     biome: 'lagoon',    x: 92,  z: 22 },
    { id: 'clam_boardwalk',  biome: 'boardwalk', x: 315, z: 125 }
  ],
  wheel: [
    { id: 'wheel_hub',       biome: 'hub',       x: -14, z: 24 },
    { id: 'wheel_boardwalk', biome: 'boardwalk', x: 335, z: 175 }
  ],
  minigames: [
    { id: 'mg_meadow_dash',  name: 'Bubblegum Blossom Dash',   biome: 'meadow', x: -65,  z: 22,   targetX: -128, targetZ: -18,  parTimes: [16, 22, 30], desc: 'Dash across the Bubblegum Meadow flower trail!' },
    { id: 'mg_lagoon_surf',  name: 'Sunset Wave Slalom',       biome: 'lagoon', x: 76,   z: 28,   targetX: 136,  targetZ: -20,  parTimes: [15, 21, 28], desc: 'Skim the Sunset Lagoon waves through the buoys!' },
    { id: 'mg_hills_glide',  name: 'Windmill Ridge Glide',     biome: 'hills',  x: -210, z: 190,  targetX: -340, targetZ: 295,  parTimes: [22, 30, 40], desc: 'Bounce between cotton-candy windmill updrafts!' },
    { id: 'mg_peaks_slide',  name: 'Cloudberry Alpine Slalom', biome: 'peaks',  x: 225,  z: -185, targetX: 350,  targetZ: -290, parTimes: [20, 28, 38], desc: 'Glitter-slide down the sparkling alpine ridge!' }
  ],
  puzzles: {
    choir: { biome: 'forest', x: -305, z: -30 },
    dewOrbs: { biome: 'canyon', x: -20, z: 260 },
    buried: [
      { id: 'buried_hub',       biome: 'hub',       x: -26,  z: -18,  hint: 'Behind Mimi’s Pink Boutique tent' },
      { id: 'buried_meadow',    biome: 'meadow',    x: -102, z: -26,  hint: 'Under the blossom arch in NW Meadow' },
      { id: 'buried_lagoon',    biome: 'lagoon',    x: 118,  z: 36,   hint: 'Buried in warm Sunset Lagoon sand' },
      { id: 'buried_marsh',     biome: 'marsh',     x: 28,   z: 102,  hint: 'Near the glowing lily pads in SE Marsh' },
      { id: 'buried_forest',    biome: 'forest',    x: -295, z: -95,  hint: 'Beside the mossy elder oak' },
      { id: 'buried_hills',     biome: 'hills',     x: -285, z: 285,  hint: 'Beneath the sugar-pink windmill blades' },
      { id: 'buried_boardwalk', biome: 'boardwalk', x: 355,  z: 160,  hint: 'Under the carnival pier boardwalk' },
      { id: 'buried_canyon',    biome: 'canyon',    x: 35,   z: 295,  hint: 'Among the giant spotted toadstools' }
    ]
  },
  toyBox: { biome: 'hub', x: 16, z: -10 }
};

export const GACHA_ITEMS = [
  // Series 1: Spa Cuties (12)
  { id: 'gc_101', name: 'Yuzu Bath Duck',      series: 1, rarity: 'common',    color: '#ffd166', shape: 'duck',    cosReward: null },
  { id: 'gc_102', name: 'Bubblegum Soap',      series: 1, rarity: 'common',    color: '#ff9ebb', shape: 'bar',     cosReward: null },
  { id: 'gc_103', name: 'Matcha Tea Whisk',    series: 1, rarity: 'common',    color: '#95d5b2', shape: 'bottle',  cosReward: null },
  { id: 'gc_104', name: 'Rosewater Mist',      series: 1, rarity: 'common',    color: '#ffb3c6', shape: 'bottle',  cosReward: null },
  { id: 'gc_105', name: 'Lavender Bath Bomb',  series: 1, rarity: 'common',    color: '#c8a8f9', shape: 'orb',     cosReward: null },
  { id: 'gc_106', name: 'Capy Plush Mini',     series: 1, rarity: 'rare',      color: '#b57c52', shape: 'plush',   cosReward: { cat: 'fur', id: 'honey' } },
  { id: 'gc_107', name: 'Lotus Towel Wrap',    series: 1, rarity: 'rare',      color: '#ffafcc', shape: 'scroll',  cosReward: null },
  { id: 'gc_108', name: 'Mochi Kitty Pin',     series: 1, rarity: 'rare',      color: '#ff4d88', shape: 'badge',   cosReward: { cat: 'blush', id: 'berry' } },
  { id: 'gc_109', name: 'Warm Onsen Lantern',  series: 1, rarity: 'epic',      color: '#ff9f1c', shape: 'lantern', cosReward: null },
  { id: 'gc_110', name: 'Axolotl Bubble Wand', series: 1, rarity: 'epic',      color: '#ff70a6', shape: 'wand',    cosReward: { cat: 'hat', id: 'axolotl' } },
  { id: 'gc_111', name: 'Golden Yuzu Trophy',  series: 1, rarity: 'legendary', color: '#ffd166', shape: 'crown',   cosReward: { cat: 'hat', id: 'tiara' } },
  { id: 'gc_112', name: 'Princess Lumi Plush', series: 1, rarity: 'legendary', color: '#ff85d0', shape: 'plush',   cosReward: { cat: 'fur', id: 'galaxy' } },
  // Series 2: Starlight Gems (12)
  { id: 'gc_201', name: 'Dewdrop Pearl Charm', series: 2, rarity: 'common',    color: '#caf0f8', shape: 'orb',     cosReward: null },
  { id: 'gc_202', name: 'Mint Crystal Shard',  series: 2, rarity: 'common',    color: '#72efdd', shape: 'gem',     cosReward: null },
  { id: 'gc_203', name: 'Amethyst Prism',      series: 2, rarity: 'common',    color: '#c77dff', shape: 'gem',     cosReward: null },
  { id: 'gc_204', name: 'Sea-Glass Heart',     series: 2, rarity: 'common',    color: '#9bf6ff', shape: 'heart',   cosReward: null },
  { id: 'gc_205', name: 'Starlight Bell',      series: 2, rarity: 'common',    color: '#fff3b0', shape: 'bell',    cosReward: null },
  { id: 'gc_206', name: 'Aurora Hairclip',     series: 2, rarity: 'rare',      color: '#b388ff', shape: 'star',    cosReward: { cat: 'makeup', id: 'lilac' } },
  { id: 'gc_207', name: 'Moonbeam Compass',    series: 2, rarity: 'rare',      color: '#a0c4ff', shape: 'badge',   cosReward: null },
  { id: 'gc_208', name: 'Mermaid Pearl Shell', series: 2, rarity: 'rare',      color: '#48bfe3', shape: 'shell',   cosReward: { cat: 'makeup', id: 'mermaid' } },
  { id: 'gc_209', name: 'Nebula Snowglobe',    series: 2, rarity: 'epic',      color: '#9b87f5', shape: 'orb',     cosReward: { cat: 'trail', id: 'galaxy' } },
  { id: 'gc_210', name: 'Celestial Harp',      series: 2, rarity: 'epic',      color: '#ffd166', shape: 'wand',    cosReward: null },
  { id: 'gc_211', name: 'Prism Unicorn Horn',  series: 2, rarity: 'legendary', color: '#ffccf9', shape: 'crown',   cosReward: { cat: 'hat', id: 'unicorn' } },
  { id: 'gc_212', name: 'Cosmic Capy Idol',    series: 2, rarity: 'legendary', color: '#f4a4ff', shape: 'plush',   cosReward: { cat: 'makeup', id: 'rainbow' } },
  // Series 3: Carnival Sweets (12)
  { id: 'gc_301', name: 'Strawberry Boba Cup', series: 3, rarity: 'common',    color: '#ff9ebb', shape: 'bottle',  cosReward: null },
  { id: 'gc_302', name: 'Cotton-Candy Swirl',  series: 3, rarity: 'common',    color: '#ffccf9', shape: 'treat',   cosReward: null },
  { id: 'gc_303', name: 'Lemon Macaron',       series: 3, rarity: 'common',    color: '#ffe97f', shape: 'treat',   cosReward: null },
  { id: 'gc_304', name: 'Taro Mochi Skewer',   series: 3, rarity: 'common',    color: '#d0a9f5', shape: 'treat',   cosReward: null },
  { id: 'gc_305', name: 'Mint Choco Cone',     series: 3, rarity: 'common',    color: '#95ebd5', shape: 'treat',   cosReward: { cat: 'fur', id: 'mint' } },
  { id: 'gc_306', name: 'Sprinkle Donut Ring', series: 3, rarity: 'rare',      color: '#ff70a6', shape: 'treat',   cosReward: { cat: 'hat', id: 'cupcake' } },
  { id: 'gc_307', name: 'Carnival Ticket Pin', series: 3, rarity: 'rare',      color: '#ffd166', shape: 'badge',   cosReward: null },
  { id: 'gc_308', name: 'Starlight Candy Jar', series: 3, rarity: 'rare',      color: '#ffa6c1', shape: 'bottle',  cosReward: { cat: 'blush', id: 'stars' } },
  { id: 'gc_309', name: 'Ferris Wheel Charm',  series: 3, rarity: 'epic',      color: '#ff85d0', shape: 'star',    cosReward: { cat: 'trail', id: 'stars' } },
  { id: 'gc_310', name: 'Firework Pop Toy',    series: 3, rarity: 'epic',      color: '#70d6ff', shape: 'wand',    cosReward: null },
  { id: 'gc_311', name: 'Royal Parfait Crown', series: 3, rarity: 'legendary', color: '#ffd6a5', shape: 'crown',   cosReward: { cat: 'blush', id: 'glitter' } },
  { id: 'gc_312', name: 'Golden Prize Plush',  series: 3, rarity: 'legendary', color: '#ffe066', shape: 'plush',   cosReward: { cat: 'makeup', id: 'goldstar' } },
  // Series 4: Royal Extravaganza (12)
  { id: 'gc_401', name: 'Maple Pancake Stack', series: 4, rarity: 'common',    color: '#f4a261', shape: 'treat',   cosReward: { cat: 'hat', id: 'pancakes' } },
  { id: 'gc_402', name: 'Cucumber Spa Slice',  series: 4, rarity: 'common',    color: '#80ed99', shape: 'orb',     cosReward: { cat: 'makeup', id: 'cucumber' } },
  { id: 'gc_403', name: 'Dapper Mustache Pin', series: 4, rarity: 'common',    color: '#6f4e37', shape: 'badge',   cosReward: { cat: 'blush', id: 'mustache' } },
  { id: 'gc_404', name: 'Boba Pearl Shaker',   series: 4, rarity: 'rare',      color: '#ddb892', shape: 'bottle',  cosReward: { cat: 'trail', id: 'boba' } },
  { id: 'gc_405', name: 'Chompy Shark Plush',  series: 4, rarity: 'rare',      color: '#72a8d8', shape: 'plush',   cosReward: { cat: 'hat', id: 'shark' } },
  { id: 'gc_406', name: 'Strawberry Cow Bell', series: 4, rarity: 'rare',      color: '#ff8fab', shape: 'bell',    cosReward: { cat: 'fur', id: 'cow' } },
  { id: 'gc_407', name: 'Steaming Ramen Bowl', series: 4, rarity: 'epic',      color: '#ff9f1c', shape: 'treat',   cosReward: { cat: 'hat', id: 'ramen' } },
  { id: 'gc_408', name: 'Cyber Holo Visor',    series: 4, rarity: 'epic',      color: '#00f5d4', shape: 'star',    cosReward: { cat: 'makeup', id: 'cybervisor' } },
  { id: 'gc_409', name: 'Rubber Ducky Armada', series: 4, rarity: 'epic',      color: '#ffd166', shape: 'duck',    cosReward: { cat: 'trail', id: 'duckies' } },
  { id: 'gc_410', name: 'Mini UFO Beacon',     series: 4, rarity: 'legendary', color: '#80ffdb', shape: 'orb',     cosReward: { cat: 'hat', id: 'ufo' } },
  { id: 'gc_411', name: 'Palace Chandelier',   series: 4, rarity: 'legendary', color: '#ffe66d', shape: 'crown',   cosReward: { cat: 'hat', id: 'chandelier' } },
  { id: 'gc_412', name: '24K Golden Idol',     series: 4, rarity: 'legendary', color: '#ffd700', shape: 'plush',   cosReward: { cat: 'fur', id: 'gold24k' } }
];

export const SPA_TOY_DEFS = [
  { id: 'ducky',         name: 'Giant Squeaky Ducky',  desc: 'Bobs & squeaks happily in the Central Hot Spring!', costPearls: 15, color: '#ffd166' },
  { id: 'flamingoFloat', name: 'Pink Flamingo Float',  desc: 'Sparkly pool ring you can bump around the water!',   costPearls: 20, color: '#ff70a6' },
  { id: 'beachBall',     name: 'Rainbow Beach Ball',   desc: 'Bouncy pastel ball that hops when you nudge it!',   costPearls: 18, color: '#70d6ff' },
  { id: 'bubbleCannon',  name: 'Soap Bubble Cannon',   desc: 'Fires shimmering soap bubbles across the spa!',     costPearls: 28, color: '#9bf6ff' },
  { id: 'jukebox',       name: 'Cozy Starlight Jukebox',desc: 'Cycles cheerful spa melodies & rainbow sparkles!', costPearls: 32, color: '#c77dff' },
  { id: 'lotusLantern',  name: 'Floating Lotus Lantern',desc: 'Launches glowing pastel lanterns onto the pool!',  costPearls: 25, color: '#ffafcc' }
];

const BOARD_QUEST_CATALOG = {
  hub: [
    { id: 'qb_hub_pearls',  title: 'Spa Pearl Sweep',       desc: 'Collect 15 Sparkle Pearls around Spa Town.',      goalType: 'pearls',  targetCount: 15, rewardPearls: 20, rewardTokens: 2, rewardXp: 40 },
    { id: 'qb_hub_toys',    title: 'Hot Spring Toymaker',   desc: 'Unlock or play with a Spa Toy from the Toy Box.', goalType: 'toys',    targetCount: 1,  rewardPearls: 18, rewardTokens: 3, rewardXp: 45 }
  ],
  meadow: [
    { id: 'qb_meadow_hops', title: 'Petal Bounce Patrol',   desc: 'Bounce on Slime Pads 5 times in Bubblegum Meadow.',goalType: 'bounce', targetCount: 5,  rewardPearls: 22, rewardTokens: 2, rewardXp: 50 },
    { id: 'qb_meadow_cure', title: 'Sweet Critter Helper',  desc: 'Cure 4 grumpy critters in Bubblegum Meadow.',     goalType: 'critters',targetCount: 4,  rewardPearls: 25, rewardTokens: 3, rewardXp: 60 }
  ],
  lagoon: [
    { id: 'qb_lagoon_swim', title: 'Lagoon Tide Tour',      desc: 'Swim through 3 Ocean Speed Rings.',               goalType: 'rings',   targetCount: 3,  rewardPearls: 25, rewardTokens: 3, rewardXp: 60 },
    { id: 'qb_lagoon_clam', title: 'Clamshell Pearl Hunt',  desc: 'Play Clamshell Shuffle at the Lagoon booth.',     goalType: 'arcade',  targetCount: 1,  rewardPearls: 24, rewardTokens: 3, rewardXp: 55 }
  ],
  forest: [
    { id: 'qb_forest_choir',title: 'Emerald Song Choir',    desc: 'Solve the Whispering Forest Choir puzzle.',       goalType: 'puzzle',  targetCount: 1,  rewardPearls: 35, rewardTokens: 4, rewardXp: 90 },
    { id: 'qb_forest_cave', title: 'Mossy Hollow Scout',    desc: 'Clear the Mossy Hollow Den cave arena.',          goalType: 'cave',    targetCount: 1,  rewardPearls: 40, rewardTokens: 4, rewardXp: 110 }
  ],
  hills: [
    { id: 'qb_hills_glide', title: 'Windmill Breeze Run',   desc: 'Complete the Windmill Ridge Glide minigame.',     goalType: 'minigame',targetCount: 1,  rewardPearls: 40, rewardTokens: 4, rewardXp: 100 },
    { id: 'qb_hills_crit',  title: 'Pastel Hill Rescue',    desc: 'Cure 6 grumpy critters in Windmill Hills.',       goalType: 'critters',targetCount: 6,  rewardPearls: 38, rewardTokens: 4, rewardXp: 95 }
  ],
  grotto: [
    { id: 'qb_grotto_gems', title: 'Geode Resonance',       desc: 'Clear the Amethyst Prism Sanctum arena.',         goalType: 'cave',    targetCount: 1,  rewardPearls: 50, rewardTokens: 5, rewardXp: 130 },
    { id: 'qb_grotto_chest',title: 'Geode Vault Hunter',    desc: 'Open the Golden Chest in Starlight Geode Grotto.',goalType: 'chest',   targetCount: 1,  rewardPearls: 45, rewardTokens: 5, rewardXp: 120 }
  ],
  peaks: [
    { id: 'qb_peaks_slide', title: 'Alpine Slalom Ace',     desc: 'Finish the Cloudberry Alpine Slalom course.',     goalType: 'minigame',targetCount: 1,  rewardPearls: 55, rewardTokens: 5, rewardXp: 140 },
    { id: 'qb_peaks_cave',  title: 'Yeti Thermal Trial',    desc: 'Clear the Frostberry Yeti Cavern arena.',         goalType: 'cave',    targetCount: 1,  rewardPearls: 60, rewardTokens: 6, rewardXp: 160 }
  ],
  boardwalk: [
    { id: 'qb_bw_gacha',    title: 'Pier Capsule Collector',desc: 'Spin a Gachapon or Prize Wheel at Carnival Pier.',goalType: 'arcade',  targetCount: 1,  rewardPearls: 45, rewardTokens: 6, rewardXp: 130 },
    { id: 'qb_bw_cave',     title: 'Kraken Pier Guardian',  desc: 'Clear the Sunken Kraken Grotto arena.',           goalType: 'cave',    targetCount: 1,  rewardPearls: 65, rewardTokens: 7, rewardXp: 175 }
  ],
  canyon: [
    { id: 'qb_canyon_orbs', title: 'Toadstool Dew Harmony', desc: 'Solve the Dew Orbs puzzle in Mushroom Canyon.',   goalType: 'puzzle',  targetCount: 1,  rewardPearls: 65, rewardTokens: 6, rewardXp: 165 },
    { id: 'qb_canyon_cave', title: 'Sporecrown Champion',   desc: 'Clear the Sporecrown Elder Temple arena.',        goalType: 'cave',    targetCount: 1,  rewardPearls: 80, rewardTokens: 8, rewardXp: 210 }
  ]
};

export const QUEST_BOARDS = BIOME_ENTRIES
  .filter(b => Array.isArray(b.questBoard))
  .map(b => ({
    id: `board_${b.id}`,
    biome: b.id,
    name: `${b.name} Notice Board`,
    x: b.questBoard[0],
    z: b.questBoard[1],
    recLevel: b.recLevel,
    color: b.color,
    accent: b.accent,
    boardQuests: BOARD_QUEST_CATALOG[b.id] || []
  }));
