const RULES = [
  { id: "guarantee", level: "high", pattern: /(гарантируем|гарантирую|гарантированно)/i, reason: "Гарантия результата требует подтверждённого регламента отеля." },
  { id: "refund", level: "high", pattern: /(верн[её]м|возвратим|возместим).{0,30}(деньги|стоимость|оплат[уы])/i, reason: "Возврат денег нельзя обещать без решения ответственного сотрудника." },
  { id: "compensation", level: "high", pattern: /(компенсируем|предоставим компенсацию|начислим компенсацию)/i, reason: "Компенсация должна быть предварительно согласована." },
  { id: "free_service", level: "high", pattern: /(бесплатн(?:о|ый|ую|ое)|за наш сч[её]т)/i, reason: "Бесплатная услуга или подарок требуют подтверждения отеля." },
  { id: "staff_action", level: "high", pattern: /(уволим|уволен|накажем|оштрафуем)/i, reason: "Нельзя публично обещать кадровое решение до внутренней проверки." },
  { id: "repair_deadline", level: "medium", pattern: /(починим|исправим|устраним|заменим).{0,35}(сегодня|завтра|до конца|в течение|за \d+)/i, reason: "Точный срок ремонта должен подтвердить технический специалист." },
  { id: "never_again", level: "medium", pattern: /(больше не повторится|такого больше не будет|исключим повторение)/i, reason: "Нельзя гарантировать отсутствие подобных ситуаций в будущем." },
  { id: "upgrade_or_discount", level: "high", pattern: /(предоставим|дадим|оформим).{0,30}(скидк[уы]|повышение категории|улучшенн(?:ый|ую) номер)/i, reason: "Скидка или повышение категории должны быть согласованы." }
];

function isNegated(text, index) {
  const prefix = text.slice(Math.max(0, index - 30), index).toLowerCase();
  return /(?:не|нельзя|не можем|не вправе)\s+(?:вам\s+)?$/.test(prefix);
}

export function inspectPromiseRisks(answer) {
  if (typeof answer !== "string") return [];

  return RULES.flatMap((rule) => {
    const match = answer.match(rule.pattern);
    if (!match || isNegated(answer, match.index ?? 0)) return [];

    return [{ id: rule.id, quote: match[0], risk: rule.level, reason: rule.reason, source: "rule" }];
  });
}

export function highestRisk(risks) {
  if (risks.some((risk) => risk.risk === "high")) return "high";
  if (risks.some((risk) => risk.risk === "medium")) return "medium";
  return "low";
}
