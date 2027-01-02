// Plain-text input. No WeChat credentials or API calls are required for rendering.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const sharp = require('sharp');
const {renderCover,renderPortrait} = require('./cover.cjs');
const {compileHighlights} = require('./highlights.cjs');
const {makeSquare} = require('./square.cjs');
const {opening,hasPanel,preparePhoto,draftOptions} = require('./opening.cjs');

const cards=require('./cards.cjs');
const assets = path.resolve(__dirname, '../assets');
const training = {
  title: 'AI PIONEER × 职坐标 · AI 培训专区',
  url: 'https://mp.weixin.qq.com/s?__biz=MzI5NDk3OTMxNw==&mid=2247496531&idx=1&sn=145e36b32b96872052171c44a799165a&scene=21#wechat_redirect'
};
const red='#D93D28', ink='#151515', MB=1024*1024;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lines = s => esc(s).replace(/\r?\n/g,'<br />');
const paragraph = (s, css='') => `<p style="margin:0;${esc(css)}">${lines(s)}</p>`;
const img = (src, alt) => `<img src="${src}" alt="${esc(alt)}" style="display:block;width:100%" />`;
const wrap = html => `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;padding:14px 20px;background:white}</style>${html}</html>`;
function required(v, label) {
  if(typeof v!=='string' || !v.trim()) throw Error('Missing '+label);
}
function paragraphs(v,label) {
  if(!Array.isArray(v)||!v.length) throw Error('Missing '+label);
  v.forEach(x=>required(x,label));
}
function articleKey(url) {
  const u=new URL(url), q=u.searchParams;
  if(u.origin!=='https://mp.weixin.qq.com'||u.username||u.password) throw Error('Expected a WeChat article URL');
  if(/^\/s\/[\w-]+$/.test(u.pathname)) return u.pathname;
  if(u.pathname==='/s' && ['__biz','mid','idx','sn'].every(k=>q.get(k)&&q.getAll(k).length===1))
    return [q.get('__biz'), q.get('mid'), q.get('idx')].join(':');
  throw Error('Incomplete WeChat article URL');
}
function validate(data){
  for(const k of ['title','digest']) required(data[k],k);
  if(data.headline!=null)required(data.headline,'headline');
  if(data.preview_only!==undefined && typeof data.preview_only!=='boolean')throw Error('preview_only must be boolean');
  const portrait=data.person?.portrait_path!==undefined;
  if(portrait)required(data.person.portrait_path,'person.portrait_path');
  if([!!data.cover,portrait,!!(data.hero_path||data.cover_path)].filter(Boolean).length!==1)
    throw Error('Choose one of cover, person.portrait_path, or prepared images');
  if(!data.cover&&!portrait)required(data.hero_path,'hero_path');
  if(data.speakers!==undefined)paragraphs(data.speakers,'speakers');
  if(data.source_credit!==undefined)required(data.source_credit,'source_credit');
  if(data.person){required(data.person.name,'person.name');required(data.person.role,'person.role');}
  paragraphs(data.intro,'intro'); paragraphs(data.conclusion,'conclusion');
  if(!Array.isArray(data.sections))throw Error('sections must be an array (use [] for short articles)');
  for(const s of data.sections){
    required(s.title,'section.title'); paragraphs(s.paragraphs,'section.paragraphs');
    if(s.note!==undefined)required(s.note,'section.note');
    if(s.aside){required(s.aside.title,'aside.title');paragraphs(s.aside.paragraphs,'aside.paragraphs');}
    if(s.figure)for(const key of ['path','alt','caption'])required(s.figure[key],'figure.'+key);
    if(s.turns!==undefined&&(!Array.isArray(s.turns)||!s.turns.every(t=>Array.isArray(t)&&typeof t[1]==='string')))throw Error('Check section.turns');
    if(s.quote){required(s.quote.text,'quote.text'); required(s.quote.attribution,'quote.attribution');}
  }
  const recs=data.recommendations;
  if(!Array.isArray(recs)||recs.length>3||(!data.preview_only&&recs.length<1))
    throw Error('Supply 1–3 published articles in addition to the built-in training card');
  const seen=new Set([articleKey(training.url)]);
  for(const r of recs){
    required(r.title,'recommendation.title');
    const key=articleKey(r.url);
    if(seen.has(key)) throw Error('Duplicate recommendation (training is already included)');
    seen.add(key);
    if(Boolean(r.cover_path)===Boolean(r.cover_url))throw Error('Provide either cover_path or cover_url per recommendation');
    if(r.cover_position&&!/^(?:(?:left|right|center|top|bottom|\d{1,3}%)(?: |$)){1,2}$/.test(r.cover_position))
      throw Error('Invalid cover_position');
    if(r.published_at&&(!/^\d{4}-\d{2}-\d{2}$/.test(r.published_at)||new Date(r.published_at).toISOString().slice(0,10)!==r.published_at))
      throw Error('Invalid publication date');
  }
  if(/__(?:HEADER|HERO|CLUB|INTERVIEW|BODY_IMAGE_\d+|REC\d+|ENDING)__/.test(JSON.stringify(data)))throw Error('Reserved image placeholder in input');
}

