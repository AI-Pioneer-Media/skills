'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');

async function makeSquare(out, crop) {
  if (crop == null) return null;
  const image = sharp(path.join(out, 'cover.jpg'));
  const {width, height} = await image.metadata();
  // Match renderPortrait's wide layout. Use the full height to preserve headroom.
  if (crop === 'left') {
    crop = {x:Math.max(0, Math.round(width * .242 - height / 2)), y:0, size:height};
  }
  const {x, y, size} = crop;
  if (![x, y, size].every(Number.isSafeInteger) || x < 0 || y < 0 || size <= 0 ||
      x + size > width || y + size > height) {
    throw Error(`方形裁切须用 "left" 或原图 ${width}×${height} 内的整数像素 {x,y,size}，边长须大于零。`);
  }
  const jpeg = await image.extract({left:x, top:y, width:size, height:size})
    .jpeg({quality:94, chromaSubsampling:'4:4:4'}).toBuffer();
  await fs.writeFile(path.join(out, 'square-cover.jpg'), jpeg, {flag:'wx'});
  return {x, y, size, width, height};
}

function coverInfo(square) {
  if (square == null) return undefined;
  const {x, y, size, width, height} = square;
  // Center the largest 2.35:1 crop without rounding its edges to whole pixels.
  const dx = Math.max(0, (width - height * 2.35) / 2);
  const dy = Math.max(0, (height - width / 2.35) / 2);
  function frame(ratio, left, top, right, bottom) {
    return {
      ratio, x1:(left / width).toFixed(6), y1:(top / height).toFixed(6),
      x2:(right / width).toFixed(6), y2:(bottom / height).toFixed(6)
    };
  }
  return {crop_percent_list:[
    frame('2.35_1', dx, dy, width - dx, height - dy),
    frame('1_1', x, y, x + size, y + size)
  ]};
}

module.exports = {makeSquare, coverInfo};
