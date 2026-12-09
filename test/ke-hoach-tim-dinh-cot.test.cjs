/**
 * ke-hoach-tim-dinh-cot.test.cjs — 09/12/2026:
 *  - Kế hoạch SOP › Xem SOP: ô tìm theo mã / tên để xem theo sản phẩm (thẻ doanh thu + dòng tổng theo mã đang lọc).
 *  - Kế hoạch kinh doanh › Xem kế hoạch: cố định cột Tháng → Done khi kéo ngang (useStickyCols(7) + CSS .sc7).
 *   node test/ke-hoach-tim-dinh-cot.test.cjs
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = (f) => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
let pass = 0, fail = 0;
function check(ten, dk, them) {
  if (dk) { pass++; console.log('  OK   ' + ten); } else { fail++; console.log('  FAIL ' + ten + (them === undefined ? '' : '  -> ' + JSON.stringify(them))); }
}

(async () => {
  console.log('--- Xem SOP: tìm theo mã / tên ---');
  const sop = SRC('components/sop/SopViewPanel.jsx');
  check('có ô tìm (mã SKU / tên) + nút xoá; gõ thì về trang 1', /placeholder="Tìm theo mã SKU hoặc tên sản phẩm…"/.test(sop) && /setSearchTerm\(e\.target\.value\); setPage\(1\)/.test(sop) && /aria-label="Xoá tìm kiếm"/.test(sop));
  check('lọc không phân biệt dấu / hoa thường qua chuanTim + khopBatKy(sku, name), có debounce', /chuanTim\(useDebouncedValue\(searchTerm\)\)/.test(sop) && /khopBatKy\(q, r\.sku, r\.name\)/.test(sop));
  check('sắp xếp, phân trang, dòng tổng, thẻ doanh thu đều theo các mã đang lọc', /useTableSort\(shownRows, cols\)/.test(sop) && /totalItems=\{shownRows\.length\}/.test(sop) &&
    /shownRows\.reduce\(\(sum, r\) => sum \+ \(r\.sl\[i\] \|\| 0\) \* \(r\.price/.test(sop) && /fmtNum\(shownRows\.reduce/.test(sop));
  check('báo số mã khớp / tổng và dòng "không có mã nào khớp"', /mã SKU khớp tìm kiếm\./.test(sop) && /Không có mã nào khớp/.test(sop));
  check('Xuất Excel vẫn xuất toàn bộ kế hoạch (rows, không phải shownRows)', /const exportRows = rows\.map/.test(sop) && /không theo ô tìm/.test(sop));
  check('hook gọi trước mọi return sớm (không vi phạm thứ tự hook)', sop.indexOf('useDebouncedValue(searchTerm)') < sop.indexOf('if (isLoading || loadError'));
  const { chuanTim, khopBatKy } = await import(require('url').pathToFileURL(path.join(ROOT, 'src', 'utils', 'searchText.js')).href);
  const rows = [{ sku: 'KAE-S16', name: 'Máy lọc nước Karofi' }, { sku: 'LT-001', name: 'Lõi lọc thô' }];
  const loc = (t) => rows.filter((r) => khopBatKy(chuanTim(t), r.sku, r.name)).map((r) => r.sku).join();
  check('ví dụ: "loi loc" ra Lõi lọc thô; "kae" ra KAE-S16; "LỌC" ra cả hai', loc('loi loc') === 'LT-001' && loc('kae') === 'KAE-S16' && loc('LỌC') === 'KAE-S16,LT-001', [loc('loi loc'), loc('kae'), loc('LỌC')]);

  console.log('--- Xem kế hoạch: cố định Tháng → Done ---');
  const sp = SRC('components/salesplan/SalesPlanViewPanel.jsx');
  check('bảng gắn sticky-cols sc7 + useStickyCols(7, hep Tháng · Search Code · Done)', /<table className="custom-table sticky-cols sc7" ref=\{stickyRef\}>/.test(sp) && /useStickyCols\(7, \{ hep: \[0, 1, 6\]/.test(sp));
  const ths = (sp.match(/<SortableTh col="(\w+)"/g) || []).map((m) => m.split('"')[1]);
  check('7 cột đầu đúng thứ tự: Tháng, Search Code, Khách hàng, SALE, Plan KPI, Plan update, Done', ths.slice(0, 7).join() === 'month,searchCode,clientName,sale,planKpi,planUpdate,done', ths);
  const tong = /<tr className="top-summary-row">([\s\S]*?)<\/tr>/.exec(sp)[1];
  check('dòng tổng không còn colSpan (ô dính đếm theo thứ tự): ô 5–7 = Plan KPI, Plan update, Done', !/colSpan=/.test(tong) &&
    (tong.match(/<td\b/g) || []).length >= 7 && /totals\.done/.test(tong.split(/<td\b/).slice(7, 8).join('')), tong.split(/<td\b/).slice(5, 8));

  const css = SRC('index.css');
  check('CSS .sc7: full dính 1–7 (left --sc-5..7), hep dính 2 + 7 (left --sc-h2 / --sc-h7), bóng mép ở cột Done', /\.sc7\[data-sticky="full"\] tr > :nth-child\(-n\+7\)/.test(css) &&
    /\.sc7\[data-sticky="full"\] tr > :nth-child\(7\) \{ left: var\(--sc-7/.test(css) && /\.sc7\[data-sticky="hep"\] tr > :nth-child\(7\) \{ left: var\(--sc-h7/.test(css) &&
    /\.sc7\[data-sticky="hep"\] tr > :nth-child\(2\) \{ left: var\(--sc-h2/.test(css) && /\.sc7\[data-sticky="full"\] tr > :nth-child\(4\) \{ box-shadow: none; \}/.test(css) &&
    /\.sc7\[data-sticky\] thead th:nth-child\(-n\+7\) \{ z-index: 30; background: var\(--th-bg\)/.test(css) && /\.sc7\[data-sticky\] tr\.top-summary-row > td:nth-child\(-n\+7\) \{ z-index: 22/.test(css));

  // Chạy hook thật với bảng giả (thay react bằng stub: useCallback trả nguyên hàm).
  const hookSrc = SRC('hooks/useStickyCols.js').replace(/^import [^\n]*\n/, 'const useCallback = (f) => f; const useRef = (v) => ({ current: v });\n');
  const { useStickyCols } = await import('data:text/javascript,' + encodeURIComponent(hookSrc));
  function bang(rongCot, rongKhung) {
    const vars = {};
    const cells = rongCot.map((w) => ({ getBoundingClientRect: () => ({ width: w }) }));
    return { vars, dataset: {}, style: { setProperty: (k, v) => { vars[k] = v; } }, parentElement: { clientWidth: rongKhung },
      tHead: { rows: [{ cells }], getBoundingClientRect: () => ({ height: 40 }) } };
  }
  const COT = [110, 130, 220, 130, 120, 130, 120, 120, 110]; // 7 cột dính = 960px
  const ref7 = useStickyCols(7, { hep: [0, 1, 6], tyLe: 0.75 });
  const t1 = bang(COT, 1600); ref7(t1);
  check('khung 1600px: dính cả 7, left cột Done = tổng 6 cột trước (840px)', t1.dataset.sticky === 'full' && t1.vars['--sc-7'] === '840px' && t1.vars['--sc-5'] === '590px', [t1.dataset, t1.vars]);
  const t2 = bang(COT, 1100); ref7(t2);
  check('khung 1100px: kiểu hep — Tháng · Search Code · Done, Done dính ở 240px', t2.dataset.sticky === 'hep' && t2.vars['--sc-h1'] === '0px' && t2.vars['--sc-h2'] === '110px' && t2.vars['--sc-h7'] === '240px', [t2.dataset, t2.vars]);
  const t3 = bang(COT, 300); ref7(t3);
  check('khung 300px (điện thoại): chỉ Tháng', t3.dataset.sticky === 'first', t3.dataset);
  const ref4 = useStickyCols(4);
  const t4 = bang([120, 300, 100, 140], 700); ref4(t4);
  check('Báo cáo DT (4 cột, không hep) giữ nguyên: khung 700px -> narrow', t4.dataset.sticky === 'narrow' && t4.vars['--sc-m4'] === '120px', [t4.dataset, t4.vars]);

  console.log('\n' + pass + ' đạt, ' + fail + ' lỗi');
  process.exit(fail ? 1 : 0);
})();
