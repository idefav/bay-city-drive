# 湾城疾驰 · BAY CITY DRIVE

<p align="center">
  <a href="https://idefav.github.io/bay-city-drive/play/">
    <img src="media/hero-home.jpg?v=9f1223f5" alt="湾城疾驰游戏主菜单，18:25 的跨湾大桥晚霞与闪电黄 SU7 Ultra" width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://idefav.github.io/bay-city-drive/">
    <img src="https://img.shields.io/badge/GitHub%20Pages-GTA%20互动门户-ffd526?style=for-the-badge&logo=githubpages&logoColor=0a0f16" alt="GTA 互动门户" />
  </a>
  <a href="https://idefav.github.io/bay-city-drive/play/">
    <img src="https://img.shields.io/badge/Play%203D%20Game-立即进城驾驶-046557?style=for-the-badge&logo=webgl&logoColor=ffffff" alt="立即进城驾驶" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-非商用%20·%20仅限个人研究-d9383a?style=for-the-badge" alt="非商用 仅限个人研究" />
  </a>
  <img src="https://img.shields.io/badge/Engine-WebGL%202%20%2B%20GPU%20BVH%20光追-182232?style=for-the-badge" alt="WebGL 2 GPU BVH 光追" />
</p>

> [!CAUTION]
> **版权与使用限制声明（NON-COMMERCIAL · PERSONAL RESEARCH ONLY）**
>
> Copyright © 2026 **idefav**. All Rights Reserved.
> 本仓库仅发布《湾城疾驰 · Bay City Drive》的**浏览器端可运行静态发布包**与**互动式 GTA 风格展示官网**。
> - **允许**：个人出于学习、评测与技术研究目的在线体验或在本地浏览器运行。
> - **严禁**：任何形式的商业用途、盈利变现、广告引流、收费课程素材、镜像二次分发或未经书面授权的衍生再发布。
> - **免责**：本项目为独立个人研究演示，未获小米（Xiaomi）、宝马（BMW）或 Rockstar Games（GTA）任何官方授权；相关商标归各自权利人所有。详见 [LICENSE](LICENSE) 与 [NOTICE.txt](NOTICE.txt)。

---

## 2026 年 12 月 15 日更新

