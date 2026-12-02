# 用干净母版制作成片与封面

依赖 Python 3.10+、Pillow、带 libass 的 FFmpeg 及 ffprobe。随包提供思源黑体 Medium、Inter、相应许可、固定刊头与页脚。机器没有设置 PATH 时，可用 --ffmpeg 和 --ffprobe 传绝对程序路径。

先完成选段、原声剪口和最终混音，导出等比的中间画面母版及实拍封面帧。母版从时间 0 起，16:9 或 1080×608，含最终音轨。FFmpeg 导出的剪后母版、剪辑软件输出或已有旁白纪实工程都可以用。包装器保留母版的剪辑和声音安排，按剪后时间换章节并烧录字幕；输出 H.264/AAC。若已取得混音和独立画面，先合为有音轨母版。

在当期目录写 project.json。中文视频号访谈使用下面的配置。路径相对于配置文件，章节从 0 开始，字幕时间以秒为单位。JSON 字符串用 \n 指定语义换行。

```json
{
  "master": "clean.mp4",
  "layout": "zh-wechat-interview",
  "header": {"guest": "Viren Jain", "question": "AI 能上传大脑吗？", "role": "Google Research 神经连接组研究科学家"},
  "chapters": [
    {"start": 0, "source": "Latent Space · AI for Science"}
  ],
  "cues": [
    {"start": 0.0, "end": 4.533, "zh": "这份数据集很容易下载，\n大家可以自己拿来试。", "en": "It was just a very easy data set\nfor people to download and play with."},
    {"start": 4.533, "end": 7.8, "zh": "所以大家顺着这个点子玩开了。", "en": "People really ran with this idea."}
  ],
  "cover": {
    "image": "portrait.png", "headline": "AI 能上传大脑吗？", "subline": "一只果蝇会怎么转弯？",
    "footer": "Viren Jain · Google Research 神经连接组研究科学家", "focus": [0.5, 0.4]
  }
}
```

- 每章一条记录，访谈可用章节的 `question` 更新问题。来源切换也建一条记录。字幕按时间排序、双语成对，可留真实停顿。已有工程采用 `date/en/zh` 加 `chapter/note` 的五行纪实配置仍可直接渲染，新建纪实工程可显式写 `"layout": "documentary"`。
- cover.image 使用实拍帧、历史图或透明人物图。透明人物完整置于朱红底上，底部对齐，上方留出空间。整幅照片按图框等比裁切，focus 控制保留区域，0 取左或上，1 取右或下；透明人物只使用水平位置。focus_grid 和 focus_tall 可分别指定两款封面的位置。
- 用绝对路径运行技能目录下的脚本，示例命令从技能目录执行。输出目录取新名字；渲染在临时目录中完成，成功后才交付。

```text
python scripts/render_series.py project.json delivery-v1
python scripts/render_series.py project.json covers-v2 --covers-only
```

仅做中文访谈封面时保留 layout 和 cover。完整包装输出 video.mp4、bilingual.srt、cover-3x4.png、cover-9x16.png，编辑根据真实来源另写发布文案。旧版 build_bilingual_ass.py 对应橙黄人像模板，朱红白底版直接运行 render_series.py。
