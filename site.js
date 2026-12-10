'use strict';

const text = window.grokollLanguages;
const languages = { sv: 'sv', en: 'en', no: 'nb', da: 'da', fi: 'fi' };
const languageControl = document.querySelector('[data-language]');
const locationUrl = new URL(location.href);
const supported = code => Object.hasOwn(languages, code);
const storageKey = 'grokoll-site-language';

function savedLanguage() {
  try { return localStorage.getItem(storageKey); } catch { return null; }
}

const requestedLanguage = locationUrl.searchParams.get('lang');
const storedLanguage = savedLanguage();
let language = supported(requestedLanguage) ? requestedLanguage :
  supported(storedLanguage) ? storedLanguage : 'sv';
let catalogRefresh = null;

function t(key, values = {}) {
  const phrase = text[key]?.[language] ?? text[key]?.sv ?? key;
  return phrase.replace(/\{(\w+)\}/g, (original, name) => values[name] ?? original);
}

function localize() {
  document.documentElement.lang = languages[language];
  languageControl.value = language;
  languageControl.setAttribute('aria-label', t('language'));
  document.querySelectorAll('[data-t]').forEach(node => { node.textContent = t(node.dataset.t); });
  document.querySelectorAll('[data-label]').forEach(node => { node.setAttribute('aria-label', t(node.dataset.label)); });
  document.querySelectorAll('[data-placeholder]').forEach(node => { node.placeholder = t(node.dataset.placeholder); });
  document.querySelectorAll('[data-policy-link], [data-home-link]').forEach(link => {
    const path = link.hasAttribute('data-home-link') ? 'index.html' : 'integritypolicy.html';
    link.href = `${path}?lang=${language}`;
  });
  const articles = document.querySelectorAll('[data-policy]');
  articles.forEach(article => { article.hidden = article.dataset.policy !== language; });
  document.title = articles.length ? `${t('privacy')} – GroKoll` : t('siteTitle');
  catalogRefresh?.();
}

