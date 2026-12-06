import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import {
  E2E_DEV_ERRORS,
  E2E_FAULT_MATRIX,
  E2E_PROFILES,
  E2E_QUIZ,
  E2E_SM_STATES,
} from './e2eData';
import {
  CRC_ALGORITHMS,
  computeAutosarCrc,
  formatCrcHex,
  protectE2eP11,
  type CrcAlgorithmId,
} from './crcEngine';
import { E2EP05Lab } from './E2EP05Lab';

type SmState = 'E2E_SM_NODATA' | 'E2E_SM_INIT' | 'E2E_SM_VALID' | 'E2E_SM_INVALID';
type CheckStatus = 'E2E_P_OK' | 'E2E_P_REPEATED' | 'E2E_P_WRONGSEQUENCE' | 'E2E_P_ERROR' | 'E2E_P_NONEWDATA';

function parseHexList(input: string): number[] {
  return input
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map((t) => Number.parseInt(t, 16))
    .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 255);
}

export const E2EStackWorkspace: React.FC = () => {
  const { state, jumpToSpec, markQuizSolved } = useWorkbench();
  const activeTab = state.stackTabs.e2estack || 'overview';

  // Profiles filter
  const [profileCat, setProfileCat] = useState<string>('ALL');
  const [selectedProfileId, setSelectedProfileId] = useState<string>('P11');

  // State Machine Simulator state
  const [smState, setSmState] = useState<SmState>('E2E_SM_NODATA');
  const [windowLog, setWindowLog] = useState<CheckStatus[]>([]);
  const [noDataInitCount, setNoDataInitCount] = useState<number>(0);
  const [smHistory, setSmHistory] = useState<
    { step: number; timeMs: number; avail: boolean; inputStatus: CheckStatus; resultingState: SmState; windowSnap: string }[]
  >([]);
  const [transitExtended, setTransitExtended] = useState<boolean>(true);
  const [windowSize, setWindowSize] = useState<number>(4);
  const [minOkInit, setMinOkInit] = useState<number>(2);
  const [maxErrInit, setMaxErrInit] = useState<number>(1);
  const [minOkValid, setMinOkValid] = useState<number>(2);
  const [maxErrValid, setMaxErrValid] = useState<number>(1);
  const [minOkInvalid, setMinOkInvalid] = useState<number>(3);

  // CRC Lab state
  const [crcAlgo, setCrcAlgo] = useState<CrcAlgorithmId>('CRC8');
  const [crcHexInput, setCrcHexInput] = useState<string>('31 32 33 34 35 36 37 38 39');

  // Profile 11 Live Protect Lab (R25-11 [PRS_E2E_00513] Table 6.48-6.51)
  const [p11DataId, setP11DataId] = useState<string>('0x0123');
  const [p11DataIdMode, setP11DataIdMode] = useState<'BOTH' | 'NIBBLE'>('BOTH');
  const [p11Counter, setP11Counter] = useState<number>(0);
  const [p11PayloadHex, setP11PayloadHex] = useState<string>('00 00 00 00 00 00');

  // Quiz state
  const [pickedQuiz, setPickedQuiz] = useState<Record<string, number>>({});

  const selectedProfile = E2E_PROFILES.find((p) => p.id === selectedProfileId) ?? E2E_PROFILES[0];
  const filteredProfiles =
    profileCat === 'ALL' ? E2E_PROFILES : E2E_PROFILES.filter((p) => p.category === profileCat);

  const crcBytes = useMemo(() => parseHexList(crcHexInput), [crcHexInput]);
  const crcSpec = CRC_ALGORITHMS.find((a) => a.id === crcAlgo) ?? CRC_ALGORITHMS[0];
  const crcValue = useMemo(() => computeAutosarCrc(crcAlgo, crcBytes), [crcAlgo, crcBytes]);

  // Live E2E Profile 11 Protect calculation ([PRS_E2E_00513]: Crc_CalculateCRC8 start=0xFF, isFirstCall=FALSE + final ^ 0xFF)
  const p11Result = useMemo(() => {
    const did = Number.parseInt(p11DataId, 16) || 0;
    const payload = parseHexList(p11PayloadHex).slice(0, 6);
    while (payload.length < 6) payload.push(0);
    const res = protectE2eP11(did, p11Counter, payload, p11DataIdMode);
    return {
      ...res,
      frameHex: res.frame.map((b) => '0x' + b.toString(16).toUpperCase().padStart(2, '0')),
    };
  }, [p11DataId, p11Counter, p11PayloadHex, p11DataIdMode]);

  const stepStateMachine = (status: CheckStatus) => {
    const nextWindow = [...windowLog, status].slice(-windowSize);
    setWindowLog(nextWindow);
    const okCount = nextWindow.filter((s) => s === 'E2E_P_OK').length;
    const errCount = nextWindow.filter((s) => s === 'E2E_P_ERROR').length;
    const isCounterFault =
      status === 'E2E_P_REPEATED' || status === 'E2E_P_WRONGSEQUENCE' || status === 'E2E_P_NONEWDATA';

    if (smState === 'E2E_SM_NODATA') {
      let nextSt: SmState = 'E2E_SM_NODATA';
      if (status === 'E2E_P_OK') {
        setNoDataInitCount(0);
        nextSt = 'E2E_SM_INIT';
      } else if (transitExtended) {
        // [PRS_E2E_00607] / Fig 6.133: trong NODATA với transitToInvalidExtended=1,
        // tích lũy NoDataInitCount qua NONEWDATA/ERROR đến khi >= WindowSizeInit mới vào INVALID.
        const countsForNoData = status === 'E2E_P_NONEWDATA' || status === 'E2E_P_ERROR';
        const nextNoData = countsForNoData ? noDataInitCount + 1 : noDataInitCount;
        if (nextNoData >= windowSize) {
          setNoDataInitCount(0);
          nextSt = 'E2E_SM_INVALID';
        } else {
          setNoDataInitCount(nextNoData);
        }
      }
      setSmState(nextSt);
      setSmHistory((h) => [
        ...h,
        {
          step: h.length + 1,
          timeMs: (h.length + 1) * 10,
          avail: status !== 'E2E_P_NONEWDATA',
          inputStatus: status,
          resultingState: nextSt,
          windowSnap: nextWindow.join(', '),
        },
      ]);
      return;
    }

    let resolvedNext: SmState = smState;
    if (smState === 'E2E_SM_INIT') {
      if (errCount > maxErrInit || (transitExtended && isCounterFault)) {
        resolvedNext = 'E2E_SM_INVALID';
      } else if (okCount >= minOkInit && errCount <= maxErrInit) {
        resolvedNext = 'E2E_SM_VALID';
      }
    } else if (smState === 'E2E_SM_VALID') {
      if (errCount > maxErrValid || okCount < minOkValid) {
        resolvedNext = 'E2E_SM_INVALID';
      }
    } else {
      // E2E_SM_INVALID
      if (okCount >= minOkInvalid && errCount <= maxErrValid) {
        resolvedNext = 'E2E_SM_VALID';
      }
    }
    setSmState(resolvedNext);
    setSmHistory((h) => [
      ...h,
      {
        step: h.length + 1,
        timeMs: (h.length + 1) * 10,
        avail: status !== 'E2E_P_NONEWDATA',
        inputStatus: status,
        resultingState: resolvedNext,
        windowSnap: nextWindow.join(', '),
      },
    ]);
  };

  const resetSm = () => {
    setSmState('E2E_SM_NODATA');
    setWindowLog([]);
    setNoDataInitCount(0);
    setSmHistory([]);
  };

  if (activeTab === 'overview') {
    return (
      <div>
        <div className="page-header">
          <h1>E2E Stack · Functional Safety End-to-End Protection (R25-11)</h1>
          <p>
            Toàn bộ kiến trúc bảo vệ truyền thông an toàn theo ISO 26262 từ 5 tài liệu gốc:{' '}
            <code>AUTOSAR_FO_RS_E2E</code> (847), <code>AUTOSAR_FO_PRS_E2EProtocol</code> (849),{' '}
            <code>SWS_E2ELibrary</code> (428), <code>SWS_E2ETransformer</code> (650) và{' '}
            <code>SWS_CRCLibrary</code> (16).
          </p>
        </div>

        <div className="grid-4" style={{ marginBottom: 18 }}>
          <div className="stat-tile">
            <strong>699 trang</strong>
            <span>5 tài liệu chính thức E2E &amp; CRC R25-11</span>
          </div>
          <div className="stat-tile">
            <strong>1,213</strong>
            <span>Mã [PRS_E2E_*] / [SWS_E2E_*] / [SWS_Crc_*]</span>
          </div>
          <div className="stat-tile">
            <strong>14 Profiles</strong>
            <span>P01..P76 + Method P04m/7m/8m/44m</span>
          </div>
          <div className="stat-tile">
            <strong>7 CRCs</strong>
            <span>CRC8, 8H2F, 16, 16ARC, 32, 32P4, 64</span>
          </div>
        </div>

        <div className="grid-2" style={{ marginBottom: 18 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">2 Mô hình tích hợp E2E trong Classic AUTOSAR</h2>
              <button type="button" className="btn" onClick={() => jumpToSpec('e2e-xf', 8)}>
                <BookOpen size={14} /> Xem SWS_E2ETransformer
              </button>
            </div>
            <div className="callout teal" style={{ marginTop: 0 }}>
              <strong>1. E2E Transformer (E2EXf) — Khuyến nghị tại tầng RTE</strong>
              <p style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>
                Hoạt động như một Transformer chain trong RTE (`E2EXf_&lt;transformerId&gt;` khi Tx và{' '}
                `E2EXf_Inv_&lt;transformerId&gt;` khi Rx). Hỗ trợ in-place/out-of-place buffer, tự gọi
                Profile Protect/Check + State Machine và trả về status byte qua RTE (hoặc{' '}
                <code>E_SAFETY_HARD_RUNTIMEERROR 0xFF</code>). Là BSW module nên có thể báo{' '}
                <code>Det_ReportError</code>.
              </p>
            </div>
            <div className="callout" style={{ marginBottom: 0 }}>
              <strong>2. E2E Library (E2E_PXXProtect / Check) + COM Callout / SW-C</strong>
              <p style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>
                Là thư viện reentrant (`E2E.h`) gọi trực tiếp từ SW-C (bảo vệ SignalGroup) hoặc trong
                COM IPdu Callouts (<code>Annex B.1</code>). Theo <code>[SWS_E2E_00216]</code>, E2E
                Library <strong>không được gọi DET, DEM hay RTE</strong> — mọi lỗi trả về đồng bộ qua
                return value (<code>0x13</code>, <code>0x17</code>, <code>0x1A</code>).
              </p>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Khái niệm FTTI &amp; Lịch sử dữ liệu t_EDQ (RS_E2E p.12–13)</h2>
              <button type="button" className="btn" onClick={() => jumpToSpec('e2e-rs', 12)}>
                <BookOpen size={14} /> Xem RS_E2E p.12
              </button>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.88rem' }}>
              <li style={{ marginBottom: 6 }}>
                <strong>Freedom from Interference (ISO 26262-6):</strong> Cho phép truyền dữ liệu an toàn
                (ASIL A–D) qua hạ tầng ComStack/bus không đạt chuẩn an toàn (QM) như COM/PduR/CanIf/CAN.
              </li>
              <li style={{ marginBottom: 6 }}>
                <strong>Absolute FTTI vs Relative FTTI:</strong> Relative FTTI là khoảng thời gian tối đa
                cho phép tồn tại dữ liệu lỗi trên đường truyền trước khi Receiver phát hiện và chuyển sang
                trạng thái an toàn (Fail-safe / Degraded).
              </li>
              <li>
                <strong>Công thức lịch sử dữ liệu <code>N = t_EDQ / T_cycle</code>:</strong> Nếu thời gian
                phát hiện &amp; đánh giá lỗi là 160ms và chu kỳ gửi 20ms → Receiver chỉ dùng dữ liệu có
                tuổi &lt; 8 chu kỳ.
              </li>
            </ul>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 18 }}>
          <div className="card-header">
            <h2 className="card-title">10+ Dạng lỗi truyền thông &amp; Cơ chế E2E phát hiện (Doc ID 847 p.8)</h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Lỗi truyền thông</th>
                  <th>Mô tả</th>
                  <th>Cơ chế E2E phát hiện</th>
                </tr>
              </thead>
              <tbody>
                {E2E_FAULT_MATRIX.map((f) => (
                  <tr key={f.fault}>
                    <td>
                      <strong>{f.fault}</strong>
                    </td>
                    <td>{f.description}</td>
                    <td>
                      <span className="badge teal">{f.mechanisms}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 18, borderLeft: '4px solid var(--teal)' }}>
          <div className="card-header">
            <h2 className="card-title">Sơ đồ 2 Đầu một DataElement được Bảo vệ (§2 E2E Overview)</h2>
          </div>
          <div className="grid-4" style={{ gap: 8, fontSize: '0.8rem', marginBottom: 10 }}>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--blue-soft)', border: '1px solid var(--blue-border)' }}>
              <strong>1. Sender SW-C + E2EXf Protect</strong>
              <div style={{ color: 'var(--ink-muted)', marginTop: 3 }}>
                <code>E2E_PxxProtect()</code> tính CRC qua Protected Range + DataID + Counter rồi gắn E2E Header tại Byte Offset.
              </div>
            </div>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
              <strong>2. COM / PduR / Bus Wire</strong>
              <div style={{ color: 'var(--ink-muted)', marginTop: 3 }}>
                Điểm phát sinh lỗi truyền thông: Loss (mất khung), Repetition (lặp Counter), Corruption (sai CRC/bit).
              </div>
            </div>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--amber-soft)', border: '1px solid var(--border)' }}>
              <strong>3. Receiver Check + SM</strong>
              <div style={{ color: 'var(--ink-muted)', marginTop: 3 }}>
                <code>E2E_PxxCheck()</code> đánh giá 1 mẫu (<code>ProfileStatus</code>); <code>E2E_SMCheck()</code> gom cửa sổ lịch sử thành <code>VALID/INVALID</code>.
              </div>
            </div>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--teal-soft)', border: '1px solid var(--teal-border)' }}>
              <strong>4. Inverse E2EXf → App Decision</strong>
              <div style={{ color: 'var(--ink-muted)', marginTop: 3 }}>
                <code>Rte_Read</code> trả payload kèm E2E Meta-Status; App SW-C chọn dùng giá trị mới hay fallback Safe State.
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Mã lỗi chuẩn của E2E Library &amp; E2EXf</h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Error Code</th>
                  <th>Giá trị</th>
                  <th>Ý nghĩa</th>
                  <th>Spec Ref</th>
                </tr>
              </thead>
              <tbody>
                {E2E_DEV_ERRORS.map((e) => (
                  <tr key={e.code}>
                    <td><code>{e.code}</code></td>
                    <td className="mono">{e.value}</td>
                    <td>{e.desc}</td>
                    <td><span className="sws-chip">[{e.ref}]</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'profiles') {
    return (
      <div>
        <div className="page-header">
          <h1>Toàn bộ E2E Profiles (P01 · P02 · P04 · P05 · P06 · P07 · P08 · P11 · P22 · P44 · P76 · Xm)</h1>
          <p>
            Đối chiếu chính xác theo <code>AUTOSAR_FO_PRS_E2EProtocol</code> (Doc ID 849 · R25-11) và{' '}
            <code>AUTOSAR_CP_SWS_E2ELibrary</code> (Doc ID 428 · R25-11).
          </p>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          {['ALL', 'Signal & Dynamic Data', 'Client-Server Methods', 'Classic / Legacy', 'Special (J1939)'].map((cat) => (
            <button
              key={cat}
              type="button"
              className={`tab-btn ${profileCat === cat ? 'active' : ''}`}
              onClick={() => setProfileCat(cat)}
            >
              {cat === 'ALL' ? 'Tất cả Profiles' : cat}
            </button>
          ))}
        </div>

        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Profile</th>
                    <th>CRC</th>
                    <th>Counter</th>
                    <th>Bus điển hình</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProfiles.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => setSelectedProfileId(p.id)}
                      style={{
                        cursor: 'pointer',
                        background: selectedProfile.id === p.id ? 'var(--blue-soft)' : undefined,
                      }}
                    >
                      <td>
                        <strong>{p.name}</strong>
                        <div>
                          <span className={`badge ${p.status === 'Legacy' ? 'amber' : 'teal'}`}>
                            {p.status}
                          </span>
                        </div>
                      </td>
                      <td style={{ fontSize: '0.8rem' }}>{p.crc}</td>
                      <td style={{ fontSize: '0.8rem' }}>{p.counter}</td>
                      <td style={{ fontSize: '0.8rem' }}>{p.typicalBus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card" style={{ position: 'sticky', top: 76 }}>
            <div className="card-header">
              <div>
                <span className="badge blue" style={{ marginBottom: 4 }}>
                  {selectedProfile.category}
                </span>
                <h2 className="card-title">{selectedProfile.name}</h2>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => jumpToSpec('e2e-prs', selectedProfile.prsPage)}
                >
                  <BookOpen size={14} /> PRS p.{selectedProfile.prsPage}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => jumpToSpec('e2e-lib', selectedProfile.libPage)}
                >
                  <BookOpen size={14} /> Lib p.{selectedProfile.libPage}
                </button>
              </div>
            </div>

            <div className="callout teal" style={{ marginTop: 0 }}>
              <strong>Header Layout</strong>
              <code style={{ fontSize: '0.82rem' }}>{selectedProfile.headerLayout}</code>
            </div>

            <div style={{ display: 'grid', gap: 6, fontSize: '0.86rem', marginBottom: 12 }}>
              <div>• <strong>CRC:</strong> {selectedProfile.crc}</div>
              <div>• <strong>Counter:</strong> {selectedProfile.counter}</div>
              <div>• <strong>Length field:</strong> {selectedProfile.lengthField}</div>
              <div>• <strong>Data ID:</strong> {selectedProfile.dataId}</div>
              {selectedProfile.methodFields ? (
                <div>• <strong>Method Fields:</strong> {selectedProfile.methodFields}</div>
              ) : null}
              <div>• <strong>Ứng dụng:</strong> {selectedProfile.typicalBus}</div>
            </div>

            <strong style={{ fontSize: '0.84rem', display: 'block', marginBottom: 6 }}>
              API C trong E2E Library:
            </strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
              {selectedProfile.apis.map((a) => (
                <code
                  key={a}
                  style={{
                    fontSize: '0.78rem',
                    padding: '3px 8px',
                    borderRadius: 5,
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                  }}
                >
                  {a}()
                </code>
              ))}
            </div>

            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
              {selectedProfile.notes}
            </p>
          </div>
        </div>

        {/* §2 Comparison Worksheet: P05 Fixed vs P06 Variable + Client-Server Methods */}
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card-header">
            <h2 className="card-title">Worksheet So sánh (P05 Fixed vs P06 Dynamic Length · FO PRS vs CP Lib)</h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tiêu chí</th>
                  <th>Profile 05 (Fixed Length)</th>
                  <th>Profile 06 (Variable Length)</th>
                  <th>Method Profiles (4m/7m/8m/44m)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Header Offset &amp; Size</strong></td>
                  <td><code>3 bytes</code> (CRC16 2B + Counter 1B) tại bội 8-bit Offset</td>
                  <td><code>5 bytes</code> (Length 2B + Counter 1B + CRC16 2B) tại Offset</td>
                  <td>Header gốc + <code>4 bytes</code> [MsgType(2b) | MsgResult(2b) | SourceID(28b)]</td>
                </tr>
                <tr>
                  <td><strong>Protected Length</strong></td>
                  <td>Cố định theo config (<code>DataLength</code> ≤ 4kB)</td>
                  <td>Động mỗi gói trong dải <code>[MinDataLength, MaxDataLength]</code></td>
                  <td>Theo từng Request/Response của SOME/IP RPC Method</td>
                </tr>
                <tr>
                  <td><strong>Data ID Handling</strong></td>
                  <td>Implicit 16-bit (không truyền trên wire; đưa vào đuôi CRC)</td>
                  <td>Implicit 16-bit (đưa vào đuôi CRC)</td>
                  <td>Explicit 32-bit trong Header + Client SourceID 28-bit</td>
                </tr>
                <tr>
                  <td><strong>FO PRS vs CP Lib</strong></td>
                  <td>FO PRS §6.8 quy định bit/checksum; CP Lib quy định struct <code>E2E_P05ConfigType</code></td>
                  <td>FO PRS §6.9 (Length explicit); CP Lib <code>E2E_P06Protect/Check</code></td>
                  <td>FO PRS §6.14–17; CP Lib tách <code>SourceCheck</code> vs <code>SinkCheck</code></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'statemachine') {
    const okCount = windowLog.filter((s) => s === 'E2E_P_OK').length;
    const errCount = windowLog.filter((s) => s === 'E2E_P_ERROR').length;

    return (
      <div>
        <div className="page-header">
          <h1>Lab E2E State Machine (E2E_SMCheck · [PRS_E2E_00675 / 00676])</h1>
          <p>
            Mỗi lần nhận frame, hàm <code>E2E_PXXCheck()</code> chỉ đánh giá 1 chu kỳ (<code>E2E_P_*</code>).
            <code>E2E_SMCheck()</code> tổng hợp kết quả trong cửa sổ trượt <code>ProfileStatusWindow</code> để
            quyết định dữ liệu có an toàn cho ứng dụng dùng hay không.
          </p>
        </div>

        <div className="grid-2" style={{ alignItems: 'start', marginBottom: 18 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Cấu hình E2E_SMConfigType &amp; Bắn từng chu kỳ Check</h2>
              <button type="button" className="btn" onClick={() => jumpToSpec('e2e-prs', 228)}>
                <BookOpen size={14} /> PRS p.228
              </button>
            </div>

            <div className="grid-3" style={{ gap: 8, marginBottom: 12 }}>
              <label style={{ fontSize: '0.78rem' }}>
                <strong>WindowSize</strong>
                <input
                  type="number"
                  className="input mono"
                  min={2}
                  max={10}
                  value={windowSize}
                  onChange={(e) => setWindowSize(Math.max(2, Number(e.target.value) || 4))}
                />
              </label>
              <label style={{ fontSize: '0.78rem' }}>
                <strong>MinOkInit</strong>
                <input
                  type="number"
                  className="input mono"
                  min={1}
                  max={10}
                  value={minOkInit}
                  onChange={(e) => setMinOkInit(Number(e.target.value) || 1)}
                />
              </label>
              <label style={{ fontSize: '0.78rem' }}>
                <strong>MaxErrInit</strong>
                <input
                  type="number"
                  className="input mono"
                  min={0}
                  max={10}
                  value={maxErrInit}
                  onChange={(e) => setMaxErrInit(Number(e.target.value) || 0)}
                />
              </label>
              <label style={{ fontSize: '0.78rem' }}>
                <strong>MinOkValid</strong>
                <input
                  type="number"
                  className="input mono"
                  min={1}
                  max={10}
                  value={minOkValid}
                  onChange={(e) => setMinOkValid(Number(e.target.value) || 1)}
                />
              </label>
              <label style={{ fontSize: '0.78rem' }}>
                <strong>MaxErrValid</strong>
                <input
                  type="number"
                  className="input mono"
                  min={0}
                  max={10}
                  value={maxErrValid}
                  onChange={(e) => setMaxErrValid(Number(e.target.value) || 0)}
                />
              </label>
              <label style={{ fontSize: '0.78rem' }}>
                <strong>MinOkInvalid</strong>
                <input
                  type="number"
                  className="input mono"
                  min={1}
                  max={10}
                  value={minOkInvalid}
                  onChange={(e) => setMinOkInvalid(Number(e.target.value) || 1)}
                />
              </label>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', marginBottom: 14 }}>
              <input
                type="checkbox"
                checked={transitExtended}
                onChange={(e) => setTransitExtended(e.target.checked)}
              />
              <span>
                <code>Config-&gt;transitToInvalidExtended = {String(transitExtended)}</code> (
                {transitExtended ? '[PRS_E2E_00676] Mở rộng' : '[PRS_E2E_00675] Legacy R19-11'})
              </span>
            </label>

            <strong style={{ fontSize: '0.83rem', display: 'block', marginBottom: 8 }}>
              Đẩy kết quả 1 chu kỳ Profile Check vào <code>E2E_SMCheck()</code>:
            </strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              <button type="button" className="btn primary" onClick={() => stepStateMachine('E2E_P_OK')}>
                + E2E_P_OK
              </button>
              <button type="button" className="btn" onClick={() => stepStateMachine('E2E_P_REPEATED')}>
                + REPEATED
              </button>
              <button type="button" className="btn" onClick={() => stepStateMachine('E2E_P_WRONGSEQUENCE')}>
                + WRONGSEQUENCE
              </button>
              <button type="button" className="btn" onClick={() => stepStateMachine('E2E_P_NONEWDATA')}>
                + NONEWDATA
              </button>
              <button
                type="button"
                className="btn"
                style={{ borderColor: 'var(--crimson)', color: 'var(--crimson)' }}
                onClick={() => stepStateMachine('E2E_P_ERROR')}
              >
                + E2E_P_ERROR
              </button>
              <button type="button" className="btn" onClick={resetSm}>
                Reset (SMCheckInit)
              </button>
            </div>

            <div className="callout" style={{ margin: 0 }}>
              <strong>Cửa sổ trượt (ProfileStatusWindow · tối đa {windowSize} mẫu gần nhất)</strong>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                {windowLog.length === 0 ? (
                  <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>Chưa có mẫu nào.</span>
                ) : (
                  windowLog.map((s, idx) => (
                    <span
                      key={idx}
                      className={`badge ${s === 'E2E_P_OK' ? 'teal' : s === 'E2E_P_ERROR' ? 'crimson' : 'amber'}`}
                    >
                      #{idx + 1} {s.replace('E2E_P_', '')}
                    </span>
                  ))
                )}
              </div>
              <div className="mono" style={{ fontSize: '0.8rem', marginTop: 8 }}>
                OkCount = {okCount} · ErrorCount = {errCount} · NoDataInitCount = {noDataInitCount}/{windowSize}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Trạng thái hiện tại của State Machine</h2>
              <span
                className={`badge ${
                  smState === 'E2E_SM_VALID'
                    ? 'teal'
                    : smState === 'E2E_SM_INVALID'
                      ? 'crimson'
                      : 'amber'
                }`}
              >
                {smState}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {E2E_SM_STATES.map((st) => {
                const active = st.state === smState;
                return (
                  <div
                    key={st.state}
                    style={{
                      padding: 10,
                      borderRadius: 8,
                      border: `2px solid ${active ? 'var(--blue)' : 'var(--border)'}`,
                      background: active ? 'var(--blue-soft)' : 'var(--surface-alt)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <code style={{ fontWeight: 700 }}>{st.state}</code>
                      <span className="mono" style={{ fontSize: '0.75rem' }}>{st.code}</span>
                    </div>
                    <div style={{ fontSize: '0.82rem', marginTop: 3 }}>{st.meaning}</div>
                    <div style={{ fontSize: '0.79rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                      <strong>Hành động SW-C:</strong> {st.appAction}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* §2 Per-Invocation Replay Table + Side-by-Side Config A vs Config B */}
        <div className="grid-2" style={{ alignItems: 'start', marginTop: 16 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Bảng Replay từng lần gọi Receiver ({smHistory.length} ticks)</h2>
            </div>
            <div className="table-wrap" style={{ maxHeight: 260 }}>
              <table>
                <thead>
                  <tr>
                    <th># · Time</th>
                    <th>Avail</th>
                    <th>Input (Mapped)</th>
                    <th>Window Contents</th>
                    <th>Result State</th>
                  </tr>
                </thead>
                <tbody>
                  {smHistory.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.8rem' }}>
                        Nhấn các nút kiểm tra mẫu ở trên để ghi lại lịch sử từng tick.
                      </td>
                    </tr>
                  ) : (
                    smHistory.map((row) => (
                      <tr key={row.step}>
                        <td className="mono">{row.step} · {row.timeMs}ms</td>
                        <td>{row.avail ? 'TRUE' : 'FALSE'}</td>
                        <td><code style={{ fontSize: '0.72rem' }}>{row.inputStatus}</code></td>
                        <td className="mono" style={{ fontSize: '0.7rem' }}>[{row.windowSnap}]</td>
                        <td><span className={`badge ${row.resultingState === 'E2E_SM_VALID' ? 'teal' : row.resultingState === 'E2E_SM_INVALID' ? 'crimson' : 'amber'}`}>{row.resultingState}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">So sánh 1 Chuỗi mẫu cố định dưới Config A vs Config B</h2>
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginBottom: 8 }}>
              Chuỗi đầu vào giống hệt nhau: <code>[1: OK, 2: ERROR, 3: OK, 4: OK]</code> (từ <code>E2E_SM_NODATA</code>, <code>TransitExt=0</code>)
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tick</th>
                    <th>Input</th>
                    <th>Config A (MinOkInit=2, MaxErrInit=1)</th>
                    <th>Config B (MinOkInit=3, MaxErrInit=0)</th>
                  </tr>
                </thead>
                <tbody className="mono" style={{ fontSize: '0.75rem' }}>
                  <tr>
                    <td>1</td><td>E2E_P_OK</td><td>E2E_SM_INIT</td><td>E2E_SM_INIT</td>
                  </tr>
                  <tr style={{ background: 'var(--crimson-soft)' }}>
                    <td>2</td><td>E2E_P_ERROR</td><td>E2E_SM_INIT (Err=1 ≤ 1)</td><td><strong>E2E_SM_INVALID</strong> (Err=1 &gt; MaxErrInit=0!)</td>
                  </tr>
                  <tr>
                    <td>3</td><td>E2E_P_OK</td><td><strong>E2E_SM_VALID</strong> (Ok=2 ≥ 2)</td><td>E2E_SM_INVALID (Ok=2 &lt; MinOkInvalid=3)</td>
                  </tr>
                  <tr>
                    <td>4</td><td>E2E_P_OK</td><td>E2E_SM_VALID</td><td><strong>E2E_SM_VALID</strong> (Ok=3 ≥ 3)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'crclab') {
    return (
      <div>
        <div className="page-header">
          <h1>Lab CRC Library &amp; E2E Profile Protect Builder</h1>
          <p>
            Tính toán trực tiếp cả 7 thuật toán CRC (<code>SWS_CRCLibrary</code>), đóng gói <code>E2E_P11Protect</code> và thực hành Sender → Receiver Profile 05 chuẩn Tables 6.25–6.28.
          </p>
        </div>

        {/* §5C Lab C: Official P05 16-byte SOME/IP Protect -> Wire -> Check -> Inverse E2EXf */}
        <div style={{ marginBottom: 18 }}>
          <E2EP05Lab />
        </div>

        <div className="grid-2" style={{ alignItems: 'start', marginBottom: 18 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Lab A · Máy tính 7 chuẩn AUTOSAR CRC</h2>
              <button type="button" className="btn" onClick={() => jumpToSpec('crc-lib', crcSpec.page)}>
                <BookOpen size={14} /> CRC Spec p.{crcSpec.page}
              </button>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              <button type="button" className="btn" onClick={() => setCrcHexInput('31 32 33 34 35 36 37 38 39')}>
                Vector "123456789" (Check)
              </button>
              <button type="button" className="btn" onClick={() => setCrcHexInput('00 00 00 00')}>
                00 00 00 00
              </button>
              <button type="button" className="btn" onClick={() => setCrcHexInput('F2 01 83')}>
                F2 01 83
              </button>
              <button type="button" className="btn" onClick={() => setCrcHexInput('FF FF FF FF')}>
                FF FF FF FF
              </button>
            </div>

            <div className="grid-2" style={{ gap: 10, marginBottom: 12 }}>
              <label style={{ fontSize: '0.82rem' }}>
                <strong style={{ display: 'block', marginBottom: 4 }}>Thuật toán CRC</strong>
                <select
                  className="select"
                  style={{ width: '100%' }}
                  value={crcAlgo}
                  onChange={(e) => setCrcAlgo(e.target.value as CrcAlgorithmId)}
                >
                  {CRC_ALGORITHMS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.apiName} · {a.polyHex}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ fontSize: '0.82rem' }}>
                <strong style={{ display: 'block', marginBottom: 4 }}>
                  Input Bytes (Hex, {crcBytes.length} bytes)
                </strong>
                <input
                  type="text"
                  className="input mono"
                  style={{ width: '100%' }}
                  value={crcHexInput}
                  onChange={(e) => setCrcHexInput(e.target.value)}
                />
              </label>
            </div>

            <pre className="code-block" style={{ marginBottom: 12 }}>
              {`${crcSpec.apiName}(data, ${crcBytes.length}, 0, TRUE) = ${formatCrcHex(crcAlgo, crcValue)}\n` +
                `Polynomial: ${crcSpec.polyHex} | Init: ${crcSpec.initHex} | XOR: ${crcSpec.xorHex}\n` +
                `RefIn=${crcSpec.refIn} | RefOut=${crcSpec.refOut} | Spec Check("123456789")=${crcSpec.checkHex}`}
            </pre>

            <div style={{ fontSize: '0.83rem', color: 'var(--ink-muted)' }}>
              <strong>Dùng trong E2E:</strong> {crcSpec.usedByProfiles} ·{' '}
              <span className="sws-chip">[{crcSpec.swsId}]</span>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Lab B · E2E_P11Protect() Frame Builder ({p11DataIdMode})</h2>
              <button type="button" className="btn" onClick={() => jumpToSpec('e2e-prs', 170)}>
                <BookOpen size={14} /> Profile 11 p.170
              </button>
            </div>

            <div className="grid-4" style={{ gap: 10, marginBottom: 12 }}>
              <label style={{ fontSize: '0.8rem' }}>
                <strong style={{ display: 'block', marginBottom: 4 }}>DataID (16-bit Hex)</strong>
                <input
                  type="text"
                  className="input mono"
                  value={p11DataId}
                  onChange={(e) => setP11DataId(e.target.value)}
                />
              </label>
              <label style={{ fontSize: '0.8rem' }}>
                <strong style={{ display: 'block', marginBottom: 4 }}>DataIDMode</strong>
                <select
                  className="input mono"
                  value={p11DataIdMode}
                  onChange={(e) => setP11DataIdMode(e.target.value as 'BOTH' | 'NIBBLE')}
                >
                  <option value="BOTH">ALL_16_BIT (BOTH)</option>
                  <option value="NIBBLE">LOWER_12_BIT (NIBBLE)</option>
                </select>
              </label>
              <label style={{ fontSize: '0.8rem' }}>
                <strong style={{ display: 'block', marginBottom: 4 }}>Counter (0..14)</strong>
                <input
                  type="number"
                  className="input mono"
                  min={0}
                  max={14}
                  value={p11Counter}
                  onChange={(e) => setP11Counter(Math.min(14, Math.max(0, Number(e.target.value) || 0)))}
                />
              </label>
              <label style={{ fontSize: '0.8rem' }}>
                <strong style={{ display: 'block', marginBottom: 4 }}>Data (6B Hex)</strong>
                <input
                  type="text"
                  className="input mono"
                  value={p11PayloadHex}
                  onChange={(e) => setP11PayloadHex(e.target.value)}
                />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gap: 6, marginBottom: 12 }}>
              {p11Result.frameHex.map((hx, idx) => (
                <div
                  key={idx}
                  style={{
                    border: `1.5px solid ${idx === 0 ? 'var(--crimson)' : idx === 1 ? 'var(--amber)' : 'var(--blue)'}`,
                    background: idx === 0 ? 'var(--crimson-soft)' : idx === 1 ? 'var(--amber-soft)' : 'var(--blue-soft)',
                    borderRadius: 6,
                    padding: '6px 4px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>
                    {idx === 0 ? 'CRC8' : idx === 1 ? 'Cnt' : `D${idx - 2}`}
                  </div>
                  <code style={{ fontWeight: 700, fontSize: '0.82rem' }}>{hx}</code>
                </div>
              ))}
            </div>

            <div className="callout teal" style={{ margin: 0 }}>
              <strong>Thứ tự tính CRC-8 SAE J1850 của Profile 11 ({p11DataIdMode} · [PRS_E2E_00513]):</strong>
              <div style={{ fontSize: '0.83rem' }}>
                {p11DataIdMode === 'BOTH' ? (
                  <>
                    Chaining <code>Crc_CalculateCRC8(..., start=0xFF, isFirstCall=FALSE)</code> qua{' '}
                    <code>DataID_Low (0x{p11Result.didLow.toString(16).toUpperCase().padStart(2, '0')})</code> →{' '}
                    <code>DataID_High (0x{p11Result.didHigh.toString(16).toUpperCase().padStart(2, '0')})</code> →{' '}
                  </>
                ) : (
                  <>
                    Chaining <code>Crc_CalculateCRC8(..., start=0xFF, isFirstCall=FALSE)</code> qua{' '}
                    <code>DataID_Low (0x{p11Result.didLow.toString(16).toUpperCase().padStart(2, '0')})</code> →{' '}
                    <code>0x00</code> (Byte1[7:4] mang DataID Nibble = 0x{p11Result.didHighNibble.toString(16).toUpperCase()}) →{' '}
                  </>
                )}
                Byte 1 (<code>0x{p11Result.byte1.toString(16).toUpperCase().padStart(2, '0')}</code>, Counter = {p11Counter & 0x0f}) → Byte 2..7 → Kết quả final <code>XOR 0xFF</code> ={' '}
                <code>{p11Result.frameHex[0]}</code> ghi vào Byte 0!
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Quiz tab
  const solvedCount = E2E_QUIZ.filter((q) => state.completedQuizIds[q.id]).length;
  return (
    <div>
      <div className="page-header">
        <h1>Bài tập Debug &amp; Kiến thức E2E Stack</h1>
        <p>{E2E_QUIZ.length} câu hỏi chuẩn Senior/Architect đối chiếu trực tiếp với 5 PDF E2E &amp; CRC R25-11.</p>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>
            <strong>Hoàn thành:</strong> {solvedCount} / {E2E_QUIZ.length} câu
          </span>
          <span className="badge teal">
            {Math.round((solvedCount / E2E_QUIZ.length) * 100)}% Mastery
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {E2E_QUIZ.map((q, idx) => {
          const picked = pickedQuiz[q.id];
          const answered = picked !== undefined;
          const ok = picked === q.correctIndex;
          return (
            <div key={q.id} className="card">
              <div className="card-header" style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className="badge teal">Câu {idx + 1} · {q.module}</span>
                  <span className="badge">{q.difficulty}</span>
                  {state.completedQuizIds[q.id] ? (
                    <span className="badge blue">
                      <ShieldCheck size={13} /> Đã đạt
                    </span>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => jumpToSpec(q.specTarget.docId, q.specTarget.page)}
                >
                  <BookOpen size={14} /> Tra PDF p.{q.specTarget.page}
                </button>
              </div>
              <p className="prose" style={{ fontWeight: 600, marginTop: 0 }}>{q.question}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {q.options.map((opt, oIdx) => {
                  const chosen = picked === oIdx;
                  const right = oIdx === q.correctIndex;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setPickedQuiz((prev) => ({ ...prev, [q.id]: oIdx }));
                        if (oIdx === q.correctIndex) markQuizSolved(q.id);
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '10px 14px',
                        borderRadius: 8,
                        border: `1.5px solid ${
                          answered
                            ? right
                              ? '#16a34a'
                              : chosen
                                ? '#dc2626'
                                : 'var(--border)'
                            : 'var(--border)'
                        }`,
                        background: answered
                          ? right
                            ? '#f0fdf4'
                            : chosen
                              ? '#fef2f2'
                              : 'var(--surface-alt)'
                          : 'var(--surface-alt)',
                        display: 'flex',
                        gap: 10,
                        alignItems: 'flex-start',
                      }}
                    >
                      <span className="mono" style={{ fontWeight: 700 }}>{String.fromCharCode(65 + oIdx)}.</span>
                      <span style={{ flex: 1 }}>{opt}</span>
                      {answered && right ? <CheckCircle2 size={16} color="#16a34a" /> : null}
                      {answered && chosen && !right ? <XCircle size={16} color="#dc2626" /> : null}
                    </button>
                  );
                })}
              </div>
              {answered ? (
                <div className={`callout ${ok ? 'teal' : 'crimson'}`} style={{ marginTop: 12, marginBottom: 0 }}>
                  <strong>{ok ? 'Chính xác!' : 'Chưa đúng — giải thích theo Spec:'}</strong>
                  <p style={{ margin: '4px 0 8px', fontSize: '0.88rem' }}>{q.explanation}</p>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {q.swsRefs.map((r) => (
                      <span key={r} className="sws-chip">[{r}]</span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};
