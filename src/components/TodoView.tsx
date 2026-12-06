import { useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import type { TodoItem } from "../types";

interface TodoViewProps {
  todos: TodoItem[];
  onAdd: (text: string) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

export function TodoView({ todos, onAdd, onToggle, onDelete }: TodoViewProps) {
  const [draft, setDraft] = useState("");
  const doneCount = todos.filter((t) => t.done).length;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onAdd(draft.trim());
    setDraft("");
  };

  return (
    <div className="px-3.5 py-2 h-[150px]">
      <div className="flex h-full flex-col justify-between rounded-[18px] border border-white/[0.08] bg-[#0c0c10] px-3.5 py-2.5">
        {/* Header + Quick add form */}
        <form onSubmit={submit} className="flex items-center gap-2">
          <div className="text-[11px] font-semibold text-white/80 shrink-0">
            Vazifalar{" "}
            <span className="text-white/45 font-normal">
              ({doneCount}/{todos.length})
            </span>
          </div>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Yangi vazifa qo‘shish..."
            className="flex-1 rounded-lg bg-white/[0.06] border border-white/[0.09] px-2.5 py-1 text-[11px] text-white placeholder-white/35 outline-none focus:border-white/25"
          />
          <button
            type="submit"
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-white text-black hover:opacity-90 transition cursor-pointer"
            title="Qo‘shish"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </form>

        {/* Task list */}
        <div className="mt-2 flex-1 space-y-1 overflow-y-auto thin-scroll pr-1">
          {todos.length === 0 ? (
            <div className="flex h-full items-center justify-center text-[11px] text-white/40">
              Bugungi vazifalar bo‘sh. Yuqoridan yangi vazifa qo‘shing.
            </div>
          ) : (
            todos.map((item) => (
              <div
                key={item.id}
                className="group flex items-center justify-between gap-2 rounded-lg bg-white/[0.04] px-2.5 py-1.5 hover:bg-white/[0.07] transition"
              >
                <button
                  type="button"
                  onClick={() => onToggle(item.id)}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition ${
                      item.done
                        ? "bg-emerald-500 border-emerald-400 text-black"
                        : "border-white/25 bg-transparent"
                    }`}
                  >
                    {item.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </span>
                  <span
                    className={`truncate text-[11.5px] ${
                      item.done ? "line-through text-white/35" : "text-white/90"
                    }`}
                  >
                    {item.text}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-rose-300 hover:bg-rose-500/20 transition cursor-pointer"
                  title="O‘chirish"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
