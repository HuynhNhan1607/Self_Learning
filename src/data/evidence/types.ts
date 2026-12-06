import type { SpecDocId } from '../comstack/types';
import type { PlannedStackId, StackId } from '../../registry/stacks';

export type EpistemicKind =
  | 'standard-requirement'
  | 'configurable-behavior'
  | 'example-configuration'
  | 'measurement';

export const EPISTEMIC_LABELS: Record<
  EpistemicKind,
  { label: string; short: string; badge: 'blue' | 'violet' | 'amber' | 'teal'; meaning: string }
> = {
  'standard-requirement': {
    label: 'Standard Requirement',
    short: 'STD REQ',
    badge: 'blue',
    meaning: 'Bắt buộc bởi chuẩn AUTOSAR [SWS_*] / [PRS_*] hoặc ISO — không phụ thuộc dự án.',
  },
  'configurable-behavior': {
    label: 'Configurable Behavior',
    short: 'CFG PARAM',
    badge: 'violet',
    meaning: 'Hành vi do ECUC ARXML quy định trên từng ECU (vd: DemDebounceBehavior, TxMode, BS).',
  },
  'example-configuration': {
    label: 'Example Configuration',
    short: 'FIXTURE',
    badge: 'amber',
    meaning: 'Giá trị giả lập dùng riêng cho bài tập (CAN ID 0x321, DataID 0x1234, 10 ms task).',
  },
  measurement: {
    label: 'Measurement',
    short: 'TRACE',
    badge: 'teal',
    meaning: 'Quan sát đo đạc hoặc timestamp từ bus CAN / debugger log với độ bất định rõ ràng.',
  },
};

export type CoverageStatus = 'checked-exercise' | 'worked-example' | 'reference-entry';

export const COVERAGE_BADGES: Record<
  CoverageStatus,
  { label: string; badge: 'teal' | 'blue' | 'amber' }
> = {
  'checked-exercise': { label: 'Independently Checked Exercise', badge: 'teal' },
  'worked-example': { label: 'Worked Example', badge: 'blue' },
  'reference-entry': { label: 'Reference Entry', badge: 'amber' },
};

export interface OfficialPdfEntry {
  key: string;
  title: string;
  release: 'R25-11' | 'R24-11';
  kind: 'EXP' | 'SWS' | 'PRS' | 'RS' | 'TPS' | 'TR';
  docIdNum: string;
  offlineDocId?: SpecDocId;
  url: string;
  topics: string;
}

