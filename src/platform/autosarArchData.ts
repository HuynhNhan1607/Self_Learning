import type { StackId } from '../registry/stacks';
import type { CoreModuleId } from '../data/comstack/types';

export type ArchTierId =
  | 'application'
  | 'rte'
  | 'services'
  | 'ecual'
  | 'mcal'
  | 'cdd'
  | 'libraries';

export type ArchPillarId =
  | 'system'
  | 'memory'
  | 'crypto'
  | 'comm'
  | 'io';

export type ArchFlowLens =
  | 'all'
  | 'comstack'
  | 'cannm'
  | 'diagstack-uds'
  | 'uds-did-dtc'
  | 'uds-sec-flash'
  | 'e2estack';

export interface ArchModuleNode {
  id: string;
  shortName: string;
  fullName: string;
  tier: ArchTierId;
  pillar: ArchPillarId | 'cross';
  stackOwner: StackId | 'planned-mem' | 'planned-sys' | 'planned-crypto' | 'planned-eth' | 'platform';
  stackTab?: string;
  comModuleId?: CoreModuleId;
  roleSummary: string;
  layerRule: string;
  interfaces: string;
  docPage: number;
}

export interface ArchLensSpec {
  id: ArchFlowLens;
  label: string;
  badge: string;
  description: string;
  highlightedIds: string[];
  flowSteps: string[];
}

export const ARCH_PILLARS: { id: ArchPillarId; title: string; subtitle: string }[] = [
  { id: 'system', title: 'System', subtitle: 'OS · Mode · Timing · Tracing' },
  { id: 'memory', title: 'Memory', subtitle: 'Non-Volatile Storage (NvM/Fee/Fls)' },
  { id: 'crypto', title: 'Crypto', subtitle: 'Csm · PKI · HSM / HW Crypto' },
  { id: 'comm', title: 'Communication & Diag', subtitle: 'Com · PduR · Dcm (UDS) · Dem · CanTp' },
  { id: 'io', title: 'I/O Hardware', subtitle: 'Sensors · Actuators · MCU Pins' },
];

