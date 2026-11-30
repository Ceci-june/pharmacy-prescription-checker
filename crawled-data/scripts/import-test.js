// Đúng thao tác người dùng kể: XOÁ HẾT Danh mục rồi NẠP LẠI từ Excel — rồi nạp thêm lần
// nữa, vì lặp lại thao tác mới là chỗ nhân bản.
//
// Nạp Excel phải GỘP: dòng trùng tên (hoặc trùng mã) thì cập nhật, không nối thêm dòng mới.
// Nối đuôi thì nạp lại chính file của mình là nhân đôi danh mục lẫn mã, bản lưu phình lên
// vài MB rồi trình duyệt từ chối lưu — đúng lỗi đã gặp trên bản đóng gói exe.
const { chromium } = require('./node_modules/playwright');
const VIEWER = process.argv[2], XLSX = process.argv[3];
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext()).newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('console', m => m.type() === 'error' && errs.push('console: ' + m.text()));
  p.on('dialog', d => d.accept());
  await p.goto('file://' + VIEWER.split('/').map(encodeURIComponent).join('/'));

  const do2 = () => p.evaluate(() => {
    const dem = a => { const m = {}; for (const r of a) m[r.code || r.name] = (m[r.code || r.name] || 0) + 1;
                       return Object.values(m).filter(n => n > 1).length; };
    return {
      thuoc: UD.drugs.length, thuocTrung: dem(UD.drugs), lsOK,
      icd: (UD.codes.icd || []).length, icdTrung: dem(UD.codes.icd || []),
      pl3: (UD.codes.pl3 || []).length, yhct: (UD.codes.yhct || []).length,
      kyTu: (localStorage.getItem('gdd.userdata.v1') || '').length,
      MB: +(((localStorage.getItem('gdd.userdata.v1') || '').length * 2) / 1048576).toFixed(2),
    };
  });
  console.log('mở lên        :', JSON.stringify(await do2()));

  await p.evaluate(() => { UD.drugs = []; UD.circulars = []; UD.inters = []; udSave(); });
  console.log('xoá hết       :', JSON.stringify(await do2()));

  await p.click('.tab[data-tab="catalog"]');
  const fc = p.waitForEvent('filechooser');
  await p.click('.btn:has-text("Nạp từ Excel")');
  await (await fc).setFiles(XLSX);
  await p.waitForTimeout(4000);
  const mot = await do2(); console.log('nạp lại Excel :', JSON.stringify(mot));

  const fc2 = p.waitForEvent('filechooser');
  await p.click('.btn:has-text("Nạp từ Excel")');
  await (await fc2).setFiles(XLSX);
  await p.waitForTimeout(4000);
  const hai = await do2(); console.log('nạp LẦN HAI  :', JSON.stringify(hai));

  await p.reload(); await p.waitForTimeout(500);
  const sau = await do2(); console.log('tải lại trang :', JSON.stringify(sau));

  const banner = (await p.locator('.warn, .note, .empty2').allTextContents())
    .filter(t => /lưu cục bộ/.test(t));
  console.log('băng cảnh báo :', banner.length ? banner : 'không có');
  console.log('lỗi JS        :', errs.length ? errs.slice(0,3) : 'không có');
  await b.close();

  const hong = errs.length || banner.length
    || mot.thuoc !== 178 || mot.thuocTrung || mot.icdTrung || mot.icd !== 15844 || !mot.lsOK
    || JSON.stringify(hai) !== JSON.stringify(mot)       // nạp lần hai không được đổi gì
    || JSON.stringify(sau) !== JSON.stringify(mot)       // tải lại trang cũng vậy
    || mot.MB > 0.5;                                     // lưu phần khác, không lưu nguyên
  process.exit(hong ? 1 : 0);
})();
