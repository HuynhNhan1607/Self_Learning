export interface ScenarioVariantLab {
  scenarioId: string;
  variantTitle: string;
  configA: string;
  configB: string;
  busTimestampCompare: { event: string; variantA: string; variantB: string }[];
  internalTimestampCompare: { call: string; variantA: string; variantB: string }[];
  firstDivergentBoundary: string;
  predictQuestion: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const SCENARIO_VARIANT_LABS: Record<string, ScenarioVariantLab> = {
  'tx-periodic': {
    scenarioId: 'tx-periodic',
    variantTitle: 'Thay đổi thời điểm Rte_Write tương đối so với Com_MainFunctionTx()',
    configA: 'Variant A: Task App_10ms ghi Rte_Write(2450) lúc t = 8 ms; Com_MainFunctionTx chạy lúc t = 10 ms (task order: App trước BSW).',
    configB: 'Variant B: Task App_10ms ghi Rte_Write(2450) lúc t = 12 ms (NGAY SAU Com_MainFunctionTx lúc t = 10 ms).',
    busTimestampCompare: [
      { event: 'Frame #1 (CAN Tx @ ~10.2 ms)', variantA: 'Mang giá trị MỚI 0x0992 (2450)', variantB: 'Vẫn mang giá trị CŨ 0x0000' },
      { event: 'Frame #2 (CAN Tx @ ~20.2 ms)', variantA: 'Giữ giá trị 0x0992', variantB: 'Lần ĐẦU mang giá trị MỚI 0x0992 (+8.2 ms trễ so với lúc ghi!)' },
    ],
    internalTimestampCompare: [
      { call: 'Com_SendSignal() trong App Task', variantA: 't = 8.0 ms (I-PDU buffer = 92 09 ...)', variantB: 't = 12.0 ms (I-PDU buffer = 92 09 ...)' },
      { call: 'PduR_ComTransmit() trong Com_MainFunctionTx', variantA: 't = 10.0 ms → đóng gói ngay 92 09', variantB: 't = 10.0 ms đóng gói bản CŨ; phải đợi tick t = 20.0 ms' },
    ],
    firstDivergentBoundary: 'Ranh giới phân nhánh đầu tiên: Com_MainFunctionTx() tại t = 10 ms khi đọc COM I-PDU RAM Buffer.',
    predictQuestion: 'Với Variant B (ghi lúc t = 12 ms, Com_MainFunctionTx mỗi 10 ms), frame nào trên bus CAN lần đầu mang giá trị mới và khoảng trễ từ lúc ghi đến khi xuất khung là bao lâu?',
    options: [
      'Frame @ ~10.2 ms; trễ 0 ms vì COM tự kích gửi ngay lúc gọi Com_SendSignal().',
      'Frame @ ~20.2 ms; khoảng thời gian từ lúc ghi (12 ms) tới frame đầu tiên mang giá trị mới xấp xỉ 8.2 ms.',
      'Frame @ ~30.2 ms; COM bỏ qua một chu kỳ vì MDT mặc định là 20 ms.',
    ],
    correctIndex: 1,
    explanation:
      'Với PERIODIC + ComTransferProperty=PENDING, Com_SendSignal() chỉ ghi vào RAM buffer. Com_MainFunctionTx lúc 10 ms đã chạy trước thời điểm ghi (12 ms), nên giá trị mới phải chờ lần tick t = 20 ms để chuyển xuống PduR → CanIf → Bus (~20.2 ms, cách lúc ghi ~8.2 ms).',
  },
  'tx-event-tms': {
    scenarioId: 'tx-event-tms',
    variantTitle: 'Gửi đổi giá trị lần 2 nằm BÊN TRONG Minimum Delay Time (MDT = 20 ms)',
    configA: 'Variant A: ComTxIPduMinimumDelayTime = 0 ms (Không giới hạn MDT); đổi signal tại t = 2 ms và t = 7 ms.',
    configB: 'Variant B: ComTxIPduMinimumDelayTime = 20 ms; đổi signal TRIGGERED tại t = 2 ms và đổi tiếp lúc t = 7 ms.',
    busTimestampCompare: [
      { event: 'Bus Frame #1', variantA: 't = 2.3 ms (Giá trị #1)', variantB: 't = 2.3 ms (Giá trị #1 → nạp MDT = 20 ms)' },
      { event: 'Bus Frame #2', variantA: 't = 7.3 ms (Giá trị #2 gửi ngay!)', variantB: 'Bị HOÃN tới t = 22.3 ms mới xuất hiện trên bus (sau Com_MainFunctionTx khi hết MDT)!' },
    ],
    internalTimestampCompare: [
      { call: 'TMS Check + Com_SendSignal() lần 2 (t = 7 ms)', variantA: 'MDT == 0 → gọi ngay PduR_ComTransmit()', variantB: 'MDT > 0 ([SWS_Com_00471]) → set TxRetry flag, KHÔNG gọi PduR lúc t = 7 ms!' },
      { call: 'Com_MainFunctionTx() khi MDT hết (t = 22 ms)', variantA: 'Không cần phát bổ sung', variantB: 'Đẩy giá trị mới nhất từ buffer xuống PduR → CanIf_Transmit()' },
    ],
    firstDivergentBoundary: 'Ranh giới phân nhánh: Trong COM Tx Trigger tại t = 7 ms — MDT timer kiểm tra trước khi gọi PduR_ComTransmit().',
    predictQuestion: 'Ở Variant B (MDT = 20 ms), sự kiện nội bộ nào diễn ra lúc t = 7 ms mà KHÔNG tạo ra frame CAN ngay tại thời điểm đó?',
    options: [
      'TMS chuyển từ DIRECT sang NONE và hủy hoàn toàn giá trị thứ 2.',
      'COM cập nhật RAM buffer với giá trị #2 và đặt cờ chờ gửi lại (Tx deferred) vì MDT còn hiệu lực đến t = 22 ms.',
      'CanIf từ chối bằng CAN_BUSY mặc dù mailbox trống.',
    ],
    correctIndex: 1,
    explanation:
      'Trong Variant B, TMS vẫn đánh giá sang TRUE và buffer COM được cập nhật tại t = 7 ms, nhưng MDT chặn COM gọi PduR_ComTransmit() cho tới khi MDT hết hạn (t = 22 ms).',
  },
  'rx-isr-pipeline': {
    scenarioId: 'rx-isr-pipeline',
    variantTitle: 'So sánh ComSignalProcessing = IMMEDIATE vs DEFERRED với chu kỳ MainFunctionRx = 10 ms',
    configA: 'Variant A: IMMEDIATE — Can_RxISR (t = 3.1 ms) → CanIf → PduR → COM gọi thẳng CbkNotification trong ISR context.',
    configB: 'Variant B: DEFERRED — Can_RxISR (t = 3.1 ms) chỉ copy I-PDU vào Rx Buffer COM và set flag; đợi Com_MainFunctionRx() ở t = 10.0 ms.',
    busTimestampCompare: [
      { event: 'Bus CAN Rx SOF/EOF (Vật lý)', variantA: 't = 3.0 ms (GIỐNG NHAU trên dây CAN!)', variantB: 't = 3.0 ms (GIỐNG NHAU trên dây CAN!)' },
    ],
    internalTimestampCompare: [
      { call: 'Com_RxIndication() trong Rx ISR', variantA: 't = 3.1 ms → gọi ngay Notification', variantB: 't = 3.1 ms → chỉ copy data & set Deferred flag' },
      { call: 'Thời điểm sớm nhất App thấy Notification', variantA: 't ≈ 3.15 ms (trong ISR)', variantB: 't = 10.0 ms (trong Task của Com_MainFunctionRx)' },
    ],
    firstDivergentBoundary: 'Ranh giới phân nhánh: Bên trong Com_RxIndication() (t = 3.1 ms) quyết định gọi callback ngay hay hoãn về Com_MainFunctionRx().',
    predictQuestion: 'Nếu bus trace cho thấy frame đến lúc t = 3.0 ms trong cả hai cấu hình, mốc nào cho phép bạn phân biệt IMMEDIATE vs DEFERRED?',
    options: [
      'Thời điểm CanDrv gọi CanIf_RxIndication() (luôn ~3.05 ms ở cả hai).',
      'Thời điểm Application Notification (hoặc Rte_Read thấy giá trị mới): ~3.15 ms ở IMMEDIATE vs t = 10.0 ms (MainFunctionRx) ở DEFERRED.',
      'CAN ID trên bus tự đổi từ Standard sang Extended.',
    ],
    correctIndex: 1,
    explanation:
      'Toàn bộ phần dưới (CanDrv → CanIf → PduR → vào đầu Com_RxIndication) chạy giống hệt nhau tại ~3.1 ms. Chỉ nhánh rẽ IMMEDIATE vs DEFERRED trong COM làm Application thấy kết quả ở ~3.15 ms hay t = 10.0 ms.',
  },
  'can-busy-buffering': {
    scenarioId: 'can-busy-buffering',
    variantTitle: 'Bật vs Tắt CanIfPublicTxBuffering khi bắn burst 2 frame vào 1 BasicCAN HTH',
    configA: 'Variant A: CanIfPublicTxBuffering = TRUE (Tx Buffer có hàng đợi ưu tiên CAN ID cho HTH_0).',
    configB: 'Variant B: CanIfPublicTxBuffering = FALSE (Không có Tx Buffer; giả định HTH_0 chỉ có 1 mailbox phần cứng đang bận).',
    busTimestampCompare: [
      { event: 'Burst request tại t = 0.0 ms (ID 0x200 đang chiếm HTH_0, thêm ID 0x150)', variantA: 'Bus xuất 0x200 (@0.2ms) rồi tự động nối 0x150 (@0.5ms)', variantB: 'Bus CHỈ thấy 0x200; ID 0x150 biến mất hoàn toàn trên dây!' },
    ],
    internalTimestampCompare: [
      { call: 'CanIf_Transmit(0x150) → Can_Write() trả CAN_BUSY', variantA: 'CanIf xếp hàng 0x150 vào CanIfTxBuffer & TRẢ E_OK cho PduR!', variantB: 'CanIf KHÔNG có buffer → TRẢ E_NOT_OK ngược lên PduR/COM!' },
      { call: 'CanIf_TxConfirmation(0x200)', variantA: 'CanIf lấy 0x150 từ TxBuffer gọi tiếp Can_Write()', variantB: 'Không có gì để xả tiếp' },
    ],
    firstDivergentBoundary: 'Ranh giới phân nhánh: Kết quả trả về của CanIf_Transmit() khi Can_Write() trả CAN_BUSY.',
    predictQuestion: 'Với giả định 1 HTH mailbox đang bận ở Variant B (TxBuffering = FALSE), nhận định nào đúng về danh sách frame & confirmation?',
    options: [
      'Cả 2 request đều được chấp nhận (E_OK) nhưng ID 0x150 bị gửi sau 10 ms.',
      'Request thứ 2 (0x150) nhận E_NOT_OK ngay tại CanIf_Transmit(), trên bus không có 0x150 và không có TxConfirmation cho 0x150.',
      'CanDrv tự tạo buffer RAM ẩn để giữ 0x150.',
    ],
    correctIndex: 1,
    explanation:
      'Theo SWS_CANIF, CanDrv không queue phần mềm; khi Can_Write trả CAN_BUSY mà CanIfPublicTxBuffering=FALSE thì CanIf trả E_NOT_OK ngay cho upper layer.',
  },
  'trigger-transmit': {
    scenarioId: 'trigger-transmit',
    variantTitle: 'Nguồn dữ liệu thay đổi giữa lúc gọi Transmit() và lúc TriggerTransmit() lấy data',
    configA: 'Variant A: Direct Data Provision (Copy lúc Transmit t = 1 ms) — LIN/CAN truyền thống copy SduDataPtr ngay vào buffer dưới.',
    configB: 'Variant B: TriggerTransmit (SduDataPtr = NULL lúc t = 1 ms; tầng dưới kéo data mới qua PduR_TriggerTransmit lúc t = 6 ms).',
    busTimestampCompare: [
      { event: 'Frame trên bus (Tx @ 6.2 ms)', variantA: 'Mang snapshot CŨ tại t = 1 ms (Val = 10)', variantB: 'Mang snapshot MỚI NHẤT tại thời điểm lấy dữ liệu t = 6 ms (Val = 99)!' },
    ],
    internalTimestampCompare: [
      { call: 'Ghi giá trị mới Val = 99 lúc t = 4 ms', variantA: 'Không ảnh hưởng tới PDU đã copy lúc t = 1 ms', variantB: 'Cập nhật nguồn trước thời điểm kéo dữ liệu' },
      { call: 'If_TriggerTransmit() @ t = 6 ms', variantA: 'Không dùng callback TriggerTransmit', variantB: 'Kéo trực tiếp Val = 99 từ COM/CDD vào TX buffer ngay trước khi phát' },
    ],
    firstDivergentBoundary: 'Ranh giới phân nhánh: Thời điểm copy SduData — tại API Transmit() (t=1 ms) hay tại callback TriggerTransmit() (t=6 ms).',
    predictQuestion: 'Nếu nguồn tín hiệu đổi từ 10 → 99 tại t = 4 ms giữa lệnh Transmit (t = 1 ms) và lịch slot bus (t = 6 ms), bus trong chế độ TriggerTransmit sẽ mang byte nào?',
    options: [
      'Mang 10 (bắt buộc đóng băng lúc gọi Transmit).',
      'Mang 99 (dữ liệu được lấy tức thời tại t = 6 ms trong callback PduR_CanIfTriggerTransmit).',
      'Báo DET lỗi độ dài SduLength.',
    ],
    correctIndex: 1,
    explanation:
      'Ý nghĩa cốt lõi của TriggerTransmit (PduR Fig. 9.6 / LIN/Fr/CanIf) là hoãn việc copy payload tới tận sát thời điểm phần cứng/schedule slot chuẩn bị phát.',
  },
  'pdur-gateway': {
    scenarioId: 'pdur-gateway',
    variantTitle: 'Một PDU nguồn đi tới 2 đích qua PduR Routing Table với Handle khác nhau',
    configA: 'Variant A: 1-to-1 Gateway (CAN_Ch0 RxPduId=4 → CanIf Tx CAN_Ch1 DestPdu=21).',
    configB: 'Variant B: 1-to-2 Multicast Gateway (CAN_Ch0 RxPduId=4 → DestA: CanIf CAN_Ch1 TxPdu=21 AND DestB: Local COM RxPdu=9).',
    busTimestampCompare: [
      { event: 'CAN_Ch0 Rx (@ 0 ms) -> CAN_Ch1 Tx (@ +0.15 ms)', variantA: 'Chỉ thấy CAN_Ch1 Tx (CAN ID 0x410)', variantB: 'CAN_Ch1 Tx vẫn phát 0x410 Y HỆT, đồng thời RAM nội bộ COM RxPdu=9 được cập nhật!' },
    ],
    internalTimestampCompare: [
      { call: 'PduR_CanIfRxIndication(SrcHandle = 4)', variantA: 'Gọi 1 hàm CanIf_Transmit(21, Ptr)', variantB: 'Vòng lặp gọi cả CanIf_Transmit(21, Ptr) và Com_RxIndication(9, Ptr) — payload 2 nơi giống hệt nhau!' },
    ],
    firstDivergentBoundary: 'Ranh giới phân nhánh: PduRRoutingDestinations bên trong PduR_PBcfg.c (PduR không sửa payload!).',
    predictQuestion: 'Khi so sánh 2 đích đầu ra ở 1-to-2 PduR I-PDU Gateway (CanIf handle=21 và COM handle=9), phát biểu nào đúng?',
    options: [
      'Payload ở 2 đích giống hệt từng byte (I-PDU level), nhưng Local Handle ID tại CanIf và COM là 2 namespace hoàn toàn khác nhau.',
      'PduR tự nén lại độ dài payload thành nửa số byte cho đích COM.',
      'CanIf đích A bắt buộc dùng cùng số handle=9 với COM.',
    ],
    correctIndex: 0,
    explanation:
      'PduR I-PDU Gateway chuyển nguyên vẹn I-PDU payload [SWS_PduR_00161] nhưng tra bảng để map sang từng DestPduHandleId riêng cho mỗi module đích.',
  },
  'com-signal-gateway': {
    scenarioId: 'com-signal-gateway',
    variantTitle: 'Dịch chuyển ComBitPosition của Signal đích trong I-PDU đích khi Signal Gateway',
    configA: 'Variant A: Src BitPos=0 (Byte 0..1) → Dest Signal giữ BitPos=0 (Byte 0..1 LE).',
    configB: 'Variant B: Src BitPos=0 (Byte 0..1) → Dest Signal đặt tại BitPos=16 (Byte 2..3 LE, 0xFF vào unused areas).',
    busTimestampCompare: [
      { event: 'Dest Bus Frame (giải mã đều cho giá trị VehicleSpeed = 0x05DC = 1500)', variantA: 'DC 05 FF FF FF FF FF FF', variantB: 'FF FF DC 05 FF FF FF FF (khác layout byte, CÙNG giá trị vật lý!)' },
    ],
    internalTimestampCompare: [
      { call: 'Com_MainFunctionRouteSignals()', variantA: 'Unpack bit 0..15 Src → Pack bit 0..15 Dest', variantB: 'Unpack bit 0..15 Src → Pack bit 16..31 Dest (những byte trống điền UnusedAreasDefault=0xFF)' },
    ],
    firstDivergentBoundary: 'Ranh giới phân nhánh: Hàm packing trong Com_MainFunctionRouteSignals() đọc ComBitPosition của Destination Signal.',
    predictQuestion: 'Hai trace bus khác nhau `DC 05 FF FF ...` và `FF FF DC 05 ...` nhưng ECU đích đọc đều ra 1500. Bằng chứng này chứng minh tầng nào đang cấu hình lại layout?',
    options: [
      'PduR I-PDU Gateway (vì PduR biết rõ bit position của từng signal).',
      'AUTOSAR COM Signal Gateway (`ComGwMapping` unpacking từ Src bit 0..15 và re-packing sang Dest bit 16..31).',
      'CanDrv phần cứng tự hoán đổi byte trong mailbox.',
    ],
    correctIndex: 1,
    explanation:
      'Chỉ AUTOSAR COM mới hiểu ranh giới bit của Signal và dịch bit position thông qua Com_MainFunctionRouteSignals() [SWS_Com_00370].',
  },
  'tp-uds-flow': {
    scenarioId: 'tp-uds-flow',
    variantTitle: 'Trễ FlowControl (N_Bs) vs Trễ Dcm xử lý dịch vụ (P2 / NRC 0x78)',
    configA: 'Variant A: Trễ xảy ra giữa FirstFrame (FF) và FlowControl (FC CTS) trên bus (lớp Transport CanTp).',
    configB: 'Variant B: CanTp đã lắp đủ UDS Request lên Dcm xong, nhưng Dcm chờ Flash/NvM lâu quá P2_Server_Max (50 ms).',
    busTimestampCompare: [
      { event: 'Khung xuất hiện trên bus khi quá ngưỡng chờ', variantA: 'Mất hoàn toàn CF tiếp theo; CanTp hủy phiên và báo CanTp_TxConfirmation(E_NOT_OK)', variantB: 'ECU phát UDS frame `7F <SID> 78` (NRC ResponsePending) và kích hoạt timer P2* (5000 ms)!' },
    ],
    internalTimestampCompare: [
      { call: 'Timer đang sở hữu khoảng chờ', variantA: 'Timer N_Bs thuộc CanTp (ISO 15765-2)', variantB: 'Timer P2_Server / P2*_Server thuộc Dcm DSL ([SWS_Dcm])' },
    ],
    firstDivergentBoundary: 'Ranh giới phân nhánh: Trước PduR_CanTpRxIndication(E_OK) (thuộc CanTp N_Bs/N_Cr) hay SAU khi Dcm nhận trọn I-PDU (thuộc Dcm P2/P2*).',
    predictQuestion: 'Trên CAN trace, Tester nhận được `03 7F 2E 78` (NRC 0x78 ResponsePending). Khoảng chờ này thuộc sở hữu timer nào?',
    options: [
      'CanTp timer N_Bs (vì thiếu Flow Control).',
      'Dcm DSL timer P2 / P2* (CanTp đã lắp xong I-PDU và giao cho Dcm rồi).',
      'CanNm TimeoutTimer.',
    ],
    correctIndex: 1,
    explanation:
      'NRC 0x78 do lớp Dcm (DSL) chủ động phát khi DSP xử lý dịch vụ chưa xong trước hạn P2 — hoàn toàn nằm trên tầng Transport CanTp.',
  },
  'busoff-recovery': {
    scenarioId: 'busoff-recovery',
    variantTitle: 'Thay đổi CanSMBorTimeL1 (Short 50 ms vs Slow 1000 ms) và phân biệt Mode Recovery vs Tx Frame đầu tiên',
    configA: 'Variant A: CanSMBorTimeL1 = 50 ms, Tx Confirmation kiểm tra tại t = 50 ms.',
    configB: 'Variant B: CanSMBorTimeL1 = 200 ms (lâu hơn 4 lần trước khi cho CanIf gọi TX_ONLINE trở lại).',
    busTimestampCompare: [
      { event: 'Thời điểm frame Application ĐẦU TIÊN xuất hiện lại trên bus', variantA: 't ≈ 55–65 ms (sau cả recovery state + chu kỳ COM Tx tiếp theo!)', variantB: 't ≈ 205–215 ms' },
    ],
    internalTimestampCompare: [
      { call: 'CanSM chuyển State & mở lại CanIf_SetControllerMode(STARTED) + TX_ONLINE', variantA: 't = 50 ms (Lúc này bus CHƯA nhất thiết có frame nếu COM chưa đến chu kỳ Tx!)', variantB: 't = 200 ms' },
    ],
    firstDivergentBoundary: 'Ranh giới phân nhánh: CanSM_MainFunction() giữ state FULL_COM_RESTART_WAIT (ngắt Tx) theo CanSMBorTimeL1.',
    predictQuestion: 'Tại sao mốc "CanSM mở lại CANIF_ONLINE" (t = 50 ms) không trùng chính xác với timestamp "App frame đầu tiên thấy lại trên bus" (t = 62 ms)?',
    options: [
      'Vì mở lại TX_ONLINE mới cấp phép phát, còn frame thực tế phụ thuộc lịch Com_MainFunctionTx / TxConfirmation tiếp theo.',
      'Vì Bus-off xóa luôn I-PDU trong Flash nên phải nạp lại từ Tester.',
      'Vì CanDrv tự chặn thêm 1 giây nữa.',
    ],
    correctIndex: 0,
    explanation:
      'Phải luôn tách ranh giới chuyển state CanSM/CanIf (`TX_ONLINE` tại t=50 ms) với quan sát vật lý trên bus (t=62 ms khi COM/NM thực sự kích Tx và bus acknowledge thành công).',
  },
  'canfd-canxl': {
    scenarioId: 'canfd-canxl',
    variantTitle: 'So sánh Metadata & Length Fields của CAN FD (24B) vs CAN XL (128B)',
    configA: 'Variant A: CAN FD 24 bytes (SDU 21B → CanDrv pad lên DLC=24B bằng CanFdPaddingValue; bit30 FDF=1 trên Can_IdType).',
    configB: 'Variant B: CAN XL 128 bytes (SDT=0x03 Virtual CAN Bus, AF Acceptance Field, VCID, Sec bit, RRS — cấu trúc `CanXL_PduType` riêng ở CanIf/CanDrv).',
    busTimestampCompare: [
      { event: 'Trường độ dài (Length) & Định danh trên bus', variantA: 'DLC rời rạc {0..8,12,16,20,24,32,48,64}; không có SDT/VCID', variantB: 'DLC 1..2048B liên tục; mang thêm trường SDT (Service Data Type), VCID & AF!' },
    ],
    internalTimestampCompare: [
      { call: 'Biên API giữa CanIf ↔ CanDrv', variantA: 'Can_Write(Hth, &Can_PduType) dùng bit[31:30] của Can_IdType ([SWS_Can_00502] padding ở CanDrv)', variantB: 'CanXL_Write(Hth, &CanXL_PduType) mang thêm CanXL_Params (PriorityId, VCID, SduType, AcceptanceField)' },
    ],
    firstDivergentBoundary: 'Ranh giới phân nhánh: Struct truyền qua biên CanIf → CanDrv (`Can_PduType` vs `CanXL_PduType`).',
    predictQuestion: 'Trong bảng so sánh CAN FD và CAN XL ở AUTOSAR R25-11, metadata nào CHỈ thuộc riêng CAN XL mà CAN FD không có?',
    options: [
      'Bit FDF phân biệt tốc độ Data Phase.',
      'Service Data Unit Type (SDT), Virtual CAN Network ID (VCID) và struct CanXL_PduType.',
      'CRC vật lý trên đường truyền CAN.',
    ],
    correctIndex: 1,
    explanation:
      'CAN FD vẫn dùng struct Can_PduType (mã hóa FDF vào bit 30 của Can_IdType) và padding tại Can_Write [SWS_Can_00502]; còn CAN XL bổ sung SDT/VCID/AF thông qua CanXL_PduType trên CanIf/CanDrv/CanTrcv.',
  },
};