export const ARCH_FLOW_LENSES: ArchLensSpec[] = [
  {
    id: 'all',
    label: 'Toàn cảnh AUTOSAR Classic (All Layers)',
    badge: 'Doc ID 53 p.12–26',
    description:
      'Góc nhìn tổng thể chuẩn AUTOSAR_CP_EXP_LayeredSoftwareArchitecture R25-11: Application (Component-style) nằm trên RTE; bên dưới là Basic Software (Services → ECUAL → MCAL), Complex Drivers xuyên tầng và Libraries.',
    highlightedIds: [],
    flowSteps: [
      'Application Layer: SW-C độc lập phần cứng nhờ VFB/RTE (p.19).',
      'Services Layer: Dịch vụ hệ thống, NvM, Crypto, Com & Diagnostic (UDS/Dcm/Dem) — độc lập µC & phần cứng ECU (p.18).',
      'ECU Abstraction Layer: Trừu tượng hóa sơ đồ mạch ECU (ngoại vi trên board, CanTrcv, Fee/Ea, CanIf, CanTp) — độc lập µC (p.16).',
      'MCAL: Driver thanh ghi nội trong vi điều khiển (CanDrv, Fls, Adc, Mcu) — phụ thuộc µC (p.15).',
      'Complex Drivers (CDD): Xuyên thẳng từ Hardware lên RTE cho thiết bị đặc biệt / ràng buộc thời gian ngặt nghèo (p.17).',
    ],
  },
  {
    id: 'comstack',
    label: 'Luồng ComStack (Signal Tx/Rx)',
    badge: 'Com · PduR · CanIf · CanDrv',
    description:
      'Đường đi chuẩn của tín hiệu ứng dụng từ SW-C xuống bus CAN/CAN FD và ngược lại (không qua tầng TP vì dùng Interface PDU).',
    highlightedIds: ['swc', 'rte', 'com', 'pdur', 'ipdum', 'secoc', 'comm', 'cansm', 'cannm', 'canif', 'cantrcv', 'candrv'],
    flowSteps: [
      'SW-C gọi Rte_Write_<Port>_<Signal>() băng qua ranh giới RTE.',
      'Com (Services) pack signal thành I-PDU, đánh Update-Bit & TMS rồi gọi PduR_ComTransmit().',
      'PduR (Services) định tuyến theo Routing Table xuống CanIf_Transmit() (kèm SecOC / IpduM nếu cấu hình).',
      'CanIf (ECUAL) ánh xạ PduId → HTH Mailbox của CanDrv & gọi Can_Write().',
      'CanDrv (MCAL) ghi thanh ghi Hardware Object → CanTrcv (ECUAL) đẩy ra Physical CAN Bus.',
    ],
  },
  {
    id: 'cannm',
    label: 'Luồng CAN Network Management (CanNm · Nm)',
    badge: 'ComM ↔ Nm ↔ CanNm ↔ LSduR ↔ CanIf (Bypass PduR)',
    description:
      'CanNm KHÔNG phải Stack riêng mà thuộc Communication Services trong ComStack (Doc ID 53 R24-11/R25-11 p.41, 177): Nm là 1 dispatcher/coordinator chung cho ECU, còn CanNm tạo theo từng kênh CAN và đi qua LSduR (LSduR_CanNmTransmit() → CanIf) mà không qua PduR (bản cũ gọi CanIf trực tiếp).',
    highlightedIds: ['swc', 'rte', 'bswm', 'comm', 'canif', 'candrv', 'ecum'],
    flowSteps: [
      'SW-C / Dcm yêu cầu truyền thông qua ComM_RequestComMode(FULL_COM).',
      'ComM gọi qua Generic Nm Interface (Nm_NetworkRequest) xuống CanNm_NetworkRequest().',
      'CanNm (Services Layer) chạy máy trạng thái 5 State (Bus-Sleep ↔ RepeatMessage ↔ NormalOp ↔ ReadySleep ↔ PrepareBusSleep).',
      'CanNm gọi LSduR_CanNmTransmit() → CanIf_Transmit() (bypass PduR; các bản trước R24-11 gọi CanIf trực tiếp) → CanDrv (MCAL) đẩy NM PDU 8-byte (NID + CBV + PNC) ra CAN Bus.',
      'Khi toàn cụm hết Timeout + WaitBusSleepTime, CanNm báo Nm → ComM (NO_COM) → BswM/CanSM đưa CanTrcv PHY về chế độ Sleep.',
    ],
  },
  {
    id: 'diagstack-uds',
    label: 'Ánh xạ DiagStack & UDS (ISO 14229-1)',
    badge: 'CanDrv ↔ CanTp ↔ PduR ↔ Dcm',
    description:
      'UDS (ISO 14229-1) chạy trong module Dcm tại Services Layer; riêng phân mảnh khung đa frame ISO-TP (CanTp) nằm ở tầng ECU Abstraction Layer phía dưới PduR.',
    highlightedIds: ['swc-diag', 'rte', 'dcm', 'dem', 'fim', 'pdur', 'comm', 'cansm', 'bswm', 'ecum', 'det', 'dlt', 'cantp', 'canif', 'cantrcv', 'candrv'],
    flowSteps: [
      'CanDrv (MCAL) nhận L-PDU CAN (0x7DF Functional hoặc Physical RxID) → đẩy lên CanIf_RxIndication().',
      'CanIf (ECUAL) nhận diện N-PDU chẩn đoán → gọi CanTp_RxIndication().',
      'CanTp (ECUAL) lắp ráp SF/FF/CF (ISO 15765-2) → chuyển sang PduR qua TP APIs (StartOfReception / CopyRxData / RxIndication).',
      'PduR (Services) định tuyến I-PDU từ CanTp hoặc DoIP/Eth lên Dcm (Services Layer).',
      'Dcm (DSL → DSD → DSP) giải mã UDS SID (0x10..0x87) và gọi sang Dem, NvM, Csm, BswM, EcuM hoặc SW-C qua RTE!',
    ],
  },
  {
    id: 'uds-did-dtc',
    label: 'Trace UDS $19/$14 (DTC) & $22/$2E/$2F (DID/IO)',
    badge: 'Dcm ↔ Dem / NvM / RTE / IoHwAb',
    description:
      'Ví dụ thực tế cách Dcm (Services) phối hợp xuyên tầng khi xử lý Read/Write DID (0x22/0x2E), DTC (0x19/0x14), I/O Control (0x2F) và RoutineControl (0x31).',
    highlightedIds: ['swc', 'swc-diag', 'rte', 'dcm', 'dem', 'fim', 'nvm', 'pdur', 'cantp', 'canif', 'candrv', 'memif', 'fee', 'fls', 'iohwab', 'dio-adc'],
    flowSteps: [
      'UDS 0x19 / 0x14 / 0x85: Dcm (Services) gọi ngang hàng sang Dem (Services) → đọc/xóa Event Memory lưu bền vững qua NvM → MemIf (ECUAL) → Fls (MCAL).',
      'UDS 0x22 / 0x2E / 0x31: Dcm DSP gọi lên RTE tới Application SW-C (ReadData / WriteData / Routine) hoặc trực tiếp xuống NvM_WriteBlock() (nếu mất > P2 thì phát NRC 0x78).',
      'UDS 0x2F (IOCBI): Dcm ép giá trị qua RTE tới Sensor/Actuator SW-C → IoHwAb (ECUAL) → Pwm/Dio/Adc (MCAL) ra chân MCU.',
    ],
  },
  {
    id: 'uds-sec-flash',
    label: 'Trace UDS $29 (PKI Auth) & $34..$38 (Flashing)',
    badge: 'Dcm ↔ Csm/CryIf/Crypto & MemIf/Fls',
    description:
      'Kiến trúc phân tầng của các dịch vụ bảo mật hiện đại (0x27, 0x29 ISO 14229-1:2020, 0x84) và nạp firmware (0x10 02, 0x34..0x38, 0x11).',
    highlightedIds: ['dcm', 'csm', 'nvm', 'ecum', 'bswm', 'pdur', 'cantp', 'canif', 'candrv', 'cryif', 'memif', 'crypto-drv', 'fls', 'mcu'],
    flowSteps: [
      'UDS 0x29 Authentication (2020): Dcm gọi xuống KeyM & Csm (Crypto Services) → CryIf (Crypto HW Abs) → Crypto Driver / HSM (MCAL) để xác minh chứng chỉ PKI & chữ ký Challenge.',
      'UDS 0x10 02 & 0x11 ECUReset: Dcm báo BswM / EcuM (System Services) chuyển mode sang Bootloader hoặc gọi Mcu_PerformReset() (MCAL).',
      'UDS 0x34 / 0x36 / 0x37 / 0x38: Dcm nhận block dữ liệu qua PduR ← CanTp/DoIP rồi ghi xuống bộ nhớ chương trình qua Flash Driver (Fls MCAL / Bootloader).',
    ],
  },
  {
    id: 'e2estack',
    label: 'Ánh xạ E2E Safety Stack (Transformers & Libs)',
    badge: 'RTE + E2EXf ↔ E2ELib / CRCLib',
    description:
      'Vị trí kiến trúc đặc biệt của E2E trong AUTOSAR Classic: E2EXf là System Service Transformer gắn ngay tại ranh giới RTE, còn E2ELib và CRCLib là Libraries không trạng thái (p.26).',
    highlightedIds: ['swc', 'rte', 'e2exf', 'com', 'pdur', 'canif', 'candrv', 'e2elib', 'crclib'],
    flowSteps: [
      'SW-C gửi/nhận tín hiệu an toàn (ASIL) bình thường qua RTE Ports mà không cần tự tính CRC/Counter.',
      'RTE gọi E2EXf (Transformer tại Services/RTE boundary) gắn CRC + Alive Counter + DataID theo Profile P01..P44m.',
      'E2EXf gọi E2ELib & CRCLib (Libraries tầng dùng chung p.26) để tính CRC8/16/32/64 & đánh giá E2E State Machine.',
      'Dữ liệu đã bọc E2E đi tiếp xuống Com → PduR → CanIf → CanDrv ra bus CAN/Ethernet.',
    ],
  },
];

