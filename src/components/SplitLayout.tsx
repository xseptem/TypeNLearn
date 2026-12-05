import { useState, type ReactNode } from 'react';

const load = (key: string) => {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};

/** Collapsible list on the left, main content on the right. Collapsed state is remembered per page. */
export function SplitLayout({
  id,
  title,
  actions,
  sidebar,
  children,
  collapsible = true,
}: {
  id: string;
  title: string;
  actions?: ReactNode;
  sidebar: ReactNode;
  children: ReactNode;
  collapsible?: boolean;
}) {
  const key = `sidebar.${id}.collapsed`;
  const [stored, setCollapsed] = useState(() => load(key));
  const collapsed = collapsible && stored;
  const toggle = () => {
    setCollapsed(!collapsed);
    try {
      localStorage.setItem(key, collapsed ? '0' : '1');
    } catch {
      /* storage unavailable: fine */
    }
  };

  return (
    <div className={`split${collapsed ? ' collapsed' : ''}`}>
      {!collapsed && (
        <aside className="sidebar">
          <div className="sidebar-head">
            <h2>{title}</h2>
            {actions}
            {collapsible && (
              <button className="btn ghost icon" onClick={toggle} title={`Hide ${title.toLowerCase()}`}>
                «
              </button>
            )}
          </div>
          {sidebar}
        </aside>
      )}
      <div className="split-main">
        {collapsed && (
          <button className="btn ghost expand" onClick={toggle}>
            » {title}
          </button>
        )}
        {children}
      </div>
    </div>
  );
}
