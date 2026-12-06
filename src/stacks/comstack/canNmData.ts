export type CanNmStateId =
  | 'BUS_SLEEP'
  | 'PREPARE_BUS_SLEEP'
  | 'REPEAT_MESSAGE'
  | 'NORMAL_OPERATION'
  | 'READY_SLEEP';

export interface CanNmStateInfo {
  id: CanNmStateId;
  modeName: 'NM_MODE_BUS_SLEEP' | 'NM_MODE_PREPARE_BUS_SLEEP' | 'NM_MODE_NETWORK';
  swsEnum: string;
  comMMode: 'COMM_NO_COMMUNICATION' | 'COMM_SILENT_COMMUNICATION' | 'COMM_FULL_COMMUNICATION';
  txNmPdu: string;
  txAppCom: string;
  rxMonitor: string;
  timersActive: string;
  entryRules: string;
  exitRules: string;
}

export interface CanNmCbvBit {
  bit: number;
  maskHex: string;
  shortName: string;
  fullName: string;
  description: string;
}

export interface CanNmParamSpec {
  name: string;
  typical: string;
  unit: string;
  scope: string;
  description: string;
}

export interface CanNmApiSpec {
  name: string;
  layer: 'Upper (ComM / Nm → CanNm)' | 'Callback (CanNm → Nm → ComM)' | 'Lower (CanIf ↔ CanNm)' | 'Main / Control';
  serviceId: string;
  signature: string;
  behavior: string;
}

export interface CanNmTrapItem {
  title: string;
  severity: 'trap' | 'warn';
  detail: string;
}

