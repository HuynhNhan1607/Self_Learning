import type { QuizQuestion } from '../../data/comstack/types';

export interface E2EFaultEntry {
  fault: string;
  description: string;
  mechanisms: string;
}

export interface E2EProfileSpec {
  id: string;
  name: string;
  category: 'Classic / Legacy' | 'Signal & Dynamic Data' | 'Client-Server Methods' | 'Special (J1939)';
  status: 'Active' | 'Legacy';
  crc: string;
  counter: string;
  lengthField: string;
  dataId: string;
  methodFields?: string;
  headerLayout: string;
  typicalBus: string;
  apis: string[];
  prsPage: number;
  libPage: number;
  notes: string;
}

export interface E2ESmStateInfo {
  state: 'E2E_SM_VALID' | 'E2E_SM_DEINIT' | 'E2E_SM_NODATA' | 'E2E_SM_INIT' | 'E2E_SM_INVALID';
  code: string;
  meaning: string;
  appAction: string;
}

export const E2E_FAULT_MATRIX: E2EFaultEntry[] = [
  { fault: 'Repetition of information', description: 'Bản tin bị nhận lặp lại nhiều hơn 1 lần.', mechanisms: 'Counter (Sequence / Alive)' },
  { fault: 'Loss of information', description: 'Bản tin hoặc một phần dữ liệu bị mất trên đường truyền.', mechanisms: 'Counter, Timeout monitoring' },
  { fault: 'Delay of information', description: 'Bản tin đến trễ hơn chu kỳ/thời hạn cho phép.', mechanisms: 'Counter, Timeout monitoring' },
  { fault: 'Insertion of information', description: 'Chèn thêm bản tin lạ vào luồng truyền.', mechanisms: 'Counter, Data ID, CRC' },
  { fault: 'Masquerading', description: 'Bản tin giả mạo/sai danh tính được receiver chấp nhận nhầm là hợp lệ.', mechanisms: 'Data ID + CRC' },
  { fault: 'Incorrect addressing', description: 'Nhận nhầm từ sender sai hoặc tới receiver sai.', mechanisms: 'Data ID (system-wide unique)' },
  { fault: 'Incorrect sequence', description: 'Thứ tự các gói tin trong luồng bị đảo lộn.', mechanisms: 'Counter (DeltaCounter check)' },
  { fault: 'Corruption of information', description: 'Bit dữ liệu bị sai lệch (EMI, ESD, lỗi bộ nhớ).', mechanisms: 'CRC (Polynomial theo Profile)' },
  { fault: 'Asymmetric information', description: 'Nhiều receiver nhận dữ liệu khác nhau từ cùng một sender.', mechanisms: 'CRC, Counter, Length' },
  { fault: 'Subset of receivers / Blocking', description: 'Chỉ một nhóm receiver nhận được hoặc kênh truyền bị nghẽn.', mechanisms: 'Timeout monitoring, E2E State Machine' },
];

