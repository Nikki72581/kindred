/* Kindred picture groups: categories where every card is a picture.
 *
 * Each group has a written name, its pictures (id: spoken name), and the word
 * categories it must not be dealt beside, because a picture could seem to
 * belong there too. core.js (picturePlan, addPictures) decides which levels
 * get them. The drawings are in picture-art.js, by the same ids.
 *
 * Changing this list changes which pictures people see in levels they are
 * part-way through, just like the word bank (see README).
 * - A picture belongs to one group only, and is easy to tell at a glance when small.
 * - List every word category it could be confused with in `avoid`.
 */
window.KINDRED_PICTURES = [
  { name: 'ON THE FARM', pictures: { cow: 'COW', pig: 'PIG', sheep: 'SHEEP', rooster: 'ROOSTER', chick: 'CHICK', horse: 'HORSE', duck: 'DUCK' }, avoid: [] },
  { name: 'IN THE WOODS', pictures: { fox: 'FOX', owl: 'OWL', hedgehog: 'HEDGEHOG', bear: 'BEAR', deer: 'DEER', raccoon: 'RACCOON', squirrel: 'SQUIRREL' }, avoid: ['BIRDS', 'FOREST FLOOR'] },
  { name: 'FRUIT BOWL', pictures: { apple: 'APPLE', banana: 'BANANA', grapes: 'GRAPES', strawberry: 'STRAWBERRY', pineapple: 'PINEAPPLE', cherries: 'CHERRIES', watermelon: 'WATERMELON' }, avoid: ['FRUIT', '___ BERRY'] },
  { name: 'SWEET TREATS', pictures: { cupcake: 'CUPCAKE', donut: 'DONUT', cookie: 'COOKIE', sundae: 'SUNDAE', lollipop: 'LOLLIPOP', candy: 'CANDY', chocolate: 'CHOCOLATE' }, avoid: ['___ CAKE', 'BAKING', 'WINTER THINGS'] },
  { name: 'UNDER THE SEA', pictures: { octopus: 'OCTOPUS', fish: 'FISH', crab: 'CRAB', jellyfish: 'JELLYFISH', shark: 'SHARK', shell: 'SHELL', squid: 'SQUID' }, avoid: ['SEA CREATURES', 'AT THE SHORE', '___ FISH'] },
  { name: 'ON THE GO', pictures: { bicycle: 'BICYCLE', car: 'CAR', bus: 'BUS', sailboat: 'SAILBOAT', scooter: 'SCOOTER', train: 'TRAIN', helicopter: 'HELICOPTER' }, avoid: ['THINGS THAT FLY', 'PARTS OF A SHIP', 'THINGS THAT SPIN'] },
  { name: 'MAKING MUSIC', pictures: { guitar: 'GUITAR', violin: 'VIOLIN', trumpet: 'TRUMPET', drum: 'DRUM', saxophone: 'SAXOPHONE', accordion: 'ACCORDION', keyboard: 'KEYBOARD' }, avoid: ['INSTRUMENTS', 'SOFT SOUNDS'] },
  { name: 'LOOK UP', pictures: { sun: 'SUN', moon: 'MOON', rainbow: 'RAINBOW', star: 'STAR', cloud: 'CLOUD', lightning: 'LIGHTNING', planet: 'PLANET' }, avoid: ['NIGHT SKY', 'SHAPES', 'WEATHER', 'TIMES OF DAY', 'THINGS THAT GLOW', 'THINGS THAT FLY', '___ LIGHT', '___ FISH'] },
  { name: 'TINY CRAWLERS', pictures: { ant: 'ANT', ladybug: 'LADYBUG', butterfly: 'BUTTERFLY', snail: 'SNAIL', spider: 'SPIDER', bee: 'BEE', caterpillar: 'CATERPILLAR' }, avoid: ['THE BEEHIVE', 'FOREST FLOOR', 'THINGS THAT FLY'] },
  { name: 'VEGGIE PATCH', pictures: { carrot: 'CARROT', broccoli: 'BROCCOLI', corn: 'CORN', eggplant: 'EGGPLANT', potato: 'POTATO', cucumber: 'CUCUMBER', garlic: 'GARLIC' }, avoid: ['VEGETABLES', 'HERBS', 'SPICES'] },
  { name: 'THINGS TO WEAR', pictures: { socks: 'SOCKS', scarf: 'SCARF', gloves: 'GLOVES', coat: 'COAT', dress: 'DRESS', 't-shirt': 'T-SHIRT', jeans: 'JEANS' }, avoid: ['HATS', 'KNITTING', 'WINTER THINGS', 'FABRICS', 'BEDTIME', 'MAGIC SHOW'] },
  { name: 'PLAY BALL', pictures: { soccer: 'SOCCER', basketball: 'BASKETBALL', baseball: 'BASEBALL', tennis: 'TENNIS', volleyball: 'VOLLEYBALL', football: 'FOOTBALL', bowling: 'BOWLING' }, avoid: ['___ BALL'] },
  { name: 'TOOLBOX', pictures: { hammer: 'HAMMER', wrench: 'WRENCH', screwdriver: 'SCREWDRIVER', saw: 'SAW', ladder: 'LADDER', axe: 'AXE', bolt: 'BOLT' }, avoid: ['GARDEN TOOLS', 'KITCHEN TOOLS', 'OFFICE SUPPLIES', 'CAMPING'] },
];

