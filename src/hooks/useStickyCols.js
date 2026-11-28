import { useCallback, useRef } from 'react';

// Phần khung bảng tối đa mà các cột dính được chiếm; còn lại để kéo xem các cột kỳ / ngày.
const TY_LE_TOI_DA = 0.65;

/**
 * Cố định các cột đầu của bảng rộng khi kéo ngang (28/11/2026, Báo cáo doanh thu: DT Tháng, DT Ngày).
 *
 * Gắn `ref` trả về vào <table className="custom-table sticky-cols">. Hook đo bề rộng THẬT của 4 ô tiêu đề đầu
 * (Mã Client · Client · SALE · Tổng lũy kế) và bề rộng KHUNG cuộn của bảng, rồi ghi lên bảng:
 *   --sc-1..--sc-4 : `left` của từng cột khi dính cả 4 (cột 1 = 0, cột 2 = rộng cột 1, ...).
 *   --sc-m4        : `left` của cột 4 khi chỉ dính cột 1 + 4 (= rộng cột 1).
 *   data-sticky    : 'full'   — 4 cột dính, khi tổng bề rộng của chúng <= 65% khung;
 *                    'narrow' — chỉ Mã Client + Tổng lũy kế dính (Client / SALE trượt xuống dưới cột Tổng);
 *                    'first'  — chỉ Mã Client dính (khung quá hẹp, vd điện thoại).
 * Chọn theo KHUNG chứ không theo màn hình: màn 1024px có thanh menu thì khung bảng chỉ còn ~690px, 4 cột dính (~730px) che hết.
 * Đo thay vì đặt cứng bề rộng: tên khách dài làm cột Client rộng hơn minWidth, đặt cứng thì cột dính sau sẽ đè lệch.
 * Dùng callback ref (không phải useEffect) vì bảng bị gỡ / gắn lại khi đổi kiểu xem hoặc khi TableState đang tải.
 */
export function useStickyCols(count = 4) {
  const roRef = useRef(null);
  return useCallback((table) => {
    if (roRef.current) { roRef.current.disconnect(); roRef.current = null; }
    if (!table) return;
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
      // Dòng TỔNG CỘNG dính ngay dưới tiêu đề: CSS cũ đặt cứng top 38px (31px khi "Gọn"), nhưng tiêu đề cột ngày / tuần có 2 dòng
      // (~59px) nên dòng tổng bị tiêu đề che mất một nửa khi cuộn dọc. Lấy chiều cao tiêu đề thật.
      table.style.setProperty('--sc-top', table.tHead.getBoundingClientRect().height + 'px');
      const rong = khung ? khung.clientWidth : 0;
      const kieu = !rong ? 'full'
        : left <= rong * TY_LE_TOI_DA ? 'full'
        : w[0] + w[count - 1] <= rong * TY_LE_TOI_DA ? 'narrow'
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
  }, [count]);
}
