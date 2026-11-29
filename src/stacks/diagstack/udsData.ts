export type UdsFunctionalUnit =
  | 'Diagnostic & Comm Mgmt'
  | 'Data Transmission'
  | 'Stored Data'
  | 'Input Output Control'
  | 'Routine Control'
  | 'Upload / Download';

export type IsoEditionStatus =
  | '2006 / 2013 / 2020'
  | '2013 / 2020'
  | '2020 Only'
  | '2006 / 2013 (Withdrawn in 2020)';

export interface FrameByteField {
  bytePos: string;
  name: string;
  detail: string;
  kind: 'sid' | 'sub' | 'param' | 'opt';
}

export interface ServiceSubParam {
  code: string;
  name: string;
  detail: string;
}

export interface FullUdsService {
  sid: string;
  mnemonic: string;
  name: string;
  unit: UdsFunctionalUnit;
  isoEdition: IsoEditionStatus;
  defaultSession: boolean;
  hasSubFunction: boolean;
  roeAllowed: boolean;
  addressing: 'Physical & Functional' | 'Physical (Typical)';
  sessionMatrix: {
    defaultSess: 'ISO Yes' | 'OEM Config' | 'No';
    extendedSess: boolean;
    programmingSess: boolean;
  };
  autosarDcm: string;
  isoVsOemPolicy: string;
  requestLayout: string;
  posRespLayout: string;
  reqFrames: FrameByteField[];
  posFrames: FrameByteField[];
  subParams?: ServiceSubParam[];
  subParamHeading?: string;
  applicableNrcs: string[];
  exampleTx: string;
  exampleRx: string;
  exampleNote: string;
  notes: string;
}

export interface UdsNrcEntry {
  code: string;
  mnemonic: string;
  category:
    | 'General & Format'
    | 'Security & Authentication (2020)'
    | 'Upload / Session'
    | 'Condition (0x81..0x94)';
  functionalSuppressed: boolean;
  description: string;
  typicalTrigger: string;
}

export interface ReadDtcSubfunc {
  sub: string;
  name: string;
  scope:
    | 'Core (0x01..0x15)'
    | 'Mirror / OBD (Withdrawn/Updated 2020)'
    | 'Extended / UserDef (0x16..0x19)'
    | 'WWH-OBD';
  reqParams: string;
  notes: string;
}

export interface NrcPriorityRule {
  order: number;
  nrc: string;
  mnemonic: string;
  stage: string;
  rule: string;
}

export interface UdsTimingSpec {
  param: string;
  layer: string;
  typicalRange: string;
  meaning: string;
}

export interface DtcStatusBitDef {
  bit: number;
  maskHex: string;
  name: string;
  resetOnClear: boolean;
  resetOnNewCycle: string;
  meaning: string;
}

export const DTC_STATUS_BITS: DtcStatusBitDef[] = [
  {
    bit: 0,
    maskHex: '0x01',
    name: 'testFailed',
    resetOnClear: true,
    resetOnNewCycle: 'Không bắt buộc (tùy monitor kết quả Pass/Fail)',
    meaning: 'Monitor vừa báo PREFAILED/FAILED tại thời điểm đọc DTC (lỗi hiện hữu).',
  },
  {
    bit: 1,
    maskHex: '0x02',
    name: 'testFailedThisOperationCycle',
    resetOnClear: true,
    resetOnNewCycle: 'Reset về 0 khi sang Operation Cycle mới',
    meaning: 'Lỗi đã xuất hiện ít nhất 1 lần trong chu kỳ vận hành hiện tại.',
  },
  {
    bit: 2,
    maskHex: '0x04',
    name: 'pendingDTC',
    resetOnClear: true,
    resetOnNewCycle: 'Về 0 sau 1 chu kỳ chạy hoàn chỉnh không tái lỗi',
    meaning: 'Lỗi xuất hiện trong chu kỳ hiện tại hoặc chu kỳ vừa kết thúc, đang chờ xác nhận Confirmed.',
  },
  {
    bit: 3,
    maskHex: '0x08',
    name: 'confirmedDTC',
    resetOnClear: true,
    resetOnNewCycle: 'Không (chỉ mất qua Aging Counter hoặc 0x14)',
    meaning: 'Lỗi đã đủ ngưỡng xác nhận và được lưu bền vững vào bộ nhớ NvM.',
  },
  {
    bit: 4,
    maskHex: '0x10',
    name: 'testNotCompletedSinceLastClear',
    resetOnClear: true,
    resetOnNewCycle: 'Không (được set 1 khi 0x14 Clear, về 0 khi monitor chạy xong 1 lần)',
    meaning: 'Bit = 1 nghĩa là sau lần ClearDTC (0x14), hàm chẩn đoán này chưa chạy hoàn tất lần nào.',
  },
  {
    bit: 5,
    maskHex: '0x20',
    name: 'testFailedSinceLastClear',
    resetOnClear: true,
    resetOnNewCycle: 'Không (giữ lịch sử tới khi ClearDTC 0x14)',
    meaning: 'Monitor đã từng fail ít nhất 1 lần kể từ lần xóa lỗi 0x14 gần nhất.',
  },
  {
    bit: 6,
    maskHex: '0x40',
    name: 'testNotCompletedThisOperationCycle',
    resetOnClear: true,
    resetOnNewCycle: 'Set về 1 khi bắt đầu Operation Cycle mới',
    meaning: 'Monitor chưa chạy xong lần kiểm tra nào trong chu kỳ vận hành hiện tại.',
  },
  {
    bit: 7,
    maskHex: '0x80',
    name: 'warningIndicatorRequested',
    resetOnClear: true,
    resetOnNewCycle: 'Quản lý theo Dem indicator',
    meaning: 'ECU yêu cầu bật đèn cảnh báo (MIL / Check Engine / ABS Lamp) cho DTC này.',
  },
];

