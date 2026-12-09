const SOURCES = new Set(["yandex", "2gis", "manual"]);

export function validateReview(input) {
  const errors = [];
  const source = typeof input?.source === "string" ? input.source.trim() : "";
  const hotel = typeof input?.hotel === "string" ? input.hotel.trim() : "";
  const author = typeof input?.author === "string" ? input.author.trim() : "";
  const text = typeof input?.text === "string" ? input.text.trim() : "";
  const hotelContext = typeof input?.hotelContext === "string" ? input.hotelContext.trim() : "";
  const rating = Number(input?.rating);

  if (!SOURCES.has(source)) errors.push("Выберите корректный источник отзыва.");
  if (hotel.length < 2 || hotel.length > 120) errors.push("Название отеля должно содержать от 2 до 120 символов.");
  if (author.length > 80) errors.push("Имя автора не должно превышать 80 символов.");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.push("Оценка должна быть целым числом от 1 до 5.");
  if (text.length < 10 || text.length > 3000) errors.push("Текст отзыва должен содержать от 10 до 3000 символов.");
  if (hotelContext.length > 1500) errors.push("Контекст отеля не должен превышать 1500 символов.");

  return {
    ok: errors.length === 0,
    errors,
    value: { source, hotel, author: author || "Гость", rating, text, hotelContext }
  };
}

export function validateManagerUpdate(input) {
  const answer = typeof input?.answer === "string" ? input.answer.trim() : "";
  const status = input?.status;
  const errors = [];

  if (answer.length < 10 || answer.length > 2500) errors.push("Ответ должен содержать от 10 до 2500 символов.");
  if (!["approved", "needs_review"].includes(status)) errors.push("Некорректный статус ответа.");

  return { ok: errors.length === 0, errors, value: { answer, status } };
}
