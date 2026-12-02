// It'll Fit / 塞得下 (pack.integ.life): the boot of a small white car at the end of the New Year visit. Fit the things
// in, shut it; Mum brings one more. Mum and Dad are tags, never drawn.
import { useEffect, useRef, useState } from 'react'
import { MoreMenu } from './components/MoreMenu'
import { applyMeta, t, type Key } from './i18n'
import { type GameApi, type Who, sceneToScreen, startGame, today } from './game'
import { isLeaving } from './model'
import { landing, live, offer, peakEvery, sharePeak, trackLanding } from './share'
import { act, startAnalytics, track } from './analytics'
import { sound } from './sound'

let booted = false

const Q = new URLSearchParams(location.search)
const SHOT = Q.get('shot')
const OG = SHOT === 'og'
/** shots that show the interface */
const UI = !SHOT || ['yard', 'box', 'r5', 'red', 'full', 'shut', 'slam', 'words', 'keepout', 'rival'].includes(SHOT)
const LEAVING = isLeaving(today())
/** the sender's moves for all eight (?bx=), for a recipient only: cards.ts packRival, copied so the main bundle does not
 *  pull in cards.ts. Anything not ^\d{1,3}$ is ignored. Never sent to GA. */
const RIVAL: number | null = (() => {
  if (!landing.recipient && SHOT !== 'rival') return null
  const m = /^\d{1,3}$/.exec(Q.get('bx') || '')
  return m ? Number(m[0]) : null
})()

type TagLine = { text: string; who: Who; id: number; ms: number }

/** a line: a paper tag above the lid, 14 px or more; Mum's and Dad's carry their name in red */
function Tag({ tag }: { tag: TagLine }) {
  const [on, setOn] = useState(true)
  useEffect(() => {
    const tm = window.setTimeout(() => setOn(false), tag.ms - 600)
    return () => window.clearTimeout(tm)
  }, [tag])
  return (
    <div className={`w-fit max-w-[min(366px,calc(100vw-24px))] text-balance rounded-md bg-[#FFF8EA] px-2.5 py-[6px] text-[15px] leading-snug text-[#3A2A1C] shadow-[0_4px_12px_rgba(40,30,20,.22)] transition-opacity duration-500 ${on ? 'opacity-100' : 'opacity-0'}`}>
      {tag.who && <span className="font-semibold text-[#A3221B]">{t(tag.who === 'mum' ? 'pack_mum' : 'pack_dad')}</span>}
      {tag.text}
    </div>
  )
}

const LIGHT_PILL =
  'pointer-events-auto inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#4A3A2C]/15 bg-[#FFF8EA] px-[18px] text-[15px] font-semibold leading-none text-[#3A2A1C] shadow-[0_6px_16px_rgba(40,30,20,.28)] active:scale-95'

