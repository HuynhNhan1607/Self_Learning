import React, { useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, ShieldAlert } from 'lucide-react';
import {
  DIAG_MODULES,
  DIAG_TRAPS,
  ERROR_CLASS_MATRIX,
  UDS_SERVICES,
} from '../data/comstack/diagstack';
import { useWorkbench } from '../context/WorkbenchContext';

type DiagTab = 'arch' | 'isotp' | 'errors';

interface DiagStackViewProps {
  activeTab?: DiagTab;
}

interface IsoTpFrame {
  kind: 'SF' | 'FF' | 'FC' | 'CF';
  dir: 'Tx/Tester → ECU' | 'Rx/Tester → ECU' | 'Tx/ECU → Tester';
  pci: string;
  hexBytes: string;
  apiMapping: string;
}

type TransferDirection = 'tester-to-ecu' | 'ecu-to-tester';

function detectUdsDirection(bytes: number[]): TransferDirection {
  if (bytes.length === 0) return 'tester-to-ecu';
  const sid = bytes[0];
  // ISO 14229-1 Response SID: 0x7F (NRC) or Positive Response (0x40..0x7E, 0xC0..0xFE except 0x7F)
  if (sid === 0x7f || (sid >= 0x40 && sid <= 0x7e) || sid >= 0xc3) {
    return 'ecu-to-tester';
  }
  return 'tester-to-ecu';
}

const UDS_PRESETS: Array<{ label: string; hex: string; dir: TransferDirection }> = [
  { label: '0x22 F1 90 (Read VIN - 3B)', hex: '22 F1 90', dir: 'tester-to-ecu' },
  { label: '0x62 F1 90 + VIN 17B (20B Resp)', hex: '62 F1 90 57 56 57 5A 5A 5A 31 4B 5A 38 41 31 32 33 34 35 36', dir: 'ecu-to-tester' },
  { label: '0x2E F1 90 + 10B Write (13B)', hex: '2E F1 90 41 42 43 44 45 46 47 48 49 4A', dir: 'tester-to-ecu' },
  { label: '0x19 02 09 (Read DTC by Mask)', hex: '19 02 09', dir: 'tester-to-ecu' },
  { label: '0x7F 31 78 (NRC ResponsePending)', hex: '7F 31 78', dir: 'ecu-to-tester' },
];

function parseHexBytes(input: string): number[] {
  return input
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map((tok) => Number.parseInt(tok, 16))
    .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 255);
}

