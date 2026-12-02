// It'll Fit / 塞得下: the boot of a small white hatchback, seen from behind, in a village yard. Drag your things from
// the ground into the 6 x 4 boot; each settles straight down. When all of the round's things are in, shut the lid:
// a heavy slam, the car dips, dust. Then the lid comes up and Mum has brought one more thing. Seven rounds; the
// seventh fills the boot exactly. The rules are model.ts; the things art.ts; the yard, the car and the lid scene.ts.
//
// Two canvases: the yard and the tyres (drawn once per resize) and the live layer (the car, its contents, the lid,
// the things on the ground), redrawn only while something is dragged or animating; idle draws nothing. Every
// animation is a function of the clock, so a `?shot=` still is the real state frozen at a scripted moment.
import {
  CELL, FIRST_ORDER, GX, GY, H as GH, HINT_MS, IDS, type Id, type Placed, SHAPES, SINK, TURNS, type Why, cellAt, clampGround, drop, hintFor,
  isTap, order, preset, roundIds, turn, why,
} from './model'
import { type PieceArt, type Spr, type Words, bakePieces, put, rr } from './art'
import { GROUND_Y, HINGE_Y, LID_OPEN, bakeCar, bakeLidOuter, bakeLidUnder, bakePuff, drawLid, drawStruts, drawYard, putCar } from './scene'
import { type Thud, sound } from './sound'

const Q = new URLSearchParams(location.search)
const SHOT = Q.get('shot')
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
export const SEED = Number.isFinite(Number(Q.get('seed'))) && Q.get('seed') !== null ? Number(Q.get('seed')) : Date.now() % 1e9
const qint = (k: string, lo: number, hi: number) => {
  const v = Number(Q.get(k))
  return Q.get(k) !== null && Number.isInteger(v) && v >= lo && v <= hi ? v : null
}
export const today = () => {
  const q = Q.get('date')
  if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) return new Date(`${q}T12:00:00`)
  return new Date()
}

/** timings, s */
const DROP_S = 0.12
const BACK_S = 0.18
const ARRIVE_S = 0.5
const CLOSE_S = 0.22
const SILENCE_S = 0.06
const BOUNCE_S = 0.35
const DIP = 6
const PAUSE_S = 0.9
const RISE_S = 0.42
const HALF_S = 0.36
const FLAG_MS = 1500
const SHAKE_S = 0.3
/** the next thing slides in to here (its centre) */
const ARRIVE_AT = { x: 195, y: 640 }

export type Who = 'mum' | 'dad' | ''
export interface GameHooks {
  onReady(): void
  onFirst?(): void
  /** a line for the tags (a strings.ts key) */
  line?(key: string, who: Who): void
  /** things in the boot, total moves */
  onCount?(n: number, moves: number): void
  /** every thing of the round is in the boot (the 「关后备箱」 pill shows), or not */
  onShutReady?(on: boolean): void
  /** the first legal drop of a piece (0 to 7) in a round */
  onLoad?(piece: number, round: number): void
  onRefuse?(why: Why, round: number): void
  onTurn?(): void
  onSlam?(round: number, moves: number, ms: number): void
  onDone?(moves: number, ms: number, hints: number, replay: boolean): void
  onHint?(n: 1 | 2 | 3, round: number): void
  onTap?(what: 'eggs' | 'oranges' | 'hen' | 'jar'): void
  /** a new round has begun (the lid is up and the next thing has arrived) */
  onRound?(round: number, id: Id | null): void
}
export interface GameApi {
  snapshot(): HTMLCanvasElement
  shut(): void
  /** start again with the things handed over in a shuffled order */
  again(): void
  /** portal anchors and the pill's place, CSS px */
  eggsAt(): readonly [number, number] | null
  orangesAt(): readonly [number, number] | null
  pillAt(): readonly [number, number]
  /** run once nothing moves and the browser is idle */
  whenIdle(f: () => void): void
  dispose(): void
}

interface Layout {
  W: number
  H: number
  k: number
  dpr: number
  ox: number
  oy: number
  RW: number
  RH: number
}
export function layoutFor(W: number, H: number): Layout {
  const dpr = Math.min(window.devicePixelRatio || 1, SHOT ? 8 : 2)
  // scaled by height (capped at 1.6) and centred; on a narrow phone never wider than the car and the ground's clamp
  if (SHOT === 'og') {
    // the link preview: the car large and to the right of the title card, scene y 40–490 filling the height
    const k = H / 450
    return { W, H, k, dpr, ox: (W * 0.72) / k - 195, oy: -40, RW: W / k, RH: H / k }
  }
  const k = Math.min(H / 844, 1.6, W / 380)
  const ox = (W / k - 390) / 2
  return { W, H, k, dpr, ox, oy: 0, RW: W / k, RH: H / k }
}
export function sceneToScreen(x: number, y: number): [number, number] {
  const L = layoutFor(innerWidth, innerHeight)
  return [(x + L.ox) * L.k, (y + L.oy) * L.k]
}

interface Anim {
  /** scene px of the piece's top left when it began */
  fx: number
  fy: number
  t0: number
  dur: number
  kind: 'drop' | 'back' | 'arrive' | 'shake'
}
interface Pc {
  id: Id
  w: number
  h: number
  /** handed over yet (in this round or before) */
  here: boolean
  inBoot: boolean
  /** cells, in the boot */
  cell: Placed
  /** scene px top left, on the ground */
  px: number
  py: number
  anim: Anim | null
}

