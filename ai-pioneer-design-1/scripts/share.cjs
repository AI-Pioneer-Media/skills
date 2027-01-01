'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const sharp = require('sharp');
const {wrap, esc, articleKey} = require('./build.cjs');

// Accept only the builder's escaped text, inline typography, image slots and article links.
function checkMarkup(content, images, links) {
  let image = 0, link = 0;
  for (const tag of content.match(/<[^<>]*>|[<>]/g) || []) {
    const bare = tag.replace(/ style="(?:[-\w .:#;,%']|&quot;|rgba\([\d., ]+\))*"(?= \/>$|>$)/, '');
    if (/^<(?:\/?(?:section|p|h2|h3|strong)|br \/|\/a)>$/.test(bare)) continue;
    const slot = bare.match(/^<img src="(\w+)" alt="[^"<>]*" \/>$/);
    if (slot && slot[1] === images[image]?.placeholder) { image++; continue; }
    if (link < links.length && bare === `<a href="${esc(links[link])}">`) { link++; continue; }
    throw Error('分享页只支持构建器生成的正文、图片与推荐链接');
  }
  if (image !== images.length || link !== links.length) throw Error('正文与清单不一致');
}

async function exportShare(dir) {
  if (!path.isAbsolute(dir)) throw Error('请传入构建目录的绝对路径');
  const file = name => path.join(dir, name);
  const report = 'preview-checks.json';
  const checked = fs.lstatSync(file(report)).mtimeMs;
  function read(name, encoding) {
    const stat = fs.lstatSync(file(name));
    if (!stat.isFile() || stat.mtimeMs > checked) throw Error('请检查本地文件并重新预览：' + name);
    return fs.readFileSync(file(name), encoding);
  }
  const json = name => JSON.parse(read(name, 'utf8'));
  const {body_images: images, layout, title} = json('article.json');
  const links = layout.recommendation_urls;
  const {limits, recommendations} = json('build-check.json');
  const checks = json(report);
  const passed = width => {
    const r = checks.find(item => item.width === width);
    return r?.ok === true && r.clubQR === true && r.images.length === images.length &&
      r.links.length === links.length && r.links.every((l,i) => l.check === 'match' && l.href === new URL(links[i]).href);
  };
  if (!['title','digest','html','images','cover'].every(k => limits[k] === true) ||
      !links.length || recommendations !== links.length || links[0] !== layout.training_url ||
      checks.length !== 3 || ![360,390,430].every(passed))
    throw Error('请先通过构建和 360、390、430px 三种宽度的本地预览检查');
  links.forEach(articleKey);
  const content = read('content.html', 'utf8');
  checkMarkup(content, images, links);
  const preview = read('preview.html', 'utf8');
  let expected = content;
  for (const {local_path: name, placeholder} of images) {
    if (!/^[\w-]+\.(?:png|jpe?g|webp)$/.test(name) || !/^__\w+__$/.test(placeholder))
      throw Error('图片必须是构建目录内的本地文件');
    expected = expected.replaceAll(placeholder, name);
  }
  if (preview !== wrap(expected)) throw Error('本地预览与构建结果不一致，请重新构建');
  const embedded = new Map();
  for (const name of new Set(images.map(i => i.local_path))) {
    const bytes = read(name);
    const {format} = await sharp(bytes).metadata();
    if (!['jpeg','png','webp'].includes(format)) throw Error('图片格式错误：' + name);
    embedded.set(name, `data:image/${format};base64,${bytes.toString('base64')}`);
  }
  const policy = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
  const output = file('share.html'), tmp = file('.share-' + randomUUID() + '.tmp');
  const head = `<meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer"><title>${esc(title)}</title>`;
  const html = preview.replace('<meta name="viewport"', () => head + '<meta name="viewport"')
    .replace(/<img src="([^"]+)"/g, (_,name) => {
      if (!embedded.has(name)) throw Error('预览含未声明的图片');
      return `<img src="${embedded.get(name)}"`;
    });
  fs.writeFileSync(tmp, html, {flag:'wx'});
  try { fs.renameSync(tmp, output); } finally { fs.rmSync(tmp, {force:true}); }
  return output;
}

if (require.main === module) {
  if (!process.argv[2]) throw Error('Usage: node scripts/share.cjs OUTPUT_DIR');
  exportShare(path.resolve(process.argv[2])).then(console.log).catch(e => { console.error(e.message); process.exitCode = 1; });
}
module.exports = {exportShare};
