// Подсчёт очков пользователей: групповой (swiss) этап + плей-офф.
import { query } from "./db";
import { getPlayoffStructure } from "./playoff";

export const GROUP_DISTANCE_BASE = 5; // очки за дистанцию капаются на 5 — промах на 5+ мест даёт 0
export const GROUP_EXACT_BONUS = 3; // доп. очки за точное попадание в место (итого 5+3=8 за попадание)
export const GROUP_QUALIFIER_BONUS = 5; // бонус за команду, верно угаданную в топ-8

// predictedOrder / actualOrder — массивы team_id, индекс 0 = место 1.
// Очки за каждую отдельную команду: дистанция + бонус за точное попадание +
// бонус за попадание в топ-8, если применимо. Бонус за топ-8 сознательно
// приписывается конкретной команде (а не хранится отдельной суммой), чтобы
// сумма очков по строкам в UI всегда совпадала с итоговым счётом.
export function computeGroupTeamPoints(predictedOrder, actualOrder) {
  const points = new Map();
  if (!actualOrder || actualOrder.length === 0) {
    predictedOrder.forEach((teamId) => points.set(teamId, 0));
    return points;
  }

  const actualPos = new Map(actualOrder.map((id, i) => [id, i + 1]));
  const predictedTop8 = new Set(predictedOrder.slice(0, 8));
  const actualTop8 = new Set(actualOrder.slice(0, 8));

  predictedOrder.forEach((teamId, i) => {
    const actual = actualPos.get(teamId);
    if (actual == null) {
      points.set(teamId, 0);
      return;
    }
    const distance = Math.abs(i + 1 - actual);
    let teamPoints = Math.max(0, GROUP_DISTANCE_BASE - distance);
    if (distance === 0) teamPoints += GROUP_EXACT_BONUS;
    if (predictedTop8.has(teamId) && actualTop8.has(teamId)) {
      teamPoints += GROUP_QUALIFIER_BONUS;
    }
    points.set(teamId, teamPoints);
  });

  return points;
}

export function computeGroupScore(predictedOrder, actualOrder) {
  const points = computeGroupTeamPoints(predictedOrder, actualOrder);
  let total = 0;
  for (const p of points.values()) total += p;
  return total;
}

// Вес раунда сетки плей-офф (8 команд, фиксированная структура). Финалы
// верхней и нижней сетки весят одинаково — обе ветки одинаково почётны;
// гранд-финал выше всех.
export const MATCH_WEIGHTS = {
  "UB-1": 2,
  "UB-2": 3,
  "UB-3": 5,
  "LB-1": 2,
  "LB-2": 3,
  "LB-3": 4,
  "LB-4": 5,
  "GF-1": 8,
};
export const MATCH_WEIGHT_DEFAULT = 2;

function matchWeight(m) {
  return MATCH_WEIGHTS[`${m.bracket}-${m.round}`] || MATCH_WEIGHT_DEFAULT;
}

// Считаются только попадания в конкретный матч: очки начисляются, если
// пользователь верно указал победителя (а значит и проигравшего) именно
// этого матча сетки. Не важно, как сложилась сетка выше по дереву — если
// предсказанный победитель этого матча совпал с фактическим, матч засчитан.
// Возвращает Map matchId -> очки, только для матчей с известным фактическим
// результатом (остальные матчи в карте отсутствуют — результат ещё не готов).
export function computeMatchPoints(structure, predictedPicks, actualPicks) {
  const points = new Map();
  for (const m of structure.matches) {
    const actualWinner = actualPicks[m.id];
    if (!actualWinner) continue; // матч ещё не сыгран
    const hit = predictedPicks[m.id] && predictedPicks[m.id] === actualWinner;
    points.set(m.id, hit ? matchWeight(m) : 0);
  }
  return points;
}

export function computePlayoffScore(structure, predictedPicks, actualPicks) {
  const points = computeMatchPoints(structure, predictedPicks, actualPicks);
  let total = 0;
  for (const p of points.values()) total += p;
  return total;
}

// Полная таблица лидеров: групповые + плей-офф очки на каждого пользователя.
export async function getLeaderboard() {
  const [usersRes, groupPredRes, groupActualRes, playoffPredRes, playoffActualRes] =
    await Promise.all([
      query("SELECT id, email, nickname FROM users ORDER BY email"),
      query(
        "SELECT user_id, team_id, place FROM group_predictions ORDER BY user_id, place"
      ),
      query(
        "SELECT team_id, actual_position FROM group_actual_results ORDER BY actual_position"
      ),
      query("SELECT user_id, match_id, winner_team_id FROM playoff_predictions"),
      query("SELECT match_id, winner_team_id FROM playoff_actual_results"),
    ]);

  const actualOrder = groupActualRes.rows.map((r) => r.team_id);

  const actualPicks = {};
  for (const row of playoffActualRes.rows) {
    actualPicks[row.match_id] = String(row.winner_team_id);
  }

  const groupByUser = new Map();
  for (const row of groupPredRes.rows) {
    if (!groupByUser.has(row.user_id)) groupByUser.set(row.user_id, []);
    groupByUser.get(row.user_id).push(row.team_id);
  }

  const playoffByUser = new Map();
  for (const row of playoffPredRes.rows) {
    if (!playoffByUser.has(row.user_id)) playoffByUser.set(row.user_id, {});
    playoffByUser.get(row.user_id)[row.match_id] = String(row.winner_team_id);
  }

  const structure = getPlayoffStructure();

  const rows = usersRes.rows.map((user) => {
    const predictedOrder = groupByUser.get(user.id) || [];
    const predictedPicks = playoffByUser.get(user.id) || {};
    const groupPoints =
      actualOrder.length === 16 ? computeGroupScore(predictedOrder, actualOrder) : 0;
    const playoffPoints = computePlayoffScore(structure, predictedPicks, actualPicks);
    return {
      userId: user.id,
      email: user.email,
      displayName: user.nickname || user.email,
      groupPoints,
      playoffPoints,
      total: groupPoints + playoffPoints,
    };
  });

  rows.sort((a, b) => b.total - a.total);
  return rows;
}
