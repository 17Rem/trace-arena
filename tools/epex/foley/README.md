# 脚步与命中反馈

`steps.wav` 包含两次硬地落脚声，每次 240 毫秒。游戏根据听者的位置和朝向播放。原录音由 OpenAI Sound 为本项目生成，[mix_game.py](mix_game.py) 将它处理为 24 kHz、16 位单声道 WAV。

打甲、打肉和破甲声来自游戏已有的采样。头部与身体命中共用这些声音。从 v0.14.0 起构建仅需额外准备脚步声。

## 准备发行版脚步声

安装 Python 3 和 NumPy，把 [TRACE v0.14.0 单文件](https://github.com/17Rem/trace-arena/releases/download/v0.14.0/TRACE.html) 放在仓库根目录，在根目录执行以下命令。

```sh
python -m pip install numpy
python tools/epex/foley/mix_game.py --from-game TRACE.html
```

脚本会校验长度和 SHA-256，再写入本目录的 `steps.wav`。同名文件会被替换。源录音和处理后的音效都不纳入 Git。构建游戏还需要单独准备获准使用的原包。

## 换用自己的脚步声

准备一段 48 kHz、16 位 PCM WAV，包含两次独立的落脚。把以下示例中以秒为单位的起点换成录音中两次落脚的时间。

```sh
python tools/epex/foley/mix_game.py concrete.wav --feet 1.049 1.896
```

脚本会选取声道、去除低频噪声、调整起音和尾音并降采样。请保留原录音，使用单独的输出文件。

## 试听和验证

完成构建后运行 `python tools/epex/verify_chain.py --channel msedge`。在 `output/headshots/` 下可以试听 `impacts.wav` 和 `fire.wav`。两份录音使用相同的射击时刻，第一份保留命中声，第二份加入枪声及击杀声。

测试固定采样选择和播放速度，用 Web Audio 分别渲染头部与身体的 28 次命中，覆盖单发和最高 1,020 RPM 的连发。每次渲染都核对打甲、破甲和打肉的顺序，并逐点比较音频。为容纳浮点混音的舍入误差，少于千分之一的采样点可相差一个 16 位量化单位。
