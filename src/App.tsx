import React from 'react';
import { Layout } from './components/Layout';
import { WorkbenchProvider, useWorkbench } from './context/WorkbenchContext';
import { StacksHubView } from './platform/StacksHubView';
import { AutosarArchView } from './platform/AutosarArchView';
import { SpecExplorerView } from './views/SpecExplorerView';
import { ComStackWorkspace } from './stacks/comstack/ComStackWorkspace';
import { DiagStackWorkspace } from './stacks/diagstack/DiagStackWorkspace';
import { E2EStackWorkspace } from './stacks/e2estack/E2EStackWorkspace';

const ActiveRouteView: React.FC = () => {
  const { state } = useWorkbench();

  if (state.route === 'hub') {
    return <StacksHubView />;
  }
  if (state.route === 'arch') {
    return <AutosarArchView />;
  }
  if (state.route === 'specs') {
    return <SpecExplorerView />;
  }
  if (state.activeStackId === 'diagstack') {
    return <DiagStackWorkspace />;
  }
  if (state.activeStackId === 'e2estack') {
    return <E2EStackWorkspace />;
  }
  return <ComStackWorkspace />;
};

export const App: React.FC = () => {
  return (
    <WorkbenchProvider>
      <Layout>
        <ActiveRouteView />
      </Layout>
    </WorkbenchProvider>
  );
};

export default App;