export default function App() {
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<GameApi | null>(null)
  const [touched, setTouched] = useState(false)
  const [tags, setTags] = useState<TagLine[]>([])
  const [card, setCard] = useState('')
  const [count, setCount] = useState({ n: 0, m: 0 })
  const [pill, setPill] = useState<readonly [number, number] | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    applyMeta('pack')
    const say = (text: string, who: Who = '', ms = 4200) => {
      const tag = { text, who, id: performance.now() + Math.random(), ms: SHOT ? 600000 : ms }
      // one line at a time above the lid: the newest replaces the last
      setTags([tag])
      if (!SHOT) window.setTimeout(() => setTags((x) => x.filter((y) => y.id !== tag.id)), tag.ms)
    }
    const once = new Set<string>()
    const oneLine = (key: Key, who: Who = '') => {
      if (once.has(key)) return false
      once.add(key)
      say(t(key), who)
      return true
    }
    const visit = { rounds: 0, moves: 0, refused: 0, slams: 0, bigPeak: false, replay: false }
    const st = { n: 0, m: 0, h: 0 }
    /** the card's numbers: things in the boot, moves, hints */
    const data = () => ({ n: st.n, m: st.m, h: st.h })
    if (!SHOT && !booted) {
      booted = true
      startAnalytics('pack')
      // the ?bx= number is the sender's and stays out of GA
      trackLanding({})
    }
    const g = startGame(
      host.current!,
      {
        onReady: () => {
          if (SHOT === 'card') {
            void import('./card').then(async (m) => {
              const cd = await m.makeCard('pack', { snap: g.snapshot(), data: { n: 8, m: 41, h: 1 } })
              setCard(cd.url)
              document.body.dataset.ready = '1'
            })
            return
          }
          if (SHOT === 'yard') say(t(LEAVING ? 'pack_l1b' : 'pack_l1'), LEAVING ? 'mum' : '')
          if (SHOT === 'r5') say(t('pack_m5'), 'mum')
          if (SHOT === 'box') say(t('pack_m4'), 'mum')
          if (SHOT === 'full' || SHOT === 'words') say(t('pack_m7'), 'mum')
          document.body.dataset.ready = '1'
        },
        onFirst() {
          setTouched(true)
        },
        line(key, who) {
          say(t(key as Key), who)
        },
        onCount(n, m) {
          st.n = n
          st.m = m
          setCount({ n, m })
        },
        onShutReady(on) {
          setPill(on ? api.current?.pillAt() ?? sceneToScreen(195, 150) : null)
        },
        onLoad(piece, round) {
          if (SHOT) return
          act('load')
          track('load', { piece, round })
        },
        onRefuse(why, round) {
          if (why === 2) oneLine('pack_r2') || say(t('pack_r2'))
          if (SHOT) return
          visit.refused++
          track('refuse', { why, round })
        },
        onTurn() {
          if (!SHOT) act('turn')
        },
        onSlam(round, moves, ms) {
          visit.rounds = Math.max(visit.rounds, round)
          visit.slams++
          visit.moves = st.m
          if (SHOT) return
          act('slam')
          track('slam', { round, moves, ms: Math.min(3600000, ms) })
          // peaks: the last shut; before it, the first shut of round 4 or later; otherwise every so often
          // the picture was taken before the slam; the card itself is drawn once the dip and the dust are over
          // (drawing it at contact cost one 70-80 ms frame in the bounce under a 4x throttle)
          const p = { snap: g.snapshot(), data: { n: st.n, m: st.m, h: st.h } }
          const k = visit.slams
          const big = round >= 7 || (round >= 4 && !visit.bigPeak)
          if (round >= 4 && round < 7) visit.bigPeak = true
          // round 7: the lid stays down, so after the dust; earlier rounds: after the lid has risen and Mum's next
          // thing has slid in
          window.setTimeout(() => (big ? sharePeak('pack', p) : peakEvery('pack', k, p)), round >= 7 ? 950 : 1750)
        },
        onDone(moves, ms, hints, replay) {
          setDone(true)
          if (!SHOT) track('packed', { moves, ms: Math.min(3600000, ms), hints, replay: replay ? 1 : 0 })
        },
        onHint(n, round) {
          st.h++
          if (!SHOT) track('hint', { n, round })
        },
        onTap(what) {
          // the portals: portals.ts counts the taps (the second on the eggs offers crunch; on the mandarins, stack)
          if (what === 'eggs') {
            oneLine('pack_m10', 'mum')
            if (!SHOT) offer('pack', 'eggs', () => api.current?.eggsAt() ?? null, 300)
          }
          if (what === 'oranges') {
            oneLine('pack_l11')
            if (!SHOT) offer('pack', 'orange', () => api.current?.orangesAt() ?? null, 300)
          }
          if (what === 'hen') say(t('pack_l12'))
          if (what === 'jar') say(t('pack_l13'))
        },
        onRound(round) {
          if (round === 1) setDone(false)
        },
      },
      { eggs: t('pack_w_eggs'), gently: t('pack_w_gently'), oil: t('pack_w_oil'), rice: t('pack_w_rice'), oranges: t('pack_w_oranges') },
      { r1: t('pack_r1'), r2: t('pack_r2'), r3: t('pack_r3'), r4: t('pack_r4'), lid: t('pack_lid') },
    )
    api.current = g
    if (SHOT === 'red') say(t('pack_r1'))
    if (SHOT === 'shut') say(t('pack_m8'), 'mum')
    // a recipient: how many moves the sender took (not Mum's line, so no red name)
    if (RIVAL !== null) window.setTimeout(() => say(t('pack_rival', { bx: RIVAL }), '', 6500), SHOT ? 0 : 400)
    if (!SHOT) {
      window.setTimeout(() => say(t(LEAVING ? 'pack_l1b' : 'pack_l1'), LEAVING ? 'mum' : ''), RIVAL !== null ? 7200 : 500)
      live.data = data
      live.snap = () => api.current?.snapshot() ?? null
      // the audio context costs ~100 ms to create: do it while idle, not on the first touch
      const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: object) => number }).requestIdleCallback
      if (ric) ric(() => sound.prewarm(), { timeout: 1500 })
      else window.setTimeout(() => sound.prewarm(), 600)
    }
    // the session, on leaving: once per new count
    let sent = ''
    const onVis = () => {
      if (SHOT || document.visibilityState !== 'hidden' || !(visit.rounds || st.m || visit.refused)) return
      const key = `${visit.rounds}|${st.m}|${visit.refused}`
      if (key === sent) return
      sent = key
      track('session_pack', { rounds: visit.rounds, moves: st.m, refused: visit.refused })
    }
    document.addEventListener('visibilitychange', onVis)
    const onResize = () => setPill((p) => (p ? api.current?.pillAt() ?? p : p))
    addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      removeEventListener('resize', onResize)
      g.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [hx, hy] = sceneToScreen(12, 780)
  const [hx1] = sceneToScreen(152, 780)
  const [ax, ay] = sceneToScreen(195, 640)
  return (
    <>
      <div ref={host} />
      {UI && (
        <div className="pointer-events-none fixed left-3 top-3 z-10 select-none text-[18px] font-semibold tabular-nums leading-none tracking-wide text-[#2B2620]" style={{ textShadow: '0 1px 0 rgba(255,255,255,.5)' }}>
          {t('pack_count', { n: count.n, m: count.m })}
        </div>
      )}
      {!OG && tags.length > 0 && (
        <div className="pointer-events-none fixed left-3 top-[56px] z-10 flex flex-col items-start gap-1.5 select-none">
          {tags.map((tg) => (
            <Tag key={tg.id} tag={tg} />
          ))}
        </div>
      )}
      {pill && UI && (
        <div className="pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: pill[0], top: pill[1] }}>
          <button type="button" className={`${LIGHT_PILL} ${SHOT ? '' : 'animate-[pack-pulse_1.6s_ease-in-out_infinite]'}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => api.current?.shut()}>
            {t('pack_shut')}
          </button>
        </div>
      )}
      {done && !SHOT && (
        <div className="pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: ax, top: ay }}>
          <button type="button" className={LIGHT_PILL} onPointerDown={(e) => e.stopPropagation()} onClick={() => api.current?.again()}>
            {t('pack_again')}
          </button>
        </div>
      )}
      {(!SHOT || Q.has('hint')) && (
        <p
          style={{ left: hx, top: hy, width: hx1 - hx }}
          className={`pointer-events-none fixed z-10 text-[13px] leading-snug text-[#2B2620]/75 transition-opacity duration-700 select-none [word-break:auto-phrase] ${touched ? 'opacity-0' : 'opacity-100'}`}
        >
          {t('hint_pack')
            .split(' · ')
            .map((part, i) => (
              <span key={i} className="block">
                {part}
              </span>
            ))}
        </p>
      )}
      {OG && (
        <div className="pointer-events-none fixed left-[6%] top-1/2 flex w-[38%] -translate-y-1/2 flex-col justify-center gap-3 rounded-3xl bg-[#FFF8EA]/95 px-[3%] py-9 text-[#3A2A1C] shadow-[0_10px_30px_rgba(0,0,0,.25)]">
          <div className="text-[66px] font-extrabold leading-none tracking-tight">{t('name_pack')}</div>
          <div className="max-w-[18ch] text-[26px] leading-snug text-[#3A2A1C]/85">
            <span className="font-semibold text-[#A3221B]">{t('pack_mum')}</span>
            {t('pack_m8')}
          </div>
          <div className="mt-2 font-mono text-[18px] text-[#A3221B]">pack.integ.life</div>
        </div>
      )}
      {card && <img src={card} alt="" className="fixed inset-0 z-30 m-auto max-h-full max-w-full bg-[#DAD7CE] object-contain" />}
      {UI && <MoreMenu current="pack" />}
    </>
  )
}
