import React, { useState, useEffect, useMemo } from 'react';
import { TrendingUp, Download, RefreshCw, Search, X } from 'lucide-react';
import * as api from '../../services/api';
import Pagination, { usePagedSlice } from '../Pagination';
import SortableTh from '../SortableTh';
import TableState from '../TableState';
import { useToast } from '../ToastProvider';
import { vnDateSlug } from '../../utils/vnDate';
import { useTableSort } from '../../hooks/useTableSort';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { chuanTim, khopBatKy } from '../../utils/searchText';

import { useDefaultPageSize } from '../../hooks/useSetting';

// Cỡ trang mặc định của màn này; Cài đặt cá nhân (st.pageSize) nếu đã chọn thì thắng.
const PAGE_SIZE_MAC_DINH = 25;
const fmtNum = (v) => (v || 0).toLocaleString('vi-VN');
const fmtMoney = (v) => (v || 0).toLocaleString('vi-VN') + ' đ';

// Read-facing forecast: tab "SOP" after the latest approval. Anyone logged in
// can see it (same tier as Orders/Products), only Admin/Creator can change it.
export default function SopViewPanel({ token, refreshTick }) {
  const PAGE_SIZE = useDefaultPageSize(PAGE_SIZE_MAC_DINH);
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [monthLabels, setMonthLabels] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [page, setPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  // 09/12/2026: tìm theo mã / tên để xem theo sản phẩm. Thẻ doanh thu + dòng tổng theo đúng các mã đang lọc.
  const [searchTerm, setSearchTerm] = useState('');
  const q = chuanTim(useDebouncedValue(searchTerm));

  const fetchView = async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const data = await api.getSopView(token);
      setRows(data.rows || []);
      setMonthLabels(data.monthLabels || []);
    } catch (err) {
      setLoadError(err.message || String(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchView(); }, [refreshTick]);

  // Sắp xếp theo cột TRƯỚC khi cắt trang (Đợt 2 / mục 3).
  const cols = useMemo(() => [
    { key: 'sku' }, { key: 'name' }, { key: 'price', type: 'number' },
    ...monthLabels.map((_, i) => ({ key: 'sl' + i, type: 'number', get: (r) => r.sl[i] }))
  ], [monthLabels]);
  const shownRows = useMemo(() => (q ? rows.filter((r) => khopBatKy(q, r.sku, r.name)) : rows), [rows, q]);
  const { rows: sortedRows, sort, onSort } = useTableSort(shownRows, cols);
  const { safePage, pageItems: pagedRows } = usePagedSlice(sortedRows, page, PAGE_SIZE);

  // SUMPRODUCT(SL x Giá bán) per month, over the FULL set — not just the visible page.
  const revenueByMonth = useMemo(() => {
    return monthLabels.map((_, i) => shownRows.reduce((sum, r) => sum + (r.sl[i] || 0) * (r.price || 0), 0));
  }, [shownRows, monthLabels]);

  // Generic export while waiting on the real MRP/SAP upload template — same
  // columns as the on-screen table, one row per SKU.
  const handleExport = async () => {
    if (!rows.length) return;
    setIsExporting(true);
    try {
      const XLSX = await import('xlsx');
      const exportRows = rows.map(r => {
        const row = { 'Mã': r.sku, 'Tên SP': r.name, 'Giá bán': r.price };
        monthLabels.forEach((label, i) => { row[label || `SL T+${i + 1}`] = r.sl[i] || 0; });
        return row;
      });
      const ws = XLSX.utils.json_to_sheet(exportRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'SOP');
      const today = vnDateSlug();
      XLSX.writeFile(wb, `SOP_${today}.xlsx`);
    } catch (err) {
      toast.error('Không xuất được file Excel: ' + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  // Tải / lỗi / rỗng dùng chung một mẫu (TableState): lỗi luôn có Thử lại, không kẹt "Đang tải…".
  if (isLoading || loadError || !rows.length) {
    return (
      <TableState
        loading={isLoading}
        error={loadError}
        isEmpty={!rows.length}
        errorPrefix="Lỗi tải bảng SOP"
        loadingLabel="Đang tải bảng SOP..."
        emptyText="Chưa có kế hoạch SOP nào được duyệt."
        emptyHint="Sau khi Admin/Creator duyệt một kỳ kế hoạch, bảng sẽ hiện ở đây."
        onRetry={fetchView}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Doanh thu dự kiến mỗi tháng — SUMPRODUCT(SL x Giá bán) */}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${monthLabels.length || 4}, 1fr)`, gap: '12px' }}>
        {monthLabels.map((label, i) => (
          <div key={label + i} className="glass-card" style={{ padding: '14px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
              <TrendingUp size={13} color="var(--accent-emerald)" /> {label}
            </div>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--karofi-navy)', fontFamily: "'JetBrains Mono', monospace", marginTop: '4px' }}>
              {fmtMoney(revenueByMonth[i])}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>Doanh thu dự kiến{q ? ' (mã đang lọc)' : ''}</div>
          </div>
        ))}
      </div>

      <div className="glass-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', flex: 1, minWidth: '260px' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '240px', maxWidth: '420px' }}>
            <Search size={16} color="var(--text-dim)" style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="input-field"
              style={{ paddingLeft: '34px', paddingRight: searchTerm ? '32px' : undefined }}
              placeholder="Tìm theo mã SKU hoặc tên sản phẩm…"
              aria-label="Tìm sản phẩm trong SOP"
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
            />
            {searchTerm && (
              <button type="button" onClick={() => { setSearchTerm(''); setPage(1); }} aria-label="Xoá tìm kiếm" title="Xoá tìm kiếm"
                style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 0, cursor: 'pointer', padding: '4px', display: 'flex', color: 'var(--text-dim)' }}>
                <X size={15} />
              </button>
            )}
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {q
              ? `${shownRows.length.toLocaleString('vi-VN')} / ${rows.length.toLocaleString('vi-VN')} mã SKU khớp tìm kiếm.`
              : `${rows.length.toLocaleString('vi-VN')} mã SKU trong kế hoạch hiện hành.`}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={fetchView} className="btn btn-secondary btn-sm"><RefreshCw size={14} /> Tải lại</button>
          <button onClick={handleExport} disabled={isExporting} className="btn btn-secondary btn-sm" title="Xuất toàn bộ kế hoạch (không theo ô tìm). Form xuất MRP/SAP chính thức sẽ được cập nhật sau">
            <Download size={14} /> Xuất Excel
          </button>
        </div>
      </div>

      <div className="table-container animate-fade-in" style={{ maxHeight: '600px', overflowY: 'auto' }}>
        <table className="custom-table">
          <thead>
            <tr>
              <SortableTh col="sku" sort={sort} onSort={onSort}>Mã</SortableTh>
              <SortableTh col="name" sort={sort} onSort={onSort}>Tên SP</SortableTh>
              <SortableTh col="price" sort={sort} onSort={onSort} align="right">Giá bán</SortableTh>
              {monthLabels.map((label, i) => <SortableTh key={label + i} col={'sl' + i} sort={sort} onSort={onSort} align="right">{label}</SortableTh>)}
            </tr>
          </thead>
          <tbody>
            {/* Dòng tổng: số lượng cả kế hoạch theo từng tháng (không chỉ trang đang xem). */}
            <tr className="top-summary-row">
              <td style={{ color: 'var(--karofi-navy)', fontWeight: 900 }}>Σ TỔNG</td>
              <td style={{ color: 'var(--text-dim)', fontSize: '0.75rem' }}>{shownRows.length.toLocaleString('vi-VN')} mã SKU{q ? ' khớp tìm kiếm' : ''}</td>
              <td />
              {monthLabels.map((label, i) => (
                <td key={label + i} style={{ textAlign: 'right', fontFamily: "'JetBrains Mono', monospace", fontWeight: 900, color: 'var(--karofi-navy)' }}>
                  {fmtNum(shownRows.reduce((sum, r) => sum + (r.sl[i] || 0), 0))}
                </td>
              ))}
            </tr>
            {!shownRows.length && (
              <tr><td colSpan={3 + monthLabels.length} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '18px' }}>
                Không có mã nào khớp “{searchTerm.trim()}”.
              </td></tr>
            )}
            {pagedRows.map(r => (
              <tr key={r.sku}>
                <td className="code-font" style={{ fontWeight: 700, color: 'var(--cyan-text)', fontSize: '0.8rem' }}>{r.sku}</td>
                <td style={{ fontWeight: 600 }}>{r.name}</td>
                <td style={{ textAlign: 'right', fontFamily: "'JetBrains Mono', monospace", fontSize: '0.8rem' }}>{fmtNum(r.price)}</td>
                {r.sl.map((v, i) => (
                  <td key={i} style={{ textAlign: 'right', fontFamily: "'JetBrains Mono', monospace", fontSize: '0.8rem', fontWeight: v ? 700 : 400, color: v ? 'var(--karofi-navy)' : 'var(--text-dim)' }}>
                    {fmtNum(v)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination page={safePage} pageSize={PAGE_SIZE} totalItems={shownRows.length} onPageChange={setPage} itemLabel="SKU" />
    </div>
  );
}
