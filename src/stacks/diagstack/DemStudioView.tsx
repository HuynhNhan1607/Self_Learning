import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Code2,
  Cpu,
  Filter,
  GitBranch,
  RotateCcw,
  Search,
  ShieldAlert,
  Terminal,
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
  DEM_RTE_PORTS,
  DEM_SWS_RULES,
  DEM_UDS19_SUBFUNCTIONS,
  DEM_VERIFICATION_MATRIX,
  DEM_WORKFLOW_STEPS,
  decodeUdsDtc24,
  type DemAttrCategory,
  type DemCodeTemplate,
} from './demData';
import { PmicRecoveryLab } from './PmicRecoveryLab';
import {
  AppIntegrationSvg,
  DemAgingHealingSvg,
  DemDtcMappingSvg,
  DemEventPipelineSvg,
} from './DemDiagrams';

type DtcSubTab = 'mapping' | 'catalog';
type DebounceMode = 'counter' | 'time' | 'internal';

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
  debounceBehavior: 'FREEZE' | 'RESET';
  storageCond: boolean;
  recoverableInSameCycle: boolean;
  jumpUp: boolean;
  jumpDown: boolean;
  confirmThreshold: 1 | 2;
  hasDtcRef: boolean;
  debounceMode: DebounceMode;
  incStep: number;
  decStep: number;
  failTh: number;
  passTh: number;
  counter: number;
  timeMs: number;
  timeFailThMs: number;
  timePassThMs: number;
  internalFdc: number;
  statusByte: number;
  tripCounter: number;
  storedInMemory: boolean;
  snapshotCaptured: boolean;
  logs: EventLogEntry[];
}

interface AgingSimState {
  stage: 'IDLE' | 'PENDING' | 'CONFIRMED_MIL' | 'HEALED_AGING' | 'AGED_DELETED';
  tripCnt: number;
  failIndCnt: number;
  healCnt: number;
  ageCnt: number;
}

const INITIAL_EVENT_SIM: EventSimState = {
  opCycleActive: true,
  enableCond: true,
  debounceBehavior: 'FREEZE',
  storageCond: true,
  recoverableInSameCycle: true,
  jumpUp: true,
  jumpDown: true,
  confirmThreshold: 1,
  hasDtcRef: true,
  debounceMode: 'counter',
  incStep: 3,
  decStep: 2,
  failTh: 10,
  passTh: -10,
  counter: 0,
  timeMs: 0,
  timeFailThMs: 50,
  timePassThMs: -50,
  internalFdc: 0,
  statusByte: 0x50,
  tripCounter: 0,
  storedInMemory: false,
  snapshotCaptured: false,
  logs: [
    {
      id: 1,
      action: 'Init / OpCycle Started',
      outcome: 'cycle',
      detail: 'Status = 0x50 (bit4 & bit6 = 1: chưa test xong). Counter = 0, FDC = 0.',
    },
  ],
};

const INITIAL_AGING_SIM: AgingSimState = {
  stage: 'IDLE',
  tripCnt: 0,
  failIndCnt: 0,
  healCnt: 0,
  ageCnt: 0,
};

const ATTR_CATEGORIES: ('All' | DemAttrCategory)[] = [
  'All',
  'DemEventParameter',
  'Debounce',
  'DemDTC & Mapping',
  'DemDTCAttributes & Memory',
  'Indicator & Aging',
  'APIs & Callbacks',
];

function fmtByte(n: number): string {
  return `0x${(n & 0xff).toString(16).toUpperCase().padStart(2, '0')}`;
}

function fmtBin8(n: number): string {
  return `0b${(n & 0xff).toString(2).padStart(8, '0')}`;
}

function scaleToFdc(val: number, minVal: number, maxVal: number): number {
  if (val >= maxVal) return 127;
  if (val <= minVal) return -128;
  if (maxVal === minVal) return 0;
  return Math.floor(((val - minVal) / (maxVal - minVal)) * 255) - 128;
}

function getLiveFdc(sim: EventSimState): number {
  if (sim.debounceMode === 'internal') return sim.internalFdc;
  if (sim.debounceMode === 'time') return scaleToFdc(sim.timeMs, sim.timePassThMs, sim.timeFailThMs);
  return scaleToFdc(sim.counter, sim.passTh, sim.failTh);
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
  return [entry, ...prev.logs].slice(0, 6);
}

function applyQualifiedFail(prev: EventSimState, nextCounter: number, nextTimeMs: number, sourceAction: string): EventSimState {
  const alreadyFailedThisCycle = (prev.statusByte & 0x02) !== 0;
  const nextTrip = alreadyFailedThisCycle
    ? prev.tripCounter
    : Math.min(prev.confirmThreshold, prev.tripCounter + 1);

  let nextStatus = (prev.statusByte | 0x01 | 0x02 | 0x04 | 0x20) & ~0x50;
  let stored = prev.storedInMemory;
  let snapshot = prev.snapshotCaptured;
  let storageNote = '';

  if (!prev.storageCond) {
    nextStatus = (prev.statusByte | 0x01 | 0x02 | 0x20) & ~0x50;
    storageNote = 'StorageCond = FALSE → FiM vẫn khóa FID, nhưng CHẶN ghi NvM.';
  } else {
    if (nextTrip >= prev.confirmThreshold) {
      nextStatus |= 0x08 | 0x80;
    }
    stored = prev.hasDtcRef;
    snapshot = prev.hasDtcRef;
    storageNote = prev.hasDtcRef
      ? nextTrip >= prev.confirmThreshold
        ? `Confirmed (${nextTrip}/${prev.confirmThreshold}) · Đã lưu Memory & Snapshot.`
        : `Pending (${nextTrip}/${prev.confirmThreshold}) · Chờ thêm cycle.`
      : 'DemDTCRef trống → Event nội bộ cho FiM (không tạo DTC).';
  }

  return {
    ...prev,
    counter: nextCounter,
    timeMs: nextTimeMs,
    internalFdc: prev.debounceMode === 'internal' ? 127 : prev.internalFdc,
    statusByte: nextStatus,
    tripCounter: nextTrip,
    storedInMemory: stored,
    snapshotCaptured: snapshot,
    logs: prependLog(prev, sourceAction, 'accepted', `Chốt FAILED (FDC=+127). ${storageNote}`),
  };
}

function applyQualifiedPass(prev: EventSimState, nextCounter: number, nextTimeMs: number, sourceAction: string): EventSimState {
  const failedThisCycle = (prev.statusByte & 0x02) !== 0;
  if (!prev.recoverableInSameCycle && failedThisCycle) {
    return {
      ...prev,
      counter: nextCounter,
      timeMs: nextTimeMs,
      logs: prependLog(
        prev,
        sourceAction,
        'suppressed',
        'Bị lờ đi vì RecoverableInSameOperationCycle = FALSE (chờ hết cycle).'
      ),
    };
  }

  const nextStatus = prev.statusByte & ~0x01 & ~0x40 & ~0x10;
  return {
    ...prev,
    counter: nextCounter,
    timeMs: nextTimeMs,
    internalFdc: prev.debounceMode === 'internal' ? -128 : prev.internalFdc,
    statusByte: nextStatus,
    logs: prependLog(prev, sourceAction, 'accepted', 'Chốt PASSED (FDC=-128) → bit0/bit4/bit6 = 0.'),
  };
}

