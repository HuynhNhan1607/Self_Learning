import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Clock,
  Cpu,
  Layers,
  Radio,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import {
  CANNM_APIS,
  CANNM_CBV_BITS,
  CANNM_PARAMS,
  CANNM_STATES,
  CANNM_TRAPS,
  type CanNmStateId,
} from './canNmData';

type CanNmTab = 'sim' | 'pdu' | 'specs';

const T_REPEAT_MSG = 2000;
const T_NM_TIMEOUT = 1500;
const T_WAIT_BUS_SLEEP = 1500;
const T_MSG_CYCLE = 500;
const T_IMMEDIATE_CYCLE = 20;
const IMMEDIATE_COUNT = 5;

interface SimLogEntry {
  id: number;
  timeMs: number;
  kind: 'api' | 'state' | 'tx' | 'rx' | 'timeout';
  summary: string;
  detail: string;
}

interface CanNmSim {
  simTimeMs: number;
  state: CanNmStateId;
  networkRequested: boolean;
  passiveMode: boolean;
  busLoadReduction: boolean;
  pniEnabled: boolean;
  nidFirst: boolean; // true: Byte0=NID, Byte1=CBV; false: Byte0=CBV, Byte1=NID
  nodeId: number;
  pncMaskByte: number;
  activeWakeupBit: boolean;
  rmrBitTx: boolean;
  repeatMsgTimerMs: number;
  timeoutTimerMs: number;
  waitBusSleepTimerMs: number;
  msgCycleTimerMs: number;
  immediateLeft: number;
  txCount: number;
  rxCount: number;
  wakeupIndicated: boolean;
  logs: SimLogEntry[];
}

const INITIAL_SIM: CanNmSim = {
  simTimeMs: 0,
  state: 'BUS_SLEEP',
  networkRequested: false,
  passiveMode: false,
  busLoadReduction: false,
  pniEnabled: true,
  nidFirst: true,
  nodeId: 0x01,
  pncMaskByte: 0x05,
  activeWakeupBit: false,
  rmrBitTx: false,
  repeatMsgTimerMs: 0,
  timeoutTimerMs: 0,
  waitBusSleepTimerMs: 0,
  msgCycleTimerMs: 0,
  immediateLeft: 0,
  txCount: 0,
  rxCount: 0,
  wakeupIndicated: false,
  logs: [
    {
      id: 1,
      timeMs: 0,
      kind: 'state',
      summary: 'CanNm_Init() → NM_STATE_BUS_SLEEP',
      detail: 'ComM = COMM_NO_COMMUNICATION · CanIf/CanTrcv sẵn sàng chờ đánh thức.',
    },
  ],
};

function fmtHexByte(n: number): string {
  return (n & 0xff).toString(16).toUpperCase().padStart(2, '0');
}

function buildNmPdu(sim: CanNmSim): number[] {
  const cbv =
    (sim.rmrBitTx ? 0x01 : 0) |
    (sim.activeWakeupBit ? 0x04 : 0) |
    (sim.pniEnabled ? 0x10 : 0);
  const b0 = sim.nidFirst ? sim.nodeId : cbv;
  const b1 = sim.nidFirst ? cbv : sim.nodeId;
  const pnByte = sim.pniEnabled ? sim.pncMaskByte : 0x00;
  return [b0, b1, pnByte, 0x00, 0x00, 0x00, 0x00, 0x00];
}