export const CANNM_STATES: CanNmStateInfo[] = [
  {
    id: 'BUS_SLEEP',
    modeName: 'NM_MODE_BUS_SLEEP',
    swsEnum: 'NM_STATE_BUS_SLEEP',
    comMMode: 'COMM_NO_COMMUNICATION',
    txNmPdu: 'TẮT (Không phát)',
    txAppCom: 'TẮT (Com Tx/Rx stopped)',
    rxMonitor: 'Chỉ nghe Hardware Wakeup (CanTrcv / Can Controller)',
    timersActive: 'Không (MCU/Transceiver sẵn sàng Sleep)',
    entryRules: 'Khởi tạo mặc định sau CanNm_Init() hoặc hết WaitBusSleepTimer từ Prepare Bus-Sleep.',
    exitRules:
      'Gọi CanNm_NetworkRequest() hoặc CanNm_PassiveStartUp() → sang Repeat Message. Lưu ý: nếu chỉ nhận Rx NM PDU trong BUS_SLEEP ([SWS_CanNm_00127]), CanNm chỉ phát Nm_NetworkStartIndication() cho ComM và GIỮ nguyên BUS_SLEEP cho tới khi upper layer gọi PassiveStartUp / NetworkRequest.',
  },
  {
    id: 'PREPARE_BUS_SLEEP',
    modeName: 'NM_MODE_PREPARE_BUS_SLEEP',
    swsEnum: 'NM_STATE_PREPARE_BUS_SLEEP',
    comMMode: 'COMM_SILENT_COMMUNICATION',
    txNmPdu: 'TẮT (Không phát)',
    txAppCom: 'TẮT Tx Application (chờ hàng đợi CAN Controller xả hết frame cuối)',
    rxMonitor: 'VẪN BẬT Rx NM PDU (nếu có node khác phát NM → thức lại ngay)',
    timersActive: 'WaitBusSleepTimer (CanNmWaitBusSleepTime, VD: 1500 ms)',
    entryRules: 'Từ Ready Sleep khi hết CanNmTimeoutTime mà không nhận thêm NM PDU nào.',
    exitRules:
      'Hết WaitBusSleepTime → Bus-Sleep Mode; hoặc nhận Rx NM PDU / NetworkRequest / PassiveStartUp → quay lại Repeat Message.',
  },
  {
    id: 'REPEAT_MESSAGE',
    modeName: 'NM_MODE_NETWORK',
    swsEnum: 'NM_STATE_REPEAT_MESSAGE',
    comMMode: 'COMM_FULL_COMMUNICATION',
    txNmPdu: 'BẬT (Phát Immediate Burst rồi phát chu kỳ CanNmMsgCycleTime)',
    txAppCom: 'BẬT FULL_COM (Com Tx & Rx hoạt động)',
    rxMonitor: 'BẬT Rx NM PDU (mỗi lần nhận reset lại CanNmTimeoutTime)',
    timersActive: 'RepeatMessageTimer (CanNmRepeatMessageTime) + NM-TimeoutTimer + MsgCycleTimer',
    entryRules:
      'Khi mới vào Network Mode (từ Bus-Sleep / Prepare Bus-Sleep) HOẶC khi nhận RMR Bit = 1 / gọi CanNm_RepeatMessageRequest().',
    exitRules:
      'Khi hết RepeatMessageTimer: nếu NetworkRequested == TRUE → sang Normal Operation; nếu NetworkRequested == FALSE → sang Ready Sleep.',
  },
  {
    id: 'NORMAL_OPERATION',
    modeName: 'NM_MODE_NETWORK',
    swsEnum: 'NM_STATE_NORMAL_OPERATION',
    comMMode: 'COMM_FULL_COMMUNICATION',
    txNmPdu: 'BẬT (Phát định kỳ theo CanNmMsgCycleTime, hoặc giãn nhịp nếu BusLoadReduction bật)',
    txAppCom: 'BẬT FULL_COM (ECU đang chủ động cần giao tiếp mạng)',
    rxMonitor: 'BẬT Rx NM PDU (nếu nhận CBV Bit0 RMR=1 → quay lại Repeat Message)',
    timersActive: 'NM-TimeoutTimer (CanNmTimeoutTime, tự nạp lại khi Tx/Rx NM PDU) + MsgCycleTimer',
    entryRules: 'Từ Repeat Message hết timer với NetworkRequested == TRUE, hoặc từ Ready Sleep khi gọi CanNm_NetworkRequest().',
    exitRules:
      'Gọi CanNm_NetworkRelease() → chuyển sang Ready Sleep; hoặc nhận RMR = 1 → quay về Repeat Message.',
  },
  {
    id: 'READY_SLEEP',
    modeName: 'NM_MODE_NETWORK',
    swsEnum: 'NM_STATE_READY_SLEEP',
    comMMode: 'COMM_FULL_COMMUNICATION',
    txNmPdu: 'TẮT Tx NM PDU (Node nội bộ hết nhu cầu nhưng vẫn giữ bus thức nếu node khác còn phát)',
    txAppCom: 'Vẫn mở trong Network Mode để nghe/phản ứng (ComM còn giữ FullCom cho tới khi rớt Prepare Bus-Sleep)',
    rxMonitor: 'BẬT Rx NM PDU: mỗi frame NM từ ECU khác reset lại CanNmTimeoutTime!',
    timersActive: 'NM-TimeoutTimer (CanNmTimeoutTime) đếm ngược về 0 khi cả cụm không ai phát NM PDU',
    entryRules: 'Từ Repeat Message hết timer (khi PassiveStartUp / chưa request) hoặc từ Normal Operation khi gọi CanNm_NetworkRelease().',
    exitRules:
      'Hết CanNmTimeoutTime → sang Prepare Bus-Sleep; hoặc CanNm_NetworkRequest() → Normal Operation; hoặc RMR=1 → Repeat Message.',
  },
];

