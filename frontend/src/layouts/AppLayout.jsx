import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/navigation/Sidebar';
import Topbar from '../components/navigation/Topbar';

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-ivory dark:bg-[#0E0D13] text-charcoal-900 dark:text-ivory selection:bg-lime selection:text-plum-900 transition-colors">
      {/* ── Compact Black / Deep Plum Sidebar ─────────────────── */}
      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      {/* ── Main Canvas (Warm Ivory #F8F5ED vs Dark Charcoal #0E0D13) ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar with Breadcrumbs, Global Search, Theme Switcher & Profile */}
        <Topbar setMobileOpen={setMobileOpen} />

        {/* Scrollable Main Content Area */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 no-scrollbar">
          <div className="max-w-7xl 2xl:max-w-[1550px] mx-auto space-y-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
