import React from 'react';
import { BookOpen } from 'lucide-react';
import { useWorkbench } from '../context/WorkbenchContext';
import { AutosarLayeredMap } from './AutosarLayeredMap';

export const AutosarArchView: React.FC = () => {
  const { state, jumpToSpec } = useWorkbench();

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h1>Kiến trúc Phân tầng AUTOSAR Classic (Layered Architecture)</h1>
            <p>
              Toàn cảnh các Layer chính chuẩn <code>AUTOSAR_CP_EXP_LayeredSoftwareArchitecture</code> (Doc ID 53 · R25-11):{' '}
              <strong>Application Layer</strong> → <strong>RTE &amp; Transformers</strong> →{' '}
              <strong>BSW (Services · ECUAL · MCAL)</strong>, cột <strong>Complex Drivers (CDD)</strong> và{' '}
              <strong>AUTOSAR Libraries</strong> — kèm bộ lọc ánh xạ từng Stack &amp; dịch vụ UDS.
            </p>
          </div>
          <button type="button" className="btn" onClick={() => jumpToSpec('layered-arch', 12)}>
            <BookOpen size={15} /> Mở Spec Doc ID 53 (p.12)
          </button>
        </div>
      </div>

      <AutosarLayeredMap initialLens={state.archLens} />
    </div>
  );
};
