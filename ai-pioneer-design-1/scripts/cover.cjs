'use strict';
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

function asset(name, mime) {
  const bytes = fs.readFileSync(path.join(__dirname, '../assets', name));
  return 'data:image/' + mime + ';base64,' + bytes.toString('base64');
}

async function coverJpeg(page, file) {
  const bytes = await page.locator('article').screenshot({scale:'css'});
  for (let quality = 94; quality >= 70; quality -= 4) {
    const jpeg = await sharp(bytes).jpeg({quality, chromaSubsampling:'4:4:4'}).toBuffer();
    if (jpeg.length < 1024 * 1024) return jpeg;
  }
  throw Error(file + ' 超出 1 MB。');
}

async function portraitSource(base, relative) {
  if (typeof relative !== 'string' || !/\.(png|webp)$/i.test(relative) ||
      /[:\0\r\n]/.test(relative) || path.win32.isAbsolute(relative) || path.isAbsolute(relative)) {
    throw Error('person.portrait_path 需要本期目录下透明 PNG 或 WebP 的相对路径。');
  }
  const root = fs.realpathSync(base);
  function inside(file) {
    const rel = path.relative(root, file);
    if (path.isAbsolute(rel) || rel === '..' || rel.startsWith('..' + path.sep)) {
      throw Error('person.portrait_path 不可指向本期目录外。');
    }
    return file;
  }
  const file = inside(fs.realpathSync(inside(path.resolve(root, relative))));
  if (!fs.statSync(file).isFile()) throw Error('person.portrait_path 必须指向图片文件。');
  const image = sharp(file);
  const meta = await image.metadata();
  if (!['png','webp'].includes(meta.format) || !meta.hasAlpha || meta.pages > 1) {
    throw Error('person.portrait_path 需要已去背景的静态透明 PNG 或 WebP。');
  }
  // Measure the subject, not the transparent padding around the cutout.
  const png = await image.rotate().resize(2560, 1536, {fit:'inside', withoutEnlargement:true}).png().toBuffer();
  const {data, info:{width,height}} = await sharp(png).extractChannel('alpha').raw().toBuffer({resolveWithObject:true});
  const right = Array(height).fill(0);
  let x0 = width, x1 = 0, top = height, bottom = 0, transparent = false;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[y * width + x] <= 24) { transparent = true; continue; }
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x + 1);
      top = Math.min(top, y);
      bottom = y + 1;
      right[y] = x + 1;
    }
  }
  if (!transparent || bottom <= top) throw Error('人像须保留可见主体和透明背景，请核对抠图。');
  return {src:'data:image/png;base64,' + png.toString('base64'), top, bottom, center:(x0+x1)/2, right};
}

