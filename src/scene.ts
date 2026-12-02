// It'll Fit: the yard and the car (spec section 4). The yard (sky, a pale brick wall, a bare branch, packed earth with
// scraps of red firecracker paper) and the tyres are drawn once per resize into the base layer and never move. The car's
// body, with the boot's felt inside, the grid, the bumper, the blank plate and the lamps, is one sprite that sinks 2 px
// per thing in the boot. The tailgate is two sprites (its felt underside when open, its outside when shut) stretched
// about the hinge as it swings. No badge, no lettering, no model's lamp shape; nobody is drawn.
import { CELL, GX, GY, H, W, rng } from './model'
import { type G, type Spr, rr, speckle, sprite } from './art'

export const SKY = '#DAD7CE'
export const EARTH = '#A39C8E'
/** the ground starts here; the staging area is 520 to 768 */
export const GROUND_Y = 470
/** the tailgate's hinge (before the car sinks) and its length closed */
export const HINGE_Y = 182
export const LID_LEN = 220
/** the open lid's free edge is 86 px above the hinge: cos of its angle from shut is -86 / 220 */
export const LID_OPEN = Math.acos(-86 / LID_LEN)
export const TYRES = [[50, 110], [280, 340]] as const
const TYRE_TOP = 446
const TYRE_BOT = 496

