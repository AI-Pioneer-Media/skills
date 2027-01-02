'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {card,mode,unwrap}=require('./cards.cjs');
const {checkLink}=require('./preview.cjs');
const {articleKey}=require('./build.cjs');
const first='https://mp.weixin.qq.com/s?__biz=ABC==&mid=123&idx=1&sn=abc&scene=21#wechat_redirect';
const next='https://mp.weixin.qq.com/s/abc-123';
const urls=[first,next];
const layout={training_url:first,card_links:mode,recommendation_urls:urls};
const imgs=urls.map((_,i)=>({placeholder:'__REC'+(i+1)+'__'}));
const tags=imgs.map(im=>'<img src="'+im.placeholder+'" alt="poster" />');
const pairs=urls.map((url,i)=>card(url,tags[i],i));
const html=pairs.join('');
test('training and previous article each have exactly two matching actions',()=>{
  assert.equal(unwrap(html,layout,imgs,false),tags.join(''));
  assert.equal((html.match(/<a href=/g)||[]).length,4);
  assert.ok(html.includes('培训详情')&&html.includes('阅读全文'));
  const inline=html.replace('__REC1__','data:image/jpeg;base64,dGVzdA==').replace('__REC2__','data:image/png;base64,YWJj');
  assert.ok(!unwrap(inline,layout,imgs,true).includes('<a '));
});
test('export refuses damaged or swapped pairs and any extra links',()=>{
  const rejected=[pairs[1]+pairs[0],html.replace('tab="innerlink"',''),html.replace('linktype="image"','linktype="text"'),
    html.replace('阅读全文 ↗',''),html.replace('data-linktype="1"','data-linktype="2"'),html.replace('__REC1__','__REC2__'),
    html.replace('mid=123','mid=124'),html.replace('<span','<span onclick="x()"'),html.replace('js_jump_icon',''),
    html+'<a href="/">foreign</a>',html.replace('abc-123','abc-124'),html.replace(/<a [^>]*linktype="text"[^>]*>[^<]+<\/a>/,'')];
  for(const s of rejected)assert.throws(()=>unwrap(s,layout,imgs,false));
  assert.throws(()=>unwrap(html,{},imgs,false));
});
test('readback compares four article fields and never auto-accepts unresolved conversions',()=>{
  assert.equal(checkLink(first.replace('&scene=21','&scene=27'),first,true,true),'match');
  for(const k of ['__biz','mid','idx','sn']){
    const changed=new URL(first);changed.searchParams.set(k,'other');
    assert.equal(checkLink(changed.href,first,true,true),'mismatch');
    changed.searchParams.append(k,'duplicate');
    assert.throws(()=>articleKey(changed.href));
    assert.equal(checkLink(changed.href,first,true,true),'mismatch');
  }
  assert.equal(checkLink(next,next,true,false),'match');
  assert.equal(checkLink(first,next,true,false),'manual-review');
  assert.equal(checkLink(next.replace('.com/','.com.invalid/'),next,true,false),'invalid');
  assert.equal(checkLink('javascript:void(0)',first,true,false),'invalid');
});
