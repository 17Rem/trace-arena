# 爆头双叮与脚步

v0.12.0 的瓷杯碰击和硬地脚步由 OpenAI Sound 为本项目生成。用 [mix_game.py](mix_game.py) 处理成两段 24 kHz、16 位单声道 WAV。杯沿碰击分成两个起音，间隔 48 毫秒，总长 190 毫秒。脚步保留两次不同的落脚声，各长 240 毫秒，播放时按听者位置和朝向定位。

## 准备发行版音效

安装 Python 3 和 NumPy。把 [TRACE v0.12.0 单文件](https://github.com/17Rem/trace-arena/releases/download/v0.12.0/TRACE.html) 放在仓库根目录，从根目录执行以下命令。

```sh
python -m pip install numpy
python tools/epex/foley/mix_game.py --from-game TRACE.html
```

脚本只读取这两段处理后的音效，校验长度和 SHA-256 后写入本目录的 `cup.wav` 和 `steps.wav`。同名文件会被替换。两段音效的源录音和输出文件都不纳入 Git。构建游戏还需要单独准备获准使用的原包。

## 换用自己的音源

准备两段 48 kHz、16 位 PCM WAV，分别包含一次清晰的杯沿碰击和两次独立的落脚。把以下示例中以秒计的起点换成录音中相应动作的开始时间。

```sh
python tools/epex/foley/mix_game.py porcelain.wav concrete.wav --rim 0.3014 --feet 1.049 1.896
```

混音脚本会选取声道、去除低频噪声、调整起音及尾音并降采样。使用单独的源文件名可以保留录音。

## 旧版杯勺音来源

录音取自 mikslu 的 [coffee_cup_spoon.wav](https://freesound.org/people/mikslu/sounds/498607/)，以 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。仅使用杯沿与勺子碰击的三个短片段。

用三次敲击分别构造起音、杯体音和稍迟的余响。做了变调、均衡、软限幅和带限降采样。输出的 `cup.wav` 为 190 毫秒、24 kHz 单声道 16 位 PCM。构建时打包进 HTML，浏览器初始化音频时读入一次。

本仓库仅包含混音脚本。如需重新混音，在本地准备上述录音的 HQ MP3 预览，安装 numpy 和 ffmpeg 后运行 `python tools/epex/foley/mix_cup.py <本地预览路径>`。生成文件保存在本机，默认排除在 Git 之外。