async function renderPortrait(page, person, base, out) {
  const {name, role, portrait_path} = person || {};
  for (const [key, value] of Object.entries({name, role})) {
    if (typeof value !== 'string' || !value.trim() || /[\x00-\x1f\u2028\u2029]/.test(value)) {
      throw Error('person.' + key + ' 需要非空的单行文字。');
    }
  }
  const {src, ...shape} = await portraitSource(base, portrait_path);
  const viewport = page.viewportSize();
  try {
    await page.setViewportSize({width:1920, height:1280});
    await page.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
      *{box-sizing:border-box;margin:0}
      article{position:relative;overflow:hidden;width:1920px;height:1280px;background:#fff;color:#151515}
      img{position:absolute;width:auto;max-width:none}
      .star{position:absolute;right:60px;top:48px;width:104px;height:104px;background:#151515;opacity:.19;
        mask:url("${asset('logo-original.jpg','jpeg')}") center/contain no-repeat;mask-mode:luminance}
      .label{position:absolute;top:46.1%;left:49.7%;transform:translateY(-50%);display:flex;
        flex-direction:column;align-items:flex-start;white-space:nowrap;width:max-content;
        font-family:"Noto Serif SC","Noto Serif CJK SC","Source Han Serif SC","Songti SC",SimSun,serif}
      h1{font-weight:880;font-size:271px;line-height:1.23;margin-left:-10px;letter-spacing:7px}
      h2{font-weight:750;color:#D93D28;font-size:83px;line-height:1.4;margin-top:33px}
      .latin{display:none;font:700 65px/1.1 "Times New Roman",serif;letter-spacing:-1.2px;margin:0 0 16px 5px}
      .wide{height:820px}
      .wide .latin{display:block}
      .wide .label{left:50.5%;top:50%}
      .wide .star{width:98px;height:98px;top:34px;right:48px}
      .wide h1{font-size:236px;letter-spacing:17px}
      .wide h2{margin-top:24px;font-size:77px}
    </style><article><img alt=""><div class="star"></div><div class="label">
      <div class="latin">AI PIONEER</div><h1></h1><h2></h2></div></article></html>`);
    await page.evaluate(async ({src,name,role}) => {
      const img = document.querySelector('img');
      img.src = src;
      document.querySelector('h1').textContent = name.trim();
      document.querySelector('h2').textContent = role.trim();
      await img.decode();
      await document.fonts.ready;
    }, {src,name,role});
    const results = [];
    for (const wide of [false,true]) {
      await page.evaluate(({wide,shape}) => {
        const art = document.querySelector('article'), img = art.querySelector('img');
        art.classList.toggle('wide', wide);
        const height = art.offsetHeight;
        for (const [tag,key,min] of [['h1','name',100],['h2','role',55]]) {
          const node = art.querySelector(tag);
          node.removeAttribute('style');
          const limit = art.offsetWidth - 64 - node.getBoundingClientRect().left;
          if (node.offsetWidth > limit) node.style.letterSpacing = '0';
          let size = parseInt(getComputedStyle(node).fontSize, 10);
          if (node.offsetWidth > limit) {
            size = Math.max(min, Math.floor(size * limit / node.offsetWidth));
            node.style.fontSize = size + 'px';
            while (node.offsetWidth > limit && size > min) node.style.fontSize = --size + 'px';
          }
          if (node.offsetWidth > limit) throw Error('person.' + key + ' 过长，请精简文字或提供已排版的双图。');
        }
        const label = art.querySelector('.label').getBoundingClientRect();
        // Keep shoulders below the type, allowing them to extend under the byline.
        const center = art.offsetWidth * (wide ? .242 : .24);
        for (let ratio = wide ? .93 : .935; ratio >= .74; ratio -= .01) {
          const scale = height * ratio / (shape.bottom - shape.top);
          const left = center - shape.center * scale, top = height + 1 - shape.bottom * scale;
          const overlaps = shape.right.some((x,y) => x && top + y * scale <= label.bottom + 10 &&
            top + (y+1) * scale >= label.top - 10 && left + x * scale > label.left - 40);
          if (!overlaps) {
            img.style.height = img.naturalHeight * scale + 'px';
            img.style.left = left + 'px';
            img.style.top = top + 'px';
            return;
          }
        }
        throw Error('人像与文字过近，请改用居中的单人半身抠图或提供已排版的双图。');
      }, {wide,shape});
      const file = wide ? 'cover.jpg' : 'hero.jpg';
      results.push([file, await coverJpeg(page, file)]);
    }
    for (const [file, bytes] of results) fs.writeFileSync(path.join(out, file), bytes, {flag:'wx'});
  } finally {
    if (viewport) await page.setViewportSize(viewport);
  }
}

async function renderCover(page, cover, out) {
  const { lines, label = '' } = cover || {};
  const singleLine = s => typeof s === 'string' && !/[\r\n\u2028\u2029]/.test(s);
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > 2 ||
      !lines.every(s => singleLine(s) && s.trim()) || !singleLine(label)) {
    throw Error('cover.lines 需要 1–2 行非空标题，cover.label 可选。请用数组元素分行。');
  }

  const viewport = page.viewportSize();
  try {
    await page.setViewportSize({width: 1920, height: 1280});
    await page.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
      body{margin:0;color:white;font-family:"Noto Sans SC","Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif}
      article{box-sizing:border-box;width:1920px;height:1280px;position:relative;overflow:hidden;
        background:#D93D28 url("${asset('paper.png', 'png')}") 54% center/cover no-repeat;
        padding:178px 0 0 106px;display:flex;flex-direction:column;align-items:flex-start}
      article:after{content:"";position:absolute;top:52px;right:50px;width:92px;height:92px;
        background:#151515;opacity:.15;mask:url("${asset('logo-original.jpg', 'jpeg')}") center/contain no-repeat;mask-mode:luminance}
      small,h1{margin:0;white-space:nowrap}
      small{font-size:60px;letter-spacing:4px;line-height:1.3;font-weight:550}
      h1{font-size:168px;line-height:1.18;font-weight:900;letter-spacing:-.042em}
      small:not(:empty)+h1{margin-top:51px}
      .wide{height:820px;background-position:center;padding-top:0;justify-content:center}
      .wide h1{font-size:150px}
      .wide small{font-size:46px}
      .wide small+h1{margin-top:35px}
    </style><article><small></small><h1></h1></article></html>`);
    for (const wide of [false, true]) {
      await page.evaluate(async ({lines,label,wide}) => {
        const art = document.querySelector('article');
        art.classList.toggle('wide', wide);
        const caption = art.querySelector('small'), title = art.querySelector('h1');
        caption.textContent = wide ? ['AI PIONEER',label].filter(Boolean).join(' / ') : label;
        title.replaceChildren(...lines.map(line => {
          const row = document.createElement('div');
          row.textContent = line.trim();
          return row;
        }));
        title.style.fontSize = '';
        await document.fonts.ready;
        // Leave the runner and the top edge of the steps clear in both crops.
        const safeWidth = wide ? 940 : 1110;
        if (caption.offsetWidth > safeWidth) throw Error('请缩短 cover.label 栏目名。');
        const size = parseFloat(getComputedStyle(title).fontSize);
        if (title.offsetWidth > safeWidth) {
          title.style.fontSize = Math.floor(size * safeWidth / title.offsetWidth) + 'px';
        }
        if (title.offsetWidth > safeWidth || parseFloat(getComputedStyle(title).fontSize) < 106 ||
            title.getBoundingClientRect().bottom > art.getBoundingClientRect().bottom) {
          throw Error('封面标题过长，请精简 cover.lines 或拆成两行。');
        }
      }, {lines, label: label.trim(), wide});
      const file = wide ? 'cover.jpg' : 'hero.jpg';
      const jpeg = await coverJpeg(page, file);
      fs.writeFileSync(path.join(out, file), jpeg, {flag:'wx'});
    }
  } finally {
    if (viewport) await page.setViewportSize(viewport);
  }
}

module.exports = {renderCover, renderPortrait};
