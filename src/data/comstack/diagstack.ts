import type { SpecDocId } from './types';

export interface DiagModuleCard {
  id: string;
  name: string;
  shortName: string;
  plane: 'Communication (UDS/TP)' | 'Error Memory & Inhibition' | 'Tracing & Dev Errors';
  layer: string;
  summary: string;
  internalSubmodules: string[];
  keyApis: string[];
  interactions: string;
  specRef: { docId: SpecDocId; page: number; label: string };
}

export interface UdsServiceSpec {
  sid: string;
  name: string;
  subfunctions: string;
  direction: string;
  dcmBlock: string;
  commonNrcs: string[];
  notes: string;
}

export interface ErrorClassComparison {
  errorType: string;
  purpose: string;
  lifecycle: string;
  configSwitch: string;
  programFlow: string;
  reportedTo: string;
  apiOrMacro: string;
}

export interface DiagTrap {
  title: string;
  severity: 'trap' | 'warn' | 'info';
  area: string;
  detail: string;
}

export const DIAG_MODULES: DiagModuleCard[] = [
  {
    id: 'dcm',
    name: 'Diagnostic Communication Manager (Dcm)',
    shortName: 'Dcm',
    plane: 'Communication (UDS/TP)',
    layer: 'Services Layer (1 instance / ECU)',
    summary:
      'Bộ máy trung tâm xử lý toàn bộ giao thức chẩn đoán UDS (ISO 14229) và OBD (ISO 15031/SAE J1979), độc lập với loại bus mạng (CAN, FlexRay, Ethernet/DoIP).',
    internalSubmodules: [
      'DSL (Diagnostic Session Layer): Quản lý buffer Rx/Tx, Session (Default/Programming/Extended), Security Level, P2/P2*/S3 timers và gửi NRC 0x78 (ResponsePending).',
      'DSD (Diagnostic Service Dispatcher): Kiểm tra SID có hợp lệ, kiểm tra Session/Security permission và gọi đúng hàm xử lý trong DSP.',
      'DSP (Diagnostic Service Processing): Thực thi từng dịch vụ (0x10, 0x11, 0x14, 0x19, 0x22, 0x27, 0x2E, 0x31, 0x3E...) bằng cách gọi sang Dem, SW-C (qua RTE), EcuM hoặc BswM.',
    ],
    keyApis: [
      'Dcm_StartOfReception() / Dcm_CopyRxData() / Dcm_TpRxIndication()',
      'Dcm_CopyTxData() / Dcm_TpTxConfirmation()',
      'Dcm_MainFunction()',
      'ComM_DCM_ActiveDiagnostic() / ComM_DCM_InactiveDiagnostic()',
    ],
    interactions:
      'Nhận & gửi I-PDU qua PduR (TP APIs [SWS_PduR_00507..00381]); đọc/xóa DTC từ Dem; báo active diagnostic cho ComM để giữ bus tỉnh.',
    specRef: { docId: 'layered-arch', page: 41, label: 'Doc ID 53 p.51 & PduR p.99' },
  },
  {
    id: 'cantp',
    name: 'CAN Transport Protocol (CanTp)',
    shortName: 'CanTp',
    plane: 'Communication (UDS/TP)',
    layer: 'ECU Abstraction / TP Layer',
    summary:
      'Thực thi chuẩn ISO 15765-2 trên bus CAN/CAN FD: phân mảnh bản tin lớn hơn 8B/64B thành chuỗi N-PDU (SF, FF, CF, FC) và lắp ráp lại ở phía nhận.',
    internalSubmodules: [
      'Tx Channel State Machine: Đóng gói SF hoặc FF, chờ Flow Control (CTS/WAIT/OVFLW), bắn chuỗi CF cách nhau tối thiểu STmin trong phạm vi BlockSize (BS).',
      'Rx Channel State Machine: Nhận SF/FF, gọi PduR_CanTpStartOfReception(), phát FC xuống CanIf và đẩy từng CF lên qua PduR_CanTpCopyRxData().',
      'Protocol Timers: N_As, N_Ar (thời gian xác nhận Tx từ CanIf), N_Bs (chờ FC), N_Cr (chờ CF tiếp theo), N_Br/N_Cs (cấp buffer).',
    ],
    keyApis: [
      'CanTp_Transmit() / CanTp_CancelTransmit() / CanTp_CancelReceive()',
      'CanTp_RxIndication() / CanTp_TxConfirmation() (từ CanIf)',
      'CanTp_MainFunction()',
    ],
    interactions:
      'Phía trên nối PduR (kèm J1939Tp trên kênh riêng nếu dùng xe tải nặng - Doc ID 53 p.54); phía dưới gọi CanIf_Transmit() và nhận callback từ CanIf.',
    specRef: { docId: 'pdur', page: 98, label: 'PduR Ch.9.1.4 & LA p.54' },
  },
  {
    id: 'dem',
    name: 'Diagnostic Event Manager (Dem)',
    shortName: 'Dem',
    plane: 'Error Memory & Inhibition',
    layer: 'Services Layer (Production Error Memory)',
    summary:
      'Xử lý, lọc (debounce) và lưu trữ toàn bộ Diagnostic Events (DTC) cùng FreezeFrame (Snapshot) và ExtendedData vào bộ nhớ không bay hơi (NvM) để phục vụ sửa chữa/bảo hành.',
    internalSubmodules: [
      'Monitor & Debouncing: Counter-based hoặc Time-based debounce chuyển PREFAILED/PREPASSED → FAILED/PASSED.',
      'Event & DTC Status Byte (ISO 14229 8-bit): testFailed, testFailedThisOperationCycle, pendingDTC, confirmedDTC, testNotCompletedSinceLastClear, warningIndicatorRequested...',
      'Storage & Aging: Lưu FreezeFrame + ExtendedData qua NvM block; xử lý Aging Cycle (tự xóa DTC cũ nếu không tái phát) và ClearDTC (0x14).',
    ],
    keyApis: [
      'Dem_SetEventStatus(EventId, EventStatus) (Doc ID 53 p.168)',
      'Dem_ReportErrorStatus() (cho BSW trước khi Dem_Init xong)',
      'Dem_ClearDTC() / Dem_GetStatusOfDTC() (phục vụ Dcm 0x14 / 0x19)',
    ],
    interactions:
      'Nhận báo lỗi từ cả SW-C (qua RTE) và BSW (như CANSM_E_BUS_OFF); đồng bộ trạng thái xuống FiM; lưu bền vững qua NvM; xuất dữ liệu cho Dcm và Dlt.',
    specRef: { docId: 'layered-arch', page: 157, label: 'Doc ID 53 p.167–168' },
  },
  {
    id: 'fim',
    name: 'Function Inhibition Manager (FiM)',
    shortName: 'FiM',
    plane: 'Error Memory & Inhibition',
    layer: 'Services Layer (System Degradation)',
    summary:
      'Cung cấp cơ chế suy giảm chức năng có kiểm soát (Limp-Home / Degradation): ánh xạ nhiều EventId từ Dem thành quyền bật/tắt các Function Identifier (FID) cho SW-C.',
    internalSubmodules: [
      'Inhibition Mask Matrix: Kiểm tra các bit trong Dem Event Status (ví dụ LastFailed, Tested, Confirmed) để quyết định FID bị khóa hay cho phép.',
      'Decoupling: SW-C chỉ cần hỏi FiM_GetFunctionPermission(FID) mà không phải hard-code hàng chục mã DTC bên trong logic ứng dụng.',
    ],
    keyApis: [
      'FiM_GetFunctionPermission(FID, &Permission)',
      'FiM_DemTriggerOnEventStatus() (nhận cập nhật từ Dem)',
    ],
    interactions:
      'Đứng giữa Dem và SW-C (cũng có thể phối hợp BswM). Rất quan trọng trong ISO 26262 để cô lập chức năng hỏng (Doc ID 53 p.162, 167).',
    specRef: { docId: 'layered-arch', page: 151, label: 'Doc ID 53 p.162 & 167' },
  },
  {
    id: 'det',
    name: 'Default Error Tracer (Det)',
    shortName: 'Det',
    plane: 'Tracing & Dev Errors',
    layer: 'Services Layer (System Services)',
    summary:
      'Thu nhận Development Errors (chỉ bật khi phát triển, tắt trong code thương mại) và Runtime Errors (luôn bật kể cả production) từ mọi module BSW/SW-C.',
    internalSubmodules: [
      'Det_ReportError(ModuleId, InstanceId, ApiId, ErrorId) (Doc ID 53 p.169): Thường dừng luồng/reset hoặc log RAM ring buffer khi debug.',
      'Det_ReportRuntimeError(): Luôn hoạt động ở production cho lỗi hệ thống có thể xảy ra (như CAN_E_DATALOST, PDUR_E_PDU_INSTANCES_LOST).',
    ],
    keyApis: [
      'Det_ReportError(uint16 ModuleId, uint8 InstanceId, uint8 ApiId, uint8 ErrorId)',
      'Det_ReportRuntimeError(uint16 ModuleId, uint8 InstanceId, uint8 ApiId, uint8 ErrorId)',
      'Det_ReportTransientFault()',
    ],
    interactions:
      'Được tất cả module ComStack (Com, PduR, CanIf, CanDrv...) gọi khi vi phạm API/pointer/state/buffer.',
    specRef: { docId: 'layered-arch', page: 158, label: 'Doc ID 53 p.165, 169' },
  },
  {
    id: 'dlt',
    name: 'Diagnostic Log and Trace (Dlt)',
    shortName: 'Dlt',
    plane: 'Tracing & Dev Errors',
    layer: 'Services Layer (Logging & Trace)',
    summary:
      'Thu thập log (error/warning/info) từ SW-C, Dem và trace hoạt động RTE, đóng gói theo giao thức Dlt chuẩn và đẩy qua PduR xuống CAN/Ethernet/Serial.',
    internalSubmodules: [
      'Session / AppID / ContextID (4 ASCII chars mỗi ID) + MessageID tĩnh (Doc ID 53 p.172).',
      'Back-channel Control: External Dlt Client có thể bật/tắt từng log hoặc đổi log level động lúc chạy.',
    ],
    keyApis: [
      'Dlt_SendLogMessage(Dlt_SessionIDType session_id, Dlt_MessageLogInfoType log_info, uint8* log_data, uint16 log_data_length)',
    ],
    interactions:
      'Nhận log từ SW-C & Dem; gửi khung log Dlt ra ngoài thông qua PduR (Doc ID 53 p.170–172).',
    specRef: { docId: 'layered-arch', page: 159, label: 'Doc ID 53 p.170–172' },
  },
];

