import {
  createElement,
  Maximize,
  CalendarDays,
  Timer,
  History,
  MapPin,
  Cloud,
  CloudRain,
  CloudFog,
  CloudLightning,
  Sunrise,
  Sunset,
  CloudSun,
  Coffee,
  Bed,
  AlarmClock,
  Headphones,
  Pause,
  Play,
  Square,
  ChevronDown,
  Music2,
  Settings,
  CircleHelp,
  Plus,
  Minus,
  ScanLine,
  X,
  Undo2,
  Redo2,
  RotateCw,
  Trash2,
  Check,
  Heart,
  BookOpen,
  Moon,
  Footprints,
  Sun,
  Snowflake,
  TreePine,
  ArrowUpRight,
  RotateCcw,
  Volume2,
  ChevronRight,
  MousePointer2,
  Move3D,
  Armchair,
  Camera,
  Leaf
} from 'lucide'
import { climate, phases, skies, clockText, hkDate, logLimit, memoryLogLimit } from './life.js'
import { catalog } from './layout.js'

export const $ = (s) => document.querySelector(s)
const icon = (node, size = 20) =>
  createElement(node, { width: size, height: size, 'stroke-width': 1.92 }).outerHTML
const btn = (key, title, node, cls = 'round') =>
  `<button class="${cls}" data-action="${key}" aria-label="${title}" title="${title}">${icon(node)}</button>`
const art = {
  focus: `<path d="M18 8V4m-4 0h8m5 7 3-3" stroke="#e8ddff" stroke-width="3"/><circle cx="18" cy="20" r="12" stroke="#e6dfff" fill="#a790ed"/><path d="M18 12v8l5 3" stroke="#fff" stroke-width="2.4"/>`,
  edit: `<path fill="#e99b67" stroke="#ffc992" d="M8 22V10c0-4 3-6 6-6h8c4 0 6 2 6 6v12"/><path fill="#a85c48" stroke="#af5844" d="M7 18h22v10H7z"/><path stroke="#ffdaa5" fill="#ffbd7c" d="M11 20h14v6H11zM6 25v6h3l1-4m16 0 1 4h3v-6"/><path stroke="#ffd19e" fill="#e88c57" d="M7 27c-2 0-3-2-3-4v-4a4 4 0 1 1 7 0v4h14v-4a4 4 0 1 1 7 0v4c0 2-1 4-3 4Z"/><path stroke="#ffdbab" d="M14 9h8"/>`,
  lights: `<path stroke="#fff09f" d="M18 2v2m11 1-2 2m7 9h-3M7 5l2 2m-7 9h3M5 25l2-2m22 0 2 2" stroke-width="2.3"/><path fill="#ffce50" stroke="#fff1a9" d="M14 25c0-4-5-5-5-11a9 9 0 1 1 18 0c0 6-5 7-5 11Z"/><path stroke="#ffe89a" d="M14 28h8m-6 3h4" stroke-width="2.5"/><path stroke="#fff6cf" d="M18 24v-7l-3-3m3 3 3-3m-8-1q0-3 4-4"/>`,
  holiday: `<path d="M16 25h4v7h-4z" fill="#db9764" stroke="#db9764"/><path stroke="#9de4b0" fill="#60bc91" d="m18 5 9 10h-4l7 7h-5l6 6H5l6-6H6l7-7H9Z"/><path fill="#ffe18e" stroke="#ffdc75" d="m18 1 1.5 3 3.5.8-2.6 2.4.5 3-2.9-1.5-3 1.5.5-3-2.5-2.4 3.4-.8Z"/><g fill="#ffed9f"><circle cx="14" cy="16" r="1.8"/><circle cx="18" cy="24" r="1.8"/></g><g fill="#ff8780"><circle cx="22" cy="19" r="2"/><circle cx="11" cy="25" r="1.7"/></g>`,
  play: `<path d="M18 31C12 26 3 20 3 13a8 8 0 0 1 15-4 8 8 0 0 1 15 4c0 7-9 13-15 18Z" fill="#f68e9e" stroke="#ffbecc"/><path d="M8 14a4 4 0 0 1 4-4" stroke="#ffe4e4" stroke-width="2.4"/><path d="m26 17 1.4 3.6L31 22l-3.6 1.4L26 27l-1.4-3.6L21 22l3.6-1.4Z" fill="#fff1be"/>`,
  photo: `<path stroke="#cde8ff" fill="#8fbbea" d="M4 13q0-4 4-4h4l2-4h8l2 4h4q4 0 4 4v12q0 4-4 4H8q-4 0-4-4Z"/><circle fill="#446589" stroke="#e2f1ff" stroke-width="2.3" cx="18" cy="19" r="7.5"/><circle cx="16" cy="16" r="2" fill="#bfd8ff"/><path stroke="#fff3bb" stroke-width="2.3" d="M27 13h1"/>`
}
const dock = [
  ['edit', '装修'],
  ['lights', '灯光'],
  ['holiday', '圣诞'],
  ['play', '互动'],
  ['focus', '专注'],
  ['photo', '拍照']
]
const portrait = `<svg viewBox="0 0 142 152" aria-hidden="true"><defs><linearGradient id="cloud" x1="0" y1="0" x2=".3" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="#dfe4f5"/></linearGradient></defs><path d="M61 20C73 20 78 31 85 30C109 24 124 44 119 62C117 69 130 74 129 90C128 103 120 111 108 114C103 116 106 128 89 129C79 132 72 129 63 129C48 129 31 133 22 115C16 103 25 97 18 89C4 72 12 51 30 45C40 42 35 21 61 20" fill="url(#cloud)"/><g fill="#161622"><ellipse cx="58" cy="67" rx="6" ry="9"/><ellipse cx="82" cy="67" rx="6" ry="9"/><circle cx="82" cy="67" r="13" stroke="#161622" stroke-width="4" fill="none"/><path d="M94 71Q98 91 114 93" stroke="#161622" stroke-linecap="round" stroke-width="4" fill="none"/><path d="M68 128L46 119Q40 117 40 124V138Q40 144 46 142L70 133L94 142Q100 144 100 137V124Q100 117 94 119L72 128Z"/></g></svg>`

