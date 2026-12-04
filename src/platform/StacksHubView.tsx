import React from 'react';
import { ArrowRight, BookOpen, Layers } from 'lucide-react';
import { PLANNED_STACKS, STACK_REGISTRY } from '../registry/stacks';
import { useWorkbench } from '../context/WorkbenchContext';

export const StacksHubView: React.FC = () => {
  const { openStack, openArch, jumpToSpec } = useWorkbench();

  return (
    <div>
      <div className="page-header">
        <h1>AUTOSAR Classic Platform · Stack Directory</h1>
        <p>
          Kiến trúc tách biệt theo từng <strong>Stack độc lập</strong> (mỗi Stack có không gian làm
          việc, menu, trình mô phỏng, lab thực hành và bộ câu hỏi riêng — dễ mở rộng hàng chục Stack
          mà không trộn lẫn).
        </p>
      </div>

      <div className="grid-4" style={{ marginBottom: 20 }}>
        <div className="stat-tile">
          <strong>{STACK_REGISTRY.length} Stacks</strong>
          <span>ComStack · DiagStack · E2E Stack</span>
        </div>
        <div className="stat-tile">
          <strong>{PLANNED_STACKS.length} Slots</strong>
          <span>Sẵn sàng mở rộng (Mem, Sys, Eth, Crypto)</span>
        </div>
        <div className="stat-tile">
          <strong>1,670 trang</strong>
          <span>10 tài liệu gốc autosar.org đã trích xuất</span>
        </div>
        <div className="stat-tile">
          <strong>2,467</strong>
          <span>Mã [SWS_*] / [PRS_*] / [RS_*] tra cứu</span>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 22, borderLeft: '4px solid var(--blue)' }}>
        <div className="card-header" style={{ marginBottom: 6 }}>
          <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Layers size={18} /> Bản đồ Kiến trúc Phân tầng AUTOSAR Classic (Application · RTE · BSW · CDD · Libs)
          </h2>
          <button type="button" className="btn primary" onClick={() => openArch('all')}>
            Mở Tab Kiến trúc AUTOSAR <ArrowRight size={15} />
          </button>
        </div>
        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
          Xem sơ đồ phân tầng đầy đủ chuẩn <code>AUTOSAR_CP_EXP_LayeredSoftwareArchitecture</code> (Doc ID 53 p.12–26) cùng bộ lọc tô sáng đường đi xuyên Layer của <strong>ComStack</strong>, <strong>DiagStack / UDS</strong> và <strong>E2E Stack</strong>.
        </p>
      </div>

      <h2 style={{ fontSize: '1.1rem', margin: '0 0 12px' }}>
        1. Các Stack đã hoàn thiện (Chọn Stack để vào Workspace riêng)
      </h2>
      <div className="grid-2" style={{ marginBottom: 24 }}>
        {STACK_REGISTRY.map((stack) => (
          <div
            key={stack.id}
            className="card"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              borderTop: `4px solid var(--${stack.accent})`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <div>
                <span className={`badge ${stack.accent}`} style={{ marginBottom: 6 }}>
                  {stack.code} · Active Workspace
                </span>
                <h3 style={{ margin: 0, fontSize: '1.15rem' }}>{stack.name}</h3>
              </div>
              <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                {stack.specCountLabel}
              </span>
            </div>

            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
              {stack.subtitle}
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {stack.modules.map((m) => (
                <code
                  key={m}
                  style={{
                    fontSize: '0.76rem',
                    padding: '2px 7px',
                    borderRadius: 5,
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                  }}
                >
                  {m}
                </code>
              ))}
            </div>

            <div style={{ marginTop: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 6 }}>
              <button
                type="button"
                className="btn primary"
                onClick={() => openStack(stack.id)}
              >
                Mở {stack.code} Workspace <ArrowRight size={15} />
              </button>
              {stack.navItems
                .filter((nav) =>
                  stack.id === 'diagstack'
                    ? ['dem', 'dtc', 'appbase', 'uds'].includes(nav.id)
                    : stack.navItems.indexOf(nav) >= 1 && stack.navItems.indexOf(nav) <= 2
                )
                .map((nav) => (
                  <button
                    key={nav.id}
                    type="button"
                    className="btn"
                    onClick={() => openStack(stack.id, nav.id)}
                  >
                    {nav.label}
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <div className="card-header">
          <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Layers size={18} /> Tài liệu nền tảng dùng chung giữa mọi Stack
          </h2>
          <button
            type="button"
            className="btn"
            onClick={() => jumpToSpec('layered-arch', 1)}
          >
            <BookOpen size={15} /> Mở Layered Software Architecture (R25-11)
          </button>
        </div>
        <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
          Kho Spec Verbatim (`Tra cứu Spec gốc`) được giữ tách biệt ở tầng Platform để bất kỳ Stack
          nào cũng có thể dẫn chiếu chéo về từng trang PDF và mã <code>[SWS_*]</code> gốc mà không
          lặp lại dữ liệu.
        </p>
      </div>

      <h2 style={{ fontSize: '1.1rem', margin: '0 0 12px' }}>
        2. Kiến trúc mở rộng (Các Stack tiếp theo có thể cắm thêm vào Registry)
      </h2>
      <div className="grid-3">
        {PLANNED_STACKS.map((p) => (
          <div key={p.id} className="card" style={{ background: 'var(--surface-alt)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span className="badge">{p.code}</span>
              <span className="mono" style={{ fontSize: '0.73rem', color: 'var(--ink-subtle)' }}>
                Slot sẵn sàng
              </span>
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: '0.98rem' }}>{p.name}</h3>
            <p style={{ margin: '0 0 10px', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
              {p.subtitle}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
              {p.modules.map((m) => (
                <code key={m} style={{ fontSize: '0.73rem', background: '#fff', padding: '1px 5px', borderRadius: 4, border: '1px solid var(--border)' }}>
                  {m}
                </code>
              ))}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-subtle)' }}>
              Spec cần nạp: {p.neededSpecs.join(', ')}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