export const E2E_PROFILES: E2EProfileSpec[] = [
  {
    id: 'P01',
    name: 'Profile 1 (Legacy)',
    category: 'Classic / Legacy',
    status: 'Legacy',
    crc: '8-bit CRC-8 SAE J1850 (0x1D)',
    counter: '4-bit (0..14; 0xF invalid)',
    lengthField: 'Không (Fixed length ≤ 32B)',
    dataId: '16-bit / 12-bit (BOTH, ALT, LOW, NIBBLE)',
    headerLayout: 'Cấu hình được CRCOffset, CounterOffset, DataIDNibbleOffset (Variants 1A/1B/1C)',
    typicalBus: 'Classic CAN / LIN (Dự án mới dùng P11)',
    apis: ['E2E_P01Protect', 'E2E_P01Check', 'E2E_P01MapStatusToSM'],
    prsPage: 82,
    libPage: 89,
    notes: 'Legacy profile. DataIDMode BOTH tính cả 2 byte DataID vào CRC; NIBBLE truyền tường minh 4-bit thấp của byte CAO Data ID (bits 8–11, ví dụ DataID 0x0ABC gửi nibble 0xA qua DataIDNibbleOffset).',
  },
  {
    id: 'P02',
    name: 'Profile 2 (Legacy)',
    category: 'Classic / Legacy',
    status: 'Legacy',
    crc: '8-bit CRC-8 0x2F (CRC8H2F)',
    counter: '4-bit Sequence Number (0..15)',
    lengthField: 'Không (Fixed length ≤ 32B)',
    dataId: 'DataIDList[16] (8-bit tra theo Counter)',
    headerLayout: 'Cố định: Byte 0 = CRC, Byte 1[3:0] = Counter, Byte 1[7:4]+ = Data',
    typicalBus: 'Classic CAN (Dự án mới dùng P22)',
    apis: ['E2E_P02Protect', 'E2E_P02Check', 'E2E_P02MapStatusToSM'],
    prsPage: 107,
    libPage: 95,
    notes: 'Counter được tăng trước khi dùng (lần phát đầu gửi 1). Dùng DataIDList 16 phần tử để phát hiện lỗi routing.',
  },
  {
    id: 'P04',
    name: 'Profile 4',
    category: 'Signal & Dynamic Data',
    status: 'Active',
    crc: '32-bit CRC32P4 (0xF4ACFB13)',
    counter: '16-bit (0..65535)',
    lengthField: '16-bit (Dynamic size ≤ 4KB)',
    dataId: '32-bit (truyền tường minh trong header)',
    headerLayout: '12B Fixed Header @ Offset: Length(2B) | Counter(2B) | DataID(4B) | CRC(4B)',
    typicalBus: 'Ethernet (SOME/IP) · CAN FD lớn',
    apis: ['E2E_P04Protect', 'E2E_P04Check', 'E2E_P04GetHeaderInfo'],
    prsPage: 129,
    libPage: 100,
    notes: 'Chuẩn phổ biến cho Ethernet/SOME/IP Events. CRC32P4 có Hamming Distance = 6 lên tới 4096 bytes ([SWS_Crc_00083]).',
  },
  {
    id: 'P05',
    name: 'Profile 5',
    category: 'Signal & Dynamic Data',
    status: 'Active',
    crc: '16-bit CRC16 CCITT-FALSE (0x1021)',
    counter: '8-bit (0..255)',
    lengthField: 'Không (Fixed length)',
    dataId: '16-bit (implicit trong CRC)',
    headerLayout: '3B Fixed Header @ Offset: CRC(2B, LE) | Counter(1B)',
    typicalBus: 'CAN FD · FlexRay · CAN 2.0',
    apis: ['E2E_P05Protect', 'E2E_P05Check', 'E2E_P05GetHeaderInfo'],
    prsPage: 132,
    libPage: 112,
    notes: 'Header cực gọn chỉ 3 bytes (CRC16 + Counter8) nhưng DataID 16-bit ẩn trong phép tính CRC, phù hợp frame CAN/FlexRay.',
  },
  {
    id: 'P06',
    name: 'Profile 6',
    category: 'Signal & Dynamic Data',
    status: 'Active',
    crc: '16-bit CRC16 CCITT-FALSE (0x1021)',
    counter: '8-bit (0..255)',
    lengthField: '16-bit (Dynamic size)',
    dataId: '16-bit (implicit trong CRC)',
    headerLayout: '5B Fixed Header @ Offset: CRC(2B) | Length(2B) | Counter(1B)',
    typicalBus: 'Ethernet · CAN FD động',
    apis: ['E2E_P06Protect', 'E2E_P06Check', 'E2E_P06GetHeaderInfo'],
    prsPage: 144,
    libPage: 118,
    notes: 'Bổ sung trường Length 16-bit so với Profile 5 để hỗ trợ payload thay đổi kích thước động.',
  },
  {
    id: 'P07',
    name: 'Profile 7',
    category: 'Signal & Dynamic Data',
    status: 'Active',
    crc: '64-bit CRC64 ECMA (0x42F0E1EBA9EA3693)',
    counter: '32-bit',
    lengthField: '32-bit (Dynamic size lớn)',
    dataId: '32-bit (truyền tường minh)',
    headerLayout: '20B Fixed Header @ Offset: CRC(8B) | Length(4B) | Counter(4B) | DataID(4B)',
    typicalBus: 'Ethernet tốc độ cao · ADAS / Camera / Lidar',
    apis: ['E2E_P07Protect', 'E2E_P07Check', 'E2E_P07GetHeaderInfo'],
    prsPage: 156,
    libPage: 123,
    notes: 'Dùng cho dữ liệu cực lớn (tới hàng MB/GB) cần xác suất lỗi dư cực thấp với CRC-64 ECMA.',
  },
  {
    id: 'P08',
    name: 'Profile 8',
    category: 'Signal & Dynamic Data',
    status: 'Active',
    crc: '32-bit CRC32P4 (0xF4ACFB13)',
    counter: '32-bit',
    lengthField: '32-bit (Dynamic size)',
    dataId: '32-bit (truyền tường minh)',
    headerLayout: '16B Fixed Header @ Offset: CRC(4B) | Length(4B) | Counter(4B) | DataID(4B)',
    typicalBus: 'Adaptive / Classic Ethernet · SOME/IP',
    apis: ['E2E_P08Protect', 'E2E_P08Check', 'E2E_P08GetHeaderInfo'],
    prsPage: 160,
    libPage: 135,
    notes: 'Kết hợp Counter 32-bit & Length 32-bit của P07 với CRC32P4 nhẹ hơn CRC64.',
  },
  {
    id: 'P11',
    name: 'Profile 11',
    category: 'Signal & Dynamic Data',
    status: 'Active',
    crc: '8-bit CRC-8 SAE J1850 (0x1D)',
    counter: '4-bit (0..14)',
    lengthField: 'Không (Fixed length)',
    dataId: '16-bit (ALL_16_BIT) hoặc 12-bit (LOWER_12_BIT)',
    headerLayout: 'Tương thích bus với Profile 1 (CRC 1B + Counter 4b + optional DataID Nibble 4b)',
    typicalBus: 'Classic CAN · CAN FD · LIN (thay thế P01)',
    apis: ['E2E_P11Protect', 'E2E_P11Check', 'E2E_P11MapStatusToSM'],
    prsPage: 163,
    libPage: 147,
    notes: 'Tương thích dây bus với Profile 1 nhưng bỏ DataIDMode cũ (LOW/ALT) và chuẩn hóa hành vi receiver tương thích State Machine mới.',
  },
  {
    id: 'P22',
    name: 'Profile 22',
    category: 'Signal & Dynamic Data',
    status: 'Active',
    crc: '8-bit CRC-8 0x2F (CRC8H2F)',
    counter: '4-bit (0..15)',
    lengthField: 'Không (Fixed length)',
    dataId: 'DataIDList[16] (8-bit theo Counter)',
    headerLayout: 'Tương thích bus với Profile 2: CRC(1B) | Counter(4b) + Data',
    typicalBus: 'Classic CAN · CAN FD (thay thế P02)',
    apis: ['E2E_P22Protect', 'E2E_P22Check', 'E2E_P22MapStatusToSM'],
    prsPage: 184,
    libPage: 152,
    notes: 'Bản nâng cấp chuẩn hóa State Machine của Profile 2; yêu cầu cấu hình 16 byte DataIDList duy nhất toàn hệ thống.',
  },
  {
    id: 'P44',
    name: 'Profile 44',
    category: 'Signal & Dynamic Data',
    status: 'Active',
    crc: '32-bit CRC32P4 (0xF4ACFB13)',
    counter: '16-bit',
    lengthField: '16-bit',
    dataId: '32-bit (tường minh)',
    headerLayout: '12B Fixed Header: Length(2B) | Counter(2B) | DataID(4B) | CRC(4B)',
    typicalBus: 'Ethernet · CAN XL · Large PDU',
    apis: ['E2E_P44Protect', 'E2E_P44Check', 'E2E_P44GetHeaderInfo'],
    prsPage: 196,
    libPage: 156,
    notes: 'Biến thể chuẩn hóa theo mô hình tổng quát (Ch.6.3) với 16b Length + 16b Counter + 32b CRC32P4.',
  },
  {
    id: 'P76',
    name: 'Profile 76 (Draft)',
    category: 'Special (J1939)',
    status: 'Active',
    crc: '32-bit CRC32P76 (0x6938392D)',
    counter: '5-bit (0..0x1F) ở bits 0..4 của Byte 0 (bits 5..7 = 0)',
    lengthField: 'Không (1..8B payload)',
    dataId: 'Không dùng E2E Data ID (J1939Fscp đảm bảo PGN & Source Address)',
    headerLayout: '5B Header (LE): Byte0[4:0]=Counter(5b), Byte0[7:5]=0 | CRC32P76(4B) + Payload(1..8B)',
    typicalBus: 'SAE J1939-76 Heavy-Duty Trucks',
    apis: ['E2E_P76Protect', 'E2E_P76Check', 'E2E_P76MapStatusToSM'],
    prsPage: 199,
    libPage: 168,
    notes: 'Dành riêng cho Functional Safety trên mạng SAE J1939-76 (như đã nhắc trong Doc ID 53 p.55). Counter chiếm 1 byte lưu trữ nhưng chỉ dùng 5 bit thấp [4:0] (max 0x1F), 3 bit cao bằng 0.',
  },
  {
    id: 'P04m',
    name: 'Profile 4m (Methods · 32-bit CRC32P4)',
    category: 'Client-Server Methods',
    status: 'Active',
    crc: 'CRC32P4 (32-bit, poly 0xF4ACFB13)',
    counter: '16-bit',
    lengthField: '16-bit',
    dataId: '32-bit + SourceID 28-bit',
    methodFields: 'MessageType (2b: Req=0/Resp=1) + MessageResult (2b: OK=0/Err=1) + SourceID (28b)',
    headerLayout: 'Length(2B) | Counter(2B) | DataID(4B) | CRC32P4(4B) | MethodMeta(4B) = 16B Header',
    typicalBus: 'SOME/IP Request/Response Methods (payload <= 4kB)',
    apis: ['E2E_P04mProtect', 'E2E_P04mForward', 'E2E_P04mSourceCheck', 'E2E_P04mSinkCheck'],
    prsPage: 210,
    libPage: 106,
    notes: 'Bảo vệ RPC Methods trên SOME/IP <= 4 kB: kiểm tra khớp Request ↔ Response thông qua SourceID (28-bit), MessageType và MessageResult ([PRS_E2E_00899]).',
  },
  {
    id: 'P07m',
    name: 'Profile 7m (Methods · High-Data CRC64)',
    category: 'Client-Server Methods',
    status: 'Active',
    crc: 'CRC64-ECMA-182 (64-bit)',
    counter: '32-bit',
    lengthField: '32-bit',
    dataId: '32-bit + SourceID 28-bit',
    methodFields: 'MessageType (2b) + MessageResult (2b) + SourceID (28b)',
    headerLayout: 'CRC64(8B) | Length(4B) | Counter(4B) | DataID(4B) | MethodMeta(4B) = 24B Header',
    typicalBus: 'Large SOME/IP Methods (> 4kB · Radar/Camera/Lidar RPC)',
    apis: ['E2E_P07mProtect', 'E2E_P07mForward', 'E2E_P07mSourceCheck', 'E2E_P07mSinkCheck'],
    prsPage: 216,
    libPage: 120,
    notes: 'Biến thể Client-Server cho payload cực lớn tới 4 MB (32-bit Length & Counter + 64-bit CRC, [PRS_E2E_00903]).',
  },
  {
    id: 'P08m',
    name: 'Profile 8m (Methods · Compact 32-bit Length)',
    category: 'Client-Server Methods',
    status: 'Active',
    crc: 'CRC32P4 (32-bit)',
    counter: '32-bit',
    lengthField: '32-bit',
    dataId: '32-bit + SourceID 28-bit',
    methodFields: 'MessageType (2b) + MessageResult (2b) + SourceID (28b)',
    headerLayout: 'CRC32P4(4B) | Length(4B) | Counter(4B) | DataID(4B) | MethodMeta(4B) = 20B Header',
    typicalBus: 'SOME/IP High-Length Methods với 32-bit Counter & CRC32P4',
    apis: ['E2E_P08mProtect', 'E2E_P08mForward', 'E2E_P08mSourceCheck', 'E2E_P08mSinkCheck'],
    prsPage: 220,
    libPage: 132,
    notes: 'Kết hợp ưu điểm payload lớn (Length 32-bit, Counter 32-bit) với chi phí CRC32P4 (4 bytes, nhẹ hơn P07m 4 bytes, [PRS_E2E_00908]).',
  },
  {
    id: 'P44m',
    name: 'Profile 44m (Methods · High-Throughput 16-bit)',
    category: 'Client-Server Methods',
    status: 'Active',
    crc: 'CRC32P4 (32-bit)',
    counter: '16-bit',
    lengthField: '16-bit (tới 64 kB)',
    dataId: '32-bit + SourceID 28-bit',
    methodFields: 'MessageType (2b) + MessageResult (2b) + SourceID (28b)',
    headerLayout: 'Length(2B) | Counter(2B) | DataID(4B) | CRC32P4(4B) | MethodMeta(4B) = 16B Header',
    typicalBus: 'SOME/IP Service Methods cỡ vừa (<= 64 kB)',
    apis: ['E2E_P44mProtect', 'E2E_P44mForward', 'E2E_P44mSourceCheck', 'E2E_P44mSinkCheck'],
    prsPage: 224,
    libPage: 140,
    notes: 'Biến thể Method của Profile 44: Length 16-bit (nâng trần dữ liệu lớn hơn P04m), bảo vệ Client SourceID + Request/Response/Error ([PRS_E2E_00910]).',
  },
];

