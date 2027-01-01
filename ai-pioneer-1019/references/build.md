# 从试排到本期预览

## 首次使用

进入含 `SKILL.md` 和 `package-lock.json` 的 `ai-pioneer-1019` 目录，安装 Node.js 20.9+、npm 和中文字体。推荐 Noto Sans SC、苹方或微软雅黑。

```sh
npm ci
npx playwright install chromium
npm run demo
```

终端会打印 `outputs/demo-…/preview.html`。演示稿使用[示例文章](../assets/example.json)和两张微信公开原封面，无需微信账号。微信图片无法访问时改用 `npm run demo -- --offline`，保留培训首卡及其他固定组件。离线运行前需装好依赖和浏览器。已安装 Chrome 的电脑可将环境变量 `PLAYWRIGHT_CHANNEL` 设为 `chrome`。系统出现方框时检查中文字体。

## 直接交给 Codex

把本期稿件、需要保留的图片和往期文章发给 Codex。推荐卡可附原封面文件。可以直接发这句指令。

```text
使用 $ai-pioneer-1019 排版这份原稿，保留文字和配图。准备正文首图和分享封面，培训卡固定第一位。给我 390px 手机长图和离线审稿页，先不上传。
```

## 复制 Markdown 模板

将 [article.md](../assets/article.md) 复制到本期文件夹，改名为 `稿件.md`。替换文章内容后，在技能目录运行下列命令。只需本地素材的稿件可以断网排版。

```sh
npm run layout -- "../本期/稿件.md"
```

- 第一行用 `#` 加空格写公众号标题。下面连续写摘要、可选栏目和封面短标题。封面可用一个 `｜` 指定断行。
- 在导语前空一行，段落之间也空一行。章节用 `##` 加空格写标题，序号自动生成。短稿可省略中间章节。用 `## 写在最后` 指明原稿结语。模板自动添加“全文完”、会员卡、培训卡和尾图。
- 文末可另写 `## 往期推荐`。每篇两行，多篇之间留一行空白。第一行是微信文章链接，第二行是原封面。示例如下，文件路径需替换为该文章的原封面，图片存放在稿件目录或其子目录。也可使用微信原图地址。

```md
## 往期推荐

[给AI打分的人：满分越来越多，榜单还剩多少参考价值？](https://mp.weixin.qq.com/s/UFAfNMXSb1wEm-gOS_UyVQ)
![原封面](images/给AI打分的人.jpg)
```

Markdown 入口只处理上述纯文本结构。带有正文配图、富文本、引语或其他链接的稿件请保留原始素材，按下文使用 JSON 或调整现有 HTML。标题过长时精简封面短标题，保留文章原题。

每次运行会在稿件旁新建 `render-时间戳` 目录，也可在命令末尾指定新目录。发给审稿人时只需交付其中的 `share.html`，或选择手机长图。阅读正文与看图无需联网，打开链接及访问二维码目标需要联网。

Markdown 生成的可编辑稿件位于 `render-时间戳/input.json`，与 `share.html` 在同一目录。它保留了稿件内容及本地原封面引用，默认仅供预览。用户要求存草稿时，在同一目录另存一份正式 JSON，确认内容、摘要和真实推荐已齐全，再用正式副本重新构建。不要直接改上传清单或示例稿。

## JSON 与已有文章

复制 `assets/example.json` 到独立工作目录并命名为 `input.json`。路径以 JSON 所在目录为基准。填写纯文本，段落分成数组元素，行内换行使用 `\n`。构建器会转义 HTML。只给同事演示时保留 `"preview_only": true`，草稿脚本会在读取账号前拒绝示例。正式稿填写真实内容后省略该字段。

