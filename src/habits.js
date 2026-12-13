import { D, W, dist, local, support, free, solids } from './layout.js'
import { routine } from './life.js'
export const greetings = {
  welcome: '向你挥手',
  lantern: '提灯送祝福',
  present: '送你一份礼物',
  moon: '为你捧月亮',
  stars: '为你放星星'
}
export const moods = {
  ...greetings,
  idle: '正在发呆',
  walk: '正在探索',
  come: '正在赶来',
  rest: '正在小憩',
  read: '正在阅读',
  happy: '好开心呀',
  celebrate: '为你欢呼',
  visit: '在看家具',
  edit: '陪你装修',
  sleep: '在床上熟睡',
  wake: '睡醒啦',
  drink: '在喝热可可',
  stretch: '伸个懒腰',
  water: '正在浇花',
  spin: '在转地球仪',
  shy: '有点害羞',
  yawn: '打了个哈欠',
  watch: '在看维港',
  study: '在书桌前学习',
  focus: '陪你专注',
  pause: '等你回来'
}
export const interactions = {
  bed: 'sleep',
  sofa: 'rest',
  chair: 'study',
  desk: 'study',
  books: 'read',
  book: 'read',
  shelf: 'read',
  mug: 'drink',
  plant: 'water',
  fern: 'water',
  flowers: 'water',
  globe: 'spin',
  window: 'watch'
}
const between = (min, max) => min + Math.random() * (max - min)
const windowSpot = { type: 'window', x: 0.16, z: -D / 2 }
export function studyPlace(items, preferred, seated) {
  let best,
    score = Infinity
  for (const desk of items.filter((i) => i.type === 'desk' && (!preferred || preferred === i))) {
    for (const chair of items.filter((i) => i.type === 'chair' && (!seated || seated === i))) {
      const q = local(chair, desk)
      if (Math.abs(q.x) > 2.12 || q.z < 0.8 || q.z > 2.6) continue
      const d = dist(chair, desk)
      if (d < score) {
        best = { chair, desk, heading: Math.atan2(desk.x - chair.x, desk.z - chair.z) }
        score = d
      }
    }
  }
  return best
}

export function activityDuration(action) {
  const duration = {
    sleep: between(180, 540),
    study: between(28, 63),
    read: between(16, 37),
    rest: between(14, 36),
    happy: 2.7,
    celebrate: 3.4,
    wake: 3.3,
    stretch: 3.4,
    shy: 3,
    yawn: 3.1,
    focus: Infinity,
    pause: Infinity,
    drink: 8,
    spin: 7,
    water: 8
  }

  return Object.hasOwn(greetings, action) ? 5.6 : (duration[action] ?? between(6, 14))
}
export function chooseTarget(data, action, item, auto) {
  const types = {
    drink: ['mug'],
    sleep: ['bed', 'sofa'],
    spin: ['globe'],
    water: ['fern', 'plant', 'flowers'],
    rest: ['sofa']
  }
  if (action === 'read' && item?.type === 'book') {
    const owner = support(item, data.items)
    if (owner?.type === 'desk') {
      item = owner
      action = 'study'
    }
  }
  if (['study', 'focus', 'pause'].includes(action) && item?.type !== 'chair') {
    item = studyPlace(data.items, item)?.chair || item || data.items.find((i) => i.type === 'desk')
    if (action === 'study' && !item) action = 'read'
  }
  if (action === 'watch') item = windowSpot
  if (!item && (action !== 'rest' || auto)) {
    for (const type of types[action] || []) {
      const options = data.items.filter((i) => i.type === type)
      if (options.length) {
        item = options[Math.floor(Math.random() * options.length)]
        break
      }
    }
  }
  if (!item && ['water', 'spin'].includes(action)) action = 'stretch'

  return { action, item }
}
export function nextHabit(sky, previous, awake, spot, items) {
  let choice = routine(sky.hour, sky.weather, previous, Math.random, sky)
  if (awake && ['sleep', 'rest'].includes(choice)) choice = 'drink'
  if (choice !== 'walk') return { action: choice }
  const obs = solids(items)
  for (let n = 0; n < 32; n++) {
    const dest = { x: (Math.random() - 0.5) * W, z: (Math.random() - 0.5) * D }
    if (free(dest, obs) && dist(spot, dest) > 1.42) return { action: 'walk', dest }
  }
  return { action: 'stretch' }
}
export function weatherLine(name, { weather, temperature, phase, local, status }) {
  if (!local || status) return
  if (name === 'drink' && temperature <= 8) return '杯子好暖，你也来捂捂手？'
  if (name === 'water' && temperature >= 30) return '小叶子也渴啦。'
  if (name !== 'watch') return
  return (
    {
      storm: '听，远处打雷了。',
      fog: '雾把对岸藏起来了。',
      snow: '又一片雪花！',
      rain: '一起听会儿雨吧。',
      cloudy: '那朵云，长得像我吗？'
    }[weather] ||
    (temperature <= 8
      ? '窗边有点凉，靠近一点吧。'
      : temperature >= 30
        ? '天好热，记得多喝水。'
        : {
            dawn: '第一缕光落在书桌上了。',
            day: '一起晒晒太阳吧。',
            dusk: '晚霞染红了窗台。',
            night: '今晚能数到几颗星？'
          }[phase])
  )
}

export function labelFor(name, { weather, temperature, phase, local }) {
  if (name === 'idle' && local) {
    if (temperature <= 8) return '在缩着身子取暖'
    if (temperature >= 30) return '在等一阵凉风'
  }
  if (name === 'drink' && temperature <= 8) return '捧着可可暖手'
  if (name === 'water' && temperature >= 30) return '给花草补水'
  if (name === 'rest' && temperature >= 30) return '在阴凉处小憩'
  if (name === 'watch' && local && weather === 'clear')
    return { dawn: '在等晨光', day: '在看蓝天', dusk: '在看晚霞', night: '在望着星空' }[phase]
  if (name === 'watch')
    return (
      { cloudy: '在看云飘过', snow: '在看飘雪', rain: '在听雨', storm: '在看雷雨', fog: '在望着海雾' }[
        weather
      ] || moods.watch
    )
  return moods[name]
}
