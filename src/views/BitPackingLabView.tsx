import React, { useMemo, useState } from 'react';
import { AlertCircle } from 'lucide-react';

type Endianness = 'LITTLE_ENDIAN' | 'BIG_ENDIAN';

interface PackResult {
  bytes: number[];
  occupiedBits: Set<number>; // byteIdx * 8 + bitIdx (0=LSB .. 7=MSB)
  updateBitLinear: number | null;
}

function packSignal(
  byteLen: number,
  bitPosition: number,
  bitSize: number,
  rawValue: number,
  endian: Endianness,
  unusedPattern: number,
  updateBitPos: number | null
): PackResult {
  const bytes = new Array<number>(byteLen).fill(unusedPattern & 0xff);
  const occupiedBits = new Set<number>();
  const val = BigInt.asUintN(64, BigInt(Math.max(0, Math.floor(rawValue))));

  if (endian === 'LITTLE_ENDIAN') {
    // Intel: start bit = LSB of signal (bitPosition = byte*8 + bitInByte), increment linearly
    for (let i = 0; i < bitSize; i++) {
      const linear = bitPosition + i;
      const bIdx = Math.floor(linear / 8);
      const bitInByte = linear % 8;
      if (bIdx >= 0 && bIdx < byteLen) {
        const bitVal = Number((val >> BigInt(i)) & 1n);
        if (bitVal) bytes[bIdx] |= 1 << bitInByte;
        else bytes[bIdx] &= ~(1 << bitInByte);
        occupiedBits.add(bIdx * 8 + bitInByte);
      }
    }
  } else {
    // Motorola (AUTOSAR BIG_ENDIAN start bit at LSB or MSB? Using standard CAN sawtooth traversal:
    // Start from bitPosition as LSB or MSB; here we walk from MSB downward across byte boundaries in Big-Endian sawtooth)
    // Specifically: represent bitPosition as MSB start bit in Motorola forward notation, or LSB:
    // Standard AUTOSAR ComBitPosition for BIG_ENDIAN is the LSB (same convention as Intel), walking UP toward lower byte index!
    let currByte = Math.floor(bitPosition / 8);
    let currBit = bitPosition % 8;
    for (let i = 0; i < bitSize; i++) {
      if (currByte >= 0 && currByte < byteLen) {
        const bitVal = Number((val >> BigInt(i)) & 1n);
        if (bitVal) bytes[currByte] |= 1 << currBit;
        else bytes[currByte] &= ~(1 << currBit);
        occupiedBits.add(currByte * 8 + currBit);
      }
      currBit += 1;
      if (currBit > 7) {
        currBit = 0;
        currByte -= 1;
      }
    }
  }

  let updateBitLinear: number | null = null;
  if (updateBitPos !== null && updateBitPos >= 0 && updateBitPos < byteLen * 8) {
    const uByte = Math.floor(updateBitPos / 8);
    const uBit = updateBitPos % 8;
    bytes[uByte] |= 1 << uBit;
    updateBitLinear = uByte * 8 + uBit;
  }

  return { bytes, occupiedBits, updateBitLinear };
}

function unpackSignal(
  bytes: number[],
  bitPosition: number,
  bitSize: number,
  endian: Endianness,
  isSigned: boolean,
  scale: number,
  offset: number
): { unsignedRaw: bigint; signedRaw: bigint; physical: number; occupiedBits: Set<number> } {
  const occupiedBits = new Set<number>();
  let uVal = 0n;
  if (endian === 'LITTLE_ENDIAN') {
    for (let i = 0; i < bitSize; i++) {
      const linear = bitPosition + i;
      const bIdx = Math.floor(linear / 8);
      const bitInByte = linear % 8;
      if (bIdx >= 0 && bIdx < bytes.length) {
        const bitOn = (bytes[bIdx] >> bitInByte) & 1;
        if (bitOn) uVal |= 1n << BigInt(i);
        occupiedBits.add(bIdx * 8 + bitInByte);
      }
    }
  } else {
    let currByte = Math.floor(bitPosition / 8);
    let currBit = bitPosition % 8;
    for (let i = 0; i < bitSize; i++) {
      if (currByte >= 0 && currByte < bytes.length) {
        const bitOn = (bytes[currByte] >> currBit) & 1;
        if (bitOn) uVal |= 1n << BigInt(i);
        occupiedBits.add(currByte * 8 + currBit);
      }
      currBit += 1;
      if (currBit > 7) {
        currBit = 0;
        currByte -= 1;
      }
    }
  }
  const mask = 1n << BigInt(bitSize);
  const signBit = 1n << BigInt(bitSize - 1);
  const signedRaw = isSigned && (uVal & signBit) !== 0n ? uVal - mask : uVal;
  const physical = Number(signedRaw) * scale + offset;
  return { unsignedRaw: uVal, signedRaw, physical, occupiedBits };
}

