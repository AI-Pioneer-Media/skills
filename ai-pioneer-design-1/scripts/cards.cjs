'use strict';
// Only the uploader can supply imgurl with a real WeChat CDN address.
// Never use an offline data URL as the destination of an image link.
const mode = 'image-and-text-v1';
const escapeAttr = s => s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const textFor = i => i===0 ? '查看培训详情 ↗' : '阅读全文 ↗';
function card(url, image, i) {
  const href=escapeAttr(url);
  const imageLink='<a href="'+href+'" linktype="image" tab="innerlink" data-itemshowtype="0" target="_blank" data-linktype="1" style="display:block;line-height:0"><span class="js_jump_icon h5_image_link">'+image+'</span></a>';
  const textLink='<a href="'+href+'" class="normal_text_link mp_article_text_link" target="_blank" linktype="text" data-linktype="2" style="display:block;text-align:right;color:#576b95;font-size:14px;line-height:40px;margin-bottom:10px;text-decoration:none">'+textFor(i)+'</a>';
  return imageLink+textLink;
}

// Verify whole pairs before applying the strict share/copy markup allowlists.
// No other spans, classes, links or attributes are allowed by this exception.
function unwrap(body, layout, images, inline) {
  if (layout.card_links!==mode) throw Error('请用新版排版技能重新生成推荐卡。');
  const urls=layout.recommendation_urls;
  const slots=images.map((im,index)=>({im,index})).filter(x=>/^__REC\d+__$/.test(x.im.placeholder));
  if(!urls?.length||slots.length!==urls.length||urls[0]!==layout.training_url)throw Error('推荐卡与清单不一致');
  const tags=Array.from(body.matchAll(/<img\b[^>]*>/gi),m=>m[0]);
  let cursor=0,clean='';
  for(const [i,url] of urls.entries()){
    const {im,index}=slots[i],tag=tags[index];
    if(!tag||im.placeholder!=='__REC'+(i+1)+'__'||(!inline&&!tag.startsWith('<img src="'+im.placeholder+'"')))throw Error('推荐图顺序错误');
    const pair=card(url,tag,i),pos=body.indexOf(pair,cursor);
    if(pos===-1)throw Error('第 '+(i+1)+' 张推荐卡的图片、链接或文字入口不匹配');
    clean+=body.slice(cursor,pos)+tag;
    cursor=pos+pair.length;
  }
  clean+=body.slice(cursor);
  if (/<\/?a\b/i.test(clean))throw Error('存在未声明的链接');
  return clean;
}
module.exports={card,mode,unwrap,textFor};
