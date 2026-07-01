// Генератор и резолвер сетки double-elimination.
// Используется и на сервере (сборка структуры), и на клиенте (живой пересчёт
// участников по выбору пользователя).

function log2(n) {
  return Math.round(Math.log(n) / Math.log(2));
}

function nextPow2(n) {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

// Источник участника слота:
//   { t: 'seed', i }        — посеянная команда под индексом i
//   { t: 'w', m: matchId }  — победитель матча
//   { t: 'l', m: matchId }  — проигравший матча
//
// Собирает структуру по числу посевов N (степень двойки).
// idPrefix делает id матчей глобально уникальными между регионами.
export function buildDoubleElim(seedCount, idPrefix, gfBestOf = 5) {
  const N = nextPow2(seedCount);
  const k = log2(N);
  const matches = [];
  const add = (m) => {
    matches.push(m);
    return m;
  };

  // ---- Верхняя сетка ----
  const ub = []; // ub[r] = массив матчей раунда r (r от 1)
  ub[0] = null;
  for (let r = 1; r <= k; r++) {
    const count = N / 2 ** r;
    const round = [];
    for (let j = 0; j < count; j++) {
      const id = `${idPrefix}-UB${r}-${j}`;
      const isFinal = r === k;
      let a, b;
      if (r === 1) {
        a = { t: "seed", i: 2 * j };
        b = { t: "seed", i: 2 * j + 1 };
      } else {
        a = { t: "w", m: ub[r - 1][2 * j].id };
        b = { t: "w", m: ub[r - 1][2 * j + 1].id };
      }
      round.push(
        add({
          id,
          bracket: "UB",
          round: r,
          label: isFinal ? "Верхний финал" : `Верхняя — раунд ${r}`,
          bestOf: 3,
          a,
          b,
        })
      );
    }
    ub[r] = round;
  }

  // ---- Нижняя сетка ----
  const lbRounds = [];
  let lbPrev = [];
  let lbRoundNo = 0;

  // LB раунд 1: проигравшие UB раунда 1 играют между собой.
  {
    lbRoundNo++;
    const count = N / 4;
    const round = [];
    for (let j = 0; j < count; j++) {
      round.push(
        add({
          id: `${idPrefix}-LB${lbRoundNo}-${j}`,
          bracket: "LB",
          round: lbRoundNo,
          label: `Нижняя — раунд ${lbRoundNo}`,
          bestOf: 3,
          a: { t: "l", m: ub[1][2 * j].id },
          b: { t: "l", m: ub[1][2 * j + 1].id },
        })
      );
    }
    lbRounds.push(round);
    lbPrev = round;
  }

  // Дальше чередуем: «мажорный» раунд (победители LB vs проигравшие очередного
  // раунда UB) и «минорный» (победители LB между собой).
  for (let r = 2; r <= k; r++) {
    // мажорный
    lbRoundNo++;
    {
      const round = [];
      for (let j = 0; j < lbPrev.length; j++) {
        round.push(
          add({
            id: `${idPrefix}-LB${lbRoundNo}-${j}`,
            bracket: "LB",
            round: lbRoundNo,
            label: r === k ? "Нижний финал" : `Нижняя — раунд ${lbRoundNo}`,
            bestOf: 3,
            a: { t: "w", m: lbPrev[j].id },
            b: { t: "l", m: ub[r][j].id },
          })
        );
      }
      lbRounds.push(round);
      lbPrev = round;
    }
    // минорный (кроме последнего раунда — там уже нижний финал)
    if (r < k) {
      lbRoundNo++;
      const round = [];
      for (let j = 0; j < lbPrev.length / 2; j++) {
        round.push(
          add({
            id: `${idPrefix}-LB${lbRoundNo}-${j}`,
            bracket: "LB",
            round: lbRoundNo,
            label: `Нижняя — раунд ${lbRoundNo}`,
            bestOf: 3,
            a: { t: "w", m: lbPrev[2 * j].id },
            b: { t: "w", m: lbPrev[2 * j + 1].id },
          })
        );
      }
      lbRounds.push(round);
      lbPrev = round;
    }
  }

  const ubFinal = ub[k][0];
  const lbFinal = lbPrev[0];

  // ---- Гранд-финал ----
  const gf = add({
    id: `${idPrefix}-GF`,
    bracket: "GF",
    round: 1,
    label: "Гранд-финал",
    bestOf: gfBestOf,
    a: { t: "w", m: ubFinal.id },
    b: { t: "w", m: lbFinal.id },
  });

  return {
    seedCount: N,
    matches,
    columns: {
      ub: ub.slice(1).map((round) => round.map((m) => m.id)),
      lb: lbRounds.map((round) => round.map((m) => m.id)),
      gf: gf.id,
    },
  };
}

// ---- Резолвер ----
// seeds: массив { key, name } | null (null = BYE).
// picks: { [matchId]: winnerKey }.
// Возвращает Map matchId -> { a, b, winner, loser }, где a/b/winner/loser —
// объект команды | null (BYE) | undefined (ещё не определено).
export function resolveBracket(structure, seeds, picks) {
  const byId = new Map(structure.matches.map((m) => [m.id, m]));
  const memo = new Map();

  function slot(src) {
    if (src.t === "seed") return seeds[src.i] || null;
    const res = resolveMatch(src.m);
    return src.t === "w" ? res.winner : res.loser;
  }

  function resolveMatch(id) {
    if (memo.has(id)) return memo.get(id);
    // защита от циклов
    memo.set(id, { a: undefined, b: undefined, winner: undefined, loser: undefined });
    const m = byId.get(id);
    const a = slot(m.a);
    const b = slot(m.b);

    let winner, loser;
    // undefined = участник ещё не определён (вышестоящий матч не сыгран),
    // null = BYE (команды точно нет). Их нельзя путать.
    if (a === undefined || b === undefined) {
      winner = undefined;
      loser = undefined;
    } else if (a && !b) {
      winner = a; // авто-проход (BYE)
      loser = null;
    } else if (b && !a) {
      winner = b;
      loser = null;
    } else if (!a && !b) {
      winner = null;
      loser = null;
    } else {
      const pick = picks[id];
      if (pick === a.key) {
        winner = a;
        loser = b;
      } else if (pick === b.key) {
        winner = b;
        loser = a;
      } else {
        winner = undefined; // ещё не выбрано
        loser = undefined;
      }
    }
    const result = { a, b, winner, loser };
    memo.set(id, result);
    return result;
  }

  const out = new Map();
  for (const m of structure.matches) out.set(m.id, resolveMatch(m.id));
  return out;
}

// Удаляет выбор, который стал невалидным после изменения вышестоящих матчей.
export function prunePicks(structure, seeds, picks) {
  let current = { ...picks };
  for (let pass = 0; pass < 8; pass++) {
    const resolved = resolveBracket(structure, seeds, current);
    let changed = false;
    for (const m of structure.matches) {
      const pick = current[m.id];
      if (!pick) continue;
      const { a, b } = resolved.get(m.id);
      const valid = (a && a.key === pick) || (b && b.key === pick);
      if (!valid) {
        delete current[m.id];
        changed = true;
      }
    }
    if (!changed) break;
  }
  return current;
}