export const ALL_UDS_SERVICES: FullUdsService[] = [
  // Diagnostic and Communication Management (11 SIDs)
  {
    sid: '0x10',
    mnemonic: 'DSC',
    name: 'DiagnosticSessionControl',
    unit: 'Diagnostic & Comm Mgmt',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: true,
    hasSubFunction: true,
    roeAllowed: false,
    addressing: 'Physical & Functional',
    sessionMatrix: { defaultSess: 'ISO Yes', extendedSess: true, programmingSess: true },
    autosarDcm: 'DcmDsd -> Dsl/DspSessionControl -> BswM_Dcm_CommunicationMode / SchM_Switch_DcmDiagnosticSessionControl',
    isoVsOemPolicy:
      'ISO chuẩn bắt buộc hỗ trợ trong Default Session; việc cho phép nhảy thẳng 0x01 → 0x02 (Programming) hay buộc qua Extended (0x03) là cấu hình riêng của OEM.',
    requestLayout: '10 <SessionType> (Bit 7 = SPRMIB)',
    posRespLayout: '50 <SessionType> <P2_Hi> <P2_Lo> <P2*_Hi> <P2*_Lo>',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x10', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'SubFunction', detail: 'Bit7 SPRMIB | Bits6..0 SessionType', kind: 'sub' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x50', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'SessionType', detail: '0x01..0x04 / OEM', kind: 'sub' },
      { bytePos: 'Byte 3..4', name: 'P2Server_max', detail: 'uint16 (1 ms/bit)', kind: 'param' },
      { bytePos: 'Byte 5..6', name: 'P2*Server_max', detail: 'uint16 (10 ms/bit)', kind: 'param' },
    ],
    subParamHeading: 'Giá trị diagnosticSessionType (Bits 6..0)',
    subParams: [
      { code: '0x01', name: 'defaultSession', detail: 'Phiên mặc định sau Power-On. Quay về 0x01 tự reset Security/Auth, CommCtrl ($28), Periodic ($2A), IO ($2F).' },
      { code: '0x02', name: 'programmingSession', detail: 'Phiên Bootloader để nạp Flash (0x34/0x36/0x37). Nhiều OEM yêu cầu điều kiện tốc độ = 0 & qua 0x03 trước.' },
      { code: '0x03', name: 'extendedDiagnosticSession', detail: 'Mở khóa kiểm tra, hiệu chỉnh, ControlDTCSetting (0x85), CommunicationControl (0x28), SecurityAccess (0x27).' },
      { code: '0x04', name: 'safetySystemDiagnosticSession', detail: 'Phiên chuyên biệt cho hệ thống an toàn (Airbag, ABS/ESC, EPS).' },
      { code: '0x40..0x5F', name: 'vehicleManufacturerSpecific', detail: 'Dải dành riêng cho hãng xe (OEM).' },
      { code: '0x60..0x7E', name: 'systemSupplierSpecific', detail: 'Dải dành riêng cho nhà cung cấp ECU (Tier-1).' },
    ],
    applicableNrcs: ['0x12 SFNS', '0x13 IMLOIF', '0x22 CNC', '0x7E SFNSIAS'],
    exampleTx: '10 03',
    exampleRx: '50 03 00 32 01 F4',
    exampleNote: 'Vào Extended Session (0x03); ECU báo P2 = 0x0032 (50 ms) và P2* = 0x01F4 × 10 ms = 5000 ms.',
    notes:
      'Chuyển giữa bất kỳ Non-Default Session nào cũng tự động khóa SecurityAccess (0x27) & Authentication (0x29).',
  },
  {
    sid: '0x11',
    mnemonic: 'ER',
    name: 'ECUReset',
    unit: 'Diagnostic & Comm Mgmt',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: false,
    hasSubFunction: true,
    roeAllowed: false,
    addressing: 'Physical & Functional',
    sessionMatrix: { defaultSess: 'OEM Config', extendedSess: true, programmingSess: true },
    autosarDcm: 'Dcm -> BswM / EcuM_SelectShutdownTarget() / SchM_Switch_DcmEcuReset -> Mcu_PerformReset()',
    isoVsOemPolicy:
      'Bảng tham chiếu Softing đánh dấu Non-Default; theo ISO 14229-1 nhà sản xuất tự quyết định cho phép Reset ở Default Session hay đòi Extended/Security & điều kiện an toàn (tốc độ = 0).',
    requestLayout: '11 <ResetType: 01..05>',
    posRespLayout: '51 <ResetType> [powerDownTime]',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x11', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'ResetType', detail: 'Bit7 SPRMIB | Bits6..0 resetType', kind: 'sub' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x51', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'ResetType', detail: 'Echo ResetType', kind: 'sub' },
      { bytePos: 'Byte 3', name: 'powerDownTime', detail: 'Chỉ có khi ResetType = 0x04 (s)', kind: 'opt' },
    ],
    subParamHeading: 'Giá trị resetType (Bits 6..0)',
    subParams: [
      { code: '0x01', name: 'hardReset', detail: 'Mô phỏng ngắt nguồn hoàn toàn (KL30 / Power-On Reset) — nạp lại toàn bộ RAM/NVM/MCAL.' },
      { code: '0x02', name: 'keyOffOnReset', detail: 'Mô phỏng tắt/bật khóa điện Ignition (KL15 Cycle).' },
      { code: '0x03', name: 'softReset', detail: 'Khởi động lại phần mềm ứng dụng (Software Jump) mà không nhất thiết ngắt phần cứng ngoại vi.' },
      { code: '0x04', name: 'enableRapidPowerShutDown', detail: 'Yêu cầu ECU vào chế độ ngủ/ngắt nguồn nhanh; phản hồi có thêm byte powerDownTime.' },
      { code: '0x05', name: 'disableRapidPowerShutDown', detail: 'Hủy chế độ Rapid Power Shut Down đã kích hoạt trước đó.' },
    ],
    applicableNrcs: ['0x12 SFNS', '0x13 IMLOIF', '0x22 CNC', '0x33 SAD', '0x7E SFNSIAS', '0x7F SNSIAS', '0x88 VSTH'],
    exampleTx: '11 01',
    exampleRx: '51 01',
    exampleNote: 'ECU BẮT BUỘC gửi 0x51 01 hoàn tất trên bus rồi mới kích hoạt phần cứng MCU reset.',
    notes: 'Sau khi Reset hoàn tất, ECU luôn khởi động lại vào Default Session (0x01) với Security đã khóa.',
  },
  {
    sid: '0x27',
    mnemonic: 'SA',
    name: 'SecurityAccess',
    unit: 'Diagnostic & Comm Mgmt',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: false,
    hasSubFunction: true,
    roeAllowed: false,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'OEM Config', extendedSess: true, programmingSess: true },
    autosarDcm: 'DcmDspSecurity -> GetSeed() / CompareKey() / GetSecurityAttemptCounter()',
    isoVsOemPolicy:
      'Thường chỉ cấu hình trong Non-Default Session. Độ dài Seed/Key, số lần thử sai tối đa, thời gian phạt delay timer và thuật toán bảo mật hoàn toàn do OEM định nghĩa.',
    requestLayout: '27 <Odd: RequestSeed> [SecurityAccessDataRecord] | 27 <Even=Odd+1: SendKey> <Key...>',
    posRespLayout: '67 <Odd> <Seed...> | 67 <Even>',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x27', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'SecurityLevel', detail: 'Odd = ReqSeed | Even = SendKey', kind: 'sub' },
      { bytePos: 'Byte 3..N', name: 'Data / Key', detail: 'Tùy chọn ở ReqSeed | Key ở SendKey', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x67', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'SecurityLevel', detail: 'Echo SubFunction', kind: 'sub' },
      { bytePos: 'Byte 3..N', name: 'SecuritySeed', detail: 'Chỉ có ở ReqSeed (0x00..00 nếu đã mở)', kind: 'opt' },
    ],
    subParamHeading: 'Quy ước cặp Sub-Function Seed / Key',
    subParams: [
      { code: '0x01 / 0x02', name: 'Level 1 (RequestSeed / SendKey)', detail: 'Mức truy cập tiêu chuẩn (ví dụ ghi DID hiệu chỉnh / bảo dưỡng).' },
      { code: '0x03..0x41 (Odd/Even)', name: 'Higher Levels (ví dụ 0x11/0x12 Flashing)', detail: 'Cặp Lẻ = xin Seed, Chẵn = Lẻ + 1 = gửi Key cho cùng 1 Security Level.' },
      { code: 'Rule: Already Unlocked', name: 'Seed = 0x00...00', detail: 'Theo ISO 14229-1, nếu mức Security này ĐÃ được mở khóa trước đó, RequestSeed trả Seed toàn byte 0x00.' },
    ],
    applicableNrcs: ['0x12 SFNS', '0x13 IMLOIF', '0x22 CNC', '0x24 RSE', '0x31 ROOR', '0x35 IK', '0x36 ENOA', '0x37 RTDNE', '0x7E SFNSIAS', '0x7F SNSIAS'],
    exampleTx: '27 01 → Rx: 67 01 12 34 56 78  |  Tx: 27 02 B7 91 F3 DD',
    exampleRx: '67 02',
    exampleNote: 'Gửi SendKey (27 02) trước RequestSeed (27 01) bị trả NRC 0x24 (RSE). Sai Key vượt ngưỡng trả 0x36 (ENOA) → khóa timer trả 0x37 (RTDNE).',
    notes: 'Trong ISO 14229-1:2020 có thể kết hợp hoặc thay thế bằng 0x29 Authentication dùng chứng chỉ số PKI.',
  },
  {
    sid: '0x28',
    mnemonic: 'CC',
    name: 'CommunicationControl',
    unit: 'Diagnostic & Comm Mgmt',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: false,
    hasSubFunction: true,
    roeAllowed: false,
    addressing: 'Physical & Functional',
    sessionMatrix: { defaultSess: 'No', extendedSess: true, programmingSess: true },
    autosarDcm: 'Dcm -> BswM_Dcm_CommunicationMode_CurrentState() -> ComM / Com IPDU groups / CanNm',
    isoVsOemPolicy:
      'Hầu hết OEM chỉ cho phép trong Extended Session (0x03) trước khi nạp Flash nhằm giữ im lặng bus ứng dụng & NM (vẫn giữ kênh UDS sống!).',
    requestLayout: '28 <ControlType: 00..05> <CommunicationType> [NodeId_2B]',
    posRespLayout: '68 <ControlType>',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x28', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'ControlType', detail: '00..05 + Bit7 SPRMIB', kind: 'sub' },
      { bytePos: 'Byte 3', name: 'CommType', detail: 'Subnet (7..4) | MsgType (1..0)', kind: 'param' },
      { bytePos: 'Byte 4..5', name: 'NodeId', detail: 'Chỉ có khi ControlType = 04/05', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x68', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'ControlType', detail: 'Echo ControlType', kind: 'sub' },
    ],
    subParamHeading: 'ControlType (0x00..0x05) & CommunicationType',
    subParams: [
      { code: '0x00', name: 'enableRxAndTx', detail: 'Bật lại cả truyền và nhận thông điệp theo CommunicationType.' },
      { code: '0x01', name: 'enableRxAndDisableTx', detail: 'Vẫn nghe bus nhưng cấm ECU phát Application/NM.' },
      { code: '0x02', name: 'disableRxAndEnableTx', detail: 'Ngừng nhận nhưng cho phép phát.' },
      { code: '0x03', name: 'disableRxAndTx', detail: 'Cấm cả Tx & Rx Application/NM (thường dùng cùng 0x85 02 trước Flashing).' },
      { code: '0x04 / 0x05', name: '...WithEnhancedAddressInformation', detail: 'Điều khiển theo nodeIdentificationNumber (ECU đích cụ thể sau gateway).' },
      { code: 'CommType Bits', name: '01=App | 10=NM | 11=App+NM', detail: 'Bits 1..0 chọn loại PDU; Bits 7..4 = 0x0 (mọi subnet) hoặc ID subnet.' },
    ],
    applicableNrcs: ['0x12 SFNS', '0x13 IMLOIF', '0x22 CNC', '0x31 ROOR', '0x7E SFNSIAS', '0x7F SNSIAS'],
    exampleTx: '28 03 03',
    exampleRx: '68 03',
    exampleNote: 'Tắt cả Rx & Tx cho cả Normal App Messages + Network Management Messages (0x03 = App+NM).',
    notes: 'Quay về Default Session (0x10 01 hoặc S3 timeout) bắt buộc tự động khôi phục Enable Rx & Tx.',
  },
  {
    sid: '0x29',
    mnemonic: 'AUTH',
    name: 'Authentication',
    unit: 'Diagnostic & Comm Mgmt',
    isoEdition: '2020 Only',
    defaultSession: true,
    hasSubFunction: true,
    roeAllowed: false,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'ISO Yes', extendedSess: true, programmingSess: true },
    autosarDcm: 'AUTOSAR R20-11+ DcmAuthentication -> KeyM (Certificate verify) + Csm (Signature/RNG)',
    isoVsOemPolicy:
      'Mới từ ISO 14229-1:2020 nhằm thay thế shared-secret 0x27 bằng xác thực PKI (APCE) hoặc Challenge-Response bất đối xứng (ACR). Cho phép thực thi ngay từ Default Session.',
    requestLayout: '29 <authTask: 00..08> [commConfig / Cert / Challenge / ProofOfOwnership...]',
    posRespLayout: '69 <authTask> <returnParameter> [Challenge / Cert / EphemeralPublicKey...]',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x29', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'authTask', detail: '0x00..0x08 + Bit7 SPRMIB', kind: 'sub' },
      { bytePos: 'Byte 3..N', name: 'Auth Payload', detail: 'commConfig, Length + Cert/Sig/Challenge', kind: 'param' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x69', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'authTask', detail: 'Echo SubFunction', kind: 'sub' },
      { bytePos: 'Byte 3', name: 'returnParameter', detail: '0x00..0x12 (Auth status/config)', kind: 'param' },
      { bytePos: 'Byte 4..N', name: 'Server Output', detail: 'ChallengeServer / CertServer', kind: 'opt' },
    ],
    subParamHeading: 'Tất cả 9 Sub-Function của 0x29 Authentication (ISO 14229-1:2020)',
    subParams: [
      { code: '0x00', name: 'deAuthenticate', detail: 'Hủy trạng thái đã xác thực, thu hồi mọi Role/Privilege hiện hành.' },
      { code: '0x01', name: 'verifyCertificateUnidirectional', detail: 'Tester gửi Certificate lên ECU xác minh (APCE) và nhận Challenge.' },
      { code: '0x02', name: 'verifyCertificateBidirectional', detail: 'Xác thực 2 chiều (Mutual Auth): cả ECU và Tester đều trao đổi & xác minh Cert.' },
      { code: '0x03', name: 'proofOfOwnership', detail: 'Tester ký lên Challenge của ECU bằng Private Key để chứng minh sở hữu Cert.' },
      { code: '0x04', name: 'transmitCertificate', detail: 'Nạp/cập nhật Certificate trung gian hoặc Role Certificate.' },
      { code: '0x05', name: 'requestChallengeForAuthentication', detail: 'Luồng ACR: Tester xin Challenge từ ECU trước khi ký.' },
      { code: '0x06', name: 'verifyProofOfOwnershipUnidirectional', detail: 'Luồng ACR 1 chiều: ECU xác minh chữ ký của Tester lên Challenge.' },
      { code: '0x07', name: 'verifyProofOfOwnershipBidirectional', detail: 'Luồng ACR 2 chiều: xác minh hai chiều không trao đổi Cert đầy đủ.' },
      { code: '0x08', name: 'authenticationConfiguration', detail: 'Hỏi cấu hình ECU hỗ trợ APCE hay ACR trước khi bắt đầu.' },
    ],
    applicableNrcs: ['0x12 SFNS', '0x13 IMLOIF', '0x22 CNC', '0x24 RSE', '0x50..0x57 CertFailed', '0x58 OVF', '0x7E SFNSIAS'],
    exampleTx: '29 08  → Rx: 69 08 02  |  Tx: 29 01 00 <Cert...>',
    exampleRx: '69 01 11 <ChallengeServer...>',
    exampleNote: 'Bước 0x08 trả returnParameter = 0x02 (APCE). Nếu chữ ký Cert hỏng trả NRC 0x51, sai ProofOfOwnership trả 0x58.',
    notes: 'Đi kèm bộ NRC riêng `0x34` (AuthenticationRequired) và `0x50..0x58` rất chi tiết.',
  },
  {
    sid: '0x3E',
    mnemonic: 'TP',
    name: 'TesterPresent',
    unit: 'Diagnostic & Comm Mgmt',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: false,
    hasSubFunction: true,
    roeAllowed: false,
    addressing: 'Physical & Functional',
    sessionMatrix: { defaultSess: 'ISO Yes', extendedSess: true, programmingSess: true },
    autosarDcm: 'DslInternal_ResetS3ServerTimer() (Xử lý ngay tại tầng Dsl, không cần gọi xuống Dsp)',
    isoVsOemPolicy:
      'ISO 14229-1 cho phép nhận 3E ở Default Session (trả 7E 00 nếu Bit 7=0), nhưng tác dụng giữ timer S3Server chỉ phát sinh ở Non-Default Session.',
    requestLayout: '3E <00 | 80>',
    posRespLayout: '7E 00 (Im lặng nếu Bit 7 = 1)',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x3E', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'zeroSubFunction', detail: 'Bit7 SPRMIB | Bits6..0 = 0x00', kind: 'sub' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x7E', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'zeroSubFunction', detail: '0x00', kind: 'sub' },
    ],
    subParamHeading: 'Quy ước zeroSubFunction',
    subParams: [
      { code: '0x00', name: 'zeroSubFunction (SPRMIB = 0)', detail: 'Reset S3Server và yêu cầu ECU trả về 0x7E 0x00.' },
      { code: '0x80', name: 'zeroSubFunction (SPRMIB = 1)', detail: 'Reset S3Server và ẨN Positive Response — chuẩn thực tế gửi định kỳ mỗi ~2s qua 0x7DF.' },
    ],
    applicableNrcs: ['0x12 SFNS (nếu Bits 6..0 != 0)', '0x13 IMLOIF'],
    exampleTx: '3E 80 (gửi qua 0x7DF mỗi 2000ms)',
    exampleRx: '(Suppressed — không làm nghẽn bus CAN)',
    exampleNote: 'Mọi giá trị Bits 6..0 khác 0x00 (như 3E 01) phải bị từ chối với NRC 0x12 (trừ khi bị ẩn trên 0x7DF).',
    notes: 'Bất kỳ request UDS hợp lệ nào tới ECU (không chỉ 0x3E) đều cũng giúp reset lại timer S3Server.',
  },
  {
    sid: '0x83',
    mnemonic: 'ATP',
    name: 'AccessTimingParameter',
    unit: 'Diagnostic & Comm Mgmt',
    isoEdition: '2006 / 2013 (Withdrawn in 2020)',
    defaultSession: false,
    hasSubFunction: true,
    roeAllowed: false,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'No', extendedSess: true, programmingSess: true },
    autosarDcm: 'Legacy DspAccessTimingParameter (Loại bỏ trong các bản AUTOSAR mới theo ISO 14229-1:2020)',
    isoVsOemPolicy:
      'ĐÃ BỊ RÚT BỎ (Withdrawn) trong ISO 14229-1:2020. Chỉ gặp trên các ECU/tiêu chuẩn đời cũ theo ISO 14229-1:2006 hoặc 2013.',
    requestLayout: '83 <01..04> [TimingParameterRequestRecord]',
    posRespLayout: 'C3 <01..04> [TimingParameterResponseRecord]',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x83 (Withdrawn 2020)', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'TimingParamAccessType', detail: '0x01..0x04 + SPRMIB', kind: 'sub' },
      { bytePos: 'Byte 3..N', name: 'TimingRecord', detail: 'P2_Hi/Lo, P2*_Hi/Lo (khi = 04)', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0xC3', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'AccessType', detail: 'Echo SubFunction', kind: 'sub' },
      { bytePos: 'Byte 3..N', name: 'TimingRecord', detail: 'Có khi SubFunc = 01 hoặc 03', kind: 'opt' },
    ],
    subParamHeading: 'timingParameterAccessType (2006 / 2013)',
    subParams: [
      { code: '0x01', name: 'readExtendedTimingParameterSet', detail: 'Đọc giới hạn timing mở rộng tối thiểu/tối đa ECU hỗ trợ.' },
      { code: '0x02', name: 'setTimingParametersToDefaultValues', detail: 'Khôi phục P2/P2* về mặc định của Session.' },
      { code: '0x03', name: 'readCurrentlyActiveTimingParameters', detail: 'Đọc giá trị P2/P2* hiện hành đang áp dụng.' },
      { code: '0x04', name: 'setTimingParametersToGivenValues', detail: 'Ghi cấu hình P2Server_max & P2*Server_max mới.' },
    ],
    applicableNrcs: ['0x11 SNS (trên ECU 2020)', '0x12 SFNS', '0x13 IMLOIF', '0x31 ROOR', '0x7E SFNSIAS', '0x7F SNSIAS'],
    exampleTx: '83 03',
    exampleRx: 'C3 03 00 32 01 F4 (hoặc 7F 83 11 trên ECU chuẩn 2020)',
    exampleNote: 'Hiện tại P2/P2* được trao đổi trực tiếp qua byte 3..6 trong 0x50 DiagnosticSessionControl.',
    notes: 'Không thiết kế dịch vụ này cho các dự án ECU mới tuân thủ ISO 14229-1:2020 trở đi.',
  },
  {
    sid: '0x84',
    mnemonic: 'SDT',
    name: 'SecuredDataTransmission',
    unit: 'Diagnostic & Comm Mgmt',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: false,
    hasSubFunction: false,
    roeAllowed: false,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'OEM Config', extendedSess: true, programmingSess: true },
    autosarDcm: 'Dcm -> Csm (Encrypt/Decrypt/MAC) hoặc Crypto Service Wrapper theo ISO 15764',
    isoVsOemPolicy:
      'ISO 14229-1 quy định cấu trúc vỏ bọc Secured Wrapper (Administrative Parameter + Signature/Encryption); bản 2020 bổ sung các NRC 0x38, 0x39, 0x3A.',
    requestLayout: '84 <SecurityDataRequestRecord (AdminParam + Encapsulated UDS Request + MAC/Sign)>',
    posRespLayout: 'C4 <SecurityDataResponseRecord>',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x84', kind: 'sid' },
      { bytePos: 'Byte 2..3', name: 'AdminParam', detail: 'Cờ mã hóa / ký / phiên bản khóa', kind: 'param' },
      { bytePos: 'Byte 4..K', name: 'SecuredPayload', detail: 'Inner UDS PDU đã mã hóa/bọc', kind: 'param' },
      { bytePos: 'Byte K+1..N', name: 'Auth / MAC', detail: 'Chữ ký xác thực / Tag toàn vẹn', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0xC4', kind: 'sid' },
      { bytePos: 'Byte 2..N', name: 'SecurityRespRecord', detail: 'AdminParam + Inner Response + MAC', kind: 'param' },
    ],
    applicableNrcs: ['0x13 IMLOIF', '0x38 SDTR', '0x39 SDTNA', '0x3A SDF (Verify Failed)', '0x7F SNSIAS'],
    exampleTx: '84 <Admin: 00 01> <Encrypted(2E F1 90 ...)> <MAC>',
    exampleRx: 'C4 <Admin: 00 01> <Encrypted(6E F1 90)> <MAC>',
    exampleNote: 'Nếu ECU đòi kênh bảo mật mà Tester gửi bản tin trần (không bọc qua 0x84), ISO 2020 trả NRC 0x38.',
    notes: 'Không dùng Sub-Function byte. Nội dung bên trong 0x84 là 1 thông điệp UDS hoàn chỉnh khác.',
  },
  {
    sid: '0x85',
    mnemonic: 'CDTCS',
    name: 'ControlDTCSetting',
    unit: 'Diagnostic & Comm Mgmt',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: false,
    hasSubFunction: true,
    roeAllowed: false,
    addressing: 'Physical & Functional',
    sessionMatrix: { defaultSess: 'No', extendedSess: true, programmingSess: false },
    autosarDcm: 'Dcm -> Dem_DisableDTCSetting() / Dem_EnableDTCSetting()',
    isoVsOemPolicy:
      'Thường mở trong Extended Session (0x03) trước khi dùng 0x28 CommunicationControl tắt bus khi nạp Flash toàn xe.',
    requestLayout: '85 <DTCSettingType: 01 On / 02 Off> [DTCSettingControlOptionRecord]',
    posRespLayout: 'C5 <DTCSettingType>',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x85', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'DTCSettingType', detail: '01 On | 02 Off + SPRMIB', kind: 'sub' },
      { bytePos: 'Byte 3..N', name: 'OptionRecord', detail: 'Danh sách DTC cần kiểm soát (tùy chọn)', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0xC5', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'DTCSettingType', detail: 'Echo SubFunction', kind: 'sub' },
    ],
    subParamHeading: 'DTCSettingType (Bits 6..0)',
    subParams: [
      { code: '0x01', name: 'on', detail: 'Cho phép AUTOSAR Dem cập nhật và lưu DTC mới vào Event Memory bình thường.' },
      { code: '0x02', name: 'off', detail: 'Tạm dừng lưu DTC mới (thường phát qua Functional 0x7DF tới toàn mạng xe khi Flash một ECU).' },
    ],
    applicableNrcs: ['0x12 SFNS', '0x13 IMLOIF', '0x22 CNC', '0x31 ROOR', '0x7E SFNSIAS', '0x7F SNSIAS'],
    exampleTx: '85 82 (trên Functional 0x7DF)',
    exampleRx: '(Suppressed — tất cả ECU trên bus tạm ngưng ghi DTC)',
    exampleNote: 'Nếu quên gửi 85 01, ECU tự động bật lại DTC Setting khi rớt về Default Session.',
    notes: 'Không xóa các DTC đã có sẵn (muốn xóa phải dùng 0x14); 0x85 chỉ chặn cập nhật trạng thái DTC trong khi bảo trì.',
  },
  {
    sid: '0x86',
    mnemonic: 'ROE',
    name: 'ResponseOnEvent',
    unit: 'Diagnostic & Comm Mgmt',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: true,
    hasSubFunction: true,
    roeAllowed: false,
    addressing: 'Physical & Functional',
    sessionMatrix: { defaultSess: 'ISO Yes', extendedSess: true, programmingSess: false },
    autosarDcm: 'DcmDspRoe -> Theo dõi DTC status change / DID value change và tự kích phát ServiceToRespondTo',
    isoVsOemPolicy:
      'ISO 14229-1 cho phép dùng ở Default Session và không bắt buộc giữ 0x3E liên tục nếu Event đã kích hoạt bền vững (Bit 6 StorageState = 1).',
    requestLayout: '86 <Bit7 SPRMIB | Bit6 StorageState | Bits5..0 EventType> <eventWindowTime> [eventRecord] [serviceToRespondTo]',
    posRespLayout: 'C6 <EventType> <numIdentifiedEvents> <eventWindowTime> ... (+ các Event Response)',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x86', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'SubFunction*', detail: 'Bit7 SPR | Bit6 Store | Bits5..0 Event', kind: 'sub' },
      { bytePos: 'Byte 3', name: 'eventWindowTime', detail: 'Thời hạn theo dõi (0x02 = infinite)', kind: 'param' },
      { bytePos: 'Byte 4..N', name: 'Event + Service', detail: 'Điều kiện trigger + DID/DTC/0x22/0x19...', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0xC6', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'EventType', detail: 'Echo SubFunction', kind: 'sub' },
      { bytePos: 'Byte 3..N', name: 'Activated Info', detail: 'numOfEvents + eventWindowTime...', kind: 'param' },
    ],
    subParamHeading: 'Cấu trúc đặc biệt Bit 6 + EventType (Bits 5..0)',
    subParams: [
      { code: 'Bit 6 StorageState', name: '0 = doNotStore | 1 = storeEvent', detail: 'Chỉ DUY NHẤT dịch vụ 0x86 dùng Bit 6 của byte Sub-Function để lưu cấu hình event vào NvM qua chu kỳ ngủ.' },
      { code: '0x00 / 0x05 / 0x06', name: 'stop / start / clearResponseOnEvent', detail: 'Quản lý vòng đời logic theo dõi sự kiện trên ECU.' },
      { code: '0x01', name: 'onDTCStatusChange', detail: 'ECU tự động phát phản hồi (thường gọi kèm $19) ngay khi có DTC thay đổi trạng thái.' },
      { code: '0x02', name: 'onTimerInterrupt', detail: 'Tự động phát phản hồi theo chu kỳ timer nội bộ.' },
      { code: '0x03 / 0x07', name: 'onChangeOfDID / onComparisonOfValues', detail: 'Tự phát dữ liệu (thường $22/$2A/$2F/$31) khi giá trị DID thay đổi hoặc vượt ngưỡng.' },
      { code: '0x04', name: 'reportActivatedEvents', detail: 'Hỏi danh sách các event RoE hiện đang kích hoạt.' },
    ],
    applicableNrcs: ['0x12 SFNS', '0x13 IMLOIF', '0x22 CNC', '0x24 RSE', '0x31 ROOR', '0x7E SFNSIAS'],
    exampleTx: '86 01 02 01 19 02 08 (Setup onDTCChange)  →  86 05 02 (Start)',
    exampleRx: 'C6 01 00 02 ... rồi khi có lỗi sẽ tự bắn: 59 02 FF C1 00 87 2F',
    exampleNote: 'Sau 1..2 request setup & start, ECU tự động gửi 0..N bản tin event-driven mỗi khi lỗi phát sinh.',
    notes: 'Chỉ các dịch vụ có cột RoE = Yes (chủ yếu $19, $2A, $2F, $31, hoặc $22 qua event DID) mới bọc vào ServiceToRespondTo.',
  },
  {
    sid: '0x87',
    mnemonic: 'LC',
    name: 'LinkControl',
    unit: 'Diagnostic & Comm Mgmt',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: false,
    hasSubFunction: true,
    roeAllowed: false,
    addressing: 'Physical & Functional',
    sessionMatrix: { defaultSess: 'No', extendedSess: true, programmingSess: true },
    autosarDcm: 'Dcm -> BswM_Dcm_LinkControl / CanSM_SetBaudrate (nâng tốc độ bus tạm thời khi Flash)',
    isoVsOemPolicy:
      'Chỉ dùng ở Non-Default Session để tăng baudrate (ví dụ từ 500 kbps lên 2 Mbps trên CAN FD hoặc thay đổi baudrate UART/K-Line).',
    requestLayout: '87 <01 | 02 | 03> [modeIdentifier (1B) hoặc linkRecord (3B)]',
    posRespLayout: 'C7 <01 | 02 | 03>',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x87', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'LinkControlType', detail: '01 VerifyFixed | 02 VerifySpec | 03 Transition', kind: 'sub' },
      { bytePos: 'Byte 3..N', name: 'Baudrate Param', detail: '1B Fixed Id (01) hoặc 3B Specific (02)', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0xC7', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'LinkControlType', detail: 'Echo SubFunction', kind: 'sub' },
    ],
    subParamHeading: 'Quy trình 2 bước Verify → Transition',
    subParams: [
      { code: '0x01', name: 'verifyModeTransitionWithFixedParameter', detail: 'Kiểm tra ECU có hỗ trợ mã baudrate chuẩn ISO (ví dụ 0x11 = CAN 500k, 0x12 = CAN 1M).' },
      { code: '0x02', name: 'verifyModeTransitionWithSpecificParameter', detail: 'Kiểm tra baudrate tùy chỉnh (3 byte hex).' },
      { code: '0x03', name: 'transitionMode', detail: 'Ra lệnh chuyển tốc độ ngay: ECU trả 0xC7 03 ở tốc độ CŨ rồi chuyển phần cứng sang tốc độ MỚI.' },
    ],
    applicableNrcs: ['0x12 SFNS', '0x13 IMLOIF', '0x22 CNC', '0x24 RSE (gọi 03 trước 01/02)', '0x31 ROOR', '0x7F SNSIAS'],
    exampleTx: '87 01 11 (Verify) → Rx: C7 01  |  Tx: 87 03 (Transition)',
    exampleRx: 'C7 03 (phát ở tốc độ cũ, sau đó cả Tester & ECU đổi tốc độ)',
    exampleNote: 'Nếu không giữ đúng 2 pha Verify → Transition, ECU trả NRC 0x24 RequestSequenceError.',
    notes: 'Khi quay về Default Session hoặc ECU Reset, tốc độ truyền trở lại cấu hình mặc định ban đầu.',
  },

  // Data Transmission (7 SIDs)
  {
    sid: '0x22',
    mnemonic: 'RDBI',
    name: 'ReadDataByIdentifier',
    unit: 'Data Transmission',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: true,
    hasSubFunction: false,
    roeAllowed: false,
    addressing: 'Physical & Functional',
    sessionMatrix: { defaultSess: 'ISO Yes', extendedSess: true, programmingSess: true },
    autosarDcm: 'DcmDspDid -> DcmDspData (Sender-Receiver Port / Client-Server ReadData / NvM Block)',
    isoVsOemPolicy:
      'ISO 14229-1 cho phép chạy ở Default Session và ghép nhiều DID 2-byte vào cùng 1 request; quyền Session/Security từng DID riêng do OEM gán.',
    requestLayout: '22 <DID_1_Hi> <DID_1_Lo> [<DID_2_Hi> <DID_2_Lo> ...]',
    posRespLayout: '62 <DID_1_Hi> <DID_1_Lo> <Data_1...> [<DID_2...> <Data_2...>]',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x22', kind: 'sid' },
      { bytePos: 'Byte 2..3', name: 'dataIdentifier #1', detail: 'uint16 (ví dụ F1 90 = VIN)', kind: 'param' },
      { bytePos: 'Byte 4..N', name: 'dataIdentifier #2..K', detail: 'Ghép thêm nhiều DID (tùy chọn)', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x62', kind: 'sid' },
      { bytePos: 'Byte 2..3', name: 'DID #1', detail: '0xF1 0x90', kind: 'param' },
      { bytePos: 'Byte 4..M', name: 'dataRecord #1', detail: 'Payload của DID #1', kind: 'param' },
      { bytePos: 'Tiếp theo', name: 'DID #2 + Data #2', detail: 'Lặp lại cho các DID tiếp theo', kind: 'opt' },
    ],
    subParamHeading: 'Dải DID chuẩn hóa trong ISO 14229-1 Annex C',
    subParams: [
      { code: '0xF180..0xF19F', name: 'Vehicle / ECU Identification DIDs', detail: 'F186 ActiveSession, F187 SparePartNum, F18A SysSupplier, F190 VIN, F191 ECU HW Version.' },
      { code: '0xF200..0xF2FF', name: 'Periodic / Dynamic DIDs', detail: 'Dùng kết hợp với 0x2A ReadDataByPeriodicIdentifier và 0x2C DDDI.' },
      { code: 'Lưu ý Bit 7', name: 'KHÔNG có Sub-Function Byte', detail: 'Byte thứ 2 luôn là byte cao của DID (ví dụ 22 80 01 nghĩa là đọc DID 0x8001, KHÔNG phải Suppress!).' },
    ],
    applicableNrcs: ['0x13 IMLOIF', '0x14 RTL (quá nhiều DID làm tràn buffer)', '0x22 CNC', '0x31 ROOR', '0x33 SAD'],
    exampleTx: '22 F1 90 F1 86',
    exampleRx: '62 F1 90 57 56 57 ... F1 86 01',
    exampleNote: 'Đọc gộp VIN (0xF190) và ActiveDiagnosticSession (0xF186) trong cùng 1 transaction.',
    notes: 'Nếu 1 DID hợp lệ và 1 DID không tồn tại trong multi-DID: nếu không có DID nào hợp lệ trả 0x31; trường hợp còn lại theo cấu hình Dcm/ISO.',
  },
  {
    sid: '0x23',
    mnemonic: 'RMBA',
    name: 'ReadMemoryByAddress',
    unit: 'Data Transmission',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: true,
    hasSubFunction: false,
    roeAllowed: false,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'ISO Yes', extendedSess: true, programmingSess: true },
    autosarDcm: 'Dcm_ReadMemory() callout (DcmDspMemoryRangeInfo kiểm tra dải địa chỉ & quyền Session/Security)',
    isoVsOemPolicy:
      'ISO cho phép từ Default Session, nhưng trên ECU thương mại thực tế OEM thường khóa Security Level cao hoặc tắt hẳn (trả 0x11) để chống reverse-engineer firmware.',
    requestLayout: '23 <ALFID> <MemoryAddress...> <MemorySize...>',
    posRespLayout: '63 <DataRecord...>',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x23', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'ALFID', detail: 'Hi nibble = SizeLen | Lo = AddrLen', kind: 'param' },
      { bytePos: 'Byte 3..', name: 'memoryAddress', detail: '1..N bytes theo AddrLen (Big-Endian)', kind: 'param' },
      { bytePos: 'Cuối', name: 'memorySize', detail: '1..M bytes theo SizeLen (Big-Endian)', kind: 'param' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x63', kind: 'sid' },
      { bytePos: 'Byte 2..N', name: 'dataRecord', detail: 'Các byte đọc trực tiếp từ RAM/Flash', kind: 'param' },
    ],
    subParamHeading: 'Giải mã byte ALFID (addressAndLengthFormatIdentifier)',
    subParams: [
      { code: 'Bits 3..0 (Low Nibble)', name: 'Length of memoryAddress', detail: 'Ví dụ = 4 → trường Address dài 4 bytes (32-bit MCU).' },
      { code: 'Bits 7..4 (High Nibble)', name: 'Length of memorySize', detail: 'Ví dụ = 1 → trường Size dài 1 byte (tối đa 255 bytes/lần đọc).' },
      { code: 'Ví dụ ALFID = 0x14', name: 'Size 1B + Address 4B', detail: '23 14 20 00 10 00 10 → đọc 16 byte tại địa chỉ 0x20001000.' },
    ],
    applicableNrcs: ['0x11 SNS (nếu tắt)', '0x13 IMLOIF', '0x22 CNC', '0x31 ROOR (ALFID/Addr ngoài dải)', '0x33 SAD'],
    exampleTx: '23 14 20 00 01 00 08',
    exampleRx: '63 01 02 03 04 05 06 07 08',
    exampleNote: 'Đọc 8 bytes tại địa chỉ RAM 0x20000100.',
    notes: 'Không có Sub-Function byte. Không thể dùng để đọc vùng flash bị MPU bảo vệ nếu phần mềm không cho phép.',
  },
  {
    sid: '0x24',
    mnemonic: 'RSDBI',
    name: 'ReadScalingDataByIdentifier',
    unit: 'Data Transmission',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: true,
    hasSubFunction: false,
    roeAllowed: false,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'ISO Yes', extendedSess: true, programmingSess: false },
    autosarDcm: 'DcmDspDidSignal -> GetScalingInformation()',
    isoVsOemPolicy:
      'Ít phổ biến trên ECU dùng ODX/A2L sẵn; nhưng nếu triển khai giúp công cụ chẩn đoán hiểu tự động đơn vị và hệ số quy đổi từ tài liệu nhúng.',
    requestLayout: '24 <DID_Hi> <DID_Lo>',
    posRespLayout: '64 <DID_Hi> <DID_Lo> <ScalingByte #1> [ScalingByteExtension...]',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x24', kind: 'sid' },
      { bytePos: 'Byte 2..3', name: 'dataIdentifier', detail: 'DID 2 bytes', kind: 'param' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x64', kind: 'sid' },
      { bytePos: 'Byte 2..3', name: 'dataIdentifier', detail: 'Echo DID', kind: 'param' },
      { bytePos: 'Byte 4..N', name: 'scalingByte...', detail: 'Type (Hi) + ByteLen (Lo) + Formula/Unit', kind: 'param' },
    ],
    applicableNrcs: ['0x11 SNS', '0x13 IMLOIF', '0x22 CNC', '0x31 ROOR', '0x33 SAD'],
    exampleTx: '24 01 0C',
    exampleRx: '64 01 0C 01 91 12 ...',
    exampleNote: 'Trả về thông tin kiểu dữ liệu, số byte, công thức tuyến tính và đơn vị đo (VD: RPM) của DID 0x010C.',
    notes: 'Khác 0x22 ở chỗ 0x24 chỉ cho phép hỏi 1 DID mỗi lần và trả về metadata quy đổi thay vì giá trị đo tức thời.',
  },
  {
    sid: '0x2A',
    mnemonic: 'RDBPI',
    name: 'ReadDataByPeriodicIdentifier',
    unit: 'Data Transmission',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: false,
    hasSubFunction: false,
    roeAllowed: true,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'No', extendedSess: true, programmingSess: false },
    autosarDcm: 'DcmDspPeriodicTransmission -> Scheduler nội bộ đẩy PDU qua PduR (USDT hoặc UUDT)',
    isoVsOemPolicy:
      'Bắt buộc Non-Default Session. Chu kỳ phát (Slow/Medium/Fast) và số lượng Periodic DID phát đồng thời tối đa do OEM quy định.',
    requestLayout: '2A <transmissionMode: 01..04> <PeriodicDID_1> [PeriodicDID_2...]',
    posRespLayout: '6A + chuỗi gói định kỳ USDT (ISO-TP) hoặc UUDT (1 CAN frame không cần 0x6A)',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x2A', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'transmissionMode', detail: '01 Slow | 02 Med | 03 Fast | 04 Stop', kind: 'param' },
      { bytePos: 'Byte 3..N', name: 'periodicDataId', detail: '1 byte/ID (ám chỉ DID vùng 0xF2xx)', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x6A (Initial ACK)', kind: 'sid' },
      { bytePos: 'Định kỳ', name: 'USDT / UUDT', detail: 'Type 1 (có 0x6A) hoặc Type 2 (chỉ PDID+Data)', kind: 'param' },
    ],
    subParamHeading: 'transmissionMode (0x01..0x04) & Kiểu đóng khung ISO 15765-3',
    subParams: [
      { code: '0x01 / 0x02 / 0x03', name: 'sendAtSlowRate / MediumRate / FastRate', detail: 'Kích hoạt ECU tự đẩy dữ liệu định kỳ (byte PDID 1 byte ứng với 0xF2<PDID>).' },
      { code: '0x04', name: 'stopSending', detail: 'Dừng một vài PDID chỉ định (hoặc dừng tất cả nếu không kèm byte PDID).' },
      { code: 'UUDT Type 2', name: 'Unacknowledged Unsegmented (≤ 7B data)', detail: 'Bỏ cả PCI ISO-TP và Response SID 0x6A để nhét tối đa 7 byte payload vào 1 CAN frame.' },
    ],
    applicableNrcs: ['0x13 IMLOIF', '0x22 CNC', '0x31 ROOR', '0x33 SAD', '0x7F SNSIAS'],
    exampleTx: '2A 03 01 02 (Fast rate cho 0xF201 & 0xF202)',
    exampleRx: '6A  →  (Mỗi 50ms tự bắn): 01 <Data1...> và 02 <Data2...>',
    exampleNote: 'TransmissionMode là Data Parameter (không phải Sub-Function byte), không hỗ trợ Bit 7 SPRMIB.',
    notes: 'Tự động dừng phát định kỳ khi chuyển về Default Session (10 01 hoặc S3 timeout).',
  },
  {
    sid: '0x2C',
    mnemonic: 'DDDI',
    name: 'DynamicallyDefineDataIdentifier',
    unit: 'Data Transmission',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: true,
    hasSubFunction: true,
    roeAllowed: false,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'ISO Yes', extendedSess: true, programmingSess: false },
    autosarDcm: 'DcmDspDDDID -> Ánh xạ Dynamic DID (0xF200..0xF3FF) tới danh sách nguồn DID/Addr',
    isoVsOemPolicy:
      'Chuẩn ISO 14229-1 định nghĩa 0x2C CÓ Sub-Function byte với Bit 7 SPRMIB (một số bảng poster 2016 in thiếu tick nhưng phần text xác nhận có).',
    requestLayout: '2C <01 defineById | 02 defineByMem | 03 clear> <DynDID_2B> ...',
    posRespLayout: '6C <SubFunc> [<DynDID_Hi> <DynDID_Lo>]',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x2C', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'SubFunction', detail: '01 ByDID | 02 ByAddr | 03 Clear + SPR', kind: 'sub' },
      { bytePos: 'Byte 3..4', name: 'DynDID', detail: '0xF200..0xF3FF (tùy chọn khi 03 Clear All)', kind: 'opt' },
      { bytePos: 'Byte 5..N', name: 'Source Records', detail: 'SourceDID + PosInSrc + Size', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x6C', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'SubFunction', detail: 'Echo SubFunction', kind: 'sub' },
      { bytePos: 'Byte 3..4', name: 'DynDID', detail: 'Dynamic DID đã định nghĩa/xóa', kind: 'opt' },
    ],
    subParamHeading: 'definitionType (Bits 6..0)',
    subParams: [
      { code: '0x01', name: 'defineByIdentifier', detail: 'Gom byte cụ thể từ các DID có sẵn (SrcDID + Position + Size) vào DynDID.' },
      { code: '0x02', name: 'defineByMemoryAddress', detail: 'Gom dữ liệu từ các vùng nhớ RAM/Flash (ALFID + Address + Size) vào DynDID.' },
      { code: '0x03', name: 'clearDynamicallyDefinedDataIdentifier', detail: 'Xóa 1 DynDID chỉ định hoặc xóa sạch toàn bộ DynDID (nếu bỏ trống byte 3..4).' },
    ],
    applicableNrcs: ['0x12 SFNS', '0x13 IMLOIF', '0x22 CNC', '0x31 ROOR', '0x33 SAD', '0x7E SFNSIAS'],
    exampleTx: '2C 01 F2 10 01 0C 01 02',
    exampleRx: '6C 01 F2 10',
    exampleNote: 'Định nghĩa DID động 0xF210 lấy 2 byte từ vị trí byte #1 của DID 0x010C — sau đó đọc bằng 22 F2 10 hoặc 2A.',
    notes: 'Cực kỳ hữu ích cho các tool calibration/logging cần gom ~10 biến rải rác vào 1 gói duy nhất.',
  },
  {
    sid: '0x2E',
    mnemonic: 'WDBI',
    name: 'WriteDataByIdentifier',
    unit: 'Data Transmission',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: true,
    hasSubFunction: false,
    roeAllowed: false,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'ISO Yes', extendedSess: true, programmingSess: true },
    autosarDcm: 'DcmDspDid -> WriteData() async → NvM_WriteBlock() (dùng OpStatus PENDING → NRC 0x78)',
    isoVsOemPolicy:
      'ĐIỂM KHÁCH QUAN CẦN NHỚ: ISO 14229-1 CHO PHÉP $2E chạy ngay ở Default Session; tuy nhiên đa số OEM cấu hình Dcm bắt buộc Extended/Programming Session + SecurityAccess (0x27) hoặc Auth (0x29).',
    requestLayout: '2E <DID_Hi> <DID_Lo> <DataRecord...>',
    posRespLayout: '6E <DID_Hi> <DID_Lo>',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x2E', kind: 'sid' },
      { bytePos: 'Byte 2..3', name: 'dataIdentifier', detail: 'uint16 (ví dụ F1 90 = VIN)', kind: 'param' },
      { bytePos: 'Byte 4..N', name: 'dataRecord', detail: 'Độ dài khớp đúng cấu hình DID', kind: 'param' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x6E', kind: 'sid' },
      { bytePos: 'Byte 2..3', name: 'dataIdentifier', detail: 'Echo DID vừa ghi', kind: 'param' },
    ],
    applicableNrcs: ['0x13 IMLOIF (sai độ dài DID)', '0x22 CNC', '0x31 ROOR', '0x33 SAD', '0x72 GPF (lỗi ghi NvM/Flash)', '0x78 RCRRP (chờ NvM)', '0x7F SNSIAS'],
    exampleTx: '2E F1 90 57 56 57 ... (17 bytes VIN)',
    exampleRx: '(Có thể trả 7F 2E 78 RCRRP trước) → 6E F1 90',
    exampleNote: 'Khi ghi NvM mất > 50 ms (P2), AUTOSAR Dcm phát NRC 0x78 để Tester không timeout trước khi trả 6E F1 90.',
    notes: 'Không có Sub-Function Byte. Mỗi request 0x2E chỉ ghi một DID duy nhất (khác 0x22 có thể đọc nhiều DID).',
  },
  {
    sid: '0x3D',
    mnemonic: 'WMBA',
    name: 'WriteMemoryByAddress',
    unit: 'Data Transmission',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: true,
    hasSubFunction: false,
    roeAllowed: false,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'ISO Yes', extendedSess: true, programmingSess: true },
    autosarDcm: 'Dcm_WriteMemory() callout (giới hạn chặt dải RAM/Calibration trong DcmDspMemory)',
    isoVsOemPolicy:
      'ISO không cấm ở Default Session nhưng thực tế production ECU thường khóa cực chặt hoặc vô hiệu hóa hoàn toàn (chỉ bật ở ECU R&D / End-of-Line).',
    requestLayout: '3D <ALFID> <MemoryAddress...> <MemorySize...> <DataRecord...>',
    posRespLayout: '7D <ALFID> <MemoryAddress...> <MemorySize...>',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x3D', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'ALFID', detail: 'Hi = SizeLen | Lo = AddrLen', kind: 'param' },
      { bytePos: 'Byte 3..', name: 'Addr & Size', detail: 'MemoryAddress + MemorySize', kind: 'param' },
      { bytePos: 'Cuối', name: 'dataRecord', detail: 'Số byte bằng đúng MemorySize', kind: 'param' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x7D', kind: 'sid' },
      { bytePos: 'Byte 2..N', name: 'Echo Header', detail: 'ALFID + MemoryAddress + MemorySize', kind: 'param' },
    ],
    applicableNrcs: ['0x11 SNS', '0x13 IMLOIF', '0x22 CNC', '0x31 ROOR', '0x33 SAD', '0x72 GPF'],
    exampleTx: '3D 14 20 00 01 00 04 DE AD BE EF',
    exampleRx: '7D 14 20 00 01 00 04',
    exampleNote: 'Ghi trực tiếp 4 bytes 0xDEADBEEF xuống địa chỉ RAM 0x20000100.',
    notes: 'Không có Sub-Function Byte. Độ dài phần dataRecord phải khớp chính xác giá trị memorySize.',
  },

  // Stored Data Transmission (2 SIDs)
  {
    sid: '0x14',
    mnemonic: 'CDTCI',
    name: 'ClearDiagnosticInformation',
    unit: 'Stored Data',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: true,
    hasSubFunction: false,
    roeAllowed: false,
    addressing: 'Physical & Functional',
    sessionMatrix: { defaultSess: 'ISO Yes', extendedSess: true, programmingSess: false },
    autosarDcm: 'Dcm -> Dem_SelectDTC() + Dem_ClearDTC() (Async với NvM → phát NRC 0x78 nếu quá P2)',
    isoVsOemPolicy:
      'Bắt buộc hoạt động ở Default Session. ISO 14229-1:2020 thêm tham số tùy chọn byte 5 (MemorySelection) khi xóa bộ nhớ User-Defined Memory.',
    requestLayout: '14 <groupOfDTC: 3 bytes> [MemorySelection (2020)]',
    posRespLayout: '54',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x14', kind: 'sid' },
      { bytePos: 'Byte 2..4', name: 'groupOfDTC', detail: 'FF FF FF = All DTCs | 01 15 16 = 1 DTC', kind: 'param' },
      { bytePos: 'Byte 5', name: 'MemorySelection', detail: 'Tùy chọn từ ISO 2020 (UserDef Mem)', kind: 'opt' },
    ],
    posFrames: [{ bytePos: 'Byte 1', name: 'Resp SID', detail: '0x54 (chỉ 1 byte)', kind: 'sid' }],
    subParamHeading: 'Giá trị groupOfDTC phổ biến',
    subParams: [
      { code: '0xFFFFFF', name: 'All Groups (Xóa toàn bộ)', detail: 'Xóa mọi DTC (trừ DTC Permanent status chỉ xóa được khi chu kỳ lái tự đạt pass).' },
      { code: '0x000000..0xFFFFFE', name: 'Nhóm chức năng / DTC cụ thể', detail: 'Xóa nhóm Powertrain/Chassis/Body/Network hoặc một mã DTC 3-byte đơn lẻ.' },
    ],
    applicableNrcs: ['0x13 IMLOIF', '0x22 CNC (ví dụ xe đang chạy)', '0x31 ROOR', '0x72 GPF', '0x78 RCRRP'],
    exampleTx: '14 FF FF FF',
    exampleRx: '7F 14 78 (chờ xóa NvM)  →  54',
    exampleNote: 'Sau 0x14, bit 4 (testNotCompletedSinceLastClear) và bit 6 chuyển thành 1, các bit failed/confirmed về 0.',
    notes: 'Không có Sub-Function byte — gửi 14 FF FF FF sẽ xóa bộ nhớ lỗi trong Dem.',
  },
  {
    sid: '0x19',
    mnemonic: 'RDTCI',
    name: 'ReadDTCInformation',
    unit: 'Stored Data',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: true,
    hasSubFunction: true,
    roeAllowed: true,
    addressing: 'Physical & Functional',
    sessionMatrix: { defaultSess: 'ISO Yes', extendedSess: true, programmingSess: false },
    autosarDcm: 'Dcm -> Dem_SetDTCFilter / Dem_GetNextFilteredDTC / Dem_SelectFreezeFrameData / Dem_GetNextExtendedDataRecord',
    isoVsOemPolicy:
      'Hoạt động ngay ở Default Session. ISO 14229-1:2020 đánh dấu Withdrawn nhóm Mirror Memory / OBD cũ (0x0F..0x12) để chuẩn hóa sang User-Defined Memory (0x17..0x19) và WWH-OBD (0x42, 0x55).',
    requestLayout: '19 <SubFunc: 01..19, 42, 55> [DTCStatusMask | DTCMaskRecord 3B | RecordNum | MemorySelection]',
    posRespLayout: '59 <SubFunc> [DTCStatusAvailabilityMask] [DTC + Status / Snapshot / ExtData...]',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x19', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'reportType', detail: '0x01..0x55 + Bit7 SPRMIB', kind: 'sub' },
      { bytePos: 'Byte 3..N', name: 'Mask / DTC / Rec', detail: 'Tùy theo từng reportType (xem bảng 27 sub-func)', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x59', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'reportType', detail: 'Echo SubFunction', kind: 'sub' },
      { bytePos: 'Byte 3..N', name: 'DTC Payload', detail: 'AvailabilityMask + DTC 3B + Status/Data', kind: 'param' },
    ],
    applicableNrcs: ['0x12 SFNS', '0x13 IMLOIF', '0x14 RTL', '0x31 ROOR', '0x78 RCRRP'],
    exampleTx: '19 02 08  (Đọc mọi DTC có bit confirmedDTC = 1)',
    exampleRx: '59 02 7F C1 00 87 2F 01 15 16 08',
    exampleNote: 'ECU báo AvailabilityMask = 0x7F và trả 2 DTC: U0100-87 (status 0x2F) và P0115-16 (status 0x08).',
    notes: 'Xem đầy đủ cả 27 Sub-Functions (0x01..0x55) và bảng giải mã 8 bit DTC Status Mask ở tab con phía trên!',
  },

  // Input Output Control (1 SID)
  {
    sid: '0x2F',
    mnemonic: 'IOCBI',
    name: 'InputOutputControlByIdentifier',
    unit: 'Input Output Control',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: false,
    hasSubFunction: false,
    roeAllowed: true,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'No', extendedSess: true, programmingSess: false },
    autosarDcm: 'DcmDspDid -> ReturnControlToECU / ResetToDefault / FreezeCurrentState / ShortTermAdjustment',
    isoVsOemPolicy:
      'Chỉ cấp phép ở Non-Default Session (Extended 0x03) kèm kiểm tra điều kiện an toàn gắt gao (ví dụ speed = 0, RPM = 0). Tự động gọi ReturnControlToECU khi rớt về Default Session.',
    requestLayout: '2F <DID_Hi> <DID_Lo> <ControlParam: 00..03> [ControlState...] [ControlEnableMask...]',
    posRespLayout: '6F <DID_Hi> <DID_Lo> <ControlParam> [controlStatusRecord]',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x2F', kind: 'sid' },
      { bytePos: 'Byte 2..3', name: 'dataIdentifier', detail: 'DID đại diện cho I/O Actuator/Sensor', kind: 'param' },
      { bytePos: 'Byte 4', name: 'controlOption', detail: '00 Return | 01 Reset | 02 Freeze | 03 Adjust', kind: 'param' },
      { bytePos: 'Byte 5..N', name: 'controlState / Mask', detail: 'Giá trị ép điều khiển (khi = 03) + mask bit', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x6F', kind: 'sid' },
      { bytePos: 'Byte 2..3', name: 'dataIdentifier', detail: 'Echo DID', kind: 'param' },
      { bytePos: 'Byte 4..N', name: 'StatusRecord', detail: 'Echo ControlOption + trạng thái thực tế', kind: 'param' },
    ],
    subParamHeading: 'inputOutputControlParameter (Byte #4 — KHÔNG phải Sub-Function byte)',
    subParams: [
      { code: '0x00', name: 'returnControlToECU', detail: 'Trả quyền điều khiển cơ cấu chấp hành lại cho phần mềm ứng dụng SW-C.' },
      { code: '0x01', name: 'resetToDefault', detail: 'Đưa tín hiệu I/O về giá trị mặc định tĩnh đã cấu hình trong ECU.' },
      { code: '0x02', name: 'freezeCurrentState', detail: 'Đóng băng giá trị ngõ ra/vào hiện tại để chẩn đoán.' },
      { code: '0x03', name: 'shortTermAdjustment', detail: 'Tester ép giá trị cưỡng bức tạm thời (ví dụ bật quạt làm mát 80%, đóng van EGR).' },
    ],
    applicableNrcs: ['0x13 IMLOIF', '0x22 CNC', '0x31 ROOR', '0x33 SAD', '0x7F SNSIAS', '0x88 VSTH'],
    exampleTx: '2F D0 10 03 64 (Ép duty quạt làm mát = 100%)',
    exampleRx: '6F D0 10 03 64',
    exampleNote: 'Sau khi test xong phải gửi `2F D0 10 00` (hoặc về Default Session) để nhả quạt về ECU.',
    notes: 'Không có Sub-Function Byte vì Byte #2 là byte cao của DID.',
  },

  // Routine Control (1 SID)
  {
    sid: '0x31',
    mnemonic: 'RC',
    name: 'RoutineControl',
    unit: 'Routine Control',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: true,
    hasSubFunction: true,
    roeAllowed: true,
    addressing: 'Physical & Functional',
    sessionMatrix: { defaultSess: 'ISO Yes', extendedSess: true, programmingSess: true },
    autosarDcm: 'DcmDspRoutine -> Start() / Stop() / RequestResults() (hỗ trợ Async PENDING → NRC 0x78)',
    isoVsOemPolicy:
      'ISO cho phép 0x31 từ Default Session; nhưng từng Routine ID (RID) cụ thể như 0xFF00 EraseMemory hay 0x0202 CheckMemory thường bị OEM khóa riêng cho Extended/Programming + Security.',
    requestLayout: '31 <01 Start | 02 Stop | 03 RequestResults> <RID_Hi> <RID_Lo> [routineControlOptionRecord]',
    posRespLayout: '71 <SubFunc> <RID_Hi> <RID_Lo> [routineInfo / StatusRecord]',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x31', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'routineControlType', detail: '01 Start | 02 Stop | 03 Results + SPRMIB', kind: 'sub' },
      { bytePos: 'Byte 3..4', name: 'routineIdentifier', detail: 'RID uint16 (VD: FF00 Erase, 0202 CheckMem)', kind: 'param' },
      { bytePos: 'Byte 5..N', name: 'OptionRecord', detail: 'Tham số đầu vào của routine (VD: địa chỉ/CRC)', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x71', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'routineControlType', detail: 'Echo SubFunction', kind: 'sub' },
      { bytePos: 'Byte 3..4', name: 'routineIdentifier', detail: 'Echo RID', kind: 'param' },
      { bytePos: 'Byte 5..N', name: 'StatusRecord', detail: 'Kết quả routine (0x00 = OK, CRC status...)', kind: 'opt' },
    ],
    subParamHeading: 'routineControlType & Các RID chuẩn phổ biến',
    subParams: [
      { code: '0x01 / 0x02 / 0x03', name: 'startRoutine / stopRoutine / requestRoutineResults', detail: 'Khởi chạy, dừng giữa chừng, hoặc đọc kết quả của tác vụ bất đồng bộ.' },
      { code: 'RID 0x0202 / 0xFF00 / 0xFF01', name: 'Bootloader / Check Routines', detail: '0x0202 CheckMemory (CRC/Sig), 0x0203 CheckProgrammingPreconditions, 0xFF00 EraseMemory, 0xFF01 CheckProgDependencies.' },
    ],
    applicableNrcs: ['0x12 SFNS', '0x13 IMLOIF', '0x22 CNC', '0x24 RSE (Stop khi chưa Start)', '0x31 ROOR', '0x33 SAD', '0x72 GPF', '0x78 RCRRP'],
    exampleTx: '31 01 FF 00 44 08 00 00 00 10 00 00',
    exampleRx: '7F 31 78 (trong lúc xóa Flash)  →  71 01 FF 00 00',
    exampleNote: 'Xóa Flash là bước nặng nên ECU liên tục gửi NRC 0x78 mỗi chu kỳ P2* trước khi trả 0x71.',
    notes: 'Mỗi RID trong AUTOSAR Dcm có cấu hình Session/Security/ModeRule độc lập.',
  },

  // Upload / Download (5 SIDs)
  {
    sid: '0x34',
    mnemonic: 'RD',
    name: 'RequestDownload',
    unit: 'Upload / Download',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: false,
    hasSubFunction: false,
    roeAllowed: false,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'No', extendedSess: false, programmingSess: true },
    autosarDcm: 'Dcm_ProcessRequestDownload() → kiểm tra quyền Bootloader/Flashing, khởi tạo blockSeq = 1',
    isoVsOemPolicy:
      'Dùng chủ yếu trong Programming Session (0x02) sau khi đã mở khóa SecurityAccess (0x27) hoặc Authentication (0x29).',
    requestLayout: '34 <dataFormatId> <ALFID> <memoryAddress...> <memorySize...>',
    posRespLayout: '74 <lengthFormatId (high nibble)> <maxNumberOfBlockLength...>',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x34', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'dataFormatId', detail: 'Hi = Compression | Lo = Encryption (00 = thô)', kind: 'param' },
      { bytePos: 'Byte 3', name: 'ALFID', detail: 'Hi = SizeLen | Lo = AddrLen (VD: 0x44)', kind: 'param' },
      { bytePos: 'Byte 4..N', name: 'Addr + Size', detail: 'Địa chỉ nạp Flash & kích thước ảnh binary', kind: 'param' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x74', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'lengthFormatId', detail: 'High nibble = số byte của maxBlockLen (VD: 0x20)', kind: 'param' },
      { bytePos: 'Byte 3..N', name: 'maxBlockLength', detail: 'Số byte tối đa mỗi gói 0x36 (gồm cả 36 <Seq>)', kind: 'param' },
    ],
    applicableNrcs: ['0x13 IMLOIF', '0x22 CNC', '0x24 RSE', '0x31 ROOR', '0x33 SAD', '0x70 UDNA', '0x7F SNSIAS'],
    exampleTx: '34 00 44 08 00 00 00 00 10 00 00',
    exampleRx: '74 20 04 02',
    exampleNote: 'ECU cho biết mỗi frame 0x36 tối đa 0x0402 = 1026 bytes (2 byte header 36 <Seq> + 1024 byte firmware).',
    notes: 'Không có Sub-Function Byte. Bắt buộc phải mở trước chuỗi 0x36 TransferData.',
  },
  {
    sid: '0x35',
    mnemonic: 'RU',
    name: 'RequestUpload',
    unit: 'Upload / Download',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: false,
    hasSubFunction: false,
    roeAllowed: false,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'No', extendedSess: true, programmingSess: true },
    autosarDcm: 'Dcm_ProcessRequestUpload() (Thường ít bật trên ECU thương mại để bảo vệ sở hữu trí tuệ Flash)',
    isoVsOemPolicy:
      'Ngược chiều 0x34 (ECU → Tester). Yêu cầu Non-Default Session + Security cao hoặc chỉ hỗ trợ trên ECU debug/R&D.',
    requestLayout: '35 <dataFormatId> <ALFID> <memoryAddress...> <memorySize...>',
    posRespLayout: '75 <lengthFormatId> <maxNumberOfBlockLength...>',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x35', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'dataFormatId', detail: 'Compression | Encryption', kind: 'param' },
      { bytePos: 'Byte 3', name: 'ALFID', detail: 'SizeLen | AddrLen', kind: 'param' },
      { bytePos: 'Byte 4..N', name: 'Addr + Size', detail: 'Vùng nhớ muốn đọc ra Tester', kind: 'param' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x75', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'lengthFormatId', detail: 'Số byte maxBlockLength', kind: 'param' },
      { bytePos: 'Byte 3..N', name: 'maxBlockLength', detail: 'Kích thước block mỗi lần 0x36', kind: 'param' },
    ],
    applicableNrcs: ['0x11 SNS', '0x13 IMLOIF', '0x22 CNC', '0x31 ROOR', '0x33 SAD', '0x70 UDNA', '0x7F SNSIAS'],
    exampleTx: '35 00 44 08 00 00 00 00 01 00 00',
    exampleRx: '75 20 04 02  →  sau đó Tester gửi: 36 01 (không kèm data) để nhận data từ ECU',
    exampleNote: 'Trong luồng Upload, 0x36 chỉ mang blockSequenceCounter và ECU trả dữ liệu bên trong 0x76.',
    notes: 'Không có Sub-Function Byte.',
  },
  {
    sid: '0x36',
    mnemonic: 'TD',
    name: 'TransferData',
    unit: 'Upload / Download',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: false,
    hasSubFunction: false,
    roeAllowed: false,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'No', extendedSess: true, programmingSess: true },
    autosarDcm: 'Dcm_ProcessTransferDataWrite() / Read() → Flash Driver / File System Driver',
    isoVsOemPolicy:
      'Phải đi sau 0x34, 0x35 hoặc 0x38. Giá trị khởi đầu blockSequenceCounter = 0x01, tăng +1 và rollover từ 0xFF về 0x00 (không phải về 0x01!).',
    requestLayout: '36 <blockSequenceCounter: 01..FF..00> [transferRequestParameterRecord...]',
    posRespLayout: '76 <blockSequenceCounter> [transferResponseParameterRecord...]',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x36', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'blockSeqCounter', detail: '0x01..0xFF → rollover 0x00', kind: 'param' },
      { bytePos: 'Byte 3..N', name: 'transferData', detail: 'Chunk firmware/file (trong mode Download/AddFile)', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x76', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'blockSeqCounter', detail: 'Echo SeqCounter vừa ghi', kind: 'param' },
      { bytePos: 'Byte 3..N', name: 'transferResp', detail: 'Payload trả về (trong mode Upload/ReadFile)', kind: 'opt' },
    ],
    applicableNrcs: ['0x13 IMLOIF', '0x22 CNC', '0x24 RSE', '0x31 ROOR', '0x71 TDS', '0x72 GPF', '0x73 WBSC', '0x78 RCRRP', '0x92 VTH', '0x93 VTL'],
    exampleTx: '36 01 <1024B> → 36 02 <1024B> ... 36 FF <1024B> → 36 00 <1024B>',
    exampleRx: '76 01 → 76 02 ... 76 FF → 76 00',
    exampleNote: 'Nếu mạng rớt gói làm gửi lại cùng blockSeqCounter: ECU có thể trả 0x76 mà không ghi đúp hoặc trả 0x73 WBSC tùy retry policy.',
    notes: 'BlockSequenceCounter là Data Parameter, không dùng Bit 7 SPRMIB.',
  },
  {
    sid: '0x37',
    mnemonic: 'RTE',
    name: 'RequestTransferExit',
    unit: 'Upload / Download',
    isoEdition: '2006 / 2013 / 2020',
    defaultSession: false,
    hasSubFunction: false,
    roeAllowed: false,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'No', extendedSess: true, programmingSess: true },
    autosarDcm: 'Dcm_ProcessRequestTransferExit() — đóng file/flash buffer và chốt độ dài đã nạp',
    isoVsOemPolicy:
      'Luôn là bước kết thúc bắt buộc sau chuỗi 0x36 (cho cả 0x34, 0x35 và 0x38) trước khi gọi 0x31 CheckMemory.',
    requestLayout: '37 [transferRequestParameterRecord (tùy chọn CRC/Checksum)]',
    posRespLayout: '77 [transferResponseParameterRecord]',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x37', kind: 'sid' },
      { bytePos: 'Byte 2..N', name: 'ReqParamRecord', detail: 'Thông số chốt transfer (tùy chọn)', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x77', kind: 'sid' },
      { bytePos: 'Byte 2..N', name: 'RespParamRecord', detail: 'Thông số xác nhận cuối phiên (tùy chọn)', kind: 'opt' },
    ],
    applicableNrcs: ['0x13 IMLOIF', '0x24 RSE (chưa mở 34/35/38)', '0x31 ROOR', '0x72 GPF', '0x78 RCRRP'],
    exampleTx: '37',
    exampleRx: '77',
    exampleNote: 'Hoàn tất phân đoạn Download; sau đó Tester thường gọi `31 01 02 02` (CheckMemory CRC/Signature).',
    notes: 'Không có Sub-Function Byte.',
  },
  {
    sid: '0x38',
    mnemonic: 'RFT',
    name: 'RequestFileTransfer',
    unit: 'Upload / Download',
    isoEdition: '2013 / 2020',
    defaultSession: false,
    hasSubFunction: false,
    roeAllowed: false,
    addressing: 'Physical (Typical)',
    sessionMatrix: { defaultSess: 'No', extendedSess: true, programmingSess: true },
    autosarDcm: 'Dcm_ProcessRequestFileTransfer() (tích hợp trên ECU có POSIX / Flash File System như ADAS/IVI/DoIP)',
    isoVsOemPolicy:
      'Bổ sung từ ISO 14229-1:2013 (và thêm 0x06 ResumeFile ở 2020). RẤT QUAN TRỌNG: Byte #2 là `modeOfOperation` (Data Parameter), KHÔNG phải Sub-Function Byte → KHÔNG hỗ trợ Bit 7 SPRMIB!',
    requestLayout: '38 <modeOfOperation: 01..06> <filePathLen_2B> <filePathASCII...> [dataFormatId] [fileSizeParamLen] [fileSize...]',
    posRespLayout: '78 <modeOfOperation> [lenFormatId] [maxBlockLen...] [dataFormatId] [fileSizeOrDirInfoLen...]',
    reqFrames: [
      { bytePos: 'Byte 1', name: 'SID', detail: '0x38', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'modeOfOperation', detail: '01..06 (Data Param — KHÔNG có Bit 7 SPRMIB!)', kind: 'param' },
      { bytePos: 'Byte 3..4', name: 'filePathLength', detail: 'uint16 độ dài chuỗi đường dẫn', kind: 'param' },
      { bytePos: 'Byte 5..K', name: 'filePathAndName', detail: 'Đường dẫn file ASCII/UTF-8 trên ECU', kind: 'param' },
      { bytePos: 'Cuối', name: 'Format & Size', detail: 'dataFormatId + fileSizeUncompressed/Compressed', kind: 'opt' },
    ],
    posFrames: [
      { bytePos: 'Byte 1', name: 'Resp SID', detail: '0x78', kind: 'sid' },
      { bytePos: 'Byte 2', name: 'modeOfOperation', detail: 'Echo mode', kind: 'param' },
      { bytePos: 'Byte 3..N', name: 'Transfer Info', detail: 'lengthFormatId + maxBlockLen + fileSize/dir...', kind: 'opt' },
    ],
    subParamHeading: 'modeOfOperation (0x01..0x06 — KHÔNG phải Sub-Function Byte)',
    subParams: [
      { code: '0x01 / 0x03', name: 'AddFile / ReplaceFile', detail: 'Tạo file mới hoặc ghi đè file sẵn có trên hệ thống tệp ECU, tiếp nối bằng 0x36/0x37.' },
      { code: '0x02', name: 'DeleteFile', detail: 'Xóa file trực tiếp trên ECU (không cần 0x36/0x37 theo sau).' },
      { code: '0x04 / 0x05', name: 'ReadFile / ReadDir', detail: 'Đọc file hoặc liệt kê thư mục từ ECU (tiếp nối bằng 0x36/0x37).' },
      { code: '0x06 (2020)', name: 'ResumeFile', detail: 'Mới ở ISO 14229-1:2020 — truyền tiếp file bị đứt đoạn từ vị trí đã lưu.' },
    ],
    applicableNrcs: ['0x13 IMLOIF', '0x22 CNC', '0x31 ROOR (ví dụ gửi 38 81)', '0x33 SAD', '0x70 UDNA', '0x7F SNSIAS'],
    exampleTx: '38 01 00 09 2F 61 70 70 2E 62 69 6E 00 04 ...',
    exampleRx: '78 01 02 04 00 00',
    exampleNote: 'Nếu gửi nhầm 38 81 vì tưởng có Bit 7 SPRMIB, ECU trả NRC 0x31 (ROOR) do 0x81 nằm ngoài 0x01..0x06.',
    notes: 'Phản hồi dương `0x78` của dịch vụ 0x38 (SID + 0x40) trùng số hex với NRC `0x78` (nhưng khác vị trí: Positive nằm Byte 1, còn NRC nằm Byte 3 sau 0x7F <SID>).',
  },
];