languageControl.addEventListener('change', () => {
  language = languageControl.value;
  try { localStorage.setItem(storageKey, language); } catch { /* The URL retains the preference. */ }
  locationUrl.searchParams.set('lang', language);
  try { history.replaceState(null, '', locationUrl); } catch { /* Local file previews can restrict history. */ }
  localize();
});

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function catalog() {
  const { plants, terms, problems, uses } = window.grokollCatalog;
  const growth = window.grokollGrowth;
  const danish = window.grokollDanishCatalog;
  const reference = window.grokollCareLanguage;
  const search = document.querySelector('#plant-search');
  const sort = document.querySelector('#plant-sort');
  const filters = document.querySelector('#plant-filters');
  const grid = document.querySelector('#plant-grid');
  const count = document.querySelector('#plant-count');
  const more = document.querySelector('#more-plants');
  const dialog = document.querySelector('#plant-details');
  const details = document.querySelector('#plant-detail-content');
  const groups = ['all', 'foliage', 'flowers', 'fruit', 'vegetables', 'other'];
  const pageSize = 24;
  const filterButtons = new Map();
  let group = 'all';
  let limit = pageSize;
  let selected = null;

  const simplify = value => value.toLocaleLowerCase().normalize('NFD')
    .replace(/\p{Diacritic}/gu, '').replaceAll('ø', 'o').replaceAll('æ', 'ae');
  const name = plant => language === 'da' ? danish[plant.id][0] : plant.name[language];
  const description = plant => language === 'da' ? danish[plant.id][1] : plant.description[language];
  const label = key => language === 'da' ? reference.daTerms[key] : terms[language][key];
  const number = value => new Intl.NumberFormat(languages[language], { maximumFractionDigits: 2 }).format(value);
  const days = value => value === 1 ? t('day') : t('days', { n: number(value) });
  const indexed = plants.map(plant => ({ plant, search: simplify([
    plant.id, plant.latin, ...Object.values(plant.name), danish[plant.id][0],
  ].join(' ')) }));

  function plantImage(plant, alt) {
    const image = element('img');
    image.src = plant.image;
    image.alt = alt;
    image.decoding = 'async';
    return image;
  }

  function growthPanel(plant) {
    const data = growth.plants[plant.id];
    const label = growth.locales[language];
    const section = element('section', null, 'growth-panel');
    section.append(element('h3', label.title));
    if (data.hint) {
      if (data.hint !== 'spores') section.append(element('p', label.noSeedTiming));
      section.append(element('p', label[data.hint]));
      return section;
    }

    const { from, to, unit, min, max, example } = data;
    const range = min !== null && max !== null && min !== max ? `${min}–${max}` : (max ?? min);
    const units = label[`${unit}${(max ?? min) === 1 ? '1' : 'N'}`];
    const timeLabel = min === null ? label.upTo : max === null ? label.atLeast : label.time;
    const timing = timeLabel.replace('{n}', `${range} ${units}`);
    const points = (from === 'age' ? label.ageTo : label.fromTo)
      .replace('{from}', label[from]).replace('{to}', label[to]);
    section.append(element('p', points), element('strong', timing));
    if (example) section.append(element('p', label.example.replace('{name}', label[example] ?? example)));
    section.append(element('p', label.conditions));
    return section;
  }

  function showDetails(plant) {
    selected = plant;
    const article = element('article', null, 'detail');
    article.dataset.group = plant.group;
    const top = element('div', null, 'detail-top');
    const copy = element('div');
    const title = element('h2', name(plant));
    title.id = 'detail-title';
    copy.append(title, element('i', plant.latin), element('p', description(plant)));
    top.append(plantImage(plant, name(plant)), copy);
    const stats = element('dl', null, 'metrics');
    const entries = {
      light: label(plant.light), soil: label(plant.soil), difficulty: label(plant.difficulty),
      waterInterval: days(plant.waterDays), feedInterval: days(plant.nutrientDays),
      waterAmount: `${number(plant.waterPerDl * 1000)} ml`,
      potVolume: `${number(plant.typicalSoilDl / 10)} l`,
      acidity: plant.acidity ? label(plant.acidity) : plant.ph,
    };
    for (const [key, value] of Object.entries(entries)) {
      if (!value) continue;
      const metric = element('div');
      metric.append(element('dt', t(key)), element('dd', value));
      stats.append(metric);
    }
    article.append(top, growthPanel(plant), stats, element('p', t('intervalHelp')));
    if (plant.use) {
      article.append(element('h3', t('use')), element('p',
        reference.uses[plant.use]?.[language] ?? uses[plant.use][language]));
    }
    if (plant.problems.length) {
      const items = element('ul');
      for (const item of plant.problems) {
        const [title, advice] = reference.problems[item]?.[language] ?? problems[item][language];
        const line = element('li');
        line.append(element('strong', title), document.createTextNode(`. ${advice}`));
        items.append(line);
      }
      article.append(element('h3', t('problems')), items);
    }
    details.replaceChildren(article);
    if (!dialog.open) {
      dialog.showModal();
      dialog.scrollTop = 0;
    }
  }

  function card(plant) {
    const button = element('button', null, 'plant-card');
    button.type = 'button';
    button.dataset.group = plant.group;
    button.dataset.plant = plant.id;
    const image = plantImage(plant, '');
    image.loading = 'lazy';
    const copy = element('span', null, 'card-text');
    copy.append(element('strong', name(plant)), element('small', plant.latin));
    button.append(image, copy);
    return button;
  }

  function render(focusFirstAdded = false) {
    const previousCount = grid.childElementCount;
    const collator = new Intl.Collator(languages[language], { sensitivity: 'base' });
    const query = simplify(search.value.trim()).split(/\s+/).filter(Boolean);
    const items = indexed.filter(item => (group === 'all' || group === item.plant.group) &&
      query.every(word => item.search.includes(word))).map(item => item.plant);
    const effort = { diff_easy: 0, diff_medium: 1, diff_hard: 2 };
    items.sort((a, b) => (sort.value === 'easy' ? effort[a.difficulty] - effort[b.difficulty] : 0) ||
      collator.compare(name(a), name(b)));
    const visible = items.slice(0, limit);
    count.textContent = items.length ? t('results', { shown: number(visible.length), total: number(items.length) }) : t('empty');
    const cards = visible.map(card);
    grid.replaceChildren(...cards);
    more.hidden = limit >= items.length;
    if (focusFirstAdded) cards[previousCount]?.focus();
  }

  function reset() { limit = pageSize; render(); }
  for (const key of groups) {
    const button = element('button', t(key), 'filter');
    button.type = 'button';
    button.addEventListener('click', () => { group = key; limit = pageSize; refresh(); });
    filterButtons.set(key, button);
    filters.append(button);
  }
  const byId = new Map(plants.map(plant => [plant.id, plant]));
  grid.addEventListener('click', event => {
    const button = event.target.closest('[data-plant]');
    if (button) showDetails(byId.get(button.dataset.plant));
  });
  dialog.addEventListener('close', () => { selected = null; });
  search.addEventListener('input', reset);
  sort.addEventListener('change', reset);
  more.addEventListener('click', () => { limit += pageSize; render(true); });

  function refresh() {
    for (const [key, button] of filterButtons) {
      button.textContent = t(key);
      button.setAttribute('aria-pressed', String(group === key));
    }
    render();
    if (selected) showDetails(selected);
  }
  return refresh;
}

if (document.querySelector('#plant-grid')) catalogRefresh = catalog();
localize();