export const AUTOSAR_OFFICIAL_PDFS: OfficialPdfEntry[] = [
  {
    key: 'layered-arch',
    title: 'Layered Software Architecture',
    release: 'R25-11',
    kind: 'EXP',
    docIdNum: '53',
    offlineDocId: 'layered-arch',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_EXP_LayeredSoftwareArchitecture.pdf',
    topics: 'Layer boundaries, runtime vs mode/control vs config refs',
  },
  {
    key: 'ecuc',
    title: 'ECU Configuration Specification',
    release: 'R25-11',
    kind: 'TPS',
    docIdNum: '81',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_TPS_ECUConfiguration.pdf',
    topics: 'ECUC container values, symbolic names & parameter references',
  },
  {
    key: 'methodology',
    title: 'Classic Platform Methodology (ECU Extract)',
    release: 'R24-11',
    kind: 'TR',
    docIdNum: '68',
    url: 'https://www.autosar.org/fileadmin/standards/R24-11/CP/AUTOSAR_CP_TR_Methodology.pdf#page=319',
    topics: 'System Extract, ECU Extract for Communication, signal-to-frame mapping',
  },
  {
    key: 'swc-modeling',
    title: 'SW-C and System Modeling Guide',
    release: 'R25-11',
    kind: 'TR',
    docIdNum: '93',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_TR_SWCModelingGuide.pdf#page=25',
    topics: 'Ports, Interfaces, Runnables, Rte_Read / Rte_Call generated names',
  },
  {
    key: 'com',
    title: 'Specification of Communication (COM)',
    release: 'R24-11',
    kind: 'SWS',
    docIdNum: '15',
    offlineDocId: 'com',
    url: 'https://www.autosar.org/fileadmin/standards/R24-11/CP/AUTOSAR_CP_SWS_COM.pdf',
    topics: 'Signal packing, TMS, MDT, UpdateBit, Signal Gateway (R24-11 baseline)',
  },
  {
    key: 'pdur',
    title: 'Specification of PDU Router (PduR)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '35',
    offlineDocId: 'pdur',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_PDURouter.pdf',
    topics: 'Static routing paths, local handles, IF/TP buffering & gateway',
  },
  {
    key: 'canif',
    title: 'Specification of CAN Interface (CanIf)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '12',
    offlineDocId: 'canif',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_CANInterface.pdf',
    topics: 'HOH mapping, TxBuffer, PDU modes ([SWS_CANIF_00865..866])',
  },
  {
    key: 'can',
    title: 'Specification of CAN Driver (Can)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '11',
    offlineDocId: 'can',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_CANDriver.pdf',
    topics: 'Can_Write, Can_IdType, CanFdPaddingValue ([SWS_Can_00502])',
  },
  {
    key: 'cantp',
    title: 'Specification of CAN Transport Layer (CanTp)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '13',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_CANTransportLayer.pdf',
    topics: 'ISO 15765-2 BS, STmin, N_As/N_Bs/N_Cr timers, addressing formats',
  },
  {
    key: 'cannm',
    title: 'Specification of CAN Network Management (CanNm)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '22',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_CANNetworkManagement.pdf',
    topics: 'Bus-Sleep wake ([SWS_CanNm_00127]), RepeatMsg, ReadySleep, PNC',
  },
  {
    key: 'cansm',
    title: 'Specification of CAN State Manager (CanSM)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '14',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_CANStateManager.pdf',
    topics: 'Bus-off recovery L1/L2 counters and mode requests',
  },
  {
    key: 'comm',
    title: 'Specification of Communication Manager (ComM)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '28',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_COMManager.pdf',
    topics: 'Users, FULL_COM / SILENT_COM / NO_COM arbitration',
  },
  {
    key: 'dcm',
    title: 'Specification of Diagnostic Communication Manager (Dcm)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '36',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_DiagnosticCommunicationManager.pdf',
    topics: 'DSL P2/P2*/S3 clocks, DSD dispatch, DSP UDS 27 services',
  },
  {
    key: 'dem',
    title: 'Specification of Diagnostic Event Manager (Dem)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '37',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_DiagnosticEventManager.pdf',
    topics: 'Debounce ([SWS_Dem_00654]), OpCycle, Combined DTC Table 7.3 ([SWS_Dem_00441])',
  },
  {
    key: 'fim',
    title: 'Specification of Function Inhibition Manager (FiM)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '39',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_FunctionInhibitionManager.pdf',
    topics: 'FID permission masks & Dem status link',
  },
  {
    key: 'dext',
    title: 'Diagnostic Extract Template (DEXT)',
    release: 'R24-11',
    kind: 'TPS',
    docIdNum: '616',
    url: 'https://www.autosar.org/fileadmin/standards/R24-11/CP/AUTOSAR_CP_TPS_DiagnosticExtractTemplate.pdf',
    topics: 'Diagnostic Event, DID, ClearDTC & Dcm ARXML schema',
  },
  {
    key: 'nvm',
    title: 'Specification of NVRAM Manager (NvM)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '40',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_NVRAMManager.pdf#page=87',
    topics: 'RAM mirror, NvM_WriteBlock / ReadAll, pending jobs & Dem persistence',
  },
  {
    key: 'rte',
    title: 'Requirements on Runtime Environment (RTE)',
    release: 'R25-11',
    kind: 'RS',
    docIdNum: '47',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_RS_RTE.pdf',
    topics: 'VFB contract headers, runnable scheduling & implicit/explicit access',
  },
  {
    key: 'cdd',
    title: 'Design and Integration Guideline for CDDs',
    release: 'R25-11',
    kind: 'EXP',
    docIdNum: '622',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_EXP_CDDDesignAndIntegrationGuideline.pdf',
    topics: 'Integrating Complex Drivers with PduR / Dem / OS outside RTE',
  },
  {
    key: 'det',
    title: 'Specification of Default Error Tracer (Det)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '19',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_DefaultErrorTracer.pdf',
    topics: 'Development vs Runtime errors, Det_ReportError hook switches',
  },
  {
    key: 'dlt',
    title: 'Specification of Diagnostic Log and Trace (Dlt)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '429',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_DiagnosticLogAndTrace.pdf',
    topics: 'SW-C application log channels, Dem/Det forwarding over PduR/SoAd',
  },
  {
    key: 'e2e-rs',
    title: 'Requirements on E2E (FO)',
    release: 'R25-11',
    kind: 'RS',
    docIdNum: '847',
    offlineDocId: 'e2e-rs',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/FO/AUTOSAR_FO_RS_E2E.pdf',
    topics: 'Communication fault models (loss, corruption, repetition, masquerading)',
  },
  {
    key: 'e2e-prs',
    title: 'E2E Protocol Specification (FO)',
    release: 'R25-11',
    kind: 'PRS',
    docIdNum: '849',
    offlineDocId: 'e2e-prs',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/FO/AUTOSAR_FO_PRS_E2EProtocol.pdf',
    topics: 'Profile layouts, P05 Tables 6.25–6.28 (p.143–144), P11 ([PRS_E2E_00513] p.170), SM (p.228)',
  },
  {
    key: 'e2e-lib',
    title: 'Specification of E2E Library',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '428',
    offlineDocId: 'e2e-lib',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_E2ELibrary.pdf',
    topics: 'Classic C APIs: E2E_P05Protect/Check, E2E_SMCheck',
  },
  {
    key: 'e2e-xf',
    title: 'Specification of E2E Transformer',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '650',
    offlineDocId: 'e2e-xf',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_E2ETransformer.pdf',
    topics: 'Forward/Inverse transformer between RTE and COM',
  },
  {
    key: 'crc-lib',
    title: 'Specification of CRC Routines',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '16',
    offlineDocId: 'crc-lib',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_CRCLibrary.pdf',
    topics: 'Crc_CalculateCRC8 / CRC16 / CRC32P4 / CRC64 algorithms',
  },
  {
    key: 'ecum',
    title: 'Specification of ECU State Manager (EcuM)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '10',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_ECUStateManager.pdf',
    topics: 'Wake-up validation, EcuM_ValidateWakeupEvent, Startup & Sleep',
  },
  {
    key: 'bswm',
    title: 'Specification of BSW Mode Manager (BswM)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '424',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_BSWModeManager.pdf',
    topics: 'Rule arbitration enabling ComM channels and IpduGroups',
  },
  {
    key: 'doip',
    title: 'Specification of Diagnostic over IP (DoIP)',
    release: 'R25-11',
    kind: 'SWS',
    docIdNum: '128',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/CP/AUTOSAR_CP_SWS_DiagnosticOverIP.pdf',
    topics: 'Routing Activation, 0x8001 Diagnostic Message -> PduR -> Dcm',
  },
  {
    key: 'secoc',
    title: 'SecOC Protocol Specification (FO)',
    release: 'R25-11',
    kind: 'PRS',
    docIdNum: '900',
    url: 'https://www.autosar.org/fileadmin/standards/R25-11/FO/AUTOSAR_FO_PRS_SecOCProtocol.pdf#page=16',
    topics: 'Authentic I-PDU + Freshness Value + Truncated MAC vs E2E integrity',
  },
];

