import React from 'react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { DiagStackView } from '../../views/DiagStackView';
import { QuizView } from '../../views/QuizView';
import { UdsStudioView } from './UdsStudioView';

export const DiagStackWorkspace: React.FC = () => {
  const { state } = useWorkbench();
  const activeTab = state.stackTabs.diagstack || 'arch';

  if (activeTab === 'quiz') {
    return <QuizView stackFilter="diagstack" />;
  }
  if (activeTab === 'uds') {
    return <UdsStudioView />;
  }

  const validTab =
    activeTab === 'isotp' || activeTab === 'dem' || activeTab === 'errors'
      ? activeTab
      : 'arch';

  return <DiagStackView activeTab={validTab} />;
};