/* The bigger library (deal 4, see library.js): the groups above, also kept apart
 * from its new word groups, and 12 more. `avoid` can name picture groups too.
 * The list above stays as it is, for levels begun before this.
 */
(function () {
  const MORE_AVOID = {
    'ON THE FARM': ['THE BARNYARD', 'BABY ANIMALS', 'ANIMAL SOUNDS', 'BIRDS', '___ HOUSE'],
    'IN THE WOODS': ['SAFARI ANIMALS', 'BABY ANIMALS', 'ANIMAL HOMES'],
    'FRUIT BOWL': ['___ PIE', 'PIZZA TOPPINGS', 'ICE CREAM', 'PURPLE SHADES', '___ CAKE'],
    'SWEET TREATS': ['DESSERTS', 'CANDY', 'ICE CREAM', '___ PIE', 'HALLOWEEN', 'SUMMER DAYS', 'BIRTHDAY PARTY', 'TASTES'],
    'UNDER THE SEA': ['THE ARCTIC', 'FISHING TRIP', 'SUSHI BAR', '___ BIRD', '___ CAKE'],
    'ON THE GO': ['BOATS', 'TRAIN TRAVEL', 'IN THE CITY', 'PARTS OF A CAR', 'PARTS OF A BIKE', 'AT THE AIRPORT', 'TOY CHEST'],
    'MAKING MUSIC': ['ROCK BAND', 'READING MUSIC', 'COMPUTERS', '___ BOX'],
    'LOOK UP': ['PLANETS', 'SPACE TRAVEL', 'ZODIAC SIGNS', 'TAROT CARDS', 'SIGNS OF SPRING'],
    'TINY CRAWLERS': ['INSECTS', 'SWIMMING', 'THE DESERT'],
    'VEGGIE PATCH': ['SALADS', 'PIZZA TOPPINGS', 'AUTUMN', 'PURPLE SHADES', 'CONDIMENTS'],
    'THINGS TO WEAR': ['IN THE CLOSET', 'SHOES', 'SEWING', 'LAUNDRY DAY', 'JEWELRY', '___ BOX'],
    'PLAY BALL': ['SPORTS', 'BASEBALL GAME', 'GOLF COURSE', 'RECESS', '___ HOUSE', '___ ROOM'],
    'TOOLBOX': ['WOODSHOP', 'PARTS OF A CAR', '___ HORSE', '___ BOX'],
  };
  const NEW = [
    { name: 'IN BLOOM', pictures: { tulip: 'TULIP', rose: 'ROSE', sunflower: 'SUNFLOWER', hibiscus: 'HIBISCUS', hyacinth: 'HYACINTH', blossom: 'CHERRY BLOSSOM', lotus: 'LOTUS' }, avoid: ['FLOWERS', 'SIGNS OF SPRING', 'TEAS', 'YOGA CLASS', 'TREES', 'PURPLE SHADES'] },
    { name: 'TAKEOUT', pictures: { hamburger: 'HAMBURGER', pizza: 'PIZZA', 'hot-dog': 'HOT DOG', fries: 'FRENCH FRIES', taco: 'TACO', burrito: 'BURRITO', sandwich: 'SANDWICH' }, avoid: ['SANDWICHES', 'TACO NIGHT', 'PIZZA TOPPINGS', 'SUMMER DAYS'] },
    { name: 'ON SAFARI', pictures: { lion: 'LION', elephant: 'ELEPHANT', giraffe: 'GIRAFFE', zebra: 'ZEBRA', rhino: 'RHINO', hippo: 'HIPPO', leopard: 'LEOPARD' }, avoid: ['SAFARI ANIMALS', 'KINDS OF CAT', 'THE RAINFOREST', '___ FISH', 'BABY ANIMALS', 'IN THE WOODS', 'ON THE FARM'] },
    { name: 'AT MY DESK', pictures: { pencil: 'PENCIL', paperclip: 'PAPERCLIP', scissors: 'SCISSORS', laptop: 'LAPTOP', ruler: 'RULER', notebook: 'NOTEBOOK', pushpin: 'PUSHPIN' }, avoid: ['OFFICE SUPPLIES', 'WRITING TOOLS', 'COMPUTERS', 'ART SUPPLIES', 'THE LIBRARY', 'MATH CLASS', '___ BOOK', 'SEWING'] },
    { name: 'CAMPING TRIP', pictures: { tent: 'TENT', fire: 'FIRE', backpack: 'BACKPACK', 'hiking-boot': 'HIKING BOOT', compass: 'COMPASS', flashlight: 'FLASHLIGHT', canoe: 'CANOE' }, avoid: ['CAMPING', 'BOATS', 'SHOES', 'FISHING TRIP', 'WAYS TO WALK', '___ BALL', '___ LIGHT', 'ON THE GO'] },
    { name: 'BREAKFAST TIME', pictures: { pancakes: 'PANCAKES', waffle: 'WAFFLE', bacon: 'BACON', bagel: 'BAGEL', croissant: 'CROISSANT', 'fried-egg': 'FRIED EGG', butter: 'BUTTER' }, avoid: ['BREAKFAST', 'BREADS', 'BAKING', 'SANDWICHES', 'PIZZA TOPPINGS', 'TAKEOUT', '___ LINE'] },
    { name: 'MAKE BELIEVE', pictures: { dragon: 'DRAGON', unicorn: 'UNICORN', crown: 'CROWN', castle: 'CASTLE', 'magic-wand': 'MAGIC WAND', 'crystal-ball': 'CRYSTAL BALL', troll: 'TROLL' }, avoid: ['MYTHICAL BEASTS', 'FAIRY TALES', 'MAGIC SHOW', 'CASTLE PARTS', 'TAROT CARDS', 'CHESS', 'HALLOWEEN'] },
    { name: 'BATH TIME', pictures: { bathtub: 'BATHTUB', soap: 'SOAP', toothbrush: 'TOOTHBRUSH', shower: 'SHOWER', bubbles: 'BUBBLES', sponge: 'SPONGE', lotion: 'LOTION' }, avoid: ['IN THE BATHROOM', 'SPA DAY', 'LAUNDRY DAY', 'KITCHEN TOOLS', '___ CAKE', 'SIGNS OF SPRING', '___ LINE', '___ ROOM'] },
    { name: 'BIRDS OF A FEATHER', pictures: { flamingo: 'FLAMINGO', parrot: 'PARROT', peacock: 'PEACOCK', swan: 'SWAN', eagle: 'EAGLE', penguin: 'PENGUIN', turkey: 'TURKEY' }, avoid: ['BIRDS', 'THE RAINFOREST', 'THE ARCTIC', 'PIRATES', 'SANDWICHES', 'IN THE WOODS', 'ON THE FARM'] },
    { name: 'PARTY TIME', pictures: { balloon: 'BALLOON', cake: 'CAKE', gift: 'GIFT', 'party-popper': 'PARTY POPPER', pinata: 'PINATA', confetti: 'CONFETTI', sparkler: 'SPARKLER' }, avoid: ['BIRTHDAY PARTY', 'PAPER CRAFTS', 'THINGS THAT FLY', '___ CAKE', 'CHRISTMAS', 'DESSERTS', 'THINGS THAT GLOW', 'SWEET TREATS', '___ LINE'] },
    { name: 'AROUND THE HOUSE', pictures: { couch: 'COUCH', bed: 'BED', chair: 'CHAIR', door: 'DOOR', mirror: 'MIRROR', window: 'WINDOW', television: 'TELEVISION' }, avoid: ['LIVING ROOM', 'PARTS OF A HOUSE', '___ ROOM', '___ WAY', 'IN THE BATHROOM', 'BEDTIME', 'RHYMES WITH BEAR', 'MAGIC SHOW', 'BATH TIME'] },
    { name: 'IN THE KITCHEN', pictures: { teapot: 'TEAPOT', spoon: 'SPOON', knife: 'KNIFE', salt: 'SALT', chopsticks: 'CHOPSTICKS', bowl: 'BOWL', mug: 'MUG' }, avoid: ['KITCHEN TOOLS', 'SUSHI BAR', 'TEAS', 'COFFEE ORDERS', 'BREAKFAST', 'WAYS TO COOK', 'WINTER THINGS', 'BREAKFAST TIME', 'BATH TIME'] },
  ];
  window.KINDRED_PICTURE_LIBRARY = window.KINDRED_PICTURES.map((g) => ({ ...g, avoid: g.avoid.concat(MORE_AVOID[g.name]) })).concat(NEW);
})();
