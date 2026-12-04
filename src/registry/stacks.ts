import type { CoreModuleId, SpecDocId } from '../data/comstack/types';

export type StackId = 'comstack' | 'diagstack' | 'e2estack';

export type PlannedStackId = 'memstack' | 'sysstack' | 'cryptostack' | 'ethstack';

export interface StackNavItem {
  id: string;
  label: string;
  sub?: string;
  group?: string;
}

export interface StackDefinition {
  id: StackId;
  code: string;
  name: string;
  subtitle: string;
  accent: 'blue' | 'violet' | 'teal' | 'amber';
  status: 'ready';
  specCountLabel: string;
  modules: string[];
  defaultTab: string;
  navItems: StackNavItem[];
}

export interface PlannedStackDefinition {
  id: PlannedStackId;
  code: string;
  name: string;
  subtitle: string;
  modules: string[];
  neededSpecs: string[];
}

export const STACK_REGISTRY: StackDefinition[] = [
  {
    id: 'comstack',
    code: 'COM',
    name: 'Communication Stack (ComStack)',
    subtitle: 'Signal-based & I-PDU communication, Gateway, CAN 2.0 / FD / XL, Buffering & MCAL Driver',
    accent: 'blue',
    status: 'ready',
    specCountLabel: '4 SWS + EXP (968p)',
    modules: ['COM', 'PduR', 'CanIf', 'CanDrv', 'CanSM', 'ComM', 'Nm', 'CanNm', 'IpduM', 'SecOC', 'CanTrcv'],
    defaultTab: 'overview',
    navItems: [
      { id: 'overview', label: 'Tổng quan ComStack', sub: 'Layers & PDU' },
      { id: 'modules', label: 'Module Deep-Dive', sub: 'COM·PduR·CanIf·Can' },
      { id: 'cannm', label: 'CAN Network Mgmt (CanNm)', sub: '5 States · Lab' },
      { id: 'simulator', label: 'Mô phỏng Call-Stack', sub: '10 kịch bản' },
      { id: 'lab', label: 'Lab Bit-Pack & Modes', sub: 'Interactive' },
      { id: 'quiz', label: 'ComStack Quiz', sub: '10 bài' },
    ],
  },
  {
    id: 'diagstack',
    code: 'DIAG',
    name: 'Diagnostic & Error Stack (DiagStack)',
    subtitle: 'UDS (ISO 14229-1), ISO-TP (CanTp), DEM (Event · Debounce · DTC Mapping · Attributes), App SW-C/CDD Base, FiM, Det & Dlt',
    accent: 'violet',
    status: 'ready',
    specCountLabel: 'EXP + PduR TP + UDS + DEM',
    modules: ['Dcm', 'UDS 14229', 'CanTp', 'Dem Event/DTC', 'App SW-C/CDD', 'FiM', 'Det', 'Dlt'],
    defaultTab: 'arch',
    navItems: [
      { id: 'arch', label: 'Kiến trúc & 6 Modules', sub: 'Dcm·Dem·FiM', group: 'Tổng quan & Giao thức' },
      { id: 'uds', label: 'UDS Studio (ISO 14229)', sub: '27 SIDs · Lab', group: 'Tổng quan & Giao thức' },
      { id: 'isotp', label: 'Lab ISO-TP (CanTp)', sub: 'SF·FF·FC·CF', group: 'Tổng quan & Giao thức' },
      { id: 'dem', label: 'DEM · Tạo & Set Event', sub: 'Debounce · Status', group: 'DEM Event · DTC · App' },
      { id: 'dtc', label: 'DEM · Map DTC & Attrs', sub: '0x19 · [Dem441]', group: 'DEM Event · DTC · App' },
      { id: 'appbase', label: 'App · SW-C & CDD Base', sub: '5 Bases · Code C', group: 'DEM Event · DTC · App' },
      { id: 'errors', label: 'Ma trận Lỗi & Bẫy', sub: 'Doc ID 53', group: 'Thực chiến & Quiz' },
      { id: 'quiz', label: 'DiagStack Quiz', sub: '10 bài', group: 'Thực chiến & Quiz' },
    ],
  },
  {
    id: 'e2estack',
    code: 'E2E',
    name: 'Functional Safety & E2E Stack',
    subtitle: 'End-to-End Protection (Profiles 1–44m & 76), E2E State Machine, E2EXf Transformer & CRC Library',
    accent: 'teal',
    status: 'ready',
    specCountLabel: '5 Specs (699p)',
    modules: ['E2ELib', 'E2EXf', 'CRCLib', 'P01..P44m', 'E2E SM'],
    defaultTab: 'overview',
    navItems: [
      { id: 'overview', label: 'Kiến trúc & WHY/HOW', sub: 'RS + E2EXf' },
      { id: 'profiles', label: '12+ E2E Profiles', sub: 'P01..P44m' },
      { id: 'statemachine', label: 'Lab State Machine', sub: 'SM Window' },
      { id: 'crclab', label: 'Lab CRC & Frame', sub: 'Live Calc' },
      { id: 'quiz', label: 'E2E Mastery Quiz', sub: '6 bài' },
    ],
  },
];