// ------------------------------------------------------------------------------------------------ the yard
export function drawYard(g: G, x0: number, x1: number, y0: number, y1: number) {
  const sky = g.createLinearGradient(0, y0, 0, GROUND_Y)
  sky.addColorStop(0, '#D3D0C7')
  sky.addColorStop(1, '#E2E0D9')
  g.fillStyle = sky
  g.fillRect(x0, y0, x1 - x0, GROUND_Y - y0)
  // a bare branch at the top right, soft and pale
  g.save()
  g.strokeStyle = 'rgba(95,88,80,0.32)'
  g.lineCap = 'round'
  const twig = (x: number, y: number, a: number, len: number, w: number, d: number, R: () => number) => {
    const ex = x + Math.cos(a) * len
    const ey = y + Math.sin(a) * len
    g.lineWidth = w
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo((x + ex) / 2 + (R() - 0.5) * len * 0.3, (y + ey) / 2 + (R() - 0.5) * len * 0.3, ex, ey)
    g.stroke()
    if (d > 0) {
      twig(ex, ey, a - 0.35 - R() * 0.3, len * 0.72, w * 0.62, d - 1, R)
      twig(ex, ey, a + 0.3 + R() * 0.3, len * 0.66, w * 0.6, d - 1, R)
    }
  }
  twig(Math.max(x1, 420), 34, Math.PI * 0.93, 70, 6, 4, rng(5))
  twig(Math.max(x1, 420), 120, Math.PI * 1.05, 48, 4, 3, rng(9))
  g.restore()
  // the low brick wall behind the car
  const wy = 318
  g.fillStyle = '#C8BBAA'
  g.fillRect(x0, wy, x1 - x0, GROUND_Y - wy)
  g.save()
  g.beginPath()
  g.rect(x0, wy, x1 - x0, GROUND_Y - wy)
  g.clip()
  const R = rng(3)
  for (let r = 0; wy + 8 + r * 11 < GROUND_Y; r++) {
    const y = wy + 8 + r * 11
    g.fillStyle = 'rgba(235,228,216,0.55)'
    g.fillRect(x0, y, x1 - x0, 1.4)
    for (let x = x0 - (r % 2) * 13 - 13; x < x1; x += 26) {
      g.fillRect(x, y + 1.4, 1.4, 9.6)
      g.fillStyle = `rgba(${150 + R() * 30},${110 + R() * 20},${90 + R() * 15},0.12)`
      g.fillRect(x + 1.4, y + 1.4, 24.6, 9.6)
      g.fillStyle = 'rgba(235,228,216,0.55)'
    }
  }
  g.restore()
  // the wall's coping
  g.fillStyle = '#B9AD9C'
  g.fillRect(x0, wy - 6, x1 - x0, 8)
  g.fillStyle = 'rgba(255,255,255,0.25)'
  g.fillRect(x0, wy - 6, x1 - x0, 1.5)
  // the yard: packed earth and concrete
  const ge = g.createLinearGradient(0, GROUND_Y, 0, y1)
  ge.addColorStop(0, '#9A9385')
  ge.addColorStop(0.25, EARTH)
  ge.addColorStop(1, '#ABA497')
  g.fillStyle = ge
  g.fillRect(x0, GROUND_Y, x1 - x0, y1 - GROUND_Y)
  g.save()
  g.beginPath()
  g.rect(x0, GROUND_Y, x1 - x0, y1 - GROUND_Y)
  g.clip()
  speckle(g, x0, GROUND_Y, x1 - x0, y1 - GROUND_Y, Math.round((x1 - x0) * (y1 - GROUND_Y) * 0.02), ['rgba(70,62,50,0.16)', 'rgba(255,250,240,0.16)', 'rgba(120,110,95,0.2)'], 1.6, 17)
  // a concrete slab's edge and a hairline crack, both curves
  g.strokeStyle = 'rgba(80,72,60,0.22)'
  g.lineWidth = 1.2
  g.beginPath()
  g.moveTo(x0, 560)
  g.bezierCurveTo(100, 556, 230, 566, x1, 552)
  g.stroke()
  g.strokeStyle = 'rgba(70,62,50,0.25)'
  g.lineWidth = 0.9
  g.beginPath()
  g.moveTo(18, 640)
  g.bezierCurveTo(40, 660, 30, 700, 58, 730)
  g.quadraticCurveTo(66, 745, 62, 790)
  g.stroke()
  // scraps of red firecracker paper: none in the middle of the staging area
  const P = rng(23)
  let n = 0
  // 36 across the phone's width; on a wide screen as many again per 390 px, so the yard is strewn evenly
  const span = Math.max(378, x1 - x0 - 12)
  const want = Math.round((36 * span) / 378)
  for (let i = 0; n < want && i < 400 * (want / 36); i++) {
    const x = (span > 378 ? x0 + 6 : 6) + P() * span
    const y = 476 + P() * 360
    const centre = x > 60 && x < 330 && y > 528 && y < 770
    const keep = y > 772 && x > 160
    if (centre || keep) continue
    n++
    g.save()
    g.translate(x, y)
    g.rotate(P() * Math.PI)
    const s = 2.2 + P() * 3.6
    g.fillStyle = P() < 0.15 ? '#D6A43C' : P() < 0.5 ? '#C42A24' : '#A8231F'
    g.beginPath()
    g.moveTo(-s, -s * 0.5)
    g.lineTo(s * 0.3, -s * 0.8)
    g.lineTo(s, -s * 0.1)
    g.lineTo(s * 0.6, s * 0.7)
    g.lineTo(-s * 0.5, s * 0.5)
    g.closePath()
    g.fill()
    g.restore()
  }
  g.restore()
  // under the car: its shadow on the earth, the dark underbody between the tyres
  const sh = g.createRadialGradient(195, 498, 20, 195, 498, 200)
  sh.addColorStop(0, 'rgba(30,26,20,0.55)')
  sh.addColorStop(1, 'rgba(30,26,20,0)')
  g.fillStyle = sh
  g.save()
  g.scale(1, 0.12)
  g.beginPath()
  g.arc(195, 498 / 0.12, 200, 0, Math.PI * 2)
  g.fill()
  g.restore()
  g.fillStyle = '#26262A'
  g.fillRect(36, 436, 318, 30)
  const ug = g.createLinearGradient(0, 456, 0, 496)
  ug.addColorStop(0, 'rgba(30,30,34,0.85)')
  ug.addColorStop(1, 'rgba(30,30,34,0)')
  g.fillStyle = ug
  g.fillRect(36, 456, 318, 40)
  // the tyres: dark rubber, the tread, flat where they meet the ground
  for (const [a, b] of TYRES) {
    rr(g, a, TYRE_TOP - 20, b - a, TYRE_BOT - TYRE_TOP + 20, 12)
    const tg = g.createLinearGradient(a, 0, b, 0)
    tg.addColorStop(0, '#141416')
    tg.addColorStop(0.5, '#2A2B2E')
    tg.addColorStop(1, '#141416')
    g.fillStyle = tg
    g.fill()
    g.strokeStyle = 'rgba(255,255,255,0.06)'
    g.lineWidth = 1
    for (let x = a + 7; x < b - 4; x += 7) {
      g.beginPath()
      g.moveTo(x, TYRE_TOP - 18)
      g.lineTo(x, TYRE_BOT - 3)
      g.stroke()
    }
    g.fillStyle = 'rgba(40,34,26,0.6)'
    g.fillRect(a - 3, TYRE_BOT - 2, b - a + 6, 3)
  }
}

