"use client";

import RankOrderEditor from "../../components/RankOrderEditor";

export default function GroupResultsEditor() {
  return (
    <RankOrderEditor
      loadUrl="/api/admin/group-results"
      saveUrl="/api/admin/group-results"
      title="Админ: фактическая расстановка группового этапа"
      subtitle="Внеси реальный итоговый порядок 16 команд после завершения swiss-этапа — топ-8 автоматически станут посевом сетки плей-офф."
      savedMessage="Фактические результаты группового этапа сохранены ✓"
    />
  );
}
