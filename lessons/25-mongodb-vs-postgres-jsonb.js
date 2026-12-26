window.DB_LESSONS['25-mongodb-vs-postgres-jsonb'] = {
  lead: 'Половина команд, ставящих MongoDB рядом с PostgreSQL, на самом деле решает задачу, которую закрывает одна колонка JSONB с индексом GIN. Но обратный фанатизм тоже опасен: на частых точечных обновлениях больших документов и многошардовых коллекциях у Postgres есть реальные физические ограничения. Сравниваем PostgreSQL JSONB, MongoDB 8 и FerretDB/DocumentDB без мифов.',
  html: `
    <section class="lesson-section">
      <h2 id="jsonb-under-the-hood">Как устроен JSONB в PostgreSQL: бинарное дерево, TOAST и цена UPDATE</h2>
      <p>В PostgreSQL два типа для JSON: текстовый <code>json</code> (хранит исходную строку как есть, парсит заново на каждом запросе) и бинарный <strong><code>jsonb</code></strong>. При записи <code>jsonb</code> разбирает документ, удаляет пробелы и дубликаты ключей, сортирует ключи и сохраняет таблицу смещений. Поиск по ключу верхнего уровня идёт бинарным поиском за O(log N) без парсинга всего текста.</p>
      <p>Дальше включается механика страниц PostgreSQL (8 КБ). Если строка целиком превышает ~2 КБ, Postgres сжимает большие поля (pglz или LZ4) и при необходимости выносит их в отдельную таблицу <strong>TOAST</strong> (The Oversized-Attribute Storage Technique), оставляя в основной куче 18-байтный указатель. Это бережёт основную таблицу при сканировании метаданных, но создаёт главную слабость JSONB: <strong>любое изменение одного ключа внутри 100-килобайтного JSONB через <code>jsonb_set()</code> создаёт новую версию всей строки (MVCC) и перезаписывает TOAST-чанки целиком</strong>.</p>
      <p>Кликните по слоям на схеме ниже, чтобы сравнить физический путь документа в PostgreSQL JSONB, MongoDB WiredTiger и прокси-слое FerretDB / DocumentDB.</p>

      <div class="widget-card" id="jsonbPathWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Путь документа: PostgreSQL JSONB vs MongoDB WiredTiger vs FerretDB</div>
            <div class="widget-subtitle">Кликните по блоку, чтобы увидеть разницу в хранении, индексации и перезаписи</div>
          </div>
          <span class="badge badge-cobalt">Storage Comparison</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 250" role="img" aria-label="Сравнение пути документа в PostgreSQL JSONB+TOAST+GIN, MongoDB WiredTiger+Multikey и FerretDB/DocumentDB">
              <defs>
                <marker id="m25Arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="234" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">POSTGRESQL JSONB</text>

              <rect x="266" y="14" width="246" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="280" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">MONGODB 8 (WIREDTIGER)</text>

              <rect x="530" y="14" width="236" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="544" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">MONGO-СОВМЕСТИМЫЙ PG</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="131" y1="116" x2="131" y2="148" marker-end="url(#m25Arrow)" />
                <line class="svg-arrow" x1="389" y1="116" x2="389" y2="148" marker-end="url(#m25Arrow)" />
                <line class="svg-arrow" x1="648" y1="116" x2="648" y2="148" marker-end="url(#m25Arrow)" />
              </g>

              <g class="svg-node active" data-node="pg_toast" tabindex="0">
                <rect x="30" y="52" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="79" text-anchor="middle">Heap 8 КБ + TOAST (LZ4)</text>
                <text class="node-sub" x="131" y="98" text-anchor="middle">MVCC копирует JSONB целиком</text>
              </g>

              <g class="svg-node" data-node="pg_gin" tabindex="0">
                <rect x="30" y="150" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="177" text-anchor="middle">GIN jsonb_path_ops</text>
                <text class="node-sub" x="131" y="196" text-anchor="middle">инвертированный индекс путей</text>
              </g>

              <g class="svg-node" data-node="mongo_bson" tabindex="0">
                <rect x="284" y="52" width="210" height="62" rx="10" />
                <text class="node-label" x="389" y="79" text-anchor="middle">WiredTiger BSON Page</text>
                <text class="node-sub" x="389" y="98" text-anchor="middle">обновление полей + oplog дельта</text>
              </g>

              <g class="svg-node" data-node="mongo_idx" tabindex="0">
                <rect x="284" y="150" width="210" height="62" rx="10" />
                <text class="node-label" x="389" y="177" text-anchor="middle">B-Tree / Multikey / Wildcard</text>
                <text class="node-sub" x="389" y="196" text-anchor="middle">диапазоны и сортировка по полям</text>
              </g>

              <g class="svg-node" data-node="ferret" tabindex="0">
                <rect x="546" y="52" width="204" height="62" rx="10" />
                <text class="node-label" x="648" y="79" text-anchor="middle">FerretDB / DocumentDB</text>
                <text class="node-sub" x="648" y="98" text-anchor="middle">wire-протокол Mongo → PG</text>
              </g>

              <g class="svg-node" data-node="pg_ext" tabindex="0">
                <rect x="546" y="150" width="204" height="62" rx="10" />
                <text class="node-label" x="648" y="177" text-anchor="middle">BSON-расширение в PG</text>
                <text class="node-sub" x="648" y="196" text-anchor="middle">Apache 2.0 / MIT без SSPL</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="jsonbPathInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="indexing-battle">Битва индексов: GIN jsonb_path_ops против Multikey и B-Tree</h2>
      <p>Непонимание индексов — главная причина разочарования в JSONB. Разработчик создаёт обычный <code>CREATE INDEX ON products USING gin (attrs)</code> и ждёт, что запрос <code>WHERE (attrs-&gt;&gt;'price')::numeric BETWEEN 100 AND 500 ORDER BY (attrs-&gt;&gt;'rating')::numeric DESC</code> полетит. Но <strong>GIN не поддерживает диапазоны (<code>&lt;</code>, <code>&gt;</code>, <code>BETWEEN</code>) и сортировку</strong>: он умеет проверять только точное вхождение (<code>@&gt;</code>) и наличие ключа (<code>?</code>).</p>
      <p>В реальном PostgreSQL документную таблицу индексируют гибридно: стабильные поля для диапазонов и сортировки (цена, категория, дата) выносят в обычные колонки или expression B-Tree индексы, а произвольные фасетные атрибуты (цвет, размер, 400 характеристик товара) покрывают компактным <code>GIN (attrs jsonb_path_ops)</code>:</p>

<pre><code>-- Гибридная схема PostgreSQL: 90% скорости реляционной таблицы + гибкость документа
CREATE TABLE products (
  id          bigint PRIMARY KEY,
  category_id int NOT NULL,
  price_cents int NOT NULL,
  attrs       jsonb NOT NULL
);

-- Диапазоны и сортировка идут по B-Tree
CREATE INDEX idx_products_cat_price ON products (category_id, price_cents);

-- Произвольные фильтры @&gt; идут по компактному GIN (в 2-3x меньше jsonb_ops)
CREATE INDEX idx_products_attrs_path ON products USING gin (attrs jsonb_path_ops);

-- Запрос использует BitmapAnd из двух индексов
SELECT id, price_cents, attrs-&gt;&gt;'brand'
FROM products
WHERE category_id = 12
  AND price_cents BETWEEN 5000 AND 15000
  AND attrs @&gt; '{"brand": "Sony", "wireless": true}';</code></pre>

      <p>В MongoDB <strong>Multikey-индексы</strong> и <strong>Compound-индексы</strong> на базе B-Tree умеют одновременно фильтровать по вложенным полям, проверять диапазоны, сортировать и делать Index-Only Scan (Covered Query), а <strong>Wildcard-индекс</strong> покрывает неизвестные заранее пути. При этом на частых вставках <code>GIN</code> в Postgres страдает от <code>fastupdate</code> (переполнение pending list даёт случайные спайки записи), тогда как B-Tree в MongoDB обновляется предсказуемее, но требует явного проектирования под каждый запрос.</p>
    </section>

    <section class="lesson-section">
      <h2 id="update-cost-simulator">Лаборатория: когда PostgreSQL JSONB уступает MongoDB</h2>
      <p>Проверьте экономику хранения и обновления документов на четырёх реальных профилях или задайте свои параметры. Обратите внимание, как резко меняется расклад, когда размер обновляемого документа переваливает за порог TOAST и доля частых точечных изменений растёт.</p>

      <div class="widget-card" id="docDuelSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор дуэли: PostgreSQL JSONB vs MongoDB 8 vs FerretDB</div>
            <div class="widget-subtitle">Оценка усиления записи, нагрузки от JOIN и оправданности отдельной документной БД</div>
          </div>
          <span class="badge badge-accent">Head-to-Head Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="docPresets">
            <button type="button" class="preset-btn active" data-preset="catalog">Каталог товаров (JSONB + фильтры)</button>
            <button type="button" class="preset-btn" data-preset="cms">Крупные документы + частые правки</button>
            <button type="button" class="preset-btn" data-preset="saas">B2B SaaS с JOIN и биллингом</button>
            <button type="button" class="preset-btn" data-preset="global">Шардированный кластер 15 ТБ</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Средний размер документа (КБ)</span>
                <span class="calc-field-val" id="ddSizeVal">4 КБ</span>
              </span>
              <input type="range" id="ddSizeInput" min="1" max="128" step="1" value="4" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля точечных UPDATE внутри документа</span>
                <span class="calc-field-val" id="ddUpdVal">15%</span>
              </span>
              <input type="range" id="ddUpdInput" min="0" max="90" step="5" value="15" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля запросов со сквозными JOIN / ACID</span>
                <span class="calc-field-val" id="ddJoinVal">55%</span>
              </span>
              <input type="range" id="ddJoinInput" min="0" max="90" step="5" value="55" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Прогноз объёма данных (ТБ)</span>
                <span class="calc-field-val" id="ddTbVal">1.5 ТБ</span>
              </span>
              <input type="range" id="ddTbInput" min="1" max="40" step="1" value="3" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Усиление записи PG (TOAST + WAL)</div>
              <div class="metric-value" id="ddPgAmp">4.5×</div>
              <div class="metric-hint" id="ddPgHint">Перезапись JSONB при UPDATE</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Режим хранения в Postgres</div>
              <div class="metric-value" id="ddToastMode">TOAST (LZ4)</div>
              <div class="metric-hint" id="ddToastHint">Порог выноса: ~2 КБ</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Налог на вторую БД</div>
              <div class="metric-value" id="ddTax">Ощутимый</div>
              <div class="metric-hint" id="ddTaxHint">CDC, бэкапы, онколл</div>
            </div>
          </div>

          <div class="bar-rows" id="ddBars"></div>
          <div class="calc-verdict" id="ddVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="sharding-and-ecosystem">Шардинг, Change Streams и лицензионный расклад</h2>
      <p>Если отбросить маркетинговые бенчмарки (где EnterpriseDB и MongoDB годами подбирают удобные друг другу запросы), реальные инженерные различия сводятся к пяти пунктам:</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Критерий</th>
              <th>PostgreSQL 17/18 (JSONB)</th>
              <th>MongoDB 8 (WiredTiger)</th>
              <th>FerretDB / DocumentDB (PG)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Обновление 1 поля в 50 КБ доке</strong></td>
              <td>Полная копия JSONB в MVCC + TOAST bloat + переиндексация GIN</td>
              <td>Дельта в oplog, компактное обновление в WiredTiger, богатые операторы массивов (<code>$push</code>, <code>$pull</code>, <code>$[...]</code>)</td>
              <td>Под капотом механика PostgreSQL (оптимизирована в DocumentDB через BSON-тип)</td>
            </tr>
            <tr>
              <td><strong>Сквозные JOIN и аналитика</strong></td>
              <td>Полноценный SQL-оптимизатор, оконные функции, CTE, внешние ключи</td>
              <td><code>$lookup</code> (слабее SQL-оптимизатора, дорог на шардах)</td>
              <td>Можно читать те же данные напрямую через SQL в Postgres</td>
            </tr>
            <tr>
              <td><strong>Горизонтальный шардинг</strong></td>
              <td>Через Citus или ручное шардирование приложения</td>
              <td>Встроенный из коробки: <code>mongos</code>, балансировщик чанков, zone sharding</td>
              <td>Через расширение Citus (как в DocumentDB)</td>
            </tr>
            <tr>
              <td><strong>Потоки изменений (CDC)</strong></td>
              <td>Logical Replication (WAL) + Debezium</td>
              <td>Нативные <strong>Change Streams</strong> поверх oplog прямо в драйвере</td>
              <td>Через механизмы Postgres / слои совместимости</td>
            </tr>
            <tr>
              <td><strong>Лицензия</strong></td>
              <td>PostgreSQL License (пермиссивная, без ограничений)</td>
              <td>SSPL (не OSI Open Source)</td>
              <td>Apache 2.0 (FerretDB) / MIT (Microsoft DocumentDB)</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="callout callout-trap">
        <div class="callout-title">Ловушка бенчмарков «Mongo быстрее Postgres» и наоборот</div>
        <p>В бенчмарке MongoDB обычно гоняют массовые точечные обновления глубоко вложенных массивов в 30-килобайтных документах без <code>JOIN</code> — там PostgreSQL действительно захлёбывается в TOAST и <code>VACUUM</code>. В бенчмарках Postgres берут компактные документы до 1 КБ, добавляют <code>JOIN</code> со справочниками и аналитический <code>GROUP BY</code> — и MongoDB проигрывает в разы. Тестируйте строго свой профиль чтения, записи и размера документа.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="ferretdb-and-migration">FerretDB, DocumentDB и выбор архитектуры на практике</h2>
      <p>В 2024–2026 годах появилось третье крыло в этой дуэли: <strong>FerretDB 2.0</strong> на базе открытого расширения <strong>Microsoft DocumentDB</strong> (лицензия MIT) для PostgreSQL. Это прокси и нативный BSON-движок внутри Postgres, позволяющий существующим приложениям с MongoDB-драйверами работать поверх PostgreSQL без переписывания кода и без лицензии SSPL.</p>
      <p>Переключите вкладки ниже, чтобы увидеть честные критерии выбора между четырьмя стратегиями.</p>

      <div class="widget-card" id="docContendersTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Матрица выбора: какую стратегию брать в продакшен</div>
            <div class="widget-subtitle">Четыре реальных пути для команд в 2026 году</div>
          </div>
          <span class="badge badge-violet">Decision Matrix</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="pg">PostgreSQL JSONB</button>
            <button type="button" class="tab-btn" data-tab="mongo">MongoDB 8</button>
            <button type="button" class="tab-btn" data-tab="ferret">FerretDB / DocumentDB</button>
            <button type="button" class="tab-btn" data-tab="migrate">Переезд Mongo → PG</button>
          </div>

          <div class="tab-panel active" data-panel="pg">
            <p><strong>Выбор по умолчанию (~80% задач).</strong> Берите PostgreSQL, если у вас уже есть реляционное ядро (пользователи, заказы, биллинг), документы компактны (до 4–8 КБ) или редко обновляются целиком, а база помещается на один мощный сервер (до 5–10 ТБ).</p>
            <p>Выносите фильтруемые поля верхнего уровня в обычные колонки, а переменный «хвост» атрибутов складывайте в <code>jsonb</code> с <code>GIN jsonb_path_ops</code>. Сэкономите месяцы эксплуатации и избавитесь от CDC-рассинхрона.</p>
          </div>

          <div class="tab-panel" data-panel="mongo">
            <p><strong>Оправдана в ~20% сценариев.</strong> Берите MongoDB 8, если документы — главная сущность продукта, они крупные (10–200 КБ) и постоянно мутируют по вложенным массивам, нужен встроенный горизонтальный шардинг (10–100 ТБ) с geo-зонированием, нативные Change Streams или глобальный managed-кластер Atlas, а сложные реляционные <code>JOIN</code> вам не нужны.</p>
          </div>

          <div class="tab-panel" data-panel="ferret">
            <p><strong>Прагматичный мост.</strong> Подходит, если нужно избавиться от лицензионных рисков SSPL или консолидировать инфраструктуру на PostgreSQL, но переписывать сотни запросов legacy-приложения с Mongo-драйвера на SQL слишком дорого. Помните о границах: прокси добавляет задержку и не воспроизводит на 100% все редкие операторы Aggregation Pipeline и тонкости шардинга MongoDB.</p>
          </div>

          <div class="tab-panel" data-panel="migrate">
            <p><strong>Как переезжают без простоя:</strong> 1) фиксируют <code>$jsonSchema</code> в MongoDB и чистят грязные типы данных; 2) поднимают гибридную схему в Postgres (колонки + <code>jsonb</code>); 3) запускают непрерывный бэкфилл и стрим изменений из MongoDB Change Streams в Postgres; 4) включают теневые чтения (shadow reads) со сверкой хэшей и только после нуля расхождений переводят запись на PostgreSQL.</p>
          </div>
        </div>
      </div>

      <h3>Три типичные ошибки при работе с JSONB и миграции</h3>
      <div class="accordion-list" id="jsonbTrapsAccordion">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ошибка 1. Сложить всю таблицу в одну колонку data jsonb</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Когда в <code>jsonb</code> заталкивают даже стабильные поля вроде <code>user_id</code>, <code>created_at</code> и <code>status</code>, планировщик PostgreSQL теряет гистограммы статистики (<code>pg_stats</code>) по этим полям, ошибается в оценке кардинальности в 10–100× и выбирает плохие планы для <code>JOIN</code>. Всё, что есть у 90% строк и участвует в фильтрах/сортировке, должно жить в обычных типизированных колонках.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ошибка 2. Забыть про GIN fastupdate и получить скачки записи</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>По умолчанию GIN копит свежие записи в буфере <code>pending list</code> (до <code>gin_pending_list_limit = 4 МБ</code>). Как только буфер переполняется, случайный клиентский <code>INSERT</code> или <code>UPDATE</code> вынужден в одиночку сбрасывать накопленные ключи в основное дерево GIN — и его задержка подскакивает с 3 мс до 400 мс. На таблицах с высокой записью ставят <code>fastupdate = off</code> либо регулярно чистят список через Autovacuum.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ошибка 3. Прямой перенос вложенных массивов без учёта TOAST bloat</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если в MongoDB документ содержал быстрорастущий массив истории (например, 50 КБ JSON), прямое копирование в колонку <code>jsonb</code> в PostgreSQL с частыми <code>jsonb_set()</code> убьёт диск через WAL и TOAST bloat. При переезде такие массивы выносят в дочернюю реляционную таблицу с внешним ключом, где вставка одной строки весит сотни байт вместо десятков килобайт.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев дуэли</h2>
      <p>Проверьте, где PostgreSQL JSONB закрывает задачу чище, а где физика работает в пользу MongoDB.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: гибридная схема для каталога маркетплейса</div>
        <p>У маркетплейса 2 млн товаров в 500 категориях, общие поля — <code>id</code>, <code>seller_id</code>, <code>category_id</code>, <code>price</code>, <code>stock</code>, плюс от 5 до 60 переменных характеристик в зависимости от категории. Запишите в заметки SQL-схему таблицы PostgreSQL (что вынести в колонки, что в <code>jsonb</code>, какие индексы создать) и сформулируйте три измеримых условия, при которых вы пересмотрели бы решение в пользу MongoDB.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>PostgreSQL Documentation — JSON Types &amp; JSONB Indexing</strong> — спецификация бинарного формата JSONB, различия <code>jsonb_ops</code> и <code>jsonb_path_ops</code>, поведение TOAST.</li>
        <li><strong>FerretDB &amp; Microsoft DocumentDB Open Source Architecture</strong> — устройство нативного BSON-расширения поверх PostgreSQL под лицензиями Apache 2.0 / MIT.</li>
        <li><strong>EnterpriseDB &amp; MongoDB Benchmarks — критический разбор методик</strong> — примеры того, как размер документа, частота UPDATE и наличие JOIN переворачивают результаты сравнительных тестов.</li>
      </ul>
    </section>
  `,
  mount(rootEl, helpers) {
    function pluralRu(n, forms) {
      const abs = Math.abs(Math.round(n)) % 100;
      const last = abs % 10;
      if (abs > 10 && abs < 20) return forms[2];
      if (last > 1 && last < 5) return forms[1];
      if (last === 1) return forms[0];
      return forms[2];
    }

    /* 1. Interactive Storage Comparison Diagram */
    const pathNodesInfo = {
      pg_toast: {
        title: 'PostgreSQL Heap (8 КБ) + TOAST',
        badge: 'Порог TOAST: ~2 КБ',
        desc: 'Пока JSONB-документ умещается в ~2 КБ, он лежит прямо на странице таблицы. Более крупные документы сжимаются (LZ4/pglz) и режутся на чанки в таблице TOAST. При обновлении одного ключа MVCC создаёт новую версию строки и переписывает весь JSONB.',
        leftLabel: 'Сильная сторона',
        leftVal: 'Полные ACID-транзакции и JOIN со всеми реляционными таблицами в одном движке, нулевой рассинхрон данных.',
        rightLabel: 'Слабое место',
        rightVal: 'При 50–100 КБ документах и частых точечных UPDATE растёт объем WAL, TOAST bloat и нагрузка на Autovacuum.'
      },
      pg_gin: {
        title: 'GIN-индекс (jsonb_ops vs jsonb_path_ops)',
        badge: 'Инвертированный индекс',
        desc: 'jsonb_ops индексирует каждый ключ и значение по отдельности (поддерживает @>, ?, ?|, ?&), но весит много. jsonb_path_ops хэширует полный путь к значению: индекс в 2–3 раза компактнее и быстрее, но работает только с оператором вхождения @>.',
        leftLabel: 'Что не умеет GIN',
        leftVal: 'Диапазонные запросы (<, >, BETWEEN) и сортировку ORDER BY. Для них используют обычные колонки или expression B-Tree.',
        rightLabel: 'Тюнинг записи',
        rightVal: 'GIN копит новые записи в pending list (fastupdate=on); при сбросе возможны скачки latency записи — в high-write таблицах fastupdate часто отключают.'
      },
      mongo_bson: {
        title: 'WiredTiger BSON Page',
        badge: 'Document-native Engine',
        desc: 'Документ хранится в B-Tree WiredTiger со сжатием Snappy/Zstd на диске. MongoDB поддерживает богатые атомарные операторы модификации вложенных массивов ($push, $pull, arrayFilters) и записывает компактные дельты в oplog.',
        leftLabel: 'Где выигрывает',
        leftVal: 'Частые мутации крупных документов со сложной вложенностью, нативный шардинг по ключу и Change Streams из коробки.',
        rightLabel: 'Цена выбора',
        rightVal: 'Имена полей дублируются в каждом документе в RAM, лицензия SSPL, слабые кросс-коллекционные JOIN.'
      },
      mongo_idx: {
        title: 'MongoDB Compound, Multikey и Wildcard индексы',
        badge: 'B-Tree для документов',
        desc: 'Один составной B-Tree индекс в MongoDB покрывает равенство, сортировку и диапазон (правило ESR: Equality, Sort, Range) по вложенным полям и элементам одного массива (Multikey).',
        leftLabel: 'Wildcard-индекс',
        leftVal: 'Позволяет индексировать произвольные атрибуты под путём "attrs.$**" без ручного перечисления всех ключей.',
        rightLabel: 'Ограничение',
        rightVal: 'Нельзя объединить два поля-массива в одном составном индексе; Wildcard-индексы хуже поддерживают составные запросы.'
      },
      ferret: {
        title: 'FerretDB + Wire Protocol MongoDB',
        badge: 'Apache 2.0 прокси',
        desc: 'Принимает запросы стандартных драйверов MongoDB (Go, Python, Node.js, Java) и транслирует их в операции над PostgreSQL с расширением DocumentDB.',
        leftLabel: 'Зачем нужен',
        leftVal: 'Уход от лицензии SSPL и счетов Atlas с сохранением существующего клиентского кода и привычной операционки Postgres.',
        rightLabel: 'Ограничения',
        rightVal: 'Не 100% паритет с редкими стадиями Aggregation Pipeline и дополнительный сетевой слой прокси.'
      },
      pg_ext: {
        title: 'Microsoft DocumentDB (расширение PG)',
        badge: 'MIT · Нативный BSON',
        desc: 'Открытое расширение PostgreSQL на C, добавляющее нативный тип BSON, специализированные индексы и ядро выполнения документных запросов прямо внутри процесса Postgres.',
        leftLabel: 'Плюс перед чистым SQL-транслятором',
        leftVal: 'Сохраняет точные типы BSON (Int32/Int64/Decimal128/ObjectId/Date) и убирает лишнюю конвертацию JSONB на каждом шаге.',
        rightLabel: 'Масштабирование',
        rightVal: 'Для горизонтального роста опирается на Citus и экосистему PostgreSQL.'
      }
    };

    const pathInspector = rootEl.querySelector('#jsonbPathInspector');
    const pathNodes = rootEl.querySelectorAll('#jsonbPathWidget .svg-node');

    function selectPathNode(key) {
      const d = pathNodesInfo[key] || pathNodesInfo.pg_toast;
      pathNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === key));
      pathInspector.innerHTML = `
        <div class="inspector-head">
          <div class="inspector-title">${d.title}</div>
          <span class="badge badge-accent">${d.badge}</span>
        </div>
        <p style="margin: 0;">${d.desc}</p>
        <div class="inspector-grid">
          <div class="inspector-cell">
            <div class="inspector-cell-label">${d.leftLabel}</div>
            <div>${d.leftVal}</div>
          </div>
          <div class="inspector-cell">
            <div class="inspector-cell-label">${d.rightLabel}</div>
            <div>${d.rightVal}</div>
          </div>
        </div>
      `;
    }

    pathNodes.forEach((node) => {
      node.addEventListener('click', () => selectPathNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectPathNode(node.dataset.node);
        }
      });
    });
    selectPathNode('pg_toast');

    /* 2. Document Duel Simulator */
    const presets = {
      catalog: { size: 4, upd: 15, join: 55, tb: 3 },
      cms: { size: 64, upd: 75, join: 10, tb: 8 },
      saas: { size: 2, upd: 20, join: 80, tb: 2 },
      global: { size: 24, upd: 55, join: 10, tb: 30 }
    };

    const sizeInput = rootEl.querySelector('#ddSizeInput');
    const updInput = rootEl.querySelector('#ddUpdInput');
    const joinInput = rootEl.querySelector('#ddJoinInput');
    const tbInput = rootEl.querySelector('#ddTbInput');

    const sizeVal = rootEl.querySelector('#ddSizeVal');
    const updVal = rootEl.querySelector('#ddUpdVal');
    const joinVal = rootEl.querySelector('#ddJoinVal');
    const tbVal = rootEl.querySelector('#ddTbVal');

    const pgAmpEl = rootEl.querySelector('#ddPgAmp');
    const pgHintEl = rootEl.querySelector('#ddPgHint');
    const toastModeEl = rootEl.querySelector('#ddToastMode');
    const toastHintEl = rootEl.querySelector('#ddToastHint');
    const taxEl = rootEl.querySelector('#ddTax');
    const taxHintEl = rootEl.querySelector('#ddTaxHint');
    const barsEl = rootEl.querySelector('#ddBars');
    const verdictEl = rootEl.querySelector('#ddVerdict');
    const presetBtns = rootEl.querySelectorAll('#docPresets .preset-btn');

    function clamp(v, lo, hi) {
      return Math.max(lo, Math.min(hi, v));
    }

    function updateDuelSim() {
      const docKB = Number(sizeInput.value);
      const updPct = Number(updInput.value);
      const joinPct = Number(joinInput.value);
      const tb = Number(tbInput.value) / 2; // 0.5 .. 20 TB

      sizeVal.textContent = `${docKB} КБ`;
      updVal.textContent = `${updPct}%`;
      joinVal.textContent = `${joinPct}%`;
      tbVal.textContent = `${tb.toFixed(1)} ТБ`;

      const isToast = docKB > 2;
      toastModeEl.textContent = isToast ? 'TOAST (LZ4)' : 'Inline в Heap';
      toastHintEl.textContent = isToast ? 'Полная перезапись чанков при UPDATE' : 'Умещается на основной странице 8 КБ';

      // Rough write amplification when changing 128 bytes inside docKB in Postgres
      const pgWriteAmp = isToast
        ? Math.max(4, Math.round((docKB * 0.65 + 2) * (1 + updPct / 100)))
        : Math.max(2, Math.round(2.5 + updPct / 30));

      pgAmpEl.textContent = `${pgWriteAmp}×`;
      pgHintEl.textContent = pgWriteAmp >= 25 ? 'Сильное давление на WAL и Vacuum' : 'Приемлемое усиление записи';

      const secondDbTax = tb <= 6 && joinPct >= 30 ? 'Высокий' : tb > 10 ? 'Окупается' : 'Средний';
      taxEl.textContent = secondDbTax;
      taxHintEl.textContent = secondDbTax === 'Высокий' ? 'Проще оставить всё в одном PG' : 'Масштаб оправдывает отдельный кластер';

      const pgScore = clamp(
        Math.round(
          90 +
            joinPct * 0.25 -
            Math.max(0, docKB - 4) * (updPct / 100) * 0.72 -
            Math.max(0, tb - 6) * 2.6
        ),
        14,
        97
      );

      const mongoScore = clamp(
        Math.round(
          54 +
            Math.min(28, docKB * 0.35) * (updPct / 70) +
            Math.min(24, tb * 1.4) -
            joinPct * 0.42
        ),
        18,
        96
      );

      const ferretScore = clamp(
        Math.round(
          64 +
            joinPct * 0.14 -
            Math.max(0, docKB - 8) * (updPct / 100) * 0.62 -
            Math.max(0, tb - 8) * 2.1
        ),
        20,
        88
      );

      const candidates = [
        { name: 'PostgreSQL JSONB', score: pgScore, note: pgScore >= 72 ? 'один стек, полный SQL' : 'риск TOAST / шардинга' },
        { name: 'MongoDB 8', score: mongoScore, note: mongoScore >= 72 ? 'сильные мутации + шардинг' : 'лишний кластер + SSPL' },
        { name: 'FerretDB / DocumentDB', score: ferretScore, note: 'Mongo API поверх PG' }
      ];

      barsEl.innerHTML = candidates
        .map((c) => {
          const cls = c.score >= 72 ? 'bar-fill-ok' : c.score >= 48 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${c.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${c.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${c.score}/100</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (pgScore >= mongoScore + 8) {
        verdict = `<strong>Выигрывает PostgreSQL JSONB (${pgScore}/100):</strong> на документах по ${docKB} КБ с ${joinPct}% реляционных связей и объёмом ${tb.toFixed(1)} ТБ отдельная MongoDB не окупает налог на вторую БД. Вынесите частые фильтры в обычные колонки, а переменные атрибуты оставьте в <code>jsonb</code> + <code>GIN jsonb_path_ops</code>.`;
      } else if (mongoScore >= pgScore + 8) {
        verdict = `<strong>Выигрывает MongoDB 8 (${mongoScore}/100):</strong> крупные мутирующие документы (${docKB} КБ при ${updPct}% UPDATE) и объём ${tb.toFixed(1)} ТБ бьют в TOAST bloat и одноузловой потолок Postgres. При низкой доле <code>JOIN</code> (${joinPct}%) нативный документный движок и шардинг MongoDB оправданы.`;
      } else {
        verdict = `<strong>Пограничная зона (PG ${pgScore} vs Mongo ${mongoScore}):</strong> решают операционные факторы команды. Если в компании уже есть сильная экспертиза PostgreSQL — проверьте гибридную схему или FerretDB/DocumentDB; если нужен быстрый горизонтальный шардинг документов — берите MongoDB 8.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [sizeInput, updInput, joinInput, tbInput].forEach((el) => {
      el.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateDuelSim();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        sizeInput.value = p.size;
        updInput.value = p.upd;
        joinInput.value = p.join;
        tbInput.value = p.tb;
        updateDuelSim();
      });
    });
    updateDuelSim();

    /* 3. Contenders Tabs */
    const tabBtns = rootEl.querySelectorAll('#docContendersTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#docContendersTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 3b. JSONB Traps Accordion */
    rootEl.querySelectorAll('#jsonbTrapsAccordion .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 4. Quiz (6 questions, answers evenly spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Вы храните 80-килобайтный JSONB-профиль активности в PostgreSQL и 40 раз в секунду обновляете одно поле last_seen внутри этого документа через jsonb_set(). Какое последствие проявится первым?',
        options: [
          'PostgreSQL перепишет только изменённые 16 байт на диске благодаря формату JSONB.',
          'Каждое обновление скопирует весь 80 КБ документ в TOAST и WAL, быстро раздувая таблицу и перегружая Autovacuum.',
          'GIN-индекс автоматически отключится до ручного REINDEX.',
          'Запрос упадёт с ошибкой превышения лимита 16 МБ.'
        ],
        answer: 1,
        explanation: 'PostgreSQL MVCC не умеет патчить отдельный ключ JSONB на месте: вся новая версия строки и её TOAST-чанки записываются заново. Поле last_seen нужно выносить в обычную колонку.'
      },
      {
        q: '2. Для таблицы товаров в PostgreSQL создан индекс USING gin (attrs jsonb_path_ops). Какой запрос сможет эффективно использовать этот индекс?',
        options: [
          'WHERE attrs @> \'{"brand": "Bosch", "voltage": 18}\'',
          'WHERE (attrs->>\'price\')::int BETWEEN 1000 AND 5000',
          'WHERE attrs ? \'warranty\'',
          'ORDER BY (attrs->>\'rating\')::numeric DESC LIMIT 20'
        ],
        answer: 0,
        explanation: 'Класс операторов jsonb_path_ops компактнее обычного jsonb_ops в 2–3 раза, но поддерживает только оператор вхождения @> (и JSONPath @@/@?). Для ? нужен jsonb_ops, а для диапазонов и ORDER BY — B-Tree.'
      },
      {
        q: '3. В каком сценарии выделенный кластер MongoDB действительно даёт весомое преимущество перед PostgreSQL JSONB?',
        options: [
          'Стартап с 50k пользователей, где нужно хранить настройки интерфейса рядом с таблицей подписок.',
          'Финтех-леджер со строгими межтабличными транзакциями и сложной отчётностью.',
          'Хранилище на 25 ТБ крупных вложенных документов с частыми операциями над массивами, где нужен встроенный шардинг и почти нет сквозных JOIN.',
          'Сервис справочников на 20 ГБ, где разработчики не хотят писать SQL-миграции.'
        ],
        answer: 2,
        explanation: 'Сильная территория MongoDB — большие объёмы мутирующих документов, нативный горизонтальный шардинг и работа со сложными вложенными структурами без реляционных JOIN.'
      },
      {
        q: '4. Чем json отличается от jsonb в PostgreSQL при хранении и чтении?',
        options: [
          'json автоматически индексируется через GIN, а jsonb — нет.',
          'jsonb сжимает текст через gzip, поэтому его нельзя редактировать.',
          'json хранит только плоские объекты без вложенных массивов.',
          'json хранит точную копию входного текста и парсит её заново при каждом запросе; jsonb хранит разобранное бинарное дерево с поддержкой GIN и быстрого поиска по ключам.'
        ],
        answer: 3,
        explanation: 'Для прикладной работы почти всегда нужен jsonb; текстовый json оправдан лишь там, где требуется побайтово сохранить порядок ключей, пробелы или дубликаты.'
      },
      {
        q: '5. Какую практическую задачу решают FerretDB 2.0 и расширение Microsoft DocumentDB для PostgreSQL?',
        options: [
          'Позволяют запускать приложения с клиентским протоколом MongoDB поверх PostgreSQL под пермиссивными лицензиями (Apache 2.0 / MIT) без переписывания всех запросов на SQL.',
          'Заменяют движок WiredTiger внутри официального сервера MongoDB Enterprise.',
          'Ускоряют сетевую репликацию MongoDB Atlas между континентами.',
          'Превращают PostgreSQL в колоночную OLAP-базу вместо ClickHouse.'
        ],
        answer: 0,
        explanation: 'Связка FerretDB + DocumentDB даёт MongoDB-совместимый wire-протокол и нативный тип BSON поверх PostgreSQL, снимая зависимость от лицензии SSPL.'
      },
      {
        q: '6. В гибридной таблице PostgreSQL (обычные колонки + колонка attrs jsonb) запросы фильтруют по category_id = 5, price BETWEEN 100 AND 300 и attrs @> \'{"color":"black"}\'. Как правильно построить индексы?',
        options: [
          'Сложить category_id и price внутрь JSONB и оставить один GIN-индекс на всю строку.',
          'Отключить TOAST для всей таблицы, чтобы ускорить сканирование.',
          'Создать составной B-Tree индекс (category_id, price) для фильтра и диапазона, и отдельный GIN (attrs jsonb_path_ops) для переменных атрибутов.',
          'Использовать только BRIN-индекс по колонке attrs.'
        ],
        answer: 2,
        explanation: 'B-Tree идеально обрабатывает равенство и диапазон, а GIN — вхождение по переменным атрибутам. Планировщик Postgres объединит их через BitmapAnd.'
      }
    ];

    const quizEl = rootEl.querySelector('#lessonQuiz');
    const userAnswers = new Map();

    function renderQuiz() {
      const answeredCount = userAnswers.size;
      let correctCount = 0;
      userAnswers.forEach((chosen, idx) => {
        if (chosen === quizData[idx].answer) correctCount += 1;
      });

      const itemsHTML = quizData
        .map((item, qIdx) => {
          const chosen = userAnswers.has(qIdx) ? userAnswers.get(qIdx) : null;
          const optsHTML = item.options
            .map((opt, oIdx) => {
              let cls = 'quiz-opt';
              if (chosen !== null) {
                if (oIdx === item.answer) cls += ' correct';
                else if (oIdx === chosen) cls += ' wrong';
              }
              return `<button type="button" class="${cls}" data-q="${qIdx}" data-o="${oIdx}" ${chosen !== null ? 'disabled' : ''}>${opt}</button>`;
            })
            .join('');

          const fbVisible = chosen !== null ? 'visible' : '';
          const fbPrefix =
            chosen === item.answer
              ? '<strong style="color: var(--emerald);">Верно.</strong> '
              : '<strong style="color: var(--rose);">Не совсем.</strong> ';

          return `
            <div class="quiz-item">
              <div class="quiz-q">${item.q}</div>
              <div class="quiz-options">${optsHTML}</div>
              <div class="quiz-feedback ${fbVisible}">${chosen !== null ? fbPrefix + item.explanation : ''}</div>
            </div>
          `;
        })
        .join('');

      quizEl.innerHTML = `
        ${itemsHTML}
        <div class="quiz-score-bar">
          <span>Отвечено: ${answeredCount} / ${quizData.length} · Верно: ${correctCount} ${pluralRu(correctCount, ['вопрос', 'вопроса', 'вопросов'])}</span>
          <button type="button" class="btn btn-sm btn-secondary" id="quizResetBtn">Сбросить тест</button>
        </div>
      `;

      quizEl.querySelectorAll('.quiz-opt').forEach((btn) => {
        btn.addEventListener('click', () => {
          const qIdx = Number(btn.dataset.q);
          const oIdx = Number(btn.dataset.o);
          if (userAnswers.has(qIdx)) return;
          userAnswers.set(qIdx, oIdx);
          renderQuiz();
        });
      });

      const resetBtn = quizEl.querySelector('#quizResetBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          userAnswers.clear();
          renderQuiz();
        });
      }
    }
    renderQuiz();

    /* 5. Practice Notes button */
    const notesBtn = rootEl.querySelector('#practiceNotesBtn');
    if (notesBtn) {
      notesBtn.addEventListener('click', () => {
        const globalNotesBtn = document.getElementById('notesToggleBtn');
        if (globalNotesBtn) globalNotesBtn.click();
        else if (helpers && helpers.showToast) helpers.showToast('Откройте заметки клавишей N');
      });
    }
  }
};