const toggle = (key, text, node, on) =>
  `<button class="row" data-action="${key}" role="switch" aria-checked="${on}">${icon(node)}${text}<span class="switch"></span></button>`
const row = (key, text, node) =>
  `<button class="row" data-action="${key}">${icon(node)}${text}<i>${icon(ChevronRight, 16)}</i></button>`
const close = btn('close', '关闭', X, 'simple')
export const heading = (text) => `<div class="heading"><h2>${text}</h2>${close}</div>`
export function init() {
  $('#ui').innerHTML = `
 <header><div id="brand"><img src="/moon.svg" alt=""><h1>BULE's Little Room</h1></div>
 <div id="time"><button data-action="weather" aria-label="天气与时间"></button><button data-action="calendar">${icon(CalendarDays, 15)}日历</button><button data-action="journal">${icon(History, 15)}足迹</button></div></header>
 <div id="top">${btn('immerse', '沉浸模式 (F)', Maximize)}${btn('music', '背景音乐', Music2)}${btn('help', '操作指南', CircleHelp)}${btn('settings', '小屋设置', Settings)}</div>
 <button id="status" data-action="play" aria-label="和 BULE 互动"><span class="portrait">${portrait}</span><span class="words"><strong>BULE<i></i></strong><span id="mood"></span></span></button>
 <div id="zoom"><div class="group">${btn('plus', '放大', Plus, '')}${btn('minus', '缩小', Minus, '')}</div>${btn('resetCamera', '还原视角', ScanLine)}</div>
 <nav class="glass">${dock.map(([id, text]) => `<button data-action="${id}"><svg viewBox="0 0 36 36" aria-hidden="true" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${art[id]}</svg>${text}</button>`).join('')}</nav>
 <section id="session" class="glass" hidden></section>
 <aside class="glass" hidden></aside>
 <div id="editor" class="glass" hidden></div>
 <div id="snooze" hidden aria-hidden="true"><i>z</i><i>z</i><i>Z</i></div>
 <div id="bubble" hidden></div>
 <div id="popover" class="glass" hidden></div>
 <dialog class="glass"></dialog>`
}
const weatherIcons = {
  auto: CloudSun,
  local: MapPin,
  cloudy: Cloud,
  clear: Sun,
  rain: CloudRain,
  snow: Snowflake,
  storm: CloudLightning,
  fog: CloudFog
}
export function showSky(sky, fixed) {
  const html =
    icon(sky.weather === 'clear' && sky.phase === 'night' ? Moon : weatherIcons[sky.weather], 16) +
    ' ' +
    (fixed ? '锁定' : sky.zone ? '当地' : '香港') +
    ' <time>' +
    clockText(sky.minute) +
    '</time> · ' +
    [skies[sky.weather], sky.degrees, sky.status ? (sky.degrees ? '缓存' : '模拟') : '']
      .filter(Boolean)
      .join(' ') +
    icon(ChevronDown, 13)
  $('#time [data-action=weather]').innerHTML = html
}
const option = (id, value, name, node, selected) =>
  `<button data-action="${id}" data-key="${value}" aria-pressed="${selected}">${icon(node, 19)}${name}</button>`
