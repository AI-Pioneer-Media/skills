'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const {makeSquare, coverInfo} = require('./square.cjs');

async function fixture(t, width = 240, height = 100) {
  const out = await fs.mkdtemp(path.join(os.tmpdir(), 'pioneer-square-'));
  t.after(() => fs.rm(out, {recursive:true, force:true}));
  const source = path.join(out, 'cover.jpg');
  const preview = path.join(out, 'square-cover.jpg');
  const block = (width, height, background) => ({create:{width, height, channels:3, background}});
  await sharp(block(width, height, 'white'))
    .composite([{input:block(40, 40, 'red'), left:width - 40, top:height - 40}])
    .jpeg().toFile(source);
  return {out, source, preview};
}

test('人物模板按横图人像中心取整，预览保留全高和原封面', async t => {
  const {out, source, preview} = await fixture(t, 1920, 820);
  const original = await fs.readFile(source);
  const square = await makeSquare(out, 'left');
  assert.deepEqual(square, {x:55, y:0, size:820, width:1920, height:820});
  assert.deepEqual(coverInfo(square), {crop_percent_list:[
    {ratio:'2.35_1', x1:'0.000000', y1:'0.001816', x2:'1.000000', y2:'0.998184'},
    {ratio:'1_1', x1:'0.028646', y1:'0.000000', x2:'0.455729', y2:'1.000000'}
  ]});
  const {width, height, format} = await sharp(preview).metadata();
  assert.deepEqual([width, height, format], [820, 820, 'jpeg']);
  assert.deepEqual(await fs.readFile(source), original);
  await assert.rejects(makeSquare(out, 'left'), {code:'EEXIST'});
});

test('手选右下角，坐标可以到达原图末端，预览与选区相符', async t => {
  const {out, preview} = await fixture(t);
  const result = await makeSquare(out, {x:200, y:60, size:40});
  assert.deepEqual(coverInfo(result), {crop_percent_list:[
    {ratio:'2.35_1', x1:'0.010417', y1:'0.000000', x2:'0.989583', y2:'1.000000'},
    {ratio:'1_1', x1:'0.833333', y1:'0.600000', x2:'1.000000', y2:'1.000000'}
  ]});
  const {data, info} = await sharp(preview).raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width, info.height], [40, 40]);
  const [r, g, b] = data.subarray((20 * info.width + 20) * info.channels);
  assert.ok(r > 240 && g < 15 && b < 15);
});

test('原图恰为 2.35:1 时保留整个横图', () => {
  const square = {x:0, y:0, size:100, width:235, height:100};
  assert.deepEqual(coverInfo(square).crop_percent_list[0], {
    ratio:'2.35_1', x1:'0.000000', y1:'0.000000', x2:'1.000000', y2:'1.000000'
  });
});

test('未指定选区时跳过裁切并省略 cover_info', async t => {
  const {out} = await fixture(t);
  assert.equal(await makeSquare(out), null);
  assert.equal(await makeSquare(out, null), null);
  assert.equal(coverInfo(null), undefined);
  assert.equal(coverInfo(), undefined);
  assert.deepEqual(await fs.readdir(out), ['cover.jpg']);
});

test('拒绝错误模式、缺失参数、非整数、空选区和越界选区，不写预览', async t => {
  const {out} = await fixture(t);
  for (const crop of ['center', {}, {x:'0',y:0,size:1}, {x:-1,y:0,size:2},
    {x:0,y:-1,size:2}, {x:0,y:0.2,size:1}, {x:0,y:0,size:0}, {x:0,y:0,size:-2},
    {x:0,y:0,size:1.5}, {x:201,y:60,size:40}, {x:200,y:61,size:40}]) {
    await assert.rejects(makeSquare(out, crop), /方形裁切/);
  }
  assert.deepEqual(await fs.readdir(out), ['cover.jpg']);
});
