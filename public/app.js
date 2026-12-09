const state = {
  reviews: [],
  filter: "all",
  health: null
};

const form = document.querySelector("#review-form");
const submitButton = document.querySelector("#submit-button");
const formError = document.querySelector("#form-error");
const reviewList = document.querySelector("#review-list");
const emptyState = document.querySelector("#empty-state");
const processingCard = document.querySelector("#processing-card");
const runtimeStatus = document.querySelector("#runtime-status");
const reviewLength = document.querySelector("#review-length");
const toast = document.querySelector("#toast");

const STATUS_LABELS = {
  ready: "Готов к публикации",
  needs_review: "Нужна проверка",
  approved: "Утверждено",
  failed: "Ошибка анализа",
  processing: "Анализируется"
};

const SOURCE_LABELS = {
  yandex: "Яндекс Карты",
  "2gis": "2ГИС",
  manual: "Другой источник"
};

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "Не удалось выполнить запрос.");
    error.details = data.details;
    throw error;
  }
  return data;
}

function showToast(message, type = "success") {
  toast.textContent = message;
  toast.className = `toast visible ${type === "error" ? "error" : ""}`;
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => { toast.className = "toast"; }, 3200);
}

function setLoading(loading) {
  submitButton.disabled = loading;
  submitButton.classList.toggle("loading", loading);
  processingCard.hidden = !loading;
}

function formatDate(date) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(date));
}

function stars(rating) {
  return `${"★".repeat(rating)}<span class="empty-star">${"★".repeat(5 - rating)}</span>`;
}

function issuesMarkup(issues) {
  if (!issues?.length) {
    return '<div class="risk-safe"><span>✓</span> Технических задач из отзыва не выявлено</div>';
  }

  return `<ul class="issue-list">${issues.map((issue) => `
    <li class="issue-item">
      <div class="issue-top">
        <strong>${escapeHtml(issue.category)}</strong>
        <span class="priority-chip priority-${escapeHtml(issue.priority)}">${issue.priority === "high" ? "срочно" : issue.priority === "medium" ? "важно" : "низкий"}</span>
      </div>
      <p>${escapeHtml(issue.action)}</p>
    </li>
  `).join("")}</ul>`;
}

function promisesMarkup(promises) {
  if (!promises?.length) {
    return '<div class="risk-safe"><span>✓</span> Неподтверждённых обещаний не найдено</div>';
  }

  return `<ul class="risk-list">${promises.map((risk) => `
    <li class="risk-item">
      <strong>«${escapeHtml(risk.quote)}»</strong>
      <p>${escapeHtml(risk.reason)}</p>
    </li>
  `).join("")}</ul>`;
}

function cardMarkup(review) {
  if (review.status === "failed") {
    return `
      <article class="review-card" data-review-id="${review.id}">
        <header class="review-header">
          <div><div class="source-line"><span class="source-badge">${escapeHtml(SOURCE_LABELS[review.source])}</span><span class="review-date">${formatDate(review.createdAt)}</span></div><h3>${escapeHtml(review.hotel)}</h3><span class="author">${escapeHtml(review.author)}</span></div>
          <div><div class="stars">${stars(review.rating)}</div><span class="status-chip status-failed">Ошибка анализа</span></div>
        </header>
        <div class="review-body"><p class="guest-text">${escapeHtml(review.text)}</p><div class="form-message error-message">${escapeHtml(review.error)}</div></div>
      </article>`;
  }

  const analysis = review.analysis;
  if (!analysis) return "";
  const answer = review.managerAnswer || analysis.answer;
  const promises = review.managerPromiseRisks?.length ? review.managerPromiseRisks : analysis.promises;

  return `
    <article class="review-card" data-review-id="${review.id}">
      <header class="review-header">
        <div>
          <div class="source-line"><span class="source-badge">${escapeHtml(SOURCE_LABELS[review.source])}</span><span class="review-date">${formatDate(review.createdAt)} · ${review.analysisMode === "openai" ? "OpenAI" : "DEMO"}</span></div>
          <h3>${escapeHtml(review.hotel)}</h3>
          <span class="author">${escapeHtml(review.author)}</span>
        </div>
        <div>
          <div class="stars" aria-label="${review.rating} из 5">${stars(review.rating)}</div>
          <span class="status-chip status-${escapeHtml(review.status)}">${escapeHtml(STATUS_LABELS[review.status] || review.status)}</span>
        </div>
      </header>
      <div class="review-body">
        <p class="guest-text">${escapeHtml(review.text)}</p>
        <div class="analysis-grid">
          <section class="analysis-block">
            <p class="block-label"><span>Ответ управляющего</span><span>${escapeHtml(analysis.sentiment)}</span></p>
            <textarea class="answer-editor" data-answer aria-label="Редактировать ответ управляющего" maxlength="2500">${escapeHtml(answer)}</textarea>
          </section>
          <section class="analysis-block">
            <p class="block-label"><span>Что проверить в отеле</span><span>${analysis.issues.length}</span></p>
            ${issuesMarkup(analysis.issues)}
          </section>
          <section class="analysis-block">
            <p class="block-label"><span>Проверка обещаний</span><span class="priority-chip priority-${escapeHtml(analysis.riskLevel)}">${analysis.riskLevel === "low" ? "безопасно" : "риск"}</span></p>
            ${promisesMarkup(promises)}
          </section>
          <section class="analysis-block">
            <p class="block-label">Вывод агента</p>
            <p class="guest-text">${escapeHtml(analysis.summary)}</p>
          </section>
        </div>
        <div class="card-actions">
          <button type="button" class="secondary-button" data-action="copy">Скопировать ответ</button>
          <button type="button" class="secondary-button" data-action="save">Сохранить правки</button>
          <button type="button" class="approve-button" data-action="approve" ${review.status === "approved" ? "disabled" : ""}>${review.status === "approved" ? "Утверждено" : "Утвердить ответ"}</button>
        </div>
      </div>
    </article>`;
}

