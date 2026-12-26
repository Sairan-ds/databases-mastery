window.DB_LESSONS['44-database-selection-case-studies'] = {
  lead: 'Собираем всю оптику курса — от физики NVMe и RUM-гипотезы до CDC, квантизации и цены эксплуатации — в шесть сквозных разборов реальных продуктов. Для каждого кейса считаем нагрузку, отсеиваем лишние базы, фиксируем количественные пороги роста и собираем готовый каркас Staff+ RFC.',
  html: `
    <section class="lesson-section">
      <h2 id="reference-blueprint">Опорная карта выбора: как складывается стек из 1–3 ортогональных БД</h2>
      <p>На протяжении 43 уроков мы видели десятки движков — от SQLite и PostgreSQL до CockroachDB, ScyllaDB, ClickHouse, VictoriaLogs и Qdrant. При проектировании реального продукта задача архитектора обратная: не вставить как можно больше знакомых логотипов, а оставить <strong>минимальный ортогональный набор</strong>, где каждая следующая база появляется строго после пробития физического потолка предыдущей.</p>
      <p>Кликните по блокам опорной архитектуры ниже, чтобы увидеть роль каждого слоя, типичный порог его включения и главную ошибку, которую совершают при склейке слоёв.</p>

      <div class="widget-card" id="capstoneArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Опорная архитектура данных 2026: от ядра OLTP к профильным проекциям</div>
            <div class="widget-subtitle">Кликните по любому слою, чтобы открыть критерий включения, шорт-лист и типичный антипаттерн</div>
          </div>
          <span class="badge badge-cobalt">Master Blueprint</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Опорная архитектура данных: OLTP ядро, горячий кэш, Outbox/CDC и три профильных проекции (OLAP, Поиск/Вектор, High-Write LSM)">
              <defs>
                <marker id="capArrow44" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="218" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">ЯДРО (ИСТИНА + КЭШ)</text>

              <rect x="250" y="14" width="184" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="264" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">ШИНА СОБЫТИЙ</text>

              <rect x="452" y="14" width="314" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="466" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">ПРОЕКЦИИ ПО EXIT TRIGGERS</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="123" y1="124" x2="123" y2="160" marker-end="url(#capArrow44)" />
                <line class="svg-arrow" x1="216" y1="88" x2="266" y2="128" marker-end="url(#capArrow44)" />
                <line class="svg-arrow" x1="418" y1="112" x2="470" y2="76" marker-end="url(#capArrow44)" />
                <line class="svg-arrow" x1="418" y1="138" x2="470" y2="144" marker-end="url(#capArrow44)" />
                <line class="svg-arrow" x1="418" y1="164" x2="470" y2="210" marker-end="url(#capArrow44)" />
              </g>

              <g class="svg-node active" data-node="oltpCore" tabindex="0">
                <rect x="28" y="52" width="190" height="72" rx="10" />
                <text class="node-label" x="123" y="82" text-anchor="middle">OLTP Ядро (ACID)</text>
                <text class="node-sub" x="123" y="102" text-anchor="middle">Postgres / MySQL / NewSQL</text>
              </g>

              <g class="svg-node" data-node="hotCache" tabindex="0">
                <rect x="28" y="162" width="190" height="68" rx="10" />
                <text class="node-label" x="123" y="191" text-anchor="middle">Горячий кэш / KV</text>
                <text class="node-sub" x="123" y="210" text-anchor="middle">Valkey / Dragonfly</text>
              </g>

              <g class="svg-node" data-node="cdcBus" tabindex="0">
                <rect x="268" y="88" width="150" height="96" rx="10" />
                <text class="node-label" x="343" y="124" text-anchor="middle">Outbox + CDC</text>
                <text class="node-sub" x="343" y="144" text-anchor="middle">Debezium / WAL</text>
                <text class="node-sub" x="343" y="160" text-anchor="middle">Kafka / Redpanda</text>
              </g>

              <g class="svg-node" data-node="olapLayer" tabindex="0">
                <rect x="472" y="48" width="278" height="54" rx="10" />
                <text class="node-label" x="611" y="72" text-anchor="middle">OLAP, Логи и Lakehouse</text>
                <text class="node-sub" x="611" y="90" text-anchor="middle">ClickHouse · DuckDB · Iceberg · VictoriaLogs</text>
              </g>

              <g class="svg-node" data-node="searchVector" tabindex="0">
                <rect x="472" y="116" width="278" height="54" rx="10" />
                <text class="node-label" x="611" y="140" text-anchor="middle">Поиск и Векторы (RAG)</text>
                <text class="node-sub" x="611" y="158" text-anchor="middle">ParadeDB/pgvector → OpenSearch / Qdrant</text>
              </g>

              <g class="svg-node" data-node="highWrite" tabindex="0">
                <rect x="472" y="184" width="278" height="54" rx="10" />
                <text class="node-label" x="611" y="208" text-anchor="middle">Сверхбыстрая запись (LSM)</text>
                <text class="node-sub" x="611" y="226" text-anchor="middle">ScyllaDB / DynamoDB (100k+ writes/s)</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="capstoneInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="six-case-studies">Шесть реальных продуктов: разбор стека, отказов и порогов роста</h2>
      <p>Переключайте вкладки, чтобы разобрать каждый из шести продуктов: профиль нагрузки, шорт-лист конкурентов, выбранный минимальный стек, от каких баз осознанно отказались и какие числовые триггеры запускают эволюцию архитектуры.</p>

      <div class="widget-card" id="caseStudyTabsWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Практикум по 6 доменам: от финтеха до глобального мессенджера</div>
            <div class="widget-subtitle">Реальные числа, отсечение маркетинга и план эволюции на 24 месяца</div>
          </div>
          <span class="badge badge-violet">6 Case Studies</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="c1">1. Финтех-леджер</button>
            <button type="button" class="tab-btn" data-tab="c2">2. Маркетплейс</button>
            <button type="button" class="tab-btn" data-tab="c3">3. B2B SaaS</button>
            <button type="button" class="tab-btn" data-tab="c4">4. IoT / Логи</button>
            <button type="button" class="tab-btn" data-tab="c5">5. Корп. AI RAG</button>
            <button type="button" class="tab-btn" data-tab="c6">6. Глобальный чат</button>
          </div>

          <div class="tab-panel active" data-panel="c1">
            <h3>Кейс 1. Финтех-леджер (проводки, балансы, аудит регулятора)</h3>
            <p><strong>Профиль нагрузки:</strong> 3 000–12 000 TPS, строгая двойная запись (дебет = кредит), ноль потерянных транзакций (RPO = 0), защита от Write Skew и двойного списания, 7 лет хранения истории.</p>
            <p><strong>Выбранный стек:</strong> <strong>PostgreSQL 17</strong> (синхронная реплика в соседнем AZ, <code>synchronous_commit = remote_apply</code>, партиционирование журнала проводок по месяцам, <code>Serializable</code> или явные блокировки счетов по упорядоченному <code>account_id</code>) + <strong>ClickHouse</strong> через Outbox/Debezium для антифрод-отчётов и сверки.</p>
            <p><strong>От чего отказались:</strong> MongoDB и Cassandra (нет дешёвых многосчётных ACID-транзакций), CockroachDB на одном регионе (лишние 3× к латентности и цене железа, пока не требуется multi-region active-active).</p>
            <p><strong>Exit Trigger:</strong> при росте записи сверх 30–40k TPS или требовании активной записи сразу в двух континентах — шардирование по счетам/регионам либо переход на CockroachDB/Spanner/TigerBeetle (специализированный леджер).</p>
          </div>

          <div class="tab-panel" data-panel="c2">
            <h3>Кейс 2. Маркетплейс (каталог 4M SKU, остатки, фасетный поиск)</h3>
            <p><strong>Профиль нагрузки:</strong> 25 000 RPS чтений карточек и поиска, 1 500 TPS оформления заказов и резервирования остатков, переменный набор атрибутов у разных категорий товаров, опечатки и 15 фасетных фильтров.</p>
            <p><strong>Выбранный стек:</strong> <strong>PostgreSQL</strong> (заказы, остатки, цены, мастер-каталог с <code>JSONB</code>) + <strong>Valkey</strong> (кэш карточек, корзин и rate-limit) + <strong>OpenSearch</strong> (или Typesense/Meilisearch для мгновенного поиска с фасетами и морфологией, синхронизация через Transactional Outbox + Kafka).</p>
            <p><strong>От чего отказались:</strong> отдельная MongoDB ради атрибутов (Postgres JSONB закрывает мастер-данные без второй OLTP-базы), прямой Dual-Write в OpenSearch (гарантированный рассинхрон цен и остатков).</p>
            <p><strong>Exit Trigger:</strong> если кликстрим и отчёты продавцов начнут грузить read-реплику Postgres выше 30% IOPS — выносим аналитику в ClickHouse по той же шине Outbox/Kafka.</p>
          </div>

          <div class="tab-panel" data-panel="c3">
            <h3>Кейс 3. Multi-tenant B2B SaaS + клиентские аналитические дашборды</h3>
            <p><strong>Профиль нагрузки:</strong> 6 000 компаний-клиентов, от 10k до 50M строк у крупнейших тенантов (эффект шумного соседа), 4 000 RPS OLTP и интерактивные BI-графики внутри личного кабинета за 12 месяцев.</p>
            <p><strong>Выбранный стек:</strong> <strong>PostgreSQL</strong> (OLTP с партиционированием/шардированием по <code>tenant_id</code> через Citus или выделенные кластеры для топ-5% enterprise-клиентов) + <strong>ClickHouse</strong> (или DuckDB поверх Parquet/Iceberg в S3 для нечастых выгрузок) для клиентских дашбордов.</p>
            <p><strong>От чего отказались:</strong> запуск <code>GROUP BY</code> за год прямо на OLTP-реплике (вымывает буферный пул и роняет latency соседей), отдельная БД-инстанс на каждого из 6 000 мелких клиентов (кошмар миграций схем).</p>
            <p><strong>Exit Trigger:</strong> пока суммарный объём аналитики меньше 1–2 ТБ и запросы редкие, хватает read-реплики Postgres с материализованными витринами или DuckDB; выше 2 ТБ и при 100+ одновременных графиков — ClickHouse с <code>ORDER BY (tenant_id, ts)</code>.</p>
          </div>

          <div class="tab-panel" data-panel="c4">
            <h3>Кейс 4. Платформа IoT и Observability (2 млн событий/сек, 3 ТБ логов/день)</h3>
            <p><strong>Профиль нагрузки:</strong> непрерывный поток телеметрии датчиков и OpenTelemetry логов/трейсов, 95% — последовательные вставки батчами, хранение 90 дней, быстрый поиск по <code>device_id</code> / <code>trace_id</code>, 8 млн активных метрических серий K8s.</p>
            <p><strong>Выбранный стек:</strong> <strong>VictoriaMetrics</strong> для инфраструктурных метрик (PromQL/MetricsQL с минимальным RAM) + <strong>ClickHouse</strong> (с OTel Collector, батчевыми вставками, skipping-индексами и S3-тирингом) для логов, трейсов и IoT-событий + компактный <strong>PostgreSQL</strong> только для реестра устройств и биллинга.</p>
            <p><strong>От чего отказались:</strong> кластер Elasticsearch для 3 ТБ/день (в 8–12× дороже по RAM/диску), хранение сырой телеметрии в Postgres (не выдержит поток и цену диска).</p>
            <p><strong>Exit Trigger:</strong> если поток IoT скромный (&lt;50k точек/с) и критичны SQL JOIN с PostGIS/тарифами — достаточно TimescaleDB и VictoriaLogs без большого кластера ClickHouse.</p>
          </div>

          <div class="tab-panel" data-panel="c5">
            <h3>Кейс 5. Корпоративный AI-поиск (RAG) по 12M фрагментов с жёстким ACL</h3>
            <p><strong>Профиль нагрузки:</strong> 12M чанков (1536d) из Confluence, договоров и тикетов; 120 QPS поиска; динамическая матрица прав доступа (отделы, роли, секретные проекты); мгновенное удаление документов и гибридный поиск по точным номерам договоров + смыслу.</p>
            <p><strong>Выбранный стек:</strong> <strong>PostgreSQL</strong> (на выделенной read-реплике с быстрым локальным NVMe) с <strong>pgvector 0.8 + pgvectorscale (StreamingDiskANN)</strong> для семантики и <strong>ParadeDB (BM25)</strong> / FTS для точных артикулов, объединение через RRF и нативный <code>JOIN</code> с таблицей прав доступа в одной транзакции.</p>
            <p><strong>От чего отказались:</strong> Pinecone Serverless (запрет облачного выноса корп. данных + рассинхрон ACL), Milvus 2.x (избыточная инфраструктура на 12M векторов).</p>
            <p><strong>Exit Trigger:</strong> при росте свыше 50M векторов или 400+ QPS — вынос векторного индекса в on-premise <strong>Qdrant</strong> с tenant/group payload-фильтром и обязательной пост-проверкой top-30 ID по правам в PostgreSQL.</p>
          </div>

          <div class="tab-panel" data-panel="c6">
            <h3>Кейс 6. Глобальный мессенджер (триллионы сообщений, 500k writes/s)</h3>
            <p><strong>Профиль нагрузки:</strong> сотни тысяч новых сообщений в секунду, строгий порядок внутри канала <code>(channel_id, bucket, message_id)</code>, хранение сотен терабайт истории, предсказуемый p99 &lt; 15 мс без пауз сборки мусора.</p>
            <p><strong>Выбранный стек:</strong> <strong>ScyllaDB</strong> (C++ Seastar, shard-per-core, LSM на локальном NVMe, моделирование с временными бакетами по 10 дней на канал) для хранения сообщений + <strong>PostgreSQL</strong> для профилей пользователей, платежей и настроек прав + <strong>Valkey</strong> для статусов онлайн и счётчиков непрочитанных.</p>
            <p><strong>От чего отказались:</strong> одиночный PostgreSQL для сообщений (упрётся в случайный I/O B-Tree и десятки шардов с тяжёлым VACUUM), Apache Cassandra на JVM при жёстком p99 (риск пауз GC на больших кучах и в 2–3× больше нод — реальный кейс переезда Discord).</p>
            <p><strong>Exit Trigger:</strong> до 30–50k сообщений/сек и &lt;5 ТБ истории шардированный PostgreSQL или Citus проще и дешевле; ScyllaDB окупается именно за порогом сотен тысяч записей в секунду и десятков терабайт.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="rfc-stress-tester">Интерактивный стресс-тестер RFC: проверьте стек при росте в 10×</h2>
      <p>Выберите один из шести продуктов и покрутите масштаб нагрузки, размер команды и требования к географии. Инструмент покажет, какой минимальный стек нужен на текущей фазе, что сломается первым при росте и какие формулировки стоит включить в ваш RFC.</p>

      <div class="widget-card" id="rfcScorerWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Конструктор архитектурного решения и Exit Triggers (RFC)</div>
            <div class="widget-subtitle">Проверка выбранного стека по масштабу, команде, географии и строгой консистентности</div>
          </div>
          <span class="badge badge-accent">Staff+ RFC Workbench</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="rfcCasePresets">
            <button type="button" class="preset-btn active" data-case="fintech">Финтех-леджер</button>
            <button type="button" class="preset-btn" data-case="market">Маркетплейс</button>
            <button type="button" class="preset-btn" data-case="saas">B2B SaaS</button>
            <button type="button" class="preset-btn" data-case="iot">IoT / Логи</button>
            <button type="button" class="preset-btn" data-case="rag">Корп. AI RAG</button>
            <button type="button" class="preset-btn" data-case="chat">Мессенджер</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Множитель масштаба нагрузки (1× = старт, 20× = гигант)</span>
                <span class="calc-field-val" id="rfcScaleVal">3×</span>
              </span>
              <input type="range" id="rfcScaleInput" min="1" max="20" step="1" value="3" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Инженеры в команде эксплуатации и бэкенда</span>
                <span class="calc-field-val" id="rfcTeamVal">18 чел.</span>
              </span>
              <input type="range" id="rfcTeamInput" min="4" max="100" step="2" value="18" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Активных географических регионов записи</span>
                <span class="calc-field-val" id="rfcRegionsVal">1 регион</span>
              </span>
              <input type="range" id="rfcRegionsInput" min="1" max="3" step="1" value="1" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Жёсткость SLA по хвосту p99 (мс)</span>
                <span class="calc-field-val" id="rfcSlaVal">25 мс</span>
              </span>
              <input type="range" id="rfcSlaInput" min="10" max="200" step="5" value="25" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Рекомендуемый стек</div>
              <div class="metric-value" id="rfcStackVal">Postgres + CH</div>
              <div class="metric-hint" id="rfcStackHint">2 движка (оптимум)</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Сложность эксплуатации</div>
              <div class="metric-value" id="rfcOpsVal">Умеренная</div>
              <div class="metric-hint" id="rfcOpsHint">По силам команде</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Первая точка слома</div>
              <div class="metric-value" id="rfcBreakVal">Write TPS / WAL</div>
              <div class="metric-hint" id="rfcBreakHint">Отслеживайте метрику</div>
            </div>
          </div>

          <div class="bar-rows" id="rfcBars"></div>
          <div class="calc-verdict" id="rfcVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="rfc-template">Каркас Staff+ RFC для защиты выбора базы данных</h2>
      <p>Когда вы приносите архитектурное решение на техсовет, сильный документ занимает 1.5–2 страницы и отвечает ровно на семь вопросов без общих фраз:</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Раздел RFC</th>
              <th>Что должно быть внутри (с цифрами)</th>
              <th>За что режут слабые RFC</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>1. Профиль нагрузки (сейчас и через 18 мес.)</strong></td>
              <td>RPS чтения/записи, размер записи, объём данных и горячего рабочего набора, p99 SLA, RPO/RTO.</td>
              <td>Формулировки «высокая нагрузка» и «много данных» без порядков величин.</td>
            </tr>
            <tr>
              <td><strong>2. Неизменяемые инварианты</strong></td>
              <td>Нужен ли строгий ACID между таблицами, защита от Write Skew, мгновенный ACL, закон о локализации данных.</td>
              <td>Выбор NoSQL там, где бизнес не готов терять деньги или консистентность.</td>
            </tr>
            <tr>
              <td><strong>3. Почему не хватает текущей БД</strong></td>
              <td>Конкретная физическая ось RUM (random IOPS, размер RAM, scan bandwidth, compaction, кардинальность).</td>
              <td>«Новая база популярна в блогах» без доказанного упора в предел текущей.</td>
            </tr>
            <tr>
              <td><strong>4. Шорт-лист 2–3 кандидатов</strong></td>
              <td>Честное сравнение по 5 критериям + итог короткого open-loop бенчмарка на 2–3× RAM.</td>
              <td>Сравнение с соломенным чучелом или цитирование графиков вендора.</td>
            </tr>
            <tr>
              <td><strong>5. Склейка и консистентность</strong></td>
              <td>Outbox/CDC, идемпотентность, <code>max_slot_wal_keep_size</code>, джоба сверки расхождений.</td>
              <td>Стрелка «синхронизируем через Kafka» без обработки сбоев и дрейфа.</td>
            </tr>
            <tr>
              <td><strong>6. Операционка и TCO</strong></td>
              <td>Бэкапы и restore drill, план апгрейда, кто дежурит в 3 часа ночи, стоимость инстансов + часы команды.</td>
              <td>Учёт только облачного прайса без стоимости поддержки и онколла.</td>
            </tr>
            <tr>
              <td><strong>7. Exit Triggers и план отката</strong></td>
              <td>Количественные пороги следующего шага и способ откатить переезд (Shadow Read + Reverse Sync).</td>
              <td>Отсутствие пути назад после Cutover.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Финальный экзамен: 6 кейсов Staff+ по выбору стека БД</h2>
      <p>По одному сквозному сценарию на каждый из шести продуктов. Выберите наиболее трезвое инженерное решение.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Финальная практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Итоговая практика: одностраничный ADR для вашего продукта</div>
        <p>Выберите главную систему, с которой вы работаете сейчас (или проект вашей мечты), и заполните в заметках 7 пунктов из таблицы Staff+ RFC выше: профиль нагрузки, инварианты, минимальный стек из 1–3 БД, от каких баз вы отказываетесь, как устроена синхронизация (Outbox/CDC) и какие два числовых Exit Trigger заставят вас пересмотреть стек через год. Этот черновик можно сразу нести на следующее архитектурное ревью.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Martin Kleppmann — «Designing Data-Intensive Applications», Ch. 12: The Future of Data Systems</strong> — синтез потоковой архитектуры, производных данных, сквозной целостности и выбора инструментов.</li>
        <li><strong>Architecture Decision Records (ADR) &amp; Staff Engineering RFC Templates</strong> (Will Larson — «Staff Engineer», Michael Nygard — Documenting Architecture Decisions) — практика фиксации компромиссов и критериев пересмотра решений.</li>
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

    /* 1. Interactive Reference Blueprint Diagram */
    const bpNodes = {
      oltpCore: {
        title: 'OLTP Ядро — единственный источник правды',
        badge: 'System of Record',
        desc: 'Хранит критическое состояние бизнеса: заказы, деньги, профили, права доступа и контракты. В 85% систем это PostgreSQL или MySQL (InnoDB); Distributed SQL (CockroachDB/Spanner/Yugabyte) берут лишь при реальной нужде в multi-region active-active записи.',
        leftLabel: 'Реальный потолок 1 узла',
        leftVal: 'До 5–15 ТБ и 20–50k TPS при грамотных индексах, PgBouncer, партиционировании и read-репликах.',
        rightLabel: 'Главная ошибка',
        rightVal: 'Убивать OLTP-ядро тяжёлыми аналитическими GROUP BY или бесконечными очередями без выноса.'
      },
      hotCache: {
        title: 'Горячий кэш и эфемерные структуры',
        badge: 'Valkey / Dragonfly',
        desc: 'Снимает десятки и сотни тысяч однотипных чтений с OLTP, хранит сессии, счётчики rate-limiting, лидерборды и распределённые локи с субмиллисекундной задержкой.',
        leftLabel: 'Когда добавлять',
        leftVal: 'Когда кэш в памяти приложения не подходит (нужен общий кэш на десятки подов) или OLTP тратит >40% CPU на повторные SELECT.',
        rightLabel: 'Главная ошибка',
        rightVal: 'Превращать кэш в единственный источник финансовых данных без понимания окна потери при failover.'
      },
      cdcBus: {
        title: 'Шина синхронизации: Outbox + CDC (Debezium / Kafka)',
        badge: 'Асинхронная склейка',
        desc: 'Единственно надёжный мост между OLTP-ядром и производными хранилищами. Гарантирует атомарность с бизнес-транзакцией и развязывает скорость записи OLTP от скорости индексации поиска или OLAP.',
        leftLabel: 'Обязательная гигиена',
        leftVal: 'max_slot_wal_keep_size, идемпотентный консьюмер с проверкой версий и регулярный Reconciliation.',
        rightLabel: 'Главная ошибка',
        rightVal: 'Прямой Dual-Write из HTTP-хендлера сразу в две разные БД.'
      },
      olapLayer: {
        title: 'Аналитика, логи и Lakehouse',
        badge: 'ClickHouse / DuckDB / Iceberg',
        desc: 'Колоночные движки сжимают события и логи в 8–20 раз и сканируют миллиарды строк за сотни миллисекунд. Для инфра-метрик и логов с минимальным RAM — VictoriaMetrics/VictoriaLogs; для единого аналитического контура — ClickHouse и открытый формат Apache Iceberg на S3.',
        leftLabel: 'Триггер включения',
        leftVal: 'От 1–2 ТБ аналитики/логов или когда BI-отчёты начинают отбирать >25% IOPS реплики OLTP.',
        rightLabel: 'Главная ошибка',
        rightVal: 'Делать частые точечные UPDATE и одиночные INSERT по одной строке в ClickHouse.'
      },
      searchVector: {
        title: 'Полнотекстовый и векторный поиск (RAG)',
        badge: 'ParadeDB/pgvector → OpenSearch/Qdrant',
        desc: 'На старте и среднем масштабе (до 10–50M векторов / 5–20M документов) живите внутри PostgreSQL (pgvector + pgvectorscale + ParadeDB) ради мгновенного ACL. Выделенный OpenSearch/Typesense или Qdrant/Milvus подключайте по пробитому порогу QPS и объёма.',
        leftLabel: 'Обязательный паттерн',
        leftVal: 'Гибридный поиск (BM25 + ANN через RRF) и финальная проверка прав ACL в основной БД.',
        rightLabel: 'Главная ошибка',
        rightVal: 'Содержать тяжёлый JVM-кластер Elasticsearch ради поиска по 200 тысячам карточек.'
      },
      highWrite: {
        title: 'Сверхбыстрая запись и петабайтный KV (LSM)',
        badge: 'ScyllaDB / DynamoDB',
        desc: 'Специализированный слой для потоков 100k–1M+ записей в секунду с предсказуемым p99 и простым query-first доступом по ключу партиции (мессенджеры, игровые события, антифрод-профили, ленты).',
        leftLabel: 'Триггер включения',
        leftVal: 'Стабильно >50–100k writes/s или >20–50 ТБ горячих данных, где B-Tree упирается в random write IOPS.',
        rightLabel: 'Главная ошибка',
        rightVal: 'Выбрать Wide-Column, а потом пытаться строить произвольные аналитические фильтры и JOIN.'
      }
    };

    const inspectorEl = rootEl.querySelector('#capstoneInspector');
    const svgNodes = rootEl.querySelectorAll('#capstoneArchWidget .svg-node');

    function selectBpNode(key) {
      const item = bpNodes[key] || bpNodes.oltpCore;
      svgNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === key));
      inspectorEl.innerHTML = `
        <div class="inspector-head">
          <div class="inspector-title">${item.title}</div>
          <span class="badge badge-accent">${item.badge}</span>
        </div>
        <p style="margin: 0;">${item.desc}</p>
        <div class="inspector-grid">
          <div class="inspector-cell">
            <div class="inspector-cell-label">${item.leftLabel}</div>
            <div>${item.leftVal}</div>
          </div>
          <div class="inspector-cell">
            <div class="inspector-cell-label">${item.rightLabel}</div>
            <div>${item.rightVal}</div>
          </div>
        </div>
      `;
    }

    svgNodes.forEach((node) => {
      node.addEventListener('click', () => selectBpNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectBpNode(node.dataset.node);
        }
      });
    });
    selectBpNode('oltpCore');

    /* 2. Case Study Tabs */
    const tabBtns = rootEl.querySelectorAll('#caseStudyTabsWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#caseStudyTabsWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 3. Interactive RFC Stack Stress-Tester */
    const caseConfigs = {
      fintech: {
        title: 'Финтех-леджер',
        smallStack: 'PostgreSQL (sync AZ)',
        midStack: 'PostgreSQL + ClickHouse (CDC)',
        bigStack: 'Sharded PG / CockroachDB + ClickHouse',
        breakSmall: 'Lock contention на горячих счетах',
        breakBig: 'Кросс-регион кворум Raft / TPS WAL',
        exitText: 'Выносить антифрод в ClickHouse при >1 ТБ проводок; переходить к шардированию или Distributed SQL при >35k TPS или active-active в нескольких регионах.'
      },
      market: {
        title: 'Маркетплейс',
        smallStack: 'PostgreSQL (JSONB + ParadeDB)',
        midStack: 'Postgres + Valkey + OpenSearch',
        bigStack: 'Postgres + Valkey + OpenSearch + ClickHouse',
        breakSmall: 'Фасетный поиск на >5M SKU',
        breakBig: 'Синхронизация остатков и lag Outbox',
        exitText: 'Добавлять OpenSearch/Typesense при >3–5M SKU и >150 QPS фасетного поиска; выносить аналитику в ClickHouse, когда отчёты съедают >25% IOPS реплики.'
      },
      saas: {
        title: 'Multi-tenant B2B SaaS',
        smallStack: 'PostgreSQL (+ DuckDB для выгрузок)',
        midStack: 'PostgreSQL + ClickHouse (по tenant_id)',
        bigStack: 'Citus/Sharded PG + ClickHouse + Valkey',
        breakSmall: 'Шумный сосед на BI-дашбордах',
        breakBig: 'Перекос крупных тенантов (hot shard)',
        exitText: 'Выносить клиентскую аналитику в ClickHouse при >1.5 ТБ и >50 одновременных графиков; изолировать топ-5% enterprise-тенантов в отдельные шарды/БД.'
      },
      iot: {
        title: 'IoT и Observability',
        smallStack: 'TimescaleDB + VictoriaMetrics/Logs',
        midStack: 'VictoriaMetrics + ClickHouse + Postgres',
        bigStack: 'VictoriaMetrics + ClickHouse (S3) + Kafka',
        breakSmall: 'Взрыв кардинальности тегов / RAM',
        breakBig: 'Too many parts и бюджет S3/NVMe',
        exitText: 'Переходить с TimescaleDB на ClickHouse при >100k событий/с или >500 ГБ логов/день; держать метрики K8s в VictoriaMetrics, а бизнес-реестр в Postgres.'
      },
      rag: {
        title: 'Корпоративный AI RAG',
        smallStack: 'PostgreSQL (pgvector + ParadeDB)',
        midStack: 'Postgres (pgvectorscale DiskANN, replica)',
        bigStack: 'Postgres (ACL) + Qdrant/Milvus + Outbox',
        breakSmall: 'HNSW не влезает в RAM без SQ8',
        breakBig: 'Пересборка индекса >50M векторов и QPS',
        exitText: 'Оставаться в Postgres (pgvectorscale) до 30–50M векторов ради транзакционного ACL; при выносе в Qdrant делать обязательный post-check прав по top-30 ID.'
      },
      chat: {
        title: 'Глобальный мессенджер',
        smallStack: 'PostgreSQL (партиции) + Valkey',
        midStack: 'Sharded PG / ScyllaDB + Valkey',
        bigStack: 'ScyllaDB + Postgres + Valkey + Kafka',
        breakSmall: 'Random Write IOPS B-Tree и VACUUM',
        breakBig: 'Горячие каналы (hot partition) и кросс-регион',
        exitText: 'Переносить сообщения из Postgres в ScyllaDB при >50k сообщений/с или >10 ТБ истории; обязательно делать time-bucketing по (channel_id, bucket).'
      }
    };

    let currentCaseKey = 'fintech';
    const scaleInput = rootEl.querySelector('#rfcScaleInput');
    const teamInput = rootEl.querySelector('#rfcTeamInput');
    const regionsInput = rootEl.querySelector('#rfcRegionsInput');
    const slaInput = rootEl.querySelector('#rfcSlaInput');

    const scaleVal = rootEl.querySelector('#rfcScaleVal');
    const teamVal = rootEl.querySelector('#rfcTeamVal');
    const regionsVal = rootEl.querySelector('#rfcRegionsVal');
    const slaVal = rootEl.querySelector('#rfcSlaVal');

    const stackValEl = rootEl.querySelector('#rfcStackVal');
    const stackHintEl = rootEl.querySelector('#rfcStackHint');
    const opsValEl = rootEl.querySelector('#rfcOpsVal');
    const opsHintEl = rootEl.querySelector('#rfcOpsHint');
    const breakValEl = rootEl.querySelector('#rfcBreakVal');
    const breakHintEl = rootEl.querySelector('#rfcBreakHint');
    const barsEl = rootEl.querySelector('#rfcBars');
    const verdictEl = rootEl.querySelector('#rfcVerdict');
    const caseBtns = rootEl.querySelectorAll('#rfcCasePresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateRfcScorer() {
      const cfg = caseConfigs[currentCaseKey] || caseConfigs.fintech;
      const scale = Number(scaleInput.value); // 1 .. 20
      const team = Number(teamInput.value); // 4 .. 100
      const regions = Number(regionsInput.value); // 1 .. 3
      const slaMs = Number(slaInput.value); // 10 .. 200

      scaleVal.textContent = `${scale}×`;
      teamVal.textContent = `${team} чел.`;
      regionsVal.textContent = `${regions} ${pluralRu(regions, ['регион', 'региона', 'регионов'])}`;
      slaVal.textContent = `${slaMs} мс`;

      let chosenStack = cfg.smallStack;
      let dbCount = 1;
      if (scale >= 11 || regions >= 3) {
        chosenStack = cfg.bigStack;
        dbCount = currentCaseKey === 'market' || currentCaseKey === 'chat' ? 4 : 3;
      } else if (scale >= 4 || regions === 2) {
        chosenStack = cfg.midStack;
        dbCount = currentCaseKey === 'rag' ? 1 : currentCaseKey === 'market' || currentCaseKey === 'iot' ? 3 : 2;
      } else {
        dbCount = currentCaseKey === 'iot' || currentCaseKey === 'chat' ? 2 : 1;
      }

      if (regions >= 2 && (currentCaseKey === 'fintech' || currentCaseKey === 'saas') && scale >= 5) {
        chosenStack = `${chosenStack} (+ geo-routing / NewSQL)`;
      }

      const geoLatencyFloor = regions === 1 ? 4 : regions === 2 ? 45 : 95;
      const slaFeasible = !(regions >= 2 && slaMs < geoLatencyFloor && (currentCaseKey === 'fintech' || currentCaseKey === 'market'));

      stackValEl.textContent = chosenStack.length > 26 ? `${dbCount} ${pluralRu(dbCount, ['движок', 'движка', 'движков'])}` : chosenStack;
      stackHintEl.textContent = chosenStack;

      const peoplePerDb = team / dbCount;
      let opsLabel = 'Комфортная';
      let opsHint = `${peoplePerDb.toFixed(1)} инж. на каждый движок`;
      if (peoplePerDb < 4 || (regions >= 2 && team < 20)) {
        opsLabel = 'Перегруз';
        opsHint = 'Команде тяжело тянуть онколл — упрощайте или берите managed';
      } else if (peoplePerDb < 7) {
        opsLabel = 'Умеренная';
        opsHint = 'Требуется дисциплина и автоматизация';
      }
      opsValEl.textContent = opsLabel;
      opsHintEl.textContent = opsHint;

      breakValEl.textContent = scale >= 10 || regions >= 2 ? cfg.breakBig : cfg.breakSmall;
      breakHintEl.textContent = !slaFeasible ? 'Скорость света мешает p99 SLA!' : 'Главный фокус мониторинга';

      const fitScore = clamp(Math.round(92 - (!slaFeasible ? 38 : 0) - (scale > 15 && dbCount === 1 ? 25 : 0)), 18, 97);
      const opsScore = clamp(Math.round(Math.min(96, peoplePerDb * 11) - (regions - 1) * 14), 15, 96);
      const simplicityScore = clamp(Math.round(98 - (dbCount - 1) * 14 - (regions - 1) * 12), 25, 96);

      const bars = [
        { name: 'Соответствие физике и SLA', score: fitScore, label: slaFeasible ? `p99 ≤ ${slaMs} мс` : 'конфликт с RTT!' },
        { name: 'Готовность команды к онколлу', score: opsScore, label: `${team} чел. / ${dbCount} БД` },
        { name: 'Прагматизм и простота стека', score: simplicityScore, label: `${dbCount} ${pluralRu(dbCount, ['движок', 'движка', 'движков'])}` }
      ];

      barsEl.innerHTML = bars
        .map((b) => {
          const fillClass = b.score >= 70 ? 'bar-fill-ok' : b.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${b.name}</strong>
              <div class="bar-track"><div class="bar-fill ${fillClass}" style="width: ${b.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${b.score}/100 · ${b.label}</span>
            </div>
          `;
        })
        .join('');

      let geoWarning = '';
      if (!slaFeasible) {
        geoWarning = ` <strong>Физический блокер:</strong> при ${regions} активных регионах записи строгий глобальный консенсус требует кросс-регионального RTT (~${geoLatencyFloor}+ мс), что нарушает целевой SLA ${slaMs} мс. Выход — привязать клиентов к домашнему региону (geo-partitioning) либо ослабить SLA записи.`;
      } else if (peoplePerDb < 4) {
        geoWarning = ` <strong>Предупреждение по команде:</strong> ${team} ${pluralRu(team, ['инженер', 'инженера', 'инженеров'])} на ${dbCount} ${pluralRu(dbCount, ['движок', 'движка', 'движков'])} — высокий риск выгорания на онколле. Рассмотрите managed-сервисы или отложите вынос вторичной БД до пробития exit trigger.`;
      }

      verdictEl.innerHTML = `<strong>Черновик RFC (${cfg.title}, масштаб ${scale}×):</strong> базовый стек — <strong>${chosenStack}</strong>. ${cfg.exitText}${geoWarning}`;
    }

    [scaleInput, teamInput, regionsInput, slaInput].forEach((inp) => {
      inp.addEventListener('input', updateRfcScorer);
    });

    caseBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        currentCaseKey = btn.dataset.case;
        caseBtns.forEach((b) => b.classList.toggle('active', b === btn));
        updateRfcScorer();
      });
    });
    updateRfcScorer();

    /* 4. Final Capstone Quiz (6 questions, 1 per product, answers evenly spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. [Финтех-леджер] Платёжный стартап работает в одном регионе (5 000 TPS, RPO = 0) и выбирает ядро для двойной записи проводок. Какой стек даст максимальную надёжность без лишней латентности?',
        options: [
          'Cassandra с уровнем согласованности ONE для скорости.',
          'PostgreSQL с синхронной репликой в соседней зоне доступности (synchronous_commit = remote_apply), строгой изоляцией и выносом аналитики в ClickHouse через Outbox.',
          'MongoDB на одном узле без журнала.',
          'ClickHouse как основная база для списания балансов.'
        ],
        answer: 1,
        explanation: 'На одном регионе и 5 000 TPS PostgreSQL с синхронной репликой даёт строгий ACID, RPO = 0 и минимальную задержку, а аналитика не мешает проводкам.'
      },
      {
        q: '2. [Маркетплейс] В маркетплейсе 3.5 млн товаров, 18 фасетных фильтров и 15k RPS на каталог. Команда хочет убрать постоянный рассинхрон цен и остатков между PostgreSQL и OpenSearch. Что исправит корень проблемы?',
        options: [
          'Убрать прямой Dual-Write из API и перевести индексацию OpenSearch на Transactional Outbox (+ Debezium/Kafka) с монотонной версией события и регулярным Reconciliation.',
          'Перенести все заказы и остатки из PostgreSQL внутрь OpenSearch.',
          'Очищать и пересоздавать индекс OpenSearch целиком каждые 5 минут.',
          'Отключить реплики в OpenSearch.'
        ],
        answer: 0,
        explanation: 'Transactional Outbox с версионированием и сверкой расхождений навсегда убирает потери и гонки порядка, оставляя PostgreSQL единственным источником правды по остаткам.'
      },
      {
        q: '3. [B2B SaaS] В multi-tenant сервисе крупнейший клиент (5% от всех клиентов, но 45% объёма таблиц) начал запускать тяжёлые BI-отчёты за год прямо в продукте, из-за чего у остальных 4 000 клиентов вырос p99 OLTP с 10 мс до 900 мс. Что сделать?',
        options: [
          'Отключить всем клиентам фильтры по дате.',
          'Поднять отдельный инстанс PostgreSQL для каждого из 4 000 клиентов вручную.',
          'Вынести аналитические дашборды в колоночный ClickHouse (с сортировкой по tenant_id, ts), а крупнейших enterprise-тенантов при необходимости изолировать на выделенный OLTP-шард.',
          'Увеличить таймаут HTTP-запросов на фронтенде до 60 секунд.'
        ],
        answer: 2,
        explanation: 'Разделение OLTP и колоночного OLAP убирает вымывание кэша, а изоляция «шумного соседа» (силосный шард для китов + пул для остальных) стабилизирует p99.'
      },
      {
        q: '4. [IoT и Observability] Компания тратит $28 000/мес на кластер Elasticsearch для 2.5 ТБ сырых логов в день и $12 000/мес на Prometheus/Mimir, который падает по OOM на 7 млн серий. Какой шаг даст максимальное снижение TCO при сохранении поиска по trace_id?',
        options: [
          'Перенести все 2.5 ТБ логов и метрики в один PostgreSQL.',
          'Отключить сбор логов со всех продакшен-сервисов.',
          'Купить в 2 раза больше серверов для Elasticsearch.',
          'Перевести метрики на VictoriaMetrics, а логи и трейсы OpenTelemetry — на ClickHouse (с S3-тирингом и Bloom-индексами) или VictoriaLogs.'
        ],
        answer: 3,
        explanation: 'VictoriaMetrics режет RAM метрик в 3–5×, а ClickHouse / VictoriaLogs сжимают логи в 8–15× без тяжёлых индексов Lucene и сохраняют быстрый поиск по trace_id.'
      },
      {
        q: '5. [Корпоративный AI RAG] Нужен семантический и лексический поиск по 9 млн внутренних документов (1536d) с мгновенным отзывом прав доступа при увольнении сотрудника и запретом выноса данных во внешнее облако. Какое решение оптимально?',
        options: [
          'PostgreSQL on-premise (выделенная read-реплика с NVMe) + pgvector/pgvectorscale (StreamingDiskANN) + ParadeDB (BM25) и нативная проверка прав ACL в одном SQL-запросе.',
          'Pinecone Serverless без проверки прав в основной БД.',
          'Распределённый кластер Milvus 2.x на 12 узлах с MinIO и Pulsar.',
          'Поиск через LIKE %слово% по сырой таблице текстов.'
        ],
        answer: 0,
        explanation: '9 млн векторов комфортно обслуживает pgvectorscale на одном сервере с NVMe, данные остаются on-premise, а права доступа проверяются транзакционно без лага.'
      },
      {
        q: '6. [Глобальный мессенджер] Сервис перешёл порог 250k сообщений в секунду и 80 ТБ истории, и шардированный Postgres упёрся в случайный I/O B-Tree и тяжёлый VACUUM. Команда переносит историю сообщений на ScyllaDB. Какая деталь модели данных обязательна, чтобы кластер не упал через полгода?',
        options: [
          'Сделать Partition Key = только channel_id без ограничения размера партиции.',
          'Добавить временной бакет в ключ партиции — (channel_id, bucket_10d) — чтобы активные каналы на миллионы сообщений не превращались в гигантские горячие партиции.',
          'Хранить все сообщения всех пользователей в одной общей партиции.',
          'Использовать JOIN между таблицей сообщений и таблицей профилей прямо внутри ScyllaDB.'
        ],
        answer: 1,
        explanation: 'Неограниченный рост одной партиции в Wide-Column ломает compaction и чтения. Time bucketing ограничивает размер партиции и даёт предсказуемый p99.'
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
