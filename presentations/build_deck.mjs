// Builds xBD_Project_Presentation.pptx from the same data and imagery as website/.
//   cd presentations && npm install && npm run build
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pptxgen from 'pptxgenjs';
import sharp from 'sharp';
import JSZip from 'jszip';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(HERE, '../website');
const TILES = path.join(SITE, 'public/research/tiles');
const ASSETS = path.join(HERE, 'assets');
const OUT = path.join(HERE, 'xBD_Project_Presentation.pptx');
const json = async (f) => JSON.parse(await readFile(path.join(SITE, 'data', f), 'utf8'));
const [evaluation, dataset, gallery, history, knn] = await Promise.all(['evaluation.json', 'dataset.json', 'gallery.json', 'history.json', 'knn.json'].map(json));
const R = evaluation.models;

// ---------- identity (shared with website/app/globals.css) ----------
const THEME = {
  name: 'xBD Damage Intelligence',
  colors: { dk1: '101B2B', lt1: 'F5F7F5', dk2: '1B2A3A', lt2: 'D9CDB8', accent1: '4B9B91', accent2: 'D98B61', accent3: '9BAE9F', accent4: 'D9CDB8', accent5: '2F6F68', accent6: '4A5768', hlink: '2F6F68', folHlink: '4A5768' },
};
const C = THEME.colors;
const HEAD = 'Manrope';
const BODY = 'Inter';
const CLASS = [['No damage', '12A594'], ['Minor', 'DBAA22'], ['Major', 'D35F22'], ['Destroyed', '982D63']];
const MODELS = [['segformer', 'SegFormer', '00897B'], ['unet', 'U-Net', '4664B5'], ['deeplabv3plus', 'DeepLabV3+', 'C4701F'], ['maskrcnn', 'Mask R-CNN', '94508F']];
const EVENT = { 'santa-rosa-wildfire': 'Santa Rosa wildfire', 'palu-tsunami': 'Palu tsunami', 'hurricane-matthew': 'Hurricane Matthew', 'hurricane-harvey': 'Hurricane Harvey', 'hurricane-florence': 'Hurricane Florence', 'midwest-flooding': 'Midwest flooding' };
const f4 = (v) => v.toFixed(4);
const int = (v) => v.toLocaleString('en-US');

