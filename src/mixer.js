import { options } from './preferences.js'
import { songs, songOptions } from './songs.js'
import { loopModes } from './local-audio.js'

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
  背景音乐: { piano: '柔和钢琴', jazz: '轻爵士', lofi: 'Lo-fi', local: '本地音乐' }
}
export const tracks = Object.assign({}, ...Object.values(groups))
export const synthMusicKeys = ['piano', 'jazz', 'lofi']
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
const escapeHtml = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  )

function parseChannels(raw) {
  const channels = {}
  for (const k of kinds) {
    const old = raw?.[k]
    const volume = old?.volume
    channels[k] = {
      on: typeof old?.on === 'boolean' ? old.on : !['chime', 'tick', 'jazz', 'lofi', 'local'].includes(k),
      volume: Number.isFinite(volume) && volume >= 0 && volume <= 1 ? volume : musical(k) ? 0.66 : 0.54
    }
  }
  return channels
}
function parseCustom(raw) {
  if (!raw || typeof raw !== 'object') return null
  return {
    channels: parseChannels(raw.channels),
    song: Object.hasOwn(songOptions, raw.song) ? raw.song : 'auto',
    auto: raw.auto !== false,
    muted: raw.muted === true,
    music: typeof raw.music === 'boolean' ? raw.music : undefined,
    ambience: typeof raw.ambience === 'boolean' ? raw.ambience : undefined,
    volume: Number.isFinite(raw.volume) && raw.volume >= 0 && raw.volume <= 1 ? raw.volume : undefined
  }
}
function snapshot(mix, s) {
  return {
    channels: Object.fromEntries(kinds.map((k) => [k, { ...mix.channels[k] }])),
    song: mix.song,
    auto: mix.auto,
    muted: mix.muted,
    music: s?.music,
    ambience: s?.ambience,
    volume: s?.volume
  }
}
export function mixPrefs(raw) {
  return {
    channels: parseChannels(raw?.channels),
    muted: raw?.muted === true,
    auto: raw?.auto !== false,
    preset: Object.hasOwn(recipes, raw?.preset) ? raw.preset : 'custom',
    song: Object.hasOwn(songOptions, raw?.song) ? raw.song : 'auto',
    custom: parseCustom(raw?.custom)
  }
}
export function selectPreset(mix, s, k) {
  if (mix.preset === 'custom' && k !== 'custom') mix.custom = snapshot(mix, s)
  mix.preset = k
  if (k === 'custom') {
    if (mix.custom) {
      for (const name of kinds) Object.assign(mix.channels[name], mix.custom.channels[name])
      mix.song = mix.custom.song
      mix.auto = mix.custom.auto
      mix.muted = mix.custom.muted
      if (typeof mix.custom.music === 'boolean') s.music = mix.custom.music
      if (typeof mix.custom.ambience === 'boolean') s.ambience = mix.custom.ambience
      if (Number.isFinite(mix.custom.volume)) s.volume = mix.custom.volume
    } else {
      mix.auto = false
      mix.custom = snapshot(mix, s)
    }
    return
  }
  const list = recipes[k][1]
  mix.auto = false
  mix.muted = false
  mix.song = 'auto'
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
export function mixer(data, local) {
  let raw
  try {
    raw = JSON.parse(localStorage.getItem(key))
  } catch {}
  const mix = mixPrefs(raw)
  function persist() {
    if (mix.preset === 'custom') mix.custom = snapshot(mix, data.settings)
    try {
      localStorage.setItem(key, JSON.stringify(mix))
    } catch {}
  }
  function enable(group) {
    const keys = kinds.filter((k) => musical(k) === (group === 'music'))
    if (!keys.some((k) => mix.channels[k].on)) {
      const defaults =
        group === 'music' ? (local?.count ? ['local'] : ['piano']) : home.concat(['waves', 'wind', 'rain'])
      for (const k of defaults) mix.channels[k].on = true
    }
    mix.muted = false
  }
  function selectSong(choice) {
    if (!Object.hasOwn(songOptions, choice)) return
    mix.song = choice
    if (choice !== 'auto' && songs[choice]) {
      const bus = songs[choice].bus
      for (const k of synthMusicKeys) mix.channels[k].on = k === bus
      data.settings.music = true
      mix.muted = false
      mix.preset = 'custom'
    }
    persist()
  }
  function activateLocal() {
    const wasLocal = mix.channels.local.on
    mix.channels.local.on = true
    if (!wasLocal) for (const k of synthMusicKeys) mix.channels[k].on = false
    data.settings.music = true
    mix.muted = false
    mix.preset = 'custom'
    persist()
  }
  function input(field) {
    const s = data.settings
    const { mix: k, channel } = field.dataset
    if (k === 'preset') selectPreset(mix, s, field.value)
    else if (k === 'song') selectSong(field.value)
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
  function localSection() {
    if (!local) return ''
    const items = local.list()
    const current = local.current()
    const listHtml = items.length
      ? `<div class="localNow">
          <div class="localTitle" title="${escapeHtml(current?.name || '')}">${escapeHtml(current?.name || '未选择曲目')}</div>
          <div class="localControls">
            <button type="button" class="simple" data-local="prev" title="上一首">上一首</button>
            <button type="button" class="simple" data-local="toggle" title="${local.paused ? '播放' : '暂停'}">${local.paused ? '播放' : '暂停'}</button>
            <button type="button" class="simple" data-local="next" title="下一首">下一首</button>
            <button type="button" class="simple" data-local="loop" title="切换播放模式">${loopModes[local.loop]}</button>
          </div>
        </div>
        <div class="playlist">${items
          .map(
            (t) =>
              `<div class="playlistItem${t.id === current?.id ? ' active' : ''}"><button type="button" class="pickTrack" data-local="select" data-id="${escapeHtml(t.id)}">${escapeHtml(t.name)}</button><button type="button" class="dropTrack" data-local="remove" data-id="${escapeHtml(t.id)}" aria-label="移除 ${escapeHtml(t.name)}" title="移除">×</button></div>`
          )
          .join('')}</div>`
      : ''
    return `<details class="prefs localAudio" ${items.length ? 'open' : ''}><summary>本地背景音乐${items.length ? '（' + items.length + ' 首）' : ''}</summary>
      <div class="localDrop" data-local="drop">
        <button type="button" class="primary" data-local="pick">添加本地音乐</button>
        ${items.length ? '<button type="button" class="simple" data-local="clear">清空列表</button>' : ''}
        <input type="file" accept="audio/*" multiple hidden data-local="files">
      </div>
      ${listHtml}
      <p class="hint">支持 MP3、WAV、M4A、OGG、FLAC 等格式，可直接拖入音频文件。音频仅保存在本机浏览器，不上传网络，可与雨声和环境音混音。</p>
    </details>`
  }
  function panel() {
    const s = data.settings
    const presets = {
      ...Object.fromEntries(Object.entries(recipes).map(([k, [v]]) => [k, v])),
      custom: '自定义'
    }
    return (
      `<div class="prefs">
    <label class="row">声音预设<select data-mix="preset">${options(presets, mix.preset)}</select></label>
    <label class="row">轻音乐曲目<select data-mix="song">${options(songOptions, mix.song)}</select></label>
    <label class="row">总音量${slider('master', s.volume, '总音量')}</label>
    <label class="row">全部静音${check('muted', mix.muted)}</label>
    <label class="row">环境与生活声${check('ambience', s.ambience)}</label>
    <label class="row">背景音乐${check('music', s.music)}</label>
    <label class="row">随天气和时间调整${check('auto', mix.auto)}</label>
    <p class="hint">内置 6 首不同风格轻音乐，支持随心轮播或指定曲目；联动时自然声会随天气与时段变化。</p></div>` +
      localSection() +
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
  return { mix, panel, input, enable, persist, selectSong, activateLocal }
}
