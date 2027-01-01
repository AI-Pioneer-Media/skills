'use strict';

// A deliberately small, plain-text article format. No HTML or executable front matter.
const {realpathSync}=require('node:fs');
const path=require('node:path');
const {markdownHighlights}=require('./highlights.cjs');

function paragraphs(text) {
  return text.trim().split(/\n[ \t]*\n+/).map(s=>s.trim()).filter(Boolean);
}

function recommendation(block,base) {
  const rows=block.split('\n').map(s=>s.trim());
  const post=rows[0]?.match(/^\[(.+)\]\((https:\/\/mp\.weixin\.qq\.com\/[^)\s]+)\)$/);
  const image=rows[1]?.match(/^!\[[^\]]*\]\((.+)\)$/);
  if(rows.length!==2||!post||!image)throw Error('每篇推荐用两行填写 [标题](微信链接) 和 ![原封面](图片路径)，多篇之间空一行。');
  const value=image[1].trim();
  const result={title:post[1],url:post[2]};
  if(value.startsWith('https://')) return {...result,cover_url:value};
  // A pasted article can reference only verified images from its own folder.
  const safePath=/\.(?:png|jpe?g|webp)$/i.test(value)&&!/(^[/\\]|:|(?:^|[/\\])\.\.(?:[/\\]|$))/.test(value);
  if(!safePath)throw Error('请将推荐原封面放在稿件目录中，使用相对路径。');
  const relative=path.relative(realpathSync(base),realpathSync(path.resolve(base,value)));
  if(path.isAbsolute(relative)||relative.split(path.sep)[0]==='..')throw Error('原封面超出稿件目录。');
  return {...result,cover_path:value};
}

function parseMarkdown(text,base=process.cwd()) {
  const rows=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim().split('\n');
  const title=rows.shift()?.match(/^#[ \t]+(.+)$/)?.[1].trim();
  if(!title)throw Error('第一行请用 # 加空格写公众号标题。');
  while(rows.length && !rows[0].trim())rows.shift();
  const fields={};
  while(rows.length) {
    const m=rows[0].match(/^(摘要|栏目|封面)\s*[:：]\s*(.*)$/);
    if(!m)break;
    if(!m[2].trim() || fields[m[1]])throw Error('请检查空白或重复的字段「'+m[1]+'」。');
    fields[m[1]]=m[2].trim();
    rows.shift();
  }
  if(!fields.摘要||!fields.封面)throw Error('标题下连续填写摘要和封面，参考 assets/article.md。');
  const lines=fields.封面.split(/[|｜]/).map(s=>s.trim());
  if(lines.length>2||lines.some(s=>!s))throw Error('封面标题可用一到两行，用一个 ｜ 分行。');
  const data={preview_only:true,title,digest:fields.摘要,cover:{lines,label:fields.栏目||''},
    intro:[],sections:[],conclusion:[],recommendations:[]};
  const chunks=[{heading:'',body:[]}];
  for(const row of rows){
    const heading=row.match(/^##[ \t]+(.+)$/);
    if(heading&&heading[1].trim())chunks.push({heading:heading[1].trim(),body:[]});
    else if(/^\s*#{1,6}(?:\s|$)/.test(row))throw Error('正文标题请用 ## 加空格，一级标题只能出现一次。');
    else chunks.at(-1).body.push(row);
  }
  const take=chunk=>paragraphs(chunk.body.join('\n'));
  data.intro=take(chunks.shift());
  // A single, clearly labelled local photo can follow the introduction.
  const photo=data.intro.at(-1)?.match(/^!\[访谈配图[：:]\s*([^\]\n]+)\]\(([^)\n]+)\)$/);
  if(photo){
    data.intro.pop();
    const name=photo[2].trim(),caption=photo[1].trim();
    if(!caption||!/\.(?:jpe?g|webp|png)$/i.test(name)||/(^[/\\]|:|(?:^|[/\\])\.\.(?:[/\\]|$))/.test(name))
      throw Error('访谈图请使用本期目录的相对路径和图注。');
    data.interview_photo={path:name,alt:caption,caption};
  }
  if(!data.intro.length)throw Error('请在第一节之前填写导语。');
  if(chunks.at(-1)?.heading==='往期推荐'){
    const blocks=take(chunks.pop());
    if(!blocks.length)throw Error('请填写往期推荐，暂时没有时删掉该标题。');
    data.recommendations=blocks.map(block=>recommendation(block,base));
  }
  if(chunks.at(-1)?.heading!=='写在最后')throw Error('请用 ## 写在最后 标出结语，往期推荐放在结语之后。');
  data.conclusion=take(chunks.pop());
  if(!data.conclusion.length)throw Error('请在“写在最后”下面填写原稿结语。');
  data.sections=chunks.map(chunk=>{
    if(['写在最后','往期推荐','全文完'].includes(chunk.heading))throw Error('检查重复或位置错误的标题「'+chunk.heading+'」。');
    const items=take(chunk);
    if(!items.length)throw Error('章节「'+chunk.heading+'」缺少正文。');
    return {title:chunk.heading,paragraphs:items};
  });
  const body=[...data.intro,...data.sections.flatMap(s=>s.paragraphs),...data.conclusion];
  if(body.some(p=>/^全文完\s*$/m.test(p)))throw Error('请去掉手填的“全文完”，由模板自动添加。');
  if(body.some(p=>/\[[^\]\n]*\]\(|^\s*(?:~~~|```)|<(?:img|a|iframe|video|script)\b/im.test(p)))
    throw Error('正文含链接、配图或富文本，请按 references/build.md 保留这些内容后单独排版。');
  return markdownHighlights(data);
}
module.exports={parseMarkdown};