export const READ_DTC_SUBFUNCTIONS: ReadDtcSubfunc[] = [
  { sub: '0x01', name: 'reportNumberOfDTCByStatusMask', scope: 'Core (0x01..0x15)', reqParams: 'DTCStatusMask (1B)', notes: 'Trả tổng số DTC khớp DTCStatusMask + format DTC (ISO 15031-6 / ISO 14229-1 / SAE J2012).' },
  { sub: '0x02', name: 'reportDTCByStatusMask', scope: 'Core (0x01..0x15)', reqParams: 'DTCStatusMask (1B)', notes: 'Liệt kê danh sách các cặp [DTC 3B + StatusByte 1B] thỏa mãn bitmask (VD: 0x08 hoặc 0xFF).' },
  { sub: '0x03', name: 'reportDTCSnapshotIdentification', scope: 'Core (0x01..0x15)', reqParams: '(Không cần thêm tham số)', notes: 'Liệt kê các cặp [DTC + SnapshotRecordNumber] hiện đang lưu trong ECU.' },
  { sub: '0x04', name: 'reportDTCSnapshotRecordByDTCNumber', scope: 'Core (0x01..0x15)', reqParams: 'DTC (3B) + RecordNum (1B)', notes: 'Đọc toàn bộ Freeze Frame (tốc độ, điện áp, nhiệt độ lúc lỗi) theo mã DTC 3 bytes (0xFF = tất cả record).' },
  { sub: '0x05', name: 'reportDTCStoredDataByRecordNumber', scope: 'Core (0x01..0x15)', reqParams: 'DTCStoredDataRecordNum (1B)', notes: 'Đọc Stored Data Record theo số bản ghi do OEM định nghĩa.' },
  { sub: '0x06', name: 'reportDTCExtDataRecordByDTCNumber', scope: 'Core (0x01..0x15)', reqParams: 'DTC (3B) + ExtDataRecNum (1B)', notes: 'Đọc Extended Data Record (Occurrence Counter, Aging Counter, Pending Counter) của 1 DTC (0xFF = tất cả).' },
  { sub: '0x07', name: 'reportNumberOfDTCBySeverityMaskRecord', scope: 'Core (0x01..0x15)', reqParams: 'SeverityMask (1B) + StatusMask (1B)', notes: 'Đếm số DTC theo kết hợp DTCSeverityMask + DTCStatusMask.' },
  { sub: '0x08', name: 'reportDTCBySeverityMaskRecord', scope: 'Core (0x01..0x15)', reqParams: 'SeverityMask (1B) + StatusMask (1B)', notes: 'Liệt kê DTC kèm mức độ nghiêm trọng (Severity) và Functional Unit.' },
  { sub: '0x09', name: 'reportSeverityInformationOfDTC', scope: 'Core (0x01..0x15)', reqParams: 'DTC (3B)', notes: 'Đọc mức Severity và Functional Unit của một mã DTC cụ thể.' },
  { sub: '0x0A', name: 'reportSupportedDTC', scope: 'Core (0x01..0x15)', reqParams: '(Không cần thêm tham số)', notes: 'Liệt kê toàn bộ DTC mà ECU hỗ trợ giám sát cùng Status Byte hiện tại.' },
  { sub: '0x0B', name: 'reportFirstTestFailedDTC', scope: 'Core (0x01..0x15)', reqParams: '(Không cần thêm tham số)', notes: 'Trả mã DTC đầu tiên chuyển sang TestFailed kể từ lần 0x14 ClearDTC gần nhất.' },
  { sub: '0x0C', name: 'reportFirstConfirmedDTC', scope: 'Core (0x01..0x15)', reqParams: '(Không cần thêm tham số)', notes: 'Trả mã DTC đầu tiên chuyển sang Confirmed kể từ lần 0x14 ClearDTC gần nhất.' },
  { sub: '0x0D', name: 'reportMostRecentTestFailedDTC', scope: 'Core (0x01..0x15)', reqParams: '(Không cần thêm tham số)', notes: 'Trả mã DTC gần nhất bị TestFailed kể từ lần 0x14 gần nhất.' },
  { sub: '0x0E', name: 'reportMostRecentConfirmedDTC', scope: 'Core (0x01..0x15)', reqParams: '(Không cần thêm tham số)', notes: 'Trả mã DTC gần nhất được xác nhận Confirmed kể từ lần 0x14 gần nhất.' },
  { sub: '0x0F', name: 'reportMirrorMemoryDTCByStatusMask', scope: 'Mirror / OBD (Withdrawn/Updated 2020)', reqParams: 'DTCStatusMask (1B)', notes: 'Đọc DTC từ Mirror Memory (bị đánh dấu withdrawn trong ISO 14229-1:2020, chuyển sang nhóm 0x17..0x19).' },
  { sub: '0x10', name: 'reportMirrorMemoryDTCExtDataRecordByDTCNumber', scope: 'Mirror / OBD (Withdrawn/Updated 2020)', reqParams: 'DTC (3B) + ExtRecNum (1B)', notes: 'Đọc Extended Data từ Mirror Memory (withdrawn trong ISO 14229-1:2020).' },
  { sub: '0x11', name: 'reportNumberOfMirrorMemoryDTCByStatusMask', scope: 'Mirror / OBD (Withdrawn/Updated 2020)', reqParams: 'DTCStatusMask (1B)', notes: 'Đếm số DTC trong Mirror Memory (withdrawn trong ISO 14229-1:2020).' },
  { sub: '0x12', name: 'reportNumberOfEmissionsOBDDTCByStatusMask', scope: 'Mirror / OBD (Withdrawn/Updated 2020)', reqParams: 'DTCStatusMask (1B)', notes: 'Đếm DTC khí thải OBD theo Status Mask (rút gọn/thay đổi ở bản 2020).' },
  { sub: '0x13', name: 'reportEmissionsOBDDTCByStatusMask', scope: 'Core (0x01..0x15)', reqParams: 'DTCStatusMask (1B)', notes: 'Liệt kê các DTC liên quan khí thải OBD khớp với Status Mask.' },
  { sub: '0x14', name: 'reportDTCFaultDetectionCounter', scope: 'Core (0x01..0x15)', reqParams: '(Không cần thêm tham số)', notes: 'Đọc giá trị bộ đếm debounce Fault Detection Counter (-128..+127) trước khi lỗi confirm.' },
  { sub: '0x15', name: 'reportDTCWithPermanentStatus', scope: 'Core (0x01..0x15)', reqParams: '(Không cần thêm tham số)', notes: 'Liệt kê DTC mang trạng thái Permanent (không xóa được bằng 0x14 mà phải tự pass chu kỳ lái).' },
  { sub: '0x16', name: 'reportDTCExtDataRecordByRecordNumber', scope: 'Extended / UserDef (0x16..0x19)', reqParams: 'ExtDataRecordNum (1B)', notes: 'Đọc toàn bộ DTC có chứa số Extended Data Record chỉ định.' },
  { sub: '0x17', name: 'reportUserDefMemoryDTCByStatusMask', scope: 'Extended / UserDef (0x16..0x19)', reqParams: 'StatusMask (1B) + MemorySelection (1B)', notes: 'Đọc DTC từ vùng User-Defined Memory theo StatusMask + MemorySelection.' },
  { sub: '0x18', name: 'reportUserDefMemoryDTCSnapshotRecordByDTCNumber', scope: 'Extended / UserDef (0x16..0x19)', reqParams: 'DTC (3B) + RecNum (1B) + MemorySel (1B)', notes: 'Đọc Freeze Frame trong User-Defined Memory.' },
  { sub: '0x19', name: 'reportUserDefMemoryDTCExtDataRecordByDTCNumber', scope: 'Extended / UserDef (0x16..0x19)', reqParams: 'DTC (3B) + ExtRecNum (1B) + MemorySel (1B)', notes: 'Đọc Extended Data Record trong User-Defined Memory.' },
  { sub: '0x42', name: 'reportWWHOBDDTCByMaskRecord', scope: 'WWH-OBD', reqParams: 'FunctionalGroup + StatusMask + SeverityMask', notes: 'Đọc DTC chuẩn World-Wide Harmonized OBD (ISO 27145).' },
  { sub: '0x55', name: 'reportWWHOBDDTCWithPermanentStatus', scope: 'WWH-OBD', reqParams: 'FunctionalGroupIdentifier (1B)', notes: 'Đọc WWH-OBD DTC có trạng thái Permanent.' },
];

