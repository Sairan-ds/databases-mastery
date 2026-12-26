window.DB_LESSONS['35-elastic-opensearch-meili-paradedb'] = {
  lead: 'Половина кластеров Elasticsearch в продакшене обслуживает каталоги на 300 тысяч товаров, съедая десятки гигабайт JVM-памяти и часы дежурств там, где хватило бы одного расширения PostgreSQL или компактного Rust/C++ движка. Разбираем четыре лиги поиска в 2026 году: Elasticsearch, OpenSearch, Meilisearch/Typesense и ParadeDB.',
  html: `
    <section class="lesson-section">
      <h2 id="search-leagues">Четыре лиги поисковых движков в 2026 году</h2>
      <p>Десять лет выбор поиска сводился к рефлексу: «нужен поиск — поднимаем кластер Elasticsearch». К 2026 году этот рефлекс стал дорогой ошибкой. Рынок разделился на три чёткие весовые категории, каждая из которых закрывает свой диапазон объёмов, требований к консистентности и бюджета:</p>
      <ul>
        <li><strong>Тяжёлая лига (Elasticsearch и OpenSearch):</strong> распределённые JVM-кластеры поверх Apache Lucene. Тянут миллиарды документов, петабайты логов, сложнейшие вложенные аналитические агрегации, перколятор и кросс-кластерную репликацию. Плата: высокий расход RAM, сложное управление шардами, обязательный пайплайн синхронизации (Outbox/CDC) и лицензионный конфликт.</li>
        <li><strong>Лига мгновенного поиска по каталогам (Typesense и Meilisearch):</strong> современные движки на C++ и Rust, заточенные под «поиск по мере ввода» (search-as-you-type) в e-commerce, документации и SaaS. Опечатки, префиксы, фасеты и релевантность работают из коробки за 5–15 мс без настройки 200 параметров Lucene.</li>
        <li><strong>Встроенная лига внутри OLTP (ParadeDB / <code>pg_search</code>):</strong> расширение PostgreSQL, которое встраивает поисковый движок <strong>Tantivy</strong> (Rust-аналог Lucene) прямо в транзакционный контур Postgres. Вы получаете настоящий BM25, Block-Max WAND, фасеты и гибридный поиск с <code>pgvector</code> <strong>без второй базы, без CDC и без рассинхрона прав доступа (ACL)</strong>.</li>
      </ul>
    </section>

    <section class="lesson-section">
      <h2 id="search-architectures-svg">Синхронизация против транзакций: две топологии поиска</h2>
      <p>Самая дорогая часть поискового контура часто скрыта не в самой поисковой базе, а в стрелке между PostgreSQL и поиском. Кликните по элементам схемы ниже, чтобы сравнить классическую схему с отдельным поисковым кластером (через CDC/Outbox) и встроенный транзакционный путь ParadeDB.</p>

      <div class="widget-card" id="searchArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Топологии поиска: внешний кластер (CDC) против встроенного ParadeDB</div>
            <div class="widget-subtitle">Кликните по любому блоку, чтобы увидеть цену синхронизации, расход памяти и риски консистентности</div>
          </div>
          <span class="badge badge-cobalt">Search Topologies</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Сравнение архитектур поиска: PostgreSQL плюс CDC к Elasticsearch/OpenSearch и Typesense/Meilisearch против встроенного ParadeDB pg_search">
              <defs>
                <marker id="srchDuelArrow35" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="212" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ИСТОЧНИК ПРАВДЫ (OLTP)</text>

              <rect x="242" y="14" width="246" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="256" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ДОСТАВКА ИЗМЕНЕНИЙ</text>

              <rect x="504" y="14" width="262" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="518" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ПОИСКОВЫЙ ДВИЖОК</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="212" y1="92" x2="256" y2="92" marker-end="url(#srchDuelArrow35)" />
                <line class="svg-arrow" x1="472" y1="84" x2="518" y2="74" marker-end="url(#srchDuelArrow35)" />
                <line class="svg-arrow" x1="472" y1="102" x2="518" y2="152" marker-end="url(#srchDuelArrow35)" />
                <line class="svg-arrow" x1="212" y1="194" x2="518" y2="212" marker-end="url(#srchDuelArrow35)" />
              </g>

              <g class="svg-node active" data-node="oltp" tabindex="0">
                <rect x="28" y="60" width="184" height="66" rx="10" />
                <text class="node-label" x="120" y="88" text-anchor="middle">PostgreSQL (OLTP)</text>
                <text class="node-sub" x="120" y="108" text-anchor="middle">товары · цены · права ACL</text>
              </g>

              <g class="svg-node" data-node="parade-local" tabindex="0">
                <rect x="28" y="160" width="184" height="68" rx="10" />
                <text class="node-label" x="120" y="189" text-anchor="middle">ParadeDB (pg_search)</text>
                <text class="node-sub" x="120" y="209" text-anchor="middle">Tantivy в том же MVCC</text>
              </g>

              <g class="svg-node" data-node="cdc" tabindex="0">
                <rect x="258" y="56" width="214" height="74" rx="10" />
                <text class="node-label" x="365" y="87" text-anchor="middle">Outbox / Debezium CDC</text>
                <text class="node-sub" x="365" y="108" text-anchor="middle">лаг 0.5–5с · reconciliation</text>
              </g>

              <g class="svg-node" data-node="elastic" tabindex="0">
                <rect x="520" y="46" width="230" height="62" rx="10" />
                <text class="node-label" x="635" y="73" text-anchor="middle">Elasticsearch / OpenSearch</text>
                <text class="node-sub" x="635" y="92" text-anchor="middle">JVM Heap + Page Cache · Shards</text>
              </g>

              <g class="svg-node" data-node="meili" tabindex="0">
                <rect x="520" y="122" width="230" height="58" rx="10" />
                <text class="node-label" x="635" y="147" text-anchor="middle">Typesense / Meilisearch</text>
                <text class="node-sub" x="635" y="165" text-anchor="middle">C++ RAM / Rust LMDB · Instant</text>
              </g>

              <g class="svg-node" data-node="zero-cdc" tabindex="0">
                <rect x="520" y="192" width="230" height="46" rx="10" />
                <text class="node-label" x="635" y="213" text-anchor="middle">0 мс рассинхрона (SQL JOIN)</text>
                <text class="node-sub" x="635" y="229" text-anchor="middle">BM25 + RLS + pgvector в 1 TX</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="searchArchInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="jvm-memory-and-licensing">Физика памяти JVM и лицензионный раскол Elastic / OpenSearch</h2>
      <p>Инженеры часто удивляются, почему кластер Elasticsearch на 3 узлах по 32 ГБ RAM задыхается под 150 ГБ индекса. Всё упирается в двойное устройство памяти Lucene поверх JVM:</p>
      <ul>
        <li><strong>Правило 50 / 50 и потолок 31 ГБ Heap:</strong> в Elasticsearch и OpenSearch под кучу JVM отдают ровно половину RAM сервера, но <strong>никогда не больше ~30–31 ГБ</strong>. Причина — механизм <em>Compressed OOPs</em> в HotSpot JVM: до 32 ГБ указатели на объекты сжимаются в 32 бита. Стоит выставить кучу 36 ГБ — указатели раздуваются до 64 бит, и полезный объём кучи парадоксально <em>падает</em>, а паузы GC растут. Вторую половину RAM обязательно оставляют ядру Linux под <strong>OS Page Cache</strong>, в котором живут mmap-файлы сегментов Lucene.</li>
        <li><strong>Цена одного шарда (Oversharding):</strong> каждый шард Lucene — отдельный индекс со своими буферами, FST-словарём и метаданными в Cluster State. Целевой размер шарда — <strong>10–50 ГБ</strong>. Если для 200 разных индексов настроить по 5 шардов и 1 реплике (= 2 000 шардов по 20 МБ), метаданные и пустые буферы съедят всю кучу JVM и положат master-узел раньше, чем придёт первый пользователь.</li>
        <li><strong>Лицензии 2021–2026:</strong> в 2021 году Elastic сменил лицензию с Apache 2.0 на SSPL / Elastic License v2, в ответ AWS и сообщество форкнули 7.10 в <strong>OpenSearch</strong> (чистый Apache 2.0 под крылом Linux Foundation). В 2024 году Elastic добавил к своим лицензиям опцию <strong>AGPLv3</strong> (формально вернув OSI-статус), но для многих облачных продуктов и корпоративных юристов OpenSearch остаётся более безопасным выбором. При этом в Elasticsearch 8.x/9.x появились собственный движок BBQ (Better Binary Quantization) для векторов, язык ES|QL и более быстрый Lucene 9/10; OpenSearch активно развивает свои k-NN движки (Faiss/NMSLIB/Lucene), PPL и поддержку сегментной репликации (Segment Replication).</li>
      </ul>
    </section>

    <section class="lesson-section">
      <h2 id="search-selector-sim">Симулятор выбора поискового движка и расчёта RAM</h2>
      <p>Настройте профиль вашего продукта или выберите готовый кейс. Калькулятор оценит размер индекса, требуемую память для разных архитектур (JVM + Page Cache против in-memory Typesense против ParadeDB) и определит, где отдельный поисковый кластер окупается, а где он — лишний налог.</p>

      <div class="widget-card" id="searchSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор поискового стека: RAM, синхронизация и выбор лиги</div>
            <div class="widget-subtitle">Elasticsearch / OpenSearch vs Typesense / Meilisearch vs ParadeDB vs Postgres FTS</div>
          </div>
          <span class="badge badge-accent">Search Sizing Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="searchPresets">
            <button type="button" class="preset-btn active" data-preset="shop">Интернет-магазин (400k SKU)</button>
            <button type="button" class="preset-btn" data-preset="saas">B2B SaaS с правами доступа</button>
            <button type="button" class="preset-btn" data-preset="marketplace">Маркетплейс (35M товаров)</button>
            <button type="button" class="preset-btn" data-preset="docs">Корпоративный архив (180M док.)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Количество документов в поиске</span>
                <span class="calc-field-val" id="srchDocsVal">400 тыс.</span>
              </span>
              <input type="range" id="srchDocsInput" min="1" max="100" step="1" value="18" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Средний размер документа (индексируемый текст)</span>
                <span class="calc-field-val" id="srchDocKbVal">2.0 КБ</span>
              </span>
              <input type="range" id="srchDocKbInput" min="5" max="100" step="5" value="20" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Поисковый трафик (QPS)</span>
                <span class="calc-field-val" id="srchQpsVal">80 QPS</span>
              </span>
              <input type="range" id="srchQpsInput" min="5" max="1500" step="5" value="80" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Критичность мгновенной консистентности с OLTP / ACL</span>
                <span class="calc-field-val" id="srchAclVal">Средняя (2)</span>
              </span>
              <input type="range" id="srchAclInput" min="1" max="3" step="1" value="2" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Оценка размера индекса (1 реплика)</div>
              <div class="metric-value" id="srchIdxGb">1.9 ГБ</div>
              <div class="metric-hint" id="srchIdxHint">С учётом posting lists и Doc Values</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Минимум RAM под Elastic/OpenSearch</div>
              <div class="metric-value" id="srchEsRam">16 ГБ (3 узла)</div>
              <div class="metric-hint" id="srchEsRamHint">Базовый налог JVM + HA кворум</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Оценка RAM под Typesense (in-mem)</div>
              <div class="metric-value" id="srchTsRam">4.5 ГБ</div>
              <div class="metric-hint" id="srchTsRamHint">Держит индекс в RAM (~2–3× сырых)</div>
            </div>
          </div>

          <div class="bar-rows" id="searchEngineBars"></div>
          <div class="calc-verdict" id="searchVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="four-engines-duel">Детальная дуэль четырёх лиг поиска</h2>
      <p>Разберите отличия внутри каждой пары конкурентов: Elasticsearch против OpenSearch, Typesense против Meilisearch и встроенный ParadeDB.</p>

      <div class="widget-card" id="searchDuelTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Сравнение поисковых движков 2026 года</div>
            <div class="widget-subtitle">Внутренние компромиссы, ограничения по памяти и реальные сценарии победы</div>
          </div>
          <span class="badge badge-violet">Head-to-Head</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="es-os">Elastic vs OpenSearch</button>
            <button type="button" class="tab-btn" data-tab="ts-ms">Typesense vs Meilisearch</button>
            <button type="button" class="tab-btn" data-tab="paradedb">ParadeDB (pg_search)</button>
            <button type="button" class="tab-btn" data-tab="ladder">Лестница роста</button>
          </div>

          <div class="tab-panel active" data-panel="es-os">
            <p><strong>Elasticsearch</strong> чуть быстрее получает последние оптимизации Lucene (особенно в векторном поиске с Better Binary Quantization и аналитическом языке ES|QL), а также имеет самый полированный стек Elastic Cloud. Минус — лицензирование (SSPL / ELv2 / AGPLv3) и платные корпоративные функции безопасности/машинного обучения.</p>
            <p><strong>OpenSearch</strong> — чистый <strong>Apache 2.0</strong>, все базовые функции безопасности (RBAC, TLS, аудит, алерты, SQL/PPL) бесплатны из коробки, есть Segment Replication (реплики копируют готовые сегменты вместо повторной индексации на каждом узле, экономя до 40% CPU). Если вы деплоите поиск сами в Kubernetes или используете AWS OpenSearch Service — в 2026 году OpenSearch часто оказывается прагматичнее.</p>
          </div>

          <div class="tab-panel" data-panel="ts-ms">
            <p><strong>Typesense</strong> написан на C++ и держит весь поисковый индекс целиком в оперативной памяти (на диске — журнал RocksDB для восстановления). За счёт этого он выдаёт стабильные 2–10 мс при сотнях QPS и поддерживает кластеризацию высокой доступности на Raft. Обратная сторона: RAM должна быть в 2–3 раза больше объёма индексируемых данных — на 50M крупных документов цена памяти становится высокой.</p>
            <p><strong>Meilisearch</strong> написан на Rust и хранит индекс в memory-mapped файле <strong>LMDB</strong> на диске (опираясь на OS Page Cache). У него превосходный «коробочный» опыт для опечаток, префиксов и ранжирования без долгой настройки, а лицензия — MIT. Минус: запись и индексация исторически тяжелее под непрерывным потоком обновлений, и горизонтальное шардирование на сотни миллионов документов — не его поле.</p>
          </div>

          <div class="tab-panel" data-panel="paradedb">
            <p><strong>ParadeDB (<code>pg_search</code>)</strong> встраивает Rust-движок Tantivy прямо в PostgreSQL через индексный метод доступа (Index Access Method). Вы создаёте BM25-индекс командой <code>CREATE INDEX ... USING bm25</code> и выполняете обычный SQL с <code>JOIN</code> по остаткам, ценам, таблицам прав доступа (Row-Level Security) и векторному <code>pgvector</code> в рамках одной ACID-транзакции.</p>
            <p>Это убивает самую болезненную проблему B2B SaaS и средних маркетплейсов — <strong>налог на CDC и рассинхрон ACL</strong>. Потолок ParadeDB — ресурсы одного узла (или реплик чтения) PostgreSQL: до ~10–50 млн документов и умеренного поискового QPS, пока поисковая нагрузка не начинает душить транзакционный OLTP.</p>
          </div>

          <div class="tab-panel" data-panel="ladder">
            <p>Здоровая эволюция поиска в продукте выглядит так: <strong>Шаг 1 (до 1M документов, простой поиск)</strong> — встроенный Postgres <code>tsvector</code> / <code>pg_trgm</code>. <strong>Шаг 2 (нужны BM25, фасеты, гибрид с RAG и строгий ACL до 10–30M документов)</strong> — <code>ParadeDB (pg_search)</code> в Postgres (на отдельной read-реплике при росте QPS). <strong>Шаг 3 (нужен мгновенный e-commerce search-as-you-type с опечатками на 1–20M SKU)</strong> — <code>Typesense</code> или <code>Meilisearch</code> через Outbox. <strong>Шаг 4 (50M+ документов, сложная аналитика, кастомная русская морфология, мульти-регион)</strong> — <code>OpenSearch</code> или <code>Elasticsearch</code>.</p>
          </div>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Критерий</th>
              <th>Elasticsearch / OpenSearch</th>
              <th>Typesense / Meilisearch</th>
              <th>ParadeDB (pg_search)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Ядро и язык</strong></td>
              <td class="mono">Apache Lucene (JVM)</td>
              <td class="mono">C++ (RAM) / Rust (LMDB)</td>
              <td class="mono">Tantivy (Rust) в Postgres</td>
            </tr>
            <tr>
              <td><strong>Синхронизация с OLTP</strong></td>
              <td>Нужен Outbox / Debezium CDC</td>
              <td>Нужен Outbox / CDC</td>
              <td>Не нужна (одна ACID-транзакция)</td>
            </tr>
            <tr>
              <td><strong>Потолок объёма</strong></td>
              <td class="mono">Миллиарды документов (шарды)</td>
              <td class="mono">~1–20 млн (ограничен RAM/узлом)</td>
              <td class="mono">~10–50 млн (ресурсы PG узла)</td>
            </tr>
            <tr>
              <td><strong>Опечатки и Instant Search</strong></td>
              <td>Нужна ручная настройка</td>
              <td>Отлично из коробки</td>
              <td>Базовый fuzzy + BM25</td>
            </tr>
            <tr>
              <td><strong>Сложные фасеты / агрегации</strong></td>
              <td>Максимальные возможности</td>
              <td>Хорошие (каталожные)</td>
              <td>Хорошие (Tantivy + SQL)</td>
            </tr>
            <tr>
              <td><strong>Лицензия</strong></td>
              <td class="mono">AGPL/ELv2 vs Apache 2.0</td>
              <td class="mono">GPLv3 / MIT</td>
              <td class="mono">AGPLv3</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="search-ops-traps">Четыре аварии поискового контура в продакшене</h2>
      <p>Большинство инцидентов в поиске предсказуемы и повторяются из компании в компанию. Проверьте, нет ли их в вашем плане.</p>

      <div class="accordion-list" id="searchOpsTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Двойная запись из бэкенда («сохрани в Postgres, потом пошли в Elastic»)</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Транзакция в Postgres закоммитилась, а запрос в Elasticsearch упал по сетевому таймауту или рестарту пода. Через месяц в поиске висят тысячи удалённых товаров, у части карточек старые цены, а пользователи в B2B-системе видят в подсказках документы, доступ к которым им уже закрыли. Если поисковый движок внешний, синхронизация обязана идти через <strong>Transactional Outbox</strong> или <strong>Debezium CDC</strong> плюс ночную сверку расхождений (reconciliation).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Oversharding и раздутие Cluster State в Elastic / OpenSearch</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Архитектор создаёт отдельный индекс на каждого B2B-клиента (3 000 тенантов × 2 шарда × 2 копии = 12 000 крошечных шардов по 5 МБ). Узел-координатор перестаёт успевать рассылать обновления Cluster State, паузы GC растут до десятков секунд, и кластер разваливается. Для мульти-тенантного поиска используют общие индексы с фильтрацией по <code>tenant_id</code> и кастомным <code>routing</code> (а выделенный индекс дают только топ-1% крупнейших клиентов).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Глубокая пагинация (from: 50000, size: 20) роняет координатор</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если индекс разбит на 10 шардов, а пользователь или парсер просит 2500-ю страницу (<code>from: 50000, size: 20</code>), каждый из 10 шардов вынужден отсортировать и переслать координатору по 50 020 документов (500 200 записей суммарно!), после чего координатор отбросит первые 50 000. Elastic по умолчанию режет это лимитом <code>max_result_window = 10000</code>. Для глубокой прокрутки используют <code>search_after</code> (курсорную пагинацию с PIT — Point in Time).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Использование Meilisearch / Typesense как хранилища логов</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Оба движка оптимизированы под каталоги и справочники с высоким соотношением чтений к записям. Попытка лить туда 50 000 логов в секунду с постоянной ротацией приводит к исчерпанию RAM (в Typesense) или росту очереди асинхронной индексации на часы (в Meilisearch). Для логов используйте VictoriaLogs, ClickHouse или OpenSearch с ILM/ISM.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-35">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Выберите подходящий поисковый движок и диагностируйте реальные проблемы эксплуатации.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-35">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит оправданности вашего поискового кластера</div>
        <p>Если в вашем проекте уже есть (или планируется) Elasticsearch/OpenSearch, запишите в заметки четыре факта: (1) сколько документов и гигабайт реально лежит в поисковом индексе; (2) сколько шардов на кластер и какой средний размер одного шарда; (3) как сейчас синхронизируются удаления и права доступа из OLTP; (4) смогли бы ParadeDB или Typesense закрыть ту же задачу дешевле и проще — или объём/агрегации уже объективно требуют кластера Lucene.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Elasticsearch &amp; OpenSearch Architecture Docs</strong> — руководство по расчёту JVM Heap (Compressed OOPs), размеру шардов, Segment Replication и пагинации <code>search_after</code>.</li>
        <li><strong>ParadeDB Engineering Blog — «pg_search: Bringing Tantivy &amp; BM25 Inside PostgreSQL»</strong> — архитектура интеграции Rust-движка Tantivy с MVCC и WAL PostgreSQL.</li>
        <li><strong>Typesense &amp; Meilisearch Architectural Documentation</strong> — сравнение in-memory индекса (C++ / RocksDB WAL) и memory-mapped LMDB (Rust).</li>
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

    /* 1. Interactive Topology Diagram */
    const archDetails = {
      oltp: {
        title: 'PostgreSQL — источник правды (OLTP)',
        badge: 'ACID + Права доступа',
        desc: 'Хранит актуальные цены, остатки на складах, статусы публикаций и таблицы прав доступа (ACL / Row-Level Security). Любой внешний поисковый движок — это производная реплика этих данных.',
        leftLabel: 'Главная боль',
        leftVal: 'В B2B SaaS права доступа меняются чаще самих документов: отозванный доступ должен исчезать из поиска мгновенно, а не через 5 минут.',
        rightLabel: 'Скрытая стоимость',
        rightVal: 'При внешнем поиске приходится дублировать модель прав (или фильтровать сотни ID) в поисковый индекс.'
      },
      'parade-local': {
        title: 'ParadeDB (pg_search) — Tantivy внутри PostgreSQL',
        badge: 'Zero CDC · 1 база',
        desc: 'Индекс BM25 живёт как обычный индексный метод доступа PostgreSQL, синхронизируется с транзакциями MVCC и реплицируется по стандартному WAL на read-реплики.',
        leftLabel: 'Когда это победа',
        leftVal: 'До 10–50 млн документов, гибридный поиск (BM25 + pgvector + SQL фильтры/ACL) без затрат на второй кластер и Debezium.',
        rightLabel: 'Когда пора выносить',
        rightVal: 'При сотнях поисковых QPS с тяжёлыми фасетами, которые начинают отбирать CPU и I/O у основных OLTP-транзакций.'
      },
      cdc: {
        title: 'Слой синхронизации: Outbox / Debezium CDC',
        badge: 'Eventual Consistency',
        desc: 'Надёжно доставляет вставки, обновления и удаления из PostgreSQL во внешний поисковый кластер. Устраняет расхождения двойной записи, но добавляет очередь, воркеры и мониторинг лага.',
        leftLabel: 'Что обязательно строить',
        leftVal: 'Идемпотентную индексацию по версиям (external versioning) и периодическую сверку (reconciliation) потерянных удалений.',
        rightLabel: 'Налог на владение',
        rightVal: 'Смена схемы или анализатора во внешнем поиске требует механизма reindex в новый индекс через alias без простоя.'
      },
      elastic: {
        title: 'Elasticsearch / OpenSearch (Кластер Lucene)',
        badge: 'Масштаб до миллиардов',
        desc: 'Горизонтально шардируемый JVM-кластер для гигантских каталогов, аналитических агрегаций, сложной морфологии и логов. Требует минимум 3 master-eligible узла для отказоустойчивого кворума.',
        leftLabel: 'Формула памяти',
        leftVal: '50% RAM на JVM Heap (строго <= 31 ГБ ради Compressed OOPs), 50% на OS Page Cache для mmap-сегментов Lucene.',
        rightLabel: 'Операционный порог',
        rightVal: 'Нужно следить за размером шардов (10–50 ГБ), паузами GC, перераспределением шардов и Cluster State.'
      },
      meili: {
        title: 'Typesense (C++ RAM) / Meilisearch (Rust LMDB)',
        badge: 'Instant Search-as-you-Type',
        desc: 'Компактные специализированные поисковики без JVM. Отдают результаты с исправлением опечаток и префиксами за 5–15 мс при минимальной настройке.',
        leftLabel: 'Разница движков',
        leftVal: 'Typesense держит индекс в RAM (высокий QPS, Raft HA, но RAM = 2–3× данных). Meilisearch использует LMDB на диске (дешевле по RAM, слабее на потоке записей).',
        rightLabel: 'Граница применимости',
        rightVal: 'Отлично для e-commerce, медиа и документации до ~10–20 млн карточек; не подходят для петабайтных логов и BI.'
      },
      'zero-cdc': {
        title: 'Транзакционный гибридный поиск (BM25 + SQL + Vector)',
        badge: 'Нулевой рассинхрон',
        desc: 'Один SQL-запрос комбинирует полнотекстовый BM25 (ParadeDB), векторное сходство (pgvector), фильтр по актуальному наличию на складе и проверку прав RLS.',
        leftLabel: 'Экономия команды',
        leftVal: 'Нет отдельного пайплайна синхронизации, второго мониторинга, отдельных бэкапов и багов «товар уже кончился, но в поиске висит».',
        rightLabel: 'Масштабирование чтений',
        rightVal: 'Тяжёлый поиск можно направить на выделенную физическую Read Replica PostgreSQL.'
      }
    };

    const inspector = rootEl.querySelector('#searchArchInspector');
    const svgNodes = rootEl.querySelectorAll('#searchArchWidget .svg-node');

    function selectArch(key) {
      const data = archDetails[key] || archDetails.oltp;
      svgNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === key));
      inspector.innerHTML = `
        <div class="inspector-head">
          <div class="inspector-title">${data.title}</div>
          <span class="badge badge-accent">${data.badge}</span>
        </div>
        <p style="margin: 0;">${data.desc}</p>
        <div class="inspector-grid">
          <div class="inspector-cell">
            <div class="inspector-cell-label">${data.leftLabel}</div>
            <div>${data.leftVal}</div>
          </div>
          <div class="inspector-cell">
            <div class="inspector-cell-label">${data.rightLabel}</div>
            <div>${data.rightVal}</div>
          </div>
        </div>
      `;
    }

    svgNodes.forEach((node) => {
      node.addEventListener('click', () => selectArch(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectArch(node.dataset.node);
        }
      });
    });
    selectArch('oltp');

    /* 2. Search Stack Sizing Simulator */
    // Logarithmic slider 1..100 maps smoothly from 10k docs to 300M docs
    function sliderToDocs(v) {
      // 1 -> 10,000; 100 -> 300,000,000
      const exp = 4 + ((v - 1) / 99) * 4.477;
      return Math.round(Math.pow(10, exp));
    }

    function fmtDocs(n) {
      if (n >= 1000000) return `${(n / 1000000).toFixed(n >= 10000000 ? 0 : 1)} млн`;
      return `${Math.round(n / 1000)} тыс.`;
    }

    const presets = {
      shop: { docsSlider: 36, docKb: 20, qps: 80, acl: 2 },        // ~400k docs, 2 KB
      saas: { docsSlider: 45, docKb: 30, qps: 45, acl: 3 },        // ~1M docs, 3 KB, strict ACL
      marketplace: { docsSlider: 79, docKb: 25, qps: 650, acl: 1 },// ~35M docs, 2.5 KB
      docs: { docsSlider: 95, docKb: 45, qps: 250, acl: 2 }        // ~180M docs, 4.5 KB
    };

    const docsInput = rootEl.querySelector('#srchDocsInput');
    const docKbInput = rootEl.querySelector('#srchDocKbInput');
    const qpsInput = rootEl.querySelector('#srchQpsInput');
    const aclInput = rootEl.querySelector('#srchAclInput');

    const docsVal = rootEl.querySelector('#srchDocsVal');
    const docKbVal = rootEl.querySelector('#srchDocKbVal');
    const qpsVal = rootEl.querySelector('#srchQpsVal');
    const aclVal = rootEl.querySelector('#srchAclVal');

    const idxGbEl = rootEl.querySelector('#srchIdxGb');
    const idxHintEl = rootEl.querySelector('#srchIdxHint');
    const esRamEl = rootEl.querySelector('#srchEsRam');
    const esRamHintEl = rootEl.querySelector('#srchEsRamHint');
    const tsRamEl = rootEl.querySelector('#srchTsRam');
    const tsRamHintEl = rootEl.querySelector('#srchTsRamHint');
    const barsEl = rootEl.querySelector('#searchEngineBars');
    const verdictEl = rootEl.querySelector('#searchVerdict');
    const presetBtns = rootEl.querySelectorAll('#searchPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateSim() {
      const docs = sliderToDocs(Number(docsInput.value));
      const docKb = Number(docKbInput.value) / 10; // 0.5 .. 10 KB
      const qps = Number(qpsInput.value);
      const acl = Number(aclInput.value); // 1=low, 2=med, 3=strict

      docsVal.textContent = fmtDocs(docs);
      docKbVal.textContent = `${docKb.toFixed(1)} КБ`;
      qpsVal.textContent = `${qps} QPS`;
      aclVal.textContent = acl === 1 ? 'Низкая (лаг до 5с ок)' : acl === 2 ? 'Средняя (до 1–2с)' : 'Строгая (0 мс / ACL)';

      const rawGb = (docs * docKb) / (1024 * 1024);
      // Inverted index + doc_values + stored source ≈ 1.4x raw, ×2 for 1 replica
      const indexWithRepGb = Math.max(0.2, rawGb * 1.4 * 2);

      idxGbEl.textContent = indexWithRepGb >= 1000 ? `${(indexWithRepGb / 1000).toFixed(2)} ТБ` : `${indexWithRepGb.toFixed(1)} ГБ`;
      idxHintEl.textContent = `Сырые данные ~${rawGb.toFixed(1)} ГБ × 1.4 индекс × 2 реплики`;

      // Elastic/OpenSearch RAM: min 3 nodes x 8GB = 24GB for HA; scales ~1:8 index-to-RAM (50% heap + 50% pagecache)
      const esNodes = Math.max(3, Math.ceil(indexWithRepGb / 180) + Math.floor(qps / 500));
      const esRamPerNode = Math.min(64, Math.max(8, Math.pow(2, Math.ceil(Math.log2(Math.max(8, (indexWithRepGb / esNodes) * 0.25 + 6))))));
      const esTotalRam = esNodes * esRamPerNode;
      esRamEl.textContent = `${esTotalRam} ГБ (${esNodes} узл.)`;
      esRamHintEl.textContent = `~${esRamPerNode} ГБ/узел (50% Heap <= 31 ГБ)`;

      // Typesense RAM: ~2.4x raw data + overhead per node
      const tsRamGb = Math.max(2, rawGb * 2.4 + 1.5);
      tsRamEl.textContent = tsRamGb >= 1000 ? `${(tsRamGb / 1000).toFixed(1)} ТБ` : `${tsRamGb.toFixed(1)} ГБ`;
      tsRamHintEl.textContent = tsRamGb > 128 ? 'Слишком дорого держать целиком в RAM' : 'Комфортно помещается в память 1–3 узлов';

      const docsM = docs / 1000000;

      // Scores
      const esScore = clamp(
        Math.round(52 + Math.min(docsM, 60) * 0.72 + (qps > 300 ? 14 : 0) - (docsM < 2 ? 22 : 0) - (acl === 3 ? 12 : 0)),
        20,
        97
      );
      const tsScore = clamp(
        Math.round(88 - Math.max(0, tsRamGb - 64) * 0.38 - (acl === 3 ? 16 : 0) + (qps >= 80 && docsM <= 15 ? 8 : 0) - (docsM > 40 ? 25 : 0)),
        12,
        96
      );
      const paradeScore = clamp(
        Math.round(84 + (acl === 3 ? 14 : acl === 2 ? 4 : -4) - Math.max(0, docsM - 15) * 1.15 - Math.max(0, qps - 220) * 0.065),
        14,
        98
      );
      const ftsScore = clamp(
        Math.round(68 + (acl === 3 ? 8 : 0) - docsM * 4.5 - qps * 0.09),
        10,
        82
      );

      const engines = [
        { name: 'ParadeDB (pg_search)', score: paradeScore, tag: docsM <= 20 && qps <= 300 ? '0 CDC · ACID BM25' : 'упор в ресурсы узла PG' },
        { name: 'Typesense / Meilisearch', score: tsScore, tag: tsRamGb <= 64 ? 'мгновенные опечатки' : 'дорого по RAM' },
        { name: 'OpenSearch / Elastic', score: esScore, tag: docsM >= 15 ? 'шардирование на масштаб' : 'тяжёлый JVM-налог' },
        { name: 'Postgres tsvector (FTS)', score: ftsScore, tag: docsM <= 2 ? 'базовый поиск без BM25' : 'медленный ранг без WAND' }
      ];

      barsEl.innerHTML = engines
        .map((e) => {
          const fill = e.score >= 70 ? 'bar-fill-ok' : e.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${e.name}</strong>
              <div class="bar-track"><div class="bar-fill ${fill}" style="width: ${e.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${e.score}/100 · ${e.tag}</span>
            </div>
          `;
        })
        .join('');

      const sorted = [...engines].sort((a, b) => b.score - a.score);
      const top = sorted[0];
      let verdict = '';
      if (top.name.startsWith('ParadeDB')) {
        verdict = `Лидирует <strong>ParadeDB (pg_search)</strong>: на ${fmtDocs(docs)} документов и ${qps} QPS встроенный Tantivy даёт BM25 и строгую консистентность с OLTP/ACL без содержания отдельного кластера и CDC-пайплайна.`;
      } else if (top.name.startsWith('Typesense')) {
        verdict = `Лидирует <strong>Typesense / Meilisearch</strong>: индекс (~${tsRamGb.toFixed(1)} ГБ в RAM) легко помещается без тяжёлой JVM, обеспечивая мгновенный search-as-you-type с опечатками на ${qps} QPS (синхронизацию ведите через Outbox).`;
      } else {
        verdict = `Лидирует <strong>OpenSearch / Elasticsearch</strong>: объём в <strong>${fmtDocs(docs)}</strong> документов (${indexWithRepGb.toFixed(0)} ГБ индекса) и ${qps} QPS уже оправдывают горизонтальное шардирование на ${esNodes} узлах (${esTotalRam} ГБ RAM) и выделенный CDC-контур.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [docsInput, docKbInput, qpsInput, aclInput].forEach((el) => {
      el.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateSim();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        docsInput.value = p.docsSlider;
        docKbInput.value = p.docKb;
        qpsInput.value = p.qps;
        aclInput.value = p.acl;
        updateSim();
      });
    });
    updateSim();

    /* 3. Tabs */
    const tabBtns = rootEl.querySelectorAll('#searchDuelTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#searchDuelTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#searchOpsTraps .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const open = !item.classList.contains('open');
        item.classList.toggle('open', open);
        if (icon) icon.textContent = open ? '−' : '+';
      });
    });

    /* 5. Quiz (answers evenly spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. На сервере Elasticsearch с 64 ГБ RAM инженер увеличил JVM Heap с 30 ГБ до 40 ГБ, ожидая ускорения. Вместо этого паузы GC выросли, а доступный объём кучи фактически сократился. Почему?',
        options: [
          'При превышении ~32 ГБ отключаются Compressed OOPs (указатели расширяются с 32 до 64 бит), а вдобавок у ядра Linux отбирается память OS Page Cache под файлы сегментов Lucene.',
          'Elasticsearch 8.x аппаратно не поддерживает серверы с более чем 32 ГБ физической RAM.',
          'При куче больше 32 ГБ автоматически выключается алгоритм BM25.',
          'JVM переводит все индексы из формата Lucene в текстовый JSON.'
        ],
        answer: 0,
        explanation: 'Классическое правило эксплуатации Elastic/OpenSearch: JVM Heap <= 50% RAM и строго ниже порога Compressed OOPs (~30–31 ГБ), остальное — OS Page Cache.'
      },
      {
        q: '2. B2B SaaS-приложение на PostgreSQL (2 млн документов, 30 поисковых QPS) требует BM25-поиска, фильтров и мгновенного соблюдения сложных прав доступа (если админ закрыл доступ к проекту, документ обязан исчезнуть из выдачи в ту же миллисекунду). Какой стек даёт наименьший TCO и риск?',
        options: [
          'Кластер из 5 узлов Elasticsearch с ночной переиндексацией по крону.',
          'Отдельный кластер Meilisearch с двойной записью из контроллера приложения.',
          'Расширение ParadeDB (pg_search) прямо внутри PostgreSQL: настоящий BM25 (Tantivy) в той же ACID-транзакции с таблицами прав доступа и RLS без CDC.',
          'Apache Pinot с чтением прав доступа через Kafka.'
        ],
        answer: 2,
        explanation: 'На 2 млн документов и 30 QPS ParadeDB полностью снимает проблему рассинхрона ACL и экономит содержание второго кластера.'
      },
      {
        q: '3. В мульти-тенантной системе создали отдельный индекс Elasticsearch для каждого из 4 000 клиентов (по 2 шарда и 1 реплике = 16 000 шардов по 8 МБ). Кластер начал постоянно терять узлы и тормозить. Как исправить архитектуру?',
        options: [
          'Увеличить число шардов до 5 на каждого клиента, чтобы лучше распараллелить поиск.',
          'Объединить мелких клиентов в общие индексы с фильтрацией по tenant_id и кастомным routing (целевой размер шарда 10–50 ГБ), оставив выделенные индексы только крупнейшим клиентам.',
          'Выключить репликацию и оставить один master-узел без дисков.',
          'Перевести все поля в тип fielddata: true.'
        ],
        answer: 1,
        explanation: 'Oversharding забивает Cluster State и кучу JVM накладными расходами каждого шарда. Укрупнение шардов с routing по tenant_id лечит кластер.'
      },
      {
        q: '4. В чём главное архитектурное различие между Typesense и Meilisearch при росте каталога до 15 млн карточек?',
        options: [
          'Typesense работает только на Windows, а Meilisearch на Linux.',
          'Meilisearch написан на Java и требует 31 ГБ JVM Heap.',
          'Typesense не поддерживает исправление опечаток.',
          'Typesense держит весь поисковый индекс в RAM (быстрый QPS и Raft HA, но выше стоимость памяти), а Meilisearch хранит индекс в memory-mapped LMDB на диске (дешевле по RAM, тяжелее на непрерывном потоке записей).'
        ],
        answer: 3,
        explanation: 'Понимание модели памяти (чистый in-memory против mmap LMDB) позволяет точно предсказать бюджет серверов и поведение при частых обновлениях каталога.'
      },
      {
        q: '5. Почему в OpenSearch функция Segment Replication экономит до 30–40% CPU на узлах данных по сравнению с классической Document Replication?',
        options: [
          'Потому что парсинг текста, токенизация и построение сегментов Lucene выполняются только на первичном шарде, а на реплики по сети копируются уже готовые неизменяемые файлы сегментов.',
          'Потому что OpenSearch перестаёт хранить реплики на диске.',
          'Потому что Segment Replication отключает индексацию числовых полей.',
          'Потому что все запросы перенаправляются только на master-узел.'
        ],
        answer: 0,
        explanation: 'При Document Replication каждая реплика заново тратит CPU на анализ текста и сборку индекса; Segment Replication копирует готовый результат.'
      },
      {
        q: '6. Парсер на сайте маркетплейса запрашивает в Elasticsearch страницы каталога с from=40000&size=20 по индексу из 12 шардов. Почему CPU координатора резко прыгает до 100%?',
        options: [
          'Потому что координатор сбрасывает OS Page Cache при каждом запросе с from > 1000.',
          'Потому что каждый из 12 шардов должен собрать и передать координатору по 40 020 документов (~480 000 записей) для глобальной сортировки; для глубокой прокрутки нужно использовать search_after.',
          'Потому что параметр size=20 слишком велик для протокола HTTP.',
          'Потому что при глубокой пагинации отключается индекс FST.'
        ],
        answer: 1,
        explanation: 'Глубокая пагинация через from/size масштабируется как O(shards × (from + size)) на координаторе. Курсор search_after решает задачу за O(size).'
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
