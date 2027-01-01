'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {parseMarkdown}=require('./markdown.cjs');
const {compileHighlights}=require('./highlights.cjs');
const {esc}=require('./build.cjs');
const {renderPortrait}=require('./cover.cjs');
const lines=s=>esc(s).replace(/\n/g,'<br />');
const article=(ps,marks)=>({intro:['开场'],sections:[{title:'实验',paragraphs:ps}],conclusion:['结语'],highlights:marks});
const mark=(quote,extras={})=>({section:1,quote,type:'inline',...extras});
const display=(quote,extras)=>mark(quote,{type:'display',...extras});
const md=s=>parseMarkdown('# 实验\n摘要：一次实验\n封面：实验\n\n开场\n\n## 记录\n\n'+s+'\n\n## 写在最后\n\n结束。');
const render=data=>compileHighlights(data).render(1,lines);
const plain=html=>html.replace(/<[^>]+>/g,'');

test('旧稿不需要标记，原文按纯文本转义',()=>{
  const data=article(['5 < 7 & 9 > 3']);
  assert.deepEqual(compileHighlights(data).checks,[]);
  assert.match(render(data),/5 &lt; 7 &amp; 9 &gt; 3/);
});
test('Markdown 保留原句顺序并精确定位重复的短语',()=>{
  const data=md('🚀先试，**先试**。\n\n> 第一次很慢，\n> 第二次就快了。');
  const html=render(data);
  assert.match(html,/🚀先试，<strong>先试<\/strong>。/);
  assert.match(html,/20px SimSun[^>]*>第一次很慢，<br \/>第二次就快了。/);
  assert.equal(plain(html),'🚀先试，先试。第一次很慢，第二次就快了。');
  assert.equal(data.preview_only,true);
});
test('不接受缺失标记、嵌套和正文脚本',()=>{
  for(const text of ['**半截','**上\n下**','> **嵌套**','> 一\n> 二\n> 三','<script>1</script>'])
    assert.throws(()=>md(text));
});
test('独立金句从原段抽出时，前后文和标点只出现一次',()=>{
  const s='这次我下了决心。先做，再改。第二天就开工了。';
  const html=render(article([s],[display('先做，再改。',{breakAfter:'先做，'}),mark('第二天')]));
  assert.equal(plain(html),s);
  assert.match(html,/先做，<br \/>再改。/);
  assert.match(html,/<strong>第二天<\/strong>/);
});
test('相邻完整短段可合排，禁止跨发言者和重叠选句',()=>{
  const ps=['先看数据。','再做判断。'];
  const h=display(ps.join(''),{breakAfter:ps[0]});
  assert.equal(plain(render(article(ps,[h]))),ps.join(''));
  assert.throws(()=>render(article(ps,[h,mark(ps[1])])),/重叠/);
  const data=article(['好。','记者　然后呢？'],[display('好。记者　然后呢？',{breakAfter:'好。'})]);
  data.speakers=['记者'];
  assert.throws(()=>render(data),/跨说话人/);
});
test('标记必须与原文完全匹配，歧义时指定段号及位置',()=>{
  const ps=['好好','好'];
  assert.throws(()=>render(article(ps,[mark('好')])),/多处/);
  assert.match(render(article(ps,[mark('好',{paragraph:1,offset:1})])),/>好<strong>好<\/strong>/);
  assert.throws(()=>render(article(ps,[mark('好。')])),/没有匹配/);
  assert.throws(()=>render(article(ps,[display('好好',{breakAfter:'错'})])),/breakAfter/);
});
test('说话人不单独悬挂，核对时间及署名',()=>{
  const data=article(['嘉宾　我先试。'],[display('我先试。',{speaker:'嘉宾',start:'01:01'})]);
  data.sections[0].turns=[['01:01','嘉宾','我先试。']];
  const html=render(data);
  assert.equal((html.match(/<p /g)||[]).length,1);
  assert.equal(plain(html),'嘉宾　我先试。');
  data.highlights[0].speaker='主持人';
  assert.throws(()=>render(data),/说话人/);
});
test('导语和结语可单独标记，强调顺序按文中位置',()=>{
  const data=article(['记录'],[mark('结语',{section:'conclusion'}),mark('开场',{section:'intro'})]);
  assert.deepEqual(compileHighlights(data).checks.map(h=>h.quote),['开场','结语']);
});
test('人像封面需要真实职务与本期目录内的透明素材',async()=>{
  const p={name:'测试',role:'研究员',portrait_path:'../assets/paper.png'};
  await assert.rejects(renderPortrait(null,{...p,role:''},__dirname),/person.role/);
  await assert.rejects(renderPortrait(null,p,__dirname),/目录外|相对路径/);
});
