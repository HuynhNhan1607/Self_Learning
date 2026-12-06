import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckSquare, ChevronLeft, ChevronRight, ExternalLink, Search, Square } from 'lucide-react';
import { useWorkbench } from '../context/WorkbenchContext';
import type { SpecDocId, SpecDocument, SpecManifestEntry } from '../data/comstack/types';
import { AUTOSAR_OFFICIAL_PDFS } from '../data/evidence/types';

const specCache = new Map<SpecDocId, SpecDocument>();

interface EmbeddedSpecsPayload {
  manifest: SpecManifestEntry[];
  docs: Partial<Record<SpecDocId, SpecDocument>>;
}

function getEmbeddedSpecs(): EmbeddedSpecsPayload | undefined {
  return (window as unknown as { __EMBEDDED_SPECS__?: EmbeddedSpecsPayload }).__EMBEDDED_SPECS__;
}

function specAssetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${relativePath.replace(/^\/+/, '')}`;
}

function renderHighlightedText(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (q.length < 2) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(re);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? <mark key={idx}>{part}</mark> : <React.Fragment key={idx}>{part}</React.Fragment>
  );
}

export const SpecExplorerView: React.FC = () => {
  const { state, toggleStudiedPage } = useWorkbench();
  const [manifest, setManifest] = useState<SpecManifestEntry[]>([]);
  const [docId, setDocId] = useState<SpecDocId>(state.specJump?.docId ?? 'com');
  const [page, setPage] = useState<number>(state.specJump?.page ?? 1);
  const [docData, setDocData] = useState<SpecDocument | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<'toc' | 'sws' | 'search'>('toc');
  const [searchQuery, setSearchQuery] = useState('');
  const [swsQuery, setSwsQuery] = useState('');
  const [releaseFilter, setReleaseFilter] = useState<'ALL' | 'R25-11' | 'R24-11'>('ALL');
  const [kindFilter, setKindFilter] = useState<'ALL' | 'EXP' | 'SWS' | 'PRS' | 'RS'>('ALL');
  const [showOfficialDir, setShowOfficialDir] = useState(false);

  useEffect(() => {
    const embedded = getEmbeddedSpecs();
    if (embedded?.manifest) {
      setManifest(embedded.manifest);
      return;
    }
    fetch(specAssetUrl('specs/manifest.json'))
      .then((r) => r.json())
      .then((data: SpecManifestEntry[]) => setManifest(data))
      .catch(() => setManifest([]));
  }, []);

  useEffect(() => {
    if (state.specJump) {
      setDocId(state.specJump.docId);
      setPage(state.specJump.page);
    }
  }, [state.specJump]);

  useEffect(() => {
    let cancelled = false;
    const cached = specCache.get(docId);
    if (cached) {
      setDocData(cached);
      setError(null);
      return;
    }
    const embeddedDoc = getEmbeddedSpecs()?.docs?.[docId];
    if (embeddedDoc) {
      specCache.set(docId, embeddedDoc);
      setDocData(embeddedDoc);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    fetch(specAssetUrl(`specs/${docId}.json`))
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data: SpecDocument) => {
        specCache.set(docId, data);
        if (!cancelled) {
          setDocData(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Lỗi tải dữ liệu spec');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [docId]);

  const safePage = docData ? Math.min(Math.max(1, page), docData.pageCount) : 1;
  const pageText = docData ? docData.pages[safePage - 1] ?? '' : '';
  const isStudied = Boolean(state.studiedPages[`${docId}:${safePage}`]);

  const filteredManifest = useMemo(
    () =>
      manifest.filter(
        (m) =>
          (releaseFilter === 'ALL' || m.release === releaseFilter) &&
          (kindFilter === 'ALL' || m.kind === kindFilter)
      ),
    [manifest, releaseFilter, kindFilter]
  );

  const pageRequirements = useMemo(() => {
    if (!pageText) return [];
    const matches = pageText.match(/\[(SWS|PRS|RS|ECUC)_[A-Za-z0-9_]+\]/g) ?? [];
    return Array.from(new Set(matches)).slice(0, 12);
  }, [pageText]);

  const currentOfficialMeta = useMemo(
    () => AUTOSAR_OFFICIAL_PDFS.find((x) => x.offlineDocId === docId),
    [docId]
  );

  const searchHits = useMemo(() => {
    if (!docData) return [];
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits: { page: number; snippet: string }[] = [];
    for (let i = 0; i < docData.pages.length; i++) {
      const txt = docData.pages[i];
      const idx = txt.toLowerCase().indexOf(q);
      if (idx !== -1) {
        const start = Math.max(0, idx - 60);
        const end = Math.min(txt.length, idx + 140);
        hits.push({ page: i + 1, snippet: txt.slice(start, end).replace(/\s+/g, ' ') });
        if (hits.length >= 60) break;
      }
    }
    return hits;
  }, [docData, searchQuery]);

  const filteredSws = useMemo(() => {
    if (!docData) return [];
    const q = swsQuery.trim().toLowerCase();
    const list = q
      ? docData.swsItems.filter(
          (item) =>
            item.id.toLowerCase().includes(q) ||
            item.title.toLowerCase().includes(q) ||
            item.excerpt.toLowerCase().includes(q)
        )
      : docData.swsItems;
    return list.slice(0, 120);
  }, [docData, swsQuery]);

  return (
    <div>
      <div className="page-header">
        <h1>Tra cứu Toàn văn Tài liệu Gốc autosar.org (Verbatim Spec Explorer)</h1>
        <p>
          Đọc nguyên văn 1.670 trang và 2.467 mã <code>[SWS_*]</code> / <code>[PRS_*]</code> /{' '}
          <code>[RS_*]</code> trích xuất trực tiếp từ 10 file PDF gốc trong máy bạn — không rút gọn,
          không diễn giải lại.
        </p>
      </div>

      {/* Release & Source Kind Filter + Official PDF Directory toggle (§1) */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
        <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>Release:</span>
        {(['ALL', 'R25-11', 'R24-11'] as const).map((rel) => (
          <button
            key={rel}
            type="button"
            className={`btn ${releaseFilter === rel ? 'primary' : ''}`}
            style={{ fontSize: '0.76rem', padding: '4px 10px' }}
            onClick={() => setReleaseFilter(rel)}
          >
            {rel === 'ALL' ? 'Tất cả' : rel === 'R24-11' ? 'R24-11 (COM)' : 'R25-11'}
          </button>
        ))}
        <span style={{ fontSize: '0.8rem', fontWeight: 700, marginLeft: 8 }}>Loại:</span>
        {(['ALL', 'EXP', 'SWS', 'PRS', 'RS'] as const).map((kd) => (
          <button
            key={kd}
            type="button"
            className={`btn ${kindFilter === kd ? 'primary' : ''}`}
            style={{ fontSize: '0.76rem', padding: '4px 10px' }}
            onClick={() => setKindFilter(kd)}
          >
            {kd}
          </button>
        ))}
        <button
          type="button"
          className="btn"
          style={{ marginLeft: 'auto', fontSize: '0.76rem' }}
          onClick={() => setShowOfficialDir((v) => !v)}
        >
          <BookOpen size={14} /> {showOfficialDir ? 'Ẩn' : 'Mở'} Danh mục 30 PDF Chính thức (autosar.org)
        </button>
      </div>

      {showOfficialDir ? (
        <div className="card" style={{ marginBottom: 14, background: 'var(--surface-alt)' }}>
          <strong style={{ fontSize: '0.88rem', display: 'block', marginBottom: 8 }}>
            Danh mục Đầy đủ Tài liệu Chính thức theo Hướng dẫn Đọc &amp; Đối chiếu Hình/Bảng PDF gốc (§7)
          </strong>
          <div className="table-wrap" style={{ maxHeight: 280 }}>
            <table>
              <thead>
                <tr>
                  <th>Tài liệu</th>
                  <th>Release · Kind</th>
                  <th>Chủ đề kiểm chứng</th>
                  <th>Offline / PDF Link</th>
                </tr>
              </thead>
              <tbody>
                {AUTOSAR_OFFICIAL_PDFS.map((p) => (
                  <tr key={p.key}>
                    <td><strong>{p.title}</strong></td>
                    <td><span className="badge blue">{p.release} · {p.kind} #{p.docIdNum}</span></td>
                    <td style={{ fontSize: '0.8rem' }}>{p.topics}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {p.offlineDocId ? (
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: '2px 8px', fontSize: '0.74rem', marginRight: 6 }}
                          onClick={() => {
                            setDocId(p.offlineDocId!);
                            setPage(1);
                            setShowOfficialDir(false);
                          }}
                        >
                          Offline Extract
                        </button>
                      ) : null}
                      <a href={p.url} target="_blank" rel="noreferrer" className="btn" style={{ padding: '2px 8px', fontSize: '0.74rem', textDecoration: 'none' }}>
                        <ExternalLink size={12} /> PDF Gốc
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {filteredManifest.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`tab-btn ${docId === m.id ? 'active' : ''}`}
            onClick={() => {
              setDocId(m.id);
              setPage(1);
            }}
          >
            {m.title} ({m.release} · {m.kind} · {m.pageCount}p)
          </button>
        ))}
        {releaseFilter === 'R24-11' && !filteredManifest.some((m) => m.id === docId) ? (
          <span className="badge amber">
            Lưu ý: Trong bộ offline, bản R24-11 hiện có cho COM; các tài liệu khác thuộc R25-11.
          </span>
        ) : null}
      </div>

      <div className="spec-layout">
        <div className="card spec-toc" style={{ padding: 14 }}>
          <div style={{ display: 'flex', gap: 4, marginBottom: 10 }}>
            <button
              type="button"
              className={`tab-btn ${leftTab === 'toc' ? 'active' : ''}`}
              style={{ flex: 1, padding: '5px 8px', fontSize: '0.78rem' }}
              onClick={() => setLeftTab('toc')}
            >
              Mục lục ({docData?.toc.length ?? 0})
            </button>
            <button
              type="button"
              className={`tab-btn ${leftTab === 'sws' ? 'active' : ''}`}
              style={{ flex: 1, padding: '5px 8px', fontSize: '0.78rem' }}
              onClick={() => setLeftTab('sws')}
            >
              SWS ({docData?.swsItems.length ?? 0})
            </button>
            <button
              type="button"
              className={`tab-btn ${leftTab === 'search' ? 'active' : ''}`}
              style={{ flex: 1, padding: '5px 8px', fontSize: '0.78rem' }}
              onClick={() => setLeftTab('search')}
            >
              Tìm chữ
            </button>
          </div>

          {leftTab === 'toc' && docData ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {docData.toc.map((t, idx) => (
                <button
                  key={`${t.page}-${idx}`}
                  type="button"
                  className={`toc-item ${safePage === t.page ? 'active' : ''}`}
                  style={{ paddingLeft: 6 + Math.max(0, t.level - 1) * 12 }}
                  onClick={() => setPage(t.page)}
                >
                  <span>{t.title}</span>
                  <span className="mono">p.{t.page}</span>
                </button>
              ))}
            </div>
          ) : null}

          {leftTab === 'sws' && docData ? (
            <div>
              <input
                type="search"
                className="input"
                style={{ width: '100%', marginBottom: 8, fontSize: '0.8rem' }}
                placeholder="Lọc [SWS_*] hoặc từ khóa..."
                value={swsQuery}
                onChange={(e) => setSwsQuery(e.target.value)}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {filteredSws.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`toc-item ${safePage === item.page ? 'active' : ''}`}
                    onClick={() => setPage(item.page)}
                  >
                    <span className="mono" style={{ fontSize: '0.74rem' }}>
                      {item.id}
                    </span>
                    <span className="mono">p.{item.page}</span>
                  </button>
                ))}
                {docData.swsItems.length === 0 ? (
                  <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                    Tài liệu EXP này không dùng thẻ [SWS_*].
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {leftTab === 'search' && docData ? (
            <div>
              <div style={{ position: 'relative', marginBottom: 8 }}>
                <Search size={14} style={{ position: 'absolute', left: 9, top: 10, color: 'var(--ink-subtle)' }} />
                <input
                  type="search"
                  className="input"
                  style={{ width: '100%', paddingLeft: 28, fontSize: '0.8rem' }}
                  placeholder="Tìm trong toàn bộ PDF..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--ink-subtle)', marginBottom: 6 }}>
                {searchQuery.trim().length < 2
                  ? 'Nhập ít nhất 2 ký tự để tìm.'
                  : `Tìm thấy ${searchHits.length} trang khớp:`}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {searchHits.map((h) => (
                  <button
                    key={h.page}
                    type="button"
                    className="toc-item"
                    style={{
                      display: 'block',
                      border: '1px solid var(--border)',
                      background: safePage === h.page ? 'var(--blue-soft)' : 'var(--surface-alt)',
                    }}
                    onClick={() => setPage(h.page)}
                  >
                    <strong className="mono" style={{ fontSize: '0.75rem', display: 'block' }}>
                      Trang {h.page}
                    </strong>
                    <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                      {h.snippet}...
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <strong style={{ fontSize: '0.98rem' }}>
                {docData ? `${docData.file} (${docData.release})` : 'Đang tải...'}
              </strong>
              <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                Document ID {docData?.docId} · Trang {safePage} / {docData?.pageCount ?? '-'}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                onClick={() => toggleStudiedPage(docId, safePage)}
              >
                {isStudied ? <CheckSquare size={15} color="#0f766e" /> : <Square size={15} />}
                <span>{isStudied ? 'Đã đánh dấu đã đọc' : 'Đánh dấu trang này'}</span>
              </button>
              <button
                type="button"
                className="btn"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={15} /> Trước
              </button>
              <input
                type="number"
                className="input mono"
                style={{ width: 78, textAlign: 'center' }}
                value={safePage}
                min={1}
                max={docData?.pageCount ?? 1}
                aria-label="Số trang"
                onChange={(e) => setPage(Number(e.target.value) || 1)}
              />
              <button
                type="button"
                className="btn"
                disabled={!docData || safePage >= docData.pageCount}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau <ChevronRight size={15} />
              </button>
            </div>
          </div>

          {loading ? <p>Đang tải nội dung PDF đã trích xuất...</p> : null}
          {error ? <div className="callout crimson">Lỗi tải file spec: {error}</div> : null}
          {!loading && !error ? (
            <>
              {/* "Why this page?" & Requirement index + Official PDF link */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  flexWrap: 'wrap',
                  padding: '8px 10px',
                  marginBottom: 10,
                  borderRadius: 8,
                  background: 'var(--surface-alt)',
                  border: '1px solid var(--border)',
                  fontSize: '0.78rem',
                }}
              >
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                  <strong>Why this page:</strong>
                  {pageRequirements.length > 0 ? (
                    pageRequirements.map((req) => (
                      <button
                        key={req}
                        type="button"
                        className="sws-chip"
                        style={{ cursor: 'pointer', border: '1px solid var(--blue-border)' }}
                        onClick={() => {
                          setLeftTab('sws');
                          setSwsQuery(req.replace(/\[|\]/g, ''));
                        }}
                      >
                        {req}
                      </button>
                    ))
                  ) : (
                    <span style={{ color: 'var(--ink-muted)' }}>
                      Phần nội dung mô tả / hình bảng trang {safePage} ({docData?.release}).
                    </span>
                  )}
                </div>
                {currentOfficialMeta ? (
                  <a
                    href={`${currentOfficialMeta.url.split('#')[0]}#page=${safePage}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn"
                    style={{ padding: '3px 9px', fontSize: '0.74rem', textDecoration: 'none' }}
                  >
                    <ExternalLink size={12} /> Mở PDF Gốc p.{safePage} (xem hình/bảng)
                  </a>
                ) : null}
              </div>
              <pre className="spec-page-pre">
                {renderHighlightedText(pageText, leftTab === 'search' ? searchQuery : swsQuery)}
              </pre>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
