import React from 'react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { OverviewView } from '../../views/OverviewView';
import { ModuleDeepDiveView } from '../../views/ModuleDeepDiveView';
import { PipelineSimView } from '../../views/PipelineSimView';
import { BitPackingLabView } from '../../views/BitPackingLabView';
import { QuizView } from '../../views/QuizView';

export const ComStackWorkspace: React.FC = () => {
  const { state } = useWorkbench();
  const activeTab = state.stackTabs.comstack || 'overview';

  switch (activeTab) {
    case 'overview':
      return <OverviewView />;
    case 'modules':
      return <ModuleDeepDiveView />;
    case 'simulator':
      return <PipelineSimView />;
    case 'lab':
      return <BitPackingLabView />;
    case 'quiz':
      return <QuizView stackFilter="comstack" />;
    default:
      return <OverviewView />;
  }
};

