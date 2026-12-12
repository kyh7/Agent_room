import { climate } from './life.js'
import { levels, mixer, tracks, groups, synthMusicKeys } from './mixer.js'
import { synthesizer } from './synth.js'
import { songs } from './songs.js'
import { localAudio } from './local-audio.js'

function createReverb(ctx, seconds = 1.9, decay = 2.6) {
  const rate = ctx.sampleRate
  const length = Math.floor(rate * seconds)
  const impulse = ctx.createBuffer(2, length, rate)
  for (let ch = 0; ch < 2; ch++) {
    const out = impulse.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < length; i++) {
      const env = (1 - i / length) ** decay
      const sample = (2 * Math.random() - 1) * env
      // Warm one-pole lowpass so the room tail stays gentle and never metallic.
      lp += (sample - lp) * 0.24
      out[i] = lp
    }
  }
  const convolver = ctx.createConvolver()
  convolver.buffer = impulse
  return convolver
}

export function audio(data, onLocalChange) {
  const local = localAudio(() => {
    update()
    onLocalChange?.()
  })
  const prefs = mixer(data, local),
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
    const s = data.settings
    active = levels(s, mix, climate(s), effectiveNight())
    const masterLevel = mix.muted ? 0 : s.volume * (1 - fade)
    local.sync(masterLevel > 0.001 && active.local > 0)
    if (!ctx) return
    master.gain.setTargetAtTime(masterLevel, ctx.currentTime, 0.145)
    for (const k in active) {
      buses[k].gain.setTargetAtTime(active[k], ctx.currentTime, 0.42)
      if (!active[k]) delete next[k]
    }
  }

  function sound(k) {
    if (active[k] && ctx?.state === 'running') synth.event(k)
  }

  function resetBar() {
    barAt = 0
    bar = 0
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
      const opts = {
        song: mix.song,
        sky,
        quiet: !!effectiveNight() || sky.hour < 6 || sky.hour >= 23
      }
      const activeSynth = synthMusicKeys.filter((k) => active[k] > 0)
      if (activeSynth.length) {
        let barLen = 3.12
        if (mix.song !== 'auto' && songs[mix.song]) {
          const target = activeSynth.includes(songs[mix.song].bus) ? songs[mix.song].bus : activeSynth[0]
          barLen = synth.bar(target, bar, opts)
        } else {
          for (const [i, k] of activeSynth.entries()) {
            const len = synth.bar(k, bar, opts)
            if (i === 0) barLen = len
          }
        }
        barAt = now + barLen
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
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -10
      limiter.knee.value = 18
      limiter.ratio.value = 4
      limiter.attack.value = 0.008
      limiter.release.value = 0.18
      meter = ctx.createAnalyser()
      limiter.connect(master).connect(meter).connect(ctx.destination)

      const reverbSend = ctx.createGain()
      reverbSend.gain.value = 0.3
      const reverb = createReverb(ctx)
      reverbSend.connect(reverb).connect(limiter)

      for (const k in tracks) {
        buses[k] = ctx.createGain()
        buses[k].gain.value = 0
        buses[k].connect(limiter)
        if (synthMusicKeys.includes(k)) buses[k].connect(reverbSend)
      }
      local.connect(ctx, buses.local)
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

  async function addLocalFiles(files) {
    unlock()
    const added = await local.addFiles(files)
    if (added.length) {
      prefs.activateLocal()
      update()
    }
    return added
  }

  function addLocalUrl(url, name) {
    unlock()
    const added = local.addUrl(url, name)
    if (added) {
      prefs.activateLocal()
      update()
    }
    return added
  }

  function input(field) {
    const prevSong = mix.song
    prefs.input(field)
    if (field.dataset.mix === 'song' || (field.dataset.mix === 'preset' && prevSong !== mix.song))
      resetBar()
  }

  const localApi = {
    addFiles: addLocalFiles,
    addUrl: addLocalUrl,
    remove: (id) => local.remove(id),
    clear: () => local.clear(),
    select(id) {
      unlock()
      prefs.activateLocal()
      local.select(id, true)
      update()
    },
    next() {
      unlock()
      local.next()
    },
    prev() {
      unlock()
      local.prev()
    },
    togglePlay() {
      unlock()
      if (!mix.channels.local.on || !data.settings.music || mix.muted) prefs.activateLocal()
      local.togglePlay()
      update()
    },
    play() {
      unlock()
      prefs.activateLocal()
      local.play()
      update()
    },
    pause: () => local.pause(),
    setLoop: (mode) => local.setLoop(mode),
    cycleLoop: () => local.cycleLoop(),
    list: () => local.list(),
    current: () => local.current(),
    get count() {
      return local.count
    },
    get loop() {
      return local.loop
    },
    get paused() {
      return local.paused
    },
    get ready() {
      return local.ready
    }
  }

  return {
    ...prefs,
    input,
    unlock,
    update,
    sound,
    audible,
    sleep,
    toggle,
    resetBar,
    local: localApi,
    get meter() {
      return meter
    }
  }
}
