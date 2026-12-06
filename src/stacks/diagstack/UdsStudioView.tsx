import React, { useMemo, useState } from 'react';
import {
  Send,
  RotateCcw,
  Terminal,
  ShieldAlert,
  Clock,
  Scale,
  Search,
  Layers,
  Cpu,
  ArrowRight,
} from 'lucide-react';
import {
  ALL_UDS_NRCS,
  ALL_UDS_SERVICES,
  DTC_STATUS_BITS,
  NRC_PRIORITY_ORDER,
  READ_DTC_SUBFUNCTIONS,
  UDS_TIMING_PARAMS,
  type FullUdsService,
  type IsoEditionStatus,
  type UdsFunctionalUnit,
} from './udsData';
import { useWorkbench } from '../../context/WorkbenchContext';

type UdsTab = 'simulator' | 'catalog' | 'nrc';
type CatalogSubTab = 'inspector' | 'matrix' | 'dtc19' | 'timing';
type SessionMode = 0x01 | 0x02 | 0x03 | 0x04;
type PolicyProfile = 'iso-base' | 'oem-strict';

interface SimExchange {
  id: number;
  addrMode: 'Physical' | 'Functional (0x7DF)';
  policy: PolicyProfile;
  reqHex: string;
  respHex: string;
  status: 'positive' | 'negative' | 'suppressed';
  note: string;
}

interface EcuSimState {
  session: SessionMode;
  securityUnlocked: boolean;
  authenticated: boolean;
  seedActive: boolean;
  seedValue: number[];
  attempts: number;
  dtcSettingOn: boolean;
  dtcList: { code: [number, number, number]; status: number; label: string }[];
  downloadActive: boolean;
  fileTransferActive: boolean;
  expectedBlockSeq: number;
  vinHex: string;
}

const INITIAL_DTCS: EcuSimState['dtcList'] = [
  { code: [0xc1, 0x00, 0x87], status: 0x2f, label: 'U0100-87 Lost Comm With ECM' },
  { code: [0x01, 0x15, 0x16], status: 0x08, label: 'P0115-16 ECT Sensor Circuit' },
];

const INITIAL_ECU: EcuSimState = {
  session: 0x01,
  securityUnlocked: false,
  authenticated: false,
  seedActive: false,
  seedValue: [0x12, 0x34, 0x56, 0x78],
  attempts: 0,
  dtcSettingOn: true,
  dtcList: INITIAL_DTCS,
  downloadActive: false,
  fileTransferActive: false,
  expectedBlockSeq: 1,
  vinHex: '57 56 57 5A 5A 5A 31 4B 5A 38 41 31 32 33 34 35 36',
};

const SUBFUNC_SIDS = new Set([
  0x10, 0x11, 0x19, 0x27, 0x28, 0x29, 0x2c, 0x31, 0x3e, 0x83, 0x85, 0x86, 0x87,
]);

const FUNCTIONAL_SUPPRESSED_NRCS = new Set([0x11, 0x12, 0x31, 0x7e, 0x7f]);

const UNIT_ORDER: UdsFunctionalUnit[] = [
  'Diagnostic & Comm Mgmt',
  'Data Transmission',
  'Stored Data',
  'Input Output Control',
  'Routine Control',
  'Upload / Download',
];

function parseHex(str: string): number[] {
  return str
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map((t) => Number.parseInt(t, 16))
    .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 255);
}

function fmtHex(bytes: number[]): string {
  return bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
}

function sessionLabel(s: SessionMode): string {
  if (s === 0x01) return 'Default';
  if (s === 0x02) return 'Programming';
  if (s === 0x03) return 'Extended';
  return 'SafetySystem';
}

interface LayerStep {
  tier: string;
  badgeClass: string;
  modules: string;
  action: string;
}

function getAutosarLayerChain(sid: string): LayerStep[] {
  const baseTransport: LayerStep[] = [
    {
      tier: '1. MCAL (p.15)',
      badgeClass: 'crimson',
      modules: 'CanDrv (Can_Write / RxISR) hoặc EthDrv',
      action: 'Đọc/ghi thanh ghi CAN controller (HTH/HRH) — phụ thuộc vi điều khiển.',
    },
    {
      tier: '2. ECUAL (p.16)',
      badgeClass: 'amber',
      modules: 'CanIf + CanTp (ISO 15765-2) / TcpIp',
      action: 'CanIf định danh L-PDU; CanTp phân mảnh/lắp ghép SF, FF, CF, FC.',
    },
    {
      tier: '3. Services · Core (p.18)',
      badgeClass: 'teal',
      modules: 'PduR (TP) ↔ Dcm [DSL → DSD → DSP]',
      action: 'PduR dẫn N-PDU tới Dcm; Dcm kiểm tra Session/Security/Format và dispatch.',
    },
  ];

  let target: LayerStep;
  if (['0x10', '0x11', '0x28', '0x87'].includes(sid)) {
    target = {
      tier: '4. Services · System/Mode',
      badgeClass: 'blue',
      modules: 'BswM · EcuM · ComM · CanSM (→ Mcu MCAL khi 0x11)',
      action: 'Điều phối chuyển Mode, giữ ComM ActiveDiagnostic, ngắt/bật Tx Rx Com hoặc Reset MCU.',
    };
  } else if (['0x3E', '0x83'].includes(sid)) {
    target = {
      tier: '4. Services · Dcm DSL nội bộ',
      badgeClass: 'blue',
      modules: 'Dcm DSL Timer Engine (S3Server / P2)',
      action: 'Xử lý trực tiếp ở tầng Services DSL trong Dcm mà không cần gọi lên Application/SW-C.',
    };
  } else if (['0x27', '0x29', '0x84'].includes(sid)) {
    target = {
      tier: '4. Crypto Stack (Services → MCAL)',
      badgeClass: 'violet',
      modules: 'Csm · KeyM (Services) → CryIf (ECUAL) → Crypto / HSM (MCAL)',
      action: 'Xác minh Certificate PKI (0x29), tính chữ ký/MAC (0x84) hoặc so sánh Seed/Key (0x27).',
    };
  } else if (['0x14', '0x19', '0x85'].includes(sid)) {
    target = {
      tier: '4. Services · Diag & Mem Stack',
      badgeClass: 'teal',
      modules: 'Dem ↔ FiM → NvM (Services) → MemIf/Fee (ECUAL) → Fls (MCAL)',
      action: 'Dcm gọi Dem đọc/xóa DTC & Freeze Frame; Dem đồng bộ dữ liệu bền vững xuống Flash qua NvM.',
    };
  } else if (sid === '0x2F') {
    target = {
      tier: '4. RTE → SW-C / ECUAL I/O',
      badgeClass: 'violet',
      modules: 'RTE ↔ Sensor/Actuator SW-C → IoHwAb (ECUAL) → Pwm/Dio/Adc (MCAL)',
      action: 'Ép tín hiệu cơ cấu chấp hành tạm thời (0x03 ShortTermAdjustment) hoặc nhả về ECU (0x00).',
    };
  } else if (['0x34', '0x35', '0x36', '0x37', '0x38'].includes(sid)) {
    target = {
      tier: '4. MemStack / Bootloader / FileSystem',
      badgeClass: 'crimson',
      modules: 'Fls (MCAL) / Bootloader Flash Driver hoặc POSIX FS (với 0x38)',
      action: 'Nhận từng block từ PduR/Dcm và ghi trực tiếp vào PFlash hoặc hệ thống tệp.',
    };
  } else if (['0x23', '0x3D'].includes(sid)) {
    target = {
      tier: '4. Dcm Memory Callout',
      badgeClass: 'amber',
      modules: 'Dcm_ReadMemory / Dcm_WriteMemory → RAM / Flash (MPU guarded)',
      action: 'Đọc/ghi vùng địa chỉ thô theo ALFID thông qua Memory Range bảo vệ.',
    };
  } else {
    target = {
      tier: '4. RTE ↔ Application & NvM',
      badgeClass: 'violet',
      modules: 'RTE Ports ↔ SW-C (Data/Routine) · NvM → MemIf → Fls',
      action: 'Dcm gọi qua RTE tới SW-C xử lý DID/Routine (0x22/0x2E/0x31/0x2C) hoặc NvM bất đồng bộ (NRC 0x78).',
    };
  }

  return [...baseTransport, target];
}

