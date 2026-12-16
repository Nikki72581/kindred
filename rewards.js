/* Stars, and the extras that clean play earns.
 *
 * - Three stars is a "perfect" level. It banks one extra peek for the next
 *   level. Unused extra peeks carry over, up to MAX_PEEKS.
 * - Every third perfect level in a row also banks one extra undo.
 * - A level with fewer stars ends the streak. Whatever is banked and unspent stays.
 * - Extras are spent first: what is left above the usual number at the end
 *   of a level stays in the bank.
 *
 * Only Challenge and Practice use this. The daily deck is the same for
 * everyone, and Zen has no limits. No DOM in here, so the tests run it in Node.
 */
(function (root) {
  'use strict';
  const MAX_PEEKS = 2;     // most extra peeks you can hold
  const MAX_UNDOS = 1;     // most extra undos you can hold
  const STREAK = 3;        // perfect levels in a row for an extra undo

  const whole = (v, max = Number.MAX_SAFE_INTEGER) => (Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0);

  // Read a stored bank; anything missing or odd counts as nothing.
  function parse(v) {
    v = v && typeof v === 'object' ? v : {};
    const streak = whole(v.streak);
    return { peeks: whole(v.peeks, MAX_PEEKS), undos: whole(v.undos, MAX_UNDOS), streak, best: Math.max(streak, whole(v.best)) };
  }

  // Fewer moves and wrong guesses earn more. Three needs no more than par + 2
  // moves, at most one wrong guess and no extra slot.
  function starsFor({ par, moves, misses, usedSlot, hinted }) {
    if (moves <= par + 2 && misses <= 1 && !usedSlot && !hinted) return 3;
    if (moves <= Math.ceil(par * 1.35) + 3 && misses <= 4) return 2;
    return 1;
  }

  // The bank after a level. `left` is what wasn't used: { peeks, undos } above the usual number.
  function finish(bank, stars, left) {
    const b = parse(bank);
    const perfect = stars === 3;
    const peeks = Math.min(b.peeks, whole(left.peeks)), undos = Math.min(b.undos, whole(left.undos));
    const streak = perfect ? b.streak + 1 : 0;
    const earnedPeek = perfect && peeks < MAX_PEEKS;
    const milestone = perfect && streak % STREAK === 0;
    const earnedUndo = milestone && undos < MAX_UNDOS;
    return {
      next: { peeks: peeks + (earnedPeek ? 1 : 0), undos: undos + (earnedUndo ? 1 : 0), streak, best: Math.max(b.best, streak) },
      perfect, earnedPeek, earnedUndo, milestone,
    };
  }

  // One friendly line for the result card.
  function message(res) {
    const { peeks, undos, streak } = res.next;
    const held = [peeks && (peeks === 1 ? 'extra peek' : `${peeks} extra peeks`), undos && 'extra undo'].filter(Boolean).join(' and ');
    if (!res.perfect) return held ? `You keep your ${held}.` : 'Three stars on a level earns an extra peek.';
    const parts = [];
    if (streak > 1) parts.push(`${streak} in a row.`);
    parts.push(res.earnedPeek ? 'An extra peek for the next level.' : 'Your extra peeks are full.');
    if (res.earnedUndo) parts.push('And an extra undo.');
    return parts.join(' ');
  }

  // How big the celebration is.
  const tier = (perfect, streak) => (!perfect ? 'calm' : streak >= STREAK ? 'streak' : 'perfect');

  const api = { MAX_PEEKS, MAX_UNDOS, STREAK, parse, starsFor, finish, message, tier };
  root.KindredRewards = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
