"use client";

import BracketEditor from "../../../components/BracketEditor";

export default function PlayoffBracket() {
  return (
    <BracketEditor
      fetchUrl="/api/playoff"
      saveUrl="/api/playoff"
      title="Плей-офф TI 2026"
      subtitle="Double-elimination, 8 команд. Все матчи Bo3, гранд-финал — Bo5. Кликай по команде в матче, чтобы назначить её победителем."
      waitingMessage={
        'Сетка плей-офф откроется, как только групповой (swiss) этап определит топ-8 команд. Пока предскажи итоговую расстановку группового этапа на странице "Группы".'
      }
      championLabel="Предсказанный чемпион"
      savedMessage="Прогноз по плей-офф сохранён ✓"
    />
  );
}
