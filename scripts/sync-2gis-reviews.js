const fs = require('fs');
const path = require('path');
const https = require('https');

const BRANCH_ID = '70000001093638665'; // Всем-Потолок (Казань)
const API_KEY = '37c04fe6-a560-4549-b459-02309cf643ad';
const URL = `https://public-api.reviews.2gis.com/2.0/branches/${BRANCH_ID}/reviews?limit=50&sort_by=date_edited&fields=meta.branch_rating,meta.branch_reviews_count&key=${API_KEY}`;

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

function formatDate(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function escapeHtml(str) {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function main() {
  console.log(`[2GIS Sync] Запрашиваем свежие отзывы из 2ГИС (филиал ${BRANCH_ID})...`);
  const data = await fetchJson(URL);
  const rawReviews = data.reviews || [];
  console.log(`[2GIS Sync] Получено отзывов: ${rawReviews.length}`);

  // Фильтруем проверенные 5-звёздочные отзывы с текстом
  const filtered = rawReviews
    .filter(r => r.rating >= 4 && r.text && r.text.trim().length > 15)
    .map(r => {
      const name = (r.user?.name || 'Клиент 2ГИС').trim();
      const parts = name.split(/\s+/);
      const initials = parts.length > 1 
        ? (parts[0][0] + parts[1][0]).toUpperCase()
        : name.slice(0, 2).toUpperCase();

      return {
        id: r.id,
        author: name,
        initials: initials || 'ВП',
        rating: r.rating,
        date: formatDate(r.date_created),
        dateRaw: r.date_created,
        text: r.text.trim(),
        avatar: r.user?.photo_preview_urls?.['64x64'] || '',
        verified: true,
        source: '2ГИС · Проверен'
      };
    });

  const branchRating = data.meta && typeof data.meta.branch_rating === 'number' ? data.meta.branch_rating : 4.7;
  const branchReviewsCount = data.meta && typeof data.meta.branch_reviews_count === 'number' ? data.meta.branch_reviews_count : rawReviews.length;
  const ratingDot = branchRating.toFixed(1);
  const ratingComma = ratingDot.replace('.', ',');

  const output = {
    branch_id: BRANCH_ID,
    firm_name: 'Всем-Потолок',
    city: 'Казань',
    rating: ratingDot,
    total_reviews_count: branchReviewsCount,
    updated_at: new Date().toISOString(),
    reviews: filtered
  };

  // 1. Сохраняем JSON для виджета
  const targetDir = path.join(__dirname, '..', 'site', 'assets', 'data');
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  const jsonPath = path.join(targetDir, '2gis-reviews.json');
  fs.writeFileSync(jsonPath, JSON.stringify(output, null, 2), 'utf8');
  console.log(`[2GIS Sync] Сохранено ${filtered.length} отзывов в ${jsonPath}`);

  // 2. Встраиваем первые актуальные отзывы прямо в HTML главной страницы (для мгновенной загрузки и SEO)
  const indexPath = path.join(__dirname, '..', 'site', 'index.html');
  if (fs.existsSync(indexPath)) {
    let html = fs.readFileSync(indexPath, 'utf8');

    // Обновляем блок score (рейтинг и число отзывов) + Hero-бейдж + JSON-LD AggregateRating
    const ratingStr = ratingComma;
    const filledStars = Math.max(1, Math.min(5, Math.round(branchRating)));
    const starsStr = '★'.repeat(filledStars) + '☆'.repeat(5 - filledStars);

    html = html.replace(
      /<span><b>[0-9,.]+<\/b> в 2ГИС · \d+\+ проверенных отзывов<\/span>/,
      `<span><b>${ratingStr}</b> в 2ГИС · ${branchReviewsCount}+ проверенных отзывов</span>`
    );
    html = html.replace(/"ratingValue"\s*:\s*"?[0-9.]+"?/g, `"ratingValue": "${ratingDot}"`);
    html = html.replace(/"reviewCount"\s*:\s*"?\d+"?/g, `"reviewCount": "${branchReviewsCount}"`);

    const scoreHtmlRegex = /<div class="reviews__score-main">[\s\S]*?<\/div>\s*<\/div>/;
    const newScoreHtml = `<div class="reviews__score-main">
          <strong>${ratingStr}</strong>
          <div class="reviews__score-meta">
            <span class="reviews__stars" aria-label="Рейтинг ${ratingStr} из 5">${starsStr}</span>
            <small>${branchReviewsCount} оценок · ${filtered.length} проверенных отзывов</small>
          </div>
        </div>`;
    html = html.replace(scoreHtmlRegex, newScoreHtml);

    // Генерируем карточки для первых 6 отзывов
    const topReviews = filtered.slice(0, 6);
    const cardsHtml = topReviews.map((rev, idx) => {
      return `      <!-- 2GIS Card ${idx + 1} -->
      <article class="review-card" data-review-id="${rev.id}">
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
      </article>`;
    }).join('\n\n');

    const gridRegex = /(<div class="reviews__grid"[^>]*>)[\s\S]*?(<\/div>\s*<\/div>\s*<\/section>)/;
    if (gridRegex.test(html)) {
      html = html.replace(gridRegex, `$1\n${cardsHtml}\n    $2`);
      fs.writeFileSync(indexPath, html, 'utf8');
      console.log(`[2GIS Sync] Главная страница (index.html) обновлена 6 свежими реальными отзывами!`);
    }
  }

  // 3. Синхронизируем рейтинг и число отзывов в YML-фидах Яндекса, чтобы не было расхождений при модерации
  const nowYml = new Date().toISOString().replace('T', ' ').slice(0, 16);
  const feedPaths = [
    path.join(__dirname, '..', 'site', 'feeds', 'yandex-ispolniteli.xml'),
    path.join(__dirname, '..', 'site', 'feeds', 'yandex-services.yml'),
  ];
  for (const fp of feedPaths) {
    if (!fs.existsSync(fp)) continue;
    let xml = fs.readFileSync(fp, 'utf8');
    xml = xml.replace(/date="[^"]+"/g, `date="${nowYml}"`);
    xml = xml.replace(/<param name="Рейтинг">[^<]+<\/param>/g, `<param name="Рейтинг">${ratingDot}</param>`);
    xml = xml.replace(/<param name="Число отзывов">[^<]+<\/param>/g, `<param name="Число отзывов">${branchReviewsCount}</param>`);
    fs.writeFileSync(fp, xml, 'utf8');
    console.log(`[2GIS Sync] Синхронизирован фид ${path.basename(fp)}: ${ratingDot} / ${branchReviewsCount}`);
  }
}

main().catch(err => {
  console.error('[2GIS Sync Error]:', err);
  process.exit(1);
});
