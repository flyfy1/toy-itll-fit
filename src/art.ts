// It'll Fit: the eight things (spec section 4, with the lead's look gate: a tray of eggs, a bottle of cooking oil, a
// rice sack with a marker label, mandarins in a net bag, a glass pickle jar, a live chicken in a woven basket). Each is
// baked once into a sprite at device resolution (S and R twice: standing and lying), with its contact shadow under it.
// Organic outlines are curves. Marker words are upright, 12 px or more, near-black on light card (contrast > 7:1).
import { CELL, type Id, rng } from './model'

export type G = CanvasRenderingContext2D
export interface Spr {
  c: HTMLCanvasElement
  /** scene px */
  w: number
  h: number
  /** the sprite's origin (scene px from its top left) */
  ox: number
  oy: number
}
const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil(w))
  c.height = Math.max(1, Math.ceil(h))
  return c
}
/** a sprite of w x h scene px whose origin sits (ox, oy) from its top left, drawn at S device px per scene px */
export function sprite(S: number, w: number, h: number, ox: number, oy: number, draw: (g: G) => void): Spr {
  const c = canvas(w * S, h * S)
  const g = c.getContext('2d')!
  g.setTransform(S, 0, 0, S, ox * S, oy * S)
  draw(g)
  return { c, w, h, ox, oy }
}
export const put = (g: G, s: Spr, x: number, y: number) => g.drawImage(s.c, x - s.ox, y - s.oy, s.w, s.h)

export function rr(g: G, x: number, y: number, w: number, h: number, r: number) {
  const q = Math.min(r, w / 2, h / 2)
  g.beginPath()
  g.moveTo(x + q, y)
  g.arcTo(x + w, y, x + w, y + h, q)
  g.arcTo(x + w, y + h, x, y + h, q)
  g.arcTo(x, y + h, x, y, q)
  g.arcTo(x, y, x + w, y, q)
  g.closePath()
}
/** small dots for grain, inside the current clip */
export function speckle(g: G, x: number, y: number, w: number, h: number, n: number, colors: string[], r: number, seed: number) {
  const R = rng(seed)
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[i % colors.length]
    const s = r * (0.5 + R())
    g.fillRect(x + R() * w, y + R() * h, s, s * (0.6 + R() * 0.8))
  }
}

/** the marker words in the visitor's language (strings.ts): Chinese in zh and ja */
export interface Words {
  eggs: string
  gently: string
  oil: string
  rice: string
  oranges: string
}
const FONT = '"PingFang SC","Hiragino Sans GB","Noto Sans SC","Microsoft YaHei","Helvetica Neue",Arial,sans-serif'
/** hand-written marker: bold, a hair of bleed, a slight wobble per glyph; always upright */
export function marker(g: G, text: string, x: number, y: number, size: number, ink = '#17120D', maxW = 999) {
  g.save()
  g.font = `800 ${size}px ${FONT}`
  g.textBaseline = 'alphabetic'
  g.textAlign = 'center'
  let s = size
  while (g.measureText(text).width > maxW && s > 12) {
    s -= 0.5
    g.font = `800 ${s}px ${FONT}`
  }
  g.fillStyle = ink
  g.strokeStyle = ink
  g.lineJoin = 'round'
  g.lineWidth = 0.7
  g.globalAlpha = 0.93
  g.strokeText(text, x, y)
  g.fillText(text, x, y)
  g.restore()
}

/** the soft dark contact shadow a piece throws on what is under it (on the felt, or on the piece below) */
function contact(g: G, x0: number, x1: number, y: number, depth = 6, a = 0.42) {
  // a soft ellipse, darkest under the middle, fading out at the ends and downward
  const cx = (x0 + x1) / 2
  const rx = (x1 - x0) / 2 + 2
  g.save()
  g.translate(cx, y)
  g.scale(rx / depth, 1)
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, depth)
  gr.addColorStop(0, `rgba(0,0,0,${a})`)
  gr.addColorStop(0.6, `rgba(0,0,0,${a * 0.45})`)
  gr.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = gr
  g.beginPath()
  g.arc(0, 0, depth, 0, Math.PI)
  g.fill()
  g.restore()
}