export const PLANNED_STACKS: PlannedStackDefinition[] = [
  {
    id: 'memstack',
    code: 'MEM',
    name: 'Memory Stack (MemStack)',
    subtitle: 'Quản lý bộ nhớ không bay hơi, EEPROM/Flash emulation và lưu trữ DTC/Calibration.',
    modules: ['NvM', 'MemIf', 'Fee', 'Ea', 'Fls', 'Eep'],
    neededSpecs: ['AUTOSAR_CP_SWS_NVRAMManager.pdf', 'AUTOSAR_CP_SWS_MemoryAbstractionInterface.pdf'],
  },
  {
    id: 'sysstack',
    code: 'SYS',
    name: 'System & Mode Stack (SysStack)',
    subtitle: 'Hệ điều hành thời gian thực, khởi động/tắt ECU, điều phối mode và giám sát Watchdog.',
    modules: ['OS', 'EcuM', 'BswM', 'WdgM', 'StbM', 'SchM'],
    neededSpecs: ['AUTOSAR_CP_SWS_BSWModeManager.pdf', 'AUTOSAR_CP_SWS_ECUStateManager.pdf'],
  },
  {
    id: 'ethstack',
    code: 'ETH',
    name: 'Ethernet / SOA Stack (EthStack)',
    subtitle: 'Truyền thông dựa trên dịch vụ SOME/IP, Socket Adaptor, DoIP và TSN.',
    modules: ['SomeIpXf', 'Sd', 'SoAd', 'TcpIp', 'DoIP', 'EthIf', 'Eth'],
    neededSpecs: ['AUTOSAR_CP_SWS_SocketAdaptor.pdf', 'AUTOSAR_CP_SWS_TcpIp.pdf'],
  },
  {
    id: 'cryptostack',
    code: 'SEC',
    name: 'Crypto & Security Stack (CryptoStack)',
    subtitle: 'Quản lý khóa, chữ ký số, SecOC authentication và HSM/SHE abstraction.',
    modules: ['Csm', 'CryIf', 'Crypto', 'KeyM', 'SecOC', 'IdsM'],
    neededSpecs: ['AUTOSAR_CP_SWS_CryptoServiceManager.pdf', 'AUTOSAR_CP_SWS_SecureOnboardCommunication.pdf'],
  },
];

export type PlatformRoute = 'hub' | 'arch' | 'stack' | 'specs';

export interface SpecJumpTarget {
  docId: SpecDocId;
  page: number;
  highlight?: string;
}

export interface WorkbenchContextRoute {
  route: PlatformRoute;
  activeStackId: StackId;
  stackTabs: Record<StackId, string>;
  selectedComModule: CoreModuleId;
}

