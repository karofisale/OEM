import { useCallback, useRef } from 'react';

// Phần khung bảng tối đa mà các cột dính được chiếm; còn lại để kéo xem các cột kỳ / ngày.
const TY_LE_TOI_DA = 0.65;

/**
 * Cố định các cột đầu của bảng rộng khi kéo ngang (28/11/2026, Báo cáo doanh thu: DT Tháng, DT Ngày).
 *
 * Gắn `ref` trả về vào <table className="custom-table sticky-cols">. Hook đo bề rộng THẬT của `count` ô tiêu đề đầu
 * (Báo cáo DT: Mã Client · Client · SALE · Tổng lũy kế) và bề rộng KHUNG cuộn của bảng, rồi ghi lên bảng:
 *   --sc-1..--sc-N : `left` của từng cột khi dính cả N (cột 1 = 0, cột 2 = rộng cột 1, ...).
 *   --sc-m4        : `left` của cột cuối khi chỉ dính cột 1 + cột cuối (= rộng cột 1) — kiểu 'narrow'.
 *   --sc-hK        : `left` của cột K ở kiểu 'hep' (chỉ khi truyền opts.hep).
 *   data-sticky    : 'full'   — N cột dính, khi tổng bề rộng của chúng <= tỷ lệ khung (mặc định 65%);
 *                    'narrow' — chỉ cột 1 + cột cuối dính (Báo cáo DT: Mã Client + Tổng lũy kế);
 *                    'hep'    — thay cho 'narrow' khi truyền opts.hep: chỉ các cột trong opts.hep dính
 *                               (09/12/2026, Kế hoạch kinh doanh: Tháng · Search Code · Done);
 *                    'first'  — chỉ cột 1 dính (khung quá hẹp, vd điện thoại).
 * opts.tyLe: tỷ lệ khung tối đa cho cột dính; opts.hep: chỉ số (từ 0, tăng dần) các cột dính ở kiểu 'hep'.
 * Chọn theo KHUNG chứ không theo màn hình: màn 1024px có thanh menu thì khung bảng chỉ còn ~690px, 4 cột dính (~730px) che hết.
 * Đo thay vì đặt cứng bề rộng: tên khách dài làm cột Client rộng hơn minWidth, đặt cứng thì cột dính sau sẽ đè lệch.
 * Dùng callback ref (không phải useEffect) vì bảng bị gỡ / gắn lại khi đổi kiểu xem hoặc khi TableState đang tải.
 * CSS: index.css (.sticky-cols cho 4 cột; thêm .sc7 cho 7 cột).
 */
export function useStickyCols(count = 4, opts) {
  const tyLe = (opts && opts.tyLe) || TY_LE_TOI_DA;
  const hepKey = opts && opts.hep ? opts.hep.join(',') : '';
  const roRef = useRef(null);
  return useCallback((table) => {
    if (roRef.current) { roRef.current.disconnect(); roRef.current = null; }
    if (!table) return;
    const hep = hepKey ? hepKey.split(',').map(Number) : null;
    const khung = table.parentElement;
    const measure = () => {
      const row = table.tHead && table.tHead.rows[0];
      if (!row || row.cells.length < count) return;
      const w = [];
      let left = 0;
      for (let i = 0; i < count; i++) {
        table.style.setProperty('--sc-' + (i + 1), left + 'px');
        w.push(row.cells[i].getBoundingClientRect().width);
        left += w[i];
      }
      table.style.setProperty('--sc-m4', w[0] + 'px');
      let hepRong = 0;
      if (hep) hep.forEach((i) => { table.style.setProperty('--sc-h' + (i + 1), hepRong + 'px'); hepRong += w[i] || 0; });
      // Dòng TỔNG CỘNG dính ngay dưới tiêu đề: CSS cũ đặt cứng top 38px (31px khi "Gọn"), nhưng tiêu đề cột ngày / tuần có 2 dòng
      // (~59px) nên dòng tổng bị tiêu đề che mất một nửa khi cuộn dọc. Lấy chiều cao tiêu đề thật.
      table.style.setProperty('--sc-top', table.tHead.getBoundingClientRect().height + 'px');
      const rong = khung ? khung.clientWidth : 0;
      const kieu = !rong ? 'full'
        : left <= rong * tyLe ? 'full'
        : hep ? (hepRong <= rong * tyLe ? 'hep' : 'first')
        : w[0] + w[count - 1] <= rong * tyLe ? 'narrow'
        : 'first';
      if (table.dataset.sticky !== kieu) table.dataset.sticky = kieu;
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(table);
    if (khung) ro.observe(khung);
    const row = table.tHead && table.tHead.rows[0];
    if (row) for (let i = 0; i < count && i < row.cells.length; i++) ro.observe(row.cells[i]);
    roRef.current = ro;
  }, [count, tyLe, hepKey]);
}
