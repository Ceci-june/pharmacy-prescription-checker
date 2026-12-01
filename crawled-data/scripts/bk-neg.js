// Các mục kiểm tra phải biết TRƯỢT. Dựng sẵn tình huống sai rồi soi trạng thái trả về.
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
    const luu = JSON.stringify(S.rxBK), luuC = JSON.stringify(UD.circulars), luuI = JSON.stringify(S.rxItems);
    // eslint-disable-next-line no-eval
    eval(js);
    const x = bkChecks(S.rxBK).find(k => k.nhan === nhan);
    const ra = { tt:x.tt, ct:x.ct };
    // JSON.parse trả Date về dạng chuỗi — phải dựng lại, nếu không cảnh sau vỡ.
    S.rxBK = JSON.parse(luu);
    S.rxBK.batDau = S.rxBK.batDau ? new Date(S.rxBK.batDau) : null;
    S.rxBK.ketThuc = S.rxBK.ketThuc ? new Date(S.rxBK.ketThuc) : null;
    UD.circulars = JSON.parse(luuC); S.rxItems = JSON.parse(luuI);
    return ra;
  }, [js, nhan]).then(r => console.log((ten + ' ').padEnd(44, '.') + ' ' + r.tt.toUpperCase() + ' | ' + r.ct.slice(0, 110)) || r);

  const r = [];
  r.push(['kham 3 phut -> phai SAI', await canh('khám 3 phút',
    "S.rxBK.ketThuc = new Date(new Date(S.rxBK.batDau).getTime() + 3*60000); S.rxBK.batDau = new Date(S.rxBK.batDau);",
    'Thời gian khám'), 'xau']);
  r.push(['kham 6 phut -> phai DAT', await canh('khám đúng 6 phút',
    "S.rxBK.ketThuc = new Date(new Date(S.rxBK.batDau).getTime() + 6*60000); S.rxBK.batDau = new Date(S.rxBK.batDau);",
    'Thời gian khám'), 'ok']);
  r.push(['co thuoc lao ma ma DT 1.2 -> phai SAI', await canh('đơn có thuốc chống lao nhưng mã 1.2',
    "S.rxItems.push({id:'lao', drug:{name:'Turbe', ing:'Rifampicin', cls:'Chống lao', dose:'', ci:'', caut:'', icd:''}});",
    'Mã đối tượng đến KBCB'), 'xau']);
  r.push(['ma DT 7 cho thuoc thuong -> phai SAI', await canh('mã 7 cho thuốc thường',
    "S.rxBK.maDT = '7';", 'Mã đối tượng đến KBCB'), 'xau']);
  r.push(['ICD thuoc khong khop chan doan -> phai SAI', await canh('ICD thuốc lệch chẩn đoán',
    "S.rxBK.thuoc.forEach(t => { if (t.drug) t.drug = Object.assign({}, t.drug, {icd:'J45.9'}); });"
    + "S.rxItems = S.rxBK.thuoc.filter(t=>t.drug).map(t=>({id:t.ten, drug:t.drug}));",
    'Đối chiếu ICD & Chỉ định'), 'xau']);
  r.push(['ICD thuoc khop I10 -> phai DAT', await canh('ICD thuốc khớp chẩn đoán',
    "S.rxBK.thuoc = S.rxBK.thuoc.filter(t=>t.drug && !t.lech);"
    + "S.rxBK.thuoc.forEach(t => { t.drug = Object.assign({}, t.drug, {icd:'I10'}); });",
    'Đối chiếu ICD & Chỉ định'), 'ok']);
  r.push(['>30 ngay, chua nap Phu luc VII -> CHU Y', await canh('>30 ngày, chưa có Phụ lục VII',
    "S.rxBK.thuoc = [S.rxBK.thuoc.find(t=>/Atorva/i.test(t.ten))]; S.rxBK.thuoc[0].sl = 90;",
    'Số ngày dùng & TT 26/2025'), 'luu']);
  r.push(['>30 ngay, I10 CO trong Phu luc VII -> DAT', await canh('>30 ngày, I10 có trong Phụ lục VII',
    "S.rxBK.thuoc = [S.rxBK.thuoc.find(t=>/Atorva/i.test(t.ten))]; S.rxBK.thuoc[0].sl = 90;"
    + "UD.circulars = [{id:'x', name:'Phụ lục VII TT 26/2025', body:'I10 Tăng huyết áp; E11 Đái tháo đường'}];",
    'Số ngày dùng & TT 26/2025'), 'ok']);
  r.push(['>30 ngay, chan doan KHONG trong Phu luc VII -> SAI', await canh('>30 ngày, chẩn đoán ngoài danh mục',
    "S.rxBK.thuoc = [S.rxBK.thuoc.find(t=>/Atorva/i.test(t.ten))]; S.rxBK.thuoc[0].sl = 90;"
    + "UD.circulars = [{id:'x', name:'Phụ lục VII TT 26/2025', body:'J45 Hen phế quản'}];",
    'Số ngày dùng & TT 26/2025'), 'xau']);

  console.log();
  let hong = 0;
  for (const [ten, got, mong] of r) {
    const ok = got.tt === mong;
    if (!ok) { hong++; console.log('TRUOT: ' + ten + ' -> nhan duoc ' + got.tt + ', mong ' + mong); }
  }
  console.log(hong ? hong + ' canh sai' : 'tat ca ' + r.length + ' canh dung');
  console.log('loi JS:', errs.length ? errs : 'khong co');
  await b.close();
  process.exit(hong || errs.length ? 1 : 0);
})();
