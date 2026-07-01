import { NextResponse } from "next/server";
import { query } from "../../../lib/db";

// Список команд зависит от живой БД — не пытаться статически пререндерить
// этот роут во время сборки (в отличие от auth-роутов, здесь нет cookies(),
// который автоматически пометил бы роут динамическим).
export const dynamic = "force-dynamic";

export async function GET() {
  const result = await query(
    "SELECT id, name, region, seed_type FROM teams ORDER BY seed_type, name"
  );
  return NextResponse.json({ teams: result.rows });
}
