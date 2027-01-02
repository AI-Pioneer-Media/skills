# 保存到微信草稿箱

按用户当次要求或会话中已有授权保存草稿。只做预览时不上传。示例带有 `preview_only: true`，脚本会在读取账号之前停止。脚本仅使用认证、图片素材、草稿新建、更新和读取接口，不含群发或删除操作。

新建和更新都将 `content_source_url` 设为空字符串，旧稿已有的「阅读原文」链接也会清空。把节目、原作者、翻译或整理等来源信息保留在正文署名 `source_credit` 中。上传前检查[横版与方形预览](cover.md)。

## 本机账号配置

随包脚本用于 **Windows PowerShell 7**，沿用已验证的本地 DPAPI 配置：

`%LOCALAPPDATA%/AIPioneer/wechat/account.json`

字段为 `account_name`、`app_id`、`app_secret_dpapi`。本机已有配置时直接复用，不读取或显示密钥明文。`app_secret_dpapi` 由该 Windows 用户使用 `Read-Host -AsSecureString` 安全输入后经 `ConvertFrom-SecureString` 产生；它绑定本机用户，不适合复制到另一台机器。新电脑通过自己的安全配置渠道配置，确认所用账号是用户授权的账号。

凭据、AppSecret、Token、Cookie、账号 JSON 以及草稿快照/回执不进 Git。认证和业务请求仅发往 `https://api.weixin.qq.com`，关闭重定向；错误输出不打印可能含 Token 的完整请求 URL。IP 白名单和接口权限由账号实际配置决定；失败时依据安全错误码处理，不转而绕过受限后台页面。

## 新草稿

以下命令从技能目录执行，路径替换成本期工作目录：

```powershell
pwsh -NoProfile -File scripts/Save-WeChatDraft.ps1 -ArticleJsonPath /work/issue/render-v1/article.json -OutputDirectory /work/issue/upload-v1
```

## 更新已授权的同篇草稿

先用下方第一条命令获取最新快照，使用尚不存在的文件名。快照是含 `media_id`、完整 `cover_info` 和评论设置的单篇文章对象。与此前本地版本比较，保留后台改动，再执行第二条命令。旧快照若缺少这些字段，重新读取。

```powershell
pwsh -NoProfile -File scripts/Get-WeChatDraft.ps1 -MediaId TARGET_DRAFT_ID -OutputPath /work/issue/before-update.json
pwsh -NoProfile -File scripts/Save-WeChatDraft.ps1 -ArticleJsonPath /work/issue/render-v2/article.json -OutputDirectory /work/issue/upload-v2 -UpdateMediaId TARGET_DRAFT_ID -ExpectedDraftSnapshot /work/issue/before-update.json
```

ID 必须来自当前任务的草稿结果或用户指定。只支持单篇图文草稿。脚本在写入前再次比对标题、作者、摘要、正文、封面素材、完整裁剪信息、原文链接和评论设置。发现变化即停止，重新取快照并核对差异。更新沿用原评论设置。

## 回读与重试

在 `draft-receipt.json` 中确认 `verified` 和 `verification.content_source_url_empty` 均为真。脚本核对标题、作者、摘要、封面、可见正文和图片顺序。微信可能把 `src` 改成 `data-src`、图片 `/0` 改成 `/640`，允许 HTML 字节有差异。

提交了 `cover_info` 时，核对 `verification.cover_info_matches` 为真。脚本按 `2.35_1` 和 `1_1` 分别匹配，允许顺序变化和单个坐标最多 0.002 的偏差。`retrieved-draft.json` 保留微信返回的完整 `cover_info`。

如提示 `draft_saved_but_cover_info_requires_review`，草稿已保存。对照 `article.json`、回读快照和 `square-cover.jpg`，在后台检查同一篇草稿的两个裁剪框。需要修正时只改该草稿，保存后重新取快照核对，勿重复新建。回读缺少裁剪信息时，单独说明后台核对结果与接口未验证项。

再次渲染微信实际读回内容：

```bash
node scripts/preview.cjs /work/issue/render-v2 /work/issue/upload-v2/retrieved-content.html
```