export const UDS_SERVICES: UdsServiceSpec[] = [
  {
    sid: '0x10',
    name: 'DiagnosticSessionControl',
    subfunctions: '0x01 Default · 0x02 Programming · 0x03 Extended',
    direction: 'Tester → Dcm (DSL)',
    dcmBlock: 'DSL + DSP',
    commonNrcs: ['0x12 SubFunctionNotSupported', '0x13 IncorrectMessageLength', '0x22 ConditionsNotCorrect'],
    notes: 'Chuyển đổi session để mở khóa các dịch vụ đặc quyền (0x27, 0x2E, 0x31...). Khi rời Default Session sẽ chạy timer S3 (thường 5000ms); hết S3 tự rớt về Default.',
  },
  {
    sid: '0x11',
    name: 'ECUReset',
    subfunctions: '0x01 HardReset · 0x02 KeyOffOn · 0x03 SoftReset',
    direction: 'Tester → Dcm → BswM / EcuM',
    dcmBlock: 'DSP → EcuM/BswM',
    commonNrcs: ['0x12 SubFunctionNotSupported', '0x22 ConditionsNotCorrect', '0x33 SecurityAccessDenied'],
    notes: 'Lưu ý thực tế: Phải trả Positive Response (0x51) xuống bus TRƯỚC KHI kích hoạt reset MCU (thường gửi trong TxConfirmation hoặc dùng Dcm Mode Switch).',
  },
  {
    sid: '0x27',
    name: 'SecurityAccess',
    subfunctions: 'Lẻ (0x01, 0x03...): Request Seed · Chẵn (0x02, 0x04...): Send Key',
    direction: 'Tester ↔ Dcm ↔ SW-C / Csm',
    dcmBlock: 'DSP + DSL Security State',
    commonNrcs: ['0x24 RequestSequenceError', '0x35 InvalidKey', '0x36 ExceededNumberOfAttempts', '0x37 RequiredTimeDelayNotExpired'],
    notes: 'Sai Key quá số lần cấu hình sẽ kích hoạt Delay Timer (0x37), kể cả có thể lưu counter chống brute-force vào NvM.',
  },
  {
    sid: '0x3E',
    name: 'TesterPresent',
    subfunctions: '0x00 (có phản hồi) · 0x80 (Suppress Positive Response Bit)',
    direction: 'Tester → Dcm (DSL)',
    dcmBlock: 'DSL',
    commonNrcs: ['0x12 SubFunctionNotSupported', '0x13 IncorrectMessageLength'],
    notes: 'Reset timer S3 để giữ Extended/Programming session không bị rớt về Default. Dùng bit 7 (0x80) để đỡ tốn băng thông phản hồi.',
  },
  {
    sid: '0x22 / 0x2E',
    name: 'ReadDataByIdentifier / WriteDataByIdentifier',
    subfunctions: '2-byte DID (ví dụ 0xF190 VIN, 0xF187 SparePartNumber...)',
    direction: 'Tester ↔ Dcm ↔ SW-C / NvM',
    dcmBlock: 'DSP → RTE Callbacks',
    commonNrcs: ['0x31 RequestOutOfRange', '0x33 SecurityAccessDenied', '0x22 ConditionsNotCorrect', '0x72 GeneralProgrammingFailure'],
    notes: '0x22 cho phép gộp nhiều DID trong một request. 0x2E ghi dữ liệu (thường gắn Asynchronous Read/Write + trả NRC 0x78 nếu NvM ghi chậm).',
  },
  {
    sid: '0x31',
    name: 'RoutineControl',
    subfunctions: '0x01 StartRoutine · 0x02 StopRoutine · 0x03 RequestRoutineResults + 2B RID',
    direction: 'Tester ↔ Dcm ↔ SW-C',
    dcmBlock: 'DSP → RTE Callbacks',
    commonNrcs: ['0x31 RequestOutOfRange', '0x24 RequestSequenceError', '0x22 ConditionsNotCorrect', '0x78 ResponsePending'],
    notes: 'Chạy quy trình kiểm tra/xóa flash/cân chỉnh trên ECU. Nếu xử lý lâu hơn P2_Server (50ms), Dcm tự phát NRC 0x78 định kỳ theo P2*_Server.',
  },
  {
    sid: '0x19 / 0x14',
    name: 'ReadDTCInformation / ClearDiagnosticInformation',
    subfunctions: '0x19 01 (Count), 0x19 02 (ByStatusMask), 0x19 04 (Snapshot), 0x19 06 (ExtData)',
    direction: 'Tester ↔ Dcm ↔ Dem',
    dcmBlock: 'DSP → Dem',
    commonNrcs: ['0x12 SubFunctionNotSupported', '0x31 RequestOutOfRange', '0x22 ConditionsNotCorrect'],
    notes: 'Đọc và xóa DTC từ Dem. Lưu ý: 0x14 xóa toàn bộ hoặc nhóm DTC (0xFFFFFF), đồng thời yêu cầu Dem ghi cập nhật lại NvM.',
  },
];