export const E2E_SM_STATES: E2ESmStateInfo[] = [
  {
    state: 'E2E_SM_DEINIT',
    code: '0x01',
    meaning: 'State Machine chưa được khởi tạo (trước khi gọi E2E_SMCheckInit).',
    appAction: 'Không sử dụng dữ liệu. Phải gọi E2E_SMCheckInit() để chuyển sang NODATA.',
  },
  {
    state: 'E2E_SM_NODATA',
    code: '0x02',
    meaning: 'Đã init, đang chờ bản tin hợp lệ đầu tiên từ sender.',
    appAction: 'Không sử dụng dữ liệu. Khi có mẫu đầu tiên hợp lệ (E2E_P_OK) → chuyển sang E2E_SM_INIT.',
  },
  {
    state: 'E2E_SM_INIT',
    code: '0x03',
    meaning: 'Đang thu thập cửa sổ khởi tạo (WindowSizeInit) để xác nhận đường truyền ổn định.',
    appAction: 'Với queued: không dùng; với unqueued: dùng InitValue. Đủ MinOkStateInit và Error <= MaxErrorStateInit → VALID.',
  },
  {
    state: 'E2E_SM_VALID',
    code: '0x00',
    meaning: 'Giao tiếp nằm trong ngưỡng an toàn (OkCount >= MinOkStateValid && ErrorCount <= MaxErrorStateValid).',
    appAction: 'AN TOÀN ĐỂ SỬ DỤNG dữ liệu cho tính năng an toàn ISO 26262.',
  },
  {
    state: 'E2E_SM_INVALID',
    code: '0x04',
    meaning: 'Vượt ngưỡng lỗi trong cửa sổ giám sát (quá nhiều ERROR hoặc không đủ OK).',
    appAction: 'NGỪNG SỬ DỤNG dữ liệu; kích hoạt phản ứng an toàn (Degraded mode / Fail-safe) trong FTTI.',
  },
];

