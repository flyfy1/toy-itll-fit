// It'll Fit's sound (spec section 6), synthesised with the shared AudioEngine. Starting recipes: nobody has listened
// yet. The slam has 60 ms of silence before it (nothing else is scheduled in it). Haptics on Android: drop 8 ms;
// refused 2 x 6 ms; slam 30 ms.
import { audio } from './engine/AudioEngine'
import { haptic } from './engine/juice'

/** silent while hidden, and in the scripted stills */
const STILL = new URLSearchParams(location.search).has('shot')
const quiet = () => STILL || document.hidden

export type Thud = 'box' | 'soft' | 'jar'

export const sound = {
  unlock() {
    audio.unlock()
  },
  prewarm() {
    if (STILL) return
    audio.prewarm()
  },
  /** pick up: a 15 ms tick at 700 Hz */
  pick() {
    if (quiet()) return
    audio.tone({ freq: 700, type: 'triangle', dur: 0.015, gain: 0.03, attack: 0.001 })
  },
  /** drop in: a box thuds (noise under 350 Hz, 50 ms); a sack or the backpack is duller and longer; the jar rings */
  drop(kind: Thud) {
    if (quiet()) return
    if (kind === 'jar') {
      audio.tone({ freq: 420, type: 'sine', dur: 0.09, gain: 0.07, attack: 0.002 })
      audio.noise({ dur: 0.03, gain: 0.05, filter: 'lowpass', freq: 400, attack: 0.002 })
    } else if (kind === 'soft') audio.noise({ dur: 0.08, gain: 0.14, filter: 'lowpass', freq: 200, q: 0.7, attack: 0.004 })
    else audio.noise({ dur: 0.05, gain: 0.12, filter: 'lowpass', freq: 350, q: 0.7, attack: 0.002 })
    haptic(8)
  },
  /** refused: two 20 ms ticks at 300 Hz */
  refuse() {
    if (quiet()) return
    audio.tone({ freq: 300, type: 'square', dur: 0.02, gain: 0.025, attack: 0.001 })
    audio.tone({ freq: 300, type: 'square', dur: 0.02, gain: 0.025, attack: 0.001, delay: 0.07 })
    haptic([6, 40, 6])
  },
  /** a turn: 30 ms of noise around 1.2 kHz */
  turn() {
    if (quiet()) return
    audio.noise({ dur: 0.03, gain: 0.05, filter: 'bandpass', freq: 1200, q: 2, attack: 0.002 })
  },
  /** the slam, scheduled 60 ms ahead (the silence before it): a 140 ms hit, 70 Hz falling to 45 with low noise, then a
   *  60 ms rattle at 2.4 kHz. `at` is the delay to the lid's contact, in s. */
  slam(at = 0.06) {
    if (quiet()) return
    const d = Math.max(0.06, at)
    audio.tone({ freq: 70, freqEnd: 45, type: 'sine', dur: 0.14, gain: 0.5, attack: 0.002, delay: d })
    audio.tone({ freq: 140, freqEnd: 60, type: 'triangle', dur: 0.08, gain: 0.18, attack: 0.002, delay: d })
    audio.noise({ dur: 0.14, gain: 0.3, filter: 'lowpass', freq: 600, q: 0.7, attack: 0.002, delay: d })
    audio.noise({ dur: 0.06, gain: 0.04, filter: 'bandpass', freq: 2400, q: 3, attack: 0.004, delay: d + 0.1 })
    window.setTimeout(() => haptic(30), d * 1000)
  },
  /** the lid comes halfway down and back */
  bump() {
    if (quiet()) return
    audio.noise({ dur: 0.05, gain: 0.05, filter: 'lowpass', freq: 500, attack: 0.004 })
  },
  /** two short squawks: a saw at 620 Hz bending down, band-passed at 1.8 kHz (approximated by a filtered noise and a
   *  falling saw) */
  cluck() {
    if (quiet()) return
    for (const k of [0, 0.13]) {
      audio.tone({ freq: 620, freqEnd: 430, type: 'sawtooth', dur: 0.07, gain: 0.035, attack: 0.003, delay: k })
      audio.noise({ dur: 0.06, gain: 0.03, filter: 'bandpass', freq: 1800, q: 4, attack: 0.003, delay: k })
    }
  },
}
