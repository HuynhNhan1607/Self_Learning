import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { CoreModuleId, SpecDocId } from '../data/comstack/types';
import {
  STACK_REGISTRY,
  type PlatformRoute,
  type SpecJumpTarget,
  type StackId,
} from '../registry/stacks';
import type { ArchFlowLens } from '../platform/autosarArchData';

export interface NavSnapshot {
  route: PlatformRoute;
  activeStackId: StackId;
  stackTabs: Record<StackId, string>;
  selectedComModule: CoreModuleId;
  archLens: ArchFlowLens;
  specJump: SpecJumpTarget | null;
}

interface WorkbenchState extends NavSnapshot {
  studiedPages: Record<string, boolean>;
  completedQuizIds: Record<string, boolean>;
  completedLabIds: Record<string, boolean>;
}

interface HistoryStore {
  past: NavSnapshot[];
  future: NavSnapshot[];
}

interface WorkbenchContextValue {
  state: WorkbenchState;
  canGoBack: boolean;
  canGoForward: boolean;
  backLabel: string | null;
  forwardLabel: string | null;
  goBack: () => void;
  goForward: () => void;
  openHub: () => void;
  openArch: (lens?: ArchFlowLens) => void;
  openStack: (stackId: StackId, tabId?: string) => void;
  setStackTab: (tabId: string) => void;
  openComModule: (mod: CoreModuleId) => void;
  jumpToSpec: (docId: SpecDocId, page: number, highlight?: string) => void;
  toggleStudiedPage: (docId: SpecDocId, page: number) => void;
  markQuizSolved: (quizId: string) => void;
  markLabCompleted: (labId: string) => void;
  studiedCount: number;
  quizSolvedCount: number;
  labCompletedCount: number;
}

const STORAGE_KEY = 'autosar_workbench_v2';
const MAX_HISTORY = 40;

const defaultTabs: Record<StackId, string> = {
  comstack: STACK_REGISTRY.find((s) => s.id === 'comstack')?.defaultTab ?? 'overview',
  diagstack: STACK_REGISTRY.find((s) => s.id === 'diagstack')?.defaultTab ?? 'arch',
  e2estack: STACK_REGISTRY.find((s) => s.id === 'e2estack')?.defaultTab ?? 'overview',
};

const defaultState: WorkbenchState = {
  route: 'hub',
  activeStackId: 'comstack',
  stackTabs: defaultTabs,
  selectedComModule: 'com',
  archLens: 'all',
  specJump: null,
  studiedPages: {},
  completedQuizIds: {},
  completedLabIds: {},
};

function toSnapshot(s: WorkbenchState): NavSnapshot {
  return {
    route: s.route,
    activeStackId: s.activeStackId,
    stackTabs: { ...s.stackTabs },
    selectedComModule: s.selectedComModule,
    archLens: s.archLens,
    specJump: s.specJump ? { ...s.specJump } : null,
  };
}

function sameSnapshot(a: NavSnapshot, b: NavSnapshot): boolean {
  return (
    a.route === b.route &&
    a.activeStackId === b.activeStackId &&
    a.selectedComModule === b.selectedComModule &&
    a.archLens === b.archLens &&
    a.stackTabs[a.activeStackId] === b.stackTabs[b.activeStackId] &&
    a.specJump?.docId === b.specJump?.docId &&
    a.specJump?.page === b.specJump?.page
  );
}

function snapshotToHash(snap: NavSnapshot): string {
  if (snap.route === 'hub') return '#hub';
  if (snap.route === 'arch') return `#arch/${snap.archLens}`;
  if (snap.route === 'specs') {
    return `#specs/${snap.specJump?.docId ?? 'com'}/${snap.specJump?.page ?? 1}`;
  }
  const tab = snap.stackTabs[snap.activeStackId] ?? '';
  if (snap.activeStackId === 'comstack' && tab === 'modules') {
    return `#comstack/modules/${snap.selectedComModule}`;
  }
  return `#${snap.activeStackId}/${tab}`;
}

