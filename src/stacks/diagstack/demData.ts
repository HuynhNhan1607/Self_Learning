export type DemAttrCategory =
  | 'DemEventParameter'
  | 'Debounce'
  | 'DemDTC & Mapping'
  | 'DemDTCAttributes & Memory'
  | 'Indicator & Aging'
  | 'APIs & Callbacks';

export interface DemAttributeSpec {
  name: string;
  category: DemAttrCategory;
  container: string;
  multiplicityOrType: string;
  summary: string;
  practicalNote: string;
}

export interface DemWorkflowStep {
  step: string;
  owner: 'BSW / Config' | 'SW-C / App' | 'Integration / Test';
  title: string;
  containerOrApi: string;
  details: string[];
}

export interface DemPresetDtc {
  label: string;
  highByte: number;
  midByte: number;
  ftb: number;
  meaning: string;
}

export interface DemTrapItem {
  title: string;
  severity: 'trap' | 'warn' | 'info';
  scope: string;
  detail: string;
}

export interface DemAppBaseCard {
  id: string;
  title: string;
  badge: string;
  summary: string;
  rules: string[];
}

export interface DemAppIntegrationRow {
  approach: string;
  eventKind: string;
  howToCallDem: string;
  howToCallFim: string;
  prosAndRules: string;
}

export interface DemCodeTemplate {
  id: 'swc-rte' | 'monitor-internal' | 'cdd-direct' | 'callbacks';
  label: string;
  subtitle: string;
  code: string;
}

export interface DemSwsRuleSpec {
  id: string;
  topic: string;
  apiOrParam: string;
  requirement: string;
}

export interface DemUds19Mapping {
  subfunc: string;
  name: string;
  reqBytes: string;
  respBytes: string;
  demSource: string;
  notes: string;
}

export interface DemRtePortSpec {
  portInterface: string;
  kind: 'Client-Server (P/R-Port)' | 'Callback (P-Port on SW-C)' | 'Client-Server / S-R';
  operations: string;
  caller: string;
  purpose: string;
}

export interface DemVerificationCase {
  testId: string;
  area: string;
  procedure: string;
  expectedResult: string;
}

export interface DemCombinedBitRule {
  bit: number;
  name: string;
  op: 'OR' | 'OR+NOT(bit5)' | 'OR+NOT(bit1)';
  rationale: string;
}

export const DEM_EVENT_STATUS_VALUES = [
  {
    enumName: 'DEM_EVENT_STATUS_PASSED',
    value: '0x00',
    debounceEffect: 'Báo monitor đã PASSED trực tiếp (bỏ qua từng bước debounce, đặt counter về PassedThreshold / reset fail).',
    usage: 'Dùng khi monitor tự debounce xong (MonitorInternal) hoặc test 1-shot đã rõ ràng đạt.',
  },
  {
    enumName: 'DEM_EVENT_STATUS_FAILED',
    value: '0x01',
    debounceEffect: 'Báo monitor đã FAILED trực tiếp (nhảy ngay tới FailedThreshold, đặt bit0 testFailed = 1).',
    usage: 'Dùng cho lỗi nghiêm trọng cần chốt ngay (ví dụ mất nguồn cảm biến, checksum ROM sai).',
  },
  {
    enumName: 'DEM_EVENT_STATUS_PREPASSED',
    value: '0x02',
    debounceEffect: 'Giảm debounce counter theo DecrementStepSize (hoặc chạy timer healing). Đạt PassedThreshold mới chốt PASSED.',
    usage: 'Phổ biến nhất trong periodic runnable của SW-C (ví dụ mỗi 10ms) khi tín hiệu bình thường.',
  },
  {
    enumName: 'DEM_EVENT_STATUS_PREFAILED',
    value: '0x03',
    debounceEffect: 'Tăng debounce counter theo IncrementStepSize (hoặc chạy timer fail). Đạt FailedThreshold mới chốt FAILED.',
    usage: 'Phổ biến nhất khi nghi ngờ lỗi nhưng cần lọc nhiễu (glitch, sụt áp tạm thời).',
  },
  {
    enumName: 'DEM_EVENT_STATUS_FDC_THRESHOLD_REACHED',
    value: '0x04',
    debounceEffect: 'Dành cho MonitorInternal: thông báo FDC đã chạm ngưỡng kích hoạt lưu FreezeFrame / Trigger.',
    usage: 'Dùng khi SW-C tự tính Fault Detection Counter (FDC -128..127) và cần đồng bộ ngưỡng Dem.',
  },
];

export const DEM_COMBINED_BIT_RULES: DemCombinedBitRule[] = [
  {
    bit: 0,
    name: 'testFailed',
    op: 'OR',
    rationale: 'Chỉ cần ít nhất 1 sub-event đang FAILED thì DTC tổng phải báo đang lỗi (active).',
  },
  {
    bit: 1,
    name: 'testFailedThisOperationCycle',
    op: 'OR',
    rationale: 'Chỉ cần 1 sub-event từng fail trong chu kỳ vận hành hiện tại.',
  },
  {
    bit: 2,
    name: 'pendingDTC',
    op: 'OR',
    rationale: 'Nếu bất kỳ sub-event nào đang Pending thì DTC tổng ở trạng thái Pending.',
  },
  {
    bit: 3,
    name: 'confirmedDTC',
    op: 'OR',
    rationale: 'Chỉ cần 1 sub-event đủ trip threshold để confirm là DTC tổng được xác nhận.',
  },
  {
    bit: 4,
    name: 'testNotCompletedSinceLastClear',
    op: 'OR+NOT(bit5)',
    rationale:
      '[SWS_Dem_00441] Table 7.3: (OR của bit 4 các sub-event) AND NOT(combined bit 5). Hễ chưa sub-event nào fail (bit5=0) và còn ít nhất 1 sub-event chưa test xong (bit4=1) → combined bit4 = 1 (vd: 0x00 ⊕ 0x50 = 0x50). Nếu có bất kỳ event nào fail (combined bit5=1) → bị ép về 0 (vd: 0x2F ⊕ 0x50 = 0x2F).',
  },
  {
    bit: 5,
    name: 'testFailedSinceLastClear',
    op: 'OR',
    rationale: 'Chỉ cần 1 sub-event từng fail kể từ lần ClearDTC (0x14) gần nhất.',
  },
  {
    bit: 6,
    name: 'testNotCompletedThisOperationCycle',
    op: 'OR+NOT(bit1)',
    rationale:
      '[SWS_Dem_00441] Table 7.3: (OR của bit 6 các sub-event) AND NOT(combined bit 1). Chỉ về 0 khi mọi sub-event đã test xong HOẶC đã có 1 sub-event fail trong cycle hiện tại (combined bit1=1).',
  },
  {
    bit: 7,
    name: 'warningIndicatorRequested',
    op: 'OR',
    rationale: 'Chỉ cần 1 sub-event yêu cầu bật đèn MIL/WIR là DTC tổng yêu cầu bật đèn.',
  },
];