export const UdsStudioView: React.FC = () => {
  const { openArch, jumpToSpec } = useWorkbench();
  const [tab, setTab] = useState<UdsTab>('catalog');
  const [catalogSubTab, setCatalogSubTab] = useState<CatalogSubTab>('inspector');

  // Simulator state
  const [ecu, setEcu] = useState<EcuSimState>(INITIAL_ECU);
  const [addrMode, setAddrMode] = useState<'Physical' | 'Functional (0x7DF)'>('Physical');
  const [policy, setPolicy] = useState<PolicyProfile>('iso-base');
  const [reqInput, setReqInput] = useState<string>('10 03');
  const [history, setHistory] = useState<SimExchange[]>([]);

  // Master-Detail Catalog state
  const [selectedSid, setSelectedSid] = useState<string>('0x10');
  const [serviceSearch, setServiceSearch] = useState<string>('');
  const [editionFilter, setEditionFilter] = useState<'ALL' | '2020' | 'WITHDRAWN'>('ALL');
  const [dtcMaskByte, setDtcMaskByte] = useState<number>(0x08);

  // NRC tab state
  const [nrcFilter, setNrcFilter] = useState<string>('');
  const [subByteInput, setSubByteInput] = useState<string>('83');

  const expectedKey = useMemo(
    () => ecu.seedValue.map((b) => (b ^ 0xa5) & 0xff),
    [ecu.seedValue]
  );

  const sendUdsRequest = (overrideHex?: string) => {
    const raw = overrideHex ?? reqInput;
    if (overrideHex) setReqInput(overrideHex);
    const bytes = parseHex(raw);
    if (bytes.length === 0) return;

    const sid = bytes[0];
    const isFunctional = addrMode === 'Functional (0x7DF)';
    const isStrictOem = policy === 'oem-strict';
    const hasSub = SUBFUNC_SIDS.has(sid);
    const rawSub = bytes.length > 1 ? bytes[1] : 0;
    const suppressPos = hasSub && bytes.length >= 2 && (rawSub & 0x80) !== 0;
    const subVal = hasSub ? rawSub & 0x7f : 0;

    const makeNeg = (nrc: number, reason: string): SimExchange => {
      if (isFunctional && FUNCTIONAL_SUPPRESSED_NRCS.has(nrc)) {
        return {
          id: Date.now() + Math.random(),
          addrMode,
          policy,
          reqHex: fmtHex(bytes),
          respHex: '(NO RESPONSE — Functional Addressing NRC Suppression)',
          status: 'suppressed',
          note: `ISO 14229-1 §7.5.5: NRC 0x${nrc.toString(16).toUpperCase().padStart(2, '0')} bị ức chế trên Functional Addressing (0x7DF) → ${reason}`,
        };
      }
      return {
        id: Date.now() + Math.random(),
        addrMode,
        policy,
        reqHex: fmtHex(bytes),
        respHex: fmtHex([0x7f, sid, nrc]),
        status: 'negative',
        note: reason,
      };
    };

    const makePos = (payload: number[], note: string): SimExchange => {
      if (suppressPos) {
        return {
          id: Date.now() + Math.random(),
          addrMode,
          policy,
          reqHex: fmtHex(bytes),
          respHex: '(NO RESPONSE — Bit 7 SuppressPositiveResponse = 1)',
          status: 'suppressed',
          note: `${note} (Positive Response bị ẩn do Bit 7 = 1 trên byte Sub-Function).`,
        };
      }
      return {
        id: Date.now() + Math.random(),
        addrMode,
        policy,
        reqHex: fmtHex(bytes),
        respHex: fmtHex([(sid + 0x40) & 0xff, ...payload]),
        status: 'positive',
        note,
      };
    };

    let result: SimExchange;

    if (sid === 0x10) {
      if (bytes.length < 2) {
        result = makeNeg(0x13, 'IMLOIF: 0x10 DiagnosticSessionControl yêu cầu tối thiểu 2 bytes.');
      } else if (![0x01, 0x02, 0x03, 0x04].includes(subVal)) {
        result = makeNeg(0x12, 'SFNS: Các session chuẩn ISO 14229-1 gồm 0x01 (Default), 0x02 (Programming), 0x03 (Extended), 0x04 (SafetySystem).');
      } else if (bytes.length !== 2) {
        result = makeNeg(0x13, 'IMLOIF: Khung 0x10 chuẩn dài đúng 2 bytes.');
      } else if (isStrictOem && subVal === 0x02 && ecu.session === 0x01) {
        result = makeNeg(
          0x7e,
          'SFNSIAS [Chính sách OEM Strict]: Dcm cấu hình cấm nhảy thẳng 0x01 → 0x02 (buộc qua Extended 0x03 trước). Ở mode ISO Standard, quá trình này được phép.'
        );
      } else {
        setEcu((prev) => ({
          ...prev,
          session: subVal as SessionMode,
          securityUnlocked: false,
          authenticated: false,
          seedActive: false,
          downloadActive: false,
          fileTransferActive: false,
          expectedBlockSeq: 1,
          dtcSettingOn: subVal === 0x01 ? true : prev.dtcSettingOn,
        }));
        result = makePos(
          [subVal, 0x00, 0x32, 0x01, 0xf4],
          `Chuyển sang Session 0x0${subVal} (${sessionLabel(subVal as SessionMode)}) | P2=50ms [0x0032], P2*=5000ms [0x01F4×10ms]. Security/Auth tự khóa lại khi chuyển Session.`
        );
      }
    } else if (sid === 0x3e) {
      if (bytes.length !== 2) {
        result = makeNeg(0x13, 'IMLOIF: 0x3E TesterPresent yêu cầu đúng 2 bytes.');
      } else if (subVal !== 0x00) {
        result = makeNeg(0x12, 'SFNS: Bits 6..0 của 0x3E bắt buộc = 0x00 (chỉ hợp lệ 3E 00 hoặc 3E 80).');
      } else {
        result = makePos(
          [subVal],
          ecu.session === 0x01
            ? '3E hợp lệ ở Default Session (ISO 14229-1 trả 7E 00 nếu Bit 7 = 0), dù S3Server chỉ chạy khi ở Non-Default Session.'
            : 'TesterPresent đã reset timer S3Server (5000ms) để giữ Non-Default Session.'
        );
      }
    } else if (sid === 0x27) {
      if (ecu.session === 0x01) {
        result = makeNeg(0x7f, 'SNSIAS: SecurityAccess (0x27) thuộc nhóm Non-Default Session (vào 0x03 hoặc 0x02 trước).');
      } else if (subVal === 0x01) {
        if (bytes.length !== 2) {
          result = makeNeg(0x13, 'IMLOIF: RequestSeed 0x27 01 yêu cầu 2 bytes.');
        } else if (ecu.securityUnlocked) {
          result = makePos(
            [subVal, 0x00, 0x00, 0x00, 0x00],
            'Chuẩn ISO 14229-1: Khi Security Level đã mở khóa từ trước, ECU trả Seed toàn byte 0x00!'
          );
        } else if (ecu.attempts >= 3) {
          result = makeNeg(0x37, 'RTDNE: Đang bị khóa thời gian chờ (RequiredTimeDelayNotExpired) sau 3 lần sai Key.');
        } else {
          setEcu((prev) => ({ ...prev, seedActive: true }));
          result = makePos(
            [subVal, ...ecu.seedValue],
            `Cấp Seed [${fmtHex(ecu.seedValue)}]. (Thuật toán lab giả lập: Key = Seed XOR 0xA5 → [${fmtHex(expectedKey)}]).`
          );
        }
      } else if (subVal === 0x02) {
        if (bytes.length !== 6) {
          result = makeNeg(0x13, 'IMLOIF: SendKey 0x27 02 yêu cầu 2 bytes header + 4 bytes Key.');
        } else if (!ecu.seedActive) {
          result = makeNeg(0x24, 'RSE: Phải gọi RequestSeed (27 01) trước khi gửi SendKey (27 02).');
        } else {
          const keySent = bytes.slice(2);
          const match = keySent.every((b, idx) => b === expectedKey[idx]);
          if (match) {
            setEcu((prev) => ({ ...prev, securityUnlocked: true, seedActive: false, attempts: 0 }));
            result = makePos([subVal], 'Mở khóa SecurityAccess Level 1 (0x27) thành công!');
          } else {
            const nextAtt = ecu.attempts + 1;
            setEcu((prev) => ({ ...prev, attempts: nextAtt, seedActive: false }));
            result = makeNeg(
              nextAtt >= 3 ? 0x36 : 0x35,
              nextAtt >= 3
                ? 'ENOA: Sai Key 3 lần liên tiếp — Exceeded Number Of Attempts!'
                : `IK: Key [${fmtHex(keySent)}] sai (kỳ vọng [${fmtHex(expectedKey)}]). Lần sai ${nextAtt}/3.`
            );
          }
        }
      } else {
        result = makeNeg(0x12, 'SFNS: Lab mô phỏng cặp sub-function Level 1 (0x01 / 0x02).');
      }
    } else if (sid === 0x29) {
      if (bytes.length < 2) {
        result = makeNeg(0x13, 'IMLOIF: 0x29 Authentication (ISO 14229-1:2020) yêu cầu byte Sub-Function.');
      } else if (subVal === 0x00) {
        setEcu((prev) => ({ ...prev, authenticated: false }));
        result = makePos([0x00, 0x10], '0x29 deAuthenticate: Đã hủy trạng thái xác thực PKI (returnParam=0x10).');
      } else if (subVal === 0x01) {
        if (bytes.length < 4) {
          result = makeNeg(0x13, 'IMLOIF: Cần 29 01 <commConfig> <CertPayload...> (ví dụ: 29 01 00 AA BB).');
        } else if (bytes[bytes.length - 1] === 0xff) {
          result = makeNeg(0x51, 'CVFISIG (ISO 14229-1:2020): Xác minh chữ ký Certificate thất bại!');
        } else {
          setEcu((prev) => ({ ...prev, authenticated: true }));
          result = makePos(
            [0x01, 0x11, 0x00, 0x04, 0xde, 0xad, 0xbe, 0xef],
            'verifyCertificateUnidirectional thành công (PKI Authenticated) — trả Challenge cho bước 0x03 proofOfOwnership.'
          );
        }
      } else if (subVal === 0x08) {
        result = makePos([0x08, 0x02], 'authenticationConfiguration: returnParameter=0x02 (APCE — PKI Certificate mode hỗ trợ sẵn).');
      } else {
        result = makeNeg(0x12, 'SFNS: Sub-function 0x29 hỗ trợ trong lab: 0x00, 0x01, 0x08.');
      }
    } else if (sid === 0x22) {
      if (bytes.length < 3 || (bytes.length - 1) % 2 !== 0) {
        result = makeNeg(0x13, 'IMLOIF: 0x22 ReadDataByIdentifier cần N cặp 2-byte DID (ví dụ: 22 F1 90 hoặc 22 F1 90 F1 86).');
      } else {
        const outPayload: number[] = [];
        const supportedDids: string[] = [];
        const skippedDids: string[] = [];
        for (let i = 1; i < bytes.length; i += 2) {
          const did = (bytes[i] << 8) | bytes[i + 1];
          const didHex = `0x${did.toString(16).toUpperCase().padStart(4, '0')}`;
          if (did === 0xf190) {
            outPayload.push(0xf1, 0x90, ...parseHex(ecu.vinHex));
            supportedDids.push(didHex);
          } else if (did === 0xf186) {
            outPayload.push(0xf1, 0x86, ecu.session);
            supportedDids.push(didHex);
          } else {
            skippedDids.push(didHex);
          }
        }
        if (outPayload.length === 0) {
          result = makeNeg(
            0x31,
            `ROOR: Không có DID nào được hỗ trợ trong [${skippedDids.join(', ')}] (thử F1 90 hoặc F1 86). [SWS_Dcm_00438]: chỉ trả 0x31 khi tất cả DID đều không hợp lệ.`
          );
        } else {
          const skipNote =
            skippedDids.length > 0
              ? ` Đã bỏ qua DID không hỗ trợ (${skippedDids.join(', ')}) theo [SWS_Dcm_00438].`
              : '';
          result = makePos(
            outPayload,
            `Đọc thành công ${supportedDids.join(' + ')} (0x22 hỗ trợ ghép nhiều DID).${skipNote}`
          );
        }
      }
    } else if (sid === 0x2e) {
      if (isStrictOem && ecu.session === 0x01) {
        result = makeNeg(
          0x7f,
          'SNSIAS [Chính sách OEM Strict]: Nhiều OEM khóa ghi DID ở Default Session. Theo chuẩn ISO 14229-1, $2E VẪN có thể bật ở Default Session (chuyển sang mode ISO Standard để kiểm chứng!).'
        );
      } else if (bytes.length < 4) {
        result = makeNeg(0x13, 'IMLOIF: Cần SID 0x2E + 2B DID + ít nhất 1 byte dữ liệu.');
      } else if (isStrictOem && !ecu.securityUnlocked && !ecu.authenticated) {
        result = makeNeg(0x33, 'SAD [Chính sách OEM Strict]: Ghi DID 0xF190 yêu cầu Security (0x27) hoặc Auth (0x29).');
      } else {
        const did = (bytes[1] << 8) | bytes[2];
        if (did === 0xf190) {
          setEcu((prev) => ({ ...prev, vinHex: fmtHex(bytes.slice(3)) }));
          result = makePos(
            [0xf1, 0x90],
            `Ghi DID 0xF190 (VIN) thành công trong Session 0x0${ecu.session} (${isStrictOem ? 'OEM Strict: đã qua bảo mật' : 'ISO 14229 Base: cho phép ở Default Session'}).`
          );
        } else {
          result = makeNeg(0x31, 'ROOR: Lab hỗ trợ ghi DID 0xF190.');
        }
      }
    } else if (sid === 0x19) {
      if (bytes.length < 2) {
        result = makeNeg(0x13, 'IMLOIF: 0x19 ReadDTCInformation cần byte Sub-Function.');
      } else if (subVal === 0x01 || subVal === 0x02) {
        if (bytes.length !== 3) {
          result = makeNeg(0x13, `IMLOIF: 0x19 0${subVal} yêu cầu đúng 3 bytes (19 0${subVal} <DTCStatusMask>).`);
        } else {
          const mask = bytes[2];
          const matched = ecu.dtcList.filter((d) => (d.status & mask) !== 0);
          if (subVal === 0x01) {
            result = makePos(
              [0x01, 0xff, 0x01, (matched.length >> 8) & 0xff, matched.length & 0xff],
              `reportNumberOfDTCByStatusMask (Mask 0x${mask.toString(16).toUpperCase().padStart(2, '0')}): khớp ${matched.length} DTC.`
            );
          } else {
            const payload = [0x02, 0xff, ...matched.flatMap((d) => [...d.code, d.status])];
            result = makePos(payload, `reportDTCByStatusMask: trả về ${matched.length} cặp [DTC 3B + Status 1B].`);
          }
        }
      } else if (subVal === 0x0a) {
        const payload = [0x0a, 0xff, ...ecu.dtcList.flatMap((d) => [...d.code, d.status])];
        result = makePos(payload, `reportSupportedDTC: ${ecu.dtcList.length} DTC cấu hình trong Dem.`);
      } else {
        result = makeNeg(0x12, 'SFNS: Lab mô phỏng sub-function 0x01, 0x02, 0x0A (xem đủ 27 sub-function ở tab Danh mục).');
      }
    } else if (sid === 0x14) {
      if (bytes.length < 4 || bytes.length > 5) {
        result = makeNeg(0x13, 'IMLOIF: 0x14 ClearDiagnosticInformation cần 3 bytes groupOfDTC [+1B MemorySelection ở bản 2020].');
      } else {
        const groupOfDtc = (bytes[1] << 16) | (bytes[2] << 8) | bytes[3];
        const isAllGroup = groupOfDtc === 0xffffff;
        const isPowertrainGroup = groupOfDtc === 0xffff33;
        const matchesDtc = (code: [number, number, number]) => {
          if (isAllGroup) return true;
          if (isPowertrainGroup) return (code[0] & 0xc0) === 0x00;
          return code[0] === bytes[1] && code[1] === bytes[2] && code[2] === bytes[3];
        };
        const matchedCount = ecu.dtcList.filter((d) => matchesDtc(d.code)).length;
        if (matchedCount === 0 && !isAllGroup && !isPowertrainGroup) {
          result = makeNeg(
            0x31,
            `ROOR: groupOfDTC 0x${groupOfDtc.toString(16).toUpperCase().padStart(6, '0')} không khớp DTC hay nhóm hợp lệ (thử FF FF FF, FF FF 33 hoặc C1 00 87 / 01 15 16).`
          );
        } else {
          // [SWS_Dem_00385]: ClearDTC reset status byte về 0x50 (bit 4 TNCSLC = 1, bit 6 TNCTOC = 1) chỉ cho các DTC khớp groupOfDTC
          setEcu((prev) => ({
            ...prev,
            dtcList: prev.dtcList.map((d) => (matchesDtc(d.code) ? { ...d, status: 0x50 } : d)),
          }));
          result = makePos(
            [],
            `CDTCI (0x14): Dem_ClearDTC(0x${groupOfDtc.toString(16).toUpperCase().padStart(6, '0')}) đã xóa ${matchedCount} DTC khớp nhóm về Status=0x50 (bit4=TNCSLC, bit6=TNCTOC) theo [SWS_Dem_00385].`
          );
        }
      }
    } else if (sid === 0x85) {
      if (ecu.session === 0x01) {
        result = makeNeg(0x7f, 'SNSIAS: ControlDTCSetting (0x85) thuộc nhóm Non-Default Session.');
      } else if (isStrictOem && ecu.session !== 0x03) {
        result = makeNeg(0x7f, 'SNSIAS [Chính sách OEM Strict]: Chỉ bật 0x85 trong Extended Session (0x03).');
      } else if (subVal === 0x01 || subVal === 0x02) {
        setEcu((prev) => ({ ...prev, dtcSettingOn: subVal === 0x01 }));
        result = makePos([subVal], `Dem DTC storage = ${subVal === 0x01 ? 'ON' : 'OFF'}.`);
      } else {
        result = makeNeg(0x12, 'SFNS: Chỉ hỗ trợ 0x01 (ON) hoặc 0x02 (OFF).');
      }
    } else if (sid === 0x31) {
      if (bytes.length < 4) {
        result = makeNeg(0x13, 'IMLOIF: 0x31 RoutineControl cần ít nhất 4 bytes (31 <SubFunc> <RID_Hi> <RID_Lo>).');
      } else if (![0x01, 0x02, 0x03].includes(subVal)) {
        result = makeNeg(0x12, 'SFNS: Sub-Function hợp lệ cho 0x31 là 0x01 (Start), 0x02 (Stop), 0x03 (RequestResults).');
      } else {
        const rid = (bytes[2] << 8) | bytes[3];
        if (rid === 0xff00 || rid === 0x0202) {
          if (isStrictOem && ecu.session === 0x01) {
            result = makeNeg(0x7f, 'SNSIAS [OEM Strict]: Routine nạp Flash bị chặn ở Default Session.');
          } else if (isStrictOem && !ecu.securityUnlocked && !ecu.authenticated) {
            result = makeNeg(0x33, 'SAD: Routine bảo mật (0xFF00/0x0202) yêu cầu mở khóa 0x27 hoặc 0x29.');
          } else {
            result = makePos(
              [subVal, bytes[2], bytes[3], 0x00],
              `Routine 0x${rid.toString(16).toUpperCase().padStart(4, '0')} (${rid === 0xff00 ? 'EraseMemory' : 'CheckMemory'}) thực thi thành công (Status=0x00 OK).`
            );
          }
        } else {
          result = makeNeg(0x31, `ROOR: RID 0x${rid.toString(16).toUpperCase().padStart(4, '0')} không cấu hình (thử FF 00 hoặc 02 02).`);
        }
      }
    } else if (sid === 0x34) {
      if (ecu.session !== 0x02) {
        result = makeNeg(0x7f, 'SNSIAS: RequestDownload (0x34) thiết kế cho Programming Session (0x02).');
      } else if (!ecu.securityUnlocked && !ecu.authenticated) {
        result = makeNeg(0x33, 'SAD: Phải mở khóa SecurityAccess (0x27) hoặc Authentication (0x29) trước khi nạp!');
      } else if (bytes.length < 5) {
        result = makeNeg(0x13, 'IMLOIF: 0x34 cần dataFormatIdentifier + ALFID + MemAddress + MemSize.');
      } else {
        setEcu((prev) => ({ ...prev, downloadActive: true, fileTransferActive: false, expectedBlockSeq: 1 }));
        result = makePos([0x20, 0x04, 0x02], 'Chấp nhận Download: MaxNumberOfBlockLength = 0x0402 (1026 bytes).');
      }
    } else if (sid === 0x38) {
      if (ecu.session === 0x01) {
        result = makeNeg(0x7f, 'SNSIAS: RequestFileTransfer (0x38) yêu cầu Non-Default Session.');
      } else if (bytes.length < 4) {
        result = makeNeg(0x13, 'IMLOIF: 0x38 cần <modeOfOperation> <filePathLen 2B> <filePath...>.');
      } else {
        const mode = bytes[1];
        if (mode < 0x01 || mode > 0x06) {
          result = makeNeg(
            0x31,
            `ROOR: modeOfOperation = 0x${mode.toString(16).toUpperCase().padStart(2, '0')} không hợp lệ (chỉ 0x01..0x06). Chú ý: 0x38 KHÔNG có Sub-Function Byte nên đặt Bit 7 (như 0x81) sẽ bị trả NRC 0x31!`
          );
        } else {
          setEcu((prev) => ({ ...prev, fileTransferActive: mode !== 0x02, downloadActive: false, expectedBlockSeq: 1 }));
          result = makePos([mode, 0x02, 0x04, 0x00, 0x00], `0x38 RequestFileTransfer mode 0x0${mode} sẵn sàng (hỗ trợ 0x36/0x37 tiếp theo).`);
        }
      }
    } else if (sid === 0x36) {
      if (ecu.session === 0x01) {
        result = makeNeg(0x7f, 'SNSIAS: TransferData (0x36) chỉ chạy ở Non-Default Session.');
      } else if (!ecu.downloadActive && !ecu.fileTransferActive) {
        result = makeNeg(0x24, 'RSE: Phải gọi RequestDownload (0x34) hoặc RequestFileTransfer (0x38) trước TransferData (0x36)!');
      } else if (bytes.length < 3) {
        result = makeNeg(0x13, 'IMLOIF: Cần ít nhất 36 <SeqCounter> <Data...>.');
      } else if (bytes[1] !== ecu.expectedBlockSeq) {
        result = makeNeg(
          0x73,
          `WBSC: Sai BlockSequenceCounter! Nhận 0x${bytes[1].toString(16).toUpperCase().padStart(2, '0')}, kỳ vọng 0x${ecu.expectedBlockSeq.toString(16).toUpperCase().padStart(2, '0')}.`
        );
      } else {
        const nextSeq = ecu.expectedBlockSeq === 0xff ? 0x00 : ecu.expectedBlockSeq + 1;
        setEcu((prev) => ({ ...prev, expectedBlockSeq: nextSeq }));
        result = makePos([bytes[1]], `Đã ghi Block #${bytes[1]} thành công.`);
      }
    } else if (sid === 0x37) {
      if (!ecu.downloadActive && !ecu.fileTransferActive) {
        result = makeNeg(0x24, 'RSE: Không có phiên transfer nào đang mở để kết thúc.');
      } else {
        setEcu((prev) => ({ ...prev, downloadActive: false, fileTransferActive: false, expectedBlockSeq: 1 }));
        result = makePos([], 'RequestTransferExit (0x37) hoàn tất.');
      }
    } else if (sid === 0x11) {
      if (bytes.length !== 2) {
        result = makeNeg(0x13, 'IMLOIF: 0x11 ECUReset cần đúng 2 bytes.');
      } else if (isStrictOem && ecu.session === 0x01) {
        result = makeNeg(
          0x7f,
          'SNSIAS [OEM Strict]: OEM từ chối ECUReset trong Default Session. Theo chuẩn ISO 14229-1, nhà sản xuất có thể bật 0x11 ở Default Session.'
        );
      } else if (![0x01, 0x02, 0x03].includes(subVal)) {
        result = makeNeg(0x12, 'SFNS: ResetType chuẩn gồm 01 (Hard), 02 (KeyOffOn), 03 (Soft).');
      } else {
        setEcu((prev) => ({
          ...INITIAL_ECU,
          vinHex: prev.vinHex,
          dtcList: prev.dtcList,
        }));
        result = makePos([subVal], 'ECU gửi 0x51 trước rồi thực hiện Reset → về Default Session (0x01), khóa Security/Auth.');
      }
    } else {
      result = makeNeg(
        0x11,
        `SNS: SID 0x${sid.toString(16).toUpperCase().padStart(2, '0')} không hỗ trợ trong Simulator lab (xem đủ 27 SID ở tab Spec 27 Dịch vụ).`
      );
    }

    setHistory((prev) => [result, ...prev].slice(0, 14));
  };

  const launchInSimulator = (hexCmd: string) => {
    setReqInput(hexCmd);
    setTab('simulator');
    sendUdsRequest(hexCmd);
  };

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    return ALL_UDS_SERVICES.filter((s) => {
      if (editionFilter === '2020' && s.isoEdition !== '2020 Only' && s.isoEdition !== '2013 / 2020') {
        return false;
      }
      if (editionFilter === 'WITHDRAWN' && s.isoEdition !== '2006 / 2013 (Withdrawn in 2020)') {
        return false;
      }
      if (!q) return true;
      return (
        s.sid.toLowerCase().includes(q) ||
        s.mnemonic.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.unit.toLowerCase().includes(q) ||
        s.notes.toLowerCase().includes(q)
      );
    });
  }, [serviceSearch, editionFilter]);

  const activeService: FullUdsService = useMemo(() => {
    return (
      ALL_UDS_SERVICES.find((s) => s.sid === selectedSid) ||
      filteredServices[0] ||
      ALL_UDS_SERVICES[0]
    );
  }, [selectedSid, filteredServices]);

  const filteredNrcs = ALL_UDS_NRCS.filter(
    (n) =>
      !nrcFilter.trim() ||
      n.code.toLowerCase().includes(nrcFilter.toLowerCase()) ||
      n.mnemonic.toLowerCase().includes(nrcFilter.toLowerCase()) ||
      n.description.toLowerCase().includes(nrcFilter.toLowerCase()) ||
      n.typicalTrigger.toLowerCase().includes(nrcFilter.toLowerCase())
  );

  const subByteVal = Number.parseInt(subByteInput, 16) || 0;
  const subSuppressBit = (subByteVal & 0x80) !== 0;
  const subStorageBit = (subByteVal & 0x40) !== 0;
  const subCleanVal = subByteVal & 0x7f;

  const editionBadgeClass = (ed: IsoEditionStatus) => {
    if (ed === '2020 Only') return 'teal';
    if (ed === '2013 / 2020') return 'blue';
    if (ed === '2006 / 2013 (Withdrawn in 2020)') return 'crimson';
    return '';
  };

  return (
    <div>
      <div className="page-header">
        <h1>UDS Studio (ISO 14229-1 · 2013 &amp; 2020 Spec Workbench)</h1>
        <p>
          Tài liệu đặc tả trực quan từng byte khung <strong>ISO 14229-1</strong> cho toàn bộ{' '}
          <strong>27 dịch vụ UDS</strong>, bảng 27 sub-functions của <code>0x19</code> +{' '}
          <strong>8-bit DTC Status Mask</strong>, tham số timing <code>P2 / P2* / S3</code>, và phòng lab giả lập ECU phân tách rõ chuẩn ISO vs cấu hình OEM.
        </p>
      </div>

      <div className="tab-bar">
        <button type="button" className={`tab-btn ${tab === 'catalog' ? 'active' : ''}`} onClick={() => setTab('catalog')}>
          1. Đặc tả chi tiết 27 Dịch vụ UDS &amp; Timing
        </button>
        <button type="button" className={`tab-btn ${tab === 'simulator' ? 'active' : ''}`} onClick={() => setTab('simulator')}>
          2. Simulator ECU UDS (ISO Base vs OEM Strict)
        </button>
        <button type="button" className={`tab-btn ${tab === 'nrc' ? 'active' : ''}`} onClick={() => setTab('nrc')}>
          3. Giải mã Sub-Function (0x80), Thứ tự ưu tiên &amp; Bảng NRC
        </button>
      </div>

      {tab === 'catalog' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`tab-btn ${catalogSubTab === 'inspector' ? 'active' : ''}`}
                onClick={() => setCatalogSubTab('inspector')}
              >
                Spec Sheet từng SID (27 SIDs)
              </button>
              <button
                type="button"
                className={`tab-btn ${catalogSubTab === 'matrix' ? 'active' : ''}`}
                onClick={() => setCatalogSubTab('matrix')}
              >
                Ma trận Năng lực 27 SIDs &amp; Coverage (§2/§4)
              </button>
              <button
                type="button"
                className={`tab-btn ${catalogSubTab === 'dtc19' ? 'active' : ''}`}
                onClick={() => setCatalogSubTab('dtc19')}
              >
                0x19 ReadDTC (27 SubFuncs) &amp; 8-bit Status Mask
              </button>
              <button
                type="button"
                className={`tab-btn ${catalogSubTab === 'timing' ? 'active' : ''}`}
                onClick={() => setCatalogSubTab('timing')}
              >
                Timing (P2 · P2* · S3) &amp; Session State Reset
              </button>
            </div>
          </div>

          {catalogSubTab === 'inspector' ? (
            <div className="uds-master-detail">
              {/* Left Sticky Navigation Rail */}
              <div className="uds-service-rail">
                <div style={{ position: 'relative', marginBottom: 8 }}>
                  <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--ink-subtle)' }} />
                  <input
                    type="search"
                    className="input"
                    style={{ width: '100%', paddingLeft: 30, fontSize: '0.82rem' }}
                    placeholder="Tìm SID (0x29), tên, từ khóa..."
                    value={serviceSearch}
                    onChange={(e) => setServiceSearch(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
                  {(
                    [
                      { id: 'ALL', label: 'Tất cả (27)' },
                      { id: '2020', label: '2013·2020' },
                      { id: 'WITHDRAWN', label: 'Bỏ ở 2020' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`btn ${editionFilter === f.id ? 'primary' : ''}`}
                      style={{ fontSize: '0.72rem', padding: '3px 8px' }}
                      onClick={() => setEditionFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {UNIT_ORDER.map((unit) => {
                  const items = filteredServices.filter((s) => s.unit === unit);
                  if (items.length === 0) return null;
                  return (
                    <div key={unit}>
                      <div className="uds-rail-group-title">
                        {unit} ({items.length})
                      </div>
                      {items.map((s) => (
                        <button
                          key={s.sid}
                          type="button"
                          className={`uds-rail-item ${activeService.sid === s.sid ? 'active' : ''}`}
                          onClick={() => setSelectedSid(s.sid)}
                        >
                          <span className="uds-sid-pill">{s.sid}</span>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: '0.83rem', fontWeight: 700, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {s.name}
                            </div>
                            <div style={{ display: 'flex', gap: 4, marginTop: 2, flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '0.68rem', color: 'var(--ink-subtle)', fontFamily: 'var(--font-mono)' }}>{s.mnemonic}</span>
                              {s.hasSubFunction ? <span className="badge violet" style={{ fontSize: '0.64rem', padding: '0 5px' }}>Sub</span> : null}
                              {s.defaultSession ? <span className="badge blue" style={{ fontSize: '0.64rem', padding: '0 5px' }}>Def</span> : null}
                              {s.isoEdition === '2020 Only' ? <span className="badge teal" style={{ fontSize: '0.64rem', padding: '0 5px' }}>2020</span> : null}
                              {s.isoEdition.includes('Withdrawn') ? <span className="badge crimson" style={{ fontSize: '0.64rem', padding: '0 5px' }}>Withdrawn</span> : null}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>

              {/* Right Detailed Specification Sheet */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="card">
                  <div className="card-header" style={{ marginBottom: 10 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <code style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--blue)' }}>{activeService.sid}</code>
                        <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{activeService.name}</h2>
                        <span className="badge">{activeService.mnemonic}</span>
                        <span className={`badge ${editionBadgeClass(activeService.isoEdition)}`}>
                          ISO {activeService.isoEdition}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.83rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                        Nhóm chức năng: <strong>{activeService.unit}</strong> · Địa chỉ áp dụng: <strong>{activeService.addressing}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => launchInSimulator(activeService.exampleTx.split('→')[0].trim().split('(')[0].trim())}
                    >
                      Thử trên Simulator <ArrowRight size={14} />
                    </button>
                  </div>

                  {/* Capability & Session Matrix */}
                  <div className="grid-4" style={{ gap: 8, marginBottom: 14 }}>
                    <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: '0.71rem', color: 'var(--ink-subtle)', fontWeight: 700 }}>Default Session (0x01)</div>
                      <div style={{ fontWeight: 700, fontSize: '0.86rem', color: activeService.sessionMatrix.defaultSess === 'ISO Yes' ? 'var(--teal)' : activeService.sessionMatrix.defaultSess === 'OEM Config' ? 'var(--amber)' : 'var(--ink-muted)' }}>
                        {activeService.sessionMatrix.defaultSess}
                      </div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: '0.71rem', color: 'var(--ink-subtle)', fontWeight: 700 }}>Extended / Prog (0x03 / 0x02)</div>
                      <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                        Ext: {activeService.sessionMatrix.extendedSess ? '✓' : '✗'} · Prog: {activeService.sessionMatrix.programmingSess ? '✓' : '✗'}
                      </div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: '0.71rem', color: 'var(--ink-subtle)', fontWeight: 700 }}>Sub-Function Byte (Bit 7 SPRMIB)</div>
                      <div style={{ fontWeight: 700, fontSize: '0.86rem', color: activeService.hasSubFunction ? 'var(--violet)' : 'var(--crimson)' }}>
                        {activeService.hasSubFunction ? 'Có (Hỗ trợ 0x80)' : 'Không (Data Param)'}
                      </div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: '0.71rem', color: 'var(--ink-subtle)', fontWeight: 700 }}>ResponseOnEvent (0x86)</div>
                      <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                        {activeService.roeAllowed ? '✓ Dùng được trong RoE' : '✗ Không dùng trong RoE'}
                      </div>
                    </div>
                  </div>

                  {/* Frame Diagrams */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 14 }}>
                    <div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Layers size={14} /> Cấu trúc khung Request (Tester → ECU)
                      </div>
                      <div className="uds-byte-strip">
                        {activeService.reqFrames.map((f, idx) => (
                          <div key={idx} className={`uds-byte-box ${f.kind}`}>
                            <span className="uds-byte-label">{f.bytePos}</span>
                            <span className="uds-byte-val">{f.name}</span>
                            <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>{f.detail}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 6 }}>
                        Cấu trúc Positive Response (ECU → Tester · SID + 0x40)
                      </div>
                      <div className="uds-byte-strip">
                        {activeService.posFrames.map((f, idx) => (
                          <div key={idx} className={`uds-byte-box ${f.kind}`}>
                            <span className="uds-byte-label">{f.bytePos}</span>
                            <span className="uds-byte-val">{f.name}</span>
                            <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>{f.detail}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Concrete Wire Example */}
                  <div className="callout teal" style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 4 }}>Ví dụ bản tin thực tế (Wire Hex):</div>
                    <div className="mono" style={{ fontSize: '0.84rem' }}>
                      <strong>Tx:</strong> {activeService.exampleTx}
                    </div>
                    <div className="mono" style={{ fontSize: '0.84rem', marginBottom: 4 }}>
                      <strong>Rx:</strong> {activeService.exampleRx}
                    </div>
                    <div style={{ fontSize: '0.82rem' }}>{activeService.exampleNote}</div>
                  </div>

                  {/* ISO vs OEM & AUTOSAR Dcm */}
                  <div className="grid-2" style={{ gap: 10 }}>
                    <div className="callout blue" style={{ margin: 0 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 3, display: 'flex', alignItems: 'center', gap: 5 }}>
                        <Scale size={14} /> Chuẩn ISO 14229-1 vs Chính sách OEM
                      </div>
                      <div style={{ fontSize: '0.82rem' }}>{activeService.isoVsOemPolicy}</div>
                    </div>
                    <div className="callout amber" style={{ margin: 0 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 3, display: 'flex', alignItems: 'center', gap: 5 }}>
                        <Cpu size={14} /> Luồng xử lý AUTOSAR Dcm &amp; Lưu ý kỹ thuật
                      </div>
                      <div className="mono" style={{ fontSize: '0.76rem', marginBottom: 4 }}>{activeService.autosarDcm}</div>
                      <div style={{ fontSize: '0.81rem' }}>{activeService.notes}</div>
                    </div>
                  </div>
                </div>

                {/* 4-Layer AUTOSAR Classic Execution Path for Selected SID */}
                <div className="card">
                  <div className="card-header" style={{ marginBottom: 10 }}>
                    <h3 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Layers size={16} /> Ánh xạ qua các Layer của AUTOSAR Classic ({activeService.sid} {activeService.mnemonic})
                    </h3>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button type="button" className="btn" onClick={() => jumpToSpec('layered-arch', 14)}>
                        Doc ID 53 p.14
                      </button>
                      <button type="button" className="btn primary" onClick={() => openArch('diagstack-uds')}>
                        Mở Tab Kiến trúc AUTOSAR <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="grid-4" style={{ gap: 8 }}>
                    {getAutosarLayerChain(activeService.sid).map((step) => (
                      <div
                        key={step.tier}
                        style={{
                          padding: 10,
                          borderRadius: 8,
                          border: '1px solid var(--border)',
                          background: 'var(--surface-alt)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 4,
                        }}
                      >
                        <span className={`badge ${step.badgeClass}`} style={{ alignSelf: 'flex-start', fontSize: '0.7rem' }}>
                          {step.tier}
                        </span>
                        <strong className="mono" style={{ fontSize: '0.78rem', lineHeight: 1.3 }}>
                          {step.modules}
                        </strong>
                        <span style={{ fontSize: '0.77rem', color: 'var(--ink-muted)', lineHeight: 1.4 }}>
                          {step.action}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Sub-Functions or Mode Parameters Table */}
                {activeService.subParams && activeService.subParams.length > 0 ? (
                  <div className="card">
                    <div className="card-header">
                      <h3 className="card-title">{activeService.subParamHeading || 'Tham số / Sub-Functions chuẩn ISO 14229-1'}</h3>
                    </div>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Giá trị Hex</th>
                            <th>Tên chuẩn ISO / Ký hiệu</th>
                            <th>Chức năng &amp; Ngữ cảnh sử dụng</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeService.subParams.map((sp) => (
                            <tr key={sp.code}>
                              <td><code style={{ fontWeight: 700 }}>{sp.code}</code></td>
                              <td><code>{sp.name}</code></td>
                              <td style={{ fontSize: '0.83rem' }}>{sp.detail}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}

                {/* If 0x19 selected, link directly to all 27 subfunctions */}
                {activeService.sid === '0x19' ? (
                  <div className="card">
                    <div className="card-header">
                      <h3 className="card-title">Danh sách 27 Sub-Function của 0x19 ReadDTCInformation</h3>
                      <button type="button" className="btn" onClick={() => setCatalogSubTab('dtc19')}>
                        Mở Lab 8-bit DTC Status Mask →
                      </button>
                    </div>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>SubFunc</th>
                            <th>Tên chuẩn</th>
                            <th>Tham số Request</th>
                            <th>Mô tả</th>
                          </tr>
                        </thead>
                        <tbody>
                          {READ_DTC_SUBFUNCTIONS.slice(0, 12).map((sf) => (
                            <tr key={sf.sub}>
                              <td><code>{sf.sub}</code></td>
                              <td><code>{sf.name}</code></td>
                              <td className="mono" style={{ fontSize: '0.76rem' }}>{sf.reqParams}</td>
                              <td style={{ fontSize: '0.81rem' }}>{sf.notes}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}

                {/* Applicable NRCs */}
                <div className="card">
                  <div className="card-header" style={{ marginBottom: 8 }}>
                    <h3 className="card-title">Các mã NRC áp dụng cho {activeService.sid} {activeService.name}</h3>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {activeService.applicableNrcs.map((nrc) => (
                      <span key={nrc} className="badge crimson">
                        {nrc}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {catalogSubTab === 'matrix' ? (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Bảng Năng lực Toàn diện 27 Dịch vụ UDS (ISO 14229-1 &amp; AUTOSAR Dcm R25-11)</h2>
                <span className="badge teal">{ALL_UDS_SERVICES.length} / 27 SIDs Mapped</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>SID · Tên</th>
                      <th>Wire Request Layout</th>
                      <th>ISO Edition &amp; AUTOSAR Dcm Ref</th>
                      <th>Configured Access</th>
                      <th>Coverage Status</th>
                      <th>Thực hành</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ALL_UDS_SERVICES.map((svc) => {
                      const isInteractiveCore = [
                        '0x10', '0x11', '0x14', '0x19', '0x22', '0x27', '0x28', '0x29',
                        '0x2E', '0x31', '0x34', '0x35', '0x36', '0x37', '0x38', '0x3E', '0x85',
                      ].includes(svc.sid);
                      return (
                        <tr key={svc.sid}>
                          <td>
                            <code>{svc.sid}</code> <strong>{svc.mnemonic}</strong>
                            <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{svc.name}</div>
                          </td>
                          <td><code style={{ fontSize: '0.74rem' }}>{svc.requestLayout}</code></td>
                          <td style={{ fontSize: '0.77rem' }}>
                            <span className={`badge ${svc.isoEdition.includes('Withdrawn') ? 'crimson' : 'blue'}`}>
                              {svc.isoEdition}
                            </span>
                            <div style={{ marginTop: 2 }}>{svc.autosarDcm}</div>
                          </td>
                          <td style={{ fontSize: '0.76rem' }}>
                            Default: {svc.sessionMatrix.defaultSess} · Ext: {svc.sessionMatrix.extendedSess ? 'Yes' : 'No'} · Prog: {svc.sessionMatrix.programmingSess ? 'Yes' : 'No'}
                          </td>
                          <td>
                            <span className={`badge ${isInteractiveCore ? 'teal' : 'amber'}`}>
                              {isInteractiveCore ? 'Interactive Simulator' : 'Worked Example / Ref'}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn"
                              style={{ padding: '2px 8px', fontSize: '0.74rem' }}
                              onClick={() => launchInSimulator(svc.exampleTx)}
                            >
                              Thử {svc.sid}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {catalogSubTab === 'dtc19' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Giải mã 8-bit DTCStatusMask (ISO 14229-1 Annex D)</h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <code style={{ fontSize: '1rem', fontWeight: 800 }}>
                      DTCStatusMask = 0x{dtcMaskByte.toString(16).toUpperCase().padStart(2, '0')}
                    </code>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => launchInSimulator(`19 02 ${dtcMaskByte.toString(16).toUpperCase().padStart(2, '0')}`)}
                    >
                      Chạy 19 02 {dtcMaskByte.toString(16).toUpperCase().padStart(2, '0')} →
                    </button>
                  </div>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--ink-muted)', marginTop: 0 }}>
                  Bấm vào từng Bit để tổ hợp mặt nạ lọc DTC dùng trong <code>0x19 0x01 / 0x02 / 0x07 / 0x08</code> (thường dùng: <code>0x08</code> Confirmed, <code>0x09</code> Confirmed+TestFailed, <code>0xFF</code> Tất cả).
                </p>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Bit / Mask</th>
                        <th>Tên chuẩn ISO 14229-1</th>
                        <th>Hành vi khi Clear (0x14) &amp; New Cycle</th>
                        <th>Ý nghĩa kỹ thuật trong AUTOSAR Dem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {DTC_STATUS_BITS.map((b) => {
                        const active = (dtcMaskByte & (1 << b.bit)) !== 0;
                        return (
                          <tr
                            key={b.bit}
                            onClick={() => setDtcMaskByte((prev) => prev ^ (1 << b.bit))}
                            style={{ cursor: 'pointer', background: active ? 'var(--blue-soft)' : undefined }}
                          >
                            <td>
                              <span className={`badge ${active ? 'blue' : ''}`}>
                                Bit {b.bit} ({b.maskHex}) {active ? '✓' : ''}
                              </span>
                            </td>
                            <td><code>{b.name}</code></td>
                            <td style={{ fontSize: '0.78rem' }}>{b.resetOnNewCycle}</td>
                            <td style={{ fontSize: '0.82rem' }}>{b.meaning}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Toàn bộ {READ_DTC_SUBFUNCTIONS.length} Sub-Function của Service 0x19 ReadDTCInformation</h2>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>SubFunc</th>
                        <th>Tên chuẩn ISO 14229-1</th>
                        <th>Tham số Request</th>
                        <th>Phân nhóm / Bản 2020</th>
                        <th>Ý nghĩa &amp; Ứng dụng thực tế</th>
                      </tr>
                    </thead>
                    <tbody>
                      {READ_DTC_SUBFUNCTIONS.map((sf) => (
                        <tr key={sf.sub}>
                          <td><code>{sf.sub}</code></td>
                          <td><code>{sf.name}</code></td>
                          <td className="mono" style={{ fontSize: '0.77rem' }}>{sf.reqParams}</td>
                          <td>
                            <span className={`badge ${sf.scope.includes('Withdrawn') ? 'crimson' : sf.scope.includes('UserDef') ? 'teal' : 'blue'}`}>
                              {sf.scope}
                            </span>
                          </td>
                          <td style={{ fontSize: '0.82rem' }}>{sf.notes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : null}

          {catalogSubTab === 'timing' ? (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Clock size={17} /> Tham số Timing (ISO 14229-2) &amp; Quy tắc chuyển đổi Session
                </h2>
              </div>
              <div className="table-wrap" style={{ marginBottom: 14 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Tham số</th>
                      <th>Tầng áp dụng</th>
                      <th>Giá trị / Độ phân giải chuẩn</th>
                      <th>Ý nghĩa vận hành</th>
                    </tr>
                  </thead>
                  <tbody>
                    {UDS_TIMING_PARAMS.map((tp) => (
                      <tr key={tp.param}>
                        <td><code>{tp.param}</code></td>
                        <td>{tp.layer}</td>
                        <td><code>{tp.typicalRange}</code></td>
                        <td style={{ fontSize: '0.83rem' }}>{tp.meaning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="callout amber" style={{ margin: 0 }}>
                <strong>Quy tắc Reset trạng thái khi chuyển Session (ISO 14229-1 Session Handling):</strong>{' '}
                Khi quay về Default Session (<code>10 01</code> hoặc hết <code>S3_Server</code>), ECU <strong>bắt buộc</strong> khóa lại Security (<code>0x27</code>) &amp; Authentication (<code>0x29</code>), khôi phục CommunicationControl (<code>0x28</code>), dừng Periodic Transmission (<code>0x2A</code>), nhả InputOutputControl (<code>0x2F</code>), bật lại ControlDTCSetting (<code>0x85</code>) và tắt các RoE không lưu bền vững (<code>0x86</code> Bit 6 = 0). Khi chuyển giữa các Non-Default Session khác nhau (<code>0x03 → 0x02</code>), Security/Auth cũng tự khóa lại!
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === 'simulator' ? (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Terminal size={17} /> Bảng điều khiển Tester → ECU
              </h2>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setEcu(INITIAL_ECU);
                  setHistory([]);
                }}
              >
                <RotateCcw size={14} /> Reset ECU
              </button>
            </div>

            <div className="callout blue" style={{ marginBottom: 12, padding: '8px 10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 700 }}>
                <Scale size={14} /> Tính khách quan ISO 14229-1 vs Cấu hình OEM:
              </div>
              <div style={{ fontSize: '0.78rem', marginTop: 2 }}>
                ISO 14229-1 cho phép <code>$2E</code>, <code>$11</code>, <code>10 02</code> ở Default Session trừ khi OEM khóa trong Dcm. Chuyển đổi <strong>ECU Policy</strong> bên dưới để so sánh trực tiếp!
              </div>
            </div>

            <div className="grid-3" style={{ gap: 8, marginBottom: 12 }}>
              <div style={{ padding: 8, borderRadius: 8, background: 'var(--blue-soft)', border: '1px solid var(--blue-border)' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700 }}>Active Session</div>
                <code style={{ fontWeight: 700 }}>
                  0x0{ecu.session} ({sessionLabel(ecu.session)})
                </code>
              </div>
              <div
                style={{
                  padding: 8,
                  borderRadius: 8,
                  background: ecu.securityUnlocked || ecu.authenticated ? 'var(--teal-soft)' : 'var(--amber-soft)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ fontSize: '0.72rem', fontWeight: 700 }}>Sec (0x27) / Auth (0x29)</div>
                <code style={{ fontWeight: 700, fontSize: '0.76rem' }}>
                  {ecu.securityUnlocked ? 'SA:ON' : `SA:LOCK(${ecu.attempts}/3)`} · {ecu.authenticated ? 'PKI:AUTH' : 'PKI:NO'}
                </code>
              </div>
              <div style={{ padding: 8, borderRadius: 8, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700 }}>P2 / P2* / S3_Server Clocks</div>
                <code style={{ fontWeight: 700, fontSize: '0.74rem' }}>
                  P2=50ms · P2*=5000ms · S3={ecu.session === 0x01 ? 'OFF (Default)' : '5000ms (Active)'}
                </code>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
              <label style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <strong>ECU Policy:</strong>
                <select className="select" value={policy} onChange={(e) => setPolicy(e.target.value as PolicyProfile)}>
                  <option value="iso-base">ISO 14229-1 Base (Chuẩn khách quan)</option>
                  <option value="oem-strict">OEM Strict Policy (Khóa Session &amp; Sec)</option>
                </select>
              </label>

              <label style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <strong>Addressing:</strong>
                <select
                  className="select"
                  value={addrMode}
                  onChange={(e) => setAddrMode(e.target.value as 'Physical' | 'Functional (0x7DF)')}
                >
                  <option value="Physical">Physical (1-to-1)</option>
                  <option value="Functional (0x7DF)">Functional (Broadcast 0x7DF)</option>
                </select>
              </label>
            </div>

            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <input
                type="text"
                className="input mono"
                style={{ flex: 1 }}
                value={reqInput}
                placeholder="Nhập hex request, ví dụ: 10 03 hoặc 22 F1 90 F1 86"
                onChange={(e) => setReqInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') sendUdsRequest();
                }}
              />
              <button type="button" className="btn primary" onClick={() => sendUdsRequest()}>
                <Send size={15} /> Gửi Request
              </button>
            </div>

            <strong style={{ fontSize: '0.8rem', display: 'block', marginBottom: 6 }}>
              Kịch bản thử nhanh:
            </strong>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { label: '22 F1 90 F1 86 (Multi-DID)', cmd: '22 F1 90 F1 86' },
                { label: '19 02 08 (Read DTC)', cmd: '19 02 08' },
                { label: '14 FF FF FF (Clear DTC)', cmd: '14 FF FF FF' },
                { label: '2E F1 90 41 42 (Write VIN)', cmd: '2E F1 90 41 42' },
                { label: '10 03 (Extended)', cmd: '10 03' },
                { label: '10 83 (Suppress!)', cmd: '10 83' },
                { label: '85 02 (DTC Off)', cmd: '85 02' },
                { label: '29 08 (Auth Config)', cmd: '29 08' },
                { label: '29 01 00 AA BB (PKI OK)', cmd: '29 01 00 AA BB' },
                { label: '29 01 00 FF (Bad Sig 0x51)', cmd: '29 01 00 FF' },
                { label: '27 01 (Req Seed)', cmd: '27 01' },
                { label: `27 02 ${fmtHex(expectedKey)} (Valid Key)`, cmd: `27 02 ${fmtHex(expectedKey)}` },
                { label: '27 02 AA BB CC DD (Wrong Key)', cmd: '27 02 AA BB CC DD' },
                { label: '10 02 (Programming)', cmd: '10 02' },
                { label: '31 01 FF 00 (EraseMem)', cmd: '31 01 FF 00' },
                { label: '34 00 44 08 00 00 00 10 00 (ReqDL)', cmd: '34 00 44 08 00 00 00 10 00' },
                { label: '38 01 00 03 61 62 63 (ReqFile)', cmd: '38 01 00 03 61 62 63' },
                { label: '38 81 00 03 61 62 63 (No SPRMIB!)', cmd: '38 81 00 03 61 62 63' },
                { label: '36 01 DE AD BE EF (Block 1)', cmd: '36 01 DE AD BE EF' },
                { label: '37 (TransferExit)', cmd: '37' },
                { label: '3E 80 (TesterPresent)', cmd: '3E 80' },
                { label: '11 01 (HardReset)', cmd: '11 01' },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  className="btn"
                  style={{ fontSize: '0.73rem', padding: '4px 8px' }}
                  onClick={() => sendUdsRequest(b.cmd)}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Trace Hội thoại Tester ↔ Dcm (Mới nhất ở trên)</h2>
            </div>
            {history.length === 0 ? (
              <p style={{ color: 'var(--ink-muted)', margin: 0, fontSize: '0.88rem' }}>
                Thử bấm <code>2E F1 90 41 42</code> ở hai chế độ <strong>ISO 14229 Base</strong> và <strong>OEM Strict Policy</strong> để thấy rõ ranh giới giữa chuẩn ISO và cấu hình nhà sản xuất; hoặc thử <code>38 81 ...</code> để thấy vì sao <code>0x38</code> không có Bit 7 SuppressPositiveResponse!
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {history.map((h) => (
                  <div
                    key={h.id}
                    className={`callout ${
                      h.status === 'positive' ? 'teal' : h.status === 'negative' ? 'crimson' : 'amber'
                    }`}
                    style={{ margin: 0 }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
                      <span className="mono">{h.addrMode} · {h.policy === 'iso-base' ? 'ISO Base' : 'OEM Strict'}</span>
                      <span className="badge">
                        {h.status === 'positive' ? 'Positive (+0x40)' : h.status === 'negative' ? 'Negative (0x7F)' : 'Suppressed'}
                      </span>
                    </div>
                    <div className="mono" style={{ fontSize: '0.82rem' }}>
                      <strong>Tx:</strong> {h.reqHex}
                    </div>
                    <div className="mono" style={{ fontSize: '0.82rem', marginBottom: 4 }}>
                      <strong>Rx:</strong> {h.respHex}
                    </div>
                    <div style={{ fontSize: '0.81rem' }}>{h.note}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {tab === 'nrc' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Bộ giải mã Sub-Function Byte (Bit 7 SPRMIB &amp; Bit 6 StorageState cho $86)</h2>
            </div>
            <div className="grid-2" style={{ gap: 14, alignItems: 'center' }}>
              <label style={{ fontSize: '0.84rem' }}>
                <strong>Nhập giá trị Sub-Function Byte (Hex, ví dụ 03, 83, 41, C1):</strong>
                <input
                  type="text"
                  className="input mono"
                  style={{ marginTop: 6, maxWidth: 180 }}
                  value={subByteInput}
                  onChange={(e) => setSubByteInput(e.target.value)}
                />
              </label>
              <div className={`callout ${subSuppressBit ? 'amber' : 'teal'}`} style={{ margin: 0 }}>
                <strong>
                  Bit 7 = {subSuppressBit ? '1 (SUPPRESS POSITIVE RESPONSE)' : '0 (Gửi Positive Response bình thường)'}
                </strong>
                <div style={{ fontSize: '0.82rem', marginTop: 4 }}>
                  Sub-Function thực tế = <code>0x{subCleanVal.toString(16).toUpperCase().padStart(2, '0')}</code> ·{' '}
                  Với riêng <code>0x86 ResponseOnEvent</code>: Bit 6 = <code>{subStorageBit ? '1 (storeEvent bền vững)' : '0 (doNotStoreEvent)'}</code>, EventType = <code>0x{(subByteVal & 0x3f).toString(16).toUpperCase().padStart(2, '0')}</code>.{' '}
                  <strong>Lưu ý:</strong> Dịch vụ không có Sub-Function Byte (<code>$14, $22, $23, $24, $2A, $2E, $2F, $34..$38, $3D, $84</code>) KHÔNG dùng Bit 7!
                </div>
              </div>
            </div>
          </div>

          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Thứ tự ưu tiên đánh giá NRC (ISO 14229-1 §7.5)</h2>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>NRC</th>
                      <th>Bước kiểm tra Dcm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {NRC_PRIORITY_ORDER.map((r) => (
                      <tr key={r.order}>
                        <td><strong>{r.order}</strong></td>
                        <td>
                          <code>{r.nrc}</code> <span className="mono">({r.mnemonic})</span>
                        </td>
                        <td style={{ fontSize: '0.8rem' }}>
                          <strong>{r.stage}:</strong> {r.rule}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Physical vs Functional Addressing NRC Suppression</h2>
              </div>
              <div className="callout blue" style={{ marginBottom: 10 }}>
                <strong>Physical Addressing (1-to-1):</strong> ECU bắt buộc trả MỌI Negative Response <code>7F &lt;SID&gt; &lt;NRC&gt;</code>, kể cả khi Bit 7 SPRMIB = 1.
              </div>
              <div className="callout amber" style={{ margin: 0 }}>
                <strong>Functional Addressing (1-to-n, CAN ID 0x7DF):</strong> Để chống ngập bus khi broadcast, ISO 14229-1 bắt buộc ECU <strong>im lặng (suppress)</strong> 5 mã NRC:
                <div style={{ marginTop: 6 }}>
                  <code>0x11 SNS</code> · <code>0x12 SFNS</code> · <code>0x31 ROOR</code> · <code>0x7E SFNSIAS</code> · <code>0x7F SNSIAS</code>
                </div>
                <div style={{ fontSize: '0.8rem', marginTop: 6 }}>
                  Các NRC lỗi dữ liệu/bảo mật khác (như <code>0x13</code>, <code>0x22</code>, <code>0x33</code>, <code>0x78</code>...) vẫn được trả về bình thường.
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <ShieldAlert size={17} /> Bảng tra cứu {ALL_UDS_NRCS.length} mã Negative Response Code (ISO 14229-1:2013 &amp; 2020)
              </h2>
              <input
                type="search"
                className="input"
                style={{ maxWidth: 280 }}
                placeholder="Lọc mã hex, tên NRC hoặc 2020..."
                value={nrcFilter}
                onChange={(e) => setNrcFilter(e.target.value)}
              />
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>NRC Hex</th>
                    <th>Mnemonic</th>
                    <th>Nhóm</th>
                    <th>0x7DF Suppress?</th>
                    <th>Tên chuẩn</th>
                    <th>Tình huống kích hoạt trong Dcm</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredNrcs.map((n) => (
                    <tr key={n.code}>
                      <td><code style={{ fontWeight: 700, color: 'var(--crimson)' }}>{n.code}</code></td>
                      <td><code>{n.mnemonic}</code></td>
                      <td>
                        <span
                          className={`badge ${
                            n.category === 'General & Format'
                              ? 'blue'
                              : n.category.includes('2020')
                                ? 'teal'
                                : 'amber'
                          }`}
                        >
                          {n.category}
                        </span>
                      </td>
                      <td>
                        {n.functionalSuppressed ? (
                          <span className="badge amber">Suppress</span>
                        ) : (
                          <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>Send</span>
                        )}
                      </td>
                      <td><strong>{n.description}</strong></td>
                      <td style={{ fontSize: '0.82rem' }}>{n.typicalTrigger}</td>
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