// ---------- images ----------
await mkdir(ASSETS, { recursive: true });
const made = new Map();
async function once(name, make) {
  if (!made.has(name)) {
    const file = path.join(ASSETS, name);
    await writeFile(file, await make());
    made.set(name, file);
  }
  return made.get(name);
}
const tile = (id, layer) => path.join(TILES, `${id}_${layer}.${layer === 'pre' || layer === 'post' ? 'webp' : 'png'}`);
const photo = (id, phase, size = 900) => once(`${id}_${phase}_${size}.jpg`, () => sharp(tile(id, phase)).resize(size, size).jpeg({ quality: 86 }).toBuffer());
/** Post-disaster tile with a mask (ground truth or a model prediction) blended over it. */
const overlay = (id, layer, size = 700, alpha = 0.72) => once(`${id}_${layer}_ov${size}.jpg`, async () => {
  const mask = await sharp(tile(id, layer)).resize(size, size, { kernel: 'nearest' }).ensureAlpha().raw().toBuffer();
  for (let i = 3; i < mask.length; i += 4) mask[i] = Math.round(mask[i] * alpha);
  return sharp(tile(id, 'post')).resize(size, size).composite([{ input: mask, raw: { width: size, height: size, channels: 4 } }]).jpeg({ quality: 88 }).toBuffer();
});
/** Centre crop of an overlay, for frames that are wider than they are tall. */
const cropped = async (file, ratio) => once(`${path.basename(file, '.jpg')}_wide.jpg`, async () => {
  const { width } = await sharp(file).metadata();
  const height = Math.round(width / ratio);
  return sharp(file).extract({ left: 0, top: Math.round((width - height) / 2), width, height }).jpeg({ quality: 88 }).toBuffer();
});
/** Full-bleed 16:9 background: satellite tile under a navy gradient. */
const backdrop = (name, id, stops) => once(`${name}.jpg`, async () => {
  const w = 1920, h = 1080;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="0">${stops.map(([o, a]) => `<stop offset="${o}" stop-color="#101B2B" stop-opacity="${a}"/>`).join('')}</linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/></svg>`;
  return sharp(tile(id, 'post')).resize(w, h, { fit: 'cover' }).composite([{ input: Buffer.from(svg) }]).jpeg({ quality: 85 }).toBuffer();
});

// ---------- deck frame ----------
const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.theme = { headFontFace: HEAD, bodyFontFace: BODY };
pres.title = 'AI-Based Disaster Damage Assessment & Building Segmentation';
pres.author = 'Ebraam Saber';
const S = pres.SchemeColor;

function frameMaster(title, dark) {
  const ink = dark ? S.background1 : S.text1;
  pres.defineSlideMaster({
    title,
    background: { color: dark ? C.dk1 : C.lt1 },
    objects: [
      { placeholder: { options: { name: 'eyebrow', type: 'body', x: 0.7, y: 0.42, w: 10, h: 0.3, fontSize: 11, bold: true, charSpacing: 3, color: dark ? S.accent3 : S.accent5, margin: 0, valign: 'bottom' }, text: '' } },
      { placeholder: { options: { name: 'title', type: 'title', x: 0.7, y: 0.76, w: 11.9, h: 0.72, fontSize: 30, bold: true, color: ink, margin: 0, valign: 'middle', align: 'left' }, text: '' } },
      { text: { text: 'xBD / Damage Intelligence', options: { x: 0.7, y: 7.02, w: 4, h: 0.25, fontSize: 9, color: dark ? S.accent3 : S.accent6, margin: 0 } } },
    ],
    slideNumber: { x: 12.0, y: 7.02, w: 0.65, h: 0.25, fontSize: 9, color: dark ? S.accent3 : S.accent6, align: 'right', margin: 0 },
  });
}
frameMaster('LIGHT', false);
frameMaster('DARK', true);
pres.defineSlideMaster({ title: 'COVER', background: { color: C.dk1 }, objects: [] });

function slide(master, eyebrow, title, notes) {
  const s = pres.addSlide({ masterName: master });
  s.addText(eyebrow.toUpperCase(), { placeholder: 'eyebrow' });
  s.addText(title, { placeholder: 'title' });
  if (notes) s.addNotes(notes);
  return s;
}
const text = (s, value, o) => s.addText(value, { isTextBox: true, margin: 0, valign: 'top', color: S.text1, fontSize: 14, ...o });
const box = (s, x, y, w, h, fill, extra = {}) => s.addShape(pres.ShapeType.roundRect, { x, y, w, h, fill: { color: fill }, line: { type: 'none' }, rectRadius: 0.1, ...extra });
/** Picture with the viewfinder-corner motif used on the website. */
function framed(s, file, x, y, w, alt, h = w) {
  s.addImage({ path: file, x, y, w, h, altText: alt });
  const L = Math.min(0.24, w * 0.14), g = 0.07;
  for (const [cx, cy, dx, dy] of [[x - g, y - g, 1, 1], [x + w + g, y + h + g, -1, -1]]) {
    s.addShape(pres.ShapeType.line, { x: dx > 0 ? cx : cx - L, y: cy, w: L, h: 0, line: { color: S.accent1, width: 2 } });
    s.addShape(pres.ShapeType.line, { x: cx, y: dy > 0 ? cy : cy - L, w: 0, h: L, line: { color: S.accent1, width: 2 } });
  }
}
function legend(s, x, y, color = S.text1, unclassified = false) {
  const items = unclassified ? [...CLASS, ['Un-classified', 'AAB4BA']] : CLASS;
  items.forEach(([name, hex], i) => {
    const px = x + i * 1.45;
    s.addShape(pres.ShapeType.roundRect, { x: px, y: y + 0.045, w: 0.16, h: 0.16, fill: { color: hex }, line: { type: 'none' }, rectRadius: 0.03 });
    text(s, name, { x: px + 0.24, y, w: 1.2, h: 0.26, fontSize: 11, color });
  });
}
function stat(s, x, y, w, value, label, color, labelColor) {
  text(s, value, { x, y, w, h: 0.65, fontSize: 34, bold: true, fontFace: HEAD, color });
  text(s, label, { x, y: y + 0.66, w, h: 0.5, fontSize: 12, color: labelColor });
}
function table(s, rows, o) {
  const body = rows.map((row, i) => row.map((v) => ({ text: String(v), options: i === 0 ? { bold: true, color: S.background1, fill: { color: S.text2 } } : { fill: { color: 'FFFFFF' } } })));
  s.addTable(body, { fontSize: 13, color: S.text1, border: { type: 'solid', color: 'DDE3E1', pt: 0.75 }, margin: [0.07, 0.12, 0.07, 0.12], valign: 'middle', ...o });
}

const HERO = 'santa-rosa-wildfire_00000084';

// 1 — cover
{
  const s = pres.addSlide({ masterName: 'COVER' });
  s.addImage({ path: await backdrop('cover', HERO, [[0, 0.97], [0.48, 0.85], [1, 0.12]]), x: 0, y: 0, w: 13.333, h: 7.5, altText: 'Santa Rosa neighbourhood after the wildfire, seen from satellite' });
  text(s, 'COMPUTER VISION  ·  IMAGE SEGMENTATION  ·  DISASTER INTELLIGENCE', { x: 0.8, y: 0.85, w: 9, h: 0.3, fontSize: 11, bold: true, charSpacing: 3, color: S.background2 });
  text(s, [{ text: 'Seeing Beyond the Disaster.', options: { breakLine: true, color: S.background1 } }, { text: 'Understanding the Damage.', options: { color: S.background2 } }], { x: 0.8, y: 1.85, w: 11.5, h: 2.0, fontSize: 46, bold: true, fontFace: HEAD, lineSpacingMultiple: 0.95 });
  text(s, 'AI-Based Disaster Damage Assessment & Building Segmentation', { x: 0.8, y: 4.65, w: 8, h: 0.4, fontSize: 18, color: S.background1 });
  text(s, 'Ebraam Saber', { x: 0.8, y: 6.35, w: 4, h: 0.35, fontSize: 15, bold: true, color: S.accent2 });
  text(s, 'Imagery: xBD dataset, Santa Rosa wildfire', { x: 8.3, y: 6.95, w: 4.4, h: 0.25, fontSize: 9, color: S.background1, align: 'right' });
  s.addNotes('Project title. The background is a real post-disaster tile from the xBD dataset.');
}

// 2 — introduction
{
  const s = slide('LIGHT', 'Introduction', 'From a rooftop seen in orbit to a damage map');
  text(s, 'This project studies how far compact deep-learning models can go in finding buildings and grading their damage from a single post-disaster satellite tile.', { x: 0.7, y: 1.95, w: 4.6, h: 1.5, fontSize: 18, lineSpacingMultiple: 1.15 });
  [['4', 'deep-learning models compared'], ['1', 'RGB-only baseline'], [String(evaluation.valTiles), 'validation tiles scored']].forEach(([v, l], i) => stat(s, 0.7 + i * 1.65, 4.5, 1.5, v, l, S.accent5, S.accent6));
  framed(s, await photo(HERO, 'pre'), 5.9, 2.0, 3.25, 'Neighbourhood before the wildfire');
  framed(s, await photo(HERO, 'post'), 9.38, 2.0, 3.25, 'The same neighbourhood after the wildfire');
  text(s, 'Before', { x: 5.9, y: 5.4, w: 3.25, h: 0.3, fontSize: 12, color: S.accent6 });
  text(s, 'After', { x: 9.38, y: 5.4, w: 3.25, h: 0.3, fontSize: 12, color: S.accent6 });
}

// 3 — problem
{
  const s = slide('DARK', 'Problem statement', 'Responders need to know where the damage is');
  [['What must be known', 'Which buildings are damaged, how badly, and where, to direct search, shelter and repair.'],
   ['Why it is hard by hand', 'Field surveys are slow and can be unsafe. Areas are large, roads may be cut, and imagery must be read one building at a time.'],
   ['What can help', 'Satellites see large areas without anyone entering them. Segmentation can turn a tile into a map of places to check first.']].forEach(([h, b], i) => {
    const y = 1.95 + i * 1.6;
    box(s, 0.7, y, 6.4, 1.4, C.dk2);
    text(s, `0${i + 1}`, { x: 0.95, y: y + 0.22, w: 0.6, h: 0.3, fontSize: 14, bold: true, color: S.accent2 });
    text(s, h, { x: 1.65, y: y + 0.2, w: 5.2, h: 0.35, fontSize: 17, bold: true, fontFace: HEAD, color: S.background1 });
    text(s, b, { x: 1.65, y: y + 0.6, w: 5.2, h: 0.72, fontSize: 12.5, color: S.accent3 });
  });
  framed(s, await photo('palu-tsunami_00000118', 'post'), 7.9, 1.95, 4.6, 'Palu after the tsunami and landslide');
  text(s, 'Palu tsunami, Indonesia, after the event', { x: 7.9, y: 6.68, w: 4.6, h: 0.25, fontSize: 10, color: S.accent3 });
}

// 4 — objectives
{
  const s = slide('LIGHT', 'Project objectives', 'Four things the project set out to do');
  [['Prepare', 'Turn xBD building polygons into five-class pixel masks and verify them against the official targets.'],
   ['Segment', 'Locate buildings and grade each as no damage, minor, major or destroyed.'],
   ['Compare', 'Train U-Net, DeepLabV3+, SegFormer and Mask R-CNN and score them on the same split.'],
   ['Report honestly', 'Show per-class behaviour and failure cases, not only the headline score.']].forEach(([h, b], i) => {
    const x = 0.7 + i * 3.03;
    box(s, x, 2.15, 2.78, 3.9, 'FFFFFF');
    text(s, `0${i + 1}`, { x: x + 0.3, y: 2.45, w: 1.5, h: 0.6, fontSize: 30, bold: true, fontFace: HEAD, color: S.accent2 });
    text(s, h, { x: x + 0.3, y: 3.55, w: 2.3, h: 0.4, fontSize: 18, bold: true, fontFace: HEAD });
    text(s, b, { x: x + 0.3, y: 4.1, w: 2.25, h: 1.7, fontSize: 13, color: S.accent6, lineSpacingMultiple: 1.15 });
  });
}

// 5 — dataset
{
  const s = slide('LIGHT', 'Dataset', 'xBD / xView2: paired imagery with graded buildings', 'Full-release figures are from Gupta et al., 2019. Subset figures are computed by notebook 01.');
  box(s, 0.7, 1.9, 5.85, 2.2, 'FFFFFF');
  text(s, 'FULL xBD RELEASE  ·  GUPTA ET AL., 2019', { x: 1.0, y: 2.15, w: 5.3, h: 0.3, fontSize: 10, bold: true, charSpacing: 2, color: S.accent6 });
  [['6', 'disaster types'], ['850,736', 'building annotations'], ['45,361', 'km² of imagery']].forEach(([v, l], i) => stat(s, 1.0 + [0, 1.35, 3.55][i], 2.65, [1.2, 2.1, 1.8][i], v, l, S.text1, S.accent6));
  box(s, 6.78, 1.9, 5.85, 2.2, C.dk1);
  text(s, 'USED HERE  ·  xBD TRAIN SET', { x: 7.08, y: 2.15, w: 5.3, h: 0.3, fontSize: 10, bold: true, charSpacing: 2, color: S.accent3 });
  [[int(dataset.n_image_pairs), 'image pairs'], [String(dataset.n_disasters), 'disaster events'], [int(dataset.buildings_total), 'building polygons']].forEach(([v, l], i) => stat(s, 7.08 + [0, 1.75, 3.15][i], 2.65, [1.6, 1.3, 2.3][i], v, l, S.background2, S.background1));
  const events = [...dataset.events].sort((a, b) => b.pairs - a.pairs);
  s.addChart(pres.charts.BAR, [{ name: 'Image pairs', labels: events.map((e) => e.id.replace(/-/g, ' ')), values: events.map((e) => e.pairs) }], {
    x: 0.7, y: 4.35, w: 11.93, h: 2.55, barDir: 'col', chartColors: [C.accent5], showValue: true, dataLabelFontSize: 10, dataLabelColor: C.dk1, dataLabelFontFace: '+mn-lt', dataLabelPosition: 'outEnd',
    catAxisLabelFontSize: 9, catAxisLabelFontFace: '+mn-lt', catAxisLabelColor: C.accent6, valAxisHidden: true, valGridLine: { style: 'none' }, showLegend: false, showTitle: true, title: 'Image pairs per event', titleFontSize: 12, titleColor: C.dk1, titleFontFace: '+mn-lt',
  });
}

// 6 — exploration
{
  const s = slide('DARK', 'Dataset exploration', 'Real tiles: before, after and annotated');
  const ids = [HERO, 'palu-tsunami_00000182', 'hurricane-matthew_00000089'];
  for (const [i, id] of ids.entries()) {
    const x = 0.7 + i * 4.07;
    framed(s, await photo(id, 'pre', 700), x, 1.85, 1.82, `Before: ${EVENT[id.slice(0, -9)]}`);
    framed(s, await photo(id, 'post', 700), x + 1.97, 1.85, 1.82, `After: ${EVENT[id.slice(0, -9)]}`);
    framed(s, await cropped(await overlay(id, 'gt'), 3.79 / 2.55), x, 3.86, 3.79, `Annotated: ${EVENT[id.slice(0, -9)]}`, 2.55);
    text(s, EVENT[id.slice(0, -9)], { x, y: 6.5, w: 3.79, h: 0.3, fontSize: 12, bold: true, color: S.background1 });
  }
  legend(s, 4.6, 6.98, S.background1, true);
}

// 7 — methodology
{
  const s = slide('DARK', 'Methodology', 'One tile in, one damage map out');
  const id = 'palu-tsunami_00000118';
  const best = gallery.items[0].id;
  const steps = [
    [await photo(id, 'pre', 700), 'Pre-disaster tile', 'Reference only. The models do not receive it.'],
    [await photo(id, 'post', 700), 'Post-disaster tile', 'Model input: 512 × 512, scaled to 0–1.'],
    [await overlay(id, 'gt'), 'Segment and grade', 'One forward pass labels every pixel. Target shown.'],
    [await overlay(best, 'segformer'), 'Prediction', 'A five-class map. Actual SegFormer output.'],
  ];
  steps.forEach(([file, h, b], i) => {
    const x = 0.7 + i * 3.1;
    framed(s, file, x, 2.0, 2.6, h);
    text(s, `0${i + 1}`, { x, y: 4.8, w: 1, h: 0.3, fontSize: 14, bold: true, color: S.accent2 });
    text(s, h, { x, y: 5.15, w: 2.6, h: 0.35, fontSize: 16, bold: true, fontFace: HEAD, color: S.background1 });
    text(s, b, { x, y: 5.55, w: 2.6, h: 0.7, fontSize: 12, color: S.accent3 });
    if (i < 3) s.addShape(pres.ShapeType.rightArrow, { x: x + 2.72, y: 3.15, w: 0.28, h: 0.28, fill: { color: S.accent1 }, line: { type: 'none' } });
  });
  text(s, 'Results are then scored against the annotations on the validation split.', { x: 0.7, y: 6.55, w: 8, h: 0.3, fontSize: 12, color: S.background2 });
}

// 8 — preprocessing
{
  const s = slide('LIGHT', 'Data preprocessing', 'From JSON polygons to training masks');
  [['Rasterise', 'WKT building polygons become 0 background, 1–4 damage grade, 255 un-classified (ignored in loss and metrics).'],
   ['Resize', 'Images bilinear and masks nearest-neighbour, 1024 → 512 pixels.'],
   ['Split', `${int(dataset.train)} training and ${int(dataset.val)} validation tiles: 15% of each disaster, seed 42.`],
   ['Augment and balance', 'Flips and 90° rotations; inverse square-root class weights with cross-entropy plus Dice loss (semantic models).']].forEach(([h, b], i) => {
    const y = 1.8 + i * 0.7;
    text(s, `0${i + 1}`, { x: 0.7, y, w: 0.6, h: 0.35, fontSize: 15, bold: true, color: S.accent2 });
    text(s, h, { x: 1.4, y, w: 2.6, h: 0.35, fontSize: 15, bold: true, fontFace: HEAD });
    text(s, b, { x: 4.1, y, w: 8.5, h: 0.6, fontSize: 13, color: S.accent6 });
  });
  const fig = path.join(SITE, 'public/research/figures/mask-validation.png');
  const { width, height } = await sharp(fig).metadata();
  const h = 2.25, w = (width / height) * h;
  s.addImage({ path: fig, x: 0.7, y: 4.65, w, h, altText: 'Post-disaster tile, official target and the mask built by this project' });
  text(s, '99.99% pixel agreement with the official target on the sample tile checked.', { x: 1.0 + w, y: 5.4, w: 11.6 - w, h: 0.6, fontSize: 14, bold: true, color: S.accent5 });
}

// 9 — segmentation task
{
  const s = slide('LIGHT', 'Building segmentation', 'Every pixel gets one of five labels');
  const id = 'santa-rosa-wildfire_00000084';
  framed(s, await photo(id, 'post'), 0.7, 1.9, 3.3, 'Post-disaster tile');
  framed(s, await overlay(id, 'gt'), 4.25, 1.9, 3.3, 'The same tile with its annotation');
  legend(s, 0.7, 5.45, S.text1);
  text(s, 'Background is the fifth class. The network finds buildings and grades them at the same time.', { x: 0.7, y: 5.95, w: 6.85, h: 0.6, fontSize: 13, color: S.accent6 });
  box(s, 8.0, 1.9, 4.63, 4.75, C.dk1);
  text(s, 'Heavily imbalanced', { x: 8.35, y: 2.15, w: 4, h: 0.4, fontSize: 18, bold: true, fontFace: HEAD, color: S.background1 });
  stat(s, 8.35, 2.75, 3.9, `${dataset.pixel_pct_per_class.background.toFixed(2)}%`, 'of all pixels are background', S.background2, S.accent3);
  CLASS.forEach(([name, hex], i) => {
    const y = 4.25 + i * 0.52;
    const v = dataset.pixel_pct_per_class[['no-damage', 'minor', 'major', 'destroyed'][i]];
    s.addShape(pres.ShapeType.roundRect, { x: 8.35, y: y + 0.08, w: 0.18, h: 0.18, fill: { color: hex }, line: { type: 'none' }, rectRadius: 0.03 });
    text(s, name, { x: 8.65, y, w: 2, h: 0.35, fontSize: 14, color: S.background1 });
    text(s, `${v.toFixed(2)}%`, { x: 10.8, y, w: 1.45, h: 0.35, fontSize: 14, bold: true, color: S.background1, align: 'right' });
  });
}

// 10 — models
{
  const s = slide('LIGHT', 'Models overview', 'Four networks and one deliberately simple baseline');
  table(s, [
    ['Model', 'Type', 'Backbone', 'Parameters', 'Idea'],
    ['U-Net', 'Semantic', 'ResNet-34', `${(R.unet.params / 1e6).toFixed(1)} M`, 'Encoder–decoder with skip connections that keep outlines sharp'],
    ['DeepLabV3+', 'Semantic', 'ResNet-34', `${(R.deeplabv3plus.params / 1e6).toFixed(1)} M`, 'Dilated convolutions gather context at several scales'],
    ['SegFormer', 'Semantic', 'MiT-B0', `${(R.segformer.params / 1e6).toFixed(1)} M`, 'Lightweight transformer encoder that relates distant areas'],
    ['Mask R-CNN', 'Instance', 'ResNet-50 FPN v2', `${(R.maskrcnn.params / 1e6).toFixed(1)} M`, 'Detects each building, one mask each; merged for scoring'],
    ['KNN (baseline)', 'Per pixel', 'None', '–', `k = ${knn.k} on the three RGB values only`],
  ], { x: 0.7, y: 1.95, w: 11.93, colW: [2.0, 1.25, 2.0, 1.35, 5.33], rowH: 0.62 });
  text(s, 'Semantic segmentation labels pixels. Instance segmentation also separates one building from the next.', { x: 0.7, y: 6.2, w: 11.9, h: 0.35, fontSize: 13, color: S.accent6 });
}

// 11 — setup
{
  const s = slide('LIGHT', 'Experimental setup', 'What was actually run', 'Epoch budgets are unequal, which limits how the models can be compared.');
  table(s, [
    ['Setting', 'U-Net', 'DeepLabV3+', 'SegFormer', 'Mask R-CNN'],
    ['Epochs', 8, 3, 3, 1],
    ['Batch size', 8, 4, 2, 2],
    ['Optimiser', 'AdamW', 'AdamW', 'AdamW', 'SGD'],
    ['Learning rate', '3e-4', '3e-4', '3e-4', '5e-3'],
    ['Loss', 'Weighted CE + Dice', 'Weighted CE + Dice', 'Weighted CE + Dice', 'Detection + mask losses'],
    ['Pretrained weights', 'ImageNet', 'ImageNet', 'ImageNet', 'COCO'],
  ], { x: 0.7, y: 1.95, w: 11.93, colW: [2.45, 2.37, 2.37, 2.37, 2.37], rowH: 0.52 });
  text(s, 'PyTorch · NVIDIA GeForce RTX 4060 Laptop GPU · 512 × 512 input · cosine learning-rate schedule for the semantic models', { x: 0.7, y: 6.0, w: 11.9, h: 0.35, fontSize: 13, color: S.accent6 });
}

// 12 — metrics
{
  const s = slide('LIGHT', 'Evaluation metrics', 'Why the mean over damage classes is the headline');
  [['IoU', 'Overlap ÷ union of predicted and true pixels of a class.'],
   ['F1', 'Harmonic mean of precision and recall for a class.'],
   ['mIoU, mF1', 'Average over the four damage classes. Background is excluded.'],
   ['Precision, recall', 'How often a predicted grade is right; how much of a grade is found.']].forEach(([h, b], i) => {
    const y = 1.95 + i * 1.12;
    text(s, h, { x: 0.7, y, w: 2.6, h: 0.4, fontSize: 18, bold: true, fontFace: HEAD, color: S.accent5 });
    text(s, b, { x: 3.4, y: y + 0.04, w: 3.7, h: 0.8, fontSize: 14, color: S.text1 });
  });
  box(s, 7.7, 1.95, 4.93, 4.5, C.dk1);
  text(s, 'The accuracy trap', { x: 8.1, y: 2.3, w: 4.2, h: 0.4, fontSize: 18, bold: true, fontFace: HEAD, color: S.background1 });
  stat(s, 8.1, 3.0, 4.2, `${(evaluation.allBackgroundPixelAccuracy * 100).toFixed(2)}%`, 'pixel accuracy from predicting background everywhere', S.accent2, S.accent3);
  text(s, `That beats three of the four trained models. U-Net reaches ${(R.unet.pixelAccuracy * 100).toFixed(2)}%.`, { x: 8.1, y: 4.75, w: 4.1, h: 1.1, fontSize: 15, color: S.background1, lineSpacingMultiple: 1.15 });
}

// 13 — comparison
{
  const s = slide('LIGHT', 'Model comparison', 'SegFormer leads these runs on damage mIoU', `IoU and F1 as in outputs/metrics/*_metrics.csv; a re-run of the checkpoints reproduces the means exactly. KNN baseline: mIoU ${f4(knn.mIoU)} on sampled pixels, not comparable.`);
  const axis = { catAxisLabelFontFace: '+mn-lt', valAxisLabelFontFace: '+mn-lt', catAxisLabelFontSize: 11, valAxisLabelFontSize: 10, catAxisLabelColor: C.dk1, valAxisLabelColor: C.accent6, valGridLine: { color: 'E1E7E5', size: 0.75 }, catGridLine: { style: 'none' }, showLegend: true, legendPos: 'b', legendFontSize: 11, legendFontFace: '+mn-lt', showTitle: true, titleFontSize: 13, titleColor: C.dk1, titleFontFace: '+mn-lt' };
  s.addChart(pres.charts.BAR, [['Mean IoU', 'mIoU'], ['Mean F1', 'mF1']].map(([name, k]) => ({ name, labels: MODELS.map((m) => m[1]), values: MODELS.map((m) => R[m[0]][k]) })), {
    x: 0.6, y: 1.75, w: 5.9, h: 4.6, barDir: 'col', chartColors: [C.accent5, C.accent2], showValue: true, dataLabelFormatCode: '0.000', dataLabelFontSize: 9, dataLabelFontFace: '+mn-lt', dataLabelColor: C.dk1, dataLabelPosition: 'outEnd', valAxisMinVal: 0, valAxisMaxVal: 0.5, title: 'Mean over the four damage classes', ...axis,
  });
  s.addChart(pres.charts.BAR, MODELS.map(([id, name]) => ({ name, labels: CLASS.map((c) => c[0]), values: R[id].classes.slice(1).map((c) => c.iou) })), {
    x: 6.75, y: 1.75, w: 6.0, h: 4.6, barDir: 'col', chartColors: MODELS.map((m) => m[2]), valAxisMinVal: 0, valAxisMaxVal: 0.5, title: 'IoU by damage grade', ...axis,
  });
  text(s, 'Training budgets differ (8, 3, 3 and 1 epochs), so this ranks these runs, not the architectures.', { x: 0.7, y: 6.5, w: 11.9, h: 0.3, fontSize: 12, color: S.accent6 });
}

// 14 — visual results
{
  const s = slide('DARK', 'Visual results', 'Actual predictions against ground truth', 'Rows are the strongest, a typical and a weak validation tile, ranked by SegFormer damage-class IoU.');
  const rows = ['strongest', 'typical', 'weakest'].map((g) => gallery.items.filter((i) => i.group === g)[g === 'weakest' ? 2 : 0]);
  const cols = [['photo', 'Post-disaster'], ['gt', 'Ground truth'], ...MODELS.map((m) => [m[0], m[1]])];
  const size = 1.52, x0 = 2.25, y0 = 2.0;
  cols.forEach(([, name], c) => text(s, name, { x: x0 + c * 1.73, y: 1.62, w: size, h: 0.28, fontSize: 11, bold: true, color: S.background1, align: 'center' }));
  for (const [r, item] of rows.entries()) {
    const y = y0 + r * 1.65;
    text(s, item.group[0].toUpperCase() + item.group.slice(1), { x: 0.7, y: y + 0.42, w: 1.4, h: 0.28, fontSize: 13, bold: true, fontFace: HEAD, color: S.accent2 });
    text(s, EVENT[item.event] ?? item.event, { x: 0.7, y: y + 0.72, w: 1.45, h: 0.5, fontSize: 10, color: S.accent3 });
    for (const [c, [layer]] of cols.entries()) {
      const file = layer === 'photo' ? await photo(item.id, 'post', 500) : await overlay(item.id, layer, 500);
      s.addImage({ path: file, x: x0 + c * 1.73, y, w: size, h: size, altText: `${cols[c][1]}, ${item.group} example` });
      if (layer !== 'photo' && layer !== 'gt' && item.scores[layer] !== null) {
        box(s, x0 + c * 1.73 + 0.06, y + size - 0.3, 0.55, 0.24, C.dk1);
        text(s, item.scores[layer].toFixed(2), { x: x0 + c * 1.73 + 0.06, y: y + size - 0.29, w: 0.55, h: 0.22, fontSize: 9, bold: true, color: S.background1, align: 'center', valign: 'middle' });
      }
    }
  }
  legend(s, 6.0, 7.0, S.background1);
}

// 15 — findings
{
  const s = slide('LIGHT', 'Key findings', 'What the experiments support');
  const conf = R.segformer.confusion[2];
  const total = conf.reduce((a, b) => a + b, 0);
  const share = (j) => `${((conf[j] / total) * 100).toFixed(1)}%`;
  let tp = 0, fn = 0, fp = 0;
  R.unet.confusion.forEach((row, i) => row.forEach((v, j) => { if (i && j) tp += v; else if (i) fn += v; else if (j) fp += v; }));
  [[f4(R.segformer.mIoU), 'Highest damage mIoU', `SegFormer, against ${f4(R.unet.mIoU)} for U-Net, with far fewer parameters.`],
   [f4(tp / (tp + fn + fp)), 'Finding beats grading', 'U-Net’s building-versus-background IoU is about twice its damage mIoU.'],
   [share(2), 'Minor damage is hardest', `SegFormer’s correct share of minor pixels. ${share(0)} go to background, ${share(1)} to “no damage”.`],
   [f4(knn.mIoU), 'Colour is not enough', 'The RGB-only KNN baseline predicts background almost everywhere.']].forEach(([v, h, b], i) => {
    const x = 0.7 + (i % 2) * 6.08, y = 1.9 + Math.floor(i / 2) * 2.45;
    box(s, x, y, 5.85, 2.2, C.dk1);
    text(s, v, { x: x + 0.35, y: y + 0.25, w: 3, h: 0.65, fontSize: 32, bold: true, fontFace: HEAD, color: S.background2 });
    text(s, h, { x: x + 0.35, y: y + 1.0, w: 5.2, h: 0.35, fontSize: 16, bold: true, fontFace: HEAD, color: S.background1 });
    text(s, b, { x: x + 0.35, y: y + 1.4, w: 5.2, h: 0.65, fontSize: 12.5, color: S.accent3 });
  });
}

// 16 — limitations
{
  const s = slide('LIGHT', 'Limitations and future improvements', 'What limits these results, and what to do next');
  table(s, [
    ['Limitation today', 'Next step'],
    ['No separate test set; the validation split also chose the checkpoint', 'Hold out a test split that is used once'],
    ['Every disaster appears in both splits', 'Leave one disaster out to measure generalisation'],
    ['Small, unequal budgets (8, 3, 3, 1 epochs)', 'Train all models to convergence under one protocol'],
    ['Only the post-disaster image is used', 'Feed pre and post together (six channels or a siamese encoder)'],
    ['Buildings and damage missed as background', 'Separate localisation stage; sampling focused on buildings'],
    ['Mask R-CNN merged without a tuned score threshold', 'Tune the threshold on a development split'],
  ], { x: 0.7, y: 1.9, w: 11.93, colW: [6.1, 5.83], rowH: 0.6 });
  text(s, 'Accuracy is not sufficient for operational use.', { x: 0.7, y: 6.35, w: 11.9, h: 0.35, fontSize: 14, bold: true, color: 'A24F24' });
}

// 17 — conclusion
{
  const s = slide('DARK', 'Conclusion', 'A working baseline with clearly measured gaps');
  [`One pipeline takes xBD polygons to a five-class damage map and scores four architectures on the same ${evaluation.valTiles} tiles.`,
   `The best run reaches ${f4(R.segformer.mIoU)} damage mIoU and ${f4(R.segformer.mF1)} mF1: it locates many buildings and grades them unreliably.`,
   'The clearest paths forward are longer equal training, using the pre-disaster image, and a proper test split.'].forEach((t, i) => {
    const y = 1.95 + i * 1.5;
    text(s, `0${i + 1}`, { x: 0.7, y, w: 0.7, h: 0.4, fontSize: 18, bold: true, fontFace: HEAD, color: S.accent2 });
    text(s, t, { x: 1.5, y, w: 5.9, h: 1.2, fontSize: 16, color: S.background1, lineSpacingMultiple: 1.15 });
  });
  framed(s, await overlay(gallery.items[0].id, 'segformer', 900), 8.1, 1.95, 4.4, 'SegFormer prediction on a validation tile');
  text(s, 'SegFormer prediction, strongest validation example', { x: 8.1, y: 6.5, w: 4.4, h: 0.25, fontSize: 10, color: S.accent3 });
}

// 18 — thank you
{
  const s = pres.addSlide({ masterName: 'COVER' });
  s.addImage({ path: await backdrop('closing', 'midwest-flooding_00000340', [[0, 0.95], [0.6, 0.8], [1, 0.35]]), x: 0, y: 0, w: 13.333, h: 7.5, altText: 'Flooded site seen from satellite' });
  text(s, 'Thank you', { x: 0.8, y: 2.0, w: 8, h: 1.0, fontSize: 54, bold: true, fontFace: HEAD, color: S.background1 });
  text(s, 'Questions and discussion', { x: 0.8, y: 3.15, w: 8, h: 0.5, fontSize: 22, color: S.background2 });
  text(s, 'Ebraam Saber', { x: 0.8, y: 4.6, w: 6, h: 0.35, fontSize: 16, bold: true, color: S.accent2 });
  text(s, [{ text: 'github.com/EbraamSaber/Project-Adv-AI', options: { hyperlink: { url: 'https://github.com/EbraamSaber/Project-Adv-AI' } } }], { x: 0.8, y: 5.05, w: 7, h: 0.35, fontSize: 14, color: S.background1 });
  text(s, 'Data: xBD (Gupta et al., 2019), imagery from Maxar Open Data, CC BY-NC-SA 4.0. Shown for non-commercial research.', { x: 0.8, y: 6.75, w: 11.5, h: 0.3, fontSize: 10, color: S.accent3 });
}

await pres.writeFile({ fileName: OUT });

// ---------- post-process: theme colours and a subtle fade on every slide ----------
const zip = await JSZip.loadAsync(await readFile(OUT));
const scheme = `<a:clrScheme name="${THEME.name}">${Object.entries(C).map(([k, v]) => `<a:${k}><a:srgbClr val="${v}"/></a:${k}>`).join('')}</a:clrScheme>`;
for (const name of Object.keys(zip.files)) {
  if (/^ppt\/theme\/theme\d+\.xml$/.test(name)) {
    zip.file(name, (await zip.file(name).async('string')).replace(/<a:clrScheme[\s\S]*?<\/a:clrScheme>/, scheme));
  }
  if (/^ppt\/slides\/slide\d+\.xml$/.test(name)) {
    const xml = await zip.file(name).async('string');
    zip.file(name, xml.replace(/(<p:clrMapOvr>[\s\S]*?<\/p:clrMapOvr>|<p:clrMapOvr\/>)/, '$1<p:transition spd="med"><p:fade/></p:transition>'));
  }
}
await writeFile(OUT, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
console.log('written', OUT);
