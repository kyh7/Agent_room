import { options } from './preferences.js'
export const groups = {
  自然环境: { rain: '雨打玻璃', thunder: '远雷', waves: '海浪', wind: '微风与树叶', birds: '晨鸟' },
  城市环境: { horn: '远处船鸣', city: '城市低鸣', port: '维港夜色' },
  室内生活: {
    page: '翻书',
    pencil: '铅笔',
    cup: '放下杯子',
    tick: '挂钟',
    chime: '整点报时',
    breath: '呼吸'
  },
  背景音乐: { piano: '柔和钢琴', jazz: '轻爵士', lofi: 'Lo-fi' }
}
export const tracks = Object.assign({}, ...Object.values(groups))
const home = ['page', 'pencil', 'cup', 'breath']
const recipes = {
  study: ['雨夜书房', ['rain', 'page', 'piano']],
  pier: ['维港深夜', ['waves', 'horn', 'jazz']],
  winter: ['冬日暖屋', ['wind', ...home, 'piano']],
  dawn: ['清晨时光', ['birds', 'wind', 'page']],
  quiet: ['安静陪伴', home]
}
const key = 'bule.sound.v1'
const musical = (k) => Object.hasOwn(groups['背景音乐'], k)
const kinds = Object.keys(tracks)
export function mixPrefs(raw) {
  const channels = {}
  for (const k of kinds) {
    const old = raw?.channels?.[k]
    const volume = old?.volume
    channels[k] = {
      on: typeof old?.on === 'boolean' ? old.on : !['chime', 'tick', 'jazz', 'lofi'].includes(k),
      volume: Number.isFinite(volume) && volume >= 0 && volume <= 1 ? volume : musical(k) ? 0.66 : 0.54
    }
  }
  return {
    channels,
    muted: raw?.muted === true,
    auto: raw?.auto !== false,
    preset: Object.hasOwn(recipes, raw?.preset) ? raw.preset : 'custom'
  }
}
export function selectPreset(mix, s, k) {
  mix.preset = k
  if (k === 'custom') {
    mix.auto = false
    return
  }
  const list = recipes[k][1]
  mix.auto = false
  mix.muted = false
  for (const name of kinds) mix.channels[name].on = list.includes(name)
  s.music = list.some(musical)
  s.ambience = list.some((n) => !musical(n))
}
export function levels(s, mix, sky, night) {
  const wet = ['rain', 'storm'].includes(sky.weather)
  const dark = sky.phase === 'night'
  const fog = sky.weather === 'fog'
  const weights = {
    rain: +wet,
    thunder: +(sky.weather === 'storm'),
    waves: dark ? 0.63 : 0.32,
    wind: wet ? 0.43 : 0.78,
    birds: +(sky.phase === 'dawn' && !wet),
    horn: fog ? 1 : dark ? 0.53 : 0.2,
    city: dark ? 0.33 : 0.62,
    port: +dark
  }
  const active = {}
  for (const [k, track] of Object.entries(mix.channels)) {
    const enabled = musical(k) ? s.music : s.ambience
    active[k] = track.on && enabled ? track.volume * (mix.auto ? (weights[k] ?? 1) : 1) : 0
    if (night && night.lullaby !== 'same') active[k] = night.lullaby === k ? night.gain : 0
  }
  return active
}
export function mixer(data) {
  let raw
  try {
    raw = JSON.parse(localStorage.getItem(key))
  } catch {}
  const mix = mixPrefs(raw)
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify(mix))
    } catch {}
  }
  function enable(group) {
    const keys = kinds.filter((k) => musical(k) === (group === 'music'))
    if (!keys.some((k) => mix.channels[k].on)) {
      for (const k of group === 'music' ? ['piano'] : home.concat(['waves', 'wind', 'rain']))
        mix.channels[k].on = true
    }
    mix.muted = false
  }
  function input(field) {
    const s = data.settings
    const { mix: k, channel } = field.dataset
    if (k === 'preset') selectPreset(mix, s, field.value)
    else if (k === 'master') s.volume = +field.value
    else if (k === 'auto') {
      mix.auto = field.checked
      mix.preset = 'custom'
    } else if (k === 'muted') mix.muted = field.checked
    else if (k === 'music' || k === 'ambience') {
      s[k] = field.checked
      if (s[k]) enable(k)
      mix.preset = 'custom'
    } else if (channel) {
      const track = mix.channels[channel]
      const group = musical(channel) ? 'music' : 'ambience'
      if (k === 'volume') track.volume = +field.value
      else {
        track.on = field.checked
        if (track.on) {
          s[group] = true
          mix.muted = false
        }
        if (!kinds.some((n) => musical(n) === musical(channel) && mix.channels[n].on)) s[group] = false
      }
      mix.preset = 'custom'
    }
    persist()
  }
  const slider = (k, v, label, extra = '') =>
    `<input type="range" aria-label="${label}" data-mix="${k}" ${extra} min="0" max="1" step=".01" value="${v}">`
  const check = (k, value, extra = '') =>
    `<input type="checkbox" data-mix="${k}" ${extra} ${value ? 'checked' : ''}>`
  function panel() {
    const s = data.settings
    const presets = {
      ...Object.fromEntries(Object.entries(recipes).map(([k, [v]]) => [k, v])),
      custom: '自定义'
    }
    return (
      `<div class="prefs">
    <label class="row">声音预设<select data-mix="preset">${options(presets, mix.preset)}</select></label>
    <label class="row">总音量${slider('master', s.volume, '总音量')}</label>
    <label class="row">全部静音${check('muted', mix.muted)}</label>
    <label class="row">环境与生活声${check('ambience', s.ambience)}</label>
    <label class="row">背景音乐${check('music', s.music)}</label>
    <label class="row">随天气和时间调整${check('auto', mix.auto)}</label>
    <p class="hint">联动时，雨声、雷声和鸟鸣等会等到对应的天气或时段才响起。生活声跟随小屋动作。</p></div>` +
      Object.entries(groups)
        .map(
          ([label, items]) =>
            `<details class="prefs" ${label === '自然环境' ? 'open' : ''}><summary>${label}</summary>${Object.entries(
              items
            )
              .map(([name, title]) => {
                const attr = 'data-channel="' + name + '"'
                const c = mix.channels[name]
                return `<div class="row"><label class="track">${check('on', c.on, attr)}${title}</label>${slider('volume', c.volume, title + '音量', attr)}</div>`
              })
              .join('')}</details>`
        )
        .join('')
    )
  }
  return { mix, panel, input, enable, persist }
}
