import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, RotateCcw, ShieldCheck } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { COVERAGE_BADGES, EPISTEMIC_LABELS } from '../../data/evidence/types';
import { checkE2eP05, protectE2eP05, type P05ProfileStatus } from './crcEngine';

type P05RunMode = 'reference' | 'corruption' | 'repetition' | 'nonewdata';
type SmSimple = 'E2E_SM_NODATA' | 'E2E_SM_INIT' | 'E2E_SM_VALID' | 'E2E_SM_INVALID';

const TABLE_6_28_EXPECTED = [
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x28, 0x91, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
];

function mapP05ToGenericSm(status: P05ProfileStatus): 'E2E_P_OK' | 'E2E_P_ERROR' | 'E2E_P_REPEATED' | 'E2E_P_NONEWDATA' | 'E2E_P_WRONGSEQUENCE' {
  if (status === 'E2E_P05STATUS_OK' || status === 'E2E_P05STATUS_OKSOMELOST') return 'E2E_P_OK';
  if (status === 'E2E_P05STATUS_REPEATED') return 'E2E_P_REPEATED';
  if (status === 'E2E_P05STATUS_NONEWDATA') return 'E2E_P_NONEWDATA';
  if (status === 'E2E_P05STATUS_WRONGSEQUENCE') return 'E2E_P_WRONGSEQUENCE';
  return 'E2E_P_ERROR';
}

