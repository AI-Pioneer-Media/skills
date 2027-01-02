#requires -Version 7.0
# Offline only. Parse the uploader, loading its three pure image/text helpers.
$ErrorActionPreference = 'Stop'
$parseErrors = $null
$ast = [Management.Automation.Language.Parser]::ParseFile(
    (Join-Path $PSScriptRoot 'Save-WeChatDraft.ps1'), [ref]$null, [ref]$parseErrors)
if ($parseErrors) { throw $parseErrors[0] }
foreach ($definition in $ast.FindAll({
    param($n)
    $n -is [Management.Automation.Language.FunctionDefinitionAst] -and
        $n.Name -in 'Get-HtmlImageKeys','Get-ImageKey','Get-VisibleText'
}, $false)) {
    . ([scriptblock]::Create($definition.Extent.Text))
}
. (Join-Path $PSScriptRoot 'RecommendationLinks.ps1')
$targets = @('https://mp.weixin.qq.com/s?__biz=Test==&mid=10&idx=1&sn=A&scene=21#wechat_redirect',
             'https://mp.weixin.qq.com/s/Ab_cd-12')
$images = @(
    @{placeholder='__HEADER__'; url='https://mmbiz.qpic.cn/mmbiz_png/header/0'},
    @{placeholder='__REC1__'; url='https://mmbiz.qpic.cn/mmbiz_png/card1/0?a=1&b=2'},
    @{placeholder='__REC2__'; url='https://mmbiz.qpic.cn/mmbiz_jpg/card2/0?a=3&b=4'}
)
$render = @'
const {card}=require(process.argv[1]);
console.log(process.argv.slice(2).map((href,i)=>card(href,'<img src="__REC'+(i+1)+'__" alt="test" />',i)).join(''));
'@
$source = node -e $render (Join-Path $PSScriptRoot 'cards.cjs') @targets
if ($LASTEXITCODE -ne 0) { throw 'Failed to load cards.cjs' }
if (-not (Test-RecommendationLinks $source $targets $images -Template).ok) { throw 'template' }
if ((Test-RecommendationLinks ($source.Replace('__REC1__','__REC2__')) $targets $images -Template).ok) { throw 'template swapped' }
$html = $source
foreach ($item in $images) { $html = $html.Replace($item.placeholder, [Net.WebUtility]::HtmlEncode($item.url)) }
$html = Add-CardImageUrls $html $images
if (-not $html.Contains('imgurl="https://mmbiz.qpic.cn/mmbiz_png/card1/0?a=1&amp;b=2"')) { throw 'escaped imgurl' }
if (-not (Test-RecommendationLinks $html $targets $images).ok) { throw 'uploaded' }
$saved = $html.Replace('src="','data-src="').Replace('/0?', '/640?').Replace('scene=21','scene=1')
$saved = $saved.Replace('__biz=Test==&amp;mid=10','mid=10&amp;__biz=Test%3D%3D')
if (-not (Test-RecommendationLinks $saved $targets $images).ok) { throw 'normalized readback' }
$manual = $saved.Replace($targets[1], 'https://mp.weixin.qq.com/s?__biz=Test==&amp;mid=20&amp;idx=1&amp;sn=B')
$review = Test-RecommendationLinks $manual $targets $images
if ($review.ok -or ($review.manual_review -join ',') -ne '2') { throw 'unverified redirect' }
$cases = @{
    'wrong account' = $saved.Replace('__biz=Test','__biz=Wrong')
    'wrong article' = $saved.Replace('mid=10','mid=11')
    'wrong index' = $saved.Replace('idx=1','idx=2')
    'wrong signature' = $saved.Replace('sn=A','sn=a')
    'duplicate field' = $saved.Replace('sn=A','sn=A&amp;sn=A')
    'bad host' = $saved.Replace('mp.weixin.qq.com/', 'mp.weixin.qq.com.invalid/')
    'invalid short path' = $saved.Replace('Ab_cd-12','Ab_cd-12/article')
    'wrong image' = $saved.Replace('/card1/', '/card2/')
    'missing text' = [regex]::Replace($saved, '>[^<>]+</a>', '></a>')
    'hidden text' = $saved.Replace('text-align:right','display:none;text-align:right')
    'removed text anchor' = [regex]::Replace($saved, '<a [^>]*linktype="text"[^>]*>[^<]*</a>', '')
    'wrong text destination' = $saved.Replace('Ab_cd-12" class=', 'Elsewhere" class=')
    'missing image marker' = $saved.Replace('linktype="image"', 'linktype="text"')
    'missing image wrapper' = $saved.Replace('js_jump_icon h5_image_link', 'other')
    'missing imgurl' = [regex]::Replace($saved, ' imgurl="[^"]+"', '')
    'wrong imgurl' = $saved.Replace('imgurl="https://mmbiz.qpic.cn/mmbiz_png/card1/','imgurl="https://mmbiz.qpic.cn/mmbiz_png/card2/')
}
foreach ($name in $cases.Keys) {
    if ((Test-RecommendationLinks $cases[$name] $targets $images).ok) { throw "unexpected success: $name" }
}
Write-Output ('Recommendation links passed. Template, upload, readback, manual review and ' + $cases.Count + ' negative cases.')
