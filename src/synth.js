// Voices share a noise buffer, with independent offsets, filtering and envelopes.
export function synthesizer(ctx, buses) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 13, ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1
  function voice(k, source, output, delay, length, volume, attack) {
    const at = ctx.currentTime + delay
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.00001, at)
    gain.gain.linearRampToValueAtTime(volume, at + attack)
    gain.gain.exponentialRampToValueAtTime(0.00001, at + length)
    output.connect(gain).connect(buses[k])
    if (source.buffer) source.start(at, Math.random() * buffer.duration)
    else source.start(at)
    source.stop(at + length + 0.05)
  }
  function tone(k, hz, delay, length, volume, attack = 0.032, end = hz, type = 'sine') {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(hz, ctx.currentTime + delay)
    osc.frequency.exponentialRampToValueAtTime(end, ctx.currentTime + delay + length * 0.76)
    voice(k, osc, osc, delay, length, volume, attack)
  }
  function noise(k, frequency, delay, length, volume, attack = 0.025, type = 'bandpass') {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = frequency
    f.Q.value = 0.74
    source.connect(f)
    voice(k, source, f, delay, length, volume, attack)
  }
  const rand = (a, b) => a + (b - a) * Math.random()
  function event(k) {
    switch (k) {
      case 'rain':
        noise(k, rand(1200, 2300), 0, 5, 0.145, 1.65, 'lowpass')
        for (let j = 0; j < 24; j++) {
          const t = Math.random() * 1.38
          noise(k, rand(1350, 4200), t, 0.086, rand(0.025, 0.065), 0.003)
          tone(k, rand(520, 1360), t, 0.09, 0.009, 0.002, rand(340, 610))
        }
        return 1.32
      case 'thunder':
        for (let i = 0; i < 6; i++)
          noise(k, rand(60, 144), i * 0.34, rand(2, 5), 0.52, rand(0.12, 0.54), 'lowpass')
        tone(k, 55, 0.21, 4, 0.044, 0.31, 31)
        return rand(29, 68)
      case 'wind':
        noise(k, rand(350, 680), 0, 8, 0.088, 3.4, 'lowpass')
        noise(k, rand(2050, 3000), 0.8, 5, 0.021, 1.85)
        return rand(2.2, 3.5)
      case 'waves':
        noise(k, rand(220, 500), 0, 10, 0.23, 2.8, 'lowpass')
        noise(k, rand(710, 1270), 1.8, 5.4, 0.065, 1.67)
        return rand(3.6, 5.4)
      case 'birds':
        for (let i = 0; i < 4; i++)
          tone(k, rand(1460, 2200), i * 0.21, rand(0.13, 0.36), 0.024, 0.043, rand(1850, 2650))
        return rand(11, 34)
      case 'horn':
        for (const n of [114, 171, 229]) tone(k, n, 0, 3.8, 0.029, 0.41, n * 0.98)
        return rand(68, 164)
      case 'city':
        noise(k, 275, 0, 9, 0.128, 3, 'lowpass')
        tone(k, rand(91, 106), 0, 6, 0.009, 2, 83)
        return rand(2.5, 4)
      case 'port':
        noise(k, 811, 0, 7, 0.059, 2)
        tone(k, 166, 0.5, 5, 0.013, 1.1, 161)
        for (let i = 0; i < 7; i++) noise(k, rand(500, 1200), i * 0.49, 0.69, 0.037, 0.1)
        return rand(2.2, 3.3)
      case 'page':
        noise(k, 1700, 0, 0.46, 0.113, 0.12)
        noise(k, 2800, 0.15, 0.47, 0.094, 0.07)
        break
      case 'pencil':
        for (let j = 0; j < 4; j++) noise(k, rand(2400, 4200), j * 0.105, 0.125, 0.057, 0.038)
        break
      case 'cup':
        tone(k, 612, 0, 0.23, 0.075, 0.003)
        tone(k, 1300, 0.004, 0.31, 0.039, 0.002)
        noise(k, 440, 0, 0.13, 0.26, 0.005)
        break
      case 'tick':
        noise(k, 1900, 0, 0.055, 0.067, 0.002)
        break
      case 'chime':
        for (const [i, hz] of [659, 494, 554, 415].entries()) tone(k, hz, i * 0.45, 2.55, 0.061, 0.052)
        break
      case 'breath':
        noise(k, 630, 0, 3.4, 0.066, 1.31)
        noise(k, 480, 2, 2.2, 0.041, 0.72)
        break
    }
  }
  const chords = [
    [48, 55, 64, 71],
    [45, 52, 60, 67],
    [41, 48, 57, 64],
    [43, 50, 59, 65],
    [40, 47, 55, 62],
    [45, 52, 59, 64],
    [38, 45, 53, 60],
    [43, 50, 57, 62]
  ]
  const melody = [
    [76, 79, 83],
    [81, 76],
    [72, 76, 79],
    [74, 71],
    [67, 71, 74],
    [72, 76],
    [69, 72, 76],
    [74, 71]
  ]
  function bar(k, n) {
    const i = n % 8,
      chord = chords[i]
    function note(midi, delay, volume, length = 3.45) {
      const hz = 440 * 2 ** ((midi - 69) / 12)
      tone(k, hz, delay, length, volume, 0.022)
      tone(k, hz * 2.001, delay, length * 0.53, volume * 0.23, 0.01)
      if (k === 'piano') tone(k, hz * 3.01, delay, length * 0.19, volume * 0.074, 0.006)
    }
    if (k === 'piano') {
      for (const [j, index] of [0, 1, 2, 3, 2, 1].entries()) note(chord[index], j * 0.52, 0.101)
      melody[i].forEach((m, j) => note(m, j * 1.04, 0.081))
    } else if (k === 'jazz') {
      for (const [j, index] of [0, 1, 2, 1].entries()) {
        note(chord[index] - 12, j * 0.78, 0.149, 1.78)
        noise(k, 6300, j * 0.78 + 0.51, 0.22, 0.04, 0.021)
      }
      for (const t of [0.51, 1.56]) chord.slice(1).forEach((m) => note(m, t, 0.061, 2.1))
      note(melody[i][0], 2.07, 0.064, 1.7)
    } else {
      chord.forEach((m, j) => note(m, j * 0.028, 0.071, 4.15))
      for (const t of [0, 1.56, 1.98]) tone(k, 118, t, 0.36, 0.112, 0.01, 42)
      for (const t of [0.78, 2.34]) noise(k, 1700, t, 0.31, 0.088, 0.009)
      for (let j = 0; j < 8; j++) noise(k, 5500, j * 0.39 + rand(0, 0.023), 0.092, 0.024, 0.008)
      note(melody[i].at(-1) - 12, 1.17, 0.073, 2)
    }
  }
  return { event, bar }
}
