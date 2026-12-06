import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Search, ShieldCheck, XCircle } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { COVERAGE_BADGES, EPISTEMIC_LABELS } from '../../data/evidence/types';

interface FixtureArtifact {
  id: 'sys' | 'ecuc' | 'hdr' | 'code';
  filename: string;
  role: string;
  content: string;
}

const RADAR_ARTIFACTS: FixtureArtifact[] = [
  {
    id: 'sys',
    filename: 'SystemExtract_Radar.arxml',
    role: 'System Description · SW-C Ports & Signal-to-Frame Mapping',
    content: `<SENDER-RECEIVER-INTERFACE>
  <SHORT-NAME>If_VehicleSpeed</SHORT-NAME>
  <DATA-ELEMENTS><VARIABLE-DATA-PROTOTYPE><SHORT-NAME>speed</SHORT-NAME> <!-- km/h --></VARIABLE-DATA-PROTOTYPE></DATA-ELEMENTS>
</SENDER-RECEIVER-INTERFACE>

<SYSTEM-SIGNAL><SHORT-NAME>RadarSpeed_SysSig</SHORT-NAME></SYSTEM-SIGNAL>
<I-SIGNAL>
  <SHORT-NAME>ISignal_RadarSpeed</SHORT-NAME>
  <DATA-TYPE-POLICY>NETWORK-REPRESENTATION-FROM-COM-SPEC</DATA-TYPE-POLICY>
  <LENGTH>16</LENGTH>
  <SYSTEM-SIGNAL-REF>/System/RadarSpeed_SysSig</SYSTEM-SIGNAL-REF>
  <!-- Linear CompuMethod: factor = 0.01 km/h/LSB, offset = 0 -->
</I-SIGNAL>
<I-SIGNAL-I-PDU>
  <SHORT-NAME>ISignalIPdu_RadarStat_0x321</SHORT-NAME>
  <I-SIGNAL-TO-PDU-MAPPINGS>
    <I-SIGNAL-TO-I-PDU-MAPPING>
      <I-SIGNAL-REF>/Signal/ISignal_RadarSpeed</I-SIGNAL-REF>
      <START-POSITION>0</START-POSITION> <!-- Little-Endian bit 0..15 -->
      <PACKING-BYTE-ORDER>MOST-SIGNIFICANT-BYTE-LAST</PACKING-BYTE-ORDER>
    </I-SIGNAL-TO-I-PDU-MAPPING>
  </I-SIGNAL-TO-PDU-MAPPINGS>
</I-SIGNAL-I-PDU>
<CAN-FRAME-TRIGGERING>
  <SHORT-NAME>FT_RadarStat_Ch0</SHORT-NAME>
  <IDENTIFIER>801</IDENTIFIER> <!-- 0x321 Std CAN, Channel CAN_HS_Ch0, Period = 20 ms -->
  <FRAME-REF>/Frame/Frame_RadarStat</FRAME-REF>
</CAN-FRAME-TRIGGERING>`,
  },
  {
    id: 'ecuc',
    filename: 'EcuConfig_Tx_Rx.arxml',
    role: 'Per-ECU ECUC Values · Module-Local Handle Namespaces',
    content: `/* TX ECU (RadarECU): Separate local numeric handles! */
ComSignal {
  ComHandleId = 7;                        /* ComSignalId = 7 (COM namespace) */
  ComBitPosition = 0; ComBitSize = 16;
  ComSignalEndianness = LITTLE_ENDIAN;
  ComSystemTemplateSystemSignalRef = /Signal/ISignal_RadarSpeed;
}
PduRRoutingPath {
  PduRSourcePduHandleId = 3;              /* PduR TxPduId = 3 (PduR namespace) */
  PduRDestPduHandleId   = 12;             /* Points to CanIf TxPduId = 12 */
}
CanIfTxPduCfg {
  CanIfTxPduId = 12;                      /* CanIf namespace */
  CanIfTxPduCanId = 0x321;
  CanIfTxPduBufferRef = CanIfBuffer_Hth2; /* CanDrv Hardware Transmit Handle HTH = 2 */
}

/* RX ECU (AccECU): Same physical CAN ID 0x321, completely independent local handles! */
CanIfRxPduCfg {
  CanIfRxPduId = 5;                       /* Local CanIf Rx handle on AccECU */
  CanIfRxPduCanId = 0x321;
  CanIfRxPduHrhIdRef = HRH_1;
}
ComSignal (AccECU) {
  ComHandleId = 4;                        /* Local ComSignalId = 4 on AccECU */
  ComSignalInitValue = 0;
  /* Mapped via RTE to AccCtrl/RPort_VehicleSpeed.speed */
}`,
  },
  {
    id: 'hdr',
    filename: 'Rte_RadarApp.h & Com_Cfg.h',
    role: 'Generated Contract Header & Config Macros',
    content: `/* Generated in RadarECU (Sender) */
#define ComConf_ComSignal_RadarSpeed_Tx      ((Com_SignalIdType)7u)
#define CanIfConf_CanIfTxPduCfg_RadarStat    ((PduIdType)12u)
Std_ReturnType Rte_Write_PPort_Radar_speed(float32 data); /* quantizes data / 0.01 -> uint16 */

/* Generated in AccECU (Receiver) */
#define ComConf_ComSignal_RadarSpeed_Rx      ((Com_SignalIdType)4u)
Std_ReturnType Rte_Read_RPort_VehicleSpeed_speed(float32 *data);`,
  },
  {
    id: 'code',
    filename: 'RadarApp.c & AccCtrl.c',
    role: 'Handwritten Application Runnables (VFB Port Calls)',
    content: `/* RadarECU: Runnable_Radar10ms() */
void Runnable_Radar10ms(void) {
  float32 measuredSpeedKmh = 46.60f;      /* Raw = 4660 = 0x1234 -> LE bytes: 34 12 */
  (void)Rte_Write_PPort_Radar_speed(measuredSpeedKmh);
}

/* AccECU: Runnable_AccControl20ms() */
void Runnable_AccControl20ms(void) {
  float32 egoTargetSpeedKmh = 0.0f;
  if (Rte_Read_RPort_VehicleSpeed_speed(&egoTargetSpeedKmh) == RTE_E_OK) {
    /* Decodes LE uint16 * 0.01f km/h from RPort_VehicleSpeed.speed */
    Acc_UpdateTargetSpeed(egoTargetSpeedKmh);
  }
}`,
  },
];