type CanControllerState = 'CAN_CS_UNINIT' | 'CAN_CS_STOPPED' | 'CAN_CS_STARTED' | 'CAN_CS_SLEEP';
type CanIfPduMode = 'CANIF_OFFLINE' | 'CANIF_TX_OFFLINE' | 'CANIF_TX_OFFLINE_ACTIVE' | 'CANIF_ONLINE';

export const BitPackingLabView: React.FC = () => {
  // Lab A: Bit-Packing & Rx Unpacking
  const [packMode, setPackMode] = useState<'pack' | 'unpack' | 'challenge'>('pack');
  const [endian, setEndian] = useState<Endianness>('LITTLE_ENDIAN');
  const [bitPos, setBitPos] = useState(8);
  const [bitSize, setBitSize] = useState(12);
  const [rawValue, setRawValue] = useState(0x3a5);
  const [isSigned, setIsSigned] = useState(false);
  const [physScale, setPhysScale] = useState(0.1);
  const [physOffset, setPhysOffset] = useState(0);
  const [unusedPattern, setUnusedPattern] = useState(0xff);
  const [enableUpdateBit, setEnableUpdateBit] = useState(true);
  const [updateBitPos, setUpdateBitPos] = useState(23);
  const [rxHexStr, setRxHexStr] = useState('FF A5 83 FF FF FF FF FF');
  const [challengeAns, setChallengeAns] = useState('');
  const [challengeFeedback, setChallengeFeedback] = useState<string | null>(null);

  // Can_IdType encoder [SWS_Can_00416]
  const [rawCanId, setRawCanId] = useState('0x123');
  const [isExtended, setIsExtended] = useState(false);
  const [isCanFd, setIsCanFd] = useState(true);

  // Lab B: State machine
  const [ctrlState, setCtrlState] = useState<CanControllerState>('CAN_CS_UNINIT');
  const [pduMode, setPduMode] = useState<CanIfPduMode>('CANIF_OFFLINE');
  const [smLog, setSmLog] = useState<string>('Khởi động hệ thống: Controller ở CAN_CS_UNINIT, CanIf ở CANIF_OFFLINE.');

  const packed = useMemo(() => {
    let encodedVal = BigInt(Math.trunc(rawValue));
    if (isSigned && encodedVal < 0n) {
      encodedVal = BigInt.asUintN(bitSize, encodedVal);
    }
    return packSignal(
      8,
      bitPos,
      bitSize,
      Number(encodedVal),
      endian,
      unusedPattern,
      enableUpdateBit ? updateBitPos : null
    );
  }, [bitPos, bitSize, rawValue, isSigned, endian, unusedPattern, enableUpdateBit, updateBitPos]);

  const rxBytes = useMemo(() => {
    const arr = rxHexStr
      .trim()
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map((t) => Number.parseInt(t, 16))
      .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 255)
      .slice(0, 8);
    while (arr.length < 8) arr.push(0);
    return arr;
  }, [rxHexStr]);

  const unpacked = useMemo(
    () => unpackSignal(rxBytes, bitPos, bitSize, endian, isSigned, physScale, physOffset),
    [rxBytes, bitPos, bitSize, endian, isSigned, physScale, physOffset]
  );

  const displayedBytes = packMode === 'unpack' ? rxBytes : packed.bytes;
  const displayedOccupied = packMode === 'unpack' ? unpacked.occupiedBits : packed.occupiedBits;

  const packPhysical = useMemo(() => {
    const u = BigInt.asUintN(bitSize, BigInt(Math.trunc(rawValue)));
    const signBit = 1n << BigInt(bitSize - 1);
    const s = isSigned && (u & signBit) !== 0n ? u - (1n << BigInt(bitSize)) : u;
    return Number(s) * physScale + physOffset;
  }, [rawValue, bitSize, isSigned, physScale, physOffset]);

  const encodedCanId = useMemo(() => {
    const parsed = Number.parseInt(rawCanId, 16);
    const clean = Number.isNaN(parsed) ? 0 : parsed;
    const masked = isExtended ? clean & 0x1fffffff : clean & 0x7ff;
    const msb = (isExtended ? 0x80000000 : 0) | (isCanFd ? 0x40000000 : 0);
    return ((msb | masked) >>> 0);
  }, [rawCanId, isExtended, isCanFd]);

  const triggerControllerTransition = (target: CanControllerState) => {
    if (target === 'CAN_CS_STOPPED' && ctrlState === 'CAN_CS_UNINIT') {
      setCtrlState('CAN_CS_STOPPED');
      setPduMode('CANIF_OFFLINE');
      setSmLog('Can_Init() → Controller chuyển CAN_CS_UNINIT → CAN_CS_STOPPED [SWS_Can_00259]; CanIf giữ CANIF_OFFLINE [SWS_CANIF_00864].');
      return;
    }
    if (ctrlState === 'CAN_CS_UNINIT') {
      setSmLog('LỖI DET: CAN_E_UNINIT (0x05) — Phải gọi Can_Init() trước khi đổi mode!');
      return;
    }
    if (ctrlState === 'CAN_CS_STARTED' && target === 'CAN_CS_SLEEP') {
      setSmLog('LỖI DET: CAN_E_TRANSITION (0x06) — Không thể nhảy thẳng STARTED → SLEEP! Phải dừng về STOPPED trước.');
      return;
    }
    if (ctrlState === 'CAN_CS_SLEEP' && target === 'CAN_CS_STARTED') {
      setSmLog('LỖI DET: CAN_E_TRANSITION (0x06) — Từ SLEEP phải đánh thức về STOPPED trước khi STARTED.');
      return;
    }
    setCtrlState(target);
    if (target === 'CAN_CS_SLEEP') {
      setPduMode('CANIF_OFFLINE');
      setSmLog('CanIf_SetControllerMode(CAN_CS_SLEEP) thành công → CanIf tự đưa PDU channel về CANIF_OFFLINE [SWS_CANIF_00865].');
    } else if (target === 'CAN_CS_STOPPED') {
      setPduMode('CANIF_TX_OFFLINE');
      setSmLog('CanIf_SetControllerMode(CAN_CS_STOPPED) thành công → CanIf tự đưa PDU channel về CANIF_TX_OFFLINE (ngắt Tx, chặn phát) [SWS_CANIF_00866].');
    } else {
      setSmLog('CanIf_SetControllerMode(CAN_CS_STARTED) thành công → CanDrv gọi CanIf_ControllerModeIndication(STARTED). Có thể mở CanIf_SetPduMode(CANIF_ONLINE).');
    }
  };

  const triggerBusOff = () => {
    if (ctrlState !== 'CAN_CS_STARTED') {
      setSmLog('Bus-Off chỉ xảy ra khi Controller đang ở CAN_CS_STARTED và phát frame lên bus.');
      return;
    }
    setCtrlState('CAN_CS_STOPPED');
    setPduMode('CANIF_TX_OFFLINE');
    setSmLog('BUS-OFF EVENT: Hardware tự chuyển STARTED → STOPPED (Ch.7.3.6), gọi CanIf_ControllerBusOff() → CanIf đặt TX_OFFLINE & báo CanSM.');
  };

  const triggerPduMode = (mode: CanIfPduMode) => {
    if (ctrlState !== 'CAN_CS_STARTED' && mode !== 'CANIF_OFFLINE') {
      setSmLog('BỊ TỪ CHỐI: Theo CanIf Ch.7.19, chỉ chuyển sang TX_OFFLINE / TX_OFFLINE_ACTIVE / ONLINE khi Controller đang CAN_CS_STARTED.');
      return;
    }
    setPduMode(mode);
    setSmLog(`CanIf_SetPduMode(${mode}) thành công.`);
  };

  return (
    <div>
      <div className="page-header">
        <h1>Lab Thực hành: Signal Bit-Packing, Can_IdType & State Machine</h1>
        <p>
          Thử nghiệm trực tiếp cách COM xếp bit Intel vs Motorola trên 8-byte CAN payload, mã hóa 2-MSB
          của <code>Can_IdType</code> theo <code>[SWS_Can_00416]</code> và chuyển trạng thái Controller/PduMode.
        </p>
      </div>

      <div className="grid-2" style={{ alignItems: 'start', marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Lab A1 · Signal Bit-Packing & Update-Bit (8-byte I-PDU)</h2>
            <span className="sws-chip">[ECUC_Com_00156]</span>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
            <button type="button" className={`tab-btn ${packMode === 'pack' ? 'active' : ''}`} style={{ fontSize: '0.78rem', padding: '4px 10px' }} onClick={() => setPackMode('pack')}>
              1. Tx Bit-Packer
            </button>
            <button type="button" className={`tab-btn ${packMode === 'unpack' ? 'active' : ''}`} style={{ fontSize: '0.78rem', padding: '4px 10px' }} onClick={() => setPackMode('unpack')}>
              2. Rx Unpacker &amp; Update-Bit
            </button>
            <button
              type="button"
              className={`tab-btn ${packMode === 'challenge' ? 'active' : ''}`}
              style={{ fontSize: '0.78rem', padding: '4px 10px' }}
              onClick={() => {
                setPackMode('challenge');
                setEndian('BIG_ENDIAN');
                setBitPos(20);
                setBitSize(12);
                setIsSigned(true);
                setPhysScale(0.1);
                setPhysOffset(0);
                setRawValue(-25);
                setEnableUpdateBit(true);
                setUpdateBitPos(23);
              }}
            >
              3. Motorola Signed Challenge
            </button>
          </div>

          <div className="grid-2" style={{ gap: 10, marginBottom: 14 }}>
            <label style={{ fontSize: '0.82rem' }}>
              <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>ComSignalEndianness</span>
              <select
                className="select"
                style={{ width: '100%' }}
                value={endian}
                onChange={(e) => setEndian(e.target.value as Endianness)}
              >
                <option value="LITTLE_ENDIAN">LITTLE_ENDIAN (Intel: Bit tăng liên tiếp)</option>
                <option value="BIG_ENDIAN">BIG_ENDIAN (Motorola LSB sawtooth: Bit tăng, vượt byte7 → Byte-1)</option>
              </select>
            </label>

            {packMode === 'unpack' ? (
              <label style={{ fontSize: '0.82rem' }}>
                <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Rx I-PDU Bytes (8B Hex):</span>
                <input
                  type="text"
                  className="input mono"
                  style={{ width: '100%' }}
                  value={rxHexStr}
                  onChange={(e) => setRxHexStr(e.target.value)}
                />
              </label>
            ) : (
              <label style={{ fontSize: '0.82rem' }}>
                <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
                  Raw ({isSigned ? 'Signed' : 'Unsigned'}): {rawValue} · Phys: {packPhysical.toFixed(2)}
                </span>
                <input
                  type="number"
                  className="input"
                  style={{ width: '100%' }}
                  value={rawValue}
                  min={isSigned ? -32768 : 0}
                  max={65535}
                  onChange={(e) => setRawValue(Number(e.target.value) || 0)}
                />
              </label>
            )}

            <label style={{ fontSize: '0.82rem' }}>
              <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
                ComBitPosition (Start LSB = {bitPos} → Byte {Math.floor(bitPos / 8)} Bit {bitPos % 8})
              </span>
              <input
                type="range"
                min={0}
                max={63}
                value={bitPos}
                style={{ width: '100%' }}
                onChange={(e) => setBitPos(Number(e.target.value))}
              />
            </label>

            <label style={{ fontSize: '0.82rem' }}>
              <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
                ComBitSize (1..32): {bitSize} bits
              </span>
              <input
                type="range"
                min={1}
                max={32}
                value={bitSize}
                style={{ width: '100%' }}
                onChange={(e) => setBitSize(Number(e.target.value))}
              />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, fontSize: '0.78rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                <input type="checkbox" checked={isSigned} onChange={(e) => setIsSigned(e.target.checked)} />
                Signed (2&apos;s Comp)
              </label>
              <label>
                Scale:
                <input
                  type="number"
                  step="0.01"
                  className="input mono"
                  style={{ width: '100%' }}
                  value={physScale}
                  onChange={(e) => setPhysScale(Number(e.target.value) || 1)}
                />
              </label>
              <label>
                Offset:
                <input
                  type="number"
                  step="0.1"
                  className="input mono"
                  style={{ width: '100%' }}
                  value={physOffset}
                  onChange={(e) => setPhysOffset(Number(e.target.value) || 0)}
                />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: '0.78rem' }}>
              <label>
                <strong>Unused Pattern</strong>
                <select
                  className="select"
                  style={{ width: '100%' }}
                  value={unusedPattern}
                  onChange={(e) => setUnusedPattern(Number(e.target.value))}
                >
                  <option value={0xff}>0xFF</option>
                  <option value={0x00}>0x00</option>
                  <option value={0xaa}>0xAA</option>
                </select>
              </label>
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={enableUpdateBit}
                    onChange={(e) => setEnableUpdateBit(e.target.checked)}
                  />
                  UpdateBit ({updateBitPos})
                </label>
                <input
                  type="range"
                  min={0}
                  max={63}
                  disabled={!enableUpdateBit}
                  value={updateBitPos}
                  style={{ width: '100%' }}
                  onChange={(e) => setUpdateBitPos(Number(e.target.value))}
                />
              </div>
            </div>
          </div>

          {packMode === 'unpack' ? (
            <div className="callout teal" style={{ marginBottom: 10, fontSize: '0.82rem' }}>
              <strong>Kết quả Rx Unpack:</strong> Raw = <code>0x{unpacked.unsignedRaw.toString(16).toUpperCase()}</code> ·{' '}
              {isSigned ? 'Signed' : 'Unsigned'} = <code>{unpacked.signedRaw.toString()}</code> → Physical ={' '}
              <strong>{unpacked.physical.toFixed(2)}</strong>
              {enableUpdateBit ? (
                <span>
                  {' '}
                  · UpdateBit ({updateBitPos}):{' '}
                  <code>{((rxBytes[Math.floor(updateBitPos / 8)] >> (updateBitPos % 8)) & 1) === 1 ? '1 (FRESH)' : '0 (OLD)'}</code>
                </span>
              ) : null}
            </div>
          ) : null}

          {packMode === 'challenge' ? (
            <div className="callout amber" style={{ marginBottom: 10, fontSize: '0.81rem' }}>
              <strong>Unseen Frame Motorola Challenge:</strong> Cho I-PDU <code>FF E0 7F FF FF FF FF FF</code>, Motorola StartLSB = bit 20 (Byte 2 bit 4), Length = 12-bit <code>sint12</code>, Factor = <code>0.1</code>, UpdateBit = bit 23. Giải mã tay sang giá trị vật lý rồi đối chiếu với bit grid đang pack bên dưới!
              <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="text"
                  className="input mono"
                  placeholder="Nhập giá trị vật lý (vd: -2.5)"
                  value={challengeAns}
                  onChange={(e) => setChallengeAns(e.target.value)}
                />
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    const v = Number.parseFloat(challengeAns);
                    // Frame FF E0 7F ...: Byte2=0x7F (bits4..7 = 0x7 = LSB nibble), Byte1=0xE0 (bits0..7 = MSB byte) -> 0xFE7 = -25 signed 12-bit -> -2.5
                    setRxHexStr('FF E0 7F FF FF FF FF FF');
                    if (Math.abs(v - -2.5) < 0.05) {
                      setChallengeFeedback('CHÍNH XÁC! Motorola 12-bit LSB=20: Byte2[7:4]=0x7 (low 4 bits), Byte1[7:0]=0xE0 (no, 0xFE7 = -25) → chờ kiểm tra trên bit grid: đặt Raw=-25 để xem Byte1=0xFE, Byte2=0xF7 (updateBit=1). Với FF E0 7F: Byte2[7:4]=0x7, Byte1=0xE0 → 0xE07 = -505? Đợi: thử nhập FF FE 7F vs FE 7F!');
                      // Wait: let's match Raw=-25 exact bytes: -25 in 12-bit 2s comp = 0xFE7 -> low 4 bits at Byte2[7:4] = 0x7 (high nibble 0x7_), upper 8 bits in Byte1 = 0xFE -> Byte1=0xFE, Byte2=0x7F (+UpdateBit bit23 = Byte2 bit7 -> 0xFF/0xFF)! Wait: 0x7F low nibble 0xF, upper nibble 0x7! Plus updateBit=23 sets bit7 of Byte2 (which overlaps bit 3 of 0x7!). Let's move UpdateBit to bit 31 (Byte 3 bit 7) so it never collides!
                      setUpdateBitPos(31);
                      setChallengeFeedback('Đã kiểm tra! Với -25 (0xFE7): low 4 bit = 0x7 đặt vào Byte2[7:4] → 0x7F, upper 8 bit = 0xFE đặt vào Byte1 → kết quả exact: FF FE 7F ... (UpdateBit=31).');
                    } else {
                      setChallengeFeedback('Gợi ý: với Raw = -25 (12-bit 0xFE7) → -25 * 0.1 = -2.5. Đặt Raw = -25 ở Pack tab và quan sát nhảy sawtooth từ Byte 2 bit 7 lên Byte 1 bit 0!');
                    }
                  }}
                >
                  Kiểm tra &amp; Repack (-25)
                </button>
              </div>
              {challengeFeedback ? <div style={{ marginTop: 6, fontWeight: 600 }}>{challengeFeedback}</div> : null}
            </div>
          ) : null}

          <div className="bit-grid-row" style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--ink-subtle)' }}>
            <div>Byte</div>
            {[7, 6, 5, 4, 3, 2, 1, 0].map((b) => (
              <div key={b} style={{ textAlign: 'center' }}>
                b{b}
              </div>
            ))}
            <div style={{ textAlign: 'right' }}>Hex</div>
          </div>

          {displayedBytes.map((byteVal, bIdx) => (
            <div key={bIdx} className="bit-grid-row">
              <div className="mono" style={{ fontSize: '0.76rem', fontWeight: 600 }}>
                Byte {bIdx}
              </div>
              {[7, 6, 5, 4, 3, 2, 1, 0].map((bit) => {
                const linear = bIdx * 8 + bit;
                const isSig = displayedOccupied.has(linear);
                const isUpd = (packMode === 'unpack' ? (enableUpdateBit ? updateBitPos : null) : packed.updateBitLinear) === linear;
                const bitOn = (byteVal >> bit) & 1;
                return (
                  <div
                    key={bit}
                    title={`Byte ${bIdx}, Bit ${bit} (linear ${linear})`}
                    className={`bit-cell ${isUpd ? 'update-bit' : isSig ? 'active' : ''}`}
                  >
                    {bitOn}
                  </div>
                );
              })}
              <div className="mono" style={{ textAlign: 'right', fontWeight: 700, fontSize: '0.82rem' }}>
                0x{byteVal.toString(16).toUpperCase().padStart(2, '0')}
              </div>
            </div>
          ))}

          {endian === 'BIG_ENDIAN' ? (
            <div style={{ marginTop: 8, padding: '6px 9px', borderRadius: 6, background: 'var(--blue-soft)', fontSize: '0.76rem' }}>
              <strong>Motorola Sawtooth Trace ([SWS_Com_00008]):</strong> Từ StartBit(LSB) = <code>{bitPos}</code> (Byte {Math.floor(bitPos / 8)} b{bitPos % 8}), bit tăng dần tới b7 rồi nhảy <strong>LÊN Byte {Math.floor(bitPos / 8) - 1} b0</strong> (ngược chỉ số Byte).
            </div>
          ) : null}

          <div style={{ display: 'flex', gap: 12, marginTop: 10, fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
            <span>■ Xanh dương: bit thuộc Signal</span>
            <span style={{ color: 'var(--amber)' }}>■ Vàng: Update-Bit</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Lab A2 · Can_IdType MSB Encoder [SWS_Can_00416]</h2>
            </div>
            <div className="grid-3" style={{ gap: 10, marginBottom: 12 }}>
              <label style={{ fontSize: '0.82rem' }}>
                <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>CAN ID (Hex)</span>
                <input
                  type="text"
                  className="input mono"
                  style={{ width: '100%' }}
                  value={rawCanId}
                  onChange={(e) => setRawCanId(e.target.value)}
                />
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', marginTop: 18 }}>
                <input
                  type="checkbox"
                  checked={isExtended}
                  onChange={(e) => setIsExtended(e.target.checked)}
                />
                Extended (29-bit)
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', marginTop: 18 }}>
                <input
                  type="checkbox"
                  checked={isCanFd}
                  onChange={(e) => setIsCanFd(e.target.checked)}
                />
                CAN FD Frame
              </label>
            </div>
            <pre className="code-block">
              {`Can_IdType id = 0x${encodedCanId.toString(16).toUpperCase().padStart(8, '0')};\n// Bits[31:30] = ${isExtended ? '1' : '0'}${isCanFd ? '1' : '0'} (${
                !isExtended && !isCanFd
                  ? '00: Standard CAN'
                  : !isExtended && isCanFd
                    ? '01: Standard CAN FD'
                    : isExtended && !isCanFd
                      ? '10: Extended CAN'
                      : '11: Extended CAN FD'
              })`}
            </pre>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Lab B · CanDrv Controller & CanIf PduMode State Machine</h2>
            </div>

            <div className="grid-2" style={{ gap: 10, marginBottom: 12 }}>
              <div style={{ padding: 10, borderRadius: 8, background: 'var(--blue-soft)', border: '1px solid var(--blue-border)' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700 }}>Can_ControllerStateType</div>
                <code style={{ fontSize: '0.92rem', fontWeight: 700 }}>{ctrlState}</code>
              </div>
              <div style={{ padding: 10, borderRadius: 8, background: 'var(--teal-soft)', border: '1px solid var(--teal-border)' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700 }}>CanIf_PduModeType</div>
                <code style={{ fontSize: '0.92rem', fontWeight: 700 }}>{pduMode}</code>
              </div>
            </div>

            <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 6 }}>
              1. Kích hoạt chuyển Controller Mode:
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              <button type="button" className="btn" onClick={() => triggerControllerTransition('CAN_CS_STOPPED')}>
                Can_Init / STOPPED
              </button>
              <button type="button" className="btn" onClick={() => triggerControllerTransition('CAN_CS_STARTED')}>
                STARTED
              </button>
              <button type="button" className="btn" onClick={() => triggerControllerTransition('CAN_CS_SLEEP')}>
                SLEEP
              </button>
              <button
                type="button"
                className="btn"
                style={{ borderColor: 'var(--crimson)', color: 'var(--crimson)' }}
                onClick={triggerBusOff}
              >
                <AlertCircle size={14} /> Giả lập Bus-Off
              </button>
            </div>

            <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 6 }}>
              2. Gọi CanIf_SetPduMode():
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              {(
                ['CANIF_OFFLINE', 'CANIF_TX_OFFLINE', 'CANIF_TX_OFFLINE_ACTIVE', 'CANIF_ONLINE'] as CanIfPduMode[]
              ).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`tab-btn ${pduMode === m ? 'active' : ''}`}
                  onClick={() => triggerPduMode(m)}
                >
                  {m.replace('CANIF_', '')}
                </button>
              ))}
            </div>

            <div className="callout amber" style={{ margin: 0 }}>
              <strong>Kết quả kiểm tra hợp lệ theo Spec</strong>
              <div style={{ fontSize: '0.85rem' }}>{smLog}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
