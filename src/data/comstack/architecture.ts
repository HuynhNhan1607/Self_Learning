import type { LayerModuleInfo } from './types';

export const LAYERED_MODULES: LayerModuleInfo[] = [
  // Application Layer
  {
    id: 'swc',
    name: 'Application Software Components (SW-C)',
    shortName: 'App SW-C',
    layer: 'application',
    group: 'Application Layer',
    specDocId: 'layered-arch',
    summary:
      'Chứa logic ứng dụng xe (Powertrain, ADAS, Body, Chassis). Không nhìn thấy bus CAN/LIN/Ethernet hay cấu trúc byte của frame; chỉ giao tiếp qua Port & Sender-Receiver / Client-Server Interface của RTE.',
    keyResponsibilities: [
      'Gửi/nhận Signal hoặc SignalGroup thông qua Rte_Write_<port>_<signal>() / Rte_Read_<port>_<signal>().',
      'Độc lập hoàn toàn với MCU, phần cứng ECU và loại bus vật lý (CAN 2.0, CAN FD, CAN XL, LIN, FlexRay, Ethernet).',
      'Khi dùng E2E Protection (E2E Transformer / E2E Library), E2E bảo vệ dữ liệu ở tầng SW-C / Transformer trước khi đi xuống Com.',
    ],
    upperModules: ['Vehicle Feature Logic'],
    lowerModules: ['RTE'],
    pduDomain: 'Application Signals / Data Elements (Physical or Internal values)',
    singletonOrPerChannel: 'Nhiều SW-C trên một ECU / Multi-core partitions',
  },
  // RTE
  {
    id: 'rte',
    name: 'AUTOSAR Runtime Environment (RTE)',
    shortName: 'RTE',
    layer: 'rte',
    group: 'Runtime Environment',
    specDocId: 'layered-arch',
    summary:
      'Lớp trung gian sinh tự động (generated per ECU) kết nối SW-C với SW-C (intra-ECU) và SW-C với BSW Communication Services (inter-ECU qua Com_SendSignal / Com_ReceiveSignal / Com_SendSignalGroup).',
    keyResponsibilities: [
      'Cung cấp Virtual Function Bus (VFB) abstraction cho SW-C.',
      'Chuyển đổi lời gọi Rte_Write thành Com_SendSignal hoặc Com_SendSignalGroup (kèm shadow buffer / SignalGroupArray).',
      'Chuyển tiếp ComRxCallback / ComRxTOut thành Rte event đánh thức Runnable của SW-C nhận.',
      'Quản lý truy cập cross-core qua IOC (Inter-OS-Application Communication) khi SW-C và BSW nằm ở các OS-Application/Core khác nhau.',
    ],
    upperModules: ['App SW-C', 'Sensor/Actuator SW-C'],
    lowerModules: ['COM', 'Dcm', 'BswM', 'EcuM', 'OS / IOC'],
    pduDomain: 'Signal / SignalGroup / Client-Server Invocation',
    singletonOrPerChannel: 'Sinh riêng cho từng ECU',
  },
  // Services Layer - Communication Services
  {
    id: 'com',
    name: 'AUTOSAR Communication (Com)',
    shortName: 'COM',
    layer: 'services',
    group: 'Communication Services',
    coreId: 'com',
    specDocId: 'com',
    summary:
      'Đóng gói/giải nén Signal & SignalGroup vào I-PDU, chuyển đổi Endianness (Intel/Motorola), Sign Extension, Update-Bits, Transmission Mode Selection (TMS), Deadline Monitoring và Signal Gateway.',
    keyResponsibilities: [
      'Cung cấp giao diện hướng Signal cho RTE (Com_SendSignal, Com_ReceiveSignal, Com_SendSignalGroup).',
      'Bit-packing / unpacking, chuyển đổi Little-Endian (Intel) và Big-Endian (Motorola), Sign Extension.',
      'Đánh giá ComFilter (TMC) để chọn ComTxModeTrue hoặc ComTxModeFalse (TMS): DIRECT, PERIODIC, MIXED, NONE.',
      'Quản lý I-PDU Group (mặc định stopped sau Com_Init theo [SWS_Com_00444]), Update-bits, Minimum Delay Time (MDT) và Reception Deadline Monitoring.',
      'Signal Gateway qua Com_MainFunctionRouteSignals() giữa các I-PDU khác layout.',
    ],
    upperModules: ['RTE', 'ComM / BswM (via IpduGroup)'],
    lowerModules: ['PduR'],
    pduDomain: 'Signal / SignalGroup ↔ I-PDU',
    singletonOrPerChannel: '1 instance cho mỗi ECU (hỗ trợ multi-partition master-satellite theo Doc ID 53 p.75)',
  },
  {
    id: 'pdur',
    name: 'PDU Router (PduR)',
    shortName: 'PduR',
    layer: 'services',
    group: 'Communication Services',
    coreId: 'pdur',
    specDocId: 'pdur',
    summary:
      'Bộ định tuyến I-PDU trung tâm hoàn toàn độc lập với loại bus (bus-agnostic). Chỉ dựa trên PduIdType tĩnh trong bảng routing (PduRRoutingPaths) để định tuyến giữa Upper Layers, Lower IF/TP và PDU Gateway.',
    keyResponsibilities: [
      'Định tuyến Communication Interface (IF) I-PDU 1:1 hoặc 1:n (multicast) giữa Com/IpduM/SecOC/LdCom với CanIf/LinIf/FrIf/SoAd.',
      'Định tuyến Transport Protocol (TP) I-PDU (StartOfReception, CopyRxData, CopyTxData, RxIndication, TxConfirmation) cho Dcm/Com với CanTp/FrTp/DoIP.',
      'Thực hiện PDU-based Gateway (IF Direct, IF FIFO/TriggerTransmit buffer, TP on-the-fly hoặc buffered gateway).',
      'Quản lý bật/tắt nhóm đường dẫn động qua PduR_EnableRouting / PduR_DisableRouting.',
    ],
    upperModules: ['COM', 'Dcm', 'IpduM', 'SecOC', 'LdCom', 'Upper CDD'],
    lowerModules: ['CanIf', 'CanTp', 'LinIf', 'FrIf', 'SoAd', 'J1939Tp', 'Lower CDD'],
    pduDomain: 'I-PDU (Upper ↔ Lower / Gateway)',
    singletonOrPerChannel: '1 instance / ECU (phân phối đa partition cho inter-core routing theo [SWS_PduR_00836])',
  },
  {
    id: 'ipdum',
    name: 'I-PDU Multiplexer (IpduM)',
    shortName: 'IpduM',
    layer: 'services',
    group: 'Communication Services',
    specDocId: 'layered-arch',
    summary:
      'Hỗ trợ 2 cơ chế: (1) Multiplexed I-PDU (dùng chung 1 CAN ID nhưng thay đổi payload động theo Selector Field) và (2) Container I-PDU (gom nhiều I-PDU nhỏ thành 1 I-PDU lớn cho CAN FD / CAN XL / Ethernet).',
    keyResponsibilities: [
      'Ghép Static Part + Dynamic Part theo giá trị Selector trong Multiplexed I-PDU.',
      'Container PDU Packing/Unpacking: gom nhiều Contained I-PDU vào một khung lớn (tối ưu băng thông CAN FD 64B / CAN XL).',
    ],
    upperModules: ['PduR (cho Com)'],
    lowerModules: ['PduR (xuống CanIf / FrIf / SoAd)'],
    pduDomain: 'Multiplexed I-PDU & Container I-PDU',
    singletonOrPerChannel: '1 instance / ECU',
  },
  {
    id: 'secoc',
    name: 'Secure Onboard Communication (SecOC)',
    shortName: 'SecOC',
    layer: 'services',
    group: 'Communication Services',
    specDocId: 'layered-arch',
    summary:
      'Xác thực tính toàn vẹn và chống phát lại (replay attack) ở tầng PDU bằng MAC/Authenticator và Freshness Value (FV) phối hợp với Csm / FvM trước khi đưa xuống bus.',
    keyResponsibilities: [
      'Gắn Truncated MAC + Truncated Freshness Value vào Authentic I-PDU để tạo Secured I-PDU.',
      'Xác minh MAC khi nhận (Rx) và chỉ chuyển Authentic I-PDU lên Com qua PduR nếu kiểm tra hợp lệ.',
    ],
    upperModules: ['PduR (Authentic I-PDU)'],
    lowerModules: ['PduR (Secured I-PDU)', 'Csm'],
    pduDomain: 'Authentic I-PDU ↔ Secured I-PDU',
    singletonOrPerChannel: '1 instance / ECU',
  },
  {
    id: 'cantp',
    name: 'CAN Transport Protocol (CanTp)',
    shortName: 'CanTp',
    layer: 'ecual',
    group: 'Transport Protocol (CAN)',
    specDocId: 'layered-arch',
    summary:
      'Phân mảnh và lắp ráp các N-SDU dài hơn payload tối đa của 1 khung CAN/CAN FD (theo chuẩn ISO 15765-2: SF, FF, CF, FC) để phục vụ chẩn đoán Dcm (UDS) hoặc Large COM I-PDU.',
    keyResponsibilities: [
      'Segmentation (Tx) & Reassembly (Rx) thành các N-PDU (Single Frame, First Frame, Consecutive Frame, Flow Control).',
      'Quản lý Flow Control (BS, STmin) và các timer N_As, N_Ar, N_Bs, N_Br, N_Cs, N_Cr.',
      'Với mạng xe tải nặng có thể chạy song song hoặc thay thế bởi J1939Tp (Doc ID 53 p.54).',
    ],
    upperModules: ['PduR (đến Dcm / COM)'],
    lowerModules: ['CanIf'],
    pduDomain: 'N-SDU (≤ 4095B / extended) ↔ N-PDU (≤ 8B / 64B CAN FD)',
    singletonOrPerChannel: '1 module quản lý các CanTpChannel',
  },
  {
    id: 'cansm',
    name: 'CAN State Manager (CanSM)',
    shortName: 'CanSM',
    layer: 'services',
    group: 'Mode & Network Management',
    specDocId: 'layered-arch',
    summary:
      'Điều phối start-up, shutdown và khôi phục Bus-Off cho từng mạng CAN. Nhận yêu cầu mode từ ComM và ra lệnh xuống CanIf_SetControllerMode / CanIf_SetPduMode / BswM.',
    keyResponsibilities: [
      'Xử lý yêu cầu COMM_FULL_COMMUNICATION / COMM_SILENT_COMMUNICATION / COMM_NO_COMMUNICATION từ ComM.',
      'Thực thi chu trình Bus-Off Recovery (L1 nhanh / L2 chậm với Borrowed/Slow timers) khi nhận CanIf_ControllerBusOff.',
      'Báo trạng thái mạng về ComM (ComM_BusSM_ModeIndication) và BswM (BswM_CanSM_CurrentState).',
    ],
    upperModules: ['ComM', 'BswM'],
    lowerModules: ['CanIf'],
    pduDomain: 'Control Plane (ControllerMode, TrcvMode, PduMode)',
    singletonOrPerChannel: '1 module quản lý các CanSMManagerNetwork',
  },
  {
    id: 'comm',
    name: 'Communication Manager (ComM)',
    shortName: 'ComM',
    layer: 'services',
    group: 'Mode & Network Management',
    specDocId: 'layered-arch',
    summary:
      'Trung tâm điều phối trạng thái truyền thông của ECU theo từng kênh (NoCom, SilentCom, FullCom) dựa trên yêu cầu của SW-C (User), Dcm và Network Management.',
    keyResponsibilities: [
      'Tổng hợp request từ nhiều ComMUsers (SW-C) và Dcm (ComM_DCM_ActiveDiagnostic) trên mỗi kênh.',
      'Kích hoạt CanSM / LinSM / FrSM / EthSM và phối hợp CanNm để giữ bus tỉnh hoặc cho phép ngủ.',
    ],
    upperModules: ['SW-C (Users)', 'Dcm', 'EcuM / BswM'],
    lowerModules: ['CanSM', 'Nm', 'BswM'],
    pduDomain: 'Control Plane (Communication Modes)',
    singletonOrPerChannel: '1 instance / ECU quản lý nhiều ComMChannel',
  },
  {
    id: 'cannm',
    name: 'CAN Network Management (CanNm) & Nm',
    shortName: 'CanNm / Nm',
    layer: 'services',
    group: 'Mode & Network Management',
    specDocId: 'layered-arch',
    summary:
      'Đồng bộ chuyển trạng thái Bus-Sleep ↔ Network Mode (Repeat Message, Normal Operation, Ready Sleep, Prepare Bus-Sleep) giữa các ECU trên cùng mạng CAN bằng NM-PDU định kỳ; Nm điều phối đồng bộ nhiều mạng khi làm Gateway.',
    keyResponsibilities: [
      'Gửi và nhận NM-PDU qua LSduR (R24-11/R25-11: LSduR_CanNmTransmit() → CanIf; bản cũ nối trực tiếp CanIf) để giữ cụm ECU tỉnh đồng bộ.',
      'Hỗ trợ Partial Networking (PN) / Coordinated Shutdown (khi qua Generic Nm Coordinator - Doc ID 53 p.51).',
    ],
    upperModules: ['Nm (Generic NM Interface)', 'ComM'],
    lowerModules: ['LSduR → CanIf (R24-11+)'],
    pduDomain: 'NM-PDU (User Data + CBV + Source Node ID)',
    singletonOrPerChannel: 'CanNm theo từng mạng CAN; Nm 1 instance / ECU',
  },
  {
    id: 'dcm',
    name: 'Diagnostic Communication Manager (Dcm)',
    shortName: 'Dcm',
    layer: 'services',
    group: 'Diagnostic Services',
    specDocId: 'layered-arch',
    summary:
      'Xử lý các dịch vụ chẩn đoán UDS (ISO 14229) và OBD trên xe. Nhận yêu cầu TP từ PduR (qua CanTp/DoIP), kiểm tra session/security access và phản hồi qua PduR.',
    keyResponsibilities: [
      'Quản lý Diagnostic Session (Default, Programming, Extended) và Security Access.',
      'Phục vụ ReadDataByIdentifier (0x22), WriteDataByIdentifier (0x2E), RoutineControl (0x31), ReadDTCInformation (0x19), ECU Reset (0x11).',
    ],
    upperModules: ['SW-C', 'Dem', 'ComM'],
    lowerModules: ['PduR (TP APIs)'],
    pduDomain: 'UDS Request / Response I-PDU',
    singletonOrPerChannel: '1 instance / ECU',
  },
  // ECU Abstraction Layer
  {
    id: 'canif',
    name: 'CAN Interface (CanIf)',
    shortName: 'CanIf',
    layer: 'ecual',
    group: 'Communication Hardware Abstraction',
    coreId: 'canif',
    specDocId: 'canif',
    summary:
      'Lớp trừu tượng phần cứng CAN. Che giấu sự khác biệt giữa các CAN Controller (nội/ngoại), quản lý ánh xạ Tx/Rx L-PDU ↔ HOH (HTH/HRH), Tx Buffering, lọc phần mềm BasicCAN, DLC check, Dynamic Tx ID, Controller/PDU Modes và điều khiển CanTrcv.',
    keyResponsibilities: [
      'Ánh xạ PduIdType từ Upper Layer (PduR, CanTp, LSduR/CanNm, J1939Tp, Xcp, CDD) sang Can_HwHandleType (Hth) & Can_IdType.',
      'Chứa CanIfTxBuffer: khi Can_Write() trả CAN_BUSY, CanIf xếp hàng L-PDU theo thứ tự ưu tiên CAN ID và gửi lại trong CanIf_TxConfirmation().',
      'Thực hiện Software Receive Filtering cho các HRH cấu hình dạng BasicCAN và kiểm tra Data Length Check.',
      'Quản lý CanIf_PduModeType (OFFLINE, TX_OFFLINE, TX_OFFLINE_ACTIVE, ONLINE) và chuyển tiếp mode/BusOff lên CanSM.',
      'Hỗ trợ đồng thời nhiều CAN Driver (Multiple CanDrv), CAN FD, CAN XL, Partial Networking và Hardware Timestamping.',
    ],
    upperModules: ['PduR', 'CanTp', 'LSduR (CanNm)', 'J1939Tp', 'Xcp', 'CanSM', 'Upper CDD'],
    lowerModules: ['Can Driver (MCAL)', 'CanTrcv Driver'],
    pduDomain: 'L-PDU (Can_PduType / Can_HwType / CanXL_PduType)',
    singletonOrPerChannel: '1 instance / ECU hỗ trợ nhiều Controller & nhiều CanDrv',
  },
  {
    id: 'cantrcv',
    name: 'CAN Transceiver Driver (CanTrcv)',
    shortName: 'CanTrcv',
    layer: 'ecual',
    group: 'Communication Hardware Abstraction',
    specDocId: 'layered-arch',
    summary:
      'Điều khiển chip Transceiver vật lý bên ngoài MCU (Normal, Standby, Sleep) qua DIO hoặc SPI (cho transceiver hỗ trợ Selective Wake-up / Partial Networking).',
    keyResponsibilities: [
      'Chuyển chế độ vật lý của CAN Transceiver (CANTRCV_TRCVMODE_NORMAL / STANDBY / SLEEP).',
      'Phát hiện wake-up qua bus CAN (Wake-up Flag / WUF) cho EcuM và hỗ trợ Selective Wake-up Frame (PN).',
    ],
    upperModules: ['CanIf'],
    lowerModules: ['DIO Driver / SPI Driver (MCAL)'],
    pduDomain: 'Physical Transceiver Control & Wake-up Flags',
    singletonOrPerChannel: '1 driver cho mỗi họ chip Transceiver',
  },
  // MCAL
  {
    id: 'can',
    name: 'CAN Driver (Can)',
    shortName: 'CanDrv (MCAL)',
    layer: 'mcal',
    group: 'Communication Drivers (MCAL)',
    coreId: 'can',
    specDocId: 'can',
    summary:
      'Trình điều khiển phần cứng cấp thấp nhất truy cập trực tiếp thanh ghi CAN Controller (Message RAM / Mailboxes / FIFOs / Bit Timing / Interrupts). Thực thi State Machine Controller và tránh Priority Inversion.',
    keyResponsibilities: [
      'Quản lý state machine phần cứng: CAN_CS_UNINIT → CAN_CS_STOPPED ↔ CAN_CS_STARTED ↔ CAN_CS_SLEEP.',
      'Ghi frame vào hardware transmit object (HTH) qua Can_Write(); trả CAN_BUSY nếu mailbox bận, E_NOT_OK nếu sai trạng thái/tham số.',
      'Xử lý Tx Confirmation, Rx Indication, Bus-Off và Wake-up bằng ngắt (ISR) hoặc Polling (Can_MainFunction_Write/Read/BusOff/Wakeup/Mode).',
      'Áp dụng cơ chế CanMultiplexedTransmission & ngăn Priority Inversion (Inner & Outer) theo [SWS_Can_00277].',
      'Hỗ trợ Classic CAN 2.0, CAN FD (BRS/ESI, up to 64B) và CAN XL (up to 2048B, IEEE 802.3 tunneling theo Doc ID 53 p.52).',
    ],
    upperModules: ['CanIf', 'EcuM (Wakeup)'],
    lowerModules: ['MCU CAN Peripheral Hardware Registers'],
    pduDomain: 'Hardware Mailboxes / Rx FIFO / Tx Buffer ↔ Physical CAN Frame',
    singletonOrPerChannel: '1 driver cho mỗi loại CAN Controller IP (có thể nhiều instance nếu ECU dùng 2 loại controller khác nhau)',
  },
];