function segmentIsoTp(
  bytes: number[],
  frameMax: 8 | 64,
  bs: number,
  stMin: number,
  direction: TransferDirection
): IsoTpFrame[] {
  if (bytes.length === 0) return [];
  const hex = (b: number) => b.toString(16).toUpperCase().padStart(2, '0');
  const isEcuTx = direction === 'ecu-to-tester';
  const dataDir = isEcuTx ? 'Tx/ECU → Tester' : 'Tx/Tester → ECU';
  const fcDir = isEcuTx ? 'Rx/Tester → ECU' : 'Tx/ECU → Tester';

  if (frameMax === 8 && bytes.length <= 7) {
    const pci = hex(bytes.length & 0x0f);
    return [
      {
        kind: 'SF',
        dir: dataDir,
        pci: `SF (DL=${bytes.length})`,
        hexBytes: [pci, ...bytes.map(hex)].join(' '),
        apiMapping: isEcuTx
          ? 'Dcm → PduR_DcmTransmit() → CanTp_Transmit() → PduR_CanTpCopyTxData() → CanIf_Transmit() → PduR_CanTpTxConfirmation()'
          : 'CanIf_RxIndication → CanTp → PduR_CanTpStartOfReception + CopyRxData + RxIndication',
      },
    ];
  }
  if (frameMax === 64 && bytes.length <= 62) {
    const pci = bytes.length <= 7 ? [hex(bytes.length)] : ['00', hex(bytes.length)];
    return [
      {
        kind: 'SF',
        dir: dataDir,
        pci: bytes.length <= 7 ? `SF Classic (${bytes.length}B)` : `SF CAN FD Escape 0x00 (${bytes.length}B)`,
        hexBytes: [...pci, ...bytes.map(hex)].join(' '),
        apiMapping: isEcuTx
          ? 'Single Frame CAN FD TX: Dcm → PduR_DcmTransmit() → CanTp_Transmit() → PduR_CanTpCopyTxData() → CanIf_Transmit()'
          : 'Single Frame CAN FD RX → PduR_CanTpStartOfReception + CopyRxData + RxIndication',
      },
    ];
  }

  const frames: IsoTpFrame[] = [];
  const ffDataCap = frameMax - 2;
  const totalLen = bytes.length;
  const ffPci0 = hex(0x10 | ((totalLen >> 8) & 0x0f));
  const ffPci1 = hex(totalLen & 0xff);
  const ffData = bytes.slice(0, ffDataCap);

  frames.push({
    kind: 'FF',
    dir: dataDir,
    pci: `FF (Total=${totalLen}B)`,
    hexBytes: [ffPci0, ffPci1, ...ffData.map(hex)].join(' '),
    apiMapping: isEcuTx
      ? `Dcm → PduR_DcmTransmit(TpSduLen=${totalLen}) → CanTp_Transmit() → PduR_CanTpCopyTxData(${ffData.length}B) → CanIf_Transmit(FF)`
      : `PduR_CanTpStartOfReception(TpSduLen=${totalLen}) + CopyRxData(${ffData.length}B)`,
  });

  frames.push({
    kind: 'FC',
    dir: fcDir,
    pci: `FC (CTS, BS=${bs}, STmin=${stMin}ms)`,
    hexBytes: `30 ${hex(bs)} ${hex(stMin)}`,
    apiMapping: isEcuTx
      ? 'Tester gửi Flow Control CTS → CanIf_RxIndication() → CanTp mở khóa phát tiếp CF'
      : 'CanTp của ECU tự phát Flow Control xuống CanIf_Transmit() sau khi Dcm cấp đủ buffer',
  });

  let offset = ffDataCap;
  let sn = 1;
  let blockCount = 0;
  const cfCap = frameMax - 1;

  while (offset < totalLen) {
    const chunk = bytes.slice(offset, offset + cfCap);
    const pci = hex(0x20 | (sn & 0x0f));
    const isLast = offset + chunk.length >= totalLen;
    frames.push({
      kind: 'CF',
      dir: dataDir,
      pci: `CF (SN=${sn & 0x0f})`,
      hexBytes: [pci, ...chunk.map(hex)].join(' '),
      apiMapping: isEcuTx
        ? `PduR_CanTpCopyTxData(${chunk.length}B) → CanIf_Transmit(CF)${isLast ? ' → PduR_CanTpTxConfirmation(E_OK)' : ''}`
        : `PduR_CanTpCopyRxData(${chunk.length}B)${isLast ? ' → PduR_CanTpRxIndication(E_OK)' : ''}`,
    });
    offset += chunk.length;
    sn = (sn + 1) & 0x0f;
    blockCount += 1;
    if (bs > 0 && blockCount >= bs && offset < totalLen) {
      frames.push({
        kind: 'FC',
        dir: fcDir,
        pci: `FC (CTS tiếp theo, BS=${bs})`,
        hexBytes: `30 ${hex(bs)} ${hex(stMin)}`,
        apiMapping: isEcuTx
          ? 'Tester gửi FC CTS tiếp theo → CanIf_RxIndication() → CanTp phát tiếp block CF'
          : 'CanTp của ECU phát tiếp FC sau khi nhận đủ 1 BlockSize',
      });
      blockCount = 0;
    }
  }

  return frames;
}