export const DEM_ATTRIBUTES_CATALOG: DemAttributeSpec[] = [
  // DemEventParameter
  {
    name: 'DemEventId',
    category: 'DemEventParameter',
    container: 'DemEventParameter',
    multiplicityOrType: 'uint16 (1..65535, unique)',
    summary: 'ID định danh duy nhất của một Diagnostic Event trong toàn ECU (sinh ra macro DemConf_DemEventParameter_<Name>).',
    practicalNote: 'SW-C dùng qua Rte_Call_Event_<Name>_SetEventStatus; BSW dùng trực tiếp macro DemConf_DemEventParameter_*.',
  },
  {
    name: 'DemEventKind',
    category: 'DemEventParameter',
    container: 'DemEventParameter',
    multiplicityOrType: 'DEM_EVENT_KIND_BSW | DEM_EVENT_KIND_SWC',
    summary: 'Phân loại nguồn báo cáo Event: từ Basic Software (BSW) hay Software Component (SW-C).',
    practicalNote: 'BSW gọi Dem_ReportErrorStatus() (cho phép báo sớm trước khi Dem_Init xong qua queue); SW-C gọi Dem_SetEventStatus() qua RTE.',
  },
  {
    name: 'DemDTCRef',
    category: 'DemEventParameter',
    container: 'DemEventParameter',
    multiplicityOrType: 'Reference [0..1] → DemDTC',
    summary: 'Liên kết Event với một mã DTC cụ thể để lộ ra ngoài qua UDS (Dcm 0x19/0x14).',
    practicalNote: 'Multiplicity là 0..1! Nếu để trống: Event vẫn chạy debounce & kích hoạt FiM/SW-C nội bộ, nhưng KHÔNG tạo DTC ra ngoài Tester.',
  },
  {
    name: 'DemOperationCycleRef',
    category: 'DemEventParameter',
    container: 'DemEventParameter',
    multiplicityOrType: 'Reference [1..1] → DemOperationCycle',
    summary: 'Chọn chu kỳ vận hành (Ignition, Power, Driving Cycle, WarmUp) điều khiển reset bit1/bit6, đếm Trip & Aging.',
    practicalNote: 'Bắt buộc (1..1). Hay dùng DEM_OPCYC_IGNITION hoặc DEM_OPCYC_POWER; trạng thái cycle do BswM/EcuM/SW-C gọi Dem_SetOperationCycleState().',
  },
  {
    name: 'DemEnableConditionGroupRef',
    category: 'DemEventParameter',
    container: 'DemEventParameter',
    multiplicityOrType: 'Reference [0..1] → DemEnableConditionGroup',
    summary: 'Điều kiện tiên quyết để Dem CHẤP NHẬN xử lý báo cáo status của Event (ví dụ: Vbat 9–16V, không cranking).',
    practicalNote:
      'Khi EnableCondition = FALSE: Dem_SetEventStatus() bị bỏ qua (không cập nhật UDS bit). Bộ đếm/timer debounce sẽ TẠM DỪNG (FREEZE) hoặc ĐẶT LẠI 0 (RESET) tùy thuộc tham số DemDebounceBehavior [SWS_Dem_00654].',
  },
  {
    name: 'DemStorageConditionGroupRef',
    category: 'DemEventParameter',
    container: 'DemEventParameter',
    multiplicityOrType: 'Reference [0..1] → DemStorageConditionGroup',
    summary: 'Điều kiện cho phép LƯU Event vào Event Memory (NvM) và cập nhật các bit lưu trữ (Pending/Confirmed/Snapshot).',
    practicalNote: 'Khác EnableCondition: Event vẫn được monitor & debounce (bit0 testFailed vẫn đổi, FiM vẫn khóa được), nhưng KHÔNG ghi vào bộ nhớ lỗi (ví dụ khi xe ở Transport Mode).',
  },
  {
    name: 'DemEventFailureCycleCounterThreshold',
    category: 'DemEventParameter',
    container: 'DemEventParameter (hoặc DemConfirmationThreshold)',
    multiplicityOrType: 'uint8 (1..255)',
    summary: 'Số Operation Cycle liên tiếp bị fail (Trip Counter) cần đạt để Event chuyển từ PendingDTC lên ConfirmedDTC (bit3 = 1).',
    practicalNote: 'Thường = 1 (confirm ngay lần fail đầu) cho lỗi cứng, hoặc = 2/3 (2-trip logic) cho lỗi phát thải OBD để tránh báo giả.',
  },
  {
    name: 'DemEventRecoverableInSameOperationCycle',
    category: 'DemEventParameter',
    container: 'DemEventParameter',
    multiplicityOrType: 'Boolean (TRUE / FALSE)',
    summary: 'Cho phép Event tự hồi phục từ FAILED về PASSED ngay trong CÙNG một Operation Cycle hay không.',
    practicalNote: 'Nếu FALSE: một khi bit1 (testFailedThisOperationCycle) đã lên 1, mọi báo cáo PASSED trong cycle đó bị lờ đi — lỗi chốt tới khi bật khóa lại.',
  },
  {
    name: 'DemEventAvailable',
    category: 'DemEventParameter',
    container: 'DemEventParameter',
    multiplicityOrType: 'Boolean (initial) + Dem_SetEventAvailable()',
    summary: 'Xác định Event có hiện diện trên biến thể xe (variant) đang chạy hay không.',
    practicalNote: 'Khi Dem_SetEventAvailable(EventId, FALSE): Event không thể set status và DTC liên kết (nếu không còn event nào active) sẽ bị ẩn khỏi UDS 0x19!',
  },
  {
    name: 'DemFFPrestorageSupported',
    category: 'DemEventParameter',
    container: 'DemEventParameter',
    multiplicityOrType: 'Boolean (TRUE / FALSE)',
    summary: 'Cho phép gọi Dem_PrestoreFreezeFrame() để chụp sẵn dữ liệu môi trường (tốc độ, Vbat...) tại thời điểm nghi ngờ lỗi.',
    practicalNote: 'Rất hữu ích cho lỗi chớp nhoáng: chụp lúc PREFAILED đầu tiên, nếu sau đó debounce thành FAILED thì dùng luôn bản pre-stored thay vì đợi lúc confirm mới đọc.',
  },
  {
    name: 'DemComponentRef & DemComponentPriority',
    category: 'DemEventParameter',
    container: 'DemEventParameter',
    multiplicityOrType: 'Reference → DemComponent + Priority uint8',
    summary: 'Gắn Event vào cây phụ thuộc phần cứng (Consecutive Fault Suppression): lỗi nguồn/bus ở node cha sẽ chặn báo lỗi giả ở node con.',
    practicalNote: 'Ví dụ: mất nguồn 5V cảm biến (Event cha) → tự động suppress các Event đọc tín hiệu cảm biến (Event con) để gara không thay nhầm cảm biến.',
  },

  // Debounce
  {
    name: 'DemDebounceBehavior',
    category: 'Debounce',
    container: 'DemDebounceCounterBasedClass / DemDebounceTimeBaseClass',
    multiplicityOrType: 'DEM_DEBOUNCE_FREEZE | DEM_DEBOUNCE_RESET',
    summary: 'Quy định hành vi của bộ đếm/timer debounce khi EnableCondition chuyển sang FALSE (hoặc bị disable) [SWS_Dem_00654].',
    practicalNote:
      'FREEZE giữ nguyên giá trị counter/timer đang tích lũy cho tới khi điều kiện thỏa lại; RESET xóa counter/timer về 0 ngay khi EnableCondition = FALSE.',
  },
  {
    name: 'DemDebounceAlgorithmClass',
    category: 'Debounce',
    container: 'DemEventParameter',
    multiplicityOrType: 'Choice: CounterBased | TimeBase | MonitorInternal',
    summary: 'Chọn thuật toán lọc nhiễu trước khi chốt FAILED hoặc PASSED.',
    practicalNote: 'CounterBased phụ thuộc số lần gọi SetEventStatus; TimeBase phụ thuộc thời gian thực (Dem_MainFunction); MonitorInternal do SW-C tự lọc.',
  },
  {
    name: 'DemDebounceCounterIncrementStepSize / DecrementStepSize',
    category: 'Debounce',
    container: 'DemDebounceCounterBasedClass',
    multiplicityOrType: 'uint16 (StepSize)',
    summary: 'Bước tăng khi nhận PREFAILED và bước giảm khi nhận PREPASSED.',
    practicalNote: 'Thường cấu hình Increment > Decrement (ví dụ +3 / -1) để lỗi xuất hiện nhanh nhưng cần thời gian ổn định lâu hơn mới hết lỗi.',
  },
  {
    name: 'DemDebounceCounterFailedThreshold / PassedThreshold',
    category: 'Debounce',
    container: 'DemDebounceCounterBasedClass',
    multiplicityOrType: 'sint16 (e.g. +1..+32767 / -32768..-1)',
    summary: 'Ngưỡng chốt FAILED (dương) và ngưỡng chốt PASSED (âm) của bộ đếm nội bộ.',
    practicalNote: 'Khi counter chạm ngưỡng, Dem ánh xạ tương ứng sang FDC = +127 (FAILED) hoặc -128 (PASSED).',
  },
  {
    name: 'DemDebounceCounterJumpUp / JumpUpValue',
    category: 'Debounce',
    container: 'DemDebounceCounterBasedClass',
    multiplicityOrType: 'Boolean + sint16',
    summary: 'Nếu counter đang âm (đang tốt) mà gặp PREFAILED, nhảy vọt ngay tới JumpUpValue trước khi cộng IncrementStepSize.',
    practicalNote: 'Tránh bị trễ phát hiện lỗi mới chỉ vì trước đó hệ thống đang chạy ổn định ở mức âm sâu (ví dụ -100).',
  },
  {
    name: 'DemDebounceCounterJumpDown / JumpDownValue',
    category: 'Debounce',
    container: 'DemDebounceCounterBasedClass',
    multiplicityOrType: 'Boolean + sint16',
    summary: 'Tương tự JumpUp theo chiều ngược lại: đang dương mà gặp PREPASSED thì nhảy về JumpDownValue rồi mới trừ.',
    practicalNote: 'Thường đặt JumpDownValue = 0 để quá trình phục hồi bắt đầu đếm lại từ vạch xuất phát.',
  },
  {
    name: 'DemDebounceCounterStorage',
    category: 'Debounce',
    container: 'DemDebounceCounterBasedClass',
    multiplicityOrType: 'Boolean (TRUE / FALSE)',
    summary: 'Lưu giá trị debounce counter hiện tại xuống NvM khi tắt máy và khôi phục lại ở Dem_Init().',
    practicalNote: 'Dùng cho lỗi tích lũy mài mòn/tiếp xúc kém để ngăn việc tắt bật khóa làm reset bộ đếm debounce.',
  },
  {
    name: 'DemDebounceTimeFailedThreshold / TimePassedThreshold',
    category: 'Debounce',
    container: 'DemDebounceTimeBaseClass',
    multiplicityOrType: 'float64 (seconds)',
    summary: 'Thời gian liên tục nhận PREFAILED hoặc PREPASSED trước khi chốt FAILED/PASSED.',
    practicalNote: 'Độc lập với chu kỳ gọi runnable của SW-C vì do Dem_MainFunction() tích lũy theo chu kỳ hệ thống.',
  },

  // DemDTC & Mapping
  {
    name: 'DemDtcValue (UDS 24-bit DTC)',
    category: 'DemDTC & Mapping',
    container: 'DemDTC',
    multiplicityOrType: 'uint32 (0x000001 .. 0xFFFFFF, 3 bytes)',
    summary: 'Mã DTC 3-byte chuẩn ISO 14229-1 gồm 2 byte Base DTC (ISO 15031-6: P/C/B/U) + 1 byte Failure Type Byte (FTB).',
    practicalNote: 'Ví dụ 0xC10087 → C100 = U0100 (Lost Comm ECM) + 87 = Missing message. Đây là mã lộ ra ngoài qua UDS 0x19.',
  },
  {
    name: 'DemObdDTC',
    category: 'DemDTC & Mapping',
    container: 'DemDTC',
    multiplicityOrType: 'Reference [0..1] → DemObdDTC (2-byte J1979)',
    summary: 'Ánh xạ sang mã OBD 2-byte (ví dụ P0115) nếu ECU phải phục vụ luật khí thải OBD-II / WWH-OBD.',
    practicalNote: 'Một mã UDS 3-byte (có FTB khác nhau) có thể map về cùng mã OBD 2-byte cho Service 0x03/0x07.',
  },
  {
    name: 'DemEventCombinationSupport',
    category: 'DemDTC & Mapping',
    container: 'DemGeneral',
    multiplicityOrType: 'DEM_EVCOMB_DISABLED | ONSTORAGE | ONRETRIEVAL',
    summary: 'Cho phép nhiều DemEventParameter cùng trỏ vào một DemDTC (N-to-1) và quy định cách lưu/tính trạng thái DTC.',
    practicalNote: 'ONSTORAGE: gộp chung 1 slot Event Memory (tiết kiệm RAM/NvM, mất snapshot riêng từng sub-event). ONRETRIEVAL: lưu slot riêng, chỉ gộp status [Dem441] khi Dcm đọc ra.',
  },
  {
    name: 'DemDTCFunctionalUnit',
    category: 'DemDTC & Mapping',
    container: 'DemDTC',
    multiplicityOrType: 'uint8 (0..255)',
    summary: 'Định danh phân hệ chức năng (Powertrain, Chassis, Body, Network) trả kèm trong một số sub-function của UDS 0x19.',
    practicalNote: 'Do OEM quy định trong Diagnostic Extract (DEXT) / ODX.',
  },
  {
    name: 'DemDTCSeverity',
    category: 'DemDTC & Mapping',
    container: 'DemDTC',
    multiplicityOrType: 'NO_SEVERITY | MAINTENANCE_ONLY | CHECK_AT_NEXT_HALT | IMMEDIATELY',
    summary: 'Mức độ nghiêm trọng của DTC theo ISO 14229-1 Annex D.3, trả về ở UDS 0x19 07 / 0x19 08 / 0x19 09.',
    practicalNote: 'Tester dùng trường này để phân loại cảnh báo khẩn cấp hay chỉ nhắc bảo dưỡng định kỳ.',
  },
  {
    name: 'DemDtcStatusAvailabilityMask',
    category: 'DemDTC & Mapping',
    container: 'DemGeneral / DemConfigSet',
    multiplicityOrType: 'uint8 (8-bit mask, e.g. 0xFF / 0x7F / 0x09)',
    summary: 'Bitmask quy định những bit nào trong DTC Status Byte mà ECU hỗ trợ và cho phép báo ra ngoài qua Dcm 0x19.',
    practicalNote: 'Khi Dcm trả về 0x59 02 <AvailMask> <DTC1> <Status1>..., mọi bit = 0 trong AvailMask sẽ bị ép về 0 trong Status trả ra!',
  },

  // DemDTCAttributes & Memory
  {
    name: 'DemDTCAttributesRef',
    category: 'DemDTCAttributes & Memory',
    container: 'DemDTC',
    multiplicityOrType: 'Reference [1..1] → DemDTCAttributes',
    summary: 'Liên kết DTC tới bộ hồ sơ hành vi lưu trữ dùng chung (Priority, Memory, FreezeFrame, ExtendedData, Aging).',
    practicalNote: 'Tách riêng khỏi DemDTC để hàng trăm DTC có thể dùng chung vài template hành vi chuẩn của OEM.',
  },
  {
    name: 'DemMemoryDestinationRef',
    category: 'DemDTCAttributes & Memory',
    container: 'DemDTCAttributes',
    multiplicityOrType: 'PrimaryMemory | MirrorMemory | UserDefinedMemory',
    summary: 'Chỉ định vùng bộ nhớ Event Memory nơi DTC và Snapshot được lưu giữ.',
    practicalNote: 'DTC gara tiêu chuẩn lưu ở PrimaryMemory (đọc qua 0x19); log nội bộ OEM có thể tách sang UserDefinedMemory.',
  },
  {
    name: 'DemDTCPriority',
    category: 'DemDTCAttributes & Memory',
    container: 'DemDTCAttributes',
    multiplicityOrType: 'uint8 (1 = cao nhất, số lớn hơn = thấp hơn)',
    summary: 'Độ ưu tiên khi bộ nhớ Event Memory (số slot hữu hạn, ví dụ 20–50 entry) bị đầy và phải quyết định ghi đè (Displacement).',
    practicalNote: 'Nếu bật Event Memory Displacement, DTC có Priority cao hơn (hoặc chưa từng passive) sẽ đẩy DTC ưu tiên thấp hơn ra khỏi RAM/NvM.',
  },
  {
    name: 'DemImmediateNvStorage',
    category: 'DemDTCAttributes & Memory',
    container: 'DemDTCAttributes',
    multiplicityOrType: 'Boolean (TRUE / FALSE)',
    summary: 'Ép ghi ngay xuống NvM ngay khi DTC đổi trạng thái/confirm thay vì đợi Dem_Shutdown().',
    practicalNote: 'Chỉ bật cho DTC an toàn cực kỳ quan trọng (crash, mất nguồn đột ngột) vì bật tràn lan sẽ gây mòn DataFlash nhanh.',
  },
  {
    name: 'DemFreezeFrameClassRef & DemMaxNumberFreezeFrameRecords',
    category: 'DemDTCAttributes & Memory',
    container: 'DemDTCAttributes',
    multiplicityOrType: 'Reference + uint8 (số record tối đa)',
    summary: 'Định nghĩa danh sách DID chụp tại thời điểm lỗi xảy ra (Snapshot) và số bản ghi giữ lại (First / Most Recent).',
    practicalNote: 'Đọc ra ngoài bằng UDS `0x19 04` (ReportDTCSnapshotRecordByDTCNumber).',
  },
  {
    name: 'DemExtendedDataClassRef',
    category: 'DemDTCAttributes & Memory',
    container: 'DemDTCAttributes',
    multiplicityOrType: 'Reference → DemExtendedDataClass',
    summary: 'Định nghĩa các bộ đếm nội bộ đi kèm DTC (Occurrence Counter, Aging Counter, Fault Detection Counter, Cycle Counters).',
    practicalNote: 'Đọc ra ngoài bằng UDS `0x19 06` (ReportDTCExtDataRecordByDTCNumber).',
  },
  {
    name: 'DemOccurrenceCounterProcessing',
    category: 'DemDTCAttributes & Memory',
    container: 'DemPrimaryMemory / DemDTCAttributes',
    multiplicityOrType: 'DEM_PROCESS_OCCCTR_TF | DEM_PROCESS_OCCCTR_CDTC',
    summary: 'Quy định bộ đếm số lần tái phát (Occurrence Counter) tăng khi TestFailed chuyển 0→1 hay chỉ khi đã ConfirmedDTC.',
    practicalNote: 'Ảnh hưởng trực tiếp tới số liệu kỹ sư bảo hành nhìn thấy trong ExtendedData (0x19 06).',
  },

  // Indicator & Aging
  {
    name: 'DemAgingAllowed & DemAgingCycleCounterThreshold',
    category: 'Indicator & Aging',
    container: 'DemDTCAttributes',
    multiplicityOrType: 'Boolean + uint8 (e.g. 40 cycles)',
    summary: 'Cho phép tự xóa DTC cũ khỏi Event Memory nếu lỗi không tái phát qua N chu kỳ Aging liên tiếp.',
    practicalNote: 'Ví dụ OBD-II thường đặt Aging = 40 Warm-Up Cycles. Hết ngưỡng Aging, entry bị xóa và bit3 confirmedDTC về 0.',
  },
  {
    name: 'DemIndicatorAttribute (MIL / WIR)',
    category: 'Indicator & Aging',
    container: 'DemEventParameter',
    multiplicityOrType: 'DemIndicatorRef + FailureThreshold + HealingThreshold + Behaviour',
    summary: 'Cấu hình yêu cầu bật đèn cảnh báo (bit7 warningIndicatorRequested) và ngưỡng chu kỳ PASSED để tắt đèn (Healing).',
    practicalNote: 'Đèn MIL thường sáng sau N cycle fail (FailureThreshold) và chỉ tắt sau M cycle không lỗi liên tiếp (HealingThreshold, ví dụ 3 cycles).',
  },

  // APIs & Callbacks
  {
    name: 'Dem_SetEventStatus(EventId, EventStatus)',
    category: 'APIs & Callbacks',
    container: 'Runtime API (SW-C via RTE)',
    multiplicityOrType: 'Std_ReturnType (E_OK / E_NOT_OK)',
    summary: 'API chuẩn để SW-C báo kết quả kiểm tra (PASSED / FAILED / PREPASSED / PREFAILED) vào Dem.',
    practicalNote: 'Trả E_NOT_OK nếu Event chưa available, EnableCondition chưa thỏa (tùy config), hoặc OperationCycle chưa start.',
  },
  {
    name: 'Dem_SetEventStatusWithMonitorData(...)',
    category: 'APIs & Callbacks',
    container: 'Runtime API (R20-11+)',
    multiplicityOrType: 'Std_ReturnType (EventId, EventStatus, monitorData0, monitorData1)',
    summary: 'Mở rộng của Dem_SetEventStatus cho phép truyền kèm 2 giá trị uint32 monitor-specific ngay lúc báo lỗi.',
    practicalNote: 'Hay dùng trong Security/BSW/CDD để ghi nguyên nhân chi tiết trực tiếp vào ExtendedData hoặc Snapshot mà không cần gọi callback riêng.',
  },
  {
    name: 'Dem_ReportErrorStatus(EventId, EventStatus)',
    category: 'APIs & Callbacks',
    container: 'Runtime API (BSW)',
    multiplicityOrType: 'void',
    summary: 'API dành riêng cho các module BSW (CanSM, NvM, Fls, WdgM...) báo Production Error.',
    practicalNote: 'Hoạt động an toàn ngay cả trước khi Dem_Init() hoàn tất nhờ buffer tạm PreInit queue.',
  },
  {
    name: 'Dem_ResetEventStatus() & Dem_ResetEventDebounceStatus()',
    category: 'APIs & Callbacks',
    container: 'Runtime API',
    multiplicityOrType: 'Std_ReturnType',
    summary: 'Reset bit0 testFailed (khi chưa fail trong cycle hoặc reset theo yêu cầu) hoặc đưa debounce counter về 0.',
    practicalNote: 'Hữu ích khi xe chuyển chế độ vận hành hoặc người dùng hủy phép đo mà không muốn clear cả Event Memory.',
  },
  {
    name: 'DemCallbackEventUdsStatusChanged & DemCallbackClearEventAllowed',
    category: 'APIs & Callbacks',
    container: 'DemEventParameter Callbacks',
    multiplicityOrType: 'Callback / RTE Port',
    summary: 'Thông báo tức thì cho SW-C/CDD khi UDS Status Byte đổi bit, hoặc hỏi quyền trước khi cho phép UDS 0x14 xóa Event.',
    practicalNote: 'Ví dụ DemCallbackClearEventAllowed có thể từ chối ClearDTC nếu xe đang chạy tốc độ cao (> 0 km/h) hoặc động cơ đang nổ.',
  },
];

