import React, { useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, Search } from 'lucide-react';
import { CORE_MODULE_ORDER, CORE_MODULE_SPECS } from '../data/comstack/modules';
import { useWorkbench } from '../context/WorkbenchContext';
import type { CoreModuleId } from '../data/comstack/types';

type SubTab = 'notes' | 'functional' | 'apis' | 'containers' | 'errors';

export const ModuleDeepDiveView: React.FC = () => {
  const { state, openComModule, jumpToSpec } = useWorkbench();
  const [subTab, setSubTab] = useState<SubTab>('notes');
  const [apiFilter, setApiFilter] = useState('');

  const mod = CORE_MODULE_SPECS[state.selectedComModule];

  const filteredApis = useMemo(() => {
    const q = apiFilter.trim().toLowerCase();
    if (!q) return mod.apis;
    return mod.apis.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.syntax.toLowerCase().includes(q) ||
        a.swsId.toLowerCase().includes(q) ||
        a.notes.toLowerCase().includes(q)
    );
  }, [mod.apis, apiFilter]);

  return (
    <div>
      <div className="page-header">
        <h1>Module Deep-Dive: {mod.name}</h1>
        <p>
          {mod.fullName} · <code>{mod.docFile}</code> (Document ID {mod.docId} · {mod.release} ·{' '}
          {mod.pageCount} trang)
        </p>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {CORE_MODULE_ORDER.map((id: CoreModuleId) => {
          const m = CORE_MODULE_SPECS[id];
          return (
            <button
              key={id}
              type="button"
              className={`tab-btn ${state.selectedComModule === id ? 'active' : ''}`}
              onClick={() => openComModule(id)}
            >
              {m.name}
            </button>
          );
        })}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header" style={{ marginBottom: 8 }}>
          <div>
            <span className="badge blue" style={{ marginBottom: 6 }}>
              {mod.layerBadge}
            </span>
            <div style={{ fontWeight: 600, fontSize: '0.96rem' }}>{mod.roleOneLiner}</div>
          </div>
          <button
            type="button"
            className="btn"
            onClick={() => jumpToSpec(mod.id, 1)}
          >
            <BookOpen size={15} /> Mở toàn văn {mod.docTitle}
          </button>
        </div>

        {/* §2 Module Deep-Dive: 4-Column Transfer Contract & Buffer Ownership across Handle Namespaces */}
        <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
            <strong style={{ fontSize: '0.84rem' }}>
              Ranh giới Gọi hàm 4 Cột &amp; Phân tách Handle Namespace (ví dụ cùng giá trị số = 3)
            </strong>
            <span className="badge teal">Buffer Lifetime &amp; Handle Scope</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Caller → Callee</th>
                  <th>Local Handle (Namespace riêng)</th>
                  <th>Referenced Config (ARXML)</th>
                  <th>Buffer Owner &amp; Lifetime tại Biên</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ background: mod.id === 'com' ? 'var(--blue-soft)' : undefined }}>
                  <td><code>RTE → Com_SendSignal</code></td>
                  <td><code>ComSignalId = 3</code> (COM signal ID)</td>
                  <td><code>ComSignal → ComIPdu (Id=1)</code></td>
                  <td style={{ fontSize: '0.79rem' }}>COM giữ RAM I-PDU buffer; App pointer chỉ cần sống hết hàm.</td>
                </tr>
                <tr style={{ background: mod.id === 'pdur' ? 'var(--blue-soft)' : undefined }}>
                  <td><code>Com → PduR_ComTransmit</code></td>
                  <td><code>PduR TxPduId = 3</code> (≠ ComSignalId 3!)</td>
                  <td><code>PduRRoutingPath → Dest=CanIf(9)</code></td>
                  <td style={{ fontSize: '0.79rem' }}>Zero-copy (IF): COM giữ PduInfoType tới khi PduR_ComTransmit() return.</td>
                </tr>
                <tr style={{ background: mod.id === 'canif' ? 'var(--blue-soft)' : undefined }}>
                  <td><code>PduR → CanIf_Transmit</code></td>
                  <td><code>CanIfTxPduId = 9</code> (HO→HTH 2)</td>
                  <td><code>CanIfTxPduCfg → CanId 0x321</code></td>
                  <td style={{ fontSize: '0.79rem' }}>CanIf copy vào <code>CanIfTxBuffer</code> nếu Can_Write() trả CAN_BUSY.</td>
                </tr>
                <tr style={{ background: mod.id === 'can' ? 'var(--blue-soft)' : undefined }}>
                  <td><code>CanIf → Can_Write</code></td>
                  <td><code>HTH = 2, swPduHandle = 9</code></td>
                  <td><code>CanHardwareObject (Tx Mailbox)</code></td>
                  <td style={{ fontSize: '0.79rem' }}>CanDrv copy xong vào Message RAM trước khi Can_Write() return (SWS_Can_00276).</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="tab-bar" role="tablist">
        <button
          type="button"
          className={`tab-btn ${subTab === 'notes' ? 'active' : ''}`}
          onClick={() => setSubTab('notes')}
        >
          Kinh nghiệm & Bẫy thực chiến ({mod.architectNotes.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${subTab === 'functional' ? 'active' : ''}`}
          onClick={() => setSubTab('functional')}
        >
          Cơ chế hoạt động Ch.7 ({mod.functionalTopics.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${subTab === 'apis' ? 'active' : ''}`}
          onClick={() => setSubTab('apis')}
        >
          C APIs & Callbacks Ch.8 ({mod.apis.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${subTab === 'containers' ? 'active' : ''}`}
          onClick={() => setSubTab('containers')}
        >
          ECUC Containers Ch.10 ({mod.containers.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${subTab === 'errors' ? 'active' : ''}`}
          onClick={() => setSubTab('errors')}
        >
          DET & Runtime Errors ({mod.errors.length})
        </button>
      </div>

      {subTab === 'notes' ? (
        <div className="grid-2">
          {mod.architectNotes.map((note) => (
            <div
              key={note.title}
              className={`callout ${
                note.severity === 'trap' ? 'crimson' : note.severity === 'warn' ? 'amber' : ''
              }`}
              style={{ margin: 0 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                <strong style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <AlertTriangle size={15} />
                  {note.title}
                </strong>
                {note.swsRef ? <span className="sws-chip">[{note.swsRef}]</span> : null}
              </div>
              <p style={{ margin: 0, fontSize: '0.88rem' }}>{note.detail}</p>
            </div>
          ))}
        </div>
      ) : null}

      {subTab === 'functional' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {mod.functionalTopics.map((topic) => (
            <div key={topic.id} className="card">
              <div className="card-header">
                <h2 className="card-title">{topic.title}</h2>
                <span className="badge">{topic.pageRange}</span>
              </div>
              <p className="prose" style={{ marginTop: 0 }}>
                {topic.explanation}
              </p>
              <ul style={{ paddingLeft: 20, margin: '8px 0 12px' }}>
                {topic.keyRules.map((rule) => (
                  <li key={rule} style={{ marginBottom: 5, fontSize: '0.88rem' }}>
                    {rule}
                  </li>
                ))}
              </ul>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {topic.swsIds.map((id) => (
                    <span key={id} className="sws-chip">
                      [{id}]
                    </span>
                  ))}
                </div>
                {topic.configTieIn ? (
                  <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--teal)' }}>
                    Config: {topic.configTieIn}
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {subTab === 'apis' ? (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Danh mục API chuẩn & Prototype C (Chapter 8)</h2>
            <div style={{ position: 'relative', minWidth: 250 }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 10, top: 10, color: 'var(--ink-subtle)' }}
              />
              <input
                type="search"
                className="input"
                style={{ paddingLeft: 32, width: '100%' }}
                placeholder="Lọc theo tên API hoặc [SWS_*]..."
                value={apiFilter}
                onChange={(e) => setApiFilter(e.target.value)}
              />
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Service & SWS</th>
                  <th>C Syntax Prototype</th>
                  <th>Thuộc tính</th>
                  <th>Mô tả kỹ thuật</th>
                  <th>Spec</th>
                </tr>
              </thead>
              <tbody>
                {filteredApis.map((api) => (
                  <tr key={api.name}>
                    <td>
                      <strong>{api.name}</strong>
                      <div style={{ marginTop: 4 }}>
                        <span className="sws-chip">[{api.swsId}]</span>
                      </div>
                      <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--ink-subtle)', marginTop: 4 }}>
                        SID: {api.serviceId} · {api.category}
                      </div>
                    </td>
                    <td>
                      <code style={{ fontSize: '0.79rem', display: 'block', maxWidth: 340 }}>
                        {api.syntax}
                      </code>
                    </td>
                    <td style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                      <div>{api.syncAsync}</div>
                      <div style={{ color: 'var(--ink-muted)' }}>{api.reentrancy}</div>
                    </td>
                    <td style={{ fontSize: '0.84rem' }}>{api.notes}</td>
                    <td>
                      <button
                        type="button"
                        className="btn"
                        style={{ padding: '4px 9px', fontSize: '0.76rem' }}
                        onClick={() => jumpToSpec(mod.id, api.page)}
                      >
                        p.{api.page}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {subTab === 'containers' ? (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Cây cấu hình ARXML / ECUC Containers (Chapter 10)</h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Container</th>
                  <th>Parent</th>
                  <th>Multiplicity</th>
                  <th>Key Parameters</th>
                  <th>Vai trò & Spec Page</th>
                </tr>
              </thead>
              <tbody>
                {mod.containers.map((c) => (
                  <tr key={c.name}>
                    <td>
                      <code>{c.name}</code>
                    </td>
                    <td>
                      <code>{c.parent}</code>
                    </td>
                    <td>
                      <span className="badge">{c.multiplicity}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {c.keyParams.map((p) => (
                          <code
                            key={p}
                            style={{
                              fontSize: '0.74rem',
                              background: 'var(--surface-alt)',
                              border: '1px solid var(--border)',
                              padding: '1px 5px',
                              borderRadius: 4,
                            }}
                          >
                            {p}
                          </code>
                        ))}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.84rem' }}>
                      <div>{c.notes}</div>
                      <button
                        type="button"
                        className="btn"
                        style={{ marginTop: 6, padding: '3px 8px', fontSize: '0.74rem' }}
                        onClick={() => jumpToSpec(mod.id, c.page)}
                      >
                        Mở Ch.10 p.{c.page}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {subTab === 'errors' ? (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Bảng phân loại lỗi DET / Runtime / Production</h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Loại lỗi</th>
                  <th>Error Macro</th>
                  <th>Giá trị</th>
                  <th>Điều kiện kích hoạt</th>
                  <th>SWS Ref</th>
                </tr>
              </thead>
              <tbody>
                {mod.errors.map((err) => (
                  <tr key={err.code}>
                    <td>
                      <span
                        className={`badge ${
                          err.kind === 'Development'
                            ? 'blue'
                            : err.kind === 'Runtime'
                              ? 'amber'
                              : 'crimson'
                        }`}
                      >
                        {err.kind}
                      </span>
                    </td>
                    <td>
                      <code>{err.code}</code>
                    </td>
                    <td className="mono">{err.value}</td>
                    <td>{err.condition}</td>
                    <td>
                      <span className="sws-chip">[{err.swsId}]</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
};
