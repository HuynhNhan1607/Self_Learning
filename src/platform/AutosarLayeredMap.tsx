import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Cpu, Layers } from 'lucide-react';
import { useWorkbench } from '../context/WorkbenchContext';
import type { StackId } from '../registry/stacks';
import {
  ARCH_FLOW_LENSES,
  ARCH_MODULES,
  ARCH_PILLARS,
  type ArchFlowLens,
  type ArchModuleNode,
} from './autosarArchData';

interface AutosarLayeredMapProps {
  initialLens?: ArchFlowLens;
}

const TIER_META: {
  id: 'services' | 'ecual' | 'mcal';
  title: string;
  rule: string;
  badge: string;
  cssClass: string;
}[] = [
  {
    id: 'services',
    title: 'BSW · Services Layer (p.18)',
    rule: 'µC & ECU HW Independent · OS, Com, UDS (Dcm), Dem, NvM, Csm',
    badge: 'teal',
    cssClass: 'autosar-band-services',
  },
  {
    id: 'ecual',
    title: 'BSW · ECU Abstraction Layer (p.16)',
    rule: 'µC Independent · Phụ thuộc phần cứng mạch ECU (CanIf, CanTp, MemIf, CryIf, IoHwAb)',
    badge: 'amber',
    cssClass: 'autosar-band-ecual',
  },
  {
    id: 'mcal',
    title: 'BSW · Microcontroller Abstraction Layer — MCAL (p.15)',
    rule: 'Phụ thuộc µC · Truy cập trực tiếp thanh ghi nội MCU (CanDrv, Fls, Crypto, Adc, Mcu)',
    badge: 'crimson',
    cssClass: 'autosar-band-mcal',
  },
];