export const CANNM_CBV_BITS: CanNmCbvBit[] = [
  {
    bit: 0,
    maskHex: '0x01',
    shortName: 'RMR',
    fullName: 'Repeat Message Request Bit',
    description:
      'Đặt = 1 khi gọi CanNm_RepeatMessageRequest(). Ép toàn bộ các ECU khác trong cụm từ Normal/Ready Sleep quay về Repeat Message State để điểm danh Node ID.',
  },
  {
    bit: 1,
    maskHex: '0x02',
    shortName: 'CSR',
    fullName: 'NM Coordinator Sleep Ready Bit (nm_coord_sleep)',
    description:
      'Dùng trong kiến trúc Gateway NM Coordinator: báo hiệu mạng con đã sẵn sàng ngủ đồng bộ giữa nhiều bus (CAN/FlexRay/Ethernet).',
  },
  {
    bit: 2,
    maskHex: '0x04',
    shortName: 'AWB',
    fullName: 'Active Wakeup Bit',
    description:
      'Bật = 1 nếu node thức dậy chủ động do nguyên nhân nội tại (CanNm_NetworkRequest từ Bus-Sleep/Prepare Bus-Sleep), phân biệt với thức bị động do nghe bus.',
  },
  {
    bit: 3,
    maskHex: '0x08',
    shortName: 'RES3',
    fullName: 'Reserved (0)',
    description: 'Bit dự phòng chuẩn AUTOSAR PRS_Nm (luôn phát 0).',
  },
  {
    bit: 4,
    maskHex: '0x10',
    shortName: 'PNI',
    fullName: 'Partial Network Information Bit',
    description:
      'Bật = 1 để báo hiệu các byte User Data của khung NM PDU này có chứa Partial Network Cluster (PNC) bitmask hợp lệ.',
  },
  {
    bit: 5,
    maskHex: '0x20',
    shortName: 'RES5',
    fullName: 'Reserved (0)',
    description: 'Bit dự phòng chuẩn AUTOSAR PRS_Nm (luôn phát 0).',
  },
  {
    bit: 6,
    maskHex: '0x40',
    shortName: 'PNL / PNSR',
    fullName: 'Partial Network Learning / Shutdown Request',
    description:
      'Hỗ trợ đồng bộ tắt riêng từng Partial Network Cluster hoặc chế độ PN Learning trên các kiến trúc mở rộng.',
  },
  {
    bit: 7,
    maskHex: '0x80',
    shortName: 'RES7',
    fullName: 'Reserved (0)',
    description: 'Bit dự phòng chuẩn AUTOSAR PRS_Nm (luôn phát 0).',
  },
];

export const CANNM_PARAMS: CanNmParamSpec[] = [
  {
    name: 'CanNmTimeoutTime',
    typical: '1000 – 2000 ms',
    unit: 's (EcucFloat)',
    scope: 'Bắt buộc đồng nhất cả Cluster',
    description:
      'Thời gian tối đa không nhận được (hoặc không phát thành công) bất kỳ NM PDU nào trước khi Ready Sleep rớt sang Prepare Bus-Sleep.',
  },
  {
    name: 'CanNmRepeatMessageTime',
    typical: '1500 – 2500 ms',
    unit: 's (EcucFloat)',
    scope: 'Per Channel',
    description:
      'Thời gian node ở trong Repeat Message State. Phải lớn hơn tối thiểu vài lần CanNmMsgCycleTime để mọi ECU khác kịp nhận biết node vừa lên mạng.',
  },
  {
    name: 'CanNmWaitBusSleepTime',
    typical: '1500 – 2000 ms',
    unit: 's (EcucFloat)',
    scope: 'Cluster-wide',
    description:
      'Khoảng chờ im lặng ở Prepare Bus-Sleep để đảm bảo phần cứng CAN Controller xả sạch hàng đợi Tx và mọi ECU đồng loạt đóng Bus-Sleep.',
  },
  {
    name: 'CanNmMsgCycleTime',
    typical: '500 – 1000 ms',
    unit: 's (EcucFloat)',
    scope: 'Per Channel',
    description:
      'Chu kỳ phát định kỳ NM PDU trong Repeat Message (sau pha Immediate) và Normal Operation. Khuyến cáo nhỏ hơn 1/2 CanNmTimeoutTime.',
  },
  {
    name: 'CanNmImmediateNmTransmissions & CycleTime',
    typical: '5–10 frames @ 10–20 ms',
    unit: 'count / s',
    scope: 'Startup Burst',
    description:
      'Số gói NM PDU bắn nhanh liên tiếp ngay khi node vừa đánh thức bus (CanNm_NetworkRequest), giúp các ECU ngủ khác thức dậy gần như tức thì.',
  },
  {
    name: 'CanNmPduNidPosition & CanNmPduCbvPosition',
    typical: 'BYTE_0 (NID) / BYTE_1 (CBV)',
    unit: 'Enum (0, 1, OFF)',
    scope: 'Cluster Frame Layout',
    description:
      'Quy định vị trí byte Source Node Identifier (SNI) và Control Bit Vector trong khung NM PDU 8-byte. Phải khớp chính xác DBC/ARXML của hãng xe.',
  },
  {
    name: 'CanNmBusLoadReductionEnabled',
    typical: 'FALSE / TRUE',
    unit: 'Boolean',
    scope: 'Cluster optimization',
    description:
      'Khi bật, trong Normal Operation các node tránh phát chồng nhịp để giảm tải bản tin NM xuống chỉ còn vài node phát chính trên bus.',
  },
  {
    name: 'CanNmPassiveModeEnabled',
    typical: 'FALSE (ECU thường) / TRUE (Listen-only)',
    unit: 'Boolean',
    scope: 'Passive ECU',
    description:
      'Bật TRUE cho ECU chỉ được phép nghe bus thức/ngủ thụ động (không bao giờ phát NM PDU lên bus CAN; vô hiệu hóa NetworkRequest).',
  },
  {
    name: 'CanNmPnEnabled / CanNmPnInfoOffset / Length',
    typical: 'PNI=1, Bytes 2..7 (UserData)',
    unit: 'Boolean / Bytes',
    scope: 'Partial Networking (p.177)',
    description:
      'Bật Partial Networking: chỉ đánh thức/giữ thức ECU nếu bit PNC tương ứng trong trường User Data NM PDU bằng 1 (kết hợp CanTrcv Selective Wakeup).',
  },
];

