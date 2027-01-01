<div align="center">

# 🌙 BULE's Little Room

**一间可自由装修的 Three.js 3D 虚拟书房，也是一只住在 macOS 菜单栏里的陪伴小云朵。**

BULE 会坐在书桌前陪你专注学习，在窗边看维港日出与灯光秀，钻进星夜小床睡觉，<br/>
也可以随时在你的 Mac 桌面上放一场带有角色轮廓与立体声音效的烟花。

[✨ 沉浸模式与光影指南](docs/immersion.md) · [🍎 Mac 菜单栏应用手册](docs/macos.md) · [📊 性能实测](docs/performance.md) · [🖼️ 实机运行相册](docs/immersion/gallery.html)

<br/>

<img src="docs/immersion/panorama.png" alt="BULE's Little Room 雪夜维港沉浸全景" width="100%"/>

<br/>

*按 `F` 进入全屏沉浸模式，按 `Esc` 返回 · 无需账号与外部素材，纯本地资源运行*

</div>

---

## ✨ 功能一览

- **🏡 3D 虚拟书房与自主生活**：手工贝塞尔立体云朵角色 BULE，按真实时段与天气自由阅读、喝热可可、浇花、看维港或盖上星星被睡觉；支持 5 大分类 27 种模型自由装修与 60 步撤销重做。
- **🌅 实时光影与维港窗景**：清晨斜阳穿窗投影、黄昏晚霞、夜间星月倒影与每晚 `20:00` 维港灯光秀；支持每 45 分钟本地模拟天气，或通过 Mac 应用「跟随当地」同步 [Open-Meteo](https://open-meteo.com/) 实况与日出日落。
- **🎬 沉浸模式与 17 轨自合成混音**：提供**小屋全景 / 电影模式（9 组运镜）/ 学习陪伴 / 晚安模式（45 秒柔和淡出）**，内置 5 套声音预设与 17 条 Web Audio 本地合成音轨。
- **🎆 Mac 桌面互动烟花**：基于 SpriteKit + `AVAudioEngine` 的多屏透明置顶烟花，含 **9 种样式（含小八、吉伊、乌萨奇、自嘲熊 4 款角色轮廓）**、长按蓄力、空格齐射、立体声合成音效与峰值限幅器，并支持专注完成自动庆祝。
- **🍎 Mac 原生菜单栏应用（`BULE.app`）**：关掉网页后 BULE 仍在后台继续生活；提供 **6 款菜单栏动态形象**、**被动式全局键盘敲击统计（7/30 天趋势图）**、**今日在屏前时长**，并与网页端无缝共享作息、专注、足迹与日历。

---

## 🌅 四时光影与维港窗景

窗景、挂钟和作息默认跟随香港时间，也可点击左上角时间自由切换清晨、白天、黄昏、夜晚或锁定具体时刻；天气支持晴朗、阴天、下雨、飘雪、雷雨、雾天与自动模拟。

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/immersion/morning.png" alt="清晨斜阳"/><br/>
      <sub><b>清晨斜阳</b> · 柔和晨光与移动窗影</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/immersion/dusk.png" alt="黄昏晚霞"/><br/>
      <sub><b>黄昏晚霞</b> · 暖紫落日与城市天际线</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/immersion/show.png" alt="维港 20:00 灯光秀"/><br/>
      <sub><b>20:00 维港灯光秀</b> · 每晚约 52 秒射灯与红帆船</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/immersion/film-tree.png" alt="飘雪星夜近景"/><br/>
      <sub><b>飘雪星夜</b> · 电影模式窗景与圣诞树</sub>
    </td>
  </tr>
</table>

- **跟随当地实况**：在「小屋天气」选择「跟随当地」，`BULE.app` 通过 macOS 粗略定位（`0.05°` 网格取整）每 30 分钟更新一次 [Open-Meteo](https://open-meteo.com/) 实时天气、气温与当地日出日落曲线；休眠满 1 小时唤醒后重新定位一次。详见[定位与隐私说明](docs/macos.md#跟随当地)。
- **贴合天色的日常作息**：清晨偏爱热可可和浇花，白天更常看书，雨雪天喜欢阅读，天冷爱捧热可可，夜深钻进星星被伴着呼吸起伏熟睡。点击熟睡的 BULE、被子或选择「互动 → 叫醒它」，它会起身伸懒腰并保持一段清醒时间。
- **每日足迹**：左上角「足迹」按时间倒序保留最近 100 条日常活动（5 分钟内同类自动活动合并计数）与最多 200 条问候及专注成果。

---

## 🎆 桌面互动烟花（macOS）

在菜单栏应用点击 **「和 BULE 互动 → 放烟花」**，即可在当前所有 Mac 显示器上展开透明置顶的桌面烟花画布；专注计时顺利完成时，也会自动在桌面绽放不拦截点击的庆祝烟花。

<div align="center">
  <img src="docs/fireworks.png" alt="macOS 桌面互动烟花：小八、吉伊、乌萨奇、自嘲熊角色轮廓与经典礼花" width="100%"/><br/>
  <sub><b>透明置顶桌面烟花</b> · 顶部毛玻璃浮动样式栏 + 四款角色轮廓（小八 · 吉伊 · 乌萨奇 · 自嘲熊）与经典礼花</sub>
</div>

### 两种模式

- **自由放烟花模式**：铺满全部显示器，顶部浮现可自动淡出的毛玻璃样式选择栏；退出时立即归还桌面与原应用焦点，空中余烬自然飘散。
- **专注庆祝模式**：专注倒计时结束时自动触发多发编排齐射，并以当前所选角色（随机模式下默认小八）作为满蓄力压轴终章；可在「偏好设置 → 专注庆祝烟花」自由开关。

### 9 种烟花样式

| 分类 | 可选样式 |
| --- | --- |
| **角色轮廓（4 款）** | `小八轮廓` · `吉伊轮廓` · `乌萨奇轮廓` · `自嘲熊轮廓` |
| **经典礼花（4 款）** | `彩虹千轮` · `鎏金锦冠` · `子母花束` · `星环蝶舞` |
| **综合编排（1 款）** | `随机混放`（多款样式与角色惊喜穿插） |

### 操控与音效

| 操作 | 效果 |
| --- | --- |
| **左键单击** | 在指针位置发射一发烟花 |
| **左键长按蓄力** | 按住越久蓄力越满，绽放范围、粒子密度与外圈光环显著增强 |
| **按住 / 点按 `Space`** | 多点齐射（短按 5 发，长按蓄力最多 7 发横跨全屏） |
| **数字键 `1`–`9`** | 实时切换 9 种烟花样式，与顶部样式栏和偏好设置同步 |
| **`M` 键** | 自由模式下快速静音 / 恢复烟花音效 |
| **`Esc` 或点击菜单栏图标** | 优雅退出自由放烟花模式 |

> **程序化本地合成音效**：基于 `AVAudioEngine` 实时合成升空、爆裂与二次噼啪声，按落点位置自动计算左右声道声像，内置峰值限幅器（Peak Limiter）与独立音量滑块，多发齐射清晰通透不削波。

---

## 🍎 Mac 菜单栏应用（`BULE.app`）

Apple Silicon Mac（macOS 14+）可直接双击项目根目录的 **`BULE.app`** 运行，内置网页资源与共享服务，日常无需手动启动 npm。关闭网页后，BULE 仍会在菜单栏按作息生活，并与网页端实时同步专注、天气、足迹与日历。

<div align="center">
  <img src="docs/menu-avatars.gif" alt="菜单栏动态形象：小八、跑跑猫、糯米猫、乌萨奇、自嘲熊" width="600"/><br/>
  <sub><b>菜单栏动态形象</b> · 从左到右：小八 · 跑跑猫 · 糯米猫 · 乌萨奇 · 自嘲熊（默认 BULE 云朵随天气/节日/专注变化）</sub>
</div>

<br/>

<table>
  <tr>
    <td width="38%" align="center" valign="top">
      <img src="docs/menu-panel.png" alt="原生深色菜单栏面板与近 7 天键盘敲击统计图" width="270"/><br/>
      <sub>新版深色菜单栏面板 · 展开近 7 天敲击柱状图</sub>
    </td>
    <td width="62%" valign="top">
      <h4>🐾 6 款菜单栏形象与折叠选择器</h4>
      <p>在「偏好设置 → 菜单栏形象」点开折叠式 3 列预览网格即可切换 <b>BULE</b>、<b>小八</b>、<b>跑跑猫</b>、<b>糯米猫</b>、<b>乌萨奇</b>、<b>自嘲熊</b>。采用透明模板自动适配菜单栏深浅外观，面板收起或无操作时自动降频省电，并尊重系统「减弱动态效果」与低电量模式。</p>
      <h4>⌨️ 全局键盘敲击统计 & 7/30 天柱状图</h4>
      <p>主面板实时展示<b>今日敲击</b>，点击即可展开统计抽屉，查看<b>历史累计</b>与<b>近 7 天 / 30 天柱状图</b>（悬停柱条查看单日明细），支持随时暂停/继续。基于 <code>CGEventTap</code>（<code>.listenOnly</code>）被动监听，<b>仅统计次数，绝不记录任何按键内容、键值或窗口信息</b>，按香港时间零点切日并本地保存至 <code>.bule/keystrokes.json</code>（需授予系统「输入监控」权限）。</p>
      <h4>🖥️ 今日在屏前时长</h4>
      <p>自动按 <code>时:分:秒</code> 累计今日活跃使用 Mac 的时长；锁屏、休眠或连续 5 分钟无输入自动暂停，数据仅存本地 <code>.bule/screen-time.json</code>。</p>
    </td>
  </tr>
</table>

> 更多关于安装到「应用程序」、登录自启、原浏览器数据迁移、快照恢复与性能基准，请参阅 [Mac 菜单栏应用手册](docs/macos.md) 与 [性能实测说明](docs/performance.md)。

---

## 🎬 沉浸模式、专注陪读与声音混音

按 **`F`**（或点击右上角全屏按钮）进入沉浸模式，移动鼠标在右下角切换 **小屋全景 / 电影模式 / 学习陪伴 / 晚安模式**，静止 5 秒自动隐藏控件，按 **`Esc`** 返回。

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/immersion/focus.png" alt="沉浸学习陪伴"/><br/>
      <sub><b>学习陪伴</b> · 专注计时与书桌近景视角</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/immersion/celebrate.png" alt="专注完成撒彩纸庆祝"/><br/>
      <sub><b>完成庆祝</b> · 挥手跳跃、双轮彩纸与桌面烟花</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/immersion/goodnight.png" alt="晚安模式熟睡的 BULE"/><br/>
      <sub><b>晚安模式</b> · 星星被随呼吸起伏，15/30/60 分钟柔和淡出</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/immersion/sound.png" alt="声音混音设置"/><br/>
      <sub><b>声音混音</b> · 5 套氛围预设与 17 条本地合成音轨</sub>
    </td>
  </tr>
</table>

- **专注陪读**：支持 `15 / 25 / 45 / 60` 分钟及自定义 `1–120` 分钟，倒计时支持暂停、继续、刷新恢复与 5 分钟休息。BULE 会坐到软垫椅上翻页、扶眼镜、做笔记；计时结束时撒彩纸庆祝，Mac 端还会联动触发桌面庆祝烟花。
- **声音混音**：在「小屋设置 → 声音混音」选择「雨夜书房」「维港深夜」「冬日暖屋」「清晨时光」「安静陪伴」，或自由调节雨打玻璃、远雷、海浪、翻页、书写、挂钟滴答等 17 条独立音轨，支持随天气与角色动作自动联动。
- **更多画面**：[捧着热可可的 BULE](docs/immersion/film-cup.png) · [认真读书特写](docs/immersion/film-read.png) · [BULE 经典特写](docs/bule.png) · [完整实机运行相册](docs/immersion/gallery.html)

---

## 🛋️ 自由装修、日历与互动

<table>
  <tr>
    <td width="33%" align="center">
      <img src="docs/editor.png" alt="装修界面"/><br/>
      <sub><b>自由装修</b> · 5 大分类 27 种模型</sub>
    </td>
    <td width="33%" align="center">
      <img src="docs/calendar.png" alt="和 BULE 的日子日历"/><br/>
      <sub><b>相伴日历</b> · 来访、问候与专注统计</sub>
    </td>
    <td width="33%" align="center">
      <img src="docs/christmas.png" alt="圣诞节日迎接"/><br/>
      <sub><b>节日仪式</b> · 礼物、灯笼、满月与星光</sub>
    </td>
  </tr>
</table>

### 装修与节日

1. 点击 **「装修」**，从 **家具、植物、摆件、灯饰、圣诞** 5 个分类挑选共 27 种模型（可重复添加）。
2. 在地板、桌面（写字台、茶几、床头柜、书柜顶）或墙面点击放置，自动检测边界与碰撞，桌面摆件随家具同步移动与旋转。
3. 支持 **60 步撤销/重做**，常用快捷键：`R` 旋转（45° / 换墙）、`Delete` / `Backspace` 移除、`Cmd/Ctrl + Z` 撤销（加 `Shift` 重做）、`Esc` 取消或退出。
4. 点击 **「圣诞」** 可一键收纳或恢复圣诞树、礼物、花环和彩灯；窗帘支持在「装修 → 摆件 → 湖蓝窗帘」切换窄幅、标准、宽幅或移除。

### 和 BULE 的日子

- **来访与里程碑**：按真实香港时间记录初次来访、相伴天数（中断不清零）与每日首句问候，在第 7、30、100、365 天、每 500 天及相遇周年点亮纪念标记。
- **节假日彩蛋**：春节、元宵节挂起红灯笼，中秋升起明月，圣诞送出礼物，元旦与七夕点亮星光；点击星标日期可重播节日动作。2027 年农历正月已对照[香港天文台公历与农历对照表](https://www.hko.gov.hk/en/gts/time/calendar/pdf/files/2027e.pdf)修正。

### 房间操作速查

| 操作 | 效果 |
| --- | --- |
| 点击空地或地毯 | BULE 沿可达路线飞向金色目标圈，自动绕开家具 |
| 点击书桌 / 书本 / 书架 | 坐下自习或在书架旁阅读 |
| 点击床 / 沙发 / 窗户 | 盖星星被睡觉、沙发小憩或看维港窗景 |
| 点击热可可 / 植物 / 地球仪 | 加热捧杯喝可可、浇花或转动地球仪 |
| 点击 BULE | 轻点弹跳冒爱心，连点会害羞，睡着时可叫醒 |
| 点击左下角头像或「互动」 | 快捷触发摸摸头、读书、小憩、呼唤、睡觉、叫醒、喝可可、看窗外 |
| 拖动 / 滚轮 / 右键（或 Shift）拖动 | 环绕镜头（挡视线墙面自动隐藏）、缩放视角、平移构图 |
| `F` / `Esc` | 进入 / 退出全屏沉浸模式 |
| 底部「灯光」/「拍照」 | 切换暖灯与月光照明；一键隐藏 UI 并下载当前视角 PNG |

---

## 🚀 快速开始

### 网页版

需要 **Node.js 22.12+**、npm 以及支持 WebGL 2 的现代浏览器（已在 Node.js 26 与 Chrome 完成测试）。

```sh
git clone https://github.com/kyh7/Agent_room.git
cd Agent_room
npm ci
npm run dev
```

打开 [http://127.0.0.1:5173/](http://127.0.0.1:5173/) 即可进入小屋（`Ctrl+C` 停止开发服务）。

构建与预览生产静态版本（`dist/` 可直接独立部署，无需账号或 API 密钥）：

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

### Mac 菜单栏应用（Apple Silicon · macOS 14+）

直接双击根目录 **`BULE.app`** 即可运行。若需从源码重新构建（需要 Xcode 命令行工具与 Node.js 22.12+；构建脚本优先使用本机代码签名证书以保持系统权限稳定，无证书时自动回退临时签名）：

```sh
npm run mac:build
npm run mac:start
```

清理可再生的构建缓存与旧测试产物（先预览，确认后再执行清理；保留 `.bule` 存档与源码）：

```sh
npm run clean
npm run clean:apply
```

---

## 💾 本地保存

项目所有数据均保存在本机，不上传任何云端账号：

- **共享服务存档（隐藏目录 `.bule/`，已排除在 Git 外）**：
  - `.bule/life.json` & `.bule/life.day-0..6.json`：共享作息、布置、收纳、天气、专注计时、足迹、日历及按日轮换快照。
  - `.bule/memories.json`：日历、问候与专注完成记录，多浏览器/端口访问本机服务时自动共享。
  - `.bule/keystrokes.json`：按香港日期保存每日键盘敲击总次数（不含具体按键）。
  - `.bule/screen-time.json`：按香港日期保存 Mac 活跃在屏时长（不含窗口或应用名）。
- **浏览器本地存储（`localStorage`）**：`bule.room.v1`（布局、灯光、镜头、音乐与设置）、`bule.memory.v1`（静态回退日历）、`bule.immersive.v1`（沉浸偏好）、`bule.sound.v1`（混音配置）。备份数据时请一并复制 `.bule/` 目录，恢复快照方法见 [docs/macos.md](docs/macos.md#存档和恢复)。

---

## 🧪 测试

```sh
# Node.js 单元测试 & 网页端 E2E / 视觉场景测试
npm test
npm run test:e2e
npm run test:calendar
npm run test:scenes
npm run build
npm run test:sync
npm run test:preview

# macOS 原生模块测试（烟花 / 敲击统计 / 屏前时长 / 当地天气 / 跨端同步）
npm run test:fireworks
npm run test:keystrokes
npm run test:usage
npm run test:weather
npm run test:paired
```

<details>
<summary>查看测试说明与代码格式化命令</summary>

- `npm test`：覆盖默认布局、网格寻路、障碍边界、桌面联动、作息、时间、计时、来访去重、节日与存档恢复。
- `npm run test:e2e` / `test:calendar` / `test:scenes` / `test:sync` / `test:preview`：基于 Playwright 与独立隔离配置验证 3D 交互、装修、日历、光影天气、跨端断线重连与生产包加载（仅安装 Edge 时可在命令前加 `BROWSER_CHANNEL=msedge`）。
- `npm run test:fireworks`：验证 9 种烟花样式、4 款角色轮廓点阵、蓄力与空格齐射物理、程序化音频缓冲、峰值限幅器与防抢占音池生命周期。
- `npm run test:keystrokes`：验证修饰键边缘检测、自动连发过滤、跨日归档与 7/30 天序列聚合。
- `npm run test:usage` / `test:weather` / `test:paired`：验证在屏时长统计、Open-Meteo 天气与昼夜曲线同步及打包应用与无头浏览器联动。
- `npm run format`：使用 Prettier 格式化前端源码与测试文件。

</details>

---

## 🧩 架构与模块说明

<details>
<summary>展开查看前端（<code>src/</code>）、本地服务（<code>service/</code>）与 macOS 原生端（<code>macos/</code>）文件职责</summary>

| 路径 | 职责 |
| --- | --- |
| `src/bule.js` | 手工贝塞尔轮廓与多层截面立体云朵角色（独立眼睛、镜框、镜链、蝴蝶结） |
| `src/life.js`、`src/gestures.js`、`src/habits.js` | 时段与天气、随机作息、番茄钟、足迹、动作、道具动画及跨端共享习惯逻辑 |
| `src/calendar.js`、`src/memory.js`、`src/keepsake.js`、`local-memory.js` | 日历、问候、相伴里程碑统计与本地持久化 |
| `src/festive.js`、`src/celebration.js` | 节日动作与彩纸/礼物/灯笼/月亮/星星特效 |
| `src/layout.js`、`src/editor.js` | 27 种物品规格、旋转包围体碰撞、可达寻路、台面联动、缩略图与 60 步装修历史 |
| `src/models.js`、`src/shapes.js`、`src/quilt.js` | 参数化家具、植物与装饰，星星被形变及静态网格合并 |
| `src/room.js`、`src/art.js`、`src/harbour.js`、`src/weather.js` | 双墙剖面、三维地板与窗框、分层维港风景、红帆船、月相、海面反射与窗面天气 |
| `src/lighting.js`、`src/indoor.js`、`src/daylight.js` | 太阳轨迹、真实窗影、智能灯具调光与室内微动态 |
| `src/immersive.js`、`src/preferences.js`、`src/director.js` | 沉浸界面、屏保时钟偏好、自动构图与 9 组电影镜头运动 |
| `src/audio.js`、`src/mixer.js`、`src/synth.js`、`src/songs.js` | 5 套声音预设、17 条分轨混音与 Web Audio 本地合成 |
| `src/view.js`、`src/main.js`、`src/ui.js`、`src/connection.js` | 正交镜头、射线拾取、拍照、中文工具栏、触屏适配与共享服务连接 |
| `service/server.js`、`service/engine.js`、`service/forecast.js`、`service/persistence.js`、`service/restore.js` | Unix 域套接字与同源 HTTP 共享后台服务、离线作息推进、天气缓存与原子快照恢复 |
| `macos/Fireworks.swift` | 多屏 SpriteKit 桌面烟花、9 种预设（4 款角色轮廓）、蓄力/齐射与 `AVAudioEngine` + Peak Limiter 合成音效 |
| `macos/KeystrokeStats.swift` | 基于 `CGEventTap`（`.listenOnly`）的被动式全局敲击计数、香港时区日历切日与 7/30 天数据存储 |
| `macos/MenuAvatar.swift`、`macos/Portrait.swift` | 6 款菜单栏动态矢量形象（BULE、小八、跑跑猫、糯米猫、乌萨奇、自嘲熊）与省电节拍时钟 |
| `macos/Panel.swift`、`macos/BannerWeather.swift`、`macos/main.swift` | SwiftUI 原生菜单栏面板、可折叠形象选择器、7/30 天柱状图抽屉、实时天空横幅与生命周期管理 |
| `macos/ScreenUsage.swift`、`macos/LocalWeather.swift`、`macos/Channel.swift`、`macos/Browser.swift` | 在屏时长采样、CoreLocation + Open-Meteo 本地天气、Unix 域套接字通信与浏览器标签唤起 |

**扩展与依赖**：新增家具/摆件只需在 `src/layout.js` 注册规格并在 `src/models.js` 实现模型，装修菜单会自动生成缩略图。核心依赖为 Three.js、Lucide、Nunito（Fontsource 本地字体）、Vite、Playwright、Prettier 及 macOS 系统原生框架（SwiftUI / AppKit / SpriteKit / AVFoundation / CoreLocation），无付费素材或外部模型下载。

</details>
