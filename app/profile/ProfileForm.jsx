"use client";

import { useEffect, useState } from "react";

export default function ProfileForm() {
  const [email, setEmail] = useState("");
  const [nickname, setNickname] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/profile");
      if (res.ok) {
        const data = await res.json();
        setEmail(data.email);
        setNickname(data.nickname || "");
      }
      setLoading(false);
    }
    load();
  }, []);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nickname }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setMessage({ type: "error", text: data.error || "Ошибка сохранения" });
      return;
    }
    setNickname(data.nickname || "");
    setMessage({ type: "ok", text: "Никнейм сохранён ✓" });
  }

  if (loading) {
    return (
      <div className="container">
        <p className="muted">Загрузка…</p>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="card">
        <h1>Профиль</h1>
        <p className="subtitle">
          Никнейм показывается вместо email в меню, топе и на главной.
          Оставьте поле пустым и сохраните, чтобы вернуться к отображению по
          email.
        </p>

        <form onSubmit={save}>
          {message && (
            <div className={message.type === "ok" ? "ok" : "error"}>
              {message.text}
            </div>
          )}
          <label>Email</label>
          <input value={email} disabled />
          <label>Никнейм</label>
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Например, Miracle-"
            maxLength={24}
          />
          <button type="submit" disabled={saving}>
            {saving ? "Сохраняем…" : "Сохранить"}
          </button>
        </form>
      </div>
    </div>
  );
}
