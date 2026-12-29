# 循迹 TRACE · 单人竞技与跟枪训练

在对战中练习平滑跟枪和鼠标控制。支持个人竞技、团队竞技、枪法死斗、第一视角机器人观战和跟枪复盘。

**[下载游戏单文件](https://github.com/17Rem/trace-arena/releases/latest/download/TRACE.html)** · [下载 ZIP](https://github.com/17Rem/trace-arena/releases/latest/download/TRACE.zip) · [版本记录与校验值](https://github.com/17Rem/trace-arena/releases/latest)

## 开始游戏

1. 下载 `TRACE.html`，或解压 ZIP 中的 `EPEX单机版.html`。两份游戏内容完全一致。已有本地存档时，建议保留原文件名和路径。
2. 用支持 WebGL 2 的 Edge 或 Chrome 打开文件，即可离线运行。在首页选择对战模式，进入「对局设置」选择地图、机器人数量和击杀目标，再确认配装。
3. 按 **F2** 打开对局菜单，可查看跟枪复盘。进入「游戏设置 → 常用操作」调整开镜、奔跑、蹲下和鼠标灵敏度。**Ctrl+F** 可在设置中搜索。

三种对战模式的死亡回放默认持续 **3 秒**。按 **空格** 或点手机底部的「立即复活」可以跳过。复活时获得 **3.5 秒保护**，一旦移动、起跳或开火就会解除。转视角、开镜、切枪都保留保护。阵亡或处于保护期时按 **B** 可以换配装，配装期间暂停计时，确认后沿用剩余时间。

打开 **靶标外观**，切到侧面，再点「蹲下」或「起身」可以查看动作。蹲下时髋部后移，膝部前弯，脚底保持在地面。武器射线、机器人和死亡回放都使用对应姿势。

机器人观战使用 **1–9** 选择对应编号，**0** 选择第 10 名，触屏可点号码。当前机器人阵亡后，镜头会继续跟随它复活。

## 配瞄准镜

个人竞技和团队竞技中，点主武器或副武器，选枪后在下方选镜。即使两把枪相同，也能分别选镜。「互换枪位」会把镜和显示偏好一起换过去。选了不兼容的武器时会恢复原配镜。两种模式分别保存。

| 武器 | 可选瞄准镜 |
| --- | --- |
| 全部 | 原配、1× 经典、1× 全息、2× 格斗家、1–2× 可变 |
| 止水、破军、望月、亡妻 | 另可选 3× 游侠、2–4× 可变 |
| 望月、亡妻 | 另可选 6× 狙击、4–8× 可变 |

选可变镜后，开镜按 **V** 在两档之间切换。V 已绑定其他操作时，以界面显示的键为准。触屏按住瞄准后，用另一根手指点倍率。倍率按腰射视野计算，原配镜保留原有视野。搭配参考 [Apex 瞄具表](https://apexlegends.wiki.gg/wiki/2x-4x_Variable_AOG)，分划与模型在本项目中绘制。

默认开镜会看到枪身、压低的底座和对应的镜框。冲锋枪、步枪、霰弹枪的原配镜和 1× 经典采用开放式上沿，全息镜、格斗家和其他倍率各有不同的轮廓。瞄准镜决定放大倍率，设置里的「准星 → 开镜」决定颜色、大小和样式。自定义准星会替代镜内分划，保留镜框。

从旧版升级时会保留枪、瞄具和技能，原来的「开镜只留准星」会重置为关闭。使用骤雨、青弧、止水、破军、惊雷时，可在配装中按枪槽重新勾选，完全开镜后隐藏枪身与镜框。

## 枪法死斗

首页进入 **枪法死斗**，按个人击杀数决定胜负。每条命一把枪，无副武器、长刃和战术技能。阵亡或复活保护期间按 **B** 重选，手机点 **换配装**。开始移动或开火后，这条命的武器就会锁定。

| 武器 | 弹量 | 近距离用法 |
| --- | ---: | --- |
| 流光 | 30 | 自动步枪，每秒 9 发，躯干 19，头部 38。前 6 发垂直后坐力逐步增加，之后保持稳定。 |
| 落日 | 6 | 左轮单点 70，右键极速打空余弹，速射每发 45，有散布且无爆头加成。手机点「速射」。 |
| 星落 | 35 | 腰射自动，每发 13。开镜后蓄力 0.9 秒，躯干 12–120，满蓄力爆头 300，单枪最多消耗 5 发。 |
| 白桦 | 12 | 杠杆步枪，腰射 35，开镜 75。用黄铜色开放式瞄具，逐发装填。 |

**白桦换弹**　按 R 后，首发用时 0.75 秒，之后每发 0.25 秒。开火或重新按下瞄准键可以中断装填，已经入膛的子弹会保留。空仓装填时按住开火或瞄准，首发装入就执行操作。提前松开开火键会继续装填。

**快速装填**　枪法死斗中每次击杀都会获得 3 秒的换弹加速，换弹速度提高 50%。连杀刷新时间，倍率不叠加。右下角「快速装填」下方的细条显示剩余时间。加速到期后，剩下的子弹按正常速度装入。死亡时清除加速，机器人也使用这套规则。设计参考[暴雪公布的专精被动](https://overwatch.blizzard.com/en-us/news/patch-notes/live/2026/2/)。

| 武器 | 普通换弹 | 全程加速 | 伤害衰减区间 |
| --- | ---: | ---: | --- |
| 流光 | 1.50 秒 | 1.00 秒 | 30–50 米 |
| 落日 | 1.20 秒 | 0.80 秒 | 20–30 米，含速射 |
| 星落 | 1.50 秒 | 1.00 秒 | 腰射 20–40 米，开镜 50–70 米 |
| 白桦，空仓装满 | 3.50 秒 | 约 2.33 秒 | 腰射 20–40 米，开镜 30–50 米 |

四把枪的伤害在对应区间内线性下降，最远保留 50%。例如流光在 30 米内躯干伤害为 19，40 米为 14.3，50 米外为 9.5。个人竞技、团队竞技保留原有伤害曲线。

**试听枪声**　在「枪法死斗 → 选择武器」点选一把枪，再点右上角的「试听枪声」。切换武器、退出配装或进入对局都会停止试听。按 B 换装时也可以试听，弹药和复活保护时间不受影响。

| 武器 | 听到的声音 |
| --- | --- |
| 流光 | 连续 6 发短促的电脉冲，尾音在下一发前收住 |
| 落日 | 先听一发低沉的枪响和转轮卡扣，再听 6 发紧凑的速射 |
| 白桦 | 两次清脆的步枪爆音，每次开火后都能听见拉杆打开、合上的两下机械声 |
| 星落 | 先听腰射的短电弧，再听开镜射击的破空声和逐渐消散的低频尾音 |

6 种开火声各有 3 个录音版本，全部内嵌在游戏里。试听和实战共用「自己的枪声」音量。敌方枪声保留距离和方向。枪法死斗里的打甲、打肉声略微调低，破甲声不变。

选枪页和游戏设置里都可以改 **开镜相对灵敏度**。以腰射转角为 100%，星落默认 **37.89%**、白桦默认 **51.47%**，分别采用 30°、40° 垂直视野。完全开镜时直接乘这个比例，普通竞技的开镜系数不会再乘一次。两个数值独立保存。

流光的射速、弹量、单发伤害和普通换弹时间参考[士兵 76 的重型脉冲步枪](https://over-patch.com/hero/en/soldier-76/abilities/)。其他武器参考[左轮](https://liquipedia.net/overwatch/Cassidy)、[蓄力狙](https://over-patch.com/hero/en/widowmaker/abilities/) 和 [杠杆步枪](https://liquipedia.net/overwatch/Ashe) 的操作方式。相对灵敏度参考 [103° 视野下的社区换算](https://www.reddit.com/r/Competitiveoverwatch/comments/1rvmvrt)。伤害、射程与对战规则以本游戏为准。

## 实战跟枪复盘

对局中按 **F2 → 跟枪复盘**，或在结算和「本机战绩」打开。查看时对局暂停。本机保留最近一局已完成的报告。录制范围是开镜或开火期间、准星附近的可见敌人。换目标、换枪、换弹、失去视线会分段。队友和有复活保护的敌人不参与，烟中命中后血条可见时可以继续记录。

1. 先看 **准星在目标上** 的时间占比，再看 **实际命中率**。前者按每帧射线和目标实际轮廓计时，后者按整局开火次数统计，霰弹一枪和光束一次发射各计一次。准星跟得住但命中率低时，留意散布和开火时机。
2. 点 **最长脱靶** 回看该片段的偏离。绿条表示跟住，橙条表示脱靶。可播放、点时间线或拖动滑块。左侧是相对位置示意。保留最近 12 段不少于 0.2 秒的交火，每段最多回看末尾 8 秒，每 50 毫秒一个采样。整局统计包括更早和更短的交火。
3. 点 **对比速度**。青线是水平转向输入，金色虚线是跟上目标需要的水平速度，包含自己的走位。青线长期跟不上时，先稍快一点追到身上，再匹配速度。追上后反复超过、落后时，试着减少来回补拉。
4. 看 **换向后平均跟回**。只统计换向前已跟住的目标。换向后 180 毫秒内累计脱靶至少 35 毫秒算跟丢，连续回到目标上 100 毫秒才算跟回。耗时从换向起算到重新跟住的第一帧。只对跟回的次数求平均，没跟回的次数另计。这个指标受自身移动和目标速度影响。

相关练习可看 [平滑跟枪](https://www.youtube.com/watch?v=F7S-mafDz08)、[变向跟枪](https://www.youtube.com/watch?v=VFjx969H-cg)、[反应力和反应跟枪的区别](https://www.bilibili.com/video/BV17V411g7Ht/) 和 [Voltaic 的稳定跟枪指南](https://voltaic.gg/resources/control-stability-essentials)。计时阈值由本游戏定义。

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
| 骤雨（基础） | 18 | 12 | 1.5× | 204 | 80% |
| 骤雨（连中第 5 发起） | 21 | 14 | 1.5× | 238 | 80% |
| 青弧 | 24 | 16 | 1.5× | 192 | 80% |
| 止水 | 26 | 13 | 2× | 195 | 60% |
| 破军 | 40 | 20 | 2× | 206.67 | 60% |
| 点墨 | 80 | 45 | 约 1.78× | 126 | 100% |
| 惊雷 | 128 | 128 | 1× | 174.93 | 80% |
| 望月 | 225 | 75 | 3× | 57.5 | 35% |
| 亡妻 | 240 | 120 | 2× | 80 | 50% |

开镜移速以地面正常步行速度为基准。

**距离与伤害**　所有枪械沿准星即时判定。骤雨和青弧的基础躯干伤害在下表所列距离间线性降低，超过最后一档后保持不变。每次伤害保留一位小数，爆头先按倍率计算再取整到十分位。打开「武器数据」拖动目标距离，即可查看对应的部位伤害和 DPS。切换枪械会保留当前试算距离。

| 武器 | 近距离 | 中间距离 | 远距离 |
| --- | --- | --- | --- |
| 骤雨 | 15 米内 12 | 25 米 10.5 | 35 米起 9 |
| 青弧 | 20 米内 16 | 30 米 14.4 | 40 米起 12.8 |
| 惊雷，每颗弹丸 | 7 米内 16 | 12.5 米 10 | 18 米起 4 |

**骤雨**　20 米内连续命中同一目标 4 发，第 5 发起增伤。15 米内每发躯干从 12 提到 14，头部从 18 提到 21。额外伤害在 15 至 20 米间逐渐降为零。打空、换目标、换枪、装填、命中距离达到 20 米或两次命中间隔超过 0.18 秒，都会重新计数。击破护甲可以接着连中。右下角武器栏显示进度，打开「武器数据 → 骤雨 → 预览连中增伤」可查看不同距离的数值。

**青弧**　两把冲锋枪都是 27 发。骤雨每秒 17 发，青弧每秒 12 发，从第一发打到最后一发分别约需 1.53 秒和 2.17 秒。青弧开镜时每发增加的散布只有骤雨的四分之一，枪口上抬和左右摆动也更小。到 30 米时，两把枪的躯干 DPS 分别为 166.6 和 172.8。青弧的射速和弹量参考 [Volt](https://apex-legends.ttkdb.com/en/weapons/volt)。旧配装会沿用原有枪位和瞄具。

**止水和破军怎么选**　练中距跟枪时，止水开镜连射的前 6 发只有垂直后坐，之后横摆缓慢增加。每发间隔约 67 毫秒，漏枪后补得快。破军每发间隔约 97 毫秒，单次命中收益更高。面对 100 血、100 紫甲的目标，全中躯干时，止水需要 16 发、约 1 秒，破军需要 10 发、约 0.87 秒。时间从首发算起。

打开 **武器数据 → 后坐力对比**，可以在定点瞄准和平稳横跟之间切换。下表按完全开镜、从第一发开始连射一秒、不手动压枪计算。横跟数值表示开枪前已稳定转动准星，最大横摆是相对起点偏离最远的角度。子弹散布另算。

| 武器 | 首秒发数 | 定点上抬 | 横跟上抬 | 定点最大横摆 | 横跟最大减幅 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 止水 | 15 | 1.38° | 0.99° | 0.039° | 28% |
| 破军 | 11 | 2.27° | 1.97° | 0.072° | 13% |
| 青弧 | 12 | 1.53° | 1.22° | 0.054° | 20% |
| 骤雨 | 17 | 3.14° | 2.64° | 0.216° | 16% |

止水的定位参考 [R-301 的高射速轻型步枪路线](https://help.ea.com/zh/articles/apex-legends/guns-and-weapons/)。后坐力设计参考 [EA 对水平跟枪的说明](https://help.ea.com/zh/articles/apex-legends/best-settings-pc/)，曲线和减幅由《循迹》独立设定。减幅只看玩家主动输入的水平转动。单次甩枪、快速左右抖动和只用方向键横移都不触发。该机制不会修改灵敏度、牵引准星或读取敌人位置。

**望月**　身体 75、头部 225。满血紫甲连续两枪身体后剩 50 血，第三枪击杀，爆头一枪击杀。击杀仍然回满护甲。

惊雷的 8 颗弹丸按固定图案散开，每颗分别计算距离和命中。面板显示全中时的伤害。手动压住的后坐力不会在松开扳机后再次下拉镜头，没压住的部分仍会自然回落。望月的散布随开镜进度收紧，完全开镜时最准。亡妻需持续跟住目标 0.9 秒打满一束，收尾后冷却 0.6 秒。

**切枪与射击间隔**　冲锋枪或步枪腰射切枪约 0.34 秒。开镜时先收镜，从冲锋枪切出约 0.44 秒，从步枪切出约 0.46 秒，均计到下一把枪可以开火。两把惊雷之间切换约 0.50 秒，刚开火时换枪会与泵动间隔重叠。两把惊雷的两发之间至少相隔约 0.73 秒，两把望月至少约 1.30 秒。两个枪槽各自记弹，收起 2.5 秒自动装填。

**开镜与切枪**　新枪默认腰射。按住开镜时要松开再按，切换开镜时重新点按一次。收镜途中主动重新按下也有效。

**击杀装填**　个人竞技和团队竞技中，玩家和机器人均以 100 生命、100 紫甲出生。击杀回满紫甲，生命值不变。用枪击杀还会立刻装满另一把枪，主副枪互相生效，同款双枪也分开计算。手里这把照常耗弹，射击间隔照常计时。枪槽下方的橙色条显示距下次可开火的剩余时间，青色条显示收枪装填进度。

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

这两步可以独立执行。缺少本地素材时，测试会跳过脚步、枪声和地图预览图这三项本地素材检查。

## 实现导览

| 模块 | 主要源码 | 用途 |
| --- | --- | --- |
| 竞技规则 | `rules.mjs`、`combat.mjs`、`arena.mjs`、`stim.mjs` | 击杀目标、复活保护、双枪装填和技能 |
| 命中和枪械 | `instant.mjs`、`target-shape.mjs`、`arsenal.mjs`、`balance.mjs` | 即时命中、角色判定、射程、开镜移速和射击间隔 |
| 后坐力 | `recoil.mjs`、`recoil-view.js` | 全自动武器逐发后坐、横跟减幅与首秒对照图 |
| 枪法死斗 | `deadeye.mjs`、`deadeye-ui.js`、`deadeye-build.mjs` | 单枪规则、蓄力、速射、逐发装填与开镜灵敏度 |
| 装填与枪声 | `duel-reload.js`、`lever-feed.js`、`deadeye-sound.mjs` | 逐颗入膛、击杀加速、开火声与试听 |
| 瞄准镜 | `scope.mjs`、`scope-ui.js`、`sight-frame.js`、`armory.js` | 枪位、兼容性、倍率、镜框与准星 |
| 跟枪复盘 | `coach.mjs`、`tracking.mjs`、`review.js`、`review-plot.js` | 记录准星相对位置，复盘脱靶、换向和速度 |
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
2. 执行 `python -m pip install playwright numpy`。把 [v0.17.1 单文件](https://github.com/17Rem/trace-arena/releases/download/v0.17.1/TRACE.html) 放在根目录，执行 `python tools/epex/foley/mix_game.py --from-game TRACE.html` 恢复 `steps.wav` 与 `duel.wav`。详见[音效准备说明](../tools/epex/foley/README.md)。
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
python tools/epex/verify_scopes.py --channel msedge
python tools/epex/verify_deadeye.py --channel msedge
python tools/epex/verify_handling.py --channel msedge
python tools/epex/verify_duel_mix.py --channel msedge
python tools/epex/verify_trace.py --channel msedge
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
python tools/epex/verify_recoil.py --channel msedge
python tools/epex/verify_faces.py --channel msedge
python tools/epex/verify_stability.py --channel msedge
python tools/epex/verify_trails.py --channel msedge
python tools/epex/verify_mix.py --channel msedge
python tools/epex/verify_chain.py --channel msedge
python tools/epex/verify_audio.py --channel msedge
python tools/epex/verify_mouse.py --channel msedge
python tools/epex/verify_edge_return.py
```

`verify_scopes.py` 和 `verify_deadeye.py` 都可加 `--html TRACE.html` 直接检查下载版，覆盖压枪、瞄准镜、模拟双指操作、四把死斗武器和机器人整局。`verify_trace.py` 会模拟往返横移并操作复盘时间线。

`verify_handling.py` 检查旧配装迁移、8 档帧率下的射速、手动打断、空仓装填、击杀加速及触屏操作。`verify_duel_mix.py` 通过游戏引擎导出选枪试听、开火方位和交火混音，保存到 `output/duel-mix/`。两项都支持 `--html TRACE.html`。

`verify_recoil.py` 对比面板和实际镜头，检查横跟、压枪、切枪及手机触控。可加 `--html TRACE.html` 直接检查下载版。

`verify_balance.py` 验证切枪、击杀装填、满血紫甲击杀枪数、双枪射击间隔、开镜精度和横移速度，并核对 3 到 50 米的即时伤害与面板数据。加上 `--source TRACE.html` 可以直接测试下载版。

`verify_chain.py` 通过游戏声音引擎对比同一组 28 次头部与躯干命中，检查选用的采样和最终波形。纯命中声与带枪声的试听保存在 `output/headshots/`。`verify_round.py --only skip` 检查复活、空格长按和配装。`verify_lens.py` 支持 30、60 和 144 Hz 的模拟步长，逐次对比回放相机与原始射线。`verify.py --live duel --field court`、`verify.py --live ffa --field arena` 和 `verify.py --live tdm --field forts` 可以让本地对局按真实时间进行到达标结算。
