# Kindred

A calm word solitaire. Gather the words that belong together onto their category piles.

Its look (paper tones, Cormorant Garamond, light and dark themes), menu and app setup match our Sandfall, Untangle and Pour games.

## How to play
- Every word belongs to one **category**. Gather all of a category's words onto its pile to clear it.
- **Open a pile** by putting a **category card** (the card with the colored band) on an empty slot. A full pile is gathered and frees its slot. There are fewer slots than categories, so choosing which kind to open is the strategy.
- **Tap a word, then tap where it goes:** its pile, an empty column, or a word of the same kind in another column. Face-up words of one kind move together. Tap a word **twice** to send it straight to its pile.
- **Tap the deck** to turn a card over. When it runs out, tapping turns the pile back over (no limit).
- **Mystery piles (? ? ?):** from level 6, every third level hides one category's name. Its name shows once three of its words are in.
- **Undo** (5 per level), **Peek** (2 per level: shows the face-down cards and the deck order for a moment) and **Slot** (once per level: opens one more category slot).
- **Hint** (lightbulb, top left) lights up a move that leads to a win. If the level can't be won from where you are, it says so.
- **Stars:** fewer moves and wrong guesses earn more. Three stars needs no more than par + 2 moves, at most one miss and no extra slot. A wrong guess is a word dropped on a pile it doesn't belong to.
- **Daily deck:** one deal per day, the same for everyone, from the menu.

**Menu:** the game opens on a title screen (Play / Continue, Daily deck, How to play, Settings, More games, Install app). The pause button or Esc opens it during play. Switching away from the app pauses it. Cmd/Ctrl+Z undoes.

**Settings:** Sound, Appearance (Auto / Light / Dark), Move count (show your moves and par while you play).

**Sound:** made in the browser, no audio files. Cards are filtered noise (a soft brush for a slide, a tick for a flip); piles chime in a pentatonic scale through a small room reverb.

**Saving:** progress saves after every move and whenever you switch away, so reopening picks up where you left off. Levels and the daily deck save separately.

Plain HTML, CSS and JavaScript. It needs no build step and no dependencies.

## Files
| File | What's in it |
|---|---|
| `index.html` | The page: board, tools, menu, result card |
| `style.css` | Shared look (same as Pour) plus the Kindred board at the bottom |
| `words.js` | The word bank: 62 categories, 7 words each |
| `core.js` | Rules, level generator and solver. No DOM, so the tests run it in Node |
| `game.js` | Drawing, taps, animation, sound, menu, saving |
| `pwa.js`, `sw.js`, `manifest.webmanifest` | Installable app and offline play |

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

Levels are generated from the level number, so level 7 is always the same deal. The generator picks categories and words, shuffles, and keeps only deals that the built-in solver can finish, so every level can be won. The same solver powers the hint button, and its solution length is the level's par.

## Adding words
Edit `words.js`. Each word must appear only once in the whole bank, and should be 11 letters or fewer. A name with `___` is a fill-in-the-blank category (`___ STONE`: MILE, KEY, CORNER). Words that *look* like they fit another category are good: that's the puzzle. Then run the tests.

## Tests
```
node tests/levels.test.mjs
```
Checks the word bank (no duplicates, lengths) and that levels 1–120 and a year of daily decks all deal a winnable game.

## Run locally
```
python3 -m http.server 5181
```
Then open http://localhost:5181.

## Releases
`index.html` loads the scripts and styles with a `?v=` number. When you change them, raise that number in `index.html` and in `sw.js` (both the `CORE` list and `VERSION`), so an installed copy never runs a new page with an old cached script.

## Tuning (top of `game.js`)
| Setting | What it does |
|---|---|
| `UNDOS` | Undos per level |
| `PEEKS` | Peeks per level |
| `EXTRA_SLOTS` | Extra category slots per level |
| `PEEK_MS` | How long a peek shows the hidden cards |
| `HINT_MS` | How long a hint stays lit |
