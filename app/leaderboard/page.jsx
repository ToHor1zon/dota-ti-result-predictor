import { redirect } from "next/navigation";
import { getCurrentUser } from "../../lib/auth";
import { getLeaderboard } from "../../lib/scoring";

export default async function LeaderboardPage() {
  const user = getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const rows = await getLeaderboard();

  return (
    <div className="container wide">
      <div className="card">
        <h1>Топ по пользователям</h1>
        <p className="subtitle">
          Очки за групповой этап начисляются после того, как админ внесёт
          фактическую итоговую расстановку; за плей-офф — по мере фактических
          результатов матчей.
        </p>

        {rows.length === 0 ? (
          <p className="muted">Пока никто не сделал прогноз.</p>
        ) : (
          <div className="leaderboard">
            <div className="leaderboard-row leaderboard-head">
              <span>#</span>
              <span>Игрок</span>
              <span>Группы</span>
              <span>Плей-офф</span>
              <span>Всего</span>
            </div>
            {rows.map((row, i) => (
              <div
                key={row.userId}
                className={
                  "leaderboard-row" +
                  (row.userId === user.id ? " me" : "") +
                  (i < 3 ? " top" + (i + 1) : "")
                }
              >
                <span data-label="#">{i + 1}</span>
                <span data-label="Игрок" className="lb-email">
                  {row.displayName}
                </span>
                <span data-label="Группы">{row.groupPoints}</span>
                <span data-label="Плей-офф">{row.playoffPoints}</span>
                <span data-label="Всего" className="lb-total">
                  {row.total}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
