import { NextResponse } from "next/server";
import { pool, query } from "../../../../lib/db";
import { getCurrentUser } from "../../../../lib/auth";

// Фактическая итоговая расстановка группового этапа (заполняется админом).
export async function GET() {
  const user = getCurrentUser();
  if (!user?.isAdmin) {
    return NextResponse.json({ error: "Доступ запрещён" }, { status: 403 });
  }

  const result = await query(
    `SELECT gar.actual_position AS place, gar.team_id, t.name, t.region, t.seed_type
     FROM group_actual_results gar
     JOIN teams t ON t.id = gar.team_id
     ORDER BY gar.actual_position`
  );
  return NextResponse.json({ placements: result.rows });
}

// body = { order: [teamId место1, teamId место2, ...] } — 16 команд.
export async function POST(request) {
  const user = getCurrentUser();
  if (!user?.isAdmin) {
    return NextResponse.json({ error: "Доступ запрещён" }, { status: 403 });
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
    await client.query("DELETE FROM group_actual_results");
    for (let i = 0; i < order.length; i++) {
      await client.query(
        "INSERT INTO group_actual_results (team_id, actual_position) VALUES ($1, $2)",
        [order[i], i + 1]
      );
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    return NextResponse.json(
      { error: "Не удалось сохранить результаты" },
      { status: 500 }
    );
  } finally {
    client.release();
  }

  return NextResponse.json({ ok: true });
}