export const ERROR_CLASS_MATRIX: ErrorClassComparison[] = [
  {
    errorType: 'Error Return Code',
    purpose: 'Báo trạng thái thành công/thất bại ngay cho module gọi (E_OK / E_NOT_OK / CAN_BUSY)',
    lifecycle: 'Mọi giai đoạn (Dev + Production)',
    configSwitch: 'Không có switch tắt',
    programFlow: 'Tiếp tục chạy',
    reportedTo: 'Module gọi (synchronous return hoặc callback)',
    apiOrMacro: 'Std_ReturnType (0 = E_OK, 1 = E_NOT_OK)',
  },
  {
    errorType: 'Development Error',
    purpose: 'Phát hiện lỗi tích hợp/bug phần mềm sớm (sai API, con trỏ NULL, chưa Init)',
    lifecycle: 'Chỉ giai đoạn phát triển (Development)',
    configSwitch: '<Module>DevErrorDetect (Pre-Compile)',
    programFlow: 'Dừng luồng / Reset ECU (như assertion)',
    reportedTo: 'DET (Det_ReportError)',
    apiOrMacro: 'Det_ReportError(ModuleId, InstanceId, ApiId, ErrorId)',
  },
  {
    errorType: 'Runtime Error',
    purpose: 'Phát hiện ngoại lệ có thể xảy ra ở thực tế (tràn Rx FIFO, tràn Gateway buffer, DLC lỗi)',
    lifecycle: 'Mọi giai đoạn (Luôn bật ở Production)',
    configSwitch: 'Luôn bật (không tắt được)',
    programFlow: 'Tiếp tục chạy (tùy integrator xử lý thêm trong callout)',
    reportedTo: 'DET (Det_ReportRuntimeError)',
    apiOrMacro: 'Det_ReportRuntimeError(ModuleId, InstanceId, ApiId, ErrorId)',
  },
  {
    errorType: 'Production Error',
    purpose: 'Phát hiện lỗi hệ thống/phần cứng cần lưu gara sửa chữa, bật đèn MIL hoặc suy giảm chức năng',
    lifecycle: 'Mọi giai đoạn (Production)',
    configSwitch: '<Ma>DemEventParameterRefs',
    programFlow: 'Tiếp tục chạy (kèm Debounce / Maturing & Healing)',
    reportedTo: 'DEM (Dem_SetEventStatus → Event Memory)',
    apiOrMacro: 'Dem_SetEventStatus(EventId, EventStatus)',
  },
];