export const DEM_WORKFLOW_STEPS: DemWorkflowStep[] = [
  {
    step: '01',
    owner: 'BSW / Config',
    title: 'Định nghĩa Cycle, Conditions & Memory chung',
    containerOrApi: 'DemOperationCycle · DemEnableCondition · DemStorageCondition · DemPrimaryMemory',
    details: [
      'Khai báo Operation Cycles (IGN, POWER, DRIVING) và gắn hook từ BswM/EcuM gọi Dem_SetOperationCycleState().',
      'Khai báo EnableCondition (vd: Vbat ổn định, không reset) và StorageCondition (vd: không ở Transport Mode).',
      'Cấu hình dung lượng DemPrimaryMemory (max entries), FreezeFrame DIDs và ExtendedData records.',
    ],
  },
  {
    step: '02',
    owner: 'BSW / Config',
    title: 'Tạo Event & Gắn Debounce / Attributes',
    containerOrApi: 'DemEventParameter · DemDebounceAlgorithmClass · DemIndicatorAttribute',
    details: [
      'Tạo DemEventParameter, đặt DemEventKind (SWC hoặc BSW) và trỏ DemOperationCycleRef (1..1).',
      'Chọn Debounce (CounterBased với Inc/Dec/JumpUp/JumpDown hoặc TimeBased hoặc MonitorInternal).',
      'Thiết lập ngưỡng Confirm (DemEventFailureCycleCounterThreshold), RecoverableInSameOperationCycle, Prestorage FF, Enable/Storage Condition Refs.',
    ],
  },
  {
    step: '03',
    owner: 'BSW / Config',
    title: 'Tạo DemDTC & Map Event → DTC ra ngoài',
    containerOrApi: 'DemDTCRef → DemDTC (DemDtcValue) → DemDTCAttributes',
    details: [
      'Tạo DemDTC với mã UDS 24-bit (DemDtcValue = 2B base + 1B FTB), DemDTCFunctionalUnit, DemDTCSeverity.',
      'Trỏ DemEventParameter.DemDTCRef vào DemDTC (hoặc bỏ trống nếu là Event nội bộ chỉ dùng cho FiM).',
      'Nếu N Event map chung 1 DTC, chọn DemEventCombinationSupport (ONSTORAGE hoặc ONRETRIEVAL) và hiểu rõ luật OR/AND [Dem441].',
      'Gắn DemDTCAttributes (Priority, MemoryDestination, Aging, ImmediateNvStorage, FreezeFrame, ExtendedData).',
    ],
  },
  {
    step: '04',
    owner: 'SW-C / App',
    title: 'Kết nối RTE / BSW & Set Event trong Code',
    containerOrApi: 'Dem_SetEventStatus() · Dem_ReportErrorStatus() · FiM_GetFunctionPermission()',
    details: [
      'Map Port DiagnosticMonitor (SW-C) vào DemEventParameter trong ARXML / RTE.',
      'Trong runnable định kỳ, gọi Rte_Call_Event_xxx_SetEventStatus(PREFAILED / PREPASSED / FAILED / PASSED).',
      'Nếu có suy giảm chức năng (Limp-Home), map Event vào FiM FID và hỏi FiM_GetFunctionPermission() ở SW-C.',
    ],
  },
  {
    step: '05',
    owner: 'Integration / Test',
    title: 'Kiểm chứng ra ngoài qua Dcm (UDS 0x19 / 0x14) & NvM',
    containerOrApi: 'UDS 0x19 01/02/04/06/0A · UDS 0x14 · Dem_Shutdown() → NvM_WriteAll()',
    details: [
      'Kiểm tra DemDtcStatusAvailabilityMask khớp yêu cầu OEM khi gửi 0x19 02 / 0x19 0A.',
      'Chạy kịch bản tiêm lỗi → vượt ngưỡng debounce → kiểm tra Pending/Confirmed, Snapshot (0x19 04), ExtData (0x19 06).',
      'Test chu kỳ tắt/bật khóa (Dem_Shutdown chạy TRƯỚC NvM_WriteAll) và test lệnh 0x14 ClearDTC.',
    ],
  },
];

