/**
 * Interactive 2GIS Reviews Widget for «Всем-Потолок»
 * Zero external dependencies. Fast, mobile-ready, touch-friendly.
 */
document.addEventListener('DOMContentLoaded', function () {
  const reviewsSection = document.getElementById('reviews');
  if (!reviewsSection) return;

  const grid = reviewsSection.querySelector('.reviews__grid');
  if (!grid) return;

  let allReviews = [];
  let visibleCount = 6;

  // Add interactive controls below reviews grid
  const controlsWrap = document.createElement('div');
  controlsWrap.className = 'reviews-widget-controls';
  controlsWrap.style.cssText = 'display:flex; justify-content:center; align-items:center; gap:16px; margin-top:32px; flex-wrap:wrap;';

  const loadMoreBtn = document.createElement('button');
  loadMoreBtn.type = 'button';
  loadMoreBtn.className = 'btn btn--ghost';
  loadMoreBtn.innerHTML = `Показать ещё отзывы из 2ГИС <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-left:6px;"><path d="M6 9l6 6 6-6"/></svg>`;
  loadMoreBtn.style.cssText = 'border-radius:999px; padding:10px 24px; font-size:14px; font-weight:600;';

  controlsWrap.appendChild(loadMoreBtn);
  grid.parentNode.appendChild(controlsWrap);

  // Fetch full list from 2gis-reviews.json
  fetch('/assets/data/2gis-reviews.json')
    .then(r => r.json())
    .then(data => {
      if (data && Array.isArray(data.reviews) && data.reviews.length) {
        allReviews = data.reviews;

        // If there are more reviews than already shown, show the button
        if (allReviews.length > visibleCount) {
          loadMoreBtn.style.display = 'inline-flex';
        } else {
          loadMoreBtn.style.display = 'none';
        }
      }
    })
    .catch(() => {
      // Fallback: static HTML already has 6 reviews
      loadMoreBtn.style.display = 'none';
    });

  loadMoreBtn.addEventListener('click', function () {
    if (!allReviews.length) return;

    const nextBatch = allReviews.slice(visibleCount, visibleCount + 6);
    visibleCount += nextBatch.length;

    nextBatch.forEach((rev, idx) => {
      const card = document.createElement('article');
      card.className = 'review-card reveal-card';
      card.setAttribute('data-review-id', rev.id);
      card.innerHTML = `
        <div class="review-card__top">
          <span class="review-card__stars" aria-hidden="true">★★★★★</span>
          <span class="review-card__source"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="color:#00B341;margin-right:4px;"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15-5-5 1.41-1.41L11 14.17l7.59-7.59L20 8l-9 9z"/></svg> 2ГИС · Проверен</span>
        </div>
        <blockquote class="review-card__text">
          «${escapeHtml(rev.text)}»
        </blockquote>
        <div class="review-card__author">
          <div class="review-card__avatar">${escapeHtml(rev.initials)}</div>
          <div class="review-card__details">
            <strong class="review-card__name">${escapeHtml(rev.author)}</strong>
            <span class="review-card__meta">Казань · ${rev.date}</span>
          </div>
        </div>
      `;
      grid.appendChild(card);
    });

    if (visibleCount >= allReviews.length) {
      loadMoreBtn.innerHTML = `Все ${allReviews.length} отзывов загружены`;
      loadMoreBtn.disabled = true;
      loadMoreBtn.style.opacity = '0.6';
      loadMoreBtn.style.cursor = 'default';
    }
  });

  function escapeHtml(str) {
    return (str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
});
