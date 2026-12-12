import AppKit

enum Browser {
  static let ids = ["com.apple.Safari", "com.google.Chrome"]
  static func source(_ safari: Bool, port: Int) -> String {
    let app = safari ? "Safari" : "Google Chrome"
    let select = safari ? "set current tab of w to t" : "set active tab index of w to i"
    let reveal = safari ? "set miniaturized of w to false" : "set minimized of w to false"
    return """
      tell application "\(app)"
        repeat with w in windows
          set i to 0
          repeat with t in tabs of w
            set i to i + 1
            try
              set addr to URL of t
              repeat with baseURL in {"http://127.0.0.1:\(port)/", "http://localhost:\(port)/"}
                set rootURL to contents of baseURL
                if addr is rootURL or addr starts with (rootURL & "?") or addr starts with (rootURL & "#") or addr starts with (rootURL & "index.html") then
                  \(select)
                  try
                    \(reveal)
                  end try
                  try
                    set index of w to 1
                  end try
                  activate
                  return true
                end if
              end repeat
            end try
          end repeat
        end repeat
      end tell
      return false
      """
  }
  static var opening = false
  static func show(_ url: URL, connected: [String], onFallback: @escaping (String) -> Void) {
    guard !opening else { return }
    opening = true
    let apps = ids.compactMap {
      NSRunningApplication.runningApplications(withBundleIdentifier: $0).first
    }
    let ordered = apps.sorted {
      connected.contains($0.bundleIdentifier ?? "")
        && !connected.contains($1.bundleIdentifier ?? "")
    }
    DispatchQueue.global(qos: .userInitiated).async {
      var found = false
      var denied = false
      for app in ordered {
        let safari = app.bundleIdentifier == ids[0]
        var error: NSDictionary?
        let script = NSAppleScript(source: source(safari, port: url.port ?? Config.port))
        if script?.executeAndReturnError(&error).booleanValue == true {
          found = true
          break
        }
        if error != nil { denied = true }
      }
      let activated = found
      let failed = denied
      DispatchQueue.main.async {
        defer { DispatchQueue.main.asyncAfter(deadline: .now() + 1.6) { opening = false } }
        guard !activated else { return }
        if let app = connected.compactMap({
          NSRunningApplication.runningApplications(withBundleIdentifier: $0).first
        }).first {
          app.activate()
          onFallback("小屋已打开。允许自动化后可直接切换到小屋标签。")
        } else {
          NSWorkspace.shared.open(url)
          if failed { onFallback("已用默认浏览器打开。可在系统设置中允许自动化。") }
        }
      }
    }
  }
}
