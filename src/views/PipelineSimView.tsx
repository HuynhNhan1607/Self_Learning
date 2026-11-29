import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { COMSTACK_SCENARIOS } from '../data/comstack/scenarios';
import { useWorkbench } from '../context/WorkbenchContext';
import type { TraceStep } from '../data/comstack/types';

const STACK_LAYERS: { id: TraceStep['layer']; label: string; sub: string }[] = [
  { id: 'SWC', label: 'Application SW-C / RTE', sub: 'Signal / Data Element' },
  { id: 'COM', label: 'AUTOSAR COM / Dcm', sub: 'I-PDU Packing & TMS' },
  { id: 'PDUR', label: 'PDU Router (PduR)', sub: 'Bus-Agnostic Routing' },
  { id: 'CANTP', label: 'CanTp / CanSM (Companion)', sub: 'ISO-TP / Mode & BusOff' },
  { id: 'CANIF', label: 'CAN Interface (CanIf)', sub: 'HOH · Filter · TxBuffer · PduMode' },
  { id: 'CAN', label: 'CAN Driver (CanDrv MCAL)', sub: 'Mailboxes · State Machine · ISR' },
];

function normalizeLayer(layer: TraceStep['layer']): TraceStep['layer'] {
  if (layer === 'RTE') return 'SWC';
  if (layer === 'DCM') return 'COM';
  if (layer === 'CANSM') return 'CANTP';
  if (layer === 'HW') return 'CAN';
  return layer;
}

