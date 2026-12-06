import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { COVERAGE_BADGES, EPISTEMIC_LABELS } from '../../data/evidence/types';

interface RecoveryTraceRow {
  rawIoTimeMs: number | null;
  monitorReportTimeMs: number | null;
  internalDemTimeMs: number | null;
  busUdsTimeMs: number | null;
  layer: string;
  eventText: string;
  udsStatusByte: string;
  kind: 'fail' | 'recover' | 'qualify' | 'bus' | 'halt';
}

export const PmicRecoveryLab: React.FC = () => {
  const { state, markLabCompleted, jumpToSpec } = useWorkbench();
  const [pollIntervalMs, setPollIntervalMs] = useState<20 | 100>(20);
  const [includeDebuggerHalt, setIncludeDebuggerHalt] = useState(false);

  // Grading answers
  const [ansLowerMs, setAnsLowerMs] = useState('');
  const [ansUpperMs, setAnsUpperMs] = useState('');
  const [ansInternalMs, setAnsInternalMs] = useState('');
  const [ansOriginMs, setAnsOriginMs] = useState('');
  const [ansNote, setAnsNote] = useState('');
  const [gradeMsg, setGradeMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const labDone = Boolean(state.completedLabIds['lab-b-pmic-recovery']);

  const traceRows = useMemo<RecoveryTraceRow[]>(() => {
    const haltShift = includeDebuggerHalt ? 40 : 0;
    const rows: RecoveryTraceRow[] = [
      {
        rawIoTimeMs: 9,
        monitorReportTimeMs: 10,
        internalDemTimeMs: 10,
        busUdsTimeMs: 12,
        layer: 'PMIC SPI → Monitor 10ms → Dem → Dcm',
        eventText:
          'Monitor báo FAILED (chính sách immediate fail qualification). bit0=1, bit1=1 (0x2F nếu confirmed).',
        udsStatusByte: '0x2F (bit0=1 active)',
        kind: 'fail',
      },
      {
        rawIoTimeMs: 19,
        monitorReportTimeMs: 20,
        internalDemTimeMs: 20,
        busUdsTimeMs: null,
        layer: 'PMIC SPI → Monitor 10ms → Dem Timer',
        eventText:
          'Kiểm tra lại thấy PMIC OK: gọi Dem_SetEventStatus(PREPASSED) đầu tiên → Bắt đầu đếm Time-based PassedThreshold = 1,000 ms (0 → 1000ms).',
        udsStatusByte: 'Internal timer = 0ms (bit0 vẫn = 1)',
        kind: 'recover',
      },
    ];

    if (includeDebuggerHalt) {
      rows.push({
        rawIoTimeMs: null,
        monitorReportTimeMs: null,
        internalDemTimeMs: null,
        busUdsTimeMs: 600,
        layer: 'Debugger / Trace Marker',
        eventText:
          'CPU bị Halt +40 ms bởi winIDEA/Trace32! OS Counter tạm dừng nên khoảng trễ +40 ms KHÔNG phải do thuật toán Dem.',
        udsStatusByte: 'HALT GAP (+40 ms)',
        kind: 'halt',
      });
    }

    const lastFailBus = pollIntervalMs === 20 ? 1010 + haltShift : 1000 + haltShift;
    const qualifyMs = 1020 + haltShift;
    const firstPassBus = pollIntervalMs === 20 ? 1030 + haltShift : 1100 + haltShift;

    rows.push(
      {
        rawIoTimeMs: null,
        monitorReportTimeMs: null,
        internalDemTimeMs: null,
        busUdsTimeMs: lastFailBus,
        layer: 'Bus CAN (UDS 0x19 02 Resp)',
        eventText: `Tester đọc 0x19 02 tại t=${lastFailBus} ms → Dem chưa đủ 1,000 ms healing nên testFailed (bit0) VẪN = 1.`,
        udsStatusByte: '0x2F (bit0=1 FAIL)',
        kind: 'bus',
      },
      {
        rawIoTimeMs: qualifyMs - 1,
        monitorReportTimeMs: qualifyMs,
        internalDemTimeMs: qualifyMs,
        busUdsTimeMs: null,
        layer: 'Dem_MainFunction() Internal Log',
        eventText: `Timer chạm ngưỡng 1,000 ms (t=${20 + haltShift} + 1,000 = ${qualifyMs} ms) → Qualified PASSED! bit0 về 0, bit1 giữ = 1 trong cùng cycle.`,
        udsStatusByte: '0x2E (bit0=0, bit1=1)',
        kind: 'qualify',
      },
      {
        rawIoTimeMs: null,
        monitorReportTimeMs: null,
        internalDemTimeMs: null,
        busUdsTimeMs: firstPassBus,
        layer: 'Bus CAN (UDS 0x19 02 Resp)',
        eventText: `Mẫu UDS kế tiếp tại t=${firstPassBus} ms → bit0 đã xóa về 0 (0x2E). DTC chưa bị Aging/xóa khỏi NvM cho tới các cycle sau.`,
        udsStatusByte: '0x2E (bit0=0 CLEAR)',
        kind: 'bus',
      }
    );
    return rows;
  }, [pollIntervalMs, includeDebuggerHalt]);

  const expectedBounds = pollIntervalMs === 20 ? [1010, 1030] : [1000, 1100];

  const handleCheck = () => {
    const lo = Number(ansLowerMs);
    const hi = Number(ansUpperMs);
    const intl = Number(ansInternalMs);
    const org = Number(ansOriginMs);
    const extraShift = includeDebuggerHalt ? 40 : 0;

    const boundsOk = lo === expectedBounds[0] + extraShift && hi === expectedBounds[1] + extraShift;
    const internalOk = intl === 1020 + extraShift;
    const originOk = org === 20;
    const agingMention =
      ansNote.toLowerCase().includes('aging') ||
      ansNote.toLowerCase().includes('nvm') ||
      ansNote.toLowerCase().includes('bit0') ||
      ansNote.toLowerCase().includes('bit1') ||
      ansNote.toLowerCase().includes('confirmed');

    if (boundsOk && internalOk && originOk) {
      markLabCompleted('lab-b-pmic-recovery');
      setGradeMsg({
        ok: true,
        text: agingMention
          ? `CHÍNH XÁC! Với polling ${pollIntervalMs} ms, quan sát ngoài bus chỉ kẹp được khoảng (${lo} ms, ${hi} ms], còn log nội bộ Dem chốt mốc qualification ở ${intl} ms (đo 1,000 ms từ lần PREPASSED đầu ở 20 ms). Pass qualification chỉ xóa bit0 chứ chưa Aging/xóa DTC khỏi NvM!`
          : `Đạt mốc thời gian (${lo}, ${hi}] & internal ${intl} ms! Gợi ý thêm: nhớ ghi rõ Pass qualification chỉ tắt bit0 (lỗi hiện tại), không phải xóa lịch sử DTC/Aging trên NvM.`,
      });
    } else {
      setGradeMsg({
        ok: false,
        text: `Kiểm tra lại: với polling ${pollIntervalMs} ms${includeDebuggerHalt ? ' (+40ms halt)' : ''}, mẫu UDS fail cuối = ${expectedBounds[0] + extraShift} ms, mẫu clear đầu = ${expectedBounds[1] + extraShift} ms, internal Dem qualify = ${1020 + extraShift} ms, và đồng hồ 1,000 ms đếm từ t = 20 ms.`,
      });
    }
  };

  return (
    <div className="card" style={{ borderLeft: '4px solid var(--violet)' }}>
      <div className="card-header">
        <div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
            <span className={`badge ${COVERAGE_BADGES['checked-exercise'].badge}`}>
              Lab B · {COVERAGE_BADGES['checked-exercise'].label}
            </span>
            <span className={`badge ${EPISTEMIC_LABELS['configurable-behavior'].badge}`}>
              RecoverableInSameCycle=TRUE · PassTh=1,000ms
            </span>
            <span className={`badge ${EPISTEMIC_LABELS['measurement'].badge}`}>
              4 Independent Timestamps
            </span>
            {labDone ? (
              <span className="badge teal">
                <CheckCircle2 size={13} /> Đã hoàn thành Lab B
              </span>
            ) : null}
          </div>
          <h2 className="card-title">
            Lab B (§5B) · Xác định Thời điểm Phục hồi PMIC Event (Bus Bounds vs Internal Qualification)
          </h2>
        </div>
        <button type="button" className="btn" onClick={() => jumpToSpec('layered-arch', 157)}>
          <BookOpen size={14} /> Doc ID 53 · Dem p.157
        </button>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <button
          type="button"
          className={`tab-btn ${pollIntervalMs === 20 ? 'active' : ''}`}
          onClick={() => setPollIntervalMs(20)}
        >
          <Clock size={14} /> Run 1 · UDS Poll 20 ms (1010 / 1030 ms)
        </button>
        <button
          type="button"
          className={`tab-btn ${pollIntervalMs === 100 ? 'active' : ''}`}
          onClick={() => setPollIntervalMs(100)}
        >
          <Clock size={14} /> Run 2 · UDS Poll 100 ms (1000 / 1100 ms)
        </button>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', marginLeft: 'auto' }}>
          <input
            type="checkbox"
            checked={includeDebuggerHalt}
            onChange={(e) => setIncludeDebuggerHalt(e.target.checked)}
          />
          <span>Mô phỏng Debugger Halt (+40 ms gap)</span>
        </label>
      </div>

      {/* 4 Independent Timestamps CSV / Evidence Table */}
      <div className="table-wrap" style={{ marginBottom: 14 }}>
        <table>
          <thead>
            <tr>
              <th>t Raw I/O</th>
              <th>t Monitor Report</th>
              <th>t Internal Dem</th>
              <th>t Bus UDS (0x19)</th>
              <th>Chặng &amp; Bằng chứng Quan sát</th>
              <th>Status Byte</th>
            </tr>
          </thead>
          <tbody>
            {traceRows.map((row, idx) => (
              <tr
                key={idx}
                style={{
                  background:
                    row.kind === 'qualify'
                      ? 'var(--teal-soft)'
                      : row.kind === 'halt'
                        ? 'var(--amber-soft)'
                        : undefined,
                }}
              >
                <td className="mono">{row.rawIoTimeMs !== null ? `${row.rawIoTimeMs} ms` : '—'}</td>
                <td className="mono">{row.monitorReportTimeMs !== null ? `${row.monitorReportTimeMs} ms` : '—'}</td>
                <td className="mono" style={{ fontWeight: row.internalDemTimeMs ? 700 : 400 }}>
                  {row.internalDemTimeMs !== null ? `${row.internalDemTimeMs} ms` : '—'}
                </td>
                <td className="mono" style={{ fontWeight: row.busUdsTimeMs ? 700 : 400, color: row.busUdsTimeMs ? 'var(--blue)' : undefined }}>
                  {row.busUdsTimeMs !== null ? `${row.busUdsTimeMs} ms` : '—'}
                </td>
                <td style={{ fontSize: '0.81rem' }}>
                  <strong>{row.layer}</strong>
                  <div style={{ color: 'var(--ink-muted)' }}>{row.eventText}</div>
                </td>
                <td><code>{row.udsStatusByte}</code></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Grading Form */}
      <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
        <strong style={{ fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <ShieldCheck size={16} color="var(--violet)" /> Kết luận Bằng chứng từ Trace (Run hiện tại: UDS {pollIntervalMs} ms)
        </strong>
        <div className="grid-4" style={{ gap: 8, marginBottom: 8 }}>
          <label style={{ fontSize: '0.76rem' }}>
            Cận dưới Bus (t_last_fail ms):
            <input
              type="number"
              className="input mono"
              placeholder="vd: 1010"
              value={ansLowerMs}
              onChange={(e) => setAnsLowerMs(e.target.value)}
              style={{ width: '100%', marginTop: 2 }}
            />
          </label>
          <label style={{ fontSize: '0.76rem' }}>
            Cận trên Bus (t_first_clear ms):
            <input
              type="number"
              className="input mono"
              placeholder="vd: 1030"
              value={ansUpperMs}
              onChange={(e) => setAnsUpperMs(e.target.value)}
              style={{ width: '100%', marginTop: 2 }}
            />
          </label>
          <label style={{ fontSize: '0.76rem' }}>
            Internal Dem Qualify (ms):
            <input
              type="number"
              className="input mono"
              placeholder="vd: 1020"
              value={ansInternalMs}
              onChange={(e) => setAnsInternalMs(e.target.value)}
              style={{ width: '100%', marginTop: 2 }}
            />
          </label>
          <label style={{ fontSize: '0.76rem' }}>
            Mốc bắt đầu đếm 1,000ms (ms):
            <input
              type="number"
              className="input mono"
              placeholder="vd: 20"
              value={ansOriginMs}
              onChange={(e) => setAnsOriginMs(e.target.value)}
              style={{ width: '100%', marginTop: 2 }}
            />
          </label>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="text"
            className="input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder="Phân biệt Pass qualification (bit0) với DTC Aging / NvM persistence..."
            value={ansNote}
            onChange={(e) => setAnsNote(e.target.value)}
          />
          <button type="button" className="btn primary" onClick={handleCheck}>
            Chấm bài Lab B
          </button>
        </div>
        {gradeMsg ? (
          <div className={`callout ${gradeMsg.ok ? 'teal' : 'crimson'}`} style={{ marginTop: 10, marginBottom: 0, fontSize: '0.82rem' }}>
            {gradeMsg.text}
          </div>
        ) : null}
      </div>
    </div>
  );
};
