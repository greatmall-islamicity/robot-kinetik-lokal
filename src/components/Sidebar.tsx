import { useState } from "react";
import {
  Activity,
  Bot,
  Compass,
  LayoutDashboard,
  Leaf,
  LineChart,
  Moon,
  Route,
  ShieldAlert,
  Sun,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { MEDIA_ASSETS } from "../lib/fleetData";
import type { NavView } from "../types/fleet";

interface SidebarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  alertCount: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  audioEnabled: boolean;
  onOpenAudioSettings: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "overview", label: "Ringkasan Armada", icon: LayoutDashboard },
  { id: "fleet", label: "Manajemen Unit", icon: Bot },
  { id: "analytics", label: "Analitik Prediktif", icon: LineChart },
  { id: "predictions", label: "Prediksi Gangguan", icon: ShieldAlert },
  { id: "operations", label: "Penugasan & Hub", icon: Route },
  { id: "blueprints", label: "Konsep Robot Lokal", icon: Compass },
  { id: "sdgs", label: "Dampak SDGs", icon: Leaf },
];

export function Sidebar({
  activeView,
  onSelectView,
  alertCount,
  darkMode,
  onToggleDarkMode,
  audioEnabled,
  onOpenAudioSettings,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div>
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              onSelectView("overview");
              onCloseMobile();
            }}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
          >
            <Activity className="h-5 w-5 text-blue-700 dark:text-blue-400 shrink-0" strokeWidth={2.2} />
            <span className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
              Kinetika Cloud
            </span>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup navigasi"
            className="lg:hidden rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Menu utama" className="px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isActive
                    ? "bg-slate-100 text-slate-950 dark:bg-slate-800 dark:text-slate-50"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100"
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive
                        ? "text-blue-700 dark:text-blue-400"
                        : "text-slate-400 dark:text-slate-500"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === "predictions" && alertCount > 0 && (
                  <span className="font-mono text-xs font-semibold tabular-nums text-amber-700 dark:text-amber-400 ml-2">
                    {alertCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-2">
        <button
          type="button"
          onClick={() => {
            onOpenAudioSettings();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
        >
          <span className="whitespace-nowrap shrink-0">
            Peringatan Audio
          </span>
          {audioEnabled ? (
            <Volume2 className="h-4 w-4 text-blue-700 dark:text-blue-400 shrink-0" />
          ) : (
            <VolumeX className="h-4 w-4 text-slate-400 shrink-0" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleDarkMode}
          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
        >
          <span className="whitespace-nowrap shrink-0">
            {darkMode ? "Mode Terang" : "Mode Gelap"}
          </span>
          {darkMode ? (
            <Sun className="h-4 w-4 text-amber-400 shrink-0" />
          ) : (
            <Moon className="h-4 w-4 text-slate-500 shrink-0" />
          )}
        </button>

        <div className="flex items-center gap-3 pt-1">
          {avatarFailed ? (
            <div className="h-9 w-9 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
              NR
            </div>
          ) : (
            <img
              src={MEDIA_ASSETS.operatorAvatar}
              alt="Nadia Rahman"
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-9 w-9 rounded-full object-cover object-top border border-slate-200 dark:border-slate-700 shrink-0"
            />
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
              Nadia Rahman
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Operasi Logistik Nasional
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
