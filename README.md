# 诗境 · 烟雨呈坎

[进入三维漫游](https://gywcs101.github.io/hui-style-village-3d/)

选择「入境听雨」或「静音进入」后，默认开始互动教学。也可以勾选仅本次跳过引导。

拖动环视，WASD 移动，Q/E 升降，Shift 加速。双击画面同时开关天象和机位，按 H 净览、M 静音、? 重看教学。手机使用摇杆和升降按钮，双点切换面板，长按空白处净览。

建议试试「空山烟水」与「落霞映水」，再切到「长廊听雨」与「灯火阑珊」。

需要支持 WebGL 2 的浏览器。在线版分块下载模型，选择有声模式后加载录音。首次打开可查看加载进度。离线版请使用下方构建命令生成的单文件 HTML，勿单独下载 docs/index.html。

## 构建

在项目根目录使用 PowerShell 运行以下命令。GitHub Pages 发布 main 分支的 docs 目录。

```powershell
Set-Location 声色山水源码
npm ci
$env:PAGES_BUILD = "1"
python build.py
```

[操作说明和录音署名](声色山水源码/说明.md)