export const CANNM_APIS: CanNmApiSpec[] = [
  {
    name: 'CanNm_NetworkRequest()',
    layer: 'Upper (ComM / Nm → CanNm)',
    serviceId: '0x02',
    signature: 'Std_ReturnType CanNm_NetworkRequest(NetworkHandleType nmChannelHandle)',
    behavior:
      'ComM gọi qua Nm để yêu cầu Full Communication chủ động: set NetworkRequested=TRUE, đẩy vào Repeat Message (nếu đang ngủ/chuẩn bị ngủ) hoặc Normal Operation (nếu đang Ready Sleep).',
  },
  {
    name: 'CanNm_NetworkRelease()',
    layer: 'Upper (ComM / Nm → CanNm)',
    serviceId: '0x03',
    signature: 'Std_ReturnType CanNm_NetworkRelease(NetworkHandleType nmChannelHandle)',
    behavior:
      'Báo ECU hết nhu cầu giao tiếp chủ động (NetworkRequested=FALSE). Nếu đang ở Normal Operation sẽ chuyển ngay sang Ready Sleep và dừng phát NM PDU.',
  },
  {
    name: 'CanNm_PassiveStartUp()',
    layer: 'Upper (ComM / Nm → CanNm)',
    serviceId: '0x01',
    signature: 'Std_ReturnType CanNm_PassiveStartUp(NetworkHandleType nmChannelHandle)',
    behavior:
      'Đánh thức CanNm thụ động (do wakeup từ bus hoặc ComM passive wakeup) mà KHÔNG đặt NetworkRequested=TRUE — hết RepeatMessageTime sẽ đi thẳng sang Ready Sleep.',
  },
  {
    name: 'CanNm_RepeatMessageRequest()',
    layer: 'Upper (ComM / Nm → CanNm)',
    serviceId: '0x04',
    signature: 'Std_ReturnType CanNm_RepeatMessageRequest(NetworkHandleType nmChannelHandle)',
    behavior:
      'Đặt CBV Bit 0 (RMR=1) và quay về Repeat Message State để kích toàn bộ các node khác trên bus gửi lại NM PDU chứa Node ID.',
  },
  {
    name: 'CanNm_SetUserData() / CanNm_GetNodeIdentifier()',
    layer: 'Upper (ComM / Nm → CanNm)',
    serviceId: '0x06 / 0x0A',
    signature: 'Std_ReturnType CanNm_SetUserData(nmChannelHandle, const uint8* nmUserDataPtr)',
    behavior:
      'Ghi các byte User Data (thường dùng chứa PNC bitmask cho Partial Networking hoặc thông tin wakeup reason) vào payload của NM PDU.',
  },
  {
    name: 'CanNm_RxIndication() & CanNm_TxConfirmation()',
    layer: 'Lower (CanIf ↔ CanNm)',
    serviceId: '0x42 / 0x40',
    signature: 'void CanNm_RxIndication(PduIdType RxPduId, const PduInfoType* PduInfoPtr)',
    behavior:
      'CanIf đẩy NM PDU nhận được lên: reset TimeoutTimer, kiểm tra RMR Bit (Bit 0) & PNC Mask, và đánh thức từ Prepare Bus-Sleep nếu cần.',
  },
  {
    name: 'Nm_StateChangeNotification() & Nm_NetworkMode()',
    layer: 'Callback (CanNm → Nm → ComM)',
    serviceId: 'Callback',
    signature: 'void Nm_StateChangeNotification(nmNetworkHandle, nmPreviousState, nmCurrentState)',
    behavior:
      'CanNm báo lên Generic Nm Interface, sau đó Nm điều phối cho ComM chuyển đổi COMM_FULL / SILENT / NO_COMMUNICATION và ghi log cho BswM/SW-C.',
  },
  {
    name: 'CanNm_MainFunction()',
    layer: 'Main / Control',
    serviceId: '0x13',
    signature: 'void CanNm_MainFunction(void)',
    behavior:
      'Chạy định kỳ (thường 5 ms hoặc 10 ms) để đếm ngược MsgCycleTimer, RepeatMessageTimer, TimeoutTimer, WaitBusSleepTimer và kích LSduR_CanNmTransmit() → CanIf (R24-11/R25-11) hoặc CanIf_Transmit() ở bản cũ.',
  },
];

