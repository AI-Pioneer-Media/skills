# AI Pioneer Skills

AI Pioneer 中文视频号的访谈剪辑与封面，以及公众号的写作、视频素材转稿与排版工作流。

[品牌物料与 Logo](https://github.com/AI-Pioneer-Media/brand-assets) · [组织主页](https://github.com/AI-Pioneer-Media)

## 中文视频号 · 访谈剪辑与封面

使用 `$aipioneer-video` 制作中文视频号访谈。交付嘉宾原声竖屏成片、双语字幕、3:4 与 9:16 封面及发布文案。三行朱红标题、各档字号、单行与双行留白都有对应的渲染参数和抽帧验收方法。[技能入口](aipioneer-video/SKILL.md) · [字号与排版定稿](aipioneer-video/references/zh-wechat-interview.md)

## 默认公众号设计 · AI Pioneer Design 1

[AI Pioneer 公众号排版技能 v2.4](ai-pioneer-design-1/SKILL.md) 可直接接收编辑交给 Codex 的文稿，生成首图、分享封面、完整排版和三种宽度的手机预览。将 `share.html` 单独发给审稿人，对方用浏览器就能离线看完整图文。试排无需公众号账号。

![AI PIONEER 刊头](ai-pioneer-design-1/assets/banner.png)

访谈稿在浅灰 HIGHLIGHTS 导读卡下紧接本期节目配图，人物封面单独校验方形人脸选框。草稿默认清空“阅读原文”，保留图源署名。往期推荐采用微信图片内链和同目标文字入口，回读时核对图片、链接类型和文章身份。默认选择原创，需在微信编辑器保存后复核状态。[查看草稿设置](ai-pioneer-design-1/references/wechat.md)

### 给编辑同事

在 Codex 中发送下面的安装指令。原 `ai-pioneer-1019` 已更名为 `ai-pioneer-design-1`。升级时先保留旧版自定义修改，安装新版并检查新入口。使用访谈技能的同事请同步更新 `ai-pioneer-interview`，它会按新名称查找品牌素材。

```text
请用 $skill-installer 安装 https://github.com/AI-Pioneer-Media/skills/tree/main/ai-pioneer-design-1
```

重新开始会话，把文稿、配图和要推荐的已发文章交给 Codex。

```text
使用 $ai-pioneer-design-1 按定稿设计排版这篇公众号文章。保留原文和配图，逐节突出金句和追问，输出正文首图、分享封面、手机长图、可复制图文和离线审稿页，先不上传。
```

也可直接复制[可编辑的 Markdown 稿件](ai-pioneer-design-1/assets/article.md)到本期目录，替换正文后运行下面的命令。首次运行请在 `ai-pioneer-design-1` 目录安装依赖，需 Node.js 20.9+、npm 和中文字体。

```sh
npm ci
npx playwright install chromium
npm run layout -- "../本期/稿件.md"
```

想先看定稿效果，可在装好依赖后运行 `npm run demo -- --offline`。有网络时运行 `npm run demo` 可同时查看两张往期推荐。排版完成后，审稿看 `share.html`，手机长图看 `preview-390.png`，原图文件为 `hero.jpg` 和 `cover.jpg`。

### 每期自动保留

- 刊头为白底纯朱红超大字标，正文首图与刊头等宽，另做一张约 2.34:1 的分享封面。人物双图均用纯白底，无左侧红块或竖条，支持从透明半身像自动排版。
- 关键短句用朱红大字独立排印，追问、条件和转折在原段加粗。Markdown 可用 `> ` 和 `**…**`，[JSON 可按原句定位](ai-pioneer-design-1/references/build.md#金句输入)。可复制页面支持单独复制标题、摘要和带图片的正文。
- 正文 15px，字距 1.5px，行高 1.75 倍，两侧各 16px，段间距 12px。朱红 28px 序号和 18px 章节标题分行排。
- 结语与“全文完”之后是 C 版会员卡，标题中的“加入”为品牌朱红。推荐首位固定为 AI PIONEER × 职坐标培训专区，之后使用真实文章的原封面，最后放“与AI先行者同行”尾图。

[<img src="ai-pioneer-design-1/assets/ai-pioneer-club-C.png" width="360" alt="加入AI先行者社群 · C 版会员卡">](ai-pioneer-design-1/assets/club-card.html)

[示例输入](ai-pioneer-design-1/assets/example.json) · [构建与预览](ai-pioneer-design-1/references/build.md) · [首图与封面](ai-pioneer-design-1/references/cover.md) · [设计规范](ai-pioneer-design-1/references/design.md) · [培训卡](ai-pioneer-design-1/assets/ai-training-card.png) · [品牌尾图](ai-pioneer-design-1/assets/ending-card.jpg) · [微信草稿](ai-pioneer-design-1/references/wechat.md)

演示稿已设置上传保护。实际保存草稿需要单独授权和本机账号配置。技能包不含账号、每期素材或草稿回执。

## 技能目录

### 访谈原文型：2026-11-24 最终发布案例

[ai-pioneer-interview](ai-pioneer-interview/SKILL.md) 固定「短 Highlights → 完整中文问答 → 短结尾」的访谈流程，覆盖选题、素材与许可核验、截图、翻译、可复制 HTML、草稿及发布状态核验。标准来自 [Tao Lin 最终发布版](https://mp.weixin.qq.com/s/t_3Nj-9mtaTM5hqfH59Xgg)。访谈写作沿用访谈技能，新稿视觉默认使用 [Design 1](ai-pioneer-design-1/SKILL.md) 的白底双图、两级金句和固定文末组件。保留完整问答，往期推荐之后以一张「与AI先行者同行」品牌卡收尾。

```text
使用 $ai-pioneer-interview 写作，按 $ai-pioneer-design-1 排版，把这期访谈做成短 Highlights、完整中文问答和短结尾，生成可复制 HTML，先不发布。
```

| Skill | 用途 | 配套内容 |
| --- | --- | --- |
| [ai-pioneer-interview](ai-pioneer-interview/SKILL.md) | 访谈原文型文章：短导读、完整问答、短结尾 | 最终发布案例差异、素材翻译规范、专用排版构建器与草稿流程 |
| [ai-pioneer-design-1](ai-pioneer-design-1/SKILL.md) | 公众号默认排版 v2.4 | 白底人物双图、两级金句、可复制图文、Markdown 与 JSON 稿件、C 版会员卡、培训首卡、往期推荐、品牌尾图、手机长图、离线审稿与草稿脚本 |
| [ai-pioneer-deep-writing](ai-pioneer-deep-writing/SKILL.md) | AI / 科技领域深度公众号写作，重视争点、事实核验、证据链与真实配图 | 质量检查 Python 脚本、标杆文章参考、Codex 配置 |
| [aipioneer-yotube](aipioneer-yotube/SKILL.md) | 将 YouTube 访谈、演讲或播客重组为中文深度文章 | 写作与排版规范、示例、质量门槛、预览及草稿上传脚本 |
| [aipioneer-style](aipioneer-style/SKILL.md) | 历史排版与视觉组件，按明确指定使用 | v1–v4 样式文档、现有 HTML 模板与元数据 |

保留 `aipioneer-yotube` 的原始拼写，以兼容现有调用。每个技能目录包含完整配套文件，不要只复制 `SKILL.md`。

## 2026-10-20：补齐写作技能

本轮归档上次列出的18个写作与配套技能：新增14个；既有4个中，3个保持原样，`aipioneer-yotube` 同步本机新版的读者正文检查与链接保留改进。原有封面库保留。完整机器可读索引见 [catalog.json](catalog.json)。

| Skill | 用途 |
| --- | --- |
| [qshu-wechat-writer](qshu-wechat-writer/SKILL.md) | Q叔完整图文流程、真实素材、可编辑稿与修改记录；公开分发版 |
| [khazix-from-materials](khazix-from-materials/SKILL.md) | 真实素材组织、代入感、情绪变化与渐进揭秘 |
| [appso](appso/SKILL.md) | 面向大众的科技事件、新品与发布会报道 |
| [elsewhere-article](elsewhere-article/SKILL.md) | 人物、访谈与有事实支撑的深度特稿 |
| [saibo-writer](saibo-writer/SKILL.md) | 技术产品、研究论文与报告拆解 |
| [high-insight-writing](high-insight-writing/SKILL.md) | 提升信息密度、洞见和逻辑递进 |
| [humanizer-zh](humanizer-zh/SKILL.md) | 中文去AI腔与自然表达审阅 |
| [write-skill](write-skill/SKILL.md) / [write-skill-v2](write-skill-v2/SKILL.md) | 通用自媒体写作方法与升级版 |
| [youtube-ai-pioneer-draft](youtube-ai-pioneer-draft/SKILL.md) | YouTube素材准备、转稿和发布包装脚本 |
| [douyinscriptv1](douyinscriptv1/SKILL.md) | 社交平台短视频脚本 |
| [jackyshen-gen-short-video-script](jackyshen-gen-short-video-script/SKILL.md) | 短视频脚本模板，保留原作者来源信息 |
| [cut-spoken-script](cut-spoken-script/SKILL.md) | 精简口播、增强具体性、删除无用表达 |
| [aipioneer-publisher](aipioneer-publisher/SKILL.md) | 历史发布器原型与内嵌技能，执行前须补齐占位实现 |

上表补充既有的 `ai-pioneer-deep-writing`、`aipioneer-yotube`、`ai-pioneer-design-1`、`aipioneer-style`。

### 选择与品牌边界

- Q叔文章：以 `qshu-wechat-writer` 为入口，按题材配合叙事、技术分析或审阅技能；不自动加入AI Pioneer品牌。
- AI Pioneer文章：以深度写作或视频转稿技能组织内容，最终视觉按上方 Design 1 规范；用户明确选择优先。
- `douyinscriptv1` 与 `jackyshen-gen-short-video-script` 功能相近，选择其中一个即可。
- 发布授权与账号配置属于每次实际任务，技能安装或下载不代表授权群发。

### 公开分发处理与依赖

Q叔版本保留通用写作方法、公开来源和配套构建脚本；已移除私人项目连接、完整案例稿与逐轮反馈记录，使用者可在自己的私有工作区配置连接。原本的本地技能未被这次公开分发修改覆盖。

`qshu-wechat-writer/scripts/requirements.txt` 列出了本地构建依赖。其他包保留各自依赖说明和来源标记。本仓库不对来源未声明许可的第三方内容追加统一授权；`humanizer-zh` 的原许可证随包保留。

`aipioneer-publisher` 内嵌了部分同名技能及 `image-extractor` 配套组件，保留原包结构以便研究。需要单独使用写作方法时，优先安装仓库顶层同名目录。`write-skill` 的图片提取依赖位于 `aipioneer-publisher/skills/image-extractor`，需要时可将该目录一并安装到技能根目录。`npx write-skill` 等历史示例命令不代表本次已验证相应外部软件包。

## 安装与同步

```bash
git clone https://github.com/AI-Pioneer-Media/skills.git
```

将需要的技能目录复制到你的 Codex 技能目录（通常是用户目录下的 `.codex/skills/`），重新开始会话后使用对应技能。已有同名技能时，先比较本地修改再合并。

调用示例：

```text
使用 $ai-pioneer-deep-writing 根据这些材料写一篇 AI Pioneer 深度文章。
使用 $aipioneer-yotube 将这个 YouTube 视频转为公众号文章，先生成预览。
使用 $ai-pioneer-design-1 按 AI Pioneer 当前默认样式排版这篇文章。
```

## 运行条件与外部依赖

历史技能来自 2026-09-09 的原始同步；Design 1 是当前默认规范。旧文档中的 macOS / Windows 绝对路径和示例素材路径属于原作者环境，使用时替换为自己的技能安装目录、工作目录和素材位置。

- **Design 1** 使用 Node.js 20.9+、Playwright、Chromium、sharp 和 jsQR。安装方法见上方。草稿脚本使用 Windows 下的 PowerShell 7 和本机加密账号。

- **深度写作**：质量检查脚本使用 Python 3.10+ 标准库。从本仓库根目录可运行：

  ```bash
  python ai-pioneer-deep-writing/scripts/deep_quality_check.py /path/to/article.md --strict
  ```

  文档提及的 `scripts/wechat_draft_upload.py` 属于外部工作区工具，未包含在本仓库。

- **YouTube 转稿**：预览与上传脚本使用 Node.js，需支持全局 `fetch`、`FormData` 和 `Blob`。字幕准备工具已收录于 `youtube-ai-pioneer-draft/scripts/prepare_youtube_material.py`；安装该配套技能并配置字幕获取依赖。它的上传包装器仍依赖使用者工作区的 `scripts/wechat_draft_upload.py`，该外部脚本未随包提供。
- **预览与发布**：`publish_aipioneer_yotube.mjs` 加 `--dry-run` 只生成预览；正式写入公众号前需用户明确授权，并通过 `WECHAT_APPID`、`WECHAT_APPSECRET` 环境变量配置自己的账号。
- **样式模板**：HTML 中的 `image.jpg`、`header.png` 等为素材占位路径，使用时替换；文档中的 `npx aipioneer-publisher` 命令依赖另行安装的发布器，本仓库现包含该发布器的历史原型源码，但其中仍有占位实现；未验证该命令的外部包可用性，不应直接当作生产发布器。
- **风格选择**：默认使用 `ai-pioneer-design-1/SKILL.md`。旧纯黑 v1、v2–v4、YouTube 旧蓝绿规范和 A–H 封面仅在用户明确指定时采用；写作技能可以继续准备内容，最终视觉统一按 Design 1。

## 品牌物料

从 [brand-assets](https://github.com/AI-Pioneer-Media/brand-assets) 获取原图，并保存到文章项目使用的本地路径。

| 用途 | 品牌仓库文件 |
| --- | --- |
| 图形 Logo | `logos/ai-pioneer-symbol-white-on-black.jpg` |
| 字标 | `logos/ai-pioneer-wordmark-white-on-black.jpg` |
| 文末品牌介绍 | `brand/ai-pioneer-introduction.png` |
| 文末关注引导 | `wechat/ai-pioneer-follow-banner.png` |
| 文末星标指南 | `wechat/ai-pioneer-star-guide.png` |

上表保留历史物料。Design 1 新稿文末依次为实质结语、全文完、C 版社群会员卡、往期推荐（培训卡置顶）、“与AI先行者同行”品牌尾图。使用包内定稿组件，按本期内容准备封面和正文配图。

## 封面风格库（A–H）

2026-09-14 新增 8 个独立封面 Skill。A–G 原方案与原图全部保留，H「静默一问」是在 F「静默人物」基础上增加一句短问题。每款包含设计约束、可复用提示词、原尺寸 PNG 案例与 Codex 调用配置；可只安装其中任意一款。

| 款式 | Skill | 视觉特征 |
| --- | --- | --- |
| A 先锋拼贴 | [aipioneer-cover-collage](aipioneer-cover-collage/SKILL.md) | 黑白撕纸、薄荷绿标记与大字人物拼贴 |
| B 薄荷绿刊物 | [aipioneer-cover-mint](aipioneer-cover-mint/SKILL.md) | 薄荷绿整底、黑框刊头与醒目提问大字 |
| C 蓝色研究档案 | [aipioneer-cover-blueprint](aipioneer-cover-blueprint/SKILL.md) | 深蓝工程网格、双色人像与研究档案构图 |
| D 黑白人物志 | [aipioneer-cover-portrait](aipioneer-cover-portrait/SKILL.md) | 黑白人物特写、薄荷绿方括号与杂志刊头 |
| E 白色发布会 | [aipioneer-cover-white](aipioneer-cover-white/SKILL.md) | 自然低饱和人像、两行短句与大面积留白 |
| F 静默人物 | [aipioneer-cover-silent](aipioneer-cover-silent/SKILL.md) | 右置黑白人像、极小署名与无主标题留白 |
| G 一句话 | [aipioneer-cover-type](aipioneer-cover-type/SKILL.md) | 不放人物，只用一句短文案与极简文字留白 |
| H 静默一问 | [aipioneer-cover-silent-question](aipioneer-cover-silent-question/SKILL.md) | 保留静默黑白人物，只增加一句简短问题 |

E–H 是留白系列：E 为自然彩色人物＋两行短句；F 为黑白人物、无主标题；G 为纯文字、无人像；H 为黑白人物＋一句问题。D 虽是黑白人物，但保留大刊头和绿色方括号，不与 F 合并。

### 案例图库

以下保留各方案原尺寸图，点击可查看原图。案例中的人物与标题仅演示风格；新选题使用自己的素材。生成式人物图为设计演绎，不是新的纪实照片或人物背书。A、C 原图有生成器额外添加的小字，已在对应 Skill 中明确不将其继承为品牌规范。

#### A · 先锋拼贴

[![A 先锋拼贴](aipioneer-cover-collage/assets/example.png)](aipioneer-cover-collage/assets/example.png)

[使用规则](aipioneer-cover-collage/SKILL.md) · [提示词与素材说明](aipioneer-cover-collage/references/prompt-template.md)

#### B · 薄荷绿刊物

[![B 薄荷绿刊物](aipioneer-cover-mint/assets/example.png)](aipioneer-cover-mint/assets/example.png)

[使用规则](aipioneer-cover-mint/SKILL.md) · [提示词与素材说明](aipioneer-cover-mint/references/prompt-template.md)

#### C · 蓝色研究档案

[![C 蓝色研究档案](aipioneer-cover-blueprint/assets/example.png)](aipioneer-cover-blueprint/assets/example.png)

[使用规则](aipioneer-cover-blueprint/SKILL.md) · [提示词与素材说明](aipioneer-cover-blueprint/references/prompt-template.md)

#### D · 黑白人物志

[![D 黑白人物志](aipioneer-cover-portrait/assets/example.png)](aipioneer-cover-portrait/assets/example.png)

[使用规则](aipioneer-cover-portrait/SKILL.md) · [提示词与素材说明](aipioneer-cover-portrait/references/prompt-template.md)

#### E · 白色发布会

[![E 白色发布会](aipioneer-cover-white/assets/example.png)](aipioneer-cover-white/assets/example.png)

[使用规则](aipioneer-cover-white/SKILL.md) · [提示词与素材说明](aipioneer-cover-white/references/prompt-template.md)

#### F · 静默人物

[![F 静默人物](aipioneer-cover-silent/assets/example.png)](aipioneer-cover-silent/assets/example.png)

[使用规则](aipioneer-cover-silent/SKILL.md) · [提示词与素材说明](aipioneer-cover-silent/references/prompt-template.md)

#### G · 一句话

[![G 一句话](aipioneer-cover-type/assets/example.png)](aipioneer-cover-type/assets/example.png)

[使用规则](aipioneer-cover-type/SKILL.md) · [提示词与素材说明](aipioneer-cover-type/references/prompt-template.md)

#### H · 静默一问

[![H 静默一问](aipioneer-cover-silent-question/assets/example.png)](aipioneer-cover-silent-question/assets/example.png)

[使用规则](aipioneer-cover-silent-question/SKILL.md) · [提示词与素材说明](aipioneer-cover-silent-question/references/prompt-template.md)

### 封面调用示例

```text
用 $aipioneer-cover-silent-question 为这篇访谈做封面，使用我提供的人物照片，问题写“高分，就够了吗？”。
用 $aipioneer-cover-silent 制作静默人物版，不放主标题。
用 $aipioneer-cover-type 只做一句话纯文字封面。
```

这些 Skill 独立于公众号上传工具：生成图片不会自动替换或发布文章。默认使用环境中的内置图像生成工具，不需要为此在仓库配置密钥；没有可用工具时只能交付提示词，不能声称已生成图片。横版案例约 2.35:1，方形展示位需另行适配。所有新封面包使用相对资源路径，不依赖作者电脑目录。

## 共建方式

新增技能单独建目录，并提供 `SKILL.md`；脚本放 `scripts/`，参考资料放 `references/`。修改写作规则或发布脚本时，建议通过 Pull Request 说明修改原因，由另一位成员核对后合并。

请勿提交 `.env`、API 密钥、Cookie、账号凭证或含此类信息的运行结果。本仓库公开可见。
