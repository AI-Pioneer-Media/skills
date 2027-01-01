'use strict';
const path = require('node:path');
const {layout}=require('./layout.cjs');
const example=require('../assets/example.json');
const base=path.resolve(__dirname,'../assets');
const args=process.argv.slice(2);
const dir=args.find(x=>x!=='--offline');
const out=path.resolve(dir||path.join('outputs','demo-'+Date.now()));
if(args.includes('--offline')){
  console.log('离线示范只展示固定培训卡，正式稿请另配真实往期文章和原封面。');
  example.recommendations=[];
}
layout({...example,preview_only:true},base,out).catch(error=>{console.error(error.message);process.exitCode=1;});
