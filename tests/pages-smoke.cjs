// Run with Node and Playwright installed. All garage data here is synthetic.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const docs = path.resolve(__dirname, '../docs');
const mount = '/test-garage/';
const types = {'.js':'text/javascript', '.html':'text/html', '.css':'text/css', '.png':'image/png', '.gz':'application/gzip'};

async function serve(req, res) {
  const request = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(docs, request.slice(mount.length) || 'index.html');
  if (req.method !== 'GET' || !request.startsWith(mount) || !file.startsWith(docs + path.sep)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await fs.readFile(file);
    res.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream'}).end(data);
  } catch { res.writeHead(404).end(); }
}

async function verify(browser, origin) {
  const context = await browser.newContext();
  const failures = [];
  context.on('page', tab => tab.on('pageerror', err => failures.push(err.message)));
  context.on('response', r => { if (r.status() >= 400) failures.push(r.status() + ' ' + r.url()); });
  await context.route(/^https?:/, route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    failures.push('External resource: ' + route.request().url());
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7500);
  page.on('console', message => { if (message.type() === 'error') failures.push(message.text()); });
  await page.goto(origin + mount);
  const click = selector => page.locator(selector).click();
  const fill = (selector, value) => page.locator(selector).fill(value);
  await click('[data-add-car]');
  await fill('#f-name', 'Test hatchback');
  await click('#import-vehicle-document');
  await fill('#f-teil_text', 'D.1 Opel\nD.3 Test Hatch\nP.1 1398\nP.2 70\nP.3 BENZIN');
  await click('#submit-modal');
  await page.getByText('Review Teil I suggestions', {exact:true}).waitFor();
  await click('#submit-modal');
  assert.equal(await page.locator('#f-power_kw').inputValue(), '70');
  assert.equal(await page.locator('#f-engine_cc').inputValue(), '1398');
  assert.equal(await page.locator('#f-name').inputValue(), 'Test hatchback');
  await click('#submit-modal');
  await click('[data-open-car]');
  await click('.vehicle-tabs [data-tab="history"]');
  await click('[data-history-category="Fuel"]');
  await click('[data-entry-category="Fuel"]');
  await fill('#f-liters','30');
  await fill('#f-unit_price','2');
  await fill('#f-distance','400');
  await click('#submit-modal');
  await page.getByText('Fuel fill-up', {exact:true}).waitFor();
  await click('.vehicle-tabs [data-tab="analytics"]');
  assert.match(await page.locator('main').innerText(), /7[,.]5 L\/100 km/);
  await page.reload();
  await page.getByText('Fuel insights', {exact:true}).waitFor();

  // An image with clear synthetic field values doubles as a photo and OCR fixture.
  const image = Buffer.from(await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200; canvas.height = 650;
    const c = canvas.getContext('2d');
    c.fillStyle = 'white'; c.fillRect(0,0,1200,650);
    c.fillStyle = 'black'; c.font = '44px Arial';
    ['D.1 OPEL','D.3 TEST HATCH','P.1 1398','P.2 70','P.3 BENZIN','R BLAU'].forEach((line,i)=>c.fillText(line,50,80+i*80));
    return canvas.toDataURL('image/png').split(',')[1];
  }), 'base64');
  const fixture = {name:'synthetic-vehicle.png', mimeType:'image/png', buffer:image};
  await click('.vehicle-tabs [data-tab="overview"]');
  await click('[data-photo="front"]');
  await page.locator('#file').setInputFiles(fixture);
  await click('#submit-modal');
  await page.waitForFunction(()=> document.querySelector('.photo-slot img')?.naturalWidth > 0);
  const original = context.waitForEvent('page');
  await click('.photo-slot a');
  const asset = await original;
  await asset.waitForFunction(()=> document.querySelector('#file-view img')?.naturalWidth === 1200);
  assert.equal(await asset.title(), 'synthetic-vehicle.png · Carception');

  await click('[data-edit-car]');
  await click('#import-vehicle-document');
  await page.locator('#teil-photo').setInputFiles(fixture);
  await click('#submit-modal');
  try {
    await page.getByText('Review Teil I suggestions', {exact:true}).waitFor({timeout:45000});
  } catch (error) {
    throw Error('Photo OCR failed: ' + (await page.locator('#form-error').textContent()) + ' | ' + failures.join(', ') + ' | ' + error.message);
  }
  assert.ok(await page.locator('input[name="use"][value="engine_cc"]').count());
  await click('#cancel-modal');
  await click('#cancel-modal');
  await click('[data-report-car]');
  await click('#report-none');
  assert.ok(await page.locator('#report-preview').isDisabled());
  for (const section of ['photos','fuel']) await page.locator('[name="report_section"][value="'+section+'"]').check();
  const previewEvent = context.waitForEvent('page');
  await click('#report-preview');
  const preview = await previewEvent;
  await preview.getByRole('button',{name:'Print / Save as PDF'}).waitFor();
  assert.match(await preview.locator('main').innerText(), /Fuel fill-up/);
  assert.doesNotMatch(await preview.locator('main').innerText(), /Maintenance settings/);
  await preview.waitForFunction(()=> document.querySelector('figure img')?.naturalWidth === 1200);
  const pdf = await preview.pdf({format:'A4'});
  assert.equal(pdf.toString('ascii', 0, 4), '%PDF');
  const reportEvent = page.waitForEvent('download');
  await click('#report-download');
  const report = await fs.readFile(await (await reportEvent).path(), 'utf8');
  assert.match(report,/data:image\/png;base64,/);
  assert.doesNotMatch(report,/<script\b|\/api\//);
  await click('#cancel-modal');

  await click('[data-nav="settings"]');
  const backupEvent = page.waitForEvent('download');
  await click('[data-backup="current"]');
  const exported = JSON.parse(await fs.readFile(await (await backupEvent).path(),'utf8'));
  assert.equal(exported.version,1);
  assert.equal(exported.records[0].amount,60);
  assert.equal(exported.documents[0].content,image.toString('base64'));
  async function restore(backup) {
    await click('#restore');
    await page.locator('#backup-file').setInputFiles({name:'test-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
    await page.locator('#modal-form input[type="checkbox"]').check();
    await click('#submit-modal');
  }
  const invalid = structuredClone(exported);
  invalid.records[0].car_id = 'missing-id';
  await restore(invalid);
  await page.getByRole('alert').filter({hasText:'Missing vehicle'}).waitFor();
  await click('#cancel-modal');
  const imported = structuredClone(exported);
  imported.cars[0].name='Restored test car';
  await restore(imported);
  await page.getByRole('heading', {name:/Restored test car/}).waitFor();
  await click('[data-nav="settings"]');
  const previousEvent = page.waitForEvent('download');
  await click('[data-backup="previous"]');
  const previous = JSON.parse(await fs.readFile(await (await previousEvent).path(), 'utf8'));
  assert.deepEqual(previous,exported);
  await context.close();
  assert.deepEqual(failures, []);
}

(async () => {
  const server = http.createServer(serve);
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser = await chromium.launch({executablePath:process.env.CARCEPTION_BROWSER || undefined});
    await verify(browser,'http://127.0.0.1:'+server.address().port);
    console.log('Passed static-site garage, OCR, analytics, photos, print, exports and restore checks.');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(err=>{console.error(err); process.exitCode=1;});
