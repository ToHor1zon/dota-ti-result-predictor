import Link from "next/link";
import { getCurrentUser } from "../lib/auth";
import { getLeaderboard } from "../lib/scoring";

export default async function HomePage() {
  const user = getCurrentUser();
  const leaderboard = await getLeaderboard();
  const top3 = leaderboard.slice(0, 3);

  return (
    <div className="container">
      <div className="card">
        <h1>Предсказания на The International 2026</h1>
        <p className="subtitle">
          Угадай итоговую расстановку группового (swiss) этапа и пройди сетку
          плей-офф — очки начисляются автоматически по мере результатов турнира.
        </p>

        {user ? (
          <div className="actions">
            <Link href="/predict">
              <button>Групповой этап</button>
            </Link>
            <Link href="/predict/playoff">
              <button className="btn-ghost">Плей-офф</button>
            </Link>
          </div>
        ) : (
          <div className="actions">
            <Link href="/register">
              <button>Регистрация</button>
            </Link>
            <Link href="/login">
              <button className="btn-ghost">Войти</button>
            </Link>
          </div>
        )}
      </div>

      {top3.some((r) => r.total > 0) && (
        <div className="card teaser-card">
          <h2>Топ-3 сейчас</h2>
          <ol className="teaser-list">
            {top3.map((row, i) => (
              <li key={row.userId}>
                <span className={"place" + (i === 0 ? " top1" : " top")}>
                  {i + 1}
                </span>
                <span className="team-name">{row.displayName}</span>
                <span className="gold-text">{row.total} очк.</span>
              </li>
            ))}
          </ol>
          <p className="hint">
            <Link href="/leaderboard">Полная таблица лидеров →</Link>
          </p>
        </div>
      )}
    </div>
  );
}
