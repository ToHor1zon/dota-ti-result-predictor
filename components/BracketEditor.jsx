"use client";

import { useEffect, useMemo, useState } from "react";
import { resolveBracket, prunePicks } from "../lib/brackets";

function Slot({ team, isWinner, locked, onPick }) {
  const real = team && team.key;
  const label = team === undefined ? "?" : team === null ? "—" : team.name;
  return (
    <button
      type="button"
      className={"bslot" + (isWinner ? " win" : "") + (real ? "" : " empty")}
      disabled={!real || locked}
      onClick={real && !locked ? onPick : undefined}
      title={real ? `Выбрать ${team.name}` : ""}
    >
      {label}
    </button>
  );
}

function Match({ m, res, locked, points, onPick }) {
  const aWin = res.winner && res.a && res.winner.key === res.a.key;
  const bWin = res.winner && res.b && res.winner.key === res.b.key;
  return (
    <div className="bmatch">
      <Slot
        team={res.a}
        isWinner={aWin}
        locked={locked}
        onPick={() => res.a && onPick(m.id, res.a.key)}
      />
      <Slot
        team={res.b}
        isWinner={bWin}
        locked={locked}
        onPick={() => res.b && onPick(m.id, res.b.key)}
      />
      <span className="bbo">
        Bo{m.bestOf}
        {typeof points === "number" && (
          <span className={"bpts" + (points > 0 ? " hit" : "")}>
            {points > 0 ? `+${points}` : "0"}
          </span>
        )}
      </span>
    </div>
  );
}

function Column({ ids, byId, resolved, locked, matchPoints, onPick }) {
  return (
    <div className="bcol">
      <div className="bcol-h">{byId.get(ids[0]).label}</div>
      {ids.map((id) => (
        <Match
          key={id}
          m={byId.get(id)}
          res={resolved.get(id)}
          locked={locked}
          points={matchPoints ? matchPoints[id] : undefined}
          onPick={onPick}
        />
      ))}
    </div>
  );
}

// Переиспользуемая сетка плей-офф (double-elimination, 8 команд).
// Используется и для прогнозов пользователя (/predict/playoff), и для
// внесения админом фактических результатов (/admin) — отличаются только
// URL, тексты и заголовок баннера с "чемпионом". Если fetchUrl отдаёт
// locked=true (прогноз уже сохранён), сетка становится нередактируемой, и
// рядом с сыгранными матчами показываются набранные очки. Админский
// эндпоинт locked не возвращает, поэтому для админки сетка остаётся всегда
// редактируемой.
export default function BracketEditor({
  fetchUrl,
  saveUrl,
  title,
  subtitle,
  waitingMessage,
  championLabel,
  savedMessage,
}) {
  const [structure, setStructure] = useState(null);
  const [seeds, setSeeds] = useState(null);
  const [picks, setPicks] = useState({});
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [locked, setLocked] = useState(false);
  const [matchPoints, setMatchPoints] = useState({});
  const [totalPoints, setTotalPoints] = useState(0);

  useEffect(() => {
    async function load() {
      const res = await fetch(fetchUrl);
      if (res.ok) {
        const data = await res.json();
        setStructure(data.structure);
        setSeeds(data.seeds);
        setPicks(data.picks || {});
        setLocked(!!data.locked);
        setMatchPoints(data.matchPoints || {});
        setTotalPoints(data.totalPoints || 0);
      }
      setLoaded(true);
    }
    load();
  }, [fetchUrl]);

  const byId = useMemo(
    () => (structure ? new Map(structure.matches.map((m) => [m.id, m])) : null),
    [structure]
  );
  const resolved = useMemo(
    () => (structure && seeds ? resolveBracket(structure, seeds, picks) : null),
    [structure, seeds, picks]
  );

  function onPick(matchId, teamKey) {
    if (locked) return;
    setMessage(null);
    setPicks((prev) =>
      prunePicks(structure, seeds, { ...prev, [matchId]: teamKey })
    );
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    const body = {
      picks: Object.fromEntries(
        Object.entries(picks).map(([matchId, teamKey]) => [matchId, Number(teamKey)])
      ),
    };
    const res = await fetch(saveUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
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

  if (!loaded) {
    return (
      <div className="container wide">
        <p className="muted">Загрузка…</p>
      </div>
    );
  }

  if (!seeds) {
    return (
      <div className="container wide">
        <div className="card">
          <h1>{title}</h1>
          <p className="subtitle">{waitingMessage}</p>
        </div>
      </div>
    );
  }

  const gfRes = resolved.get(structure.columns.gf);
  const champion = gfRes && gfRes.winner;

  return (
    <div className="container wide">
      <div className="card">
        <h1>{title}</h1>
        <p className="subtitle">{subtitle}</p>

        <div className="qbanner">
          {champion ? (
            <>
              {championLabel}: <b className="gold-text">{champion.name}</b>
            </>
          ) : (
            <span className="muted">чемпион ещё не определён</span>
          )}
        </div>

        {locked && (
          <div className="qbanner">
            Прогноз сохранён и зафиксирован — изменить его нельзя. Набрано
            очков: <b className="gold-text">{totalPoints}</b>
          </div>
        )}

        <div className="bracket-scroll">
          <div className="bsection">
            <div className="bsection-h">Верхняя сетка</div>
            <div className="brow">
              {structure.columns.ub.map((ids, i) => (
                <Column
                  key={"ub" + i}
                  ids={ids}
                  byId={byId}
                  resolved={resolved}
                  locked={locked}
                  matchPoints={matchPoints}
                  onPick={onPick}
                />
              ))}
            </div>
          </div>

          <div className="bsection">
            <div className="bsection-h">Нижняя сетка</div>
            <div className="brow">
              {structure.columns.lb.map((ids, i) => (
                <Column
                  key={"lb" + i}
                  ids={ids}
                  byId={byId}
                  resolved={resolved}
                  locked={locked}
                  matchPoints={matchPoints}
                  onPick={onPick}
                />
              ))}
            </div>
          </div>

          <div className="bsection">
            <div className="bsection-h">Финал</div>
            <div className="brow">
              <Column
                ids={[structure.columns.gf]}
                byId={byId}
                resolved={resolved}
                locked={locked}
                matchPoints={matchPoints}
                onPick={onPick}
              />
            </div>
          </div>
        </div>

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