export const NRC_PRIORITY_ORDER: NrcPriorityRule[] = [
  { order: 1, nrc: '0x11', mnemonic: 'SNS', stage: 'Kiểm tra Service ID', rule: 'SID không tồn tại / ECU không hỗ trợ dịch vụ này.' },
  { order: 2, nrc: '0x7F', mnemonic: 'SNSIAS', stage: 'Kiểm tra Session cho Service', rule: 'Service hợp lệ nhưng không được cấp phép trong Diagnostic Session hiện tại.' },
  { order: 3, nrc: '0x12', mnemonic: 'SFNS', stage: 'Kiểm tra Sub-Function (nếu có)', rule: 'Service có byte Sub-Function nhưng giá trị Bits 6..0 không được hỗ trợ.' },
  { order: 4, nrc: '0x7E', mnemonic: 'SFNSIAS', stage: 'Kiểm tra Session cho Sub-Function', rule: 'Sub-Function tồn tại nhưng bị cấm trong Session hiện tại.' },
  { order: 5, nrc: '0x13', mnemonic: 'IMLOIF', stage: 'Kiểm tra độ dài & cú pháp khung', rule: 'Số byte request thừa/thiếu hoặc sai cấu trúc format chuẩn.' },
  { order: 6, nrc: '0x33', mnemonic: 'SAD', stage: 'Kiểm tra SecurityAccess / Authentication', rule: 'Service/Sub-Function chưa mở khóa mức 0x27 hoặc 0x29 (0x34 AR) tương ứng.' },
  { order: 7, nrc: '0x31', mnemonic: 'ROOR', stage: 'Kiểm tra phạm vi tham số (DID/RID/Addr/Mode)', rule: 'DID, RID, vùng nhớ, hoặc modeOfOperation (như 0x38 81) không hợp lệ.' },
  { order: 8, nrc: '0x22 / 0x81..0x94', mnemonic: 'CNC', stage: 'Kiểm tra điều kiện vận hành (Application)', rule: 'Cấu trúc, session, bảo mật và ID hợp lệ nhưng điều kiện xe/phần cứng chưa đạt.' },
];

