import React from 'react';
import type { DemCodeTemplate } from './demData';

export interface DemEventPipelineSvgProps {
  opCycleActive: boolean;
  enableCond: boolean;
  storageCond: boolean;
  hasDtcRef: boolean;
  debounceMode: 'counter' | 'time' | 'internal';
  debounceText: string;
  fdcVal: number;
  statusByte: number;
  storedInMemory: boolean;
  onToggleOpCycle: () => void;
  onToggleEnable: () => void;
  onToggleStorage: () => void;
  onToggleDtcRef: () => void;
}

function fmtHex2(n: number): string {
  return `0x${(n & 0xff).toString(16).toUpperCase().padStart(2, '0')}`;
}

export const DemEventPipelineSvg: React.FC<DemEventPipelineSvgProps> = ({
  opCycleActive,
  enableCond,
  storageCond,
  hasDtcRef,
  debounceMode,
  debounceText,
  fdcVal,
  statusByte,
  storedInMemory,
  onToggleOpCycle,
  onToggleEnable,
  onToggleStorage,
  onToggleDtcRef,
}) => {
  const passOp = opCycleActive;
  const passEnable = passOp && enableCond;
  const testFailed = (statusByte & 0x01) !== 0;
  const confirmed = (statusByte & 0x08) !== 0;
  const passStorage = passEnable && storageCond && hasDtcRef;

  const activeStroke = testFailed ? '#b91c1c' : '#1d4ed8';
  const mutedStroke = '#cbd5e1';

  return (
    <div className="schematic-frame" aria-label="Sơ đồ luồng xử lý Dem_SetEventStatus">
      <svg viewBox="0 0 920 270" role="img" aria-label="AUTOSAR DEM Event Pipeline Schematic">
        <defs>
          <pattern id="dem-dots-1" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="0.85" fill="#94a3b8" opacity="0.28" />
          </pattern>
          <marker id="arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,1 L9,5 L0,9 z" fill="#1d4ed8" />
          </marker>
          <marker id="arr-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,1 L9,5 L0,9 z" fill="#b91c1c" />
          </marker>
          <marker id="arr-teal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,1 L9,5 L0,9 z" fill="#0f766e" />
          </marker>
          <marker id="arr-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,1 L9,5 L0,9 z" fill="#94a3b8" />
          </marker>
        </defs>

        <rect width="920" height="270" fill="#fafbfd" />
        <rect width="920" height="270" fill="url(#dem-dots-1)" />

        {/* Orthogonal Connectors (drawn behind nodes) */}
        {/* 1 -> 2 */}
        <line
          x1="148"
          y1="76"
          x2="188"
          y2="76"
          stroke={activeStroke}
          strokeWidth="2"
          markerEnd={testFailed ? 'url(#arr-red)' : 'url(#arr-blue)'}
        />

        {/* 2 -> 3 */}
        <line
          x1="316"
          y1="76"
          x2="356"
          y2="76"
          stroke={passOp ? activeStroke : mutedStroke}
          strokeWidth="2"
          strokeDasharray={passOp ? undefined : '5,4'}
          markerEnd={passOp ? (testFailed ? 'url(#arr-red)' : 'url(#arr-blue)') : 'url(#arr-muted)'}
        />

        {/* 3 -> 4 */}
        <line
          x1="484"
          y1="76"
          x2="524"
          y2="76"
          stroke={passEnable ? activeStroke : mutedStroke}
          strokeWidth="2"
          strokeDasharray={passEnable ? undefined : '5,4'}
          markerEnd={passEnable ? (testFailed ? 'url(#arr-red)' : 'url(#arr-blue)') : 'url(#arr-muted)'}
        />

        {/* 4 -> 5 */}
        <line
          x1="676"
          y1="76"
          x2="720"
          y2="76"
          stroke={passEnable ? activeStroke : mutedStroke}
          strokeWidth="2"
          strokeDasharray={passEnable ? undefined : '5,4'}
          markerEnd={passEnable ? (testFailed ? 'url(#arr-red)' : 'url(#arr-blue)') : 'url(#arr-muted)'}
        />

        {/* 5 -> FiM (straight down) */}
        <line
          x1="810"
          y1="112"
          x2="810"
          y2="168"
          stroke={passEnable ? (testFailed ? '#b91c1c' : '#0f766e') : mutedStroke}
          strokeWidth="2"
          strokeDasharray={passEnable ? undefined : '5,4'}
          markerEnd={passEnable ? (testFailed ? 'url(#arr-red)' : 'url(#arr-teal)') : 'url(#arr-muted)'}
        />

        {/* 5 -> Storage Gate (orthogonal elbow left-down) */}
        <path
          d="M 720 94 L 696 94 Q 688 94 688 102 L 688 196 Q 688 204 680 204 L 544 204"
          fill="none"
          stroke={passEnable ? activeStroke : mutedStroke}
          strokeWidth="2"
          strokeDasharray={passEnable ? undefined : '5,4'}
          markerEnd={passEnable ? (testFailed ? 'url(#arr-red)' : 'url(#arr-blue)') : 'url(#arr-muted)'}
        />

        {/* Storage Gate -> Event Memory / NvM */}
        <line
          x1="392"
          y1="204"
          x2="316"
          y2="204"
          stroke={passStorage ? (confirmed || storedInMemory ? '#b91c1c' : '#0f766e') : mutedStroke}
          strokeWidth="2"
          strokeDasharray={passStorage ? undefined : '5,4'}
          markerEnd={passStorage ? (confirmed || storedInMemory ? 'url(#arr-red)' : 'url(#arr-teal)') : 'url(#arr-muted)'}
        />

        {/* Event Memory -> Dcm Output */}
        <line
          x1="176"
          y1="204"
          x2="148"
          y2="204"
          stroke={hasDtcRef && storedInMemory ? '#b91c1c' : mutedStroke}
          strokeWidth="2"
          strokeDasharray={hasDtcRef && storedInMemory ? undefined : '5,4'}
          markerEnd={hasDtcRef && storedInMemory ? 'url(#arr-red)' : 'url(#arr-muted)'}
        />

        {/* Arrow Labels on opaque masks */}
        <g fontFamily="var(--font-mono)" fontSize="9.5" fontWeight="600" textAnchor="middle">
          <rect x="765" y="130" width="90" height="16" rx="3" fill="#fafbfd" />
          <text x="810" y="141" fill={passEnable ? '#0f172a' : '#94a3b8'}>
            {passEnable ? (testFailed ? 'LOCK FID' : 'ALLOW FID') : 'NO UPDATE'}
          </text>

          <rect x="328" y="182" width="52" height="15" rx="3" fill="#fafbfd" />
          <text x="354" y="193" fill={passStorage ? '#0f766e' : '#b45309'}>
            {!hasDtcRef ? 'NO DTC' : storageCond ? 'WRITE' : 'BLOCKED'}
          </text>
        </g>

        {/* Node 1: SW-C / BSW */}
        <g>
          <rect x="16" y="40" width="132" height="72" rx="6" fill="#eff6ff" stroke="#1d4ed8" strokeWidth="1.5" />
          <rect x="24" y="47" width="44" height="14" rx="2" fill="#1d4ed8" />
          <text x="46" y="57" fill="#ffffff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            INPUT
          </text>
          <text x="24" y="77" fill="#0f172a" fontSize="12" fontWeight="700">
            SW-C / BSW
          </text>
          <text x="24" y="95" fill="#475569" fontSize="10" fontFamily="var(--font-mono)">
            SetEventStatus()
          </text>
        </g>

        {/* Node 2: Operation Cycle (clickable) */}
        <g onClick={onToggleOpCycle} style={{ cursor: 'pointer' }}>
          <rect
            x="188"
            y="40"
            width="128"
            height="72"
            rx="6"
            fill={opCycleActive ? '#ffffff' : '#fffbeb'}
            stroke={opCycleActive ? '#0f766e' : '#b45309'}
            strokeWidth="1.6"
          />
          <rect x="196" y="47" width="48" height="14" rx="2" fill={opCycleActive ? '#0f766e' : '#b45309'} />
          <text x="220" y="57" fill="#ffffff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            {opCycleActive ? 'ACTIVE' : 'STOPPED'}
          </text>
          <text x="196" y="77" fill="#0f172a" fontSize="12" fontWeight="700">
            OpCycle Gate
          </text>
          <text x="196" y="95" fill="#475569" fontSize="10" fontFamily="var(--font-mono)">
            Click để bật/tắt
          </text>
        </g>

        {/* Node 3: EnableCondition (clickable) */}
        <g onClick={onToggleEnable} style={{ cursor: 'pointer' }}>
          <rect
            x="356"
            y="40"
            width="128"
            height="72"
            rx="6"
            fill={enableCond ? '#ffffff' : '#fffbeb'}
            stroke={enableCond ? '#0f766e' : '#b45309'}
            strokeWidth="1.6"
          />
          <rect x="364" y="47" width="60" height="14" rx="2" fill={enableCond ? '#0f766e' : '#b45309'} />
          <text x="394" y="57" fill="#ffffff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            {enableCond ? 'ENABLE=1' : 'BLOCKED'}
          </text>
          <text x="364" y="77" fill="#0f172a" fontSize="12" fontWeight="700">
            EnableCond
          </text>
          <text x="364" y="95" fill="#475569" fontSize="10" fontFamily="var(--font-mono)">
            Click để bật/tắt
          </text>
        </g>

        {/* Node 4: Debounce Engine */}
        <g>
          <rect
            x="524"
            y="40"
            width="152"
            height="72"
            rx="6"
            fill={passEnable ? '#ffffff' : '#f8fafc'}
            stroke={passEnable ? (fdcVal > 0 ? '#b91c1c' : '#1d4ed8') : '#cbd5e1'}
            strokeWidth="1.6"
          />
          <rect x="532" y="47" width="84" height="14" rx="2" fill={passEnable ? '#6d28d9' : '#94a3b8'} />
          <text x="574" y="57" fill="#ffffff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            {debounceMode === 'counter' ? 'COUNTER' : debounceMode === 'time' ? 'TIMEBASE' : 'INTERNAL FDC'}
          </text>
          <text x="532" y="77" fill="#0f172a" fontSize="11.5" fontWeight="700">
            {debounceText}
          </text>
          <text x="532" y="95" fill={fdcVal > 0 ? '#b91c1c' : '#0f766e'} fontSize="10" fontWeight="700" fontFamily="var(--font-mono)">
            FDC: {fdcVal >= 0 ? `+${fdcVal}` : fdcVal} [-128..127]
          </text>
        </g>

        {/* Node 5: Event Status Byte */}
        <g>
          <rect
            x="720"
            y="40"
            width="180"
            height="72"
            rx="6"
            fill={testFailed ? '#fef2f2' : '#f0fdfa'}
            stroke={testFailed ? '#b91c1c' : '#0f766e'}
            strokeWidth="1.8"
          />
          <rect x="728" y="47" width="70" height="14" rx="2" fill={testFailed ? '#b91c1c' : '#0f766e'} />
          <text x="763" y="57" fill="#ffffff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            EVENT BYTE
          </text>
          <text x="728" y="77" fill="#0f172a" fontSize="12" fontWeight="700">
            Status: {fmtHex2(statusByte)}
          </text>
          <text x="728" y="95" fill="#475569" fontSize="10" fontFamily="var(--font-mono)">
            TF={testFailed ? 1 : 0} · CDTC={confirmed ? 1 : 0}
          </text>
        </g>

        {/* Node 6: FiM Output */}
        <g>
          <rect
            x="732"
            y="168"
            width="168"
            height="72"
            rx="6"
            fill={testFailed ? '#fef2f2' : '#f0fdfa'}
            stroke={testFailed ? '#b91c1c' : '#0f766e'}
            strokeWidth="1.5"
          />
          <rect x="740" y="175" width="38" height="14" rx="2" fill={testFailed ? '#b91c1c' : '#0f766e'} />
          <text x="759" y="185" fill="#ffffff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            FiM
          </text>
          <text x="740" y="205" fill="#0f172a" fontSize="12" fontWeight="700">
            {testFailed ? 'FID LOCKED' : 'FID ALLOWED'}
          </text>
          <text x="740" y="223" fill="#475569" fontSize="9.5" fontFamily="var(--font-mono)">
            Bỏ qua StorageCond!
          </text>
        </g>

        {/* Node 7: StorageCondition Gate (clickable) */}
        <g onClick={onToggleStorage} style={{ cursor: 'pointer' }}>
          <rect
            x="392"
            y="168"
            width="152"
            height="72"
            rx="6"
            fill={storageCond ? '#ffffff' : '#fffbeb'}
            stroke={storageCond ? '#0f766e' : '#b45309'}
            strokeWidth="1.6"
          />
          <rect x="400" y="175" width="66" height="14" rx="2" fill={storageCond ? '#0f766e' : '#b45309'} />
          <text x="433" y="185" fill="#ffffff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            {storageCond ? 'STORAGE=1' : 'BLOCKED'}
          </text>
          <text x="400" y="205" fill="#0f172a" fontSize="12" fontWeight="700">
            StorageCond
          </text>
          <text x="400" y="223" fill="#475569" fontSize="10" fontFamily="var(--font-mono)">
            Click để bật/tắt
          </text>
        </g>

        {/* Node 8: Event Memory / NvM */}
        <g>
          <rect
            x="176"
            y="168"
            width="140"
            height="72"
            rx="6"
            fill={storedInMemory ? '#fef2f2' : '#ffffff'}
            stroke={storedInMemory ? '#b91c1c' : '#cbd5e1'}
            strokeWidth="1.5"
          />
          <rect x="184" y="175" width="52" height="14" rx="2" fill={storedInMemory ? '#b91c1c' : '#64748b'} />
          <text x="210" y="185" fill="#ffffff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            MEMORY
          </text>
          <text x="184" y="205" fill="#0f172a" fontSize="12" fontWeight="700">
            {storedInMemory ? 'DTC Stored' : 'Empty Slot'}
          </text>
          <text x="184" y="223" fill="#475569" fontSize="9.5" fontFamily="var(--font-mono)">
            Snapshot + NvM
          </text>
        </g>

        {/* Node 9: DemDTCRef -> Dcm (clickable) */}
        <g onClick={onToggleDtcRef} style={{ cursor: 'pointer' }}>
          <rect
            x="16"
            y="168"
            width="132"
            height="72"
            rx="6"
            fill={hasDtcRef ? '#eff6ff' : '#f8fafc'}
            stroke={hasDtcRef ? '#1d4ed8' : '#94a3b8'}
            strokeWidth="1.5"
            strokeDasharray={hasDtcRef ? undefined : '4,3'}
          />
          <rect x="24" y="175" width="60" height="14" rx="2" fill={hasDtcRef ? '#1d4ed8' : '#64748b'} />
          <text x="54" y="185" fill="#ffffff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            {hasDtcRef ? 'DTCREF ON' : 'NO DTCREF'}
          </text>
          <text x="24" y="205" fill="#0f172a" fontSize="12" fontWeight="700">
            {hasDtcRef ? 'Ra Dcm 0x19' : 'FiM Nội Bộ'}
          </text>
          <text x="24" y="223" fill="#475569" fontSize="9.5" fontFamily="var(--font-mono)">
            Click bật/tắt DTC
          </text>
        </g>
      </svg>
    </div>
  );
};

