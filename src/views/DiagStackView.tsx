import React, { useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, ShieldAlert } from 'lucide-react';
import {
  DIAG_MODULES,
  DIAG_TRAPS,
  DTC_STATUS_BITS,
  ERROR_CLASS_MATRIX,
  UDS_SERVICES,
} from '../data/comstack/diagstack';
import { useWorkbench } from '../context/WorkbenchContext';

type DiagTab = 'arch' | 'isotp' | 'dem' | 'errors';

interface DiagStackViewProps {
  activeTab?: DiagTab;
}

interface IsoTpFrame {
  kind: 'SF' | 'FF' | 'FC' | 'CF';
  dir: 'Tx/Tester' | 'Rx/ECU';
  pci: string;
  hexBytes: string;
  apiMapping: string;
}

const UDS_PRESETS = [
  { label: '0x22 F1 90 (Read VIN - 3B)', hex: '22 F1 90' },
  { label: '0x62 F1 90 + VIN 17B (20B Resp)', hex: '62 F1 90 57 56 57 5A 5A 5A 31 4B 5A 38 41 31 32 33 34 35 36' },
  { label: '0x2E F1 90 + 10B Write (13B)', hex: '2E F1 90 41 42 43 44 45 46 47 48 49 4A' },
  { label: '0x19 02 09 (Read DTC by Mask)', hex: '19 02 09' },
  { label: '0x7F 31 78 (NRC ResponsePending)', hex: '7F 31 78' },
];

function parseHexBytes(input: string): number[] {
  return input
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map((tok) => Number.parseInt(tok, 16))
    .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 255);
}

