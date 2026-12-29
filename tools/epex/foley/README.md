# 枪声、脚步与命中反馈

`steps.wav` 包含两次硬地落脚声，每次 240 毫秒。游戏根据听者的位置和朝向播放。原录音由 OpenAI Sound 为本项目生成，[mix_game.py](mix_game.py) 将它处理为 24 kHz、16 位单声道 WAV。

打甲、打肉和破甲声来自游戏已有的采样。头部与身体命中共用这些声音。从 v0.17.1 起构建还需要枪法死斗专用的 `duel.wav`。

`duel.wav` 由 [mix_duel.py](mix_duel.py) 制作。OpenAI Sound 为本项目生成了电脉冲、左轮、步枪、拉杆、转轮和电磁狙六份原始音效。脚本剪掉开头的空白，调整音色，叠加枪口、机械动作与气流，最后把 18 段声音合并为一份单声道 PCM16。游戏每次开火只播放一个预先混好的声音。

| 顺序 | 用途 | 单段时长 | 数量 |
| --- | --- | ---: | ---: |
| kx4 | 流光 | 174 毫秒 | 3 |
| p9 | 落日单点 | 540 毫秒 | 3 |
| rk9 | 白桦 | 358 毫秒 | 3 |
| sr50 | 星落开镜 | 920 毫秒 | 3 |
| burst | 星落腰射 | 150 毫秒 | 3 |
| fan | 落日速射 | 226 毫秒 | 3 |

## 从单文件恢复构建所需的音效

安装 Python 3 和 NumPy，把 [TRACE v0.17.1 单文件](https://github.com/17Rem/trace-arena/releases/download/v0.17.1/TRACE.html) 放在仓库根目录，在根目录执行以下命令。

```sh
python -m pip install numpy
python tools/epex/foley/mix_game.py --from-game TRACE.html
```

脚本会先校验两组采样的长度和 SHA-256，再写入本目录的 `steps.wav` 和 `duel.wav`。同名文件会被替换。源录音和处理后的音效都不纳入 Git。构建游戏还需要单独准备获准使用的原包。

## 重新混制枪声

要重新编辑音色，可在独立目录中放入 48 kHz、16 位 PCM WAV 文件，命名为 `kx4.wav`、`p9.wav`、`rk9.wav`、`sr50.wav`、`crack.wav` 和 `cylinder.wav`。这六个文件依次提供脉冲、左轮枪响、拉杆、狙击、步枪爆音和转轮卡扣。使用自己的录音时，按实际起音位置调整脚本里的 `layer` 参数。各段时长与顺序需要和 [deadeye-sound.mjs](../deadeye-sound.mjs) 保持一致。

```sh
python tools/epex/foley/mix_duel.py path/to/recordings
```

## 换用自己的脚步声

准备一段 48 kHz、16 位 PCM WAV，包含两次独立的落脚。把以下示例中以秒为单位的起点换成录音中两次落脚的时间。

```sh
python tools/epex/foley/mix_game.py concrete.wav --feet 1.049 1.896
```

脚本会选取声道、去除低频噪声、调整起音和尾音并降采样。请保留原录音，使用单独的输出文件。

## 试听和验证

完成构建后运行 `python tools/epex/verify_duel_mix.py --channel msedge`。在 `output/duel-mix/` 下，`preview.wav` 是选枪界面的试听，`single-kit.wav` 包含六种射击方式和不同方位的敌方枪声，`fight.wav` 还混有打甲、打肉、敌方射击和脚步声。

运行 `python tools/epex/verify_chain.py --channel msedge`。在 `output/headshots/` 下可以试听 `impacts.wav` 和 `fire.wav`。两份录音使用相同的射击时刻，第一份保留命中声，第二份加入枪声及击杀声。

测试固定采样选择和播放速度，用 Web Audio 分别渲染头部与身体的 28 次命中，覆盖单发和最高 1,020 RPM 的连发。每次渲染都核对打甲、破甲和打肉的顺序，并逐点比较音频。为容纳浮点混音的舍入误差，少于千分之一的采样点可相差一个 16 位量化单位。
