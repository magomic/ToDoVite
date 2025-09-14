/* v.0.5 – Listen via Burger + Task-Details-Popup */
import React, { useMemo, useState, useEffect } from "react";
import { useTasksLive } from "./useTasksLive";

// ---- API-Helper (nimmt .env/oder fallback) ----
// const API =
// (import.meta?.env && import.meta.env.VITE_API_BASE) ||
// "http://localhost:3001";
const API = (import.meta?.env && import.meta.env.VITE_API_BASE) || "/api";

async function patchTask(id, data) {
  const r = await fetch(`${API}/tasks/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(`Update failed (${r.status})`);
  return r.json();
}

async function postTask(data) {
  const r = await fetch(`${API}/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(`Create failed (${r.status})`);
  return r.json();
}

async function fetchLists() {
  const r = await fetch(`${API}/lists`);
  if (!r.ok) throw new Error(`Lists failed (${r.status})`);
  return r.json();
}

async function createList(name) {
  const r = await fetch(`${API}/lists`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!r.ok) throw new Error(`Create list failed (${r.status})`);
  return r.json();
}

function fmtDateInput(iso) {
  if (!iso) return "";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export default function App() {
  // ---- Lists ----
  const [lists, setLists] = useState([]);
  const [activeListId, setActiveListId] = useState(null);
  const [listsOpen, setListsOpen] = useState(false); // Burger-Drawer links

  // const { tasks, toggle, remove } = useTasksLive();
  const { tasks, add, toggle, remove } = useTasksLive(activeListId);

  useEffect(() => {
    (async () => {
      try {
        const data = await fetchLists();
        setLists(data);
        if (!activeListId) {
          setActiveListId(data?.[0]?.id ?? null);
        }
      } catch {
        // falls API noch nicht erweitert ist, Dummy
        if (!lists.length) {
          const dummy = [{ id: 1, name: "Default" }];
          setLists(dummy);
          setActiveListId(1);
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeListName =
    lists.find((l) => l.id === activeListId)?.name ?? "Liste";

  // ---- Tasks / UI ----
  const [newTitle, setNewTitle] = useState("");
  const [editingTitle, setEditingTitle] = useState(false);
  const [showCompleted, setShowCompleted] = useState(true);

  // Popup-State
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Nur Tasks der aktiven Liste anzeigen (fallback: alles, wenn keine list_id)
  const listTasks = useMemo(() => {
    if (!activeListId) return tasks;
    return tasks.filter((t) => (t.list_id ?? activeListId) === activeListId);
  }, [tasks, activeListId]);
  const openTasks = useMemo(
    () => listTasks.filter((t) => !t.completed),
    [listTasks]
  );
  const doneTasks = useMemo(
    () => listTasks.filter((t) => t.completed),
    [listTasks]
  );

  const handleAdd = async (e) => {
    e?.preventDefault?.();
    const v = newTitle.trim();
    if (!v || !activeListId) return;
    setNewTitle("");
    // try {
    //   await postTask({ title: v, list_id: activeListId });
    //   // kein setState nötig, SSE/Hook refetch übernimmt
    // } catch (e2) {
    //   // Fallback: wenn API (noch) kein list_id erwartet, könntest du hier dein ursprüngliches add(v) rufen
    //   console.error(e2);
    // }
    await add(v); // useTasksLive kümmert sich um list_id & Refresh
  };

  const openPopup = (t) => {
    setError("");
    setSelected({
      ...t,
      _dueInput: fmtDateInput(t.due_date || null), // für <input type="date">
      _assignedInput:
        t.assigned_to === null || t.assigned_to === undefined
          ? ""
          : String(t.assigned_to),
    });
  };

  const closePopup = () => {
    setSelected(null);
    setSaving(false);
    setError("");
  };

  const saveSelected = async () => {
    if (!selected) return;
    setSaving(true);
    setError("");
    try {
      const payload = {
        title: selected.title?.trim() || "",
        description: selected.description || null,
        assigned_to:
          selected._assignedInput === "" ? null : Number(selected._assignedInput),
        due_date:
          selected._dueInput === ""
            ? null
            : new Date(selected._dueInput).toISOString(),
        // Listenwechsel (optional): wenn vorhanden, mitschicken
        list_id:
          selected.list_id && selected.list_id !== activeListId
            ? Number(selected.list_id)
            : undefined,
      };
      await patchTask(selected.id, payload);
      closePopup();
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setSaving(false);
    }
  };

  const addListFlow = async () => {
    const name = prompt("Name der neuen Liste:");
    if (!name?.trim()) return;
    try {
      const created = await createList(name.trim());
      setLists((prev) =>
        [...prev, created].sort((a, b) => Number(a.id) - Number(b.id))
      );
      setActiveListId(created.id);
      setListsOpen(false);
    } catch (e) {
      alert("Konnte Liste nicht erstellen: " + (e.message || e));
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Topbar */}
      <header className="sticky top-0 z-20 h-12 bg-slate-950/80 backdrop-blur border-b border-white/10" />

      {/* Centered content */}
      <div className="mx-auto max-w-3xl px-6 py-6">
        {/* Title row */}
        <div className="flex items-center justify-between mb-4">
          {/* Burger */}
          <button
            className="text-2xl"
            title="Listen"
            onClick={() => setListsOpen(true)}
          >
            ☰
          </button>

          {/* Editierbarer Listenname (nur Anzeige; echte Umbenennung könnte via PATCH /lists/:id passieren) */}
          {editingTitle ? (
            <input
              className="bg-transparent border-b border-blue-400 outline-none text-3xl font-semibold text-center"
              value={activeListName}
              onChange={() => { }} // nur Anzeige, kein Rename in API hier
              onBlur={() => setEditingTitle(false)}
              onKeyDown={(e) => e.key === "Enter" && setEditingTitle(false)}
              autoFocus
            />
          ) : (
            <h1
              className="text-3xl font-semibold cursor-pointer hover:text-blue-400 transition-colors"
              onClick={() => setEditingTitle(true)}
              title="Titel bearbeiten (nur Anzeige)"
            >
              {activeListName}
            </h1>
          )}

          <div className="flex items-center gap-2">
            <IconBtn title="Assigned">👥</IconBtn>
            <IconBtn title="Board">🗂️</IconBtn>
            <IconBtn title="More">⋯</IconBtn>
          </div>
        </div>

        {/* Open tasks */}
        <div className="space-y-2">
          {openTasks.map((t) => (
            <TaskRow
              key={t.id}
              t={t}
              onOpen={() => openPopup(t)}
              onToggle={() => toggle(t.id)}
              onDelete={() => remove(t.id)}
            />
          ))}
        </div>

        {/* Completed toggle */}
        <div className="mt-3">
          <button
            onClick={() => setShowCompleted(!showCompleted)}
            className="inline-flex items-center gap-2 text-sm px-2 py-1 rounded-md bg-slate-900 border border-white/10"
          >
            <span
              className={`transition-transform ${showCompleted ? "" : "-rotate-90"}`}
            >
              ▾
            </span>
            <span>Completed</span>
            <span className="ml-1 text-slate-400">{doneTasks.length}</span>
          </button>
        </div>

        {/* Completed list */}
        {showCompleted && (
          <div className="mt-2 space-y-2">
            {doneTasks.map((t) => (
              <TaskRow
                key={t.id}
                t={t}
                onOpen={() => openPopup(t)}
                onToggle={() => toggle(t.id)}
                onDelete={() => remove(t.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Bottom input bar */}
      <div className="fixed left-0 right-0 bottom-0">
        <div className="mx-auto max-w-3xl px-6 py-4">
          <form
            onSubmit={handleAdd}
            className="rounded-xl bg-slate-900 border border-white/10 shadow-[0_8px_24px_rgba(0,0,0,0.35)] flex items-center gap-3 px-4 py-2"
          >
            <span className="text-blue-400 text-xl -mt-[2px]">◯</span>
            <input
              className="flex-1 bg-transparent outline-none placeholder:text-slate-400"
              placeholder={
                activeListId
                  ? `Add a task to "${activeListName}"`
                  : "Add a task…"
              }
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <button
              type="submit"
              disabled={!activeListId}
              className="px-3 py-1 rounded-md bg-blue-600 hover:bg-blue-500 disabled:opacity-50"
              title="Add"
            >
              Add
            </button>
          </form>
        </div>
      </div>
      <div className="h-24" />

      {/* ---- Popup (Right Drawer) ---- */}
      <DrawerRight open={!!selected} onClose={closePopup}>
        {selected && (
          <div className="p-5 space-y-4">
            <h2 className="text-xl font-semibold">Task bearbeiten</h2>

            {error && (
              <div className="text-sm text-red-400 bg-red-900/20 border border-red-500/30 rounded px-3 py-2">
                {error}
              </div>
            )}

            <Field label="Title">
              <input
                className="w-full rounded-md bg-slate-800 border border-white/10 px-3 py-2 outline-none"
                value={selected.title || ""}
                onChange={(e) =>
                  setSelected((s) => ({ ...s, title: e.target.value }))
                }
              />
            </Field>

            <Field label="Description">
              <textarea
                rows={4}
                className="w-full rounded-md bg-slate-800 border border-white/10 px-3 py-2 outline-none resize-y"
                value={selected.description || ""}
                onChange={(e) =>
                  setSelected((s) => ({ ...s, description: e.target.value }))
                }
              />
            </Field>

            <Field label="Due date">
              <input
                type="date"
                className="w-full rounded-md bg-slate-800 border border-white/10 px-3 py-2 text-white placeholder-gray-400 outline-none focus:ring-2 focus:ring-indigo-500"
                value={selected._dueInput || ""}
                onChange={(e) =>
                  setSelected((s) => ({ ...s, _dueInput: e.target.value }))
                }
              />
            </Field>

            <Field label="Assigned to (User ID)">
              <input
                type="number"
                min="1"
                className="w-full rounded-md bg-slate-800 border border-white/10 px-3 py-2 outline-none"
                value={selected._assignedInput}
                onChange={(e) =>
                  setSelected((s) => ({ ...s, _assignedInput: e.target.value }))
                }
              />
            </Field>

            {/* optional: Listenwechsel im Popup */}
            {lists.length > 0 && (
              <Field label="Liste">
                <select
                  className="w-full rounded-md bg-slate-800 border border-white/10 px-3 py-2 outline-none"
                  value={selected.list_id ?? activeListId ?? ""}
                  onChange={(e) =>
                    setSelected((s) => ({
                      ...s,
                      list_id:
                        e.target.value === "" ? null : Number(e.target.value),
                    }))
                  }
                >
                  {lists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}

            <div className="flex gap-2 pt-2">
              <button
                onClick={saveSelected}
                disabled={saving}
                className="px-3 py-2 rounded-md bg-blue-600 hover:bg-blue-500 disabled:opacity-50"
              >
                {saving ? "Speichern…" : "Speichern"}
              </button>
              <button
                onClick={closePopup}
                className="px-3 py-2 rounded-md bg-slate-800 border border-white/10"
              >
                Abbrechen
              </button>
            </div>
          </div>
        )}
      </DrawerRight>

      {/* ---- Listen-Drawer (Left) ---- */}
      <DrawerLeft open={listsOpen} onClose={() => setListsOpen(false)}>
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">Listen</h3>
            <button
              onClick={() => setListsOpen(false)}
              className="px-2 py-1 rounded-md bg-slate-800 border border-white/10"
              title="Schließen"
            >
              ✕
            </button>
          </div>

          <div className="space-y-1">
            {lists.map((l) => (
              <button
                key={l.id}
                onClick={() => {
                  setActiveListId(l.id);
                  setListsOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-md border ${l.id === activeListId
                    ? "bg-blue-600 border-blue-500"
                    : "bg-slate-900 border-white/10 hover:bg-white/5"
                  }`}
              >
                {l.name}
              </button>
            ))}
          </div>

          <button
            onClick={addListFlow}
            className="w-full mt-2 px-3 py-2 rounded-md bg-slate-900 border border-white/10 hover:bg-white/5"
          >
            + Neue Liste
          </button>
        </div>
      </DrawerLeft>
    </div>
  );
}

function TaskRow({ t, onOpen, onToggle, onDelete }) {
  const muted = t.title?.startsWith(">");
  return (
    <div className={`group rounded-lg ${t.completed ? 'bg-gray-800 hover:bg-gray-700' : 'bg-slate-900 hover:bg-slate-800'} border border-white/10 shadow-sm px-3 py-2 flex items-center gap-2 transition-colors`}>
      <button
        onClick={onToggle}
        className={`w-7 h-7 flex items-center justify-center rounded-full border border-white/20 mr-1 transition-colors
          group-hover:bg-blue-700/30`}
        title={t.completed ? "Als unerledigt markieren" : "Als erledigt markieren"}
      >
        {/* Show ✔ if completed, or on hover */}
        {(t.completed || undefined) ? "✔" : (
          <span className="opacity-0 hover:opacity-100 transition-opacity">✔</span>
        )}
      </button>

      {/* title -> öffnet Popup */}
      <button onClick={onOpen} className="flex-1 min-w-0 text-left">
        <div className={`truncate ${t.completed ? "line-through text-slate-400" : muted ? "text-slate-300" : "text-slate-100"}`}>
          {t.title}
        </div>
      </button>

      {/* delete */}
      <button
        onClick={onDelete}
        className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-red-400 px-2"
        title="Delete"
      >
        🗑️
      </button>
    </div>
  );
}

function IconBtn({ children, title }) {
  return (
    <button
      title={title}
      className="w-9 h-9 grid place-items-center rounded-md bg-slate-900 border border-white/10 hover:bg-white/5"
    >
      {children}
    </button>
  );
}

/* Right Drawer (Task-Details) */
function DrawerRight({ open, onClose, children }) {
  return (
    <>
      <div
        className={`fixed inset-0 bg-black/40 transition-opacity duration-200 ${open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
        onClick={onClose}
      />
      <aside
        className={`fixed top-0 right-0 h-full w-[420px] max-w-[90vw] bg-slate-950 border-l border-white/10 shadow-2xl transform transition-transform duration-300
        ${open ? "translate-x-0" : "translate-x-full"}`}
        aria-hidden={!open}
      >
        {children}
      </aside>
    </>
  );
}

/* Left Drawer (Listen) */
function DrawerLeft({ open, onClose, children }) {
  return (
    <>
      <div
        className={`fixed inset-0 bg-black/40 transition-opacity duration-200 ${open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
        onClick={onClose}
      />
      <aside
        className={`fixed top-0 left-0 h-full w-[320px] max-w-[90vw] bg-slate-950 border-r border-white/10 shadow-2xl transform transition-transform duration-300
        ${open ? "translate-x-0" : "-translate-x-full"}`}
        aria-hidden={!open}
      >
        {children}
      </aside>
    </>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <div className="text-sm mb-1 text-slate-300">{label}</div>
      {children}
    </label>
  );
}
