#requires -Version 7.0
# The controlled HTML emitted by Design 1. Do not resolve destinations or
# include article contents, CDN URLs or destination URLs in verification logs.
function Get-CardDestination {
    param([string]$Url)
    $uri = $null
    if (-not [Uri]::TryCreate($Url, [UriKind]::Absolute, [ref]$uri) -or
        $uri.Scheme -ne 'https' -or $uri.Host -ne 'mp.weixin.qq.com' -or
        $uri.UserInfo -or -not $uri.IsDefaultPort) { return '' }
    if ($uri.AbsolutePath -cmatch '^/s/[A-Za-z0-9_-]+$') { return $uri.AbsolutePath }
    if ($uri.AbsolutePath -cne '/s' -or -not $uri.Query) { return '' }
    $fields = @('__biz', 'mid', 'idx', 'sn')
    $values = @{}
    foreach ($pair in $uri.Query.Substring(1).Split('&')) {
        $name, $value = $pair -split '=', 2
        $name = [Uri]::UnescapeDataString($name)
        if ($name -notin $fields) { continue }
        if ($name -cnotin $fields -or $values.ContainsKey($name) -or -not $value) { return '' }
        $value = [Uri]::UnescapeDataString($value)
        if ($value -match '[\s&:#?]') { return '' }
        $values[$name] = $value
    }
    if ($values.Count -ne $fields.Count) { return '' }
    return 'long:' + ($values[$fields] -join ':')
}

function Compare-CardDestination {
    param([string]$Href, [string]$Expected)
    $key = Get-CardDestination ([Net.WebUtility]::HtmlDecode($Href))
    if (-not $key -or -not $Expected) { return 'invalid' }
    if ($key -ceq $Expected) { return 'match' }
    if ($Expected.StartsWith('/s/') -and $key.StartsWith('long:')) { return 'manual-review' }
    return 'mismatch'
}

function Get-CardAttributes {
    param([string]$Tag)
    $attributes = @{}
    foreach ($attribute in [regex]::Matches($Tag, '(?is)\s+([a-z][\w:-]*)\s*=\s*(["''])(.*?)\2')) {
        $key = $attribute.Groups[1].Value
        if ($attributes.ContainsKey($key)) { return @{} }
        $attributes[$key] = $attribute.Groups[3].Value
    }
    return $attributes
}

function Add-CardImageUrls {
    param([string]$Html, [array]$Images)
    $urls = [Collections.Generic.Queue[string]]::new()
    foreach ($item in $Images) {
        if ($item.placeholder -cmatch '^__REC\d+__$') { $urls.Enqueue([Net.WebUtility]::HtmlEncode($item.url)) }
    }
    # Bind each imgurl to the corresponding article image in the upload journal.
    $result = [regex]::Replace($Html, '(?is)<a\s[^>]*>', {
        param($tag)
        $attributes = Get-CardAttributes $tag.Value
        if ($attributes.linktype -cne 'image') { return $tag.Value }
        if ($urls.Count -eq 0 -or $attributes.ContainsKey('imgurl')) { throw 'invalid_card_template' }
        return $tag.Value.Insert($tag.Value.Length - 1, ' imgurl="' + $urls.Dequeue() + '"')
    })
    if ($urls.Count) { throw 'missing_image_link' }
    return $result
}

function Test-RecommendationLinks {
    param([string]$Html, [array]$Destinations, [array]$Images, [switch]$Template)
    $source = [regex]::Replace($Html, '(?is)<!--.*?-->|<(script|style)\b[^>]*>.*?</\1>', '')
    $anchors = [regex]::Matches($source, '(?is)(<a\s[^>]*>)(.*?)</a\s*>')
    $slots = @($Images | Where-Object { $_.placeholder -cmatch '^__REC\d+__$' })
    $count = $Destinations.Count
    $shape = $count -in 1..4 -and $slots.Count -eq $count -and $anchors.Count -eq 2*$count -and
        [regex]::Matches($source, '(?i)<a\s').Count -eq $anchors.Count -and
        [regex]::Matches($source, '(?i)</a\s*>').Count -eq $anchors.Count
    $report = [ordered]@{ ok = $false; paired = $shape; manual_review = @(); cards = @() }
    if (-not $shape) { return $report }
    $seen = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    for ($i = 0; $i -lt $count; $i++) {
        $number = $i + 1
        $expected = Get-CardDestination $Destinations[$i]
        $image = $anchors[2*$i]
        $text = $anchors[2*$i + 1]
        $ia = Get-CardAttributes $image.Groups[1].Value
        $ta = Get-CardAttributes $text.Groups[1].Value
        $imageTarget = Compare-CardDestination $ia.href $expected
        $textTarget = Compare-CardDestination $ta.href $expected
        if ('manual-review' -in @($imageTarget, $textTarget)) { $report.manual_review += $number }
        $tags = [regex]::Matches($image.Groups[2].Value, '(?is)<img\s[^>]*>')
        $slot = $slots[$i]
        if ($Template) {
            $img = Get-CardAttributes ([string]$tags[0].Value)
            $matchesSlot = $img.src -ceq $slot.placeholder -and -not $img.ContainsKey('data-src')
            $imgurlMatches = $null
        } else {
            $key = Get-ImageKey $slot.url
            $matchesSlot = $key -and (Get-HtmlImageKeys $image.Groups[2].Value) -ceq $key
            $imgurlMatches = $key -and (Get-ImageKey $ia.imgurl) -ceq $key
        }
        $imageMatches = $tags.Count -eq 1 -and $slot.placeholder -ceq ('__REC' + $number + '__') -and $matchesSlot
        $imageType = $ia.linktype -ceq 'image' -and $ia.'data-linktype' -ceq '1'
        $inner = $ia.tab -ceq 'innerlink' -and $ia.'data-itemshowtype' -ceq '0'
        $wrapper = [regex]::Match($image.Groups[2].Value, '(?is)(<span\s[^>]*>)\s*<img\s[^>]*>\s*</span\s*>')
        $classes = (Get-CardAttributes $wrapper.Groups[1].Value).class -split '\s+'
        $wrapped = 'js_jump_icon' -cin $classes -and 'h5_image_link' -cin $classes
        $native = $imageMatches -and $imageType -and $inner -and $wrapped -and $imgurlMatches
        $visible = (Get-VisibleText $text.Groups[2].Value) -match '[\p{L}\p{N}]' -and
            $text.Value -notmatch '(?i)<img\b|\shidden(?:\s|=|>)|display\s*:\s*none|visibility\s*:\s*hidden|(?:opacity|font-size)\s*:\s*0(?:px)?\s*(?:;|!|["''])'
        $textType = $ta.linktype -ceq 'text' -and $ta.'data-linktype' -ceq '2'
        $markers = if ($Template) { $imageType -and $inner -and $wrapped -and $textType -and -not $ia.ContainsKey('imgurl') } else { $native }
        $report.cards += [ordered]@{
            index = $number; image_target = $imageTarget; text_target = $textTarget
            image_matches = $imageMatches; visible_text = $visible
            imgurl_matches = $imgurlMatches; linktype_retained = $imageType; inner_link_retained = $inner
            native_image = $native; image_wrapper_retained = $wrapped; text_linktype_retained = $textType
            ok = $imageTarget -eq 'match' -and $textTarget -eq 'match' -and $seen.Add($expected) -and
                $imageMatches -and $visible -and $markers
        }
    }
    $report.ok = @($report.cards | Where-Object { -not $_.ok }).Count -eq 0
    return $report
}