export const DEM_PRESET_DTCS: DemPresetDtc[] = [
  {
    label: 'U0100-87 · Lost Comm ECM',
    highByte: 0xc1,
    midByte: 0x00,
    ftb: 0x87,
    meaning: 'Network (U) · Lost Communication With ECM/PCM · FTB 0x87 = Missing message',
  },
  {
    label: 'P0115-16 · ECT Sensor Low',
    highByte: 0x01,
    midByte: 0x15,
    ftb: 0x16,
    meaning: 'Powertrain (P) · Engine Coolant Temp Circuit · FTB 0x16 = Circuit Voltage Below Threshold',
  },
  {
    label: 'C1010-12 · ABS Valve Short Bat',
    highByte: 0x50,
    midByte: 0x10,
    ftb: 0x12,
    meaning: 'Chassis (C) · Manufacturer-specific ABS Valve · FTB 0x12 = Circuit Short To Battery',
  },
  {
    label: 'B1205-00 · Switch No Sub-Type',
    highByte: 0x92,
    midByte: 0x05,
    ftb: 0x00,
    meaning: 'Body (B) · Manufacturer-specific Switch · FTB 0x00 = No sub-type information',
  },
];

export const DEM_PRACTICAL_TRAPS: DemTrapItem[] = [
  {
    title: 'Nhầm lẫn giữa EnableCondition và StorageCondition',
    severity: 'trap',
    scope: 'DemEventParameter',
    detail:
      'EnableCondition = FALSE làm Dem bỏ qua Dem_SetEventStatus() (UDS bit0 không đổi, FiM không biết lỗi), đồng thời bộ đếm debounce sẽ FREEZE (giữ nguyên) hoặc RESET (về 0) tùy cấu hình DemDebounceBehavior ([SWS_Dem_00654]). Ngược lại, StorageCondition = FALSE vẫn cho debounce chạy và bit0 testFailed đổi bình thường (FiM vẫn kịp khóa chức năng an toàn), chỉ chặn ghi vào Event Memory / NvM.',
  },
  {
    title: 'Quên DemEventRecoverableInSameOperationCycle = FALSE khiến PASSED bị bỏ qua',
    severity: 'warn',
    scope: 'DemEventParameter',
    detail:
      'Nếu cấu hình FALSE, chỉ cần Event fail 1 lần trong cycle (bit1 = 1), mọi lần SetEventStatus(PASSED/PREPASSED) sau đó trong CÙNG chu kỳ khóa sẽ bị lờ đi. Kỹ sư test thấy tín hiệu đã hết lỗi nhưng UDS 0x19 vẫn báo testFailed = 1 tới khi tắt bật khóa!',
  },
  {
    title: 'Gộp nhiều Event vào 1 DTC (EVCOMB_ONSTORAGE) làm mất Snapshot riêng',
    severity: 'warn',
    scope: 'DemDTCRef · Event Combination',
    detail:
      'Khi dùng DEM_EVCOMB_ONSTORAGE, cả 3 Event (ví dụ Short-to-Gnd, Short-to-Bat, Open-Load) dùng chung 1 slot nhớ nên không phân biệt được FreezeFrame của nhánh nào gây ra trước nếu không xem ExtendedData/MonitorData. Nếu cần phân biệt rõ, dùng DEM_EVCOMB_ONRETRIEVAL hoặc tách FTB khác nhau.',
  },
  {
    title: 'Nhầm quy tắc OR + NOT của Bit 4 & Bit 6 khi gộp nhiều Event chung 1 DTC',
    severity: 'trap',
    scope: 'Combined DTC [SWS_Dem_00441] Table 7.3',
    detail:
      'Bits {0,1,2,3,5,7} gộp bằng OR. Riêng Bit 4 (TNCSLC) = (OR bit 4) AND NOT(combined bit 5), và Bit 6 (TNCTOC) = (OR bit 6) AND NOT(combined bit 1) — KHÔNG phải phép AND đơn thuần! Ví dụ EvA=0x00 và EvB=0x50 cho Combined=0x50 (do bit5=0, bit1=0 nên bit4 và bit6 giữ = 1); còn EvA=0x2F và EvB=0x50 cho Combined=0x2F (do combined bit5=1 và bit1=1 xóa sạch bit4, bit6 về 0).',
  },
  {
    title: 'Thứ tự Shutdown sai: NvM_WriteAll chạy trước Dem_Shutdown → Mất DTC',
    severity: 'trap',
    scope: 'Dem / NvM / EcuM',
    detail:
      'Nếu tắt ImmediateNvStorage để bảo vệ Flash, Dem chỉ flush Event Memory vào RAM mirror của NvM khi Dem_Shutdown() được gọi. Nếu BswM/EcuM gọi NvM_WriteAll() trước Dem_Shutdown(), toàn bộ DTC vừa phát sinh trong chuyến đi sẽ mất trắng sau khi ngủ.',
  },
  {
    title: 'DemDtcStatusAvailabilityMask che mất bit mà Tester đang lọc',
    severity: 'info',
    scope: 'Dem → Dcm 0x19',
    detail:
      'Nếu ECU chỉ hỗ trợ AvailabilityMask = 0x09 (chỉ bit0 testFailed & bit3 confirmedDTC), thì mọi bit khác như pendingDTC (bit2) hay testFailedSinceLastClear (bit5) sẽ bị ép về 0 khi trả ra Dcm 0x19 02, dù nội bộ Dem có theo dõi.',
  },
];

