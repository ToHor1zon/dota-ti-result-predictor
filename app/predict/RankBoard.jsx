"use client";

import RankOrderEditor from "../../components/RankOrderEditor";

export default function RankBoard() {
  return (
    <RankOrderEditor
      loadUrl="/api/group-predictions"
      saveUrl="/api/group-predictions"
      title="Групповой (swiss) этап"
      subtitle="Расставь все 16 команд по итоговому результату группового этапа. Место 1 — лучший результат (4-0), места 1–8 — проход в плей-офф, 9–16 — вылет. Перетаскивай команды или используй стрелки."
      savedMessage="Предсказание сохранено ✓"
    />
  );
}
