"use client";

import { useEffect, useState } from "react";

// Зона по итоговому месту swiss-этапа — чисто визуальная подсказка,
// см. lib/scoring.js за тем, как эти зоны влияют на очки.
function zoneOf(i) {
  if (i < 3) return { cls: "top1", label: "4-0, прямой проход" };
  if (i < 8) return { cls: "top", label: "проход через решающий раунд" };
  return { cls: "elim", label: "вылет" };
}

// Переиспользуемый drag&drop/стрелочный список расстановки 16 команд.
// Используется и для прогнозов пользователя (/predict), и для внесения
// админом фактических результатов (/admin) — отличаются только URL и текст.
// Если loadUrl отдаёт locked=true (прогноз уже сохранён), список становится
// нередактируемым; если ещё и scored=true (результаты подтверждены) — рядом
// с каждой командой показываются набранные очки. Админский эндпоинт этих
// полей не возвращает, поэтому для админки редактирование остаётся всегда
// доступным.
export default function RankOrderEditor({
  loadUrl,
  saveUrl,
  title,
  subtitle,
  savedMessage,
  showZones = true,
}) {
  const [order, setOrder] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [dragIndex, setDragIndex] = useState(null);
  const [overIndex, setOverIndex] = useState(null);
  const [locked, setLocked] = useState(false);
  const [scored, setScored] = useState(false);
  const [totalPoints, setTotalPoints] = useState(0);

  useEffect(() => {
    async function load() {
      const [teamsRes, predRes] = await Promise.all([
        fetch("/api/teams"),
        fetch(loadUrl),
      ]);
      const { teams } = await teamsRes.json();
      const data = predRes.ok ? await predRes.json() : { placements: [] };
      const { placements } = data;

      setLocked(!!data.locked);
      setScored(!!data.scored);
      setTotalPoints(data.totalPoints || 0);

      if (placements && placements.length === 16) {
        setOrder(
          placements.map((p) => ({
            id: p.team_id,
            name: p.name,
            region: p.region,
            seed_type: p.seed_type,
            points: p.points,
          }))
        );
      } else {
        setOrder(teams);
      }
      setLoading(false);
    }
    load();
  }, [loadUrl]);

  function move(from, to) {
    if (locked) return;
    if (to < 0 || to >= order.length) return;
    setOrder((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  function onDragStart(i) {
    if (locked) return;
    setDragIndex(i);
  }
  function onDragOver(e, i) {
    if (locked) return;
    e.preventDefault();
    setOverIndex(i);
  }
  function onDrop(i) {
    if (locked) return;
    if (dragIndex !== null && dragIndex !== i) {
      move(dragIndex, i);
    }
    setDragIndex(null);
    setOverIndex(null);
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    const res = await fetch(saveUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order: order.map((t) => t.id) }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setMessage({ type: "error", text: data.error || "Ошибка сохранения" });
      if (res.status === 409) setLocked(true);
      return;
    }
    setLocked(true);
    setMessage({ type: "ok", text: savedMessage || "Сохранено ✓" });
  }

  if (loading) {
    return (
      <div className="container">
        <p className="muted">Загрузка команд…</p>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="card">
        <h1>{title}</h1>
        <p className="subtitle">{subtitle}</p>

        {locked && (
          <div className="qbanner">
            Прогноз сохранён и зафиксирован — изменить его нельзя.
            {scored && (
              <>
                {" "}
                Набрано очков: <b className="gold-text">{totalPoints}</b>
              </>
            )}
          </div>
        )}

        <ol className="rank-list">
          {order.map((team, i) => {
            const zone = showZones ? zoneOf(i) : null;
            return (
              <li
                key={team.id}
                className={
                  "rank-item" +
                  (locked ? " locked" : "") +
                  (dragIndex === i ? " dragging" : "") +
                  (overIndex === i ? " over" : "")
                }
                draggable={!locked}
                onDragStart={() => onDragStart(i)}
                onDragOver={(e) => onDragOver(e, i)}
                onDrop={() => onDrop(i)}
                onDragEnd={() => {
                  setDragIndex(null);
                  setOverIndex(null);
                }}
              >
                <span className={"place" + (zone ? " " + zone.cls : "")}>
                  {i + 1}
                </span>
                <span className="rank-main">
                  <span className="team-name">{team.name}</span>
                  {zone && <span className="zone-badge">{zone.label}</span>}
                  {scored && typeof team.points === "number" && (
                    <span className="points-badge">+{team.points} очк.</span>
                  )}
                </span>
                {team.seed_type === "invite" && (
                  <span className="tag-invite">invite</span>
                )}
                <span className="team-region">{team.region}</span>
                {!locked && (
                  <span className="arrows">
                    <button
                      className="btn-small"
                      onClick={() => move(i, i - 1)}
                      disabled={i === 0}
                      aria-label="Вверх"
                    >
                      ▲
                    </button>
                    <button
                      className="btn-small"
                      onClick={() => move(i, i + 1)}
                      disabled={i === order.length - 1}
                      aria-label="Вниз"
                    >
                      ▼
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ol>

        {!locked && (
          <div className="actions">
            <button onClick={save} disabled={saving}>
              {saving ? "Сохраняем…" : "Сохранить"}
            </button>
            {message && (
              <span className={message.type === "ok" ? "ok" : "error"}>
                {message.text}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
