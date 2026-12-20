import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Circle, CheckCircle2, Plus, Sprout, Trash2 } from "lucide-react";
import { formatDate, monthTitle, taskLabels, todayIso, type TaskKind } from "@/lib/garden";
import { getGardenDateParts } from "@shared/garden-date";

type Task = { id: number; title: string; kind: TaskKind; dueDate: string; note: string | null; completed: boolean };

export default function CalendarBoard({ tasks, onAdd, onToggle, onDelete, loading }: {
  tasks: Task[]; onAdd: (date: string) => void; onToggle: (task: Task) => void; onDelete: (id: number) => void; loading: boolean;
}) {
  const today = todayIso();
  const [month, setMonth] = useState(() => {
    const { year, month: monthNumber } = getGardenDateParts();
    return new Date(year, monthNumber - 1, 1);
  });
  const [selected, setSelected] = useState(today);
  const year = month.getFullYear();
  const monthNumber = month.getMonth();
  const cells = useMemo(() => {
    const start = (new Date(year, monthNumber, 1).getDay() + 6) % 7;
    const count = new Date(year, monthNumber + 1, 0).getDate();
    const weeks = Math.ceil((start + count) / 7);
    return Array.from({ length: weeks * 7 }, (_, index) => {
      const day = index - start + 1;
      return day < 1 || day > count ? null : `${year}-${String(monthNumber + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    });
  }, [year, monthNumber]);
  const selectedTasks = tasks.filter(task => task.dueDate === selected);
  const taskByDate = new Map<string, Task[]>();
  tasks.forEach(task => taskByDate.set(task.dueDate, [...(taskByDate.get(task.dueDate) ?? []), task]));
  const changeMonth = (delta: number) => setMonth(value => new Date(value.getFullYear(), value.getMonth() + delta, 1));

  return <div className="calendar-layout">
    <section className="panel calendar-panel">
      <div className="calendar-toolbar"><div><span className="eyebrow">BAHÇE TAKVİMİ</span><h2>{monthTitle(year, monthNumber)}</h2></div><div className="month-arrows"><button className="icon-button" aria-label="Önceki ay" onClick={() => changeMonth(-1)}><ChevronLeft size={18} /></button><button className="icon-button" aria-label="Sonraki ay" onClick={() => changeMonth(1)}><ChevronRight size={18} /></button></div></div>
      <div className="calendar-grid calendar-weekdays">{"Pzt Sal Çar Per Cum Cmt Paz".split(" ").map(day => <span key={day}>{day}</span>)}</div>
      <div className="calendar-grid calendar-days">{cells.map((day, index) => {
        const dayTasks = day ? taskByDate.get(day) ?? [] : [];
        return <button key={day ?? `blank-${index}`} className={`calendar-day ${day === selected ? "is-selected" : ""} ${day === today ? "is-today" : ""} ${!day ? "is-empty" : ""}`} disabled={!day} onClick={() => day && setSelected(day)} aria-label={day ? `${formatDate(day, { day: "numeric", month: "long" })}, ${dayTasks.length} görev` : undefined}>
          {day && <><span className="day-number">{Number(day.slice(-2))}</span><span className="day-dots">{dayTasks.slice(0, 3).map(task => <i key={task.id} className={`task-dot dot-${task.kind}`} />)}</span>{dayTasks.length > 3 && <span className="more-dots">+{dayTasks.length - 3}</span>}</>}
        </button>;
      })}</div>
      <div className="calendar-legend"><span><i className="task-dot dot-sulama" /> Sulama</span><span><i className="task-dot dot-ilaclama" /> İlaçlama</span><span><i className="task-dot dot-gubreleme" /> Toprak & bakım</span></div>
    </section>
    <aside className="panel selected-day-panel">
      <div className="selected-date-head"><div><span className="eyebrow">SEÇİLİ GÜN</span><h3>{formatDate(selected, { weekday: "long", day: "numeric", month: "long" })}</h3></div><button className="button button-primary button-small" onClick={() => onAdd(selected)}><Plus size={16} /> İş ekle</button></div>
      {loading ? <div className="empty-note">Takvim yükleniyor…</div> : selectedTasks.length === 0 ? <div className="calendar-empty"><div className="empty-icon"><Sprout size={24} /></div><strong>Bu güne planlı iş yok</strong><p>Bahçen biraz dinlensin ya da yeni bir bakım işi ekle.</p></div> : <div className="task-list">{selectedTasks.map(task => <article className={`task-card ${task.completed ? "is-complete" : ""}`} key={task.id}>
        <button className="task-check" aria-label={task.completed ? "Tamamlanmadı olarak işaretle" : "Tamamlandı olarak işaretle"} onClick={() => onToggle(task)}>{task.completed ? <CheckCircle2 size={19} /> : <Circle size={19} />}</button>
        <div className="task-card-content"><span className={`task-kind kind-${task.kind}`}>{taskLabels[task.kind]}</span><strong>{task.title}</strong>{task.note && <p>{task.note}</p>}</div>
        <button className="icon-button danger-icon" aria-label="İşi sil" onClick={() => onDelete(task.id)}><Trash2 size={16} /></button>
      </article>)}</div>}
      <div className="calendar-hint"><span className="hint-leaf"><Sprout size={15} /></span><p>İlaçlama planlarken ürün etiketini ve hasat aralığını kontrol etmeyi unutma.</p></div>
    </aside>
  </div>;
}
