import ServiceManagement
import SwiftUI

final class Model: ObservableObject {
  @Published var room: Room?
  @Published var page = "main" {
    didSet {
      if page == "journal" || oldValue == "journal" { channel.showJournal(page == "journal") }
    }
  }
  @Published var error = ""
  @Published var connected = false
  @Published var panelVisible = false
  @Published var powerSaving = ProcessInfo.processInfo.isLowPowerModeEnabled
  var screenSeconds = 0
  @Published var now = Date()
  @Published var usageSaveFailed = false
  @Published var keystrokesToday = 0
  @Published var keystrokesTotal = 0
  @Published var keystrokesAuthorized = true
  @Published var keystrokesSaveFailed = false
  @Published var keystrokesExpanded = false {
    didSet {
      if keystrokesExpanded { refreshKeystrokeSeries() }
    }
  }
  @Published var keystrokesRange = 7 {
    didSet {
      if keystrokesExpanded { refreshKeystrokeSeries() }
    }
  }
  @Published var keystrokesSeries: [KeystrokeDay] = []
  @Published var keystrokesPaused = UserDefaults.standard.bool(forKey: "keystrokesPaused") {
    didSet {
      if !Config.test { UserDefaults.standard.set(keystrokesPaused, forKey: "keystrokesPaused") }
      keystrokesPausedChanged?(keystrokesPaused)
    }
  }
  @Published var login = false
  @Published var minutes = 25
  @Published var avatar = MenuAvatar(rawValue: UserDefaults.standard.string(forKey: "menuAvatar") ?? "") ?? .bule {
    didSet {
      if !Config.test { UserDefaults.standard.set(avatar.rawValue, forKey: "menuAvatar") }
      refresh?()
    }
  }
  @Published var animate = !UserDefaults.standard.bool(forKey: "still") {
    didSet {
      UserDefaults.standard.set(!animate, forKey: "still")
      refresh?()
    }
  }
  @Published var sound = UserDefaults.standard.bool(forKey: "sound") {
    didSet { UserDefaults.standard.set(sound, forKey: "sound") }
  }
  @Published var celebrateFireworks =
    UserDefaults.standard.object(forKey: "celebrateFireworks") as? Bool ?? true
  {
    didSet {
      if !Config.test { UserDefaults.standard.set(celebrateFireworks, forKey: "celebrateFireworks") }
    }
  }
  @Published var fireworkVolume =
    UserDefaults.standard.object(forKey: "fireworkVolume") as? Double ?? 0.65
  {
    didSet {
      let clamped = min(1, max(0, fireworkVolume))
      if clamped != fireworkVolume {
        fireworkVolume = clamped
        return
      }
      if !Config.test { UserDefaults.standard.set(clamped, forKey: "fireworkVolume") }
      fireworkVolumeChanged?(clamped)
    }
  }
  @Published var fireworkStyle =
    UserDefaults.standard.string(forKey: "fireworkStyle") ?? "mixed"
  {
    didSet {
      if !Config.test { UserDefaults.standard.set(fireworkStyle, forKey: "fireworkStyle") }
      fireworkStyleChanged?(fireworkStyle)
    }
  }
  var refresh: (() -> Void)?
  var startFireworks: (() -> Void)?
  var fireworkVolumeChanged: ((Double) -> Void)?
  var fireworkStyleChanged: ((String) -> Void)?
  var keystrokesPausedChanged: ((Bool) -> Void)?
  var requestKeystrokeAccess: (() -> Void)?
  var keystrokeSeriesProvider: ((Int) -> [KeystrokeDay])?
  func refreshKeystrokeSeries() {
    keystrokesSeries = keystrokeSeriesProvider?(keystrokesRange) ?? []
  }
  let channel = Channel()
  func act(_ action: String) {
    channel.send(["op": "act", "action": action])
    page = "main"
  }
  func timer(_ op: String) {
    channel.send(["op": op, "id": room?.event.id ?? -1, "kind": "focus", "minutes": minutes])
  }
  func setLogin(_ on: Bool) {
    do {
      if on { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() }
      if SMAppService.mainApp.status == .requiresApproval {
        SMAppService.openSystemSettingsLoginItems()
      }
    } catch { self.error = "请先将 BULE 放进「应用程序」，再检查登录项权限。" }
    login = SMAppService.mainApp.status == .enabled
  }
}