export interface DemDtcMappingSvgProps {
  combMode: 'single' | 'onstorage' | 'onretrieval';
  dtcHex24: string;
  isoCode: string;
  eventAMask: number;
  eventBMask: number;
  combinedRawStatus: number;
  availMask: number;
  reportedStatus: number;
  testerMask: number;
}

export const DemDtcMappingSvg: React.FC<DemDtcMappingSvgProps> = ({
  combMode,
  dtcHex24,
  isoCode,
  eventAMask,
  eventBMask,
  combinedRawStatus,
  availMask,
  reportedStatus,
  testerMask,
}) => {
  const isCombined = combMode !== 'single';
  const matched = (reportedStatus & testerMask) !== 0;

  return (
    <div className="schematic-frame" aria-label="Sơ đồ ánh xạ Event sang DTC ra ngoài">
      <svg viewBox="0 0 920 228" role="img" aria-label="AUTOSAR Event to DTC Mapping Schematic">
        <defs>
          <pattern id="dem-dots-2" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="0.85" fill="#94a3b8" opacity="0.28" />
          </pattern>
          <marker id="m2-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,1 L9,5 L0,9 z" fill="#1d4ed8" />
          </marker>
          <marker id="m2-teal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,1 L9,5 L0,9 z" fill="#0f766e" />
          </marker>
          <marker id="m2-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,1 L9,5 L0,9 z" fill="#b45309" />
          </marker>
        </defs>

        <rect width="920" height="228" fill="#fafbfd" />
        <rect width="920" height="228" fill="url(#dem-dots-2)" />

        {/* Orthogonal edges */}
        {isCombined ? (
          <>
            <path
              d="M 152 60 L 180 60 Q 188 60 188 68 L 188 100 Q 188 108 196 108 L 220 108"
              fill="none"
              stroke="#1d4ed8"
              strokeWidth="2"
              markerEnd="url(#m2-blue)"
            />
            <path
              d="M 152 164 L 180 164 Q 188 164 188 156 L 188 124 Q 188 116 196 116 L 220 116"
              fill="none"
              stroke="#1d4ed8"
              strokeWidth="2"
              markerEnd="url(#m2-blue)"
            />
          </>
        ) : (
          <line x1="152" y1="112" x2="220" y2="112" stroke="#1d4ed8" strokeWidth="2" markerEnd="url(#m2-blue)" />
        )}

        <line x1="364" y1="112" x2="404" y2="112" stroke="#1d4ed8" strokeWidth="2" markerEnd="url(#m2-blue)" />
        <line x1="556" y1="112" x2="596" y2="112" stroke="#1d4ed8" strokeWidth="2" markerEnd="url(#m2-blue)" />
        <line
          x1="736"
          y1="112"
          x2="774"
          y2="112"
          stroke={matched ? '#0f766e' : '#b45309'}
          strokeWidth="2"
          strokeDasharray={matched ? undefined : '5,4'}
          markerEnd={matched ? 'url(#m2-teal)' : 'url(#m2-amber)'}
        />

        {/* Labels */}
        <g fontFamily="var(--font-mono)" fontSize="9.5" fontWeight="600" textAnchor="middle">
          <rect x="157" y="88" width="58" height="15" rx="3" fill="#fafbfd" />
          <text x="186" y="99" fill="#1d4ed8">
            DemDTCRef
          </text>
        </g>

        {/* Left Event(s) */}
        {isCombined ? (
          <>
            <g>
              <rect x="16" y="24" width="136" height="72" rx="6" fill="#ffffff" stroke="#1d4ed8" strokeWidth="1.5" />
              <rect x="24" y="31" width="56" height="14" rx="2" fill="#1d4ed8" />
              <text x="52" y="41" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
                EVENT A
              </text>
              <text x="24" y="61" fill="#0f172a" fontSize="11.5" fontWeight="700">
                Sub-Event 1
              </text>
              <text x="24" y="79" fill="#475569" fontSize="10" fontFamily="var(--font-mono)">
                Status: {fmtHex2(eventAMask)}
              </text>
            </g>
            <g>
              <rect x="16" y="128" width="136" height="72" rx="6" fill="#ffffff" stroke="#1d4ed8" strokeWidth="1.5" />
              <rect x="24" y="135" width="56" height="14" rx="2" fill="#1d4ed8" />
              <text x="52" y="145" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
                EVENT B
              </text>
              <text x="24" y="165" fill="#0f172a" fontSize="11.5" fontWeight="700">
                Sub-Event 2
              </text>
              <text x="24" y="183" fill="#475569" fontSize="10" fontFamily="var(--font-mono)">
                Status: {fmtHex2(eventBMask)}
              </text>
            </g>
          </>
        ) : (
          <g>
            <rect x="16" y="76" width="136" height="72" rx="6" fill="#ffffff" stroke="#1d4ed8" strokeWidth="1.5" />
            <rect x="24" y="83" width="56" height="14" rx="2" fill="#1d4ed8" />
            <text x="52" y="93" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
              1 EVENT
            </text>
            <text x="24" y="113" fill="#0f172a" fontSize="11.5" fontWeight="700">
              DemEventParam
            </text>
            <text x="24" y="131" fill="#475569" fontSize="10" fontFamily="var(--font-mono)">
              Status: {fmtHex2(combinedRawStatus)}
            </text>
          </g>
        )}

        {/* DemDTC */}
        <g>
          <rect x="220" y="76" width="144" height="72" rx="6" fill="#eff6ff" stroke="#1d4ed8" strokeWidth="1.6" />
          <rect x="228" y="83" width="54" height="14" rx="2" fill="#1d4ed8" />
          <text x="255" y="93" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            DemDTC
          </text>
          <text x="228" y="113" fill="#0f172a" fontSize="12" fontWeight="700">
            {isoCode}
          </text>
          <text x="228" y="131" fill="#1e40af" fontSize="10" fontFamily="var(--font-mono)">
            0x{dtcHex24} (3B)
          </text>
        </g>

        {/* Combination & Memory Slots */}
        <g>
          <rect x="404" y="76" width="152" height="72" rx="6" fill="#ffffff" stroke="#6d28d9" strokeWidth="1.5" />
          <rect x="412" y="83" width="84" height="14" rx="2" fill="#6d28d9" />
          <text x="454" y="93" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            {combMode === 'onretrieval' ? '2 MEMORY SLOTS' : '1 MEMORY SLOT'}
          </text>
          <text x="412" y="113" fill="#0f172a" fontSize="11.5" fontWeight="700">
            {isCombined ? '[Dem441] OR/AND' : 'Direct 1→1'}
          </text>
          <text x="412" y="131" fill="#475569" fontSize="10" fontFamily="var(--font-mono)">
            Raw: {fmtHex2(combinedRawStatus)}
          </text>
        </g>

        {/* Availability Mask */}
        <g>
          <rect x="596" y="76" width="140" height="72" rx="6" fill="#ffffff" stroke="#475569" strokeWidth="1.5" />
          <rect x="604" y="83" width="76" height="14" rx="2" fill="#475569" />
          <text x="642" y="93" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            AVAIL MASK
          </text>
          <text x="604" y="113" fill="#0f172a" fontSize="11.5" fontWeight="700">
            &amp; {fmtHex2(availMask)}
          </text>
          <text x="604" y="131" fill="#0f766e" fontSize="10" fontWeight="700" fontFamily="var(--font-mono)">
            Out: {fmtHex2(reportedStatus)}
          </text>
        </g>

        {/* Dcm 0x19 Output */}
        <g>
          <rect
            x="774"
            y="76"
            width="130"
            height="72"
            rx="6"
            fill={matched ? '#f0fdfa' : '#fffbeb'}
            stroke={matched ? '#0f766e' : '#b45309'}
            strokeWidth="1.8"
          />
          <rect x="782" y="83" width="66" height="14" rx="2" fill={matched ? '#0f766e' : '#b45309'} />
          <text x="815" y="93" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            DCM 0x19 02
          </text>
          <text x="782" y="113" fill="#0f172a" fontSize="12" fontWeight="700">
            {matched ? 'TRẢ VỀ DTC' : 'BỎ QUA'}
          </text>
          <text x="782" y="131" fill="#475569" fontSize="10" fontFamily="var(--font-mono)">
            Filter: {fmtHex2(testerMask)}
          </text>
        </g>
      </svg>
    </div>
  );
};

