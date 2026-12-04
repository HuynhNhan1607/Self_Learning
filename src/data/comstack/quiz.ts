import type { QuizQuestion } from './types';

export const COMSTACK_QUIZ: QuizQuestion[] = [
  {
    id: 'q1-com-init-stopped',
    module: 'COM',
    difficulty: 'Intermediate',
    question:
      'Sau khi hệ thống gọi Com_Init(&ComConfig), ứng dụng gọi Com_SendSignal() cho một I-PDU PERIODIC nhưng không thấy bất kỳ frame nào ra bus dù CanController đã STARTED. Nguyên nhân kinh điển nhất theo spec COM là gì?',
    options: [
      'Com_MainFunctionTx() không hoạt động khi không gọi Com_TriggerIPDUSend() trước.',
      'Mặc định sau Com_Init, tất cả các I-PDU Group đều ở trạng thái STOPPED ([SWS_Com_00444]); cần gọi Com_IpduGroupStart() (thường do BswM/CanSM kích hoạt).',
      'ComTransferProperty = PENDING không bao giờ gửi được trong mode PERIODIC.',
      'PduR tự động drop tất cả I-PDU cho đến khi nhận được 1 frame Rx đầu tiên.',
    ],
    correctIndex: 1,
    explanation:
      'Theo [SWS_Com_00444] và mục 7.4 của AUTOSAR_CP_SWS_COM, mọi I-PDU group mặc định bị dừng sau Com_Init. Phải gọi Com_IpduGroupStart(IpduGroupId, initialize) — trong ECU thực tế do BswM thực hiện khi ComM chuyển sang FULL_COMMUNICATION.',
    swsRefs: ['SWS_Com_00444', 'SWS_Com_91001'],
    specTarget: { docId: 'com', page: 52 },
  },
  {
    id: 'q2-com-rx-order',
    module: 'COM',
    difficulty: 'Senior',
    question:
      'Theo [SWS_Com_00396], khi nhận một I-PDU có signal cấu hình đầy đủ tính năng, thứ tự xử lý nào sau đây là ĐÚNG tuyệt đối?',
    options: [
      'Notification → Reception filtering → Endianness conversion → Check update-bits',
      'Reset I-PDU DM timer → Check update-bits → Endianness & sign extension → Data invalidation → Reception filtering → Reset signal DM timer → Notification',
      'Check update-bits → Data invalidation → Endianness conversion → Reset I-PDU DM timer → Notification',
      'Reception filtering → Reset signal DM timer → Endianness conversion → Check update-bits',
    ],
    correctIndex: 1,
    explanation:
      '[SWS_Com_00396] quy định chặt chẽ trình tự 7 bước: (1) reset Rx DM timer của I-PDU → (2) check update-bits → (3) chuyển đổi endianness & sign extension → (4) data invalidation → (5) reception filtering → (6) reset Rx DM timer của signal → (7) notification. Ví dụ: phải check update-bit trước mới biết signal có mới được sender cập nhật hay không; phải chuyển endianness xong mới so sánh được giá trị invalidation và filter!',
    swsRefs: ['SWS_Com_00396'],
    specTarget: { docId: 'com', page: 89 },
  },
  {
    id: 'q3-can-priority-inversion',
    module: 'CanDrv & CanIf',
    difficulty: 'Architect',
    question:
      'Một ECU có CAN ID 0x100 (rất gấp) và 0x450 (chậm) dùng chung 1 HTH (BasicCAN) trong CAN Controller chỉ có 1 hardware Tx mailbox. Tại t=0, 0x450 đang nằm trong mailbox chờ bus rảnh (bus đang bận bởi frame khác). Tại t=1ms, 0x100 được gửi xuống. Nếu không có cơ chế xử lý, hiện tượng gì xảy ra và giải pháp chuẩn AUTOSAR là gì?',
    options: [
      'Inner Priority Inversion — 0x450 chiếm giữ mailbox khiến 0x100 phải đợi (hoặc bị rớt nếu không có CanIfTxBuffer sắp xếp theo CAN ID, hoặc nên tách Dedicated FullCAN HTH cho 0x100 / bật CanMultiplexedTransmission).',
      'Outer Priority Inversion — chỉ xảy ra khi dùng FullCAN.',
      'CAN Controller tự động ghi đè 0x100 lên thanh ghi đang chứa 0x450.',
      'Can_Write trả về E_NOT_OK và báo DET CAN_E_PARAM_HANDLE.',
    ],
    correctIndex: 0,
    explanation:
      'Chương 2.1 và 7.5.1 của AUTOSAR_CP_SWS_CANDriver mô tả rõ bài toán Priority Inversion (Inner & Outer). Khi HTH đang bận, Can_Write trả CAN_BUSY (0x02) [SWS_Can_00039]. CanIf phải bật CanIfTxBuffer để xếp hàng theo CAN ID ưu tiên (ID nhỏ hơn gửi trước), hoặc tách riêng FullCAN HTH / dùng Multiplexed Transmission cho các frame độ ưu tiên cao.',
    swsRefs: ['SWS_Can_00277', 'SWS_Can_00039', 'SWS_CANIF_00066'],
    specTarget: { docId: 'can', page: 17 },
  },
  {
    id: 'q4-canidtype-msb',
    module: 'CanDrv',
    difficulty: 'Senior',
    question:
      'Khi kiểm tra biến Can_IdType id = 0x40000123 truyền vào Can_Write() hoặc nhận trong CanIf_RxIndication(), giá trị 0x40000123 có ý nghĩa chính xác là gì theo [SWS_Can_00416]?',
    options: [
      'Extended CAN 2.0 frame với ID 0x123.',
      'Standard CAN FD frame với 11-bit CAN ID 0x123 (vì 2 bit MSB [31:30] = 01).',
      'Extended CAN FD frame với ID 0x123.',
      'Giá trị lỗi vì CAN ID chỉ tối đa 0x1FFFFFFF.',
    ],
    correctIndex: 1,
    explanation:
      'Theo [SWS_Can_00416], 2 bit cao nhất (bit 31..30) của Can_IdType (uint32) mã hóa loại frame: 00 = Standard CAN, 01 = Standard CAN FD (0x40000000), 10 = Extended CAN (0x80000000), 11 = Extended CAN FD (0xC0000000). Vậy 0x40000123 là Standard CAN FD frame có ID 0x123.',
    swsRefs: ['SWS_Can_00416'],
    specTarget: { docId: 'can', page: 52 },
  },
  {
    id: 'q5-canif-pdumode',
    module: 'CanIf',
    difficulty: 'Senior',
    question:
      'Trong chế độ CANIF_TX_OFFLINE_ACTIVE (dùng khi kiểm thử hoặc mô phỏng không phát ra bus), CanIf xử lý lệnh CanIf_Transmit() như thế nào?',
    options: [
      'Gọi Can_Write() xuống bus bình thường nhưng tắt ngắt Rx.',
      'Từ chối gửi, trả E_NOT_OK và báo Runtime Error CANIF_E_STOPPED.',
      'Không gọi Can_Write() xuống CanDrv nhưng vẫn gọi TxConfirmation giả lập lên tầng trên để duy trì luồng xác nhận, đồng thời vẫn nhận Rx bình thường.',
      'Chỉ cho phép gửi các frame Network Management (CanNm).',
    ],
    correctIndex: 2,
    explanation:
      'Mục 7.19.2 và [SWS_CANIF_00137] định nghĩa 4 chế độ CanIf_PduModeType: CANIF_OFFLINE (tắt cả Rx/Tx), CANIF_TX_OFFLINE (chỉ nghe Rx, không phát), CANIF_TX_OFFLINE_ACTIVE (nhận Rx bình thường, giả lập TxConfirmation mà không truyền xuống CanDrv), và CANIF_ONLINE (đầy đủ).',
    swsRefs: ['SWS_CANIF_00137', 'SWS_CANIF_00072'],
    specTarget: { docId: 'canif', page: 59 },
  },
  {
    id: 'q6-pdur-sw-id',
    module: 'PduR',
    difficulty: 'Intermediate',
    question:
      'Khi tích hợp Com, PduR và CanIf, tại sao cùng một I-PDU tên "VehStatus" lại có TxPduId ở COM là 2, ở PduR Dest là 5, còn ở CanIf là 5 (hoặc khác)? Và khi CanIf_TxConfirmation(CanTxPduId) được CanDrv gọi, CanDrv lấy CanTxPduId đó từ đâu?',
    options: [
      'CanDrv tra ngược CAN ID trong ROM để đoán ra CanTxPduId.',
      'CanIf truyền CanTxPduId vào trường swPduHandle của Can_PduType trong Can_Write(); CanDrv phải lưu lại swPduHandle đó cho HTH và trả nguyên vẹn lại khi gọi CanIf_TxConfirmation(swPduHandle).',
      'PduIdType bắt buộc phải giống hệt nhau trên mọi module BSW trong toàn ECU.',
      'Com_TxConfirmation tự đọc thẳng thanh ghi CAN Controller.',
    ],
    correctIndex: 1,
    explanation:
      'Mỗi module đánh số PduIdType cục bộ (0..N-1). Khi CanIf gọi Can_Write(Hth, &canPdu), CanIf điền CanIfTxPduId vào canPdu.swPduHandle ([SWS_Can_00415]). CanDrv lưu swPduHandle gắn với HTH và trả lại đúng giá trị đó trong CanIf_TxConfirmation(CanTxPduId).',
    swsRefs: ['SWS_Can_00415', 'SWS_CANIF_00884', 'SWS_PduR_00365'],
    specTarget: { docId: 'can', page: 52 },
  },
  {
    id: 'q7-com-triggered-change',
    module: 'COM',
    difficulty: 'Senior',
    question:
      'Theo [SWS_Com_00762], thuộc tính ComTransferProperty = TRIGGERED_ON_CHANGE và TRIGGERED_ON_CHANGE_WITHOUT_REPETITION KHÔNG được hỗ trợ cho trường hợp nào sau đây?',
    options: [
      'Mọi signal có kiểu UINT8_N.',
      'Các signal hoặc group signal có ComBitSize cấu hình bằng 0.',
      'Các signal nằm trong I-PDU có ComTxModeMode = MIXED.',
      'Các signal có kích thước lớn hơn 8 bit.',
    ],
    correctIndex: 1,
    explanation:
      'Theo đúng nguyên văn [SWS_Com_00762] (AUTOSAR_CP_SWS_COM trang 39): COM không hỗ trợ TRIGGERED_ON_CHANGE và TRIGGERED_ON_CHANGE_WITHOUT_REPETITION cho các signal và group signal có ComBitSize = 0. Ngược lại, thuộc tính này ĐƯỢC hỗ trợ cho mọi kiểu dữ liệu có kích thước > 0, kể cả mảng byte UINT8_N.',
    swsRefs: ['SWS_Com_00762', 'SWS_Com_00734'],
    specTarget: { docId: 'com', page: 39 },
  },
  {
    id: 'q8-busoff-state',
    module: 'CanDrv',
    difficulty: 'Senior',
    question:
      'Khi phần cứng CAN Controller rơi vào trạng thái Bus-Off, trạng thái Can_ControllerStateType của nó bên trong CanDrv theo mục 7.3.6 sẽ chuyển thành gì trước khi CanSM can thiệp?',
    options: [
      'Vẫn giữ nguyên CAN_CS_STARTED.',
      'Tự động chuyển sang CAN_CS_STOPPED và gọi CanIf_ControllerBusOff(ControllerId).',
      'Tự động chuyển sang CAN_CS_SLEEP.',
      'Chuyển về CAN_CS_UNINIT và yêu cầu gọi lại Can_Init().',
    ],
    correctIndex: 1,
    explanation:
      'Theo mục 7.3.6 của AUTOSAR_CP_SWS_CANDriver, khi Bus-Off xảy ra, CAN Controller tự chuyển sang trạng thái CAN_CS_STOPPED (logic không truyền thêm frame) và CanDrv thông báo CanIf_ControllerBusOff(). Sau đó CanSM mới điều khiển quá trình phục hồi bằng cách gọi lại CanIf_SetControllerMode(CAN_CS_STARTED).',
    swsRefs: ['SWS_Can_91013', 'SWS_Can_00108'],
    specTarget: { docId: 'can', page: 35 },
  },
  {
    id: 'q9-diag-error-classes',
    module: 'DiagStack · Det/Dem',
    difficulty: 'Senior',
    question:
      'Theo bảng Error Classification Summary trong AUTOSAR_CP_EXP_LayeredSoftwareArchitecture (Doc ID 53 · R25-11 trang 165), sự khác biệt cốt lõi giữa Runtime Error và Development Error là gì?',
    options: [
      'Development Error luôn bật trong code thương mại còn Runtime Error bị tắt ở bản Release.',
      'Development Error có thể tắt theo từng module qua switch DevErrorDetect (dùng lúc phát triển, ngắt luồng), còn Runtime Error luôn bật trong mọi vòng đời kể cả Production (báo qua Det_ReportRuntimeError và luồng vẫn chạy tiếp).',
      'Runtime Error được lưu vào bộ nhớ NvM thông qua Dem_SetEventStatus.',
      'Cả hai đều là tên gọi khác của Production Error.',
    ],
    correctIndex: 1,
    explanation:
      'Bảng Error Classification Summary (Doc ID 53 trang 165) phân biệt rõ: Development Error chỉ dùng ở giai đoạn phát triển (tắt được bằng DevErrorDetect, dừng luồng khi xảy ra); Runtime Error luôn bật ở mọi vòng đời kể cả production (Det_ReportRuntimeError, luồng tiếp tục); Production Error mới là lỗi lưu vào Event Memory của Dem qua Dem_SetEventStatus().',
    swsRefs: ['DocID53_p165'],
    specTarget: { docId: 'layered-arch', page: 154 },
  },
  {
    id: 'q10-diag-pdur-tp-multicast',
    module: 'DiagStack · PduR TP',
    difficulty: 'Architect',
    question:
      'Theo [SWS_PduR_00872], trong một phiên truyền Transport Protocol đa đích (Multicast TP), nếu một nhánh đích gọi PduR_<LoTp>CopyTxData() yêu cầu dữ liệu mà nhánh đó đã đọc vượt quá chỉ số đọc (read index) hiện tại của buffer tầng trên (ví dụ Dcm), PduR phải trả về giá trị gì?',
    options: [
      'BUFREQ_E_NOT_OK và hủy toàn bộ phiên multicast.',
      'BUFREQ_OK với độ dài 0.',
      'BUFREQ_E_BUSY để module TP thử lại sau khi các nhánh đồng bộ.',
      'E_NOT_OK.',
    ],
    correctIndex: 2,
    explanation:
      'Theo đúng [SWS_PduR_00872] (AUTOSAR_CP_SWS_PDURouter trang 48), PduR phải theo dõi số byte đã truyền của từng nhánh đích trong multicast TP và trả về BUFREQ_E_BUSY cho nhánh nào đi trước chỉ số đọc hiện hành của buffer tầng trên.',
    swsRefs: ['SWS_PduR_00872', 'SWS_PduR_00518'],
    specTarget: { docId: 'pdur', page: 48 },
  },
  {
    id: 'q11-diag-uds-suppress',
    module: 'DiagStack · UDS 14229',
    difficulty: 'Senior',
    question:
      'Tester gửi request `10 83` (DiagnosticSessionControl với Bit 7 = 1 trên Sub-Function), nhưng ECU đang ở trạng thái không hỗ trợ Extended Session hoặc sai độ dài. Hành vi đúng chuẩn ISO 14229 trên Physical Addressing là gì?',
    options: [
      'Im lặng không trả lời vì Bit 7 (suppressPosRspMsgIndicationBit) = 1.',
      'Vẫn PHẢI gửi Negative Response `7F 10 <NRC>` vì Bit 7 chỉ ẩn Positive Response (`0x50`), không bao giờ ẩn Negative Response.',
      'Trả về `50 03` thay vì `50 83`.',
      'Reset ECU ngay lập tức.',
    ],
    correctIndex: 1,
    explanation:
      'Theo quy tắc UDS Sub-Function Byte (ISO 14229-1), Bit 7 = 1 chỉ yêu cầu ẩn Positive Response (suppressPosRspMsgIndicationBit). Negative Response luôn được gửi bất kể Bit 7 (chỉ trừ các NRC như 0x11, 0x12, 0x31, 0x7E, 0x7F khi gửi bằng Functional Addressing 0x7DF).',
    swsRefs: ['ISO14229_SubFunc_Bit7'],
    specTarget: { docId: 'layered-arch', page: 71 },
  },
  {
    id: 'q12-diag-uds-session-reset',
    module: 'DiagStack · UDS 14229',
    difficulty: 'Senior',
    question:
      'Khi ECU chuyển từ Extended Session (0x03) quay về Default Session (0x01) — dù do lệnh `10 01` hay do hết timer S3 — điều gì xảy ra với SecurityAccess (0x27) và CommunicationControl (0x28)?',
    options: [
      'SecurityAccess vẫn mở khóa để tiện nạp flash tiếp.',
      'SecurityAccess tự động khóa lại, CommunicationControl & Periodic Transmission (0x2A) & I/O Control (0x2F) đều bị reset về mặc định.',
      'Chỉ reset SecurityAccess nếu có lỗi DTC.',
      'Dcm tự gọi ECUReset 0x11.',
    ],
    correctIndex: 1,
    explanation:
      'Theo sơ đồ Session Handling chuẩn ISO 14229-1 (2013 & 2020), khi trở về Default Session (qua 10 01 hoặc S3 timeout), ECU phải khóa lại Security (0x27) & Authentication (0x29), tắt Periodic Transmission (0x2A), reset CommunicationControl (0x28), nhả I/O Control (0x2F) và tắt các RoE không lưu bền vững.',
    swsRefs: ['ISO14229_SessionHandling'],
    specTarget: { docId: 'layered-arch', page: 71 },
  },
  {
    id: 'q13-diag-uds-flashing-seq',
    module: 'DiagStack · UDS 14229',
    difficulty: 'Architect',
    question:
      'Trong chuỗi nạp firmware qua UDS (Bootloader), thứ tự chuẩn các dịch vụ sau khi đã vào Programming Session (0x10 02) và mở khóa Security (0x27) là gì, và nếu BlockSequenceCounter trong `0x36` nhảy sai thứ tự thì ECU trả NRC nào?',
    options: [
      '0x36 → 0x34 → 0x37; sai counter trả NRC 0x24 (RSE).',
      '0x34 (RequestDownload) → 0x36 (TransferData, BlockSeq 0x01..0xFF..0x00) → 0x37 (RequestTransferExit); sai BlockSequenceCounter trả NRC 0x73 (WBSC).',
      '0x35 (RequestUpload) → 0x36 → 0x37; sai trả NRC 0x31 (ROOR).',
      '0x2E (WDBI) → 0x36 → 0x14; sai trả NRC 0x72 (GPF).',
    ],
    correctIndex: 1,
    explanation:
      'Chuỗi nạp chuẩn Upload/Download gồm RequestDownload (`0x34`) → TransferData (`0x36` với BlockSequenceCounter bắt đầu 0x01, rollover 0xFF → 0x00) → RequestTransferExit (`0x37`). Nếu sai BlockSequenceCounter, Dcm/Bootloader trả NRC `0x73` (Wrong Block Sequence Counter - WBSC).',
    swsRefs: ['ISO14229_0x34_0x36_0x37'],
    specTarget: { docId: 'pdur', page: 104 },
  },
  {
    id: 'q14-diag-uds-read-no-sub',
    module: 'DiagStack · UDS 14229',
    difficulty: 'Intermediate',
    question:
      'Trong các dịch vụ UDS sau đây, dịch vụ nào KHÔNG có Sub-Function Byte (do đó không hỗ trợ Bit 7 SuppressPositiveResponse)?',
    options: [
      '0x10 (DSC), 0x11 (ER), 0x3E (TP)',
      '0x22 (RDBI), 0x2E (WDBI), 0x14 (ClearDTC), 0x34/0x36/0x37',
      '0x19 (ReadDTCInformation), 0x27 (SecurityAccess)',
      '0x31 (RoutineControl), 0x85 (ControlDTCSetting)',
    ],
    correctIndex: 1,
    explanation:
      'Theo ISO 14229-1, nhóm KHÔNG có Sub-Function Byte (do đó KHÔNG hỗ trợ Bit 7 SuppressPositiveResponse) gồm `$14, $22, $23, $24, $2A, $2E, $2F, $34, $35, $36, $37, $38 (modeOfOperation), $3D, $84`. Nhóm CÓ Sub-Function Byte gồm `$10, $11, $19, $27, $28, $29, $2C, $31, $3E, $83 (rút ở 2020), $85, $86 (+Bit 6 StorageState), $87`.',
    swsRefs: ['ISO14229_SubFunctionServices'],
    specTarget: { docId: 'layered-arch', page: 71 },
  },
  {
    id: 'q15-com-cannm-states',
    module: 'ComStack · CanNm',
    difficulty: 'Senior',
    question:
      'Trong máy trạng thái chuẩn AUTOSAR CanNm, khi một ECU đang ngủ ở Bus-Sleep Mode được đánh thức thụ động bằng `CanNm_PassiveStartUp()` (chưa gọi `CanNm_NetworkRequest()`), ECU sẽ đi qua chuỗi trạng thái nào khi hết `CanNmRepeatMessageTime`?',
    options: [
      'Repeat Message State → Normal Operation State (vẫn phát NM PDU liên tục).',
      'Repeat Message State → Ready Sleep State (dừng phát NM PDU, đếm ngược CanNmTimeoutTime → Prepare Bus-Sleep → Bus-Sleep).',
      'Bus-Sleep Mode → Prepare Bus-Sleep Mode → Normal Operation State.',
      'Nhảy thẳng từ Bus-Sleep vào Ready Sleep mà không qua Repeat Message.',
    ],
    correctIndex: 1,
    explanation:
      'Theo SWS_CanNm, mọi lần vào NM_MODE_NETWORK đều qua Repeat Message State. Nếu chỉ gọi CanNm_PassiveStartUp() mà NetworkRequested vẫn là FALSE, khi hết CanNmRepeatMessageTime ECU sẽ sang Ready Sleep State (ngừng phát NM PDU) và chờ hết CanNmTimeoutTime để rơi xuống Prepare Bus-Sleep.',
    swsRefs: ['SWS_CanNm_00102', 'SWS_CanNm_00128'],
    specTarget: { docId: 'layered-arch', page: 41 },
  },
  {
    id: 'q16-com-cannm-layer',
    module: 'ComStack · CanNm',
    difficulty: 'Architect',
    question:
      'Theo AUTOSAR Layered Software Architecture (Doc ID 53 p.41 & p.177), vị trí và đường truyền của `CanNm` & `Nm` (Generic NM Interface) trong kiến trúc BSW là gì?',
    options: [
      'Là một Stack độc lập hoàn toàn nằm trên PduR giống Dcm.',
      'Thuộc Communication Services Layer (trong ComStack); `Nm` làm dispatcher chung cho ECU còn `CanNm` (per CAN bus) gọi TRỰC TIẾP xuống `CanIf` mà KHÔNG đi qua `PduR`.',
      'Nằm tại tầng MCAL cùng với CanDrv.',
      'Nằm trong Application Layer như một SW-C.',
    ],
    correctIndex: 1,
    explanation:
      'Theo Doc ID 53 p.41, Generic Nm Interface và CanNm nằm ở tầng Communication Services thuộc ComStack (cạnh ComM & CanSM). Khác với COM/Dcm đi qua PduR, CanNm gửi/nhận NM PDU trực tiếp qua CanIf (CanIf_Transmit / CanNm_RxIndication).',
    swsRefs: ['DocID53_p41', 'SWS_CanNm_00072'],
    specTarget: { docId: 'layered-arch', page: 41 },
  },
  {
    id: 'q17-diag-dem-event-conditions',
    module: 'DiagStack · Dem Event',
    difficulty: 'Senior',
    question:
      'Trong cấu hình DemEventParameter, sự khác biệt cốt lõi giữa `DemEnableCondition` và `DemStorageCondition` khi điều kiện đang FALSE là gì?',
    options: [
      'Cả hai đều đóng băng hoàn toàn việc đếm debounce và không đổi bất kỳ bit nào.',
      'Khi EnableCondition = FALSE, Dem bỏ qua hẳn lời gọi SetEventStatus (debounce & status không đổi); còn khi StorageCondition = FALSE, Event vẫn debounce & cập nhật testFailed (FiM vẫn khóa được FID) nhưng bị chặn ghi vào Event Memory / NvM.',
      'EnableCondition chỉ áp dụng cho BSW, còn StorageCondition chỉ áp dụng cho SW-C.',
      'StorageCondition = FALSE tự động xóa DTC đã confirm trước đó.',
    ],
    correctIndex: 1,
    explanation:
      'EnableCondition quyết định monitor có được phép đánh giá Event hay không (FALSE → bỏ qua hoàn toàn). StorageCondition chỉ quyết định kết quả lỗi có được phép lưu vào Event Memory / NvM (Snapshot, Pending/Confirmed) hay không, trong khi đánh giá runtime & FiM vẫn chạy.',
    swsRefs: ['SWS_Dem_EnableCondition', 'SWS_Dem_StorageCondition'],
    specTarget: { docId: 'layered-arch', page: 157 },
  },
  {
    id: 'q18-diag-dem-dtc-mapping',
    module: 'DiagStack · Dem DTC',
    difficulty: 'Intermediate',
    question:
      'Trong ARXML của DEM, thuộc tính `DemDTCRef` bên trong `DemEventParameter` có multiplicity là `0..1`. Nếu một Event cố tình KHÔNG trỏ `DemDTCRef` vào `DemDTC` nào thì điều gì xảy ra?',
    options: [
      'Code sinh ra bị lỗi compile vì mọi Event bắt buộc phải có mã DTC.',
      'Dem vẫn xử lý Event (debounce, Event Status Byte, FiM Function Inhibition), nhưng Event đó không tạo mã DTC lộ ra ngoài cho Tester đọc qua Dcm UDS 0x19.',
      'Dcm tự sinh một mã DTC ngẫu nhiên 3-byte khi nhận 0x19 02.',
      'Event đó tự động biến thành Development Error gửi sang Det.',
    ],
    correctIndex: 1,
    explanation:
      'DemDTCRef có multiplicity 0..1: nhiều Event nội bộ (ví dụ khóa an toàn nội bộ qua FiM hoặc điều phối BswM/SW-C) không cần lộ mã DTC ra gara qua Dcm 0x19, nên chỉ cần cấu hình DemEventParameter mà bỏ trống DemDTCRef.',
    swsRefs: ['SWS_Dem_DemDTCRef'],
    specTarget: { docId: 'layered-arch', page: 157 },
  },
  {
    id: 'q19-diag-dem-evcomb-bits',
    module: 'DiagStack · Dem DTC',
    difficulty: 'Architect',
    question:
      'Khi nhiều Event (Event A & Event B) cùng map vào 1 DemDTC (Event Combination, [Dem441]), giả sử Event A đã test FAILED (0x2F), còn Event B chưa chạy xong test trong cycle hiện tại (bit6 = 1, bit4 = 1). Bit 0 (`testFailed`) và Bit 6 (`testNotCompletedThisOperationCycle`) của DTC tổng hợp bằng bao nhiêu?',
    options: [
      'Bit 0 = 0, Bit 6 = 0',
      'Bit 0 = 1 (vì dùng phép OR) và Bit 6 = 0 (vì Event A đã test xong nên phép AND giữa 0 và 1 bằng 0 — chỉ cần 1 event xong là DTC coi như đã test xong).',
      'Bit 0 = 1 (OR) và Bit 6 = 1 (vì dùng OR giống các bit khác).',
      'Bit 0 = 0 (AND) và Bit 6 = 1 (AND).',
    ],
    correctIndex: 1,
    explanation:
      'Theo [Dem441], 6 bit báo lỗi/trạng thái (0,1,2,3,5,7) dùng phép OR across sub-events, còn 2 bit "NotCompleted" (bit4 testNotCompletedSinceLastClear và bit6 testNotCompletedThisOperationCycle) dùng phép AND! Lưu ý: AND giữa bit6(Event A)=0 và bit6(Event B)=1 cho kết quả 0 — tức chỉ cần ÍT NHẤT 1 sub-event hoàn thành test thì bit NotCompleted của DTC đã về 0 (chỉ giữ = 1 khi TẤT CẢ sub-event đều chưa hoàn thành).',
    swsRefs: ['SWS_Dem_00441'],
    specTarget: { docId: 'layered-arch', page: 157 },
  },
  {
    id: 'q20-diag-dem-recoverable-cycle',
    module: 'DiagStack · Dem Event',
    difficulty: 'Senior',
    question:
      'Thuộc tính `DemEventRecoverableInSameOperationCycle` được đặt thành `FALSE`. Nếu trong cùng một Operation Cycle, Event đã từng chạm `FAILED` (bit1 `testFailedThisOperationCycle = 1`), sau đó điều kiện lỗi hết và SW-C gọi `Dem_SetEventStatus(PASSED)`, trạng thái `testFailed` (bit0) của Event sẽ như thế nào?',
    options: [
      'Bit 0 lập tức về 0 để báo hết lỗi.',
      'Bit 0 vẫn giữ nguyên = 1 trong suốt phần còn lại của Operation Cycle đó (lời gọi PASSED bị Dem bỏ qua cho tới khi sang Operation Cycle mới).',
      'Dem tự động tăng Trip Counter lên Confirmed.',
      'Event bị xóa khỏi NvM.',
    ],
    correctIndex: 1,
    explanation:
      'Khi DemEventRecoverableInSameOperationCycle = FALSE, một khi testFailedThisOperationCycle (bit1) đã set = 1 trong cycle hiện tại, mọi cập nhật hồi phục sang PASSED trong cùng cycle đều bị Dem bỏ qua (latch lỗi cho tới Operation Cycle tiếp theo).',
    swsRefs: ['SWS_Dem_RecoverableInSameOpCycle'],
    specTarget: { docId: 'layered-arch', page: 157 },
  },
];
