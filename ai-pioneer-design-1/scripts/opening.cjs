'use strict';

const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');

function hasPanel(data){
  return !!(data.interview_photo||data.person||data.intro[0]==='HIGHLIGHTS'||data.highlights_panel);
}

// Keep the label and attribution outside the panel. Only the original text is inside.
function opening(data,prose,escape){
  if(!hasPanel(data))return prose;
  if(!prose)throw Error('HIGHLIGHTS 下方需要导读正文。');
  const heading='<p style="margin:0 0 16px;font:bold 16px Arial;color:#D93D28;letter-spacing:1px">HIGHLIGHTS</p>';
  const card='<section style="margin:0 -8px;padding:6px 18px;background:#F5F5F5;border-radius:9px">'+prose+'</section>';
  const photo=data.interview_photo;
  if(!photo)return heading+card;
  return heading+card+
    '<section style="margin:20px -16px 0"><img src="__INTERVIEW__" alt="'+escape(photo.alt)+'" style="display:block;width:100%" /></section>'+
    '<p style="margin:7px 0;text-align:center;font-size:12px;line-height:1.6;letter-spacing:0;color:rgba(21,21,21,.68)">'+escape(photo.caption)+'</p>';
}

// Preserve a ready-to-use local still byte for byte whenever possible.
async function preparePhoto(photo,base,out){
  for(const key of ['path','caption','alt'])if(typeof photo?.[key]!=='string'||!photo[key].trim())
    throw Error('interview_photo 需要 path、alt 和 caption。');
  const root=fs.realpathSync(base), file=fs.realpathSync(path.resolve(root,photo.path)),rel=path.relative(root,file);
  if(path.isAbsolute(photo.path)||path.isAbsolute(rel)||rel.split(path.sep)[0]==='..'||!fs.statSync(file).isFile())
    throw Error('访谈配图需放在本期稿件目录中，使用相对路径。');
  const image=sharp(file),m=await image.metadata();
  if(!['png','jpeg','webp'].includes(m.format)||m.pages>1)throw Error('使用单帧 JPEG、PNG 或 WebP 访谈配图。');
  const limit=1024*1024;
  if(m.format!=='webp'&&(!m.orientation||m.orientation===1)&&fs.statSync(file).size<limit){
    const name=m.format==='png'?'interview.png':'interview.jpg';
    fs.copyFileSync(file,path.join(out,name),fs.constants.COPYFILE_EXCL);
    return name;
  }
  for(const quality of [93,86,78]){
    const bytes=await image.clone().rotate().flatten({background:'#fff'}).resize({width:1920,withoutEnlargement:true}).jpeg({quality}).toBuffer();
    if(bytes.length<limit){
      fs.writeFileSync(path.join(out,'interview.jpg'),bytes,{flag:'wx'});
      return 'interview.jpg';
    }
  }
  throw Error('访谈配图超过 1 MB，请使用较小的原图。');
}

function draftOptions(data,square){
  const {coverInfo}=require('./square.cjs');
  if(data.request_original!==undefined&&typeof data.request_original!=='boolean')throw Error('request_original 必须为布尔值。');
  return {content_source_url:'',request_original:data.request_original!==false,cover_info:coverInfo(square)};
}

module.exports={opening,hasPanel,preparePhoto,draftOptions};