const ease = (t: number) => t * t * (3 - 2 * t)
const easeIn = (t: number) => t * t
const easeOut = (t: number) => 1 - (1 - t) * (1 - t)
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const THUD: Record<Id, Thud> = { S: 'box', B: 'soft', E: 'box', O: 'box', R: 'soft', G: 'soft', J: 'jar', C: 'soft' }

/** `flags` are the red outline's words: R1 eggs, R2 oil, R3 jar, R4 chicken, and L1 for the lid */
export function startGame(host: HTMLElement, hooks: GameHooks, words: Words, flags: { r1: string; r2: string; r3: string; r4: string; lid: string }): GameApi {
  const mkCanvas = (alpha = true) => {
    const c = document.createElement('canvas')
    c.style.position = 'fixed'
    c.style.left = '0'
    c.style.top = '0'
    host.appendChild(c)
    return { c, g: c.getContext('2d', { alpha })! }
  }
  const base = mkCanvas(false)
  const live = mkCanvas()
  live.c.style.touchAction = 'none'
  let L = layoutFor(innerWidth, innerHeight)

  // ---------------------------------------------------------------- state
  let replay = false
  let ord: Id[] = [...FIRST_ORDER]
  let round = 1
  const pcs = new Map<Id, Pc>()
  /** ground pieces in drawing order (the last on top) */
  let groundZ: Id[] = []
  let moves = 0
  let movesRound = 0
  let hints = 0
  let roundAt = performance.now()
  let startAt = performance.now()
  let loadedThisRound = new Set<Id>()
  let takeOuts = 0
  let hintedThisRound = false
  let hintTimer = 0
  /** 'open': packing; 'closing' … 'rising': the slam's sequence; 'done': after round 7 */
  type Lid = 'open' | 'closing' | 'shut' | 'rising' | 'half' | 'done'
  let lid: Lid = 'open'
  let lidT0 = 0
  let contactAt = -1
  let shutReady = false
  let now = performance.now()
  let sinkShown = 0
  let sinkFrom = 0
  let sinkT0 = -1
  let held: { pc: Pc; offX: number; offY: number; x: number; y: number; from: { inBoot: boolean; cell: Placed; px: number; py: number } } | null = null
  let down: { x: number; y: number; t: number; pc: Pc | null; lid: boolean; moved: number } | null = null
  let flag: { text: string; x: number; y: number; until: number } | null = null
  let blinkUntil = 0
  let blinkTimer = 0
  let first = true
  let freeze = !!SHOT
  let raf = 0
  let lastSnap: HTMLCanvasElement | null = null
  let readySnap: HTMLCanvasElement | null = null
  let readySig = ''
  let disposed = false
  const frameMs: number[] = []

  const sinkTarget = () => SINK * [...pcs.values()].filter((p) => p.inBoot).length
  const bounce = () => {
    if (contactAt < 0 || REDUCED) return 0
    const t = (now - contactAt) / 1000
    if (t < 0 || t > BOUNCE_S) return 0
    // down 6 px at once, one damped bounce back over 0.35 s
    const ramp = Math.min(1, t / 0.035)
    return DIP * ramp * Math.exp(-t * 7.5) * Math.cos((t / BOUNCE_S) * Math.PI * 1.6)
  }
  const sinkNow = () => {
    const target = sinkTarget()
    if (sinkT0 < 0 || REDUCED) return target
    const u = clamp((now - sinkT0) / 160, 0, 1)
    return sinkFrom + (target - sinkFrom) * ease(u)
  }
  const dy = () => sinkShown + bounce()
  const boot = () => [...pcs.values()].filter((p) => p.inBoot).map((p) => p.cell)
  const roundPcs = () => roundIds(round, ord).map((id) => pcs.get(id)!)

  function reset(o: Id[], load = 1) {
    ord = o
    round = load
    pcs.clear()
    groundZ = []
    for (const id of ['S', 'B', ...o] as Id[]) {
      const [w, h] = SHAPES[id][0]
      pcs.set(id, { id, w, h, here: false, inBoot: false, cell: { id, x: 0, y: 0, w, h }, px: 0, py: 0, anim: null })
    }
    moves = movesRound = hints = 0
    takeOuts = 0
    hintedThisRound = false
    loadedThisRound = new Set()
    lid = 'open'
    contactAt = -1
    startAt = roundAt = performance.now()
  }
  function toGround(pc: Pc, x: number, y: number) {
    pc.inBoot = false
    const c = clampGround(x, y, pc.w * CELL, pc.h * CELL)
    pc.px = c.x
    pc.py = c.y
    groundZ = [...groundZ.filter((i) => i !== pc.id), pc.id]
  }
  function toBoot(pc: Pc, cell: Placed) {
    pc.inBoot = true
    pc.cell = cell
    pc.w = cell.w
    pc.h = cell.h
    groundZ = groundZ.filter((i) => i !== pc.id)
  }
  /** round 1: the suitcase and the backpack wait on the ground */
  function firstRound() {
    const s = pcs.get('S')!
    const b = pcs.get('B')!
    s.here = b.here = true
    toGround(s, 44, 572)
    toGround(b, 236, 600)
  }
  /** the stills' presets: ?load=n starts round n with the earlier things in the boot; ?fit=k puts the round's things
   *  as in reference arrangement k */
  function loadPreset(n: number, fit: number | null) {
    reset(ord, n)
    const ids = roundIds(n, ord)
    for (const id of ids) pcs.get(id)!.here = true
    const placed = fit ? preset(n, fit - 1, ord, n) : preset(n, 0, ord, n - 1)
    for (const c of placed) toBoot(pcs.get(c.id)!, c)
    const left = ids.filter((id) => !pcs.get(id)!.inBoot)
    if (n === 1) firstRound()
    else
      left.forEach((id, i) => {
        const pc = pcs.get(id)!
        toGround(pc, ARRIVE_AT.x - (pc.w * CELL) / 2 + (i - (left.length - 1) / 2) * 120, ARRIVE_AT.y - (pc.h * CELL) / 2)
      })
    sinkShown = sinkTarget()
  }

  // ---------------------------------------------------------------- sprites
  let art: Record<Id, PieceArt>
  let hen: ReturnType<typeof bakePieces>['hen']
  let car: Spr
  let under: Spr
  let outer: Spr
  let puff: Spr
  function bake() {
    const S = L.dpr * L.k
    const b = bakePieces(S, words)
    art = b.art
    hen = b.hen
    car = bakeCar(S)
    under = bakeLidUnder(S)
    outer = bakeLidOuter(S)
    puff = bakePuff(S)
  }
  function setT(g: CanvasRenderingContext2D) {
    const s = L.dpr * L.k
    g.setTransform(s, 0, 0, s, L.ox * s, L.oy * s)
  }
  function drawBase() {
    const g = base.g
    setT(g)
    drawYard(g, -L.ox, L.RW - L.ox, -L.oy, L.RH - L.oy)
  }
  function resize() {
    L = layoutFor(innerWidth, innerHeight)
    for (const c of [base.c, live.c]) {
      c.width = Math.round(L.W * L.dpr)
      c.height = Math.round(L.H * L.dpr)
      c.style.width = `${L.W}px`
      c.style.height = `${L.H}px`
    }
    bake()
    drawBase()
    draw()
  }

  // ---------------------------------------------------------------- where things are drawn
  /** a piece's resting top left, scene px */
  const restAt = (pc: Pc): [number, number] => (pc.inBoot ? [GX + pc.cell.x * CELL, GY + dy() + pc.cell.y * CELL] : [pc.px, pc.py])
  function shownAt(pc: Pc): [number, number] {
    const [tx, ty] = restAt(pc)
    const a = pc.anim
    if (!a) return [tx, ty]
    const u = clamp((now - a.t0) / (a.dur * 1000), 0, 1)
    if (a.kind === 'shake') return [tx + Math.sin(u * Math.PI * 6) * 5 * (1 - u), ty]
    const e = a.kind === 'drop' ? easeIn(u) : easeOut(u)
    return [a.fx + (tx - a.fx) * e, a.fy + (ty - a.fy) * e]
  }
  const sprOf = (pc: Pc) => (pc.w > pc.h && art[pc.id].lie ? art[pc.id].lie! : art[pc.id].up)
  const liftOf = (pc: Pc) => (pc.w > pc.h && art[pc.id].liftLie ? art[pc.id].liftLie! : art[pc.id].liftUp)
  function drawPiece(g: CanvasRenderingContext2D, pc: Pc, x: number, y: number, lifted = false) {
    if (lifted) {
      const w = pc.w * CELL
      const h = pc.h * CELL
      const sh = liftOf(pc)
      g.drawImage(sh.c, x - sh.ox + 6, y - sh.oy + 12, sh.w, sh.h)
      g.save()
      g.translate(x + w / 2, y + h / 2)
      g.scale(1.04, 1.04)
      put(g, sprOf(pc), -w / 2, -h / 2)
      g.restore()
    } else put(g, sprOf(pc), x, y)
    if (pc.id === 'C') {
      // the hen looks toward a thing carried within 60 px of her head
      let face: 'l' | 'r' = 'l'
      if (held && held.pc !== pc) {
        const hx = held.x + (held.pc.w * CELL) / 2
        const hy = held.y + (held.pc.h * CELL) / 2
        const d = Math.hypot(hx - (x + 25), hy - (y + 12)) - Math.max(held.pc.w, held.pc.h) * CELL * 0.35
        if (d < 60 && hx > x + 25) face = 'r'
      }
      const s = hen.head[(face + (now < blinkUntil ? 'b' : '')) as 'l' | 'r' | 'lb' | 'rb']
      if (lifted) {
        g.save()
        g.translate(x + 25, y + 50)
        g.scale(1.04, 1.04)
        put(g, s, -25, -50)
        g.restore()
      } else put(g, s, x, y)
    }
  }
  function drawOutline(g: CanvasRenderingContext2D) {
    if (!held) return
    const o = outline()
    if (!o) return
    const x = GX + o.cell.x * CELL
    const y = GY + dy() + o.cell.y * CELL
    const w = o.cell.w * CELL
    const h = o.cell.h * CELL
    const ok = o.why === null
    g.save()
    rr(g, x + 1.5, y + 1.5, w - 3, h - 3, 6)
    g.fillStyle = ok ? 'rgba(255,255,255,0.10)' : 'rgba(214,52,40,0.18)'
    g.fill()
    g.lineWidth = 2.5
    g.strokeStyle = ok ? 'rgba(255,255,255,0.92)' : '#E5483E'
    g.setLineDash(ok ? [] : [7, 4])
    g.stroke()
    g.restore()
  }
  /** the red outline's word, beside (under) the outline, over everything else */
  function drawOutlineWord(g: CanvasRenderingContext2D) {
    const o = held ? outline() : null
    if (!o || o.why === null || o.why === 0) return
    drawFlag(g, wordOf(o.why), GX + (o.cell.x + o.cell.w / 2) * CELL, GY + dy() + (o.cell.y + o.cell.h) * CELL)
  }
  const wordOf = (w: Why) => (w === 1 ? flags.r1 : w === 2 ? flags.r2 : w === 3 ? flags.r3 : flags.r4)
  /** the rule's word: a dark red tag with white text, 14 px, kept on screen */
  function drawFlag(g: CanvasRenderingContext2D, text: string, cx: number, top: number) {
    g.save()
    g.font = `700 14px "PingFang SC","Hiragino Sans GB","Noto Sans SC","Helvetica Neue",Arial,sans-serif`
    const tw = g.measureText(text).width
    const w = tw + 20
    const h = 26
    const x = clamp(cx - w / 2, 10 - L.ox, L.RW - L.ox - 10 - w)
    const y = Math.min(top + 6, 470)
    g.fillStyle = 'rgba(0,0,0,0.3)'
    rr(g, x + 1, y + 2, w, h, 13)
    g.fill()
    g.fillStyle = '#9E1C15'
    rr(g, x, y, w, h, 13)
    g.fill()
    g.fillStyle = '#FFFFFF'
    g.textBaseline = 'middle'
    g.textAlign = 'left'
    g.fillText(text, x + 10, y + h / 2 + 0.5)
    g.restore()
  }
  /** the slam's dust: puffs from under both wheels, drifting out and fading over 0.7 s */
  function drawDust(g: CanvasRenderingContext2D) {
    if (contactAt < 0 || REDUCED) return
    const t = (now - contactAt) / 1000
    if (t < 0 || t > 0.9) return
    const u = t / 0.9
    const e = easeOut(Math.min(1, t / 0.5))
    // pushed out from under each tyre, both ways, rising a little and spreading; the outer ones go furthest
    for (const cx of [80, 310])
      for (let i = 0; i < 6; i++) {
        const dir = i % 2 ? 1 : -1
        const k = Math.floor(i / 2)
        const x = cx + dir * (18 + (30 + k * 26) * e)
        const y = 492 - (6 + k * 7) * e
        const r = 9 + (16 + k * 6) * e
        g.globalAlpha = Math.max(0, 1 - u) ** 1.4 * (0.95 - k * 0.15)
        g.drawImage(puff.c, x - r, y - r, r * 2, r * 2)
      }
    // and a low sheet from under the bumper
    for (let i = 0; i < 4; i++) {
      const x = 130 + i * 44
      const r = 12 + 18 * e
      g.globalAlpha = Math.max(0, 1 - u) ** 1.6 * 0.6
      g.drawImage(puff.c, x - r, 494 - 6 * e - r * 0.6, r * 2, r * 1.2)
    }
    g.globalAlpha = 1
  }
  /** the lid's angle from shut at this moment */
  function lidAngle(): number {
    const t = (now - lidT0) / 1000
    switch (lid) {
      case 'open':
        return LID_OPEN
      case 'closing': {
        const u = clamp((t - SILENCE_S) / CLOSE_S, 0, 1)
        return LID_OPEN * (1 - easeIn(u))
      }
      case 'shut':
      case 'done':
        return 0
      case 'rising': {
        const u = clamp(t / RISE_S, 0, 1)
        return LID_OPEN * ease(u)
      }
      case 'half': {
        const u = clamp(t / HALF_S, 0, 1)
        return LID_OPEN * (1 - 0.42 * Math.sin(u * Math.PI))
      }
    }
  }

  function draw() {
    const g = live.g
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, live.c.width, live.c.height)
    setT(g)
    const d = dy()
    putCar(g, car, d)
    // the boot's contents, lowest first, so each throws its contact shadow on the one below
    const inB = [...pcs.values()].filter((p) => p.inBoot && p !== held?.pc).sort((a, b) => b.cell.y + b.cell.h - (a.cell.y + a.cell.h))
    for (const pc of inB) {
      const [x, y] = shownAt(pc)
      drawPiece(g, pc, x, y)
    }
    const a = lidAngle()
    if (a !== LID_OPEN && !REDUCED) {
      // a faint trail behind the falling lid
      if (lid === 'closing') {
        const t = (now - lidT0) / 1000
        const u0 = clamp((t - SILENCE_S - 0.03) / CLOSE_S, 0, 1)
        if (u0 > 0 && u0 < 1) {
          g.globalAlpha = 0.35
          drawLid(g, under, outer, LID_OPEN * (1 - easeIn(u0)), d)
          g.globalAlpha = 1
        }
      }
    }
    drawLid(g, under, outer, a, d)
    if (a === LID_OPEN) {
      drawStruts(g, d)
      // ready to shut: a hand-width of light on the lid's edge, where you would pull it down
      if (shutReady) {
        const hl = g.createRadialGradient(195, 98 + d, 4, 195, 98 + d, 52)
        hl.addColorStop(0, 'rgba(255,236,170,0.95)')
        hl.addColorStop(0.55, 'rgba(255,236,170,0.5)')
        hl.addColorStop(1, 'rgba(255,236,170,0)')
        g.fillStyle = hl
        g.save()
        g.translate(0, 98 + d)
        g.scale(1, 0.14)
        g.beginPath()
        g.arc(195, 0, 52, 0, Math.PI * 2)
        g.restore()
        g.fill()
      }
    }
    drawDust(g)
    for (const id of groundZ) {
      const pc = pcs.get(id)!
      if (!pc.here || pc === held?.pc) continue
      const [x, y] = shownAt(pc)
      drawPiece(g, pc, x, y)
    }
    drawOutline(g)
    if (held) drawPiece(g, held.pc, held.x, held.y, true)
    drawOutlineWord(g)
    if (flag && now < flag.until) drawFlag(g, flag.text, flag.x, flag.y)
  }

  // ---------------------------------------------------------------- the loop: only while something moves
  const animating = () =>
    [...pcs.values()].some((p) => p.anim && now - p.anim.t0 < p.anim.dur * 1000 + 20) ||
    (sinkT0 >= 0 && now - sinkT0 < 200) ||
    (contactAt >= 0 && now - contactAt < 900) ||
    lid === 'closing' || lid === 'shut' || lid === 'rising' || lid === 'half' ||
    (flag !== null && now < flag.until + 30) ||
    now < blinkUntil + 30
  const busy = () => !!held || animating()
  /** run `f` once nothing moves and the browser is idle (the card's picture and the card itself are drawn then) */
  function whenIdle(f: () => void) {
    const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: object) => number }).requestIdleCallback
    const poll = () => {
      if (disposed) return
      if (busy()) return void window.setTimeout(poll, 120)
      const go = () => (busy() ? window.setTimeout(poll, 120) : f())
      if (ric) ric(go, { timeout: 800 })
      else window.setTimeout(go, 60)
    }
    poll()
  }
  const bootSig = () => JSON.stringify(boot())
  const tick = () => {
    raf = 0
    now = performance.now()
    const t0 = performance.now()
    step()
    sinkShown = sinkNow()
    draw()
    frameMs.push(performance.now() - t0)
    if (frameMs.length > 600) frameMs.shift()
    if (busy() && !freeze) raf = requestAnimationFrame(tick)
  }
  const wake = () => {
    if (!raf && !freeze) raf = requestAnimationFrame(tick)
  }

  function step() {
    for (const pc of pcs.values()) if (pc.anim && now - pc.anim.t0 >= pc.anim.dur * 1000) {
      const k = pc.anim.kind
      pc.anim = null
      if (k === 'drop') {
        sound.drop(THUD[pc.id])
        sinkFrom = sinkShown
        sinkT0 = now
      }
    }
    if (flag && now >= flag.until) flag = null
    const t = (now - lidT0) / 1000
    if (lid === 'closing' && t >= SILENCE_S + CLOSE_S) contact()
    if (lid === 'shut' && t >= PAUSE_S) {
      if (round >= 7) {
        lid = 'done'
      } else {
        lid = 'rising'
        lidT0 = now
        nextRound()
      }
    }
    if (lid === 'rising' && t >= RISE_S) lid = 'open'
    if (lid === 'half' && t >= HALF_S) lid = 'open'
    checkReady()
  }
  function checkReady() {
    const on = lid === 'open' && !held && roundPcs().every((p) => p.inBoot && !p.anim)
    if (on !== shutReady) {
      shutReady = on
      hooks.onShutReady?.(on)
      wake()
      // the card's picture (the full boot, lid up) is taken while idle once the boot is ready, not in the slam's
      // first frame: copying both layers at device resolution cost one 80 ms frame there under a 4x throttle
      readySnap = null
      if (on && !SHOT) whenIdle(() => {
        if (!shutReady || lid !== 'open' || held) return
        readySnap = crop()
        readySig = bootSig()
      })
    }
  }

  // ---------------------------------------------------------------- rounds
  const MUM: Record<Id, string> = { S: '', B: '', E: 'pack_m2', O: 'pack_m3', R: 'pack_m4', G: 'pack_m5', J: 'pack_m6', C: 'pack_m7' }
  function shut() {
    if (lid !== 'open' || held) return
    now = performance.now()
    if (!roundPcs().every((p) => p.inBoot)) {
      // things still on the ground: the lid comes halfway down and goes back
      lid = 'half'
      lidT0 = now
      sound.bump()
      flag = { text: flags.lid, x: 195, y: 186 + dy(), until: now + FLAG_MS }
      wake()
      return
    }
    // the card's picture: the full boot, lid still up, just before the slam (taken while idle; crop() only if the
    // pill was tapped before that, or the boot changed since)
    lastSnap = readySnap && readySig === bootSig() ? readySnap : crop()
    readySnap = null
    lid = 'closing'
    lidT0 = now
    shutReady = false
    hooks.onShutReady?.(false)
    sound.slam(SILENCE_S + CLOSE_S)
    clearTimeout(hintTimer)
    wake()
  }
  function contact() {
    lid = 'shut'
    lidT0 = now
    contactAt = now
    hooks.onSlam?.(round, movesRound, Math.round(now - roundAt))
    const next = ord[round - 1] as Id | undefined
    if (round >= 7) {
      hooks.line?.('pack_m8', 'mum')
      hooks.onDone?.(moves, Math.round(now - startAt), hints, replay)
      if (!SHOT) window.setTimeout(() => hooks.line?.('pack_d9', 'dad'), 2500)
    } else if (next) hooks.line?.(MUM[next], 'mum')
  }
  function nextRound() {
    round++
    movesRound = 0
    takeOuts = 0
    hintedThisRound = false
    loadedThisRound = new Set()
    roundAt = now
    const id = ord[round - 2]
    const pc = pcs.get(id)!
    pc.here = true
    toGround(pc, ARRIVE_AT.x - (pc.w * CELL) / 2, ARRIVE_AT.y - (pc.h * CELL) / 2)
    if (!REDUCED) pc.anim = { fx: -L.ox - pc.w * CELL - 10, fy: pc.py, t0: now + RISE_S * 400, dur: ARRIVE_S, kind: 'arrive' }
    hooks.onRound?.(round, id)
    hooks.onCount?.(count(), moves)
    armHint()
  }
  const count = () => [...pcs.values()].filter((p) => p.inBoot).length
  function armHint() {
    clearTimeout(hintTimer)
    if (SHOT || round < 5 || hintedThisRound) return
    hintTimer = window.setTimeout(() => {
      if (lid !== 'open' || round < 5 || hintedThisRound) return
      if (roundPcs().every((p) => p.inBoot)) return
      hintedThisRound = true
      hints++
      const n = hintFor(boot())
      hooks.line?.(`pack_h${n}`, 'dad')
      hooks.onHint?.(n, round)
    }, HINT_MS)
  }
  function again() {
    now = performance.now()
    replay = true
    // ?seed= fixes the order (the stills); otherwise the clock does
    reset(order(Q.get('seed') !== null ? SEED : Date.now() % 1e9))
    firstRound()
    sinkShown = 0
    contactAt = -1
    lid = 'rising'
    lidT0 = now
    hooks.onCount?.(0, 0)
    hooks.onRound?.(1, null)
    hooks.line?.('pack_replay', 'mum')
    for (const id of ['S', 'B'] as Id[]) {
      const pc = pcs.get(id)!
      if (!REDUCED) pc.anim = { fx: pc.px - 420, fy: pc.py, t0: now + 150, dur: ARRIVE_S, kind: 'arrive' }
    }
    wake()
  }

  // ---------------------------------------------------------------- the held piece's outline
  let cache: { key: string; v: { cell: Placed; why: Why | null } | null } = { key: '', v: null }
  function outline(): { cell: Placed; why: Why | null } | null {
    if (!held || lid !== 'open') return null
    const pc = held.pc
    const c = cellAt(held.x, held.y, pc.w, pc.h, GY + dy())
    const key = c ? `${pc.id}${pc.w}${c.x},${c.y}` : 'none'
    if (key === cache.key) return cache.v
    let v: { cell: Placed; why: Why | null } | null = null
    if (c) {
      const others = boot()
      const want: Placed = { id: pc.id, x: c.x, y: c.y, w: pc.w, h: pc.h }
      const at = drop(others, want)
      if (!at) v = { cell: { ...want, y: clamp(want.y, 0, GH - pc.h) }, why: 0 }
      else v = { cell: at, why: why([...others, at], at) }
    }
    cache = { key, v }
    return v
  }

  // ---------------------------------------------------------------- input
  const toScene = (e: PointerEvent) => [e.clientX / L.k - L.ox, e.clientY / L.k - L.oy] as const
  const toScreen = (x: number, y: number) => [(x + L.ox) * L.k, (y + L.oy) * L.k] as const
  function pieceAt(x: number, y: number): Pc | null {
    const pad = 6
    const hitR = (pc: Pc) => {
      const [px, py] = shownAt(pc)
      return x >= px - pad && x <= px + pc.w * CELL + pad && y >= py - pad && y <= py + pc.h * CELL + pad
    }
    for (let i = groundZ.length - 1; i >= 0; i--) {
      const pc = pcs.get(groundZ[i])!
      if (pc.here && hitR(pc)) return pc
    }
    if (lid !== 'open') return null
    for (const pc of pcs.values()) if (pc.inBoot && hitR(pc)) return pc
    return null
  }
  const onLid = (x: number, y: number) => {
    const d = dy()
    if (lid === 'open') return y >= 92 + d && y <= HINGE_Y + 6 + d && x >= 60 && x <= 330
    return false
  }
  const onDown = (e: PointerEvent) => {
    if (e.button > 0 || down) return
    now = performance.now()
    if (first) {
      first = false
      hooks.onFirst?.()
    }
    sound.unlock()
    live.c.setPointerCapture?.(e.pointerId)
    const [x, y] = toScene(e)
    const pc = pieceAt(x, y)
    down = { x, y, t: now, pc: pc && !pc.anim ? pc : null, lid: !pc && onLid(x, y), moved: 0 }
  }
  function pickUp(pc: Pc, x: number, y: number) {
    const [px, py] = shownAt(pc)
    held = { pc, offX: x - px, offY: y - py, x: px, y: py, from: { inBoot: pc.inBoot, cell: { ...pc.cell }, px: pc.px, py: pc.py } }
    if (pc.inBoot) {
      pc.inBoot = false
      takeOuts++
      if (takeOuts === 5) hooks.line?.('pack_l14', '')
      sinkFrom = sinkShown
      sinkT0 = now
      hooks.onCount?.(count(), moves)
    }
    cache = { key: '', v: null }
    sound.pick()
    flag = null
    wake()
  }
  const onMove = (e: PointerEvent) => {
    if (!down) return
    now = performance.now()
    const [x, y] = toScene(e)
    down.moved = Math.max(down.moved, Math.hypot(x - down.x, y - down.y))
    if (down.lid) {
      if (y - down.y >= 60) {
        down.lid = false
        shut()
      }
      return
    }
    if (!held && down.pc && down.moved > 8 && (lid === 'open' || !down.pc.inBoot)) pickUp(down.pc, down.x, down.y)
    if (held) {
      held.x = x - held.offX
      held.y = y - held.offY
      wake()
    }
  }
  const onUp = (e: PointerEvent) => {
    if (!down) return
    now = performance.now()
    const d = down
    down = null
    const [x, y] = toScene(e)
    if (!held) {
      if (isTap(now - d.t, d.moved)) tap(d, x, y)
      return
    }
    release()
  }
  function release() {
    const h = held!
    held = null
    const pc = h.pc
    const o = (() => {
      held = h
      const v = outline()
      held = null
      return v
    })()
    if (o && o.why === null) {
      // in: a short drop to the settled place, then the thunk
      const fresh = !h.from.inBoot || h.from.cell.x !== o.cell.x || h.from.cell.y !== o.cell.y || h.from.cell.w !== o.cell.w
      toBoot(pc, o.cell)
      pc.anim = REDUCED ? null : { fx: h.x, fy: h.y, t0: now, dur: DROP_S, kind: 'drop' }
      if (REDUCED) {
        sound.drop(THUD[pc.id])
        sinkFrom = sinkShown
        sinkT0 = now
      }
      if (fresh) {
        moves++
        movesRound++
        armHint()
      }
      if (!loadedThisRound.has(pc.id)) {
        loadedThisRound.add(pc.id)
        hooks.onLoad?.(IDS.indexOf(pc.id), round)
      }
      hooks.onCount?.(count(), moves)
    } else if (o || h.y + (pc.h * CELL) / 2 < GROUND_Y) {
      // a red outline, or let go in the air: back where it came from
      if (o) {
        sound.refuse()
        hooks.onRefuse?.(o.why!, round)
        if (o.why! > 0) flag = { text: wordOf(o.why!), x: GX + (o.cell.x + o.cell.w / 2) * CELL, y: GY + dy() + (o.cell.y + o.cell.h) * CELL, until: now + FLAG_MS }
      }
      if (h.from.inBoot) {
        toBoot(pc, h.from.cell)
        sinkFrom = sinkShown
        sinkT0 = now
      } else {
        pc.px = h.from.px
        pc.py = h.from.py
        pc.inBoot = false
        groundZ = [...groundZ.filter((i) => i !== pc.id), pc.id]
      }
      pc.anim = REDUCED ? null : { fx: h.x, fy: h.y, t0: now, dur: BACK_S, kind: 'back' }
      hooks.onCount?.(count(), moves)
    } else {
      // on the ground: it stays where it is put
      toGround(pc, h.x, h.y)
      hooks.onCount?.(count(), moves)
    }
    cache = { key: '', v: null }
    wake()
  }
  function tap(d: { x: number; y: number; pc: Pc | null; lid: boolean }, x: number, y: number) {
    if (d.lid) {
      shut()
      return
    }
    const pc = d.pc
    if (!pc) return
    if (TURNS.has(pc.id)) {
      if (!pc.inBoot) {
        // on the ground it always turns, about its centre
        const cx = pc.px + (pc.w * CELL) / 2
        const cy = pc.py + (pc.h * CELL) / 2
        ;[pc.w, pc.h] = [pc.h, pc.w]
        pc.cell = { ...pc.cell, w: pc.w, h: pc.h }
        toGround(pc, cx - (pc.w * CELL) / 2, cy - (pc.h * CELL) / 2)
        sound.turn()
      } else if (lid === 'open') {
        const others = boot().filter((c) => c.id !== pc.id)
        const t = turn(others, pc.cell)
        if (!t) {
          pc.anim = { fx: 0, fy: 0, t0: now, dur: SHAKE_S, kind: 'shake' }
          sound.refuse()
        } else {
          const [fx, fy] = shownAt(pc)
          toBoot(pc, t)
          pc.anim = REDUCED ? null : { fx, fy, t0: now, dur: DROP_S, kind: 'back' }
          sound.turn()
          moves++
          movesRound++
          armHint()
          hooks.onTurn?.()
          hooks.onCount?.(count(), moves)
        }
      }
      wake()
      return
    }
    if (pc.id === 'O') {
      flag = { text: flags.r2, x: shownAt(pc)[0] + 25, y: shownAt(pc)[1] + pc.h * CELL, until: now + FLAG_MS }
      hooks.onRefuse?.(2, round)
      sound.refuse()
      wake()
      return
    }
    if (pc.id === 'E') hooks.onTap?.('eggs')
    if (pc.id === 'G') hooks.onTap?.('oranges')
    if (pc.id === 'J') hooks.onTap?.('jar')
    if (pc.id === 'C') {
      hooks.onTap?.('hen')
      sound.cluck()
      blinkUntil = now + 160
      wake()
    }
    void x
    void y
  }
  live.c.addEventListener('pointerdown', onDown)
  live.c.addEventListener('pointermove', onMove)
  live.c.addEventListener('pointerup', onUp)
  live.c.addEventListener('pointercancel', onUp)
  const onResize = () => resize()
  addEventListener('resize', onResize)

  // the hen blinks every 3 to 5 s (one frame shut, one frame open: no running loop)
  function armBlink() {
    blinkTimer = window.setTimeout(() => {
      const c = pcs.get('C')
      if (c?.here && !document.hidden) {
        now = performance.now()
        blinkUntil = now + 140
        wake()
      }
      armBlink()
    }, 3000 + Math.random() * 2000)
  }

  // ---------------------------------------------------------------- stills
  function runShot() {
    const load = qint('load', 1, 7)
    const fit = qint('fit', 1, 3)
    switch (SHOT) {
      case 'box': {
        loadPreset(4, null)
        // the egg box comes back out beside the rice sack (the 4x crop's subjects)
        const e = pcs.get('E')!
        toGround(e, 40, 600)
        toGround(pcs.get('R')!, 196, 600)
        sinkShown = sinkTarget()
        break
      }
      case 'r5':
        loadPreset(5, null)
        break
      case 'red': {
        // round 5: the eggs on the floor; the mandarins held over them
        reset(ord, 5)
        for (const id of roundIds(5)) pcs.get(id)!.here = true
        toBoot(pcs.get('S')!, { id: 'S', x: 0, y: 1, w: 2, h: 3 })
        toBoot(pcs.get('E')!, { id: 'E', x: 2, y: 3, w: 2, h: 1 })
        toBoot(pcs.get('B')!, { id: 'B', x: 4, y: 2, w: 2, h: 2 })
        toBoot(pcs.get('O')!, { id: 'O', x: 5, y: 0, w: 1, h: 2 })
        toGround(pcs.get('R')!, 40, 640)
        sinkShown = sinkTarget()
        const g = pcs.get('G')!
        held = { pc: g, offX: 50, offY: 50, x: GX + 2 * CELL + 14, y: GY + sinkShown - 26, from: { inBoot: false, cell: { ...g.cell }, px: 195, py: 600 } }
        break
      }
      case 'full':
      case 'words':
      case 'card':
      case 'og':
        loadPreset(load ?? 7, fit ?? 1)
        break
      case 'shut':
      case 'slam': {
        loadPreset(7, fit ?? 1)
        // the shut at a fixed moment, then the clock moved to `t` ms after it (shut: 300 ms after contact)
        const t0 = now
        lastSnap = crop()
        lid = 'closing'
        lidT0 = t0
        const t = Number(Q.get('t') ?? (SILENCE_S + CLOSE_S) * 1000 + 300)
        now = t0 + t
        if (t >= (SILENCE_S + CLOSE_S) * 1000) {
          const c = t0 + (SILENCE_S + CLOSE_S) * 1000
          const keep = now
          now = c
          contact()
          now = keep
          contactAt = c
          lidT0 = c
        }
        break
      }
      case 'keepout': {
        loadPreset(3, null)
        // the suitcase in, three things on the ground, one let go at the bottom right corner
        for (const id of ['B', 'E'] as Id[]) {
          const pc = pcs.get(id)!
          pc.inBoot = false
        }
        toGround(pcs.get('B')!, 30, 560)
        toGround(pcs.get('E')!, 150, 560)
        toGround(pcs.get('O')!, 400, 900)
        sinkShown = sinkTarget()
        break
      }
      default:
        if (load) loadPreset(load, fit)
        else {
          reset(ord)
          firstRound()
        }
    }
    drawBase()
    draw()
  }

  /** a square round the boot, from both layers (the card's picture). The card shows a wide window centred on 0.36 of
   *  the height (cards.ts packDoc focus), so the boot's middle sits there and the boot fills the window. */
  function crop(): HTMLCanvasElement {
    const size = 384
    const cx = 195
    const cy = GY + (GH * CELL) / 2 + dy() + size * (0.5 - 0.36)
    const s = L.dpr * L.k
    const c = document.createElement('canvas')
    c.width = c.height = Math.round(size * s)
    const g = c.getContext('2d')!
    const sx = (cx - size / 2 + L.ox) * s
    const sy = (cy - size / 2 + L.oy) * s
    for (const l of [base, live]) g.drawImage(l.c, sx, sy, size * s, size * s, 0, 0, c.width, c.height)
    return c
  }

  resize()
  if (SHOT) runShot()
  else {
    // ?load=n (&fit=k) starts at round n, as in the stills (for testing and the perf script)
    const load = qint('load', 1, 7)
    if (load) loadPreset(load, qint('fit', 1, 3))
    else {
      reset([...FIRST_ORDER])
      firstRound()
    }
    draw()
    armBlink()
  }
  // hooks for the perf script and the stills (no user data)
  ;(window as unknown as { __pack: unknown }).__pack = {
    frameMs,
    state: () => ({
      round, moves, lid, hints, sink: dy(), order: ord, boot: boot(),
      ground: groundZ.filter((id) => pcs.get(id)!.here).map((id) => { const p = pcs.get(id)!; return { id, x: p.px, y: p.py, w: p.w * CELL, h: p.h * CELL } }),
      busy: busy(),
    }),
  }
  hooks.onCount?.(count(), moves)
  checkReady()
  draw()
  hooks.onReady()

  const pcAt = (id: Id): readonly [number, number] | null => {
    const pc = pcs.get(id)
    if (!pc || !pc.here) return null
    const [x, y] = shownAt(pc)
    return toScreen(clamp(x + (pc.w * CELL) / 2, 12, 378), clamp(y - 6, 20, 760))
  }
  return {
    snapshot: () => lastSnap ?? crop(),
    shut,
    again,
    eggsAt: () => pcAt('E'),
    orangesAt: () => pcAt('G'),
    pillAt: () => toScreen(195, 150 + dy()),
    whenIdle,
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      clearTimeout(hintTimer)
      clearTimeout(blinkTimer)
      removeEventListener('resize', onResize)
      live.c.removeEventListener('pointerdown', onDown)
      live.c.removeEventListener('pointermove', onMove)
      live.c.removeEventListener('pointerup', onUp)
      live.c.removeEventListener('pointercancel', onUp)
      host.replaceChildren()
    },
  }
}
