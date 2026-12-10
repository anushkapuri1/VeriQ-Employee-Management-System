import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/navigation/Sidebar';
import Topbar from '../components/navigation/Topbar';

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-brand-bg dark:bg-brandDark-bg text-brand-text dark:text-brandDark-text selection:bg-brand-cyan selection:text-[#0F3D48] transition-colors">
      {/* Deep Petrol Teal Sidebar (Image 1) */}
      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      {/* Main Dashboard Canvas (Soft Mint Light / Midnight Slate Dark) */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar setMobileOpen={setMobileOpen} />

        <main className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-6">
          <div className="max-w-7xl 2xl:max-w-[1550px] mx-auto space-y-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