// ------------------------------------------------------------------------------------------------ the suitcase
function suitcase(g: G, lying: boolean) {
  const W = lying ? 150 : 100
  const H = lying ? 100 : 150
  contact(g, 6, W - 6, H - 1)
  const teal = '#1F4E5A'
  // the shell (inset for the wheels and the handle)
  const sx = lying ? 9 : 3
  const sy = lying ? 3 : 11
  const sw = lying ? W - 17 : W - 6
  const sh = lying ? H - 6 : H - 19
  // wheels first (behind the shell's lower edge)
  g.fillStyle = '#121416'
  if (lying) {
    for (const wy of [16, H - 16]) {
      rr(g, W - 12, wy - 6, 10, 12, 3)
      g.fill()
    }
  } else {
    for (const wx of [16, W - 16]) {
      g.beginPath()
      g.ellipse(wx, H - 7, 6, 5.5, 0, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#4a4f55'
      g.beginPath()
      g.arc(wx, H - 7, 1.8, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#121416'
    }
  }
  // the handle: on top standing, on the left end lying
  g.fillStyle = '#16191c'
  if (lying) {
    rr(g, 1, H / 2 - 18, 9, 36, 3)
    g.fill()
    g.fillStyle = '#2b2f34'
    rr(g, 2.5, H / 2 - 14, 4, 28, 2)
    g.fill()
  } else {
    rr(g, W / 2 - 17, 1, 34, 11, 4)
    g.fill()
    g.fillStyle = '#2b2f34'
    rr(g, W / 2 - 13, 3, 26, 4, 2)
    g.fill()
  }
  // the shell: matt, a broad soft light from the upper left
  rr(g, sx, sy, sw, sh, 11)
  const gr = g.createLinearGradient(sx, sy, sx + sw, sy + sh)
  gr.addColorStop(0, '#2A6270')
  gr.addColorStop(0.55, teal)
  gr.addColorStop(1, '#173E48')
  g.fillStyle = gr
  g.fill()
  g.save()
  rr(g, sx, sy, sw, sh, 11)
  g.clip()
  speckle(g, sx, sy, sw, sh, 220, ['rgba(255,255,255,0.05)', 'rgba(0,0,0,0.08)'], 1.2, lying ? 11 : 12)
  // ribs: raised, a light edge and a dark edge each. Standing they run up; lying they run across.
  const n = 5
  for (let i = 0; i < n; i++) {
    const u = (i + 1) / (n + 1)
    if (lying) {
      const y = sy + sh * u
      g.fillStyle = 'rgba(255,255,255,0.13)'
      g.fillRect(sx + 14, y - 2, sw - 28, 1.6)
      g.fillStyle = 'rgba(0,0,0,0.28)'
      g.fillRect(sx + 14, y + 0.2, sw - 28, 1.8)
    } else {
      const x = sx + sw * u
      g.fillStyle = 'rgba(255,255,255,0.13)'
      g.fillRect(x - 2, sy + 16, 1.6, sh - 32)
      g.fillStyle = 'rgba(0,0,0,0.28)'
      g.fillRect(x + 0.2, sy + 16, 1.8, sh - 32)
    }
  }
  // the zip seam all round, and the corner guards
  g.strokeStyle = 'rgba(0,0,0,0.45)'
  g.lineWidth = 1.6
  rr(g, sx + 5, sy + 5, sw - 10, sh - 10, 8)
  g.stroke()
  g.strokeStyle = 'rgba(255,255,255,0.08)'
  g.lineWidth = 1
  rr(g, sx + 6.5, sy + 6.5, sw - 13, sh - 13, 7)
  g.stroke()
  g.fillStyle = '#123038'
  for (const [cx, cy] of [[sx, sy], [sx + sw, sy], [sx, sy + sh], [sx + sw, sy + sh]]) {
    g.beginPath()
    g.arc(cx, cy, 13, 0, Math.PI * 2)
    g.fill()
  }
  // a top light along the upper edge (matt)
  const top = g.createLinearGradient(0, sy, 0, sy + 18)
  top.addColorStop(0, 'rgba(255,255,255,0.14)')
  top.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = top
  g.fillRect(sx, sy, sw, 18)
  g.restore()
  // a luggage tag from the handle (a little life; no text)
  if (!lying) {
    g.strokeStyle = '#6b6252'
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(W / 2 + 12, 8)
    g.quadraticCurveTo(W / 2 + 20, 14, W / 2 + 22, 22)
    g.stroke()
    g.fillStyle = '#E3D7B8'
    g.save()
    g.translate(W / 2 + 22, 22)
    g.rotate(0.12)
    rr(g, -5, 0, 10, 16, 2)
    g.fill()
    g.restore()
  }
}

// ------------------------------------------------------------------------------------------------ the backpack
function backpack(g: G) {
  const W = 100
  const H = 100
  contact(g, 6, W - 6, H - 1)
  // the body: rounded, bulging 2 px beyond its cells at the sides
  const body = () => {
    g.beginPath()
    g.moveTo(18, 12)
    g.quadraticCurveTo(50, 2, 82, 12)
    g.bezierCurveTo(96, 18, 103, 50, 101, 78)
    g.quadraticCurveTo(100, 98, 82, 98)
    g.lineTo(18, 98)
    g.quadraticCurveTo(0, 98, -1, 78)
    g.bezierCurveTo(-3, 50, 4, 18, 18, 12)
    g.closePath()
  }
  // the top grab loop
  g.strokeStyle = '#25272c'
  g.lineWidth = 3.5
  g.beginPath()
  g.moveTo(42, 9)
  g.bezierCurveTo(42, -1, 58, -1, 58, 9)
  g.stroke()
  body()
  const gr = g.createRadialGradient(38, 30, 6, 50, 55, 70)
  gr.addColorStop(0, '#4A4E57')
  gr.addColorStop(1, '#30333A')
  g.fillStyle = gr
  g.fill()
  g.save()
  body()
  g.clip()
  speckle(g, -2, 0, 104, 100, 500, ['rgba(255,255,255,0.05)', 'rgba(0,0,0,0.12)'], 1, 21)
  // padded straps at the sides, curving with the body
  for (const s of [-1, 1]) {
    const x = s < 0 ? 0 : W
    g.fillStyle = '#25272D'
    g.beginPath()
    g.moveTo(x, 20)
    g.bezierCurveTo(x - s * 16, 30, x - s * 16, 70, x - s * 4, 96)
    g.lineTo(x + s * 4, 96)
    g.lineTo(x + s * 4, 20)
    g.closePath()
    g.fill()
    // stitching on the strap
    g.strokeStyle = 'rgba(255,255,255,0.12)'
    g.setLineDash([2, 2])
    g.lineWidth = 0.8
    g.beginPath()
    g.moveTo(x - s * 2, 26)
    g.bezierCurveTo(x - s * 12, 34, x - s * 12, 68, x - s * 3, 92)
    g.stroke()
    g.setLineDash([])
  }
  // the main zip in an arch near the top
  g.strokeStyle = 'rgba(0,0,0,0.5)'
  g.lineWidth = 2
  g.beginPath()
  g.moveTo(16, 32)
  g.quadraticCurveTo(50, 12, 84, 32)
  g.stroke()
  g.strokeStyle = 'rgba(210,210,215,0.45)'
  g.lineWidth = 1
  g.setLineDash([1.2, 1.4])
  g.stroke()
  g.setLineDash([])
  // the front pocket: lighter, bulging, with its own zip and a pull
  g.beginPath()
  g.moveTo(20, 56)
  g.quadraticCurveTo(50, 46, 80, 56)
  g.bezierCurveTo(84, 70, 84, 86, 78, 92)
  g.quadraticCurveTo(50, 96, 22, 92)
  g.bezierCurveTo(16, 86, 16, 70, 20, 56)
  g.closePath()
  const pg = g.createLinearGradient(0, 48, 0, 94)
  pg.addColorStop(0, '#4C5059')
  pg.addColorStop(1, '#383B42')
  g.fillStyle = pg
  g.fill()
  g.strokeStyle = 'rgba(0,0,0,0.35)'
  g.lineWidth = 1.2
  g.stroke()
  g.strokeStyle = 'rgba(220,220,225,0.55)'
  g.lineWidth = 1
  g.setLineDash([1.2, 1.4])
  g.beginPath()
  g.moveTo(24, 61)
  g.quadraticCurveTo(50, 53, 76, 61)
  g.stroke()
  g.setLineDash([])
  // the pull
  g.fillStyle = '#9aa0a8'
  rr(g, 66, 58, 3, 9, 1.2)
  g.fill()
  g.restore()
  // a soft top light
  g.save()
  body()
  g.clip()
  const hl = g.createLinearGradient(0, 4, 0, 30)
  hl.addColorStop(0, 'rgba(255,255,255,0.10)')
  hl.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = hl
  g.fillRect(0, 0, W, 30)
  g.restore()
}

// ------------------------------------------------------------------------------------------------ cardboard
/** a corrugated cut edge: the flute showing as a wavy line in a pale band */
function flute(g: G, x0: number, x1: number, y: number) {
  g.fillStyle = '#DCC08E'
  g.fillRect(x0, y, x1 - x0, 3.2)
  g.strokeStyle = '#9C7A45'
  g.lineWidth = 0.8
  g.beginPath()
  g.moveTo(x0, y + 1.6)
  for (let x = x0; x < x1; x += 3) g.quadraticCurveTo(x + 0.75, y + 0.2, x + 1.5, y + 1.6), g.quadraticCurveTo(x + 2.25, y + 3, x + 3, y + 1.6)
  g.stroke()
  g.fillStyle = 'rgba(80,55,20,0.35)'
  g.fillRect(x0, y + 3.2, x1 - x0, 0.8)
}
function card(g: G, x: number, y: number, w: number, h: number, seed: number) {
  const gr = g.createLinearGradient(0, y, 0, y + h)
  gr.addColorStop(0, '#CDA872')
  gr.addColorStop(1, '#B8935C')
  g.fillStyle = gr
  rr(g, x, y, w, h, 2)
  g.fill()
  g.save()
  rr(g, x, y, w, h, 2)
  g.clip()
  speckle(g, x, y, w, h, Math.round(w * h * 0.05), ['rgba(90,60,25,0.16)', 'rgba(255,240,210,0.12)'], 1, seed)
  // faint flute shadows running across, as card shows them under light
  g.fillStyle = 'rgba(90,60,25,0.05)'
  for (let i = x + 2; i < x + w; i += 4) g.fillRect(i, y, 1.2, h)
  g.restore()
}
/** brown tape across a box, with its shadow and a torn end */
function tape(g: G, x: number, y0: number, y1: number, w = 11) {
  g.fillStyle = 'rgba(40,25,8,0.25)'
  g.fillRect(x + 1.2, y0, w, y1 - y0 + 1.5)
  g.fillStyle = 'rgba(160,110,50,0.92)'
  g.beginPath()
  g.moveTo(x, y0)
  g.lineTo(x + w, y0)
  g.lineTo(x + w, y1)
  for (let i = 0; i <= 4; i++) g.lineTo(x + w - (i * w) / 4, y1 + (i % 2 ? 1.6 : 0))
  g.closePath()
  g.fill()
  g.fillStyle = 'rgba(255,230,180,0.25)'
  g.fillRect(x + 1.5, y0, 2, y1 - y0)
}

// ------------------------------------------------------------------------------------------------ the eggs
function eggs(g: G, w: Words) {
  const W = 100
  const H = 50
  contact(g, 4, W - 4, H - 1)
  // the grey pulp tray standing proud of the box, its cups holding the eggs
  const top = 13
  g.fillStyle = '#9A968E'
  g.beginPath()
  g.moveTo(4, top + 2)
  for (let i = 0; i < 5; i++) g.bezierCurveTo(4 + i * 18.4 + 3, top - 4, 4 + i * 18.4 + 15.4, top - 4, 4 + (i + 1) * 18.4, top + 2)
  g.lineTo(96, top + 3)
  g.lineTo(4, top + 3)
  g.fill()
  const tones = ['#EAD9BE', '#D8B489', '#E4CBA5', '#D2AA7E', '#EBDDC6']
  for (let i = 0; i < 5; i++) {
    const cx = 13.2 + i * 18.4
    const eg = g.createRadialGradient(cx - 3, 3, 1, cx, 7, 10)
    eg.addColorStop(0, '#FBF4E8')
    eg.addColorStop(0.35, tones[i])
    eg.addColorStop(1, '#A98760')
    g.fillStyle = eg
    g.beginPath()
    g.ellipse(cx, 8.6, 7, 8.4, 0, 0, Math.PI * 2)
    g.fill()
    // the cup's grey lip in front of the egg's lower half
    g.fillStyle = '#ABA79F'
    g.beginPath()
    g.moveTo(cx - 8.6, top + 2)
    g.quadraticCurveTo(cx, top - 3.2, cx + 8.6, top + 2)
    g.lineTo(cx + 8.6, top + 3)
    g.lineTo(cx - 8.6, top + 3)
    g.fill()
  }
  // the tray's pointed cones between the cups
  g.fillStyle = '#8C887F'
  for (let i = 0; i <= 5; i++) {
    const x = 4 + i * 18.4
    g.beginPath()
    g.moveTo(x - 3, top + 3)
    g.quadraticCurveTo(x, top - 8, x + 3, top + 3)
    g.fill()
  }
  // the box front, its cut edge with the flute showing, and the tape
  card(g, 2, top, W - 4, H - 1 - top, 31)
  flute(g, 2, W - 2, top)
  tape(g, 80, top, H - 2)
  marker(g, w.eggs, 40, 33, 16, '#17120D', 70)
  marker(g, w.gently, 40, 46.5, 12, '#2A1D10', 70)
}

// ------------------------------------------------------------------------------------------------ the oil
function oil(g: G, w: Words) {
  const W = 50
  const H = 100
  contact(g, 5, W - 5, H - 1)
  // the jug's outline: shoulders, a moulded handle at the upper right, a flat base
  const body = () => {
    g.beginPath()
    g.moveTo(18, 13)
    g.lineTo(30, 13)
    g.bezierCurveTo(31, 18, 40, 20, 44, 26)
    g.bezierCurveTo(47, 32, 46, 60, 46, 92)
    g.quadraticCurveTo(46, 98, 40, 98)
    g.lineTo(10, 98)
    g.quadraticCurveTo(4, 98, 4, 92)
    g.bezierCurveTo(4, 60, 3, 32, 6, 26)
    g.bezierCurveTo(10, 20, 17, 18, 18, 13)
    g.closePath()
  }
  body()
  g.fillStyle = 'rgba(238,226,190,0.9)'
  g.fill()
  g.save()
  body()
  g.clip()
  // the oil, golden, from the level down; the air above it pale
  const level = 34
  const og = g.createLinearGradient(4, 0, 46, 0)
  og.addColorStop(0, '#E8B53B')
  og.addColorStop(0.45, '#D89F22')
  og.addColorStop(1, '#B27812')
  g.fillStyle = og
  g.beginPath()
  g.moveTo(0, level)
  g.quadraticCurveTo(25, level + 1.5, 50, level)
  g.lineTo(50, 100)
  g.lineTo(0, 100)
  g.fill()
  g.fillStyle = 'rgba(255,240,190,0.55)'
  g.fillRect(0, level - 0.5, 50, 1.2)
  // the moulded grip's hollow at the upper right
  g.fillStyle = 'rgba(70,50,20,0.35)'
  g.beginPath()
  g.ellipse(39, 32, 3.5, 7, -0.2, 0, Math.PI * 2)
  g.fill()
  // one soft highlight down the left (matt plastic)
  const hl = g.createLinearGradient(6, 0, 16, 0)
  hl.addColorStop(0, 'rgba(255,255,255,0)')
  hl.addColorStop(0.5, 'rgba(255,250,230,0.35)')
  hl.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = hl
  g.fillRect(6, 24, 10, 70)
  // the moulded ribs near the base
  g.strokeStyle = 'rgba(90,60,10,0.3)'
  g.lineWidth = 1
  for (const y of [86, 90]) {
    g.beginPath()
    g.moveTo(5, y)
    g.quadraticCurveTo(25, y + 1.5, 45, y)
    g.stroke()
  }
  g.restore()
  body()
  g.strokeStyle = 'rgba(120,85,25,0.55)'
  g.lineWidth = 1
  g.stroke()
  // the neck and the red screw cap
  g.fillStyle = 'rgba(230,215,170,0.95)'
  g.fillRect(19, 10, 10, 4)
  rr(g, 16, 2, 16, 10, 2)
  const cg = g.createLinearGradient(16, 0, 32, 0)
  cg.addColorStop(0, '#D33A2C')
  cg.addColorStop(1, '#9E1F17')
  g.fillStyle = cg
  g.fill()
  g.strokeStyle = 'rgba(0,0,0,0.25)'
  g.lineWidth = 0.8
  for (let x = 18; x < 32; x += 2.5) {
    g.beginPath()
    g.moveTo(x, 3)
    g.lineTo(x, 11)
    g.stroke()
  }
  // a hand-written label: a strip of paper taped on
  g.save()
  g.translate(25, 64)
  g.rotate(-0.04)
  g.fillStyle = 'rgba(0,0,0,0.2)'
  g.fillRect(-16, -12, 33, 26)
  g.fillStyle = '#FBF6EA'
  g.fillRect(-17, -13, 33, 26)
  g.fillStyle = 'rgba(200,190,160,0.5)'
  g.fillRect(-19, -13, 5, 6)
  g.restore()
  marker(g, w.oil, 25, 71, 16, '#17120D', 30)
}

// ------------------------------------------------------------------------------------------------ the rice sack
/** fine woven-plastic texture: two sets of threads, clipped to the current path */
function weave(g: G, x: number, y: number, w: number, h: number, seed: number) {
  g.fillStyle = 'rgba(120,110,90,0.10)'
  for (let i = y; i < y + h; i += 2) g.fillRect(x, i, w, 0.7)
  g.fillStyle = 'rgba(120,110,90,0.07)'
  for (let i = x; i < x + w; i += 2) g.fillRect(i, y, 0.7, h)
  speckle(g, x, y, w, h, Math.round(w * h * 0.03), ['rgba(255,255,255,0.35)', 'rgba(90,80,60,0.12)'], 1, seed)
}
function riceLying(g: G, w: Words) {
  const W = 150
  const H = 50
  contact(g, 6, W - 10, H - 1)
  // the sack: the bottom end rounded at the left, sagging in the middle, gathered at the neck on the right
  const sack = () => {
    // the sewn bottom's two ears at the left; the top sags in the middle; pinched into the neck at the right
    g.beginPath()
    g.moveTo(3, 5)
    g.bezierCurveTo(12, 9, 24, 9, 34, 12)
    g.bezierCurveTo(52, 17, 70, 20, 88, 17)
    g.bezierCurveTo(106, 14, 120, 9, 128, 15)
    g.quadraticCurveTo(133, 20, 137, 23)
    g.lineTo(137, 29)
    g.quadraticCurveTo(133, 32, 129, 38)
    g.bezierCurveTo(122, 47, 108, 48, 92, 48)
    g.lineTo(16, 48)
    g.quadraticCurveTo(8, 48, 2, 47)
    g.bezierCurveTo(5, 38, 7, 16, 3, 5)
    g.closePath()
  }
  sack()
  const gr = g.createLinearGradient(0, 8, 0, 48)
  gr.addColorStop(0, '#F3EFE5')
  gr.addColorStop(1, '#D6CFBF')
  g.fillStyle = gr
  g.fill()
  g.save()
  sack()
  g.clip()
  weave(g, 0, 0, W, H, 41)
  // a red and a blue stripe along its length, following the sag
  for (const [c, dy] of [['#C2352B', 0], ['#2F5DA8', 26]] as const) {
    g.strokeStyle = c
    g.lineWidth = 3.2
    g.beginPath()
    g.moveTo(0, 12 + dy)
    g.bezierCurveTo(24, 14 + dy, 50, 22 + dy * 0.85, 88, 22 + dy * 0.85)
    g.bezierCurveTo(108, 20 + dy * 0.85, 122, 15 + dy * 0.75, 140, 21 + dy * 0.45)
    g.stroke()
  }
  // wrinkles and the sag's shadow
  g.strokeStyle = 'rgba(90,80,60,0.25)'
  g.lineWidth = 1
  for (const [x0, y0, x1, y1] of [[60, 20, 74, 40], [104, 18, 112, 36], [26, 16, 22, 38]]) {
    g.beginPath()
    g.moveTo(x0, y0)
    g.quadraticCurveTo((x0 + x1) / 2 + 4, (y0 + y1) / 2, x1, y1)
    g.stroke()
  }
  const sh = g.createLinearGradient(0, 30, 0, 50)
  sh.addColorStop(0, 'rgba(60,50,30,0)')
  sh.addColorStop(1, 'rgba(60,50,30,0.22)')
  g.fillStyle = sh
  g.fillRect(0, 30, W, 20)
  // the sewn bottom: a line of stitches just inside the left end
  g.strokeStyle = 'rgba(100,90,70,0.55)'
  g.lineWidth = 1
  g.setLineDash([2, 2])
  g.beginPath()
  g.moveTo(7, 8)
  g.bezierCurveTo(10, 18, 9, 36, 6.5, 45)
  g.stroke()
  g.setLineDash([])
  g.restore()
  sack()
  g.strokeStyle = 'rgba(110,100,80,0.45)'
  g.lineWidth = 1
  g.stroke()
  // the gathered neck, tied with string, and the frilled mouth beyond it
  // the gathered mouth: a short ruffle of pleats fanning out past the tie
  g.fillStyle = '#E8E2D4'
  g.beginPath()
  g.moveTo(137, 23)
  g.bezierCurveTo(140, 19, 143, 15, 146, 14)
  g.quadraticCurveTo(148.5, 17, 146.5, 20)
  g.quadraticCurveTo(149, 23, 147, 26)
  g.quadraticCurveTo(149.5, 30, 147, 33)
  g.quadraticCurveTo(148, 37, 145, 37)
  g.bezierCurveTo(142, 35, 140, 32, 137, 29)
  g.closePath()
  g.fill()
  g.strokeStyle = 'rgba(110,100,80,0.55)'
  g.lineWidth = 0.8
  g.stroke()
  for (const ey of [17, 22, 28, 34]) {
    g.beginPath()
    g.moveTo(138, 26)
    g.quadraticCurveTo(142, (26 + ey) / 2, 146, ey)
    g.stroke()
  }
  // the string: wound twice round the neck, a loose end hanging
  g.strokeStyle = '#8A6A3E'
  g.lineWidth = 1.6
  for (const dx of [0, 2.2]) {
    g.beginPath()
    g.moveTo(134.5 + dx, 20)
    g.quadraticCurveTo(138.5 + dx, 26, 134.5 + dx, 32)
    g.stroke()
  }
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(137, 31)
  g.bezierCurveTo(139, 38, 134, 42, 129, 45)
  g.stroke()
  marker(g, w.rice, 66, 38, 17, '#17120D', 60)
}
function riceStanding(g: G, w: Words) {
  const W = 50
  const H = 150
  contact(g, 3, W - 3, H - 1)
  // standing it slumps: wider at the foot, a belly, gathered and tied at the top
  const sack = () => {
    g.beginPath()
    g.moveTo(14, 22)
    g.bezierCurveTo(18, 18, 32, 18, 36, 22)
    g.bezierCurveTo(44, 30, 46, 60, 45, 96)
    g.bezierCurveTo(48, 120, 49, 140, 42, 147)
    g.lineTo(8, 147)
    g.bezierCurveTo(1, 140, 2, 120, 5, 96)
    g.bezierCurveTo(4, 60, 6, 30, 14, 22)
    g.closePath()
  }
  sack()
  const gr = g.createLinearGradient(2, 0, 48, 0)
  gr.addColorStop(0, '#F2EEE4')
  gr.addColorStop(1, '#D4CDBC')
  g.fillStyle = gr
  g.fill()
  g.save()
  sack()
  g.clip()
  weave(g, 0, 0, W, H, 42)
  for (const [c, x] of [['#C2352B', 13], ['#2F5DA8', 38]] as const) {
    g.strokeStyle = c
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(x + (x < 25 ? 2 : -2), 20)
    g.bezierCurveTo(x + (x < 25 ? -3 : 3), 60, x + (x < 25 ? -4 : 4), 110, x + (x < 25 ? -6 : 6), 150)
    g.stroke()
  }
  g.strokeStyle = 'rgba(90,80,60,0.25)'
  g.lineWidth = 1
  for (const [x0, y0, x1, y1] of [[10, 112, 30, 120], [22, 40, 30, 58], [34, 126, 40, 140]]) {
    g.beginPath()
    g.moveTo(x0, y0)
    g.quadraticCurveTo((x0 + x1) / 2 + 3, (y0 + y1) / 2 - 3, x1, y1)
    g.stroke()
  }
  const sh = g.createLinearGradient(0, 120, 0, 150)
  sh.addColorStop(0, 'rgba(60,50,30,0)')
  sh.addColorStop(1, 'rgba(60,50,30,0.2)')
  g.fillStyle = sh
  g.fillRect(0, 120, W, 30)
  g.restore()
  sack()
  g.strokeStyle = 'rgba(110,100,80,0.45)'
  g.lineWidth = 1
  g.stroke()
  // the frilled mouth and the string
  g.fillStyle = '#E6E0D2'
  g.beginPath()
  g.moveTo(25, 21)
  g.bezierCurveTo(12, 16, 12, 3, 18, 4)
  g.bezierCurveTo(22, 7, 26, 7, 30, 3)
  g.bezierCurveTo(37, 2, 38, 16, 25, 21)
  g.fill()
  g.strokeStyle = 'rgba(110,100,80,0.5)'
  g.stroke()
  g.strokeStyle = '#8A6A3E'
  g.lineWidth = 1.6
  for (const dy of [0, 2.4]) {
    g.beginPath()
    g.moveTo(17, 17 + dy)
    g.quadraticCurveTo(25, 21 + dy, 33, 17 + dy)
    g.stroke()
  }
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(32, 19)
  g.bezierCurveTo(38, 22, 39, 28, 36, 32)
  g.stroke()
  marker(g, w.rice, 25, 82, 17, '#17120D', 38)
}

// ------------------------------------------------------------------------------------------------ the mandarins
function mandarin(g: G, x: number, y: number, r: number, k: number) {
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r)
  gr.addColorStop(0, '#FFB24A')
  gr.addColorStop(0.6, k % 2 ? '#F2831A' : '#EE7A16')
  gr.addColorStop(1, '#B9520B')
  g.fillStyle = gr
  g.beginPath()
  g.ellipse(x, y, r, r * 0.9, 0, 0, Math.PI * 2)
  g.fill()
  // peel pores
  g.fillStyle = 'rgba(150,60,0,0.25)'
  const R = rng(k * 13 + 5)
  for (let i = 0; i < 10; i++) g.fillRect(x + (R() - 0.5) * r * 1.4, y + (R() - 0.5) * r * 1.2, 0.8, 0.8)
}
function mandarins(g: G, w: Words) {
  const W = 100
  const H = 100
  contact(g, 6, W - 6, H - 1)
  const bag = () => {
    g.beginPath()
    g.moveTo(50, 14)
    g.bezierCurveTo(72, 14, 98, 30, 98, 62)
    g.bezierCurveTo(99, 86, 90, 98, 70, 98)
    g.lineTo(30, 98)
    g.bezierCurveTo(10, 98, 1, 86, 2, 62)
    g.bezierCurveTo(2, 30, 28, 14, 50, 14)
    g.closePath()
  }
  // the fruit, packed, back row first
  const fruit: [number, number, number][] = [
    [26, 40, 15], [52, 32, 15], [76, 40, 15],
    [16, 66, 15], [41, 60, 16], [66, 62, 16], [88, 68, 13],
    [28, 86, 14], [54, 86, 15], [78, 88, 13],
  ]
  g.save()
  bag()
  g.clip()
  g.fillStyle = '#7A3A0C'
  g.fillRect(0, 0, W, H)
  fruit.forEach(([x, y, r], k) => mandarin(g, x, y, r, k))
  // the red mesh: two sets of curved threads, bellied with the bag
  g.strokeStyle = 'rgba(200,30,25,0.95)'
  g.lineWidth = 1.3
  for (let i = -100; i < 200; i += 11) {
    g.beginPath()
    g.moveTo(i, 0)
    g.quadraticCurveTo(i + 40, 55, i + 70, 100)
    g.stroke()
    g.beginPath()
    g.moveTo(i + 70, 0)
    g.quadraticCurveTo(i + 30, 55, i, 100)
    g.stroke()
  }
  const sh = g.createRadialGradient(50, 50, 30, 50, 60, 62)
  sh.addColorStop(0, 'rgba(0,0,0,0)')
  sh.addColorStop(1, 'rgba(40,10,0,0.35)')
  g.fillStyle = sh
  g.fillRect(0, 0, W, H)
  g.restore()
  // the gathered neck and knot of the net, at the top
  g.strokeStyle = 'rgba(200,30,25,0.95)'
  g.lineWidth = 1.2
  for (let i = -3; i <= 3; i++) {
    g.beginPath()
    g.moveTo(50 + i * 1.2, 4)
    g.quadraticCurveTo(50 + i * 4, 10, 50 + i * 9, 16)
    g.stroke()
  }
  g.fillStyle = '#B5231C'
  g.beginPath()
  g.ellipse(50, 5, 4, 3.2, 0, 0, Math.PI * 2)
  g.fill()
  // a mandarin with its leaf, sitting on top
  mandarin(g, 66, 12, 9, 3)
  g.fillStyle = '#3E7A2E'
  g.beginPath()
  g.moveTo(64, 4)
  g.bezierCurveTo(70, -2, 80, 0, 82, 4)
  g.bezierCurveTo(76, 7, 70, 7, 64, 4)
  g.fill()
  g.strokeStyle = '#2B5A1F'
  g.lineWidth = 0.7
  g.beginPath()
  g.moveTo(65, 4)
  g.quadraticCurveTo(73, 2.5, 81, 4)
  g.stroke()
  // a card tag tied to the knot, with the marker word
  g.strokeStyle = '#7A5A30'
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(48, 6)
  g.bezierCurveTo(40, 20, 36, 34, 40, 48)
  g.stroke()
  // the tag is as wide as the word needs (MANDARINS at 13 px or more; 橘子 at 16)
  let size = 16
  g.font = `800 ${size}px ${FONT}`
  while (g.measureText(w.oranges).width > 80 && size > 13) g.font = `800 ${(size -= 0.5)}px ${FONT}`
  const tw = Math.min(94, Math.max(60, g.measureText(w.oranges).width + 18))
  g.save()
  g.translate(50, 60)
  g.rotate(-0.05)
  g.fillStyle = 'rgba(0,0,0,0.3)'
  rr(g, -tw / 2 + 2, -11, tw, 26, 3)
  g.fill()
  g.fillStyle = '#EAD7AE'
  rr(g, -tw / 2, -13, tw, 26, 3)
  g.fill()
  g.fillStyle = '#B08E58'
  g.beginPath()
  g.arc(-tw / 2 + 5, -8, 1.8, 0, Math.PI * 2)
  g.fill()
  g.restore()
  marker(g, w.oranges, 51, 66, size, '#17120D', tw - 8)
}

// ------------------------------------------------------------------------------------------------ the pickle jar
function jar(g: G) {
  const W = 50
  const H = 50
  contact(g, 6, W - 6, H - 1)
  const body = () => {
    g.beginPath()
    g.moveTo(14, 14)
    g.lineTo(36, 14)
    g.bezierCurveTo(44, 16, 46, 22, 46, 30)
    g.lineTo(46, 42)
    g.quadraticCurveTo(46, 48, 40, 48)
    g.lineTo(10, 48)
    g.quadraticCurveTo(4, 48, 4, 42)
    g.lineTo(4, 30)
    g.bezierCurveTo(4, 22, 6, 16, 14, 14)
    g.closePath()
  }
  // glass: the felt shows through, tinted; the pickles and brine inside
  body()
  g.fillStyle = 'rgba(180,200,170,0.28)'
  g.fill()
  g.save()
  body()
  g.clip()
  g.fillStyle = 'rgba(170,150,60,0.75)'
  g.fillRect(0, 21, W, 30)
  const R = rng(77)
  const greens = ['#9C9A35', '#7E8A2C', '#C2A646', '#6F7A28', '#B39B3A']
  for (let i = 0; i < 16; i++) {
    g.fillStyle = greens[i % greens.length]
    g.beginPath()
    g.ellipse(7 + R() * 36, 24 + R() * 22, 3 + R() * 4, 2 + R() * 2.5, R() * 3, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = 'rgba(230,220,150,0.45)'
  g.fillRect(0, 21, W, 1)
  // one soft highlight down the left
  const hl = g.createLinearGradient(7, 0, 15, 0)
  hl.addColorStop(0, 'rgba(255,255,255,0)')
  hl.addColorStop(0.5, 'rgba(255,255,255,0.45)')
  hl.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = hl
  g.fillRect(7, 20, 8, 25)
  g.restore()
  body()
  g.strokeStyle = 'rgba(220,235,220,0.75)'
  g.lineWidth = 1.2
  g.stroke()
  g.strokeStyle = 'rgba(40,60,40,0.4)'
  g.lineWidth = 0.6
  g.stroke()
  // the cloth cover over the mouth, gathered and tied with string
  g.fillStyle = '#2F4F86'
  g.beginPath()
  g.moveTo(9, 15)
  g.bezierCurveTo(8, 3, 42, 3, 41, 15)
  g.bezierCurveTo(43, 18, 40, 20, 36, 18)
  g.quadraticCurveTo(25, 21, 14, 18)
  g.bezierCurveTo(10, 20, 7, 18, 9, 15)
  g.fill()
  g.fillStyle = 'rgba(255,255,255,0.75)'
  for (const [x, y] of [[16, 9], [24, 7], [32, 9], [20, 13], [29, 13], [37, 14], [12, 14]]) {
    g.beginPath()
    g.arc(x, y, 1.1, 0, Math.PI * 2)
    g.fill()
  }
  g.strokeStyle = '#8A6A3E'
  g.lineWidth = 1.4
  g.beginPath()
  g.moveTo(11, 15)
  g.quadraticCurveTo(25, 18, 39, 15)
  g.stroke()
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(38, 15)
  g.bezierCurveTo(42, 17, 44, 20, 43, 24)
  g.stroke()
}

// ------------------------------------------------------------------------------------------------ the chicken
/** the woven basket the hen rides in (her head is a separate small sprite: it blinks and turns) */
function basket(g: G) {
  const W = 50
  const H = 100
  contact(g, 4, W - 4, H - 1)
  // her back and wings above the rim, feathers in scallops
  g.fillStyle = '#7E4524'
  g.beginPath()
  g.moveTo(7, 42)
  g.bezierCurveTo(8, 28, 20, 24, 26, 26)
  g.bezierCurveTo(36, 24, 44, 30, 43, 42)
  g.closePath()
  g.fill()
  g.strokeStyle = 'rgba(40,20,8,0.5)'
  g.lineWidth = 0.9
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 5; i++) {
      const x = 10 + i * 7 + (row % 2) * 3.5
      const y = 31 + row * 4
      g.beginPath()
      g.arc(x, y, 3.2, 0.2, Math.PI - 0.2)
      g.stroke()
    }
  // the basket: slightly flared, a thick wrapped rim, stakes and weavers over and under
  const shape = () => {
    g.beginPath()
    g.moveTo(3, 40)
    g.lineTo(47, 40)
    g.bezierCurveTo(46, 60, 45, 82, 42, 96)
    g.quadraticCurveTo(41, 98, 38, 98)
    g.lineTo(12, 98)
    g.quadraticCurveTo(9, 98, 8, 96)
    g.bezierCurveTo(5, 82, 4, 60, 3, 40)
    g.closePath()
  }
  shape()
  g.fillStyle = '#8B6330'
  g.fill()
  g.save()
  shape()
  g.clip()
  const rowH = 5
  for (let r = 0; r * rowH < 60; r++) {
    const y = 44 + r * rowH
    for (let c = 0; c < 8; c++) {
      const x = 2 + c * 6.2
      const over = (r + c) % 2 === 0
      const gr = g.createLinearGradient(0, y, 0, y + rowH)
      gr.addColorStop(0, over ? '#E2BC7C' : '#B88B4A')
      gr.addColorStop(1, over ? '#B98D4E' : '#946B33')
      g.fillStyle = gr
      g.beginPath()
      g.moveTo(x, y + 0.6)
      g.quadraticCurveTo(x + 3.1, y - 0.4, x + 6.2, y + 0.6)
      g.lineTo(x + 6.2, y + rowH - 0.6)
      g.quadraticCurveTo(x + 3.1, y + rowH + 0.3, x, y + rowH - 0.6)
      g.closePath()
      g.fill()
    }
  }
  // the stakes showing between
  g.fillStyle = 'rgba(70,45,15,0.45)'
  for (let c = 0; c <= 8; c++) g.fillRect(1.6 + c * 6.2, 42, 0.9, 58)
  const sh = g.createLinearGradient(3, 0, 47, 0)
  sh.addColorStop(0, 'rgba(60,35,10,0.25)')
  sh.addColorStop(0.4, 'rgba(60,35,10,0)')
  sh.addColorStop(1, 'rgba(60,35,10,0.3)')
  g.fillStyle = sh
  g.fillRect(0, 40, W, 60)
  g.restore()
  // the rim: a thick wrapped band
  rr(g, 1, 37, 48, 7, 3)
  g.fillStyle = '#A47640'
  g.fill()
  g.strokeStyle = 'rgba(70,45,15,0.6)'
  g.lineWidth = 0.8
  for (let x = 3; x < 49; x += 3) {
    g.beginPath()
    g.moveTo(x, 37.5)
    g.lineTo(x - 2, 43.5)
    g.stroke()
  }
}
/** the hen's head and neck, facing left (-1) or right (1), eyes open or shut; drawn at the basket's top */
function henHead(g: G, face: 1 | -1, shut: boolean) {
  g.save()
  // a little larger than life about the neck's base, so the head reads at 1x
  g.translate(25, 30)
  g.scale(face * 1.18, 1.18)
  g.translate(0, -30)
  // the neck, out of the back feathers
  g.fillStyle = '#8E522A'
  g.beginPath()
  g.moveTo(-7, 30)
  g.bezierCurveTo(-8, 20, -6, 14, 0, 12)
  g.bezierCurveTo(6, 13, 8, 20, 7, 30)
  g.closePath()
  g.fill()
  g.strokeStyle = 'rgba(40,20,8,0.45)'
  g.lineWidth = 0.8
  for (const y of [18, 22, 26]) {
    g.beginPath()
    g.arc(-2, y, 3, 0.3, Math.PI - 0.3)
    g.stroke()
    g.beginPath()
    g.arc(3, y + 2, 3, 0.3, Math.PI - 0.3)
    g.stroke()
  }
  // the head
  const hg = g.createRadialGradient(-2, 9, 1, 0, 11, 9)
  hg.addColorStop(0, '#A8673A')
  hg.addColorStop(1, '#7A4220')
  g.fillStyle = hg
  g.beginPath()
  g.ellipse(0, 11, 7, 6.5, 0, 0, Math.PI * 2)
  g.fill()
  // the comb: three red lobes on top
  g.fillStyle = '#D3262A'
  g.beginPath()
  g.moveTo(-5, 7)
  g.bezierCurveTo(-7, 1, -3, -1, -2, 3)
  g.bezierCurveTo(-2, -2, 3, -2, 2, 3)
  g.bezierCurveTo(4, -1, 8, 1, 5, 7)
  g.closePath()
  g.fill()
  // the beak, pointing the way she faces, and the wattle under it
  g.fillStyle = '#E6A92A'
  g.beginPath()
  g.moveTo(-6, 10)
  g.quadraticCurveTo(-11, 11, -12, 12.5)
  g.quadraticCurveTo(-9, 13.5, -5.5, 13)
  g.closePath()
  g.fill()
  g.fillStyle = '#D3262A'
  g.beginPath()
  g.ellipse(-5, 16.5, 2.2, 3.2, 0.2, 0, Math.PI * 2)
  g.fill()
  // the eye
  if (shut) {
    g.strokeStyle = '#1a0f08'
    g.lineWidth = 1.1
    g.beginPath()
    g.moveTo(-4.5, 9.6)
    g.quadraticCurveTo(-2.5, 11, -0.5, 9.6)
    g.stroke()
  } else {
    g.fillStyle = '#F3D27A'
    g.beginPath()
    g.arc(-2.5, 9.5, 2, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#120a05'
    g.beginPath()
    g.arc(-2.8, 9.5, 1.2, 0, Math.PI * 2)
    g.fill()
  }
  g.restore()
}

// ------------------------------------------------------------------------------------------------ the set
export const MARGIN = 8
export interface PieceArt {
  /** standing (or the only shape), lying (S and R) */
  up: Spr
  lie?: Spr
  /** a soft lifted shadow, for the held piece */
  liftUp: Spr
  liftLie?: Spr
}
export interface HenArt {
  head: Record<'l' | 'r' | 'lb' | 'rb', Spr>
}
function shadowSpr(S: number, w: number, h: number): Spr {
  const m = 18
  return sprite(S, w + m * 2, h + m * 2, m, m, (g) => {
    // shadowBlur works everywhere (ctx.filter does not): the shape is drawn far off and only its shadow lands here
    const off = 4000
    g.shadowColor = 'rgba(0,0,0,0.45)'
    g.shadowBlur = 12 * S
    g.shadowOffsetX = off * S
    g.fillStyle = '#000'
    rr(g, 4 - off, 6, w - 8, h - 6, 10)
    g.fill()
  })
}
const pieceSpr = (S: number, w: number, h: number, draw: (g: G) => void) => sprite(S, w + MARGIN * 2, h + MARGIN * 2, MARGIN, MARGIN, draw)
/** bake every piece at S device px per scene px, with the marker words of the visitor's language */
export function bakePieces(S: number, w: Words): { art: Record<Id, PieceArt>; hen: HenArt } {
  const c = CELL
  const one = (pw: number, ph: number, draw: (g: G) => void) => ({ up: pieceSpr(S, pw * c, ph * c, draw), liftUp: shadowSpr(S, pw * c, ph * c) })
  const art = {
    S: { up: pieceSpr(S, 2 * c, 3 * c, (g) => suitcase(g, false)), lie: pieceSpr(S, 3 * c, 2 * c, (g) => suitcase(g, true)), liftUp: shadowSpr(S, 2 * c, 3 * c), liftLie: shadowSpr(S, 3 * c, 2 * c) },
    B: one(2, 2, backpack),
    E: one(2, 1, (g) => eggs(g, w)),
    O: one(1, 2, (g) => oil(g, w)),
    R: { up: pieceSpr(S, c, 3 * c, (g) => riceStanding(g, w)), lie: pieceSpr(S, 3 * c, c, (g) => riceLying(g, w)), liftUp: shadowSpr(S, c, 3 * c), liftLie: shadowSpr(S, 3 * c, c) },
    G: one(2, 2, (g) => mandarins(g, w)),
    J: one(1, 1, jar),
    C: one(1, 2, basket),
  } as Record<Id, PieceArt>
  const hs = (face: 1 | -1, shut: boolean) => sprite(S, 50 + MARGIN * 2, 34 + MARGIN, MARGIN, MARGIN, (g) => henHead(g, face, shut))
  return { art, hen: { head: { l: hs(-1, false), r: hs(1, false), lb: hs(-1, true), rb: hs(1, true) } } }
}
