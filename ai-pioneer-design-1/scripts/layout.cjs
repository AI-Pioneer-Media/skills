'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {build}=require('./build.cjs');
const {parseMarkdown}=require('./markdown.cjs');

async function layout(data,base,out) {
  await build(data,base,out);
  execFileSync(process.execPath,[path.join(__dirname,'preview.cjs'),out],{stdio:'inherit'});
  const share=await require('./share.cjs').exportShare(out);
  const copy=await require('./copy.cjs').exportCopy(out);
  console.log('可复制图文',copy);
  console.log('单文件审稿',share);
  console.log('手机长图',path.join(out,'preview-390.png'));
  if(data.preview_only)console.log('本次仅供预览，草稿上传已禁用。');
}

async function main(args) {
  if(!args.length||args.length>2)throw Error('用法 npm run layout -- 稿件.md [输出目录]，也支持 input.json。');
  const file=path.resolve(args[0]), base=path.dirname(file);
  const ext=path.extname(file).toLowerCase();
  if(!['.md','.json'].includes(ext))throw Error('输入须为 .md 或 .json 文件。');
  const text=fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'');
  const markdown=ext==='.md';
  const data=markdown?parseMarkdown(text,base):JSON.parse(text);
  const out=path.resolve(args[1]||path.join(base,'render-'+Date.now()));
  if(markdown&&!data.recommendations.length)console.log('未指定往期文章，预览仅保留固定培训卡。');
  await layout(data,base,out);
  if(markdown){
    // Keep the editable JSON in the work folder, with portable local cover paths.
    const names=fs.readdirSync(out);
    const recommendations=data.recommendations.map(({title,url},i)=>{
      const cover_path=names.find(n=>n.startsWith('source-cover-'+(i+2)+'.'));
      if(!cover_path)throw Error('缺少往期原封面文件。');
      return {title,url,cover_path};
    });
    if(data.interview_photo){
      const photo=names.find(n=>/^interview\.(jpg|png)$/.test(n));
      if(!photo)throw Error('缺少访谈配图。');
      data.interview_photo.path=photo;
    }
    fs.writeFileSync(path.join(out,'input.json'),JSON.stringify({...data,recommendations},null,2)+'\n',{flag:'wx'});
    console.log('可编辑稿件',path.join(out,'input.json'));
  }
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={layout};