export function decodeUdsDtc24(highByte: number, midByte: number, ftb: number): {
  isoCode: string;
  systemLetter: 'P' | 'C' | 'B' | 'U';
  systemLabel: string;
  hex24: string;
  ftbHex: string;
  ftbHint: string;
} {
  const sysBits = (highByte >> 6) & 0x03;
  const mapSys: Record<number, { letter: 'P' | 'C' | 'B' | 'U'; label: string }> = {
    0: { letter: 'P', label: 'Powertrain (Động cơ / Truyền động)' },
    1: { letter: 'C', label: 'Chassis (Khung gầm / Phanh / Lái)' },
    2: { letter: 'B', label: 'Body (Thân xe / Tiện nghi)' },
    3: { letter: 'U', label: 'Network & Vehicle Integration (CAN/LIN/Eth)' },
  };
  const d1 = (highByte >> 4) & 0x03;
  const d2 = highByte & 0x0f;
  const d3 = (midByte >> 4) & 0x0f;
  const d4 = midByte & 0x0f;
  const hexDigit = (n: number) => n.toString(16).toUpperCase();
  const sys = mapSys[sysBits];
  const baseCode = `${sys.letter}${d1}${hexDigit(d2)}${hexDigit(d3)}${hexDigit(d4)}`;
  const ftbHex = ftb.toString(16).toUpperCase().padStart(2, '0');
  const hex24 =
    highByte.toString(16).toUpperCase().padStart(2, '0') +
    midByte.toString(16).toUpperCase().padStart(2, '0') +
    ftbHex;

  const ftbTable: Record<number, string> = {
    0x00: 'No sub-type information',
    0x11: 'Circuit Short To Ground',
    0x12: 'Circuit Short To Battery',
    0x13: 'Circuit Open',
    0x16: 'Circuit Voltage Below Threshold',
    0x17: 'Circuit Voltage Above Threshold',
    0x29: 'Signal Invalid',
    0x55: 'Not Configured',
    0x87: 'Missing Message',
    0x88: 'Bus Off',
  };

  return {
    isoCode: `${baseCode}-${ftbHex}`,
    systemLetter: sys.letter,
    systemLabel: sys.label,
    hex24,
    ftbHex,
    ftbHint: ftbTable[ftb] ?? 'Custom / OEM-defined Failure Type Byte (ISO 14229-1 Annex D.2)',
  };
}

export const DEM_APP_BASES: DemAppBaseCard[] = [
  {
    id: 'rte-contract',
    title: '1. Base giao tiếp AUTOSAR (ARXML + RTE Contract)',
    badge: 'AUTOSAR SW-C',
    summary:
      'AUTOSAR không quy định thuật toán bên trong App, nhưng khóa chặt cách App giao tiếp ra ngoài thông qua RTE Ports và RunnableEntity.',
    rules: [
      'Application SW-C chuẩn KHÔNG gọi trực tiếp Dem_SetEventStatus(), mà gọi qua RTE API: Rte_Call_Event_<Name>_SetEventStatus().',
      'Mọi hàm logic chạy theo OS Task định kỳ (vd: 10ms / 20ms) hoặc event trigger; cấm while(1) hoặc delay blocking.',
      'Khai báo Port Interface (DiagnosticMonitor, FunctionInhibition, DataServices) trong ARXML để tool sinh Rte_<SWC>.h.',
    ],
  },
  {
    id: 'monitor-lifecycle',
    title: '2. Base vòng đời & Precondition (Monitor State Pattern)',
    badge: 'Runtime Safety',
    summary:
      'App không được báo FAILED ngay khi vừa cấp nguồn. Cần lọc điều kiện vận hành trước khi đẩy PREFAILED/PREPASSED xuống Dem.',
    rules: [
      'Power-On Delay / Init Guard: chờ nguồn ổn định và mẫu dữ liệu ADC/CAN đầu tiên hợp lệ mới chạy monitor.',
      'Precondition check: kiểm tra dải điện áp (vd: 9V <= Vbat <= 16V), không ở chế độ cranking, hoặc ComM đang FULL_COM.',
      'Đồng bộ Operation Cycle: chỉ gọi SetEventStatus sau khi Operation Cycle đã START (nếu không Dem trả E_NOT_OK).',
    ],
  },
  {
    id: 'industry-standards',
    title: '3. Base chuẩn công nghiệp (MISRA C · ISO 26262 · ASPICE)',
    badge: 'Quality & Safety',
    summary:
      'Code C trong App vẫn phải đạt quy chuẩn an toàn và khả năng truy vết (traceability) của ngành ô tô.',
    rules: [
      'MISRA C:2012/2023: không malloc/free, không đệ quy, kiểm tra con trỏ NULL, ép kiểu tường minh, tránh magic number.',
      'ISO 26262: tách phần tử ASIL và QM, kiểm tra range/saturation/chia cho 0 trước khi dùng tín hiệu điều khiển.',
      'ASPICE SWE.1–SWE.3: mỗi điều kiện set/clear Event trong code App phải map 1-1 về Requirement & Diagnostic Matrix (ODX/DEXT).',
    ],
  },
  {
    id: 'company-framework',
    title: '4. Base nội bộ của công ty / OEM (Framework · MBD · DEXT)',
    badge: 'Company Base',
    summary:
      'Trong thực tế công ty, bạn thường code dựa trên khung có sẵn thay vì viết từ con số 0.',
    rules: [
      'C Framework / Table-driven: nhiều Tier-1 có sẵn DiagApp hoặc bảng cấu hình struct (EventId, EnableFn, Threshold) — dev chỉ điền entry.',
      'Model-Based Design (Simulink / TargetLink): vẽ Stateflow theo template công ty rồi auto-gen ra .c/.h + .arxml.',
      'OEM Diagnostic Extract (DEXT/CDD/ODX): quy định cứng tên Event, mã DTC 3-byte, thời gian debounce và FreezeFrame DID.',
    ],
  },
  {
    id: 'internal-3tier',
    title: '5. Base tách lớp nội bộ App (Signal → DiagMonitor → Control)',
    badge: 'Clean Architecture',
    summary:
      'Nếu tự tổ chức code App, nên tách biệt phần phát hiện lỗi khỏi phần điều khiển để dễ review theo bảng DTC và dễ unit test.',
    rules: [
      'Tầng 1 (Signal Conditioning): đọc Rte_Read / IoHwAb, lọc nhiễu thô, chuyển đổi đơn vị vật lý & gắn flag validity.',
      'Tầng 2 (DiagMonitor): chỉ đánh giá điều kiện lỗi (Over/Under/Timeout/Plausibility) và gọi SetEventStatus().',
      'Tầng 3 (Control / Feature): đọc dữ liệu đã chuẩn hóa + hỏi FiM_GetFunctionPermission() để chạy thường hoặc vào Limp-Home.',
    ],
  },
];

