import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  Filter,
  Layers,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { DTC_STATUS_BITS } from '../../data/comstack/diagstack';
import { useWorkbench } from '../../context/WorkbenchContext';
import {
  DEM_APP_BASES,
  DEM_APP_CODE_TEMPLATES,
  DEM_APP_INTEGRATION_MATRIX,
  DEM_ATTRIBUTES_CATALOG,
  DEM_COMBINED_BIT_RULES,
  DEM_EVENT_STATUS_VALUES,
  DEM_PRACTICAL_TRAPS,
  DEM_PRESET_DTCS,
  DEM_WORKFLOW_STEPS,
  decodeUdsDtc24,
  type DemAttrCategory,
  type DemCodeTemplate,
} from './demData';

type DtcSubTab = 'mapping' | 'catalog';

export interface DemStudioViewProps {
  section?: 'event' | 'dtc' | 'appbase';
}

interface EventLogEntry {
  id: number;
  action: string;
  outcome: 'accepted' | 'debouncing' | 'suppressed' | 'cycle';
  detail: string;
}

interface EventSimState {
  opCycleActive: boolean;
  enableCond: boolean;
  storageCond: boolean;
  recoverableInSameCycle: boolean;
  jumpUp: boolean;
  jumpDown: boolean;
  confirmThreshold: 1 | 2;
  hasDtcRef: boolean;
  counter: number;
  statusByte: number; // UDS 8-bit
  tripCounter: number;
  storedInMemory: boolean;
  snapshotCaptured: boolean;
  logs: EventLogEntry[];
}

const FAILED_THRESHOLD = 10;
const PASSED_THRESHOLD = -10;
const INC_STEP = 3;
const DEC_STEP = 2;

const INITIAL_EVENT_SIM: EventSimState = {
  opCycleActive: true,
  enableCond: true,
  storageCond: true,
  recoverableInSameCycle: true,
  jumpUp: true,
  jumpDown: true,
  confirmThreshold: 1,
  hasDtcRef: true,
  counter: 0,
  statusByte: 0x50, // Bit4 testNotCompletedSinceLastClear + Bit6 testNotCompletedThisOperationCycle
  tripCounter: 0,
  storedInMemory: false,
  snapshotCaptured: false,
  logs: [
    {
      id: 1,
      action: 'Init / Operation Cycle Started',
      outcome: 'cycle',
      detail: 'Status = 0x50 (bit4 & bit6 = 1: chưa test xong). Debounce counter = 0.',
    },
  ],
};

function fmtByte(n: number): string {
  return `0x${(n & 0xff).toString(16).toUpperCase().padStart(2, '0')}`;
}

function fmtBin8(n: number): string {
  return `0b${(n & 0xff).toString(2).padStart(8, '0')}`;
}

function counterToFdc(counter: number): number {
  if (counter >= FAILED_THRESHOLD) return 127;
  if (counter <= PASSED_THRESHOLD) return -128;
  if (counter > 0) return Math.round((counter / FAILED_THRESHOLD) * 127);
  if (counter < 0) return Math.round((counter / Math.abs(PASSED_THRESHOLD)) * 128);
  return 0;
}

function prependLog(
  prev: EventSimState,
  action: string,
  outcome: EventLogEntry['outcome'],
  detail: string
): EventLogEntry[] {
  const entry: EventLogEntry = {
    id: (prev.logs[0]?.id ?? 0) + 1,
    action,
    outcome,
    detail,
  };
  return [entry, ...prev.logs].slice(0, 10);
}

function applyQualifiedFail(prev: EventSimState, nextCounter: number, sourceAction: string): EventSimState {
  const alreadyFailedThisCycle = (prev.statusByte & 0x02) !== 0;
  let nextTrip = prev.tripCounter;
  if (!alreadyFailedThisCycle) {
    nextTrip = Math.min(prev.confirmThreshold, prev.tripCounter + 1);
  }

  let nextStatus = (prev.statusByte | 0x01 | 0x02 | 0x04 | 0x20) & ~0x50;
  let stored = prev.storedInMemory;
  let snapshot = prev.snapshotCaptured;
  let storageNote = '';

  if (!prev.storageCond) {
    // StorageCondition FALSE: bit0/bit1/bit6/bit4 update for runtime monitoring & FiM,
    // but Event Memory persistence (Confirmed/Snapshot) is blocked.
    nextStatus = (prev.statusByte | 0x01 | 0x02 | 0x20) & ~0x50;
    storageNote = 'StorageCondition = FALSE → bit0=1 (FiM vẫn thấy), nhưng CHẶN ghi Event Memory / Snapshot!';
  } else {
    if (nextTrip >= prev.confirmThreshold) {
      nextStatus |= 0x08 | 0x80; // confirmedDTC + WIR
    }
    stored = prev.hasDtcRef;
    snapshot = prev.hasDtcRef;
    storageNote = prev.hasDtcRef
      ? nextTrip >= prev.confirmThreshold
        ? `Confirmed (trip ${nextTrip}/${prev.confirmThreshold}) · Đã lưu Event Memory & Snapshot.`
        : `Pending (trip ${nextTrip}/${prev.confirmThreshold}) · Cần thêm cycle fail để Confirmed.`
      : 'DemDTCRef trống → Không tạo DTC ngoài Event Memory (Event nội bộ cho FiM).';
  }

  return {
    ...prev,
    counter: nextCounter,
    statusByte: nextStatus,
    tripCounter: nextTrip,
    storedInMemory: stored,
    snapshotCaptured: snapshot,
    logs: prependLog(
      prev,
      sourceAction,
      'accepted',
      `Chốt FAILED (counter=${nextCounter}, FDC=+127). ${storageNote}`
    ),
  };
}