export interface EntryTaskDefinition {
  id: 'task-signal' | 'task-dtc' | 'task-e2e';
  labId: string;
  code: string;
  title: string;
  question: string;
  expectedOutput: string;
  specBadge: string;
  targetStack: StackId;
  targetTab: string;
  accent: 'blue' | 'violet' | 'teal';
}

export const ENTRY_TASKS: EntryTaskDefinition[] = [
  {
    id: 'task-signal',
    labId: 'lab-a-radar-signal',
    code: 'TASK 1 · LAB A',
    title: 'Truy vết tín hiệu Radar Speed (SW-C → ARXML → CAN 0x321)',
    question:
      'Đi từ cổng PPort của RadarApp xuyên qua ARXML/ECUC, COM, PduR, CanIf xuống CAN ID 0x321 (bytes 34 12 ...) và giải mã ngược về RPort bên AccCtrl.',
    expectedOutput: '46.60 km/h → 46.61 km/h + exact ARXML reference & handle table',
    specBadge: 'COM R24-11 · PduR · Method p.319',
    targetStack: 'comstack',
    targetTab: 'overview',
    accent: 'blue',
  },
  {
    id: 'task-dtc',
    labId: 'lab-b-pmic-recovery',
    code: 'TASK 2 · LAB B',
    title: 'Chặn khoảng thời gian phục hồi PMIC Event (Monitor → Dem → UDS)',
    question:
      'Với monitor 10 ms và pass threshold 1,000 ms (bắt đầu hồi lúc 20 ms), phân tách timestamp nội bộ (1,020 ms) khỏi hai mẫu UDS trên bus (1,010 ms vs 1,030 ms).',
    expectedOutput: 'External bound (1,010 ms, 1,030 ms] vs internal 1,020 ms + polling comparison',
    specBadge: 'Dem R25-11 · Dcm · FiM',
    targetStack: 'diagstack',
    targetTab: 'dem',
    accent: 'violet',
  },
  {
    id: 'task-e2e',
    labId: 'lab-c-e2e-p05',
    code: 'TASK 3 · LAB C',
    title: 'Kiểm chứng mẫu E2E Profile 05 từ Sender đến Receiver',
    question:
      'Đối chiếu mảng 16 byte offset 64-bit (DataID 0x1234 → CRC 28 91), rồi thử bit-flip corruption, repetition và no-new-data để tách API return khỏi Profile Status & SM State.',
    expectedOutput: 'Byte-for-byte Table 6.28 match + E2E_E_OK vs ERROR vs SM_VALID/INVALID',
    specBadge: 'E2E PRS p.143–144 (Tables 6.25–6.28) · SM p.228',
    targetStack: 'e2estack',
    targetTab: 'crclab',
    accent: 'teal',
  },
];

