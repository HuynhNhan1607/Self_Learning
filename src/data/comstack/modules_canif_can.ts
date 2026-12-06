import type { CoreModuleSpec } from './types';

export const CANIF_SPEC: CoreModuleSpec = {
  id: 'canif',
  name: 'CanIf (CAN Interface)',
  fullName: 'Specification of CAN Interface (AUTOSAR CP R25-11)',
  docTitle: 'AUTOSAR_CP_SWS_CANInterface',
  docFile: 'AUTOSAR_CP_SWS_CANInterface.pdf',
  docId: '12',
  release: 'R25-11',
  pageCount: 245,
  layerBadge: 'ECU Abstraction Layer · Communication HW Abstraction',
  roleOneLiner:
    'Điểm hội tụ toàn bộ lưu lượng CAN trên ECU: ánh xạ L-PDU ↔ HOH (FullCAN/BasicCAN), Tx Buffering theo CAN ID, lọc phần mềm Rx, kiểm tra DLC, quản lý PduMode và điều khiển Transceiver.',
  architectNotes: [
    {
      title: 'Bẫy #1: Software Filter BasicCAN vs FullCAN — Đừng để CanIf nghẽn CPU trong Rx ISR',
      severity: 'warn',
      swsRef: 'SWS_CANIF_00030',
      detail:
        'Hardware Rx Mailbox có hạn (ví dụ 32 hoặc 64 mailbox). Các message tần suất cao/quan trọng nên gán HRH dạng FullCAN (lọc bằng phần cứng 1-1). Các message ít quan trọng dùng chung HRH BasicCAN (kèm CanIfRxPduCanIdRange hoặc mask) và CanIf sẽ tìm bằng Binary Search / Linear Search. Nếu dùng Linear Search cho hàng trăm PDU trong ISR sẽ tốn CPU cực lớn!',
    },
    {
      title: 'Bẫy #2: Tắt CanIfPublicTxBuffering khi chia sẻ BasicCAN HTH = Mất Frame!',
      severity: 'trap',
      swsRef: 'SWS_CANIF_00066',
      detail:
        'Khi hai Tx PDU dùng chung 1 HTH và gửi gần nhau, lần gọi Can_Write() thứ hai sẽ nhận CAN_BUSY. Nếu CanIfTxBuffer chưa cấu hình đủ kích thước cho HTH đó, CanIf_Transmit() trả về E_NOT_OK và gói tin bị rơi ngay lập tức.',
    },
    {
      title: 'Bẫy #3: Data Length Check (DLC) trả CANIF_E_INVALID_DATA_LENGTH (61)',
      severity: 'info',
      swsRef: 'SWS_CANIF_91007',
      detail:
        'CanIf kiểm tra độ dài thực tế nhận từ bus so với CanIfRxPduDataLength cấu hình. Nếu frame ngắn hơn DLC tối thiểu yêu cầu, CanIf báo Runtime Error CANIF_E_INVALID_DATA_LENGTH (61) và không đẩy lên PduR/COM (rất hay gặp khi test thiếu byte trên CANoe!).',
    },
    {
      title: 'Bẫy #4: Dynamic Tx ID (J1939 / OBD / MetaData) — CanIf_SetDynamicTxId()',
      severity: 'info',
      swsRef: 'SWS_CANIF_00189',
      detail:
        'Nếu Tx L-PDU cần đổi CAN ID lúc chạy (như J1939 PGN + SA), có 2 cơ chế: gọi CanIf_SetDynamicTxId() hoặc truyền CAN ID qua PduInfoPtr->MetaDataPtr khi bật CanIfTxPduType = DYNAMIC.',
    },
  ],
  functionalTopics: [
    {
      id: 'canif-hoh',
      title: 'HOH Mapping (HTH / HRH), FullCAN vs BasicCAN & Software Filtering',
      swsIds: ['SWS_CANIF_00030', 'SWS_CANIF_00852'],
      pageRange: 'Ch. 7.2, 7.7 & 7.20 (p.29–39, 61–64)',
      explanation:
        'CanIf che giấu cấu trúc thanh ghi phần cứng của CanDrv thông qua khái niệm trừu tượng Hardware Object Handle (HOH): HTH cho phát (Tx) và HRH cho thu (Rx).',
      keyRules: [
        'FullCAN: 1 HOH phục vụ duy nhất 1 L-PDU (1 CAN ID cố định). Phần cứng lọc trực tiếp, không cần Software Filter ở CanIf.',
        'BasicCAN: 1 HOH phục vụ nhiều L-PDU (nhiều CAN ID khác nhau). Khi nhận, CanIf chạy Software Receive Filter (Binary Search, Linear Search, Mask...) để xác định đúng CanIfRxPduId.',
        'CanIf cũng hỗ trợ nhiều CanDrv cùng lúc (Multiple CAN Drivers, mục 7.24): mỗi CanDrv ánh xạ qua CanIfCtrlDrvCfg.',
      ],
      configTieIn: 'CanIfHthCfg / CanIfHrhCfg → CanIfHrhIdSymRef + CanIfHrhRangeCfg',
    },
    {
      id: 'canif-tx-buffer',
      title: 'Tx Buffering & Chống mất gói khi Can_Write trả CAN_BUSY',
      swsIds: ['SWS_CANIF_00005', 'SWS_CANIF_00007', 'SWS_CANIF_00118'],
      pageRange: 'Ch. 7.11 (p.43–47)',
      explanation:
        'Khi CanDrv không thể nhận thêm frame vào HTH (trả CAN_BUSY), CanIf lưu L-PDU vào CanIfTxBuffer gắn với HTH đó và tự động gửi lại khi có TxConfirmation.',
      keyRules: [
        'Hàng đợi CanIfTxBuffer được sắp xếp theo độ ưu tiên CAN ID (CAN ID nhỏ hơn gửi trước) để chống Priority Inversion.',
        'Nếu trong hàng đợi đã có L-PDU cùng CanIfTxPduId, bản ghi mới ghi đè bản cũ (chỉ giữ giá trị tươi nhất cho L-PDU đó).',
        'Khi kênh chuyển sang CANIF_OFFLINE hoặc CANIF_TX_OFFLINE ([SWS_CANIF_00118]), các L-PDU đang chờ trong CanIfTxBuffer phải bị xóa/hủy.',
      ],
      configTieIn: 'CanIfPublicTxBuffering + CanIfBufferCfg (CanIfBufferSize)',
    },
    {
      id: 'canif-pdumode',
      title: 'PDU Channel Mode Control (4 trạng thái) & Controller Mode',
      swsIds: ['SWS_CANIF_00137', 'SWS_CANIF_00864', 'SWS_CANIF_00865', 'SWS_CANIF_00489', 'SWS_CANIF_00075'],
      pageRange: 'Ch. 7.18–7.19 (p.53–61)',
      explanation:
        'CanIf tách biệt hai lớp trạng thái: trạng thái phần cứng của từng Controller (Can_ControllerStateType) và trạng thái luồng PDU logic của kênh (CanIf_PduModeType).',
      keyRules: [
        'CANIF_OFFLINE (mặc định sau init [SWS_CANIF_00864]): Cấm cả Tx lẫn Rx; BusOff notification bị chặn.',
        'CANIF_TX_OFFLINE: Chế độ lắng nghe (Silent) — cho phép nhận Rx bình thường, nhưng chặn mọi Tx.',
        'CANIF_TX_OFFLINE_ACTIVE: Cho phép nhận Rx, không gọi Can_Write() xuống bus thật nhưng vẫn giả lập TxConfirmation lên tầng trên.',
        'CANIF_ONLINE: Truyền và nhận đầy đủ.',
        'Khi CanIf_SetControllerMode(CAN_CS_SLEEP) được gọi ([SWS_CANIF_00865]), CanIf đưa PDU channel về CANIF_OFFLINE. Khi chuyển sang CAN_CS_STOPPED hoặc có Bus-Off ([SWS_CANIF_00866]), CanIf đặt PDU mode về CANIF_TX_OFFLINE.',
      ],
      configTieIn: 'CanIfCtrlCfg → CanIfSetBaudrateApi, CanIfTxOfflineActiveSupport',
    },
    {
      id: 'canif-fd-xl-pn',
      title: 'Mở rộng CAN FD, CAN XL, Partial Networking & Timestamping',
      swsIds: ['SWS_CANIF_00415', 'SWS_CANIF_00429', 'SWS_CANIF_00926'],
      pageRange: 'Ch. 7.25–7.27 & 8.3 (p.70–74, 108–118)',
      explanation:
        'Bản R25-11 bổ sung hỗ trợ đầy đủ cho CAN FD (padding DLC rời rạc), CAN XL (payload tới 2048B với CanIf_XLRxIndication), Selective Wake-up Partial Networking (WUF) và Hardware Timestamping CiA 603.',
      keyRules: [
        'CAN FD: Nếu payload không trùng các mức DLC chuẩn (0..8, 12, 16, 20, 24, 32, 48, 64), CanDrv (tại biên Can_Write [SWS_Can_00502]) thực hiện padding bằng CanFdPaddingValue [ECUC_Can_00485] — không cấu hình ở CanIf.',
        'CAN XL: Dùng CanIf_XLRxIndication(const CanXL_HwType* Mailbox, const PduInfoType* PduInfoPtr) [SWS_CANIF_00415].',
        'Partial Networking: Điều khiển cờ WUF của transceiver qua CanIf_ClearTrcvWufFlag / CanIf_CheckTrcvWakeFlag.',
      ],
      configTieIn: 'CanIfTxPduCanIdType (STANDARD_FD_CAN / EXTENDED_FD_CAN), CanIfPublicPnSupport',
    },
  ],
  apis: [
    { name: 'CanIf_Init', swsId: 'SWS_CANIF_00142', serviceId: '0x01', syntax: 'void CanIf_Init ( const CanIf_ConfigType* ConfigPtr )', syncAsync: 'Synchronous', reentrancy: 'Non Reentrant', category: 'Init/Control', notes: 'Khởi tạo toàn bộ bảng ánh xạ HOH, TxBuffer và đưa mọi kênh PDU về CANIF_OFFLINE.', page: 80 },
    { name: 'CanIf_SetControllerMode', swsId: 'SWS_CANIF_00003', serviceId: '0x03', syntax: 'Std_ReturnType CanIf_SetControllerMode ( uint8 ControllerId, Can_ControllerStateType ControllerMode )', syncAsync: 'Asynchronous', reentrancy: 'Reentrant (Not for the same controller)', category: 'Init/Control', notes: 'Yêu cầu CanDrv chuyển trạng thái Controller (STARTED / STOPPED / SLEEP). Kết quả hoàn tất báo qua CanIf_ControllerModeIndication.', page: 81 },
    { name: 'CanIf_SetPduMode', swsId: 'SWS_CANIF_00394', serviceId: '0x09', syntax: 'Std_ReturnType CanIf_SetPduMode ( uint8 ControllerId, CanIf_PduModeType PduModeRequest )', syncAsync: 'Synchronous', reentrancy: 'Non Reentrant', category: 'Init/Control', notes: 'Chuyển chế độ luồng PDU (OFFLINE / TX_OFFLINE / TX_OFFLINE_ACTIVE / ONLINE). Chỉ có hiệu lực khi Controller đang STARTED.', page: 92 },
    { name: 'CanIf_Transmit', swsId: 'SWS_CANIF_00898', serviceId: '0x49', syntax: 'Std_ReturnType CanIf_Transmit ( PduIdType TxPduId, const PduInfoType* PduInfoPtr )', syncAsync: 'Synchronous', reentrancy: 'Reentrant for different PduIds', category: 'Tx/Rx Service', notes: 'Nhận yêu cầu gửi từ PduR/CanTp/CanNm; đóng gói Can_PduType và gọi Can_Write(). Xếp vào CanIfTxBuffer nếu nhận CAN_BUSY.', page: 85 },
    { name: 'CanIf_ReadRxPduData', swsId: 'SWS_CANIF_00939', serviceId: '0x06', syntax: 'Std_ReturnType CanIf_ReadRxPduData ( PduIdType CanIfRxSduId, PduInfoType* CanIfRxInfoPtr )', syncAsync: 'Synchronous', reentrancy: 'Non Reentrant', category: 'Tx/Rx Service', notes: 'Đọc dữ liệu Rx mới nhất từ buffer của CanIf (chế độ Polling không dùng RxIndication callback).', page: 88 },
    { name: 'CanIf_SetDynamicTxId', swsId: 'SWS_CANIF_00189', serviceId: '0x0c', syntax: 'void CanIf_SetDynamicTxId ( PduIdType CanIfTxSduId, Can_IdType CanId )', syncAsync: 'Synchronous', reentrancy: 'Non Reentrant', category: 'Init/Control', notes: 'Cập nhật CAN ID động lúc chạy cho các Tx L-PDU cấu hình DYNAMIC.', page: 94 },
    { name: 'CanIf_SetTrcvMode', swsId: 'SWS_CANIF_00944', serviceId: '0x0d', syntax: 'Std_ReturnType CanIf_SetTrcvMode ( uint8 TransceiverId, CanTrcv_TrcvModeType TransceiverMode )', syncAsync: 'Asynchronous', reentrancy: 'Non Reentrant', category: 'Init/Control', notes: 'Điều khiển chip CAN Transceiver (NORMAL / STANDBY / SLEEP).', page: 95 },
    { name: 'CanIf_CheckWakeup / CheckValidation', swsId: 'SWS_CANIF_00372', serviceId: '0x11 / 0x12', syntax: 'Std_ReturnType CanIf_CheckWakeup ( EcuM_WakeupSourceType WakeupSource )', syncAsync: 'Asynchronous', reentrancy: 'Reentrant', category: 'Init/Control', notes: 'Kiểm tra và xác thực nguồn đánh thức từ CAN Controller hoặc CAN Transceiver cho EcuM.', page: 101 },
    { name: 'CanIf_SetBaudrate', swsId: 'SWS_CANIF_00765', serviceId: '0x27', syntax: 'Std_ReturnType CanIf_SetBaudrate ( uint8 ControllerId, uint16 BaudRateConfigID )', syncAsync: 'Synchronous', reentrancy: 'Reentrant for different ControllerIds', category: 'Init/Control', notes: 'Đổi cấu hình baudrate của CAN Controller thông qua Can_SetBaudrate().', page: 105 },
    { name: 'CanIf_TxConfirmation', swsId: 'SWS_CANIF_00884', serviceId: '0x13', syntax: 'void CanIf_TxConfirmation ( PduIdType CanTxPduId )', syncAsync: 'Synchronous', reentrancy: 'Reentrant', category: 'Callback/Notification', notes: 'CanDrv gọi lên khi truyền xong; CanIf rút phần tử tiếp theo trong CanIfTxBuffer và báo lên Upper Layer.', page: 114 },
    { name: 'CanIf_RxIndication', swsId: 'SWS_CANIF_00391', serviceId: '0x14', syntax: 'void CanIf_RxIndication ( const Can_HwType* Mailbox, const PduInfoType* PduInfoPtr )', syncAsync: 'Synchronous', reentrancy: 'Reentrant', category: 'Callback/Notification', notes: 'CanDrv gọi lên khi nhận frame; CanIf lọc phần mềm BasicCAN, check DLC và đẩy lên PduR/CanTp/CanNm.', page: 115 },
    { name: 'CanIf_XLRxIndication', swsId: 'SWS_CANIF_00415', serviceId: '0x42', syntax: 'void CanIf_XLRxIndication ( const CanXL_HwType* Mailbox, const PduInfoType* PduInfoPtr )', syncAsync: 'Synchronous', reentrancy: 'Reentrant', category: 'Callback/Notification', notes: 'Callback nhận khung CAN XL (tới 2048 bytes + VCID/SDT/AF).', page: 116 },
    { name: 'CanIf_ControllerBusOff', swsId: 'SWS_CANIF_00968', serviceId: '0x16', syntax: 'void CanIf_ControllerBusOff ( uint8 ControllerId )', syncAsync: 'Synchronous', reentrancy: 'Reentrant', category: 'Callback/Notification', notes: 'Thông báo Controller rơi vào Bus-Off; CanIf báo tiếp lên CanSM_ControllerBusOff().', page: 119 },
    { name: 'CanIf_ControllerModeIndication', swsId: 'SWS_CANIF_00759', serviceId: '0x17', syntax: 'void CanIf_ControllerModeIndication ( uint8 ControllerId, Can_ControllerStateType ControllerMode )', syncAsync: 'Synchronous', reentrancy: 'Reentrant', category: 'Callback/Notification', notes: 'Xác nhận chuyển trạng thái phần cứng hoàn tất từ CanDrv lên CanSM.', page: 124 },
  ],
  errors: [
    { kind: 'Development', code: 'CANIF_E_PARAM_CANID', value: '10', condition: 'CAN ID không hợp lệ', swsId: 'SWS_CANIF_91006' },
    { kind: 'Development', code: 'CANIF_E_PARAM_HOH', value: '12', condition: 'Hardware Object Handle (HTH/HRH) không hợp lệ', swsId: 'SWS_CANIF_91006' },
    { kind: 'Development', code: 'CANIF_E_PARAM_CONTROLLERID', value: '15', condition: 'ControllerId vượt quá số lượng cấu hình', swsId: 'SWS_CANIF_91006' },
    { kind: 'Development', code: 'CANIF_E_PARAM_POINTER', value: '20', condition: 'Con trỏ NULL', swsId: 'SWS_CANIF_91006' },
    { kind: 'Development', code: 'CANIF_E_UNINIT', value: '30', condition: 'Gọi API khi CanIf chưa khởi tạo', swsId: 'SWS_CANIF_91006' },
    { kind: 'Development', code: 'CANIF_E_INVALID_TXPDUID', value: '50', condition: 'TxPduId không tồn tại', swsId: 'SWS_CANIF_91006' },
    { kind: 'Development', code: 'CANIF_E_INVALID_RXPDUID', value: '60', condition: 'RxPduId không tồn tại', swsId: 'SWS_CANIF_91006' },
    { kind: 'Runtime', code: 'CANIF_E_INVALID_DATA_LENGTH', value: '61', condition: 'Nhận frame không đạt Data Length Check tối thiểu', swsId: 'SWS_CANIF_91007' },
    { kind: 'Runtime', code: 'CANIF_E_DATA_LENGTH_MISMATCH', value: '62', condition: 'Độ dài dữ liệu Tx không khớp cấu hình', swsId: 'SWS_CANIF_91007' },
    { kind: 'Runtime', code: 'CANIF_E_STOPPED', value: '70', condition: 'Gọi CanIf_Transmit khi Controller đang STOPPED hoặc kênh đang OFFLINE', swsId: 'SWS_CANIF_91007' },
    { kind: 'Runtime', code: 'CANIF_E_TXPDU_LENGTH_EXCEEDED', value: '90', condition: 'Độ dài SDU truyền vượt quá độ dài tối đa cho phép của L-PDU', swsId: 'SWS_CANIF_91007' },
  ],
  containers: [
    { name: 'CanIfPublicCfg', parent: 'CanIf', multiplicity: '1', keyParams: ['CanIfDevErrorDetect', 'CanIfPublicTxBuffering', 'CanIfPublicMultipleDrvSupport', 'CanIfPublicPnSupport', 'CanIfPublicReadRxPduDataApi'], notes: 'Các công tắc bật/tắt tính năng toàn cục ở Pre-Compile time.', page: 135 },
    { name: 'CanIfPrivateCfg', parent: 'CanIf', multiplicity: '1', keyParams: ['CanIfPrivateDataLengthCheck', 'CanIfPrivateSoftwareFilterType (BINARY/INDEX/LINEAR/TABLE)'], notes: 'Chọn thuật toán lọc phần mềm BasicCAN và kiểm tra DLC.', page: 145 },
    { name: 'CanIfCtrlDrvCfg', parent: 'CanIf', multiplicity: '1..*', keyParams: ['CanIfCtrlDrvNameRef', 'CanIfCtrlCfg'], notes: 'Liên kết tới từng CanDrv và danh sách các Controller logic.', page: 155 },
    { name: 'CanIfInitCfg', parent: 'CanIf', multiplicity: '1..*', keyParams: ['CanIfInitHohCfg', 'CanIfBufferCfg', 'CanIfTxPduCfg', 'CanIfRxPduCfg'], notes: 'Tập cấu hình khởi tạo (Post-Build) chứa HOH, Buffer và toàn bộ bảng Tx/Rx PDU.', page: 175 },
    { name: 'CanIfTxPduCfg', parent: 'CanIfInitCfg', multiplicity: '0..*', keyParams: ['CanIfTxPduId', 'CanIfTxPduCanId', 'CanIfTxPduCanIdType', 'CanIfTxPduType (STATIC/DYNAMIC)', 'CanIfTxPduBufferRef', 'CanIfTxPduUserTxConfirmationUL'], notes: 'Định nghĩa mỗi Tx L-PDU: CAN ID, loại khung (Std/Ext/FD/XL), HTH buffer và callback Upper Layer.', page: 195 },
    { name: 'CanIfRxPduCfg', parent: 'CanIfInitCfg', multiplicity: '0..*', keyParams: ['CanIfRxPduId', 'CanIfRxPduCanId', 'CanIfRxPduCanIdMask', 'CanIfRxPduDataLength', 'CanIfRxPduHrhIdRef', 'CanIfRxPduUserRxIndicationUL'], notes: 'Định nghĩa mỗi Rx L-PDU: ID/Mask/Range, DLC check tối thiểu, HRH và Upper Layer đích.', page: 210 },
  ],
};

