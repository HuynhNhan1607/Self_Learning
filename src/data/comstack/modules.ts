import type { CoreModuleId, CoreModuleSpec } from './types';
import { COM_SPEC, PDUR_SPEC } from './modules_com_pdur';
import { CANIF_SPEC, CAN_SPEC } from './modules_canif_can';

export const CORE_MODULE_SPECS: Record<CoreModuleId, CoreModuleSpec> = {
  com: COM_SPEC,
  pdur: PDUR_SPEC,
  canif: CANIF_SPEC,
  can: CAN_SPEC,
};

export const CORE_MODULE_ORDER: CoreModuleId[] = ['com', 'pdur', 'canif', 'can'];