export function formatSnapshotLabel(snap: NavSnapshot): string {
  if (snap.route === 'hub') return 'All Stacks Hub';
  if (snap.route === 'arch') return 'Kiến trúc AUTOSAR';
  if (snap.route === 'specs') {
    return `Spec ${snap.specJump?.docId ?? 'com'} p.${snap.specJump?.page ?? 1}`;
  }
  const st = STACK_REGISTRY.find((x) => x.id === snap.activeStackId);
  const tab = snap.stackTabs[snap.activeStackId];
  const nav = st?.navItems.find((n) => n.id === tab);
  if (snap.activeStackId === 'comstack' && tab === 'modules') {
    return `ComStack · ${snap.selectedComModule.toUpperCase()}`;
  }
  return `${st?.code ?? snap.activeStackId} · ${nav?.label ?? tab}`;
}

const WorkbenchContext = createContext<WorkbenchContextValue | null>(null);

export const WorkbenchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<WorkbenchState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState;
      const parsed = JSON.parse(raw) as Partial<WorkbenchState>;
      return {
        ...defaultState,
        ...parsed,
        stackTabs: { ...defaultTabs, ...(parsed.stackTabs ?? {}) },
        specJump: null,
      };
    } catch {
      return defaultState;
    }
  });

  const [history, setHistory] = useState<HistoryStore>({ past: [], future: [] });
  const stateRef = useRef(state);
  stateRef.current = state;
  const historyRef = useRef(history);
  historyRef.current = history;

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          route: state.route,
          activeStackId: state.activeStackId,
          stackTabs: state.stackTabs,
          selectedComModule: state.selectedComModule,
          archLens: state.archLens,
          studiedPages: state.studiedPages,
          completedQuizIds: state.completedQuizIds,
          completedLabIds: state.completedLabIds,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [
    state.route,
    state.activeStackId,
    state.stackTabs,
    state.selectedComModule,
    state.archLens,
    state.studiedPages,
    state.completedQuizIds,
    state.completedLabIds,
  ]);

  // Seed browser history & handle browser Back/Forward (Alt+Left / Alt+Right)
  useEffect(() => {
    const initialSnap = toSnapshot(stateRef.current);
    try {
      window.history.replaceState({ __wbSnap: initialSnap }, '', snapshotToHash(initialSnap));
    } catch {
      // ignore if restricted
    }

    const onPopState = (ev: PopStateEvent) => {
      const targetSnap = ev.state?.__wbSnap as NavSnapshot | undefined;
      if (!targetSnap) return;
      const curSnap = toSnapshot(stateRef.current);
      if (sameSnapshot(curSnap, targetSnap)) return;

      const curHist = historyRef.current;
      const isBackMatch =
        curHist.past.length > 0 && sameSnapshot(curHist.past[curHist.past.length - 1], targetSnap);
      const isFwdMatch = curHist.future.length > 0 && sameSnapshot(curHist.future[0], targetSnap);

      if (isBackMatch) {
        setHistory({
          past: curHist.past.slice(0, -1),
          future: [curSnap, ...curHist.future].slice(0, MAX_HISTORY),
        });
      } else if (isFwdMatch) {
        setHistory({
          past: [...curHist.past, curSnap].slice(-MAX_HISTORY),
          future: curHist.future.slice(1),
        });
      } else {
        setHistory({
          past: [...curHist.past, curSnap].slice(-MAX_HISTORY),
          future: [],
        });
      }
      setState((prev) => ({ ...prev, ...targetSnap }));
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = useCallback((computeNext: (prev: WorkbenchState) => WorkbenchState) => {
    const curState = stateRef.current;
    const next = computeNext(curState);
    const prevSnap = toSnapshot(curState);
    const nextSnap = toSnapshot(next);
    if (sameSnapshot(prevSnap, nextSnap)) return;

    const curHist = historyRef.current;
    setHistory({
      past: [...curHist.past, prevSnap].slice(-MAX_HISTORY),
      future: [],
    });
    setState(next);
    try {
      window.history.pushState({ __wbSnap: nextSnap }, '', snapshotToHash(nextSnap));
    } catch {
      // ignore if restricted
    }
  }, []);

  const goBack = useCallback(() => {
    const curHist = historyRef.current;
    if (curHist.past.length === 0) return;
    const targetSnap = curHist.past[curHist.past.length - 1];
    const curSnap = toSnapshot(stateRef.current);

    setHistory({
      past: curHist.past.slice(0, -1),
      future: [curSnap, ...curHist.future].slice(0, MAX_HISTORY),
    });
    setState((prev) => ({ ...prev, ...targetSnap }));
    try {
      window.history.replaceState({ __wbSnap: targetSnap }, '', snapshotToHash(targetSnap));
    } catch {
      // ignore
    }
  }, []);

  const goForward = useCallback(() => {
    const curHist = historyRef.current;
    if (curHist.future.length === 0) return;
    const targetSnap = curHist.future[0];
    const curSnap = toSnapshot(stateRef.current);

    setHistory({
      past: [...curHist.past, curSnap].slice(-MAX_HISTORY),
      future: curHist.future.slice(1),
    });
    setState((prev) => ({ ...prev, ...targetSnap }));
    try {
      window.history.replaceState({ __wbSnap: targetSnap }, '', snapshotToHash(targetSnap));
    } catch {
      // ignore
    }
  }, []);

  const openHub = useCallback(() => {
    navigateTo((prev) => ({ ...prev, route: 'hub' }));
  }, [navigateTo]);

  const openArch = useCallback(
    (lens?: ArchFlowLens) => {
      navigateTo((prev) => ({
        ...prev,
        route: 'arch',
        archLens: lens ?? prev.archLens,
      }));
    },
    [navigateTo]
  );

  const openStack = useCallback(
    (stackId: StackId, tabId?: string) => {
      navigateTo((prev) => ({
        ...prev,
        route: 'stack',
        activeStackId: stackId,
        stackTabs: tabId
          ? { ...prev.stackTabs, [stackId]: tabId }
          : prev.stackTabs,
      }));
    },
    [navigateTo]
  );

  const setStackTab = useCallback(
    (tabId: string) => {
      navigateTo((prev) => ({
        ...prev,
        route: 'stack',
        stackTabs: {
          ...prev.stackTabs,
          [prev.activeStackId]: tabId,
        },
      }));
    },
    [navigateTo]
  );

  const openComModule = useCallback(
    (mod: CoreModuleId) => {
      navigateTo((prev) => ({
        ...prev,
        route: 'stack',
        activeStackId: 'comstack',
        stackTabs: { ...prev.stackTabs, comstack: 'modules' },
        selectedComModule: mod,
      }));
    },
    [navigateTo]
  );

  const jumpToSpec = useCallback(
    (docId: SpecDocId, page: number, highlight?: string) => {
      navigateTo((prev) => ({
        ...prev,
        route: 'specs',
        specJump: { docId, page, highlight },
      }));
    },
    [navigateTo]
  );

  const toggleStudiedPage = useCallback((docId: SpecDocId, page: number) => {
    const key = `${docId}:${page}`;
    setState((prev) => {
      const next = { ...prev.studiedPages };
      if (next[key]) delete next[key];
      else next[key] = true;
      return { ...prev, studiedPages: next };
    });
  }, []);

  const markQuizSolved = useCallback((quizId: string) => {
    setState((prev) => ({
      ...prev,
      completedQuizIds: { ...prev.completedQuizIds, [quizId]: true },
    }));
  }, []);

  const markLabCompleted = useCallback((labId: string) => {
    setState((prev) => ({
      ...prev,
      completedLabIds: { ...prev.completedLabIds, [labId]: true },
    }));
  }, []);

  const studiedCount = Object.keys(state.studiedPages).length;
  const quizSolvedCount = Object.keys(state.completedQuizIds).length;
  const labCompletedCount = Object.keys(state.completedLabIds).length;

  const canGoBack = history.past.length > 0;
  const canGoForward = history.future.length > 0;
  const backLabel = canGoBack ? formatSnapshotLabel(history.past[history.past.length - 1]) : null;
  const forwardLabel = canGoForward ? formatSnapshotLabel(history.future[0]) : null;

  return (
    <WorkbenchContext.Provider
      value={{
        state,
        canGoBack,
        canGoForward,
        backLabel,
        forwardLabel,
        goBack,
        goForward,
        openHub,
        openArch,
        openStack,
        setStackTab,
        openComModule,
        jumpToSpec,
        toggleStudiedPage,
        markQuizSolved,
        markLabCompleted,
        studiedCount,
        quizSolvedCount,
        labCompletedCount,
      }}
    >
      {children}
    </WorkbenchContext.Provider>
  );
};

export function useWorkbench(): WorkbenchContextValue {
  const ctx = useContext(WorkbenchContext);
  if (!ctx) throw new Error('useWorkbench must be used inside WorkbenchProvider');
  return ctx;
}
