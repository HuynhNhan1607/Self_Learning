// Verified AUTOSAR CP R25-11 CRC Library routines (Doc ID 16: AUTOSAR_CP_SWS_CRCLibrary)

export type CrcAlgorithmId =
  | 'CRC8'
  | 'CRC8H2F'
  | 'CRC16'
  | 'CRC16ARC'
  | 'CRC32'
  | 'CRC32P4'
  | 'CRC64';

export interface CrcAlgorithmSpec {
  id: CrcAlgorithmId;
  apiName: string;
  swsId: string;
  width: 8 | 16 | 32 | 64;
  polyHex: string;
  initHex: string;
  refIn: boolean;
  refOut: boolean;
  xorHex: string;
  checkHex: string;
  magicCheckHex: string;
  usedByProfiles: string;
  page: number;
}

export const CRC_ALGORITHMS: CrcAlgorithmSpec[] = [
  {
    id: 'CRC8',
    apiName: 'Crc_CalculateCRC8',
    swsId: 'SWS_Crc_00073',
    width: 8,
    polyHex: '0x1D (SAE J1850)',
    initHex: '0xFF',
    refIn: false,
    refOut: false,
    xorHex: '0xFF',
    checkHex: '0x4B',
    magicCheckHex: '0xC4',
    usedByProfiles: 'E2E Profile 1, Profile 11',
    page: 20,
  },
  {
    id: 'CRC8H2F',
    apiName: 'Crc_CalculateCRC8H2F',
    swsId: 'SWS_Crc_00075',
    width: 8,
    polyHex: '0x2F',
    initHex: '0xFF',
    refIn: false,
    refOut: false,
    xorHex: '0xFF',
    checkHex: '0xDF',
    magicCheckHex: '0x42',
    usedByProfiles: 'E2E Profile 2, Profile 22',
    page: 21,
  },
  {
    id: 'CRC16',
    apiName: 'Crc_CalculateCRC16',
    swsId: 'SWS_Crc_00077',
    width: 16,
    polyHex: '0x1021 (CCITT-FALSE)',
    initHex: '0xFFFF',
    refIn: false,
    refOut: false,
    xorHex: '0x0000',
    checkHex: '0x29B1',
    magicCheckHex: '0x0000',
    usedByProfiles: 'E2E Profile 5, Profile 6',
    page: 22,
  },
  {
    id: 'CRC16ARC',
    apiName: 'Crc_CalculateCRC16ARC',
    swsId: 'SWS_Crc_00079',
    width: 16,
    polyHex: '0x8005 (CRC-16/ARC)',
    initHex: '0x0000',
    refIn: true,
    refOut: true,
    xorHex: '0x0000',
    checkHex: '0xBB3D',
    magicCheckHex: '0x0000',
    usedByProfiles: 'General CRC-16/ARC routines',
    page: 23,
  },
  {
    id: 'CRC32',
    apiName: 'Crc_CalculateCRC32',
    swsId: 'SWS_Crc_00081',
    width: 32,
    polyHex: '0x04C11DB7 (IEEE 802.3)',
    initHex: '0xFFFFFFFF',
    refIn: true,
    refOut: true,
    xorHex: '0xFFFFFFFF',
    checkHex: '0xCBF43926',
    magicCheckHex: '0xDEBB20E3',
    usedByProfiles: 'Ethernet / General 32-bit CRC',
    page: 24,
  },
  {
    id: 'CRC32P4',
    apiName: 'Crc_CalculateCRC32P4',
    swsId: 'SWS_Crc_00083',
    width: 32,
    polyHex: '0xF4ACFB13 (HD=6 up to 4KB)',
    initHex: '0xFFFFFFFF',
    refIn: true,
    refOut: true,
    xorHex: '0xFFFFFFFF',
    checkHex: '0x1697D06A',
    magicCheckHex: '0x904CDDBF',
    usedByProfiles: 'E2E Profile 4, 4m, 8, 8m, 44, 44m',
    page: 25,
  },
  {
    id: 'CRC64',
    apiName: 'Crc_CalculateCRC64',
    swsId: 'SWS_Crc_00085',
    width: 64,
    polyHex: '0x42F0E1EBA9EA3693 (ECMA)',
    initHex: '0xFFFFFFFFFFFFFFFF',
    refIn: true,
    refOut: true,
    xorHex: '0xFFFFFFFFFFFFFFFF',
    checkHex: '0x995DC9BBDF1939FA',
    magicCheckHex: '0x49958C9ABD7D353F',
    usedByProfiles: 'E2E Profile 7, 7m',
    page: 27,
  },
];

