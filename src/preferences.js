import { clockText, skies, hkDate } from './life.js'
import { summary, dateKey } from './memory.js'

export const modes = { room: '小屋全景', cinema: '电影模式', study: '学习陪伴', night: '晚安模式' }
const schema = {
  进入与显示: {
    idle: [
      '无操作后自动进入',
      0,
      { 0: '关闭', 1: '1 分钟', 5: '5 分钟', 10: '10 分钟', 15: '15 分钟', 30: '30 分钟' }
    ],
    mode: ['默认模式', 'room', modes],
    fullscreen: ['进入浏览器全屏', true],
    hideCursor: ['自动隐藏鼠标', true],
    awake: ['保持屏幕常亮', false],
    bubbles: ['显示对话气泡', false]
  },
  屏保时钟: {
    clock: ['显示时钟', true],
    position: ['位置', 'auto', { auto: '自动留白', tl: '左上', tr: '右上', bl: '左下', br: '右下' }],
    size: ['字号', 1, { 0.78: '小', 1: '标准', 1.28: '大' }],
    opacity: ['透明度', 0.86, [0.25, 1, 0.01]],
    twelve: ['12 小时制', false],
    english: ['英文日期', false],
    date: ['日期', true],
    week: ['星期', true],
    weather: ['天气', true],
    days: ['真实相伴天数', false],
    focus: ['今日完成的专注', false],
    hello: ['时段问候', false],
    shift: ['缓慢移动时钟', true],
    countdown: ['专注与休息倒计时', true]
  },
  镜头与晚安: {
    drift: ['全景缓慢漂移', false],
    motion: ['电影自动运镜', true],
    interval: [
      '电影换镜间隔',
      0,
      { 0: '随机 2–5 分钟', 2: '2 分钟', 3: '3 分钟', 4: '4 分钟', 5: '5 分钟' }
    ],
    lullaby: [
      '晚安环境音',
      'same',
      { same: '沿用当前', rain: '雨打玻璃', wind: '微风', waves: '海浪', off: '静音' }
    ],
    gain: ['晚安音量', 0.35, [0, 1, 0.01]],
    fade: ['画面和声音淡出', 0, { 0: '关闭', 15: '15 分钟后', 30: '30 分钟后', 60: '60 分钟后' }]
  }
}
const specs = Object.assign({}, ...Object.values(schema))
export function checked(key, value) {
  const [, initial, options] = specs[key]
  if (typeof initial === 'boolean') return typeof value === 'boolean' ? value : initial
  if (Array.isArray(options))
    return Number.isFinite(+value) ? Math.min(options[1], Math.max(options[0], +value)) : initial
  if (!Object.hasOwn(options, value)) return initial
  return typeof initial === 'number' ? Number(value) : value
}
const key = 'bule.immersive.v1'
export function preferences() {
  let raw
  try {
    raw = JSON.parse(localStorage.getItem(key))
  } catch {}
  const prefs = Object.fromEntries(Object.keys(specs).map((k) => [k, checked(k, raw?.[k])]))
  function set(k, value) {
    if (!Object.hasOwn(specs, k)) return
    prefs[k] = checked(k, value)
    try {
      localStorage.setItem(key, JSON.stringify(prefs))
    } catch {}
  }
  return { prefs, set }
}
export const options = (items, selected) =>
  Object.entries(items)
    .map(([k, v]) => `<option value="${k}" ${String(selected) === k ? 'selected' : ''}>${v}</option>`)
    .join('')
export function settings(prefs) {
  return (
    Object.entries(schema)
      .map(
        ([group, spec], i) =>
          `<details class="prefs" ${i ? '' : 'open'}><summary>${group}</summary>${Object.entries(spec)
            .map(([k, [name, , values]]) => {
              const field = `data-pref="${k}"`
              const input = !values
                ? `<input type="checkbox" ${field} ${prefs[k] ? 'checked' : ''}>`
                : Array.isArray(values)
                  ? `<input type="range" ${field} min="${values[0]}" max="${values[1]}" step="${values[2]}" value="${prefs[k]}">`
                  : `<select ${field}>${options(values, prefs[k])}</select>`
              return `<label class="row">${name}${input}</label>`
            })
            .join(
              ''
            )}${!i && !navigator.wakeLock ? '<small>此浏览器暂不支持屏幕常亮。</small>' : ''}</details>`
      )
      .join('') +
    '<p class="hint">F 进入 · Esc 退出。移动鼠标或轻触画面可唤出控制栏。自动进入时，部分浏览器需要手动全屏。</p>'
  )
}
export function clockLines(p, sky, memory, now = Date.now()) {
  const { hour, minute, weather } = sky
  const date = sky.date ? new Date(sky.date) : hkDate(now)
  const time = p.twelve
    ? (Math.floor(hour) % 12 || 12) + clockText(minute).slice(2) + (hour < 12 ? ' AM' : ' PM')
    : clockText(minute)
  const parts = []
  if (p.date || p.week)
    parts.push(
      date.toLocaleDateString(p.english ? 'en-US' : 'zh-CN', {
        timeZone: 'UTC',
        ...(p.date ? { month: 'long', day: 'numeric' } : {}),
        ...(p.week ? { weekday: 'long' } : {})
      })
    )
  if (p.weather) parts.push([skies[weather], sky.degrees].filter(Boolean).join(' '))
  const detail = []
  if (p.days || p.focus) {
    const stats = summary(memory)
    if (p.days) detail.push('和 BULE 相伴的第 ' + stats.count + ' 天')
    if (p.focus) detail.push('今日专注 ' + (stats.byDay[dateKey(now)] || 0) + ' 分钟')
  }
  const greeting =
    hour < 6
      ? '夜深了，早点休息。'
      : hour < 11
        ? '早安，今天也一起吧。'
        : hour < 17
          ? '歇一歇，喝杯热可可。'
          : hour < 21
            ? '一起看看窗外吧。'
            : '晚安，明天见。'
  return [time, parts.join(' · '), detail.join(' · '), p.hello ? greeting : ''].filter(Boolean)
}
