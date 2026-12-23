# 循迹 TRACE · 单人竞技与跟枪训练

在对战中练习平滑跟枪和鼠标控制。支持个人竞技、团队竞技、第一视角机器人观战和跟枪复盘。

**[下载游戏单文件](https://github.com/17Rem/trace-arena/releases/latest/download/TRACE.html)** · [下载 ZIP](https://github.com/17Rem/trace-arena/releases/latest/download/TRACE.zip) · [版本记录与校验值](https://github.com/17Rem/trace-arena/releases/latest)

## 开始游戏

1. 下载 `TRACE.html`，或解压 ZIP 中的 `EPEX单机版.html`。两份游戏内容完全一致。已有本地存档时，建议保留原文件名和路径。
2. 用支持 WebGL 2 的 Edge 或 Chrome 打开文件，即可离线运行。选择个人或团队竞技，在「对局设置」选择地图、机器人数量和击杀目标，再选择两把武器和技能。
3. 按 **F2** 打开对局菜单，可查看跟枪复盘。进入「游戏设置 → 常用操作」调整开镜、奔跑、蹲下和鼠标灵敏度。**Ctrl+F** 可在设置中搜索。

个人竞技和团队竞技的死亡回放默认持续 **3 秒**。按 **空格** 或点手机底部的「立即复活」可以跳过。复活时获得 **3.5 秒保护**，一旦移动、起跳或开火就会解除。转视角、开镜、切枪都保留保护。阵亡或处于保护期时按 **B** 可以换配装，配装期间暂停计时，确认后沿用剩余时间。

打开 **靶标外观**，切到侧面，再点「蹲下」或「起身」可以查看动作。蹲下时髋部后移，膝部前弯，脚底保持在地面。武器射线、机器人和死亡回放都使用对应姿势。

机器人观战使用 **1–9** 选择对应编号，**0** 选择第 10 名，触屏可点号码。当前机器人阵亡后，镜头会继续跟随它复活。

## 选择练习难度

| 难度 | 适合练习 | 对手表现 |
| --- | --- | --- |
| 普通 | 保持准星平稳 | 较长的横移，偶尔滑铲，转向后需要时间重新瞄准 |
| 精通 | 读变向和重新跟上 | 长短横移交替，穿插滑铲跳和蹬墙跳 |
| 困难 | 高强度跟枪 | 更快修正瞄准，利用掩体和落地接滑，择机空中变向 |
| 地狱 | 连续高压交火 | 更短的反应延迟，更准的预判，仍受转身速度和视线限制 |

对手优先完成眼前的交火。开枪和脚步能让它们转头查看大致方位，只有确认视线后才会开火。它们通过玩家移动控制器完成身法，蹬墙跳需要接触墙面、看向墙、松开向墙移动的按键并再次起跳。四档是游戏中的训练级别，尚未用真人段位校准。

## 枪械和声音

打开 **武器数据** 可以旋转枪模，查看各部位伤害、爆头倍率和持续射击 DPS。命中区随蹲姿弯曲，躯干与下半身的伤害相同，手臂和枪械只用于显示持枪方向。以下为近距离理论值，射击周期包含单次射击的间隔，不含换弹。霰弹按 8 颗全中计，光束按完整一束计。

| 枪械 | 头部 | 躯干与下半身 | 爆头倍率 | 躯干 DPS | 开镜移速 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 骤雨 | 18 | 12 | 1.5× | 204 | 80% |
| 长河 | 19.5 | 13 | 1.5× | 184.17 | 80% |
| 止水 | 26 | 13 | 2× | 195 | 60% |
| 破军 | 32 | 16 | 2× | 165.33 | 60% |
| 点墨 | 80 | 45 | 约 1.78× | 126 | 100% |
| 惊雷 | 128 | 128 | 1× | 174.93 | 80% |
| 望月 | 220 | 110 | 2× | 84.33 | 35% |
| 亡妻 | 240 | 120 | 2× | 80 | 50% |

开镜移速以地面正常步行速度为基准。

**距离与伤害**　所有枪械沿准星即时判定。骤雨和长河的单发躯干伤害在下表所列距离间线性降低，超过最后一档后保持不变。每次伤害保留一位小数，爆头先按倍率计算再取整到十分位。打开「武器数据」拖动目标距离，即可查看对应的部位伤害和 DPS。切换枪械会保留当前试算距离。

| 武器 | 近距离 | 中间距离 | 远距离 |
| --- | --- | --- | --- |
| 骤雨 | 15 米内 12 | 25 米 10.5 | 35 米起 9 |
| 长河 | 20 米内 13 | 30 米 11.7 | 40 米起 10.4 |
| 惊雷，每颗弹丸 | 7 米内 16 | 12.5 米 10 | 18 米起 4 |

惊雷的 8 颗弹丸按固定图案散开，每颗分别计算距离和命中。面板显示全中时的伤害。长河每分钟 850 发，弹匣 50 发。止水开镜连射更集中，破军保留原有后坐力。望月的散布随开镜进度收紧，完全开镜时最准。亡妻需持续跟住目标 0.9 秒打满一束，收尾后冷却 0.6 秒。

**切枪与射击间隔**　冲锋枪或步枪腰射切枪约 0.34 秒。开镜时先收镜，从冲锋枪切出约 0.44 秒，从步枪切出约 0.46 秒，均计到下一把枪可以开火。两把惊雷之间切换约 0.50 秒，刚开火时换枪会与泵动间隔重叠。两把惊雷的两发之间至少相隔约 0.73 秒，两把望月至少约 1.30 秒。两个枪槽各自记弹，收起 2.5 秒自动装填。枪槽下方的橙色条显示距下次可开火的剩余时间，青色条显示收枪装填进度。

命中头部时，单次伤害和合计数字显示红色。命中身体时，合计数字恢复白色。两种命中都按目标的护甲状态播放打甲、破甲或打肉声，击杀提示保留。可以在 **游戏设置 → 声音** 试听这三种命中声，并分别调整自己的枪声、他人枪声和脚步声。

受击保留伤害方向及边缘提示，重狙的短暂枪线可通过曳光设置关闭。

如果桌面版 Edge 的右键拖动触发浏览器手势，可按 **F2** 打开设置，搜索「手势」。可复制本地文件地址到 Edge 的手势例外列表，或改用点按开镜。游戏不会改动浏览器设置。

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
| 命中和枪械 | `instant.mjs`、`target-shape.mjs`、`arsenal.mjs`、`balance.mjs` | 即时命中、角色判定、射程、开镜移速和射击间隔 |
| 跟枪复盘 | `coach.mjs`、`review.js` | 分析跟枪偏差，回看目标运动与准星轨迹 |
| 机器人 | `bot-skill.mjs`、`tactics.mjs`、`duelist.mjs`、`footwork.mjs` | 四档感知、交火决策、跟枪、身法和玩家移动控制器 |
| 战斗反馈 | `target-face.mjs`、`sniper-trails.js`、`footsteps.mjs`、`impact.mjs` | 表情、枪线、方向脚步与命中反馈 |
| 鼠标 | `combat-mouse.js`、`edge-input.js` | 多键同按、失焦清理和 Edge 鼠标手势处理 |
| 观战和回放 | `lens.mjs`、`watch.js` | 用同一套视角数据驱动射击回放与第一视角观战 |
| 地图和模型 | `fields.mjs`、`districts.js`、`target-rig.js`、`weapon-models.js` | 地形、场景、目标和第一视角枪模 |
| 设置和交互 | `tune.js`、`setting-finder.js`、`sights.js`、`mobile.mjs` | 操作搜索、准星编辑和横屏触控 |

文件均位于 `tools/epex/`。

## 在本地构建

构建需要自行准备获准使用且版本匹配的原包，放在 `public/epex/` 下，目录内应包含 `range/game/main.js` 和原有资源。构建过程在内存中应用修改。源文件中的定位片段缺失或不唯一时，构建会中止。

1. 安装 Python 3、FFmpeg 和带 WebGL 2 的浏览器。以下示例使用 Microsoft Edge，也可以把 `msedge` 改为已安装的 `chrome` 或 Playwright 的 `chromium`。
2. 执行 `python -m pip install playwright numpy`。按[音效准备说明](../tools/epex/foley/README.md)生成 `steps.wav`。也可用 `python tools/epex/foley/mix_game.py --from-game TRACE.html` 从下载的 v0.15.0 单文件中恢复脚步声。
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
python tools/epex/verify_arena.py --channel msedge --only respawn
python tools/epex/verify_targets.py --channel msedge
python tools/epex/verify_phone.py --channel chrome
python tools/epex/verify_lens.py --channel msedge --hz 60
python tools/epex/verify_watch.py --channel msedge
python tools/epex/verify_watch.py --channel msedge --mobile
python tools/epex/verify_settings.py --channel msedge
python tools/epex/verify_difficulty.py --channel msedge
python tools/epex/verify_damage.py --channel msedge
python tools/epex/verify_balance.py --channel msedge
python tools/epex/verify_faces.py --channel msedge
python tools/epex/verify_stability.py --channel msedge
python tools/epex/verify_trails.py --channel msedge
python tools/epex/verify_mix.py --channel msedge
python tools/epex/verify_chain.py --channel msedge
python tools/epex/verify_audio.py --channel msedge
python tools/epex/verify_mouse.py --channel msedge
python tools/epex/verify_edge_return.py
```

`verify_balance.py` 验证切枪、双枪射击间隔、开镜精度和横移速度，并核对 3 到 50 米的即时伤害与面板数据。加上 `--source TRACE.html` 可以直接测试下载版。

`verify_chain.py` 通过游戏声音引擎对比同一组 28 次头部与躯干命中，检查选用的采样和最终波形。纯命中声与带枪声的试听保存在 `output/headshots/`。`verify_round.py --only skip` 检查复活、空格长按和配装。`verify_lens.py` 支持 30、60 和 144 Hz 的模拟步长，逐次对比回放相机与原始射线。`verify.py --live ffa --field arena` 和 `verify.py --live tdm --field forts` 可以让本地对局按真实时间进行到达标结算。
