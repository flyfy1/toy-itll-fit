// node --test test/  (Node 23+ strips the types). Reproduces the spec's counts (section 3, computed 2026-12-03 by
// /tmp/agent-tasks/toys-batch9/calc/pack.mjs) with the game's own legal(), settle() and drop(): the legal
// arrangements per round, the 120 full ones and how the suitcase and the rice lie in them, the three printed grids,
// and that settling never makes a round or a replay order impossible. Then the turn rule, the drop rule, the reasons.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CELL, FIRST_ORDER, GX, GY, H, IDS, type Id, type Placed, REFS, SHAPES, W, cellAt, clampGround, draw, drop, hintFor, isLeaving, isTap, legal, order,
  parse, preset, roundIds, settle, settleAll, solve, turn, why,
} from '../src/model.ts'

const full = solve(IDS)

test('every piece together is the boot, exactly', () => {
  assert.equal(IDS.reduce((a, id) => a + SHAPES[id][0][0] * SHAPES[id][0][1], 0), W * H)
})

test('legal arrangements per round: 154, 794, 3962, 11372, 2716, 2208, 120', () => {
  const want = [154, 794, 3962, 11372, 2716, 2208, 120]
  for (let n = 1; n <= 7; n++) assert.equal(solve(roundIds(n)).length, want[n - 1], `round ${n}`)
})

test('the 120 full ones: suitcase standing in 104, lying in 16; rice standing in 88; 60 pictures', () => {
  assert.equal(full.length, 120)
  assert.equal(full.filter((s) => s.find((p) => p.id === 'S')!.w === 2).length, 104)
  assert.equal(full.filter((s) => s.find((p) => p.id === 'S')!.w === 3).length, 16)
  assert.equal(full.filter((s) => s.find((p) => p.id === 'R')!.h === 3).length, 88)
  // B and G have the same shape: swapping them gives the same picture
  assert.equal(new Set(full.map((s) => draw(s).replace(/[BG]/g, 'X'))).size, 60)
})

test('the three printed arrangements are legal, full, and are solutions 0, 60 and 119', () => {
  for (const r of REFS) {
    const ps = parse(r)
    assert.equal(ps.length, 8)
    assert.ok(legal(ps), r)
    assert.equal(draw(ps), r.split(' ').join('\n'))
  }
  assert.deepEqual([0, 60, 119].map((i) => draw(full[i]).split('\n').join(' ')), [...REFS])
})

test('120 of the 2208 round-6 arrangements already leave the chicken its slot', () => {
  const s6 = solve(roundIds(7).slice(0, 7))
  assert.equal(s6.length, 2208)
  let ext = 0
  for (const a of s6) {
    const g = draw(a).split('\n')
    if ([...Array(W).keys()].some((x) => g[0][x] === '.' && g[1][x] === '.')) ext++
  }
  assert.equal(ext, 120)
})

test('settling never makes a round impossible: every round, every full solution, settled bottom-up, stays legal', () => {
  for (let n = 1; n <= 6; n++) {
    const keep = new Set(roundIds(n))
    for (const s of full) assert.ok(legal(settleAll(s.filter((p) => keep.has(p.id)))), `round ${n}\n${draw(s)}`)
  }
})

test('nor any replay order: all 720, every prefix, the worst case still has all 120', () => {
  const perm = (a: Id[]): Id[][] => (a.length < 2 ? [a] : a.flatMap((x, i) => perm([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])))
  const all = perm([...FIRST_ORDER])
  assert.equal(all.length, 720)
  let worst = Infinity
  for (const o of all)
    for (let n = 1; n <= 6; n++) {
      const keep = new Set<Id>(['S', 'B', ...o.slice(0, n)])
      let ok = 0
      for (const s of full) if (legal(settleAll(s.filter((p) => keep.has(p.id))))) ok++
      worst = Math.min(worst, ok)
    }
  assert.equal(worst, 120)
})

test('the replay order: the spec\'s shuffle, pinned for seed 7, always a permutation', () => {
  assert.deepEqual(order(7), order(7))
  // pinned by running the spec's own rng/order code (section 3) in node, 2026-12-03
  assert.deepEqual(order(7), ['J', 'O', 'R', 'G', 'C', 'E'])
  assert.deepEqual(order(1), ['J', 'O', 'C', 'R', 'E', 'G'])
  for (let s = 0; s < 50; s++) assert.deepEqual([...order(s)].sort(), [...FIRST_ORDER].sort())
  assert.deepEqual(roundIds(1), ['S', 'B'])
  assert.deepEqual(roundIds(7), [...IDS])
})

const P = (id: Id, x: number, y: number, w?: number, h?: number): Placed => ({ id, x, y, w: w ?? SHAPES[id][0][0], h: h ?? SHAPES[id][0][1] })