async function originalCover(r,base){
  if(r.cover_path)return fs.readFileSync(path.resolve(base,r.cover_path));
  const u=new URL(r.cover_url);
  if(u.origin!=='https://mmbiz.qpic.cn'||u.username||u.password||!/^\/(?:sz_)?mmbiz(?:_[a-z]+)?\//.test(u.pathname))
    throw Error('Use a local cover_path or the original HTTPS mmbiz.qpic.cn cover_url');
  const response=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!response.ok||!response.headers.get('content-type')?.startsWith('image/'))
    throw Error('WeChat cover unavailable. Supply the original as cover_path.');
  const chunks=[];let size=0;
  for await(const chunk of response.body){
    size+=chunk.length;
    if(size>12*MB)throw Error('Remote cover exceeds 12 MB');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function articleCard(page,r,base,out,index){
  const source=await originalCover(r,base);
  const {format}=await sharp(source).metadata();
  if(!['jpeg','png','webp'].includes(format)) throw Error('Use a JPEG, PNG or WebP cover');
  const sourceName=`source-cover-${index}.${format}`, stem='recommendation-'+index;
  fs.writeFileSync(path.join(out,sourceName),source);
  const date=r.published_at ? r.published_at.slice(5).replace('-',' 月 ')+' 日':'';
  const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;background:white;font-family:Arial,"PingFang SC","Microsoft YaHei",sans-serif}
    article{width:1050px;background:${red};color:white;border-radius:16px;overflow:hidden;line-height:1.5;overflow-wrap:anywhere}
    img{display:block;width:1050px;height:448px;object-fit:cover;object-position:${r.cover_position||'center'}}
    </style><article><img src="${sourceName}" alt="${esc(r.title)}"><div style="padding:22px 30px 28px">
    ${date?`<div style="font-size:26px;letter-spacing:3px;margin-bottom:10px">${date}</div>`:''}
    <div style="font-size:40px;font-weight:700">${esc(r.title)}</div>
    <div style="font-size:26px;margin-top:15px">点击阅读 ↗</div></div></article></html>`;
  const file=path.join(out,stem+'.html');fs.writeFileSync(file,html);
  await page.goto(pathToFileURL(file).href);await page.evaluate(()=>document.fonts.ready);
  if(!await page.locator('img').evaluate(i=>i.complete&&i.naturalWidth>0))throw Error('Recommendation cover failed to load');
  const bytes=await page.locator('article').screenshot();
  await sharp(bytes).jpeg({quality:94}).toFile(path.join(out,stem+'.jpg'));
}
async function preparedImages(data,base,out){
  const encode=async (input,filename,ratios)=>{
    const image=sharp(path.resolve(base,input));
    const m=await image.metadata(),{width,height}=m.autoOrient||m;
    if(!['png','jpeg','webp'].includes(m.format)||!ratios.some(r=>Math.abs(width/height-r)<.08))
      throw Error('Check aspect ratio for '+filename+' (3:2 hero and 2.34:1 share cover)');
    await image.rotate().jpeg({quality:94}).toFile(path.join(out,filename));
  };
  await encode(data.hero_path,'hero.jpg',data.cover_path?[1.5,2.34]:[2.34]);
  if(data.cover_path)await encode(data.cover_path,'cover.jpg',[2.34]);
  else fs.copyFileSync(path.join(out,'hero.jpg'),path.join(out,'cover.jpg'));
}

function renderArticle(data,recs,showHeadline,highlights){
  const prose=id=>highlights.render(id,lines);
  const fine='font-size:12px;line-height:1.7;letter-spacing:0;color:rgba(21,21,21,0.68);';
  const alt=data.hero_alt || data.cover?.lines.join('') || (data.person?[data.person.name,data.person.role].join(' · '):data.title);
  const parts=[
    `<section style="max-width:677px;margin:0 auto;background:#FFFFFF;color:${ink};font-family:Arial,'PingFang SC','Microsoft YaHei',sans-serif;overflow-wrap:anywhere;">`,
    `<section style="margin:0;line-height:0;">${img('__HEADER__','AI PIONEER')}${img('__HERO__',alt)}</section>`,
    `<section style="padding:0 16px;box-sizing:border-box;margin:28px 0 0;font-size:15px;line-height:1.75;letter-spacing:1.5px;text-wrap:pretty;">`
  ];
  if(showHeadline)parts.push(paragraph(data.headline,'font-family:SimSun,"Songti SC",serif;font-size:29px;font-weight:700;line-height:1.4;letter-spacing:0;margin-bottom:24px;'));
  parts.push(opening(data,prose('intro'),lines));
  if(data.source_credit)parts.push(paragraph(data.source_credit,fine+'margin-top:14px;'));
  const heading=`font-size:18px;font-weight:700;line-height:1.5;letter-spacing:0;color:${red};`;
  data.sections.forEach((s,i)=>{
    parts.push(`<section style="color:${red};letter-spacing:0"><h2 style="margin:32px 0 8px;font-size:28px;line-height:1.3">${String(i+1).padStart(2,'0')}</h2>`,
      `<h3 style="margin:0 0 16px;font-size:18px;line-height:1.5">${lines(s.title)}</h3></section>`,prose(i+1));
    if(s.note)parts.push(paragraph(s.note,fine+'margin-top:12px;'));
    if(s.aside)parts.push(paragraph(s.aside.title,'margin-top:24px;font-size:14px;font-weight:bold;color:'+red+';letter-spacing:0;'),
      ...s.aside.paragraphs.map(t=>paragraph(t,'margin:12px 0;')));
    if(s.figure)parts.push(img('__BODY_IMAGE_'+(i+1)+'__',s.figure.alt),paragraph(s.figure.caption,fine+'margin:6px 0;text-align:center;'));
    if(s.quote)parts.push(`<section style="margin:34px 0 4px;padding:0 9px;"><p style="margin:0 0 6px;font-family:Georgia,serif;font-size:48px;line-height:0.9;color:${red};">“</p>`,
      paragraph(s.quote.text,'font-family:SimSun,"Songti SC",serif;font-size:22px;font-weight:700;line-height:1.7;'),
      paragraph(s.quote.attribution,'font-size:12px;margin-top:12px;'),'</section>');
  });
  parts.push(paragraph('写在最后',heading+'margin:30px 0 12px;'),prose('conclusion'),'</section>',
    '<section style="margin:32px 0 22px;text-align:center"><p style="margin:0;color:rgba(21,21,21,.58);font-size:11px;letter-spacing:4px;line-height:1.8;">全文完</p></section>',
    `<section style="margin:0;line-height:0;">${img('__CLUB__','AI PIONEER CLUB · 加入AI先行者社群 · 长按查看会员名片')}</section>`,
    `<section style="margin:34px 0 16px;text-align:center;"><p style="margin:0;font-size:19px;line-height:1.6;font-weight:bold;letter-spacing:1px;color:${ink};">往期推荐</p></section>`);
  recs.forEach((r,i)=>parts.push(cards.card(r.url,img('__REC'+(i+1)+'__',r.title),i)));
  parts.push(`<section style="margin:26px 0 20px;line-height:0;">${img('__ENDING__','AI PIONEER · 与AI先行者同行。人物与思想，工具与实践。')}</section></section>`);
  return parts.join('');
}

async function build(data,base,out){
  validate(data);
  if(data.person&&!data.interview_photo)console.warn('人物稿未提供 interview_photo。如为访谈，请在导读卡下补本期真实配图和图注。');
  const highlights=compileHighlights(data);
  if(fs.existsSync(out)&&fs.readdirSync(out).length)throw Error('Use a fresh output directory');
  fs.mkdirSync(out,{recursive:true});
  const bodyImages=[];
  function add(file,placeholder,fixed=false){
    if(fixed)fs.copyFileSync(path.join(assets,file),path.join(out,file));
    bodyImages.push({local_path:file,placeholder});
  }
  add('banner.png','__HEADER__',true);
  add('hero.jpg','__HERO__');
  if(data.interview_photo)add(await preparePhoto(data.interview_photo,base,out),'__INTERVIEW__');
  for(const [i,{figure}] of data.sections.entries()){
    if(!figure)continue;
    const file='figure-'+(i+1)+'.jpg';
    const image=sharp(path.resolve(base,figure.path));
    if(!['jpeg','png','webp'].includes((await image.metadata()).format))throw Error('正文配图请使用 JPEG、PNG 或 WebP。');
    await image.rotate().flatten({background:'#fff'}).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile(path.join(out,file));
    add(file,'__BODY_IMAGE_'+(i+1)+'__');
  }
  add('ai-pioneer-club-C.png','__CLUB__',true);
  add('ai-training-card.png','__REC1__',true);
  const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{})});
  try{
    const page=await browser.newPage({viewport:{width:1050,height:1000},deviceScaleFactor:1});
    if(data.cover)await renderCover(page,data.cover,out);
    else if(data.person?.portrait_path)await renderPortrait(page,data.person,base,out);
    else await preparedImages(data,base,out);
    for(const [i,rec] of data.recommendations.entries()){
      const n=i+2;
      await articleCard(page,rec,base,out,n);
      add('recommendation-'+n+'.jpg','__REC'+n+'__');
    }
  }finally{await browser.close();}
  add('ending-card.jpg','__ENDING__',true);
  const recs=[training,...data.recommendations];
  const normalized=t=>String(t||'').normalize('NFKC').replace(/\s/g,'');
  const showHeadline=Boolean(data.headline)&&normalized(data.headline)!==normalized(data.cover?.lines.join('')||data.hero_alt);
  let content=renderArticle(data,recs,showHeadline,highlights);
  // Reserve space for the CDN attributes as well as the image src values.
  // Keep paragraphs and every word. Adjacent margins collapse in the browser.
  if(content.length>=20000){
    content=content.replace(/(?:<p style="margin:12px 0">(?:(?!<\/p>)[\s\S])*?<\/p>){2,}/g,run=>{
      let n=0;
      return run.replace(/<p style="margin:12px 0">/g,tag=>n++%2?'<p>':tag);
    });
  }
  let preview=content;
  for(const item of bodyImages)preview=preview.replaceAll(item.placeholder,item.local_path);
  const square=await makeSquare(out,data.square_crop??(data.person?'left':null));
  const manifest={
    title:data.title,author:'AI Pioneer',digest:data.digest,preview_only:Boolean(data.preview_only),
    content_html_path:'content.html',cover_path:'cover.jpg',...draftOptions(data,square),
    body_images:bodyImages,layout:{version:'2.0',highlights_panel:hasPanel(data),interview_photo:!!data.interview_photo,highlights:highlights.checks,section_count:data.sections.length,show_headline:showHeadline,
      card_links:cards.mode,training_url:training.url,recommendation_urls:recs.map(r=>r.url)}
  };
  const write=(file,value)=>fs.writeFileSync(path.join(out,file),typeof value==='string'?value:JSON.stringify(value,null,2));
  write('content.html',content);
  write('preview.html',wrap(preview));
  const limits={title:[...data.title].length<=32,digest:[...data.digest].length<=120,
    html:content.length<20000&&Buffer.byteLength(content)<MB,
    images:bodyImages.every(i=>fs.statSync(path.join(out,i.local_path)).size<MB),
    cover:fs.statSync(path.join(out,'cover.jpg')).size<=10*MB};
  if(content.length+(bodyImages.length+recs.length)*170>=20000)console.warn('正文接近微信长度上限，上传时请复核图片链接替换后的实际长度。');
  const dimensions=async file=>{const m=await sharp(path.join(out,file)).metadata();return [m.width,m.height];};
  write('build-check.json',{limits,square,interview_photo:!!data.interview_photo,recommendations:recs.length,hero_dimensions:await dimensions('hero.jpg'),cover_dimensions:await dimensions('cover.jpg')});
  if(!Object.values(limits).every(Boolean))throw Error('Check build-check.json before uploading. Content has not been truncated.');
  write('article.json',manifest);
  console.log(JSON.stringify({output:out,limits}));
}
if(require.main===module){
  const [file,dir]=process.argv.slice(2);
  if(!file||!dir)throw Error('Usage: node scripts/build.cjs INPUT.json OUTPUT_DIR');
  const data=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  build(data,path.dirname(path.resolve(file)),path.resolve(dir)).catch(e=>{console.error(e.message);process.exitCode=1;});
}
module.exports={build,wrap,esc,articleKey};