export const CanNmStudioView: React.FC = () => {
  const { openArch, jumpToSpec } = useWorkbench();
  const [tab, setTab] = useState<CanNmTab>('sim');
  const [sim, setSim] = useState<CanNmSim>(INITIAL_SIM);
  const [clusterStep, setClusterStep] = useState<0 | 1 | 2 | 3>(0);
  const [clusterAns, setClusterAns] = useState<number | null>(null);
  const [cbvTestByte, setCbvTestByte] = useState<number>(0x15);

  const activeStateInfo = useMemo(
    () => CANNM_STATES.find((s) => s.id === sim.state) ?? CANNM_STATES[0],
    [sim.state]
  );

  const currentPdu = useMemo(() => buildNmPdu(sim), [sim]);
  const cbvByte = sim.nidFirst ? currentPdu[1] : currentPdu[0];

  const pushLog = (
    logs: SimLogEntry[],
    timeMs: number,
    kind: SimLogEntry['kind'],
    summary: string,
    detail: string
  ): SimLogEntry[] => [{ id: Date.now() + Math.random(), timeMs, kind, summary, detail }, ...logs].slice(0, 16);

  const handleNetworkRequest = () => {
    setSim((prev) => {
      if (prev.passiveMode) {
        return {
          ...prev,
          logs: pushLog(
            prev.logs,
            prev.simTimeMs,
            'api',
            'CanNm_NetworkRequest() bị bỏ qua (PassiveMode = TRUE)',
            'Theo SWS_CanNm, ECU cấu hình PassiveModeEnabled chỉ được nghe bus thụ động.'
          ),
        };
      }
      let next = { ...prev, networkRequested: true };
      let logs = prev.logs;

      if (prev.state === 'BUS_SLEEP' || prev.state === 'PREPARE_BUS_SLEEP') {
        next.state = 'REPEAT_MESSAGE';
        next.wakeupIndicated = false;
        next.activeWakeupBit = true;
        next.repeatMsgTimerMs = T_REPEAT_MSG;
        next.timeoutTimerMs = T_NM_TIMEOUT;
        next.waitBusSleepTimerMs = 0;
        next.immediateLeft = IMMEDIATE_COUNT - 1;
        next.msgCycleTimerMs = T_IMMEDIATE_CYCLE;
        next.txCount += 1;
        const pdu = buildNmPdu(next);
        logs = pushLog(
          logs,
          prev.simTimeMs,
          'tx',
          `LSduR_CanNmTransmit(0x501) → CanIf: [${pdu.map(fmtHexByte).join(' ')}] (Immediate #1)`,
          `ActiveWakeupBit=1, bắn ${IMMEDIATE_COUNT} gói liên tiếp mỗi ${T_IMMEDIATE_CYCLE}ms.`
        );
        logs = pushLog(
          logs,
          prev.simTimeMs,
          'state',
          `Nm_StateChangeNotification(${prev.state} → REPEAT_MESSAGE)`,
          'CanNm_NetworkRequest() đánh thức bus → NM_MODE_NETWORK (ComM = FULL_COM).'
        );
      } else if (prev.state === 'READY_SLEEP') {
        next.state = 'NORMAL_OPERATION';
        next.msgCycleTimerMs = 0;
        next.txCount += 1;
        const pdu = buildNmPdu(next);
        logs = pushLog(
          logs,
          prev.simTimeMs,
          'tx',
          `LSduR_CanNmTransmit(0x501) → CanIf: [${pdu.map(fmtHexByte).join(' ')}]`,
          'Nối lại phát NM định kỳ khi quay về Normal Operation.'
        );
        logs = pushLog(
          logs,
          prev.simTimeMs,
          'state',
          'Nm_StateChangeNotification(READY_SLEEP → NORMAL_OPERATION)',
          'CanNm_NetworkRequest() trong Ready Sleep → phát lại NM PDU ngay.'
        );
      } else {
        logs = pushLog(
          logs,
          prev.simTimeMs,
          'api',
          `CanNm_NetworkRequest() (NetworkRequested = TRUE ở ${prev.state})`,
          'Giữ NetworkRequested=TRUE để sau Repeat Message chuyển vào Normal Operation.'
        );
      }
      return { ...next, logs };
    });
  };

  const handlePassiveStartUp = () => {
    setSim((prev) => {
      if (prev.state !== 'BUS_SLEEP' && prev.state !== 'PREPARE_BUS_SLEEP') {
        return {
          ...prev,
          logs: pushLog(
            prev.logs,
            prev.simTimeMs,
            'api',
            `CanNm_PassiveStartUp() tại ${prev.state} (Không đổi mode)`,
            'Đang ở NM_MODE_NETWORK sẵn rồi.'
          ),
        };
      }
      const next: CanNmSim = {
        ...prev,
        state: 'REPEAT_MESSAGE',
        wakeupIndicated: false,
        activeWakeupBit: false,
        repeatMsgTimerMs: T_REPEAT_MSG,
        timeoutTimerMs: T_NM_TIMEOUT,
        waitBusSleepTimerMs: 0,
        immediateLeft: 0,
        msgCycleTimerMs: prev.passiveMode ? 0 : T_MSG_CYCLE,
      };
      const logs = pushLog(
        prev.logs,
        prev.simTimeMs,
        'state',
        `Nm_StateChangeNotification(${prev.state} → REPEAT_MESSAGE)`,
        'CanNm_PassiveStartUp(): AWB=0, NetworkRequested vẫn FALSE → hết Repeat Message sẽ sang READY_SLEEP.'
      );
      return { ...next, logs };
    });
  };

  const handleNetworkRelease = () => {
    setSim((prev) => {
      if (!prev.networkRequested && prev.state !== 'NORMAL_OPERATION') {
        return {
          ...prev,
          logs: pushLog(
            prev.logs,
            prev.simTimeMs,
            'api',
            'CanNm_NetworkRelease() (NetworkRequested vốn đã FALSE)',
            'Chờ hết Repeat Message / Timeout để chuyển về ngủ.'
          ),
        };
      }
      let next = { ...prev, networkRequested: false };
      let logs = prev.logs;
      if (prev.state === 'NORMAL_OPERATION') {
        next.state = 'READY_SLEEP';
        next.rmrBitTx = false;
        next.msgCycleTimerMs = 0;
        logs = pushLog(
          logs,
          prev.simTimeMs,
          'state',
          'Nm_StateChangeNotification(NORMAL_OPERATION → READY_SLEEP)',
          'ComM gọi CanNm_NetworkRelease(): DỪNG phát NM PDU, vẫn nghe bus chờ CanNmTimeoutTime.'
        );
      } else {
        logs = pushLog(
          logs,
          prev.simTimeMs,
          'api',
          `CanNm_NetworkRelease() tại ${prev.state}`,
          'Đánh dấu NetworkRequested=FALSE; khi hết RepeatMessageTime sẽ rớt xuống READY_SLEEP.'
        );
      }
      return { ...next, logs };
    });
  };

  const handleRepeatMsgRequest = () => {
    setSim((prev) => {
      if (prev.passiveMode) return prev;
      if (prev.state === 'NORMAL_OPERATION' || prev.state === 'READY_SLEEP') {
        const next: CanNmSim = {
          ...prev,
          state: 'REPEAT_MESSAGE',
          rmrBitTx: true,
          repeatMsgTimerMs: T_REPEAT_MSG,
          msgCycleTimerMs: T_MSG_CYCLE,
        };
        const logs = pushLog(
          prev.logs,
          prev.simTimeMs,
          'state',
          `Nm_StateChangeNotification(${prev.state} → REPEAT_MESSAGE)`,
          'CanNm_RepeatMessageRequest(): Đặt CBV Bit 0 (RMR=1) ép toàn bộ các ECU khác vào Repeat Message!'
        );
        return { ...next, logs };
      }
      return {
        ...prev,
        rmrBitTx: prev.state === 'REPEAT_MESSAGE' ? true : prev.rmrBitTx,
        logs: pushLog(
          prev.logs,
          prev.simTimeMs,
          'api',
          `CanNm_RepeatMessageRequest() tại ${prev.state}`,
          prev.state === 'REPEAT_MESSAGE'
            ? 'Đặt CBV Bit 0 (RMR=1) trong các gói Repeat Message.'
            : 'Chỉ có hiệu lực trong NM_MODE_NETWORK.'
        ),
      };
    });
  };

  const handleRxNmPdu = (withRmr: boolean) => {
    setSim((prev) => {
      let next: CanNmSim = {
        ...prev,
        rxCount: prev.rxCount + 1,
        timeoutTimerMs: T_NM_TIMEOUT,
      };
      let logs = pushLog(
        prev.logs,
        prev.simTimeMs,
        'rx',
        `CanNm_RxIndication(Node=0x22, CBV=${withRmr ? '0x01 (RMR=1)' : '0x00'})`,
        'Nhận NM PDU từ ECU khác → Nạp lại CanNmTimeoutTime = 1500 ms.'
      );

      if (prev.state === 'BUS_SLEEP') {
        // [SWS_CanNm_00127]: Trong BUS_SLEEP, nhận NM PDU chỉ báo Nm_NetworkStartIndication() lên ComM,
        // KHÔNG tự nhảy sang REPEAT_MESSAGE cho tới khi upper layer gọi CanNm_PassiveStartUp() / CanNm_NetworkRequest().
        next.wakeupIndicated = true;
        logs = pushLog(
          logs,
          prev.simTimeMs,
          'api',
          'Nm_NetworkStartIndication() [Giữ nguyên NM_STATE_BUS_SLEEP · SWS_CanNm_00127]',
          'Nhận NM PDU trong BUS_SLEEP: CanNm chỉ báo lên Nm/ComM; chờ ComM gọi CanNm_PassiveStartUp() hoặc CanNm_NetworkRequest() để vào Repeat Message.'
        );
      } else if (prev.state === 'PREPARE_BUS_SLEEP') {
        next.state = 'REPEAT_MESSAGE';
        next.wakeupIndicated = false;
        next.activeWakeupBit = false;
        next.repeatMsgTimerMs = T_REPEAT_MSG;
        next.waitBusSleepTimerMs = 0;
        next.msgCycleTimerMs = prev.passiveMode ? 0 : T_MSG_CYCLE;
        logs = pushLog(
          logs,
          prev.simTimeMs,
          'state',
          'Nm_StateChangeNotification(PREPARE_BUS_SLEEP → REPEAT_MESSAGE)',
          'Trong Prepare Bus-Sleep nhận NM PDU từ Node 0x22 → chuyển thẳng vào Repeat Message [SWS_CanNm_00124]!'
        );
      } else if (withRmr && (prev.state === 'NORMAL_OPERATION' || prev.state === 'READY_SLEEP')) {
        next.state = 'REPEAT_MESSAGE';
        next.repeatMsgTimerMs = T_REPEAT_MSG;
        next.msgCycleTimerMs = prev.passiveMode ? 0 : T_MSG_CYCLE;
        logs = pushLog(
          logs,
          prev.simTimeMs,
          'state',
          `Nm_StateChangeNotification(${prev.state} → REPEAT_MESSAGE)`,
          'Phát hiện RMR=1 trong NM PDU nhận vào → chuyển về Repeat Message để điểm danh!'
        );
      }
      return { ...next, logs };
    });
  };

  const advanceTime = (deltaMs: number) => {
    if (deltaMs <= 0) return;
    setSim((prev) => {
      let t = prev.simTimeMs + deltaMs;
      let st = prev.state;
      let rep = prev.repeatMsgTimerMs;
      let tout = prev.timeoutTimerMs;
      let wbs = prev.waitBusSleepTimerMs;
      let cyc = prev.msgCycleTimerMs;
      let imm = prev.immediateLeft;
      let txCount = prev.txCount;
      let awb = prev.activeWakeupBit;
      let rmr = prev.rmrBitTx;
      let logs = prev.logs;

      if (st === 'REPEAT_MESSAGE') {
        if (!prev.passiveMode) {
          if (imm > 0 && deltaMs >= cyc) {
            txCount += 1;
            imm -= 1;
            tout = T_NM_TIMEOUT;
            cyc = imm > 0 ? T_IMMEDIATE_CYCLE : T_MSG_CYCLE;
            logs = pushLog(
              logs,
              t,
              'tx',
              `LSduR_CanNmTransmit(0x501) → CanIf [Immediate Burst, còn ${imm}]`,
              `Reset TimeoutTimer về ${T_NM_TIMEOUT} ms sau khi Tx thành công.`
            );
          } else if (cyc > 0 && deltaMs >= cyc) {
            txCount += 1;
            tout = T_NM_TIMEOUT;
            cyc = T_MSG_CYCLE;
            logs = pushLog(
              logs,
              t,
              'tx',
              `LSduR_CanNmTransmit(0x501) → CanIf [Periodic RepeatMsg]`,
              `Reset TimeoutTimer về ${T_NM_TIMEOUT} ms.`
            );
          } else if (cyc > 0) {
            cyc = Math.max(0, cyc - deltaMs);
          }
        }

        rep = Math.max(0, rep - deltaMs);
        if (rep === 0) {
          rmr = false;
          if (prev.networkRequested && !prev.passiveMode) {
            st = 'NORMAL_OPERATION';
            cyc = prev.busLoadReduction ? T_MSG_CYCLE * 2 : T_MSG_CYCLE;
            logs = pushLog(
              logs,
              t,
              'state',
              'Hết RepeatMessageTime → NORMAL_OPERATION',
              'NetworkRequested=TRUE: tiếp tục phát chu kỳ (hoặc giảm tải nếu BusLoadReduction).'
            );
          } else {
            st = 'READY_SLEEP';
            awb = false;
            cyc = 0;
            tout = T_NM_TIMEOUT;
            logs = pushLog(
              logs,
              t,
              'state',
              'Hết RepeatMessageTime → READY_SLEEP',
              'NetworkRequested=FALSE: DỪNG phát NM PDU, bắt đầu đếm ngược CanNmTimeoutTime.'
            );
          }
        }
      } else if (st === 'NORMAL_OPERATION') {
        if (!prev.passiveMode && deltaMs >= cyc) {
          txCount += 1;
          tout = T_NM_TIMEOUT;
          cyc = prev.busLoadReduction ? T_MSG_CYCLE * 2 : T_MSG_CYCLE;
          logs = pushLog(
            logs,
            t,
            'tx',
            `LSduR_CanNmTransmit(0x501) → CanIf [NormalOp Periodic]`,
            'Node tự phát NM PDU giữ cả cluster thức & nạp lại TimeoutTimer.'
          );
        } else {
          cyc = Math.max(0, cyc - deltaMs);
        }
      } else if (st === 'READY_SLEEP') {
        tout = Math.max(0, tout - deltaMs);
        if (tout === 0) {
          st = 'PREPARE_BUS_SLEEP';
          wbs = T_WAIT_BUS_SLEEP;
          logs = pushLog(
            logs,
            t,
            'timeout',
            'Hết CanNmTimeoutTime → PREPARE_BUS_SLEEP',
            `Không nhận thêm NM PDU trong ${T_NM_TIMEOUT}ms: ComM → SILENT_COM, bắt đầu đếm WaitBusSleepTime (${T_WAIT_BUS_SLEEP}ms).`
          );
        }
      } else if (st === 'PREPARE_BUS_SLEEP') {
        wbs = Math.max(0, wbs - deltaMs);
        if (wbs === 0) {
          st = 'BUS_SLEEP';
          logs = pushLog(
            logs,
            t,
            'timeout',
            'Hết CanNmWaitBusSleepTime → BUS_SLEEP',
            'ComM → NO_COM, BswM/CanSM tắt CAN Controller & đưa CanTrcv về Sleep!'
          );
        }
      }

      return {
        ...prev,
        simTimeMs: t,
        state: st,
        repeatMsgTimerMs: rep,
        timeoutTimerMs: tout,
        waitBusSleepTimerMs: wbs,
        msgCycleTimerMs: cyc,
        immediateLeft: imm,
        txCount,
        activeWakeupBit: awb,
        rmrBitTx: rmr,
        logs,
      };
    });
  };

  const fastForwardNextTimer = () => {
    if (sim.state === 'REPEAT_MESSAGE') advanceTime(Math.max(100, sim.repeatMsgTimerMs));
    else if (sim.state === 'READY_SLEEP') advanceTime(Math.max(100, sim.timeoutTimerMs));
    else if (sim.state === 'PREPARE_BUS_SLEEP') advanceTime(Math.max(100, sim.waitBusSleepTimerMs));
    else if (sim.state === 'NORMAL_OPERATION') advanceTime(Math.max(100, sim.msgCycleTimerMs || T_MSG_CYCLE));
  };

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h1>CAN Network Management (`CanNm` · Generic `Nm`)</h1>
            <p>
              <strong>Vị trí kiến trúc AUTOSAR (Doc ID 53 R24-11/R25-11 p.41 &amp; p.177):</strong> <code>CanNm</code> &amp; <code>Nm</code>{' '}
              <strong>không phải Stack riêng</strong> mà thuộc <strong>Communication Services Layer trong ComStack</strong> (đứng cạnh <code>ComM</code>, <code>CanSM</code>, <code>PduR</code>; phát/nhận xuống <code>CanIf</code> qua <code>LSduR_CanNmTransmit()</code> ở R24-11/R25-11 — vẫn bỏ qua <code>PduR</code>).
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={() => jumpToSpec('layered-arch', 41)}>
              <BookOpen size={15} /> Doc ID 53 p.41
            </button>
            <button type="button" className="btn primary" onClick={() => openArch('comstack')}>
              <Layers size={15} /> Xem trên Kiến trúc AUTOSAR <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>

      <div className="tab-bar">
        <button type="button" className={`tab-btn ${tab === 'sim' ? 'active' : ''}`} onClick={() => setTab('sim')}>
          1. Giả lập State Machine CanNm (5 Trạng thái · Timers)
        </button>
        <button type="button" className={`tab-btn ${tab === 'pdu' ? 'active' : ''}`} onClick={() => setTab('pdu')}>
          2. Khung NM PDU 8-Byte, CBV Bits &amp; Partial Networking
        </button>
        <button type="button" className={`tab-btn ${tab === 'specs' ? 'active' : ''}`} onClick={() => setTab('specs')}>
          3. Tham số Timing, APIs SWS_CanNm &amp; Bẫy thực chiến
        </button>
      </div>

      {tab === 'sim' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Visual 5-State Diagram Strip */}
          <div className="card">
            <div className="card-header" style={{ marginBottom: 10 }}>
              <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Activity size={17} /> Sơ đồ 5 Trạng thái &amp; 3 Mode của CanNm (t = {sim.simTimeMs} ms)
              </h2>
              <button type="button" className="btn" onClick={() => setSim(INITIAL_SIM)}>
                <RotateCcw size={14} /> Reset (CanNm_Init)
              </button>
            </div>

            <div className="grid-3" style={{ gap: 10, marginBottom: 12 }}>
              {/* Sleep & Prepare Sleep */}
              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border: sim.state === 'BUS_SLEEP' ? '2px solid var(--crimson)' : '1px solid var(--border)',
                  background: sim.state === 'BUS_SLEEP' ? 'var(--crimson-soft)' : 'var(--surface-alt)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span className="badge crimson">NM_MODE_BUS_SLEEP</span>
                  {sim.state === 'BUS_SLEEP' ? <strong>● ACTIVE</strong> : null}
                </div>
                <strong>1. Bus-Sleep Mode</strong>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 3 }}>
                  ComM: <code>NO_COM</code> · CanTrcv Sleep · Chỉ nghe HW Wakeup
                </div>
                {sim.state === 'BUS_SLEEP' && sim.wakeupIndicated ? (
                  <div style={{ marginTop: 6, fontSize: '0.74rem', color: 'var(--amber)' }}>
                    <strong>Nm_NetworkStartIndication() đã gửi ComM!</strong> Chờ <code>CanNm_PassiveStartUp()</code>.
                  </div>
                ) : null}
              </div>

              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border: sim.state === 'PREPARE_BUS_SLEEP' ? '2px solid var(--amber)' : '1px solid var(--border)',
                  background: sim.state === 'PREPARE_BUS_SLEEP' ? 'var(--amber-soft)' : 'var(--surface-alt)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span className="badge amber">NM_MODE_PREPARE_BUS_SLEEP</span>
                  {sim.state === 'PREPARE_BUS_SLEEP' ? <strong>● ACTIVE</strong> : null}
                </div>
                <strong>2. Prepare Bus-Sleep</strong>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 3 }}>
                  ComM: <code>SILENT_COM</code> · WaitBusSleepTimer:{' '}
                  <code>{sim.waitBusSleepTimerMs} ms</code>
                </div>
              </div>

              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border:
                    sim.state === 'REPEAT_MESSAGE' ||
                    sim.state === 'NORMAL_OPERATION' ||
                    sim.state === 'READY_SLEEP'
                      ? '2px solid var(--teal)'
                      : '1px solid var(--border)',
                  background:
                    sim.state === 'REPEAT_MESSAGE' ||
                    sim.state === 'NORMAL_OPERATION' ||
                    sim.state === 'READY_SLEEP'
                      ? 'var(--teal-soft)'
                      : 'var(--surface-alt)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span className="badge teal">NM_MODE_NETWORK</span>
                  <code style={{ fontSize: '0.75rem' }}>
                    Req={sim.networkRequested ? 'TRUE' : 'FALSE'}
                  </code>
                </div>
                <strong>ComM = FULL_COMMUNICATION</strong>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 3 }}>
                  Gồm 3 sub-states bên dưới (RepeatMsg · NormalOp · ReadySleep)
                </div>
              </div>
            </div>

            {/* 3 Network Mode Sub-States */}
            <div className="grid-3" style={{ gap: 10, marginBottom: 14 }}>
              {(
                [
                  {
                    id: 'REPEAT_MESSAGE',
                    title: '3a. Repeat Message State',
                    sub: `RepeatMsgTimer: ${sim.repeatMsgTimerMs} ms · Immediate left: ${sim.immediateLeft}`,
                  },
                  {
                    id: 'NORMAL_OPERATION',
                    title: '3b. Normal Operation State',
                    sub: `Tx NM định kỳ (${sim.busLoadReduction ? '1000ms Reduced' : '500ms'}) · NetworkReq=TRUE`,
                  },
                  {
                    id: 'READY_SLEEP',
                    title: '3c. Ready Sleep State',
                    sub: `Dừng Tx NM · NM-TimeoutTimer: ${sim.timeoutTimerMs} ms`,
                  },
                ] as const
              ).map((box) => {
                const isActive = sim.state === box.id;
                return (
                  <div
                    key={box.id}
                    style={{
                      padding: 11,
                      borderRadius: 8,
                      border: isActive ? '2px solid var(--blue)' : '1px solid var(--border)',
                      background: isActive ? 'var(--blue-soft)' : '#fff',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                      <strong>{box.title}</strong>
                      {isActive ? <span className="badge blue">ACTIVE</span> : null}
                    </div>
                    <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                      {box.sub}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active State Explanation Callout */}
            <div className="callout blue" style={{ margin: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                <strong>
                  Trạng thái hiện hành: <code>{activeStateInfo.swsEnum}</code> ({activeStateInfo.comMMode})
                </strong>
                <span className="mono" style={{ fontSize: '0.78rem' }}>
                  Tx: {sim.txCount} frames · Rx: {sim.rxCount} frames
                </span>
              </div>
              <div style={{ fontSize: '0.82rem' }}>
                <strong>Tx NM PDU:</strong> {activeStateInfo.txNmPdu} · <strong>App Com:</strong> {activeStateInfo.txAppCom}
              </div>
              <div style={{ fontSize: '0.81rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                <strong>Điều kiện chuyển tiếp:</strong> {activeStateInfo.exitRules}
              </div>
            </div>
          </div>

          <div className="grid-2" style={{ alignItems: 'start' }}>
            {/* Control Panel */}
            <div className="card">
              <div className="card-header">
                <h3 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Radio size={16} /> Kích sự kiện API &amp; Bus CAN
                </h3>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <strong style={{ fontSize: '0.79rem', display: 'block', marginBottom: 5 }}>
                    1. Lời gọi từ Upper Layer (ComM / Nm → CanNm):
                  </strong>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button type="button" className="btn primary" onClick={handleNetworkRequest}>
                      CanNm_NetworkRequest()
                    </button>
                    <button type="button" className="btn" onClick={handlePassiveStartUp}>
                      CanNm_PassiveStartUp()
                    </button>
                    <button type="button" className="btn" onClick={handleNetworkRelease}>
                      CanNm_NetworkRelease()
                    </button>
                    <button type="button" className="btn" onClick={handleRepeatMsgRequest}>
                      CanNm_RepeatMessageRequest()
                    </button>
                  </div>
                </div>

                <div>
                  <strong style={{ fontSize: '0.79rem', display: 'block', marginBottom: 5 }}>
                    2. Khung NM PDU nhận từ CAN Bus (CanIf → CanNm_RxIndication):
                  </strong>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button type="button" className="btn" onClick={() => handleRxNmPdu(false)}>
                      Rx NM PDU (Node 0x22 · CBV=0x00)
                    </button>
                    <button type="button" className="btn" onClick={() => handleRxNmPdu(true)}>
                      Rx NM PDU (Node 0x22 · RMR=1)
                    </button>
                  </div>
                </div>

                <div>
                  <strong style={{ fontSize: '0.79rem', display: 'block', marginBottom: 5 }}>
                    3. Chạy đồng hồ (`CanNm_MainFunction()` Timers):
                  </strong>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button type="button" className="btn" onClick={() => advanceTime(100)}>
                      +100 ms
                    </button>
                    <button type="button" className="btn" onClick={() => advanceTime(500)}>
                      +500 ms
                    </button>
                    <button type="button" className="btn" onClick={fastForwardNextTimer}>
                      Hết Timer hiện tại →
                    </button>
                  </div>
                </div>

                <div style={{ paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                  <strong style={{ fontSize: '0.79rem', display: 'block', marginBottom: 6 }}>
                    4. Tùy chọn cấu hình ECUC:
                  </strong>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: '0.82rem' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <input
                        type="checkbox"
                        checked={sim.passiveMode}
                        onChange={(e) => setSim((p) => ({ ...p, passiveMode: e.target.checked }))}
                      />
                      CanNmPassiveModeEnabled
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <input
                        type="checkbox"
                        checked={sim.busLoadReduction}
                        onChange={(e) => setSim((p) => ({ ...p, busLoadReduction: e.target.checked }))}
                      />
                      BusLoadReduction
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <input
                        type="checkbox"
                        checked={sim.pniEnabled}
                        onChange={(e) => setSim((p) => ({ ...p, pniEnabled: e.target.checked }))}
                      />
                      Partial Networking (PNI)
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <input
                        type="checkbox"
                        checked={sim.nidFirst}
                        onChange={(e) => setSim((p) => ({ ...p, nidFirst: e.target.checked }))}
                      />
                      NID Byte 0 / CBV Byte 1
                    </label>
                  </div>
                </div>

                {/* Live NM PDU Preview */}
                <div className="callout teal" style={{ margin: 0 }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 4 }}>
                    NM PDU (CAN ID 0x501 · 8 Bytes) mà ECU này sẽ phát:
                  </div>
                  <div className="mono" style={{ fontSize: '0.9rem', fontWeight: 700 }}>
                    {currentPdu.map(fmtHexByte).join(' ')}
                  </div>
                  <div style={{ fontSize: '0.77rem', marginTop: 4 }}>
                    NID = <code>0x{fmtHexByte(sim.nodeId)}</code> · CBV = <code>0x{fmtHexByte(cbvByte)}</code> (RMR={sim.rmrBitTx ? 1 : 0}, AWB={sim.activeWakeupBit ? 1 : 0}, PNI={sim.pniEnabled ? 1 : 0}) · PNC UserData = <code>0x{fmtHexByte(sim.pniEnabled ? sim.pncMaskByte : 0)}</code>
                  </div>
                </div>
              </div>
            </div>

            {/* Event & Transition Log */}
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Log chuyển trạng thái &amp; Khung NM trên Bus</h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {sim.logs.map((l) => (
                  <div
                    key={l.id}
                    className={`callout ${
                      l.kind === 'state'
                        ? 'blue'
                        : l.kind === 'tx'
                          ? 'teal'
                          : l.kind === 'timeout'
                            ? 'crimson'
                            : 'amber'
                    }`}
                    style={{ margin: 0, padding: '8px 10px' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', marginBottom: 2 }}>
                      <span className="mono">t = {l.timeMs} ms</span>
                      <span className="badge">{l.kind.toUpperCase()}</span>
                    </div>
                    <div className="mono" style={{ fontSize: '0.8rem', fontWeight: 700 }}>{l.summary}</div>
                    <div style={{ fontSize: '0.79rem', marginTop: 2 }}>{l.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* §2 Two-Node Cluster Timeline: Release ECU A while ECU B keeps requesting */}
          <div className="card" style={{ borderLeft: '4px solid var(--teal)' }}>
            <div className="card-header">
              <div>
                <span className="badge teal" style={{ marginBottom: 4 }}>Two-Node Cluster Timeline (§2)</span>
                <h3 className="card-title">Timeline 2 Node (ECU_0x01 Local vs ECU_0x02 Peer): Giải phóng 1 Node không làm Cluster ngủ</h3>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(
                  [
                    [0, 't=0ms: Cả hai Request'],
                    [1, 't=1000ms: ECU_0x01 Release'],
                    [2, 't=2000ms: Rx từ ECU_0x02 giữ A thức'],
                    [3, 't=3500ms: ECU_0x02 mới Release → Ngủ'],
                  ] as const
                ).map(([stIdx, lbl]) => (
                  <button
                    key={stIdx}
                    type="button"
                    className={`btn ${clusterStep === stIdx ? 'primary' : ''}`}
                    style={{ fontSize: '0.75rem', padding: '4px 9px' }}
                    onClick={() => setClusterStep(stIdx)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="table-wrap" style={{ marginBottom: 10 }}>
              <table>
                <thead>
                  <tr>
                    <th>Tầng Quan Sát (Row)</th>
                    <th>ECU_0x01 (Local)</th>
                    <th>ECU_0x02 (Peer trên CAN)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>ComM NetworkRequest</strong></td>
                    <td><code>{clusterStep === 0 ? 'TRUE (FULL_COM)' : 'FALSE (Released @ 1000ms)'}</code></td>
                    <td><code>{clusterStep < 3 ? 'TRUE (Đang cần bus)' : 'FALSE (Released @ 2000ms)'}</code></td>
                  </tr>
                  <tr>
                    <td><strong>CanNm State</strong></td>
                    <td>
                      <span className={`badge ${clusterStep === 3 ? 'crimson' : 'teal'}`}>
                        {clusterStep === 0
                          ? 'NORMAL_OPERATION'
                          : clusterStep < 3
                            ? 'READY_SLEEP (Vẫn FULL_COM!)'
                            : 'PREPARE_BUS_SLEEP → BUS_SLEEP'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${clusterStep === 3 ? 'crimson' : 'teal'}`}>
                        {clusterStep < 3 ? 'NORMAL_OPERATION' : 'READY_SLEEP → BUS_SLEEP'}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td><strong>Tx NM PDU (0x501 / 0x502)</strong></td>
                    <td>{clusterStep === 0 ? 'ĐANG PHÁT mỗi 500ms (0x501)' : 'ĐÃ DỪNG phát 0x501'}</td>
                    <td>{clusterStep < 3 ? 'VẪN PHÁT mỗi 500ms (0x502)!' : 'ĐÃ DỪNG phát 0x502'}</td>
                  </tr>
                  <tr>
                    <td><strong>Rx NM PDU</strong></td>
                    <td>{clusterStep < 3 ? 'Nhận 0x502 từ Node B → nạp lại TimeoutTimer' : 'Im lặng hoàn toàn'}</td>
                    <td>{clusterStep === 0 ? 'Nhận 0x501 từ Node A' : 'Không nhận 0x501'}</td>
                  </tr>
                  <tr>
                    <td><strong>Timeout / WaitBusSleep</strong></td>
                    <td>{clusterStep === 0 ? 'Reset mỗi Tx/Rx' : clusterStep < 3 ? 'Timeout bị 0x502 reset về 1500ms liên tục!' : 'Hết Timeout + 1500ms WBS → Ngủ đồng bộ'}</td>
                    <td>{clusterStep < 3 ? 'Reset mỗi Tx 0x502' : 'Hết Timeout + 1500ms WBS → Ngủ'}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-alt)', border: '1px solid var(--border)', fontSize: '0.82rem' }}>
              <strong>Dự đoán trước khi xem t=2000ms:</strong> Khi <code>ECU_0x01</code> gọi <code>CanNm_NetworkRelease()</code> lúc 1000ms trong khi <code>ECU_0x02</code> vẫn yêu cầu bus, điều gì giải thích việc cụm xe chưa thể vào Sleep dù ECU_0x01 đã ngừng phát NM?
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                {[
                  'CanNm của ECU_0x01 bị lỗi treo ở Repeat Message.',
                  'ECU_0x01 sang READY_SLEEP (dừng phát 0x501) nhưng vẫn nhận 0x502 từ ECU_0x02 làm CanNmTimeoutTime của ECU_0x01 bị reset liên tục → không bao giờ rơi sang Prepare Bus-Sleep một mình.',
                  'WaitBusSleepTime chỉ chạy trên CAN FD.',
                ].map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    className="btn"
                    style={{
                      textAlign: 'left',
                      fontSize: '0.78rem',
                      borderColor: clusterAns === null ? undefined : idx === 1 ? '#16a34a' : clusterAns === idx ? '#dc2626' : undefined,
                      background: clusterAns === null ? '#fff' : idx === 1 ? '#f0fdf4' : clusterAns === idx ? '#fef2f2' : '#fff',
                    }}
                    onClick={() => setClusterAns(idx)}
                  >
                    {String.fromCharCode(65 + idx)}. {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'pdu' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Cấu trúc NM PDU 8-Byte &amp; Bộ giải mã Control Bit Vector (CBV)</h2>
              <code style={{ fontSize: '0.96rem', fontWeight: 800 }}>
                CBV = 0x{fmtHexByte(cbvTestByte)}
              </code>
            </div>

            <div className="uds-byte-strip" style={{ marginBottom: 14 }}>
              <div className="uds-byte-box sid">
                <span className="uds-byte-label">Byte 0 (Mặc định NID)</span>
                <span className="uds-byte-val">Source Node ID</span>
                <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>CanNmPduNidPosition = BYTE_0</span>
              </div>
              <div className="uds-byte-box sub">
                <span className="uds-byte-label">Byte 1 (Mặc định CBV)</span>
                <span className="uds-byte-val">CBV (0x{fmtHexByte(cbvTestByte)})</span>
                <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>CanNmPduCbvPosition = BYTE_1</span>
              </div>
              <div className="uds-byte-box param" style={{ flex: 1, minWidth: 240 }}>
                <span className="uds-byte-label">Bytes 2 .. 7 (6 Bytes)</span>
                <span className="uds-byte-val">NM User Data / PNC Bit Vector</span>
                <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                  Chứa bitmask Partial Network Clusters (khi CBV Bit 4 PNI=1) hoặc Wakeup Reason
                </span>
              </div>
            </div>

            <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: 0 }}>
              Bấm vào từng Bit để tổ hợp giá trị byte <strong>CBV (Control Bit Vector)</strong> chuẩn <code>PRS_Nm</code> / <code>SWS_CanNm</code>:
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Bit / Mask</th>
                    <th>Ký hiệu</th>
                    <th>Tên chuẩn AUTOSAR</th>
                    <th>Vai trò trong Network Management</th>
                  </tr>
                </thead>
                <tbody>
                  {CANNM_CBV_BITS.map((b) => {
                    const active = (cbvTestByte & (1 << b.bit)) !== 0;
                    return (
                      <tr
                        key={b.bit}
                        onClick={() => setCbvTestByte((prev) => prev ^ (1 << b.bit))}
                        style={{ cursor: 'pointer', background: active ? 'var(--blue-soft)' : undefined }}
                      >
                        <td>
                          <span className={`badge ${active ? 'blue' : ''}`}>
                            Bit {b.bit} ({b.maskHex}) {active ? '✓' : ''}
                          </span>
                        </td>
                        <td><code>{b.shortName}</code></td>
                        <td><strong>{b.fullName}</strong></td>
                        <td style={{ fontSize: '0.82rem' }}>{b.description}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Energy Management · Partial Networking trên CAN (Doc ID 53 p.177)</h2>
              <button type="button" className="btn" onClick={() => jumpToSpec('layered-arch', 177)}>
                <BookOpen size={14} /> Mở PDF Doc ID 53 p.177
              </button>
            </div>
            <div className="grid-4" style={{ gap: 10 }}>
              {[
                {
                  tier: '1. SW-C / BswM / ComM',
                  mod: 'VFC → PNC → I-PDU Groups',
                  desc: 'SW-C yêu cầu tính năng xe (VFC). ComM dịch sang Partial Network Cluster (PNC) và báo BswM bật/tắt I-PDU Group của Com.',
                },
                {
                  tier: '2. ComM ↔ Nm ↔ CanNm',
                  mod: 'PNC Bits → NM User Data',
                  desc: 'CanNm đặt CBV Bit 4 (PNI=1), chèn bit PNC vào Bytes 2..7 và phát NM PDU tức thì khi PNC khởi động.',
                },
                {
                  tier: '3. CanNm Rx Filter',
                  mod: 'Filter Incoming NM PDU',
                  desc: 'Các ECU khác nhận NM PDU: nếu không có bit PNC nào thuộc về mình (=0), CanNm lọc bỏ không cho giữ kênh thức.',
                },
                {
                  tier: '4. CanIf → CanTrcv HW',
                  mod: 'Selective Wakeup PHY',
                  desc: 'Khi ECU đang ngủ, chip CAN Transceiver hỗ trợ Partial Networking (như TJA1145) chỉ đánh thức MCU nếu frame khớp ID & PNC Mask!',
                },
              ].map((p) => (
                <div key={p.tier} className="callout teal" style={{ margin: 0 }}>
                  <span className="badge teal" style={{ marginBottom: 4 }}>{p.tier}</span>
                  <div className="mono" style={{ fontSize: '0.79rem', fontWeight: 700, marginBottom: 4 }}>{p.mod}</div>
                  <div style={{ fontSize: '0.8rem' }}>{p.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'specs' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Clock size={17} /> Toàn bộ Tham số Timing &amp; Cấu hình ECUC của CanNm
              </h2>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tham số</th>
                    <th>Giá trị điển hình</th>
                    <th>Phạm vi</th>
                    <th>Ý nghĩa &amp; Nguyên tắc thiết kế</th>
                  </tr>
                </thead>
                <tbody>
                  {CANNM_PARAMS.map((p) => (
                    <tr key={p.name}>
                      <td><code>{p.name}</code></td>
                      <td><code>{p.typical}</code></td>
                      <td><span className="badge blue">{p.scope}</span></td>
                      <td style={{ fontSize: '0.82rem' }}>{p.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Cpu size={17} /> Chuỗi API tương tác: ComM ↔ Nm ↔ CanNm ↔ CanIf
              </h2>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>API</th>
                    <th>Chiều gọi</th>
                    <th>SID</th>
                    <th>Signature &amp; Hành vi SWS</th>
                  </tr>
                </thead>
                <tbody>
                  {CANNM_APIS.map((a) => (
                    <tr key={a.name}>
                      <td><code>{a.name}</code></td>
                      <td><span className="badge amber">{a.layer}</span></td>
                      <td><code>{a.serviceId}</code></td>
                      <td style={{ fontSize: '0.81rem' }}>
                        <div className="mono" style={{ fontSize: '0.75rem', marginBottom: 2 }}>{a.signature}</div>
                        <div>{a.behavior}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <ShieldAlert size={17} /> 4 Bẫy kinh điển khi làm Network Management trên xe thực tế
              </h2>
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              {CANNM_TRAPS.map((t) => (
                <div key={t.title} className={`callout ${t.severity === 'trap' ? 'crimson' : 'amber'}`} style={{ margin: 0 }}>
                  <strong style={{ fontSize: '0.86rem' }}>{t.title}</strong>
                  <div style={{ fontSize: '0.82rem', marginTop: 4 }}>{t.detail}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
