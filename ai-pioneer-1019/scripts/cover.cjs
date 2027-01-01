'use strict';
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

function asset(name, mime) {
  const bytes = fs.readFileSync(path.join(__dirname, '../assets', name));
  return 'data:image/' + mime + ';base64,' + bytes.toString('base64');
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
      const bytes = await page.locator('article').screenshot({scale:'css'});
      const file = wide ? 'cover.jpg' : 'hero.jpg';
      let jpeg;
      for (let quality = 94; quality >= 70; quality -= 4) {
        jpeg = await sharp(bytes).jpeg({quality, chromaSubsampling:'4:4:4'}).toBuffer();
        if (jpeg.length < 1024 * 1024) break;
      }
      if (jpeg.length >= 1024 * 1024) throw Error(file + ' 超出 1 MB。');
      fs.writeFileSync(path.join(out, file), jpeg, {flag:'wx'});
    }
  } finally {
    if (viewport) await page.setViewportSize(viewport);
  }
}

module.exports = {renderCover};
