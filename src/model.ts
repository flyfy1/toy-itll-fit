// It'll Fit / 塞得下: the packing model (spec section 3). Pure: no DOM, no location, so `node --test` loads it.
// The boot is a grid 6 cells wide and 4 high seen from behind; row 0 is the top, row 3 the floor. The game, the
// solver in the test and the stills all use legal(), settle() and drop() from here, so the counts the test checks
// (154 … 120, computed 2026-12-03 by /tmp/agent-tasks/toys-batch9/calc/pack.mjs) are the game's own rules.

export const W = 6
export const H = 4
/** cell size, scene px; the grid's top left on screen before the car sinks */
export const CELL = 50
export const GX = 45
export const GY = 200
/** the car sinks this many px per piece in the boot (16 when full) */
export const SINK = 2

export type Id = 'S' | 'B' | 'E' | 'O' | 'R' | 'G' | 'J' | 'C'
/** in GA order: piece 0 to 7 */
export const IDS: readonly Id[] = ['S', 'B', 'E', 'O', 'R', 'G', 'J', 'C']
/** the shapes allowed, [w, h] in cells; the first is the one a piece arrives in */
export const SHAPES: Record<Id, readonly (readonly [number, number])[]> = {
  S: [[2, 3], [3, 2]],
  B: [[2, 2]],
  E: [[2, 1]],
  O: [[1, 2]],
  R: [[3, 1], [1, 3]],
  G: [[2, 2]],
  J: [[1, 1]],
  C: [[1, 2]],
}
/** eggs and chicken: nothing above, at any height, in any of their columns. Jar: on the floor row. */
export const CLEAR_ABOVE: ReadonlySet<Id> = new Set<Id>(['E', 'C'])
export const FLOOR: ReadonlySet<Id> = new Set<Id>(['J'])
/** pieces that turn on a tap */
export const TURNS: ReadonlySet<Id> = new Set<Id>(['S', 'R'])

export interface Placed {
  id: Id
  x: number
  y: number
  w: number
  h: number
}

/** why a drop is refused (the GA enum): 0 overlap or outside, 1 eggs, 2 oil, 3 jar, 4 chicken */
export type Why = 0 | 1 | 2 | 3 | 4

export const inside = (p: Placed) => p.x >= 0 && p.y >= 0 && p.x + p.w <= W && p.y + p.h <= H
const hit = (a: Placed, b: Placed) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
/** a piece's cells overlap another's */
export const overlaps = (ps: readonly Placed[], p: Placed) => ps.some((q) => q !== p && hit(p, q))

/** is any cell of column x above row y (rows 0 .. y-1) taken? */
function aboveTaken(ps: readonly Placed[], self: Placed) {
  for (const q of ps) {
    if (q === self) continue
    // q has a cell in self's columns and some cell of q is higher than self's top
    if (q.x < self.x + self.w && self.x < q.x + q.w && q.y < self.y) return true
  }
  return false
}

/** the first rule an arrangement breaks, or null when it is legal. `moved` (if given) names the piece just placed, so
 *  a box above the eggs reads as the eggs' rule (R1) as much as eggs under a box does. */
export function why(ps: readonly Placed[], moved?: Placed): Why | null {
  for (const p of ps) if (!inside(p) || overlaps(ps, p)) return 0
  // the rules that touch the moved piece first, so the word matches what the player just did
  if (moved) {
    if (FLOOR.has(moved.id) && moved.y + moved.h !== H) return 3
    if (CLEAR_ABOVE.has(moved.id) && aboveTaken(ps, moved)) return moved.id === 'E' ? 1 : 4
    // the moved piece sits above eggs or a chicken
    for (const q of ps)
      if (q !== moved && CLEAR_ABOVE.has(q.id) && moved.x < q.x + q.w && q.x < moved.x + moved.w && moved.y < q.y) return q.id === 'E' ? 1 : 4
  }
  for (const p of ps) {
    if (FLOOR.has(p.id) && p.y + p.h !== H) return 3
    if (CLEAR_ABOVE.has(p.id) && aboveTaken(ps, p)) return p.id === 'E' ? 1 : 4
  }
  return null
}
export const legal = (ps: readonly Placed[]) => why(ps) === null

/** a piece released at p slides straight down until something (or the floor) stops it. Others do not move. */
export function settle(others: readonly Placed[], p: Placed): Placed {
  const q = { ...p }
  while (q.y + q.h < H && !overlaps(others, { ...q, y: q.y + 1 })) q.y++
  return q
}

/** every piece settled bottom-up (the calc script's check for the rounds and the replay orders) */
export function settleAll(ps: readonly Placed[]): Placed[] {
  const out: Placed[] = []
  for (const p of [...ps].sort((a, b) => b.y + b.h - (a.y + a.h))) out.push(settle(out, p))
  return out
}

/** where a piece released at cell (x, y) ends up: if that spot is taken it rises to the nearest free spot above, then
 *  slides down. null if the piece is not wholly inside the grid's columns or there is no free spot. */
export function drop(others: readonly Placed[], p: Placed): Placed | null {
  if (p.x < 0 || p.x + p.w > W || p.h > H) return null
  const q = { ...p, y: Math.min(Math.max(p.y, 0), H - p.h) }
  while (q.y >= 0 && overlaps(others, q)) q.y--
  if (q.y < 0) return null
  return settle(others, q)
}

/** a turn in the boot (S and R): the bottom-left cell stays put; if that is not legal, the turned piece shifted left
 *  by 1, then 2, each settled. The first legal one, or null (the piece shakes and stays). */
