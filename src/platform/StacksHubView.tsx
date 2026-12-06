import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, ChevronUp, ExternalLink, Layers } from 'lucide-react';
import { PLANNED_STACKS, STACK_REGISTRY } from '../registry/stacks';
import { useWorkbench } from '../context/WorkbenchContext';
import {
  AUTOSAR_OFFICIAL_PDFS,
  ENTRY_TASKS,
  EPISTEMIC_LABELS,
  PLANNED_STACK_PREVIEWS,
} from '../data/evidence/types';

export const StacksHubView: React.FC = () => {
  const { state, openStack, openArch, jumpToSpec, labCompletedCount, quizSolvedCount, studiedCount } =
    useWorkbench();
  const [expandedPlanned, setExpandedPlanned] = useState<string | null>('memstack');
  const [revealedPlannedAns, setRevealedPlannedAns] = useState<Record<string, boolean>>({});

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

      <div className="grid-4" style={{ marginBottom: 16 }}>
        <div className="stat-tile">
          <strong>{labCompletedCount} / {ENTRY_TASKS.length} Labs</strong>
          <span>Bài thực hành kiểm chứng độc lập</span>
        </div>
        <div className="stat-tile">
          <strong>{quizSolvedCount} Quiz</strong>
          <span>Câu hỏi chẩn đoán &amp; suy luận</span>
        </div>
        <div className="stat-tile">
          <strong>{studiedCount} Trang Spec</strong>
          <span>Trong 1.670 trang trích xuất offline</span>
        </div>
        <div className="stat-tile">
          <strong>2,467 Refs</strong>
          <span>[SWS_*] / [PRS_*] / [RS_*] tra cứu</span>
        </div>
      </div>

      {/* 3 Guided Entry Tasks (§1 + What to build first) */}
      <div className="card" style={{ marginBottom: 20, borderTop: '4px solid var(--teal)' }}>
        <div className="card-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 className="card-title">Bắt đầu theo Tác vụ Chẩn đoán (3 Bài Thực Hành Kiểm Chứng Đầu Vào)</h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              Mỗi tác vụ yêu cầu <strong>dự đoán kết quả</strong>, <strong>chỉ ra tham chiếu cấu hình gốc</strong> và <strong>giải thích bằng chứng</strong> trên trace ngoại tuyến.
            </p>
          </div>
          <span className="badge teal">{labCompletedCount}/{ENTRY_TASKS.length} Hoàn thành</span>
        </div>

        <div className="grid-3" style={{ gap: 12, marginBottom: 12 }}>
          {ENTRY_TASKS.map((task) => {
            const done = Boolean(state.completedLabIds[task.labId]);
            return (
              <div
                key={task.id}
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border: `1.5px solid ${done ? 'var(--teal)' : 'var(--border)'}`,
                  background: done ? 'var(--teal-soft)' : 'var(--surface-alt)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span className={`badge ${task.accent}`}>{task.code}</span>
                  {done ? (
                    <span className="badge teal">
                      <CheckCircle2 size={12} /> Passed
                    </span>
                  ) : (
                    <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--ink-subtle)' }}>
                      {task.specBadge}
                    </span>
                  )}
                </div>
                <strong style={{ fontSize: '0.92rem' }}>{task.title}</strong>
                <p style={{ margin: 0, fontSize: '0.81rem', color: 'var(--ink-muted)' }}>{task.question}</p>
                <div style={{ fontSize: '0.75rem', padding: '5px 8px', background: '#fff', borderRadius: 6, border: '1px solid var(--border)' }}>
                  <strong>Pass test:</strong> {task.expectedOutput}
                </div>
                <button
                  type="button"
                  className="btn primary"
                  style={{ marginTop: 'auto' }}
                  onClick={() => openStack(task.targetStack, task.targetTab)}
                >
                  {done ? 'Mở lại Lab / Ôn tập' : 'Vào Lab Thực Hành'} <ArrowRight size={14} />
                </button>
              </div>
            );
          })}
        </div>

        {/* 4 Epistemic Claim Labels (§1) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          {Object.entries(EPISTEMIC_LABELS).map(([k, meta]) => (
            <div
              key={k}
              style={{
                padding: '7px 9px',
                borderRadius: 8,
                background: 'var(--surface-alt)',
                border: '1px solid var(--border)',
                fontSize: '0.75rem',
              }}
            >
              <span className={`badge ${meta.badge}`} style={{ marginBottom: 4 }}>
                {meta.label}
              </span>
              <div style={{ color: 'var(--ink-muted)' }}>{meta.meaning}</div>
            </div>
          ))}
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
        2. Kiến trúc mở rộng &amp; Bài mẫu Bằng chứng cho 4 Stack kế tiếp (§6)
      </h2>
      <div className="grid-2" style={{ gap: 14 }}>
        {PLANNED_STACKS.map((p) => {
          const preview = PLANNED_STACK_PREVIEWS.find((x) => x.stackId === p.id);
          const isOpen = expandedPlanned === p.id;
          return (
            <div key={p.id} className="card" style={{ background: 'var(--surface-alt)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className="badge">{p.code} · Worked Evidence Preview</span>
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: '0.75rem', padding: '3px 9px' }}
                  onClick={() => setExpandedPlanned(isOpen ? null : p.id)}
                >
                  {isOpen ? (
                    <>
                      Thu gọn <ChevronUp size={13} />
                    </>
                  ) : (
                    <>
                      Xem Bài mẫu Trace <ChevronDown size={13} />
                    </>
                  )}
                </button>
              </div>
              <h3 style={{ margin: '0 0 6px', fontSize: '1.02rem' }}>{p.name}</h3>
              <p style={{ margin: '0 0 10px', fontSize: '0.83rem', color: 'var(--ink-muted)' }}>{p.subtitle}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
                {p.modules.map((m) => (
                  <code
                    key={m}
                    style={{
                      fontSize: '0.73rem',
                      background: '#fff',
                      padding: '1px 5px',
                      borderRadius: 4,
                      border: '1px solid var(--border)',
                    }}
                  >
                    {m}
                  </code>
                ))}
              </div>

              {isOpen && preview ? (
                <div
                  style={{
                    marginTop: 10,
                    padding: 10,
                    borderRadius: 8,
                    background: '#fff',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <strong style={{ fontSize: '0.84rem', color: 'var(--blue)' }}>{preview.scenarioTitle}</strong>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.77rem', color: 'var(--ink-muted)' }}>
                    {preview.configItems.map((cfg) => (
                      <li key={cfg}>{cfg}</li>
                    ))}
                  </ul>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Mốc</th>
                          <th>Owner</th>
                          <th>Quan sát / Kết quả Job</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.traceRows.map((tr) => (
                          <tr key={tr.step}>
                            <td className="mono" style={{ whiteSpace: 'nowrap', fontSize: '0.74rem' }}>{tr.step}</td>
                            <td><span className="badge">{tr.owner}</span></td>
                            <td style={{ fontSize: '0.76rem' }}>{tr.observable}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="callout teal" style={{ margin: 0, fontSize: '0.77rem' }}>
                    <strong>Phân tách Bằng chứng:</strong> {preview.evidenceNote}
                  </div>
                  <div style={{ fontSize: '0.78rem', padding: 8, borderRadius: 6, background: 'var(--surface-alt)' }}>
                    <strong>Câu hỏi tự kiểm tra:</strong> {preview.compareQuestion}
                    <div style={{ marginTop: 6, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn"
                        style={{ fontSize: '0.74rem', padding: '3px 8px' }}
                        onClick={() =>
                          setRevealedPlannedAns((prev) => ({ ...prev, [p.id]: !prev[p.id] }))
                        }
                      >
                        {revealedPlannedAns[p.id] ? 'Ẩn đáp án' : 'Xem đáp án kiểm chứng'}
                      </button>
                      {preview.docKeys.map((dk) => {
                        const pdf = AUTOSAR_OFFICIAL_PDFS.find((x) => x.key === dk);
                        if (!pdf) return null;
                        return pdf.offlineDocId ? (
                          <button
                            key={dk}
                            type="button"
                            className="btn"
                            style={{ fontSize: '0.72rem', padding: '3px 8px' }}
                            onClick={() => jumpToSpec(pdf.offlineDocId!, 1)}
                          >
                            <BookOpen size={12} /> {pdf.title} ({pdf.release})
                          </button>
                        ) : (
                          <a
                            key={dk}
                            href={pdf.url}
                            target="_blank"
                            rel="noreferrer"
                            className="btn"
                            style={{ fontSize: '0.72rem', padding: '3px 8px', textDecoration: 'none' }}
                          >
                            <ExternalLink size={12} /> {pdf.title} ({pdf.release})
                          </a>
                        );
                      })}
                    </div>
                    {revealedPlannedAns[p.id] ? (
                      <div style={{ marginTop: 6, color: 'var(--teal)', fontWeight: 600 }}>
                        ✓ {preview.compareAnswer}
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-subtle)' }}>
                  Spec đích: {p.neededSpecs.join(', ')}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

