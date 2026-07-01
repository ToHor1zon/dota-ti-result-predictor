import { NextResponse } from "next/server";
import { query } from "../../../../lib/db";
import { verifyPassword, signToken, setAuthCookie } from "../../../../lib/auth";

export async function POST(request) {
  const { email, password } = await request.json().catch(() => ({}));

  if (!email || !password) {
    return NextResponse.json(
      { error: "Введите email и пароль" },
      { status: 400 }
    );
  }

  const result = await query(
    "SELECT id, email, password_hash FROM users WHERE email = $1",
    [email.toLowerCase()]
  );
  const user = result.rows[0];

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return NextResponse.json(
      { error: "Неверный email или пароль" },
      { status: 401 }
    );
  }

  setAuthCookie(signToken({ id: user.id, email: user.email }));
  return NextResponse.json({ user: { id: user.id, email: user.email } });
}
