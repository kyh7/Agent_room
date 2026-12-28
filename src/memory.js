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
const weatherGreetings = {
  rain: [
    '下雨啦，进来躲躲雨，一起听玻璃上的雨声吧。',
    '雨天最适合窝在小屋里，翻开书就不想出门了。',
    '外面的雨淅淅沥沥的，还好屋里一直暖烘烘的。'
  ],
  storm: ['外面在打雷呢，别怕，我在窗边陪着你。', '雷雨天躲进小屋最安心了，先喝口热的压压惊？'],
  snow: [
    '窗外在飘雪呢，我刚数完落到窗台的雪花。',
    '下雪天小屋显得特别暖，快来靠窗看看雪吧。',
    '飘雪啦！我把最软的靠垫挪到暖灯下面了。'
  ],
  fog: ['今天雾好大，对岸的高楼都被藏起来了。', '雾蒙蒙的天色，正好适合把节奏放慢一点。'],
  cloudy: ['今天天上有好多云，猜猜哪一朵长得像我？', '阴天的光线柔柔的，不刺眼，最适合安静看书了。'],
  clear: ['今天天气真清透，连窗外的海面都看得清清楚楚。', '晴朗的日子里，感觉什么事情都能慢慢做好。']
}
const phaseGreetings = {
  late: [
    '这么晚还没睡呀，我留了盏小灯陪你一会儿。',
    '夜深了，忙完这一小段就早点去休息吧。',
    '深夜的小屋特别安静，只剩挂钟在轻轻走。'
  ],
  dawn: [
    '早安！第一缕晨光刚落到书桌上，你就来了。',
    '早上好呀，我才刚把窗帘拉开，今天也一起吧。',
    '清晨的空气清清凉凉的，来杯热可可醒醒神？'
  ],
  day: ['白天光线真好，书页被晒得暖洋洋的。', '午后有点懒洋洋的，要不要一起读几页书？'],
  dusk: [
    '傍晚的晚霞把窗台染红了，快来看一眼吧。',
    '天色慢慢暗下来了，今天辛苦你啦。',
    '黄昏的维港最好看，我专门等你一起看呢。'
  ],
  night: [
    '晚上好呀，小屋的暖灯亮着，终于等到你啦。',
    '维港的灯火都亮起来了，今晚想做点什么？',
    '夜晚最适合慢下来，把今天的事轻轻收个尾。'
  ]
}
const seasonGreetings = [
  ['冬天的小屋亮着暖灯，一进来就不觉得冷了。', '冬日里最幸福的事，就是窝在书桌前听屋里的声音。'],
  ['春天的风软软的，屋里的小盆栽好像又长高了一点。', '春天来啦，连窗外的云都飘得轻快起来。'],
  ['夏天的白天好长，我们可以慢慢把想做的事做完。', '夏风吹过海面的时候，屋里安安静静的真舒服。'],
  ['秋天的天色好温柔，靠窗坐一会儿就不想动了。', '有点秋意啦，热可可喝起来比平时更香呢。']
]
const pickFresh = (pool, seed, recent) => {
  const fresh = pool.filter((line) => !recent.has(line))
  const list = fresh.length ? fresh : pool
  return list[Math.abs(seed) % list.length]
}
function roomGreetings(items, lights, phase) {
  if (!Array.isArray(items) || !items.length) return []
  const has = (type) => items.some((i) => i?.type === type)
  const plants = items.filter((i) => ['plant', 'fern', 'flowers'].includes(i?.type)).length
  const lines = []
  if (has('candle')) lines.push('小蜡烛摇摇晃晃的，把整个屋子照得好温柔。')
  if (has('nightLamp')) lines.push('床边的琥珀夜灯亮着，看着就让人特别安心。')
  if (has('stool')) lines.push('针织坐墩软乎乎的，我刚才偷偷靠了一会儿。')
  if (plants >= 5) lines.push('屋里多了好多绿植，快变成我们的小花园啦！')
  else if (plants) lines.push('刚看过屋里的小植物，它们都精神着呢。')
  if (has('tree')) lines.push('圣诞树上的小彩灯一闪一闪的，怎么看都看不够。')
  if (has('globe')) lines.push('我刚刚拨了一下地球仪，下次想去哪里看看呢？')
  if (has('memo')) lines.push('墙上的灵感板还留着位置，今天有什么新点子吗？')
  if (has('mug')) lines.push('热可可还冒着热气，才没有特意给你留一杯呢。')
  if (lights === false && phase === 'night') lines.push('没开大灯的月光小屋，安安静静的也很好看。')
  return lines
}
export function visit(memory, at, context = {}) {
  const day = dateKey(at)
  if (memory.visits[day]) return null
  const days = Object.keys(memory.visits).sort()
  const count = days.length + 1
  const events = occasions(day, days[0], count)
  const previous = memory.visits[days.at(-1)]
  const recent = new Set(days.slice(-7).map((d) => memory.visits[d].message))
  const seed = Math.floor(Date.parse(day) / 86400000) * 31 + count
  const yesterday = dateKey(at - 86400000)
  const studyMinutes = summary(memory).byDay[yesterday]
  const gapDays = previous ? Math.round((Date.parse(day) - Date.parse(days.at(-1))) / 86400000) : 0
  let streak = 1
  for (let i = days.length - 1; i >= 0; i--) {
    if (Math.round((Date.parse(day) - Date.parse(days[i])) / 86400000) === streak) streak++
    else break
  }
  const sky = context?.sky
  const hour = Number.isFinite(sky?.hour) ? sky.hour : hkDate(at).getUTCHours()
  const phase =
    sky?.phase ?? (hour < 6 || hour >= 19.5 ? 'night' : hour < 9 ? 'dawn' : hour < 17 ? 'day' : 'dusk')
  const month = Number(day.slice(5, 7))
  const season = seasonGreetings[Math.floor((month % 12) / 3)]
  let message
  if (!previous) message = '你来啦！从今天起，我来记下我们见面的日子。'
  else if (gapDays >= 7)
    message = pickFresh(
      [
        '好久不见！你不在的这些天，我每天都有替你擦擦书桌。',
        '离开了好一阵子，窗边的位置我一直帮你留着呢。',
        '终于等到你回来啦，热可可再温一温就刚好。'
      ],
      seed,
      recent
    )
  else if (gapDays >= 3)
    message = pickFresh(
      [
        '好久不见，给你留的那盏灯还亮着。',
        '隔了几天没见，书签还停在你上次翻到的那一页。',
        '回来啦，这几天窗外变了不少，慢慢看吧。'
      ],
      seed,
      recent
    )
  else if (studyMinutes && (count % 2 === 0 || studyMinutes >= 60))
    message = pickFresh(
      studyMinutes >= 90
        ? [
            '昨天一起专注了 ' + studyMinutes + ' 分钟，真厉害，今天记得多歇一歇。',
            '昨天学了整整 ' + studyMinutes + ' 分钟，今天别把自己绷太紧哦。'
          ]
        : studyMinutes >= 45
          ? [
              '昨天我们一起专注了 ' + studyMinutes + ' 分钟，今天也按自己的节奏来吧。',
              '昨天专注了 ' + studyMinutes + ' 分钟呢，今天想接着读哪一段？'
            ]
          : [
              '昨天我们一起专注了 ' + studyMinutes + ' 分钟，一点点攒起来也很棒。',
              '昨天一起学了 ' + studyMinutes + ' 分钟，今天也慢慢来吧。'
            ],
      seed,
      recent
    )
  else {
    const pool = [
      ...(weatherGreetings[sky?.weather] ?? []),
      ...(sky?.local && !sky.status && sky.temperature <= 8
        ? ['今天外面好冷呀，快进来捧杯热可可捂捂手。', '降温啦，我在屋里多留了一点暖光等你。']
        : []),
      ...(sky?.local && !sky.status && sky.temperature >= 30
        ? ['外面好热呀，快进小屋歇一会儿，记得多喝水。', '暑气这么重，先在沙发边乘会儿凉再忙吧。']
        : []),
      ...roomGreetings(context?.items, context?.lights, phase),
      ...(hour < 5 || hour >= 23 ? phaseGreetings.late : (phaseGreetings[phase] ?? [])),
      ...season,
      ...(streak >= 3
        ? [
            '这已经是连续第 ' + streak + ' 天见面啦，书桌一直为你留着。',
            '连续 ' + streak + ' 天都来小屋了，有你陪着真好。'
          ]
        : [])
    ]
    const fresh = pool.filter((line) => !recent.has(line))
    message = pickFresh(fresh.length ? fresh : greetings, seed, recent)
  }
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
  if (!Array.isArray(entries)) return memory
  for (const entry of entries) {
    if (!Number.isSafeInteger(entry?.at) || typeof entry.text !== 'string') continue
    const { text, at } = entry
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
