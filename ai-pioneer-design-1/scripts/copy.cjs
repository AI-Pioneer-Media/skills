'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash, randomUUID} = require('node:crypto');
const cards = require('./cards.cjs');
const {esc, articleKey} = require('./build.cjs');

// Only consume the self-contained page produced by exportShare. Keep the
// original section and all its inline styles, including the two end cards.
function articleSection(share, article) {
  const {title, digest, body_images: images, layout} = article;
  const links = layout?.recommendation_urls;
  const start = share.indexOf('<section '), end = share.lastIndexOf('</section>');
  if (![title, digest].every(v => typeof v === 'string' && v.trim()) ||
      !Array.isArray(images) || !images.length || !Array.isArray(links) || !links.length ||
      start < 0 || end <= start || !share.slice(0, start).includes(`<title>${esc(title)}</title>`))
    throw Error('请先用同一份稿件生成清单和离线审稿页。');
  links.forEach(articleKey);
  const body = share.slice(start, end + '</section>'.length);
  let image = 0;
  for (const tag of cards.unwrap(body,layout,images,true).match(/<[^<>]*>|[<>]/g) || []) {
    const bare = tag.replace(/ style="(?:[-\w .:#;,%']|\/(?=\d)|&quot;|rgba\([\d., ]+\))*"(?= \/>$|>$)/, '');
    if (/^<(?:\/?(?:section|strong|p|h2|h3)|br \/)>$/.test(bare)) continue;
    if (/^<img src="data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*" alt="[^"<>]*" \/>$/.test(bare)) {
      image++;
      continue;
    }
    throw Error('审稿页包含未识别的排版、图片或链接，请重新生成。');
  }
  if (image !== images.length) throw Error('审稿页图片或推荐链接与清单不一致。');
  return body;
}

// A verified upload can supply native CDN references for the clipboard without
// putting account details or private draft URLs in the distributable HTML.
function bindCardImages(body,dir,article,upload) {
  if(!upload)return body;
  const load=name=>JSON.parse(fs.readFileSync(path.resolve(upload,name),'utf8').replace(/^\uFEFF/,''));
  const journal=load('upload-journal.json'),receipt=load('draft-receipt.json');
  const confirmation=receipt.verification?.recommendation_links;
  if(!receipt.verified||!confirmation?.ok||!receipt.media_id||receipt.media_id!==journal.draft?.media_id||
      journal.draft.status!=='verified'||confirmation.cards?.length!==article.layout.recommendation_urls.length)
    throw Error('需要同篇草稿已通过推荐卡验证的回执。');
  const rows=journal.body_images.filter(x=>/^__REC\d+__$/.test(x.placeholder));
  let n=0;
  const result=body.replace(/<a href="[^"]+" linktype="image"/g,tag=>{
    const row=rows[n],slot=article.body_images.find(i=>i.placeholder==='__REC'+(n+1)+'__');
    if(!slot||!row||row.placeholder!==slot.placeholder||!confirmation.cards[n].native_image||
      !/^[\w-]+\.(?:png|jpe?g|webp)$/.test(slot.local_path))throw Error('推荐卡次序或素材不一致。');
    const hash=createHash('sha256').update(fs.readFileSync(path.join(dir,slot.local_path))).digest('hex');
    const url=new URL(row.url);
    if(hash!==row.sha256.toLowerCase()||!['https:','http:'].includes(url.protocol)||url.username||url.password||
      url.port||url.hash||url.hostname!=='mmbiz.qpic.cn'||!/^\/(?:\w+_)?mmbiz_(?:png|jpg|jpeg|webp)\/[\w-]+\/(?:0|640)$/.test(url.pathname)||
      [...url.searchParams].some(([k,v])=>k!=='from'||!/^(?:appmsg|\d+)$/.test(v)))
      throw Error('请核实推荐卡和本期微信图片来源。');
    url.protocol='https:';
    n++;
    return tag+' imgurl="'+esc(url.href)+'"';
  });
  if(n!==rows.length||n!==article.layout.recommendation_urls.length)throw Error('缺少推荐卡上传记录。');
  return result;
}

