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
