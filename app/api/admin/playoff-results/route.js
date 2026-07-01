import { NextResponse } from "next/server";
import { pool, query } from "../../../../lib/db";
import { getCurrentUser } from "../../../../lib/auth";
import { getPlayoffStructure, getActualTop8 } from "../../../../lib/playoff";

// Структура сетки + реальный посев + уже внесённые фактические результаты.
export async function GET() {
  const user = getCurrentUser();
  if (!user?.isAdmin) {
    return NextResponse.json({ error: "Доступ запрещён" }, { status: 403 });
  }

  const seeds = await getActualTop8();
  const structure = getPlayoffStructure();

  const result = await query(
    "SELECT match_id, winner_team_id FROM playoff_actual_results"
  );
  const picks = {};
  for (const row of result.rows) {
    picks[row.match_id] = String(row.winner_team_id);
  }

  return NextResponse.json({ structure, seeds, picks });
}

// body = { picks: { matchId: winnerTeamId } }.
export async function POST(request) {
  const user = getCurrentUser();
  if (!user?.isAdmin) {
    return NextResponse.json({ error: "Доступ запрещён" }, { status: 403 });
  }

  const seeds = await getActualTop8();
  if (!seeds) {
    return NextResponse.json(
      { error: "Сначала внесите результаты группового этапа" },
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
    await client.query("DELETE FROM playoff_actual_results");
    for (const [matchId, winnerTeamId] of entries) {
      await client.query(
        "INSERT INTO playoff_actual_results (match_id, winner_team_id) VALUES ($1, $2)",
        [matchId, winnerTeamId]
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
