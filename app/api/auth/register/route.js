import { NextResponse } from "next/server";
import { query } from "../../../../lib/db";
import { hashPassword, signToken, setAuthCookie } from "../../../../lib/auth";

export async function POST(request) {
  const { email, password } = await request.json().catch(() => ({}));

  if (!email || !password || password.length < 6) {
    return NextResponse.json(
      { error: "Нужен email и пароль не короче 6 символов" },
      { status: 400 }
    );
  }

  const existing = await query("SELECT id FROM users WHERE email = $1", [
    email.toLowerCase(),
  ]);
  if (existing.rowCount > 0) {
    return NextResponse.json(
      { error: "Пользователь с таким email уже существует" },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(password);
  const result = await query(
    "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email",
    [email.toLowerCase(), passwordHash]
  );
  const user = result.rows[0];

  setAuthCookie(signToken({ id: user.id, email: user.email }));
  return NextResponse.json({ user });
}