function reflectBits(val: bigint, width: number): bigint {
  let out = 0n;
  for (let i = 0; i < width; i++) {
    if ((val >> BigInt(i)) & 1n) {
      out |= 1n << BigInt(width - 1 - i);
    }
  }
  return out;
}

interface CrcParams {
  width: number;
  poly: bigint;
  init: bigint;
  refIn: boolean;
  refOut: boolean;
  xorOut: bigint;
}

const PARAMS: Record<CrcAlgorithmId, CrcParams> = {
  CRC8: { width: 8, poly: 0x1dn, init: 0xffn, refIn: false, refOut: false, xorOut: 0xffn },
  CRC8H2F: { width: 8, poly: 0x2fn, init: 0xffn, refIn: false, refOut: false, xorOut: 0xffn },
  CRC16: { width: 16, poly: 0x1021n, init: 0xffffn, refIn: false, refOut: false, xorOut: 0x0000n },
  CRC16ARC: { width: 16, poly: 0x8005n, init: 0x0000n, refIn: true, refOut: true, xorOut: 0x0000n },
  CRC32: { width: 32, poly: 0x04c11db7n, init: 0xffffffffn, refIn: true, refOut: true, xorOut: 0xffffffffn },
  CRC32P4: { width: 32, poly: 0xf4acfb13n, init: 0xffffffffn, refIn: true, refOut: true, xorOut: 0xffffffffn },
  CRC64: {
    width: 64,
    poly: 0x42f0e1eba9ea3693n,
    init: 0xffffffffffffffffn,
    refIn: true,
    refOut: true,
    xorOut: 0xffffffffffffffffn,
  },
};

export function computeAutosarCrc(algo: CrcAlgorithmId, bytes: number[]): bigint {
  const p = PARAMS[algo];
  const mask = (1n << BigInt(p.width)) - 1n;
  const topBit = 1n << BigInt(p.width - 1);
  let crc = p.init;

  for (const rawByte of bytes) {
    const b = p.refIn ? reflectBits(BigInt(rawByte & 0xff), 8) : BigInt(rawByte & 0xff);
    crc ^= b << BigInt(p.width - 8);
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & topBit) !== 0n) {
        crc = ((crc << 1n) ^ p.poly) & mask;
      } else {
        crc = (crc << 1n) & mask;
      }
    }
  }

  if (p.refOut) {
    crc = reflectBits(crc, p.width);
  }
  return (crc ^ p.xorOut) & mask;
}

/**
 * [SWS_Crc_00073] Crc_CalculateCRC8 with Crc_StartValue8 and Crc_IsFirstCall chaining.
 */
export function computeAutosarCrc8WithStart(
  bytes: number[],
  startValue: number,
  isFirstCall: boolean
): number {
  let crc = isFirstCall ? 0xff : (startValue ^ 0xff) & 0xff;
  for (const rawByte of bytes) {
    crc ^= rawByte & 0xff;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x80) !== 0 ? ((crc << 1) ^ 0x1d) & 0xff : (crc << 1) & 0xff;
    }
  }
  return (crc ^ 0xff) & 0xff;
}

/**
 * [PRS_E2E_00513] E2E Profile 11 Protect flow (Figure 6.99, CRCOffset = 0, CounterOffset = 8, DataLength = 64).
 */
