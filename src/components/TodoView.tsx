import { useState } from "react";
import { Check, Hash, Plus, Trash2, Type } from "lucide-react";
import type { TodoColor, TodoFont, TodoItem } from "../types";

interface TodoViewProps {
  todos: TodoItem[];
  onAdd: (text: string, color: TodoColor, font: TodoFont) => void;
  onToggle: (id: string) => void;
  onUpdateStyle: (id: string, patch: { color?: TodoColor; font?: TodoFont }) => void;
  onDelete: (id: string) => void;
}

const COLOR_ORDER: TodoColor[] = ["default", "cyan", "emerald", "amber", "violet", "rose"];
const FONT_ORDER: TodoFont[] = ["normal", "bold", "italic", "mono"];

const COLOR_STYLES: Record<
  TodoColor,
  { label: string; dot: string; row: string; bar: string; text: string; num: string }
> = {
  default: {
    label: "Oq",
    dot: "bg-slate-200",
    row: "bg-white/[0.04] hover:bg-white/[0.07] border-white/[0.06]",
    bar: "bg-slate-300/60",
    text: "text-white/90",
    num: "text-white/45 bg-white/[0.07]",
  },
  cyan: {
    label: "Moviy",
    dot: "bg-cyan-400",
    row: "bg-cyan-500/[0.09] hover:bg-cyan-500/[0.14] border-cyan-400/20",
    bar: "bg-cyan-400",
    text: "text-cyan-100",
    num: "text-cyan-200 bg-cyan-500/20",
  },
  emerald: {
    label: "Yashil",
    dot: "bg-emerald-400",
    row: "bg-emerald-500/[0.09] hover:bg-emerald-500/[0.14] border-emerald-400/20",
    bar: "bg-emerald-400",
    text: "text-emerald-100",
    num: "text-emerald-200 bg-emerald-500/20",
  },
  amber: {
    label: "Sariq",
    dot: "bg-amber-400",
    row: "bg-amber-500/[0.09] hover:bg-amber-500/[0.14] border-amber-400/20",
    bar: "bg-amber-400",
    text: "text-amber-100",
    num: "text-amber-200 bg-amber-500/20",
  },
  violet: {
    label: "Binafsha",
    dot: "bg-violet-400",
    row: "bg-violet-500/[0.1] hover:bg-violet-500/[0.15] border-violet-400/20",
    bar: "bg-violet-400",
    text: "text-violet-100",
    num: "text-violet-200 bg-violet-500/20",
  },
  rose: {
    label: "Qizil",
    dot: "bg-rose-400",
    row: "bg-rose-500/[0.1] hover:bg-rose-500/[0.15] border-rose-400/20",
    bar: "bg-rose-400",
    text: "text-rose-100",
    num: "text-rose-200 bg-rose-500/20",
  },
};

const FONT_STYLES: Record<TodoFont, { badge: string; title: string; className: string }> = {
  normal: { badge: "Aa", title: "Oddiy shrift", className: "font-normal" },
  bold: { badge: "B", title: "Qalin (Bold)", className: "font-bold tracking-tight" },
  italic: { badge: "I", title: "Qiya (Italic)", className: "italic" },
  mono: { badge: "</>", title: "Kod (Monospace)", className: "font-mono text-[10.5px]" },
};

const NUMBERED_KEY = "antik_todo_numbered_v1";

function loadNumbered(): boolean {
  try {
    const raw = localStorage.getItem(NUMBERED_KEY);
    if (raw !== null) return raw === "true";
  } catch {
    // Ignore
  }
  return true;
}

