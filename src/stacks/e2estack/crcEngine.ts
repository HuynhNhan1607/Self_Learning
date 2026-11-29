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

export function formatCrcHex(algo: CrcAlgorithmId, value: bigint): string {
  const spec = CRC_ALGORITHMS.find((a) => a.id === algo)!;
  const chars = spec.width / 4;
  return '0x' + value.toString(16).toUpperCase().padStart(chars, '0');
}
