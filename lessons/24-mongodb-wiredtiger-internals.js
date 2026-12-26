window.DB_LESSONS['24-mongodb-wiredtiger-internals'] = {
  lead: 'MongoDB давно перестала быть игрушечным хранилищем JSON из 2012 года: внутри работает зрелый движок WiredTiger с MVCC, сжатием, реплика-сетами на Raft-подобном протоколе и многодокументными транзакциями. Разбираем механику под капотом, лимит 16 МБ, гарантии Write/Read Concern и реальную цену отсутствия строгой схемы.',
  html: `
    <section class="lesson-section">
      <h2 id="wiredtiger-engine">WiredTiger изнутри: B-Tree, кэш в RAM и блочное сжатие</h2>
      <p>Начиная с MongoDB 3.2 (и безальтернативно в современных версиях 6–8), за хранение отвечает <strong>WiredTiger</strong>. В отличие от старого MMAPv1 с блокировками на всю базу, WiredTiger использует многоверсионность (MVCC), блокировки на уровне документа (document-level concurrency) и классический B-Tree на диске с копированием при записи (Copy-on-Write) во время контрольных точек.</p>
      <p>Память устроена в два этажа. Внутренний <strong>WiredTiger Cache</strong> (по умолчанию 50% от (RAM − 1 ГБ)) держит распакованные страницы B-Tree в формате, удобном для CPU. Вся оставшаяся оперативная память отдаётся <strong>OS Page Cache</strong>, где лежат уже сжатые блоки файлов (Snappy по умолчанию, Zstd для максимального сжатия, префиксное сжатие для индексов). Когда страница вытесняется из кэша WiredTiger, она сжимается и уходит на диск.</p>
      <p>Раз в 60 секунд WiredTiger снимает согласованный <strong>Checkpoint</strong> всех грязных страниц. Между чекпоинтами сохранность обеспечивает <strong>Journal</strong> (аналог WAL), который сбрасывается на диск с групповым коммитом. Кликните по компонентам схемы, чтобы увидеть детали каждого слоя.</p>

      <div class="widget-card" id="wtArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Архитектура узла MongoDB (WiredTiger + Replica Set)</div>
            <div class="widget-subtitle">Кликните по любому блоку, чтобы разобрать поток записи, сжатие и репликацию</div>
          </div>
          <span class="badge badge-cobalt">Engine Internals</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 250" role="img" aria-label="Схема WiredTiger: BSON, кэш и eviction, MVCC, Journal и Checkpoint, сжатые блоки и Oplog">
              <defs>
                <marker id="wt24Arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="234" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ПАМЯТЬ И MVCC</text>

              <rect x="266" y="14" width="246" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="280" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ДИСК WIREDTIGER</text>

              <rect x="530" y="14" width="236" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="544" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">РЕПЛИКА-СЕТ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="131" y1="116" x2="131" y2="148" marker-end="url(#wt24Arrow)" />
                <line class="svg-arrow" x1="234" y1="84" x2="282" y2="84" marker-end="url(#wt24Arrow)" />
                <line class="svg-arrow" x1="234" y1="180" x2="282" y2="180" marker-end="url(#wt24Arrow)" />
                <line class="svg-arrow" x1="496" y1="84" x2="544" y2="84" marker-end="url(#wt24Arrow)" />
                <line class="svg-arrow" x1="648" y1="116" x2="648" y2="148" marker-end="url(#wt24Arrow)" />
              </g>

              <g class="svg-node active" data-node="cache" tabindex="0">
                <rect x="30" y="52" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="79" text-anchor="middle">WiredTiger Cache</text>
                <text class="node-sub" x="131" y="98" text-anchor="middle">50% RAM · распакованный B-Tree</text>
              </g>

              <g class="svg-node" data-node="mvcc" tabindex="0">
                <rect x="30" y="150" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="177" text-anchor="middle">MVCC и History Store</text>
                <text class="node-sub" x="131" y="196" text-anchor="middle">снимки и цепочки версий</text>
              </g>

              <g class="svg-node" data-node="journal" tabindex="0">
                <rect x="284" y="52" width="210" height="62" rx="10" />
                <text class="node-label" x="389" y="79" text-anchor="middle">Journal (WAL) + fsync</text>
                <text class="node-sub" x="389" y="98" text-anchor="middle">групповой сброс · recovery</text>
              </g>

              <g class="svg-node" data-node="blocks" tabindex="0">
                <rect x="284" y="150" width="210" height="62" rx="10" />
                <text class="node-label" x="389" y="177" text-anchor="middle">Checkpoint + Snappy/Zstd</text>
                <text class="node-sub" x="389" y="196" text-anchor="middle">раз в 60 с · OS Page Cache</text>
              </g>

              <g class="svg-node" data-node="oplog" tabindex="0">
                <rect x="546" y="52" width="204" height="62" rx="10" />
                <text class="node-label" x="648" y="79" text-anchor="middle">local.oplog.rs</text>
                <text class="node-sub" x="648" y="98" text-anchor="middle">идемпотентный лог операций</text>
              </g>

              <g class="svg-node" data-node="secondaries" tabindex="0">
                <rect x="546" y="150" width="204" height="62" rx="10" />
                <text class="node-label" x="648" y="177" text-anchor="middle">Secondaries (Raft PV1)</text>
                <text class="node-sub" x="648" y="196" text-anchor="middle">w:majority · failover выборы</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="wtArchInspector"></div>
        </div>
      </div>

      <div class="callout callout-note">
        <div class="callout-title">Порог вытеснения кэша (Eviction Stall)</div>
        <p>В WiredTiger фоновые потоки начинают чистить грязные страницы при заполнении кэша на 5% dirty или 80% всего объёма. Если скорость записи выше скорости диска и доля грязных страниц достигает 20% (или общий кэш 95%), <strong>пользовательские потоки сами останавливаются и начинают заниматься eviction</strong>. На графиках это выглядит как внезапное замирание кластера на секунды.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="bson-and-16mb">BSON против JSON и почему лимит 16 МБ — это предохранитель</h2>
      <p>Внутри MongoDB хранит не текстовый JSON, а бинарный <strong>BSON</strong> (Binary JSON). В отличие от JSON, BSON содержит явные типы данных — <code>ObjectId</code> (12 байт с меткой времени), <code>Int32</code>, <code>Int64</code>, <code>Decimal128</code> (критично для денег), <code>Date</code>, <code>BinData</code> — и записывает длину каждого вложенного объекта и строки перед их содержимым. Это позволяет движку перепрыгивать ненужные поля при сканировании документа без полного текстового парсинга.</p>
      <p>У BSON есть обратная сторона: <strong>имена полей повторяются в каждом документе</strong>. В таблице PostgreSQL название колонки <code>shipping_address_postal_code</code> хранится один раз в системном каталоге <code>pg_attribute</code>; в MongoDB эта 28-байтная строка лежит в каждом из 50 млн документов (на диске её спасает Snappy/Zstd, а вот в распакованном WiredTiger Cache в RAM она съедает гигабайты).</p>
      <p>Максимальный размер одного документа ограничен <strong>16 МБ</strong>. Многие воспринимают это как технический недостаток, но по факту это защитный барьер: при любом изменении одного поля документ целиком десериализуется в память, модифицируется, попадает в буфер кэша и целиком (или крупной дельтой) уходит на диск и в сеть. Документ в 8–12 МБ, который обновляют 50 раз в секунду, гарантированно убьёт память, сеть и oplog задолго до достижения порога 16 МБ.</p>
    </section>

    <section class="lesson-section">
      <h2 id="embedding-vs-referencing">Embedding против Referencing: четыре шаблона схемы</h2>
      <p>Главный вопрос моделирования в MongoDB: вкладывать дочерние объекты внутрь родительского документа или выносить их в отдельную коллекцию по ссылке? Базовое правило звучит просто: <strong>данные, которые читаются вместе, должны храниться вместе</strong> — пока массив внутри документа ограничен по размеру. Переключите вкладки ниже, чтобы сравнить четыре рабочих шаблона.</p>

      <div class="widget-card" id="mongoPatternsTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Шаблоны проектирования документов MongoDB</div>
            <div class="widget-subtitle">От простого вложения до Bucket и Outlier Pattern</div>
          </div>
          <span class="badge badge-violet">Schema Patterns</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="embed">Embedding</button>
            <button type="button" class="tab-btn" data-tab="ref">Referencing</button>
            <button type="button" class="tab-btn" data-tab="bucket">Bucket Pattern</button>
            <button type="button" class="tab-btn" data-tab="outlier">Outlier Pattern</button>
          </div>

          <div class="tab-panel active" data-panel="embed">
            <p><strong>Когда подходит:</strong> связь 1:1 или 1:Few (до нескольких десятков элементов), дочерние объекты почти не читаются отдельно и меняются вместе с родителем (например, позиции заказа, адреса доставки).</p>
<pre><code>{
  "_id": "ord_90412",
  "customer_id": "usr_188",
  "items": [
    { "sku": "NVME-2TB", "qty": 2, "price": NumberDecimal("149.90") },
    { "sku": "CABLE-DP", "qty": 1, "price": NumberDecimal("12.00") }
  ],
  "total": NumberDecimal("311.80")
}</code></pre>
            <p><strong>Плюс:</strong> одно дисковое чтение, атомарное обновление документа без многодокументной транзакции.</p>
          </div>

          <div class="tab-panel" data-panel="ref">
            <p><strong>Когда подходит:</strong> связь 1:Many с тысячами или миллионами дочерних записей (комментарии к посту, логи операций) или M:N, где сущность обновляется независимо от владельца.</p>
<pre><code>// Коллекция reviews: ссылка на товар + индекс { product_id: 1, created_at: -1 }
{
  "_id": ObjectId("..."),
  "product_id": "sku_4421",
  "rating": 5,
  "text": "Тихий контроллер, не греется под нагрузкой"
}</code></pre>
            <p><strong>Минус:</strong> для склейки нужен второй запрос из кода или <code>$lookup</code> (который на шардированном кластере дорог).</p>
          </div>

          <div class="tab-panel" data-panel="bucket">
            <p><strong>Когда подходит:</strong> телеметрия, история цен, лента событий. Вместо миллиона мелких документов по 100 байт (где индекс по <code>_id</code> весит больше данных) в один документ упаковывают по 100–500 измерений за час.</p>
<pre><code>{
  "sensor_id": "s-42",
  "hour": ISODate("2026-04-12T10:00:00Z"),
  "count": 120,
  "avg_temp": 41.8,
  "samples": [ { "t": 0, "v": 41.2 }, { "t": 30, "v": 42.1 } ]
}</code></pre>
            <p><strong>Плюс:</strong> размер индекса падает в 10–50 раз, сжатие Zstd работает на порядки лучше, а предагрегаты <code>count</code>/<code>avg_temp</code> доступны сразу.</p>
          </div>

          <div class="tab-panel" data-panel="outlier">
            <p><strong>Когда подходит:</strong> у 99.9% книг по 10–50 отзывов (удобно хранить внутри документа), а у бестселлера — 80 000 отзывов.</p>
            <p><strong>Идея:</strong> внутри основного документа хранят первые 100 элементов и флаг <code>"has_extras": true</code>. Переполнение уходит в отдельную коллекцию <code>book_reviews_overflow</code>. Основная масса запросов отрабатывает за одно чтение, а редкий переросток не ломает лимит 16 МБ.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="replication-durability">Replica Set, Oplog и матрица Write/Read Concern</h2>
      <p>Высокая доступность в MongoDB строится через <strong>Replica Set</strong> (минимум 3 узла: один Primary и два Secondary). Primary записывает изменения в специальную capped-коллекцию <code>local.oplog.rs</code>, а Secondary асинхронно тянут операции оттуда и применяют их в том же порядке. Важно: oplog идемпотентен, поэтому команда <code>$inc: { views: 1 }</code> записывается в oplog как <code>$set: { views: 105 }</code>.</p>
      <p>Исторически MongoDB прославилась потерями данных при сбоях (это детально разбирал Кайл Кингсбери в аудите Jepsen) из-за мягких настроек по умолчанию. Сегодня (с MongoDB 5.0+) дефолтом стал <code>w: "majority"</code>, но комбинации Write Concern и Read Concern по-прежнему легко сломать вручную. Проверьте, как настройки влияют на задержку и риск отката транзакции (rollback), в симуляторе ниже.</p>

      <div class="widget-card" id="mongoConcernWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор гарантий Replica Set: Write Concern × Read Concern</div>
            <div class="widget-subtitle">Как выбор настроек меняет задержку коммита и риск потерять подтверждённую запись при failover</div>
          </div>
          <span class="badge badge-accent">Consistency Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="mcPresets">
            <button type="button" class="preset-btn active" data-preset="safe">Безопасный OLTP (дефолт 5.0+)</button>
            <button type="button" class="preset-btn" data-preset="fast">Максимальный TPS (риск потери)</button>
            <button type="button" class="preset-btn" data-preset="strict">Строгий финтех (Linearizable)</button>
            <button type="button" class="preset-btn" data-preset="tx">Многодокументная транзакция</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Write Concern (уровень подтверждения)</span>
                <span class="calc-field-val" id="mcWriteVal">w: majority</span>
              </span>
              <input type="range" id="mcWriteInput" min="0" max="2" step="1" value="1" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Read Concern (видимость чтений)</span>
                <span class="calc-field-val" id="mcReadVal">majority</span>
              </span>
              <input type="range" id="mcReadInput" min="0" max="2" step="1" value="1" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Сетевой RTT между зонами AZ (мс)</span>
                <span class="calc-field-val" id="mcRttVal">2 мс</span>
              </span>
              <input type="range" id="mcRttInput" min="1" max="40" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Документов в одной транзакции</span>
                <span class="calc-field-val" id="mcDocsVal">1 (атомарный док)</span>
              </span>
              <input type="range" id="mcDocsInput" min="1" max="20" step="1" value="1" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Оценка latency записи (p99)</div>
              <div class="metric-value" id="mcLatVal">5.4 мс</div>
              <div class="metric-hint" id="mcLatHint">С учётом journal + репликации</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Риск отката (Rollback)</div>
              <div class="metric-value" id="mcRiskVal">Минимальный</div>
              <div class="metric-hint" id="mcRiskHint">При падении Primary</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Относительный throughput</div>
              <div class="metric-value" id="mcTpsVal">72%</div>
              <div class="metric-hint" id="mcTpsHint">От пика одиночной записи w:1</div>
            </div>
          </div>

          <div class="bar-rows" id="mcBars"></div>
          <div class="calc-verdict" id="mcVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="multi-doc-tx-and-schema">Многодокументные транзакции и цена жизни «без схемы»</h2>
      <p>MongoDB поддерживает многодокументные ACID-транзакции (с 4.0 на реплика-сетах и с 4.2 на шардированных кластерах через 2PC). Но они проектировались как запасной инструмент для 5–10% операций, а не как замена реляционной модели. Каждая открытая транзакция удерживает снимок WiredTiger, тормозит очистку History Store, ограничена по времени жизни (<code>transactionLifetimeLimitSeconds</code>, по умолчанию 60 с) и при конфликте записи бросает <code>WriteConflict</code>, требуя ретрая в коде клиента.</p>
      <p>Не меньше боли через 1–2 года приносит миф о «schemaless». Отсутствие схемы в базе не отменяет схему — оно просто переносит её в код десяти разных микросервисов. Через пару лет в одной коллекции <code>users</code> одновременно лежат <code>phone: "+7999..."</code>, <code>phone: 7999...</code>, <code>phones: [...]</code> и документы без поля вообще. В продакшене это закрывают через встроенный <strong>JSON Schema Validation</strong> (<code>$jsonSchema</code>) на уровне коллекции и явное поле <code>schema_version</code> в документе.</p>

      <div class="accordion-list" id="mongoTrapsAccordion">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Бесконечно растущий массив внутри документа</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Вложение массива событий или комментариев вроде <code>events: [...]</code> отлично работает на тестах со 100 элементами. Через год у активных аккаунтов массив вырастает до 50 000 записей: каждое <code>$push</code> перезаписывает мегабайты, раздувает oplog (в старых версиях — и трафик репликации) и в итоге упирается в жёсткий потолок 16 МБ с падением сервиса.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Слишком маленький размер Oplog при долгом сбое Secondary</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если Secondary выпадает на 6 часов, а окно oplog вмещает только 4 часа пиковых записей (особенно при массовых миграциях или <code>updateMany</code>), реплика не сможет догнать Primary инкрементально. Придётся делать полный <strong>initial sync</strong> — переливать весь кластер с нуля, нагружая живой Primary.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Индексы на массивы (Multikey) и декартов взрыв</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Составной индекс в MongoDB запрещает включать сразу два поля-массива (иначе число индексных записей перемножалось бы). А один индекс по массиву из 200 тегов создаёт 200 ключей в B-Tree на каждый документ, быстро выдавливая рабочий набор из WiredTiger Cache.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Лицензия SSPL и стоимость MongoDB Atlas</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>MongoDB распространяется под лицензией <strong>SSPL</strong> (Server Side Public License), не признанной OSI свободной. Для обычных продуктовых компаний self-hosted использование законно, но крупные облака не могут продавать чистый Managed MongoDB — поэтому де-факто облачным монополистом остаётся MongoDB Atlas со своей ценовой политикой (либо альтернативы вроде Percona Server for MongoDB и FerretDB).</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев по MongoDB и WiredTiger</h2>
      <p>Разберите реальные ситуации эксплуатации MongoDB и проверьте интуицию по WiredTiger, BSON и репликации.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит документа и гарантий записи</div>
        <p>Возьмите любой агрегат вашего проекта (например, карточку заказа или профиль пользователя с историей действий) и запишите в заметки: (1) какие вложенные поля безопасно хранить через Embedding, а какие придётся вынести по Referencing или в Bucket Pattern; (2) какое правило <code>$jsonSchema</code> вы поставите на коллекцию; (3) какие значения <code>writeConcern</code> и <code>readConcern</code> нужны для чтения и записи, чтобы не потерять деньги при переключении Primary.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>MongoDB Architecture Guide &amp; WiredTiger Storage Engine Docs</strong> — официальное описание буферного кэша, порогов eviction, контрольных точек, сжатия и протокола репликации.</li>
        <li><strong>Kyle Kingsbury — Jepsen Analysis of MongoDB 4.2.6</strong> — строгий разбор поведения read/write concern, ретраев и изоляции снимков при сетевых разделениях.</li>
        <li><strong>Daniel Coupal, Ken Alger — Building with Patterns (MongoDB Engineering)</strong> — каталог проверенных шаблонов моделирования документов (Bucket, Outlier, Subset, Computed).</li>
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

    /* 1. WiredTiger Architecture Diagram */
    const nodeInfo = {
      cache: {
        title: 'WiredTiger Cache и Eviction',
        badge: '50% от (RAM − 1 ГБ)',
        desc: 'Хранит активные страницы B-Tree и индексов в распакованном виде. Фоновые потоки eviction сбрасывают старые и грязные страницы на диск, удерживая кэш ниже 80% заполнения и 5% грязных данных.',
        leftLabel: 'Главная причина деградации',
        leftVal: 'Когда рабочий набор индексов и документов превышает кэш, чтение идёт на диск, а при >20% dirty пользовательские запросы блокируются в eviction.',
        rightLabel: 'Нюанс памяти',
        rightVal: 'В отличие от сжатых файлов на диске, в кэше WiredTiger имена полей BSON лежат в открытом виде — короткие названия полей на сотнях млн документов экономят гигабайты RAM.'
      },
      mvcc: {
        title: 'MVCC и History Store',
        badge: 'Snapshot Isolation',
        desc: 'Каждая запись создаёт новую версию документа в памяти с меткой времени (timestamp), не блокируя параллельных читателей. Если транзакция или репликация держит старый снимок долго, старые версии выгружаются на диск в History Store.',
        leftLabel: 'Цена долгих транзакций',
        leftVal: 'Долгая транзакция не даёт двигаться oldest_timestamp, раздувая кэш и History Store (аналог долгой транзакции в PostgreSQL/InnoDB).',
        rightLabel: 'Гранулярность блокировок',
        rightVal: 'WiredTiger блокирует на уровне отдельного документа (оптимистичный контроль конкуренции с WriteConflict при пересечении).'
      },
      journal: {
        title: 'Write-Ahead Journal (WAL)',
        badge: 'Durability между чекпоинтами',
        desc: 'Записи сначала последовательно пишутся в сжатый журнал (Snappy). При j: true клиент ждёт fsync журнала; при w: majority без j: true узел отвечает после записи в память, опираясь на отказоустойчивость нескольких реплик.',
        leftLabel: 'Group Commit',
        leftVal: 'Параллельные запросы объединяются в один fsync, что позволяет держать десятки тысяч записей в секунду на быстром NVMe.',
        rightLabel: 'При потере питания',
        rightVal: 'После старта WiredTiger откатывается к последнему валидному чекпоинту и накатывает операции из журнала.'
      },
      blocks: {
        title: 'Checkpoint и сжатие (Snappy / Zstd)',
        badge: 'Раз в 60 секунд',
        desc: 'Раз в минуту WiredTiger записывает изменённые страницы в новые свободные блоки файла (Copy-on-Write), сжимая коллекции через Snappy (баланс CPU/сжатия) или Zstd (экономия диска в 2–4×), а индексы — префиксным сжатием.',
        leftLabel: 'OS Page Cache',
        leftVal: 'Вторая половина оперативной памяти сервера служит кэшем ядра Linux для сжатых дисковых блоков, смягчая промахи WiredTiger Cache.',
        rightLabel: 'Фрагментация',
        rightVal: 'Удалённое место помечается свободным для переиспользования внутри файла, но ОС оно возвращается только после команды compact или ресинка узла.'
      },
      oplog: {
        title: 'local.oplog.rs (Operations Log)',
        badge: 'Идемпотентный поток',
        desc: 'Кольцевой журнал всех изменений на Primary. Все операции в нём идемпотентны: повторное применение одной записи даёт тот же результат. На нём же работают Change Streams.',
        leftLabel: 'Минимальный размер окна',
        leftVal: 'В продакшене oplog держат с запасом минимум на 24–72 часа пиковой нагрузки, чтобы пережить ночной сбой или обслуживание Secondary.',
        rightLabel: 'Скрытая опасность',
        rightVal: 'Массовое обновление миллионов документов за минуту способно перезаписать весь oplog и выбить отстающие реплики в состояние RECOVERING.'
      },
      secondaries: {
        title: 'Secondary-узлы и выборы (Raft PV1)',
        badge: 'Failover за 2–12 с',
        desc: 'В стандартном Replica Set три узла с правом голоса (или 2 узла + Arbiter, чего в продакшене избегают из-за проблем с w: majority). При потере Primary большинство выбирает нового лидера.',
        leftLabel: 'Зачем избегать Arbiter',
        leftVal: 'При падении одного data-узла в схеме Primary+Secondary+Arbiter большинство из 2 data-узлов недоступно, и кэш WiredTiger переполняется в ожидании majority commit point.',
        rightLabel: 'Чтение с Secondary',
        rightVal: 'readPreference: secondary помогает разгрузить Primary на аналитике, но всегда возвращает данные с лагом репликации.'
      }
    };

    const archInspector = rootEl.querySelector('#wtArchInspector');
    const archNodes = rootEl.querySelectorAll('#wtArchWidget .svg-node');

    function selectArchNode(key) {
      const d = nodeInfo[key] || nodeInfo.cache;
      archNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === key));
      archInspector.innerHTML = `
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

    archNodes.forEach((node) => {
      node.addEventListener('click', () => selectArchNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectArchNode(node.dataset.node);
        }
      });
    });
    selectArchNode('cache');

    /* 2. Schema Patterns Tabs */
    const patBtns = rootEl.querySelectorAll('#mongoPatternsTabs .tab-btn');
    const patPanels = rootEl.querySelectorAll('#mongoPatternsTabs .tab-panel');
    patBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        patBtns.forEach((b) => b.classList.toggle('active', b === btn));
        patPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 3. Replica Set Durability & Latency Simulator */
    const mcPresets = {
      safe: { write: 1, read: 1, rtt: 2, docs: 1 },
      fast: { write: 0, read: 0, rtt: 2, docs: 1 },
      strict: { write: 2, read: 2, rtt: 8, docs: 1 },
      tx: { write: 1, read: 1, rtt: 5, docs: 8 }
    };

    const writeLabels = ['w: 1 (только Primary)', 'w: majority (j: true)', 'w: majority + все реплики'];
    const readLabels = ['local (может откатиться)', 'majority (подтверждено)', 'linearizable (кворум чтения)'];

    const wInput = rootEl.querySelector('#mcWriteInput');
    const rInput = rootEl.querySelector('#mcReadInput');
    const rttInput = rootEl.querySelector('#mcRttInput');
    const docsInput = rootEl.querySelector('#mcDocsInput');

    const wVal = rootEl.querySelector('#mcWriteVal');
    const rVal = rootEl.querySelector('#mcReadVal');
    const rttVal = rootEl.querySelector('#mcRttVal');
    const docsVal = rootEl.querySelector('#mcDocsVal');

    const latVal = rootEl.querySelector('#mcLatVal');
    const latHint = rootEl.querySelector('#mcLatHint');
    const riskVal = rootEl.querySelector('#mcRiskVal');
    const riskHint = rootEl.querySelector('#mcRiskHint');
    const tpsVal = rootEl.querySelector('#mcTpsVal');
    const tpsHint = rootEl.querySelector('#mcTpsHint');
    const barsEl = rootEl.querySelector('#mcBars');
    const verdictEl = rootEl.querySelector('#mcVerdict');
    const presetBtns = rootEl.querySelectorAll('#mcPresets .preset-btn');

    function clamp(v, lo, hi) {
      return Math.max(lo, Math.min(hi, v));
    }

    function updateConcernSim() {
      const wMode = Number(wInput.value);
      const rMode = Number(rInput.value);
      const rtt = Number(rttInput.value);
      const docs = Number(docsInput.value);

      wVal.textContent = writeLabels[wMode];
      rVal.textContent = readLabels[rMode];
      rttVal.textContent = `${rtt} мс`;
      docsVal.textContent =
        docs === 1
          ? '1 (атомарный документ)'
          : `${docs} ${pluralRu(docs, ['документ', 'документа', 'документов'])} (multi-doc tx)`;

      // Latency model
      const baseWriteMs = 1.2 + (docs > 1 ? docs * 0.45 + 1.8 : 0);
      const replOverhead = wMode === 0 ? 0.2 : wMode === 1 ? rtt * 1.15 + 1.5 : rtt * 2.1 + 2.4;
      const writeLat = baseWriteMs + replOverhead;

      const readLat = rMode === 0 ? 0.8 : rMode === 1 ? 1.0 : 1.2 + rtt * 1.3;

      latVal.textContent = `${writeLat.toFixed(1)} мс`;
      latHint.textContent = `Чтение: ~${readLat.toFixed(1)} мс`;

      let riskText = 'Минимальный';
      let riskHintText = 'Подтверждённая запись переживёт failover';
      let safetyScore = 92;

      if (wMode === 0) {
        riskText = 'Высокий (потеря при failover)';
        riskHintText = 'Подтверждённая запись ещё не дошла до Secondary';
        safetyScore = 24;
      } else if (rMode === 0) {
        riskText = 'Dirty read при сбое';
        riskHintText = 'Запись надёжна, но чтение local видит неподтверждённое';
        safetyScore = 62;
      } else if (wMode === 2 && rMode === 2) {
        riskText = 'Строгий (Linearizable)';
        riskHintText = 'Никаких устаревших чтений даже при split-brain';
        safetyScore = 98;
      }

      riskVal.textContent = riskText;
      riskHint.textContent = riskHintText;

      const txPenalty = docs === 1 ? 1 : clamp(1 - Math.log2(docs) * 0.14, 0.32, 0.9);
      const wPenalty = wMode === 0 ? 1 : wMode === 1 ? clamp(0.84 - rtt * 0.008, 0.4, 0.82) : clamp(0.62 - rtt * 0.011, 0.22, 0.6);
      const tpsPct = clamp(Math.round(100 * txPenalty * wPenalty), 15, 100);

      tpsVal.textContent = `${tpsPct}%`;
      tpsHint.textContent = docs > 1 ? 'Накладные расходы multi-doc транзакции' : 'Относительно w:1 в одном AZ';

      const latScore = clamp(Math.round(100 - writeLat * 1.4), 10, 96);
      const rows = [
        { label: 'Надёжность данных', pct: safetyScore, text: `${safetyScore}/100`, cls: safetyScore >= 80 ? 'bar-fill-ok' : safetyScore >= 55 ? 'bar-fill-warn' : 'bar-fill-bad' },
        { label: 'Скорость отклика', pct: latScore, text: `${writeLat.toFixed(1)} мс`, cls: writeLat <= 10 ? 'bar-fill-ok' : writeLat <= 25 ? 'bar-fill-warn' : 'bar-fill-bad' },
        { label: 'Пропускная способность', pct: tpsPct, text: `${tpsPct}%`, cls: tpsPct >= 65 ? 'bar-fill-ok' : tpsPct >= 40 ? 'bar-fill-warn' : 'bar-fill-bad' }
      ];

      barsEl.innerHTML = rows
        .map(
          (r) => `
          <div class="bar-row">
            <strong>${r.label}</strong>
            <div class="bar-track"><div class="bar-fill ${r.cls}" style="width: ${r.pct}%"></div></div>
            <span class="mono" style="text-align: right; color: var(--text-secondary);">${r.text}</span>
          </div>
        `
        )
        .join('');

      let verdict = '';
      if (wMode === 0) {
        verdict = '<strong>Осторожно (w: 1):</strong> максимальная скорость, но при внезапном падении Primary последние подтверждённые клиенту записи окажутся потеряны при откате (rollback). Применимо только для телеметрии, счётчиков или кэша.';
      } else if (rMode === 0) {
        verdict = '<strong>Скрытый подвох (w: majority + readConcern: local):</strong> записи надёжны, но читатель может прочитать свежий документ с Primary, который ещё не попал в majority, и при смене лидера этот документ исчезнет. Для бизнес-логики ставьте <code>readConcern: "majority"</code>.';
      } else if (docs > 5) {
        verdict = `<strong>Тяжёлая многодокументная транзакция (${docs} док.):</strong> пропускная способность падает до ${tpsPct}%, растёт риск <code>WriteConflict</code> и нагрузка на History Store. Проверьте, можно ли объединить связанные данные в один документ через Embedding.`;
      } else if (rMode === 2) {
        verdict = `<strong>Строгая линеаризуемость (linearizable):</strong> гарантирует чтение самого свежего состояния даже при сетевом разделении, но добавляет кворумный раунд-трип (${readLat.toFixed(1)} мс) на каждое чтение. Используйте точечно для критичных проверок прав и балансов.`;
      } else {
        verdict = `<strong>Рабочий стандарт продакшена (w: majority + readConcern: majority):</strong> подтверждённые записи не откатываются при потере одного узла, а задержка (${writeLat.toFixed(1)} мс) предсказуема при размещении реплик в соседних AZ.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [wInput, rInput, rttInput, docsInput].forEach((el) => {
      el.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateConcernSim();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = mcPresets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        wInput.value = p.write;
        rInput.value = p.read;
        rttInput.value = p.rtt;
        docsInput.value = p.docs;
        updateConcernSim();
      });
    });
    updateConcernSim();

    /* 4. Accordion */
    rootEl.querySelectorAll('#mongoTrapsAccordion .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 5. Quiz (6 questions, answers evenly spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Почему в MongoDB под высокой нагрузкой на запись кластер может внезапно «замереть» на несколько секунд, когда доля грязных страниц в WiredTiger Cache доходит до 20%?',
        options: [
          'Срабатывает сборщик мусора JVM, останавливая все соединения.',
          'Primary принудительно запускает перевыборы лидера в Replica Set.',
          'Фоновые потоки eviction не успевают сбрасывать грязные страницы на диск, и пользовательские потоки сами переключаются на принудительное вытеснение кэша.',
          'MongoDB переключается в режим только для чтения до следующего чекпоинта через 60 секунд.'
        ],
        answer: 2,
        explanation: 'При превышении порога 20% dirty (или 95% заполнения кэша) WiredTiger заставляет рабочие потоки приложения участвовать в eviction, что резко поднимает latency.'
      },
      {
        q: '2. Сервис записывает платежи с w: "majority", но читает баланс клиента с readConcern: "local". Какая аномалия возможна при внезапном сетевом разделении и смене Primary?',
        options: [
          'Читатель может увидеть неподтверждённую запись со старого Primary, которая затем будет откатана после выборов нового лидера.',
          'Запись гарантированно потеряется, потому что readConcern влияет на журнал WAL.',
          'Второй узел откажется принимать oplog и остановит репликацию.',
          'Никакой аномалии нет: w: "majority" автоматически запрещает чтения local.'
        ],
        answer: 0,
        explanation: 'readConcern: "local" возвращает самые свежие данные локального узла, даже если они ещё не реплицированы на большинство. Чтобы не видеть откатываемых данных, чтения тоже должны использовать readConcern: "majority".'
      },
      {
        q: '3. Вы храните показания 10 000 датчиков (по 1 замеру в минуту) в MongoDB. Какой шаблон схемы радикально сократит размер индекса _id и ускорит чтение графиков за сутки?',
        options: [
          'Класть каждый замер в отдельный документ с рандомным UUID и 6 вторичными индексами.',
          'Хранить всю историю датчика за 5 лет в одном массиве одного документа.',
          'Включить многодокументную транзакцию на каждые 100 вставок.',
          'Bucket Pattern: группировать по 60–200 замеров одного датчика за час в один документ с предагрегированными min/max/avg.'
        ],
        answer: 3,
        explanation: 'Bucket Pattern уменьшает число документов (и записей в индексах) в десятки раз, улучшает сжатие Snappy/Zstd и позволяет читать суточный график за 24 документа вместо 1 440.'
      },
      {
        q: '4. Чем в первую очередь опасен разворот Replica Set по схеме «Primary + Secondary + Arbiter» (PSA) вместо трёх полноценных data-узлов?',
        options: [
          'Arbiter не поддерживает бинарный формат BSON и конвертирует документы в JSON.',
          'При падении одного data-узла пропадает большинство узлов данных: majority commit point замирает, а кэш WiredTiger переполняется историей версий.',
          'В схеме PSA запрещено создавать индексы на вложенные поля.',
          'Такая схема работает только в MongoDB Atlas и не поддерживается self-hosted.'
        ],
        answer: 1,
        explanation: 'Arbiter голосует на выборах, но не хранит данные. Если один из двух data-узлов выключен, подтверждения majority невозможны, кэш накапливает давление и узел может встать.'
      },
      {
        q: '5. Почему в MongoDB рекомендуют проектировать схему так, чтобы большинство операций укладывалось в один документ, а не в многодокументные транзакции?',
        options: [
          'Однодокументные операции атомарны из коробки с минимальными накладными расходами, тогда как multi-doc транзакции держат снимки, нагружают History Store и чаще дают WriteConflict.',
          'Многодокументные транзакции в MongoDB не поддерживают откат при ошибке.',
          'Транзакции нельзя использовать, если в кластере включён WiredTiger.',
          'При многодокументной транзакции временно отключается сжатие Snappy.'
        ],
        answer: 0,
        explanation: 'Модель MongoDB оптимизирована под атомарность одного документа; многодокументные транзакции работают, но стоят ощутимо дороже по CPU, памяти и задержке.'
      },
      {
        q: '6. Через год эксплуатации коллекции без валидации в поле amount оказались одновременно числа, строки и null, что ломает агрегации. Как системно предотвратить дрейф схемы в MongoDB?',
        options: [
          'Перейти на хранение всех полей в одной текстовой строке.',
          'Отключить Oplog на Primary-узле.',
          'Включить JSON Schema Validation ($jsonSchema) на уровне коллекции, добавить поле schema_version и прогонять миграции версий через фоновый воркер.',
          'Заменить ObjectId на автоинкрементные ключи.'
        ],
        answer: 2,
        explanation: 'Отсутствие строгой схемы в БД компенсируют правилами $jsonSchema на коллекции и явным версионированием документов.'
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

    /* 6. Practice Notes button */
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
