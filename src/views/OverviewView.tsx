import React, { useState } from 'react';
import { ArrowRight, BookOpen, Cpu } from 'lucide-react';
import {
  BUS_EXTENSIONS,
  COMSTACK_DATA_TYPES,
  LAYERED_MODULES,
  PDU_NOMENCLATURE,
} from '../data/comstack/architecture';
import type { LayerModuleInfo } from '../data/comstack/types';
import { COMSTACK_SCENARIOS } from '../data/comstack/scenarios';
import { useWorkbench } from '../context/WorkbenchContext';
import { RadarSignalTraceLab } from '../stacks/comstack/RadarSignalTraceLab';

const LAYER_BANDS: {
  id: LayerModuleInfo['layer'];
  title: string;
  tag: string;
  accent: string;
}[] = [
  { id: 'application', title: 'Application Layer', tag: 'SW-C / Sensor-Actuator', accent: 'violet' },
  { id: 'rte', title: 'Runtime Environment (RTE)', tag: 'VFB Boundary', accent: 'blue' },
  { id: 'services', title: 'BSW · Services Layer (Communication & Mode)', tag: 'µC & Bus Independent', accent: 'teal' },
  { id: 'ecual', title: 'BSW · ECU Abstraction Layer (Communication HW Abstraction)', tag: 'Controller Independent', accent: 'amber' },
  { id: 'mcal', title: 'BSW · MCAL (Communication Drivers)', tag: 'Register & HW Level', accent: 'crimson' },
];

