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
    happy: 1.8,
    come: 0.4,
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
export const arriveAction = (random = Math.random) => (random() < 0.25 ? 'happy' : 'idle')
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
const pick = (list, seed = 0) => list[Math.abs(seed) % list.length]
const watchLines = {
  storm: ['听，远处打雷了。', '雷声轰隆隆的，我们在屋里很安全。'],
  fog: ['雾把对岸藏起来了。', '海面上起雾了，像盖了一层白纱。'],
  snow: ['又一片雪花！', '窗台落了一层雪，好安静。', '雪花慢慢飘下来了。'],
  rain: ['一起听会儿雨吧。', '雨声里，好像藏着一句诗。', '雨点敲在玻璃上，嘀嗒嘀嗒的。'],
  cloudy: ['那朵云，长得像我吗？', '厚厚的云慢慢飘过去啦。'],
  dawn: ['第一缕光落在书桌上了。', '天边泛白了，早安呀。'],
  day: ['一起晒晒太阳吧。', '外面晴朗得像刚洗过一样。'],
  dusk: ['晚霞染红了窗台。', '日落的颜色每天都不一样呢。'],
  night: ['今晚能数到几颗星？', '对岸的灯火亮成一条银河了。']
}
const itemLines = {
  candle: ['小火苗一晃一晃的，好温暖。', '烛光把影子拉得好长呀。'],
  nightLamp: ['琥珀色的灯光，看着就安心。', '晚上的时候，这盏小夜灯最温柔了。'],
  tree: ['圣诞树上的小彩灯亮晶晶的！', '树顶的星星好像歪了一点点，我看看。'],
  gifts: ['猜猜礼物盒里藏了什么？', '蝴蝶结系得真整齐！'],
  wreath: ['挂在墙上，节日气氛一下子就来了。'],
  garland: ['星星彩灯闪一闪的，真好看。'],
  memo: ['灵感板上今天有新点子吗？', '嗯，把好主意都钉在这里吧。'],
  clock: ['滴答滴答，时间在慢慢走呢。', '不用着急，按自己的节奏来就好。'],
  art: ['画里的月下山景，和窗外一样安静。', '每次看这幅画，心情都会静下来。'],
  lamp: ['暖黄色的灯光照下来，特别舒服。'],
  floorLamp: ['落地灯亮起来，屋角也暖和了。'],
  stool: ['软乎乎的针织坐墩，看起来很好靠。']
}
const actionLines = {
  drink: ['热可可刚刚好，才没有特意给你留一杯呢。', '咕嘟咕嘟，甜丝丝的。', '歇一会儿，喝口热可可吧。'],
  water: ['小盆栽要喝饱水，快快长高呀。', '叶子绿油油的，看起来很精神！', '哗啦啦，今天也有好好照顾它们。'],
  spin: ['转一圈，猜猜下次要去哪里？', '世界好大呀，先从维港出发吧。', '呼呼转起来了，别转晕啦！'],
  wake: ['唔…我醒啦！', '唔……我可没睡过头哦。', '伸个懒腰，睡得好香呀。'],
  shy: ['眼镜都要歪啦…', '别一直点我啦，会害羞的…', '呜，蝴蝶结都要散开啦…'],
  sleep: ['Z z z …', '书签夹好了，再睡五分钟……', '呼呼……晚安呀……'],
  rest: ['Z z z …', '靠一会儿再接着看书……', '歇一小会儿就好……'],
  stretch: ['呼——伸个大大的懒腰！', '松松筋骨，精神回来啦。'],
  yawn: ['哈啊——有点困了呢。', '唔，眼皮在打架了…'],
  read: ['这一页，留给你一起读。', '一起读书吧！', '书里这一段写得真好。'],
  study: ['我先安安静静看一会儿书。', '书桌前光线正好，一起学吧。'],
  focus: ['一起加油！', '你写你的，我翻书轻一点。', '安静陪你走完这一轮！'],
  pause: ['等你回来～', '回来时，接着这一页就好。', '书签先帮你夹好啦。'],
  celebrate: ['这一轮，我们做到了！', '太棒啦！快站起来活动活动吧！', '辛苦啦，为认真的你鼓掌！'],
  call: ['来啦！', '这就飞过来！', '叫我呀？我来咯～']
}
export function weatherLine(
  name,
  { weather, temperature, phase, local, status } = {},
  { seed = 0, item } = {}
) {
  const realTemp = local && !status && Number.isFinite(temperature)
  if (name === 'drink' && realTemp && temperature <= 8)
    return pick(['杯子好暖，你也来捂捂手？', '冷天喝一口热可可，整朵云都暖起来了。'], seed)
  if (name === 'water' && realTemp && temperature >= 30)
    return pick(['小叶子也渴啦，多浇一点水。', '天气好热，给花草降降温。'], seed)
  if (name === 'watch') {
    if (watchLines[weather]) return pick(watchLines[weather], seed)
    if (realTemp && temperature <= 8)
      return pick(['窗边有点凉，靠近一点吧。', '外面起风降温了，还好屋里暖暖的。'], seed)
    if (realTemp && temperature >= 30)
      return pick(['天好热，记得多喝水。', '太阳好晒，我们在屋里纳凉吧。'], seed)
    return watchLines[phase] ? pick(watchLines[phase], seed) : undefined
  }
  if (name === 'visit')
    return item
      ? pick(
          itemLines[item] || ['嗯，让我看看…', '摆在这里，看着真顺眼。', '小屋越来越有你的味道啦。'],
          seed
        )
      : undefined
  return actionLines[name] ? pick(actionLines[name], seed) : undefined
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
