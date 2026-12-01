// Nạp bảng kê .rtf thật vào tab Kiểm tra đơn và đọc lại 6 mục kiểm tra.
const { chromium } = require('./node_modules/playwright');
const VIEWER = process.argv[2], RTF = process.argv[3];
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext()).newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('console', m => m.type() === 'error' && errs.push('console: ' + m.text()));
  p.on('dialog', d => { errs.push('ALERT: ' + d.message()); d.accept(); });
  await p.goto('file://' + VIEWER.split('/').map(encodeURIComponent).join('/'));
  await p.click('.tab[data-tab="rx"]');

  const fc = p.waitForEvent('filechooser');
  await p.click('.drop');
  await (await fc).setFiles(RTF);
  await p.waitForTimeout(1500);

  const bk = await p.evaluate(() => S.rxBK && ({
    batDau: String(S.rxBK.batDau), ketThuc: String(S.rxBK.ketThuc),
    maDT: S.rxBK.maDT, icdChinh: S.rxBK.icdChinh, icdKem: S.rxBK.icdKem,
    dxChinh: S.rxBK.dxChinh,
    thuoc: S.rxBK.thuoc.map(t => ({ ten:t.ten, sl:t.sl, dvt:t.dvt, khop:(t.drug||{}).name || null })),
  }));
  console.log('--- đọc được từ file ---');
  console.log(JSON.stringify(bk, null, 1));

  const kq = await p.evaluate(() => bkChecks(S.rxBK).map(x => ({
    icon: {ok:'OK', xau:'SAI', luu:'LUU'}[x.tt], nhan:x.nhan, ct:x.ct, chiTiet:x.chiTiet })));
  console.log('--- 6 muc kiem tra ---');
  for (const x of kq) {
    console.log('[' + x.icon + '] ' + x.nhan + ': ' + x.ct);
    if (x.chiTiet) x.chiTiet.forEach(d => console.log('        ' + d.slice(0, 150)));
  }
  const man = await p.locator('.card:has-text("Kết quả kiểm tra bảng kê")').count();
  console.log('--- the ket qua hien tren man hinh:', man, '---');
  console.log('loi JS:', errs.length ? errs : 'khong co');
  await b.close();
  process.exit(errs.length || !man ? 1 : 0);
})();