export const UDS_TIMING_PARAMS: UdsTimingSpec[] = [
  { param: 'P2_Server_max', layer: 'ISO 14229-2 (Server)', typicalRange: '≤ 50 ms (gửi qua 0x50 byte 3..4, resolution 1 ms)', meaning: 'Thời gian tối đa ECU phải bắt đầu gửi Positive Response hoặc NRC 0x78 đầu tiên sau khi nhận Request.' },
  { param: 'P2*_Server_max', layer: 'ISO 14229-2 (Server)', typicalRange: '5000 ms (gửi qua 0x50 byte 5..6, resolution 10 ms)', meaning: 'Thời gian tối đa ECU được phép kéo dài thêm giữa mỗi gói NRC 0x78 (RCRRP) cho tới khi có phản hồi cuối.' },
  { param: 'S3_Server', layer: 'ISO 14229-2 (Server)', typicalRange: '5000 ms', meaning: 'Thời gian chờ im lặng tối đa trong Non-Default Session. Hết S3_Server mà không nhận request hợp lệ / 0x3E thì ECU tự rớt về Default Session (0x01).' },
  { param: 'P2_Client / P2*_Client', layer: 'ISO 14229-2 (Tester)', typicalRange: 'P2_Server + ΔCAN (~150 ms) / P2*_Server + ΔCAN', meaning: 'Timeout phía Tester dùng để phát hiện ECU mất phản hồi trên bus thực tế (có cộng trễ truyền mạng).' },
  { param: 'S3_Client', layer: 'ISO 14229-2 (Tester)', typicalRange: '2000 ms (< S3_Server)', meaning: 'Chu kỳ Tester tự phát TesterPresent (thường là 0x3E 80) để giữ Non-Default Session luôn sống.' },
];