export const AutosarLayeredMap: React.FC<AutosarLayeredMapProps> = ({ initialLens = 'all' }) => {
  const { openStack, openComModule, jumpToSpec } = useWorkbench();
  const [lensId, setLensId] = useState<ArchFlowLens>(initialLens);
  const [selectedModId, setSelectedModId] = useState<string>('dcm');

  useEffect(() => {
    setLensId(initialLens);
  }, [initialLens]);

  const canOpenWorkspace = (owner: ArchModuleNode['stackOwner']): owner is StackId =>
    owner === 'comstack' || owner === 'diagstack' || owner === 'e2estack';

  const openModuleWorkspace = (mod: ArchModuleNode) => {
    if (mod.comModuleId) {
      openComModule(mod.comModuleId);
      return;
    }
    if (canOpenWorkspace(mod.stackOwner)) {
      openStack(mod.stackOwner, mod.stackTab);
    }
  };

  const activeLens = useMemo(
    () => ARCH_FLOW_LENSES.find((l) => l.id === lensId) ?? ARCH_FLOW_LENSES[0],
    [lensId]
  );

  const selectedMod: ArchModuleNode = useMemo(
    () => ARCH_MODULES.find((m) => m.id === selectedModId) ?? ARCH_MODULES[0],
    [selectedModId]
  );

  const highlightSet = useMemo(() => new Set(activeLens.highlightedIds), [activeLens]);
  const isFiltering = highlightSet.size > 0;

  const renderModBtn = (mod: ArchModuleNode) => {
    const isSelected = selectedMod.id === mod.id;
    const isHl = isFiltering && highlightSet.has(mod.id);
    const isDimmed = isFiltering && !highlightSet.has(mod.id);

    return (
      <button
        key={mod.id}
        type="button"
        className={`autosar-mod-btn ${isSelected ? 'selected' : isHl ? 'highlighted' : ''} ${
          isDimmed ? 'dimmed' : ''
        }`}
        onClick={() => setSelectedModId(mod.id)}
        onDoubleClick={() => openModuleWorkspace(mod)}
        title={canOpenWorkspace(mod.stackOwner) ? 'Click để xem chi tiết · Double-click để mở thẳng Stack Workspace' : undefined}
      >
        <strong style={{ lineHeight: 1.2 }}>{mod.shortName}</strong>
        <span
          style={{
            fontSize: '0.66rem',
            color: 'var(--ink-muted)',
            fontFamily: 'var(--font-mono)',
          }}
        >
          {mod.stackOwner === 'comstack'
            ? 'ComStack'
            : mod.stackOwner === 'diagstack'
              ? 'DiagStack'
              : mod.stackOwner === 'e2estack'
                ? 'E2E'
                : mod.stackOwner.replace('planned-', '').toUpperCase()}
        </span>
      </button>
    );
  };

  const renderTierBand = (tier: (typeof TIER_META)[number]) => (
    <div key={tier.id} className={`autosar-band ${tier.cssClass}`}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          marginBottom: 8,
          flexWrap: 'wrap',
        }}
      >
        <strong style={{ fontSize: '0.86rem' }}>{tier.title}</strong>
        <span className={`badge ${tier.badge}`}>{tier.rule}</span>
      </div>
      <div className="autosar-pillars-grid">
        {ARCH_PILLARS.map((pil) => {
          const mods = ARCH_MODULES.filter((m) => m.tier === tier.id && m.pillar === pil.id);
          return (
            <div key={pil.id} className="autosar-pillar-col">
              <div className="autosar-pillar-title">{pil.title}</div>
              {mods.map(renderModBtn)}
            </div>
          );
        })}
      </div>
    </div>
  );

  const appMods = ARCH_MODULES.filter((m) => m.tier === 'application');
  const rteMods = ARCH_MODULES.filter((m) => m.tier === 'rte');
  const cddMod = ARCH_MODULES.find((m) => m.tier === 'cdd');
  const libMods = ARCH_MODULES.filter((m) => m.tier === 'libraries');

  return (
    <div className="card" style={{ marginBottom: 22 }}>
      <div className="card-header">
        <div>
          <h2 className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Layers size={18} /> Kiến trúc Phân tầng Chính AUTOSAR Classic (Layered Software Architecture)
          </h2>
          <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: 2 }}>
            Bám sát <code>AUTOSAR_CP_EXP_LayeredSoftwareArchitecture</code> (Doc ID 53 · R25-11 p.12–26). Chọn luồng bên dưới để ánh xạ trực tiếp vị trí của <strong>ComStack, DiagStack (UDS), E2E</strong> và các Stack khác!
          </div>
        </div>
        <button type="button" className="btn" onClick={() => jumpToSpec('layered-arch', 14)}>
          <BookOpen size={15} /> Mở PDF gốc p.14 (Detailed View)
        </button>
      </div>

      {/* Interactive Lens Selector */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        {ARCH_FLOW_LENSES.map((l) => (
          <button
            key={l.id}
            type="button"
            className={`tab-btn ${lensId === l.id ? 'active' : ''}`}
            style={{ fontSize: '0.79rem', padding: '6px 11px' }}
            onClick={() => setLensId(l.id)}
          >
            {l.label}
          </button>
        ))}
      </div>

      {/* Active Lens Trace Banner + Direct Stack Links */}
      <div className="callout blue" style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong>{activeLens.label}</strong>
            <span className="badge blue">{activeLens.badge}</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn" style={{ fontSize: '0.75rem', padding: '4px 9px' }} onClick={() => openStack('comstack')}>
              ComStack <ArrowRight size={12} />
            </button>
            <button type="button" className="btn" style={{ fontSize: '0.75rem', padding: '4px 9px' }} onClick={() => openStack('diagstack', 'uds')}>
              DiagStack · UDS <ArrowRight size={12} />
            </button>
            <button type="button" className="btn" style={{ fontSize: '0.75rem', padding: '4px 9px' }} onClick={() => openStack('e2estack')}>
              E2E Stack <ArrowRight size={12} />
            </button>
          </div>
        </div>
        <div style={{ fontSize: '0.83rem', marginBottom: 6 }}>{activeLens.description}</div>
        <ol style={{ margin: 0, paddingLeft: 18, fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {activeLens.flowSteps.map((st, idx) => (
            <li key={idx}>{st}</li>
          ))}
        </ol>
      </div>

      {/* Main AUTOSAR Layered Diagram + Module Inspector */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Application Layer */}
        <div className="autosar-band autosar-band-app">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
            <strong style={{ fontSize: '0.88rem' }}>Application Layer (Component-Style Architecture · p.19)</strong>
            <span className="badge violet">VFB Independent · Giao tiếp hoàn toàn qua RTE Ports</span>
          </div>
          <div className="grid-2" style={{ gap: 8 }}>
            {appMods.map(renderModBtn)}
          </div>
        </div>

        {/* RTE + Transformers */}
        <div className="autosar-band autosar-band-rte">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
            <strong style={{ fontSize: '0.88rem' }}>AUTOSAR Runtime Environment — RTE &amp; Data Transformers (p.19)</strong>
            <span className="badge blue">Generated per ECU · VFB Boundary</span>
          </div>
          <div className="grid-2" style={{ gap: 8 }}>
            {rteMods.map(renderModBtn)}
          </div>
        </div>

        {/* BSW Tiers + Right CDD Pillar */}
        <div className="autosar-arch-shell">
          <div className="autosar-arch-main">
            {TIER_META.map(renderTierBand)}
          </div>

          {/* Complex Drivers Pillar spanning Services/ECUAL/MCAL */}
          {cddMod ? (
            <div className="autosar-cdd-pillar">
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--teal)', textTransform: 'uppercase', marginBottom: 6 }}>
                  Xuyên tầng (p.17)
                </div>
                {renderModBtn(cddMod)}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                Đi thẳng từ <strong>Hardware</strong> lên <strong>RTE</strong> cho cảm biến/cơ cấu đặc thù hoặc ràng buộc thời gian ngặt nghèo.
              </div>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--crimson)' }}>
                ↕ Direct HW &amp; ISR
              </div>
            </div>
          ) : null}
        </div>

        {/* Microcontroller Hardware Base */}
        <div className="autosar-band-hw">
          Microcontroller Hardware &amp; Vehicle Networks (MCU Core · Flash/RAM · HSM · CAN / CAN FD / LIN / Ethernet Transceivers)
        </div>

        {/* Cross-Layer Libraries Strip */}
        <div className="card" style={{ background: 'var(--surface-alt)', padding: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
            <strong style={{ fontSize: '0.84rem' }}>AUTOSAR Libraries (Tầng dùng chung cho SW-C, RTE &amp; BSW · p.26)</strong>
            <span className="badge">Re-entrant · Stateless · No Init · No downward BSW calls</span>
          </div>
          <div className="grid-2" style={{ gap: 8 }}>
            {libMods.map(renderModBtn)}
          </div>
        </div>

        {/* Selected Module Inspector Card */}
        <div className="card" style={{ borderLeft: '4px solid var(--blue)' }}>
          <div className="card-header" style={{ marginBottom: 8 }}>
            <div>
              <span className="badge blue" style={{ marginBottom: 4 }}>
                <Cpu size={12} /> {selectedMod.tier.toUpperCase()} Layer · Doc ID 53 p.{selectedMod.docPage}
              </span>
              <h3 style={{ margin: 0, fontSize: '1.08rem' }}>
                {selectedMod.shortName} — {selectedMod.fullName}
              </h3>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                onClick={() => jumpToSpec('layered-arch', selectedMod.docPage)}
              >
                <BookOpen size={14} /> Xem Spec p.{selectedMod.docPage}
              </button>
              {canOpenWorkspace(selectedMod.stackOwner) ? (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => openModuleWorkspace(selectedMod)}
                >
                  {selectedMod.comModuleId
                    ? `Mở ${selectedMod.shortName} trong ComStack`
                    : `Mở trong ${selectedMod.stackOwner === 'diagstack' ? 'DiagStack' : selectedMod.stackOwner === 'e2estack' ? 'E2E Stack' : 'ComStack'}`}{' '}
                  <ArrowRight size={14} />
                </button>
              ) : null}
            </div>
          </div>

          <p style={{ margin: '0 0 10px', fontSize: '0.88rem' }}>{selectedMod.roleSummary}</p>

          <div className="grid-2" style={{ gap: 10 }}>
            <div className="callout teal" style={{ margin: 0 }}>
              <strong style={{ fontSize: '0.78rem' }}>Quy chuẩn Layer (AUTOSAR_CP_EXP_LayeredSoftwareArchitecture):</strong>
              <div style={{ fontSize: '0.81rem', marginTop: 3 }}>{selectedMod.layerRule}</div>
            </div>
            <div className="callout amber" style={{ margin: 0 }}>
              <strong style={{ fontSize: '0.78rem' }}>Giao diện &amp; Tương tác API chính:</strong>
              <div className="mono" style={{ fontSize: '0.78rem', marginTop: 3 }}>{selectedMod.interfaces}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