export const ARCH_MODULES: ArchModuleNode[] = [
  // Application Layer
  {
    id: 'swc',
    shortName: 'Application SW-Cs',
    fullName: 'AUTOSAR Software Components (App & Sensor/Actuator)',
    tier: 'application',
    pillar: 'cross',
    stackOwner: 'comstack',
    stackTab: 'overview',
    roleSummary: 'Chứa logic điều khiển phương tiện, hoàn toàn độc lập với vi điều khiển và cấu trúc ECU vật lý.',
    layerRule: 'Trên RTE kiến trúc đổi từ "layered" sang "component style" (Doc ID 53 p.19). Giao tiếp hoàn toàn qua RTE Ports (S/R & C/S).',
    interfaces: 'Chỉ gọi RTE API (Rte_Read/Write/Call); hoặc Libraries không trạng thái như E2ELib/CRCLib (p.26).',
    docPage: 19,
  },
  {
    id: 'swc-diag',
    shortName: 'Diagnostic Monitor SW-Cs',
    fullName: 'Diagnostic Event Monitors & DID/Routine Providers',
    tier: 'application',
    pillar: 'cross',
    stackOwner: 'diagstack',
    stackTab: 'dem',
    roleSummary: 'Các SW-C giám sát phần cứng/thuật toán báo lỗi lên Dem, hoặc cung cấp DID (0x22/0x2E) & Routine (0x31) cho Dcm qua RTE.',
    layerRule: 'Nằm tại Application Layer; giao tiếp Dem/Dcm thông qua RTE Service Ports.',
    interfaces: 'Dem_SetEventStatus(), Dcm_ReadData / WriteData / StartRoutine (qua RTE Port).',
    docPage: 19,
  },

  // RTE Layer
  {
    id: 'rte',
    shortName: 'RTE (Runtime Environment)',
    fullName: 'AUTOSAR Runtime Environment (VFB Concrete Implementation)',
    tier: 'rte',
    pillar: 'cross',
    stackOwner: 'comstack',
    stackTab: 'overview',
    roleSummary: 'Lớp trung gian sinh mã riêng cho từng ECU nối các SW-C với nhau và nối SW-C xuống Services Layer / ECUAL / CDD.',
    layerRule: 'Che giấu hoàn toàn việc giao tiếp diễn ra nội bộ ECU hay qua mạng xe (CAN/Ethernet); điều phối Runnable lên OS Task (p.19).',
    interfaces: 'Biên dịch thành Rte_<SWC>.h; móc nối Com_SendSignal(), Dem/Dcm Ports và chuỗi Transformers (E2EXf, ComXf, SomeIpXf).',
    docPage: 19,
  },
  {
    id: 'e2exf',
    shortName: 'E2EXf / Transformers',
    fullName: 'E2E Transformer (E2EXf) · ComXf · SomeIpXf',
    tier: 'rte',
    pillar: 'cross',
    stackOwner: 'e2estack',
    stackTab: 'overview',
    roleSummary: 'Chuỗi biến đổi dữ liệu gắn ở ranh giới RTE: E2EXf chèn CRC/Counter bảo vệ an toàn chức năng ASIL cho mọi PDU.',
    layerRule: 'Được RTE gọi tự động trước Com (Tx) hoặc sau Com (Rx) mà không làm thay đổi code nghiệp vụ trong SW-C.',
    interfaces: 'E2EXf_<transformer>() gọi thư viện E2ELib → E2E_PxxProtect/Check() và đánh giá State Machine.',
    docPage: 26,
  },

  // SERVICES LAYER (p.18)
  {
    id: 'os-sys',
    shortName: 'OS',
    fullName: 'AUTOSAR Operating System (OSEK-based Real-Time OS)',
    tier: 'services',
    pillar: 'system',
    stackOwner: 'planned-sys',
    roleSummary: 'Lập lịch Task thời gian thực (Preemptive/Non-preemptive), quản lý Interrupt Cat2, Alarm, Counter và Memory Protection (ASIL).',
    layerRule: 'Nằm tại System Services nhưng là trường hợp ngoại lệ có quyền tương tác phần cứng Timer/Interrupt/MPU trực tiếp.',
    interfaces: 'ActivateTask(), WaitEvent(), SetRelAlarm() — dùng bởi RTE & BswScheduler (SchM).',
    docPage: 18,
  },
  {
    id: 'ecum',
    shortName: 'EcuM',
    fullName: 'ECU State Manager',
    tier: 'services',
    pillar: 'system',
    stackOwner: 'planned-sys',
    roleSummary: 'Điều phối trình tự khởi động (Startup I/II), đánh thức (Wakeup Validation), Sleep và Shutdown/Reset (phối hợp UDS 0x11).',
    layerRule: 'System Services Layer — điều khiển chuỗi Init cho Driver MCAL/ECUAL và quản lý nguồn ECU.',
    interfaces: 'EcuM_Init(), EcuM_SelectShutdownTarget() (gọi bởi Dcm khi nhận 0x11 ECUReset).',
    docPage: 18,
  },
  {
    id: 'bswm',
    shortName: 'BswM',
    fullName: 'BSW Mode Manager',
    tier: 'services',
    pillar: 'system',
    stackOwner: 'planned-sys',
    roleSummary: 'Bộ máy luật Mode Arbitration: điều phối bật/tắt I-PDU Group của Com, chuyển Session Dcm (0x10) và CommunicationControl (0x28).',
    layerRule: 'System Services Layer — tập trung toàn bộ quy tắc chuyển mode động của BSW.',
    interfaces: 'BswM_Dcm_RequestCommunicationMode(), BswM_ComM_CurrentMode(), điều khiển Com_IpduGroupControl().',
    docPage: 18,
  },
  {
    id: 'wdgm',
    shortName: 'WdgM & StbM',
    fullName: 'Watchdog Manager & Synchronized Time-Base Manager',
    tier: 'services',
    pillar: 'system',
    stackOwner: 'planned-sys',
    roleSummary: 'Giám sát Alive/Deadline/Logical program flow của SW-C/BSW và đồng bộ thời gian toàn xe (hữu ích cho SecOC/Auth 0x29 Cert time).',
    layerRule: 'System Services — WdgM kích Watchdog qua WdgIf (ECUAL) → Wdg (MCAL).',
    interfaces: 'WdgM_CheckpointReached(), StbM_GetCurrentTime().',
    docPage: 18,
  },
  {
    id: 'det',
    shortName: 'Det & Dlt',
    fullName: 'Default Error Tracer & Diagnostic Log and Trace',
    tier: 'services',
    pillar: 'system',
    stackOwner: 'diagstack',
    stackTab: 'errors',
    roleSummary: 'Det bắt lỗi phát triển (Dev/Runtime Error trong debug); Dlt xuất log & trace qua PduR xuống bus/Ethernet.',
    layerRule: 'Thuộc System Services (chẩn đoán cấp hệ thống & debug), độc lập phần cứng vi điều khiển.',
    interfaces: 'Det_ReportError(ModuleId, InstanceId, ApiId, ErrorId); Dlt_SendLogMessage().',
    docPage: 18,
  },
  {
    id: 'nvm',
    shortName: 'NvM',
    fullName: 'NVRAM Manager',
    tier: 'services',
    pillar: 'memory',
    stackOwner: 'planned-mem',
    roleSummary: 'Quản lý đọc/ghi đồng bộ & bất đồng bộ vào Flash/EEPROM; lưu VIN/Calib (UDS 0x2E), DTC/FreezeFrame của Dem và SecOC/Keys.',
    layerRule: 'Memory Services Layer (Manager, p.25) — trừu tượng hóa vị trí vật lý nhờ MemIf ở dưới.',
    interfaces: 'NvM_ReadBlock(), NvM_WriteBlock(), cung cấp JobEndNotification cho Dem & Dcm (tránh block → Dcm trả NRC 0x78).',
    docPage: 25,
  },
  {
    id: 'csm',
    shortName: 'Csm & KeyM',
    fullName: 'Crypto Service Manager & Key Manager',
    tier: 'services',
    pillar: 'crypto',
    stackOwner: 'planned-crypto',
    roleSummary: 'Quản lý hàng đợi tác vụ mã hóa (AES/CMAC/SHA/ECDSA) và xác minh chứng chỉ X.509 (KeyM) cho UDS 0x29 Authentication, 0x27, 0x84 & SecOC.',
    layerRule: 'Crypto Services Layer — điều phối đa client (SecOC, Dcm 0x29, SW-C) xuống CryIf.',
    interfaces: 'Csm_SignatureVerify(), Csm_MacGenerate(), KeyM_VerifyCertificate() → phát sinh NRC 0x50..0x58 nếu Cert hỏng.',
    docPage: 20,
  },
  {
    id: 'com',
    shortName: 'Com',
    fullName: 'AUTOSAR Communication',
    tier: 'services',
    pillar: 'comm',
    stackOwner: 'comstack',
    stackTab: 'modules',
    comModuleId: 'com',
    roleSummary: 'Đóng gói/giải gói Signal ↔ I-PDU (Little/Big Endian), lọc tín hiệu (TMS), deadline monitoring và Update-Bit.',
    layerRule: 'Communication Services Layer — kết nối trực tiếp RTE (trên) và PduR (dưới).',
    interfaces: 'Com_SendSignal() ↔ PduR_ComTransmit(); Com_RxIndication() ← PduR.',
    docPage: 18,
  },
  {
    id: 'pdur',
    shortName: 'PduR',
    fullName: 'PDU Router',
    tier: 'services',
    pillar: 'comm',
    stackOwner: 'comstack',
    stackTab: 'modules',
    comModuleId: 'pdur',
    roleSummary: 'Trạm định tuyến I-PDU không đổi payload theo Routing Path: nối Com, Dcm, SecOC, IpduM với CanIf, CanTp, DoIP, LinIf.',
    layerRule: 'Communication Services Layer — hỗ trợ cả Communication Interface (IF) và Transport Protocol (TP) + Gateway 1:N.',
    interfaces: 'PduR_ComTransmit(), PduR_DcmTransmit(), PduR_CanTpStartOfReception / CopyRxData / RxIndication().',
    docPage: 18,
  },
  {
    id: 'dcm',
    shortName: 'Dcm (UDS 14229-1)',
    fullName: 'Diagnostic Communication Manager',
    tier: 'services',
    pillar: 'comm',
    stackOwner: 'diagstack',
    stackTab: 'uds',
    roleSummary: 'Engine chẩn đoán UDS ISO 14229-1 (27 SIDs) & OBD: quản lý Session/Security/Timing (DSL), Dispatch (DSD) và thực thi dịch vụ (DSP).',
    layerRule: '1 instance duy nhất ở Services Layer (độc lập bus CAN/Eth/LIN nhờ nhận PDU qua PduR).',
    interfaces: 'Dcm_StartOfReception/CopyRxData/TpRxIndication(); gọi sang Dem, NvM, Csm, BswM, EcuM và RTE.',
    docPage: 18,
  },
  {
    id: 'dem',
    shortName: 'Dem & FiM',
    fullName: 'Diagnostic Event Manager & Function Inhibition Manager',
    tier: 'services',
    pillar: 'comm',
    stackOwner: 'diagstack',
    stackTab: 'dem',
    roleSummary: 'Dem lưu DTC Status Byte (8-bit), Debounce, Freeze Frame, Extended Data qua NvM; FiM vô hiệu hóa tính năng SW-C (FID) khi có lỗi.',
    layerRule: 'Diagnostic Services trong Services Layer — phục vụ cả SW-C (báo lỗi) và Dcm (đọc 0x19 / xóa 0x14 / khóa 0x85).',
    interfaces: 'Dem_SetEventStatus(), Dem_GetDTCByOccurrenceTime(), Dem_ClearDTC(), FiM_GetFunctionPermission().',
    docPage: 18,
  },
  {
    id: 'ipdum',
    shortName: 'IpduM & SecOC',
    fullName: 'I-PDU Multiplexer & Secure Onboard Communication',
    tier: 'services',
    pillar: 'comm',
    stackOwner: 'comstack',
    stackTab: 'modules',
    roleSummary: 'IpduM ghép nhiều PDU vào 1 khung CAN qua Selector Bit; SecOC gắn/kiểm tra Freshness Value + MAC bằng Csm để chống giả mạo khung bus.',
    layerRule: 'Communication Services Layer — cắm ngay cạnh PduR theo kiểu PduR upper/lower module.',
    interfaces: 'SecOC_IfTransmit() → Csm_MacGenerate() → PduR_SecOCTransmit().',
    docPage: 18,
  },
  {
    id: 'comm',
    shortName: 'ComM · Nm · CanNm · CanSM',
    fullName: 'Communication, Generic NM Interface, CAN NM & CAN State Manager',
    tier: 'services',
    pillar: 'comm',
    stackOwner: 'comstack',
    stackTab: 'cannm',
    roleSummary: 'ComM quản lý yêu cầu Full/Silent/NoComm; Generic Nm phân phối xuống CanNm đồng bộ 5 trạng thái thức/ngủ toàn mạng (hỗ trợ Partial Networking PNC); CanSM xử lý Bus-Off recovery.',
    layerRule: 'Thuộc Communication Services Layer trong ComStack (Doc ID 53 R24-11/R25-11 p.41 & p.177): CanNm đi qua LSduR (LSduR_CanNmTransmit()) xuống CanIf mà không qua PduR.',
    interfaces: 'ComM → Nm → CanNm_NetworkRequest/Release/PassiveStartUp() → LSduR_CanNmTransmit() → CanIf; Nm_StateChangeNotification().',
    docPage: 41,
  },
  {
    id: 'io-srv',
    shortName: 'V2X / DoIP / Off-Board',
    fullName: 'Off-Board Communication & Ethernet Diag (DoIP · SoAd)',
    tier: 'services',
    pillar: 'io',
    stackOwner: 'planned-eth',
    roleSummary: 'DoIP (ISO 13400) truyền bản tin UDS tốc độ cao qua Ethernet tới PduR → Dcm; V2X/ChrgM kết nối truyền thông ngoài xe.',
    layerRule: 'Services Layer (Off-board / SoAd) dùng song song với kênh CAN truyền thống qua cùng một Dcm.',
    interfaces: 'DoIP_TpTransmit() ↔ PduR ↔ Dcm; DoIP ↔ SoAd ↔ TcpIp (ECUAL).',
    docPage: 20,
  },

  // ECU ABSTRACTION LAYER (p.16)
  {
    id: 'wdgif',
    shortName: 'WdgIf',
    fullName: 'Watchdog Interface',
    tier: 'ecual',
    pillar: 'system',
    stackOwner: 'planned-sys',
    roleSummary: 'Trừu tượng hóa truy cập tới Watchdog nội (MCAL Wdg) hoặc Watchdog ngoại trên SBC (qua SPI).',
    layerRule: 'ECU Abstraction Layer (Interface, p.23) — che giấu loại phần cứng Watchdog khỏi WdgM.',
    interfaces: 'WdgIf_SetTriggerCondition() → Wdg_SetTriggerCondition().',
    docPage: 23,
  },
  {
    id: 'memif',
    shortName: 'MemIf · Fee · Ea',
    fullName: 'Memory Abstraction Interface, Flash & EEPROM Abstraction',
    tier: 'ecual',
    pillar: 'memory',
    stackOwner: 'planned-mem',
    roleSummary: 'MemIf chọn giữa Fee (giả lập EEPROM trên Data Flash) và Ea (EEPROM ngoại qua SPI), cung cấp API đồng nhất cho NvM.',
    layerRule: 'ECU Abstraction Layer — µC independent, phụ thuộc bố trí bộ nhớ ngoài/trong của bo mạch ECU (p.16).',
    interfaces: 'MemIf_Read/Write() → Fee_Read/Write() → Fls (MCAL).',
    docPage: 16,
  },
  {
    id: 'cryif',
    shortName: 'CryIf',
    fullName: 'Crypto Interface',
    tier: 'ecual',
    pillar: 'crypto',
    stackOwner: 'planned-crypto',
    roleSummary: 'Định tuyến yêu cầu mật mã từ Csm tới đúng Crypto Driver (Hardware HSM trên chip hay Software Crypto Library).',
    layerRule: 'ECU Abstraction Layer — chuẩn hóa truy cập phần cứng bảo mật trên ECU.',
    interfaces: 'CryIf_ProcessJob() → Crypto_ProcessJob().',
    docPage: 14,
  },
  {
    id: 'cantp',
    shortName: 'CanTp (ISO-TP 15765-2)',
    fullName: 'CAN Transport Protocol',
    tier: 'ecual',
    pillar: 'comm',
    stackOwner: 'diagstack',
    stackTab: 'isotp',
    roleSummary: 'Phân mảnh & lắp ghép khung UDS > 8B (Classic) hoặc > 64B (CAN FD) với SF, FF, CF, FC và bộ timer N_As/Bs/Cr.',
    layerRule: 'Nằm tại tầng Communication HW Abstraction / TP (ECUAL), nối giữa PduR (Services) và CanIf (ECUAL).',
    interfaces: 'CanTp_Transmit() → CanIf_Transmit(); CanTp_RxIndication() ← CanIf; đẩy lên PduR_CanTpCopyRxData().',
    docPage: 16,
  },
  {
    id: 'canif',
    shortName: 'CanIf & CanTrcv',
    fullName: 'CAN Interface & CAN Transceiver Driver',
    tier: 'ecual',
    pillar: 'comm',
    stackOwner: 'comstack',
    stackTab: 'modules',
    comModuleId: 'canif',
    roleSummary: 'CanIf gom các CanDrv nội/ngoại sau 1 API thống nhất + lọc Software Filter + Tx Buffer; CanTrcv điều khiển chip PHY (TJA1043/SBC).',
    layerRule: 'ECU Abstraction Layer (p.16, 22, 23): CanIf là Interface, CanTrcv là External Driver điều khiển qua DIO/SPI.',
    interfaces: 'CanIf_Transmit() → Can_Write(); CanIf_RxIndication() → Com/PduR hoặc CanTp/CanNm.',
    docPage: 23,
  },
  {
    id: 'iohwab',
    shortName: 'IoHwAb',
    fullName: 'I/O Hardware Abstraction',
    tier: 'ecual',
    pillar: 'io',
    stackOwner: 'platform',
    roleSummary: 'Quy đổi chân điện/điện trở thô (ADC count, PWM duty, Dio pin) thành tín hiệu vật lý (mV, °C, State) cho SW-C hoặc UDS 0x2F IOCBI.',
    layerRule: 'ECU Abstraction Layer — che giấu sơ đồ mạch (pin mapping, mạch chia áp, pull-up) khỏi Application SW-C (p.16).',
    interfaces: 'IoHwAb_Get_<Signal>() / Set_<Actuator>() → gọi Dio, Adc, Pwm, Spi trong MCAL.',
    docPage: 16,
  },

  // MCAL (p.15)
  {
    id: 'mcu',
    shortName: 'Mcu · Gpt · Wdg',
    fullName: 'Microcontroller, General Purpose Timer & Internal Watchdog Drivers',
    tier: 'mcal',
    pillar: 'system',
    stackOwner: 'planned-sys',
    roleSummary: 'Cấu hình PLL/Clock, Power Modes, Reset (Mcu_PerformReset cho UDS 0x11), Timer phần cứng và Watchdog nội vi điều khiển.',
    layerRule: 'MCAL (p.15) — tầng phần mềm thấp nhất truy cập trực tiếp thanh ghi nội MCU.',
    interfaces: 'Mcu_InitClock(), Mcu_PerformReset(), Gpt_StartTimer().',
    docPage: 15,
  },
  {
    id: 'fls',
    shortName: 'Fls & Eep',
    fullName: 'Internal Flash Driver & EEPROM Driver',
    tier: 'mcal',
    pillar: 'memory',
    stackOwner: 'planned-mem',
    roleSummary: 'Xóa/Ghi/Đọc sector Flash nội (DFlash cho NvM/Fee/Dem và PFlash cho Bootloader Flashing UDS 0x34..0x37).',
    layerRule: 'MCAL — phụ thuộc kiến trúc bộ nhớ Flash của dòng MCU cụ thể (Infineon Aurix, NXP S32K, Renesas RH850...).',
    interfaces: 'Fls_Erase(), Fls_Write(), Fls_Read() — được gọi bởi Fee hoặc Flash Bootloader.',
    docPage: 15,
  },
  {
    id: 'crypto-drv',
    shortName: 'Crypto Driver (HSM)',
    fullName: 'Internal Crypto Driver / Hardware Security Module Bridge',
    tier: 'mcal',
    pillar: 'crypto',
    stackOwner: 'planned-crypto',
    roleSummary: 'Giao tiếp trực tiếp với bộ tăng tốc mật mã / lõi HSM trên silicon vi điều khiển.',
    layerRule: 'MCAL — phụ thuộc phần cứng bảo mật nội chip.',
    interfaces: 'Crypto_ProcessJob(), Crypto_KeyElementSet().',
    docPage: 15,
  },
  {
    id: 'candrv',
    shortName: 'CanDrv (Can · Lin · Eth)',
    fullName: 'Microcontroller Communication Drivers',
    tier: 'mcal',
    pillar: 'comm',
    stackOwner: 'comstack',
    stackTab: 'modules',
    comModuleId: 'can',
    roleSummary: 'Quản lý trực tiếp thanh ghi CAN Controller (MCAN/FlexCAN) qua Mailboxes (HTH/HRH) và ngắt Tx/Rx/BusOff.',
    layerRule: 'MCAL (p.15, 21) — chuẩn hóa thanh ghi controller thành upper API độc lập µC cho CanIf.',
    interfaces: 'Can_Write(), Can_MainFunction_Read/Write/BusOff(), gọi lên CanIf_RxIndication() & CanIf_TxConfirmation().',
    docPage: 15,
  },
  {
    id: 'dio-adc',
    shortName: 'Port · Dio · Adc · Pwm',
    fullName: 'I/O Drivers (MCAL)',
    tier: 'mcal',
    pillar: 'io',
    stackOwner: 'platform',
    roleSummary: 'Khởi tạo chức năng chân (Port), đọc/ghi mức logic (Dio), lấy mẫu tương tự (Adc) và xuất xung (Pwm).',
    layerRule: 'MCAL (p.15) — lớp truy cập thanh ghi I/O nội chip phục vụ IoHwAb phía trên.',
    interfaces: 'Dio_ReadChannel(), Adc_ReadGroup(), Pwm_SetDutyCycle().',
    docPage: 15,
  },

  // CDD (p.17)
  {
    id: 'cdd',
    shortName: 'Complex Drivers (CDD)',
    fullName: 'Complex Device Drivers (HW ↔ RTE Bypass)',
    tier: 'cdd',
    pillar: 'cross',
    stackOwner: 'platform',
    roleSummary: 'Cho phép tích hợp phần cứng ngoài đặc tả AUTOSAR (VD: driver điều khiển phun xăng/inverter tốc độ µs, bộ giải mã đặc biệt) bằng cách đi xuyên từ phần cứng lên thẳng RTE.',
    layerRule: 'Không bị ràng buộc qua Services/ECUAL/MCAL (Doc ID 53 p.17); có thể phụ thuộc cả Application, µC và phần cứng ECU.',
    interfaces: 'Cấp Ports lên RTE hoặc kết nối thẳng ISR/thanh ghi phần cứng, thậm chí gọi xuống CanIf/PduR như CDD Bus.',
    docPage: 17,
  },

  // Libraries (p.26)
  {
    id: 'e2elib',
    shortName: 'E2ELib (Profiles P01..P44m)',
    fullName: 'End-to-End Protection Library',
    tier: 'libraries',
    pillar: 'cross',
    stackOwner: 'e2estack',
    stackTab: 'profiles',
    roleSummary: 'Thư viện hàm Protect/Check & E2E State Machine chuẩn AUTOSAR Safety — chạy đồng bộ trong ngữ cảnh người gọi.',
    layerRule: 'AUTOSAR Library (p.26): Re-entrant, KHÔNG có trạng thái nội bộ, KHÔNG cần hàm Init riêng, KHÔNG được gọi xuống BSW.',
    interfaces: 'E2E_P01Protect(), E2E_P05Check(), E2E_SMCheck() — gọi bởi E2EXf, Com Callout hoặc SW-C.',
    docPage: 26,
  },
  {
    id: 'crclib',
    shortName: 'CRCLib & Bfx/Mfx',
    fullName: 'CRC Calculation Library (8/16/32/64-bit) & Bit/Math Libs',
    tier: 'libraries',
    pillar: 'cross',
    stackOwner: 'e2estack',
    stackTab: 'crclab',
    roleSummary: 'Tính toán CRC8 SAE J1850 / H2F, CRC16 CCITT, CRC32/P4, CRC64 ECMA bằng bảng tra hoặc công thức chuẩn cho E2ELib, SecOC, NvM và Bootloader UDS.',
    layerRule: 'AUTOSAR Library (p.26): Bất kỳ lớp nào (SW-C, RTE, E2EXf, Services, ECUAL, MCAL) đều gọi được.',
    interfaces: 'Crc_CalculateCRC8(), Crc_CalculateCRC8H2F(), Crc_CalculateCRC32P4().',
    docPage: 26,
  },
];
