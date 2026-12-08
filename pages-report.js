/* Portable reports are built from the same local garage as the vehicle screen. */
const PagesReport = (() => {
  const historyCategories = {
    fuel: 'Fuel', service: 'Service', repair: 'Repair', inspection: 'Inspection',
    accessories: 'Accessory', insurance: 'Insurance', tax: 'Tax', purchase: 'Purchase',
    mileage: 'Mileage', note: 'Note', other: 'Other'
  };
  const styles = `
    * { box-sizing: border-box }
    body { margin: 0; color: #20342e; background: #edf2ef; font: 15px/1.45 system-ui, sans-serif }
    main { max-width: 1000px; margin: 24px auto; padding: 38px; background: white }
    h1 { font-size: 30px; margin: 4px 0 } h2 { font-size: 20px; margin: 25px 0 8px; border-bottom: 1px solid #80968b }
    h3 { margin: 5px 0; font-size: 16px } p { margin: 6px 0 }
    header, h1, h2, h3 { break-after: avoid } .muted, dt { color: #52665c }
    .notes, dd, .extra { white-space: pre-wrap; overflow-wrap: anywhere }
    .summary, .facts, .two, .photos { display: grid; gap: 8px 18px }
    .summary, .facts { grid-template-columns: repeat(3,minmax(0,1fr)); margin: 8px 0 }
    dl div, figure { break-inside: avoid } dt { font-size: .82em } dd { margin: 0 }
    .summary dd { font-weight: 650; font-size: 1.3em } .two, .photos { grid-template-columns: repeat(2,minmax(0,1fr)) }
    figure { margin: 0 } figcaption { font-size: .9em } img { display: block; width: 100%; height: 170px; object-fit: contain }
    table { width: 100%; border-collapse: collapse } thead { display: table-header-group }
    th, td { padding: 5px; border-bottom: 1px solid #dfe6e1; text-align: left; vertical-align: top; overflow-wrap: anywhere }
    .when, .amount { white-space: nowrap; width: 1% } .amount { text-align: right; font-variant-numeric: tabular-nums }
    .extra { color: #3e5348; font-size: .9em } .extra b { font-weight: 550 }
    .controls { display: flex; gap: 16px; align-items: center; padding: 12px 20px; background: #193e33; color: white; position: sticky; top: 0 }
    .controls button, .controls a { font: inherit; color: inherit; background: transparent; padding: 5px; border: 0; text-decoration: underline; cursor: pointer }
    @media(max-width: 640px) { main { padding: 16px; margin: 0 } .summary,.facts { grid-template-columns: repeat(2,minmax(0,1fr)) } .two { grid-template-columns: 1fr } }
    @page { size: A4; margin: 10mm 11mm }
    @media print { body { font: 9pt/1.3 system-ui,sans-serif; background: white } main { margin: 0; padding: 0; max-width: none }
      .controls { display: none } h1 { font-size: 19pt } h2 { font-size: 12pt; margin: 11px 0 5px } h3 { font-size: 10pt }
      .photos { grid-template-columns: repeat(4,minmax(0,1fr)); gap: 5px } img { height: 22mm }
      .summary,.facts { grid-template-columns: repeat(3,minmax(0,1fr)); gap: 3px 10px } .two { grid-template-columns: 1fr 1fr }
      tr { break-inside: avoid } th,td { padding: 2px 4px } .entries { font-size: 8.5pt } .extra { font-size: 8pt } }
  `;

  function translated(text, germanText) {
    return language === 'de' && germanText ? germanText : t(text);
  }
  const label = (text, germanText) => esc(translated(text, germanText));
  const humanize = key => key.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());
  const present = value => value !== '' && value != null;

  function formatValue(key, value) {
    if (typeof value === 'boolean') return t(value ? 'Yes' : 'No');
    if (typeof value === 'number') return new Intl.NumberFormat(locale(), {maximumFractionDigits: 4}).format(value);
    if (typeof value === 'object') return JSON.stringify(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return date(value);
    if (key === 'transmission_type') return t(transmissions.find(([code]) => code === value)?.[1] || value);
    if (key === 'tuv_status') return t(value.replaceAll('_',' '));
    if (['status', 'cost_type', 'fuel', 'color', 'colour', 'installation', 'distance_estimated'].includes(key)) return t(value);
    return value;
  }

  function facts(pairs, cssClass = 'facts') {
    return `<dl class="${cssClass}">${pairs.map(([title, value]) => `<div><dt>${label(title)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;
  }

  function vehicleDetails(car) {
    const hidden = new Set(['id','name','fields_version','notes_version','source','custom_fields','other_details','keeper_count_date',
      'registration_documents_date','original_market','deleted','maintenance','notes','updated_at','odometer_date','plate','plate_area','plate_number','vin']);
    if (car.engine_code || car.engine_liters || car.power_kw || car.power_ps) hidden.add('engine');
    if (car.transmission_type) hidden.add('transmission');
    const names = new Map(vehicleFields.map(([key,title]) => [key,title]));
    for (const [key,title] of Object.entries({engine_code:'Engine code', engine_liters:'Engine capacity (L)', power_kw:'Power (kW)',
      power_ps:'Power (PS)', transmission_type:'Transmission', tuv_due:'TÜV due month', odometer:'Odometer (km)',
      tuv_status:'TÜV status', status:'Garage status', first_registration:'First registration'})) names.set(key,title);
    return facts(Object.entries(car).filter(([key,value]) => !hidden.has(key) && present(value))
      .map(([key,value]) => [names.get(key) || humanize(key),formatValue(key,key==='tuv_status'?tuvStatus(car.tuv_due):value)]));
  }

  function maintenance(car) {
    const rows = Object.entries(car.maintenance || {});
    if (!rows.length) return `<p>${label('Not recorded')}</p>`;
    return `<table><tbody>${rows.map(([key, item]) => {
      const name = maintenanceItems.find(([k]) => k === key)?.[1] || humanize(key);
      const settings = new Map((maintenanceSettings[key] || []).map(([k,title]) => [k,title]));
      const fields = Object.entries(item).filter(([,v]) => present(v)).map(([k,v]) =>
        `${label(settings.get(k) || humanize(k))}: ${esc(formatValue(k,v))}`);
      return `<tr><th>${label(name)}</th><td class="extra">${fields.join(' · ') || label('Unknown')}</td></tr>`;
    }).join('')}</tbody></table>`;
  }

  async function photos(documents) {
    const figures = [];
    for (const side of ['front','rear','left','right']) {
      const caption = label(humanize(side));
      const doc = documents.find(item => item.side === side);
      let content = `<span class="muted">${label('Photo not supplied')}</span>`;
      if (doc) {
        const blob = await PagesStore.documentBlob(doc.id);
        if (!blob) throw Error(translated('The photo could not be read.', 'Das Foto konnte nicht gelesen werden.'));
        // Metadata in old backups may omit a MIME type. Keep the data URL restricted to images.
        const mime = [blob.type, doc.mime].find(type => ['image/jpeg','image/png','image/webp'].includes(type)) || 'image/jpeg';
        content = `<img src="data:${mime};base64,${await fileBase64(blob)}" alt="${caption}">`;
      }
      figures.push(`<figure>${content}<figcaption>${caption}</figcaption></figure>`);
    }
    return `<div class="photos">${figures.join('')}</div>`;
  }

  function totals(entries, keyOf, translateKeys) {
    const grouped = new Map();
    for (const r of entries) {
      const k = keyOf(r);
      grouped.set(k, (grouped.get(k) || 0) + Math.round(r.amount * 100));
    }
    return `<table><tbody>${Array.from(grouped).sort(([a],[b]) => a.localeCompare(b)).map(([key,cents]) =>
      `<tr><th>${translateKeys ? label(key) : esc(key)}</th><td class="amount">${esc(eur(cents / 100))}</td></tr>`).join('')}</tbody></table>`;
  }

  function history(rows, documentNames, mixed) {
    if (!rows.length) return `<p>${label('No records.')}</p>`;
    const omitted = new Set(['id','car_id','title','category','date','amount','source','document_id','updated_at','service_tasks']);
    const entries = rows.map(r => {
      const title = workLabel(r) || t('Record');
      const schema = new Map((recordSchema[r.category] || []).map(([key,title,type]) => [key, {title,type}]));
      const fields = Object.entries(r).filter(([k,v]) => {
        if (!present(v) || omitted.has(k)) return false;
        if (['part_name','item_name'].includes(k) && title.toLocaleLowerCase().includes(String(v).toLocaleLowerCase())) return false;
        return true;
      }).map(([key,value]) => {
        const field = schema.get(key);
        const display = Array.isArray(field?.type) ? t(value) : formatValue(key,value);
        return `<b>${label(field?.title || humanize(key))}:</b> ${esc(display)}`;
      });
      if (documentNames.has(r.document_id)) fields.push(`<b>${label('Document')}:</b> ${esc(documentNames.get(r.document_id))}`);
      return `<tr><td class="when">${r.date ? esc(date(r.date)) : label('Undated')}</td><td><strong>${esc(title)}</strong>
        <div class="extra">${fields.join(' · ')}</div></td>${mixed ? `<td>${label(r.category)}</td>` : ''}<td class="amount">${present(r.amount) ? esc(eur(r.amount)) : '—'}</td></tr>`;
    });
    return `<table class="entries"><thead><tr><th>${label('Date')}</th><th>${label('Item & complete details')}</th>${mixed ? `<th>${label('Type')}</th>` : ''}<th class="amount">${label('Amount')}</th></tr></thead><tbody>${entries.join('')}</tbody></table>`;
  }

  async function build(car, rows, documents, selected) {
    const sections = new Set(selected);
    const sectionNames = new Map(reportSectionChoices);
    if (!sections.size || [...sections].some(key => !sectionNames.has(key))) throw Error(t('Select at least one section.'));
    const section = (key, body) => `<section><h2>${label(sectionNames.get(key))}</h2>${body}</section>`;
    const chunks = [];
    const stats = buildDetailedAnalytics(car, rows);
    const paid = stats.spending.records;
    if (sections.has('summary')) chunks.push(facts([['Recorded expenses',eur(stats.spending.net)],['History entries',rows.length],
      ['Documents & photos',documents.length]], 'summary') + `<p class="muted">${label('Summary totals cover all saved records.')}</p>`);
    if (sections.has('details')) chunks.push(section('details',vehicleDetails(car)));
    if (sections.has('notes')) chunks.push(section('notes',`<p class="notes">${esc(car.notes || t('Not recorded'))}</p>`));
    if (sections.has('maintenance')) chunks.push(section('maintenance',maintenance(car)));
    if (sections.has('photos')) chunks.push(section('photos',await photos(documents)));
    if (sections.has('spending')) chunks.push(section('spending',`<div class="two"><div><h3>${label('By year')}</h3>${totals(paid,r => r.date?.slice(0,4) || t('Undated'),false)}</div>
      <div><h3>${label('By category')}</h3>${totals(paid,r => r.category,true)}</div></div><p class="muted">${label('Expenses exclude plans, estimates and included costs.')}</p>`));
    if (sections.has('analytics')) chunks.push(section('analytics',facts([
      ['Fuel entries with volume',stats.fuel.fillCount],['Recorded fuel volume (L)',stats.fuel.fillCount?num(stats.fuel.volume):t('Unknown')],
      ['Service entries',rows.filter(r=>r.category==='Service' && r.status!=='planned').length],
      ['Repair entries',rows.filter(r=>r.category==='Repair' && r.status!=='planned').length],['Open tasks',stats.coverage.planned],['Undated entries',stats.coverage.undated]
    ])));
    const ordered = [...rows].sort((a,b) => (b.date || '').localeCompare(a.date || ''));
    const documentNames = new Map(documents.map(d => [d.id,d.name]));
    if (Object.keys(historyCategories).every(key => sections.has(key))) {
      chunks.push(`<section><h2>${label('Complete history & maintenance')}</h2>${history(ordered.filter(r=>r.category!=='Accessory'),documentNames,true)}</section>`);
      const accessories = ordered.filter(r=>r.category==='Accessory');
      if (accessories.length) chunks.push(section('accessories',history(accessories,documentNames,false)));
    } else {
      for (const [key,category] of Object.entries(historyCategories)) {
        if (sections.has(key)) chunks.push(section(key,history(ordered.filter(r=>r.category===category),documentNames,false)));
      }
    }
    const title = sections.size === sectionNames.size ? t('Full vehicle report') : translated('Selected vehicle report','Ausgewählter Fahrzeugbericht');
    const identifiers = [plateParts(car).filter(Boolean).join(' '),car.vin && `VIN ${car.vin}`].filter(Boolean).join(' · ');
    const generated = new Intl.DateTimeFormat(locale(),{dateStyle:'medium',timeStyle:'short'}).format(new Date());
    return `<!doctype html><html lang="${language==='de'?'de':'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
      <title>${esc(car.name)} — ${esc(title)}</title><style>${styles}</style></head><body><main><header><small>${label('Carception · Vehicle archive')}</small>
      <h1>${esc(car.name)}</h1><p>${esc(identifiers)}</p><p class="muted">${esc(title)} · ${label('Generated','Erstellt')} ${esc(generated)}</p></header>${chunks.join('')}</main></body></html>`;
  }

  function download(html) {
    const url = URL.createObjectURL(new Blob([html], {type:'text/html;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'carception-vehicle-report.html';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function open(id, selected, preview) {
    const car = carById(id);
    if (!car || car.deleted) throw Error(t('Car not found'));
    // Open during the click, before reading photos, so a normal preview is not blocked as an unsolicited popup.
    const popup = preview ? window.open('', '_blank') : null;
    if (preview && !popup) throw Error(translated('Allow pop-ups to preview, or download the report.', 'Erlaube Pop-ups für die Vorschau oder lade den Bericht herunter.'));
    if (popup) {
      popup.opener = null;
      popup.document.title = t('Full report / print');
      popup.document.body.textContent = translated('Preparing report…','Bericht wird erstellt…');
    }
    try {
      const html = await build(car,records(id),docs(id),selected);
      if (!preview) return download(html);
      if (popup.closed) return;
      const doc = popup.document;
      doc.open();
      doc.write(html);
      doc.close();
      const controls = doc.createElement('nav');
      controls.className = 'controls';
      const print = doc.createElement('button');
      print.textContent = t('Print / Save as PDF');
      print.onclick = () => popup.print();
      const save = doc.createElement('a');
      save.textContent = t('Download selected report');
      save.href = popup.URL.createObjectURL(new Blob([html], {type:'text/html;charset=utf-8'}));
      save.download = 'carception-vehicle-report.html';
      controls.append(print,save);
      doc.body.prepend(controls);
    } catch (error) {
      if (popup && !popup.closed) popup.close();
      throw error;
    }
  }

  return {build, open};
})();
