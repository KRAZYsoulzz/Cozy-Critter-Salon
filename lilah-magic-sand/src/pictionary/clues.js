// 224 kid-friendly & family clues across 8 categories + custom family clues.

export const CLUE_CATEGORIES = [
  {
    id: 'easy',
    name: 'Easy Sprouts (Ages 4-7)',
    icon: '⭐',
    clues: [
      ['Sun', '☀️'], ['Cat', '🐱'], ['Rainbow', '🌈'], ['Flower', '🌸'], ['Happy Face', '😊'],
      ['Balloon', '🎈'], ['Fish', '🐟'], ['Ice Cream', '🍦'], ['Crown', '👑'], ['Heart', '💖'],
      ['Tree', '🌳'], ['Star', '⭐'], ['Moon', '🌙'], ['Butterfly', '🦋'], ['House', '🏠'],
      ['Boat', '⛵'], ['Car', '🚗'], ['Apple', '🍎'], ['Cupcake', '🧁'], ['Duck', '🦆'],
      ['Cloud', '☁️'], ['Snowman', '⛄'], ['Lollipop', '🍭'], ['Dog', '🐶'], ['Bunny', '🐰'],
      ['Frog', '🐸'], ['Kite', '🪁'], ['Pizza', '🍕']
    ]
  },
  {
    id: 'wearit',
    name: 'Act & Wear It! (Props)',
    icon: '🎭',
    clues: [
      ['Crown on Head', '👑'], ['Bunny Ears', '🐰'], ['Superhero Cape', '🦸'], ['Singing Microphone', '🎤'],
      ['Holding an Umbrella', '☂️'], ['Fairy Wings', '🧚'], ['Wizard Hat & Wand', '🧙'], ['Lifting Barbell', '🏋️'],
      ['Scuba Mask', '🤿'], ['Pirate Eyepatch', '🏴‍☠️'], ['Playing Guitar', '🎸'], ['Lion Mane', '🦁'],
      ['Cat Whiskers', '😺'], ['Cowboy Hat', '🤠'], ['Angel Halo', '😇'], ['Giant Glasses', '🤓'],
      ['Butterfly Wings', '🦋'], ['Chef Hat', '👨‍🍳'], ['Mouse Ears', '🐭'], ['Antennae', '👽'],
      ['Mustache', '🥸'], ['Headphones', '🎧'], ['Unicorn Horn', '🦄'], ['Juggling Balls', '🤹'],
      ['Tennis Racket', '🎾'], ['Fishing Rod', '🎣'], ['Sparkler Wand', '🪄'], ['Party Hat', '🥳']
    ]
  },
  {
    id: 'animals',
    name: 'Animals & Critters',
    icon: '🐾',
    clues: [
      ['Capybara', '🍊'], ['Giraffe', '🦒'], ['Elephant', '🐘'], ['Octopus', '🐙'], ['Penguin', '🐧'],
      ['Flamingo', '🦩'], ['Dinosaur', '🦕'], ['Kangaroo', '🦘'], ['Owl', '🦉'], ['Turtle', '🐢'],
      ['Bee', '🐝'], ['Ladybug', '🐞'], ['Whale', '🐳'], ['Shark', '🦈'], ['Peacock', '🦚'],
      ['Koala', '🐨'], ['Panda', '🐼'], ['Snail', '🐌'], ['Crab', '🦀'], ['Jellyfish', '🪼'],
      ['Hedgehog', '🦔'], ['Sloth', '🦥'], ['Dolphin', '🐬'], ['Spider', '🕷️'], ['Monkey', '🐒'],
      ['Zebra', '🦓'], ['Hippo', '🦛'], ['Squirrel', '🐿️']
    ]
  },
  {
    id: 'treats',
    name: 'Yummy Treats',
    icon: '🍕',
    clues: [
      ['Birthday Cake', '🎂'], ['Donut', '🍩'], ['Taco', '🌮'], ['Hamburger', '🍔'], ['Popcorn', '🍿'],
      ['Watermelon', '🍉'], ['Strawberry', '🍓'], ['Pineapple', '🍍'], ['Pancakes', '🥞'], ['Cookie', '🍪'],
      ['Banana Split', '🍨'], ['French Fries', '🍟'], ['Spaghetti', '🍝'], ['Milkshake', '🥤'], ['Pretzel', '🥨'],
      ['Hot Dog', '🌭'], ['Cotton Candy', '🍬'], ['Cherries', '🍒'], ['Grapes', '🍇'], ['Boba Tea', '🧋'],
      ['Avocado', '🥑'], ['Carrot', '🥕'], ['Pie', '🥧'], ['Marshmallow', '🍡'], ['Sandwich', '🥪'],
      ['Waffle', '🧇'], ['Gingerbread Man', '🍪'], ['Lemonade', '🍋']
    ]
  },
  {
    id: 'magic',
    name: 'Fairy Tales & Magic',
    icon: '🏰',
    clues: [
      ['Unicorn', '🦄'], ['Dragon', '🐉'], ['Castle', '🏰'], ['Mermaid', '🧜‍♀️'], ['Magic Carpet', '🧞'],
      ['Treasure Chest', '🪙'], ['Crystal Ball', '🔮'], ['Shooting Star', '🌠'], ['Potion Bottle', '🧪'],
      ['Pirate Ship', '🏴‍☠️'], ['Phoenix', '🔥'], ['Wizard Hat', '🎩'], ['Fairy Wand', '🪄'], ['Genie Lamp', '🪔'],
      ['Glass Slipper', '👠'], ['Beanstalk', '🌱'], ['Knight Shield', '🛡️'], ['Pegasus', '🪽'], ['Elf Ears', '🧝'],
      ['Snow Globe', '❄️'], ['Magic Mirror', '🪞'], ['Mushroom House', '🍄'], ['Enchanted Key', '🗝️'],
      ['Rainbow Bridge', '🌈'], ['Goblin', '👺'], ['Crown Jewels', '💎'], ['Spell Book', '📖'], ['Owl Post', '🦉']
    ]
  },
  {
    id: 'space',
    name: 'Space & Weather',
    icon: '🚀',
    clues: [
      ['Rocket Ship', '🚀'], ['Saturn Rings', '🪐'], ['Alien UFO', '🛸'], ['Astronaut', '👩‍🚀'], ['Telescope', '🔭'],
      ['Lightning Bolt', '⚡'], ['Tornado', '🌪️'], ['Snowflake', '❄️'], ['Rainy Cloud', '🌧️'], ['Comet', '☄️'],
      ['Solar Eclipse', '🌑'], ['Space Station', '🛰️'], ['Meteor Shower', '🌠'], ['Moon Landing', '🌕'],
      ['Sunburst', '🌞'], ['Puddle', '💧'], ['Windy Tree', '🍃'], ['Volcano', '🌋'], ['Waterfall', '🏞️'],
      ['Northern Lights', '🌌'], ['Space Rover', '🤖'], ['Constellation', '✨'], ['Hailstorm', '🧊'],
      ['Sunrise', '🌅'], ['Campfire', '🔥'], ['Sandcastle', '🏖️'], ['Igloo', '🏠'], ['Hot Air Balloon', '🎈']
    ]
  },
  {
    id: 'everyday',
    name: 'Silly & Everyday',
    icon: '🎈',
    clues: [
      ['Roller Skates', '🛼'], ['Bicycle', '🚲'], ['Backpack', '🎒'], ['Toothbrush', '🪥'], ['Rubber Duck', '🦆'],
      ['Teddy Bear', '🧸'], ['Yo-Yo', '🪀'], ['Skateboard', '🛹'], ['Trampoline', '🤸'], ['Swing Set', '🎡'],
      ['Scissors', '✂️'], ['Camera', '📷'], ['Clock', '⏰'], ['Paintbrush', '🖌️'], ['Broomstick', '🧹'],
      ['Gift Box', '🎁'], ['Key', '🔑'], ['Umbrella', '☔'], ['Sneakers', '👟'], ['Sunglasses', '🕶️'],
      ['Drum', '🥁'], ['Trumpet', '🎺'], ['Piano', '🎹'], ['Puzzle Piece', '🧩'], ['Sock', '🧦'],
      ['Banana Peel', '🍌'], ['Bubble Bath', '🛁'], ['Book', '📚']
    ]
  },
  {
    id: 'challenge',
    name: 'Family Challenge',
    icon: '🔥',
    clues: [
      ['Roller Coaster', '🎢'], ['Pirate Treasure Map', '🗺️'], ['Brushing Teeth', '🪥'], ['Flying a Kite', '🪁'],
      ['Surfing a Wave', '🏄'], ['Riding a Bike', '🚴'], ['Building a Snowman', '⛄'], ['Walking a Dog', '🐕'],
      ['Popping Popcorn', '🍿'], ['Sleeping in a Tent', '⛺'], ['Climbing a Ladder', '🪜'], ['Blowing Bubbles', '🫧'],
      ['Jumping Rope', '🪢'], ['Eating Spaghetti', '🍝'], ['Baking Cookies', '🍪'], ['Catching Fireflies', '✨'],
      ['Swimming with Dolphins', '🐬'], ['Playing Hide & Seek', '🙈'], ['Jumping in Puddles', '🌧️'],
      ['Making a Sandcastle', '🏖️'], ['Watching Fireworks', '🎆'], ['Dancing in Rain', '💃'],
      ['Paddling a Canoe', '🛶'], ['Shooting Hoops', '🏀'], ['Riding a Scooter', '🛴'], ['Snowball Fight', '❄️'],
      ['Tea Party', '🫖'], ['Star Gazing', '🔭']
    ]
  }
];

export function getTotalClueCount() {
  return CLUE_CATEGORIES.reduce((sum, cat) => sum + cat.clues.length, 0);
}

export function buildClueDeck(selectedCategoryIds, customClues = []) {
  const deck = [];
  const wanted = new Set(selectedCategoryIds && selectedCategoryIds.length ? selectedCategoryIds : ['easy', 'wearit', 'animals']);
  for (const cat of CLUE_CATEGORIES) {
    if (!wanted.has(cat.id)) continue;
    for (const [word, emoji] of cat.clues) {
      deck.push({ word, emoji, category: cat.name, isProp: cat.id === 'wearit' });
    }
  }
  for (const custom of customClues) {
    if (custom && custom.trim()) {
      deck.push({ word: custom.trim(), emoji: '✨', category: 'Family Custom', isProp: false });
    }
  }
  // Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