export interface AppIntegrationSvgProps {
  activeTemplate: DemCodeTemplate['id'];
  onSelectTemplate: (id: DemCodeTemplate['id']) => void;
}

export const AppIntegrationSvg: React.FC<AppIntegrationSvgProps> = ({ activeTemplate, onSelectTemplate }) => {
  const isSwc = activeTemplate === 'swc-rte' || activeTemplate === 'monitor-internal';
  const isMonInt = activeTemplate === 'monitor-internal';
  const isCdd = activeTemplate === 'cdd-direct';
  const isCb = activeTemplate === 'callbacks';

  return (
    <div className="schematic-frame" aria-label="Sơ đồ tích hợp phần App với RTE, CDD và Dem">
      <svg viewBox="0 0 920 250" role="img" aria-label="AUTOSAR App SW-C vs CDD Integration Schematic">
        <defs>
          <pattern id="dem-dots-3" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="0.85" fill="#94a3b8" opacity="0.28" />
          </pattern>
          <marker id="m3-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,1 L9,5 L0,9 z" fill="#1d4ed8" />
          </marker>
          <marker id="m3-teal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,1 L9,5 L0,9 z" fill="#0f766e" />
          </marker>
          <marker id="m3-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,1 L9,5 L0,9 z" fill="#94a3b8" />
          </marker>
        </defs>

        <rect width="920" height="250" fill="#fafbfd" />
        <rect width="920" height="250" fill="url(#dem-dots-3)" />

        {/* Horizontal RTE Boundary Line */}
        <line x1="20" y1="136" x2="620" y2="136" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="6,4" />
        <rect x="26" y="128" width="160" height="16" rx="3" fill="#fafbfd" />
        <text x="32" y="139" fill="#475569" fontSize="9.5" fontWeight="700" fontFamily="var(--font-mono)">
          RTE BOUNDARY (ARXML)
        </text>

        {/* Arrows inside 3-tier App */}
        <line x1="176" y1="62" x2="216" y2="62" stroke="#1d4ed8" strokeWidth="2" markerEnd="url(#m3-blue)" />
        <line x1="396" y1="62" x2="436" y2="62" stroke="#1d4ed8" strokeWidth="2" markerEnd="url(#m3-blue)" />

        {/* SW-C -> RTE -> Dem */}
        <line
          x1="306"
          y1="96"
          x2="306"
          y2="164"
          stroke={isSwc ? '#1d4ed8' : '#cbd5e1'}
          strokeWidth={isSwc ? 2.4 : 1.5}
          strokeDasharray={isSwc ? undefined : '4,3'}
          markerEnd={isSwc ? 'url(#m3-blue)' : 'url(#m3-muted)'}
        />

        {/* Dem Callback -> SW-C (upward return path) */}
        <line
          x1="490"
          y1="164"
          x2="490"
          y2="96"
          stroke={isCb ? '#0f766e' : '#cbd5e1'}
          strokeWidth={isCb ? 2.4 : 1.5}
          strokeDasharray={isCb ? undefined : '4,3'}
          markerEnd={isCb ? 'url(#m3-teal)' : 'url(#m3-muted)'}
        />

        {/* CDD Bypass RTE -> Dem */}
        <path
          d="M 760 96 L 760 198 Q 760 206 752 206 L 560 206"
          fill="none"
          stroke={isCdd ? '#1d4ed8' : '#cbd5e1'}
          strokeWidth={isCdd ? 2.4 : 1.5}
          strokeDasharray={isCdd ? undefined : '4,3'}
          markerEnd={isCdd ? 'url(#m3-blue)' : 'url(#m3-muted)'}
        />

        {/* Arrow labels */}
        <g fontFamily="var(--font-mono)" fontSize="9" fontWeight="600" textAnchor="middle">
          <rect x="235" y="114" width="142" height="15" rx="3" fill="#fafbfd" />
          <text x="306" y="125" fill={isSwc ? '#1d4ed8' : '#64748b'}>
            {isMonInt ? 'PrestoreFF + GetFdc()' : 'Rte_Call_SetEventStatus'}
          </text>

          <rect x="422" y="114" width="136" height="15" rx="3" fill="#fafbfd" />
          <text x="490" y="125" fill={isCb ? '#0f766e' : '#64748b'}>
            ClearAllowed / InitM
          </text>

          <rect x="650" y="140" width="160" height="15" rx="3" fill="#fafbfd" />
          <text x="730" y="151" fill={isCdd ? '#1d4ed8' : '#64748b'}>
            Dem_SetEventStatus(ID)
          </text>
        </g>

        {/* Tier 1: Signal */}
        <g>
          <rect x="20" y="26" width="156" height="70" rx="6" fill="#ffffff" stroke="#475569" strokeWidth="1.5" />
          <rect x="28" y="33" width="60" height="14" rx="2" fill="#475569" />
          <text x="58" y="43" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            APP TIER 1
          </text>
          <text x="28" y="63" fill="#0f172a" fontSize="11.5" fontWeight="700">
            Signal Read
          </text>
          <text x="28" y="81" fill="#475569" fontSize="9.5" fontFamily="var(--font-mono)">
            Rte_Read + Range/Init
          </text>
        </g>

        {/* Tier 2: DiagMonitor (clickable -> Template 1) */}
        <g onClick={() => onSelectTemplate('swc-rte')} style={{ cursor: 'pointer' }}>
          <rect
            x="216"
            y="26"
            width="180"
            height="70"
            rx="6"
            fill={isSwc ? '#eff6ff' : '#ffffff'}
            stroke={isSwc ? '#1d4ed8' : '#cbd5e1'}
            strokeWidth={isSwc ? 2 : 1.5}
          />
          <rect x="224" y="33" width="60" height="14" rx="2" fill="#1d4ed8" />
          <text x="254" y="43" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            APP TIER 2
          </text>
          <text x="224" y="63" fill="#0f172a" fontSize="11.5" fontWeight="700">
            {isMonInt ? 'MonitorInternal SW-C' : 'DiagMonitor SW-C'}
          </text>
          <text x="224" y="81" fill="#475569" fontSize="9.5" fontFamily="var(--font-mono)">
            {isMonInt ? 'FDC [-128..127] + FF' : 'Precondition + FaultEval'}
          </text>
        </g>

        {/* Tier 3: Control + Callbacks (clickable -> Template 3) */}
        <g onClick={() => onSelectTemplate('callbacks')} style={{ cursor: 'pointer' }}>
          <rect
            x="436"
            y="26"
            width="172"
            height="70"
            rx="6"
            fill={isCb ? '#f0fdfa' : '#ffffff'}
            stroke={isCb ? '#0f766e' : '#cbd5e1'}
            strokeWidth={isCb ? 2 : 1.5}
          />
          <rect x="444" y="33" width="60" height="14" rx="2" fill="#0f766e" />
          <text x="474" y="43" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            APP TIER 3
          </text>
          <text x="444" y="63" fill="#0f172a" fontSize="11.5" fontWeight="700">
            Control + Hooks
          </text>
          <text x="444" y="81" fill="#475569" fontSize="9.5" fontFamily="var(--font-mono)">
            FiM Limp-Home / Clear
          </text>
        </g>

        {/* CDD / Legacy App (clickable -> Template 2) */}
        <g onClick={() => onSelectTemplate('cdd-direct')} style={{ cursor: 'pointer' }}>
          <rect
            x="660"
            y="26"
            width="236"
            height="70"
            rx="6"
            fill={isCdd ? '#eff6ff' : '#ffffff'}
            stroke={isCdd ? '#1d4ed8' : '#cbd5e1'}
            strokeWidth={isCdd ? 2 : 1.5}
          />
          <rect x="668" y="33" width="110" height="14" rx="2" fill="#6d28d9" />
          <text x="723" y="43" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            NGOÀI RTE · CDD
          </text>
          <text x="668" y="63" fill="#0f172a" fontSize="11.5" fontWeight="700">
            CDD / Legacy C App
          </text>
          <text x="668" y="81" fill="#475569" fontSize="9.5" fontFamily="var(--font-mono)">
            Gọi trực tiếp DemConf_* ID
          </text>
        </g>

        {/* BSW Services: Dem & FiM */}
        <g>
          <rect x="240" y="164" width="320" height="68" rx="6" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.6" />
          <rect x="250" y="171" width="90" height="14" rx="2" fill="#0f172a" />
          <text x="295" y="181" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            BSW SERVICES
          </text>
          <text x="250" y="201" fill="#0f172a" fontSize="12" fontWeight="700">
            Dem (Event / DTC) + FiM + Dcm
          </text>
          <text x="250" y="218" fill="#475569" fontSize="9.5" fontFamily="var(--font-mono)">
            Debounce · EventMemory · NvM · UDS 0x19/0x14
          </text>
        </g>
      </svg>
    </div>
  );
};