const HANDLE_CHAIN_ROWS = [
  { stage: '1. Sender SW-C Port', namespace: 'VFB / RTE', localHandle: 'PPort_Radar.speed', target: 'RadarSpeed_SysSig (float32 46.60)', owner: 'SW-C RadarApp' },
  { stage: '2. AUTOSAR COM (Tx)', namespace: 'Com_SignalIdType', localHandle: 'ComSignalId = 7', target: 'ISignalIPdu_RadarStat_0x321 [0..15] LE', owner: 'Com_Cfg.c' },
  { stage: '3. PDU Router (Tx)', namespace: 'PduIdType (PduR)', localHandle: 'TxPduId = 3', target: 'PduRDest → CanIfTxPduId = 12', owner: 'PduR_PBcfg.c' },
  { stage: '4. CanIf → CanDrv (Tx)', namespace: 'CanIf / MCAL', localHandle: 'CanIfTx = 12 / HTH = 2', target: 'CAN ID 0x321 (8B) on CAN_HS_Ch0', owner: 'CanIf / Can_PBcfg' },
  { stage: '5. Receiver AccECU (Rx)', namespace: 'CanIf / COM Rx', localHandle: 'RxPdu=5 → ComSig=4', target: 'AccCtrl/RPort_VehicleSpeed.speed', owner: 'AccECU RTE' },
];

