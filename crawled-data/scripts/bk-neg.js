// Hai mục kiểm tra trên bảng kê phải biết TRƯỢT. Dựng sẵn tình huống sai rồi soi trạng thái trả về.
const { chromium } = require('./node_modules/playwright');
const VIEWER = process.argv[2], RTF = process.argv[3];
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext()).newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('dialog', d => d.accept());
  await p.goto('file://' + VIEWER.split('/').map(encodeURIComponent).join('/'));
  await p.click('.tab[data-tab="rx"]');
  const fc = p.waitForEvent('filechooser');
  await p.click('.drop');
  await (await fc).setFiles(RTF);
  await p.waitForTimeout(1500);

  const canh = (ten, js, nhan) => p.evaluate(([js, nhan]) => {
    const luu = JSON.stringify(S.rxBK), luuI = JSON.stringify(S.rxItems);
    // eslint-disable-next-line no-eval
    eval(js);
    const x = bkChecks(S.rxBK).find(k => k.nhan === nhan);
    const ra = { tt:x.tt, ct:x.ct };
    // JSON.parse trả Date về dạng chuỗi — phải dựng lại, nếu không cảnh sau vỡ.
    S.rxBK = JSON.parse(luu);
    S.rxBK.batDau = S.rxBK.batDau ? new Date(S.rxBK.batDau) : null;
    S.rxBK.ketThuc = S.rxBK.ketThuc ? new Date(S.rxBK.ketThuc) : null;
    S.rxItems = JSON.parse(luuI);
    return ra;
  }, [js, nhan]).then(r => console.log((ten + ' ').padEnd(46, '.') + ' ' + r.tt.toUpperCase() + ' | ' + r.ct.slice(0, 110)) || r);

  const LAO = n => "S.rxItems.push({id:'lao', drug:" + JSON.stringify(n) + "});";
  const r = [];
  r.push(['kham 3 phut -> phai SAI', await canh('khám 3 phút',
    "S.rxBK.ketThuc = new Date(new Date(S.rxBK.batDau).getTime() + 3*60000); S.rxBK.batDau = new Date(S.rxBK.batDau);",
    'Thời gian khám'), 'xau']);
  r.push(['kham 5 phut -> phai SAI', await canh('khám 5 phút',
    "S.rxBK.ketThuc = new Date(new Date(S.rxBK.batDau).getTime() + 5*60000); S.rxBK.batDau = new Date(S.rxBK.batDau);",
    'Thời gian khám'), 'xau']);
  r.push(['kham dung 6 phut -> phai DAT', await canh('khám đúng 6 phút',
    "S.rxBK.ketThuc = new Date(new Date(S.rxBK.batDau).getTime() + 6*60000); S.rxBK.batDau = new Date(S.rxBK.batDau);",
    'Thời gian khám'), 'ok']);
  r.push(['khong doc duoc gio -> CHU Y', await canh('không đọc được giờ',
    "S.rxBK.ketThuc = null;", 'Thời gian khám'), 'luu']);

  r.push(['thuoc thuong + ma 1.2 -> phai DAT', await canh('thuốc thường, mã 1.2',
    "0;", 'Mã đối tượng đến KBCB'), 'ok']);
  r.push(['thuoc thuong + ma 7 -> phai SAI', await canh('thuốc thường, mã 7',
    "S.rxBK.maDT = '7';", 'Mã đối tượng đến KBCB'), 'xau']);
  r.push(['co thuoc lao (nhom duoc ly) + ma 1.2 -> phai SAI', await canh('thuốc chống lao theo Nhóm dược lý, mã 1.2',
    LAO({name:'Turbe', ing:'', cls:'Thuốc chống lao'}), 'Mã đối tượng đến KBCB'), 'xau']);
  r.push(['co thuoc lao (chi co hoat chat) + ma 1.2 -> phai SAI', await canh('thuốc chống lao chỉ nhận ra qua hoạt chất, mã 1.2',
    LAO({name:'Turbezid', ing:'Rifampicin, Isoniazid, Pyrazinamid', cls:''}), 'Mã đối tượng đến KBCB'), 'xau']);
  r.push(['co thuoc lao + ma 7 -> phai DAT', await canh('thuốc chống lao, mã 7',
    "S.rxBK.maDT = '7';" + LAO({name:'Turbezid', ing:'Rifampicin, Isoniazid', cls:''}),
    'Mã đối tượng đến KBCB'), 'ok']);
  r.push(['khang sinh thuong khong bi coi la thuoc lao', await canh('Levofloxacin không bị coi là thuốc lao',
    LAO({name:'Levofloxacin 500mg', ing:'Levofloxacin', cls:'Kháng sinh quinolon'}),
    'Mã đối tượng đến KBCB'), 'ok']);
  r.push(['khong doc duoc ma DT -> CHU Y', await canh('không đọc được mục (11)',
    "S.rxBK.maDT = '';", 'Mã đối tượng đến KBCB'), 'luu']);

  // Mục 3-6 đã bỏ: thuốc / tương tác / CCĐ đi chung luồng kiểm đơn như khi dán ảnh.
  const soMuc = await p.evaluate(() => bkChecks(S.rxBK).length);
  r.push(['chi con dung 2 muc tren bang ke', { tt: soMuc === 2 ? 'ok' : 'xau', ct:'bkChecks trả ' + soMuc + ' mục' }, 'ok']);
  console.log(('chỉ còn 2 mục bảng kê ').padEnd(46, '.') + ' ' + soMuc + ' mục');

  console.log();
  let hong = 0;
  for (const [ten, got, mong] of r) {
    if (got.tt !== mong) { hong++; console.log('TRUOT: ' + ten + ' -> nhan duoc ' + got.tt + ', mong ' + mong); }
  }
  console.log(hong ? hong + ' canh sai' : 'tat ca ' + r.length + ' canh dung');
  console.log('loi JS:', errs.length ? errs : 'khong co');
  await b.close();
  process.exit(hong || errs.length ? 1 : 0);
})();