export interface DemAgingHealingSvgProps {
  stage: 'IDLE' | 'PENDING' | 'CONFIRMED_MIL' | 'HEALED_AGING' | 'AGED_DELETED';
  tripCnt: number;
  tripMax: number;
  failIndCnt: number;
  failIndMax: number;
  healCnt: number;
  healMax: number;
  ageCnt: number;
  ageMax: number;
}

export const DemAgingHealingSvg: React.FC<DemAgingHealingSvgProps> = ({
  stage,
  tripCnt,
  tripMax,
  failIndCnt,
  failIndMax,
  healCnt,
  healMax,
  ageCnt,
  ageMax,
}) => {
  const is = (s: DemAgingHealingSvgProps['stage']) => stage === s;

  return (
    <div className="schematic-frame" aria-label="Sơ đồ State Machine Trip Confirm, Healing và Aging">
      <svg viewBox="0 0 920 190" role="img" aria-label="DEM Confirmation Healing and Aging State Machine">
        <defs>
          <pattern id="dem-dots-4" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="0.85" fill="#94a3b8" opacity="0.28" />
          </pattern>
          <marker id="m4-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,1 L9,5 L0,9 z" fill="#1d4ed8" />
          </marker>
          <marker id="m4-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,1 L9,5 L0,9 z" fill="#b91c1c" />
          </marker>
          <marker id="m4-teal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,1 L9,5 L0,9 z" fill="#0f766e" />
          </marker>
        </defs>

        <rect width="920" height="190" fill="#fafbfd" />
        <rect width="920" height="190" fill="url(#dem-dots-4)" />

        {/* Transitions */}
        <line x1="156" y1="78" x2="196" y2="78" stroke="#1d4ed8" strokeWidth="2" markerEnd="url(#m4-blue)" />
        <line x1="348" y1="78" x2="388" y2="78" stroke="#b91c1c" strokeWidth="2" markerEnd="url(#m4-red)" />
        <line x1="556" y1="78" x2="596" y2="78" stroke="#0f766e" strokeWidth="2" markerEnd="url(#m4-teal)" />
        <line x1="752" y1="78" x2="786" y2="78" stroke="#0f766e" strokeWidth="2" markerEnd="url(#m4-teal)" />

        {/* Transition labels */}
        <g fontFamily="var(--font-mono)" fontSize="9" fontWeight="600" textAnchor="middle">
          <rect x="159" y="54" width="34" height="14" rx="3" fill="#fafbfd" />
          <text x="176" y="64" fill="#1d4ed8">FAIL</text>

          <rect x="350" y="54" width="36" height="14" rx="3" fill="#fafbfd" />
          <text x="368" y="64" fill="#b91c1c">TRIP</text>

          <rect x="557" y="54" width="38" height="14" rx="3" fill="#fafbfd" />
          <text x="576" y="64" fill="#0f766e">HEAL</text>

          <rect x="752" y="54" width="34" height="14" rx="3" fill="#fafbfd" />
          <text x="769" y="64" fill="#0f766e">AGE</text>
        </g>

        {/* Note under Aging */}
        <text x="460" y="162" textAnchor="middle" fill="#475569" fontSize="10.5" fontFamily="var(--font-mono)">
          Quy tắc AUTOSAR: Aging Counter chỉ bắt đầu đếm SAU KHI Healing hoàn tất (WIR bit7 = 0)
        </text>

        {/* Node 1: IDLE */}
        <g>
          <rect
            x="16"
            y="42"
            width="140"
            height="72"
            rx="6"
            fill={is('IDLE') ? '#eff6ff' : '#ffffff'}
            stroke={is('IDLE') ? '#1d4ed8' : '#cbd5e1'}
            strokeWidth={is('IDLE') ? 2.2 : 1.4}
          />
          <rect x="24" y="49" width="52" height="14" rx="2" fill={is('IDLE') ? '#1d4ed8' : '#64748b'} />
          <text x="50" y="59" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            STATE 0
          </text>
          <text x="24" y="79" fill="#0f172a" fontSize="11.5" fontWeight="700">
            Normal / Clean
          </text>
          <text x="24" y="97" fill="#475569" fontSize="9.5" fontFamily="var(--font-mono)">
            No DTC · MIL OFF
          </text>
        </g>

        {/* Node 2: PENDING */}
        <g>
          <rect
            x="196"
            y="42"
            width="152"
            height="72"
            rx="6"
            fill={is('PENDING') ? '#fffbeb' : '#ffffff'}
            stroke={is('PENDING') ? '#b45309' : '#cbd5e1'}
            strokeWidth={is('PENDING') ? 2.2 : 1.4}
          />
          <rect x="204" y="49" width="64" height="14" rx="2" fill={is('PENDING') ? '#b45309' : '#64748b'} />
          <text x="236" y="59" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            PENDING
          </text>
          <text x="204" y="79" fill="#0f172a" fontSize="11.5" fontWeight="700">
            Chờ Confirm
          </text>
          <text x="204" y="97" fill="#475569" fontSize="9.5" fontFamily="var(--font-mono)">
            Trip: {tripCnt}/{tripMax} · Ind: {failIndCnt}/{failIndMax}
          </text>
        </g>

        {/* Node 3: CONFIRMED + MIL */}
        <g>
          <rect
            x="388"
            y="42"
            width="168"
            height="72"
            rx="6"
            fill={is('CONFIRMED_MIL') ? '#fef2f2' : '#ffffff'}
            stroke={is('CONFIRMED_MIL') ? '#b91c1c' : '#cbd5e1'}
            strokeWidth={is('CONFIRMED_MIL') ? 2.2 : 1.4}
          />
          <rect x="396" y="49" width="84" height="14" rx="2" fill={is('CONFIRMED_MIL') ? '#b91c1c' : '#64748b'} />
          <text x="438" y="59" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            CONFIRMED
          </text>
          <text x="396" y="79" fill="#0f172a" fontSize="11.5" fontWeight="700">
            bit3=1 · WIR/MIL ON
          </text>
          <text x="396" y="97" fill="#475569" fontSize="9.5" fontFamily="var(--font-mono)">
            HealCnt: {healCnt}/{healMax} PASS
          </text>
        </g>

        {/* Node 4: HEALED -> AGING */}
        <g>
          <rect
            x="596"
            y="42"
            width="156"
            height="72"
            rx="6"
            fill={is('HEALED_AGING') ? '#f0fdfa' : '#ffffff'}
            stroke={is('HEALED_AGING') ? '#0f766e' : '#cbd5e1'}
            strokeWidth={is('HEALED_AGING') ? 2.2 : 1.4}
          />
          <rect x="604" y="49" width="76" height="14" rx="2" fill={is('HEALED_AGING') ? '#0f766e' : '#64748b'} />
          <text x="642" y="59" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            HEALED / AGE
          </text>
          <text x="604" y="79" fill="#0f172a" fontSize="11.5" fontWeight="700">
            MIL OFF · Đếm Aging
          </text>
          <text x="604" y="97" fill="#475569" fontSize="9.5" fontFamily="var(--font-mono)">
            AgeCnt: {ageCnt}/{ageMax} cycles
          </text>
        </g>

        {/* Node 5: AGED DELETED */}
        <g>
          <rect
            x="786"
            y="42"
            width="118"
            height="72"
            rx="6"
            fill={is('AGED_DELETED') ? '#f0fdfa' : '#ffffff'}
            stroke={is('AGED_DELETED') ? '#0f766e' : '#cbd5e1'}
            strokeWidth={is('AGED_DELETED') ? 2.2 : 1.4}
          />
          <rect x="794" y="49" width="58" height="14" rx="2" fill={is('AGED_DELETED') ? '#0f766e' : '#64748b'} />
          <text x="823" y="59" fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" fontFamily="var(--font-mono)">
            AGED OUT
          </text>
          <text x="794" y="79" fill="#0f172a" fontSize="11.5" fontWeight="700">
            Xóa DTC
          </text>
          <text x="794" y="97" fill="#475569" fontSize="9.5" fontFamily="var(--font-mono)">
            bit3=0 · Free Slot
          </text>
        </g>
      </svg>
    </div>
  );
};