export const ALL_UDS_NRCS: UdsNrcEntry[] = [
  { code: '0x10', mnemonic: 'GR', category: 'General & Format', functionalSuppressed: false, description: 'General Reject', typicalTrigger: 'Lỗi chung khi từ chối mà không có NRC đặc hiệu phù hợp.' },
  { code: '0x11', mnemonic: 'SNS', category: 'General & Format', functionalSuppressed: true, description: 'Service Not Supported', typicalTrigger: 'SID không có trong bảng dịch vụ cấu hình của Dcm. (Ức chế khi Functional Addressing).' },
  { code: '0x12', mnemonic: 'SFNS', category: 'General & Format', functionalSuppressed: true, description: 'Sub-Function Not Supported', typicalTrigger: 'Sub-function (bits 6..0) không tồn tại hoặc không hỗ trợ. (Ức chế khi Functional Addressing).' },
  { code: '0x13', mnemonic: 'IMLOIF', category: 'General & Format', functionalSuppressed: false, description: 'Incorrect Message Length Or Invalid Format', typicalTrigger: 'Độ dài khung request thừa/thiếu byte hoặc sai format.' },
  { code: '0x14', mnemonic: 'RTL', category: 'General & Format', functionalSuppressed: false, description: 'Response Too Long', typicalTrigger: 'Payload phản hồi vượt quá kích thước buffer tối đa của Dcm / giao thức vận chuyển.' },
  { code: '0x21', mnemonic: 'BRR', category: 'General & Format', functionalSuppressed: false, description: 'Busy Repeat Request', typicalTrigger: 'Dcm/ECU đang bận xử lý request khác, Tester có thể gửi lại sau.' },
  { code: '0x22', mnemonic: 'CNC', category: 'General & Format', functionalSuppressed: false, description: 'Conditions Not Correct', typicalTrigger: 'Điều kiện tiên quyết chung không thỏa mãn (ví dụ đang ở số D, chưa tắt máy).' },
  { code: '0x24', mnemonic: 'RSE', category: 'General & Format', functionalSuppressed: false, description: 'Request Sequence Error', typicalTrigger: 'Sai trình tự: gọi SendKey trước RequestSeed, gọi 0x36/0x37 trước 0x34/0x35/0x38.' },
  { code: '0x25', mnemonic: 'NRFSC', category: 'General & Format', functionalSuppressed: false, description: 'No Response From Sub-Net Component', typicalTrigger: 'ECU gateway chuyển tiếp yêu cầu xuống sub-ECU nhưng sub-ECU không phản hồi.' },
  { code: '0x26', mnemonic: 'FPEORA', category: 'General & Format', functionalSuppressed: false, description: 'Failure Prevents Execution Of Requested Action', typicalTrigger: 'Lỗi nội tại phần cứng/DTC ngăn thực thi hành động yêu cầu.' },
  { code: '0x31', mnemonic: 'ROOR', category: 'General & Format', functionalSuppressed: true, description: 'Request Out Of Range', typicalTrigger: 'DID/RID/Địa chỉ/DataParameter/modeOfOperation không hợp lệ. (Ức chế khi Functional Addressing 0x7DF).' },
  { code: '0x78', mnemonic: 'RCRRP', category: 'Upload / Session', functionalSuppressed: false, description: 'Request Correctly Received - Response Pending', typicalTrigger: 'Request hợp lệ nhưng ECU cần thêm thời gian (xóa Flash/NvM) → gia hạn timeout lên P2*.' },
  { code: '0x7E', mnemonic: 'SFNSIAS', category: 'Upload / Session', functionalSuppressed: true, description: 'Sub-Function Not Supported In Active Session', typicalTrigger: 'Sub-function bị khóa trong Session hiện hành. (Ức chế khi Functional Addressing).' },
  { code: '0x7F', mnemonic: 'SNSIAS', category: 'Upload / Session', functionalSuppressed: true, description: 'Service Not Supported In Active Session', typicalTrigger: 'Service bị khóa trong Session hiện hành. (Ức chế khi Functional Addressing).' },

  // Security & Authentication (2020)
  { code: '0x33', mnemonic: 'SAD', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Security Access Denied', typicalTrigger: 'Chưa mở khóa SecurityAccess (0x27) hoặc Authentication (0x29) mức yêu cầu.' },
  { code: '0x34', mnemonic: 'AR', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Authentication Required (ISO 14229-1:2020)', typicalTrigger: 'Dịch vụ/dữ liệu yêu cầu xác thực PKI 0x29 trước khi thực hiện.' },
  { code: '0x35', mnemonic: 'IK', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Invalid Key', typicalTrigger: 'Key trong 0x27 <Even> không khớp với thuật toán từ Seed.' },
  { code: '0x36', mnemonic: 'ENOA', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Exceeded Number Of Attempts', typicalTrigger: 'Gửi sai Key quá số lần cho phép → kích hoạt bộ đếm phạt.' },
  { code: '0x37', mnemonic: 'RTDNE', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Required Time Delay Not Expired', typicalTrigger: 'Chưa hết thời gian khóa phạt bảo mật sau khi sai Key hoặc mới Power-On.' },
  { code: '0x38', mnemonic: 'SDTR', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Secure Data Transmission Required (2020) / RBEDLSD (2013)', typicalTrigger: 'Yêu cầu phải bọc qua 0x84 SecuredDataTransmission (ISO 14229-1:2020).' },
  { code: '0x39', mnemonic: 'SDTNA', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Secure Data Transmission Not Allowed (2020)', typicalTrigger: 'Nhận khung 0x84 nhưng ngữ cảnh hiện tại không cho phép kênh bảo mật đó.' },
  { code: '0x3A', mnemonic: 'SDF', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Secure Data Verification Failed (2020)', typicalTrigger: 'Xác minh chữ ký/MAC hoặc giải mã trong 0x84 bị lỗi.' },
  { code: '0x50', mnemonic: 'CVFITP', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Certificate Verification Failed - Invalid Time Period', typicalTrigger: 'Chứng chỉ 0x29 hết hạn hoặc chưa đến thời điểm hiệu lực theo đồng hồ ECU.' },
  { code: '0x51', mnemonic: 'CVFISIG', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Certificate Verification Failed - Invalid Signature', typicalTrigger: 'Chữ ký số trên certificate 0x29 không hợp lệ.' },
  { code: '0x52', mnemonic: 'CVFICOT', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Certificate Verification Failed - Invalid Chain Of Trust', typicalTrigger: 'Certificate không nối được tới Root CA / Trust Anchor trên ECU.' },
  { code: '0x53', mnemonic: 'CVFIT', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Certificate Verification Failed - Invalid Type', typicalTrigger: 'Loại certificate không đúng mục đích (role/usage).' },
  { code: '0x54', mnemonic: 'CVFIF', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Certificate Verification Failed - Invalid Format', typicalTrigger: 'Định dạng ASN.1 / X.509 của certificate sai cấu trúc.' },
  { code: '0x55', mnemonic: 'CVFIC', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Certificate Verification Failed - Invalid Content', typicalTrigger: 'Nội dung các trường trong certificate không đạt kiểm tra.' },
  { code: '0x56', mnemonic: 'CVFISCP', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Certificate Verification Failed - Invalid Scope', typicalTrigger: 'Certificate không hợp lệ cho ECU/VIN/Role mục tiêu.' },
  { code: '0x57', mnemonic: 'CVFIR', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Certificate Verification Failed - Invalid Certificate (Revoked)', typicalTrigger: 'Certificate nằm trong danh sách thu hồi (CRL).' },
  { code: '0x58', mnemonic: 'OVF', category: 'Security & Authentication (2020)', functionalSuppressed: false, description: 'Ownership Verification Failed', typicalTrigger: 'Proof of Ownership (chữ ký lên challenge) trong 0x29 thất bại.' },

  // Upload / Download
  { code: '0x70', mnemonic: 'UDNA', category: 'Upload / Session', functionalSuppressed: false, description: 'Upload Download Not Accepted', typicalTrigger: '0x34/0x35/0x38 bị từ chối do địa chỉ, dung lượng hoặc tệp không hợp lệ.' },
  { code: '0x71', mnemonic: 'TDS', category: 'Upload / Session', functionalSuppressed: false, description: 'Transfer Data Suspended', typicalTrigger: 'Quá trình ghi 0x36 bị tạm ngưng đột ngột (lỗi Flash/buffer).' },
  { code: '0x72', mnemonic: 'GPF', category: 'Upload / Session', functionalSuppressed: false, description: 'General Programming Failure', typicalTrigger: 'Lỗi phần cứng Flash khi erase hoặc program byte dữ liệu.' },
  { code: '0x73', mnemonic: 'WBSC', category: 'Upload / Session', functionalSuppressed: false, description: 'Wrong Block Sequence Counter', typicalTrigger: 'BlockSequenceCounter trong 0x36 không tăng đúng (+1, rollover FF→00).' },

  // Condition (0x81..0x94)
  { code: '0x81', mnemonic: 'RPMTH', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'RPM Too High', typicalTrigger: 'Vòng tua động cơ vượt ngưỡng an toàn cho phép.' },
  { code: '0x82', mnemonic: 'RPMTL', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'RPM Too Low', typicalTrigger: 'Vòng tua động cơ thấp hơn mức yêu cầu.' },
  { code: '0x83', mnemonic: 'EIR', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Engine Is Running', typicalTrigger: 'Động cơ đang nổ máy (thường cấm Programming Session / Flash).' },
  { code: '0x84', mnemonic: 'EINR', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Engine Is Not Running', typicalTrigger: 'Yêu cầu động cơ phải đang nổ máy mới cho chạy routine kiểm tra.' },
  { code: '0x85', mnemonic: 'ERTTL', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Engine Run-Time Too Low', typicalTrigger: 'Thời gian nổ máy chưa đủ dài để ổn định nhiệt/áp suất.' },
  { code: '0x86', mnemonic: 'TEMPTH', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Temperature Too High', typicalTrigger: 'Nhiệt độ ECU / chất lỏng / hệ thống vượt ngưỡng cao.' },
  { code: '0x87', mnemonic: 'TEMPTL', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Temperature Too Low', typicalTrigger: 'Nhiệt độ thấp hơn ngưỡng cho phép.' },
  { code: '0x88', mnemonic: 'VSTH', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Vehicle Speed Too High', typicalTrigger: 'Xe đang di chuyển (Vehicle Speed > ngưỡng cho phép).' },
  { code: '0x89', mnemonic: 'VSTL', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Vehicle Speed Too Low', typicalTrigger: 'Tốc độ xe thấp hơn mức tối thiểu cho phép kiểm tra.' },
  { code: '0x8A', mnemonic: 'TPTH', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Throttle/Pedal Too High', typicalTrigger: 'Độ mở bướm ga / bàn đạp ga vượt mức cho phép.' },
  { code: '0x8B', mnemonic: 'TPTL', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Throttle/Pedal Too Low', typicalTrigger: 'Độ mở bướm ga / bàn đạp ga thấp hơn mức yêu cầu.' },
  { code: '0x8C', mnemonic: 'TRNIN', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Transmission Range Not In Neutral', typicalTrigger: 'Hộp số không ở vị trí N (Neutral).' },
  { code: '0x8D', mnemonic: 'TRNIG', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Transmission Range Not In Gear', typicalTrigger: 'Hộp số chưa vào cấp số dẫn động yêu cầu.' },
  { code: '0x8F', mnemonic: 'BSNC', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Brake Switch(es) Not Closed', typicalTrigger: 'Chưa đạp giữ phanh.' },
  { code: '0x90', mnemonic: 'SLNIP', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Shifter Lever Not In Park', typicalTrigger: 'Cần số không nằm ở vị trí Park (P).' },
  { code: '0x91', mnemonic: 'TCCL', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Torque Converter Clutch Locked', typicalTrigger: 'Ly hợp biến mô đang bị khóa không cho phép routine thử nghiệm.' },
  { code: '0x92', mnemonic: 'VTH', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Voltage Too High', typicalTrigger: 'Điện áp ắc-quy vượt ngưỡng an toàn khi ghi Flash/EEPROM.' },
  { code: '0x93', mnemonic: 'VTL', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Voltage Too Low', typicalTrigger: 'Điện áp ắc-quy sụt thấp (dễ hỏng Flash khi đang nạp firmware).' },
  { code: '0x94', mnemonic: 'RTNA', category: 'Condition (0x81..0x94)', functionalSuppressed: false, description: 'Resource Temporarily Not Available (ISO 14229-1:2020)', typicalTrigger: 'Tài nguyên (Flash bank/NVM/peripheral) đang bị tác vụ khác khóa tạm thời.' },
];
