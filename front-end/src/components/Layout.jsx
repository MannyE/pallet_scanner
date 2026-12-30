import React from 'react';
import { SITE } from '../lib/warehouse.js';

const NAV = [
  { key: 'console', label: 'Scan console', icon: '▣' },
  { key: 'history', label: 'Event history', icon: '≡' },
  { key: 'settings', label: 'Settings', icon: '⚙' }
];
export const TITLES = Object.fromEntries(NAV.map(x => [x.key, x.label]));
export function ModeBadge({ mode }) {
  return <span className={'mode-badge ' + (mode === 'sync' ? 'sync' : 'local')}><span className="status-dot" />{mode === 'sync' ? 'Sync enabled' : 'Local recording'}</span>;
}
export function Layout({ view, settings, children }) {
  return <div className="shell">
    <aside className="sidebar">
      <a href="#console" className="brand" aria-label="Dockline home"><span className="logo-mark"><i/><i/><i/></span><span>dockline<small>WAREHOUSE MANAGEMENT</small></span></a>
      <div className="facility"><div className="facility-symbol">▤</div><div><strong>{SITE.name}</strong><span>{SITE.id} · {SITE.city}</span></div></div>
      <nav className="navigation" aria-label="Main navigation">
        {NAV.map(item => <a key={item.key} href={'#' + item.key} className={view === item.key ? 'nav-item active' : 'nav-item'} aria-current={view === item.key ? 'page' : undefined}><span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}</a>)}
      </nav>
      <div className="sidebar-footer"><div className="operator-avatar">WO</div><div><strong>Warehouse operator</strong><span>{SITE.name}</span></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumbs">Operations <span>/</span> <strong>{TITLES[view]}</strong></div><div className="topbar-right"><span className="today-date">{new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'}).format(new Date())}</span><ModeBadge mode={settings.mode}/></div></header>
      <div className="content">{children}</div>
      <footer className="footer"><strong>Dockline</strong><span>·</span>Warehouse operations</footer>
    </main>
  </div>;
}
export function PageHeading({ title, description, children }) {
  return <div className="page-heading"><div><h1>{title}</h1><p>{description}</p></div>{children && <div className="heading-actions">{children}</div>}</div>;
}
export function PanelHeader({ title, description, children }) {
  return <div className="panel-header"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{children}</div>;
}