export const CAN_SPEC: CoreModuleSpec = {
  id: 'can',
  name: 'CanDrv (MCAL CAN Driver)',
  fullName: 'Specification of CAN Driver (AUTOSAR CP R25-11)',
  docTitle: 'AUTOSAR_CP_SWS_CANDriver',
  docFile: 'AUTOSAR_CP_SWS_CANDriver.pdf',
  docId: '11',
  release: 'R25-11',
  pageCount: 140,
  layerBadge: 'MCAL · Communication Drivers',
  roleOneLiner:
    'Tầng phần mềm sát phần cứng nhất của CAN Stack: điều khiển trực tiếp thanh ghi CAN Controller, quản lý state machine phần cứng, mailbox HTH/HRH, ngắt/polling và ngăn Priority Inversion.',
  architectNotes: [
    {
      title: 'Bẫy #1: Inner & Outer Priority Inversion — Vì sao mailbox FIFO phần cứng làm trễ frame khẩn!',
      severity: 'trap',
      swsRef: 'SWS_Can_00277',
      detail:
        'Chương 2.1 của spec CanDrv giải thích hai dạng Priority Inversion: (1) Inner Priority Inversion: nếu phần cứng cấp nhiều mailbox phát cho 1 HTH hoặc hàng đợi trong controller gửi FIFO thay vì theo CAN ID, frame 0x400 vào trước sẽ chặn frame 0x100; (2) Outer Priority Inversion: nhiều L-PDU chia sẻ 1 HTH khiến frame thấp chiếm slot. Giải pháp: bật CanMultiplexedTransmission đúng chuẩn, hoặc tách riêng FullCAN HTH cho các ID ưu tiên cao.',
    },
    {
      title: 'Bẫy #2: Không bao giờ đổi Baudrate hoặc Wakeup bừa bãi khi Controller đang STARTED',
      severity: 'warn',
      swsRef: 'SWS_Can_00256',
      detail:
        'Các chuyển đổi trạng thái phải tuân theo đồ thị State Machine nghiêm ngặt (mục 7.3). Chuyển trạng thái sai (ví dụ gọi CAN_CS_SLEEP trực tiếp từ STARTED mà không qua STOPPED) sẽ kích hoạt DET CAN_E_TRANSITION (0x06) và trả E_NOT_OK.',
    },
    {
      title: 'Bẫy #3: Polling vs Interrupt — Quên cấu hình CanMainFunctionRWPeriods làm mất TxConfirm/Rx',
      severity: 'warn',
      swsRef: 'SWS_Can_00444',
      detail:
        'Mỗi controller / HOH có thể chọn INTERRUPT hoặc POLLING (CanTxProcessing / CanRxProcessing / CanBusoffProcessing / CanWakeupProcessing). Nếu chọn POLLING mà OS Schedule Table không gọi Can_MainFunction_Read() / Can_MainFunction_Write(), CanIf sẽ không bao giờ nhận được RxIndication hay TxConfirmation!',
    },
    {
      title: 'Bẫy #4: CAN_E_DATALOST (Runtime Error 0x01) — Đọc Rx FIFO chậm hơn tốc độ bus',
      severity: 'info',
      swsRef: 'SWS_Can_91020',
      detail:
        'Khi bus CAN chạy 500kbps/FD 5Mbps burst frame ngắn liên tiếp mà Rx Polling chu kỳ quá chậm hoặc ISR bị che ngắt quá lâu bởi tác vụ khác, hardware Rx FIFO bị ghi đè → CanDrv báo Runtime Error CAN_E_DATALOST (0x01).',
    },
  ],
  functionalTopics: [
    {
      id: 'can-sm',
      title: 'Driver & CAN Controller State Machine (4 trạng thái)',
      swsIds: ['SWS_Can_91013', 'SWS_Can_00256', 'SWS_Can_00259', 'SWS_Can_00404'],
      pageRange: 'Ch. 7.2–7.3 (p.29–37)',
      explanation:
        'CanDrv có 2 máy trạng thái: Driver state (CAN_UNINIT ↔ CAN_READY) và State Machine cho từng CAN Controller (UNINIT, STOPPED, STARTED, SLEEP).',
      keyRules: [
        'Sau Can_Init() [SWS_Can_00259]: tất cả CAN Controller chuyển sang trạng thái CAN_CS_STOPPED.',
        'STARTED ↔ STOPPED: Cho phép truyền/nhận trên bus ở STARTED; dừng truyền/nhận ở STOPPED (cũng là trạng thái khi Bus-Off tự động chuyển về).',
        'STOPPED ↔ SLEEP: Chuyển xuống chế độ tiết kiệm năng lượng (những MCU không hỗ trợ HW sleep giả lập trạng thái logic và vẫn giữ HW ở STOPPED theo [SWS_Can_00258]).',
        'CAN_CS_STARTED không thể nhảy thẳng sang CAN_CS_SLEEP (phải qua CAN_CS_STOPPED) → vi phạm sẽ báo CAN_E_TRANSITION.',
      ],
      configTieIn: 'CanControllerActivation + Can_SetControllerMode()',
    },
    {
      id: 'can-tx-rx',
      title: 'L-PDU Transmission, Data Consistency & Priority Inversion',
      swsIds: ['SWS_Can_00233', 'SWS_Can_00277', 'SWS_Can_00401', 'SWS_Can_00402', 'SWS_Can_00039'],
      pageRange: 'Ch. 2.1 & 7.5–7.6 (p.17–19, 39–43)',
      explanation:
        'Can_Write() ghi frame vào hardware mailbox. Phần cứng và driver phải bảo đảm tính toàn vẹn dữ liệu (không rách payload khi đang đọc/ghi) và tránh đảo ngược ưu tiên.',
      keyRules: [
        'Nếu HTH rảnh: ghi CAN ID, DLC, SduData và lưu lại PduInfo->swPduHandle rồi kích phát, trả E_OK.',
        'Nếu HTH bận: trả CAN_BUSY (0x02) [SWS_Can_00039] — không được chặn (blocking wait) trong Can_Write().',
        'Multiplexed Transmission [SWS_Can_00277 / 00401]: 1 HTH có thể ánh xạ tới nhiều HW Tx buffers vật lý để tăng thông lượng mà phần cứng vẫn xét arbitration theo CAN ID.',
        'L-PDU Callout (<LPDU_CalloutName> [SWS_Can_00212]): cho phép người dùng chèn hook kiểm tra/lọc thô ngay khi nhận Rx trước khi đẩy lên CanIf.',
      ],
      configTieIn: 'CanHardwareObject (CanObjectType: TRANSMIT / RECEIVE, CanHwObjectCount, CanMultiplexedTransmission)',
    },
    {
      id: 'can-mainfunctions',
      title: 'Interrupt vs Polling & 5 Scheduled MainFunctions',
      swsIds: ['SWS_Can_00444', 'SWS_Can_00031', 'SWS_Can_00108', 'SWS_Can_00109', 'SWS_Can_00112'],
      pageRange: 'Ch. 7.9 & 8.5 (p.45–46, 78–80)',
      explanation:
        'CanDrv hỗ trợ linh hoạt chế độ Interrupt hoặc Polling độc lập cho từng nhóm sự kiện để cân bằng độ trễ ISR và tải CPU.',
      keyRules: [
        'Can_MainFunction_Write(): Poll cờ Tx hoàn tất và gọi CanIf_TxConfirmation().',
        'Can_MainFunction_Read(): Poll cờ Rx mailbox/FIFO và gọi CanIf_RxIndication().',
        'Can_MainFunction_BusOff(): Poll trạng thái Bus-Off của phần cứng và gọi CanIf_ControllerBusOff().',
        'Can_MainFunction_Wakeup(): Poll sự kiện Wakeup và báo EcuM_SetWakeupEvent().',
        'Can_MainFunction_Mode(): Hoàn tất chuyển đổi mode bất đồng bộ và gọi CanIf_ControllerModeIndication().',
      ],
      configTieIn: 'CanTxProcessing / CanRxProcessing / CanBusoffProcessing / CanWakeupProcessing (INTERRUPT / POLLING)',
    },
    {
      id: 'can-timestamp-xl',
      title: 'Hardware Timestamping (CiA 603), CAN FD & CAN XL Extension',
      swsIds: ['SWS_Can_00517', 'SWS_Can_00525', 'SWS_Can_00529', 'SWS_Can_00416'],
      pageRange: 'Ch. 7.11, 7.13–7.14 & 10.2.12–18 (p.46–50, 123–136)',
      explanation:
        'R25-11 chuẩn hóa đo dấu thời gian phần cứng theo CiA 603 (độ phân giải 1 ns đến 1 µs, bộ đếm free-running 32-bit khuyến nghị) cùng cấu hình CAN FD và CAN XL đầy đủ.',
      keyRules: [
        'CanGlobalTimeSupport kích hoạt bộ API Can_GetCurrentTime, Can_EnableEgressTimeStamp, Can_GetEgressTimeStamp, Can_GetIngressTimeStamp.',
        'CAN FD cần cấu hình riêng CanControllerFdBaudrateConfig (Data phase baudrate, TDC offset, SSP).',
        'CAN XL bổ sung CanXLGeneral, CanXLController, CanXLHardwareObject, CanXLHwFilter, CanXLBaudrateConfig và Egress/Ingress FIFO cho tunneling Ethernet.',
      ],
      configTieIn: 'CanControllerFdBaudrateConfig, CanXLController, CanGlobalTimeSupport',
    },
  ],
  apis: [
    { name: 'Can_Init', swsId: 'SWS_Can_00284', serviceId: '0x00', syntax: 'void Can_Init ( const Can_ConfigType* Config )', syncAsync: 'Synchronous', reentrancy: 'Non Reentrant', category: 'Init/Control', notes: 'Khởi tạo CAN Hardware Unit, cài đặt baudrate ban đầu và đặt tất cả controller về CAN_CS_STOPPED.', page: 56 },
    { name: 'Can_DeInit', swsId: 'SWS_Can_00177', serviceId: '0x10', syntax: 'void Can_DeInit ( void )', syncAsync: 'Synchronous', reentrancy: 'Non Reentrant', category: 'Init/Control', notes: 'Hủy khởi tạo CanDrv; yêu cầu không có controller nào đang ở CAN_CS_STARTED.', page: 57 },
    { name: 'Can_SetBaudrate', swsId: 'SWS_BSW_00152', serviceId: '0x0f', syntax: 'Std_ReturnType Can_SetBaudrate ( uint8 Controller, uint16 BaudRateConfigID )', syncAsync: 'Synchronous', reentrancy: 'Reentrant for different Controllers', category: 'Init/Control', notes: 'Đổi baudrate (chỉ thực hiện khi controller đang ở CAN_CS_STOPPED nếu cần reset controller).', page: 58 },
    { name: 'Can_SetControllerMode', swsId: 'SWS_Can_00256', serviceId: '0x03', syntax: 'Std_ReturnType Can_SetControllerMode ( uint8 Controller, Can_ControllerStateType Transition )', syncAsync: 'Asynchronous', reentrancy: 'Non Reentrant', category: 'Init/Control', notes: 'Thực hiện chuyển trạng thái controller (STARTED / STOPPED / SLEEP); báo kết quả qua CanIf_ControllerModeIndication.', page: 59 },
    { name: 'Can_DisableControllerInterrupts', swsId: 'SWS_Can_00017', serviceId: '0x04', syntax: 'void Can_DisableControllerInterrupts ( uint8 Controller )', syncAsync: 'Synchronous', reentrancy: 'Reentrant', category: 'Init/Control', notes: 'Tăng biến đếm lồng nhau (nesting counter) và tắt ngắt của controller để bảo vệ critical section.', page: 62 },
    { name: 'Can_EnableControllerInterrupts', swsId: 'SWS_Can_00049', serviceId: '0x05', syntax: 'void Can_EnableControllerInterrupts ( uint8 Controller )', syncAsync: 'Synchronous', reentrancy: 'Reentrant', category: 'Init/Control', notes: 'Giảm nesting counter; khi counter == 0 mới bật lại ngắt phần cứng.', page: 63 },
    { name: 'Can_GetControllerErrorState', swsId: 'SWS_Can_00361', serviceId: '0x11', syntax: 'Std_ReturnType Can_GetControllerErrorState ( uint8 ControllerId, Can_ErrorStateType* ErrorStatePtr )', syncAsync: 'Synchronous', reentrancy: 'Non Reentrant for the same ControllerId', category: 'Init/Control', notes: 'Đọc trạng thái lỗi phần cứng: ERROR_ACTIVE / ERROR_PASSIVE / BUSOFF.', page: 65 },
    { name: 'Can_GetControllerMode', swsId: 'SWS_Can_91005', serviceId: '0x12', syntax: 'Std_ReturnType Can_GetControllerMode ( uint8 Controller, Can_ControllerStateType* ControllerModePtr )', syncAsync: 'Synchronous', reentrancy: 'Non Reentrant', category: 'Init/Control', notes: 'Đọc trạng thái hiện tại (UNINIT / STARTED / STOPPED / SLEEP).', page: 66 },
    { name: 'Can_Write', swsId: 'SWS_Can_00605', serviceId: '0x06', syntax: 'Std_ReturnType Can_Write ( Can_HwHandleType Hth, const Can_PduType* PduInfo )', syncAsync: 'Synchronous', reentrancy: 'Reentrant (thread-safe)', category: 'Tx/Rx Service', notes: 'Ghi L-PDU vào hardware Tx mailbox Hth. Trả E_OK, E_NOT_OK hoặc CAN_BUSY (0x02).', page: 74 },
    { name: 'Can_MainFunction_Write', swsId: 'SWS_Can_00444', serviceId: '0x01', syntax: 'void Can_MainFunction_Write ( void )', syncAsync: 'Synchronous', reentrancy: 'Non Reentrant', category: 'Scheduled', notes: 'Polling xác nhận truyền và gọi CanIf_TxConfirmation().', page: 78 },
    { name: 'Can_MainFunction_Read', swsId: 'SWS_Can_00031', serviceId: '0x08', syntax: 'void Can_MainFunction_Read ( void )', syncAsync: 'Synchronous', reentrancy: 'Non Reentrant', category: 'Scheduled', notes: 'Polling nhận frame và gọi CanIf_RxIndication().', page: 78 },
    { name: 'Can_MainFunction_BusOff', swsId: 'SWS_Can_00108', serviceId: '0x09', syntax: 'void Can_MainFunction_BusOff ( void )', syncAsync: 'Synchronous', reentrancy: 'Non Reentrant', category: 'Scheduled', notes: 'Polling phát hiện Bus-Off và gọi CanIf_ControllerBusOff().', page: 79 },
    { name: 'Can_MainFunction_Mode', swsId: 'SWS_Can_00112', serviceId: '0x0c', syntax: 'void Can_MainFunction_Mode ( void )', syncAsync: 'Synchronous', reentrancy: 'Non Reentrant', category: 'Scheduled', notes: 'Polling chuyển mode và gọi CanIf_ControllerModeIndication().', page: 80 },
  ],
  errors: [
    { kind: 'Development', code: 'CAN_E_PARAM_POINTER', value: '0x01', condition: 'Con trỏ NULL truyền vào API', swsId: 'SWS_Can_91019' },
    { kind: 'Development', code: 'CAN_E_PARAM_HANDLE', value: '0x02', condition: 'Hth/Hrh không hợp lệ', swsId: 'SWS_Can_91019' },
    { kind: 'Development', code: 'CAN_E_PARAM_DATA_LENGTH', value: '0x03', condition: 'Độ dài dữ liệu vượt quá giới hạn cho phép (ví dụ > 8 với Classic CAN hoặc > 64 với FD)', swsId: 'SWS_Can_91019' },
    { kind: 'Development', code: 'CAN_E_PARAM_CONTROLLER', value: '0x04', condition: 'Controller ID không tồn tại', swsId: 'SWS_Can_91019' },
    { kind: 'Development', code: 'CAN_E_UNINIT', value: '0x05', condition: 'Gọi API khi CanDrv chưa khởi tạo', swsId: 'SWS_Can_91019' },
    { kind: 'Development', code: 'CAN_E_TRANSITION', value: '0x06', condition: 'Chuyển trạng thái Controller không hợp lệ (ví dụ STARTED → SLEEP)', swsId: 'SWS_Can_91019' },
    { kind: 'Development', code: 'CAN_E_PARAM_BAUDRATE', value: '0x07', condition: 'BaudRateConfigID không hợp lệ', swsId: 'SWS_Can_91019' },
    { kind: 'Development', code: 'CAN_E_INIT_FAILED', value: '0x09', condition: 'Khởi tạo cấu hình thất bại', swsId: 'SWS_Can_91019' },
    { kind: 'Development', code: 'CAN_E_PARAM_LPDU', value: '0x0A', condition: 'L-PDU ID không hợp lệ', swsId: 'SWS_Can_91019' },
    { kind: 'Runtime', code: 'CAN_E_DATALOST', value: '0x01', condition: 'Khung CAN nhận được bị mất do tràn phần cứng Rx FIFO/Mailbox trước khi đọc kịp', swsId: 'SWS_Can_91020' },
  ],
  containers: [
    { name: 'CanGeneral', parent: 'Can', multiplicity: '1', keyParams: ['CanDevErrorDetect', 'CanMultiplexedTransmission', 'CanTimeoutDuration', 'CanGlobalTimeSupport', 'CanLPduReceiveCalloutFunction'], notes: 'Cấu hình chung, hỗ trợ Multiplexed Tx, Timeout vòng chờ HW và CiA 603 Timestamp.', page: 92 },
    { name: 'CanController', parent: 'CanConfigSet', multiplicity: '1..*', keyParams: ['CanControllerId', 'CanControllerActivation', 'CanControllerBaseAddress', 'CanTxProcessing', 'CanRxProcessing', 'CanBusoffProcessing', 'CanWakeupProcessing'], notes: 'Cấu hình từng CAN controller vật lý, chọn INTERRUPT hay POLLING cho từng loại sự kiện.', page: 98 },
    { name: 'CanControllerBaudrateConfig', parent: 'CanController', multiplicity: '1..*', keyParams: ['CanControllerBaudRate', 'CanControllerPropSeg', 'CanControllerSeg1', 'CanControllerSeg2', 'CanControllerSyncJumpWidth'], notes: 'Thông số Bit Timing pha Arbitration (nominal baudrate).', page: 105 },
    { name: 'CanControllerFdBaudrateConfig', parent: 'CanControllerBaudrateConfig', multiplicity: '0..1', keyParams: ['CanControllerFdBaudRate', 'CanControllerTrcvDelayCompensationOffset', 'CanControllerTxBitRateSwitch'], notes: 'Thông số pha Data của CAN FD + bù trễ Transceiver (TDC).', page: 107 },
    { name: 'CanHardwareObject', parent: 'CanConfigSet', multiplicity: '1..*', keyParams: ['CanObjectId', 'CanObjectType (TRANSMIT/RECEIVE)', 'CanHandleType (BASIC/FULL)', 'CanIdType (STANDARD/EXTENDED/MIXED)', 'CanHwObjectCount', 'CanFdPaddingValue'], notes: 'Ánh xạ tới HW Tx/Rx Mailbox/FIFO cụ thể của vi điều khiển.', page: 115 },
    { name: 'CanHwFilter', parent: 'CanHardwareObject', multiplicity: '0..*', keyParams: ['CanHwFilterCode', 'CanHwFilterMask'], notes: 'Bộ lọc phần cứng (Acceptance Code & Mask) gắn trên HRH để giảm ngắt Rx không cần thiết.', page: 120 },
    { name: 'CanXLController / CanXLHardwareObject', parent: 'CanConfigSet', multiplicity: '0..*', keyParams: ['CanXLBaudrateConfig', 'CanXLEthEgressFifo', 'CanXLEthIngressFifo'], notes: 'Mở rộng cho CAN XL và đóng gói Ethernet frame trên bus CAN XL.', page: 124 },
  ],
};
