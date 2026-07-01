import { NextResponse } from "next/server";
import { query } from "../../../lib/db";
import { getCurrentUser } from "../../../lib/auth";

export const dynamic = "force-dynamic";

// Текущий никнейм пользователя.
export async function GET() {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
  }

  const result = await query("SELECT nickname FROM users WHERE id = $1", [
    user.id,
  ]);
  return NextResponse.json({
    nickname: result.rows[0]?.nickname || null,
    email: user.email,
  });
}

// body = { nickname: string }. Пустая строка сбрасывает никнейм (снова
// показывается email).
export async function POST(request) {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
  }

  const { nickname } = await request.json().catch(() => ({}));
  const trimmed = typeof nickname === "string" ? nickname.trim() : "";

  if (trimmed.length > 0 && (trimmed.length < 2 || trimmed.length > 24)) {
    return NextResponse.json(
      { error: "Никнейм должен быть от 2 до 24 символов" },
      { status: 400 }
    );
  }

  const value = trimmed.length > 0 ? trimmed : null;

  try {
    await query("UPDATE users SET nickname = $1 WHERE id = $2", [
      value,
      user.id,
    ]);
  } catch (err) {
    if (err.code === "23505") {
      return NextResponse.json(
        { error: "Этот никнейм уже занят" },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Не удалось сохранить никнейм" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, nickname: value });
}
