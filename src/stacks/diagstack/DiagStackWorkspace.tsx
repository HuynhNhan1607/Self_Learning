import React from 'react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { DiagStackView } from '../../views/DiagStackView';
import { QuizView } from '../../views/QuizView';
import { UdsStudioView } from './UdsStudioView';
import { DemStudioView } from './DemStudioView';

export const DiagStackWorkspace: React.FC = () => {
  const { state } = useWorkbench();
  const activeTab = state.stackTabs.diagstack || 'arch';

  if (activeTab === 'quiz') {
    return <QuizView stackFilter="diagstack" />;
  }
  if (activeTab === 'uds') {
    return <UdsStudioView />;
  }
  if (activeTab === 'dem') {
    return <DemStudioView section="event" />;
  }
  if (activeTab === 'dtc') {
    return <DemStudioView section="dtc" />;
  }
  if (activeTab === 'appbase') {
    return <DemStudioView section="appbase" />;
  }

  const validTab =
    activeTab === 'isotp' || activeTab === 'errors'
      ? activeTab
      : 'arch';

  return <DiagStackView activeTab={validTab} />;
};