export const DIAG_TRAPS: DiagTrap[] = [
  {
    title: 'Bẫy #1: Functional Addressing (0x7DF) vs Physical Addressing — Không trả Negative Response cho một số NRC!',
    severity: 'trap',
    area: 'Dcm / CanTp',
    detail:
      'Theo ISO 14229, khi Tester gửi request tới địa chỉ Functional (broadcast tới mọi ECU trên xe, ví dụ 0x7DF), nếu ECU không hỗ trợ Service (0x11), SubFunction (0x12) hoặc OutOfRange (0x31), Dcm PHẢI ức chế (suppress) không gửi Negative Response để tránh bão bus từ hàng chục ECU cùng lúc.',
  },
  {
    title: 'Bẫy #2: P2_Server (50ms) quá ngắn cho NvM/Flash → CanTp & Tester timeout nếu thiếu NRC 0x78',
    severity: 'warn',
    area: 'Dcm DSL',
    detail:
      'Nếu xử lý WDBI (0x2E) ghi NvM hoặc RoutineControl (0x31) mất 200ms mà Dcm không bật DcmDslDiagRespMaxNumRespPend (gửi NRC 0x78 ResponsePending), Tester sẽ báo timeout P2 (~50ms) và coi như ECU chết. Khi đã gửi 0x78, Tester chuyển sang chờ theo P2*_Server (thường 5000ms).',
  },
  {
    title: 'Bẫy #3: PduR TP CopyTxData trả BUFREQ_E_BUSY trong Multicast hoặc Streaming',
    severity: 'warn',
    area: 'PduR / CanTp [SWS_PduR_00872]',
    detail:
      'Trong lúc CanTp gọi PduR_CanTpCopyTxData() kéo dữ liệu từ Dcm, nếu Dcm chưa kịp chuẩn bị byte tiếp theo hoặc một nhánh multicast đang lệch chỉ số đọc, PduR trả BUFREQ_E_BUSY. CanTp không được bỏ cuộc ngay mà phải thử lại cho tới khi hết timer N_Cs.',
  },
  {
    title: 'Bẫy #4: Mất DTC vừa ghi trước khi tắt máy (DemShutdown vs NvM_WriteAll)',
    severity: 'trap',
    area: 'Dem / NvM / EcuM',
    detail:
      'Dem lưu các sự kiện DTC trong RAM để tránh mòn EEPROM/DataFlash liên tục, và chỉ ghi xuống NvM lúc shutdown (Dem_Shutdown() chạy TRƯỚC NvM_WriteAll()). Nếu thứ tự EcuM/BswM gọi NvM_WriteAll() trước Dem_Shutdown(), toàn bộ DTC phát sinh trong chuyến đi vừa rồi sẽ biến mất khi bật khóa lại!',
  },
  {
    title: 'Bẫy #5: ECU tự đi ngủ giữa phiên chẩn đoán (quên nối ComM_DCM_ActiveDiagnostic)',
    severity: 'info',
    area: 'Dcm / ComM',
    detail:
      'Khi Tester giữ phiên Extended bằng TesterPresent (0x3E), dù SW-C không còn gửi tín hiệu ứng dụng, Dcm vẫn gọi ComM_DCM_ActiveDiagnostic() để giữ kênh mạng ở FULL_COMMUNICATION. Khi S3 timeout, Dcm gọi ComM_DCM_InactiveDiagnostic() cho phép bus ngủ bình thường.',
  },
];