private struct Hover: ButtonStyle {
  @State private var over = false
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.padding(.horizontal, 9).frame(height: 33)
      .background(
        RoundedRectangle(cornerRadius: 8).fill(
          Color.primary.opacity(configuration.isPressed ? 0.13 : over ? 0.07 : 0))
      )
      .contentShape(Rectangle()).onHover { over = $0 }
  }
}
struct Panel: View {
  @ObservedObject var model: Model
  @Environment(\.accessibilityReduceMotion) var reduce
  @State private var hoveredKeystrokeDay: String?
  @State private var keystrokeHover = false
  @State private var avatarPickerOpen = false
  let honey = Color(red: 1, green: 0.80, blue: 0.48)
  let indigo = Color(red: 0.30, green: 0.38, blue: 0.63)
  var room: Room? { model.room }
  private static let countFormatter: NumberFormatter = {
    let f = NumberFormatter()
    f.numberStyle = .decimal
    return f
  }()
  private static func countText(_ value: Int) -> String {
    countFormatter.string(from: NSNumber(value: value)) ?? "\(value)"
  }
  var sky: String {
    switch room?.weather {
    case "cloudy": return "cloud.fill"
    case "snow": return "cloud.snow.fill"
    case "rain": return "cloud.rain.fill"
    case "fog": return "cloud.fog.fill"
    case "storm": return "cloud.bolt.rain.fill"
    default: return room?.phase == "night" ? "moon.stars.fill" : "sun.max.fill"
    }
  }
  var weatherDetail: String {
    guard let room else { return "" }
    return [
      room.city, room.zone ?? (room.settings.weather == "local" ? "暂用香港时间" : nil), room.degrees,
      room.sunlight, room.status,
      room.settings.weather == "local" ? "Open-Meteo" : nil,
    ]
    .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · ")
  }
  var title: String {
    switch model.page {
    case "play": return "和 BULE 互动"
    case "journal": return "今天的足迹"
    case "prefs": return "偏好设置"
    default: return "BULE’s Little Room"
    }
  }
  private func rowLabel(_ icon: String, _ name: String) -> some View {
    HStack(spacing: 10) {
      Image(systemName: icon).frame(width: 19).foregroundStyle(.secondary).accessibilityHidden(true)
      Text(name)
      Spacer(minLength: 8)
    }
  }
  func row(_ icon: String, _ name: String, arrow: Bool = true, run: @escaping () -> Void)
    -> some View
  {
    Button(action: run) {
      HStack(spacing: 0) {
        rowLabel(icon, name)
        if arrow {
          Image(systemName: "chevron.right").font(.caption2.bold()).foregroundStyle(.tertiary)
        }
      }
    }.buttonStyle(Hover())
  }
  var body: some View {
    VStack(spacing: 7) {
      HStack(spacing: model.page == "prefs" ? 10 : nil) {
        if model.page != "main" {
          Button {
            avatarPickerOpen = false
            model.page = "main"
          } label: {
            Image(systemName: "chevron.left").frame(
              width: model.page == "prefs" ? 19 : 20, height: 20)
          }.buttonStyle(.plain).help("返回")
        } else {
          Image(systemName: "cloud.fill").foregroundStyle(.secondary)
        }
        Text(title).font(.system(size: 15, weight: .bold, design: .rounded))
        Spacer()
        if model.page == "main" {
          HStack(spacing: 4) {
            Image(systemName: sky)
            if let degrees = room?.degrees, !degrees.isEmpty {
              Text(degrees).font(.caption).monospacedDigit()
            }
          }.help(weatherDetail)
          Text(room?.clock ?? "··:··").monospacedDigit().font(.caption)
        }
      }.padding(.horizontal, model.page == "prefs" ? 9 : 7).frame(height: 28)
      if !model.error.isEmpty {
        Text(model.error).font(.caption).foregroundStyle(.orange).fixedSize(
          horizontal: false, vertical: true)
      }
      switch model.page {
      case "prefs": preferences
      case "journal": journal
      case "play": play
      default: main
      }
    }.font(.system(size: 13)).padding(13).frame(width: 308)
      .background(.ultraThinMaterial)
  }
  private var skyMoving: Bool {
    model.panelVisible && !reduce && model.animate && !model.powerSaving
  }

