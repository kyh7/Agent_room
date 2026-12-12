import * as T from 'three'
import { city, canvas, texture, gradient, disk, junk, star, random } from './art.js'
import { glassWeather } from './weather.js'
import { hkDate } from './life.js'

const { smoothstep, lerp } = T.MathUtils
const landmarks = [
  [276, 337],
  [493, 174],
  [717, 382],
  [1060, 201],
  [1427, 350],
  [1560, 287]
]
const w = 1800,
  h = 900
export function moonPhase(now) {
  const cycles = (now - Date.UTC(2000, 0, 6, 18, 14)) / (29.530588853 * 86400000)
  return cycles - Math.floor(cycles)
}
function moon(c, x, y) {
  const a = moonPhase(Date.now()) * Math.PI * 2
  c.save()
  c.translate(x, y)
  c.scale(Math.sin(a) < 0 ? -1 : 1, 1)
  disk(c, 0, 0, 54, '#fff3ba1a')
  c.beginPath()
  for (let i = 0; i <= 108; i++) c.lineTo(Math.sqrt(54 ** 2 - (i - 54) ** 2), i - 54)
  for (let i = 108; i >= 0; i--) c.lineTo(Math.cos(a) * Math.sqrt(54 ** 2 - (i - 54) ** 2), i - 54)
  c.shadowBlur = 31
  c.shadowColor = '#ffdf92'
  c.fillStyle = '#fff3ca'
  c.fill()
  c.restore()
}
function halo(c, x, y, r, col) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, col)
  g.addColorStop(1, col.slice(0, 7) + '00')
  disk(c, x, y, r, g)
}
function vessel(c, x, y, ferry, t) {
  c.save()
  c.translate(x, y + 3 * Math.sin(t * 0.86))
  c.scale(ferry ? 1 : -1, 1)
  c.fillStyle = '#eeeff0'
  c.fillRect(-80, -39, 160, 21)
  c.fillStyle = ferry ? '#106260' : '#5e6d92'
  c.fillRect(-77, -21, 154, 14)
  c.beginPath()
  c.moveTo(-96, -8)
  c.lineTo(96, -8)
  c.lineTo(78, 10)
  c.lineTo(-75, 10)
  c.fill()
  c.fillStyle = '#f0debd'
  c.fillRect(-48, -52, 89, 13)
  c.fillStyle = '#213553'
  c.fillRect(-86, -43, 172, 5)
  c.fillRect(0, -70, 5, 20)
  disk(c, 2, -69, 4, '#ff8775')
  c.fillStyle = '#ffda8c'
  for (let k = -7; k <= 7; k++) c.fillRect(k * 10, -34, 6, 10)
  if (ferry) star(c, 0, 0, 9, '#fff', 5, 0.51)
  for (let i = 0; i < 13; i++) c.fillRect(36 * Math.sin(i + t) + i * 3 - 38, 15 + i * 3, 38 - i * 2, 1.6)
  c.restore()
}
function skyDetails(c, t, s) {
  const rand = random(218)
  const clear = 1 - s.wet * 0.75 - s.fog * 0.83 - s.snow * 0.5
  c.globalAlpha = s.night * clear
  for (let i = 0; i < 185; i++) {
    c.globalAlpha = s.night * clear * (0.7 + 0.3 * Math.sin(i + t * (0.45 + rand())))
    star(c, rand() * w, rand() * 490, i % 13 ? 2 + rand() * 2 : 7, '#fff2c1')
  }
  c.globalAlpha = clear * s.night
  moon(c, s.moonX, 231 - 82 * Math.sin(((s.moonX - 260) / 1220) * Math.PI))
  c.globalAlpha = clear * (1 - s.night)
  halo(c, s.sunX, s.sunY, 208, '#ffe899c2')
  disk(c, s.sunX, s.sunY, 68, '#fff3c3')
  for (let i = 0; i < 11; i++) {
    const x = ((i * 397 + s.wind * (0.6 + rand())) % 2400) - 360
    c.globalAlpha = 0.1 + 0.19 * s.wet + 0.18 * s.fog
    for (let j = 0; j < 5; j++)
      disk(
        c,
        x + j * 54,
        61 + ((i * 133) % 317) + 17 * Math.sin(j + i),
        47 + 26 * rand(),
        s.night > 0.5 ? '#8ea4cf55' : '#fff7edab'
      )
  }
  if (t % 152 < 33) {
    c.globalAlpha = clear * s.night * (0.58 + 0.42 * Math.cos(t * 3))
    const x = (t % 152) * 58
    disk(c, x, 87 + x * 0.036, 4, '#ff634f')
    disk(c, x - 15, 87 + x * 0.036, 3, '#fff')
  }
  if (t % 97 < 22) {
    c.globalAlpha = clear * s.dawn
    c.strokeStyle = '#303d62'
    c.lineWidth = 4
    for (let i = 0; i < 5; i++) {
      const x = (t % 97) * 96 - i * 38,
        y = 236 - i * 18 + Math.sin(i * 2) * 32,
        f = Math.sin(t * 4 + i) * 11
      c.beginPath()
      c.moveTo(x - 18, y - f)
      c.quadraticCurveTo(x - 6, y - 5, x, y + 4)
      c.quadraticCurveTo(x + 5, y - 7, x + 18, y - f)
      c.stroke()
    }
  }
  c.globalAlpha = 1
}
function lightShow(c, t, a) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const [i, [x, y]] of landmarks.entries()) {
    const color = ['#79f8e6', '#bd93ff', '#ffd38d'][i % 3]
    const beam = c.createLinearGradient(x, y, x, 0)
    beam.addColorStop(0, color)
    beam.addColorStop(1, color + '00')
    c.globalAlpha = a * (0.2 + 0.18 * Math.sin(t * 1.6 + i))
    c.fillStyle = beam
    const end = x + 495 * Math.sin(t * 0.52 + i)
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(end - 51, -5)
    c.lineTo(end + 51, -5)
    c.fill()
    c.fillStyle = color
    c.fillRect(x - 23, y + 21, 46, 651 - y)
  }
  c.restore()
}
export function skyWeights(hour) {
  const morning = smoothstep(hour, 5.55, 6.55)
  const noon = smoothstep(hour, 7.4, 9.5)
  const evening = smoothstep(hour, 15.95, 17.82)
  const late = smoothstep(hour, 18.15, 19.98)
  return { night: 1 - morning + late, dawn: morning - noon, day: noon - evening, dusk: evening - late }
}
export function harbour(scene, window, glass) {
  const c = canvas(w, h),
    layers = {},
    map = texture(c),
    water = canvas(w, 222),
    wetBlur = canvas(450, 225)
  const mistDay = new T.Color('#d4dbe6'),
    mistNight = new T.Color('#899dbb'),
    mistColor = new T.Color()
  const weather = glassWeather(scene, window)
  glass.material.map = map
  let s,
    goal,
    last = -1,
    show = -1,
    shown = '',
    ferryAt = 18,
    cruiseAt = 79
  function setSky({ hour, minute, weather }) {
    const wet = weather === 'rain' || weather === 'storm'
    const position = hour >= 12 ? hour - 18 : hour + 6
    goal = {
      ...skyWeights(hour),
      wet: +wet,
      storm: +(weather === 'storm'),
      fog: +(weather === 'fog'),
      snow: +(weather === 'snow'),
      sunX: 1420 - (hour - 6) * 86,
      sunY: 143 + Math.min(1, Math.abs(hour - 12) / 6) ** 2 * 208,
      moonX: 1460 - position * 88
    }
    if (!s) s = { ...goal, wind: 0 }
    const date = hkDate(Date.now()).toISOString().slice(0, 10)
    if (minute === 1200 && shown !== date) {
      show = 0
      shown = date
    } else if (minute !== 1200) show = -1
  }
  function update(dt, time, settings, feedback, visible) {
    for (const k in goal) s[k] = T.MathUtils.damp(s[k], goal[k], 1.45, dt)
    if (show === 0) feedback.show()
    if (show >= 0) show += dt
    const t = settings.motion ? time : 0
    if (settings.motion) s.wind += dt * (6 + 15 * s.wet + 9 * s.storm + 2 * Math.sin(t * 0.08))
    weather.update(dt, s, settings, feedback)
    const interval = settings.eco ? 0.133 : 0.066
    if (!visible || (time - last < interval && s.flash < 0.01)) return
    const delta = Math.min(0.2, time - last)
    last = time

    const phases = ['night', 'dawn', 'day', 'dusk'].filter((k) => s[k] > 0.001)
    for (const k of phases) layers[k] ??= city(k)
    function blend(paint) {
      let weight = 0
      for (const k of phases) {
        weight += s[k]
        c.globalAlpha = s[k] / weight
        paint(layers[k])
      }
      c.globalAlpha = 1
    }
    blend(({ sky }) => {
      c.fillStyle = gradient(c, 0, 680, ...sky)
      c.fillRect(0, 0, w, h)
    })
    skyDetails(c, t, s)
    blend(({ far }) => c.drawImage(far, 0, 0))
    const { floors } = layers[phases[0]]
    for (const [i, [x, y]] of floors.entries()) {
      c.globalAlpha = s.night * smoothstep(Math.sin(i * 3.59 + t * (0.049 + 0.008 * (i % 8))), -0.16, 0.16)
      c.fillStyle = '#162653'
      c.fillRect(x, y, 4, 5)
    }
    for (const [i, [x, y]] of landmarks.entries()) {
      c.globalAlpha = (0.45 + 0.55 * s.night) * (0.55 + 0.45 * Math.cos(i + t * (1 + i * 0.101)))
      disk(c, x, y - 3, 4, '#ff594c')
      halo(c, x, y - 3, 24, '#ff594caa')
    }
    c.globalAlpha = 1
    if (show >= 0 && show < 52 && settings.motion)
      lightShow(c, show, smoothstep(show, 0, 4) * (1 - smoothstep(show, 46, 52)))
    const mist = '#' + mistColor.copy(mistDay).lerp(mistNight, s.night).getHexString()
    function veil(color, amount) {
      c.globalAlpha = amount
      c.fillStyle = color
      c.fillRect(0, 0, w, h)
      c.globalAlpha = 1
    }
    veil(mist, 0.75 * s.fog + 0.135 * s.snow)
    blend(({ near }) => c.drawImage(near, 0, 0))
    water.drawImage(c.canvas, 0, 678, w, 222, 0, 0, w, 222)
    const slice = settings.eco ? 6 : 3
    for (let y = 0; y < 222; y += slice) {
      const shift =
        (4 + (10 * y) / 222) * (Math.sin(0.12 * y + t * 1.5) + 0.57 * Math.cos(0.43 * y - t * 1.16))
      c.drawImage(water.canvas, 0, y, w, slice, shift, 678 + y, w, slice)
    }
    c.globalAlpha = 0.48 * s.fog
    c.fillStyle = gradient(c, 530, 306, mist + '00', mist, mist + '00')
    c.fillRect(0, 530, w, 306)
    c.globalAlpha = 1
    c.save()
    c.translate(Math.sin(t * 0.061) * 55, Math.sin(t) * 2)
    junk(c)
    c.restore()
    if (t > ferryAt + 69) ferryAt = t + 70 + Math.random() * 135
    if (t > cruiseAt + 53) cruiseAt = t + 85 + Math.random() * 155
    if (t > ferryAt) vessel(c, (t - ferryAt) * 30 - 110, 837, true, t)
    if (t > cruiseAt) vessel(c, 1910 - (t - cruiseAt) * 39, 738, false, t)
    if (s.wet > 0.001) {
      wetBlur.drawImage(c.canvas, 0, 0, 450, 225)
      c.globalAlpha = s.wet * 0.84
      c.drawImage(wetBlur.canvas, 0, 0, w, h)
      veil('#344569', s.wet * 0.24 + s.storm * 0.26)
      c.globalAlpha = s.wet * (0.16 + s.night * 0.46)
      for (let n = 0; n < 46; n++)
        halo(
          c,
          (n * 317) % 1800,
          646 - 86 * Math.cos(n * 4),
          19 + (n % 4) * 11,
          ['#ffcd81aa', '#adc8ffaa', '#ffadaaaa'][n % 3]
        )
      c.globalAlpha = 1
    }
    veil('#ddeaff', s.flash * 0.42)
    weather.draw(c, s, t, settings.motion ? delta : 0)
    map.needsUpdate = true
  }
  return {
    setSky,
    update,
    snow: weather.snow,
    rain: weather.rain,
    get weights() {
      return s
    }
  }
}