function segmentIsoTp(bytes: number[], frameMax: 8 | 64, bs: number, stMin: number): IsoTpFrame[] {
  if (bytes.length === 0) return [];
  const hex = (b: number) => b.toString(16).toUpperCase().padStart(2, '0');

  if (frameMax === 8 && bytes.length <= 7) {
    const pci = hex(bytes.length & 0x0f);
    return [
      {
        kind: 'SF',
        dir: 'Tx/Tester',
        pci: `SF (DL=${bytes.length})`,
        hexBytes: [pci, ...bytes.map(hex)].join(' '),
        apiMapping: 'CanIf_RxIndication → CanTp → PduR_CanTpStartOfReception + CopyRxData + RxIndication',
      },
    ];
  }
  if (frameMax === 64 && bytes.length <= 62) {
    const pci = bytes.length <= 7 ? [hex(bytes.length)] : ['00', hex(bytes.length)];
    return [
      {
        kind: 'SF',
        dir: 'Tx/Tester',
        pci: bytes.length <= 7 ? `SF Classic (${bytes.length}B)` : `SF CAN FD Escape 0x00 (${bytes.length}B)`,
        hexBytes: [...pci, ...bytes.map(hex)].join(' '),
        apiMapping: 'Single Frame CAN FD → PduR_CanTpStartOfReception + CopyRxData + RxIndication',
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
    dir: 'Tx/Tester',
    pci: `FF (Total=${totalLen}B)`,
    hexBytes: [ffPci0, ffPci1, ...ffData.map(hex)].join(' '),
    apiMapping: `PduR_CanTpStartOfReception(TpSduLen=${totalLen}) + CopyRxData(${ffData.length}B)`,
  });

  frames.push({
    kind: 'FC',
    dir: 'Rx/ECU',
    pci: `FC (CTS, BS=${bs}, STmin=${stMin}ms)`,
    hexBytes: `30 ${hex(bs)} ${hex(stMin)}`,
    apiMapping: 'CanTp tự phát Flow Control xuống CanIf_Transmit() sau khi Dcm cấp đủ buffer',
  });

  let offset = ffDataCap;
  let sn = 1;
  let blockCount = 0;
  const cfCap = frameMax - 1;

  while (offset < totalLen) {
    const chunk = bytes.slice(offset, offset + cfCap);
    const pci = hex(0x20 | (sn & 0x0f));
    frames.push({
      kind: 'CF',
      dir: 'Tx/Tester',
      pci: `CF (SN=${sn & 0x0f})`,
      hexBytes: [pci, ...chunk.map(hex)].join(' '),
      apiMapping: `PduR_CanTpCopyRxData(${chunk.length}B)${
        offset + chunk.length >= totalLen ? ' → PduR_CanTpRxIndication(E_OK)' : ''
      }`,
    });
    offset += chunk.length;
    sn = (sn + 1) & 0x0f;
    blockCount += 1;
    if (bs > 0 && blockCount >= bs && offset < totalLen) {
      frames.push({
        kind: 'FC',
        dir: 'Rx/ECU',
        pci: `FC (CTS tiếp theo, BS=${bs})`,
        hexBytes: `30 ${hex(bs)} ${hex(stMin)}`,
        apiMapping: 'CanTp phát tiếp FC sau khi nhận đủ 1 BlockSize',
      });
      blockCount = 0;
    }
  }

  return frames;
}

export const DiagStackView: React.FC<DiagStackViewProps> = ({ activeTab }) => {
  const { jumpToSpec, setStackTab } = useWorkbench();
  const [internalTab, setInternalTab] = useState<DiagTab>('arch');
  const tab = activeTab ?? internalTab;
  const setTab = (next: DiagTab) => {
    setInternalTab(next);
    if (activeTab) setStackTab(next);
  };
  const [selectedModId, setSelectedModId] = useState<string>('dcm');

  // ISO-TP Lab state
  const [hexInput, setHexInput] = useState<string>(UDS_PRESETS[1].hex);
  const [frameMax, setFrameMax] = useState<8 | 64>(8);
  const [blockSize, setBlockSize] = useState<number>(2);
  const [stMin, setStMin] = useState<number>(10);

  // Dem DTC Status Byte state (default 0x09 = testFailed + confirmedDTC)
  const [dtcMask, setDtcMask] = useState<number>(0x09);
  const [testerMask, setTesterMask] = useState<number>(0x09);

  const selectedMod = DIAG_MODULES.find((m) => m.id === selectedModId) ?? DIAG_MODULES[0];
  const parsedBytes = useMemo(() => parseHexBytes(hexInput), [hexInput]);
  const isoFrames = useMemo(
    () => segmentIsoTp(parsedBytes, frameMax, blockSize, stMin),
    [parsedBytes, frameMax, blockSize, stMin]
  );

  const toggleBit = (bit: number) => {
    setDtcMask((prev) => prev ^ (1 << bit));
  };

  return (
    <div>
      <div className="page-header">
        <h1>AUTOSAR Classic DiagStack (Dcm · CanTp · Dem · FiM · Det · Dlt)</h1>
        <p>
          Kiến trúc đầy đủ của cụm Chẩn đoán & Quản lý lỗi trên ECU: kết hợp tài liệu{' '}
          <code>AUTOSAR_CP_EXP_LayeredSoftwareArchitecture</code> (Doc ID 53 · R25-11),{' '}
          <code>AUTOSAR_CP_SWS_PDURouter</code> (Doc ID 35 · TP APIs) và giao thức chuẩn UDS / ISO-TP.
        </p>
      </div>

      <div className="tab-bar">
        <button type="button" className={`tab-btn ${tab === 'arch' ? 'active' : ''}`} onClick={() => setTab('arch')}>
          1. Kiến trúc & 6 Modules DiagStack
        </button>
        <button type="button" className={`tab-btn ${tab === 'isotp' ? 'active' : ''}`} onClick={() => setTab('isotp')}>
          2. Lab ISO-TP (CanTp) & UDS Services
        </button>
        <button type="button" className={`tab-btn ${tab === 'dem' ? 'active' : ''}`} onClick={() => setTab('dem')}>
          3. Lab Dem DTC Status Byte & FiM
        </button>
        <button type="button" className={`tab-btn ${tab === 'errors' ? 'active' : ''}`} onClick={() => setTab('errors')}>
          4. Ma trận Phân loại Lỗi & Bẫy Thực chiến
        </button>
      </div>

      {tab === 'arch' ? (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Bản đồ 3 nhánh của Diagnostic Stack (Click module)</h2>
            </div>

            <div className="callout" style={{ marginTop: 0 }}>
              <strong>Luồng chẩn đoán UDS end-to-end (Physical / Functional)</strong>
              <div className="mono" style={{ fontSize: '0.78rem', marginTop: 4 }}>
                Tester ↔ CanDrv ↔ CanIf ↔ CanTp (ISO 15765-2) ↔ PduR (TP APIs) ↔ Dcm (DSL/DSD/DSP) ↔ SW-C / Dem
              </div>
            </div>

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
                  onClick={() => setHexInput(p.hex)}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid-3" style={{ gap: 10, marginBottom: 14 }}>
              <label style={{ gridColumn: 'span 2', fontSize: '0.82rem' }}>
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
                      <td className="mono">{idx + 1}</td>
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
                        <code style={{ fontSize: '0.8rem' }}>{fr.hexBytes}</code>
                      </td>
                      <td style={{ fontSize: '0.82rem' }}>{fr.apiMapping}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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

      {tab === 'dem' ? (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Lab B · Dem DTC Status Byte (ISO 14229 8-bit)</h2>
              <button type="button" className="btn" onClick={() => jumpToSpec('layered-arch', 157)}>
                <BookOpen size={14} /> Xem Dem p.168
              </button>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setDtcMask((m) => (m | 0x0f | 0x20) & ~0x50)}
              >
                Dem_SetEventStatus(FAILED)
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setDtcMask((m) => m & ~0x01 & ~0x40 & ~0x10)}
              >
                Dem_SetEventStatus(PASSED)
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setDtcMask((m) => (m & ~0x02) | 0x40)}
              >
                New Operation Cycle
              </button>
              <button type="button" className="btn primary" onClick={() => setDtcMask(0x50)}>
                UDS 0x14 ClearDTC
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {DTC_STATUS_BITS.map((b) => {
                const on = ((dtcMask >> b.bit) & 1) === 1;
                return (
                  <button
                    key={b.bit}
                    type="button"
                    onClick={() => toggleBit(b.bit)}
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

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Giá trị tổng hợp & Đánh giá Dcm 0x19 02 / FiM</h2>
              </div>
              <pre className="code-block" style={{ marginBottom: 14 }}>
                {`DTCStatusByte = 0x${dtcMask.toString(16).toUpperCase().padStart(2, '0')} (0b${dtcMask.toString(2).padStart(8, '0')})\n` +
                  `testFailed (bit0) = ${(dtcMask & 1) !== 0}\n` +
                  `pendingDTC (bit2) = ${(dtcMask & 4) !== 0}\n` +
                  `confirmedDTC (bit3) = ${(dtcMask & 8) !== 0}\n` +
                  `MIL Requested (bit7) = ${(dtcMask & 128) !== 0}`}
              </pre>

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

              <div className={`callout ${(dtcMask & testerMask) !== 0 ? 'teal' : 'amber'}`} style={{ marginBottom: 12 }}>
                <strong>
                  {(dtcMask & testerMask) !== 0
                    ? 'KHỚP: Dcm 0x19 02 sẽ trả về DTC này cho Tester!'
                    : 'KHÔNG KHỚP: Dcm 0x19 02 sẽ bỏ qua DTC này.'}
                </strong>
                <div style={{ fontSize: '0.83rem' }}>
                  Phép kiểm tra bit: <code>(0x{dtcMask.toString(16).toUpperCase().padStart(2, '0')} &amp; 0x{testerMask.toString(16).toUpperCase().padStart(2, '0')}) != 0</code>
                </div>
              </div>

              <div className={`callout ${(dtcMask & 0x01) !== 0 ? 'crimson' : 'teal'}`} style={{ margin: 0 }}>
                <strong>
                  FiM (Function Inhibition Manager):{' '}
                  {(dtcMask & 0x01) !== 0 ? 'KHÓA FID (Permission = FALSE)' : 'CHO PHÉP FID (Permission = TRUE)'}
                </strong>
                <div style={{ fontSize: '0.83rem' }}>
                  Ví dụ với cấu hình Inhibition Mask <code>FIM_LAST_FAILED</code> (kiểm tra bit 0 <code>testFailed</code>):
                  SW-C gọi <code>FiM_GetFunctionPermission(FID, &amp;perm)</code> sẽ nhận kết quả tương ứng để kích hoạt chế độ Limp-Home.
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'errors' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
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
