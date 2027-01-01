'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {parseMarkdown}=require('./markdown.cjs');
const {compileHighlights}=require('./highlights.cjs');
const {hasPanel,opening,draftOptions}=require('./opening.cjs');
const {esc}=require('./build.cjs');

const main=body=>parseMarkdown('# 标题\n摘要：摘要\n封面：样稿\n\n'+body+'\n\n## 写在最后\n\n谢谢。');
const render=d=>opening(d,compileHighlights(d).render('intro',esc),esc);

test('兼容普通导语，旧标签移到灰底卡片外且不重复',()=>{
  const regular=main('导语。');
  assert.equal(hasPanel(regular),false);
  assert.doesNotMatch(render(regular),/HIGHLIGHTS/);
  const marked=main('HIGHLIGHTS\n\n有**原句**。');
  assert.equal(render(marked).split('HIGHLIGHTS').length,2);
  assert.match(render(marked),/HIGHLIGHTS<\/p><section[^>]*background:#F5F5F5;border-radius:9px.*<strong[^>]*>原句/);
  assert.throws(()=>render(main('HIGHLIGHTS')),/导读正文/);
});
test('访谈照片和图注在导读框之后，保留署名且转义特殊字符',()=>{
  const d=main('我们谈 AI。\n\n![访谈配图：甲 & 乙](images/talk.jpg)');
  assert.equal(d.interview_photo.path,'images/talk.jpg');
  assert.match(render(d),/我们谈 AI。<\/p><\/section><section[^>]*><img src="__INTERVIEW__".*甲 &amp; 乙/);
  assert.throws(()=>main('导语\n\n![访谈配图：甲](../outside.png)'),/相对路径/);
});
test('朱红行内强调只用于导读，正文仍有两级金句',()=>{
  const d=main('这是原话。');d.person={name:'受访者'};
  d.highlights=[{type:'accent',section:'intro',quote:'原话'}];
  assert.match(render(d),/<strong style="color:#D93D28;display:inline-block">原话<\/strong>/);
  d.highlights[0].section='conclusion';
  assert.throws(()=>render(d),/原文/);
});
test('旧稿来源链接不进草稿，原创意向不等同实际声明',()=>{
  const opts=draftOptions({content_source_url:'https://example.org/article'});
  assert.equal(opts.content_source_url,'');
  assert.equal(opts.request_original,true);
  assert.equal(draftOptions({request_original:false}).request_original,false);
  assert.throws(()=>draftOptions({request_original:'false'}),/布尔/);
  assert(!('copyright_type' in opts));
  assert(!JSON.stringify(opts).includes('cover_info'));
});
