"use client";

import BracketEditor from "../../components/BracketEditor";

export default function PlayoffResultsEditor() {
  return (
    <BracketEditor
      fetchUrl="/api/admin/playoff-results"
      saveUrl="/api/admin/playoff-results"
      title="Админ: фактические результаты плей-офф"
      subtitle="Отмечай реальных победителей матчей по мере прохождения турнира — очки пользователей пересчитаются автоматически."
      waitingMessage="Сначала внеси фактические результаты группового этапа выше."
      championLabel="Фактический чемпион"
      savedMessage="Фактические результаты плей-офф сохранены ✓"
    />
  );
}