// ------------------------------------------------------------------------------------------------ the car
/** the body sprite covers this box (scene px, before the sink) */
const CAR = { x: 14, y: 128, w: 362, h: 324 }
function bodyPath(g: G) {
  g.beginPath()
  // a hatchback's tumblehome: the sides lean in hard above the shoulders to a narrow roof
  g.moveTo(22, 400)
  g.lineTo(20, 280)
  g.quadraticCurveTo(20, 246, 28, 228)
  g.bezierCurveTo(36, 206, 56, 166, 74, 150)
  g.quadraticCurveTo(82, 142, 94, 142)
  g.lineTo(296, 142)
  g.quadraticCurveTo(308, 142, 316, 150)
  g.bezierCurveTo(334, 166, 354, 206, 362, 228)
  g.quadraticCurveTo(370, 246, 370, 280)
  g.lineTo(368, 400)
  g.closePath()
}
/** the boot's inside: dark felt, a darker back wall (the rear seats), side walls and floor in a shallow perspective,
 *  and the 6 x 4 grid, clear but subtle */
function bootInside(g: G) {
  const x0 = GX
  const y0 = GY
  const x1 = GX + W * CELL
  const y1 = GY + H * CELL
  const bx0 = x0 + 22
  const bx1 = x1 - 22
  const by0 = y0 + 16
  const by1 = y1 - 26
  g.fillStyle = '#2C2D30'
  g.fillRect(x0, y0, x1 - x0, y1 - y0)
  // ceiling, side walls, floor
  const quad = (pts: number[], c: string) => {
    g.fillStyle = c
    g.beginPath()
    g.moveTo(pts[0], pts[1])
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
    g.closePath()
    g.fill()
  }
  quad([x0, y0, x1, y0, bx1, by0, bx0, by0], '#1C1D20')
  quad([x0, y0, bx0, by0, bx0, by1, x0, y1], '#28292D')
  quad([x1, y0, bx1, by0, bx1, by1, x1, y1], '#252629')
  quad([bx0, by1, bx1, by1, x1, y1, x0, y1], '#34353A')
  // the back wall: the rear seats' backs, a seam and two headrests' shadows
  const bw = g.createLinearGradient(0, by0, 0, by1)
  bw.addColorStop(0, '#1F2023')
  bw.addColorStop(1, '#27282C')
  g.fillStyle = bw
  g.fillRect(bx0, by0, bx1 - bx0, by1 - by0)
  g.fillStyle = 'rgba(0,0,0,0.25)'
  for (const hx of [120, 270]) {
    rr(g, hx - 26, by0 + 4, 52, 22, 9)
    g.fill()
  }
  g.fillStyle = 'rgba(255,255,255,0.04)'
  g.fillRect(bx0, 300, bx1 - bx0, 1.2)
  g.fillRect(195, by0 + 30, 1.2, by1 - by0 - 30)
  // the felt's weave over all of it
  g.save()
  g.beginPath()
  g.rect(x0, y0, x1 - x0, y1 - y0)
  g.clip()
  speckle(g, x0, y0, x1 - x0, y1 - y0, 4200, ['rgba(255,255,255,0.045)', 'rgba(0,0,0,0.18)'], 1, 61)
  g.fillStyle = 'rgba(255,255,255,0.018)'
  for (let y = y0; y < y1; y += 2) g.fillRect(x0, y, x1 - x0, 0.6)
  // the grid: faint lines, a little brighter where they cross
  g.fillStyle = 'rgba(255,255,255,0.075)'
  for (let i = 1; i < W; i++) g.fillRect(x0 + i * CELL - 0.5, y0, 1, y1 - y0)
  for (let j = 1; j < H; j++) g.fillRect(x0, y0 + j * CELL - 0.5, x1 - x0, 1)
  g.fillStyle = 'rgba(255,255,255,0.2)'
  for (let i = 1; i < W; i++)
    for (let j = 1; j < H; j++) {
      g.fillRect(x0 + i * CELL - 4, y0 + j * CELL - 0.6, 8, 1.2)
      g.fillRect(x0 + i * CELL - 0.6, y0 + j * CELL - 4, 1.2, 8)
    }
  // the floor's shadow under the lip
  const lip = g.createLinearGradient(0, y1 - 12, 0, y1)
  lip.addColorStop(0, 'rgba(0,0,0,0)')
  lip.addColorStop(1, 'rgba(0,0,0,0.35)')
  g.fillStyle = lip
  g.fillRect(x0, y1 - 12, x1 - x0, 12)
  g.restore()
}
export function bakeCar(S: number): Spr {
  return sprite(S, CAR.w, CAR.h, -CAR.x, -CAR.y, (g) => {
    // the body: plain matt white, darker toward the sill and round the edges
    bodyPath(g)
    const bg = g.createLinearGradient(0, 136, 0, 400)
    bg.addColorStop(0, '#F2F1EC')
    bg.addColorStop(0.7, '#E8E7E1')
    bg.addColorStop(1, '#D8D6CE')
    g.fillStyle = bg
    g.fill()
    g.save()
    bodyPath(g)
    g.clip()
    const side = g.createLinearGradient(20, 0, 370, 0)
    side.addColorStop(0, 'rgba(90,90,80,0.2)')
    side.addColorStop(0.08, 'rgba(90,90,80,0)')
    side.addColorStop(0.92, 'rgba(90,90,80,0)')
    side.addColorStop(1, 'rgba(90,90,80,0.24)')
    g.fillStyle = side
    g.fillRect(14, 130, 362, 280)
    // the roof's rear edge (mostly behind the open lid) and the shoulder line
    g.fillStyle = 'rgba(0,0,0,0.08)'
    g.fillRect(60, 176, 270, 6)
    // dirt along the sill: soft brown, heavier low down
    speckle(g, 20, 360, 350, 40, 900, ['rgba(120,100,70,0.10)', 'rgba(140,120,90,0.08)'], 2.4, 81)
    const dirt = g.createLinearGradient(0, 370, 0, 400)
    dirt.addColorStop(0, 'rgba(130,110,80,0)')
    dirt.addColorStop(1, 'rgba(130,110,80,0.25)')
    g.fillStyle = dirt
    g.fillRect(14, 370, 362, 30)
    g.restore()
    // the opening's rubber seal, then the inside
    rr(g, GX - 3.5, GY - 3.5, W * CELL + 7, H * CELL + 7, 6)
    g.fillStyle = '#18191B'
    g.fill()
    bootInside(g)
    // the lamps: plain red rounded rectangles, a darker frame, no shape of any model's
    for (const x of [22, 347]) {
      rr(g, x, 250, 21, 100, 6)
      g.fillStyle = '#7A1612'
      g.fill()
      rr(g, x + 2, 252, 17, 96, 5)
      const lg = g.createLinearGradient(x, 0, x + 21, 0)
      lg.addColorStop(0, x < 100 ? '#C42D24' : '#A9221B')
      lg.addColorStop(1, x < 100 ? '#A9221B' : '#C42D24')
      g.fillStyle = lg
      g.fill()
      g.fillStyle = 'rgba(255,200,190,0.18)'
      rr(g, x + 4, 256, 6, 40, 3)
      g.fill()
    }
    // the bumper: grey plastic with a load lip on top
    g.beginPath()
    g.moveTo(16, 400)
    g.lineTo(374, 400)
    g.lineTo(374, 430)
    g.quadraticCurveTo(374, 446, 356, 446)
    g.lineTo(34, 446)
    g.quadraticCurveTo(16, 446, 16, 430)
    g.closePath()
    const bu = g.createLinearGradient(0, 400, 0, 446)
    bu.addColorStop(0, '#8A8D91')
    bu.addColorStop(0.18, '#6E7175')
    bu.addColorStop(1, '#55585C')
    g.fillStyle = bu
    g.fill()
    g.fillStyle = 'rgba(255,255,255,0.18)'
    g.fillRect(18, 400, 354, 1.5)
    g.fillStyle = 'rgba(0,0,0,0.18)'
    g.fillRect(18, 407, 354, 1.2)
    g.save()
    g.beginPath()
    g.rect(16, 400, 358, 46)
    g.clip()
    speckle(g, 16, 400, 358, 46, 700, ['rgba(255,255,255,0.06)', 'rgba(0,0,0,0.1)', 'rgba(120,100,70,0.18)'], 1.6, 91)
    g.restore()
    // the plate: plain blue, a thin pale border, dried mud across it, no characters
    rr(g, 145, 412, 100, 28, 3)
    g.fillStyle = '#1E4FA6'
    g.fill()
    g.strokeStyle = 'rgba(235,240,250,0.85)'
    g.lineWidth = 1.2
    rr(g, 147.5, 414.5, 95, 23, 2)
    g.stroke()
    g.save()
    rr(g, 145, 412, 100, 28, 3)
    g.clip()
    const M = rng(4)
    // dried mud: a pale grey-brown wash thrown up from below, thickest at the bottom, in streaks
    const mud = g.createLinearGradient(0, 412, 0, 440)
    mud.addColorStop(0, 'rgba(150,135,110,0.15)')
    mud.addColorStop(1, 'rgba(150,135,110,0.75)')
    g.fillStyle = mud
    g.beginPath()
    g.moveTo(145, 440)
    g.bezierCurveTo(160, 424, 178, 432, 196, 420)
    g.bezierCurveTo(212, 412, 228, 428, 246, 418)
    g.lineTo(246, 440)
    g.closePath()
    g.fill()
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(${140 + M() * 25},${125 + M() * 20},${100 + M() * 15},${0.35 + M() * 0.35})`
      g.beginPath()
      g.ellipse(146 + M() * 98, 422 + M() * 18, 1.5 + M() * 6, 1 + M() * 2.2, (M() - 0.5) * 0.4, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
    g.fillStyle = 'rgba(0,0,0,0.35)'
    g.fillRect(150, 410, 4, 2)
    g.fillRect(236, 410, 4, 2)
  })
}

// ------------------------------------------------------------------------------------------------ the tailgate
/** the open lid's felt underside, from the hinge (y 0 here) up to its free edge 86 px above */
export function bakeLidUnder(S: number): Spr {
  return sprite(S, 270, 92, -60, 88, (g) => {
    const shape = () => {
      g.beginPath()
      g.moveTo(64, 0)
      g.lineTo(326, 0)
      g.quadraticCurveTo(316, -40, 312, -78)
      g.quadraticCurveTo(311, -86, 302, -86)
      g.lineTo(88, -86)
      g.quadraticCurveTo(79, -86, 78, -78)
      g.quadraticCurveTo(74, -40, 64, 0)
      g.closePath()
    }
    shape()
    g.fillStyle = '#2C2D30'
    g.fill()
    g.save()
    shape()
    g.clip()
    speckle(g, 60, -88, 270, 90, 1600, ['rgba(255,255,255,0.05)', 'rgba(0,0,0,0.2)'], 1, 101)
    // the outer skin's white edge round the top and the sides (the lid's thickness, seen from below)
    // (clipped to the shape, so half of each stroke shows: a 1 px dark seam inside a 4.5 px white rim)
    shape()
    g.strokeStyle = '#0E0F10'
    g.lineWidth = 11
    g.stroke()
    g.strokeStyle = '#E2E1DA'
    g.lineWidth = 9
    g.stroke()
    // the rear window seen from inside: a dull grey panel in a black rubber frame
    g.fillStyle = '#121315'
    g.beginPath()
    g.moveTo(90, -78)
    g.lineTo(300, -78)
    g.lineTo(306, -34)
    g.lineTo(84, -34)
    g.closePath()
    g.fill()
    const wg = g.createLinearGradient(0, -76, 0, -36)
    wg.addColorStop(0, '#8C9197')
    wg.addColorStop(1, '#6F747A')
    g.fillStyle = wg
    g.beginPath()
    g.moveTo(94, -75)
    g.lineTo(296, -75)
    g.lineTo(301, -37)
    g.lineTo(89, -37)
    g.closePath()
    g.fill()
    // the lower trim and the pull recess
    g.fillStyle = 'rgba(0,0,0,0.35)'
    rr(g, 175, -14, 40, 7, 3)
    g.fill()
    g.fillStyle = 'rgba(255,255,255,0.05)'
    g.fillRect(70, -30, 250, 1)
    // a hint of depth toward the hinge
    const dg = g.createLinearGradient(0, -20, 0, 0)
    dg.addColorStop(0, 'rgba(0,0,0,0)')
    dg.addColorStop(1, 'rgba(0,0,0,0.35)')
    g.fillStyle = dg
    g.fillRect(60, -20, 270, 20)
    g.restore()
  })
}
/** the shut lid's outside: white panel, a dull dark rear window, a handle recess; from the hinge (y 0) down 220 */
export function bakeLidOuter(S: number): Spr {
  // the hatch reaches up over the roof's edge (to 38 px above the hinge) so it covers the opening's top corners
  const T = -38
  return sprite(S, 310, LID_LEN + 46, -40, 42, (g) => {
    // narrow at the roof, flaring with the body to full width by the opening's top: a hatch, not a van door
    const shape = () => {
      g.beginPath()
      g.moveTo(98, T)
      g.lineTo(292, T)
      g.bezierCurveTo(308, T + 2, 334, T + 30, 344, 18)
      g.lineTo(346, LID_LEN)
      g.lineTo(44, LID_LEN)
      g.lineTo(46, 18)
      g.bezierCurveTo(56, T + 30, 82, T + 2, 98, T)
      g.closePath()
    }
    shape()
    const bg = g.createLinearGradient(0, T, 0, LID_LEN)
    bg.addColorStop(0, '#F1F0EB')
    bg.addColorStop(1, '#DEDCD4')
    g.fillStyle = bg
    g.fill()
    g.save()
    shape()
    g.clip()
    // the rear window, raked: narrower at the top. Dull dark grey, no reflection.
    const win = (i: number) => {
      g.beginPath()
      g.moveTo(116 + i, -26 + i)
      g.lineTo(274 - i, -26 + i)
      g.quadraticCurveTo(284 - i, -26 + i, 290 - i, -18 + i)
      g.lineTo(326 - i, 60 - i)
      g.quadraticCurveTo(330 - i, 72 - i, 318 - i, 72 - i)
      g.lineTo(72 + i, 72 - i)
      g.quadraticCurveTo(60 + i, 72 - i, 64 + i, 60 - i)
      g.lineTo(100 + i, -18 + i)
      g.quadraticCurveTo(106 + i, -26 + i, 116 + i, -26 + i)
      g.closePath()
    }
    win(0)
    g.fillStyle = '#16171A'
    g.fill()
    const wg = g.createLinearGradient(0, -24, 0, 70)
    wg.addColorStop(0, '#50555B')
    wg.addColorStop(1, '#3A3E43')
    g.fillStyle = wg
    win(3.5)
    g.fill()
    // the roof spoiler along the top
    g.fillStyle = '#2A2B2E'
    rr(g, 104, T - 2, 182, 8, 3)
    g.fill()
    // the wiper
    g.strokeStyle = '#1A1B1E'
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(195, 68)
    g.quadraticCurveTo(160, 58, 122, 48)
    g.stroke()
    // a crease, the handle recess, the dirt low down
    g.fillStyle = 'rgba(0,0,0,0.08)'
    g.fillRect(46, 120, 300, 2)
    g.fillStyle = 'rgba(255,255,255,0.5)'
    g.fillRect(46, 122, 300, 1)
    g.fillStyle = 'rgba(0,0,0,0.3)'
    rr(g, 170, 150, 50, 8, 4)
    g.fill()
    const dirt = g.createLinearGradient(0, 180, 0, LID_LEN)
    dirt.addColorStop(0, 'rgba(130,110,80,0)')
    dirt.addColorStop(1, 'rgba(130,110,80,0.22)')
    g.fillStyle = dirt
    g.fillRect(44, 180, 302, 40)
    speckle(g, 44, 192, 302, 28, 160, ['rgba(120,100,70,0.08)'], 2, 121)
    const side = g.createLinearGradient(44, 0, 346, 0)
    side.addColorStop(0, 'rgba(90,90,80,0.16)')
    side.addColorStop(0.1, 'rgba(90,90,80,0)')
    side.addColorStop(0.9, 'rgba(90,90,80,0)')
    side.addColorStop(1, 'rgba(90,90,80,0.18)')
    g.fillStyle = side
    g.fillRect(44, T, 302, LID_LEN - T)
    g.restore()
    shape()
    g.strokeStyle = 'rgba(0,0,0,0.3)'
    g.lineWidth = 1
    g.stroke()
  })
}
/** the gas struts, from the open lid down to the body's sides: each a slightly curved 3 px line */
export function drawStruts(g: G, dy: number) {
  for (const s of [-1, 1]) {
    const ax = 195 + s * 112
    const ay = HINGE_Y - 34 + dy
    const bx = 195 + s * 160
    const by = 226 + dy
    g.lineCap = 'round'
    g.strokeStyle = '#2A2C30'
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(ax, ay)
    g.quadraticCurveTo((ax + bx) / 2 + s * 4, (ay + by) / 2 - 2, bx, by)
    g.stroke()
    g.strokeStyle = 'rgba(200,205,210,0.5)'
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(ax, ay)
    g.quadraticCurveTo((ax + bx) / 2 + s * 4, (ay + by) / 2 - 2, (ax + bx) / 2 + s * 2, (ay + by) / 2)
    g.stroke()
  }
}
/** the lid at angle a from shut (LID_OPEN fully open, 0 shut), the hinge at HINGE_Y + dy */
export function drawLid(g: G, under: Spr, outer: Spr, a: number, dy: number) {
  const c = Math.cos(a)
  const hy = HINGE_Y + dy
  if (c < 0) {
    // the underside, foreshortened: 86 px at full open
    const h = (-c * LID_LEN) / 86
    g.drawImage(under.c, 0, 0, under.c.width, under.c.height, -under.ox, hy - under.oy * h, under.w, under.h * h)
  } else if (c > 0) {
    g.drawImage(outer.c, 0, 0, outer.c.width, outer.c.height, -outer.ox, hy - outer.oy * c, outer.w, outer.h * c)
  }
}

/** a dust puff (one soft beige disc, drawn scaled) */
export function bakePuff(S: number): Spr {
  return sprite(S, 40, 40, 20, 20, (g) => {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 20)
    gr.addColorStop(0, 'rgba(222,214,198,0.95)')
    gr.addColorStop(0.55, 'rgba(214,205,188,0.55)')
    gr.addColorStop(1, 'rgba(206,197,180,0)')
    g.fillStyle = gr
    g.beginPath()
    g.arc(0, 0, 20, 0, Math.PI * 2)
    g.fill()
  })
}
export const putCar = (g: G, car: Spr, dy: number) => g.drawImage(car.c, CAR.x, CAR.y + dy, car.w, car.h)