function applyQualifiedPass(prev: EventSimState, nextCounter: number, sourceAction: string): EventSimState {
  const failedThisCycle = (prev.statusByte & 0x02) !== 0;
  if (!prev.recoverableInSameCycle && failedThisCycle) {
    return {
      ...prev,
      counter: nextCounter,
      logs: prependLog(
        prev,
        sourceAction,
        'suppressed',
        'BỊ LỜ ĐI vì DemEventRecoverableInSameOperationCycle = FALSE và bit1 (testFailedThisOperationCycle) đã lên 1 trong cycle này!'
      ),
    };
  }

  const nextStatus = prev.statusByte & ~0x01 & ~0x40 & ~0x10;

  return {
    ...prev,
    counter: nextCounter,
    statusByte: nextStatus,
    logs: prependLog(
      prev,
      sourceAction,
      'accepted',
      `Chốt PASSED (counter=${nextCounter}, FDC=-128). Bit0 testFailed → 0, bit4/bit6 → 0 (đã test xong).`
    ),
  };
}

const ATTR_CATEGORIES: ('All' | DemAttrCategory)[] = [
  'All',
  'DemEventParameter',
  'Debounce',
  'DemDTC & Mapping',
  'DemDTCAttributes & Memory',
  'Indicator & Aging',
  'APIs & Callbacks',
];

