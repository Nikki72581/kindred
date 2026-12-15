/* Kindred word bank.
 *
 * Each category has a name (shown on its category card) and 6–7 words.
 * A level picks a few categories and 4–6 words from each.
 *
 * Rules for adding categories:
 * - Every word must be unique across the whole bank (tests/levels.test.mjs checks).
 * - A word should clearly belong to its own category. A word that only
 *   *looks* like it fits another one is fine; that's the puzzle.
 * - Keep words to 11 letters or fewer so they fit on a card.
 * - A word of 7 letters or more also needs a break in KINDRED_BREAKS below.
 * - "___" in a name marks a fill-in-the-blank category, e.g. "___ STONE"
 *   holds MILE, KEY, CORNER (milestone, keystone, cornerstone).
 */
window.KINDRED_WORDS = [
  { name: 'THINGS THAT GLOW', words: ['EMBER', 'FIREFLY', 'LANTERN', 'MOON', 'LIGHTHOUSE', 'CANDLE', 'NEON'] },
  { name: '___ STONE', words: ['MILE', 'KEY', 'CORNER', 'STEPPING', 'BIRTH', 'COBBLE', 'HAIL'] },
  { name: 'AT THE SHORE', words: ['TIDE', 'SHELL', 'DRIFTWOOD', 'GULL', 'DUNE', 'PIER', 'SURF'] },
  { name: 'PAPER CRAFTS', words: ['ORIGAMI', 'QUILLING', 'COLLAGE', 'DECOUPAGE', 'KIRIGAMI', 'SCRAPBOOK', 'CONFETTI'] },
  { name: 'HERBS', words: ['BASIL', 'THYME', 'SAGE', 'DILL', 'MINT', 'OREGANO', 'ROSEMARY'] },
  { name: 'SHADES OF BLUE', words: ['NAVY', 'COBALT', 'AZURE', 'TEAL', 'INDIGO', 'CERULEAN', 'SAPPHIRE'] },
  { name: 'TREES', words: ['OAK', 'MAPLE', 'BIRCH', 'WILLOW', 'CEDAR', 'ASPEN', 'ELM'] },
  { name: '___ BALL', words: ['FOOT', 'BASE', 'SNOW', 'MEAT', 'EYE', 'GUM', 'FIRE'] },
  { name: 'KITCHEN TOOLS', words: ['WHISK', 'LADLE', 'SPATULA', 'COLANDER', 'GRATER', 'TONGS', 'SIEVE'] },
  { name: 'WEATHER', words: ['DRIZZLE', 'SLEET', 'FOG', 'THUNDER', 'BREEZE', 'FROST', 'MIST'] },
  { name: 'BIRDS', words: ['ROBIN', 'WREN', 'HERON', 'FINCH', 'OWL', 'SPARROW', 'CRANE'] },
  { name: 'KNITTING', words: ['YARN', 'PURL', 'STITCH', 'NEEDLE', 'SKEIN', 'CABLE', 'GAUGE'] },
  { name: 'CHEESES', words: ['BRIE', 'GOUDA', 'FETA', 'CHEDDAR', 'GRUYERE', 'EDAM', 'RICOTTA'] },
  { name: 'SPICES', words: ['CUMIN', 'NUTMEG', 'PAPRIKA', 'CLOVE', 'SAFFRON', 'TURMERIC', 'CINNAMON'] },
  { name: 'NIGHT SKY', words: ['COMET', 'NEBULA', 'GALAXY', 'METEOR', 'ECLIPSE', 'AURORA', 'ORBIT'] },
  { name: 'DANCES', words: ['WALTZ', 'TANGO', 'SALSA', 'FOXTROT', 'RUMBA', 'POLKA', 'BALLET'] },
  { name: '___ BOOK', words: ['NOTE', 'COOK', 'HAND', 'YEAR', 'PASS', 'GUIDE', 'STORY'] },
  { name: 'INSTRUMENTS', words: ['CELLO', 'FLUTE', 'HARP', 'OBOE', 'BANJO', 'UKULELE', 'TUBA'] },
  { name: 'GEMSTONES', words: ['RUBY', 'EMERALD', 'OPAL', 'TOPAZ', 'GARNET', 'JADE', 'AMETHYST'] },
  { name: 'FABRICS', words: ['LINEN', 'VELVET', 'DENIM', 'SILK', 'TWEED', 'SATIN', 'FLANNEL'] },
  { name: 'PASTA', words: ['PENNE', 'ORZO', 'FUSILLI', 'RIGATONI', 'LINGUINE', 'RAVIOLI', 'GNOCCHI'] },
  { name: 'GARDEN TOOLS', words: ['RAKE', 'HOE', 'TROWEL', 'SHEARS', 'SPADE', 'PRUNERS', 'WHEELBARROW'] },
  { name: '___ FISH', words: ['STAR', 'SWORD', 'JELLY', 'CAT', 'GOLD', 'SAIL', 'LION'] },
  { name: 'COFFEE ORDERS', words: ['LATTE', 'MOCHA', 'ESPRESSO', 'CORTADO', 'AMERICANO', 'MACCHIATO', 'FLAT WHITE'] },
  { name: 'THINGS THAT SPIN', words: ['TOP', 'WHEEL', 'PROPELLER', 'CAROUSEL', 'TURBINE', 'DREIDEL', 'GLOBE'] },
  { name: 'CASTLE PARTS', words: ['MOAT', 'TOWER', 'KEEP', 'TURRET', 'DRAWBRIDGE', 'RAMPART', 'DUNGEON'] },
  { name: 'BREADS', words: ['BAGUETTE', 'BRIOCHE', 'FOCACCIA', 'SOURDOUGH', 'RYE', 'CIABATTA', 'PITA'] },
  { name: '___ LIGHT', words: ['SPOT', 'FLASH', 'DAY', 'HIGH', 'TWI', 'LIME', 'SKY'] },
  { name: 'FRUIT', words: ['MANGO', 'PLUM', 'FIG', 'PEAR', 'KIWI', 'PAPAYA', 'APRICOT'] },
  { name: 'SHAPES', words: ['CIRCLE', 'SQUARE', 'OVAL', 'HEXAGON', 'RHOMBUS', 'TRIANGLE', 'CRESCENT'] },
  { name: 'TEAS', words: ['CHAI', 'MATCHA', 'OOLONG', 'ROOIBOS', 'DARJEELING', 'SENCHA', 'EARL GREY'] },
  { name: 'CARD GAMES', words: ['POKER', 'BRIDGE', 'RUMMY', 'CRIBBAGE', 'CANASTA', 'HEARTS', 'SOLITAIRE'] },
  { name: 'MOUNTAIN WORDS', words: ['PEAK', 'RIDGE', 'SUMMIT', 'CLIFF', 'VALLEY', 'CANYON', 'SLOPE'] },
  { name: 'WINTER THINGS', words: ['MITTEN', 'SLED', 'SCARF', 'ICICLE', 'IGLOO', 'SNOWMAN', 'COCOA'] },
  { name: 'OFFICE SUPPLIES', words: ['STAPLER', 'ENVELOPE', 'PAPERCLIP', 'BINDER', 'ERASER', 'TAPE', 'FOLDER'] },
  { name: '___ CAKE', words: ['CUP', 'PAN', 'CHEESE', 'SHORT', 'SPONGE', 'POUND', 'LAYER'] },
  { name: 'SEA CREATURES', words: ['OCTOPUS', 'WHALE', 'DOLPHIN', 'SEAL', 'ORCA', 'MANATEE', 'SQUID'] },
  { name: 'FLOWERS', words: ['TULIP', 'DAISY', 'LILY', 'ORCHID', 'PEONY', 'IRIS', 'DAHLIA'] },
  { name: 'PARTS OF A BOOK', words: ['SPINE', 'CHAPTER', 'INDEX', 'PREFACE', 'GLOSSARY', 'COVER', 'FOOTNOTE'] },
  { name: 'THE BEEHIVE', words: ['HONEY', 'POLLEN', 'NECTAR', 'DRONE', 'QUEEN', 'COMB', 'SWARM'] },
  { name: 'READS BOTH WAYS', words: ['LEVEL', 'RADAR', 'KAYAK', 'CIVIC', 'ROTOR', 'REFER', 'MADAM'] },
  { name: '___ HOUSE', words: ['GREEN', 'TREE', 'WARE', 'DOG', 'FARM', 'BOAT', 'OPERA'] },
  { name: 'VEGETABLES', words: ['CARROT', 'LEEK', 'KALE', 'RADISH', 'TURNIP', 'CELERY', 'BEET'] },
  { name: 'PARTS OF A SHIP', words: ['HULL', 'MAST', 'RUDDER', 'KEEL', 'ANCHOR', 'PORTHOLE', 'HELM'] },
  { name: 'CHESS', words: ['PAWN', 'ROOK', 'BISHOP', 'KNIGHT', 'CHECKMATE', 'GAMBIT', 'STALEMATE'] },
  { name: 'WARM COLORS', words: ['CRIMSON', 'SCARLET', 'CORAL', 'AMBER', 'OCHRE', 'RUST', 'SALMON'] },
  { name: 'SOFT SOUNDS', words: ['HUM', 'CHIME', 'RUSTLE', 'CREAK', 'WHISPER', 'PURR', 'SIZZLE'] },
  { name: 'THINGS THAT FLY', words: ['KITE', 'BALLOON', 'GLIDER', 'BLIMP', 'FRISBEE', 'ROCKET', 'PARACHUTE'] },
  { name: 'TIMES OF DAY', words: ['DAWN', 'DUSK', 'NOON', 'MIDNIGHT', 'TWILIGHT', 'SUNSET', 'EVENING'] },
  { name: '___ BERRY', words: ['STRAW', 'BLUE', 'RASP', 'BLACK', 'GOOSE', 'CRAN', 'ELDER'] },
  { name: 'POETRY FORMS', words: ['SONNET', 'HAIKU', 'LIMERICK', 'ODE', 'BALLAD', 'ELEGY', 'VILLANELLE'] },
  { name: 'CAMPING', words: ['TENT', 'CAMPFIRE', 'COMPASS', 'CANTEEN', 'HAMMOCK', 'TRAIL', 'BACKPACK'] },
  { name: 'BAKING', words: ['FLOUR', 'YEAST', 'DOUGH', 'OVEN', 'SPRINKLES', 'FROSTING', 'MERINGUE'] },
  { name: '___ PRINT', words: ['FINGER', 'THUMB', 'PAW', 'FINE', 'MIS', 'SCREEN', 'NEWS'] },
  { name: 'GREEK LETTERS', words: ['ALPHA', 'BETA', 'GAMMA', 'DELTA', 'SIGMA', 'OMEGA', 'LAMBDA'] },
  { name: 'BODIES OF WATER', words: ['LAKE', 'POND', 'FJORD', 'LAGOON', 'ESTUARY', 'BAY', 'CREEK'] },
  { name: 'HATS', words: ['BERET', 'FEDORA', 'BEANIE', 'BOWLER', 'STETSON', 'BONNET', 'TURBAN'] },
  { name: 'WRITING TOOLS', words: ['QUILL', 'PENCIL', 'CRAYON', 'CHALK', 'MARKER', 'BALLPOINT', 'NIB'] },
  { name: 'FOREST FLOOR', words: ['MOSS', 'FERN', 'ACORN', 'MUSHROOM', 'PINECONE', 'LICHEN', 'TOADSTOOL'] },
  { name: 'NUTS', words: ['ALMOND', 'CASHEW', 'PECAN', 'WALNUT', 'PISTACHIO', 'HAZELNUT', 'PEANUT'] },
  { name: 'BEDTIME', words: ['PILLOW', 'BLANKET', 'PAJAMAS', 'LULLABY', 'NIGHTLIGHT', 'SLIPPERS', 'YAWN'] },
  { name: 'MAGIC SHOW', words: ['WAND', 'RABBIT', 'TOP HAT', 'CAPE', 'TRAPDOOR', 'ILLUSION', 'ABRACADABRA'] },
];