test('the four rules and their words', () => {
  // a box above the eggs is as illegal as eggs under a box (R1)
  const eggs = P('E', 0, 3)
  const bag = P('B', 1, 1)
  assert.equal(why([eggs, bag], bag), 1)
  assert.equal(why([bag, eggs], eggs), 1)
  // not in its columns: fine
  assert.equal(why([eggs, P('B', 2, 2)]), null)
  // the jar off the floor (R3), on it (fine)
  assert.equal(why([P('J', 0, 2)]), 3)
  assert.equal(why([P('J', 0, 3)]), null)
  // anything above the chicken (R4), at any height
  const hen = P('C', 5, 2)
  const jar = P('O', 5, 0)
  assert.equal(why([hen, jar], jar), 4)
  assert.equal(why([hen, jar], hen), 4)
  // overlap and outside (0)
  assert.equal(why([P('B', 0, 0), P('G', 1, 1)]), 0)
  assert.equal(why([P('S', 5, 0)]), 0)
})

test('settling: a released piece slides straight down; the ones above a removed piece stay wedged', () => {
  assert.deepEqual(settle([], P('B', 2, 0)), P('B', 2, 2))
  assert.deepEqual(settle([P('S', 2, 1)], P('B', 2, 0)), P('B', 2, 0))
  assert.deepEqual(settle([P('E', 1, 3)], P('O', 1, 0)), P('O', 1, 1))
  // drop: a taken release cell rises to the nearest free spot above, then settles
  assert.deepEqual(drop([P('S', 0, 1)], P('B', 0, 2)), null) // S fills rows 1-3 of cols 0-1, B needs two free rows: none
  assert.deepEqual(drop([P('B', 0, 2)], P('E', 0, 3)), P('E', 0, 1))
  assert.deepEqual(drop([], P('R', 4, 0)), null) // 3 wide from column 4 is outside
  assert.deepEqual(drop([], P('J', 3, -2)), P('J', 3, 3))
})

test('the turn: bottom-left fixed, else 1 then 2 cells left, each settled; else it stays', () => {
  // a standing suitcase at the right wall, on the floor: lying from (4, 3) is outside, (3, 2) fits
  assert.deepEqual(turn([], P('S', 4, 1)), P('S', 3, 2, 3, 2))
  // lying at the left: stands up in place
  assert.deepEqual(turn([], P('S', 0, 2, 3, 2)), P('S', 0, 1, 2, 3))
  // rice lying on the floor stands in its left cell
  assert.deepEqual(turn([], P('R', 1, 3)), P('R', 1, 1, 1, 3))
  // rice on the top row cannot stand up (it would leave the boot) and every shift is outside too
  assert.equal(turn([P('S', 0, 1), P('G', 2, 2), P('B', 4, 2), P('O', 2, 1)], P('R', 3, 0)), null)
  // the oil does not turn
  assert.equal(turn([], P('O', 0, 2)), null)
  // a turn that would put the suitcase over the eggs is refused
  assert.equal(turn([P('E', 2, 3), P('B', 4, 2)], P('S', 0, 1)), null)
})

test('the stills: ?load and ?fit presets are legal; hints follow the shapes', () => {
  for (let n = 1; n <= 7; n++) for (let r = 0; r < 3; r++) assert.ok(legal(preset(n, r)), `load ${n} ref ${r}`)
  assert.equal(preset(1).length, 0)
  assert.equal(preset(7, 0, FIRST_ORDER, 7).length, 8)
  assert.equal(hintFor([P('S', 0, 2, 3, 2)]), 1)
  assert.equal(hintFor([P('S', 0, 1), P('R', 2, 3)]), 2)
  assert.equal(hintFor([P('S', 0, 1), P('R', 2, 1, 1, 3)]), 3)
})

test('the outline cell, the ground clamp, taps, the leaving window', () => {
  // a 2x2 held exactly over cell (1, 2)
  assert.deepEqual(cellAt(GX + CELL, GY + 2 * CELL, 2, 2), { x: 1, y: 2 })
  // over by less than half: no outline
  assert.equal(cellAt(GX - 60, GY, 2, 2), null)
  // over the right edge by a little: clamped inside
  assert.deepEqual(cellAt(GX + 4.7 * CELL, GY + CELL, 2, 2), { x: 4, y: 1 })
  // after the car sank 16 px the rows follow
  assert.deepEqual(cellAt(GX, GY + 16 + 3 * CELL, 1, 1, GY + 16), { x: 0, y: 3 })
  assert.deepEqual(clampGround(380, 760, 100, 150), { x: 282, y: 618 })
  assert.ok(isTap(200, 8) && !isTap(201, 0) && !isTap(0, 8.5))
  const d = (s: string) => new Date(`${s}T12:00:00`)
  assert.ok(!isLeaving(d('2027-02-04')) && isLeaving(d('2027-02-05')) && isLeaving(d('2027-02-12')) && !isLeaving(d('2027-02-13')))
})