export function TodoView({
  todos,
  onAdd,
  onToggle,
  onUpdateStyle,
  onDelete,
}: TodoViewProps) {
  const [draft, setDraft] = useState("");
  const [draftColor, setDraftColor] = useState<TodoColor>("cyan");
  const [draftFont, setDraftFont] = useState<TodoFont>("normal");
  const [showNumbers, setShowNumbers] = useState<boolean>(loadNumbered);

  const doneCount = todos.filter((t) => t.done).length;

  const toggleNumbers = () => {
    setShowNumbers((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(NUMBERED_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const cycleDraftFont = () => {
    const next = FONT_ORDER[(FONT_ORDER.indexOf(draftFont) + 1) % FONT_ORDER.length];
    setDraftFont(next);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onAdd(draft.trim(), draftColor, draftFont);
    setDraft("");
  };

  return (
    <div className="px-3.5 py-2 h-[150px]">
      <div className="flex h-full flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0b0e16] px-3 py-2">
        {/* Top bar: Quick add + Color swatches + Font selector + Numbering toggle */}
        <form onSubmit={submit} className="flex items-center gap-1.5">
          <div className="text-[10.5px] font-semibold text-white/80 shrink-0">
            Vazifa{" "}
            <span className="text-white/40 font-normal">
              {doneCount}/{todos.length}
            </span>
          </div>

          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Yangi vazifa..."
            className={`min-w-0 flex-1 rounded-lg bg-white/[0.06] border border-white/[0.09] px-2 py-1 text-[11px] text-white placeholder-white/35 outline-none focus:border-cyan-400/50 ${FONT_STYLES[draftFont].className}`}
          />

          {/* Compact color dots for new task */}
          <div className="flex items-center gap-1 rounded-lg bg-white/[0.04] border border-white/[0.07] px-1.5 py-1">
            {COLOR_ORDER.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setDraftColor(c)}
                title={`Rang: ${COLOR_STYLES[c].label}`}
                className={`h-2.5 w-2.5 rounded-full transition cursor-pointer ${COLOR_STYLES[c].dot} ${
                  draftColor === c ? "ring-2 ring-white scale-110" : "opacity-45 hover:opacity-90"
                }`}
              />
            ))}
          </div>

          {/* Font style cycle button for new task */}
          <button
            type="button"
            onClick={cycleDraftFont}
            title={`Shrift: ${FONT_STYLES[draftFont].title} (almashtirish uchun bosing)`}
            className="flex h-6 min-w-[26px] items-center justify-center rounded-lg bg-white/[0.08] border border-white/10 px-1.5 text-[10px] font-semibold text-cyan-200 hover:bg-white/[0.15] transition cursor-pointer"
          >
            {FONT_STYLES[draftFont].badge}
          </button>

          {/* Toggle 01/02 numbering */}
          <button
            type="button"
            onClick={toggleNumbers}
            title={showNumbers ? "Raqamlashni yashirish" : "Raqamlashni ko‘rsatish"}
            className={`flex h-6 w-6 items-center justify-center rounded-lg border transition cursor-pointer ${
              showNumbers
                ? "bg-cyan-500/20 border-cyan-400/35 text-cyan-200"
                : "bg-white/[0.05] border-white/10 text-white/40 hover:text-white"
            }`}
          >
            <Hash className="h-3 w-3" />
          </button>

          <button
            type="submit"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-cyan-300 text-black hover:bg-cyan-200 transition cursor-pointer"
            title="Qo‘shish"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </form>

        {/* Styled & Numbered Task list */}
        <div className="mt-1.5 flex-1 space-y-1 overflow-y-auto thin-scroll pr-1">
          {todos.length === 0 ? (
            <div className="flex h-full items-center justify-center text-[11px] text-white/40">
              Vazifalar bo‘sh. Rang va shrift tanlab yangi vazifa qo‘shing.
            </div>
          ) : (
            todos.map((item, idx) => {
              const color: TodoColor = item.color && COLOR_STYLES[item.color] ? item.color : "default";
              const font: TodoFont = item.font && FONT_STYLES[item.font] ? item.font : "normal";
              const cStyle = COLOR_STYLES[color];
              const fStyle = FONT_STYLES[font];

              const nextColor = COLOR_ORDER[(COLOR_ORDER.indexOf(color) + 1) % COLOR_ORDER.length];
              const nextFont = FONT_ORDER[(FONT_ORDER.indexOf(font) + 1) % FONT_ORDER.length];

              return (
                <div
                  key={item.id}
                  className={`group relative flex items-center justify-between gap-2 rounded-lg border pl-2 pr-1.5 py-1 transition ${cStyle.row}`}
                >
                  {/* Colored left separator bar */}
                  <span
                    className={`absolute left-0 top-1 bottom-1 w-[2.5px] rounded-r-full ${cStyle.bar}`}
                  />

                  <button
                    type="button"
                    onClick={() => onToggle(item.id)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    {showNumbers && (
                      <span
                        className={`rounded px-1 py-0.5 font-mono text-[9px] font-bold tabular-nums shrink-0 ${cStyle.num}`}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                    )}

                    <span
                      className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition ${
                        item.done
                          ? "bg-emerald-400 border-emerald-300 text-black"
                          : "border-white/30 bg-transparent"
                      }`}
                    >
                      {item.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                    </span>

                    <span
                      className={`truncate text-[11.5px] ${fStyle.className} ${
                        item.done ? "line-through text-white/35" : cStyle.text
                      }`}
                    >
                      {item.text}
                    </span>
                  </button>

                  {/* Per-task quick color + font + delete controls */}
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      type="button"
                      onClick={() => onUpdateStyle(item.id, { color: nextColor })}
                      title={`Rangni o‘zgartirish (hozir: ${cStyle.label})`}
                      className="flex h-5 w-5 items-center justify-center rounded hover:bg-white/10 cursor-pointer"
                    >
                      <span className={`h-2.5 w-2.5 rounded-full ${cStyle.dot}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => onUpdateStyle(item.id, { font: nextFont })}
                      title={`Shriftni o‘zgartirish (hozir: ${fStyle.title})`}
                      className="flex h-5 items-center justify-center rounded px-1 text-[9.5px] font-semibold text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      {font === "normal" ? <Type className="h-3 w-3" /> : fStyle.badge}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      className="rounded p-0.5 text-rose-300 hover:bg-rose-500/20 transition cursor-pointer"
                      title="O‘chirish"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
