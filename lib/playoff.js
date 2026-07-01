// Сетка плей-офф TI 2026: double-elimination, 8 команд, все матчи Bo3
// кроме гранд-финала (Bo5) — формат подтверждён Liquipedia/BLAST для TI15.
import { query } from "./db";
import { buildDoubleElim } from "./brackets";

const PREFIX = "playoff";

let cachedStructure = null;

// Структура матчей одинакова всегда — кешируем построение.
export function getPlayoffStructure() {
  if (!cachedStructure) {
    cachedStructure = buildDoubleElim(8, PREFIX, 5);
  }
  return cachedStructure;
}

// Реальный посев плей-офф — топ-8 по фактической расстановке группового
// этапа (заполняется админом). Пока не заполнены все 16 позиций — null,
// сетка плей-офф остаётся заблокированной.
export async function getActualTop8() {
  const result = await query(
    `SELECT gar.actual_position, t.id, t.name
     FROM group_actual_results gar
     JOIN teams t ON t.id = gar.team_id
     ORDER BY gar.actual_position`
  );
  if (result.rowCount < 16) return null;

  return result.rows.slice(0, 8).map((row) => ({
    key: String(row.id),
    name: row.name,
    teamId: row.id,
  }));
}