export function turn(others: readonly Placed[], p: Placed): Placed | null {
  if (!TURNS.has(p.id)) return null
  const bottom = p.y + p.h - 1
  const w = p.h
  const h = p.w
  for (const dx of [0, -1, -2]) {
    const c: Placed = { id: p.id, x: p.x + dx, y: bottom - h + 1, w, h }
    if (!inside(c) || overlaps(others, c)) continue
    const s = settle(others, c)
    if (legal([...others, s])) return s
  }
  return null
}

/** every legal arrangement of the given pieces (exact fills when they cover the grid), by the game's own legal() */
export function solve(ids: readonly Id[]): Placed[][] {
  const g: (Id | '')[][] = Array.from({ length: H }, () => Array<Id | ''>(W).fill(''))
  const out: Placed[][] = []
  const place: Placed[] = []
  const rec = (k: number) => {
    if (k === ids.length) {
      if (legal(place)) out.push(place.map((p) => ({ ...p })))
      return
    }
    const id = ids[k]
    for (const [w, h] of SHAPES[id])
      for (let y = 0; y + h <= H; y++)
        for (let x = 0; x + w <= W; x++) {
          let free = true
          for (let j = y; j < y + h && free; j++) for (let i = x; i < x + w; i++) if (g[j][i]) free = false
          if (!free) continue
          for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) g[j][i] = id
          place.push({ id, x, y, w, h })
          rec(k + 1)
          place.pop()
          for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) g[j][i] = ''
        }
  }
  rec(0)
  return out
}

/** rows top to bottom, '.' for empty */
export function draw(ps: readonly Placed[]): string {
  const g = Array.from({ length: H }, () => Array(W).fill('.'))
  for (const p of ps) for (let j = p.y; j < p.y + p.h; j++) for (let i = p.x; i < p.x + p.w; i++) g[j][i] = p.id
  return g.map((r) => r.join('')).join('\n')
}
/** the inverse of draw (each id appears once, as a rectangle) */
export function parse(rows: string): Placed[] {
  const g = rows.trim().split(/\s+/)
  const out: Placed[] = []
  for (const id of IDS) {
    let x0 = W, y0 = H, x1 = -1, y1 = -1
    g.forEach((r, y) => [...r].forEach((c, x) => {
      if (c !== id) return
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y)
    }))
    if (x1 >= 0) out.push({ id, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 })
  }
  return out
}

/** the three printed arrangements (spec section 3), for ?fit=1..3 and the tests */
export const REFS = ['SSEEOC SSBBOC SSBBGG RRRJGG', 'REECGG RSSCGG RSSBBO JSSBBO', 'EECSSS ROCSSS ROGGBB RJGGBB'] as const

/** the hand-over order after S and B: E O R G J C, or a seeded shuffle for the replay (spec's code, verbatim) */
export const FIRST_ORDER: readonly Id[] = ['E', 'O', 'R', 'G', 'J', 'C']
export function rng(a: number) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function order(seed: number): Id[] {
  const r = rng(seed)
  const a: Id[] = ['E', 'O', 'R', 'G', 'J', 'C']
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
/** the pieces in the boot after round n (1..7) for a hand-over order */
export const roundIds = (n: number, ord: readonly Id[] = FIRST_ORDER): Id[] => ['S', 'B', ...ord.slice(0, Math.max(0, n - 1))]

/** a round's start for the stills (?load=n): the earlier rounds' things from reference `ref`, settled bottom-up */
export function preset(n: number, ref = 0, ord: readonly Id[] = FIRST_ORDER, upTo = n - 1): Placed[] {
  const keep = new Set(upTo >= 1 ? roundIds(upTo, ord) : [])
  return settleAll(parse(REFS[ref]).filter((p) => keep.has(p.id)))
}

/** which of Dad's hints fits now (round 5 on, 25 s without a legal move): 1 suitcase lying; 2 suitcase standing and
 *  the rice lying; 3 both standing */
export function hintFor(ps: readonly Placed[]): 1 | 2 | 3 {
  const s = ps.find((p) => p.id === 'S')
  const r = ps.find((p) => p.id === 'R')
  if (s && s.w === 3) return 1
  if (r && r.w === 3) return 2
  return 3
}
export const HINT_MS = 25000

/** where a held piece would go: its top-left at scene (px, py), the grid's top at gy (after the sink). The piece must
 *  overlap the boot by at least half its area, or there is no outline. Returns the cell to drop from. */
export function cellAt(px: number, py: number, w: number, h: number, gy = GY): { x: number; y: number } | null {
  const pw = w * CELL
  const ph = h * CELL
  const ox = Math.max(0, Math.min(px + pw, GX + W * CELL) - Math.max(px, GX))
  const oy = Math.max(0, Math.min(py + ph, gy + H * CELL) - Math.max(py, gy))
  if (ox * oy < (pw * ph) / 2) return null
  const x = Math.min(W - w, Math.max(0, Math.round((px - GX) / CELL)))
  const y = Math.round((py - gy) / CELL)
  return { x, y }
}

/** a press and release within 200 ms and 8 px is a tap */
export const isTap = (ms: number, px: number) => ms <= 200 && px <= 8

/** the ground where things wait: a piece is clamped wholly inside this (scene px) */
export const GROUND = { x0: 8, x1: 382, y0: 520, y1: 768 } as const
export const clampGround = (x: number, y: number, w: number, h: number) => ({
  x: Math.min(GROUND.x1 - w, Math.max(GROUND.x0, x)),
  y: Math.min(GROUND.y1 - h, Math.max(GROUND.y0, y)),
})

/** 「再住两天」: 5 to 12 February 2027 (device date; ?date= overrides) */
const ymd = (d: Date) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()
export const isLeaving = (d: Date) => ymd(d) >= 20270205 && ymd(d) <= 20270212
