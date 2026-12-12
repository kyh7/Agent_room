import { dateKey, occasions, summary } from './memory.js'
import { pad, hkDate } from './life.js'
import { createElement, ChevronLeft, ChevronRight, Star, Sparkles, CalendarDays } from 'lucide'

const icon = (node, size = 16) =>
  createElement(node, { width: size, height: size, 'stroke-width': 1.9 }).outerHTML
const safe = (text) => {
  const span = document.createElement('span')
  span.textContent = text
  return span.innerHTML
}
function duration(n) {
  if (n < 60) return n + ' 分钟'
  return Math.floor(n / 60) + ' 小时' + (n % 60 ? ' ' + (n % 60) + ' 分钟' : '')
}
export function shiftMonth(day, step) {
  const d = new Date(day)
  d.setUTCMonth(d.getUTCMonth() + step, 1)
  return d.toISOString().slice(0, 10)
}
export function calendar(store, selected, heading) {
  const today = dateKey(),
    month = selected.slice(0, 7)
  const { memory, status } = store
  const { first, count, minutes, byDay } = summary(memory)
  const start = new Date(month + '-01')
  const cells = Array((start.getUTCDay() + 6) % 7).fill('<span></span>')
  const entry = memory.visits[selected]
  const events = occasions(selected, first)
  const names = [...new Set([...(entry?.events || []), ...events.map((e) => e[0])])]
  const action = entry?.action || events[0]?.[2]
  const total = new Date(Date.parse(shiftMonth(selected, 1)) - 86400000).getUTCDate()
  function absence(day) {
    if (day > today) return '还没到这天'
    if (!first || day < first) return '尚未开始记录来访'
    return '未到访'
  }
  for (let n = 1; n <= total; n++) {
    const day = month + '-' + pad(n),
      visited = memory.visits[day]
    const festival = visited?.events.length || occasions(day, first).length
    const state = visited ? 'visited' : day > today || !first || day < first ? 'outside' : 'missed'
    cells.push(
      `<button data-action="day" data-key="${day}" class="${state}" aria-pressed="${selected === day}" aria-label="${day} ${visited ? '已到访' : absence(day)}${festival ? ' 特别日' : ''}" ${day === today ? 'aria-current="date"' : ''}>${n}${festival ? icon(Star, 10) : ''}</button>`
    )
  }
  const stamp = entry ? hkDate(entry.at).toISOString().slice(11, 16) + ' 来到小屋' : absence(selected)
  const line = entry?.message || events[0]?.[1]
  return (
    heading('和 BULE 的日子') +
    `
  <div class="since">${icon(CalendarDays, 15)}${first ? '初次来访 · ' + first : '还没有来访记录'}</div>
  <div class="totals"><div>一起度过<strong>${count} 天</strong></div><div>完成专注<strong>${duration(minutes)}</strong></div></div>
  <div class="month">
    <button class="simple" data-action="month" data-key="-1" aria-label="上个月">${icon(ChevronLeft)}</button>
    <strong>${month.slice(0, 4)} 年 ${Number(month.slice(5))} 月</strong>
    <button class="simple" data-action="month" data-key="1" aria-label="下个月">${icon(ChevronRight)}</button>
    <button class="today" data-action="day" data-key="${today}">今天</button>
  </div>
  <div class="days">${[...'一二三四五六日'].map((d) => '<span>' + d + '</span>').join('')}${cells.join('')}</div>
  <div class="legend"><i></i>已到访<i></i>未到访${icon(Star, 12)}节日与纪念日</div>
  <div class="dayInfo">
    <strong>${Number(selected.slice(5, 7))} 月 ${Number(selected.slice(8))} 日${names.length ? ' · ' + safe(names.join(' · ')) : ''}</strong>
    <div>${stamp}${byDay[selected] ? ' · 专注 ' + duration(byDay[selected]) : ''}</div>
    ${line ? '<p>“' + safe(line) + '”</p>' : ''}
    ${action && action !== 'welcome' ? `<button data-action="perform" data-key="${action}">${icon(Sparkles)}${entry ? '再看一次' : '预览节日动作'}</button>` : ''}
  </div>
  <small>香港时间 · ${status}</small>`
  )
}
