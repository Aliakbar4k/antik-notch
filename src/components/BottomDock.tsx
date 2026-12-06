import {
  CheckSquare,
  FolderArchive,
  LayoutGrid,
  MoonStar,
  Music,
  Orbit,
  Settings,
  Timer,
  Wrench,
} from "lucide-react";
import type { AgentStatus, IslandTab } from "../types";

interface BottomDockProps {
  activeTab: IslandTab;
  agentStatus: AgentStatus;
  shelfCount: number;
  onSelectTab: (tab: IslandTab) => void;
}

const DOCK_ITEMS: {
  id: IslandTab;
  label: string;
  icon: typeof LayoutGrid;
}[] = [
  { id: "home", label: "Bosh", icon: LayoutGrid },
  { id: "antigravity", label: "Agent", icon: Orbit },
  { id: "prayer", label: "Namoz", icon: MoonStar },
  { id: "music", label: "Musiqa", icon: Music },
  { id: "focus", label: "Fokus", icon: Timer },
  { id: "shelf", label: "Javon", icon: FolderArchive },
  { id: "todo", label: "Vazifa", icon: CheckSquare },
  { id: "tools", label: "Vosita", icon: Wrench },
  { id: "settings", label: "Sozlama", icon: Settings },
];

export function BottomDock({
  activeTab,
  agentStatus,
  shelfCount,
  onSelectTab,
}: BottomDockProps) {
  return (
    <div className="flex items-center justify-between border-t border-white/[0.06] bg-black/35 px-3 py-1.5">
      <div className="flex w-full items-center justify-between gap-1">
        {DOCK_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;

          let accentBar = "bg-cyan-300";
          let activeText = "text-cyan-200 bg-cyan-500/12 border-cyan-400/25";

          if (id === "antigravity") {
            if (agentStatus === "done_viewed") {
              accentBar = "bg-emerald-400";
              activeText = "text-emerald-200 bg-emerald-500/15 border-emerald-400/30";
            } else if (agentStatus === "done_unread") {
              accentBar = "bg-teal-300";
              activeText = "text-teal-200 bg-teal-500/15 border-teal-400/30";
            } else {
              accentBar = "bg-violet-400";
              activeText = "text-violet-200 bg-violet-500/15 border-violet-400/30";
            }
          } else if (id === "prayer") {
            accentBar = "bg-teal-400";
            activeText = "text-teal-200 bg-teal-500/15 border-teal-400/30";
          } else if (id === "music") {
            accentBar = "bg-rose-400";
            activeText = "text-rose-200 bg-rose-500/15 border-rose-400/30";
          } else if (id === "focus") {
            accentBar = "bg-amber-400";
            activeText = "text-amber-200 bg-amber-500/15 border-amber-400/30";
          }

          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              title={label}
              className={`relative flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1 text-[10.5px] font-medium transition-all duration-200 cursor-pointer ${
                isActive
                  ? activeText
                  : "border-transparent text-white/45 hover:bg-white/[0.06] hover:text-white/85"
              }`}
            >
              {isActive && (
                <span
                  className={`absolute -top-[7px] left-1/2 h-[2px] w-5 -translate-x-1/2 rounded-full ${accentBar}`}
                />
              )}
              <Icon className="h-3.5 w-3.5 shrink-0" />
              {isActive && <span className="leading-none">{label}</span>}

              {id === "antigravity" && !isActive && agentStatus === "done_unread" && (
                <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-teal-300 shadow-[0_0_6px_rgba(45,212,191,0.95)]" />
              )}
              {id === "antigravity" && !isActive && agentStatus === "working" && (
                <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
              )}
              {id === "shelf" && !isActive && shelfCount > 0 && (
                <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-300" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