[直接进入游戏](https://idefav.github.io/bay-city-drive/play/) 后，按任意键或点击进入主菜单。想拍一张海湾晚霞，可以先在「环境设置」选夏季、多云，把时间调到傍晚，再从滨海公园出发。火烧云和双彩虹都要等合适的天气才会出现。

| 滨海公园 · 火烧云晚霞 | 海港之帆 · 太阳雨中的双彩虹 |
| :---: | :---: |
| ![从滨海公园望向晚霞下的跨湾大桥](media/city-bay.jpg?v=59f91b77) | ![太阳雨中海港之帆背后的双彩虹](media/city-rainbow.jpg?v=d6744bfa) |

- **昼夜与天气**　默认每 24 分钟走完游戏中的一天。主菜单和车库里的光线会随时间变化，天气图标会跟着天空切换。按 `K` 快切时段，也可以固定当前时刻。
- **街景与灯光**　沿金融街观察玻璃幕墙和湿路倒影，再开上跨湾大桥看桥面灯光。进入「我的车库」可在雨雪中切换三款车，按 `L` 对比车灯开关。
- **座舱音效**　新增按键、拨片和旋钮声。进入「游戏设置 → 声音」拖动音量即可试听，返回可撤销调整。

## 在线体验（GitHub Pages）

| 入口 | 地址 | 说明 |
| --- | --- | --- |
| **GTA 互动式总控门户** | **[https://idefav.github.io/bay-city-drive/](https://idefav.github.io/bay-city-drive/)** | GTA V/VI 风格暂停菜单 + **内置可 WASD 漂移巡航的临湾市真实路网战术地图**（通缉星级、地标简报）+ 三车库档案 + 四气候实时光追分屏对比 + 键位测试 |
| **3D 实时光追正式版** | **[https://idefav.github.io/bay-city-drive/play/](https://idefav.github.io/bay-city-drive/play/)** | 完整 3D 开放世界驾驶、实时光追、四季动态天气、自动驾驶导航、竞速赛事与 128 SPP 摄影模式 |
| **湾城 3D 建模库** | **[https://idefav.github.io/bay-city-drive/play/library.html](https://idefav.github.io/bay-city-drive/play/library.html)** | 浏览 20 个独立模型、25 个组合件、3 辆车和 26 项程序素材，检查 LOD、材质与碰撞框 |

> [!TIP]
> 桌面端 Chrome / Edge 访问上方 GitHub Pages 链接时，可直接点击地址栏右侧的 **「安装应用（PWA）」** 图标，将《湾城疾驰》作为独立桌面窗口应用运行。

---

## 核心特性

### 1. 浏览器内 WebGL 2 实时光线追踪
- **GPU BVH 场景遍历**：无需 WebGPU，基于 WebGL 2 着色器实时查询预打包三维场景与车身 BVH 数据，结合 Cycles 离线烘焙的 KTX2 间接光照与 AgX 色调映射，兼顾光追倒影/阴影质感与流畅帧率。
- **湿路反射与 128 SPP 渐进摄影**　在「游戏设置 → 光线追踪」开启光追和渐进摄影。驾驶中按 `V` 定格，再保持镜头静止，画面会逐步累积至 **128 次采样**。在[互动首页](https://idefav.github.io/bay-city-drive/)选「实时光追」，拖动分界线即可比较同机位下的晴天、阴天、暴雨与冬雪。

| 暴雨湿路实时光追 | 摄影模式 128 SPP 定格 |
| :---: | :---: |
| ![暴雨湿路实时光追](media/rt-storm-full.jpg?v=caaf2aeb) | ![摄影模式 128 SPP 定格](media/photo-mode.jpg?v=43f33fd5) |

### 2. 三款精修实车与差异化物理标定
所有车型均按真实长宽高、轴距与轮距标定，配备独立 Rapier3D 悬挂、抓地力摩擦圆、灯光组（日行灯/近光/尾灯/制动/倒车/转向灯）及 Web Audio 实时合成声浪。

| 车型 | 涂装 | 动力 / 驱动 | 0–100 km/h | 极速 | 尺寸（长 × 宽 × 高 / 轴距） |
| --- | --- | --- | :---: | :---: | :---: |
| **2025 Xiaomi SU7 Ultra** | 闪电黄 | 1,548 PS · 单速电驱 AWD（动能回收） | `1.98 s` | `350 km/h` | `5115 × 1970 × 1465 mm` / `3000 mm` |
| **2024 BMW M4 Competition M xDrive** | 曼岛绿 | 530 PS · 直六涡轮 8AT（发动机制动 & 自动降挡） | `3.50 s` | `250 km/h` | `4803 × 1887 × 1402 mm` / `2857 mm` |
| **2025 Xiaomi YU7 Pro** | 钛金属银 | 496 PS · 单速电驱 AWD（SUV 悬挂与视点标定） | `4.27 s` | `240 km/h` | `4999 × 1996 × 1600 mm` / `3000 mm` |

| Xiaomi SU7 Ultra | BMW M4 Competition | Xiaomi YU7 Pro |
| :---: | :---: | :---: |
| ![SU7 Ultra 车库](media/su7-garage.jpg?v=f852af96) | ![BMW M4 车库](media/m4-garage.jpg?v=1b106287) | ![YU7 Pro 车库](media/yu7-garage.jpg?v=12bbbce1) |

### 3. 开放世界「临湾市」· 动态气候 · 智驾与赛事
- **立体路网与地标**：横跨 2 km × 2 km 临湾市，串联 **跨湾大桥**、**海底隧道**、**云港高架**、**金融中心**、**湾城商街**、**南湾花园**、**滨海公园**、**湾城之门**、**海浪艺术中心** 与 **海港之帆**。
- **四季与实时雨雪物理**：支持春/夏/秋/冬与晴天、阴天、暴雨、降雪及风力调节；车身随车速、气流与温度累积水珠或积雪，雪地路面留下实时轮迹，并动态改变轮胎抓地力与滚动阻力。
- **导航、智驾与离线中文语音**：按 `M` 打开地图设定目的地，按 `P` 启动自动驾驶与终点泊车，随时操作方向或油门/制动即可无感接管；内置 41 条本地离线普通话语音导航与路况播报。
- **双赛事模式**：**滨海冲刺（BAY SPRINT）** 单人计时赛与 **湾城环赛（CITY CIRCUIT）** 五对手两圈封路赛，支持「正式计时 · 干地」与「天气体验 · 动态」双榜单独立存档（IndexedDB）。

| 冬季降雪 · 湾城商街 | 湾城环赛 · 六车发车格 |
| :---: | :---: |
| ![冬季湾城商街积雪](media/rt-snow-full.jpg?v=0e58d3fe) | ![湾城环赛发车倒计时](media/yu7-grid.jpg?v=84660dc1) |
| **跨湾大桥 · 雪中驾驶** | **滨海冲刺 · 计时赛** |
| ![驾驶钛金属色 YU7 Pro 穿越雪中的跨湾大桥](media/winter-drive.jpg?v=e9750555) | ![YU7 Pro 在跨湾大桥参加滨海冲刺](media/yu7-sprint.jpg?v=3351d10d) |

---

## 操作指南（键盘鼠标 / 标准手柄）

支持桌面键盘鼠标及标准映射蓝牙/有线手柄（Xbox / PlayStation，游戏内提供「控制器按键自检与死区灵敏度校准」）。

| 功能 | 键盘 / 鼠标 | Xbox 手柄（PS 对应键） |
| --- | --- | --- |
| 加速 / 制动 | `W` / `S` 或 `↑` / `↓` | `RT` / `LT`（`R2` / `L2`） |
| 倒车 | 刹停后长按 `S`（约 0.32s） | 刹停后长按 `LT`（`L2`） |
| 弹射起步 | 静止同时按 `W` + `S` 后松开 `S` | 同时扣下双扳机后释放 `LT` |
| 转向 / 手刹 | `A` / `D` · `Space` | 左摇杆 · `A`（`×`） |
| 切换视角（近/远/引擎盖） | `C` | `Y`（`△`） |
| 后视 / 自由环视 | `B` · 鼠标拖动 | 右摇杆按下 · 拨动 |
| 世界地图 / 自动驾驶 | `M` · `P` | `View`（`Share`） |
| 切换时段 / 车库灯光 | `K` · `L` | 车库按 `Y`（`△`）切换灯光 |
| 四轮遥测 / 回放 | `T` · `N` | — |
| 转向灯 / 双闪 / 鸣笛 | `Z` / `X` · `F` · 按住 `H` | — |
| 摄影模式（128 SPP 光追） | `V`（进入后 `Q/E` 换车、`Z/X` 变焦、`H` 隐提示） | — |
| 复位 / 进入赛事 / 暂停 | `R` · `E` · `Esc` | `X` · `B` · `Menu` |

---

## 本地部署运行（浏览器静态安装包）

本仓库中的所有文件均为纯静态浏览器运行产物，运行时**零第三方外部网络请求**。

### 环境要求
- 桌面版 **Chrome / Edge / Safari / Firefox**（推荐 Chrome / Edge 桌面版）
- 需开启 **WebGL 2** 与 **浏览器硬件加速**
- ⚠️ **请勿直接双击打开 `index.html`**（`file://` 协议会触发浏览器同源安全拦截，导致 WASM、BVH 与语音资源加载失败）

### 一键本地启动

```bash
# 1. 克隆本发布仓库（或点击 GitHub 页面 Code -> Download ZIP 并解压）
git clone https://github.com/idefav/bay-city-drive.git
cd bay-city-drive

# 2. 启动本地静态 HTTP 服务（二选一）
python3 -m http.server 5199 --bind 127.0.0.1
# 或使用 Node.js：
# npx serve -l tcp://127.0.0.1:5199 .
```

启动后在浏览器访问：
- GTA 互动门户：`http://127.0.0.1:5199/`
- 直接进入 3D 游戏：`http://127.0.0.1:5199/play/`
- 湾城 3D 建模库：`http://127.0.0.1:5199/play/library.html`

> [!NOTE]
> 画质档位上限：高档 `2560 × 1440`、均衡档 `1920 × 1080`、性能档 `1280 × 720`；物理时间步恒定为 `1/120 s`。如在集显设备上持续帧率偏低，建议在「游戏设置」中切至均衡或性能档，或关闭实时倒影。

---

## 发布包目录结构

```text
bay-city-drive/
├── index.html               # 互动式 GTA 风格 GitHub Pages 门户入口
├── manifest.webmanifest     # 浏览器 PWA 桌面安装清单
├── site/                    # GTA 互动官网脚本、样式、Web Audio 电台与 2D 战术巡航地图
├── media/                   # 精选压缩实机光追展示图集
├── play/                    # 完整浏览器 3D 游戏发布包（相对路径自包含）
│   ├── index.html           # 3D 游戏主入口
│   ├── library.html         # 湾城 3D 建模库入口
│   ├── NOTICE.txt           # 第三方开源组件许可原文
│   ├── assets/              # WebGL2 bundle、Rapier3D WASM、车型 GLB、KTX2 光照、GPU BVH 光追分块
│   ├── audio/               # 座舱音效、动力与环境声
│   └── voice/zh-CN/         # 41 条离线普通话语音导航提示
├── LICENSE                  # 非商业个人研究版权协议（中英双语）
├── NOTICE.txt               # 汇总第三方开源许可与 CC0 素材声明
└── README.md                # 本说明文档
```

---

## 版权与致谢

- 原创游戏发布包、交互门户与文档版权归 **idefav (2026)** 所有，严格遵循 [LICENSE](LICENSE)（**禁止商用，仅限个人研究**）。
- 鸣谢 Three.js (MIT)、three-mesh-bvh (MIT)、Meshoptimizer (MIT)、Rapier 3D (Apache-2.0)、Basis Universal (Apache-2.0)、Poly Haven (CC0) 及 Piper Voices (`zh_CN-chaowen-medium`)。座舱音效使用了 IanStarGem、xdrav 和 bassmosphere 在 Freesound 上发布的 CC0 录音。素材来源与许可见 [NOTICE.txt](NOTICE.txt)。