export const DEM_APP_INTEGRATION_MATRIX: DemAppIntegrationRow[] = [
  {
    approach: 'Application SW-C chuẩn (trong RTE)',
    eventKind: 'DEM_EVENT_KIND_SWC',
    howToCallDem: 'Rte_Call_<RPort>_SetEventStatus(DEM_EVENT_STATUS_...)',
    howToCallFim: 'Rte_Call_<FiMRPort>_GetFunctionPermission(&perm)',
    prosAndRules:
      'Độc lập phần cứng/BSW hoàn toàn (portable). Bắt buộc map Port trong ARXML (DaVinci/EB tresos) và sinh lại RTE.',
  },
  {
    approach: 'Complex Device Driver (CDD) / Legacy C App',
    eventKind: 'DEM_EVENT_KIND_BSW (hoặc CDD port)',
    howToCallDem: 'Dem_SetEventStatus(DemConf_DemEventParameter_<Name>, status) hoặc Dem_ReportErrorStatus(...)',
    howToCallFim: 'FiM_GetFunctionPermission(FimConf_FimFID_<Name>, &perm)',
    prosAndRules:
      'Dùng khi phần App không đi qua RTE Ports hoặc cần chạy sớm/nhanh sát phần cứng. Phải include Dem.h / FiM.h và tự bảo vệ concurrency bằng SchM.',
  },
  {
    approach: 'BSW Module / BSW Callout',
    eventKind: 'DEM_EVENT_KIND_BSW',
    howToCallDem: 'Dem_ReportErrorStatus(DemConf_DemEventParameter_<Name>, status)',
    howToCallFim: 'Thường do BswM hoặc SW-C xử lý',
    prosAndRules:
      'Gọi được cả trước Dem_Init() (nhờ PreInit queue của Dem). Không trả về Std_ReturnType (void).',
  },
];