export const OverviewView: React.FC = () => {
  const { openComModule, setStackTab, jumpToSpec } = useWorkbench();
  const [selectedId, setSelectedId] = useState<string>('com');

  const comModules = LAYERED_MODULES.filter((m) => m.id !== 'dcm');
  const selected = comModules.find((m) => m.id === selectedId) ?? comModules[0];

  return (
    <div>
      <div className="page-header">
        <h1>ComStack · Kiến trúc Truyền thông AUTOSAR Classic</h1>
        <p>
          Không gian chuyên sâu riêng cho <strong>Communication Stack</strong> (bám sát{' '}
          <code>AUTOSAR_CP_EXP_LayeredSoftwareArchitecture</code> R25-11 &amp; 4 đặc tả SWS{' '}
          <code>COM</code>, <code>PduR</code>, <code>CanIf</code>, <code>CanDrv</code>).
        </p>
      </div>

      <div className="grid-4" style={{ marginBottom: 18 }}>
        <div className="stat-tile">
          <strong>4 Core SWS</strong>
          <span>COM · PduR · CanIf · CanDrv</span>
        </div>
        <div className="stat-tile">
          <strong>{COMSTACK_SCENARIOS.length} Flows</strong>
          <span>Tx, Rx, Gateway, Bus-Off, FD/XL</span>
        </div>
        <div className="stat-tile">
          <strong>4 PDU Tiers</strong>
          <span>SDU · I-PDU · N-PDU · L-PDU</span>
        </div>
        <div className="stat-tile">
          <strong>4 Bus Modes</strong>
          <span>CAN 2.0 · FD · XL · J1939</span>
        </div>
      </div>

      {/* §5A Lab A: Source-backed Signal Trace from SW-C -> ARXML -> Handles -> CAN 0x321 */}
      <div style={{ marginBottom: 20 }}>
        <RadarSignalTraceLab />
      </div>

      <div className="grid-2" style={{ alignItems: 'start', marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Bản đồ phân tầng ComStack (Click từng module)</h2>
            <button type="button" className="btn" onClick={() => setStackTab('simulator')}>
              Mô phỏng Tx/Rx <ArrowRight size={15} />
            </button>
          </div>
          <div className="layer-stack">
            {LAYER_BANDS.map((band) => {
              const mods = comModules.filter((m) => m.layer === band.id);
              return (
                <div key={band.id} className="layer-band">
                  <div className="layer-band-header">
                    <span>{band.title}</span>
                    <span className={`badge ${band.accent}`}>{band.tag}</span>
                  </div>
                  <div className="module-tiles">
                    {mods.map((mod) => (
                      <button
                        key={mod.id}
                        type="button"
                        className={`module-tile ${selected.id === mod.id ? 'selected' : ''}`}
                        onClick={() => setSelectedId(mod.id)}
                      >
                        <strong>{mod.shortName}</strong>
                        <span>{mod.pduDomain}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            <div className="layer-band" style={{ background: '#0f172a', color: '#f8fafc' }}>
              <div className="layer-band-header" style={{ color: '#cbd5e1', marginBottom: 4 }}>
                <span>Physical Hardware · ECU &amp; Vehicle Bus</span>
                <span className="mono" style={{ fontSize: '0.75rem' }}>
                  Classic CAN 2.0 · CAN FD · CAN XL · J1939
                </span>
              </div>
              <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
                CAN Controller IP (Message RAM / Tx Mailboxes / Rx FIFO) ↔ Transceiver ↔ Bus
              </div>
            </div>
          </div>
        </div>

        <div className="card" style={{ position: 'sticky', top: 76 }}>
          <div className="card-header">
            <div>
              <span className="badge blue" style={{ marginBottom: 6 }}>
                {selected.group}
              </span>
              <h2 className="card-title">{selected.name}</h2>
            </div>
          </div>
          <p className="prose" style={{ marginTop: 0 }}>
            {selected.summary}
          </p>

          <div style={{ marginBottom: 14 }}>
            <strong style={{ fontSize: '0.86rem', display: 'block', marginBottom: 6 }}>
              Nhiệm vụ cốt lõi:
            </strong>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {selected.keyResponsibilities.map((r) => (
                <li key={r} style={{ fontSize: '0.86rem', marginBottom: 4 }}>
                  {r}
                </li>
              ))}
            </ul>
          </div>

          <div className="grid-2" style={{ gap: 10, marginBottom: 14 }}>
            <div style={{ background: 'var(--surface-alt)', padding: 10, borderRadius: 8, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-subtle)', fontWeight: 700 }}>
                Upper Interface (Trên)
              </div>
              <div style={{ fontSize: '0.83rem', fontWeight: 600 }}>
                {selected.upperModules.join(' · ')}
              </div>
            </div>
            <div style={{ background: 'var(--surface-alt)', padding: 10, borderRadius: 8, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-subtle)', fontWeight: 700 }}>
                Lower Interface (Dưới)
              </div>
              <div style={{ fontSize: '0.83rem', fontWeight: 600 }}>
                {selected.lowerModules.join(' · ')}
              </div>
            </div>
          </div>

          <div className="callout" style={{ marginBottom: 14 }}>
            <strong>Đơn vị dữ liệu &amp; Instantiation</strong>
            <div style={{ fontSize: '0.84rem' }}>
              <div>• Domain: <code>{selected.pduDomain}</code></div>
              <div>• Phạm vi: {selected.singletonOrPerChannel}</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {selected.coreId ? (
              <button
                type="button"
                className="btn primary"
                onClick={() => openComModule(selected.coreId!)}
              >
                <Cpu size={15} />
                Mở Deep-Dive {selected.shortName}
              </button>
            ) : null}
            {selected.specDocId ? (
              <button
                type="button"
                className="btn"
                onClick={() =>
                  jumpToSpec(
                    selected.specDocId!,
                    selected.specDocId === 'layered-arch' ? 50 : 1
                  )
                }
              >
                <BookOpen size={15} />
                Đọc tài liệu PDF gốc
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Thuật ngữ PDU dọc theo ComStack</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {PDU_NOMENCLATURE.map((item) => (
              <div
                key={item.term}
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--surface-alt)',
                }}
              >
                <strong style={{ fontSize: '0.88rem', color: 'var(--blue)' }}>{item.term}</strong>
                <div style={{ fontSize: '0.85rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                  {item.meaning}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Các biến thể CAN Stack trong R25-11 (Doc ID 53 p.50–55)</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {BUS_EXTENSIONS.map((b) => (
              <div
                key={b.name}
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--surface-alt)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '0.88rem' }}>{b.name}</strong>
                  <span className="badge amber">{b.payload}</span>
                </div>
                <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--teal)', marginTop: 4 }}>
                  {b.modules}
                </div>
                <div style={{ fontSize: '0.83rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                  {b.notes}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Các kiểu dữ liệu nền tảng (ComStack_Types.h &amp; Can_GeneralTypes.h)</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kiểu dữ liệu</th>
                <th>Header &amp; Spec</th>
                <th>Ý nghĩa &amp; Lưu ý tích hợp thực tế</th>
              </tr>
            </thead>
            <tbody>
              {COMSTACK_DATA_TYPES.map((t) => (
                <tr key={t.name}>
                  <td>
                    <code>{t.name}</code>
                  </td>
                  <td>
                    <code>{t.header}</code>
                  </td>
                  <td>{t.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
