import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  GitBranch,
  Home,
  Layers,
  Menu,
  Radio,
  ShieldCheck,
  Sliders,
  Stethoscope,
  X,
} from 'lucide-react';
import { useWorkbench } from '../context/WorkbenchContext';
import { STACK_REGISTRY, type StackId } from '../registry/stacks';
import { COMSTACK_QUIZ } from '../data/comstack/quiz';
import { E2E_QUIZ } from '../stacks/e2estack/e2eData';

function getNavIcon(stackId: StackId, navId: string): React.ReactNode {
  if (navId === 'quiz') return <CheckCircle2 size={17} />;
  if (stackId === 'comstack') {
    if (navId === 'overview') return <Layers size={17} />;
    if (navId === 'modules') return <Cpu size={17} />;
    if (navId === 'cannm') return <Radio size={17} />;
    if (navId === 'simulator') return <GitBranch size={17} />;
    return <Sliders size={17} />;
  }
  if (stackId === 'e2estack') {
    if (navId === 'overview') return <ShieldCheck size={17} />;
    if (navId === 'profiles') return <Layers size={17} />;
    if (navId === 'statemachine') return <GitBranch size={17} />;
    return <Sliders size={17} />;
  }
  if (stackId === 'diagstack') {
    if (navId === 'arch') return <Layers size={17} />;
    if (navId === 'dem') return <Sliders size={17} />;
    if (navId === 'dtc') return <Database size={17} />;
    if (navId === 'appbase') return <Code2 size={17} />;
    if (navId === 'errors') return <ShieldCheck size={17} />;
    if (navId === 'isotp') return <GitBranch size={17} />;
    return <Stethoscope size={17} />;
  }
  return <Stethoscope size={17} />;
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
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
    jumpToSpec,
    studiedCount,
    quizSolvedCount,
  } = useWorkbench();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeStack = STACK_REGISTRY.find((s) => s.id === state.activeStackId) ?? STACK_REGISTRY[0];
  const currentTab = state.stackTabs[activeStack.id];

  const handleCloseMobile = () => setMobileOpen(false);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={mobileOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <button
            type="button"
            onClick={() => {
              openHub();
              handleCloseMobile();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              background: 'transparent',
              border: 0,
              padding: 0,
              textAlign: 'left',
              color: 'inherit',
            }}
          >
            <div className="brand-badge">CP</div>
            <div className="brand-title">
              <strong>AUTOSAR Classic Workbench</strong>
              <span>Multi-Stack Architecture · SWS Verbatim</span>
            </div>
          </button>
        </div>

        <div className="topbar-right">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="topbar-btn"
              disabled={!canGoBack}
              title={backLabel ? `Quay lại: ${backLabel}` : 'Chưa có trang trước'}
              onClick={() => {
                goBack();
                handleCloseMobile();
              }}
            >
              <ArrowLeft size={15} />
              <span className="topbar-back-text">{backLabel ? `Back: ${backLabel}` : 'Back'}</span>
            </button>
            <button
              type="button"
              className="topbar-btn"
              disabled={!canGoForward}
              title={forwardLabel ? `Tiến tới: ${forwardLabel}` : 'Không có trang tiếp'}
              aria-label="Tiến tới trang vừa back"
              style={{ padding: '6px 9px' }}
              onClick={() => {
                goForward();
                handleCloseMobile();
              }}
            >
              <ArrowRight size={15} />
            </button>
          </div>

          <label className="topbar-ws-wrap" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: '#cbd5e1', minWidth: 0 }}>
            <span className="topbar-ws-label">Workspace:</span>
            <select
              aria-label="Chọn Stack Workspace"
              className="select topbar-ws-select"
              style={{
                background: '#1e293b',
                color: '#f8fafc',
                borderColor: '#334155',
                padding: '5px 10px',
                fontSize: '0.82rem',
                fontWeight: 600,
              }}
              value={state.route === 'stack' ? state.activeStackId : state.route}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'hub') openHub();
                else if (val === 'arch') openArch('all');
                else if (val === 'specs') jumpToSpec('com', 1);
                else openStack(val as StackId);
                handleCloseMobile();
              }}
            >
              <option value="hub">All Stacks (Platform Hub)</option>
              <option value="arch">Kiến trúc AUTOSAR (Layers)</option>
              {STACK_REGISTRY.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
              <option value="specs">Tra cứu Spec gốc (1,670p)</option>
            </select>
          </label>

          <button
            type="button"
            className={`topbar-btn ${state.route === 'arch' ? 'active' : ''}`}
            onClick={() => {
              openArch('all');
              handleCloseMobile();
            }}
          >
            <Layers size={15} />
            <span className="topbar-arch-label">Kiến trúc AUTOSAR</span>
          </button>

          <button
            type="button"
            className={`topbar-btn ${state.route === 'specs' ? 'active' : ''}`}
            onClick={() => {
              jumpToSpec('com', 1);
              handleCloseMobile();
            }}
          >
            <BookOpen size={15} />
            <span>Spec gốc</span>
          </button>
        </div>
      </header>

      <div className="workspace-grid">
        {mobileOpen ? (
          <div className="mobile-backdrop" aria-hidden="true" onClick={handleCloseMobile} />
        ) : null}
        <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Điều hướng">
          <button
            type="button"
            className="btn sidebar-mobile-close"
            onClick={handleCloseMobile}
          >
            <X size={15} /> Đóng menu
          </button>
          {state.route === 'stack' ? (
            <div>
              <button
                type="button"
                className="nav-btn"
                style={{ marginBottom: 6, borderColor: 'var(--border)', background: 'var(--surface-alt)' }}
                onClick={() => {
                  openHub();
                  handleCloseMobile();
                }}
              >
                <ArrowLeft size={16} />
                <span>Tất cả Stacks (Hub)</span>
              </button>
              <button
                type="button"
                className="nav-btn"
                style={{ marginBottom: 10, borderColor: 'var(--blue-border)', background: 'var(--blue-soft)', color: 'var(--blue)' }}
                onClick={() => {
                  openArch(
                    activeStack.id === 'comstack'
                      ? 'comstack'
                      : activeStack.id === 'diagstack'
                        ? 'diagstack-uds'
                        : 'e2estack'
                  );
                  handleCloseMobile();
                }}
              >
                <Layers size={16} />
                <span>Kiến trúc AUTOSAR</span>
                <span className="nav-sub">Layers</span>
              </button>

              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: 'var(--surface-alt)',
                  border: '1px solid var(--border)',
                  marginBottom: 12,
                }}
              >
                <span className={`badge ${activeStack.accent}`} style={{ marginBottom: 4 }}>
                  {activeStack.code} Workspace
                </span>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', lineHeight: 1.3 }}>
                  {activeStack.name}
                </div>
              </div>

              {activeStack.navItems.some((item) => item.group) ? (
                Array.from(new Set(activeStack.navItems.map((i) => i.group ?? `Nội dung ${activeStack.code}`))).map(
                  (grp) => (
                    <div key={grp} style={{ marginBottom: 10 }}>
                      <div className="nav-section-title">{grp}</div>
                      {activeStack.navItems
                        .filter((item) => (item.group ?? `Nội dung ${activeStack.code}`) === grp)
                        .map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className={`nav-btn ${currentTab === item.id ? 'active' : ''}`}
                            onClick={() => {
                              setStackTab(item.id);
                              handleCloseMobile();
                            }}
                          >
                            {getNavIcon(activeStack.id, item.id)}
                            <span>{item.label}</span>
                            {item.sub ? <span className="nav-sub">{item.sub}</span> : null}
                          </button>
                        ))}
                    </div>
                  )
                )
              ) : (
                <>
                  <div className="nav-section-title">Nội dung {activeStack.code}</div>
                  {activeStack.navItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`nav-btn ${currentTab === item.id ? 'active' : ''}`}
                      onClick={() => {
                        setStackTab(item.id);
                        handleCloseMobile();
                      }}
                    >
                      {getNavIcon(activeStack.id, item.id)}
                      <span>{item.label}</span>
                      {item.sub ? <span className="nav-sub">{item.sub}</span> : null}
                    </button>
                  ))}
                </>
              )}
            </div>
          ) : (
            <div>
              <div className="nav-section-title">Platform</div>
              <button
                type="button"
                className={`nav-btn ${state.route === 'hub' ? 'active' : ''}`}
                onClick={() => {
                  openHub();
                  handleCloseMobile();
                }}
              >
                <Home size={17} />
                <span>All Stacks Hub</span>
              </button>
              <button
                type="button"
                className={`nav-btn ${state.route === 'arch' ? 'active' : ''}`}
                onClick={() => {
                  openArch('all');
                  handleCloseMobile();
                }}
              >
                <Layers size={17} />
                <span>Kiến trúc AUTOSAR</span>
                <span className="nav-sub">Layers</span>
              </button>
              <button
                type="button"
                className={`nav-btn ${state.route === 'specs' ? 'active' : ''}`}
                onClick={() => {
                  jumpToSpec('com', 1);
                  handleCloseMobile();
                }}
              >
                <BookOpen size={17} />
                <span>Tra cứu Spec gốc</span>
                <span className="nav-sub">1,670p</span>
              </button>

              <div className="nav-section-title" style={{ marginTop: 18 }}>
                Stacks hiện có
              </div>
              {STACK_REGISTRY.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="nav-btn"
                  onClick={() => {
                    openStack(s.id);
                    handleCloseMobile();
                  }}
                >
                  <span className={`badge ${s.accent}`}>{s.code}</span>
                  <span>
                    {s.id === 'comstack' ? 'ComStack' : s.id === 'diagstack' ? 'DiagStack' : 'E2E Stack'}
                  </span>
                  <span className="nav-sub">Mở →</span>
                </button>
              ))}
            </div>
          )}

          <div className="progress-card">
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Tiến độ nghiên cứu</div>
            <div style={{ color: 'var(--ink-muted)' }}>
              Trang spec đã đánh dấu: <strong>{studiedCount}</strong>
            </div>
            <div style={{ color: 'var(--ink-muted)' }}>
              Bài debug đã giải: <strong>{quizSolvedCount} / {COMSTACK_QUIZ.length + E2E_QUIZ.length}</strong>
            </div>
            <div className="progress-bar-track">
              <div
                className="progress-bar-fill"
                style={{
                  width: `${Math.min(100, Math.round((quizSolvedCount / (COMSTACK_QUIZ.length + E2E_QUIZ.length)) * 100))}%`,
                }}
              />
            </div>
            <div style={{ fontSize: '0.73rem', color: 'var(--ink-subtle)' }}>
              Kiến trúc Multi-Stack tách biệt theo Registry.
            </div>
          </div>
        </aside>

        <main className="main-content">{children}</main>
      </div>
    </div>
  );
};
