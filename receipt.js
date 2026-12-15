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
    x.filter = 'grayscale(1) contrast(1.4)';
    x.drawImage(bmp, 0, 0, c.width, c.height);
    return c;
  }

  async function read(file, onProgress) {
    const w = await getWorker(onProgress);
    const img = await prep(file);
    const { data } = await w.recognize(img);
    return data.text || '';
  }

  const STORES = ['REWE', 'EDEKA', 'LIDL', 'ALDI', 'NETTO', 'PENNY', 'KAUFLAND', 'NORMA', 'GLOBUS', 'REAL', 'DM', 'ROSSMANN', 'TEGUT', 'BIOCOMPANY', 'DENNS', 'ALNATURA', 'FLINK', 'GORILLAS', 'PICNIC', 'KNUSPR', 'WOLT', 'LIEFERANDO', 'AMAZON', 'TESCO', 'SAINSBURY', 'ASDA', 'MIGROS', 'COOP', 'SPAR', 'BILLA', 'HOFER', 'METRO', 'ASIA', 'BAZAR'];
  const SKIP = /(summe|\btotal\b|zu zahlen|gesamt|betrag|\bmwst\b|\bust\b|steuer|\bnetto\b|\bbrutto\b|\bbar\b|\bec\b|ec-karte|girocard|kartenzahlung|\bvisa\b|mastercard|r[üu]ckgeld|gegeben|\bgeg\.|\bchange\b|subtotal|\btax\b|\bvat\b|payment|bezahlt|zwischensumme|rabatt gesamt|punkte|payback|kassenbon|\bbeleg\b|terminal|\btrace\b|datum|uhrzeit|bon-nr|filiale|vielen dank|danke)/i;
  const PRICE = /(?:€|eur)?\s*(-?\d{1,4}[.,]\d{2})\s*(?:€|eur)?\s*(?:[a-c]|\*|[a-c]\s*\*)?\s*$/i;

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
    if (!store) store = (lines.find(l => /[a-zäöü]{3}/i.test(l)) || '').slice(0, 30);
    const dm = text.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
    if (dm) {
      let y = +dm[3]; if (y < 100) y += 2000;
      const d = +dm[1], m = +dm[2];
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
    for (const l of lines) {
      const pm = l.match(PRICE);
      if (!pm) continue;
      const price = num(pm[1]);
      if (/(summe|total|zu zahlen|gesamt|betrag)/i.test(l) && !/zwischen|sub/i.test(l)) { if (total == null || price > total) total = price; continue; }
      if (SKIP.test(l)) continue;
      let name = l.slice(0, pm.index).replace(/\b\d+([.,]\d+)?\s*(x|stk|st)\b.*$/i, '').replace(/[€*]+/g, '').trim();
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