export const COMSTACK_DATA_TYPES = [
  {
    name: 'PduIdType',
    header: 'ComStack_Types.h',
    role: 'Định danh duy nhất cho một PDU tại biên giữa 2 module BSW. Lưu ý: cùng một thông điệp nhưng TxPduId ở COM, PduR và CanIf có thể mang giá trị số hoàn toàn khác nhau — mỗi module dùng ID cục bộ (0..N-1) do công cụ cấu hình sinh ra.',
  },
  {
    name: 'PduLengthType',
    header: 'ComStack_Types.h',
    role: 'Kiểu số nguyên biểu diễn độ dài payload PDU tính theo byte (ví dụ 0..8 với Classic CAN, 0..64 với CAN FD, lên tới 2048 với CAN XL hoặc lớn hơn cho TP SDU).',
  },
  {
    name: 'PduInfoType',
    header: 'ComStack_Types.h',
    role: 'Struct chuẩn truyền qua hầu hết API tầng Services/Interface: { uint8* SduDataPtr; uint8* MetaDataPtr; PduLengthType SduLength; }. MetaDataPtr dùng mang CAN ID động, Source/Target Address (J1939/DoIP/SD) hoặc Socket ID.',
  },
  {
    name: 'Can_PduType',
    header: 'Can_GeneralTypes.h [SWS_Can_00415]',
    role: 'Struct dùng riêng giữa CanIf → Can_Write: { PduIdType swPduHandle; uint8 length; Can_IdType id; uint8* sdu; }. Trong đó swPduHandle là CanTxPduId mà CanDrv phải trả nguyên vẹn về trong CanIf_TxConfirmation(swPduHandle).',
  },
  {
    name: 'Can_HwType',
    header: 'Can_GeneralTypes.h [SWS_CAN_00496]',
    role: 'Struct truyền từ CanDrv → CanIf_RxIndication: { Can_IdType CanId; Can_HwHandleType Hoh; uint8 ControllerId; } để CanIf xác định đúng HRH, Controller vật lý và CAN ID thực tế trên bus.',
  },
  {
    name: 'Can_IdType',
    header: 'Can_GeneralTypes.h [SWS_Can_00416]',
    role: 'uint32 mã hóa cả CAN ID lẫn loại khung bằng 2 bit cao nhất (MSB bits 31..30): 00 = Standard CAN (11-bit), 01 = Standard CAN FD (0x40000000), 10 = Extended CAN (29-bit, 0x80000000), 11 = Extended CAN FD (0xC0000000).',
  },
  {
    name: 'Can_HwHandleType',
    header: 'Can_GeneralTypes.h [SWS_Can_00429]',
    role: 'Định danh Hardware Object Handle (HTH cho Tx, HRH cho Rx) trong CAN Hardware Unit. Standard: uint8 (0..0xFF), Extended: uint16 (0..0xFFFF) khi MCU có > 255 HW objects.',
  },
];