| 字段 | 填写方法 |
| --- | --- |
| `title`、`digest` | 公众号标题最多 32 字，摘要最多 120 字。作者自动填 AI Pioneer。 |
| `cover` | 用 `lines` 填 1 至 2 行短标题，可加 `label` 栏目名。人物专用图改用 `hero_path`、`cover_path`，二选一的规则见[首图规范](cover.md)。 |
| `hero_alt`、`person` | 可选图片说明。人物信息提供 `name` 和 `role`，用于图片替代文字。自备图上的人名与职务需事先排好。 |
| `headline` | 可选正文主标题。与模板标题或自备图的 `hero_alt` 相同时自动省略。人工核对近义重复。 |
| `intro`、`conclusion` | 分别为导语和实质结语的非空段落数组。不要手填“写在最后”或“全文完”。 |
| `sections` | 每节含不带序号的 `title` 和非空数组 `paragraphs`。可选 `quote` 含 `text` 和 `attribution`。注明引语来源，编辑归纳标明“编辑提炼”。短文可用 `[]`。 |
| `recommendations` | 培训卡后追加 1 至 3 篇已发布的往期文章，通常 2 篇。培训卡自动插入，勿重复填写。 |
| `content_source_url` | 可选。只有本期需要“阅读原文”时填写对应真实地址。 |

每条往期推荐填写 `title`、微信文章 `url` 以及一项原封面来源。使用本地 `cover_path` 最稳妥，或用来自 `https://mmbiz.qpic.cn/` 的 `cover_url`。支持 JPEG、PNG、WebP。远端图片限 12 MB，下载失败时使用已核实的本地原封面。可填 `published_at`（YYYY-MM-DD）与 `cover_position`（如 `center top`），日期未知就省略。检查微信短链和完整链接是否实际指向同一篇，确保不重复。

## 构建和检查

完整排版、三种手机宽度检查及离线审稿页只需一条命令。

```sh
npm run layout -- ../issue/input.json ../issue/render-v1
```

需要在构建后微调组件时，可分步执行。每次修改后重新检查并导出。若预览或清单与实际图片不一致，请修复后再分享。

```sh
npm run build -- ../issue/input.json ../issue/render-v1
npm run preview -- ../issue/render-v1
node scripts/share.cjs ../issue/render-v1
```

使用空目录或尚未创建的目录。程序会拒绝覆盖现有输出。正文 HTML 需少于 20000 字符且小于 1 MB，单张正文图小于 1 MB，分享封面最多 10 MB。用 `build-check.json` 定位超限项，优先优化样式或编码，保留全文。上传后图片地址变长，草稿脚本会再检查一次。

| 文件 | 用途 |
| --- | --- |
| `share.html` | 给同事审稿的独立文件，正文图片全部内嵌。不能当作微信上传模板。 |
| `preview.html`、`preview-390.png` | 本地工作预览及手机长图。工作预览依赖同目录图片。 |
| `hero.jpg`、`cover.jpg` | 分别用于正文和微信分享。 |
| `recommendation-N.html`、`source-cover-N.*`、`recommendation-N.jpg` | 便于核对原封面和裁切。第 1 栏为固定培训图，动态卡从第 2 栏开始。 |
| `preview-checks.json`、`preview-宽度-区域.png` | 360、390、430px 的版面、图片、二维码及链接检查结果与局部截图。 |
| `content.html`、`article.json` | 微信行内样式模板和素材清单，交给[草稿脚本](wechat.md)使用。模板中的图片占位符尚未替换。 |

## 保留正文配图

已有 HTML 可按[视觉规范](design.md)局部修改。新增配图时在相关段落后放入组件，替换说明和占位符。在 `article.json` 的 `body_images` 中按出现顺序插入 `{"placeholder":"__BODY_IMAGE_1__","local_path":"figure-1.jpg"}`。图片放在输出目录内。在 `preview.html` 同一位置添加对应组件，用 `figure-1.jpg` 代替占位符。增减章节时同步 `layout.section_count`，然后重新预览。

```html
<p style="margin:20px 0 6px;line-height:0;"><img src="__BODY_IMAGE_1__" alt="图片内容" style="display:block;width:100%;height:auto;" /></p>
<p style="margin:6px 0 18px;font-size:12px;line-height:1.6;letter-spacing:0;text-align:center;font-weight:400;color:rgba(21,21,21,0.6);">图注与来源</p>
```
