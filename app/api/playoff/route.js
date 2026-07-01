import { NextResponse } from "next/server";
import { pool, query } from "../../../lib/db";
import { getCurrentUser } from "../../../lib/auth";
import { getPlayoffStructure, getActualTop8 } from "../../../lib/playoff";
import { computeMatchPoints } from "../../../lib/scoring";

// Структура сетки + реальный посев (если групповой этап завершён) +
// собственные прогнозы пользователя. locked=true, если прогноз уже
// сохранён (дальше редактировать нельзя). matchPoints — очки по матчам с
// уже известным фактическим результатом.
export async function GET() {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
  }

  const seeds = await getActualTop8();
  const structure = getPlayoffStructure();

  const [predResult, actualResult] = await Promise.all([
    query(
      "SELECT match_id, winner_team_id FROM playoff_predictions WHERE user_id = $1",
      [user.id]
    ),
    query("SELECT match_id, winner_team_id FROM playoff_actual_results"),
  ]);

  const picks = {};
  for (const row of predResult.rows) {
    picks[row.match_id] = String(row.winner_team_id);
  }
  const actualPicks = {};
  for (const row of actualResult.rows) {
    actualPicks[row.match_id] = String(row.winner_team_id);
  }

  const locked = predResult.rowCount > 0;

  let matchPoints = {};
  let totalPoints = 0;
  if (locked) {
    const pointsMap = computeMatchPoints(structure, picks, actualPicks);
    for (const [matchId, points] of pointsMap) {
      matchPoints[matchId] = points;
      totalPoints += points;
    }
  }

  return NextResponse.json({ structure, seeds, picks, locked, matchPoints, totalPoints });
}

// Полная замена выборов пользователя. body = { picks: { matchId: winnerTeamId } }.
// Разрешено только один раз — после сохранения прогноз заблокирован.
export async function POST(request) {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
  }

  const seeds = await getActualTop8();
  if (!seeds) {
    return NextResponse.json(
      { error: "Групповой этап ещё не завершён — сетка плей-офф недоступна" },
      { status: 409 }
    );
  }

  const { picks } = await request.json().catch(() => ({}));
  if (!picks || typeof picks !== "object") {
    return NextResponse.json({ error: "Нет данных" }, { status: 400 });
  }

  const seedTeamIds = new Set(seeds.map((s) => s.teamId));
  const entries = Object.entries(picks).filter(
    ([matchId, winnerTeamId]) =>
      typeof matchId === "string" &&
      Number.isInteger(winnerTeamId) &&
      seedTeamIds.has(winnerTeamId)
  );

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const existing = await client.query(
      "SELECT 1 FROM playoff_predictions WHERE user_id = $1 LIMIT 1",
      [user.id]
    );
    if (existing.rowCount > 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "Прогноз уже сохранён и не может быть изменён" },
        { status: 409 }
      );
    }

    for (const [matchId, winnerTeamId] of entries) {
      await client.query(
        "INSERT INTO playoff_predictions (user_id, match_id, winner_team_id) VALUES ($1, $2, $3)",
        [user.id, matchId, winnerTeamId]
      );
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    return NextResponse.json({ error: "Не удалось сохранить" }, { status: 500 });
  } finally {
    client.release();
  }

  return NextResponse.json({ ok: true, saved: entries.length });
}
