import { pickSong, barData } from './songs.js'

// Voices share white and pink noise buffers, with independent filtering, stereo pan, and envelopes.
export function synthesizer(ctx, buses) {
  const length = ctx.sampleRate * 13
  const whiteBuffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const pinkBuffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const white = whiteBuffer.getChannelData(0)
  const pink = pinkBuffer.getChannelData(0)
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0
  for (let i = 0; i < length; i++) {
    const w = 2 * Math.random() - 1
    white[i] = w
    // Paul Kellet's pink noise filter for warmer rain, wind, waves, and city ambience.
    b0 = 0.99886 * b0 + w * 0.0555179
    b1 = 0.99332 * b1 + w * 0.0750759
    b2 = 0.969 * b2 + w * 0.153852
    b3 = 0.8665 * b3 + w * 0.3104856
    b4 = 0.55 * b4 + w * 0.5329522
    b5 = -0.7616 * b5 - w * 0.016898
    pink[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11))
    b6 = w * 0.115926
  }

  const rand = (a, b) => a + (b - a) * Math.random()
  const midiHz = (midi) => 440 * 2 ** ((midi - 69) / 12)
  const pitchPan = (midi) => Math.max(-0.34, Math.min(0.34, (midi - 66) * 0.013))

  function connectOut(k, node, pan = 0) {
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner()
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan))
      node.connect(p).connect(buses[k])
    } else node.connect(buses[k])
  }

  function voice(k, source, output, delay, dur, volume, attack, pan = 0) {
    const at = ctx.currentTime + Math.max(0, delay)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.00001, at)
    gain.gain.linearRampToValueAtTime(volume, at + Math.max(0.002, attack))
    gain.gain.exponentialRampToValueAtTime(0.00001, at + Math.max(attack + 0.02, dur))
    output.connect(gain)
    connectOut(k, gain, pan)
    if (source.buffer) source.start(at, Math.random() * source.buffer.duration)
    else source.start(at)
    source.stop(at + dur + 0.06)
  }

  function tone(k, hz, delay, dur, volume, attack = 0.032, end = hz, type = 'sine', pan = 0) {
    const osc = ctx.createOscillator()
    osc.type = type
    const at = ctx.currentTime + Math.max(0, delay)
    osc.frequency.setValueAtTime(hz, at)
    if (end !== hz) osc.frequency.exponentialRampToValueAtTime(end, at + dur * 0.76)
    voice(k, osc, osc, delay, dur, volume, attack, pan)
  }

  function filteredTone(
    k,
    hz,
    delay,
    dur,
    volume,
    {
      type = 'triangle',
      attack = 0.022,
      cutoff = 2200,
      endCutoff = 650,
      decay = 0.45,
      detune = 0,
      drift = 0,
      pan = 0
    } = {}
  ) {
    const at = ctx.currentTime + Math.max(0, delay)
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(hz, at)
    if (detune) osc.detune.setValueAtTime(detune, at)
    if (drift) osc.detune.linearRampToValueAtTime(detune + drift, at + dur)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.value = 0.65
    filter.frequency.setValueAtTime(cutoff, at)
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, endCutoff), at + Math.min(dur, decay))
    osc.connect(filter)
    voice(k, osc, filter, delay, dur, volume, attack, pan)
  }

  function noise(
    k,
    frequency,
    delay,
    dur,
    volume,
    attack = 0.025,
    type = 'bandpass',
    { pink: usePink = false, pan = 0, q = 0.74 } = {}
  ) {
    const source = ctx.createBufferSource()
    source.buffer = usePink ? pinkBuffer : whiteBuffer
    source.loop = true
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = frequency
    f.Q.value = q
    source.connect(f)
    voice(k, source, f, delay, dur, volume, attack, pan)
  }

  function event(k) {
    switch (k) {
      case 'rain':
        noise(k, rand(1100, 1950), 0, 5.2, 0.24, 1.6, 'lowpass', { pink: true, pan: rand(-0.18, 0.18) })
        for (let j = 0; j < 20; j++) {
          const t = Math.random() * 1.38
          const p = rand(-0.62, 0.62)
          noise(k, rand(1350, 4000), t, 0.082, rand(0.02, 0.056), 0.003, 'bandpass', { pan: p })
          tone(k, rand(520, 1320), t, 0.085, 0.007, 0.002, rand(340, 600), 'sine', p)
        }
        return 1.32
      case 'thunder':
        for (let i = 0; i < 6; i++)
          noise(k, rand(58, 138), i * 0.34, rand(2.2, 5.2), 0.68, rand(0.12, 0.54), 'lowpass', {
            pink: true,
            pan: rand(-0.4, 0.4)
          })
        tone(k, 52, 0.21, 4.2, 0.044, 0.31, 30)
        return rand(29, 68)
      case 'wind':
        noise(k, rand(300, 620), 0, 8.2, 0.145, 3.3, 'lowpass', { pink: true, pan: rand(-0.35, 0.35) })
        noise(k, rand(1850, 2750), 0.8, 5.2, 0.024, 1.85, 'bandpass', {
          pink: true,
          pan: rand(-0.45, 0.45)
        })
        return rand(2.2, 3.5)
      case 'waves':
        noise(k, rand(210, 470), 0, 10.2, 0.36, 2.8, 'lowpass', { pink: true, pan: rand(-0.28, 0.28) })
        noise(k, rand(680, 1220), 1.8, 5.5, 0.09, 1.65, 'bandpass', { pink: true, pan: rand(-0.4, 0.4) })
        return rand(3.6, 5.4)
      case 'birds': {
        const p = rand(-0.55, 0.55)
        for (let i = 0; i < 4; i++)
          tone(k, rand(1460, 2200), i * 0.21, rand(0.13, 0.36), 0.022, 0.04, rand(1850, 2650), 'sine', p)
        return rand(11, 34)
      }
      case 'horn': {
        const p = rand(-0.5, 0.5)
        for (const n of [114, 171, 229]) tone(k, n, 0, 3.9, 0.028, 0.44, n * 0.982, 'sine', p)
        return rand(68, 164)
      }
      case 'city':
        noise(k, 255, 0, 9.2, 0.2, 3, 'lowpass', { pink: true })
        tone(k, rand(91, 106), 0, 6, 0.009, 2, 83)
        return rand(2.5, 4)
      case 'port':
        noise(k, 780, 0, 7.2, 0.09, 2, 'bandpass', { pink: true, pan: rand(-0.3, 0.3) })
        tone(k, 166, 0.5, 5, 0.013, 1.1, 161)
        for (let i = 0; i < 7; i++)
          noise(k, rand(480, 1180), i * 0.49, 0.69, 0.045, 0.1, 'bandpass', {
            pink: true,
            pan: rand(-0.5, 0.5)
          })
        return rand(2.2, 3.3)
      case 'page':
        noise(k, 1700, 0, 0.46, 0.11, 0.12, 'bandpass', { pan: -0.15 })
        noise(k, 2750, 0.15, 0.47, 0.09, 0.07, 'bandpass', { pan: 0.12 })
        break
      case 'pencil':
        for (let j = 0; j < 4; j++)
          noise(k, rand(2400, 4100), j * 0.105, 0.125, 0.055, 0.038, 'bandpass', { pan: rand(-0.18, 0.18) })
        break
      case 'cup':
        tone(k, 612, 0, 0.23, 0.072, 0.003, 612, 'sine', 0.14)
        tone(k, 1300, 0.004, 0.31, 0.036, 0.002, 1300, 'sine', 0.14)
        noise(k, 440, 0, 0.13, 0.24, 0.005, 'bandpass', { pan: 0.14 })
        break
      case 'tick':
        noise(k, 1900, 0, 0.055, 0.065, 0.002, 'bandpass', { pan: -0.22 })
        break
      case 'chime':
        for (const [i, hz] of [659, 494, 554, 415].entries())
          tone(k, hz, i * 0.45, 2.55, 0.06, 0.052, hz, 'sine', -0.22)
        break
      case 'breath':
        noise(k, 580, 0, 3.4, 0.095, 1.31, 'bandpass', { pink: true })
        noise(k, 440, 2, 2.2, 0.06, 0.72, 'bandpass', { pink: true })
        break
    }
  }

  function feltPiano(k, midi, delay, volume, dur, warmth) {
    const hz = midiHz(midi)
    const p = pitchPan(midi)
    const t = Math.max(0, delay + rand(-0.012, 0.016))
    const v = volume * rand(0.86, 1.12)
    filteredTone(k, hz, t, dur, v, {
      type: 'triangle',
      attack: 0.024,
      cutoff: (1950 + (midi - 55) * 32) * warmth,
      endCutoff: 480 * warmth,
      decay: 0.9,
      pan: p
    })
    tone(k, hz * 2.001, t, dur * 0.48, v * 0.19, 0.014, hz * 2.001, 'sine', p)
    noise(k, 380, t, 0.038, v * 0.14, 0.003, 'lowpass', { pink: true, pan: p })
  }

  function pluckNote(k, midi, delay, volume, dur, warmth) {
    const hz = midiHz(midi)
    const p = pitchPan(midi)
    const t = Math.max(0, delay + rand(-0.01, 0.014))
    const v = volume * rand(0.88, 1.12)
    filteredTone(k, hz, t, dur, v, {
      type: 'triangle',
      attack: 0.008,
      cutoff: 3200 * warmth,
      endCutoff: 640 * warmth,
      decay: 0.28,
      pan: p
    })
    tone(k, hz * 2, t, dur * 0.34, v * 0.22, 0.006, hz * 2, 'sine', p)
  }

  function rhodesNote(k, midi, delay, volume, dur, warmth) {
    const hz = midiHz(midi)
    const p = pitchPan(midi)
    const t = Math.max(0, delay + rand(-0.014, 0.018))
    const v = volume * rand(0.86, 1.14)
    filteredTone(k, hz, t, dur, v, {
      type: 'sine',
      attack: 0.015,
      cutoff: 2400 * warmth,
      endCutoff: 900 * warmth,
      decay: 0.65,
      pan: p
    })
    // Subtle tine bell overtone characteristic of warm electric pianos.
    tone(k, hz * 3.0, t, Math.min(0.65, dur * 0.26), v * 0.12 * warmth, 0.004, hz * 2.996, 'sine', p)
    tone(k, hz * 2.002, t, dur * 0.44, v * 0.15, 0.012, hz * 2.002, 'sine', p)
  }

  function lofiKey(k, midi, delay, volume, dur, warmth) {
    const hz = midiHz(midi)
    const p = pitchPan(midi)
    const t = Math.max(0, delay + rand(-0.016, 0.02))
    const v = volume * rand(0.85, 1.12)
    const drift = rand(-7, 7)
    filteredTone(k, hz, t, dur, v, {
      type: 'triangle',
      attack: 0.032,
      cutoff: 1220 * warmth,
      endCutoff: 420 * warmth,
      decay: 1.1,
      detune: rand(-4, 4),
      drift,
      pan: p
    })
    filteredTone(k, hz * 2, t, dur * 0.55, v * 0.14, {
      type: 'sine',
      attack: 0.02,
      cutoff: 1400 * warmth,
      endCutoff: 520 * warmth,
      decay: 0.6,
      detune: -3,
      drift: -drift * 0.6,
      pan: p
    })
  }

  function celestaNote(k, midi, delay, volume, dur, warmth) {
    const hz = midiHz(midi)
    const p = pitchPan(midi)
    const t = Math.max(0, delay + rand(-0.01, 0.014))
    const v = volume * rand(0.88, 1.12)
    tone(k, hz, t, dur, v, 0.008, hz, 'sine', p)
    tone(k, hz * 2, t, dur * 0.52, v * 0.22 * warmth, 0.006, hz * 2, 'sine', p)
    tone(k, hz * 4.004, t, Math.min(0.8, dur * 0.22), v * 0.065 * warmth, 0.004, hz * 4, 'sine', p)
  }

  function padNote(k, midi, delay, volume, dur, warmth) {
    const hz = midiHz(midi)
    const p = pitchPan(midi)
    for (const det of [-5.5, 5.5])
      filteredTone(k, hz, delay, dur, volume * 0.55, {
        type: 'triangle',
        attack: 0.92,
        cutoff: 920 * warmth,
        endCutoff: 520 * warmth,
        decay: dur * 0.8,
        detune: det,
        drift: -det * 0.4,
        pan: p + det * 0.02
      })
  }

  function pickMelody(motif, scale, restChance, n) {
    if (n > 0 && Math.random() < restChance) return []
    const out = [...motif]
    if (n > 0 && Math.random() < 0.35 && out.length) {
      const idx = Math.floor(Math.random() * out.length)
      const scaleIdx = scale.findIndex((x) => x >= out[idx])
      if (scaleIdx >= 0) {
        const next =
          scale[Math.min(scale.length - 1, Math.max(0, scaleIdx + (Math.random() < 0.5 ? 1 : -1)))]
        out[idx] = next
      }
    }
    return out
  }

  function bar(k, n, { song: choice = 'auto', sky, quiet = false } = {}) {
    const song = pickSong(choice, k, n, sky)
    const { chord, motif, step, turn } = barData(song, n)
    const beat = song.bar / 4
    const soft = quiet || sky?.phase === 'night' || ['rain', 'storm'].includes(sky?.weather)
    const warmth = soft ? 0.78 : 1
    const lead = pickMelody(
      motif,
      song.scale,
      quiet ? Math.min(0.65, song.restChance + 0.18) : song.restChance,
      n
    )
    // Occasional gentle chord inversion after the first full pass.
    const voicing =
      turn > 0 && step % 2 === 1 && chord.length >= 4
        ? [chord[0], chord[2], chord[3], chord[1] + 12]
        : chord

    switch (song.style) {
      case 'piano': {
        const pattern = step % 2 === 0 ? [0, 1, 2, 3, 2, 1] : [0, 2, 1, 3, 2, 0]
        pattern.forEach((idx, j) =>
          feltPiano(k, voicing[idx % voicing.length], j * (song.bar / 6), 0.088, 3.4, warmth)
        )
        lead.forEach((m, j) => feltPiano(k, m, j * (beat * 1.28) + 0.04, 0.078, 3.1, warmth))
        break
      }
      case 'pluck': {
        const arp = [0, 1, 2, 3, 2, 1, 2, 3]
        arp.forEach((idx, j) =>
          pluckNote(k, voicing[idx % voicing.length], j * (beat / 2), 0.072, 2.2, warmth)
        )
        lead.forEach((m, j) => pluckNote(k, m, j * beat + beat * 0.25, 0.076, 2.4, warmth))
        break
      }
      case 'jazz': {
        const walk = [chord[0] - 12, chord[1] - 12, chord[2] - 12, chord[0] - 12 + (step % 2 ? 2 : -2)]
        walk.forEach((m, j) => {
          filteredTone(k, midiHz(m), j * beat + rand(-0.008, 0.01), beat * 1.45, 0.135, {
            type: 'triangle',
            attack: 0.018,
            cutoff: 620 * warmth,
            endCutoff: 280,
            decay: 0.42,
            pan: -0.18
          })
          if (!quiet)
            noise(k, 6100, j * beat + beat * 0.66, 0.18, rand(0.022, 0.036), 0.016, 'bandpass', {
              pan: 0.24
            })
        })
        for (const t of [beat * 0.66, beat * 2.0])
          chord.slice(1).forEach((m, j) => rhodesNote(k, m, t + j * 0.024, 0.055, 2.25, warmth))
        lead.forEach((m, j) => rhodesNote(k, m, beat * (1.33 + j * 0.92), 0.062, 1.9, warmth))
        break
      }
      case 'lofi': {
        chord.forEach((m, j) => lofiKey(k, m, j * 0.032, 0.064, song.bar * 1.22, warmth))
        if (!quiet) {
          for (const t of [0, beat * 2, beat * 2.52]) tone(k, 112, t, 0.32, 0.105, 0.008, 40, 'sine', 0)
          for (const t of [beat, beat * 3])
            noise(k, 1550, t, 0.24, 0.068, 0.007, 'bandpass', { pink: true, pan: rand(-0.08, 0.08) })
          for (let j = 0; j < 8; j++)
            noise(k, 5200, j * (beat / 2) + (j % 2 ? 0.025 : 0), 0.075, 0.019, 0.006, 'bandpass', {
              pan: 0.2
            })
        }
        // Soft vinyl crackle flecks for authentic warm tape feel.
        for (let c = 0; c < 3; c++)
          noise(k, rand(2600, 5400), rand(0, song.bar), 0.014, rand(0.008, 0.016), 0.001, 'bandpass', {
            pan: rand(-0.5, 0.5)
          })
        lead.forEach((m, j) => lofiKey(k, m - 12, beat * (0.75 + j * 1.08), 0.066, 2.1, warmth))
        break
      }
      case 'celesta': {
        voicing.forEach((m, j) => celestaNote(k, m + 12, j * (beat * 0.92), 0.058, 3.6, warmth))
        lead.forEach((m, j) => celestaNote(k, m, beat * (0.5 + j * 1.15), 0.064, 3.2, warmth))
        break
      }
      case 'ambient': {
        voicing.forEach((m, j) => padNote(k, m, j * 0.12, 0.048, song.bar * 1.38, warmth))
        lead.forEach((m, j) => celestaNote(k, m, beat * (1.2 + j * 1.4), 0.042, 4.2, warmth * 0.85))
        break
      }
    }
    return song.bar
  }

  return { event, bar }
}
