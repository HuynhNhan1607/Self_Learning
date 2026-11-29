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

type CanControllerState = 'CAN_CS_UNINIT' | 'CAN_CS_STOPPED' | 'CAN_CS_STARTED' | 'CAN_CS_SLEEP';
type CanIfPduMode = 'CANIF_OFFLINE' | 'CANIF_TX_OFFLINE' | 'CANIF_TX_OFFLINE_ACTIVE' | 'CANIF_ONLINE';

export const BitPackingLabView: React.FC = () => {
  // Lab A: Bit-Packing & Can_IdType
  const [endian, setEndian] = useState<Endianness>('LITTLE_ENDIAN');
  const [bitPos, setBitPos] = useState(8);
  const [bitSize, setBitSize] = useState(12);
  const [rawValue, setRawValue] = useState(0x3a5);
  const [unusedPattern, setUnusedPattern] = useState(0xff);
  const [enableUpdateBit, setEnableUpdateBit] = useState(true);
  const [updateBitPos, setUpdateBitPos] = useState(23);

  // Can_IdType encoder [SWS_Can_00416]
  const [rawCanId, setRawCanId] = useState('0x123');
  const [isExtended, setIsExtended] = useState(false);
  const [isCanFd, setIsCanFd] = useState(true);

  // Lab B: State machine
  const [ctrlState, setCtrlState] = useState<CanControllerState>('CAN_CS_UNINIT');
  const [pduMode, setPduMode] = useState<CanIfPduMode>('CANIF_OFFLINE');
  const [smLog, setSmLog] = useState<string>('Khởi động hệ thống: Controller ở CAN_CS_UNINIT, CanIf ở CANIF_OFFLINE.');

  const packed = useMemo(
    () =>
      packSignal(
        8,
        bitPos,
        bitSize,
        rawValue,
        endian,
        unusedPattern,
        enableUpdateBit ? updateBitPos : null
      ),
    [bitPos, bitSize, rawValue, endian, unusedPattern, enableUpdateBit, updateBitPos]
  );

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
    if (target === 'CAN_CS_STOPPED' || target === 'CAN_CS_SLEEP') {
      setPduMode('CANIF_OFFLINE');
      setSmLog(`CanIf_SetControllerMode(${target}) thành công → CanIf tự đưa PDU channel về CANIF_OFFLINE [SWS_CANIF_00865].`);
    } else {
      setSmLog(`CanIf_SetControllerMode(CAN_CS_STARTED) thành công → CanDrv gọi CanIf_ControllerModeIndication(STARTED). Có thể mở CanIf_SetPduMode(CANIF_ONLINE).`);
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

          <div className="grid-2" style={{ gap: 10, marginBottom: 14 }}>
            <label style={{ fontSize: '0.82rem' }}>
              <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>ComSignalEndianness</span>
              <select
                className="select"
                style={{ width: '100%' }}
                value={endian}
                onChange={(e) => setEndian(e.target.value as Endianness)}
              >
                <option value="LITTLE_ENDIAN">LITTLE_ENDIAN (Intel)</option>
                <option value="BIG_ENDIAN">BIG_ENDIAN (Motorola, LSB bitPos)</option>
              </select>
            </label>

            <label style={{ fontSize: '0.82rem' }}>
              <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
                Giá trị Raw (Hex/Dec): 0x{rawValue.toString(16).toUpperCase()} ({rawValue})
              </span>
              <input
                type="number"
                className="input"
                style={{ width: '100%' }}
                value={rawValue}
                min={0}
                max={65535}
                onChange={(e) => setRawValue(Number(e.target.value) || 0)}
              />
            </label>

            <label style={{ fontSize: '0.82rem' }}>
              <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
                ComBitPosition (0..63): {bitPos}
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

            <label style={{ fontSize: '0.82rem' }}>
              <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
                ComTxIPduUnusedAreasDefault
              </span>
              <select
                className="select"
                style={{ width: '100%' }}
                value={unusedPattern}
                onChange={(e) => setUnusedPattern(Number(e.target.value))}
              >
                <option value={0xff}>0xFF (Phổ biến OEM)</option>
                <option value={0x00}>0x00</option>
                <option value={0xaa}>0xAA</option>
              </select>
            </label>

            <div style={{ fontSize: '0.82rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, marginBottom: 4 }}>
                <input
                  type="checkbox"
                  checked={enableUpdateBit}
                  onChange={(e) => setEnableUpdateBit(e.target.checked)}
                />
                ComUpdateBitPosition ({updateBitPos})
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

          <div className="bit-grid-row" style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--ink-subtle)' }}>
            <div>Byte</div>
            {[7, 6, 5, 4, 3, 2, 1, 0].map((b) => (
              <div key={b} style={{ textAlign: 'center' }}>
                b{b}
              </div>
            ))}
            <div style={{ textAlign: 'right' }}>Hex</div>
          </div>

          {packed.bytes.map((byteVal, bIdx) => (
            <div key={bIdx} className="bit-grid-row">
              <div className="mono" style={{ fontSize: '0.76rem', fontWeight: 600 }}>
                Byte {bIdx}
              </div>
              {[7, 6, 5, 4, 3, 2, 1, 0].map((bit) => {
                const linear = bIdx * 8 + bit;
                const isSig = packed.occupiedBits.has(linear);
                const isUpd = packed.updateBitLinear === linear;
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
