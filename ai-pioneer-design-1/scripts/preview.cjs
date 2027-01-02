const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const cards = require('./cards.cjs');
const clubTarget = 'https://www.aipioneer.club/#people';
const previewURL = 'https://preview.invalid/';
const policy = "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' https://*.qpic.cn; base-uri 'none'; form-action 'none'";
function readback(source) {
  // WeChat usually returns data-src instead of src.
  const html = source.replace(/<img\b[^>]*>/gi, tag => {
    const m = tag.match(/\sdata-src\s*=\s*(["'])(.*?)\1/i) || tag.match(/\ssrc\s*=\s*(["'])(.*?)\1/i);
    if (!m) return tag;
    const src = m[2].replace(/^http:\/\//i, 'https://').replaceAll('"', '&quot;');
    return tag.replace(/\s(?:src|data-src)\s*=\s*(["']).*?\1/gi,'').replace(/^<img/i, () => '<img src="' + src + '"');
  });
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;padding:14px 20px;background:#fff}</style>${html}</html>`;
}

function checkLink(actual, expected, saved, training) {
  try {
    const a = new URL(actual);
    if (a.origin !== 'https://mp.weixin.qq.com' || a.username || a.password || !/^\/s(?:\/[^/]+)?$/.test(a.pathname)) return 'invalid';
    if (!expected) return training ? 'missing-training-url' : 'wechat';
    const b = new URL(expected);
    if (a.origin !== b.origin) return 'mismatch';
    if (b.pathname === '/s') {
      const same = a.pathname === '/s' && ['__biz','mid','idx','sn'].every(k =>
        b.searchParams.getAll(k).length===1 && b.searchParams.get(k) && a.searchParams.getAll(k).length === 1 && a.searchParams.get(k) === b.searchParams.get(k));
      return same ? 'match' : 'mismatch';
    }
    if (training) return 'invalid-training-url';
    if (a.pathname === b.pathname) return 'match';
    if (saved && a.pathname === '/s' && a.searchParams.has('mid')) return 'manual-review';
    return 'mismatch';
  } catch { return 'invalid'; }
}

// Executed inside Chromium, with page scripts disabled.
function inspect({layout, clubIndex, localImages, paired}) {
  const v2 = layout.version === '2.0';
  const imgs = [...document.images], links = [...document.links];
  const report = {
    width:innerWidth, scrollWidth:document.documentElement.scrollWidth,
    images:imgs.map(img => ({alt:img.alt, loaded:img.complete && img.naturalWidth>0 && img.width>0 && img.height>0})),
    links:links.map(a => ({href:a.href, images:a.querySelectorAll('img').length, text:a.innerText})),
    hasConclusion:document.body.innerText.includes('写在最后'), hasEnd:document.body.innerText.includes('全文完')
  };
  if(paired){
    // Scroll to each target and hit-test the actual ink and the image, not a parent box.
    const hit=(anchor,el,text)=>{
      if(!anchor||!el||!el.getClientRects().length)return false;
      el.scrollIntoView({block:'center'});
      const range=document.createRange();
      range.selectNodeContents(el);
      const box=text?range.getBoundingClientRect():el.getBoundingClientRect();
      if(!box.width||!box.height||getComputedStyle(el).visibility!=='visible')return false;
      const points=text?[.5]:[.15,.5,.85];
      return points.every(f=>document.elementFromPoint(box.left+box.width*f,box.top+box.height/2)?.closest('a')===anchor);
    };
    const key=s=>(s||'').replace(/^http:/,'https:').split('?')[0].replace(/\/(0|640)$/,'');
    report.links=layout.recommendation_urls.map((url,i)=>{
      const image=links[i*2],text=links[i*2+1],img=imgs[clubIndex+1+i];
      const imgurl=image?.getAttribute('imgurl');
      const native=image?.getAttribute('data-itemshowtype')==='0' && image?.getAttribute('linktype')==='image'&&image?.getAttribute('data-linktype')==='1'
        && image?.getAttribute('tab')==='innerlink'&&!!image?.querySelector('span.js_jump_icon.h5_image_link img')
        && (!!localImages || (!!imgurl && key(imgurl)===key(img?.src)));
      return {href:image?.href,images:image?.querySelectorAll('img').length,native,
        textHref:text?.href,text:text?.innerText?.trim(),hit:hit(image,img,false)&&hit(text,text,true),
        paired:!!image?.contains(img)&&!!text&&!text.querySelector('img')&&!!text.innerText.trim()};
    });
    window.scrollTo(0,0);
  }
  const root = document.querySelector('body > section');
  const body = v2 ? root?.querySelector(':scope > section:nth-child(2)') : root;
  if (v2 || layout.version === '2026-11-11') {
    if (!body) return {...report, typography:{ok:false, error:'Missing article container'}};
    function style(el) {
      const s=getComputedStyle(el);
      return {text:el.innerText.slice(0,80),font:s.fontSize,line:s.lineHeight,spacing:s.letterSpacing,color:s.color,
        weight:s.fontWeight,paddingLeft:s.paddingLeft,paddingRight:s.paddingRight};
    }
    const container=style(body);
    const paragraphs=[...body.querySelectorAll('p')].filter(el=>el.textContent.trim() && getComputedStyle(el).fontSize==='15px').map(style);
    const first=[...body.children].find(el=>el.tagName==='P' && el.textContent.trim());
    const headline=first && getComputedStyle(first).fontSize==='29px' ? style(first) : null;
    const numbers=[...body.querySelectorAll('h2')].filter(el=>/^\d{2,}$/.test(el.textContent.trim())).map(style);
    const headings=[...body.querySelectorAll('h3')].map(style);
    const red=x=>x.color==='rgb(217, 61, 40)' && x.weight==='700' && ['normal','0px'].includes(x.spacing);
    const ok=container.font==='15px' && container.line==='26.25px' && container.spacing==='1.5px'
      && container.paddingLeft==='16px' && container.paddingRight==='16px'
      && Boolean(headline)===(v2 ? layout.show_headline : true)
      && paragraphs.length>0 && paragraphs.every(x=>x.line==='26.25px' && x.spacing==='1.5px' && x.paddingLeft==='0px' && x.paddingRight==='0px')
      && numbers.length===layout.section_count && numbers.every((x,i)=>x.text===String(i+1).padStart(2,'0') && x.font==='28px' && x.line==='36.4px' && red(x))
      && headings.length===layout.section_count && headings.every(x=>x.font==='18px' && x.line==='27px' && red(x));
    report.typography={container,headline,paragraphs,numbers,headings,ok};
    // Report narrow final lines without editing the writer's words or blocking export.
    report.shortTails=[];
    for(const [index,p] of [...body.querySelectorAll('p')].entries()){
      const s=getComputedStyle(p);
      if(!['15px','20px'].includes(s.fontSize)||p.offsetHeight<1.8*parseFloat(s.lineHeight))continue;
      const walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT),nodes=[];
      while(walker.nextNode())nodes.push(walker.currentNode);
      const range=document.createRange();
      let tail='',bottom=null;
      scan:for(const node of nodes.reverse()){
        for(let i=node.length;i;){
          const end=i;
          i-=i>=2 && /[\uDC00-\uDFFF]/.test(node.data[i-1])?2:1;
          const char=node.data.slice(i,end);
          if(!char.trim())continue;
          range.setStart(node,i);range.setEnd(node,end);
          const y=range.getBoundingClientRect().bottom;
          if(bottom===null)bottom=y;
          if(Math.abs(bottom-y)>parseFloat(s.lineHeight)/2)break scan;
          tail=char+tail;
          if([...tail].length>2)break scan;
        }
      }
      if(tail&&[...tail].length<=2)report.shortTails.push({paragraph:index+1,tail,context:p.textContent.slice(-24)});
    }
    if(layout.highlights?.length){
      const candidates=[...body.querySelectorAll('strong,p')];
      const normal=s=>s.replace(/\s/g,'');
      let cursor=0;
      report.highlights=layout.highlights.map(({type,quote})=>{
        const display=type==='display';
        const j=candidates.findIndex((el,i)=>{
          if(i<cursor||el.tagName!==(display?'P':'STRONG'))return false;
          const label=el.firstElementChild;
          const text=display&&label?.tagName==='STRONG'&&label.textContent.endsWith('　')?
            el.textContent.slice(label.textContent.length):el.textContent;
          return normal(text)===normal(quote) && (display ? getComputedStyle(el).fontSize==='20px' : !text.endsWith('　'));
        });
        if(j<0)return {type,quote,ok:false};
        cursor=j+1;
        const el=candidates[j],s=style(el),r=el.getBoundingClientRect();
        const lines=display?Math.round(r.height/parseFloat(s.line)):el.getClientRects().length;
        const ok=r.width>0&&r.left>=0&&r.right<=innerWidth&&s.weight==='700'&&
          (display ? red(s)&&s.font==='20px'&&s.line==='31px'&&lines>=1&&lines<=2
                   : s.font==='15px'&&s.color===(type==='accent'?'rgb(217, 61, 40)':'rgb(21, 21, 21)'));
        return {type,quote,lines,ok};
      });
      report.typography.ok=ok&&report.highlights.every(h=>h.ok);
    }
  }
  if (v2) {
    const label = s=>[...root.querySelectorAll('p,span,strong,section,h2,h3')].filter(el=>el.textContent.trim()===s).at(-1);
    const rect = el=>el?.getBoundingClientRect();
    const [banner,hero] = imgs, club=imgs[clubIndex];
    if(layout.highlights_panel){
      const labels=[...body.querySelectorAll('p')].filter(p=>p.textContent.trim()==='HIGHLIGHTS');
      const heading=labels[0],panel=heading?.nextElementSibling,photo=imgs[2];
      const style=panel&&getComputedStyle(panel),start=body.querySelector('h2');
      const after=panel?.nextElementSibling;
      report.opening={
        label:labels.length===1&&getComputedStyle(heading).color==='rgb(217, 61, 40)',
        card:!!style&&panel.tagName==='SECTION'&&style.backgroundColor==='rgb(245, 245, 245)'&&
          parseFloat(style.borderRadius)>=8&&rect(panel).top>rect(heading).bottom&&rect(panel).left>=rect(hero).left&&
          rect(panel).right<=rect(hero).right&&!!panel.textContent.trim()&&!panel.querySelector('img,h2'),
        photo:!layout.interview_photo||!!(photo&&after?.contains(photo)&&photo!==club&&!photo.closest('a')&&
          rect(photo).top>=rect(panel).bottom&&rect(photo).width===rect(hero).width&&rect(photo).left===rect(hero).left&&
          (!start||rect(photo).bottom<=rect(start).top)&&after.nextElementSibling?.textContent.trim())
      };
    }
    const flow = [label('写在最后'),label('全文完'),club,label('往期推荐'),...imgs.slice(clubIndex+1)];
    const fullWidth = img=>rect(img)?.width===innerWidth-40 && rect(img).left===20;
    report.layout = {
      order:flow.every((el,i)=>el && el.offsetHeight>0 && (!i || rect(el).top>=rect(flow[i-1]).bottom-1)),
      adjacent:Math.abs(rect(banner)?.bottom-rect(hero)?.top)<1,
      fullWidth:[banner,hero,...imgs.slice(clubIndex)].every(fullWidth),
      imageSources:!localImages || imgs.every((img,i)=>img.src===localImages[i]),
      cards:!club?.closest('a') && links.length>0 && imgs.length===clubIndex+report.links.length+2
        && (paired ? links.length===2*report.links.length && report.links.every(l=>l.paired&&l.hit&&l.native)
                   : links.every((a,i)=>a.contains(imgs[clubIndex+i+1])))
    };
  }
  return report;
}

async function verifyQR(page, index, output) {
  if (index<0) return false;
  const img=page.locator('img').nth(index);
  if (!await img.isVisible()) return false;
  const png=await img.screenshot({path:output, timeout:5000});
  const {data,info}=await require('sharp')(png).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const qr=require('jsqr')(new Uint8ClampedArray(data), info.width, info.height, {inversionAttempts:'dontInvert'});
  return qr?.data===clubTarget;
}

async function main() {
  const [directory,saved]=process.argv.slice(2);
  if (!directory) throw Error('Usage: node preview.cjs OUTPUT_DIR [READBACK_HTML]');
  const dir=path.resolve(directory);
  const {body_images:images,layout={}}=JSON.parse(fs.readFileSync(path.join(dir,'article.json'),'utf8').replace(/^\uFEFF/,''));
  const paired=layout.card_links===cards.mode;
  const v2=layout.version==='2.0', prefix=saved?'saved-preview':'preview';
  const file=name=>path.join(dir,name);
  const html=saved ? readback(fs.readFileSync(path.resolve(saved),'utf8')) : fs.readFileSync(file('preview.html'),'utf8');
  if (saved) fs.writeFileSync(file('saved-preview.html'),html);
  const clubIndex=images.findIndex(x=>x.placeholder==='__CLUB__');
  const count=images.filter(x=>/^__REC\d+__$/.test(x.placeholder)).length;
  const files=new Map(images.map(x=>[new URL(x.local_path,previewURL).href,file(x.local_path)]));
  if (!saved && [...files.values()].some(name=>!path.resolve(name).startsWith(dir+path.sep))) {
    throw Error('Preview image files must be inside the output directory');
  }
  const localImages=saved ? null : images.map(x=>new URL(x.local_path,previewURL).href);
  const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{})});
  const reports=[];
  try {
    const ctx=await browser.newContext({javaScriptEnabled:false,serviceWorkers:'block',deviceScaleFactor:2});
    // Serve only the requested document, its declared local images or WeChat-hosted readback images.
    await ctx.route('**/*',route=>{
      const req=route.request(), url=req.url();
      if (url===previewURL && req.resourceType()==='document') {
        return route.fulfill({contentType:'text/html; charset=utf-8',
          headers:{'Content-Security-Policy':policy,'Referrer-Policy':'no-referrer'},body:html});
      }
      if (req.resourceType()==='image') {
        if (!saved && files.has(url) && url.startsWith(previewURL)) return route.fulfill({path:files.get(url)});
        if (saved && /^https:\/\/[a-z\d.-]+\.qpic\.cn\//i.test(url)) return route.continue();
      }
      return route.abort();
    });
    for (const width of (v2 ? [360,390,430] : [390,430])) {
      const page=await ctx.newPage();
      const output=suffix=>file(`${prefix}-${width}${suffix}.png`);
      await page.setViewportSize({width,height:844});
      await page.goto(previewURL,{waitUntil:'load'});
      await page.evaluate(()=>document.fonts.ready);
      const r=await page.evaluate(inspect,{layout,clubIndex,localImages,paired});
      await page.screenshot({path:output(''),fullPage:true});
      await page.screenshot({path:output('-top')});
      if(layout.interview_photo&&r.opening?.photo){
        await page.locator('img').nth(2).evaluate(el=>el.scrollIntoView({block:'center'}));
        await page.screenshot({path:output('-interview')});
        await page.evaluate(()=>window.scrollTo(0,0));
      }
      if(r.highlights?.length){
        const at=await page.evaluate(()=>{
          const el=[...document.querySelectorAll('p')].find(p=>getComputedStyle(p).fontSize==='20px'&&getComputedStyle(p).color==='rgb(217, 61, 40)')||
            [...document.querySelectorAll('strong')].find(p=>!p.textContent.endsWith('　'));
          return el?.getBoundingClientRect().top;
        });
        if(Number.isFinite(at)){
          await page.evaluate(t=>window.scrollTo(0,Math.max(0,t-310)),at);
          await page.screenshot({path:output('-highlights')});
          await page.evaluate(()=>window.scrollTo(0,0));
        }
      }
      if (r.typography && await page.locator('h2').first().isVisible()) {
        await page.locator('h2').first().scrollIntoViewIfNeeded();
        await page.screenshot({path:output('-body')});
      }
      if (v2) {
        r.clubQR=await verifyQR(page,clubIndex,output('-club'));
        const roles=images.map(x=>x.placeholder);
        r.manifestOrder=clubIndex>=2 && roles[0]==='__HEADER__' && roles[1]==='__HERO__'
          && roles.at(-1)==='__ENDING__' && count===layout.recommendation_urls?.length
          && roles.slice(clubIndex+1,-1).every((value,i)=>value==='__REC'+(i+1)+'__');
      }
      const end=page.getByText('往期推荐',{exact:true}).last();
      if (await end.isVisible()) await end.scrollIntoViewIfNeeded();
      await page.screenshot({path:output('-ending')});
      if(paired && r.layout?.cards && r.images.every(x=>x.loaded)) {
        const clip=await page.evaluate(()=>{
          const top=document.links[0].querySelector('img').getBoundingClientRect().top+scrollY;
          const bottom=Array.from(document.links).at(-1).getBoundingClientRect().bottom+scrollY;
          const y=Math.max(0,Math.floor(top-56));
          return {x:0,y,width:innerWidth,height:Math.ceil(bottom-y+4)};
        });
        await page.screenshot({path:output('-cards'),clip,fullPage:true});
      }
      r.links.forEach((link,i)=>{
        const first=v2 && i===0;
        const expected=first ? layout.training_url : layout.recommendation_urls?.[i];
        link.check=checkLink(link.href,expected,saved,first);
        if(paired){
          link.textCheck=checkLink(link.textHref,expected,saved,first);
          link.imageCheck=link.check;
          if(link.textCheck!=='match')link.check=link.textCheck;
          if(link.text!==cards.textFor(i))link.check='wrong-label';
        }
      });
      r.manualReview=r.links.flatMap((link,i)=>[link.check,link.imageCheck,link.textCheck].includes('manual-review')?[i+1]:[]);
      for(const mark of r.highlights||[])if(!mark.ok)console.warn(r.width+'px 请核对金句字色、断行和位置',mark.quote);
      if(r.shortTails?.length)console.warn(r.width+'px 有 '+r.shortTails.length+' 处短尾行，见检查报告 shortTails，供人工复核。');
      if (r.manualReview.length) console.warn('微信改写了文章短链，请人工核对推荐卡序号',r.manualReview);
      r.ok=r.width===r.scrollWidth && r.images.length===images.length && r.images.every(x=>x.loaded)
        && r.links.length===count && r.links.every(x=>x.images===1 && ['match','wechat'].includes(x.check))
        && r.hasConclusion && r.hasEnd && (!r.opening||Object.values(r.opening).every(Boolean)) && (!r.typography || r.typography.ok)
        && (!v2 || (r.clubQR && r.manifestOrder && r.layout && Object.values(r.layout).every(Boolean)));
      reports.push(r);
      await page.close();
    }
  } finally { await browser.close(); }
  fs.writeFileSync(file(prefix+'-checks.json'),JSON.stringify(reports,null,2));
  for (const r of reports) {
    console.log(`${r.width}px  ${r.ok ? '通过' : '请检查'}  图片 ${r.images.length}  推荐 ${r.links.length}` +
      (v2 ? `  会员二维码 ${r.clubQR ? '通过' : '未通过'}` : ''));
  }
  console.log('完整检查报告', file(prefix+'-checks.json'));
  if (reports.some(r=>!r.ok)) process.exitCode=2;
}
module.exports={checkLink,inspect};
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