export const DemStudioView: React.FC<DemStudioViewProps> = ({ section = 'event' }) => {
  const { jumpToSpec, setStackTab } = useWorkbench();
  const [dtcSubTab, setDtcSubTab] = useState<DtcSubTab>('mapping');

  // Section 1: Event & Debounce Simulator
  const [sim, setSim] = useState<EventSimState>(INITIAL_EVENT_SIM);

  // Section 1b: Aging & Healing Simulator (2 trip confirm, 2 fail indicator, 3 heal, 4 age)
  const [aging, setAging] = useState<AgingSimState>(INITIAL_AGING_SIM);

  // Section 2: DTC Mapping & Event Combination & UDS 0x19 inspector
  const [dtcHigh, setDtcHigh] = useState<number>(0xc1);
  const [dtcMid, setDtcMid] = useState<number>(0x00);
  const [dtcFtb, setDtcFtb] = useState<number>(0x87);
  const [combMode, setCombMode] = useState<'single' | 'onstorage' | 'onretrieval'>('single');
  const [singleMask, setSingleMask] = useState<number>(0x09);
  const [eventAMask, setEventAMask] = useState<number>(0x2f);
  const [eventBMask, setEventBMask] = useState<number>(0x50);
  const [availMask, setAvailMask] = useState<number>(0xff);
  const [appCodeSearch, setAppCodeSearch] = useState('');
  const [miniRepoFile, setMiniRepoFile] = useState<'arxml' | 'hdr' | 'swc' | 'cdd'>('arxml');
  const [testerMask, setTesterMask] = useState<number>(0x09);
  const [selected19Sub, setSelected19Sub] = useState<string>('0x02');

  // Section 2b: Attributes Catalog filter
  const [attrCategory, setAttrCategory] = useState<'All' | DemAttrCategory>('All');
  const [attrSearch, setAttrSearch] = useState<string>('');

  // Section 3: App Base Template switcher
  const [templateId, setTemplateId] = useState<DemCodeTemplate['id']>('swc-rte');

  const decodedDtc = useMemo(() => decodeUdsDtc24(dtcHigh, dtcMid, dtcFtb), [dtcHigh, dtcMid, dtcFtb]);

  const combinedRawStatus = useMemo(() => {
    if (combMode === 'single') return singleMask;
    // [SWS_Dem_00441] Table 7.3:
    // 1) Tính OR trên tất cả bits trước (để lấy combined bit 1 và bit 5)
    let orAll = 0;
    for (const rule of DEM_COMBINED_BIT_RULES) {
      const bitA = (eventAMask >> rule.bit) & 1;
      const bitB = (eventBMask >> rule.bit) & 1;
      if (bitA | bitB) orAll |= 1 << rule.bit;
    }
    const combBit1 = (orAll >> 1) & 1;
    const combBit5 = (orAll >> 5) & 1;
    // 2) Áp dụng NOT(combined bit5) cho bit4 (TNCSLC) và NOT(combined bit1) cho bit6 (TNCTOC)
    let combined = orAll & ~((1 << 4) | (1 << 6));
    if (((orAll >> 4) & 1) === 1 && combBit5 === 0) combined |= 1 << 4;
    if (((orAll >> 6) & 1) === 1 && combBit1 === 0) combined |= 1 << 6;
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

  const activeTemplate = useMemo(
    () => DEM_APP_CODE_TEMPLATES.find((t) => t.id === templateId) ?? DEM_APP_CODE_TEMPLATES[0],
    [templateId]
  );

  const active19Spec = useMemo(
    () => DEM_UDS19_SUBFUNCTIONS.find((s) => s.subfunc === selected19Sub) ?? DEM_UDS19_SUBFUNCTIONS[1],
    [selected19Sub]
  );

  const handleReportStatus = (kind: 'PREFAILED' | 'PREPASSED' | 'FAILED' | 'PASSED' | 'FDC_THRESH') => {
    setSim((prev) => {
      if (!prev.opCycleActive) {
        return {
          ...prev,
          logs: prependLog(prev, `SetEventStatus(${kind})`, 'suppressed', 'OpCycle đang STOPPED ([SWS_Dem_00482]) → bỏ qua.'),
        };
      }
      if (!prev.enableCond) {
        if (prev.debounceBehavior === 'RESET') {
          return {
            ...prev,
            counter: 0,
            timeMs: 0,
            internalFdc: 0,
            logs: prependLog(
              prev,
              `SetEventStatus(${kind})`,
              'suppressed',
              'EnableCondition = FALSE + DemDebounceBehavior=RESET ([SWS_Dem_00654]) → Bỏ qua status & reset bộ đếm về 0.'
            ),
          };
        }
        return {
          ...prev,
          logs: prependLog(
            prev,
            `SetEventStatus(${kind})`,
            'suppressed',
            'EnableCondition = FALSE + DemDebounceBehavior=FREEZE → Đóng băng bộ đếm (giữ nguyên giá trị).'
          ),
        };
      }
      if (kind === 'FAILED') {
        return applyQualifiedFail(prev, prev.failTh, prev.timeFailThMs, 'SetEventStatus(FAILED)');
      }
      if (kind === 'PASSED') {
        return applyQualifiedPass(prev, prev.passTh, prev.timePassThMs, 'SetEventStatus(PASSED)');
      }
      if (kind === 'FDC_THRESH') {
        const nextFdc = Math.max(prev.internalFdc, 64);
        return {
          ...prev,
          internalFdc: nextFdc,
          snapshotCaptured: prev.hasDtcRef && prev.storageCond,
          logs: prependLog(
            prev,
            'FDC_THRESHOLD_REACHED',
            'debouncing',
            `MonitorInternal báo FDC=${nextFdc} chạm ngưỡng lưu Snapshot sớm.`
          ),
        };
      }

      if (prev.debounceMode === 'time') {
        const stepMs = 10;
        if (kind === 'PREFAILED') {
          const base = prev.timeMs < 0 ? 0 : prev.timeMs;
          const nextTime = Math.min(prev.timeFailThMs, base + stepMs);
          if (nextTime >= prev.timeFailThMs) {
            return applyQualifiedFail(prev, prev.counter, nextTime, `TimeBase PREFAILED (+10ms → ${nextTime}ms)`);
          }
          return {
            ...prev,
            timeMs: nextTime,
            logs: prependLog(
              prev,
              'TimeBase PREFAILED',
              'debouncing',
              `Timer tích lũy ${nextTime}/${prev.timeFailThMs}ms (FDC=${scaleToFdc(nextTime, prev.timePassThMs, prev.timeFailThMs)}).`
            ),
          };
        }
        const base = prev.timeMs > 0 ? 0 : prev.timeMs;
        const nextTime = Math.max(prev.timePassThMs, base - stepMs);
        if (nextTime <= prev.timePassThMs) {
          return applyQualifiedPass(prev, prev.counter, nextTime, `TimeBase PREPASSED (-10ms → ${nextTime}ms)`);
        }
        return {
          ...prev,
          timeMs: nextTime,
          logs: prependLog(
            prev,
            'TimeBase PREPASSED',
            'debouncing',
            `Timer healing ${nextTime}/${prev.timePassThMs}ms (FDC=${scaleToFdc(nextTime, prev.timePassThMs, prev.timeFailThMs)}).`
          ),
        };
      }

      // Counter-based
      if (kind === 'PREFAILED') {
        let base = prev.counter;
        let jumpNote = '';
        if (prev.jumpUp && base < 0) {
          base = 0;
          jumpNote = 'JumpUp → 0, ';
        }
        const nextCounter = Math.min(prev.failTh, base + prev.incStep);
        if (nextCounter >= prev.failTh) {
          return applyQualifiedFail(prev, nextCounter, prev.timeMs, `PREFAILED [${jumpNote}+${prev.incStep}]`);
        }
        return {
          ...prev,
          counter: nextCounter,
          logs: prependLog(
            prev,
            'PREFAILED',
            'debouncing',
            `${jumpNote}+${prev.incStep} → cnt=${nextCounter}/${prev.failTh} (FDC=${scaleToFdc(nextCounter, prev.passTh, prev.failTh)}).`
          ),
        };
      }

      let base = prev.counter;
      let jumpNote = '';
      if (prev.jumpDown && base > 0) {
        base = 0;
        jumpNote = 'JumpDown → 0, ';
      }
      const nextCounter = Math.max(prev.passTh, base - prev.decStep);
      if (nextCounter <= prev.passTh) {
        return applyQualifiedPass(prev, nextCounter, prev.timeMs, `PREPASSED [${jumpNote}-${prev.decStep}]`);
      }
      return {
        ...prev,
        counter: nextCounter,
        logs: prependLog(
          prev,
          'PREPASSED',
          'debouncing',
          `${jumpNote}-${prev.decStep} → cnt=${nextCounter}/${prev.passTh} (FDC=${scaleToFdc(nextCounter, prev.passTh, prev.failTh)}).`
        ),
      };
    });
  };

  const handleNewOpCycle = () => {
    setSim((prev) => {
      const failedInPrev = (prev.statusByte & 0x02) !== 0;
      const testedInPrev = (prev.statusByte & 0x40) === 0;
      let nextStatus = (prev.statusByte & ~0x02) | 0x40;
      let nextTrip = prev.tripCounter;
      let note = 'Reset bit1=0, bit6=1 ([SWS_Dem_00389]).';

      if (testedInPrev && !failedInPrev) {
        nextStatus &= ~0x04;
        nextTrip = 0;
        note += ' Chu kỳ trước PASS hoàn toàn → xóa pendingDTC ([SWS_Dem_00390]).';
      }

      return {
        ...prev,
        opCycleActive: true,
        counter: 0,
        timeMs: 0,
        internalFdc: 0,
        statusByte: nextStatus,
        tripCounter: nextTrip,
        logs: prependLog(prev, 'New Operation Cycle', 'cycle', note),
      };
    });
  };

  const handleClearDtc = () => {
    setSim((prev) => ({
      ...prev,
      counter: 0,
      timeMs: 0,
      internalFdc: 0,
      statusByte: 0x50,
      tripCounter: 0,
      storedInMemory: false,
      snapshotCaptured: false,
      logs: prependLog(prev, '0x14 ClearDTC', 'cycle', 'Xóa Memory & Snapshot → Status = 0x50.'),
    }));
  };

  const stepAgingCycle = (result: 'FAIL' | 'PASS') => {
    const TRIP_MAX = 2;
    const IND_FAIL_MAX = 2;
    const HEAL_MAX = 3;
    const AGE_MAX = 4;

    setAging((prev) => {
      if (result === 'FAIL') {
        const nextTrip = Math.min(TRIP_MAX, prev.tripCnt + 1);
        const nextIndFail = Math.min(IND_FAIL_MAX, prev.failIndCnt + 1);
        const confirmed = nextTrip >= TRIP_MAX && nextIndFail >= IND_FAIL_MAX;
        return {
          stage: confirmed ? 'CONFIRMED_MIL' : 'PENDING',
          tripCnt: nextTrip,
          failIndCnt: nextIndFail,
          healCnt: 0,
          ageCnt: 0,
        };
      }

      // PASS cycle
      if (prev.stage === 'IDLE' || prev.stage === 'AGED_DELETED') {
        return { ...INITIAL_AGING_SIM };
      }
      if (prev.stage === 'PENDING') {
        // Passed before confirmation → Pending clears
        return { ...INITIAL_AGING_SIM };
      }
      if (prev.stage === 'CONFIRMED_MIL') {
        const nextHeal = prev.healCnt + 1;
        if (nextHeal >= HEAL_MAX) {
          return { ...prev, stage: 'HEALED_AGING', healCnt: HEAL_MAX, ageCnt: 0 };
        }
        return { ...prev, healCnt: nextHeal };
      }
      // HEALED_AGING
      const nextAge = prev.ageCnt + 1;
      if (nextAge >= AGE_MAX) {
        return { ...prev, stage: 'AGED_DELETED', ageCnt: AGE_MAX };
      }
      return { ...prev, ageCnt: nextAge };
    });
  };

  const fdcVal = getLiveFdc(sim);
  const meterPct = ((fdcVal + 128) / 255) * 100;
  const debounceText =
    sim.debounceMode === 'counter'
      ? `Cnt ${sim.counter >= 0 ? `+${sim.counter}` : sim.counter} / ±${sim.failTh}`
      : sim.debounceMode === 'time'
        ? `Time ${sim.timeMs}ms / ±${sim.timeFailThMs}ms`
        : `Internal FDC ${sim.internalFdc}`;

  const headerTitle =
    section === 'event'
      ? 'DEM · Tạo & Set Event (Chuyên sâu Debounce, FDC, Healing & Aging)'
      : section === 'dtc'
        ? 'DEM · Map Event → DTC ra ngoài, UDS 0x19 & Catalog Attributes'
        : 'App Layer · SW-C, CDD, RTE Ports & Verification Base';

  const headerDesc =
    section === 'event'
      ? 'Toàn bộ vòng đời Event theo [SWS_Dem_*]: Counter/Time/MonitorInternal Debounce, công thức FDC (-128..+127), Operation Cycle, Aging & Healing.'
      : section === 'dtc'
        ? 'Từ DemDTCRef (0..1 / 1→1 / N→1 [Dem441]) qua các subfunction UDS 0x19, FreezeFrame/ExtData, DemComponent tới cây cấu hình ARXML.'
        : 'Chi tiết chuẩn tích hợp App (RTE Ports, Callbacks, SchM, PrestoreFF) và checklist kiểm thử trên ECU/HIL.';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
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
                Map DTC &amp; Attrs
              </button>
            ) : null}
            {section !== 'appbase' ? (
              <button type="button" className="btn" onClick={() => setStackTab('appbase')}>
                App / SW-C Base
              </button>
            ) : null}
            <button type="button" className="btn" onClick={() => jumpToSpec('layered-arch', 157)}>
              <BookOpen size={14} /> Spec p.167
            </button>
          </div>
        </div>
      </div>

      {section === 'dtc' ? (
        <div className="tab-bar" role="tablist" aria-label="DEM DTC and Attributes" style={{ marginBottom: 0 }}>
          <button
            type="button"
            role="tab"
            aria-selected={dtcSubTab === 'mapping'}
            className={`tab-btn ${dtcSubTab === 'mapping' ? 'active' : ''}`}
            onClick={() => setDtcSubTab('mapping')}
          >
            1. Sơ đồ Map DTC · [Dem441] · UDS 0x19 · DemComponent
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={dtcSubTab === 'catalog'}
            className={`tab-btn ${dtcSubTab === 'catalog' ? 'active' : ''}`}
            onClick={() => setDtcSubTab('catalog')}
          >
            2. Cây ARXML · {DEM_ATTRIBUTES_CATALOG.length} Attributes · Quy trình &amp; Bẫy
          </button>
        </div>
      ) : null}

      {section === 'event' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">1. Sơ đồ luồng Event &amp; Debounce (Click các cổng để bật/tắt)</h2>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <select
                  className="select"
                  value={sim.debounceMode}
                  onChange={(e) => setSim((p) => ({ ...p, debounceMode: e.target.value as DebounceMode }))}
                  style={{ padding: '4px 10px', fontSize: '0.8rem', fontWeight: 600 }}
                >
                  <option value="counter">Algorithm: Counter-Based</option>
                  <option value="time">Algorithm: Time-Based (10ms tick)</option>
                  <option value="internal">Algorithm: Monitor-Internal (FDC)</option>
                </select>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setSim(INITIAL_EVENT_SIM)}
                  style={{ fontSize: '0.78rem', padding: '5px 10px' }}
                >
                  <RotateCcw size={13} /> Reset
                </button>
              </div>
            </div>

            <DemEventPipelineSvg
              opCycleActive={sim.opCycleActive}
              enableCond={sim.enableCond}
              storageCond={sim.storageCond}
              hasDtcRef={sim.hasDtcRef}
              debounceMode={sim.debounceMode}
              debounceText={debounceText}
              fdcVal={fdcVal}
              statusByte={sim.statusByte}
              storedInMemory={sim.storedInMemory}
              onToggleOpCycle={() => setSim((p) => ({ ...p, opCycleActive: !p.opCycleActive }))}
              onToggleEnable={() =>
                setSim((p) => {
                  const nextEnable = !p.enableCond;
                  if (!nextEnable && p.debounceBehavior === 'RESET') {
                    return {
                      ...p,
                      enableCond: false,
                      counter: 0,
                      timeMs: 0,
                      internalFdc: 0,
                      logs: prependLog(
                        p,
                        'EnableCondition → FALSE',
                        'suppressed',
                        '[SWS_Dem_00654] DemDebounceBehavior=RESET → Reset debounce counter/timer về 0.'
                      ),
                    };
                  }
                  return { ...p, enableCond: nextEnable };
                })
              }
              onToggleStorage={() => setSim((p) => ({ ...p, storageCond: !p.storageCond }))}
              onToggleDtcRef={() => setSim((p) => ({ ...p, hasDtcRef: !p.hasDtcRef }))}
            />
          </div>

          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Bơm tín hiệu &amp; Tham số Debounce / FDC</h2>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
                {sim.debounceMode === 'internal' ? (
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => handleReportStatus('FDC_THRESH')}
                  >
                    FDC_THRESHOLD_REACHED (+64)
                  </button>
                ) : (
                  <>
                    <button type="button" className="btn primary" onClick={() => handleReportStatus('PREFAILED')}>
                      {sim.debounceMode === 'time' ? '+10ms PREFAILED' : `PREFAILED (+${sim.incStep})`}
                    </button>
                    <button type="button" className="btn" onClick={() => handleReportStatus('PREPASSED')}>
                      {sim.debounceMode === 'time' ? '-10ms PREPASSED' : `PREPASSED (-${sim.decStep})`}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="btn"
                  style={{ borderColor: 'var(--crimson-border)', color: 'var(--crimson)' }}
                  onClick={() => handleReportStatus('FAILED')}
                >
                  FAILED
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ borderColor: 'var(--teal-border)', color: 'var(--teal)' }}
                  onClick={() => handleReportStatus('PASSED')}
                >
                  PASSED
                </button>
                <button type="button" className="btn" onClick={handleNewOpCycle}>
                  New Cycle
                </button>
                <button type="button" className="btn" onClick={handleClearDtc}>
                  0x14 Clear
                </button>
              </div>

              {sim.debounceMode === 'internal' ? (
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem' }}>
                    <strong>Kéo FDC trực tiếp (SW-C MonitorInternal: -128..+127): {sim.internalFdc}</strong>
                    <input
                      type="range"
                      min={-128}
                      max={127}
                      value={sim.internalFdc}
                      onChange={(e) => setSim((p) => ({ ...p, internalFdc: Number(e.target.value) }))}
                      style={{ width: '100%', marginTop: 6 }}
                    />
                  </label>
                </div>
              ) : null}

              {/* FDC meter + formula */}
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: 'var(--surface-alt)',
                  border: '1px solid var(--border)',
                  marginBottom: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 6 }}>
                  <span className="mono">FDC -128 (PASSED)</span>
                  <strong>
                    {debounceText} · FDC = <span className="mono">{fdcVal}</span>
                  </strong>
                  <span className="mono">FDC +127 (FAILED)</span>
                </div>
                <div
                  style={{
                    height: 12,
                    borderRadius: 999,
                    background: 'linear-gradient(90deg, var(--teal-soft) 0%, #e2e8f0 50%, var(--crimson-soft) 100%)',
                    border: '1px solid var(--border)',
                    position: 'relative',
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
                      background: fdcVal > 0 ? 'var(--crimson)' : fdcVal < 0 ? 'var(--teal)' : 'var(--blue)',
                      transition: 'left 0.15s ease',
                    }}
                  />
                </div>
                <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 6 }}>
                  [SWS_Dem_00428]: FDC = floor((C - C_min) / (C_max - C_min) * 255) - 128
                </div>
              </div>

              {sim.debounceMode === 'counter' ? (
                <div className="grid-3" style={{ gap: 8, marginBottom: 10 }}>
                  <label style={{ fontSize: '0.78rem' }}>
                    <strong>IncStep</strong>
                    <input
                      type="number"
                      className="input mono"
                      min={1}
                      max={10}
                      value={sim.incStep}
                      onChange={(e) => setSim((p) => ({ ...p, incStep: Math.max(1, Number(e.target.value) || 1) }))}
                    />
                  </label>
                  <label style={{ fontSize: '0.78rem' }}>
                    <strong>DecStep</strong>
                    <input
                      type="number"
                      className="input mono"
                      min={1}
                      max={10}
                      value={sim.decStep}
                      onChange={(e) => setSim((p) => ({ ...p, decStep: Math.max(1, Number(e.target.value) || 1) }))}
                    />
                  </label>
                  <label style={{ fontSize: '0.78rem' }}>
                    <strong>Fail/Pass (±)</strong>
                    <input
                      type="number"
                      className="input mono"
                      min={4}
                      max={50}
                      value={sim.failTh}
                      onChange={(e) => {
                        const v = Math.max(4, Number(e.target.value) || 10);
                        setSim((p) => ({ ...p, failTh: v, passTh: -v }));
                      }}
                    />
                  </label>
                </div>
              ) : null}

              <div className="grid-2" style={{ gap: 8 }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                    fontSize: '0.81rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={sim.recoverableInSameCycle}
                    onChange={(e) => setSim((p) => ({ ...p, recoverableInSameCycle: e.target.checked }))}
                  />
                  <span>RecoverableInSameCycle</span>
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
                    fontSize: '0.81rem',
                  }}
                >
                  <span>DemDebounceBehavior</span>
                  <select
                    className="select"
                    value={sim.debounceBehavior}
                    onChange={(e) => setSim((p) => ({ ...p, debounceBehavior: e.target.value as 'FREEZE' | 'RESET' }))}
                    style={{ padding: '2px 8px' }}
                  >
                    <option value="FREEZE">FREEZE (Giữ nguyên)</option>
                    <option value="RESET">RESET (Về 0 khi Disable)</option>
                  </select>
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
                    fontSize: '0.81rem',
                  }}
                >
                  <span>Trip Confirm</span>
                  <select
                    className="select"
                    value={sim.confirmThreshold}
                    onChange={(e) => setSim((p) => ({ ...p, confirmThreshold: Number(e.target.value) as 1 | 2 }))}
                    style={{ padding: '2px 8px' }}
                  >
                    <option value={1}>1 cycle</option>
                    <option value={2}>2 cycles</option>
                  </select>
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
                    fontSize: '0.81rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={sim.jumpUp}
                    onChange={(e) => setSim((p) => ({ ...p, jumpUp: e.target.checked }))}
                  />
                  <span>JumpUp = 0</span>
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
                    fontSize: '0.81rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={sim.jumpDown}
                    onChange={(e) => setSim((p) => ({ ...p, jumpDown: e.target.checked }))}
                  />
                  <span>JumpDown = 0</span>
                </label>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Nhật ký &amp; Trạng thái tức thì</h2>
                <span className="mono badge blue">{fmtByte(sim.statusByte)}</span>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                <span className={`badge ${(sim.statusByte & 1) !== 0 ? 'crimson' : 'teal'}`}>
                  testFailed: {(sim.statusByte & 1) !== 0 ? 1 : 0}
                </span>
                <span className={`badge ${(sim.statusByte & 4) !== 0 ? 'amber' : ''}`}>
                  pending: {(sim.statusByte & 4) !== 0 ? 1 : 0}
                </span>
                <span className={`badge ${(sim.statusByte & 8) !== 0 ? 'crimson' : ''}`}>
                  confirmed: {(sim.statusByte & 8) !== 0 ? 1 : 0}
                </span>
                <span className="badge">
                  Trip: {sim.tripCounter}/{sim.confirmThreshold}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {sim.logs.map((log) => (
                  <div
                    key={log.id}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: `1px solid ${
                        log.outcome === 'suppressed'
                          ? 'var(--amber-border)'
                          : log.outcome === 'accepted'
                            ? 'var(--teal-border)'
                            : 'var(--border)'
                      }`,
                      background:
                        log.outcome === 'suppressed'
                          ? 'var(--amber-soft)'
                          : log.outcome === 'accepted'
                            ? 'var(--teal-soft)'
                            : 'var(--surface-alt)',
                      fontSize: '0.8rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <strong>{log.action}</strong>
                      <span className="mono" style={{ fontSize: '0.73rem', color: 'var(--ink-subtle)' }}>
                        {log.outcome}
                      </span>
                    </div>
                    <div style={{ color: 'var(--ink-muted)', marginTop: 2 }}>{log.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Aging & Healing Interactive State Machine */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">2. Vòng đời đa chu kỳ: Trip Confirm → Indicator Healing → Memory Aging</h2>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  style={{ borderColor: 'var(--crimson-border)', color: 'var(--crimson)' }}
                  onClick={() => stepAgingCycle('FAIL')}
                >
                  +1 Cycle FAIL
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ borderColor: 'var(--teal-border)', color: 'var(--teal)' }}
                  onClick={() => stepAgingCycle('PASS')}
                >
                  +1 Cycle PASS
                </button>
                <button type="button" className="btn" onClick={() => setAging(INITIAL_AGING_SIM)}>
                  <RotateCcw size={13} /> Reset
                </button>
              </div>
            </div>

            <DemAgingHealingSvg
              stage={aging.stage}
              tripCnt={aging.tripCnt}
              tripMax={2}
              failIndCnt={aging.failIndCnt}
              failIndMax={2}
              healCnt={aging.healCnt}
              healMax={3}
              ageCnt={aging.ageCnt}
              ageMax={4}
            />
          </div>

          {/* Deep SWS Specifications & Dem_EventStatusType */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">3. Chuẩn AUTOSAR SWS Requirements cốt lõi của DEM</h2>
              <span className="badge violet">AUTOSAR_CP_SWS_DiagnosticEventManager</span>
            </div>
            <div className="table-wrap" style={{ marginBottom: 12 }}>
              <table>
                <thead>
                  <tr>
                    <th>Spec ID</th>
                    <th>Chủ đề</th>
                    <th>API / Tham số</th>
                    <th>Yêu cầu hành vi chuẩn AUTOSAR</th>
                  </tr>
                </thead>
                <tbody>
                  {DEM_SWS_RULES.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <span className="sws-chip">[{r.id}]</span>
                      </td>
                      <td>
                        <strong>{r.topic}</strong>
                      </td>
                      <td>
                        <code style={{ fontSize: '0.78rem' }}>{r.apiOrParam}</code>
                      </td>
                      <td style={{ fontSize: '0.83rem' }}>{r.requirement}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <details className="disclosure">
              <summary>
                <span>Bảng đầy đủ 5 hằng số Dem_EventStatusType (PASSED · FAILED · PREPASSED · PREFAILED · FDC_THRESHOLD_REACHED)</span>
                <ChevronDown size={16} />
              </summary>
              <div className="disclosure-body">
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Enum Constant</th>
                        <th>Mã</th>
                        <th>Tác động lên Debounce</th>
                        <th>Khi nào dùng</th>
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
            </details>
          </div>

          {/* §5B Lab B: Timed Monitor-to-DTC Recovery Evidence Exercise */}
          <PmicRecoveryLab />
        </div>
      ) : null}

      {section === 'dtc' && dtcSubTab === 'mapping' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Sơ đồ Map Event → DTC ra ngoài qua Dcm 0x19</h2>
              <select
                className="select"
                value={combMode}
                onChange={(e) => setCombMode(e.target.value as 'single' | 'onstorage' | 'onretrieval')}
                style={{ padding: '5px 10px', fontSize: '0.82rem', fontWeight: 600 }}
              >
                <option value="single">1 Event → 1 DTC (Phổ biến)</option>
                <option value="onstorage">N→1 EVCOMB_ONSTORAGE (1 slot)</option>
                <option value="onretrieval">N→1 EVCOMB_ONRETRIEVAL (2 slot)</option>
              </select>
            </div>

            <DemDtcMappingSvg
              combMode={combMode}
              dtcHex24={decodedDtc.hex24}
              isoCode={decodedDtc.isoCode}
              eventAMask={eventAMask}
              eventBMask={eventBMask}
              combinedRawStatus={combinedRawStatus}
              availMask={availMask}
              reportedStatus={reportedDtcStatus}
              testerMask={testerMask}
            />
          </div>

          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">
                  {combMode === 'single' ? 'Chỉnh 8 bit Status của Event' : 'Gộp bit Event A & Event B ([SWS_Dem_00441])'}
                </h2>
              </div>

              {combMode === 'single' ? (
                <div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setSingleMask((m) => (m | 0x0f | 0x20) & ~0x50)}
                    >
                      FAILED
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setSingleMask((m) => m & ~0x01 & ~0x40 & ~0x10)}
                    >
                      PASSED
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setSingleMask((m) => (m & ~0x02) | 0x40)}
                    >
                      New OpCycle
                    </button>
                    <button type="button" className="btn primary" onClick={() => setSingleMask(0x50)}>
                      0x14 Clear
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {DTC_STATUS_BITS.map((b) => {
                      const on = ((singleMask >> b.bit) & 1) === 1;
                      return (
                        <button
                          key={b.bit}
                          type="button"
                          onClick={() => setSingleMask((prev) => prev ^ (1 << b.bit))}
                          style={{
                            textAlign: 'left',
                            padding: '7px 10px',
                            borderRadius: 8,
                            border: `1.5px solid ${on ? 'var(--blue)' : 'var(--border)'}`,
                            background: on ? 'var(--blue-soft)' : 'var(--surface-alt)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <span className="mono" style={{ fontWeight: 700, minWidth: 42, fontSize: '0.8rem' }}>
                            Bit {b.bit}
                          </span>
                          <span className={`badge ${on ? 'blue' : ''}`} style={{ minWidth: 24, justifyContent: 'center' }}>
                            {on ? '1' : '0'}
                          </span>
                          <code style={{ fontWeight: 700, fontSize: '0.8rem' }}>{b.name}</code>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button type="button" className="btn" onClick={() => setEventAMask(0x2f)}>
                      EvA: Active (0x2F)
                    </button>
                    <button type="button" className="btn" onClick={() => setEventBMask(0x50)}>
                      EvB: Chưa test (0x50)
                    </button>
                      <button type="button" className="btn" onClick={() => setEventBMask(0x00)}>
                      EvB: Passed (0x00)
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setEventAMask(0x00);
                        setEventBMask(0x50);
                      }}
                    >
                      Test Table 7.3 (0x00 | 0x50 = 0x50)
                    </button>
                  </div>

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Bit</th>
                          <th>Tên Bit</th>
                          <th>EvA</th>
                          <th>EvB</th>
                          <th>Phép</th>
                          <th>Kết quả</th>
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
                                <code style={{ fontSize: '0.76rem' }}>{rule.name}</code>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn"
                                  style={{ padding: '2px 9px', fontSize: '0.76rem' }}
                                  onClick={() => setEventAMask((m) => m ^ (1 << rule.bit))}
                                >
                                  {bA}
                                </button>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn"
                                  style={{ padding: '2px 9px', fontSize: '0.76rem' }}
                                  onClick={() => setEventBMask((m) => m ^ (1 << rule.bit))}
                                >
                                  {bB}
                                </button>
                              </td>
                              <td>
                                <span className={`badge ${rule.op === 'OR' ? 'blue' : 'amber'}`}>{rule.op}</span>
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

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Mã DTC 24-bit &amp; Bộ lọc Dcm 0x19 02</h2>
                <span className="badge teal">{decodedDtc.isoCode}</span>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                {DEM_PRESET_DTCS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="btn"
                    style={{ fontSize: '0.76rem', padding: '4px 9px' }}
                    onClick={() => {
                      setDtcHigh(preset.highByte);
                      setDtcMid(preset.midByte);
                      setDtcFtb(preset.ftb);
                    }}
                  >
                    {preset.label.split(' · ')[0]}
                  </button>
                ))}
              </div>

              <div className="grid-3" style={{ gap: 8, marginBottom: 12 }}>
                <label style={{ fontSize: '0.78rem' }}>
                  <span style={{ display: 'block', fontWeight: 600, marginBottom: 3 }}>HighByte</span>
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
                <label style={{ fontSize: '0.78rem' }}>
                  <span style={{ display: 'block', fontWeight: 600, marginBottom: 3 }}>MidByte</span>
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
                <label style={{ fontSize: '0.78rem' }}>
                  <span style={{ display: 'block', fontWeight: 600, marginBottom: 3 }}>FTB (LowByte)</span>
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

              <label style={{ display: 'block', fontSize: '0.82rem', marginBottom: 10 }}>
                <span style={{ fontWeight: 600 }}>
                  <code>DemDtcStatusAvailabilityMask</code> (ECU):
                </span>
                <select
                  className="select"
                  style={{ width: '100%', marginTop: 4 }}
                  value={availMask}
                  onChange={(e) => setAvailMask(Number(e.target.value))}
                >
                  <option value={0xff}>0xFF — Đủ 8 bits ISO 14229</option>
                  <option value={0x7f}>0x7F — Ẩn bit7 WIR/MIL</option>
                  <option value={0x09}>0x09 — Chỉ bit0 (testFailed) &amp; bit3 (confirmed)</option>
                </select>
              </label>

              <label style={{ display: 'block', fontSize: '0.82rem', marginBottom: 12 }}>
                <span style={{ fontWeight: 600 }}>
                  Tester gửi <code>19 02 {testerMask.toString(16).toUpperCase().padStart(2, '0')}</code>:
                </span>
                <select
                  className="select"
                  style={{ width: '100%', marginTop: 4 }}
                  value={testerMask}
                  onChange={(e) => setTesterMask(Number(e.target.value))}
                >
                  <option value={0x01}>0x01 — Chỉ Active (testFailed)</option>
                  <option value={0x08}>0x08 — Chỉ Confirmed</option>
                  <option value={0x09}>0x09 — Active hoặc Confirmed</option>
                  <option value={0xff}>0xFF — Mọi trạng thái</option>
                </select>
              </label>

              <pre className="code-block" style={{ margin: 0 }}>
                {`DTC 3-byte : 0x${decodedDtc.hex24} (${decodedDtc.isoCode}) · ${decodedDtc.ftbHint}\n` +
                  `Raw / Avail: ${fmtByte(combinedRawStatus)} (${fmtBin8(combinedRawStatus)}) & ${fmtByte(availMask)} = ${fmtByte(reportedDtcStatus)}\n` +
                  `UDS 0x19 02: ${(reportedDtcStatus & testerMask) !== 0 ? `MATCH → 59 02 ${availMask.toString(16).toUpperCase().padStart(2, '0')} ${decodedDtc.hex24} ${reportedDtcStatus.toString(16).toUpperCase().padStart(2, '0')}` : 'SKIP (Mask không khớp)'}\n` +
                  `FiM FID    : ${(combinedRawStatus & 0x01) !== 0 ? 'LOCKED (Permission=FALSE)' : 'ALLOWED (Permission=TRUE)'}`}
              </pre>

              {/* §2 Observation Timeline: Event -> DTC -> FreezeFrame -> FiM -> NvM */}
              <div className="callout teal" style={{ marginTop: 12, marginBottom: 0, fontSize: '0.81rem' }}>
                <strong>Observation Timeline (§2 · Tách 5 Câu hỏi Bằng chứng — PrimaryMemory):</strong>
                <ol style={{ margin: '6px 0 0', paddingLeft: 18, display: 'grid', gap: 3 }}>
                  <li><strong>Event Status (Nội bộ):</strong> phản ánh kết quả debounce của sub-event trước khi gộp <code>[SWS_Dem_00441]</code>.</li>
                  <li><strong>DTC Status &amp; AvailabilityMask (UDS 0x19 02):</strong> <code>{fmtByte(combinedRawStatus)} &amp; {fmtByte(availMask)} = {fmtByte(reportedDtcStatus)}</code> (chỉ lộ ra ngoài những bit được ECU hỗ trợ).</li>
                  <li><strong>FreezeFrame Snapshot (0x19 04):</strong> lưu bối cảnh môi trường (Vbat, RPM) tại trigger lần đầu/cuối; không tự cập nhật theo từng tích tắc debounce.</li>
                  <li><strong>FiM Permission (Nội bộ):</strong> khóa/mở chức năng an toàn qua Inhibition Mask (<code>{(combinedRawStatus & 0x01) !== 0 ? 'LOCKED' : 'ALLOWED'}</code>) độc lập với StorageCondition.</li>
                  <li><strong>Power-Cycle Persistence (NvM):</strong> yêu cầu xác minh <code>DemImmediateNvStorage</code> / <code>NvM_WriteAll()</code> tại <code>Dem_Shutdown()</code> rồi đọc lại <code>0x19 02</code> sau reset!</li>
                </ol>
              </div>
            </div>
          </div>

          {/* UDS 0x19 Subfunctions Inspector & DemComponent */}
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <div className="card-header">
                <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Terminal size={17} /> Chi tiết từng Subfunction UDS 0x19 xuất DTC ra ngoài
                </h2>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                {DEM_UDS19_SUBFUNCTIONS.map((s) => (
                  <button
                    key={s.subfunc}
                    type="button"
                    className={`btn ${selected19Sub === s.subfunc ? 'primary' : ''}`}
                    style={{ fontSize: '0.78rem', padding: '5px 10px' }}
                    onClick={() => setSelected19Sub(s.subfunc)}
                  >
                    {s.subfunc}
                  </button>
                ))}
              </div>

              <pre className="code-block" style={{ marginBottom: 10 }}>
                {`Subfunction : ${active19Spec.subfunc} · ${active19Spec.name}\n` +
                  `Request     : ${active19Spec.reqBytes}\n` +
                  `Response    : ${active19Spec.respBytes}\n` +
                  `Dem Source  : ${active19Spec.demSource}`}
              </pre>
              <div style={{ fontSize: '0.83rem', color: 'var(--ink-muted)' }}>{active19Spec.notes}</div>
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <GitBranch size={17} /> DemComponent (Consecutive Fault) &amp; NvM Persistence
                </h2>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.84rem' }}>
                <div className="callout" style={{ margin: 0 }}>
                  <strong>1. DemComponent &amp; DemComponentPriority (Chặn lỗi dây chuyền)</strong>
                  <div style={{ marginTop: 4 }}>
                    Khi node cha (vd: <code>Mất nguồn 5V cảm biến</code> hoặc <code>CAN Bus-Off</code>) bị lỗi, Dem
                    tự đánh dấu các Event con gắn cùng <code>DemComponentRef</code> là suppressed → gara chỉ thấy 1 DTC
                    gốc thay vì 15 DTC giả.
                  </div>
                </div>
                <div className="callout teal" style={{ margin: 0 }}>
                  <strong>2. FreezeFrame (0x19 04) &amp; ExtendedData (0x19 06)</strong>
                  <div style={{ marginTop: 4 }}>
                    <code>DemFreezeFrameClassRef</code> lưu ảnh chụp các DID tại khoảnh khắc lỗi (First / Most Recent);{' '}
                    <code>DemExtendedDataClassRef</code> lưu bộ đếm nội bộ (Occurrence Counter, Aging Counter, FDC).
                  </div>
                </div>
                <div className="callout amber" style={{ margin: 0 }}>
                  <strong>3. Ghi xuống Flash/EEPROM (NvM)</strong>
                  <div style={{ marginTop: 4 }}>
                    Mặc định ghi lúc tắt máy: <code>Dem_Shutdown()</code> phải chạy <strong>TRƯỚC</strong>{' '}
                    <code>NvM_WriteAll()</code>. Chỉ bật <code>DemImmediateNvStorage = TRUE</code> cho lỗi an toàn tối
                    quan trọng để tránh mòn DataFlash.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {section === 'dtc' && dtcSubTab === 'catalog' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* ARXML Hierarchy Tree */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Cây cấu trúc Container ARXML trong DaVinci / EB tresos</h2>
              <span className="badge blue">DemConfigSet</span>
            </div>
            <pre className="code-block" style={{ margin: 0 }}>
              {`DemConfigSet\n` +
                ` ├── DemOperationCycle          (IGN, POWER, DRIVING — điều khiển reset bit1/bit6, Trip & Aging)\n` +
                ` ├── DemEnableConditionGroup    (FREEZE hoặc RESET debounce khi FALSE tùy DemDebounceBehavior)\n` +
                ` ├── DemStorageConditionGroup   (Cho monitor & FiM chạy, nhưng chặn ghi Event Memory / NvM)\n` +
                ` ├── DemComponent               (Cây phụ thuộc phần cứng — Consecutive Fault Suppression)\n` +
                ` ├── DemEventParameter [1..N]\n` +
                ` │    ├── DemEventId / DemEventKind (SWC vs BSW)\n` +
                ` │    ├── DemOperationCycleRef [1..1] · DemEnableConditionGroupRef · DemStorageConditionGroupRef\n` +
                ` │    ├── DemDebounceAlgorithmClass (CounterBased | TimeBase | MonitorInternal)\n` +
                ` │    ├── DemEventFailureCycleCounterThreshold · DemEventRecoverableInSameOperationCycle\n` +
                ` │    ├── DemIndicatorAttribute (MIL/WIR: FailureThreshold & HealingThreshold)\n` +
                ` │    └── DemDTCRef [0..1] ───► DemDTC (DemDtcValue 3B · FunctionalUnit · Severity)\n` +
                ` │                                  └── DemDTCAttributesRef [1..1] ───► DemDTCAttributes\n` +
                ` │                                       ├── DemMemoryDestinationRef (Primary / Mirror / UserDefined)\n` +
                ` │                                       ├── DemDTCPriority · DemImmediateNvStorage\n` +
                ` │                                       ├── DemFreezeFrameClassRef · DemExtendedDataClassRef\n` +
                ` │                                       └── DemAgingAllowed · DemAgingCycleCounterThreshold\n` +
                ` └── DemPrimaryMemory / DemIndicator / DemGroupOfDTC`}
            </pre>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Filter size={17} /> Catalog Attributes của Event, Debounce, DTC &amp; Memory
              </h2>
              <span className="badge blue">
                {filteredAttributes.length} / {DEM_ATTRIBUTES_CATALOG.length}
              </span>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: '1 1 240px', minWidth: 0 }}>
                <Search
                  size={15}
                  style={{
                    position: 'absolute',
                    left: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--ink-subtle)',
                  }}
                />
                <input
                  type="text"
                  className="input"
                  style={{ width: '100%', paddingLeft: 32 }}
                  placeholder="Tìm attribute (JumpUp, Storage, Recoverable, DTCRef...)"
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
                    <th>Nhóm &amp; Kiểu</th>
                    <th>Ý nghĩa &amp; Lưu ý thực chiến</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAttributes.map((attr) => (
                    <tr key={attr.name}>
                      <td>
                        <code style={{ fontWeight: 700, fontSize: '0.82rem' }}>{attr.name}</code>
                        <div style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>{attr.container}</div>
                      </td>
                      <td>
                        <span className="badge violet" style={{ marginBottom: 4 }}>
                          {attr.category}
                        </span>
                        <div>
                          <code style={{ fontSize: '0.76rem' }}>{attr.multiplicityOrType}</code>
                        </div>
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
                <CheckCircle2 size={17} /> Quy trình cấu hình 5 bước từ lúc tạo Event đến Test trên CANoe
              </h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {DEM_WORKFLOW_STEPS.map((w) => (
                <div
                  key={w.step}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    background: 'var(--surface-alt)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
                    <strong style={{ fontSize: '0.9rem' }}>
                      Bước {w.step}: {w.title}
                    </strong>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <span className="badge blue">{w.owner}</span>
                      <code style={{ fontSize: '0.76rem' }}>{w.containerOrApi}</code>
                    </div>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {w.details.map((d) => (
                      <li key={d} style={{ fontSize: '0.83rem', marginBottom: 2 }}>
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
                <ShieldAlert size={17} /> 6 Bẫy thực chiến hay gặp khi cấu hình DEM
              </h2>
            </div>
            <div className="grid-2">
              {DEM_PRACTICAL_TRAPS.map((trap) => (
                <div
                  key={trap.title}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: `1px solid ${
                      trap.severity === 'trap'
                        ? 'var(--crimson-border)'
                        : trap.severity === 'warn'
                          ? 'var(--amber-border)'
                          : 'var(--border)'
                    }`,
                    background:
                      trap.severity === 'trap'
                        ? 'var(--crimson-soft)'
                        : trap.severity === 'warn'
                          ? 'var(--amber-soft)'
                          : 'var(--surface-alt)',
                  }}
                >
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.86rem' }}>
                    <AlertTriangle size={14} /> {trap.title}
                  </strong>
                  <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>{trap.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {section === 'appbase' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">1. Sơ đồ ranh giới App (SW-C / CDD) ↔ Dem &amp; FiM (Click khối để đổi mẫu code)</h2>
            </div>

            <AppIntegrationSvg activeTemplate={templateId} onSelectTemplate={setTemplateId} />
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Code2 size={17} /> {activeTemplate.label}
              </h2>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {DEM_APP_CODE_TEMPLATES.map((tpl, idx) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`btn ${templateId === tpl.id ? 'primary' : ''}`}
                    style={{ fontSize: '0.78rem', padding: '5px 10px' }}
                    onClick={() => setTemplateId(tpl.id)}
                  >
                    {idx + 1}.{' '}
                    {tpl.id === 'swc-rte'
                      ? 'SW-C qua RTE'
                      : tpl.id === 'monitor-internal'
                        ? 'MonitorInternal + FDC'
                        : tpl.id === 'cdd-direct'
                          ? 'CDD ngoài RTE'
                          : 'Dem Callbacks'}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ fontSize: '0.83rem', color: 'var(--ink-muted)', marginBottom: 8 }}>
              {activeTemplate.subtitle}
            </div>
            <pre className="code-block" style={{ margin: 0, overflowX: 'auto' }}>
              {activeTemplate.code}
            </pre>
          </div>

          {/* §2 Searchable Mini-Repo: ARXML + Generated Contract Header + Handwritten Runnable + CDD */}
          {(() => {
            const files: Record<'arxml' | 'hdr' | 'swc' | 'cdd', { title: string; text: string }> = {
              arxml: {
                title: 'DiagnosticExtract_PMIC.arxml',
                text: `<DEM-EVENT-PARAMETER><SHORT-NAME>Event_PMIC_CommLoss</SHORT-NAME>\n  <EVENT-ID>42</EVENT-ID><EVENT-KIND>SWC</EVENT-KIND>\n  <OPERATION-CYCLE-REF>/Dem/OpCycle_IGN</OPERATION-CYCLE-REF>\n  <DTC-REF>/Dem/DTC_U0100_87</DTC-REF>\n</DEM-EVENT-PARAMETER>\n<SENDER-RECEIVER-INTERFACE><SHORT-NAME>If_PmicStatus</SHORT-NAME><DATA-ELEMENTS><SHORT-NAME>railOk</SHORT-NAME></DATA-ELEMENTS></SENDER-RECEIVER-INTERFACE>`,
              },
              hdr: {
                title: 'Rte_PmicMonitor.h (Generated Contract)',
                text: `#define DemConf_DemEventParameter_Event_PMIC_CommLoss ((Dem_EventIdType)42u)\nStd_ReturnType Rte_Read_RpPmicIo_railOk(boolean *data);\nStd_ReturnType Rte_Call_Event_PMIC_CommLoss_SetEventStatus(Dem_EventStatusType status);\nStd_ReturnType Rte_Call_FiM_PmicLimpHome_GetFunctionPermission(boolean *permission);`,
              },
              swc: {
                title: 'Swc_PmicMonitor.c (Handwritten Runnable)',
                text: `void Runnable_PmicMonitor10ms(void) {\n  boolean railOk = TRUE, canRunControl = TRUE;\n  (void)Rte_Read_RpPmicIo_railOk(&railOk); /* S/R Read từ IoHwAb/CDD */\n  (void)Rte_Call_FiM_PmicLimpHome_GetFunctionPermission(&canRunControl); /* C/S FiM */\n  (void)Rte_Call_Event_PMIC_CommLoss_SetEventStatus(railOk ? DEM_EVENT_STATUS_PREPASSED : DEM_EVENT_STATUS_PREFAILED);\n}`,
              },
              cdd: {
                title: 'Cdd_PmicDrv.c (CDD Direct BSW Path)',
                text: `/* CDD chạy ngoài RTE ở mức phần cứng SPI/DMA -> gọi trực tiếp Dem BSW API */\nvoid Cdd_Pmic_SpiErrorHook(void) {\n  (void)Dem_SetEventStatus(DemConf_DemEventParameter_Event_PMIC_CommLoss, DEM_EVENT_STATUS_FAILED);\n}`,
              },
            };
            const q = appCodeSearch.trim().toLowerCase();
            const hits = q.length >= 2
              ? Object.entries(files).flatMap(([k, f]) =>
                  f.text
                    .split('\n')
                    .map((line, i) => ({ file: f.title, key: k, lineNo: i + 1, line: line.trim() }))
                    .filter((x) => x.line.toLowerCase().includes(q))
                )
              : [];
            return (
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Tra cứu Chéo SW-C ↔ ARXML ↔ Contract Header ↔ CDD (Tìm Rte_Call / Rte_Read)</h2>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                  <input
                    type="search"
                    className="input mono"
                    style={{ flex: 1, minWidth: 220 }}
                    placeholder="Tìm ký hiệu (vd: Rte_Read, Rte_Call, Event_PMIC_CommLoss, railOk)..."
                    value={appCodeSearch}
                    onChange={(e) => setAppCodeSearch(e.target.value)}
                  />
                  {(Object.keys(files) as Array<'arxml' | 'hdr' | 'swc' | 'cdd'>).map((fk) => (
                    <button
                      key={fk}
                      type="button"
                      className={`btn ${miniRepoFile === fk ? 'primary' : ''}`}
                      style={{ fontSize: '0.76rem' }}
                      onClick={() => setMiniRepoFile(fk)}
                    >
                      {files[fk].title}
                    </button>
                  ))}
                </div>
                {hits.length > 0 ? (
                  <div className="callout blue" style={{ marginBottom: 8, fontSize: '0.76rem' }}>
                    <strong>Khớp tìm kiếm ({hits.length}):</strong>
                    {hits.map((h, i) => (
                      <div key={i} className="mono">
                        <span className="badge">{h.file}:{h.lineNo}</span> {h.line}
                      </div>
                    ))}
                  </div>
                ) : null}
                <pre className="code-block" style={{ margin: 0, fontSize: '0.76rem' }}>
                  {files[miniRepoFile].text}
                </pre>
              </div>
            );
          })()}

          {/* Standard AUTOSAR RTE Port Interfaces */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Cpu size={17} /> 2. Chuẩn AUTOSAR RTE Port Interfaces cho App ↔ Dem / FiM / Dcm
              </h2>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Port Interface (ARXML)</th>
                    <th>Loại</th>
                    <th>Operations</th>
                    <th>Chiều gọi</th>
                    <th>Vai trò thực tế</th>
                  </tr>
                </thead>
                <tbody>
                  {DEM_RTE_PORTS.map((p) => (
                    <tr key={p.portInterface}>
                      <td>
                        <code style={{ fontWeight: 700, fontSize: '0.81rem' }}>{p.portInterface}</code>
                      </td>
                      <td>
                        <span className="badge blue">{p.kind}</span>
                      </td>
                      <td>
                        <code style={{ fontSize: '0.76rem' }}>{p.operations}</code>
                      </td>
                      <td style={{ fontSize: '0.8rem' }}>{p.caller}</td>
                      <td style={{ fontSize: '0.82rem' }}>{p.purpose}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 5 Bases of App */}
          <div className="grid-3" style={{ alignItems: 'stretch' }}>
            {DEM_APP_BASES.map((base) => (
              <div key={base.id} className="card" style={{ padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span className="badge violet">{base.badge}</span>
                </div>
                <h3 style={{ margin: '0 0 6px', fontSize: '0.94rem' }}>{base.title}</h3>
                <ul style={{ margin: 0, paddingLeft: 16 }}>
                  {base.rules.map((r) => (
                    <li key={r} style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginBottom: 3 }}>
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Integration comparison & Verification checklist */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">3. So sánh tích hợp: SW-C (RTE) vs CDD / Legacy App vs BSW Callout</h2>
            </div>
            <div className="table-wrap" style={{ marginBottom: 14 }}>
              <table>
                <thead>
                  <tr>
                    <th>Kiểu thành phần App</th>
                    <th>DemEventKind</th>
                    <th>Cách gọi Dem</th>
                    <th>Cách hỏi FiM</th>
                    <th>Quy tắc</th>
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
                      <td style={{ fontSize: '0.82rem' }}>{row.prosAndRules}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3 style={{ fontSize: '0.95rem', margin: '0 0 8px' }}>4. Checklist Test &amp; Nghiệm thu trên ECU / CANoe / HIL</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Hạng mục</th>
                    <th>Cách test thực tế</th>
                    <th>Tiêu chí đạt (Pass Criteria)</th>
                  </tr>
                </thead>
                <tbody>
                  {DEM_VERIFICATION_MATRIX.map((tc) => (
                    <tr key={tc.testId}>
                      <td className="mono" style={{ fontWeight: 700 }}>
                        {tc.testId}
                      </td>
                      <td>
                        <strong>{tc.area}</strong>
                      </td>
                      <td style={{ fontSize: '0.82rem' }}>{tc.procedure}</td>
                      <td style={{ fontSize: '0.82rem', color: 'var(--teal)' }}>{tc.expectedResult}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
