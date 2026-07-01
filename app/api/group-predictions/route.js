import { NextResponse } from "next/server";
import { pool, query } from "../../../lib/db";
import { getCurrentUser } from "../../../lib/auth";
import { computeGroupTeamPoints } from "../../../lib/scoring";

// Текущее предсказание пользователя по групповому (swiss) этапу:
// список team_id по местам 1..16. Как только предсказание сохранено —
// locked=true (дальше редактировать нельзя). Как только известна
// фактическая расстановка — scored=true, и по каждой команде проставлены
// набранные очки.
export async function GET() {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
  }

  const [predResult, actualResult] = await Promise.all([
    query(
      `SELECT gp.place, gp.team_id, t.name, t.region, t.seed_type
       FROM group_predictions gp
       JOIN teams t ON t.id = gp.team_id
       WHERE gp.user_id = $1
       ORDER BY gp.place`,
      [user.id]
    ),
    query(
      "SELECT team_id, actual_position FROM group_actual_results ORDER BY actual_position"
    ),
  ]);

  const locked = predResult.rowCount === 16;
  const scored = actualResult.rowCount === 16;

  let placements = predResult.rows;
  let totalPoints = 0;

  if (locked && scored) {
    const predictedOrder = placements.map((p) => p.team_id);
    const actualOrder = actualResult.rows.map((r) => r.team_id);
    const teamPoints = computeGroupTeamPoints(predictedOrder, actualOrder);
    placements = placements.map((p) => {
      const points = teamPoints.get(p.team_id) || 0;
      totalPoints += points;
      return { ...p, points };
    });
  }

  return NextResponse.json({ placements, locked, scored, totalPoints });
}

// Сохранение предсказания: body = { order: [teamId место1, teamId место2, ...] }
// Разрешено только один раз — после сохранения прогноз заблокирован.
export async function POST(request) {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
  }

  const { order } = await request.json().catch(() => ({}));

  if (!Array.isArray(order) || order.length !== 16) {
    return NextResponse.json(
      { error: "Нужно ровно 16 команд в порядке мест" },
      { status: 400 }
    );
  }
  const unique = new Set(order);
  if (unique.size !== 16) {
    return NextResponse.json(
      { error: "Команды не должны повторяться" },
      { status: 400 }
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const existing = await client.query(
      "SELECT 1 FROM group_predictions WHERE user_id = $1 LIMIT 1",
      [user.id]
    );
    if (existing.rowCount > 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "Прогноз уже сохранён и не может быть изменён" },
        { status: 409 }
      );
    }

    for (let i = 0; i < order.length; i++) {
      await client.query(
        "INSERT INTO group_predictions (user_id, team_id, place) VALUES ($1, $2, $3)",
        [user.id, order[i], i + 1]
      );
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    return NextResponse.json(
      { error: "Не удалось сохранить предсказание" },
      { status: 500 }
    );
  } finally {
    client.release();
  }

  return NextResponse.json({ ok: true });
}