export const DEM_APP_CODE_TEMPLATES: DemCodeTemplate[] = [
  {
    id: 'swc-rte',
    label: 'Template 1 · SW-C chuẩn qua RTE (Counter/Time Debounce)',
    subtitle: 'Port DiagnosticMonitor + FunctionInhibition: Startup guard → Vbat precondition → PREFAILED/PREPASSED → FiM Limp-Home',
    code: `#include "Rte_AppTempMon.h"

#define APP_TEMP_PWR_DELAY_TICKS   (10U)    /* 10 * 10ms = 100ms startup guard */
#define APP_TEMP_RAW_MAX_MV        (4800U)  /* Short-to-Bat threshold */
#define APP_TEMP_RAW_MIN_MV        (200U)   /* Short-to-Gnd threshold */

static uint16 AppTempMon_StartupCnt = 0U;

/* Runnable 10ms mapped in OS Task via RTE */
FUNC(void, AppTempMon_CODE) AppTempMon_Main10ms(void)
{
  uint16 sensorMv = 0U;
  uint16 vbatMv = 0U;
  boolean sensorValid = FALSE;
  boolean diagPerm = TRUE;
  Dem_EventStatusType evStatus = DEM_EVENT_STATUS_PREPASSED;

  /* 1. Startup / Power-on guard */
  if (AppTempMon_StartupCnt < APP_TEMP_PWR_DELAY_TICKS)
  {
    AppTempMon_StartupCnt++;
    return;
  }

  /* 2. Read inputs via RTE Sender-Receiver Ports */
  (void)Rte_Read_rpTempRaw_VoltageMv(&sensorMv);
  (void)Rte_Read_rpVbat_VoltageMv(&vbatMv);

  /* 3. App-level Precondition (song song hoặc thay thế DemEnableCondition) */
  if ((vbatMv >= 9000U) && (vbatMv <= 16000U))
  {
    if ((sensorMv > APP_TEMP_RAW_MAX_MV) || (sensorMv < APP_TEMP_RAW_MIN_MV))
    {
      evStatus = DEM_EVENT_STATUS_PREFAILED;
    }
    else
    {
      evStatus = DEM_EVENT_STATUS_PREPASSED;
      sensorValid = TRUE;
    }

    /* 4. Report via RTE DiagnosticMonitor Port (Dem tự Debounce & map ra DTC) */
    (void)Rte_Call_Event_TempSensorRange_SetEventStatus(evStatus);
  }

  /* 5. Hỏi FiM FunctionInhibition Port trước khi điều khiển */
  (void)Rte_Call_FiM_TempControl_GetFunctionPermission(&diagPerm);
  if ((diagPerm == TRUE) && (sensorValid == TRUE))
  {
    (void)Rte_Write_ppTempControl_UseFallback(FALSE);
  }
  else
  {
    (void)Rte_Write_ppTempControl_UseFallback(TRUE);
  }
}`,
  },
  {
    id: 'monitor-internal',
    label: 'Template 2 · MonitorInternal + Prestore FreezeFrame + FDC',
    subtitle: 'SW-C tự debounce bằng bộ lọc riêng, Prestore Snapshot sớm, cung cấp FDC (-128..+127) cho Dem',
    code: `#include "Rte_AppPlausMon.h"

#define FDC_PRESTORE_TRIGGER  (64)   /* Ngưỡng nghi ngờ: chụp sẵn Snapshot */
#define FDC_FAIL_THRESHOLD    (127)
#define FDC_PASS_THRESHOLD    (-128)

static sint8 AppPlaus_InternalFdc = 0;

FUNC(void, AppPlausMon_CODE) AppPlausMon_10ms(void)
{
  boolean plausErr = FALSE;
  (void)Rte_Read_rpPlausibility_IsFault(&plausErr);

  if (plausErr == TRUE)
  {
    AppPlaus_InternalFdc = (AppPlaus_InternalFdc <= (FDC_FAIL_THRESHOLD - 16))
      ? (sint8)(AppPlaus_InternalFdc + 16) : FDC_FAIL_THRESHOLD;
  }
  else
  {
    AppPlaus_InternalFdc = (AppPlaus_InternalFdc >= (FDC_PASS_THRESHOLD + 8))
      ? (sint8)(AppPlaus_InternalFdc - 8) : FDC_PASS_THRESHOLD;
  }

  /* Chụp sẵn FreezeFrame nếu FDC vừa vượt ngưỡng cảnh báo sớm */
  if (AppPlaus_InternalFdc >= FDC_PRESTORE_TRIGGER)
  {
    (void)Rte_Call_Event_Plausibility_PrestoreFreezeFrame();
    (void)Rte_Call_Event_Plausibility_SetEventStatus(DEM_EVENT_STATUS_FDC_THRESHOLD_REACHED);
  }

  if (AppPlaus_InternalFdc >= FDC_FAIL_THRESHOLD)
  {
    (void)Rte_Call_Event_Plausibility_SetEventStatus(DEM_EVENT_STATUS_FAILED);
  }
  else if (AppPlaus_InternalFdc <= FDC_PASS_THRESHOLD)
  {
    (void)Rte_Call_Event_Plausibility_ClearPrestoredFreezeFrame();
    (void)Rte_Call_Event_Plausibility_SetEventStatus(DEM_EVENT_STATUS_PASSED);
  }
}

/* Callback Dem gọi khi cần đọc FDC (-128..+127) của MonitorInternal */
FUNC(Std_ReturnType, AppPlausMon_CODE) AppPlausMon_GetFdc(
  P2VAR(sint8, AUTOMATIC, RTE_APPL_DATA) FaultDetectionCounter
)
{
  if (FaultDetectionCounter == NULL_PTR) { return E_NOT_OK; }
  *FaultDetectionCounter = AppPlaus_InternalFdc;
  return E_OK;
}`,
  },
  {
    id: 'cdd-direct',
    label: 'Template 3 · CDD / Legacy App gọi trực tiếp Dem + SchM',
    subtitle: 'Dùng khi code App nằm ngoài RTE (DemEventKind = BSW/CDD): gọi DemConf_* ID & bảo vệ race condition',
    code: `#include "Dem.h"
#include "FiM.h"
#include "SchM_CddDiag.h"

/* Dùng khi Event cấu hình DemEventKind = DEM_EVENT_KIND_BSW (hoặc CDD) */
void CddDiag_EvalCommTimeout10ms(boolean msgTimedOut, boolean busOffActive)
{
  boolean fidAllowed = TRUE;
  Dem_EventStatusType nextStatus = DEM_EVENT_STATUS_PREPASSED;

  /* Consecutive Fault Suppression: đang Bus-Off thì không báo lỗi giả Timeout */
  if (busOffActive == TRUE)
  {
    (void)Dem_ResetEventDebounceStatus(
      DemConf_DemEventParameter_Ev_EcmMsgTimeout,
      DEM_DEBOUNCE_STATUS_RESET
    );
    return;
  }

  if (msgTimedOut == TRUE)
  {
    nextStatus = DEM_EVENT_STATUS_PREFAILED;
  }

  /* Critical section nếu biến chia sẻ với ISR / Task ưu tiên cao */
  SchM_Enter_CddDiag_EXCLUSIVE_AREA_0();
  (void)Dem_SetEventStatus(DemConf_DemEventParameter_Ev_EcmMsgTimeout, nextStatus);
  SchM_Exit_CddDiag_EXCLUSIVE_AREA_0();

  /* Lưu ý: nếu gọi từ BSW trước Dem_Init() → dùng Dem_ReportErrorStatus() */
  if (FiM_GetFunctionPermission(FimConf_FimFID_FID_CruiseControl, &fidAllowed) == E_OK)
  {
    if (fidAllowed == FALSE)
    {
      /* Chuyển Cruise Control sang trạng thái an toàn */
    }
  }
}`,
  },
  {
    id: 'callbacks',
    label: 'Template 4 · App Callbacks cho Dem & Dcm (ClearAllowed / InitM / DID)',
    subtitle: 'Các hook để App phối hợp khi Tester gửi 0x14 ClearDTC, reset OperationCycle hoặc đọc Snapshot DID (0x22)',
    code: `#include "Rte_AppTempMon.h"

/* 1. DemCallbackClearEventAllowed: Dem hỏi App có cho phép UDS 0x14 xóa DTC không */
FUNC(Std_ReturnType, AppTempMon_CODE) AppTempMon_ClearEventAllowed(
  P2VAR(boolean, AUTOMATIC, RTE_APPL_DATA) Allowed
)
{
  uint16 vehicleSpeedKph = 0U;
  if (Allowed == NULL_PTR) { return E_NOT_OK; }

  (void)Rte_Read_rpVehSpeed_Kph(&vehicleSpeedKph);
  /* Quy tắc an toàn OEM: xe đang chạy > 5 km/h thì chặn ClearDTC */
  *Allowed = (vehicleSpeedKph <= 5U) ? TRUE : FALSE;
  return E_OK;
}

/* 2. DemCallbackInitMForE: Dem gọi khi 0x14 ClearDTC hoặc Operation Cycle mới */
FUNC(Std_ReturnType, AppTempMon_CODE) AppTempMon_InitMonitor(
  Dem_InitMonitorReasonType InitMonitorReason
)
{
  if ((InitMonitorReason == DEM_INIT_MONITOR_CLEAR) ||
      (InitMonitorReason == DEM_INIT_MONITOR_RESTART))
  {
    AppTempMon_StartupCnt = 0U;
  }
  return E_OK;
}

/* 3. DemCallbackEventUdsStatusChanged: phản ứng tức thì khi bit status thay đổi */
FUNC(Std_ReturnType, AppTempMon_CODE) AppTempMon_UdsStatusChanged(
  Dem_UdsStatusByteType EventStatusByteOld,
  Dem_UdsStatusByteType EventStatusByteNew
)
{
  if (((EventStatusByteOld & 0x08U) == 0U) && ((EventStatusByteNew & 0x08U) != 0U))
  {
    /* DTC vừa chuyển lên Confirmed → có thể báo HMI / logger nội bộ */
  }
  return E_OK;
}`,
  },
];

export const DEM_SWS_RULES: DemSwsRuleSpec[] = [
  {
    id: 'SWS_Dem_00183',
    topic: 'Set Event (SW-C)',
    apiOrParam: 'Dem_SetEventStatus(EventId, EventStatus)',
    requirement: 'SW-C / CDD báo trạng thái monitor (PASSED, FAILED, PREPASSED, PREFAILED, FDC_THRESHOLD_REACHED) sau khi Dem_Init() hoàn tất.',
  },
  {
    id: 'SWS_Dem_00206',
    topic: 'Set Event (BSW)',
    apiOrParam: 'Dem_ReportErrorStatus(EventId, EventStatus)',
    requirement: 'Dành cho BSW báo Production Error; lưu vào PreInit queue nếu gọi trước Dem_Init() và xử lý trong Dem_MainFunction().',
  },
  {
    id: 'SWS_Dem_00417..00425',
    topic: 'Counter Debounce',
    apiOrParam: 'Failed/PassedThreshold · Inc/DecStep · JumpUp/JumpDown',
    requirement: 'PREFAILED tăng counter theo IncStep (nhảy tới JumpUpValue nếu counter < JumpUpValue); PREPASSED giảm theo DecStep (nhảy về JumpDownValue nếu > JumpDownValue).',
  },
  {
    id: 'SWS_Dem_00428',
    topic: 'FDC Linear Scaling',
    apiOrParam: 'Fault Detection Counter (-128 .. +127)',
    requirement: 'Dem ánh xạ tuyến tính debounce counter/timer nội bộ sang dải chuẩn ISO 14229 [-128..+127]: FDC = floor((C - Cmin)/(Cmax - Cmin) * 255) - 128.',
  },
  {
    id: 'SWS_Dem_00481 / 00482',
    topic: 'Operation Cycle Gate',
    apiOrParam: 'Dem_SetOperationCycleState(CycleId, START / END)',
    requirement: 'Khi Cycle START: Dem chấp nhận báo cáo status. Khi non-OBD Cycle END: Dem bỏ qua mọi SetEventStatus mới và giữ nguyên UDS status cho tới cycle kế tiếp.',
  },
  {
    id: 'SWS_Dem_00389 / 00390',
    topic: 'Cycle Bit Transitions',
    apiOrParam: 'Bit 1 (TFTOC) · Bit 2 (PendingDTC) · Bit 6 (TNCTOC)',
    requirement: 'Khi bắt đầu cycle mới: bit1 reset = 0, bit6 set = 1. Khi kết thúc cycle mà đã test xong (bit6=0) và không fail (bit1=0) → PendingDTC (bit2) tự xóa về 0.',
  },
  {
    id: 'SWS_Dem_00441',
    topic: 'Combined DTC Bits',
    apiOrParam: 'DemEventCombinationSupport (Table 7.3)',
    requirement:
      'Khi N Event map chung 1 DTC: bits {0,1,2,3,5,7} gộp bằng phép OR; bit4 = (OR bit4) AND NOT(combined bit5); bit6 = (OR bit6) AND NOT(combined bit1).',
  },
  {
    id: 'SWS_Dem_00462',
    topic: 'Snapshot & ExtData',
    apiOrParam: 'DemFreezeFrameClass · DemExtendedDataClass',
    requirement: 'Quy định trigger (TestFailed / Confirmed / FDC threshold) và chính sách lưu (First / Most Recent) khi ghi DID Snapshot (0x19 04) và bộ đếm ExtData (0x19 06).',
  },
  {
    id: 'SWS_Dem_01080',
    topic: 'Variant Handling',
    apiOrParam: 'Dem_SetEventAvailable(EventId, AvailableStatus)',
    requirement: 'Bật/tắt động một Event ở runtime theo biến thể xe. Khi Available = FALSE: mọi SetEventStatus bị từ chối và DTC tương ứng bị ẩn khỏi Dcm 0x19.',
  },
];