export const PipelineSimView: React.FC = () => {
  const { jumpToSpec } = useWorkbench();
  const [scenarioId, setScenarioId] = useState(COMSTACK_SCENARIOS[0].id);
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  const scenario =
    COMSTACK_SCENARIOS.find((s) => s.id === scenarioId) ?? COMSTACK_SCENARIOS[0];
  const current = scenario.steps[stepIndex] ?? scenario.steps[0];
  const activeLayer = normalizeLayer(current.layer);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setStepIndex((idx) => {
        if (idx + 1 >= scenario.steps.length) {
          setPlaying(false);
          return idx;
        }
        return idx + 1;
      });
    }, 2200);
    return () => window.clearInterval(timer);
  }, [playing, scenario.steps.length]);

  const handleScenarioChange = (id: string) => {
    setPlaying(false);
    setScenarioId(id);
    setStepIndex(0);
  };

  return (
    <div>
      <div className="page-header">
        <h1>Mô phỏng End-to-End Call-Stack & Biến đổi PDU</h1>
        <p>
          Theo dõi từng lời gọi hàm C dọc theo ComStack, bối cảnh thực thi (Task, MainFunction, ISR),
          sự biến đổi từ Signal → I-PDU → L-PDU và các mã <code>[SWS_*]</code> ràng buộc tại mỗi bước.
        </p>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {COMSTACK_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              className={`tab-btn ${sc.id === scenario.id ? 'active' : ''}`}
              onClick={() => handleScenarioChange(sc.id)}
            >
              {sc.title}
            </button>
          ))}
        </div>

        <p style={{ margin: '0 0 10px', color: 'var(--ink-muted)' }}>{scenario.summary}</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {scenario.preconditions.map((pre) => (
            <span key={pre} className="badge" style={{ whiteSpace: 'normal', textAlign: 'left' }}>
              Điều kiện: {pre}
            </span>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              disabled={stepIndex === 0}
              onClick={() => {
                setPlaying(false);
                setStepIndex((i) => Math.max(0, i - 1));
              }}
            >
              <ChevronLeft size={16} /> Bước trước
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={stepIndex >= scenario.steps.length - 1}
              onClick={() => {
                setPlaying(false);
                setStepIndex((i) => Math.min(scenario.steps.length - 1, i + 1));
              }}
            >
              Bước tiếp <ChevronRight size={16} />
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                if (stepIndex >= scenario.steps.length - 1) setStepIndex(0);
                setPlaying((p) => !p);
              }}
            >
              {playing ? <Pause size={15} /> : <Play size={15} />}
              <span>{playing ? 'Tạm dừng' : 'Chạy tự động'}</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setPlaying(false);
                setStepIndex(0);
              }}
            >
              <RotateCcw size={15} /> Reset
            </button>
          </div>
          <div className="mono" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
            Bước {stepIndex + 1} / {scenario.steps.length}
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Sơ đồ Stack & Vị trí thực thi hiện tại</h2>
            <span className="badge teal">
              {current.direction === 'down'
                ? 'Luồng xuống (Tx / Control)'
                : current.direction === 'up'
                  ? 'Luồng lên (Rx / Callback)'
                  : current.direction === 'bus'
                    ? 'Truyền ra CAN Bus'
                    : 'Xử lý nội bộ'}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {STACK_LAYERS.map((layer) => {
              const isActive = activeLayer === layer.id;
              return (
                <div
                  key={layer.id}
                  style={{
                    border: `2px solid ${isActive ? 'var(--blue)' : 'var(--border)'}`,
                    background: isActive ? '#dbeafe' : 'var(--surface-alt)',
                    borderRadius: 10,
                    padding: '10px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div>
                    <strong style={{ fontSize: '0.9rem', color: isActive ? '#1e3a8a' : 'var(--ink)' }}>
                      {layer.label}
                    </strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{layer.sub}</div>
                  </div>
                  {isActive ? (
                    <span className="badge blue">
                      {current.direction === 'up' ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                      {current.context}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div style={{ marginTop: 14 }}>
            <strong style={{ fontSize: '0.84rem', display: 'block', marginBottom: 8 }}>
              Danh sách toàn bộ các bước (Click để nhảy tới):
            </strong>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {scenario.steps.map((s, idx) => (
                <button
                  key={s.step}
                  type="button"
                  className="toc-item"
                  style={{
                    background: idx === stepIndex ? 'var(--blue-soft)' : 'var(--surface-alt)',
                    border: `1px solid ${idx === stepIndex ? 'var(--blue-border)' : 'var(--border)'}`,
                    color: idx === stepIndex ? 'var(--blue)' : 'var(--ink)',
                    padding: '7px 10px',
                    fontWeight: idx === stepIndex ? 600 : 400,
                  }}
                  onClick={() => {
                    setPlaying(false);
                    setStepIndex(idx);
                  }}
                >
                  <span>
                    {s.step}. {s.module} — <code style={{ fontSize: '0.75rem' }}>{s.call.split('(')[0]}</code>
                  </span>
                  <span className="mono" style={{ fontSize: '0.72rem' }}>
                    {s.context}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <span className="badge amber" style={{ marginBottom: 4 }}>
                {current.context}
              </span>
              <h2 className="card-title">
                Bước {current.step}: {current.module}
              </h2>
            </div>
            {current.specTarget ? (
              <button
                type="button"
                className="btn"
                onClick={() => jumpToSpec(current.specTarget!.docId, current.specTarget!.page)}
              >
                <BookOpen size={14} /> Xem trang {current.specTarget.page} PDF
              </button>
            ) : null}
          </div>

          <pre className="code-block" style={{ marginBottom: 14 }}>
            {current.call}
          </pre>

          <div className="callout teal" style={{ marginBottom: 14 }}>
            <strong>Trạng thái dữ liệu PDU / Hardware Object tại bước này</strong>
            <div style={{ display: 'grid', gap: 4, fontSize: '0.84rem', marginTop: 4 }}>
              <div>• Loại PDU: <code>{current.pduView.pduType}</code></div>
              <div>• ID / Handle: <code>{current.pduView.idInfo}</code></div>
              <div>• Độ dài: <code>{current.pduView.length}</code></div>
              <div>• Payload / Action: <code>{current.pduView.payloadHex}</code></div>
              {current.pduView.metaOrBuffer ? (
                <div>• Meta / Buffer / Note: {current.pduView.metaOrBuffer}</div>
              ) : null}
            </div>
          </div>

          <h3 style={{ fontSize: '0.95rem', margin: '0 0 6px' }}>Phân tích kỹ thuật chi tiết</h3>
          <p className="prose" style={{ margin: '0 0 14px', fontSize: '0.9rem' }}>
            {current.whatHappens}
          </p>

          <div>
            <strong style={{ fontSize: '0.82rem', display: 'block', marginBottom: 6 }}>
              Tham chiếu yêu cầu chuẩn AUTOSAR:
            </strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {current.swsIds.map((id) => (
                <span key={id} className="sws-chip">
                  [{id}]
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
