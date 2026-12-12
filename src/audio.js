import { climate } from './life.js'
import { levels, mixer, tracks, groups } from './mixer.js'
import { synthesizer } from './synth.js'

export function audio(data) {
  const prefs = mixer(data),
    { mix } = prefs
  let ctx,
    master,
    meter,
    synth,
    active = {},
    night = null,
    nightOverride = null,
    fade = 0,
    barAt = 0,
    bar = 0,
    lastSecond,
    lastHour
  const buses = {},
    next = {}
  const effectiveNight = () => nightOverride ?? night
  const audible = () =>
    !mix.muted &&
    Object.values(levels(data.settings, mix, climate(data.settings), effectiveNight())).some((v) => v > 0)
  function update() {
    if (!ctx) return
    const s = data.settings
    active = levels(s, mix, climate(s), effectiveNight())
    master.gain.setTargetAtTime(mix.muted ? 0 : s.volume * (1 - fade), ctx.currentTime, 0.145)
    for (const k in active) {
      buses[k].gain.setTargetAtTime(active[k], ctx.currentTime, 0.42)
      if (!active[k]) delete next[k]
    }
  }
  function sound(k) {
    if (active[k] && ctx?.state === 'running') synth.event(k)
  }
  function schedule() {
    if (ctx.state !== 'running') return
    const now = ctx.currentTime,
      s = data.settings,
      sky = climate(s)
    for (const k of [...Object.keys(groups['自然环境']), ...Object.keys(groups['城市环境'])]) {
      if (!active[k] || (k === 'thunder' && sky.weather === 'storm')) continue
      if (next[k] === undefined) next[k] = now + ({ thunder: 15, horn: 9, birds: 1 }[k] ?? 0)
      if (now >= next[k]) next[k] = now + synth.event(k)
    }
    const second = Math.floor(Date.now() / 1000)
    if (s.fixedMinute < 0 && lastSecond !== second && data.items.some((i) => i.type === 'clock')) {
      if (lastSecond === second - 1) sound('tick')
      if (
        lastHour !== undefined &&
        Math.floor(sky.hour) !== lastHour &&
        sky.minute % 60 === 0 &&
        second % 60 === 0
      )
        sound('chime')
      lastHour = Math.floor(sky.hour)
    }
    lastSecond = second
    if (now >= barAt) {
      let playing = false
      for (const k of Object.keys(groups['背景音乐']))
        if (active[k]) {
          synth.bar(k, bar)
          playing = true
        }
      if (playing) {
        barAt = now + 3.12
        bar++
      }
    }
  }
  function unlock() {
    if (!window.AudioContext) return
    if (!ctx) {
      ctx = new AudioContext()
      master = ctx.createGain()
      master.gain.value = 0
      meter = ctx.createAnalyser()
      master.connect(meter).connect(ctx.destination)
      for (const k in tracks) {
        buses[k] = ctx.createGain()
        buses[k].gain.value = 0
        buses[k].connect(master)
      }
      synth = synthesizer(ctx, buses)
      setInterval(schedule, 83)
      update()
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  }
  function toggle() {
    if (!mix.muted && !audible()) {
      if (night && night.lullaby === 'off') nightOverride = { ...night, lullaby: 'rain' }
      else {
        data.settings.ambience = true
        prefs.enable('ambience')
      }
    } else mix.muted = !mix.muted
    prefs.persist()
    update()
  }
  function sleep(p, value) {
    if (night === p && value === fade) return
    if (night !== p) nightOverride = null
    night = p
    fade = value
    update()
  }
  return {
    ...prefs,
    unlock,
    update,
    sound,
    audible,
    sleep,
    toggle,
    get meter() {
      return meter
    }
  }
}