  var banner: some View {
    let weather = room?.weather ?? "clear"
    let reading = Portrait.isReading(room?.event.action)
    return HStack(spacing: 7) {
      TimelineView(.animation(minimumInterval: reading ? 0.05 : 0.1, paused: !skyMoving)) {
        context in
        Image(
          nsImage: Portrait.draw(
            room, skyMoving ? context.date.timeIntervalSince1970 : 0, size: 79)
        ).shadow(color: .black.opacity(0.14), radius: 4, y: 3)
      }.frame(width: 83)
      VStack(alignment: .leading, spacing: 5) {
        Text(model.connected ? "BULE " + (room?.label ?? "") : "正在回到小屋…").font(
          .system(size: 14, weight: .semibold))
        Text(room?.greeting?.message ?? room?.occasion ?? room?.weatherLine ?? phrase).font(
          .caption
        ).foregroundStyle(
          honey
        ).lineLimit(2).fixedSize(horizontal: false, vertical: true)
      }
      Spacer(minLength: 0)
    }.padding(.horizontal, 8).frame(height: 86).foregroundStyle(.white)
      .background {
        bannerSky
          .saturation(
            weather == "fog" ? 0.34 : weather == "cloudy" ? 0.43 : weather == "clear" ? 1 : 0.65
          )
          .overlay {
            if weather != "clear" {
              BannerWeather(weather: weather, moving: skyMoving)
            }
          }
          .clipShape(RoundedRectangle(cornerRadius: 14))
      }
  }
  // Use the same four blend weights as the harbour, including locked times.
  private var bannerSky: some View {
    let w = room?.weights ?? SkyWeights(night: 1, dawn: 0, day: 0, dusk: 0)
    func blend(_ night: Double, _ dawn: Double, _ day: Double, _ dusk: Double) -> Double {
      night * w.night + dawn * w.dawn + day * w.day + dusk * w.dusk
    }
    let sky = Color(
      red: blend(0.14, 0.39, 0.12, 0.46), green: blend(0.16, 0.41, 0.40, 0.28),
      blue: blend(0.31, 0.61, 0.62, 0.48))
    let horizon = Color(
      red: blend(0.26, 0.98, 0.44, 0.87), green: blend(0.32, 0.67, 0.79, 0.43),
      blue: blend(0.52, 0.59, 0.97, 0.52))
    let light = Color(
      red: blend(0.46, 1, 0.72, 1), green: blend(0.55, 0.83, 0.91, 0.64),
      blue: blend(0.92, 0.64, 1, 0.42))
    return ZStack {
      LinearGradient(
        colors: [horizon, sky], startPoint: UnitPoint(x: 0.5, y: -0.45),
        endPoint: UnitPoint(x: 0.56, y: 0.6))
      RadialGradient(
        colors: [light, horizon.opacity(0.8), horizon.opacity(0)], center: .bottomLeading,
        startRadius: 10, endRadius: 115
      ).opacity((1 - w.night * 0.72) * (room?.weather == "clear" ? 1 : 0.56))
      if room?.weather == "clear" {
        if w.night > 0 { clearSky(night: true).opacity(w.night) }
        if w.night < 1 { clearSky(night: false).opacity(1 - w.night) }
      } else {
        cornerCloud.offset(x: 9, y: 15)
      }
    }.animation(skyMoving ? .easeInOut(duration: 1.2) : nil, value: w)
  }
  private var cornerCloud: some View {
    Image(systemName: "cloud.fill").font(.system(size: 38))
      .foregroundStyle(.white.opacity(0.22))
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing)
  }
  // A single smooth rise and fall, then a long rest.
  private func twinkle(_ time: Double, every period: Double) -> Double {
    let phase = time.truncatingRemainder(dividingBy: period)
    return phase < 3.2 ? (1 - cos(phase * .pi / 1.6)) / 2 : 0
  }
  private func clearSky(night: Bool) -> some View {
    let moving = skyMoving
    return TimelineView(.animation(minimumInterval: 1 / 10, paused: !moving)) { context in
      let t = moving ? context.date.timeIntervalSinceReferenceDate : 0
      ZStack {
        if night {
          ForEach(0..<17, id: \.self) { i in
            // Stagger brief, soft peaks across the existing fixed star field.
            let offset = Double((i * 7) % 17) * 1.9
            let glow = moving ? twinkle(t + offset, every: 17 * 1.9) : 0
            Circle().fill(.white.opacity(0.48 + 0.32 * glow))
              .frame(width: i % 4 == 0 ? 2 : 1)
              .position(x: CGFloat((i * 73 + 21) % 275), y: CGFloat((i * 29 + 12) % 83))
          }
          Image(systemName: "sparkle").font(.caption2).foregroundStyle(honey)
            .brightness(0.15 * twinkle(t, every: 14)).offset(x: -37, y: -31)
        } else {
          // Keep both cloud banks at the edges, clear of the two lines of text.
          cornerCloud.offset(x: -7 + 18 * sin(t * 0.084), y: 12 + 1.4 * sin(t * 0.13))
          Image(systemName: "cloud.fill").font(.system(size: 17))
            .foregroundStyle(.white.opacity(0.15)).scaleEffect(x: 1.48, y: 0.76)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
            .offset(x: -82 + 27 * sin(t * 0.047 + 1.2), y: 1.5 + sin(t * 0.09))
        }
      }
    }.allowsHitTesting(false).accessibilityHidden(true)
  }
  var phrase: String {
    switch room?.event.action {
    case "sleep", "rest": return "书签夹好了，再睡五分钟……"
    case "read", "study": return "这一页，留给你一起读。"
    case "drink": return "才没有特意给你留一杯呢。"
    case "focus": return "你写你的，我翻书轻一点。"
    case "pause": return "回来时，接着这一页就好。"
    case "celebrate": return "这一轮，我们做到了！"
    case "wake": return "唔……我可没睡过头。"
    case "happy", "shy": return "小心，我的眼镜要歪啦。"
    case "watch" where room?.weather == "storm": return "听，远处打雷了。"
    case "watch" where room?.weather == "snow": return "又一片雪花！"
    case "watch" where room?.weather == "fog": return "雾把对岸藏起来了。"
    case "watch" where room?.weather == "rain": return "雨声里，好像藏着一句诗。"
    default: return "给你留了靠窗的位置。"
    }
  }
  private func statistic(_ icon: String, _ title: String, _ value: String) -> some View {
    VStack(spacing: 4) {
      HStack(spacing: 4) {
        Image(systemName: icon).accessibilityHidden(true)
        Text(title)
      }.font(.caption).foregroundStyle(.secondary)
      Text(value).font(.system(size: 14, weight: .semibold, design: .rounded))
        .monospacedDigit().lineLimit(1).minimumScaleFactor(0.82)
    }.frame(maxWidth: .infinity).accessibilityElement(children: .combine)
  }
  private var keystrokeStat: some View {
    Button {
      hoveredKeystrokeDay = nil
      if reduce {
        model.keystrokesExpanded.toggle()
      } else {
        withAnimation(.easeInOut(duration: 0.18)) { model.keystrokesExpanded.toggle() }
      }
    } label: {
      VStack(spacing: 4) {
        HStack(spacing: 3) {
          Image(systemName: "keyboard").accessibilityHidden(true)
          Text("今日敲击")
          Image(systemName: "chevron.down")
            .font(.system(size: 8, weight: .semibold))
            .rotationEffect(.degrees(model.keystrokesExpanded ? 180 : 0))
            .accessibilityHidden(true)
        }.font(.caption).foregroundStyle(.secondary)
        HStack(spacing: 3) {
          Text(Self.countText(model.keystrokesToday))
            .font(.system(size: 14, weight: .semibold, design: .rounded))
            .monospacedDigit()
            .foregroundStyle(model.keystrokesPaused ? .secondary : .primary)
            .lineLimit(1).minimumScaleFactor(0.75)
          if model.keystrokesPaused {
            Text("已暂停")
              .font(.system(size: 9, weight: .medium))
              .padding(.horizontal, 4).padding(.vertical, 1)
              .background(Capsule().fill(Color.orange.opacity(0.18)))
              .foregroundStyle(.orange)
          }
        }
      }
      .frame(maxWidth: .infinity)
      .padding(.vertical, 3)
      .background(
        RoundedRectangle(cornerRadius: 8)
          .fill(Color.primary.opacity(model.keystrokesExpanded ? 0.08 : keystrokeHover ? 0.06 : 0))
      )
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .onHover { keystrokeHover = $0 }
    .help("点击展开历史累计与最近 7 天 / 30 天敲击统计。仅统计次数，不记录具体按键。")
    .accessibilityLabel("今日敲击 \(model.keystrokesToday) 次\(model.keystrokesPaused ? "，已暂停" : "")")
    .accessibilityHint("点击展开历史累计与柱状图")
  }
  private var statistics: some View {
    HStack(spacing: 0) {
      statistic("heart", "相伴天数", "\(room?.days ?? 0) 天")
      Divider().frame(height: 24)
      keystrokeStat
      Divider().frame(height: 24)
      statistic("desktopcomputer", "今日在屏前", ScreenUsage.clock(model.screenSeconds))
        .help("今天使用 Mac 的时长（时:分:秒）。BULE 运行时统计，锁屏、休眠或连续 5 分钟无操作后暂停。")
    }.padding(.vertical, 5)
  }
  private var keystrokeAccessNotice: some View {
    HStack(spacing: 6) {
      Image(systemName: "hand.raised.fill").foregroundStyle(.orange).font(.caption)
      Text("需要「输入监控」权限以统计敲击").font(.caption).foregroundStyle(.secondary)
        .lineLimit(1).minimumScaleFactor(0.85)
      Spacer(minLength: 4)
      Button("去授权") { model.requestKeystrokeAccess?() }
        .buttonStyle(.bordered).controlSize(.mini)
    }
    .padding(.horizontal, 8).padding(.vertical, 6)
    .background(RoundedRectangle(cornerRadius: 9).fill(Color.orange.opacity(0.10)))
  }
  private var keystrokeDrawer: some View {
    let series = model.keystrokesSeries
    let maxCount = max(1, series.map(\.count).max() ?? 1)
    let rangeSum = series.reduce(0) { $0 + $1.count }
    let activeDay = series.first { $0.key == hoveredKeystrokeDay }
    return VStack(alignment: .leading, spacing: 8) {
      HStack(alignment: .center, spacing: 8) {
        VStack(alignment: .leading, spacing: 2) {
          HStack(spacing: 5) {
            Text("历史累计").font(.caption).foregroundStyle(.secondary)
            if model.keystrokesPaused {
              Text("已暂停")
                .font(.system(size: 10, weight: .medium))
                .padding(.horizontal, 5).padding(.vertical, 1)
                .background(Capsule().fill(Color.orange.opacity(0.18)))
                .foregroundStyle(.orange)
            }
          }
          Text(Self.countText(model.keystrokesTotal))
            .font(.system(size: 20, weight: .bold, design: .rounded))
            .monospacedDigit()
            .lineLimit(1).minimumScaleFactor(0.8)
        }
        Spacer(minLength: 4)
        HStack(spacing: 2) {
          ForEach([7, 30], id: \.self) { days in
            let selected = model.keystrokesRange == days
            Button("\(days)天") {
              hoveredKeystrokeDay = nil
              model.keystrokesRange = days
            }
            .buttonStyle(.plain)
            .font(.caption.weight(selected ? .semibold : .regular))
            .padding(.horizontal, 7).padding(.vertical, 3)
            .background(
              Capsule().fill(selected ? indigo.opacity(0.85) : Color.clear)
            )
            .foregroundStyle(selected ? .white : .secondary)
          }
        }
        .padding(2)
        .background(Capsule().fill(Color.primary.opacity(0.07)))
      }
      HStack {
        if let day = activeDay {
          Text("\(day.isToday ? "今天 · " : "")\(day.dateLabel)  \(Self.countText(day.count)) 次")
            .foregroundStyle(.primary)
        } else {
          Text("近 \(model.keystrokesRange) 天合计 \(Self.countText(rangeSum)) 次")
            .foregroundStyle(.secondary)
        }
        Spacer()
        Text("仅统计次数").foregroundStyle(.tertiary)
      }.font(.caption2).monospacedDigit()
      keystrokeChart(series: series, maxCount: maxCount)
      if !model.keystrokesAuthorized && !model.keystrokesPaused {
        Divider()
        HStack(spacing: 6) {
          Text("需在「输入监控」允许 BULE，授权后若未生效请重启。").font(.caption2).foregroundStyle(.secondary)
            .fixedSize(horizontal: false, vertical: true)
          Spacer(minLength: 4)
          Button("去授权") { model.requestKeystrokeAccess?() }
            .buttonStyle(.bordered).controlSize(.mini)
        }
      }
    }
    .padding(10)
    .background(
      RoundedRectangle(cornerRadius: 12)
        .fill(Color.primary.opacity(0.055))
        .overlay(
          RoundedRectangle(cornerRadius: 12).strokeBorder(Color.primary.opacity(0.08), lineWidth: 0.5)
        )
    )
  }
  private func keystrokeChart(series: [KeystrokeDay], maxCount: Int) -> some View {
    let spacing: CGFloat = model.keystrokesRange == 7 ? 7 : 2
    let radius: CGFloat = model.keystrokesRange == 7 ? 4 : 2
    return VStack(spacing: 4) {
      HStack(alignment: .bottom, spacing: spacing) {
        ForEach(series) { day in
          let ratio = Double(day.count) / Double(maxCount)
          let barHeight: CGFloat = day.count == 0 ? 2 : max(4, CGFloat(ratio) * 64)
          let hovered = hoveredKeystrokeDay == day.key
          let fill: Color =
            hovered ? honey
            : day.isToday ? indigo
            : Color.primary.opacity(day.count > 0 ? 0.28 : 0.10)
          VStack(spacing: 0) {
            Spacer(minLength: 0)
            RoundedRectangle(cornerRadius: radius)
              .fill(fill)
              .frame(height: barHeight)
          }
          .frame(maxWidth: .infinity).frame(height: 64)
          .contentShape(Rectangle())
          .onHover { over in
            if over {
              hoveredKeystrokeDay = day.key
            } else if hoveredKeystrokeDay == day.key {
              hoveredKeystrokeDay = nil
            }
          }
        }
      }
      if model.keystrokesRange == 7 {
        HStack(spacing: 7) {
          ForEach(series) { day in
            Text(day.shortLabel)
              .font(.system(size: 10, weight: day.isToday ? .semibold : .regular))
              .foregroundStyle(day.isToday ? .primary : .secondary)
              .frame(maxWidth: .infinity)
          }
        }
      } else if let first = series.first, let last = series.last {
        let mid = series[series.count / 2]
        HStack {
          Text(first.dateLabel)
          Spacer()
          Text(mid.dateLabel)
          Spacer()
          Text("今天")
        }.font(.system(size: 10)).foregroundStyle(.secondary).monospacedDigit()
          .accessibilityLabel("\(first.dateLabel) 至 \(last.dateLabel)")
      }
    }
  }
  var main: some View {
    Group {
      banner
      if let status = room?.status, !status.isEmpty {
        Text(status).font(.caption).foregroundStyle(.secondary)
      }
      statistics
      if model.keystrokesExpanded {
        keystrokeDrawer
      } else if !model.keystrokesAuthorized && !model.keystrokesPaused {
        keystrokeAccessNotice
      }
      if model.usageSaveFailed {
        Text("屏前时长暂未保存，正在重试").font(.caption).foregroundStyle(.orange)
      }
      if model.keystrokesSaveFailed {
        Text("键盘统计暂未保存，正在重试").font(.caption).foregroundStyle(.orange)
      }
      focus.disabled(!model.connected)
      Divider()
      VStack(spacing: 0) {
        row("house", "回到小屋", arrow: false) {
          model.channel.send([
            "op": "home", "root": Config.resources.appendingPathComponent("web").path,
            "port": Config.port,
          ])
        }.disabled(!model.connected)
        row("hand.wave", "和 BULE 互动") { model.page = "play" }.disabled(
          room?.timer != nil || !model.connected)
        row("book.closed", "查看今天的足迹") { model.page = "journal" }
        row("gearshape", "偏好设置") { model.page = "prefs" }
      }
      Divider()
      goodnight
    }
  }
  private var goodnight: some View {
    row("moon.stars", "和 BULE 说晚安", arrow: false) { NSApp.terminate(nil) }
      .help("关闭菜单栏应用，保留小屋和专注进度")
      .accessibilityHint("关闭菜单栏应用")
  }
  @ViewBuilder var focus: some View {
    if let timer = room?.timer {
      VStack(spacing: 7) {
        HStack {
          Text(timer.text(model.now)).font(.title3.monospacedDigit().bold())
          Text(timer.kind == "focus" ? "专注" : "休息").foregroundStyle(.secondary)
          Spacer()
          Button(timer.paused > 0 ? "继续" : "暂停") {
            model.timer(timer.paused > 0 ? "resume" : "pause")
          }
          Button("结束") { model.timer("stop") }
        }
        ProgressView(value: max(0, 1 - timer.remaining(model.now) / Double(timer.minutes * 60)))
          .tint(.orange)
      }.padding(.horizontal, 6)
    } else {
      HStack {
        Button {
          model.timer("start")
        } label: {
          Label("开始专注", systemImage: "timer").fontWeight(.medium).frame(maxWidth: .infinity)
        }.buttonStyle(.borderedProminent).tint(indigo)
        Picker("", selection: $model.minutes) {
          ForEach([1, 5, 15, 25, 45, 60, 90, 120], id: \.self) { Text("\($0) 分钟").tag($0) }
        }.labelsHidden().frame(width: 98)
      }.controlSize(.large)
    }
  }
  var play: some View {
    VStack(spacing: 2) {
      banner.padding(.bottom, 6)
      ForEach(
        [
          ["heart", "摸摸头", "happy"], ["sunrise", "叫醒它", "wake"], ["book", "读书", "read"],
          ["cup.and.saucer", "喝热可可", "drink"], ["moon", "睡觉", "sleep"], ["cloud", "看看窗外", "watch"],
          ["leaf", "浇花", "water"],
        ], id: \.self
      ) { item in
        row(item[0], item[1], arrow: false) { model.act(item[2]) }
      }.disabled(room?.timer != nil || !model.connected)
      Divider().padding(.vertical, 4)
      row("fireworks", "放烟花", arrow: false) { model.startFireworks?() }
        .disabled(room?.timer != nil)
    }
  }
  var journal: some View {
    let entries = room?.journal ?? []
    return ScrollView {
      LazyVStack(alignment: .leading, spacing: 12) {
        Text((room?.day ?? "") + " · 香港时间").foregroundStyle(.secondary)
        if entries.isEmpty { Text("今天的第一页，还在等你。") }
        ForEach(entries.indices, id: \.self) { i in
          let e = entries[i]
          HStack(alignment: .top) {
            Text(Self.formatter.string(from: Date(timeIntervalSince1970: e.at / 1000)))
              .monospacedDigit().foregroundStyle(.secondary)
            Text(e.text + ((e.count ?? 1) > 1 ? " × \(e.count ?? 1)" : "")).fixedSize(horizontal: false, vertical: true)
          }
        }
      }.frame(maxWidth: .infinity, alignment: .leading).padding(8)
    }.frame(height: 302)
  }
  static let formatter: DateFormatter = {
    let f = DateFormatter()
    f.timeZone = TimeZone(secondsFromGMT: 28800)
    f.dateFormat = "HH:mm"
    return f
  }()
  private func preferenceSwitch(_ icon: String, _ name: String, isOn: Binding<Bool>) -> some View {
    Toggle(isOn: isOn) { rowLabel(icon, name) }
      .toggleStyle(.switch)
      .padding(.horizontal, 9)
      .frame(height: 37)
  }
  private static let avatarPreviews = MenuAvatar.allCases.map {
    ($0, $0.status(nil, at: 0, moving: false).0.template())
  }

  private var avatarPicker: some View {
    let currentImage = Self.avatarPreviews.first { $0.0 == model.avatar }?.1
    return VStack(spacing: 6) {
      Button {
        withAnimation(reduce ? nil : .easeInOut(duration: 0.18)) {
          avatarPickerOpen.toggle()
        }
      } label: {
        HStack(spacing: 8) {
          rowLabel("face.smiling", "菜单栏形象")
          if let currentImage {
            Image(nsImage: currentImage)
              .renderingMode(.template)
              .scaleEffect(0.84)
              .frame(height: 18)
              .foregroundStyle(.primary)
              .accessibilityHidden(true)
          }
          Text(model.avatar.name)
            .font(.caption)
            .foregroundStyle(.secondary)
          Image(systemName: "chevron.right")
            .font(.caption2.bold())
            .foregroundStyle(.tertiary)
            .rotationEffect(.degrees(avatarPickerOpen ? 90 : 0))
        }
      }
      .buttonStyle(Hover())
      .accessibilityValue(model.avatar.name)
      .accessibilityHint(avatarPickerOpen ? "收起形象列表" : "展开全部形象")

      if avatarPickerOpen {
        VStack(spacing: 6) {
          LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 3), spacing: 6) {
            ForEach(Self.avatarPreviews, id: \.0) { avatar, image in
              let selected = avatar == model.avatar
              Button {
                model.avatar = avatar
              } label: {
                VStack(spacing: 4) {
                  Image(nsImage: image).renderingMode(.template)
                  Text(avatar.name).font(.caption).lineLimit(1)
                }
                .frame(maxWidth: .infinity).frame(height: 50)
                .background(
                  RoundedRectangle(cornerRadius: 9)
                    .fill(selected ? Color.accentColor.opacity(0.19) : Color.primary.opacity(0.06))
                )
                .overlay {
                  if selected {
                    RoundedRectangle(cornerRadius: 9).strokeBorder(Color.accentColor, lineWidth: 1.5)
                  }
                }
                .contentShape(Rectangle())
              }
              .buttonStyle(.plain)
              .accessibilityLabel(avatar.name)
              .accessibilityAddTraits(selected ? .isSelected : [])
            }
          }
          Text("仅更换菜单栏图标")
            .font(.caption2)
            .foregroundStyle(.tertiary)
            .frame(maxWidth: .infinity, alignment: .trailing)
        }
        .padding(7)
        .background(
          RoundedRectangle(cornerRadius: 11)
            .fill(Color.primary.opacity(0.045))
            .overlay(
              RoundedRectangle(cornerRadius: 11).strokeBorder(Color.primary.opacity(0.07), lineWidth: 0.5)
            )
        )
        .padding(.horizontal, 4)
        .padding(.bottom, 3)
      }
    }
  }

  var preferences: some View {
    VStack(spacing: 0) {
      avatarPicker
      preferenceSwitch("sparkles", "菜单栏动画", isOn: $model.animate)
      Divider().padding(.vertical, 7)
      preferenceSwitch(
        "power.circle", "登录时自动启动", isOn: Binding(get: { model.login }, set: model.setLogin))
      preferenceSwitch(
        "keyboard", "统计键盘敲击",
        isOn: Binding(get: { !model.keystrokesPaused }, set: { model.keystrokesPaused = !$0 }))
      preferenceSwitch("bell", "专注完成提示音", isOn: $model.sound)
      preferenceSwitch("fireworks", "专注庆祝烟花", isOn: $model.celebrateFireworks)
      HStack(spacing: 0) {
        rowLabel("wand.and.stars", "烟花样式")
        Picker("烟花样式", selection: $model.fireworkStyle) {
          Text("随机混放").tag("mixed")
          Text("小八轮廓").tag("hachi")
          Text("吉伊轮廓").tag("chiikawa")
          Text("乌萨奇轮廓").tag("usagi")
          Text("自嘲熊轮廓").tag("jokebear")
          Text("彩虹千轮").tag("rainbow")
          Text("鎏金锦冠").tag("brocade")
          Text("子母花束").tag("crossette")
          Text("星环蝶舞").tag("saturn")
        }.labelsHidden().fixedSize()
      }.padding(.horizontal, 9).frame(height: 37)
      HStack(spacing: 10) {
        Image(systemName: model.fireworkVolume <= 0.005 ? "speaker.slash" : "speaker.wave.2")
          .frame(width: 19).foregroundStyle(.secondary).accessibilityHidden(true)
        Text("烟花音量")
        Slider(value: $model.fireworkVolume, in: 0...1)
          .controlSize(.small)
          .accessibilityLabel("烟花音量")
        Text("\(Int((model.fireworkVolume * 100).rounded()))%")
          .font(.caption).monospacedDigit().foregroundStyle(.secondary)
          .frame(width: 34, alignment: .trailing)
      }.padding(.horizontal, 9).frame(height: 37)
      Divider().padding(.vertical, 7)
      preferenceSwitch(
        "pawprint", "自由探索",
        isOn: Binding(
          get: { room?.settings.auto ?? false },
          set: { model.channel.send(["op": "settings", "auto": $0]) }))
      HStack(spacing: 0) {
        rowLabel("cloud.sun", "小屋天气")
        Picker(
          "小屋天气",
          selection: Binding(
            get: { room?.settings.weather ?? "auto" },
            set: { model.channel.send(["op": "settings", "weather": $0]) })
        ) {
          Text("自动").tag("auto")
          Text("跟随当地").tag("local")
          Text("晴朗").tag("clear")
          Text("阴天").tag("cloudy")
          Text("下雨").tag("rain")
          Text("飘雪").tag("snow")
          Text("雷雨").tag("storm")
          Text("雾天").tag("fog")
        }.labelsHidden().fixedSize()
      }.padding(.horizontal, 9).frame(height: 37)
      if room?.settings.weather == "local" {
        Text(weatherDetail).font(.caption).foregroundStyle(.secondary)
          .frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 9)
          .fixedSize(horizontal: false, vertical: true)
      }
      preferenceSwitch(
        "clock", room?.settings.weather == "local" ? "跟随当地时间" : "跟随香港时间",
        isOn: Binding(
          get: { room?.settings.fixedMinute == -1 },
          set: { on in
            let parts = room?.clock.split(separator: ":").compactMap { Int($0) } ?? []
            if parts.count == 2 {
              model.channel.send([
                "op": "settings", "fixedMinute": on ? -1 : parts[0] * 60 + parts[1],
              ])
            }
          }))
      Divider().padding(.vertical, 7)
      row("folder", "查看本地存档", arrow: false) {
        NSWorkspace.shared.open(URL(fileURLWithPath: Config.directory))
      }
      goodnight
    }
  }
}