export const CANNM_TRAPS: CanNmTrapItem[] = [
  {
    title: 'Nhầm CanNm là một Stack riêng hoặc đặt sai tầng dưới PduR',
    severity: 'warn',
    detail:
      'Theo Doc ID 53 R24-11/R25-11 p.41, Generic Nm + CanNm nằm tại Communication Services Layer (thuộc ComStack) và đi qua Lower Layer SDU Router LSduR (LSduR_CanNmTransmit() xuống CanIf) — KHÔNG đi vòng qua PduR hay COM (các bản trước R24-11 nối trực tiếp CanNm → CanIf).',
  },
  {
    title: 'CanNmTimeoutTime lệch nhau giữa các ECU trên cùng 1 CAN Bus',
    severity: 'trap',
    detail:
      'Nếu ECU A đặt Timeout=1000ms trong khi ECU B đặt 2000ms và tiếp tục phát NM, hoặc lệch pha khiến ECU A vào Prepare Bus-Sleep sớm hơn, bus dễ bị giật thức dậy liên tục hoặc mất đồng bộ sleep.',
  },
  {
    title: 'Vừa vào Ready Sleep đã tưởng bus im lặng hoặc Com đã tắt Tx',
    severity: 'trap',
    detail:
      'Ở Ready Sleep State, node chỉ dừng phát NM PDU của riêng mình chứ vẫn nằm trong NM_MODE_NETWORK (ComM vẫn FULL_COM)! Chỉ khi hết CanNmTimeoutTime rơi xuống PREPARE_BUS_SLEEP thì ComM mới chuyển SILENT_COM và tắt Com Tx.',
  },
  {
    title: 'Lệch CanNmPduNidPosition / CanNmPduCbvPosition giữa DBC và CanNm config',
    severity: 'trap',
    detail:
      'Một số OEM đặt CBV ở Byte 0 và NID ở Byte 1 (hoặc ngược lại NID Byte 0, CBV Byte 1). Đặt sai byte khiến bit RMR / PNI bị đọc nhầm thành Node ID làm cả cụm không chịu ngủ hoặc không điểm danh.',
  },
];