export const E2EP05Lab: React.FC = () => {
  const { state, markLabCompleted, jumpToSpec } = useWorkbench();
  const [runMode, setRunMode] = useState<P05RunMode>('reference');
  const [completedRuns, setCompletedRuns] = useState<Record<P05RunMode, boolean>>({
    reference: false,
    corruption: false,
    repetition: false,
    nonewdata: false,
  });
  const [flippedBit, setFlippedBit] = useState(false);
  const [repeatDelivered, setRepeatDelivered] = useState(false);
  const [noDataTicks, setNoDataTicks] = useState(0);

  const labDone = Boolean(state.completedLabIds['lab-c-e2e-p05']);

  // Baseline protected sample: DataID=0x1234, Offset=64 bits (8B), Counter=0, 16B all zeros
  const protectedSample = useMemo(
    () => protectE2eP05(0x1234, 0, new Array<number>(16).fill(0), 64),
    []
  );

  const rxEval = useMemo(() => {
    const wireBytes = [...protectedSample.frame];
    if (runMode === 'corruption' && flippedBit) {
      wireBytes[12] ^= 0x01; // flip 1 bit in Data Byte 12, CRC Bytes 8..9 untouched
    }

    const prevCounter =
      runMode === 'repetition'
        ? repeatDelivered
          ? 0
          : null
        : runMode === 'nonewdata'
          ? 0
          : null;

    const newDataAvailable = runMode === 'nonewdata' ? noDataTicks === 0 : true;
    const chk = checkE2eP05({
      dataId: 0x1234,
      offsetBits: 64,
      expectedLengthBytes: 16,
      maxDeltaCounter: 1,
      newDataAvailable,
      receivedBytes: wireBytes,
      prevCounter,
    });

    const mapped = mapP05ToGenericSm(chk.status);
    let smState: SmSimple = 'E2E_SM_VALID';
    if (runMode === 'reference') smState = 'E2E_SM_INIT';
    else if (runMode === 'nonewdata') {
      smState = noDataTicks >= 2 ? 'E2E_SM_INVALID' : 'E2E_SM_VALID';
    } else if (runMode === 'corruption' && flippedBit) {
      smState = 'E2E_SM_VALID'; // Window MaxError=1 tolerates 1 single bad sample before going INVALID
    } else if (runMode === 'repetition' && repeatDelivered) {
      smState = 'E2E_SM_VALID';
    }

    return { wireBytes, chk, mapped, smState };
  }, [protectedSample, runMode, flippedBit, repeatDelivered, noDataTicks]);

  const table628Match = protectedSample.frame.every((b, idx) => b === TABLE_6_28_EXPECTED[idx]);

  const markRunVerified = (mode: P05RunMode) => {
    const next = { ...completedRuns, [mode]: true };
    setCompletedRuns(next);
    if (next.reference && next.corruption && next.repetition && next.nonewdata) {
      markLabCompleted('lab-c-e2e-p05');
    }
  };

  return (
    <div className="card" style={{ borderLeft: '4px solid var(--teal)' }}>
      <div className="card-header">
        <div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
            <span className={`badge ${COVERAGE_BADGES['checked-exercise'].badge}`}>
              Lab C · {COVERAGE_BADGES['checked-exercise'].label}
            </span>
            <span className={`badge ${EPISTEMIC_LABELS['standard-requirement'].badge}`}>
              [PRS_E2E_00406] Tables 6.25–6.28
            </span>
            <span className={`badge ${EPISTEMIC_LABELS['example-configuration'].badge}`}>
              DataID=0x1234 · Offset=64b · Len=16B
            </span>
            {labDone ? (
              <span className="badge teal">
                <CheckCircle2 size={13} /> Đã hoàn thành Lab C (4/4 Runs)
              </span>
            ) : null}
          </div>
          <h2 className="card-title">
            Lab C (§5C) · E2E Profile 05 (16-Byte SOME/IP Layout): Protect → Wire → Check → Inverse E2EXf
          </h2>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="btn" onClick={() => jumpToSpec('e2e-prs', 143)}>
            <BookOpen size={14} /> P05 Table 6.28 p.143–144
          </button>
          <button type="button" className="btn" onClick={() => jumpToSpec('e2e-xf', 8)}>
            <BookOpen size={14} /> E2EXf p.8
          </button>
        </div>
      </div>

      {/* Run selector */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
        {(
          [
            ['reference', '1. Reference Match (Table 6.28)'],
            ['corruption', '2. Corruption (Bit-Flip + Keep CRC)'],
            ['repetition', '3. Repetition (Gửi lặp Counter=0)'],
            ['nonewdata', '4. NoNewData (Tăng tick không mẫu)'],
          ] as const
        ).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            className={`tab-btn ${runMode === mode ? 'active' : ''}`}
            style={{ fontSize: '0.78rem', padding: '5px 10px' }}
            onClick={() => setRunMode(mode)}
          >
            {completedRuns[mode] ? '✓ ' : ''}
            {label}
          </button>
        ))}
      </div>

      {/* 16-byte layout visualizer */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gap: 5, marginBottom: 12 }}>
        {rxEval.wireBytes.map((b, idx) => {
          const isCrc = idx === 8 || idx === 9;
          const isCnt = idx === 10;
          const isCorrupted = runMode === 'corruption' && flippedBit && idx === 12;
          return (
            <div
              key={idx}
              style={{
                padding: '5px 4px',
                borderRadius: 6,
                textAlign: 'center',
                border: `1.5px solid ${
                  isCorrupted ? 'var(--crimson)' : isCrc ? 'var(--teal)' : isCnt ? 'var(--amber)' : 'var(--border)'
                }`,
                background: isCorrupted
                  ? 'var(--crimson-soft)'
                  : isCrc
                    ? 'var(--teal-soft)'
                    : isCnt
                      ? 'var(--amber-soft)'
                      : 'var(--surface-alt)',
              }}
            >
              <div style={{ fontSize: '0.65rem', color: 'var(--ink-muted)' }}>
                B{idx} {isCrc ? 'CRC' : isCnt ? 'Cnt' : idx < 8 ? 'Hdr' : 'Data'}
              </div>
              <code style={{ fontWeight: 700, fontSize: '0.8rem' }}>
                {b.toString(16).toUpperCase().padStart(2, '0')}
              </code>
            </div>
          );
        })}
      </div>

      {/* Action Controls per Run */}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        {runMode === 'reference' ? (
          <button
            type="button"
            className="btn primary"
            onClick={() => markRunVerified('reference')}
          >
            <ShieldCheck size={14} /> Xác nhận khớp Table 6.28 ({table628Match ? '16/16 Bytes Match!' : 'Mismatch'})
          </button>
        ) : null}

        {runMode === 'corruption' ? (
          <>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                setFlippedBit(true);
                markRunVerified('corruption');
              }}
            >
              Lật bit 0 của Byte 12 (Giữ CRC 28 91)
            </button>
            <button type="button" className="btn" onClick={() => setFlippedBit(false)}>
              <RotateCcw size={13} /> Hoàn tác bit
            </button>
          </>
        ) : null}

        {runMode === 'repetition' ? (
          <>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                setRepeatDelivered(true);
                markRunVerified('repetition');
              }}
            >
              Giao lại đúng khung Counter=0 lần thứ 2
            </button>
            <button type="button" className="btn" onClick={() => setRepeatDelivered(false)}>
              <RotateCcw size={13} /> Reset lịch sử về lần nhận đầu
            </button>
          </>
        ) : null}

        {runMode === 'nonewdata' ? (
          <>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                const next = noDataTicks + 1;
                setNoDataTicks(next);
                if (next >= 2) markRunVerified('nonewdata');
              }}
            >
              Chạy Check Tick không có mẫu mới (NoData = {noDataTicks})
            </button>
            <button type="button" className="btn" onClick={() => setNoDataTicks(0)}>
              <RotateCcw size={13} /> Reset Ticks
            </button>
          </>
        ) : null}
      </div>

      {/* Separate Verdict Boxes: API Return vs Profile Status vs SM vs Inverse E2EXf */}
      <div className="grid-4" style={{ gap: 8 }}>
        <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--ink-subtle)', fontWeight: 700 }}>1. API Return (E2E_P05Check)</div>
          <code style={{ fontWeight: 700, color: 'var(--blue)' }}>{rxEval.chk.apiReturn}</code>
          <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: 2 }}>
            Hàm chạy thành công không NULL/Wrong length (khác với Profile Status!).
          </div>
        </div>
        <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--ink-subtle)', fontWeight: 700 }}>2. Profile Status</div>
          <code
            style={{
              fontWeight: 700,
              color: rxEval.chk.status.includes('OK') ? 'var(--teal)' : 'var(--crimson)',
            }}
          >
            {rxEval.chk.status}
          </code>
          <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: 2 }}>
            RxCRC={rxEval.chk.receivedCrc !== null ? `0x${rxEval.chk.receivedCrc.toString(16).toUpperCase()}` : '—'} ·
            Calc={rxEval.chk.computedCrc !== null ? `0x${rxEval.chk.computedCrc.toString(16).toUpperCase()}` : '—'}
          </div>
        </div>
        <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--ink-subtle)', fontWeight: 700 }}>3. State Machine (SM)</div>
          <code style={{ fontWeight: 700, color: rxEval.smState === 'E2E_SM_INVALID' ? 'var(--crimson)' : 'var(--teal)' }}>
            {rxEval.smState}
          </code>
          <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: 2 }}>
            Mapped: <code>{rxEval.mapped}</code> (MaxErrorWin=1).
          </div>
        </div>
        <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--ink-subtle)', fontWeight: 700 }}>4. Inverse E2EXf → App SW-C</div>
          <strong style={{ fontSize: '0.82rem' }}>
            {rxEval.chk.status === 'E2E_P05STATUS_OK'
              ? 'Dùng giá trị mới'
              : rxEval.smState === 'E2E_SM_INVALID'
                ? 'Fallback Safe Default!'
                : 'Cảnh báo 1 mẫu xấu (SM còn VALID)'}
          </strong>
          <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: 2 }}>
            SW-C nhận meta status từ Transformer.
          </div>
        </div>
      </div>
    </div>
  );
};
