import "./globals.css";
import Nav from "../components/Nav";
import { getCurrentUser } from "../lib/auth";
import { query } from "../lib/db";

export const metadata = {
  title: "TI 2026 Predictor",
  description: "Предсказания на групповой этап и плей-офф The International 2026",
};

export default async function RootLayout({ children }) {
  const user = getCurrentUser();
  let displayUser = null;
  if (user) {
    const result = await query("SELECT nickname FROM users WHERE id = $1", [
      user.id,
    ]);
    displayUser = { ...user, displayName: result.rows[0]?.nickname || user.email };
  }

  return (
    <html lang="ru">
      <body>
        <Nav user={displayUser} />
        {children}
      </body>
    </html>
  );
}
