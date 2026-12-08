/* Browser storage for the GitHub Pages edition. The portable backup schema matches the Mac app. */
globalThis.PagesStore = (() => {
  'use strict';
  const tables = ['cars', 'records', 'documents', 'files'];
  const previousTables = tables.map(name => 'previous_' + name);
  const scope = new URL('.', location.href).pathname;
  const databaseName = 'Carception:garage:' + scope;
  const categories = ['Fuel', 'Service', 'Repair', 'Inspection', 'Accessory', 'Insurance', 'Tax', 'Purchase', 'Mileage', 'Note', 'Other'];
  const numbers = ['amount', 'odometer', 'liters', 'unit_price', 'distance', 'due_km', 'quantity', 'tax_year'];
  const carNumbers = ['engine_liters', 'power_kw', 'power_ps', 'engine_cc', 'seats', 'doors', 'length_mm', 'width_mm', 'height_mm', 'gross_mass_kg', 'previous_keepers', 'purchase_price', 'cylinders', 'valves', 'annual_mileage', 'gears'];
  const dates = ['date', 'due_date', 'odometer_date', 'first_registration', 'coverage_start', 'coverage_end'];
  const sides = ['front', 'rear', 'left', 'right'];
  const maxFile = 25 * 1024 * 1024;
  let database;

  function openDatabase() {
    if (!database) {
      database = new Promise((resolve, reject) => {
        if (!globalThis.indexedDB) throw Error('This browser does not support local garage storage.');
        const request = indexedDB.open(databaseName, 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          for (const name of [...tables, ...previousTables]) db.createObjectStore(name, {keyPath: 'id'});
          // Index only the live metadata needed for photo replacement.
          request.transaction.objectStore('documents').createIndex('vehicleSide', ['car_id', 'side']);
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => { db.close(); database = null; };
          db.onclose = () => { database = null; };
          resolve(db);
        };
      }).catch(error => { database = null; throw error; });
    }
    return database;
  }

  function result(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // Keep the transaction active by awaiting only its own IDB requests during the operation.
  // Blob conversion happens before or after this scope. A request success alone is not a commit.
  async function transaction(names, mode, operation) {
    const db = await openDatabase();
    const tx = db.transaction(names, mode);
    const finished = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || Error('The storage operation was cancelled.'));
    });
    const working = (async () => {
      try { return await operation(name => tx.objectStore(name)); }
      catch (error) {
        try { tx.abort(); } catch { /* The browser may already have aborted. */ }
        throw error;
      }
    })();
    try { return (await Promise.all([working, finished]))[0]; }
    catch (error) {
      if (error.name === 'QuotaExceededError') throw Error('Browser storage is full. Download your backup and free some space.');
      throw error;
    }
  }

  const isObject = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));
  const nonempty = value => typeof value === 'string' && value.trim() !== '';
  const usableId = value => typeof value === 'string' && /^[a-zA-Z0-9._-]+$/.test(value);
  function check(condition, message) { if (!condition) throw Error(message); }
  function checkNumbers(row, fields) {
    for (const key of fields) {
      const value = row[key];
      if (value == null || value === '') continue;
      check(Number.isFinite(value) && (key === 'amount' || value >= 0), 'Invalid numeric value for ' + key);
    }
  }
  function checkDate(value) {
    if (value == null || value === '') return;
    const time = Date.parse(value + 'T12:00:00Z');
    check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(time) &&
      new Date(time).toISOString().slice(0, 10) === value, 'Invalid date: ' + value);
  }

  // Older version-1 backups stored several vehicle fields in descriptive strings.
  function upgradeVehicle(car) {
    const put = (key, value) => {
      if (!(key in car) && value !== undefined && value !== null && value !== '') car[key] = value;
    };
    const number = value => {
      const match = value.match(/[\d,]+(?:\.\d+)?/);
      return match ? Number(match[0].replaceAll(',', '')) : null;
    };
    const dateInText = value => {
      const months = 'January February March April May June July August September October November December'.split(' ');
      const match = value.match(/(\d{1,2}) ([A-Za-z]+) (\d{4})/);
      if (!match || !months.includes(match[2])) return '';
      return [match[3], String(months.indexOf(match[2]) + 1).padStart(2, '0'), match[1].padStart(2, '0')].join('-');
    };
    if (!('transmission_type' in car)) {
      const raw = String(car.transmission || '');
      const kind = [['dual', 'dual_clutch'], ['dct', 'dual_clutch'], ['dsg', 'dual_clutch'], ['cvt','cvt'],
        ['manual', 'manual'], ['automatic', 'automatic'], ['single', 'single_speed']].find(([word]) => raw.toLowerCase().includes(word));
      car.transmission_type = kind ? kind[1] : raw ? 'other' : '';
      const gears = raw.match(/(\d+)[ -]speed/i);
      if (gears) put('gears', Number(gears[1]));
      if (raw.includes('·')) put('transmission_code', raw.slice(raw.indexOf('·') + 1).trim());
      else if (car.transmission_type === 'other') put('transmission_code', raw);
    }
    const engine = String(car.engine || '');
    put('engine_code', engine.split('·')[0].trim());
    for (const [field, pattern] of [['engine_liters', /([\d.]+)\s*L/], ['power_kw', /([\d.]+)\s*kW/], ['power_ps', /([\d.]+)\s*PS/]]) {
      const match = engine.match(pattern);
      if (match) put(field, Number(match[1]));
    }
    const legacy = new Map([
      ['Engine capacity','engine_cc'], ['Emissions','emissions'], ['Seats','seats'], ['Gross vehicle mass','gross_mass_kg'],
      ['Gross mass','gross_mass_kg'], ['Registered tyres','registered_tyres'], ['Registered tyre size in scan','registered_tyres'],
      ['Previous keepers','previous_keepers'], ['Original market','original_market'], ['Factory listed by autoDNA','factory'], ['Annual mileage allowance','annual_mileage']
    ]);
    const pairs = new Map([['Type',['vehicle_type','type_code','variant']], ['Seats / doors',['seats','doors']],
      ['Cylinders / valves',['cylinders','valves']], ['HSN / TSN',['hsn','tsn']]]);
    const remainder = [];
    for (const line of String(car.custom_fields || '').split(/\r?\n/)) {
      const colon = line.indexOf(':');
      const key = colon < 0 ? line : line.slice(0, colon);
      const value = colon < 0 ? '' : line.slice(colon + 1).trim();
      if (legacy.has(key)) {
        const name = legacy.get(key);
        put(name, carNumbers.includes(name) ? number(value) : value);
        if (key === 'Previous keepers' && value.includes('as of')) remainder.push(line);
      } else if (pairs.has(key)) {
        const values = value.split('/').map(part => part.trim());
        pairs.get(key).forEach((name, i) => { if (i < values.length) put(name, carNumbers.includes(name) ? number(values[i]) : values[i]); });
      } else if (key === 'Dimensions') {
        const values = value.match(/[\d,]+/g) || [];
        ['length_mm','width_mm','height_mm'].forEach((name, i) => { if (values[i]) put(name, number(values[i])); });
      } else if (key === 'Registration papers issued') put('registration_documents_date', dateInText(value));
      else if (key === 'Purchase') {
        put('purchase_date', dateInText(value));
        const match = value.match(/€([\d,.]+)/);
        if (match) put('purchase_price', number(match[1]));
      } else if (line.trim()) remainder.push(line);
    }
    put('other_details', remainder.join('\n'));
    car.fields_version = 2;
  }

  function normalizeCar(input) {
    const car = {...input};
    if (car.fields_version !== 2) upgradeVehicle(car);
    if (car.notes_version !== 3) {
      const notes = [car.notes, car.other_details].map(v => String(v ?? '').trim()).filter(Boolean);
      car.notes = [...new Set(notes)].join('\n\n');
      delete car.other_details;
      car.notes_version = 3;
    }
    const choices = {
      fuel: ['', 'Petrol', 'Diesel', 'Electric', 'Petrol hybrid', 'Diesel hybrid', 'Petrol plug-in hybrid', 'Diesel plug-in hybrid', 'LPG', 'CNG', 'Hydrogen', 'Other'],
      color: ['', 'Black', 'White', 'Grey', 'Silver', 'Blue', 'Red', 'Green', 'Brown', 'Beige', 'Yellow', 'Orange', 'Purple', 'Gold', 'Multicolour', 'Other']
    };
    for (const [key, values] of Object.entries(choices)) {
      const value = String(car[key] ?? '');
      const match = values.find(option => option.toLowerCase() === value.toLowerCase());
      if (match === undefined) {
        car.notes = ((car.notes || '') + '\n' + key[0].toUpperCase() + key.slice(1) + ': ' + value).trim();
      }
      car[key] = match ?? 'Other';
    }
    if (!('plate_area' in car)) {
      const parts = String(car.plate || '').trim().match(/^([^ -]*)[ -]*(.*)$/);
      car.plate_area = parts[1];
      car.plate_number = parts[2];
    }
    car.plate = [car.plate_area, car.plate_number].map(v => String(v || '').trim().toUpperCase()).filter(Boolean).join(' ');
    const month = new Intl.DateTimeFormat('sv-SE', {year: 'numeric', month: '2-digit', timeZone: 'Europe/Berlin'}).format(new Date());
    car.tuv_status = !car.tuv_due ? 'unknown' : car.tuv_due < month ? 'expired' : car.tuv_due === month ? 'due_this_month' : 'valid';
    return car;
  }

  function validateRow(kind, input) {
    check(isObject(input), 'Expected a record object.');
    check(JSON.stringify(input).length <= 300000, 'Record is too large');
    const car = kind === 'cars';
    const row = car ? normalizeCar(input) : {...input};
    if (car) {
      check(nonempty(row.name), 'A car name is required');
      check(['active','disabled'].includes(row.status), 'Choose active or disabled');
      check(['','manual','automatic','dual_clutch','cvt','single_speed','other'].includes(row.transmission_type || ''), 'Choose a transmission from the list');
      const schedules = row.maintenance === undefined ? {} : row.maintenance;
      check(isObject(schedules), 'Invalid maintenance schedule');
      for (const item of Object.values(schedules)) {
        check(isObject(item), 'Invalid maintenance item');
        checkDate(item.last_date);
        checkDate(item.due_date);
        checkNumbers(item, ['last_km','due_km','interval_km','interval_months','capacity','quantity','amp_hours','cca']);
      }
      checkNumbers(row, carNumbers);
      ['keeper_count_date', 'registration_documents_date', 'purchase_date'].forEach(key => checkDate(row[key]));
      if (row.tuv_due) checkDate(row.tuv_due + '-01');
    } else {
      check(nonempty(row.title), 'A title is required');
      check(categories.includes(row.category), 'Unknown category');
      check(['recorded','planned','done'].includes(row.status), 'Unknown record status');
      check(['expense','estimate','included'].includes(row.cost_type), 'Unknown cost type');
      const tasks = row.service_tasks === undefined ? [] : row.service_tasks;
      check(Array.isArray(tasks) && tasks.every(v => typeof v === 'string'), 'Choose service items from the list');
    }
    checkNumbers(row, numbers);
    dates.forEach(key => checkDate(row[key]));
    return row;
  }

  function prepareFile(input, id, importing = false) {
    check(isObject(input) && nonempty(input.name), 'A file name is required.');
    const {content, ...meta} = input;
    check(typeof content === 'string' && content.length % 4 === 0 && !/[^A-Za-z0-9+/=]/.test(content), 'Invalid file content in backup.');
    if (!importing) check(content.length <= Math.ceil(maxFile / 3) * 4, 'Maximum file size is 25 MB');
    let binary;
    try { binary = atob(content); } catch { throw Error('Invalid file content in backup.'); }
    if (!importing) check(binary.length <= maxFile, 'Maximum file size is 25 MB');
    let type = 'application/octet-stream';
    if (binary.startsWith('\xff\xd8\xff')) type = 'image/jpeg';
    else if (binary.startsWith('\x89PNG\r\n\x1a\n')) type = 'image/png';
    else if (binary.startsWith('RIFF') && binary.slice(8, 12) === 'WEBP') type = 'image/webp';
    else if (binary.startsWith('%PDF-')) type = 'application/pdf';
    if (meta.side) check(sides.includes(meta.side) && type.startsWith('image/'), 'Use a JPEG, PNG, or WebP photo');
    const data = Uint8Array.from(binary, ch => ch.charCodeAt(0));
    const blob = new Blob([data], {type});
    const document = {...meta, id, size: blob.size};
    // Keep an imported non-previewable file's original MIME for round-trip backup.
    if (type !== 'application/octet-stream' || !document.mime) document.mime = type;
    return {document, file: {id, blob}};
  }

  async function readRows(store, prefix = '') {
    const names = ['cars', 'records', 'documents'];
    const values = await Promise.all(names.map(name => result(store(prefix + name).getAll())));
    return Object.fromEntries(names.map((name, index) => [name, values[index]]));
  }
  async function getState() {
    return transaction(['cars', 'records', 'documents', 'previous_cars'], 'readonly', async store => {
      const [rows, count] = await Promise.all([readRows(store), result(store('previous_cars').count())]);
      return {...rows, hasPreviousBackup: count > 0};
    });
  }
  async function documentMeta(id) {
    const row = await transaction(['documents'], 'readonly', store => result(store('documents').get(id)));
    check(row, 'Document not found');
    return row;
  }
  async function documentBlob(id) {
    const file = await transaction(['files'], 'readonly', store => result(store('files').get(id)));
    check(file, 'Document not found');
    return file.blob;
  }
  function asBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
      reader.readAsDataURL(blob);
    });
  }
  async function exportBackup(previous = false) {
    const prefix = previous ? 'previous_' : '';
    const [rows, files] = await transaction(previous ? previousTables : tables, 'readonly', store =>
      Promise.all([readRows(store, prefix), result(store(prefix + 'files').getAll())]));
    if (previous && !rows.cars.length) return null;
    const blobs = new Map(files.map(file => [file.id, file.blob]));
    // Encode files one at a time to keep large photo backups within browser memory limits.
    for (const document of rows.documents) {
      check(blobs.has(document.id), 'Document contents are missing.');
      document.content = await asBase64(blobs.get(document.id));
    }
    return {version: 1, ...rows};
  }

  async function restore(backup) {
    check(isObject(backup) && backup.version === 1, 'Not a Carception backup');
    const next = {files: []};
    const carIds = new Set();
    const photoSlots = new Set();
    for (const kind of ['cars', 'records', 'documents']) {
      check(Array.isArray(backup[kind]), 'Invalid ' + kind + ' list');
      const ids = new Set();
      next[kind] = backup[kind].map(row => {
        check(isObject(row) && usableId(row.id) && !ids.has(row.id), 'Invalid or duplicate ID in ' + kind);
        ids.add(row.id);
        if (kind === 'cars') carIds.add(row.id);
        else check(carIds.has(row.car_id), 'Missing vehicle for ' + kind);
        if (kind !== 'documents') return validateRow(kind, row);
        const {document, file} = prepareFile(row, row.id, true);
        if (document.side) {
          const slot = JSON.stringify([row.car_id, document.side]);
          check(!photoSlots.has(slot), 'Duplicate vehicle photo side in backup.');
          photoSlots.add(slot);
        }
        next.files.push(file);
        return document;
      });
    }
    return transaction([...tables, ...previousTables], 'readwrite', async store => {
      // Snapshot and replacement share one transaction, including all binary attachments.
      if (await result(store('cars').count())) {
        const old = await Promise.all(tables.map(name => result(store(name).getAll())));
        tables.forEach((name, i) => {
          const destination = store('previous_' + name);
          destination.clear();
          old[i].forEach(row => destination.add(row));
        });
      }
      for (const name of tables) {
        const destination = store(name);
        destination.clear();
        next[name].forEach(row => destination.add(row));
      }
      return {ok: true};
    });
  }

  async function mutate(kind, id, method, data) {
    check(['cars', 'records', 'documents'].includes(kind), 'Unknown collection');
    check(method === 'POST' ? !id : ['PUT', 'DELETE'].includes(method) && usableId(id), 'Invalid operation');
    const key = id || crypto.randomUUID();
    let value;
    if (method !== 'DELETE') {
      if (kind !== 'documents') value = validateRow(kind, data);
      else if (method === 'POST') value = prepareFile(data, key);
      else check(isObject(data) && (!('name' in data) || nonempty(data.name)), 'A file name is required.');
    }
    const names = kind === 'documents' ? ['cars', 'documents', 'files'] : kind === 'records' ? ['cars', 'records'] : ['cars'];
    return transaction(names, 'readwrite', async store => {
      const destination = store(kind);
      const old = id ? await result(destination.get(id)) : null;
      if (id) check(old, 'Item not found');
      if (method === 'DELETE') {
        if (kind === 'cars') destination.put({...old, deleted: true, updated_at: new Date().toISOString()});
        else {
          destination.delete(id);
          if (kind === 'documents') store('files').delete(id);
        }
      } else if (kind === 'documents' && method === 'PUT') {
        if ('name' in data) old.name = data.name;
        if ('notes' in data) old.notes = data.notes;
        destination.put(old);
      } else {
        const row = kind === 'documents' ? value.document : value;
        if (kind !== 'cars') {
          check(usableId(row.car_id) && await result(store('cars').get(row.car_id)), 'Vehicle not found');
        }
        if (kind === 'documents') {
          if (row.side) {
            const replaced = await result(destination.index('vehicleSide').getAllKeys([row.car_id, row.side]));
            for (const oldId of replaced) {
              destination.delete(oldId);
              store('files').delete(oldId);
            }
          }
          store('files').add(value.file);
          destination.add(row);
        } else {
          row.id = key;
          if (old && data.updated_at && old.updated_at !== data.updated_at) throw Error('This entry changed in another tab. Reload and try again.');
          row.updated_at = new Date().toISOString();
          if (method === 'POST') destination.add(row);
          else destination.put(row);
        }
      }
      return {ok: true, id: key};
    });
  }

  async function request(path, method = 'GET', body) {
    if (path === 'state' && method === 'GET') return getState();
    if (path === 'restore' && method === 'POST') return restore(body);
    if (path === 'export' && method === 'GET') return exportBackup();
    const [kind, id, extra] = path.split('/');
    check(extra === undefined, 'Invalid request');
    return mutate(kind, id, method, body);
  }

  return Object.freeze({request, documentMeta, documentBlob, exportBackup: () => exportBackup(), previousBackup: () => exportBackup(true)});
})();