export const DTC_STATUS_BITS = [
  { bit: 0, name: 'testFailed', desc: 'Kết quả kiểm tra gần nhất của monitor là FAILED (1) hay PASSED (0).' },
  { bit: 1, name: 'testFailedThisOperationCycle', desc: 'Đã từng FAILED ít nhất 1 lần trong chu kỳ vận hành hiện tại.' },
  { bit: 2, name: 'pendingDTC', desc: 'Lỗi đang chờ xác nhận (đã fail trong chu kỳ hiện tại hoặc chu kỳ trước chưa hoàn tất).' },
  { bit: 3, name: 'confirmedDTC', desc: 'Lỗi đã được xác nhận đủ ngưỡng (trip counter) và lưu vào bộ nhớ lỗi bền vững (NvM).' },
  { bit: 4, name: 'testNotCompletedSinceLastClear', desc: 'Monitor chưa chạy xong lần nào kể từ lệnh ClearDTC (0x14) gần nhất.' },
  { bit: 5, name: 'testFailedSinceLastClear', desc: 'Đã từng FAILED ít nhất 1 lần kể từ lần ClearDTC gần nhất.' },
  { bit: 6, name: 'testNotCompletedThisOperationCycle', desc: 'Monitor chưa hoàn tất kiểm tra trong chu kỳ vận hành hiện tại.' },
  { bit: 7, name: 'warningIndicatorRequested', desc: 'Yêu cầu bật đèn cảnh báo (MIL / Check Engine) trên bảng đồng hồ.' },
];
