# Kindred

A calm word solitaire. Gather the words that belong together onto their category piles.

Its look (paper tones, Cormorant Garamond, light and dark themes), menu and app setup match our Sandfall, Untangle and Pour games.

## How to play
- Every word belongs to one **category**. Gather all of a category's words onto its pile to clear it.
- **Picture groups:** in every other level from level 3, some categories are all pictures instead of words. The category card still has a written name, and picking a picture up shows what it's called.
- **Open a pile** by putting a **category card** (the card with the colored border) on an empty slot. A full pile is gathered and frees its slot. There are fewer slots than categories, so choosing which kind to open is the strategy.
- **Resting a category card:** it can also go on a face-up word (or picture) of its own category in a column, which frees the place it came from. Nothing stacks on it there. It moves on alone, to a slot or elsewhere, and the cards under it can be played again. A mystery card can't rest on words, as that would give its name away. Deals and par are worked out without this move; hints use it only when nothing else wins.
- **Drag a word to where it goes,** or tap it and then tap the place: its pile, an empty column, or a word of the same kind in another column. Face-up words of one kind move together. Tap a word **twice** to send it straight to its pile, or to put it back down if that pile isn't open yet.
- **Tap the deck** to turn a card over. When it runs out, tapping turns the pile back over (no limit).
- **Mystery piles (? ? ?):** from level 6, every third level hides one category's name. Its name shows once three of its words are in.
- **Undo** (5 per level), **Peek** (2 per level: opens up the columns to show the face-down cards, and lists the deck, until you tap anywhere, press Esc or press Peek again) and the **locked slot** on the table (once per level: tap it to open one more category slot; on a phone held sideways it's a Slot button).
- **Hint** (lightbulb, top left) lights up a move that leads to a win. If the level can't be won from where you are, it says so.
- **Stars:** fewer moves and wrong guesses earn more. Three stars needs no more than par + 2 moves, at most one miss, no extra slot and no hint. A wrong guess is a word dropped on a pile it doesn't belong to.
- **Guide me:** three short steps on your first level. Skip it any time, or play it again from How to play.

## Modes
Each mode keeps its own place and its own level in progress.

| Mode | What it is |
|---|---|
| Challenge | The numbered levels, with stars |
| Zen | The same levels. No limit on undo or peek, wrong guesses cost nothing, no stars |
| Daily | One deck per UTC date, the same for everyone. Play it as often as you like; it counts once. A deck begun just before midnight UTC can still be finished, and counts for its own day |
| Practice | Easy, Medium, Hard, Expert or Extreme, as many deals as you like, with stars |

**Extras for clean play** (Challenge and Practice): three stars is a *perfect* level and banks one extra peek for the next one. You can hold two. Every third perfect level in a row also banks an extra undo. Extras show on the buttons as `2+1`. A level with fewer stars ends the streak, but anything unspent stays.

**My Progress** shows daily decks solved, day streaks, the last 14 days, levels cleared per mode, total stars (Challenge, Practice and Daily together) and perfect runs.

## Themes
Classic Paper, Garden, Candy Shop, Woodland Cabin, Winter Frost, Zen Stone and Neon, the same seven as Untangle, each in light and dark. A theme changes the card backs, faces and edges, the category colors, the table, the scenery and the shapes that drift by and celebrate. The deals never change, so you can switch mid-level.

To restyle one, change its colors in `looks.js`, its card back or shapes in `art.js`, or its scenery at the end of `shared.css`. Then run the tests: they check that words and bands stay readable and that no two category colors look alike.

**Finished artwork (the 2.0 graphics):** all seven themes are made from pictures, with cotton paper faces, or glass ones in Neon. **Garden** has a card back of pressed flowers and leaves, and a felt table in an oak tray. **Classic Paper** has cut-paper dunes and a table of pressed card with a brass line. **Woodland Cabin** has a stitched patchwork quilt, and a table of maple boards framed in walnut. **Winter Frost** has a snowflake carved from ice, and a frozen pond with snow along its edge. **Candy Shop** has a swirled sweet on wax paper, and an iced table edged with twisted candy. **Zen Stone** has sand raked round a river stone, and a sand table edged with bamboo. **Neon** has a sign of glass tubes, and a table of dark glass with a lit tube round it. Each card back rebuilds the theme's drawn one in real materials, with more detail. They're in `assets/`, the scripts that make them are in `docs/art/`, and the last part of `style.css` puts them on the table. The words, category colors and card sizes haven't changed. `art.js` still draws a back for every theme, which shows until the picture has loaded.

**Menu:** the game opens on a title screen. The pause button or Esc opens it during play. Switching away from the app pauses it. Cmd/Ctrl+Z undoes, H gives a hint, and the cards work with Tab and Enter.

**Settings:** Theme, Appearance (Auto / Light / Dark), Text size, Category colors (Match theme / High contrast, for colorblind players), Move count (show your moves and par while you play), Sound, Haptics, Ambient effects. Reduce Motion on the device turns off all decoration.

**Sound:** made in the browser, no audio files. Cards are filtered noise (a soft brush for a slide, a tick for a flip); piles chime in a pentatonic scale through a small room reverb.

**Saving:** progress saves after every move and whenever you switch away, so reopening picks up where you left off. Saves from before there were modes carry over: the old level, stars and level in progress are Challenge, and the last finished daily counts toward the streak. `saves.js` lists every key.

**The new address:** players on the old address (kindred-three-coral.vercel.app) are taken to kindred.cozyhillgames.com with their progress. `move-home.js` does this before the game starts, and never replaces further progress with less. The old saves stay where they are as a backup, and copies installed on a home screen are left alone.

Plain HTML, CSS and JavaScript. It needs no build step and no dependencies.

## Files
| File | What's in it |
|---|---|
| `more-games.js`, `more-games.css` | The small picture of a sibling game beside the progress bar, the line that sometimes shows on a finished level's card (its wording and how often), and the menu's link to cozyhillgames.com. The same in all five games |
| `index.html` | The page: board, tools, menu, result card |
| `shared.css` | Look shared with the sibling games: menu, settings, guide, theme scenery |
| `style.css` | Kindred's cards and table |
| `shared.js` | Daily dates, streaks and haptics, shared with the sibling games |
| `words.js` | The first 62 categories, 7 words each, and where long words may break. Frozen: levels begun before the bigger library are dealt from it |
| `library.js` | The library in use: those 62 with more words, plus 114 more categories; which ones never share a level; first and trickiest categories; special spellings |
| `pictures.js` | The picture groups: 25 groups of 7, and what each must not be dealt beside |
| `picture-art.js` | The drawings, from Microsoft's Fluent Emoji (MIT, see `licenses/`) |
| `core.js` | Rules, deals, practice tiers and solver |
| `rewards.js` | Stars, extras and streaks of perfect levels |
| `move-home.js` | The move from the old address: addresses, and how two saves are merged |
| `saves.js` | Where progress is kept, moving old saves over, checking a save fits its deal |
| `looks.js` | Theme colors |
| `art.js` | Card backs, the mark on each card, celebration shapes |
| `layout.js` | Card sizes (one size for every card, pile and slot, five across) and fitting words onto cards |
| `fx.js` | Drifting motes and the celebration |
| `sound.js` | Sounds |
| `game.js` | Runs it all: modes, taps, drawing, menu, settings |
| `pwa.js`, `sw.js`, `manifest.webmanifest` | Installable app and offline play |

`core.js`, `rewards.js`, `saves.js` and `looks.js` never touch the page, so the tests run them in Node.

## Levels
| Level | Categories | Words each | Slots | Columns |
|---|---|---|---|---|
| 1 | 3 | 4 | 3 | 3 |
| 2–3 | 4 | 4 | 3 | 4 |
| 4 | 4 | 5 | 3 | 4 |
| 5–7 | 4 | 5 | 2 | 4 |
| 8–14 | 5 | 5 | 3 | 4 |
| 15–24 | 6 | 5 | 3 | 5 |
| 25+ | 6 | 6 | 3 | 5 |

| Practice | Categories | Words each | Slots | Columns | Mystery piles |
|---|---|---|---|---|---|
| Easy | 4 | 4 | 3 | 4 | 0 |
| Medium | 5 | 5 | 3 | 4 | 0 |
| Hard | 6 | 5 | 3 | 5 | 1 |
| Expert | 6 | 6 | 3 | 5 | 2 |
| Extreme | 7 | 6 | 3 | 5 | 3 |

Levels are generated from the level number, so level 7 is always the same deal. The generator picks categories and words, shuffles, and keeps only deals that the built-in solver can finish, so every level can be won. The same solver powers the hint button, and its solution length is the level's par.

**Careful:** adding, removing or reordering words, or changing the generator, changes every deal, and people are part-way through them. The tests hold a fingerprint of levels 1 to 200 and fail if a deal moves. If you mean to change them, update the number in `tests/levels.test.mjs`.

## Adding words
Add to `library.js`, not `words.js`. Each word must appear only once in the whole library, in capitals, 11 letters or fewer. Words of 7 letters or more also need an entry in the line breaks at the end of the file. A name with `___` is a fill-in-the-blank category (`___ STONE`: MILE, KEY, CORNER). Words that *look* like they fit another category are good: that's the puzzle. Words that really *do* fit another category are not: list the two in `CLASH` and they'll never share a level. Words that need a capital, accent or apostrophe go in `SPELLING`.

This changes deals people are part-way through (see Careful, above). To avoid that, add a new `DEAL` number in `core.js` and keep dealing the old ones from the old lists, as `loadGame` in `game.js` does for deals 1 to 4:

| Deal | Dealt from |
|---|---|
| 1 | `words.js`, each level on its own |
| 2 | `words.js`, with categories resting between levels |
| 3 | Deal 2 with the first 13 picture groups |
| 4 | `library.js` and all 25 picture groups. Everyday categories come first, the trickiest after level 20 |

## Lettering
Card words are Cabin Condensed semibold, kept in `fonts/` so cards never fall back to a wider font. On an uncovered card, a long word that would be smaller than 13 px breaks onto two bigger lines. On a covered card it stays on one line down to 11 px. With Large text it breaks sooner there too. The last word on a pile stays on one line, unless it's two short words that fit above the count.

## Picture groups
`picturePlan` in `core.js` decides which deals get them: every other level from level 3, every other daily deck and every other practice deal. Deals with five or more categories get two groups, so a picture doesn't give its group away. `addPictures` swaps them into a finished deal, so every card keeps its place, the solution still works and par is the same. Saves remember whether their deal had pictures (`deal` 3), so a level begun before pictures keeps its words.

To add a group, edit `pictures.js` and put its drawings in `picture-art.js`. This changes which pictures appear in levels people are part-way through, so the tests hold a fingerprint for these too.

## Tests
```
node tests/levels.test.mjs
node tests/library.test.mjs
node tests/progress.test.mjs
node tests/looks.test.mjs
node tests/move-home.test.mjs
```
`library.test.mjs` checks the bigger library and its deals. `levels.test.mjs` checks the older ones: the word bank, that levels are still the same deals, that no category comes back within five levels, and that 200 levels, two years of daily decks and every practice tier can be won. `progress.test.mjs` covers stars, extras, streaks and old saves. `looks.test.mjs` checks contrast and category colors in every theme. `move-home.test.mjs` checks that moving to the new address never loses progress.

## Run locally
```
python3 -m http.server 5181
```
Then open http://localhost:5181.

## Releases
`index.html` loads the scripts and styles with a `?v=` number. When you change them, raise that number in `index.html` and in `sw.js` (both the `CORE` list and `VERSION`; add any new file to both), so an installed copy never runs a new page with an old cached script.

## Tuning (top of `game.js`)
| Setting | What it does |
|---|---|
| `UNDOS` | Undos per level |
| `PEEKS` | Peeks per level |
| `EXTRA_SLOTS` | Extra category slots per level |
| `HINT_MS` | How long a hint stays lit |
| `SEAL_MS`, `CARD_DELAY_MS` | How long a gathered pile lingers, and the pause before the result card |

Extras are tuned at the top of `rewards.js`, celebration sizes at the top of `fx.js`, practice tiers in `core.js`.
