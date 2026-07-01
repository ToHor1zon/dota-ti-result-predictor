"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";

const LINKS_PUBLIC = [{ href: "/rules", label: "Правила" }];
const LINKS_AUTH = [
  { href: "/predict", label: "Группы" },
  { href: "/predict/playoff", label: "Плей-офф" },
  { href: "/leaderboard", label: "Топ" },
  { href: "/profile", label: "Профиль" },
];

export default function Nav({ user }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setOpen(false);
    router.push("/login");
    router.refresh();
  }

  const links = user
    ? user.isAdmin
      ? [...LINKS_PUBLIC, ...LINKS_AUTH, { href: "/admin", label: "Админ" }]
      : [...LINKS_PUBLIC, ...LINKS_AUTH]
    : LINKS_PUBLIC;

  return (
    <div className="nav">
      <div className="nav-row">
        <Link href="/" className="brand" onClick={() => setOpen(false)}>
          TI 2026 <span>Predictor</span>
        </Link>

        <button
          type="button"
          className="nav-toggle"
          aria-label="Меню"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      <nav className={"nav-links" + (open ? " open" : "")}>
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={"nav-link" + (pathname === link.href ? " active" : "")}
            onClick={() => setOpen(false)}
          >
            {link.label}
          </Link>
        ))}
        {user && (
          <>
            <span className="nav-user muted">{user.displayName || user.email}</span>
            <button className="btn-ghost btn-small" onClick={logout}>
              Выйти
            </button>
          </>
        )}
      </nav>
    </div>
  );
}
