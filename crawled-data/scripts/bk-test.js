// Nạp bảng kê .rtf thật vào tab Kiểm tra đơn: phải đi đúng luồng kiểm tương tác như đơn
// chụp ảnh, cộng thêm 2 mục hành chính (giờ khám, mã đối tượng) mà chỉ bảng kê mới có.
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
    thuoc: S.rxBK.thuoc.map(t => ({ ten:t.ten, sl:t.sl, dvt:t.dvt, khop:(t.drug||{}).name || null, lech:!!t.lech })),
  }));
  console.log('--- đọc được từ file ---');
  console.log(JSON.stringify(bk, null, 1));

  const kq = await p.evaluate(() => bkChecks(S.rxBK).map(x => ({
    icon: {ok:'OK', xau:'SAI', luu:'LUU'}[x.tt], nhan:x.nhan, ct:x.ct })));
  console.log('--- 2 muc hanh chinh ---');
  for (const x of kq) console.log('[' + x.icon + '] ' + x.nhan + ': ' + x.ct);

  // Luồng kiểm đơn dùng chung với ảnh: mọi dòng thuốc trên bảng kê đều phải vào
  // S.rxItems (thuốc không có trong Danh mục thì vào dạng tên thô), và phần dò
  // tương tác / trùng hoạt chất phải chạy trên đó.
  const don = await p.evaluate(() => ({
    soDongBangKe: S.rxBK.thuoc.length,
    soMuc: S.rxItems.length,
    khongCoTrongDanhMuc: S.rxItems.filter(x => !x.drug).map(x => x.raw),
    lechHamLuong: S.rxItems.filter(x => x.lech).map(x => x.raw + ' -> ' + x.drug.name),
    tuongTac: rxInteractions().map(t => t.rule.sev + ': ' + t.d1.name + ' + ' + t.d2.name),
    trungHoatChat: rxDupes().map(d => d.shared.join(',') + ': ' + d.a + ' + ' + d.b),
  }));
  console.log('--- luong kiem don (dung chung voi anh) ---');
  console.log(JSON.stringify(don, null, 1));

  const theHC = await p.locator('.card:has-text("Kiểm tra hành chính trên bảng kê")').count();
  const theDon = await p.locator('.card:has-text("Thuốc trong đơn")').count();
  const hopCanhBao = await p.locator('.warnbox').count();
  console.log('--- tren man hinh: the hanh chinh', theHC, '| the Thuoc trong don', theDon, '| warnbox', hopCanhBao, '---');

  const hong = [];
  if (kq.length !== 2) hong.push('bkChecks phai tra dung 2 muc, nhan duoc ' + kq.length);
  if (don.soMuc !== don.soDongBangKe) hong.push('S.rxItems (' + don.soMuc + ') khong phu het dong bang ke (' + don.soDongBangKe + ')');
  if (!theHC) hong.push('khong thay the Kiem tra hanh chinh');
  if (!theDon) hong.push('khong thay the Thuoc trong don');
  if (!hopCanhBao) hong.push('khong thay hop canh bao nao cua luong kiem don');
  if (hong.length) hong.forEach(x => console.log('TRUOT: ' + x));
  console.log('loi JS:', errs.length ? errs : 'khong co');
  await b.close();
  process.exit(errs.length || hong.length ? 1 : 0);
})();