export const PDU_NOMENCLATURE = [
  {
    term: 'SDU (Service Data Unit)',
    meaning: 'Dữ liệu thô từ tầng trên truyền xuống tầng dưới nhờ truyền hộ (hoặc dữ liệu đã bóc header giao lên tầng trên). Ở biên giữa COM và PduR, payload đó là SDU của PduR.',
  },
  {
    term: 'I-PDU (Interaction Layer PDU)',
    meaning: 'Đơn vị dữ liệu giữa COM / Dcm / IpduM / SecOC ↔ PduR ↔ CanIf. Chứa tập hợp các Signal đã đóng gói (với COM) hoặc bản tin chẩn đoán/ứng dụng.',
  },
  {
    term: 'N-PDU (Network / Transport Protocol PDU)',
    meaning: 'Đơn vị dữ liệu do Transport Protocol (CanTp / J1939Tp / FrTp) tạo ra kèm PCI header (Single Frame, First Frame, Consecutive Frame, Flow Control) để đi qua CanIf.',
  },
  {
    term: 'L-PDU (Data Link Layer PDU)',
    meaning: 'Đơn vị dữ liệu tầng liên kết dữ liệu giữa CanIf ↔ CanDrv: gồm CAN ID + DLC/Length + SDU bytes (chưa thêm bit CRC/Stuffing/ACK vật lý do phần cứng CAN Controller tự sinh).',
  },
];

