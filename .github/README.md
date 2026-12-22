# 循迹 TRACE · 单人竞技与跟枪训练

在对战中练习平滑跟枪和鼠标控制。支持个人竞技、团队竞技、第一视角机器人观战和跟枪复盘。

**[下载游戏单文件](https://github.com/17Rem/trace-arena/releases/latest/download/TRACE.html)** · [下载 ZIP](https://github.com/17Rem/trace-arena/releases/latest/download/TRACE.zip) · [版本记录与校验值](https://github.com/17Rem/trace-arena/releases/latest)

## 开始游戏

1. 下载 `TRACE.html`，或解压 ZIP 中的 `EPEX单机版.html`。两份游戏内容完全一致。已有本地存档时，建议保留原文件名和路径。
2. 用支持 WebGL 2 的 Edge 或 Chrome 打开文件，即可离线运行。选择个人或团队竞技，在「对局设置」选择地图、机器人数量和击杀目标，再选择两把武器和技能。
3. 按 **F2** 打开对局菜单，可查看跟枪复盘。进入「游戏设置 → 常用操作」调整开镜、奔跑、蹲下和鼠标灵敏度。**Ctrl+F** 可在设置中搜索。

机器人观战使用 **1–9** 选择对应编号，**0** 选择第 10 名，触屏可点号码。当前机器人阵亡后，镜头会继续跟随它复活。

游戏单文件发布在 Releases。源码目录包含新增的对战逻辑、界面、构建脚本和测试。作者原包与独立素材没有随源码分发。

## 快速验证

使用 Node.js 22.12 以上版本，从仓库根目录运行以下命令。

```sh
npm --prefix tools/epex ci
npm --prefix tools/epex test
```

这两步可以独立执行。缺少本地素材时，测试会跳过对音效采样和地图预览图的两项检查。

## 实现导览

| 模块 | 主要源码 | 用途 |
| --- | --- | --- |
| 竞技规则 | `rules.mjs`、`arena.mjs`、`stim.mjs` | 击杀目标、复活保护、双枪装填和技能 |
| 命中和枪械 | `instant.mjs`、`target-shape.mjs`、`arsenal.mjs` | 即时命中、角色判定和枪械参数 |
| 跟枪复盘 | `coach.mjs`、`review.js` | 分析跟枪偏差，回看目标运动与准星轨迹 |
| 机器人 | `navigation.mjs`、`tactics.mjs`、`duelist.mjs` | 寻路、掩体、目标记忆、跟枪与开镜 |
| 观战和回放 | `lens.mjs`、`watch.js` | 用同一套视角数据驱动射击回放与第一视角观战 |
| 地图和模型 | `fields.mjs`、`districts.js`、`target-rig.js`、`weapon-models.js` | 地形、场景、目标和第一视角枪模 |
| 设置和交互 | `tune.js`、`setting-finder.js`、`sights.js`、`mobile.mjs` | 操作搜索、准星编辑和横屏触控 |

文件均位于 `tools/epex/`。

## 在本地构建

构建需要自行准备获准使用且版本匹配的原包，放在 `public/epex/` 下，目录内应包含 `range/game/main.js` 和原有资源。构建过程在内存中应用修改。源文件中的定位片段缺失或不唯一时，构建会中止。

1. 安装 Python 3、FFmpeg 和带 WebGL 2 的浏览器。以下示例使用 Microsoft Edge，也可以把 `msedge` 改为已安装的 `chrome` 或 Playwright 的 `chromium`。
2. 执行 `python -m pip install playwright numpy`。按[杯沿碰击声说明](../tools/epex/foley/README.md)在本机生成 `tools/epex/foley/cup.wav`。
3. 第一次构建时，先生成带占位图的本地单文件，用它渲染预览图，再进行正式构建。

```sh
npm --prefix tools/epex run build -- --bootstrap-previews
python tools/epex/render_guns.py --channel msedge --write
python tools/epex/verify_upgrade.py --channel msedge --only fields --previews
npm --prefix tools/epex run build
```

本地输出为根目录下的 `EPEX单机版.html`。已有全部预览图时，只需最后一条命令。构建和验证不上传原包或成品。

如需打包下载版本，在本地构建后运行以下命令。打包脚本使用 FFmpeg 复制换弹音频帧，移除封面和未使用的录音尾部，保留本地输入。它在 `output/releases/` 的版本目录中生成 HTML、ZIP 和 SHA-256 校验文件。验证脚本会对比浏览器解码后的音效，并从打包文件进入离线对局。

```sh
python tools/epex/package_release.py
python tools/epex/verify_release.py --channel msedge
python tools/epex/verify.py --channel msedge --release
```

## 浏览器回归测试

先完成本地构建。下列测试在无头浏览器里使用模拟输入，检查游戏状态、视角和交互。测试结果和截图保存在被 Git 忽略的 `output/` 下。

```sh
python tools/epex/verify.py --channel msedge
python tools/epex/verify_round.py --channel msedge
python tools/epex/verify_lens.py --channel msedge --hz 60
python tools/epex/verify_watch.py --channel msedge
python tools/epex/verify_watch.py --channel msedge --mobile
python tools/epex/verify_settings.py --channel msedge
```

`verify_lens.py` 支持 30、60 和 144 Hz 的模拟步长，逐次对比回放相机与原始射线。`verify.py --live ffa --field arena` 和 `verify.py --live tdm --field forts` 可以让本地对局按真实时间进行到达标结算。