export const E2E_DEV_ERRORS = [
  { code: 'E2E_E_INPUTERR_NULL', value: '0x13', desc: 'Tham số con trỏ là NULL (ConfigPtr, StatePtr, DataPtr...)', ref: 'SWS_E2E_00047' },
  { code: 'E2E_E_INPUTERR_WRONG', value: '0x17', desc: 'Tham số đầu vào sai hoặc vượt miền giá trị hợp lệ', ref: 'SWS_E2E_00047' },
  { code: 'E2E_E_WRONGSTATE', value: '0x1A', desc: 'Hàm State Machine / Profile gọi sai trạng thái (ví dụ chưa Init)', ref: 'SWS_E2E_00047' },
  { code: 'E_SAFETY_HARD_RUNTIMEERROR', value: '0xFF', desc: 'Mã trả về của E2EXf_<id> / E2EXf_Inv_<id> khi DET/Runtime lỗi nặng', ref: 'SWS_E2EXf_00152' },
];

export const E2E_QUIZ: QuizQuestion[] = [
  {
    id: 'q-e2e-1-profile11',
    module: 'E2E · Profiles',
    difficulty: 'Senior',
    question:
      'Trong dự án CAN/CAN FD mới theo AUTOSAR R25-11, Profile nào nên được chọn thay cho Profile 1 (vẫn giữ tương thích layout dây bus với Profile 1 nhưng hỗ trợ State Machine chuẩn mới và loại bỏ DataIDMode LOW/ALT)?',
    options: [
      'E2E Profile 4 (CRC32P4)',
      'E2E Profile 11 (CRC8 SAE J1850 0x1D)',
      'E2E Profile 22 (CRC8 0x2F)',
      'E2E Profile 76 (SAE J1939-76)',
    ],
    correctIndex: 1,
    explanation:
      'Theo AUTOSAR_FO_PRS_E2EProtocol (Doc ID 849 trang 163), Profile 11 tương thích bus với Profile 1 (dùng CRC-8 SAE J1850 0x1D, Counter 4-bit), loại bỏ DataIDMode cũ LOW/ALT và áp dụng chuẩn hành vi receiver mới cho E2E State Machine.',
    swsRefs: ['PRS_E2E_00503', 'PRS_E2E_00888'],
    specTarget: { docId: 'e2e-prs', page: 163 },
  },
  {
    id: 'q-e2e-2-crc32p4',
    module: 'E2E · CRC Library',
    difficulty: 'Senior',
    question:
      'Tại sao các Profile Ethernet/CAN FD hiện đại (Profile 4, 8, 44) lại dùng Crc_CalculateCRC32P4 (đa thức 0xF4ACFB13) thay vì CRC32 Ethernet IEEE 802.3 (0x04C11DB7)?',
    options: [
      'Vì CRC32P4 chạy không cần phản chiếu bit (No Reflection).',
      'Vì đa thức 0xF4ACFB13 đạt Hamming Distance = 6 cho khối dữ liệu lên tới 4096 bytes ([SWS_Crc_00083]), giúp khả năng phát hiện lỗi bit burst/random mạnh hơn nhiều ở độ dài I-PDU.',
      'Vì CRC32 IEEE 802.3 không có trong thư viện Crc.h.',
      'Vì CRC32P4 chỉ dùng cho 8-byte CAN 2.0.',
    ],
    correctIndex: 1,
    explanation:
      'Theo AUTOSAR_CP_SWS_CRCLibrary (Doc ID 16 trang 24–25, [SWS_Crc_00083]), CRC32P4 dùng đa thức 0xF4ACFB13 có Hamming Distance = 6 lên tới 4096 bytes (bao gồm CRC), vượt trội về độ tin cậy an toàn chức năng cho E2E so với đa thức Ethernet thông thường.',
    swsRefs: ['SWS_Crc_00056', 'SWS_Crc_00083'],
    specTarget: { docId: 'crc-lib', page: 25 },
  },
  {
    id: 'q-e2e-3-lib-no-det',
    module: 'E2E · Architecture',
    difficulty: 'Architect',
    question:
      'Theo [SWS_E2E_00216] và mục 7.1 của AUTOSAR_CP_SWS_E2ELibrary, module E2E Library báo lỗi phát triển (như con trỏ NULL) bằng cách nào?',
    options: [
      'Gọi trực tiếp Det_ReportError() và Dem_SetEventStatus().',
      'Không được phép gọi DET, DEM hay RTE; mọi lỗi đều được báo đồng bộ qua giá trị trả về của hàm (E2E_E_INPUTERR_NULL 0x13, E2E_E_INPUTERR_WRONG 0x17, E2E_E_WRONGSTATE 0x1A).',
      'Ghi trực tiếp vào NvM.',
      'Chuyển sang dùng E2EXf để tự reset MCU.',
    ],
    correctIndex: 1,
    explanation:
      'Theo [SWS_E2E_00216] & [SWS_E2E_00047] (Doc ID 428 trang 26): E2E Library và CRC Library là AUTOSAR Libraries (không phải BSW module có cấu hình), nên KHÔNG được phép gọi DET, DEM hay RTE — lỗi chỉ được trả về đồng bộ qua return code (ngược lại với E2EXf là BSW module có thể gọi Det_ReportError).',
    swsRefs: ['SWS_E2E_00216', 'SWS_E2E_00047'],
    specTarget: { docId: 'e2e-lib', page: 26 },
  },
  {
    id: 'q-e2e-4-sm-extended',
    module: 'E2E · State Machine',
    difficulty: 'Architect',
    question:
      'Tham số Config->transitToInvalidExtended = TRUE ([PRS_E2E_00676]) làm thay đổi hành vi của E2E State Machine như thế nào so với FALSE ([PRS_E2E_00675])?',
    options: [
      'Bỏ qua kiểm tra CRC khi đang ở trạng thái E2E_SM_INIT.',
      'Cho phép chuyển trực tiếp từ E2E_SM_NODATA → E2E_SM_INVALID (khi quá nhiều lỗi/NoNewData) và từ E2E_SM_INIT → E2E_SM_INVALID do các lỗi liên quan đến Counter (WrongSequence, Repeated, NoNewData).',
      'Tự động xóa Counter về 0 sau mỗi 10 chu kỳ.',
      'Giữ nguyên trạng thái VALID vĩnh viễn.',
    ],
    correctIndex: 1,
    explanation:
      'Theo [PRS_E2E_00675] & [PRS_E2E_00676] (Doc ID 849 trang 228–229): khi transitToInvalidExtended = FALSE (kiểu cũ R19-11), không có nhánh chuyển trực tiếp NODATA → INVALID hay INIT → INVALID vì lỗi counter; khi đặt TRUE, State Machine phát hiện và chuyển nhanh sang E2E_SM_INVALID ngay trong pha khởi động/mất tín hiệu ban đầu.',
    swsRefs: ['PRS_E2E_00675', 'PRS_E2E_00676'],
    specTarget: { docId: 'e2e-prs', page: 228 },
  },
  {
    id: 'q-e2e-5-com-integration',
    module: 'E2E · COM Integration',
    difficulty: 'Senior',
    question:
      'Khi dùng E2E Library bảo vệ ở tầng RTE/SW-C hoặc COM SignalGroup phía trên COM, tại sao luôn phải đóng gói tất cả signal được bảo vệ + CRC + Counter vào chung một ComSignalGroup và gọi Com_SendSignalGroup()?',
    options: [
      'Vì COM không hỗ trợ signal lẻ kiểu uint8.',
      'Để đảm bảo tính nhất quán dữ liệu (atomic snapshot vào I-PDU buffer): tránh trường hợp Com_MainFunctionTx gửi đi dữ liệu mới kèm CRC/Counter cũ hoặc ngược lại khi đang cập nhật dở.',
      'Để PduR tự động tính lại CRC thay cho E2E.',
      'Vì Com_SendSignal() không gọi được từ RTE.',
    ],
    correctIndex: 1,
    explanation:
      'Nếu ghi từng signal rời rạc vào I-PDU đang truyền định kỳ, Com_MainFunctionTx() có thể cắt ngang đúng lúc Data mới đã ghi nhưng CRC/Counter chưa kịp tính lại, gây fail E2E ở receiver! Gom vào ComSignalGroup giúp toàn bộ khối Data+Counter+CRC được copy nguyên tử từ Shadow Buffer sang I-PDU buffer.',
    swsRefs: ['SWS_Com_00200', 'SWS_E2E_00050'],
    specTarget: { docId: 'e2e-lib', page: 179 },
  },
  {
    id: 'q-e2e-6-xm-methods',
    module: 'E2E · Methods',
    difficulty: 'Senior',
    question:
      'Các Profile hậu tố "m" (Profile 4m, 7m, 8m, 44m) bổ sung thêm những trường điều khiển nào so với bản thường để bảo vệ giao tiếp Client-Server (SOME/IP Methods)?',
    options: [
      'Chỉ thêm CRC64.',
      'Thêm MessageType (2-bit: Request/Response), MessageResult (2-bit: OK/Error) và SourceID (28-bit định danh Client nguồn).',
      'Thêm Update-bit và IPv6 Header.',
      'Loại bỏ trường Length để tiết kiệm băng thông.',
    ],
    correctIndex: 1,
    explanation:
      'Theo [PRS_E2E_00899] / [PRS_E2E_00903] / [PRS_E2E_00908] / [PRS_E2E_00910] (Doc ID 849 trang 210–225), các profile Xm bổ sung SourceID (28-bit), MessageType (2-bit: Request=0 / Response=1) và MessageResult (2-bit: OK=0 / Error=1) cùng hàm E2E_PXXmSourceCheck / E2E_PXXmSinkCheck.',
    swsRefs: ['PRS_E2E_00899', 'SWS_E2E_91002'],
    specTarget: { docId: 'e2e-prs', page: 210 },
  },
  {
    id: 'q-e2e-7-three-outputs-corruption',
    module: 'E2E · Predict Three Outputs (§2)',
    difficulty: 'Architect',
    question:
      'Receiver P05 đã init xong và vừa ở trạng thái `E2E_SM_VALID` (Window = `[OK, OK, OK, OK]`, `MaxErrorStateValid = 1`, `MinOkStateValid = 2`). Ở tick kế tiếp, `NewDataAvailable = TRUE`, khung nhận đủ 16 bytes nhưng bị lật 1 bit trong byte dữ liệu 12 (giữ nguyên CRC `28 91`). Dự đoán ĐỒNG THỜI 3 kết quả: (1) Return của `E2E_P05Check()`, (2) `State->Status`, (3) Kết quả `E2E_SMCheck()`?',
    options: [
      'API Return = E2E_E_INPUTERR_WRONG | Profile Status = E2E_P05STATUS_NONEWDATA | SM = E2E_SM_INVALID.',
      'API Return = E2E_E_OK | Profile Status = E2E_P05STATUS_ERROR | SM = E2E_SM_VALID (vì cửa sổ [OK, OK, OK, ERROR] có OkCount=3 >= MinOkValid=2 và ErrCount=1 <= MaxErrorValid=1).',
      'API Return = E2E_E_OK | Profile Status = E2E_P05STATUS_REPEATED | SM = E2E_SM_INIT.',
      'API Return = E2E_E_INPUTERR_NULL | Profile Status = E2E_P05STATUS_ERROR | SM = E2E_SM_NODATA.',
    ],
    correctIndex: 1,
    explanation:
      'Phải tách 3 lớp độc lập: (1) `E2E_P05Check()` thực thi hợp lệ (không NULL/WrongLength) nên trả `E2E_E_OK`; (2) CRC tính lại không khớp nên `State->Status = E2E_P05STATUS_ERROR`; (3) Vì cửa sổ trượt còn 3 OK và chỉ 1 ERROR (<= MaxErrorStateValid=1) nên `E2E_SMCheck()` VẪN giữ kênh ở `E2E_SM_VALID` dù mẫu hiện tại bị hỏng!',
    swsRefs: ['PRS_E2E_00411', 'PRS_E2E_00880', 'PRS_E2E_00607'],
    specTarget: { docId: 'e2e-prs', page: 140 },
  },
  {
    id: 'q-e2e-8-three-outputs-nonewdata',
    module: 'E2E · Predict Three Outputs (§2)',
    difficulty: 'Architect',
    question:
      'Cùng Receiver P05 từ trạng thái `E2E_SM_VALID` (cửa sổ `[OK, OK, OK, OK]`, `WindowSizeValid = 4`, `MinOkStateValid = 2`, `MaxErrorStateValid = 1`, `TransitToInvalidExtended = 1`). Hai tick liên tiếp không có mẫu mới từ COM (`NewDataAvailable = FALSE`, gọi `E2E_P05Check()`). Ở tick thứ 2, 3 kết quả là gì?',
    options: [
      'API Return = E2E_E_OK | Profile Status = E2E_P05STATUS_NONEWDATA | SM vẫn giữ E2E_SM_VALID nếu ErrorCount==0? SAI — ở SM mapping, NONEWDATA có ánh xạ thành E2E_P_NONEWDATA (OkCount giảm xuống 2, KHÔNG cộng ErrorCount nếu không tính ERROR; nhưng hãy kiểm tra OkCount còn 2 >= MinOkValid=2 → VALID cho tới khi OkCount < MinOkValid = 2 tức tick thứ 3 mới sang INVALID!).',
      'API Return = E2E_E_OK | Profile Status = E2E_P05STATUS_NONEWDATA | SM ở tick thứ 2 là E2E_SM_VALID (Window `[OK, OK, NONEWDATA, NONEWDATA]`, OkCount=2 >= MinOkValid=2, ErrCount=0 <= 1) — chỉ sang E2E_SM_INVALID tại tick thứ 3 khi OkCount tụt xuống 1 < 2!',
      'API Return = E2E_E_INPUTERR_NULL | Profile Status = E2E_P05STATUS_REPEATED | SM = E2E_SM_NODATA.',
      'API Return = E2E_E_OK | Profile Status = E2E_P05STATUS_OKSOMELOST | SM = E2E_SM_INIT.',
    ],
    correctIndex: 1,
    explanation:
      'Với Window `[OK, OK, NONEWDATA, NONEWDATA]` tại tick thứ 2: `E2E_P05Check` trả `E2E_E_OK`, `State->Status = E2E_P05STATUS_NONEWDATA` (không giải mã data mới). Trong SM đang ở `E2E_SM_VALID`, `OkCount = 2 >= MinOkStateValid (2)` nên vẫn giữ `E2E_SM_VALID`; sang tick NONEWDATA thứ 3 thì `OkCount = 1 < 2` mới rớt sang `E2E_SM_INVALID`!',
    swsRefs: ['PRS_E2E_00880', 'PRS_E2E_00607'],
    specTarget: { docId: 'e2e-prs', page: 228 },
  },
];