export interface PlannedStackPreview {
  stackId: PlannedStackId;
  scenarioTitle: string;
  configItems: string[];
  traceRows: { step: string; owner: string; observable: string }[];
  evidenceNote: string;
  compareQuestion: string;
  compareAnswer: string;
  docKeys: string[];
}

export const PLANNED_STACK_PREVIEWS: PlannedStackPreview[] = [
  {
    stackId: 'memstack',
    scenarioTitle: 'NvM Diagnostic Block Write → Pending → Power-Cycle ReadAll',
    configItems: [
      'NvMBlockDescriptor (BlockId=14, Length=32B, CRC16)',
      'NvM_WriteBlock(14, RamMirrorPtr) ≠ đồng bộ tức thì xuống Flash',
      'Fee/Ea + Fls/Eep chạy bất đồng bộ qua NvM_MainFunction() + MemIf_GetJobResult()',
    ],
    traceRows: [
      { step: 't = 0 ms', owner: 'Dem / App', observable: 'Gọi NvM_WriteBlock(14, RamMirror) → trả E_OK (Job queued: NVM_REQ_PENDING)' },
      { step: 't = 5 ms', owner: 'NvM + Fee', observable: 'NvM_GetErrorStatus(14) = NVM_REQ_PENDING (RAM mới đã đổi, NV Flash chưa xong!)' },
      { step: 't = 22 ms', owner: 'Fls ISR / NvM', observable: 'Job xong → NvM_GetErrorStatus(14) = NVM_REQ_OK; mất điện tại t < 22ms sẽ mất bản mới' },
      { step: 'Next Boot', owner: 'EcuM + NvM', observable: 'EcuM gọi NvM_ReadAll() nạp lại 32B vào RamMirror và kiểm tra CRC16' },
    ],
    evidenceNote: 'Phải tách biệt quan sát RAM Mirror (tức thì) và trạng thái NV Job (NVM_REQ_OK) sau shutdown/reboot.',
    compareQuestion: 'Nếu Reset ECU tại t = 10 ms khi đang NVM_REQ_PENDING, dữ liệu đọc lại ở boot kế tiếp là gì?',
    compareAnswer: 'Vẫn là bản NV cũ trước lần WriteBlock (hoặc mặc định ROM block nếu bản mới đang ghi dở và bị fail CRC).',
    docKeys: ['nvm', 'dem'],
  },
  {
    stackId: 'sysstack',
    scenarioTitle: 'CAN Wake-Up → EcuM Validation → BswM Arbitration → ComM FULL_COM',
    configItems: [
      'EcuMWakeupSource = ECUM_WKSOURCE_CAN (ValidationTimeout = 50 ms)',
      'CanTrcv phát hiện WUP → EcuM_CheckWakeup() → BswM_ComM_CurrentMode()',
      'BswM rule kích Com_IpduGroupStart(TxGroup, TRUE) khi ComM đạt FULL_COM',
    ],
    traceRows: [
      { step: 't = 0 ms', owner: 'CanTrcv / EcuM', observable: 'EcuM_SetWakeupEvent(ECUM_WKSOURCE_CAN) → trạng thái PENDING' },
      { step: 't = 12 ms', owner: 'CanIf / EcuM', observable: 'Nhận frame hợp lệ → EcuM_ValidateWakeupEvent() → chuyển VALIDATED' },
      { step: 't = 15 ms', owner: 'EcuM → ComM', observable: 'EcuM gọi ComM_EcuM_WakeUpIndication(Ch0) → ComM yêu cầu CanSM Start' },
      { step: 't = 20 ms', owner: 'BswM + CanSM', observable: 'CanIf STARTED + ONLINE → BswM bật IpduGroup → SW-C truyền được frame' },
    ],
    evidenceNote: 'Một cạnh đánh thức trên bus (t=0) chưa cho phép phát Tx ngay cho tới khi EcuM validate và BswM mở IpduGroup.',
    compareQuestion: 'Ai là chủ thể gọi ComM_EcuM_WakeUpIndication và khi nào COM mới được phát Tx?',
    compareAnswer: 'EcuM gọi ComM sau khi Validate thành công; COM chỉ phát Tx khi BswM chạy action bật IpduGroup lúc FULL_COM.',
    docKeys: ['ecum', 'bswm', 'comm'],
  },
  {
    stackId: 'ethstack',
    scenarioTitle: 'DoIP Routing Activation (0x0005) + Read VIN 0x22 F1 90 over Ethernet',
    configItems: [
      'DoIP_TpTransmit / SoAd Socket Connection (TCP 13400, Tester SA=0x0E80 → ECU LA=0x0100)',
      'Bước 1 DoIP-only: Routing Activation (0x0005 → 0x0006) trước mọi UDS message',
      'Bước 2 Dcm identical: Payload 22 F1 90 đi vào PduR → Dcm y hệt bản CAN (16 57 ...)',
    ],
    traceRows: [
      { step: 'TCP +1 ms', owner: 'DoIP ↔ TcpIp', observable: 'Header 02 FD 00 05 [SA=0E80]: Routing Activation Request' },
      { step: 'TCP +3 ms', owner: 'DoIP', observable: 'Header 02 FD 00 06 [RespCode=0x10]: Routing Activated (chưa chạm Dcm!)' },
      { step: 'TCP +10 ms', owner: 'DoIP → PduR → Dcm', observable: 'Header 02 FD 8001 + [22 F1 90] → Dcm xử lý hệt CAN, trả 62 F1 90 <VIN 17B>' },
    ],
    evidenceNote: 'Routing Activation thuộc hoàn toàn DoIP; tầng PduR ↔ Dcm xử lý UDS 0x22 không đổi so với CAN/CanTp.',
    compareQuestion: 'Nếu Tester gửi 0x8001 [22 F1 90] mà chưa Routing Activation, phản hồi đến từ Dcm hay DoIP?',
    compareAnswer: 'DoIP chặn ở lớp vận chuyển Ethernet trước khi tới PduR/Dcm (không hề có lời gọi Dcm_StartOfReception).',
    docKeys: ['doip', 'dcm'],
  },
  {
    stackId: 'cryptostack',
    scenarioTitle: 'SecOC Authentic PDU + Freshness Value + Truncated MAC vs E2E Integrity',
    configItems: [
      'Authentic I-PDU (DataId=0x200, Payload 5B) + Freshness Value 64-bit (chỉ truyền 8-bit LSB) + MAC 24-bit',
      'SecOC bảo vệ khỏi tấn công giả mạo có chủ đích (authenticity via secret key)',
      'E2E bảo vệ lỗi phần cứng/mạng ngẫu nhiên (random faults: corruption, loss, repetition)',
    ],
    traceRows: [
      { step: 'Tx SecOC', owner: 'SecOC → Csm', observable: 'Lấy Freshness 64-bit từ StbM/Fvm → Csm_MacGenerate(AuthenticPdu + FullFV) → cắt 24-bit MAC' },
      { step: 'On Wire', owner: 'CanIf / CanDrv', observable: '[5B Authentic Data] | [8-bit Truncated FV] | [24-bit Truncated MAC] = 8 bytes' },
      { step: 'Rx SecOC', owner: 'SecOC → Csm → PduR', observable: 'Tái tạo Full FV → Csm_MacVerify() → nếu E_OK mới chuyển lên COM (khác E2E tự xử lý tại App/E2EXf)' },
    ],
    evidenceNote: 'E2E dùng CRC công khai (không cần secret key, chịu lỗi ngẫu nhiên ISO 26262); SecOC dùng khóa bí mật + MAC + Freshness chống giả mạo (ISO 21434).',
    compareQuestion: 'Tại sao gói tin vượt qua kiểm tra E2E CRC vẫn có thể bị SecOC từ chối ở ECU nhận?',
    compareAnswer: 'Kẻ tấn công hoàn toàn tính được CRC hợp lệ từ PRS công khai, nhưng không có secret key nên không tạo được MAC đúng trong SecOC.',
    docKeys: ['secoc', 'e2e-rs'],
  },
];