function renderReviews() {
  const visible = state.reviews.filter((review) => state.filter === "all" || review.status === state.filter);
  reviewList.innerHTML = visible.map(cardMarkup).join("");
  emptyState.hidden = state.reviews.length > 0;

  if (state.reviews.length > 0 && visible.length === 0) {
    reviewList.innerHTML = '<div class="empty-state"><h3>В этом фильтре пусто</h3><p>Выберите другой статус или добавьте новый отзыв.</p></div>';
  }
}

async function load() {
  try {
    const [health, reviews] = await Promise.all([api("/api/health"), api("/api/reviews")]);
    state.health = health;
    state.reviews = reviews.reviews;
    runtimeStatus.className = "runtime-status online";
    runtimeStatus.querySelector("span:last-child").textContent = health.mode === "openai" ? `OpenAI · ${health.model}` : "DEMO · локальный анализ";
    renderReviews();
  } catch (error) {
    runtimeStatus.className = "runtime-status offline";
    runtimeStatus.querySelector("span:last-child").textContent = "Сервер недоступен";
    showToast(error.message, "error");
  }
}

form.elements.text.addEventListener("input", () => {
  reviewLength.textContent = form.elements.text.value.length;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  formError.hidden = true;
  setLoading(true);

  const payload = Object.fromEntries(new FormData(form));
  payload.rating = Number(payload.rating);

  try {
    const data = await api("/api/reviews", { method: "POST", body: JSON.stringify(payload) });
    state.reviews.unshift(data.review);
    renderReviews();
    form.elements.text.value = "";
    form.elements.author.value = "";
    reviewLength.textContent = "0";
    showToast(data.review.status === "needs_review" ? "Ответ готов и направлен на проверку." : "Ответ готов к публикации.");
  } catch (error) {
    formError.textContent = [error.message, ...(error.details || [])].join(" ");
    formError.hidden = false;
    await load();
  } finally {
    setLoading(false);
  }
});

document.querySelectorAll(".filter-button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter-button").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    state.filter = button.dataset.filter;
    renderReviews();
  });
});

reviewList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const card = button.closest("[data-review-id]");
  const id = card.dataset.reviewId;
  const answer = card.querySelector("[data-answer]")?.value.trim();

  if (button.dataset.action === "copy") {
    await navigator.clipboard.writeText(answer);
    showToast("Ответ скопирован.");
    return;
  }

  const status = button.dataset.action === "approve" ? "approved" : "needs_review";
  button.disabled = true;
  try {
    const data = await api(`/api/reviews/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ answer, status })
    });
    state.reviews = state.reviews.map((review) => review.id === id ? data.review : review);
    renderReviews();
    showToast(status === "approved" ? "Ответ утверждён." : "Правки сохранены.");
  } catch (error) {
    button.disabled = false;
    showToast([error.message, ...(error.details || [])].join(" "), "error");
  }
});

load();
