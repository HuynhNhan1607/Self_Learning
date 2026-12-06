export type ViewId =
  | 'overview'
  | 'simulator'
  | 'modules'
  | 'diagstack'
  | 'labs'
  | 'specs'
  | 'quiz';

export type CoreModuleId = 'com' | 'pdur' | 'canif' | 'can';

export type SpecDocId =
  | 'layered-arch'
  | 'com'
  | 'pdur'
  | 'canif'
  | 'can'
  | 'e2e-rs'
  | 'e2e-prs'
  | 'e2e-lib'
  | 'e2e-xf'
  | 'crc-lib';

export interface LayerModuleInfo {
  id: string;
  name: string;
  shortName: string;
  layer: 'application' | 'rte' | 'services' | 'ecual' | 'mcal' | 'hardware';
  group: string;
  coreId?: CoreModuleId;
  specDocId?: SpecDocId;
  summary: string;
  keyResponsibilities: string[];
  upperModules: string[];
  lowerModules: string[];
  pduDomain: string;
  singletonOrPerChannel: string;
}

export interface ApiSignature {
  name: string;
  swsId: string;
  serviceId: string;
  syntax: string;
  syncAsync: string;
  reentrancy: string;
  category: 'Init/Control' | 'Tx/Rx Service' | 'Callback/Notification' | 'Scheduled';
  notes: string;
  page: number;
}

export interface ErrorEntry {
  kind: 'Development' | 'Runtime' | 'Production';
  code: string;
  value: string;
  condition: string;
  swsId: string;
}

export interface ConfigContainerItem {
  name: string;
  parent: string;
  multiplicity: string;
  keyParams: string[];
  notes: string;
  page: number;
}

export interface FunctionalTopic {
  id: string;
  title: string;
  swsIds: string[];
  pageRange: string;
  explanation: string;
  keyRules: string[];
  configTieIn?: string;
}

export interface CoreModuleSpec {
  id: CoreModuleId;
  name: string;
  fullName: string;
  docTitle: string;
  docFile: string;
  docId: string;
  release: string;
  pageCount: number;
  layerBadge: string;
  roleOneLiner: string;
  architectNotes: {
    title: string;
    severity: 'info' | 'warn' | 'trap';
    detail: string;
    swsRef?: string;
  }[];
  functionalTopics: FunctionalTopic[];
  apis: ApiSignature[];
  errors: ErrorEntry[];
  containers: ConfigContainerItem[];
}

export interface TraceStep {
  step: number;
  module: string;
  layer: 'SWC' | 'RTE' | 'COM' | 'PDUR' | 'CANTP' | 'CANIF' | 'CAN' | 'HW' | 'CANSM' | 'DCM';
  context: 'App Task' | 'BSW MainFunction' | 'Tx/Rx ISR' | 'Mode Control';
  call: string;
  direction: 'down' | 'up' | 'internal' | 'bus';
  pduView: {
    pduType: string;
    idInfo: string;
    length: string;
    payloadHex: string;
    metaOrBuffer?: string;
  };
  whatHappens: string;
  swsIds: string[];
  specTarget?: { docId: SpecDocId; page: number };
}

export interface ComStackScenario {
  id: string;
  title: string;
  category: 'Tx Path' | 'Rx Path' | 'Gateway' | 'TP / Diag' | 'Error & Recovery';
  summary: string;
  preconditions: string[];
  steps: TraceStep[];
}

export interface QuizQuestion {
  id: string;
  module: string;
  difficulty: 'Intermediate' | 'Senior' | 'Architect';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  swsRefs: string[];
  specTarget: { docId: SpecDocId; page: number };
  hiddenConfig?: string;
  followUpQuestion?: string;
}

export interface SpecManifestEntry {
  id: SpecDocId;
  file: string;
  title: string;
  docId: string;
  release: string;
  kind: string;
  pageCount: number;
  tocCount: number;
  swsCount: number;
  swsDefinedCount: number;
  srsCount: number;
}

export interface SpecDocument {
  id: SpecDocId;
  file: string;
  title: string;
  docId: string;
  release: string;
  kind: string;
  pageCount: number;
  toc: { level: number; title: string; page: number }[];
  swsItems: { id: string; title: string; page: number; excerpt: string }[];
  allSwsIds: string[];
  allSrsIds: string[];
  pages: string[];
}