export const DiagStackView: React.FC<DiagStackViewProps> = ({ activeTab = 'arch' }) => {
  const { jumpToSpec } = useWorkbench();
  const tab = activeTab;
  const [selectedModId, setSelectedModId] = useState<string>('dcm');
  const [archTraceMode, setArchTraceMode] = useState<'uds' | 'dem-fim'>('uds');
  const [tpAddressing, setTpAddressing] = useState<'normal' | 'extended'>('normal');
  const [errPicked, setErrPicked] = useState<Record<string, number>>({});

  // ISO-TP Lab state
  const [hexInput, setHexInput] = useState<string>(UDS_PRESETS[1].hex);
  const [isoDirectionMode, setIsoDirectionMode] = useState<'auto' | TransferDirection>('auto');
  const [frameMax, setFrameMax] = useState<8 | 64>(8);
  const [blockSize, setBlockSize] = useState<number>(2);
  const [stMin, setStMin] = useState<number>(10);

  const selectedMod = DIAG_MODULES.find((m) => m.id === selectedModId) ?? DIAG_MODULES[0];
  const parsedBytes = useMemo(() => parseHexBytes(hexInput), [hexInput]);
  const effectiveDirection: TransferDirection = useMemo(
    () => (isoDirectionMode === 'auto' ? detectUdsDirection(parsedBytes) : isoDirectionMode),
    [isoDirectionMode, parsedBytes]
  );
  const isoFrames = useMemo(
    () => segmentIsoTp(parsedBytes, frameMax, blockSize, stMin, effectiveDirection),
    [parsedBytes, frameMax, blockSize, stMin, effectiveDirection]
  );

  const pageTitle =
    tab === 'isotp'
      ? 'CanTp (ISO-TP) Segmentation & Bảng UDS Services'
      : tab === 'errors'
        ? 'Ma trận Phân loại Lỗi (Det / Dem) & Bẫy DiagStack'
        : 'AUTOSAR Classic DiagStack (Dcm · CanTp · Dem · FiM · Det · Dlt)';

  return (
    <div>
      <div className="page-header">
        <h1>{pageTitle}</h1>
        <p>
          Kiến trúc đầy đủ của cụm Chẩn đoán &amp; Quản lý lỗi trên ECU: kết hợp tài liệu{' '}
          <code>AUTOSAR_CP_EXP_LayeredSoftwareArchitecture</code> (Doc ID 53 · R25-11),{' '}
          <code>AUTOSAR_CP_SWS_PDURouter</code> (Doc ID 35 · TP APIs) và giao thức chuẩn UDS / ISO-TP.
        </p>
      </div>

      {tab === 'arch' ? (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Bản đồ 3 nhánh của Diagnostic Stack (Click module)</h2>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              <button
                type="button"
                className={`btn ${archTraceMode === 'uds' ? 'primary' : ''}`}
                style={{ fontSize: '0.77rem' }}
                onClick={() => setArchTraceMode('uds')}
              >
                1. Luồng UDS Request Dispatch
              </button>
              <button
                type="button"
                className={`btn ${archTraceMode === 'dem-fim' ? 'primary' : ''}`}
                style={{ fontSize: '0.77rem' }}
                onClick={() => setArchTraceMode('dem-fim')}
              >
                2. Luồng Dem Monitor → FiM Permission
              </button>
            </div>

            {archTraceMode === 'uds' ? (
              <div className="callout" style={{ marginTop: 0 }}>
                <strong>Luồng UDS Request → Response (Phân tách Bus-Visible vs ECU-Internal)</strong>
                <div className="mono" style={{ fontSize: '0.76rem', marginTop: 4 }}>
                  [BUS VISIBLE] Tester Rx/Tx (CanDrv → CanIf ↔ CanTp SF/FF/FC/CF) ──► [ECU INTERNAL] PduR → Dcm (DSL/DSD/DSP) → Data Provider (SW-C / Dem)
                </div>
              </div>
            ) : (
              <div className="callout teal" style={{ marginTop: 0 }}>
                <strong>Luồng Monitor Report → Dem → FiM (100% ECU-Internal cho tới khi Tester hỏi 0x19!)</strong>
                <div className="mono" style={{ fontSize: '0.76rem', marginTop: 4 }}>
                  [ECU INTERNAL] SW-C Monitor → Rte_Call_SetEventStatus() → Dem Debounce/Status → FiM FID Inhibition ──► [CHỈ THẤY TRÊN BUS] Khi Tester gửi 0x19 02
                </div>
              </div>
            )}

            <div className="layer-stack">
              {(
                ['Communication (UDS/TP)', 'Error Memory & Inhibition', 'Tracing & Dev Errors'] as const
              ).map((plane) => {
                const items = DIAG_MODULES.filter((m) => m.plane === plane);
                return (
                  <div key={plane} className="layer-band">
                    <div className="layer-band-header">
                      <span>{plane}</span>
                      <span className="badge blue">{items.length} modules</span>
                    </div>
                    <div className="module-tiles">
                      {items.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          className={`module-tile ${selectedMod.id === m.id ? 'selected' : ''}`}
                          onClick={() => setSelectedModId(m.id)}
                        >
                          <strong>{m.shortName}</strong>
                          <span>{m.layer}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <span className="badge violet" style={{ marginBottom: 4 }}>
                  {selectedMod.plane}
                </span>
                <h2 className="card-title">{selectedMod.name}</h2>
              </div>
              <button
                type="button"
                className="btn"
                onClick={() => jumpToSpec(selectedMod.specRef.docId, selectedMod.specRef.page)}
              >
                <BookOpen size={14} /> {selectedMod.specRef.label}
              </button>
            </div>

            <p className="prose" style={{ marginTop: 0 }}>
              {selectedMod.summary}
            </p>

            <strong style={{ fontSize: '0.86rem', display: 'block', marginBottom: 6 }}>
              Cấu trúc khối nội bộ / Cơ chế chính:
            </strong>
            <ul style={{ margin: '0 0 12px', paddingLeft: 18 }}>
              {selectedMod.internalSubmodules.map((sub) => (
                <li key={sub} style={{ fontSize: '0.86rem', marginBottom: 4 }}>
                  {sub}
                </li>
              ))}
            </ul>

            <strong style={{ fontSize: '0.86rem', display: 'block', marginBottom: 6 }}>
              API / Callbacks tiêu biểu:
            </strong>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 12 }}>
              {selectedMod.keyApis.map((api) => (
                <code
                  key={api}
                  style={{
                    fontSize: '0.78rem',
                    padding: '5px 8px',
                    borderRadius: 6,
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                  }}
                >
                  {api}
                </code>
              ))}
            </div>

            <div className="callout teal" style={{ margin: 0 }}>
              <strong>Tương tác liên module</strong>
              <div style={{ fontSize: '0.85rem' }}>{selectedMod.interactions}</div>
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'isotp' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Lab A · ISO 15765-2 (CanTp) Segmentation & PduR TP Mapping</h2>
              <button type="button" className="btn" onClick={() => jumpToSpec('pdur', 99)}>
                <BookOpen size={14} /> Xem PduR TP Sequence p.99
              </button>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              {UDS_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="btn"
                  style={{ fontSize: '0.78rem', padding: '5px 10px' }}
                  onClick={() => {
                    setHexInput(p.hex);
                    setIsoDirectionMode('auto');
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid-3" style={{ gap: 10, marginBottom: 14 }}>
              <label style={{ fontSize: '0.82rem' }}>
                <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
                  UDS Payload Bytes (Hex, {parsedBytes.length} bytes)
                </span>
                <input
                  type="text"
                  className="input mono"
                  style={{ width: '100%' }}
                  value={hexInput}
                  onChange={(e) => setHexInput(e.target.value)}
                />
              </label>

              <label style={{ fontSize: '0.8rem' }}>
                <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
                  Chiều truyền ({effectiveDirection === 'ecu-to-tester' ? 'ECU → Tester' : 'Tester → ECU'})
                </span>
                <select
                  className="select"
                  style={{ width: '100%' }}
                  value={isoDirectionMode}
                  onChange={(e) => setIsoDirectionMode(e.target.value as 'auto' | TransferDirection)}
                >
                  <option value="auto">Auto theo SID (0x40..0x7F = ECU Resp)</option>
                  <option value="tester-to-ecu">Tester → ECU (UDS Request / RX ECU)</option>
                  <option value="ecu-to-tester">ECU → Tester (UDS Response / TX ECU)</option>
                </select>
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                <label style={{ fontSize: '0.8rem' }}>
                  <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Bus MTU</span>
                  <select
                    className="select"
                    style={{ width: '100%' }}
                    value={frameMax}
                    onChange={(e) => setFrameMax(Number(e.target.value) as 8 | 64)}
                  >
                    <option value={8}>CAN 8B</option>
                    <option value={64}>FD 64B</option>
                  </select>
                </label>
                <label style={{ fontSize: '0.8rem' }}>
                  <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>BS</span>
                  <input
                    type="number"
                    className="input mono"
                    min={0}
                    max={15}
                    value={blockSize}
                    onChange={(e) => setBlockSize(Number(e.target.value) || 0)}
                  />
                </label>
                <label style={{ fontSize: '0.8rem' }}>
                  <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>STmin (ms)</span>
                  <input
                    type="number"
                    className="input mono"
                    min={0}
                    max={127}
                    value={stMin}
                    onChange={(e) => setStMin(Number(e.target.value) || 0)}
                  />
                </label>
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Frame Type</th>
                    <th>Chiều</th>
                    <th>N-PDU Hex Bytes (trên dây)</th>
                    <th>Chuỗi gọi API CanTp ↔ PduR ↔ Dcm</th>
                  </tr>
                </thead>
                <tbody>
                  {isoFrames.map((fr, idx) => (
                    <tr key={idx}>
                      <td className="mono">{idx + 1} · +{(idx * (fr.kind === 'CF' ? stMin || 1 : 2)).toFixed(1)} ms</td>
                      <td>
                        <span
                          className={`badge ${
                            fr.kind === 'SF'
                              ? 'teal'
                              : fr.kind === 'FF'
                                ? 'blue'
                                : fr.kind === 'FC'
                                  ? 'amber'
                                  : 'violet'
                          }`}
                        >
                          {fr.pci}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '0.82rem' }}>{fr.dir}</td>
                      <td>
                        <code style={{ fontSize: '0.8rem' }}>
                          {tpAddressing === 'extended' ? `AA ${fr.hexBytes}` : fr.hexBytes}
                        </code>
                      </td>
                      <td style={{ fontSize: '0.82rem' }}>{fr.apiMapping}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 12 }}>
              <label style={{ fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                <strong>Addressing Format:</strong>
                <select
                  className="select"
                  value={tpAddressing}
                  onChange={(e) => setTpAddressing(e.target.value as 'normal' | 'extended')}
                >
                  <option value="normal">Normal Fixed (Byte 0 = PCI)</option>
                  <option value="extended">Extended (Byte 0 = TargetAddr 0xAA, Byte 1 = PCI)</option>
                </select>
              </label>
              <span className="badge teal">
                BS={blockSize} {blockSize === 0 ? '(Bắn liên tục không FC thêm)' : `(Chờ FC mỗi ${blockSize} CF — Owner N_Bs = Bên phát đang đợi FC)`}
              </span>
              <span className="badge amber">
                Reassembled Service SDU ({parsedBytes.length}B): {parsedBytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')}
              </span>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Bảng tra cứu UDS Services cốt lõi (ISO 14229 · Dcm)</h2>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>SID</th>
                    <th>Tên dịch vụ & Sub-functions</th>
                    <th>Khối Dcm</th>
                    <th>NRC hay gặp</th>
                    <th>Ghi chú kỹ thuật</th>
                  </tr>
                </thead>
                <tbody>
                  {UDS_SERVICES.map((u) => (
                    <tr key={u.sid}>
                      <td>
                        <code style={{ fontWeight: 700 }}>{u.sid}</code>
                      </td>
                      <td>
                        <strong>{u.name}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{u.subfunctions}</div>
                      </td>
                      <td>
                        <span className="badge blue">{u.dcmBlock}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {u.commonNrcs.map((n) => (
                            <code
                              key={n}
                              style={{
                                fontSize: '0.73rem',
                                background: 'var(--crimson-soft)',
                                color: 'var(--crimson)',
                                padding: '1px 5px',
                                borderRadius: 4,
                              }}
                            >
                              {n}
                            </code>
                          ))}
                        </div>
                      </td>
                      <td style={{ fontSize: '0.83rem' }}>{u.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'errors' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* §2 Evidence-Selection Exercise: Det vs Dem vs Dlt side-by-side */}
          <div className="card" style={{ borderLeft: '4px solid var(--blue)' }}>
            <div className="card-header">
              <h2 className="card-title">Bài tập Chọn Nguồn Bằng chứng (Det Dev Error · Dem Production Event · Dlt App Log)</h2>
            </div>
            <div className="grid-3" style={{ gap: 10 }}>
              {[
                {
                  id: 'case-det',
                  title: 'Tình huống 1: Truyền con trỏ NULL vào Com_SendSignal()',
                  opts: ['Dem Event Memory (0x19 02)', 'Det_ReportError() (Switch: DevErrorDetect=ON)', 'Dlt Log Channel'],
                  right: 1,
                  dep: 'Cần bật DetDevErrorDetect=TRUE lúc build và gắn Det Hook/Dlt Forwarder.',
                },
                {
                  id: 'case-dem',
                  title: 'Tình huống 2: Cảm biến ECT hở mạch ngoài thực tế (Production Fault)',
                  opts: ['Det_ReportError()', 'Dem_SetEventStatus() + NvM Block (UDS 0x19)', 'CanDrv E_NOT_OK'],
                  right: 1,
                  dep: 'Cần DemOperationCycle active, DemDTCRef ≠ empty, và NvM_WriteAll tại shutdown.',
                },
                {
                  id: 'case-dlt',
                  title: 'Tình huống 3: SW-C muốn ghi chuổi telemetry debug dạng text/trace',
                  opts: ['Dlt_SendLogMessage() (Switch: DltGeneral=ON)', 'Dem_ClearDTC()', 'FiM_GetFunctionPermission()'],
                  right: 0,
                  dep: 'Cần bật Dlt channel routing qua PduR/SoAd hoặc CAN/Ethernet tới DLT Viewer.',
                },
              ].map((c) => {
                const p = errPicked[c.id];
                return (
                  <div key={c.id} style={{ padding: 10, borderRadius: 8, background: 'var(--surface-alt)', border: '1px solid var(--border)', fontSize: '0.8rem' }}>
                    <strong style={{ display: 'block', marginBottom: 6 }}>{c.title}</strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {c.opts.map((o, i) => (
                        <button
                          key={o}
                          type="button"
                          className="btn"
                          style={{
                            textAlign: 'left',
                            fontSize: '0.75rem',
                            borderColor: p === undefined ? undefined : i === c.right ? '#16a34a' : p === i ? '#dc2626' : undefined,
                            background: p === undefined ? '#fff' : i === c.right ? '#f0fdf4' : p === i ? '#fef2f2' : '#fff',
                          }}
                          onClick={() => setErrPicked((prev) => ({ ...prev, [c.id]: i }))}
                        >
                          {o}
                        </button>
                      ))}
                    </div>
                    {p !== undefined ? (
                      <div style={{ marginTop: 6, color: 'var(--teal)', fontSize: '0.75rem' }}>
                        ✓ Phụ thuộc quan sát: {c.dep}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                Ma trận 4 lớp Error Handling chuẩn AUTOSAR (Doc ID 53 · R25-11 p.165)
              </h2>
              <button type="button" className="btn" onClick={() => jumpToSpec('layered-arch', 154)}>
                <BookOpen size={14} /> Mở nguyên văn trang 165
              </button>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Loại lỗi</th>
                    <th>Mục đích chính</th>
                    <th>Vòng đời & Công tắc</th>
                    <th>Luồng chương trình</th>
                    <th>Báo về đâu / API</th>
                  </tr>
                </thead>
                <tbody>
                  {ERROR_CLASS_MATRIX.map((row) => (
                    <tr key={row.errorType}>
                      <td>
                        <strong>{row.errorType}</strong>
                      </td>
                      <td style={{ fontSize: '0.84rem' }}>{row.purpose}</td>
                      <td style={{ fontSize: '0.82rem' }}>
                        <div>{row.lifecycle}</div>
                        <code>{row.configSwitch}</code>
                      </td>
                      <td>
                        <span className={`badge ${row.programFlow.includes('Dừng') ? 'crimson' : 'teal'}`}>
                          {row.programFlow}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.82rem' }}>
                        <div>{row.reportedTo}</div>
                        <code>{row.apiOrMacro}</code>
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
                <ShieldAlert size={18} /> 5 Bẫy kinh điển của kỹ sư DiagStack
              </h2>
            </div>
            <div className="grid-2">
              {DIAG_TRAPS.map((t) => (
                <div
                  key={t.title}
                  className={`callout ${
                    t.severity === 'trap' ? 'crimson' : t.severity === 'warn' ? 'amber' : ''
                  }`}
                  style={{ margin: 0 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                    <strong style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <AlertTriangle size={15} /> {t.title}
                    </strong>
                    <span className="badge">{t.area}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.86rem' }}>{t.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
