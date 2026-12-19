import { useState } from "react";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import Footer from "../components/Footer";

export default function DashboardLayout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="h-screen bg-slate-100 flex overflow-hidden">
      {/* Sidebar stays in place. It scrolls by itself when it is long. */}
      <div className="hidden lg:block h-screen shrink-0">
        <Sidebar />
      </div>

      {/* Mobile sidebar drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setMenuOpen(false)}
          />
          <div className="relative h-full">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      )}

      {/* Only this area scrolls with the page. */}
      <main className="flex-1 min-w-0 h-screen overflow-y-auto">
        <Topbar onMenuClick={() => setMenuOpen(true)} />
        <div className="px-4 py-4 sm:px-5 sm:py-5">
          {children}
        </div>
        <Footer />
      </main>
    </div>
  );
}
