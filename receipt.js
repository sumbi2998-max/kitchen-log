// Reads receipts on the phone with Tesseract.js (bundled in /vendor, nothing is uploaded),
// then turns the text into store, date, total and items. The person checks the result.
const Receipt = (() => {
  let worker = null;
  async function getWorker(onProgress) {
    if (worker) return worker;
    const base = new URL('vendor/', location.href).href;
    worker = await Tesseract.createWorker(['deu', 'eng'], 1, {
      workerPath: base + 'tesseract/worker.min.js',
      corePath: base + 'core/',
      langPath: base + 'lang/',
      gzip: true,
      workerBlobURL: false,
      logger: m => { if (onProgress && typeof m.progress === 'number') onProgress(m.status, m.progress); }
    });
    return worker;
  }

  // Shrink and grey the photo: faster and usually more accurate.
  async function prep(file) {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    const x = c.getContext('2d');
    x.drawImage(bmp, 0, 0, c.width, c.height);
    const im = x.getImageData(0, 0, c.width, c.height), px = im.data, W = c.width, H = c.height;
    const g = new Uint8ClampedArray(W * H);
    for (let i = 0; i < W * H; i++) g[i] = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) | 0;
    // Crop to the bright paper: rows and columns whose average is well above the photo's average.
    let tot = 0; for (const v of g) tot += v; const avg = tot / g.length;
    const rowM = new Float32Array(H), colM = new Float32Array(W);
    for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) { const v = g[y * W + xx]; rowM[y] += v / W; colM[xx] += v / H; }
    const edge = (arr, from, step) => { let i = from; while (i >= 0 && i < arr.length && arr[i] < avg) i += step; return i; };
    let x0 = edge(colM, 0, 1), x1 = edge(colM, W - 1, -1), y0 = edge(rowM, 0, 1), y1 = edge(rowM, H - 1, -1);
    if (x1 - x0 < W * 0.3 || y1 - y0 < H * 0.3) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1; }
    { const mx = Math.round(W * 0.04), my = Math.round(H * 0.02); x0 = Math.max(0, x0 - mx); x1 = Math.min(W - 1, x1 + mx); y0 = Math.max(0, y0 - my); y1 = Math.min(H - 1, y1 + my); }
    // Otsu threshold: pick the grey level that best separates ink from paper.
    const hist = new Array(256).fill(0); let n = 0;
    for (let y = y0; y <= y1; y++) for (let xx = x0; xx <= x1; xx++) { hist[g[y * W + xx]]++; n++; }
    let sum = 0; for (let t = 0; t < 256; t++) sum += t * hist[t];
    let sB = 0, wB = 0, best = 0, th = 128;
    for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; th = t; } }
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1, up = cw < 1000 ? Math.min(2, 1000 / cw) : 1;
    const out = document.createElement('canvas'); out.width = Math.round(cw * up); out.height = Math.round(ch * up);
    const tmp = document.createElement('canvas'); tmp.width = cw; tmp.height = ch;
    const tx = tmp.getContext('2d'), od = tx.createImageData(cw, ch);
    for (let y = 0; y < ch; y++) for (let xx = 0; xx < cw; xx++) { const gv = g[(y + y0) * W + xx + x0], v = window.RMODE !== 'bin' ? Math.max(0, Math.min(255, (gv - th) * 2 + 160)) : gv > th ? 255 : 0, o = (y * cw + xx) * 4; od.data[o] = od.data[o + 1] = od.data[o + 2] = v; od.data[o + 3] = 255; }
    tx.putImageData(od, 0, 0);
    const ox = out.getContext('2d'); ox.imageSmoothingEnabled = true; ox.drawImage(tmp, 0, 0, out.width, out.height);
    return out;
  }

  async function read(file, onProgress) {
    const w = await getWorker(onProgress);
    await w.setParameters({ tessedit_pageseg_mode: window.RPSM || '6', preserve_interword_spaces: '1' });
    const img = await prep(file);
    const { data } = await w.recognize(img);
    return data.text || '';
  }

  const STORES = ['REWE', 'EDEKA', 'LIDL', 'ALDI', 'NETTO', 'PENNY', 'KAUFLAND', 'NORMA', 'GLOBUS', 'REAL', 'DM', 'ROSSMANN', 'TEGUT', 'BIOCOMPANY', 'DENNS', 'ALNATURA', 'FLINK', 'GORILLAS', 'PICNIC', 'KNUSPR', 'WOLT', 'LIEFERANDO', 'AMAZON', 'TESCO', 'SAINSBURY', 'ASDA', 'MIGROS', 'COOP', 'SPAR', 'BILLA', 'HOFER', 'METRO', 'ASIA', 'BAZAR'];
  const SKIP = /(summe|\btotal\b|zu zahlen|gesamt|betrag|\bmwst\b|\bust\b|steuer|\bnetto\b|\bbrutto\b|\bbar\b|\bec\b|ec-karte|girocard|kartenzahlung|\bvisa\b|mastercard|r[üu]ckgeld|gegeben|\bgeg\.|\bchange\b|subtotal|\btax\b|\bvat\b|payment|bezahlt|zwischensumme|rabatt gesamt|punkte|payback|kassenbon|\bbeleg\b|terminal|\btrace\b|datum|uhrzeit|bon-nr|filiale|vielen dank|danke)/i;

  const CAT = [
    ['Produce', /(apfel|äpfel|banane|tomate|gurke|salat|zwiebel|knoblauch|kartoffel|karotte|möhre|paprika|zucchini|spinat|brokkoli|blumenkohl|aubergine|pilz|champignon|ingwer|zitrone|limette|koriander|petersilie|obst|gemüse|avocado|beere|traube|orange|mango|apple|banana|tomato|onion|garlic|potato|carrot|pepper|spinach|broccoli|lemon|lime|coriander|fruit|veg)/i],
    ['Meat and fish', /(hähnchen|haehnchen|huhn|hühner|chicken|pute|rind|schwein|hack|wurst|schinken|salami|lachs|fisch|thunfisch|garnele|beef|pork|lamb|salmon|fish|prawn|shrimp|turkey|mince)/i],
    ['Dairy', /(milch|joghurt|jogurt|quark|käse|kaese|butter|sahne|schmand|paneer|mozzarella|feta|gouda|skyr|milk|yog|cheese|cream|lactose|laktose)/i],
    ['Bakery', /(brot|brötchen|broetchen|toast|baguette|croissant|semmel|bagel|bread|roll|wrap|tortilla|naan|roti)/i],
    ['Grains and pasta', /(reis|rice|nudel|pasta|spaghetti|penne|fusilli|mehl|flour|atta|haferflocken|oats|couscous|quinoa|linsen|lentil|dal|kichererbse|chickpea|bohne|bean|müsli|muesli|cornflakes)/i],
    ['Spices and sauces', /(salz|pfeffer|gewürz|gewuerz|masala|kurkuma|curry|kreuzkümmel|cumin|chili|sauce|soße|ketchup|mayo|senf|essig|öl|oel|olivenöl|oil|vinegar|pesto|passata|tomatenmark|brühe|stock|spice|ghee)/i],
    ['Frozen', /(tk |tiefkühl|tiefkuehl|frozen|eis\b|pizza)/i],
    ['Snacks', /(chips|schoko|chocolate|keks|cookie|biscuit|riegel|bar\b|nüsse|nuss|nuts|gummi|bonbon|snack|kuchen|cake)/i],
    ['Drinks', /(wasser|water|saft|juice|cola|limo|bier|beer|wein|wine|kaffee|coffee|tee|tea|chai|mate|sprite|fanta|energy|smoothie)/i],
    ['Ready meals', /(fertig|ready|sandwich|salatbox|bowl|suppe|soup|frikadelle|nugget)/i],
    ['Household', /(spül|spuel|wasch|tücher|tuecher|papier|müllbeutel|muellbeutel|reiniger|seife|shampoo|zahnpasta|deo|soap|detergent|tissue|toilet|pfand)/i]
  ];
  const category = name => (CAT.find(([, re]) => re.test(name)) || ['Other'])[0];
  const num = s => parseFloat(String(s).replace(',', '.'));

  function parse(text) {
    const lines = text.split(/\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    let store = '', date = '', total = null;
    const items = [];
    for (const l of lines.slice(0, 8)) {
      const hit = STORES.find(s => l.toUpperCase().replace(/\s/g, '').includes(s));
      if (hit) { store = hit[0] + hit.slice(1).toLowerCase(); break; }
    }
    if (!store && /G&G|GUT\s*&\s*G/i.test(text)) store = 'Edeka';
    if (!store && /\bJA!/.test(text)) store = 'Rewe';
    const dm = text.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
    if (dm) {
      let y = +dm[3]; if (y < 100) y += 2000;
      const d = +dm[1], m = +dm[2];
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
    for (const l of lines) {
      const all = [...l.matchAll(/(-?\d{1,4}[.,]\d{2})(?:\d(?=\s*$))?(?![\d])/g)];
      if (!all.length) continue;
      const last = all[all.length - 1], tail = l.slice(last.index + last[0].length);
      if (/\d{2,}/.test(tail) || tail.length > 16) continue;
      const pm = { 1: last[1], index: last.index };
      const price = num(pm[1]);
      if (/(summe|total|zu zahlen|gesamt|betrag)/i.test(l) && !/zwischen|sub/i.test(l)) { if (total == null || price > total) total = price; continue; }
      if (SKIP.test(l)) continue;
      let name = l.slice(0, pm.index).replace(/^[^a-zäöü0-9]+/i, '').replace(/\s*(eur|€)\s*$/i, '').replace(/\b\d+([.,]\d+)?\s*(x|stk|st)\b.*$/i, '').replace(/[€*]+/g, '').replace(/[\s|!(){}\[\];:'"~_,.]+$/, '').replace(/\s+[a-z{(|]$/i, '').trim();
      if (/^\d+\s*(stk|st|x)\b/i.test(name) || /\bx\s*$/i.test(name)) continue;
      if (!/[a-zäöü]{2}/i.test(name)) {
        continue; // a quantity line like "2 x 0,89": the item line carries the full price
      }
      if (Math.abs(price) > 500) continue;
      items.push({ name: name.slice(0, 60), category: /pfand/i.test(name) ? 'Other' : category(name), price, staple: false });
    }
    if (total == null && items.length) total = Math.round(items.reduce((a, i) => a + i.price, 0) * 100) / 100;
    return { store, date, total, items };
  }

  return { read, parse, category };
})();