// A user gesture can copy a real selection on file:// without clipboard
// permissions. If the browser refuses, leave that same selection in place.
function bindCopy() {
  const status = document.querySelector('output');
  for (const button of document.querySelectorAll('header button')) {
    button.addEventListener('click', () => {
      const target = document.getElementById(button.dataset.target);
      const label = button.textContent.slice(2);
      const range = document.createRange(), selection = window.getSelection();
      range.selectNodeContents(target);
      selection.removeAllRanges();
      selection.addRange(range);
      function write(event) {
        if (!event.clipboardData) return;
        const rich = target.id === 'article';
        event.clipboardData.setData('text/plain', rich ? target.innerText : target.textContent);
        if (rich) {
          const copy=target.cloneNode(true);
          for (const a of copy.querySelectorAll('a[linktype="image"][imgurl]')) {
            const img=a.querySelector('img');
            img.src=img.dataset.src=a.getAttribute('imgurl');
          }
          event.clipboardData.setData('text/html',copy.innerHTML);
        }
        event.preventDefault();
      }
      let copied = false;
      document.addEventListener('copy', write, {once:true});
      try { copied = document.execCommand('copy'); } catch {}
      finally { document.removeEventListener('copy', write); }
      if (copied) selection.removeAllRanges();
      status.textContent = copied ? label + '已复制。'
        : '已选中' + label + '，请按 Ctrl+C 或 ⌘C，手机上请点“复制”。';
    });
  }
}

const styles = `
*{box-sizing:border-box}
body{margin:0;background:#f4f4f4;color:#151515;font-family:Arial,"PingFang SC","Microsoft YaHei",sans-serif}
header,main{max-width:717px;margin:0 auto;background:#fff}
header{margin-top:20px;margin-bottom:12px;padding:24px 24px 18px;overflow-wrap:anywhere}
header small{color:#D93D28;font-size:13px;letter-spacing:1px;font-weight:800}
h1,#digest{white-space:pre-wrap}
h1{font-size:23px;line-height:1.45;margin:12px 0 8px}
#digest{font-size:14px;line-height:1.7;color:#444;margin:0 0 18px}
nav{display:flex;gap:8px;flex-wrap:wrap}
button{font-family:inherit;font-size:14px;font-weight:700;color:#151515;background:#f2f2f2;border:0;border-radius:5px;padding:12px 15px;cursor:pointer}
button:first-child{color:white;background:#D93D28}
button:hover{filter:brightness(.94)}
button:focus-visible{outline:2px solid #151515;outline-offset:2px}
header p,output{font-size:13px;line-height:1.65}
header p{color:#555;margin:12px 0 0}
output{display:block;font-weight:700}
output:not(:empty){margin-top:8px}
main{padding:14px 20px 32px;margin-bottom:32px}
@media(max-width:540px){header{margin-top:0;padding:20px}h1{font-size:20px}button{font-size:13px;padding:12px 10px}}
@media print{header{display:none}main{padding:0;margin:0}body{background:white}}`;

async function exportCopy(dir,upload) {
  const file = name => path.resolve(dir, name);
  const read = name => fs.readFileSync(file(name), 'utf8');
  const article = JSON.parse(read('article.json').replace(/^\uFEFF/, ''));
  const body = bindCardImages(articleSection(read('share.html'), article),dir,article,upload);
  const script = `(${bindCopy.toString()})();`.replace(/\r\n?/g, '\n');
  const hash = createHash('sha256').update(script).digest('base64');
  const policy = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'`;
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(article.title)} · 公众号排版</title><style>${styles}</style></head>
<body><header><small>AI PIONEER　/　公众号排版</small>
<h1 id="title">${esc(article.title)}</h1><p id="digest">${esc(article.digest)}</p>
<nav aria-label="复制到公众号"><button data-target="article">复制图文正文</button><button data-target="title">复制标题</button><button data-target="digest">复制摘要</button></nav>
<output aria-live="polite"></output>
<p>粘贴到微信后，请核对全部 ${article.body_images.length} 张图片，长按识别社群二维码，在微信预览中分别点开 ${article.layout.recommendation_urls.length} 张推荐图和图下文字。若点图只放大，请用微信编辑器为图片重新插入对应的公众号文章链接。</p>
</header><main id="article">${body}</main><script>${script}</script></body></html>`;
  const output = file('公众号排版-可复制.html'), tmp = file('.copy-' + randomUUID() + '.tmp');
  fs.writeFileSync(tmp, html, {flag:'wx'});
  try { fs.renameSync(tmp, output); } finally { fs.rmSync(tmp, {force:true}); }
  return output;
}

if (require.main === module) {
  if (!process.argv[2]) throw Error('用法 node scripts/copy.cjs 输出目录 [已核验上传目录]');
  exportCopy(process.argv[2],process.argv[3]).then(console.log).catch(e => { console.error(e.message); process.exitCode = 1; });
}
module.exports = {exportCopy};