export function protectE2eP11(
  dataId: number,
  counter: number,
  payload6: number[],
  dataIdMode: 'BOTH' | 'NIBBLE' = 'BOTH'
): { crc: number; byte1: number; frame: number[]; didLow: number; didHigh: number; didHighNibble: number } {
  const didLow = dataId & 0xff;
  const didHigh = (dataId >> 8) & 0xff;
  const didHighNibble = didHigh & 0x0f;
  const cnt = counter & 0x0f;
  const byte1 = dataIdMode === 'NIBBLE' ? ((didHighNibble << 4) | cnt) & 0xff : cnt;

  const dataTail = payload6.slice(0, 6).map((b) => b & 0xff);
  while (dataTail.length < 6) dataTail.push(0);

  // Figure 6.99: start with DataID low byte using StartValue8=0xFF, IsFirstCall=FALSE
  let computedCrc = computeAutosarCrc8WithStart([didLow], 0xff, false);
  if (dataIdMode === 'BOTH') {
    computedCrc = computeAutosarCrc8WithStart([didHigh], computedCrc, false);
  } else {
    computedCrc = computeAutosarCrc8WithStart([0x00], computedCrc, false);
  }
  // Offset = 0 -> compute over Data[1..Length-1]
  computedCrc = computeAutosarCrc8WithStart([byte1, ...dataTail], computedCrc, false);
  const crc = (computedCrc ^ 0xff) & 0xff;

  return {
    crc,
    byte1,
    frame: [crc, byte1, ...dataTail],
    didLow,
    didHigh,
    didHighNibble,
  };
}

/**
 * [SWS_Crc_00077] Crc_CalculateCRC16 (CCITT-FALSE, poly 0x1021, init 0xFFFF, xor 0x0000).
 */