打开 `saved-preview-checks.json` 和 360、390、430px 截图。确认 `clubQR` 为真，培训卡仍为首卡，原封面卡片与各自的文章一一对应，尾图完整。微信将短链改写成长链接时，检查报告可能包含 `manualReview` 序号，目标未确认时按未通过处理。浏览器模拟只覆盖这些尺寸，不代表所有微信机型实测。

同一输入的完成日志可重新核验，但不重复创建草稿。输入有变化使用新输出目录。网络超时或不确定响应可能已经写入成功：保留日志，查清远端状态后继续。不要删除/编辑日志、修改输入哈希或盲目重跑来绕过不确定状态保护。脚本不会自动删除旧草稿，删除需要用户明确指定。

## 图片链接与文字入口

1. 由同一份输入生成全部文件。每张卡有两处链接，清单 `layout.recommendation_urls` 仍按卡片顺序每张记录一次，`layout.card_links` 应为 `image-and-text-v1`。遇到 `rebuild_recommendation_cards` 就从原稿重建，避免沿用只包一层普通超链接的旧稿。
2. 图链使用 `linktype="image"`、`data-linktype="1"`、`tab="innerlink"`、`data-itemshowtype="0"` 与 `span.js_jump_icon.h5_image_link`。脚本将已上传的同一张微信图片地址填入 `imgurl`。图下文字另用 `linktype="text"`、`data-linktype="2"`。两者共用该卡的文章地址。图片 CDN 地址仅用于图片字段。
3. 检查 `draft-receipt.json` 的 `verification.recommendation_links.ok`，逐卡核对 `image_target`、`text_target`、`image_matches`、`native_image` 和 `visible_text`。缺失链接、图片错位、错误跳转或短链改写尚未核实都会阻止验证通过。出现 `draft_saved_but_recommendation_links_require_review` 时保留回执，用同一草稿修复。不要重复创建草稿。
4. 预览中的浏览器命中测试只验证链接在页面上可以点到。微信后台粘贴或再编辑时可能重写链接。保存后重新打开，从微信手机预览逐张点图、返回、点图下文字，确认均打开对应文章。若点图只预览大图，在微信编辑器选中图片，使用超链接功能选择对应的已发表文章，保存后重新核对。仅有离线图片时不把 base64 或本机路径写入 `imgurl`。
5. 已发表文章和草稿分开处理。更新技能或草稿不会改动已发表正文。需要改线上文章时核对具体文章、可修改范围和发布授权，不能用重新群发代替修复。

### 已有回执时生成微信复制页

通过回读后，如需复制到微信后台编辑，再运行下列命令。第二个参数是本次上传目录。程序核对回执、上传日志和各张推荐卡的文件摘要，只在复制时用微信 CDN 图片代替推荐卡的内嵌图片。交付的 HTML 本身仍能离线看图。不要分享上传目录、回执和草稿地址。

```powershell
node scripts/copy.cjs /work/issue/render-v1 /work/issue/upload-v1
```

未上传时省略第二个参数，保留离线图和独立文字入口。微信编辑器接收粘贴后需重新检查图片链接。

## 后台确认原创声明

本期 JSON 的 `request_original` 默认为 `true`，只记录处理意向。设为 `false` 时跳过本步骤。即使 API 回执为 `verified: true`，也不能证明已勾选原创。`originality.status` 为 `requires_wechat_backend_confirmation` 时，按以下步骤处理。

1. 核实稿件由作者独立创作，或本期已取得涵盖原创声明的相应独家授权。核准作者署名。仅有翻译、转载许可时，先核实授权范围。依据不足时保留草稿并说明待确认。
2. 由操作者或获授权的助手在已登录的公众号后台打开同一篇草稿，按编辑器提示选择「原创」，核对作者，保留其他设置。只点「保存为草稿」，不点「发表」或群发。
3. 重新打开这篇草稿，确认原创勾选和作者署名仍在，检查两种封面和空白的「阅读原文」栏。没有看到保存后的状态时，报告「原创待确认」。

## 已验证基础

发布器来自 2026-10-19 已成功上传、更新、读回验证的工作流。打包时只进行本地构建、预览、语法及验证检查；不因打包技能而再次改动真实草稿。未来接口变化按真实响应更新脚本，不把历史成功当作永久权限保证。