export const BUS_EXTENSIONS = [
  {
    name: 'Classic CAN (CAN 2.0A/B)',
    payload: '0..8 bytes',
    modules: 'Com → PduR → CanIf → CanDrv → CanTrcv',
    notes: 'Chuẩn truyền thống. 11-bit Standard ID hoặc 29-bit Extended ID. Bit-rate cố định (tối đa 1 Mbps).',
  },
  {
    name: 'CAN FD (Flexible Data-Rate)',
    payload: '0..64 bytes (DLC rời rạc: 0..8, 12, 16, 20, 24, 32, 48, 64)',
    modules: 'Com → (IpduM Container) → PduR → CanIf → CanDrv',
    notes: 'Bitrate Switch (BRS) tăng tốc pha Data. Can_IdType bật bit 30 (0x40000000). Cần cấu hình CanControllerFdBaudrateConfig.',
  },
  {
    name: 'CAN XL (eXtended Length) — R25-11',
    payload: '1..2048 bytes + hỗ trợ Tunnel IEEE 802.3 Ethernet frames',
    modules: 'Com/SoAd → PduR → CanIf (XLRxIndication) → CanDrv → CanTrcv',
    notes: 'Theo Doc ID 53 p.52-53: CAN XL là superset tuyệt đối của CAN. Chỉ CanIf, CanTrcvDrv và CanDrv cần mở rộng để chạy CAN XL.',
  },
  {
    name: 'SAE J1939 Extension',
    payload: 'Dynamic PGN + Source/Destination Address trong MetaDataPtr',
    modules: 'Com / J1939Dcm / J1939Rm / J1939Nm → PduR / J1939Tp → CanIf → CanDrv',
    notes: 'Dùng cho xe tải nặng/công trình. Hỗ trợ Dynamic CAN ID (không biết trước lúc config) và có thể chạy song song CanTp & J1939Tp trên các kênh khác nhau (Doc ID 53 p.54).',
  },
];