function escaped(text) {
  const span = document.createElement('span')
  span.textContent = text
  return span.innerHTML
}
function weatherPanel(settings) {
  const sky = climate(settings)
  const fixed = settings.fixedMinute >= 0
  const place = sky.city || sky.zone || (sky.local ? '暂用香港时间' : '维多利亚港')
  const detail = sky.local
    ? [sky.status, sky.sunlight, 'Open-Meteo · 每 30 分钟更新'].filter(Boolean).join('<br>')
    : '自动天气每 45 分钟重新模拟一次。'
  return (
    heading('天气与时间') +
    `<p>${escaped(place)} · ${phases[sky.phase]} · ${skies[sky.weather]} ${sky.degrees}</p>
    <h3>小屋天气</h3><div class="choices skies">${Object.entries(skies)
      .map(([key, name]) => option('sky', key, name, weatherIcons[key], settings.weather === key))
      .join('')}</div>
    <small>${detail}</small>
    <h3>小屋时间</h3>
    ${toggle('live', sky.local ? '跟随当地时间' : '跟随香港时间', AlarmClock, !fixed)}
    <div class="choices moments">${sky.moments
      .map((minute, i) =>
        minute === null
          ? ''
          : option(
              'moment',
              minute,
              Object.values(phases)[i],
              [Sunrise, Sun, Sunset, Moon][i],
              fixed && sky.phase === Object.keys(phases)[i]
            )
      )
      .join('')}</div>
    <label class="row">锁定时刻<input type="time" aria-label="锁定时刻" value="${clockText(sky.minute)}"></label>
    ${toggle('ambience', '环境音', Headphones, settings.ambience)}
    <small>选定时刻会锁定光线、挂钟和作息。专注和足迹始终使用真实时间。</small>`
  )
}
function journalPanel(entries) {
  let prev = ''
  return (
    heading('BULE 的足迹') +
    `<p>香港时间 · 最近 ${logLimit} 条日常与 ${memoryLogLimit} 条问候和专注成果</p>
    <div class="journal">${
      entries
        .map((entry) => {
          const iso = hkDate(entry.at).toISOString()
          const date = iso.slice(0, 10)
          const title = prev === date ? '' : '<h3>' + date + '</h3>'
          prev = date
          const span = document.createElement('span')
          span.textContent = entry.text + (entry.count > 1 ? ' × ' + entry.count : '')
          return title + '<div><time>' + iso.slice(11, 19) + '</time>' + span.outerHTML + '</div>'
        })
        .join('') || '<p>还没有足迹，试试点一下 BULE 吧。</p>'
    }</div>`
  )
}
export function showSession(t) {
  const bar = $('#session')
  document.body.classList.toggle('focusing', !!t)
  bar.hidden = !t
  if (!t) {
    bar.innerHTML = ''
    return
  }
  bar.innerHTML = `<div class="dial">${icon(t.kind === 'focus' ? Timer : Coffee, 24)}</div><div><small>${t.paused ? '已暂停' : t.kind === 'focus' ? '一起专注' : '休息一下'}</small><strong id="countdown"></strong></div>
    ${btn('pause', t.paused ? '继续' : '暂停', t.paused ? Play : Pause, 'simple')}
    <button class="simple" data-action="stop">${icon(Square, 15)}结束</button>`
}
export function updateSession(left, total) {
  const seconds = Math.ceil(left / 1000)
  $('#countdown').textContent = clockText(seconds)
  $('#session').style.setProperty('--progress', 100 * (1 - left / total) + '%')
}
export function settingsPanel(settings, stored) {
  return (
    heading('小屋设置') +
    row('sound', '声音混音', Headphones) +
    row('immersion', '沉浸模式', Maximize) +
    toggle('auto', 'BULE 自由探索', Footprints, settings.auto) +
    toggle('music', '背景音乐', Music2, settings.music) +
    `<label class="row">${icon(Volume2)}总音量<input type="range" aria-label="总音量" min="0" max="1" step=".01" value="${settings.volume}"></label>` +
    row('weather', '天气与时间', CloudSun) +
    row('effects', '灯光与微动态', Sun) +
    row('confirmReset', '恢复默认布局', RotateCcw) +
    `<small>${stored ? '布局和设置会自动保存在当前浏览器' : '本地存储不可用，当前更改仅在本页有效'}</small>`
  )
}
export function effectsPanel(settings) {
  return (
    heading('灯光与微动态') +
    toggle('lights', '暖色灯光', Sun, settings.lights) +
    toggle('smartLights', '随天色与作息开灯', Moon, settings.smartLights) +
    toggle('sunlight', '透窗光影和浮尘', Sunrise, settings.sunlight) +
    toggle('motion', '环境微动态', CloudSun, settings.motion) +
    toggle('lightning', '远处闪电', CloudLightning, settings.lightning) +
    toggle('eco', '节能模式（适合副屏挂机）', Leaf, settings.eco) +
    '<p class="hint">手动切换暖灯后，小屋会保持你的选择。重新开启「随天色与作息开灯」即可恢复自动调光。节能模式会降低帧率与画质以减少耗电。</p>'
  )
}
export function popup(id, data) {
  if (id === 'effects') return effectsPanel(data.settings)
  if (id === 'weather') return weatherPanel(data.settings)
  if (id === 'journal') return journalPanel(data.journal)
  if (id === 'focus')
    return (
      heading('和 BULE 一起专注') +
      `<p>选一段时间，一起安静地学习。</p>
    <div class="choices durations">${[15, 25, 45, 60].map((min) => `<button data-action="duration" data-key="${min}" aria-pressed="${min === 25}">${min} 分</button>`).join('')}</div>
    <label class="row">专注时长（分钟）<input type="number" required aria-label="专注时长" min="1" max="120" step="1" value="25"></label>
    <small>可设 1–120 分钟。完成后可以休息 5 分钟。</small>
    <button class="primary start" data-action="start">${icon(Timer)}开始专注</button>`
    )
  if (id === 'complete' || id === 'rested')
    return (
      heading(id === 'complete' ? '专注完成！' : '休息结束') +
      `<p>${id === 'complete' ? '辛苦啦！起来走走，喝杯水吧。' : '准备好再一起读一会儿了吗？'}</p>
    <div class="confirm"><button data-action="close">回到小屋</button>${id === 'complete' ? '<button class="primary" data-action="break">休息 5 分钟</button>' : '<button class="primary" data-action="focus">再来一轮</button>'}</div>`
    )

  if (id === 'play')
    return (
      heading('和 BULE 互动') +
      `<div class="actions">${[
        ['happy', '摸摸头', Heart],
        ['read', '读本书', BookOpen],
        ['rest', '小憩', Moon],
        ['call', '来这里', Footprints],
        ['sleep', '去睡觉', Bed],
        ['wake', '叫醒它', AlarmClock],
        ['drink', '喝可可', Coffee],
        ['watch', '看窗外', CloudSun]
      ]
        .map(([key, text, node]) => `<button data-action="${key}">${icon(node, 24)}${text}</button>`)
        .join('')}</div>`
    )
  if (id === 'holiday')
    return (
      heading('圣诞布置') +
      toggle(
        'festive',
        '圣诞装饰',
        TreePine,
        data.items.some((i) => catalog[i.type].category === '圣诞')
      ) +
      toggle('snow', '窗外飘雪', Snowflake, climate(data.settings).weather === 'snow') +
      row('decorate', '挑选圣诞装饰', ArrowUpRight)
    )
  if (id === 'confirmReset')
    return (
      heading('恢复默认布局？') +
      `<p>当前房间的布置、BULE 的位置和小屋设置会恢复到初始状态。</p><div class="confirm"><button data-action="close">取消</button><button class="primary" data-action="reset">确认恢复</button></div>`
    )
  return (
    heading('在小屋里玩') +
    `
  <h3>${icon(Move3D)}环顾房间</h3><p>拖动旋转视角，滚轮或双指捏合缩放。右键拖动或双指移动可以平移，点击右侧取景框还原视角。</p>
  <h3>${icon(Heart)}陪伴 BULE</h3><p>点击地面让 BULE 飞过去，点击家具让它靠近。点一点 BULE，或打开「互动」一起读书、休息。</p>
  <h3>${icon(CloudSun)}天气与作息</h3><p>点左上角时间设置天气和时刻。BULE 会根据时段自己活动，点床让它睡觉，轻点它就能叫醒。点「足迹」查看活动记录。点「日历」查看来访、每日问候与专注时长，带星号的日期还能预览节日动作。</p>
  <h3>${icon(Timer)}一起学习</h3><p>点「专注」设置番茄钟。书桌正面放一把软垫椅，BULE 就会坐下陪你学习。计时中可暂停或结束。</p>
  <h3>${icon(Armchair)}布置小屋</h3><p>在「装修」里选好物品，再点击地板、桌面或墙壁放置。拖动物品可移动，红框表示无法放置。按 R 旋转，Delete 移除，Esc 取消。拖动空白处调整镜头。</p>
  <h3>${icon(Maximize)}沉浸模式</h3><p>按 F 进入，Esc 返回。轻触画面或移动鼠标切换模式。学习陪伴可独立自习或启动专注，晚安时轻点 BULE 就能叫醒。</p>
  <h3>${icon(Camera)}留住这一刻</h3><p>「拍照」会保存没有界面的房间照片。布局和设置保存在本机的当前浏览器中。</p>`
  )
}
export function library(category, thumb) {
  const side = $('aside')
  side.innerHTML = `<div class="heading"><h2>布置小屋</h2><button class="primary" data-action="done">${icon(Check, 16)}完成</button></div>
 <div class="tabs">${['家具', '植物', '摆件', '灯饰', '圣诞'].map((t) => `<button class="${category === t ? 'active' : ''}" data-action="tab" data-key="${t}">${t}</button>`).join('')}</div>
 <div class="grid">${Object.values(catalog)
   .filter((c) => c.category === category)
   .map(
     (c) =>
       `<button class="tile" data-key="${c.type}" data-action="add"><img alt="" draggable="false" src="${thumb(c.type)}"><span>${c.name}</span></button>`
   )
   .join('')}</div>`
}
export function editbar(i, adding, undo, redo) {
  const c = catalog[i?.type]
  $('#editor').innerHTML =
    `<div class="history"><button data-action="undo" aria-label="撤销" title="撤销" ${undo ? '' : 'disabled'}>${icon(Undo2)}</button><button data-action="redo" aria-label="重做" title="重做" ${redo ? '' : 'disabled'}>${icon(Redo2)}</button></div>` +
    (i
      ? `<div class="chosen"><strong>${c.name}</strong><small>${adding ? (c.wall ? '点击墙面放置' : c.prop ? '点击台面或地面放置' : '点击地面放置') : c.wall ? '沿墙拖动或换墙' : '拖动移动位置'}</small></div>
 ${btn('rotate', c.wall ? '换墙' : '旋转 45°', RotateCw, 'simple')}${adding ? btn('cancel', '取消', X, 'simple') : btn('remove', '移除', Trash2, 'simple danger')}${btn('accept', adding ? '放置' : '确定', Check, 'primary')}`
      : `<span class="tip">${icon(MousePointer2, 17)}选择物品添加，或拖动已有物品</span>`)
}
