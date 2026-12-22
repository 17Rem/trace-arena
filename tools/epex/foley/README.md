# 杯沿碰击声

录音取自 mikslu 的 [coffee_cup_spoon.wav](https://freesound.org/people/mikslu/sounds/498607/)，以 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。仅使用杯沿与勺子碰击的三个短片段。

用三次敲击分别构造起音、杯体音和稍迟的余响。做了变调、均衡、软限幅和带限降采样。输出的 `cup.wav` 为 190 毫秒、24 kHz 单声道 16 位 PCM。构建时打包进 HTML，浏览器初始化音频时读入一次。

本仓库仅包含混音脚本。如需重新混音，在本地准备上述录音的 HQ MP3 预览，安装 numpy 和 ffmpeg 后运行 `python tools/epex/foley/mix_cup.py <本地预览路径>`。生成文件保存在本机，默认排除在 Git 之外。