/* Where a long word may break onto a second line when the card is narrow
 * (small phones with five columns). Every word of 7 letters or more, in the
 * lists and in the category names, has one.
 */
window.KINDRED_BREAKS = Object.fromEntries(`
FIRE-FLY LAN-TERN LIGHT-HOUSE STEP-PING DRIFT-WOOD ORI-GAMI QUILL-ING COL-LAGE DECOU-PAGE KIRI-GAMI SCRAP-BOOK CON-FETTI
ORE-GANO ROSE-MARY CERU-LEAN SAP-PHIRE SPAT-ULA COLAN-DER KIT-CHEN DRIZ-ZLE THUN-DER WEA-THER SPAR-ROW KNIT-TING CHED-DAR
GRU-YERE RICOT-TA CHEE-SES PAP-RIKA SAF-FRON TUR-MERIC CINNA-MON EC-LIPSE FOX-TROT UKU-LELE INSTRU-MENTS EMER-ALD AME-THYST
GEM-STONES FLAN-NEL FAB-RICS FU-SILLI RIGA-TONI LIN-GUINE RAVI-OLI GNOC-CHI PRUN-ERS WHEEL-BARROW ES-PRESSO COR-TADO
AMERI-CANO MAC-CHIATO PRO-PELLER CAROU-SEL TUR-BINE DREI-DEL DRAW-BRIDGE RAM-PART DUN-GEON BA-GUETTE BRI-OCHE FOCAC-CIA
SOUR-DOUGH CIA-BATTA APRI-COT HEXA-GON RHOM-BUS TRI-ANGLE CRES-CENT ROOI-BOS DARJEE-LING CRIB-BAGE CANAS-TA SOLI-TAIRE
MOUN-TAIN SNOW-MAN STA-PLER ENVE-LOPE PAPER-CLIP SUP-PLIES OCTO-PUS DOL-PHIN MANA-TEE CREA-TURES FLOW-ERS CHAP-TER PREF-ACE
GLOSS-ARY FOOT-NOTE BEE-HIVE VEGE-TABLES PORT-HOLE CHECK-MATE STALE-MATE CRIM-SON SCAR-LET WHIS-PER BAL-LOON FRIS-BEE
PARA-CHUTE MID-NIGHT TWI-LIGHT EVE-NING LIMER-ICK VILLA-NELLE CAMP-FIRE COM-PASS CAN-TEEN HAM-MOCK BACK-PACK CAMP-ING
SPRIN-KLES FROST-ING MER-INGUE LET-TERS ESTU-ARY STET-SON BALL-POINT WRI-TING MUSH-ROOM PINE-CONE TOAD-STOOL PISTA-CHIO
HAZEL-NUT BLAN-KET PAJA-MAS LULLA-BY NIGHT-LIGHT SLIP-PERS BED-TIME TRAP-DOOR ILLU-SION ABRACA-DABRA
`.trim().split(/\s+/).map((w) => [w.replace('-', ''), w.split('-')]));