export const DemStudioView: React.FC<DemStudioViewProps> = ({ section = 'event' }) => {
  const { jumpToSpec, setStackTab } = useWorkbench();
  const [dtcSubTab, setDtcSubTab] = useState<DtcSubTab>('mapping');

  // Tab 1: Event & Debounce Simulator
  const [sim, setSim] = useState<EventSimState>(INITIAL_EVENT_SIM);

  // Tab 2: DTC Mapping & Event Combination
  const [dtcHigh, setDtcHigh] = useState<number>(0xc1);
  const [dtcMid, setDtcMid] = useState<number>(0x00);
  const [dtcFtb, setDtcFtb] = useState<number>(0x87);

  const [combMode, setCombMode] = useState<'single' | 'onstorage' | 'onretrieval'>('single');
  const [singleMask, setSingleMask] = useState<number>(0x09);
  const [eventAMask, setEventAMask] = useState<number>(0x2f); // active + pending + confirmed
  const [eventBMask, setEventBMask] = useState<number>(0x50); // not completed yet
  const [availMask, setAvailMask] = useState<number>(0xff);
  const [testerMask, setTesterMask] = useState<number>(0x09);

  // Tab 3: Attributes Catalog filter
  const [attrCategory, setAttrCategory] = useState<'All' | DemAttrCategory>('All');
  const [attrSearch, setAttrSearch] = useState<string>('');

  // Tab 5: App / SW-C & CDD Code Template switcher
  const [templateId, setTemplateId] = useState<DemCodeTemplate['id']>('swc-rte');
  const activeTemplate = useMemo(
    () => DEM_APP_CODE_TEMPLATES.find((t) => t.id === templateId) ?? DEM_APP_CODE_TEMPLATES[0],
    [templateId]
  );

  const decodedDtc = useMemo(() => decodeUdsDtc24(dtcHigh, dtcMid, dtcFtb), [dtcHigh, dtcMid, dtcFtb]);

  const combinedRawStatus = useMemo(() => {
    if (combMode === 'single') return singleMask;
    let combined = 0;
    for (const rule of DEM_COMBINED_BIT_RULES) {
      const bitA = (eventAMask >> rule.bit) & 1;
      const bitB = (eventBMask >> rule.bit) & 1;
      const res = rule.op === 'OR' ? bitA | bitB : bitA & bitB;
      if (res) combined |= 1 << rule.bit;
    }
    return combined;
  }, [combMode, singleMask, eventAMask, eventBMask]);

  const reportedDtcStatus = combinedRawStatus & availMask;

  const filteredAttributes = useMemo(() => {
    const q = attrSearch.trim().toLowerCase();
    return DEM_ATTRIBUTES_CATALOG.filter((item) => {
      if (attrCategory !== 'All' && item.category !== attrCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.container.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.practicalNote.toLowerCase().includes(q)
      );
    });
  }, [attrCategory, attrSearch]);

  const handleReportStatus = (kind: 'PREFAILED' | 'PREPASSED' | 'FAILED' | 'PASSED') => {
    setSim((prev) => {
      if (!prev.opCycleActive) {
        return {
          ...prev,
          logs: prependLog(
            prev,
            `Dem_SetEventStatus(${kind})`,
            'suppressed',
            'BỊ TỪ CHỐI (E_NOT_OK): Operation Cycle chưa ACTIVE (chưa gọi Dem_SetOperationCycleState START).'
          ),
        };
      }

      if (!prev.enableCond) {
        return {
          ...prev,
          logs: prependLog(
            prev,
            `Dem_SetEventStatus(${kind})`,
            'suppressed',
            'BỊ BỎ QUA: DemEnableCondition = FALSE (đóng băng debounce & status bit).'
          ),
        };
      }

      if (kind === 'FAILED') {
        return applyQualifiedFail(prev, FAILED_THRESHOLD, 'Dem_SetEventStatus(FAILED)');
      }

      if (kind === 'PASSED') {
        return applyQualifiedPass(prev, PASSED_THRESHOLD, 'Dem_SetEventStatus(PASSED)');
      }

      if (kind === 'PREFAILED') {
        let base = prev.counter;
        let jumpNote = '';
        if (prev.jumpUp && base < 0) {
          base = 0;
          jumpNote = 'JumpUp → 0 rồi ';
        }
        const nextCounter = Math.min(FAILED_THRESHOLD, base + INC_STEP);
        if (nextCounter >= FAILED_THRESHOLD) {
          return applyQualifiedFail(prev, nextCounter, `Dem_SetEventStatus(PREFAILED) [${jumpNote}+${INC_STEP}]`);
        }
        return {
          ...prev,
          counter: nextCounter,
          logs: prependLog(
            prev,
            'Dem_SetEventStatus(PREFAILED)',
            'debouncing',
            `${jumpNote}tăng +${INC_STEP} → counter = ${nextCounter}/${FAILED_THRESHOLD} (FDC=${counterToFdc(nextCounter)}). Chưa chạm ngưỡng FAILED.`
          ),
        };
      }

      // PREPASSED
      let base = prev.counter;
      let jumpNote = '';
      if (prev.jumpDown && base > 0) {
        base = 0;
        jumpNote = 'JumpDown → 0 rồi ';
      }
      const nextCounter = Math.max(PASSED_THRESHOLD, base - DEC_STEP);
      if (nextCounter <= PASSED_THRESHOLD) {
        return applyQualifiedPass(prev, nextCounter, `Dem_SetEventStatus(PREPASSED) [${jumpNote}-${DEC_STEP}]`);
      }
      return {
        ...prev,
        counter: nextCounter,
        logs: prependLog(
          prev,
          'Dem_SetEventStatus(PREPASSED)',
          'debouncing',
          `${jumpNote}giảm -${DEC_STEP} → counter = ${nextCounter}/${PASSED_THRESHOLD} (FDC=${counterToFdc(nextCounter)}). Chưa chạm ngưỡng PASSED.`
        ),
      };
    });
  };

  const handleNewOpCycle = () => {
    setSim((prev) => {
      const failedInPrevCycle = (prev.statusByte & 0x02) !== 0;
      const testedInPrevCycle = (prev.statusByte & 0x40) === 0;
      let nextStatus = (prev.statusByte & ~0x02) | 0x40; // clear bit1, set bit6
      let nextTrip = prev.tripCounter;
      let note = 'Reset bit1 (testFailedThisOpCycle=0) và set bit6 (testNotCompletedThisOpCycle=1).';

      // If previous cycle completed without failure, clear pendingDTC (bit2) and reset trip counter
      if (testedInPrevCycle && !failedInPrevCycle) {
        nextStatus &= ~0x04;
        nextTrip = 0;
        note += ' Chu kỳ trước đã test PASSED hoàn toàn → xóa pendingDTC (bit2) & reset Trip Counter.';
      }

      return {
        ...prev,
        opCycleActive: true,
        counter: 0,
        statusByte: nextStatus,
        tripCounter: nextTrip,
        logs: prependLog(prev, 'New Operation Cycle (Restart)', 'cycle', note),
      };
    });
  };

  const handleClearDtc = () => {
    setSim((prev) => ({
      ...prev,
      counter: 0,
      statusByte: 0x50,
      tripCounter: 0,
      storedInMemory: false,
      snapshotCaptured: false,
      logs: prependLog(
        prev,
        'UDS 0x14 ClearDTC',
        'cycle',
        'Xóa Event Memory, Snapshot, Trip Counter → Status = 0x50 (bit4 & bit6 = 1).'
      ),
    }));
  };

  const fdcVal = counterToFdc(sim.counter);
  const meterPct = ((sim.counter - PASSED_THRESHOLD) / (FAILED_THRESHOLD - PASSED_THRESHOLD)) * 100;

  const headerTitle =
    section === 'event'
      ? 'DEM · Tạo & Set Event (Lifecycle, Debounce & Conditions)'
      : section === 'dtc'
        ? 'DEM · Map Event → DTC ra ngoài & Catalog Attributes'
        : 'App Layer · SW-C, CDD & Legacy App Integration Base';

  const headerDesc =
    section === 'event' ? (
      <>
        Cách tạo <code>DemEventParameter</code>, lọc nhiễu qua <strong>Debounce</strong>, áp{' '}
        <code>OperationCycle</code> / <code>EnableCondition</code> / <code>StorageCondition</code> và gọi{' '}
        <code>Dem_SetEventStatus()</code>.
      </>
    ) : section === 'dtc' ? (
      <>
        Cấu hình <code>DemDTCRef</code> (<code>0..1</code>, <code>1→1</code>, <code>N→1</code>{' '}
        <code>[Dem441]</code>), giải mã 24-bit <code>DemDtcValue</code>, xuất qua <code>Dcm 0x19</code> &amp; tra cứu{' '}
        <strong>{DEM_ATTRIBUTES_CATALOG.length} Attributes</strong>.
      </>
    ) : (
      <>
        Phần code <strong>App</strong> nằm trên <code>RTE</code> (hoặc <code>CDD</code>): không viết tự do mà tuân
        thủ 5 lớp Base chuẩn dự án ô tô, kèm code C mẫu tích hợp với <code>Dem</code> và <code>FiM</code>.
      </>
    );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h1>{headerTitle}</h1>
            <p>{headerDesc}</p>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {section !== 'event' ? (
              <button type="button" className="btn" onClick={() => setStackTab('dem')}>
                Tạo &amp; Set Event
              </button>
            ) : null}
            {section !== 'dtc' ? (
              <button type="button" className="btn" onClick={() => setStackTab('dtc')}>
                Map DTC &amp; Attributes
              </button>
            ) : null}
            {section !== 'appbase' ? (
              <button type="button" className="btn" onClick={() => setStackTab('appbase')}>
                App / SW-C Base
              </button>
            ) : null}
            <button type="button" className="btn" onClick={() => jumpToSpec('layered-arch', 157)}>
              <BookOpen size={14} /> Spec Dem p.167
            </button>
          </div>
        </div>
      </div>

      {section === 'dtc' ? (
        <div className="tab-bar" role="tablist" aria-label="DEM DTC and Attributes">
          <button
            type="button"
            role="tab"
            aria-selected={dtcSubTab === 'mapping'}
            className={`tab-btn ${dtcSubTab === 'mapping' ? 'active' : ''}`}
            onClick={() => setDtcSubTab('mapping')}
          >
            1. Lab Map Event → DTC &amp; Event Combination
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={dtcSubTab === 'catalog'}
            className={`tab-btn ${dtcSubTab === 'catalog' ? 'active' : ''}`}
            onClick={() => setDtcSubTab('catalog')}
          >
            2. Catalog {DEM_ATTRIBUTES_CATALOG.length} Attributes · Quy trình &amp; Bẫy
          </button>
        </div>
      ) : null}

      {section === 'event' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Cpu size={17} /> Luồng xử lý khi gọi <code>Dem_SetEventStatus(EventId, Status)</code>
              </h2>
              <span className="badge violet">Internal Pipeline</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {[
                { label: 'SW-C / BSW Monitor', sub: 'SetEventStatus / ReportErrorStatus', tone: 'blue' },
                { label: 'DemEventAvailable & OpCycle', sub: 'Event bật? Cycle đang START?', tone: 'teal' },
                { label: 'DemEnableCondition', sub: 'FALSE → bỏ qua hoàn toàn', tone: 'amber' },
                { label: 'Debounce Engine', sub: 'Counter / Time / MonitorInternal', tone: 'violet' },
                { label: 'Event Status Byte', sub: '8-bit ISO 14229 + FiM trigger', tone: 'blue' },
                { label: 'DemStorageCondition', sub: 'FALSE → không ghi Event Memory', tone: 'crimson' },
              ].map((node, idx, arr) => (
                <React.Fragment key={node.label}>
                  <div
                    style={{
                      padding: '8px 11px',
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      background: 'var(--surface-alt)',
                      minWidth: 145,
                      flex: '1 1 145px',
                    }}
                  >
                    <span className={`badge ${node.tone}`} style={{ marginBottom: 4 }}>
                      {node.label}
                    </span>
                    <div style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>{node.sub}</div>
                  </div>
                  {idx < arr.length - 1 ? <ArrowRight size={15} color="var(--ink-subtle)" /> : null}
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Lab A · Mô phỏng Set Event &amp; Counter Debounce</h2>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setSim(INITIAL_EVENT_SIM)}
                  style={{ fontSize: '0.78rem', padding: '5px 10px' }}
                >
                  <RotateCcw size={13} /> Reset Lab
                </button>
              </div>

              <div className="grid-2" style={{ gap: 8, marginBottom: 14 }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                    fontSize: '0.82rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={sim.opCycleActive}
                    onChange={(e) => setSim((p) => ({ ...p, opCycleActive: e.target.checked }))}
                  />
                  <span>
                    <strong>Operation Cycle</strong> ACTIVE
                  </span>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                    fontSize: '0.82rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={sim.enableCond}
                    onChange={(e) => setSim((p) => ({ ...p, enableCond: e.target.checked }))}
                  />
                  <span>
                    <strong>EnableCondition</strong> Fulfilled
                  </span>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                    fontSize: '0.82rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={sim.storageCond}
                    onChange={(e) => setSim((p) => ({ ...p, storageCond: e.target.checked }))}
                  />
                  <span>
                    <strong>StorageCondition</strong> Fulfilled
                  </span>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                    fontSize: '0.82rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={sim.recoverableInSameCycle}
                    onChange={(e) => setSim((p) => ({ ...p, recoverableInSameCycle: e.target.checked }))}
                  />
                  <span>
                    <strong>RecoverableInSameCycle</strong>
                  </span>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                    fontSize: '0.82rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={sim.jumpUp}
                    onChange={(e) => setSim((p) => ({ ...p, jumpUp: e.target.checked }))}
                  />
                  <span>
                    <strong>JumpUp</strong> (0) / <strong>JumpDown</strong>{' '}
                    <input
                      type="checkbox"
                      checked={sim.jumpDown}
                      onChange={(e) => setSim((p) => ({ ...p, jumpDown: e.target.checked }))}
                      aria-label="Toggle JumpDown"
                      style={{ marginLeft: 4 }}
                    />
                  </span>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                    fontSize: '0.82rem',
                  }}
                >
                  <span>
                    <strong>Trip Confirm</strong>
                  </span>
                  <select
                    className="select"
                    value={sim.confirmThreshold}
                    onChange={(e) =>
                      setSim((p) => ({ ...p, confirmThreshold: Number(e.target.value) as 1 | 2 }))
                    }
                    style={{ padding: '2px 8px' }}
                  >
                    <option value={1}>1 cycle</option>
                    <option value={2}>2 cycles</option>
                  </select>
                </label>
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 12,
                  fontSize: '0.83rem',
                }}
              >
                <input
                  type="checkbox"
                  checked={sim.hasDtcRef}
                  onChange={(e) => setSim((p) => ({ ...p, hasDtcRef: e.target.checked }))}
                />
                <span>
                  Gắn <code>DemDTCRef</code> (tạo DTC ra ngoài; bỏ tick để thử Event nội bộ chỉ dùng cho FiM)
                </span>
              </label>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
                <button type="button" className="btn" onClick={() => handleReportStatus('PREFAILED')}>
                  PREFAILED (+{INC_STEP})
                </button>
                <button type="button" className="btn" onClick={() => handleReportStatus('PREPASSED')}>
                  PREPASSED (-{DEC_STEP})
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ borderColor: 'var(--crimson-border)', color: 'var(--crimson)' }}
                  onClick={() => handleReportStatus('FAILED')}
                >
                  FAILED (Direct)
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ borderColor: 'var(--teal-border)', color: 'var(--teal)' }}
                  onClick={() => handleReportStatus('PASSED')}
                >
                  PASSED (Direct)
                </button>
                <button type="button" className="btn" onClick={handleNewOpCycle}>
                  New OpCycle
                </button>
                <button type="button" className="btn primary" onClick={handleClearDtc}>
                  0x14 ClearDTC
                </button>
              </div>

              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: 'var(--surface-alt)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 6 }}>
                  <span className="mono">PASSED ({PASSED_THRESHOLD})</span>
                  <strong>
                    Counter: <span className="mono">{sim.counter}</span> · FDC: <span className="mono">{fdcVal}</span>
                  </strong>
                  <span className="mono">FAILED (+{FAILED_THRESHOLD})</span>
                </div>
                <div
                  style={{
                    height: 12,
                    borderRadius: 999,
                    background: 'linear-gradient(90deg, var(--teal-soft) 0%, #e2e8f0 50%, var(--crimson-soft) 100%)',
                    border: '1px solid var(--border)',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: 0,
                      bottom: 0,
                      width: 2,
                      background: 'var(--border-strong)',
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      left: `calc(${Math.max(2, Math.min(98, meterPct))}% - 6px)`,
                      top: 1,
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      background: sim.counter > 0 ? 'var(--crimson)' : sim.counter < 0 ? 'var(--teal)' : 'var(--blue)',
                      transition: 'left 0.15s ease',
                    }}
                  />
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 6 }}>
                  Config mẫu: <code>IncStep=+{INC_STEP}</code> · <code>DecStep=-{DEC_STEP}</code> ·{' '}
                  <code>FailedThreshold=+{FAILED_THRESHOLD}</code> · <code>PassedThreshold={PASSED_THRESHOLD}</code>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Trạng thái Event &amp; Memory hiện tại</h2>
                  <span className={`badge ${sim.storedInMemory ? 'crimson' : 'teal'}`}>
                    {sim.storedInMemory ? 'Stored in Event Memory' : 'Not in Event Memory'}
                  </span>
                </div>
                <pre className="code-block" style={{ marginBottom: 12 }}>
                  {`EventStatusByte = ${fmtByte(sim.statusByte)} (${fmtBin8(sim.statusByte)})\n` +
                    `  bit0 testFailed                  = ${(sim.statusByte & 1) !== 0}\n` +
                    `  bit1 testFailedThisOpCycle       = ${(sim.statusByte & 2) !== 0}\n` +
                    `  bit2 pendingDTC                  = ${(sim.statusByte & 4) !== 0}\n` +
                    `  bit3 confirmedDTC                = ${(sim.statusByte & 8) !== 0}\n` +
                    `  bit4 testNotCompletedSinceClear  = ${(sim.statusByte & 16) !== 0}\n` +
                    `  bit6 testNotCompletedThisOpCycle = ${(sim.statusByte & 64) !== 0}\n` +
                    `TripCounter = ${sim.tripCounter}/${sim.confirmThreshold} · DemDTCRef = ${sim.hasDtcRef ? 'Linked' : 'None (FiM-only)'} · Snapshot = ${sim.snapshotCaptured ? 'Captured' : 'None'}`}
                </pre>

                <strong style={{ fontSize: '0.84rem', display: 'block', marginBottom: 8 }}>
                  Nhật ký xử lý của Dem (mới nhất ở trên):
                </strong>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto' }}>
                  {sim.logs.map((log) => (
                    <div
                      key={log.id}
                      className={`callout ${
                        log.outcome === 'suppressed'
                          ? 'amber'
                          : log.outcome === 'accepted'
                            ? 'teal'
                            : ''
                      }`}
                      style={{ margin: 0, padding: '8px 10px' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: '0.79rem' }}>
                        <strong>{log.action}</strong>
                        <span className="badge">{log.outcome}</span>
                      </div>
                      <div style={{ fontSize: '0.78rem', marginTop: 2 }}>{log.detail}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Các giá trị <code>Dem_EventStatusType</code> khi Set Event</h2>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Enum Constant</th>
                    <th>Mã</th>
                    <th>Tác động lên Debounce &amp; Event Status</th>
                    <th>Khi nào dùng trên dự án</th>
                  </tr>
                </thead>
                <tbody>
                  {DEM_EVENT_STATUS_VALUES.map((row) => (
                    <tr key={row.enumName}>
                      <td>
                        <code style={{ fontWeight: 700 }}>{row.enumName}</code>
                      </td>
                      <td className="mono">{row.value}</td>
                      <td style={{ fontSize: '0.83rem' }}>{row.debounceEffect}</td>
                      <td style={{ fontSize: '0.83rem' }}>{row.usage}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {section === 'dtc' && dtcSubTab === 'mapping' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Layers size={17} /> Kiến trúc Map Event → DTC ra ngoài (<code>DemEventParameter</code> → <code>DemDTC</code> → <code>Dcm 0x19</code>)
              </h2>
              <span className="badge blue">ARXML Reference Chain</span>
            </div>

            <div className="grid-3" style={{ gap: 10 }}>
              <div className="callout" style={{ margin: 0 }}>
                <strong>1. 0..1 Optional (Không map DTC)</strong>
                <div style={{ fontSize: '0.82rem', marginTop: 4 }}>
                  <code>DemDTCRef</code> để trống → Event chỉ chạy nội bộ trong Dem để khóa chức năng qua{' '}
                  <code>FiM_GetFunctionPermission()</code> hoặc callback SW-C. <strong>Tester không thấy DTC</strong>.
                </div>
              </div>
              <div className="callout teal" style={{ margin: 0 }}>
                <strong>2. 1-to-1 Mapping (Phổ biến nhất)</strong>
                <div style={{ fontSize: '0.82rem', marginTop: 4 }}>
                  1 <code>DemEventParameter</code> → 1 <code>DemDTC</code> (mã 3-byte <code>DemDtcValue</code>) → 1{' '}
                  <code>DemDTCAttributes</code>. Mỗi lỗi có DTC, Snapshot &amp; ExtData riêng khi đọc UDS{' '}
                  <code>0x19</code>.
                </div>
              </div>
              <div className="callout violet" style={{ margin: 0 }}>
                <strong>3. N-to-1 Event Combination</strong>
                <div style={{ fontSize: '0.82rem', marginTop: 4 }}>
                  Nhiều Event cùng trỏ về 1 <code>DemDTC</code> (vd: 3 lỗi mạch cùng thành 1 DTC). Dùng{' '}
                  <code>EVCOMB_ONSTORAGE</code> (chung 1 slot nhớ) hoặc <code>EVCOMB_ONRETRIEVAL</code> (riêng slot, gộp khi đọc).
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Database size={17} /> Lab B · Giải mã 24-bit UDS DTC (<code>DemDtcValue</code> = 2B Base + 1B FTB)
              </h2>
              <span className="badge teal">{decodedDtc.isoCode}</span>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              {DEM_PRESET_DTCS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="btn"
                  style={{ fontSize: '0.78rem', padding: '5px 10px' }}
                  onClick={() => {
                    setDtcHigh(preset.highByte);
                    setDtcMid(preset.midByte);
                    setDtcFtb(preset.ftb);
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid-3" style={{ gap: 10, marginBottom: 12 }}>
              <label style={{ fontSize: '0.82rem' }}>
                <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
                  HighByte (Bits 7..6 = P/C/B/U)
                </span>
                <input
                  type="text"
                  className="input mono"
                  style={{ width: '100%' }}
                  value={dtcHigh.toString(16).toUpperCase().padStart(2, '0')}
                  onChange={(e) => {
                    const v = Number.parseInt(e.target.value, 16);
                    if (!Number.isNaN(v)) setDtcHigh(v & 0xff);
                  }}
                />
              </label>
              <label style={{ fontSize: '0.82rem' }}>
                <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>MidByte (2 digit thấp của mã)</span>
                <input
                  type="text"
                  className="input mono"
                  style={{ width: '100%' }}
                  value={dtcMid.toString(16).toUpperCase().padStart(2, '0')}
                  onChange={(e) => {
                    const v = Number.parseInt(e.target.value, 16);
                    if (!Number.isNaN(v)) setDtcMid(v & 0xff);
                  }}
                />
              </label>
              <label style={{ fontSize: '0.82rem' }}>
                <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
                  LowByte / FTB (Failure Type Byte)
                </span>
                <input
                  type="text"
                  className="input mono"
                  style={{ width: '100%' }}
                  value={dtcFtb.toString(16).toUpperCase().padStart(2, '0')}
                  onChange={(e) => {
                    const v = Number.parseInt(e.target.value, 16);
                    if (!Number.isNaN(v)) setDtcFtb(v & 0xff);
                  }}
                />
              </label>
            </div>

            <pre className="code-block" style={{ margin: 0 }}>
              {`DemDtcValue (UDS 3-byte) = 0x${decodedDtc.hex24}  →  Hiển thị chuẩn ISO: ${decodedDtc.isoCode}\n` +
                `  Hệ thống : ${decodedDtc.systemLetter} — ${decodedDtc.systemLabel}\n` +
                `  Sub-type : FTB 0x${decodedDtc.ftbHex} — ${decodedDtc.ftbHint}\n` +
                `  UDS 0x19 : Tester gửi "19 02 09" → ECU trả "59 02 <AvailMask> ${dtcHigh
                  .toString(16)
                  .toUpperCase()
                  .padStart(2, '0')} ${dtcMid.toString(16).toUpperCase().padStart(2, '0')} ${decodedDtc.ftbHex} <DTCStatusByte>"`}
            </pre>
          </div>

          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Lab C · Tính DTC Status Byte (Single vs Combined [Dem441])</h2>
                <select
                  className="select"
                  value={combMode}
                  onChange={(e) => setCombMode(e.target.value as 'single' | 'onstorage' | 'onretrieval')}
                  style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                >
                  <option value="single">1 Event → 1 DTC</option>
                  <option value="onstorage">N→1 EVCOMB_ONSTORAGE (1 slot)</option>
                  <option value="onretrieval">N→1 EVCOMB_ONRETRIEVAL (2 slot)</option>
                </select>
              </div>

              {combMode === 'single' ? (
                <div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setSingleMask((m) => (m | 0x0f | 0x20) & ~0x50)}
                    >
                      Event FAILED
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setSingleMask((m) => m & ~0x01 & ~0x40 & ~0x10)}
                    >
                      Event PASSED
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setSingleMask((m) => (m & ~0x02) | 0x40)}
                    >
                      New OpCycle
                    </button>
                    <button type="button" className="btn primary" onClick={() => setSingleMask(0x50)}>
                      0x14 ClearDTC
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {DTC_STATUS_BITS.map((b) => {
                      const on = ((singleMask >> b.bit) & 1) === 1;
                      return (
                        <button
                          key={b.bit}
                          type="button"
                          onClick={() => setSingleMask((prev) => prev ^ (1 << b.bit))}
                          style={{
                            textAlign: 'left',
                            padding: '8px 12px',
                            borderRadius: 8,
                            border: `1.5px solid ${on ? 'var(--blue)' : 'var(--border)'}`,
                            background: on ? 'var(--blue-soft)' : 'var(--surface-alt)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                          }}
                        >
                          <span className="mono" style={{ fontWeight: 700, minWidth: 46 }}>
                            Bit {b.bit}
                          </span>
                          <span className={`badge ${on ? 'blue' : ''}`} style={{ minWidth: 28, justifyContent: 'center' }}>
                            {on ? '1' : '0'}
                          </span>
                          <div style={{ flex: 1 }}>
                            <code style={{ fontWeight: 700, fontSize: '0.82rem' }}>{b.name}</code>
                            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{b.desc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="callout" style={{ margin: 0 }}>
                    <strong>
                      {combMode === 'onstorage'
                        ? 'EVCOMB_ONSTORAGE: Event A & Event B dùng CHUNG 1 slot Event Memory'
                        : 'EVCOMB_ONRETRIEVAL: Event A & Event B giữ 2 slot riêng, gộp status khi Dcm đọc'}
                    </strong>
                    <div style={{ fontSize: '0.8rem', marginTop: 2 }}>
                      Click từng bit của Event A và Event B để xem quy tắc <strong>OR</strong> (Bits 0,1,2,3,5,7) vs{' '}
                      <strong>AND</strong> (Bits 4,6) theo yêu cầu AUTOSAR <code>[Dem441]</code>.
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button type="button" className="btn" onClick={() => setEventAMask(0x2f)}>
                      Event A: Active+Confirmed (0x2F)
                    </button>
                    <button type="button" className="btn" onClick={() => setEventBMask(0x50)}>
                      Event B: Chưa test (0x50)
                    </button>
                    <button type="button" className="btn" onClick={() => setEventBMask(0x00)}>
                      Event B: Passed (0x00)
                    </button>
                  </div>

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Bit</th>
                          <th>Tên Bit</th>
                          <th>Event A</th>
                          <th>Event B</th>
                          <th>Phép</th>
                          <th>DTC Combined</th>
                        </tr>
                      </thead>
                      <tbody>
                        {DEM_COMBINED_BIT_RULES.map((rule) => {
                          const bA = (eventAMask >> rule.bit) & 1;
                          const bB = (eventBMask >> rule.bit) & 1;
                          const res = (combinedRawStatus >> rule.bit) & 1;
                          return (
                            <tr key={rule.bit}>
                              <td className="mono">{rule.bit}</td>
                              <td>
                                <code style={{ fontSize: '0.78rem' }}>{rule.name}</code>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn"
                                  style={{ padding: '2px 10px', fontSize: '0.78rem' }}
                                  onClick={() => setEventAMask((m) => m ^ (1 << rule.bit))}
                                >
                                  {bA}
                                </button>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn"
                                  style={{ padding: '2px 10px', fontSize: '0.78rem' }}
                                  onClick={() => setEventBMask((m) => m ^ (1 << rule.bit))}
                                >
                                  {bB}
                                </button>
                              </td>
                              <td>
                                <span className={`badge ${rule.op === 'AND' ? 'amber' : 'blue'}`}>{rule.op}</span>
                              </td>
                              <td>
                                <span className={`badge ${res ? 'crimson' : 'teal'}`}>{res}</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Xuất ra ngoài qua Dcm <code>0x19 02</code> &amp; FiM</h2>
                </div>

                <pre className="code-block" style={{ marginBottom: 12 }}>
                  {`Internal Combined Status : ${fmtByte(combinedRawStatus)} (${fmtBin8(combinedRawStatus)})\n` +
                    `DemDtcStatusAvailMask    : ${fmtByte(availMask)}\n` +
                    `Reported DTCStatusByte   : ${fmtByte(reportedDtcStatus)} (${fmtBin8(reportedDtcStatus)})\n` +
                    `Memory Slots Used        : ${combMode === 'onretrieval' ? '2 slots (Event A + Event B)' : '1 slot'}`}
                </pre>

                <label style={{ display: 'block', fontSize: '0.84rem', marginBottom: 10 }}>
                  <span style={{ fontWeight: 600 }}>
                    <code>DemDtcStatusAvailabilityMask</code> (ECU cấu hình):
                  </span>
                  <select
                    className="select"
                    style={{ width: '100%', marginTop: 4 }}
                    value={availMask}
                    onChange={(e) => setAvailMask(Number(e.target.value))}
                  >
                    <option value={0xff}>0xFF — Hỗ trợ đầy đủ cả 8 bits ISO 14229</option>
                    <option value={0x7f}>0x7F — Ẩn bit7 warningIndicatorRequested</option>
                    <option value={0x2f}>0x2F — Chỉ hỗ trợ bits 0,1,2,3,5</option>
                    <option value={0x09}>0x09 — Tối giản: chỉ bit0 (testFailed) &amp; bit3 (confirmedDTC)</option>
                  </select>
                </label>

                <label style={{ display: 'block', fontSize: '0.84rem', marginBottom: 10 }}>
                  <span style={{ fontWeight: 600 }}>
                    Tester gửi <code>19 02 {testerMask.toString(16).toUpperCase().padStart(2, '0')}</code> (StatusMask lọc):
                  </span>
                  <select
                    className="select"
                    style={{ width: '100%', marginTop: 4 }}
                    value={testerMask}
                    onChange={(e) => setTesterMask(Number(e.target.value))}
                  >
                    <option value={0x01}>0x01 — Chỉ lỗi đang Active (testFailed)</option>
                    <option value={0x08}>0x08 — Chỉ lỗi Confirmed</option>
                    <option value={0x09}>0x09 — Active hoặc Confirmed (phổ biến)</option>
                    <option value={0x0c}>0x0C — Pending hoặc Confirmed</option>
                    <option value={0xff}>0xFF — Toàn bộ mọi trạng thái</option>
                  </select>
                </label>

                <div
                  className={`callout ${(reportedDtcStatus & testerMask) !== 0 ? 'teal' : 'amber'}`}
                  style={{ marginBottom: 12 }}
                >
                  <strong>
                    {(reportedDtcStatus & testerMask) !== 0
                      ? `KHỚP: Dcm trả về 59 02 ${availMask.toString(16).toUpperCase().padStart(2, '0')} ${decodedDtc.hex24} ${reportedDtcStatus.toString(16).toUpperCase().padStart(2, '0')}`
                      : 'KHÔNG KHỚP: Dcm 0x19 02 sẽ bỏ qua DTC này.'}
                  </strong>
                  <div style={{ fontSize: '0.82rem' }}>
                    Kiểm tra: <code>({fmtByte(reportedDtcStatus)} &amp; {fmtByte(testerMask)}) != 0</code>
                  </div>
                </div>

                <div className={`callout ${(combinedRawStatus & 0x01) !== 0 ? 'crimson' : 'teal'}`} style={{ margin: 0 }}>
                  <strong>
                    FiM (Function Inhibition Manager):{' '}
                    {(combinedRawStatus & 0x01) !== 0 ? 'KHÓA FID (Permission = FALSE)' : 'CHO PHÉP FID (Permission = TRUE)'}
                  </strong>
                  <div style={{ fontSize: '0.82rem' }}>
                    Lưu ý: FiM đọc trực tiếp từ <strong>Event Status</strong> (không bị che bởi{' '}
                    <code>DemDtcStatusAvailabilityMask</code>), nên dù Event không có <code>DemDTCRef</code>, FiM vẫn hoạt động!
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {section === 'dtc' && dtcSubTab === 'catalog' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Filter size={17} /> Catalog toàn bộ Attributes của Event, Debounce, DTC &amp; Memory
            </h2>
            <span className="badge blue">
              {filteredAttributes.length} / {DEM_ATTRIBUTES_CATALOG.length} items
            </span>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 240px', minWidth: 0 }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-subtle)' }}
              />
              <input
                type="text"
                className="input"
                style={{ width: '100%', paddingLeft: 32 }}
                placeholder="Tìm attribute (vd: JumpUp, Storage, Recoverable, DTCRef, ImmediateNv...)"
                value={attrSearch}
                onChange={(e) => setAttrSearch(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {ATTR_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`btn ${attrCategory === cat ? 'primary' : ''}`}
                  style={{ fontSize: '0.78rem', padding: '5px 10px' }}
                  onClick={() => setAttrCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Attribute / API</th>
                  <th>Container / Nhóm</th>
                  <th>Kiểu / Giá trị</th>
                  <th>Chức năng &amp; Ý nghĩa thực chiến</th>
                </tr>
              </thead>
              <tbody>
                {filteredAttributes.map((attr) => (
                  <tr key={attr.name}>
                    <td>
                      <code style={{ fontWeight: 700, fontSize: '0.82rem' }}>{attr.name}</code>
                    </td>
                    <td style={{ fontSize: '0.8rem' }}>
                      <span className="badge violet" style={{ marginBottom: 4 }}>
                        {attr.category}
                      </span>
                      <div style={{ color: 'var(--ink-muted)' }}>{attr.container}</div>
                    </td>
                    <td>
                      <code style={{ fontSize: '0.77rem' }}>{attr.multiplicityOrType}</code>
                    </td>
                    <td style={{ fontSize: '0.83rem' }}>
                      <div style={{ marginBottom: 4 }}>{attr.summary}</div>
                      <div style={{ fontSize: '0.79rem', color: 'var(--teal)' }}>
                        <strong>Thực chiến:</strong> {attr.practicalNote}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={17} /> Checklist 5 bước từ lúc tạo Event đến khi xuất DTC ra ngoài
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {DEM_WORKFLOW_STEPS.map((w) => (
              <div
                key={w.step}
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--surface-alt)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                  <strong style={{ fontSize: '0.92rem' }}>
                    Bước {w.step}: {w.title}
                  </strong>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span className="badge blue">{w.owner}</span>
                    <code style={{ fontSize: '0.76rem' }}>{w.containerOrApi}</code>
                  </div>
                </div>
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {w.details.map((d) => (
                    <li key={d} style={{ fontSize: '0.84rem', marginBottom: 3 }}>
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <ShieldAlert size={17} /> 6 Bẫy thực chiến khi cấu hình Event &amp; DTC trên DEM
            </h2>
          </div>

          <div className="grid-2">
            {DEM_PRACTICAL_TRAPS.map((trap) => (
              <div
                key={trap.title}
                className={`callout ${
                  trap.severity === 'trap' ? 'crimson' : trap.severity === 'warn' ? 'amber' : ''
                }`}
                style={{ margin: 0 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <AlertTriangle size={14} /> {trap.title}
                  </strong>
                  <span className="badge">{trap.scope}</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.85rem' }}>{trap.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      ) : null}
      {section === 'appbase' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="callout teal" style={{ margin: 0 }}>
            <strong>AUTOSAR quy định từ RTE trở xuống — còn phần App bên trên thì theo những &ldquo;Base&rdquo; nào?</strong>
            <div style={{ fontSize: '0.85rem', marginTop: 4 }}>
              AUTOSAR không quy định thuật toán nghiệp vụ bên trong App (đó là IP riêng của hãng xe / Tier-1), nhưng phần
              code App KHÔNG phải viết tự do: nó phải tuân thủ 5 lớp base dưới đây để tích hợp trơn tru với{' '}
              <code>RTE</code>, <code>Dem</code>, <code>FiM</code> và đạt chuẩn <code>MISRA C / ISO 26262 / ASPICE</code>.
            </div>
          </div>

          <div className="grid-2" style={{ alignItems: 'stretch' }}>
            {DEM_APP_BASES.map((base) => (
              <div key={base.id} className="card" style={{ margin: 0 }}>
                <div className="card-header" style={{ marginBottom: 8 }}>
                  <h2 className="card-title" style={{ fontSize: '0.96rem' }}>
                    {base.title}
                  </h2>
                  <span className="badge violet">{base.badge}</span>
                </div>
                <p style={{ margin: '0 0 10px', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>{base.summary}</p>
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {base.rules.map((r) => (
                    <li key={r} style={{ fontSize: '0.83rem', marginBottom: 4 }}>
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">So sánh 3 kiểu tích hợp phần App / Monitor với Dem &amp; FiM</h2>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Kiểu thành phần App</th>
                    <th>DemEventKind</th>
                    <th>Cách gọi Set Event vào Dem</th>
                    <th>Cách hỏi FiM</th>
                    <th>Quy tắc &amp; Khi nào dùng</th>
                  </tr>
                </thead>
                <tbody>
                  {DEM_APP_INTEGRATION_MATRIX.map((row) => (
                    <tr key={row.approach}>
                      <td>
                        <strong>{row.approach}</strong>
                      </td>
                      <td>
                        <code style={{ fontSize: '0.78rem' }}>{row.eventKind}</code>
                      </td>
                      <td>
                        <code style={{ fontSize: '0.78rem' }}>{row.howToCallDem}</code>
                      </td>
                      <td>
                        <code style={{ fontSize: '0.78rem' }}>{row.howToCallFim}</code>
                      </td>
                      <td style={{ fontSize: '0.83rem' }}>{row.prosAndRules}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Code2 size={17} /> Code C mẫu chuẩn dự án (SW-C qua RTE vs CDD ngoài RTE vs Dem Callbacks)
              </h2>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              {DEM_APP_CODE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className={`btn ${templateId === tpl.id ? 'primary' : ''}`}
                  style={{ fontSize: '0.8rem', padding: '6px 12px' }}
                  onClick={() => setTemplateId(tpl.id)}
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            <div style={{ fontSize: '0.83rem', color: 'var(--ink-muted)', marginBottom: 8 }}>
              {activeTemplate.subtitle}
            </div>
            <pre className="code-block" style={{ margin: 0, overflowX: 'auto' }}>
              {activeTemplate.code}
            </pre>
          </div>
        </div>
      ) : null}
    </div>
  );
};