export function computeAutosarCrc16WithStart(
  bytes: number[],
  startValue: number,
  isFirstCall: boolean
): number {
  let crc = isFirstCall ? 0xffff : startValue & 0xffff;
  for (const rawByte of bytes) {
    crc ^= (rawByte & 0xff) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc & 0xffff;
}

export type P05ProfileStatus =
  | 'E2E_P05STATUS_OK'
  | 'E2E_P05STATUS_NONEWDATA'
  | 'E2E_P05STATUS_ERROR'
  | 'E2E_P05STATUS_REPEATED'
  | 'E2E_P05STATUS_OKSOMELOST'
  | 'E2E_P05STATUS_WRONGSEQUENCE';

export type E2EApiReturn = 'E2E_E_OK' | 'E2E_E_INPUTERR_NULL' | 'E2E_E_INPUTERR_WRONG';

function computeP05CrcOverBuffer(data: number[], dataId: number, offsetBytes: number): number {
  let computedCrc = 0xffff;
  if (offsetBytes > 0) {
    computedCrc = computeAutosarCrc16WithStart(data.slice(0, offsetBytes), 0xffff, true);
    computedCrc = computeAutosarCrc16WithStart(data.slice(offsetBytes + 2), computedCrc, false);
  } else {
    computedCrc = computeAutosarCrc16WithStart(data.slice(2), 0xffff, true);
  }
  computedCrc = computeAutosarCrc16WithStart([dataId & 0xff], computedCrc, false);
  computedCrc = computeAutosarCrc16WithStart([(dataId >> 8) & 0xff], computedCrc, false);
  return computedCrc & 0xffff;
}

/**
 * [PRS_E2E_00406] E2E Profile 5 Protect (Table 6.25..6.28: CRC16 LE at Offset, Counter at Offset+2).
 */
export function protectE2eP05(
  dataId: number,
  counter: number,
  payload: number[],
  offsetBits = 64
): { apiReturn: E2EApiReturn; crc: number; counter: number; offsetBytes: number; frame: number[] } {
  const offsetBytes = Math.floor(offsetBits / 8);
  const frame = payload.map((b) => b & 0xff);
  while (frame.length < offsetBytes + 3) frame.push(0);
  if (offsetBits % 8 !== 0 || frame.length < 3 || offsetBytes > frame.length - 3) {
    return { apiReturn: 'E2E_E_INPUTERR_WRONG', crc: 0, counter: counter & 0xff, offsetBytes, frame };
  }
  const cnt = counter & 0xff;
  frame[offsetBytes + 2] = cnt;
  const crc = computeP05CrcOverBuffer(frame, dataId, offsetBytes);
  frame[offsetBytes] = crc & 0xff;
  frame[offsetBytes + 1] = (crc >> 8) & 0xff;
  return { apiReturn: 'E2E_E_OK', crc, counter: cnt, offsetBytes, frame };
}

/**
 * [PRS_E2E_00411..00416] E2E Profile 5 Check (distinguishes API return vs Profile Status).
 */
export function checkE2eP05(opts: {
  dataId: number;
  offsetBits: number;
  expectedLengthBytes: number;
  maxDeltaCounter: number;
  newDataAvailable: boolean;
  receivedBytes: number[] | null;
  prevCounter: number | null;
}): {
  apiReturn: E2EApiReturn;
  status: P05ProfileStatus;
  receivedCrc: number | null;
  computedCrc: number | null;
  receivedCounter: number | null;
  deltaCounter: number | null;
  nextCounter: number | null;
} {
  const { dataId, offsetBits, expectedLengthBytes, maxDeltaCounter, newDataAvailable, receivedBytes, prevCounter } = opts;
  if (!receivedBytes) {
    return {
      apiReturn: 'E2E_E_INPUTERR_NULL',
      status: 'E2E_P05STATUS_ERROR',
      receivedCrc: null,
      computedCrc: null,
      receivedCounter: null,
      deltaCounter: null,
      nextCounter: prevCounter,
    };
  }
  const offsetBytes = Math.floor(offsetBits / 8);
  if (offsetBits % 8 !== 0 || receivedBytes.length !== expectedLengthBytes || offsetBytes > receivedBytes.length - 3) {
    return {
      apiReturn: 'E2E_E_INPUTERR_WRONG',
      status: 'E2E_P05STATUS_ERROR',
      receivedCrc: null,
      computedCrc: null,
      receivedCounter: null,
      deltaCounter: null,
      nextCounter: prevCounter,
    };
  }
  if (!newDataAvailable) {
    return {
      apiReturn: 'E2E_E_OK',
      status: 'E2E_P05STATUS_NONEWDATA',
      receivedCrc: null,
      computedCrc: null,
      receivedCounter: null,
      deltaCounter: null,
      nextCounter: prevCounter,
    };
  }
  const rxCrc = (receivedBytes[offsetBytes] & 0xff) | ((receivedBytes[offsetBytes + 1] & 0xff) << 8);
  const rxCounter = receivedBytes[offsetBytes + 2] & 0xff;
  const calcCrc = computeP05CrcOverBuffer(receivedBytes, dataId, offsetBytes);
  if (rxCrc !== calcCrc) {
    return {
      apiReturn: 'E2E_E_OK',
      status: 'E2E_P05STATUS_ERROR',
      receivedCrc: rxCrc,
      computedCrc: calcCrc,
      receivedCounter: rxCounter,
      deltaCounter: null,
      nextCounter: prevCounter,
    };
  }
  if (prevCounter === null) {
    // Initial sample after reset: counter history established -> OK
    return {
      apiReturn: 'E2E_E_OK',
      status: 'E2E_P05STATUS_OK',
      receivedCrc: rxCrc,
      computedCrc: calcCrc,
      receivedCounter: rxCounter,
      deltaCounter: 1,
      nextCounter: rxCounter,
    };
  }
  const delta = (rxCounter - prevCounter + 256) % 256;
  let status: P05ProfileStatus = 'E2E_P05STATUS_WRONGSEQUENCE';
  if (delta === 0) status = 'E2E_P05STATUS_REPEATED';
  else if (delta === 1) status = 'E2E_P05STATUS_OK';
  else if (delta <= maxDeltaCounter) status = 'E2E_P05STATUS_OKSOMELOST';
  return {
    apiReturn: 'E2E_E_OK',
    status,
    receivedCrc: rxCrc,
    computedCrc: calcCrc,
    receivedCounter: rxCounter,
    deltaCounter: delta,
    nextCounter: rxCounter,
  };
}

export function formatCrcHex(algo: CrcAlgorithmId, value: bigint): string {
  const spec = CRC_ALGORITHMS.find((a) => a.id === algo)!;
  const chars = spec.width / 4;
  return '0x' + value.toString(16).toUpperCase().padStart(chars, '0');
}
