// Registration paper suggestions are prepared locally and passed to the existing review form.
const PagesTeil = (() => {
  const labels = new Map(Object.entries({
    'D.1': 'make', 'D.2': 'type_code', 'D.3': 'model', B: 'first_registration',
    'P.1': 'engine_cc', 'P.2': 'power_kw', 'P.2/P.4': 'power_kw', 'P.3': 'fuel',
    R: 'color', 'S.1': 'seats', 'F.2': 'gross_mass_kg', '18': 'length_mm',
    '19': 'width_mm', '20': 'height_mm', '15.1': 'registered_tyres', '14': 'emissions',
    '2.1': 'hsn', '2.2': 'tsn', A: 'plate'
  }));
  const fuels = { BENZIN: 'Petrol', DIESEL: 'Diesel', ELEKTRO: 'Electric', 'HYBRID BENZIN/E': 'Petrol hybrid', 'HYBRID DIESEL/E': 'Diesel hybrid', FLÜSSIGGAS: 'LPG', ERDGAS: 'CNG', WASSERSTOFF: 'Hydrogen' };
  const colours = { SCHWARZ: 'Black', WEISS: 'White', GRAU: 'Grey', SILBER: 'Silver', BLAU: 'Blue', ROT: 'Red', GRÜN: 'Green', BRAUN: 'Brown', BEIGE: 'Beige', GELB: 'Yellow', ORANGE: 'Orange', VIOLETT: 'Purple' };
  const limits = { engine_cc: [0, 20000], power_kw: [0, 2000], seats: [1, 100], gross_mass_kg: [100, 100000], length_mm: [1000, 20000], width_mm: [500, 4000], height_mm: [500, 5000] };
  const cleanLabel = text => text.replace(/^[\s(]+|[\s):|]+$/g, '').toUpperCase();
  const labelledValue = /^\(?([a-z0-9.]+(?:\/[a-z0-9.]+)?)\)?(?:\s*[:|]\s*|\s+)(\S.*)$/i;
  const error = message => new Error(typeof t === 'function' ? t(message) : message);

  function registrationDate(raw) {
    const match = /^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/.exec(raw);
    if (!match) return;
    const day = Number(match[1]), month = Number(match[2]);
    let year = Number(match[3]);
    if (match[3].length === 2) year += year < 30 ? 2000 : 1900;
    const date = new Date(Date.UTC(year, month - 1, day));
    const now = new Date();
    if (year < 1886 || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || date > Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) return;
    return date.toISOString().slice(0, 10);
  }

  function normalizedValue(key, value) {
    if (key === 'fuel') return fuels[value.toUpperCase()];
    if (key === 'color') return colours[value.toUpperCase()];
    if (key === 'first_registration') return registrationDate(value);
    if (key === 'hsn') return /^\d{4}$/.test(value) ? value : undefined;
    if (key === 'tsn') return /^[A-Z0-9]{3,}$/.test(value) ? value.slice(0, 3) : undefined;
    if (key in limits) {
      const match = /^(\d+(?:[.,]\d+)?)(?:\s*\/\s*\d+)?$/.exec(value);
      if (!match) return;
      const number = Number(match[1].replace(',', '.'));
      const [min, max] = limits[key];
      return number >= min && number <= max ? number : undefined;
    }
    return value;
  }

  function parseRows(rows, originalText) {
    const candidates = new Map();
    function offer(key, text) {
      const value = normalizedValue(key, text.trim().replace(/^[\s:;|]+|[\s:;|]+$/g, ''));
      if (value === undefined || value === '') return;
      if (!candidates.has(key)) candidates.set(key, new Set());
      candidates.get(key).add(value);
    }
    for (const row of rows) {
      const text = row.text.trim();
      const field = labels.get(cleanLabel(text));
      if (field && row.box) {
        // Look immediately to the right, within the same printed line, never the line below.
        const box = row.box;
        const value = rows.filter(other => other !== row && other.box && other.box.x >= box.x + box.w - 0.005 && other.box.x - box.x < 0.22 && Math.abs(other.box.y - box.y) < Math.max(other.box.h, box.h) * 0.6).sort((a, b) => a.box.x - b.box.x)[0];
        if (value && !labels.has(cleanLabel(value.text)) && !labels.has(cleanLabel(value.text.split(/\s/)[0]))) offer(field, value.text);
      }
      // A scanner can return more than one explicit field on the same line.
      const pieces = text.split(/\s+(?=\(?(?:[DPFS]\.\d(?:\/P\.4)?|2\.[12]|15\.1)\)?[\s:|])/i);
      for (const piece of pieces) {
        const match = labelledValue.exec(piece);
        const key = match && labels.get(match[1].toUpperCase());
        if (key) offer(key, match[2]);
      }
      const header = /^(\d{2}\.\d{2}\.(?:\d{2}|\d{4}))\s*[|.]?\s*(\d{4})\s+([A-Z]{3}[A-Z0-9]*)$/.exec(text);
      if (header) {
        offer('first_registration', header[1]);
        offer('hsn', header[2]);
        offer('tsn', header[3]);
      }
    }
    const fields = {};
    for (const [key, values] of candidates) if (values.size === 1) fields[key] = [...values][0];
    const identifiers = originalText.toUpperCase().match(/\b[A-HJ-NPR-Z0-9]{17}\b/g) || [];
    const vins = new Set(identifiers.filter(v => /\d/.test(v) && /[A-Z]/.test(v)));
    if (vins.size === 1) fields.vin = [...vins][0];
    if (!candidates.has('registered_tyres')) {
      const tyres = new Set(originalText.match(/\b\d{3}\/\d{2}\s?R\s?\d{2}\s+\d{2,3}[A-Z]\b/gi));
      if (tyres.size === 1) fields.registered_tyres = [...tyres][0];
    }
    for (const [key, map] of [['fuel', fuels], ['color', colours]]) {
      if (candidates.has(key)) continue;
      const values = new Set(rows.map(row => map[row.text.trim().toUpperCase()]).filter(Boolean));
      if (values.size === 1) fields[key] = [...values][0];
    }
    const anchor = fields.vin && rows.find(row => row.box && row.text.trim().toUpperCase() === fields.vin);
    if (anchor) {
      const column = rows.filter(row => row.box && Math.abs(row.box.x - anchor.box.x) < 0.035 && row.box.y > anchor.box.y && row.box.y - anchor.box.y < 0.18).sort((a, b) => a.box.y - b.box.y);
      const make = column[0]?.text.trim();
      const repeat = column.findIndex((row, i) => i > 0 && row.text.trim().toUpperCase() === make?.toUpperCase());
      if (make && /^[A-ZÄÖÜ .-]{2,25}$/i.test(make) && repeat >= 2 && repeat <= 7) {
        if (!candidates.has('make')) fields.make = make;
        if (!candidates.has('model')) fields.model = column[repeat - 1].text.trim();
        if (repeat >= 4) {
          if (!candidates.has('type_code')) fields.type_code = column[1].text.trim();
          fields.variant = column.slice(2, repeat - 1).map(row => row.text.trim()).join(' / ');
        }
      }
    }
    if (fields.power_kw !== undefined) fields.power_ps = Math.round(fields.power_kw * 1.3596216173 * 100) / 100;
    if (fields.engine_cc !== undefined) fields.engine_liters = fields.engine_cc / 1000;
    return { fields, text: originalText };
  }

  function parseText(input) {
    const text = String(input || '').trim();
    if (!text) throw error('No text found. Try a sharp, upright photo in even lighting.');
    return parseRows(text.split(/\r?\n/).map(line => ({ text: line })), text);
  }

  function rowsFromBlocks(blocks) {
    const lines = (blocks || []).flatMap(block => block.paragraphs || []).flatMap(paragraph => paragraph.lines || []);
    const width = Math.max(1, ...lines.map(line => line.bbox.x1));
    const height = Math.max(1, ...lines.map(line => line.bbox.y1));
    return lines.map(({ text, bbox }) => ({ text, box: { x: bbox.x0 / width, y: bbox.y0 / height, w: (bbox.x1 - bbox.x0) / width, h: (bbox.y1 - bbox.y0) / height } }));
  }

  async function photoFrom(data) {
    let photo = data?.photo;
    if (!(photo instanceof Blob) && typeof data?.content === 'string') {
      if (data.content.length > Math.ceil(25 * 1024 * 1024 / 3) * 4) throw error('Maximum file size is 25 MB');
      try { photo = new Blob([Uint8Array.from(atob(data.content), char => char.charCodeAt(0))]); }
      catch { throw error('Use a JPEG or PNG photo of Teil I'); }
    }
    if (!(photo instanceof Blob) || !photo.size) throw error('Use a JPEG or PNG photo of Teil I');
    if (photo.size > 25 * 1024 * 1024) throw error('Maximum file size is 25 MB');
    const header = new Uint8Array(await photo.slice(0, 8).arrayBuffer());
    const png = [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => header[i] === v);
    const jpg = header[0] === 255 && header[1] === 216 && header[2] === 255;
    if (!jpg && !png) throw error('Use a JPEG or PNG photo of Teil I');
    return photo;
  }

  async function read(data) {
    if (data?.text && !data.photo && !data.content) return parseText(data.text);
    const photo = await photoFrom(data);
    const folder = new URL('./vendor/teil-ocr/', document.baseURI);
    let worker;
    try {
      const { default: engine } = await import(new URL('tesseract.esm.min.js', folder).href);
      worker = await engine.createWorker('deu', engine.OEM.LSTM_ONLY, {
        workerPath: new URL('worker.min.js', folder).href,
        workerBlobURL: false,
        corePath: folder.href,
        langPath: folder.href.slice(0, -1),
        cacheMethod: 'none'
      });
      await worker.setParameters({ tessedit_pageseg_mode: engine.PSM.AUTO, preserve_interword_spaces: '1' });
      const { data: result } = await worker.recognize(photo, {}, { text: true, blocks: true });
      const text = result.text.trim();
      if (!text) return parseText('');
      const rows = rowsFromBlocks(result.blocks);
      return rows.length ? parseRows(rows, text) : parseText(text);
    } finally {
      if (worker) await worker.terminate();
    }
  }
  return Object.freeze({ read, parseText });
})();