export const DEM_UDS19_SUBFUNCTIONS: DemUds19Mapping[] = [
  {
    subfunc: '0x01',
    name: 'reportNumberOfDTCByStatusMask',
    reqBytes: '19 01 <StatusMask>',
    respBytes: '59 01 <AvailMask> <FormatId> <DTCCountHi> <DTCCountLo>',
    demSource: 'Dem_SetDTCFilter() + Dem_GetNumberOfFilteredDTC()',
    notes: 'Đếm nhanh số lượng DTC khớp mask (vd 0x09 = Active hoặc Confirmed). FormatId 0x01 = ISO 14229-1.',
  },
  {
    subfunc: '0x02',
    name: 'reportDTCByStatusMask',
    reqBytes: '19 02 <StatusMask>',
    respBytes: '59 02 <AvailMask> [<DTC_Hi> <DTC_Mid> <FTB> <Status>]...',
    demSource: 'DemDtcValue (3B) + (DTCStatus & AvailMask)',
    notes: 'Subfunction phổ biến nhất khi đọc lỗi trên xe. Mỗi DTC tốn 4 byte (3B mã + 1B status).',
  },
  {
    subfunc: '0x04',
    name: 'reportDTCSnapshotRecordByDTCNumber',
    reqBytes: '19 04 <DTC 3B> <RecordNum>',
    respBytes: '59 04 <DTC 3B> <Status> <RecNum> <DidCount> [<DID 2B> <Data...>]',
    demSource: 'DemFreezeFrameClassRef + DemMemoryDestinationRef',
    notes: 'RecordNum = 0xFF để đọc tất cả FreezeFrame records đã lưu cho DTC đó.',
  },
  {
    subfunc: '0x06',
    name: 'reportDTCExtDataRecordByDTCNumber',
    reqBytes: '19 06 <DTC 3B> <ExtDataRecNum>',
    respBytes: '59 06 <DTC 3B> <Status> [<RecNum> <Data...>]',
    demSource: 'DemExtendedDataClassRef (OccCounter, AgingCounter, FDC)',
    notes: 'ExtDataRecNum = 0xFF đọc toàn bộ record thống kê (số lần tái phát, chu kỳ aging còn lại...).',
  },
  {
    subfunc: '0x07 / 0x08 / 0x09',
    name: 'reportDTCBySeverityMask / SeverityInfo',
    reqBytes: '19 07 <SevMask> <StatusMask>',
    respBytes: '59 07 <AvailMask> [<Sev> <FuncUnit> <DTC 3B> <Status>]...',
    demSource: 'DemDTCSeverity + DemDTCFunctionalUnit',
    notes: 'Trả kèm mức độ nghiêm trọng (Maintenance / CheckAtNextHalt / Immediately) và FunctionalUnit.',
  },
  {
    subfunc: '0x0A',
    name: 'reportSupportedDTC',
    reqBytes: '19 0A',
    respBytes: '59 0A <AvailMask> [<DTC 3B> <Status>]...',
    demSource: 'Tất cả DemDTC có ít nhất 1 Event Available = TRUE',
    notes: 'Liệt kê toàn bộ bảng DTC được ECU hỗ trợ (dùng để kiểm tra cấu hình DemDTCRef & variant).',
  },
  {
    subfunc: '0x14 / 0x15',
    name: 'reportDTCFaultDetectionCounter / Permanent',
    reqBytes: '19 14 (FDC) hoặc 19 15 (Permanent)',
    respBytes: '59 14 [<DTC 3B> <FDC sint8>]...',
    demSource: 'Dem_GetFaultDetectionCounter() / OBD Permanent Memory',
    notes: '0x14 đọc giá trị FDC hiện thời (-128..+127) kể cả khi lỗi chưa chạm ngưỡng Failed!',
  },
];

export const DEM_RTE_PORTS: DemRtePortSpec[] = [
  {
    portInterface: 'DiagnosticMonitor',
    kind: 'Client-Server (P/R-Port)',
    operations: 'SetEventStatus, ResetEventStatus, PrestoreFreezeFrame, ClearPrestoredFreezeFrame, SetEventDisabled',
    caller: 'SW-C (R-Port) → Dem (P-Port)',
    purpose: 'Cổng chính để SW-C báo kết quả monitor vào Dem và chụp sẵn FreezeFrame.',
  },
  {
    portInterface: 'DiagnosticInfo / GeneralDiagnosticInfo',
    kind: 'Client-Server (P/R-Port)',
    operations: 'GetEventUdsStatus, GetEventFailed, GetDTCOfEvent, GetFaultDetectionCounter',
    caller: 'SW-C (R-Port) → Dem (P-Port)',
    purpose: 'Cho phép App tự đọc lại status byte hoặc mã DTC của chính Event mình.',
  },
  {
    portInterface: 'CallbackInitMonitorForEvent',
    kind: 'Callback (P-Port on SW-C)',
    operations: 'InitMonitorForEvent(InitMonitorReason)',
    caller: 'Dem → SW-C Runnable',
    purpose: 'Dem báo App reset bộ đếm nội bộ khi 0x14 ClearDTC hoặc Operation Cycle khởi động lại.',
  },
  {
    portInterface: 'CallbackEventUdsStatusChanged',
    kind: 'Callback (P-Port on SW-C)',
    operations: 'EventStatusChanged(StatusOld, StatusNew)',
    caller: 'Dem → SW-C Runnable',
    purpose: 'Kích hoạt logic App ngay khi một bit UDS của Event đổi trạng thái.',
  },
  {
    portInterface: 'CallbackClearEventAllowed',
    kind: 'Callback (P-Port on SW-C)',
    operations: 'ClearEventAllowed(&Allowed)',
    caller: 'Dem → SW-C Runnable',
    purpose: 'Cho phép App từ chối lệnh xóa 0x14 ClearDTC nếu xe chưa an toàn (vd tốc độ > 5 km/h).',
  },
  {
    portInterface: 'FunctionInhibition',
    kind: 'Client-Server (P/R-Port)',
    operations: 'GetFunctionPermission(&Permission)',
    caller: 'SW-C (R-Port) → FiM (P-Port)',
    purpose: 'Hỏi quyền chạy chức năng để tự động chuyển sang Limp-Home khi Event liên kết bị lỗi.',
  },
  {
    portInterface: 'DataServices_<DID> / RoutineServices_<RID>',
    kind: 'Client-Server / S-R',
    operations: 'ReadData, WriteData, Start, Stop, RequestResults',
    caller: 'Dcm → SW-C (qua RTE) hoặc Dem Snapshot',
    purpose: 'Cung cấp dữ liệu vật lý cho UDS 0x22/0x2E/0x31 và cho FreezeFrame Snapshot của Dem.',
  },
];

export const DEM_VERIFICATION_MATRIX: DemVerificationCase[] = [
  {
    testId: 'TC-01',
    area: 'Debounce & Timing',
    procedure: 'Tiêm lỗi liên tục qua tín hiệu CAN/ADC và đo thời gian từ lúc vượt ngưỡng tới lúc bit0 (testFailed) = 1.',
    expectedResult: 'Đúng số mẫu (Counter: ceil(Threshold/IncStep) * TaskPeriod) hoặc đúng thời gian (TimeBase: ±1 Dem_MainFunction cycle).',
  },
  {
    testId: 'TC-02',
    area: 'Conditions & Precondition',
    procedure: 'Hạ Vbat < 9V (EnableCondition=FALSE) hoặc bật Transport Mode (StorageCondition=FALSE) rồi tiêm lỗi.',
    expectedResult: 'EnableCond=FALSE: FDC đứng im, FiM không khóa. StorageCond=FALSE: FiM khóa FID nhưng 0x19 02 không lưu Event Memory.',
  },
  {
    testId: 'TC-03',
    area: '2-Trip Confirm & Shutdown NvM',
    procedure: 'Tiêm lỗi Cycle 1 → Tắt khóa (EcuM Shutdown) → Bật khóa → Tiêm lỗi Cycle 2 → Đọc 0x19 02 / 0x19 04 / 0x19 06.',
    expectedResult: 'Cycle 1 = Pending (0x04/0x05); sau Cycle 2 = Confirmed (0x08/0x09) kèm đúng FreezeFrame & OccurrenceCounter = 2 sau khi ngủ dậy.',
  },
  {
    testId: 'TC-04',
    area: 'Healing, Aging & ClearDTC (0x14)',
    procedure: 'Cho chạy N cycle PASSED đạt Healing threshold, tiếp M cycle đạt Aging threshold; kiểm tra thêm 0x14 FF FF FF.',
    expectedResult: 'Hết Healing: bit7 WIR = 0 (tắt đèn MIL). Hết Aging: slot nhớ tự xóa & ConfirmedDTC = 0. Lệnh 0x14 reset status về 0x50.',
  },
];