export const RadarSignalTraceLab: React.FC = () => {
  const { state, markLabCompleted, jumpToSpec } = useWorkbench();
  const [activeFile, setActiveFile] = useState<FixtureArtifact['id']>('sys');
  const [searchTerm, setSearchTerm] = useState('');
  const [captureIdx, setCaptureIdx] = useState<0 | 1>(0);
  const [customHex, setCustomHex] = useState('34 12 00 00 00 00 00 00');

  // Challenge inputs (Capture 2: 35 12 00 00 00 00 00 00)
  const [ansSpeed, setAnsSpeed] = useState('');
  const [ansPort, setAnsPort] = useState('');
  const [ansArxmlRef, setAnsArxmlRef] = useState('');
  const [ansGenSymbol, setAnsGenSymbol] = useState('');
  const [gradeResult, setGradeResult] = useState<{
    status: 'full' | 'partial' | 'wrong';
    message: string;
  } | null>(null);

  const labDone = Boolean(state.completedLabIds['lab-a-radar-signal']);

  const parsedBytes = useMemo(() => {
    const arr = customHex
      .trim()
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map((t) => Number.parseInt(t, 16))
      .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 255)
      .slice(0, 8);
    while (arr.length < 8) arr.push(0);
    return arr;
  }, [customHex]);

  const decodedRaw = parsedBytes[0] | (parsedBytes[1] << 8);
  const decodedPhys = (decodedRaw * 0.01).toFixed(2);

  const searchMatches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits: { file: string; lineNo: number; line: string }[] = [];
    for (const art of RADAR_ARTIFACTS) {
      art.content.split('\n').forEach((line, idx) => {
        if (line.toLowerCase().includes(q)) {
          hits.push({ file: art.filename, lineNo: idx + 1, line: line.trim() });
        }
      });
    }
    return hits;
  }, [searchTerm]);

  const currentArtifact = RADAR_ARTIFACTS.find((a) => a.id === activeFile) ?? RADAR_ARTIFACTS[0];

  const handleGrade = () => {
    const numVal = Number.parseFloat(ansSpeed.replace(',', '.'));
    const speedOk = Math.abs(numVal - 46.61) < 0.005;
    const portOk =
      ansPort.toLowerCase().includes('rport_vehiclespeed') ||
      ansPort.toLowerCase().includes('accctrl');
    const arxmlOk =
      ansArxmlRef.toLowerCase().includes('isignalipdu_radarstat_0x321') ||
      ansArxmlRef.toLowerCase().includes('isignal_radarspeed') ||
      ansArxmlRef.toLowerCase().includes('ft_radarstat_ch0');
    const symOk = ansGenSymbol.includes('ComConf_ComSignal_RadarSpeed') || ansGenSymbol.includes('Rte_Read_RPort_VehicleSpeed');

    if (speedOk && portOk && arxmlOk && symOk) {
      markLabCompleted('lab-a-radar-signal');
      setGradeResult({
        status: 'full',
        message:
          'FULL CREDIT: Capture 2 (`35 12 ...` LE) = 0x1235 = 4661 * 0.01 = 46.61 km/h, ánh xạ qua ISignalIPdu_RadarStat_0x321 & ComConf_ComSignal_RadarSpeed_Tx/Rx tới AccCtrl/RPort_VehicleSpeed.speed.',
      });
    } else if (speedOk) {
      setGradeResult({
        status: 'partial',
        message:
          'PARTIAL CREDIT: Giá trị 46.61 km/h đúng! Tuy nhiên bạn còn thiếu ít nhất 1 liên kết nguồn (Port `RPort_VehicleSpeed.speed`, ARXML ref `ISignalIPdu_RadarStat_0x321` / `ISignal_RadarSpeed`, hoặc macro `ComConf_ComSignal_RadarSpeed_*`). Hãy tìm bằng ô Search bên trên.',
      });
    } else {
      setGradeResult({
        status: 'wrong',
        message:
          'Chưa khớp Capture 2 (`35 12 00 00 00 00 00 00`): chú ý Byte0=0x35 là LSB, Byte1=0x12 là MSB (Little-Endian) → raw = 0x1235 = 4661, nhân factor 0.01.',
      });
    }
  };

  return (
    <div className="card" style={{ borderLeft: '4px solid var(--blue)' }}>
      <div className="card-header">
        <div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
            <span className={`badge ${COVERAGE_BADGES['checked-exercise'].badge}`}>
              Lab A · {COVERAGE_BADGES['checked-exercise'].label}
            </span>
            <span className={`badge ${EPISTEMIC_LABELS['example-configuration'].badge}`}>
              {EPISTEMIC_LABELS['example-configuration'].short}: CAN 0x321 · 20 ms
            </span>
            <span className={`badge ${EPISTEMIC_LABELS['measurement'].badge}`}>
              {EPISTEMIC_LABELS['measurement'].short}: 2 Captures
            </span>
            {labDone ? (
              <span className="badge teal">
                <CheckCircle2 size={13} /> Đã hoàn thành Lab A
              </span>
            ) : null}
          </div>
          <h2 className="card-title">
            Lab A (§5A) · Truy vết Tín hiệu Radar Speed: SW-C ↔ ARXML ↔ Handles ↔ CAN Frame 0x321
          </h2>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={() => jumpToSpec('com', 38)}>
            <BookOpen size={14} /> COM R24-11 p.38
          </button>
          <button type="button" className="btn" onClick={() => jumpToSpec('pdur', 45)}>
            <BookOpen size={14} /> PduR p.45
          </button>
        </div>
      </div>

      {/* Design-time vs Runtime Handle Table */}
      <div style={{ marginBottom: 14 }}>
        <strong style={{ fontSize: '0.85rem', display: 'block', marginBottom: 6 }}>
          Bảng tách biệt Namespace: ID Vật lý trên Bus vs Module-Local Handles
        </strong>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Chặng</th>
                <th>Namespace</th>
                <th>Handle / Port Cục bộ</th>
                <th>Tham chiếu ARXML / Frame</th>
                <th>Owner Sinh Code</th>
              </tr>
            </thead>
            <tbody>
              {HANDLE_CHAIN_ROWS.map((r) => (
                <tr key={r.stage}>
                  <td><strong>{r.stage}</strong></td>
                  <td><span className="badge">{r.namespace}</span></td>
                  <td><code>{r.localHandle}</code></td>
                  <td style={{ fontSize: '0.82rem' }}>{r.target}</td>
                  <td className="mono" style={{ fontSize: '0.78rem' }}>{r.owner}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Offline Multi-file Artifact Search & Inspector */}
      <div className="grid-2" style={{ gap: 14, marginBottom: 16, alignItems: 'start' }}>
        <div>
          <div style={{ position: 'relative', marginBottom: 8 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--ink-subtle)' }} />
            <input
              type="search"
              className="input mono"
              style={{ width: '100%', paddingLeft: 30 }}
              placeholder="Tìm tên bất kỳ trong 4 file (vd: RPort_VehicleSpeed, ComConf_, ISignal_RadarSpeed)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {searchMatches.length > 0 ? (
            <div className="callout" style={{ marginBottom: 10, maxHeight: 160, overflow: 'auto' }}>
              <strong>Kết quả tìm kiếm ({searchMatches.length} dòng):</strong>
              {searchMatches.map((m, i) => (
                <div key={i} className="mono" style={{ fontSize: '0.75rem', marginTop: 4 }}>
                  <span className="badge blue">{m.file}:{m.lineNo}</span> {m.line}
                </div>
              ))}
            </div>
          ) : null}

          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
            {RADAR_ARTIFACTS.map((art) => (
              <button
                key={art.id}
                type="button"
                className={`tab-btn ${activeFile === art.id ? 'active' : ''}`}
                style={{ fontSize: '0.75rem', padding: '4px 9px' }}
                onClick={() => setActiveFile(art.id)}
              >
                {art.filename}
              </button>
            ))}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginBottom: 4 }}>
            {currentArtifact.role}
          </div>
          <pre className="code-block" style={{ margin: 0, maxHeight: 270, overflow: 'auto', fontSize: '0.74rem' }}>
            {currentArtifact.content}
          </pre>
        </div>

        {/* Live Bus Frame Decoder + Grading Exercise */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
              <button
                type="button"
                className={`btn ${captureIdx === 0 ? 'primary' : ''}`}
                style={{ fontSize: '0.77rem' }}
                onClick={() => {
                  setCaptureIdx(0);
                  setCustomHex('34 12 00 00 00 00 00 00');
                }}
              >
                Capture 1 (Worked: 34 12 ...)
              </button>
              <button
                type="button"
                className={`btn ${captureIdx === 1 ? 'primary' : ''}`}
                style={{ fontSize: '0.77rem' }}
                onClick={() => {
                  setCaptureIdx(1);
                  setCustomHex('35 12 00 00 00 00 00 00');
                }}
              >
                Capture 2 (Unseen Quiz: 35 12 ...)
              </button>
            </div>
            <label style={{ fontSize: '0.8rem', display: 'block', marginBottom: 8 }}>
              <strong>CAN Frame 0x321 Payload (8B Hex):</strong>
              <input
                type="text"
                className="input mono"
                style={{ width: '100%', marginTop: 4 }}
                value={customHex}
                onChange={(e) => setCustomHex(e.target.value)}
              />
            </label>
            <div className="mono" style={{ fontSize: '0.82rem' }}>
              Bytes[0..1] LE = <code>0x{decodedRaw.toString(16).toUpperCase().padStart(4, '0')}</code> ({decodedRaw}) × 0.01 ={' '}
              <strong style={{ color: 'var(--blue)' }}>{decodedPhys} km/h</strong>
            </div>
          </div>

          <div style={{ padding: 12, borderRadius: 10, border: '1.5px solid var(--blue-border)', background: '#f8fafc' }}>
            <strong style={{ fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <ShieldCheck size={16} color="var(--blue)" /> Kiểm tra độc lập Capture 2 (<code>0x321: 35 12 00 ...</code>)
            </strong>
            <div className="grid-2" style={{ gap: 8, marginBottom: 10 }}>
              <label style={{ fontSize: '0.76rem' }}>
                Giá trị vật lý (km/h):
                <input
                  type="text"
                  className="input mono"
                  placeholder="vd: 46.61"
                  value={ansSpeed}
                  onChange={(e) => setAnsSpeed(e.target.value)}
                  style={{ width: '100%', marginTop: 2 }}
                />
              </label>
              <label style={{ fontSize: '0.76rem' }}>
                Receiving Port (AccECU):
                <input
                  type="text"
                  className="input mono"
                  placeholder="vd: RPort_VehicleSpeed.speed"
                  value={ansPort}
                  onChange={(e) => setAnsPort(e.target.value)}
                  style={{ width: '100%', marginTop: 2 }}
                />
              </label>
              <label style={{ fontSize: '0.76rem' }}>
                ARXML Routing/Signal Ref:
                <input
                  type="text"
                  className="input mono"
                  placeholder="vd: ISignalIPdu_RadarStat_0x321"
                  value={ansArxmlRef}
                  onChange={(e) => setAnsArxmlRef(e.target.value)}
                  style={{ width: '100%', marginTop: 2 }}
                />
              </label>
              <label style={{ fontSize: '0.76rem' }}>
                Generated C Symbol / Macro:
                <input
                  type="text"
                  className="input mono"
                  placeholder="vd: ComConf_ComSignal_RadarSpeed_Tx"
                  value={ansGenSymbol}
                  onChange={(e) => setAnsGenSymbol(e.target.value)}
                  style={{ width: '100%', marginTop: 2 }}
                />
              </label>
            </div>
            <button type="button" className="btn primary" onClick={handleGrade}>
              Chấm bài Lab A (Signal Trace)
            </button>

            {gradeResult ? (
              <div
                className={`callout ${
                  gradeResult.status === 'full' ? 'teal' : gradeResult.status === 'partial' ? 'amber' : 'crimson'
                }`}
                style={{ marginTop: 10, marginBottom: 0, fontSize: '0.82rem' }}
              >
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {gradeResult.status === 'full' ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                  <span>{gradeResult.message}</span>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
