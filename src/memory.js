import { hkDate } from './life.js'

export const dateKey = (ms = Date.now()) => hkDate(ms).toISOString().slice(0, 10)
export const emptyMemory = () => ({ visits: {}, sessions: {} })
const actions = ['welcome', 'lantern', 'present', 'stars', 'moon']
const fixed = {
  '01-01': ['元旦', '新年的第一束星光，送给你！', 'stars'],
  '02-14': ['情人节', '这颗星星，替我说喜欢你。', 'stars'],
  '10-01': ['国庆节', '今天的维港，像一盒打开的烟花！', 'stars'],
  '12-24': ['平安夜', '平安夜快乐，礼物藏在蝴蝶结后面。', 'present'],
  '12-25': ['圣诞节', '圣诞快乐！猜猜我给你准备了什么？', 'present'],
  '12-31': ['跨年夜', '这一年的最后一晚，一起许个愿吧。', 'stars']
}
const lunar = {
  '1-1': ['春节', '新年好！我提着灯笼来给你拜年啦。', 'lantern'],
  '1-15': ['元宵节', '灯笼点亮啦，来猜一个灯谜吗？', 'lantern'],
  '5-5': ['端午节', '端午安康！送你一份包好的小心意。', 'present'],
  '7-7': ['七夕', '今晚的星星，刚好能搭一座桥。', 'stars'],
  '8-15': ['中秋节', '中秋快乐！我把月亮捧到你面前了。', 'moon']
}
const chinese = new Intl.DateTimeFormat('en-u-ca-chinese', {
  month: 'numeric',
  day: 'numeric',
  timeZone: 'UTC'
})
const eventCache = new Map()
function lunarKey(day) {
  // Some ICU releases start the first lunar month one day late in 2027.
  // https://www.hko.gov.hk/en/gts/time/calendar/pdf/files/2027e.pdf
  if (day >= '2027-02-06' && day <= '2027-02-28') return '1-' + (Number(day.slice(8)) - 5)
  if (chinese.resolvedOptions().calendar !== 'chinese') return ''
  const parts = Object.fromEntries(
    chinese.formatToParts(new Date(day + 'T12:00:00Z')).map((p) => [p.type, p.value])
  )
  return parts.month + '-' + parts.day
}
export function festivals(day) {
  if (!eventCache.has(day)) {
    const nextDay = new Date(Date.parse(day + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10)
    const feast =
      lunarKey(nextDay) === '1-1'
        ? ['除夕', '除夕快乐！守岁的灯笼已经为你点亮啦。', 'lantern']
        : lunar[lunarKey(day)]
    eventCache.set(day, [feast, fixed[day.slice(5)]].filter(Boolean))
  }
  return eventCache.get(day)
}
export function occasions(day, first, count) {
  const result = [...festivals(day)]
  if (first && day > first) {
    const years = Number(day.slice(0, 4)) - Number(first.slice(0, 4))
    if (years > 0 && day.slice(5) === first.slice(5))
      result.push(['相遇 ' + years + ' 周年', '相遇 ' + years + ' 周年啦，谢谢你还在这里。', 'present'])
  }
  if ([7, 30, 100, 365].includes(count) || (count > 0 && count % 500 === 0))
    result.push(['相伴 ' + count + ' 天', '这是一起度过的第 ' + count + ' 天，送你一颗星星！', 'stars'])
  return result
}
const greetings = [
  '给你留了靠窗的位置。',
  '今天也想听你讲讲外面的事。',
  '你来啦！我的书签刚好夹到新一章。',
  '来得正好，热可可还冒着气呢。',
  '今天，慢一点也没关系。',
  '我刚在窗边数星星，就看见你了。',
  '回来啦，今天想从哪一页读起？',
  '我把最软的靠垫留给你了。',
  '小屋的灯亮着，等到你啦。',
  '今天也一起攒一点小小的进步吧。',
  '要不要先坐一会儿，听听小屋的声音？',
  '有你在，发呆也很开心。'
]
export function visit(memory, at) {
  const day = dateKey(at)
  if (memory.visits[day]) return null
  const days = Object.keys(memory.visits).sort()
  const count = days.length + 1
  const events = occasions(day, days[0], count)
  const previous = memory.visits[days.at(-1)]
  const yesterday = dateKey(at - 86400000)
  const studyMinutes = summary(memory).byDay[yesterday]
  let message = greetings[(count - 2 + greetings.length) % greetings.length]
  if (!previous) message = '你来啦！从今天起，我来记下我们见面的日子。'
  else if (Date.parse(day) - Date.parse(days.at(-1)) >= 3 * 86400000)
    message = '好久不见，给你留的那盏灯还亮着。'
  else if (studyMinutes && count % 2 === 0)
    message = '昨天我们一起专注了 ' + studyMinutes + ' 分钟，今天也按自己的节奏来吧。'
  if (message === previous?.message) message = greetings[count % greetings.length]
  const entry = {
    at,
    message: events[0]?.[1] ?? message,
    action: events[0]?.[2] ?? 'welcome',
    events: events.map((e) => e[0])
  }
  memory.visits[day] = entry
  return entry
}
// Merge by day and by the real completion timestamp. Reloads and multiple tabs
// can report the same session without crediting it twice.
export function mergeMemory(...sources) {
  const out = emptyMemory()
  for (const source of sources) {
    for (const [day, v] of Object.entries(source?.visits ?? {})) {
      if (
        !Number.isSafeInteger(v?.at) ||
        v.at <= 0 ||
        v.at >= 8640000000000000 - 28800000 ||
        dateKey(v.at) !== day ||
        !actions.includes(v.action) ||
        typeof v.message !== 'string' ||
        !Array.isArray(v.events)
      )
        continue
      if (!out.visits[day] || out.visits[day].at > v.at)
        out.visits[day] = {
          at: v.at,
          message: v.message.slice(0, 120),
          action: v.action,
          events: v.events
            .filter((s) => typeof s === 'string')
            .slice(0, 5)
            .map((s) => s.slice(0, 40))
        }
    }
    for (const [end, minutes] of Object.entries(source?.sessions ?? {})) {
      if (/^[1-9]\d{0,13}$/.test(end) && Number.isInteger(minutes) && minutes > 0 && minutes <= 120)
        out.sessions[end] = minutes
    }
  }
  return out
}
export function fromJournal(entries) {
  const memory = emptyMemory()
  for (const { text, at } of entries) {
    const match = /^完成专注 · (\d+) 分钟$/.exec(text)
    if (match) memory.sessions[at] = Number(match[1])
  }
  return memory
}
export function summary(memory) {
  const days = Object.keys(memory.visits).sort()
  const byDay = {}
  let minutes = 0
  for (const [end, value] of Object.entries(memory.sessions)) {
    const day = dateKey(Number(end))
    byDay[day] = (byDay[day] || 0) + value
    minutes += value
  }
  return { first: days[0], count: days.length, minutes, byDay }
}
