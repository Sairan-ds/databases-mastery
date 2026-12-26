window.DB_LESSONS['10-postgres-vs-mysql-duel'] = {
  lead: 'Спор PostgreSQL против MySQL редко обходится без лозунгов. В 2026 году PostgreSQL доминирует в новых проектах, но InnoDB до сих пор выигрывает на специфических high-update профилях, в потоковой модели и в связке с Vitess. Разбираем знаменитый кейс Uber спустя десять лет и сравниваем два движка по 10 инженерным критериям.',
  html: `
    <section class="lesson-section">
      <h2 id="uber-revisited">Кейс Uber 2016 через призму 2026: что исправили, а что осталось физикой</h2>
      <p>В 2016 году инженеры Uber опубликовали статью «Why Uber Engineering Switched from Postgres to MySQL». Тот пост до сих пор всплывает на каждом архитектурном ревью, но цитировать его без поправки на версию и время опасно: Uber описывал <strong>PostgreSQL 9.2</strong>, вышедший в 2012 году. За десять с лишним лет часть проблем полностью ушла, а часть осталась фундаментальным следствием устройства движков.</p>
      <p>Что в PostgreSQL 17/18 уже не работает так, как пугали в 2016 году:</p>
      <ul>
        <li><strong>Логическая репликация и апгрейды.</strong> В PG 9.2 не было встроенной логической репликации, поэтому мажорное обновление требовало простоя. Сегодня работают встроенная Logical Replication (включая репликацию с реплик и сохранение слотов при failover в PG 17) и <code>pg_upgrade --link</code>.</li>
        <li><strong>Раздутие индексов и VACUUM.</strong> Появились B-Tree deduplication (PG 13+), bottom-up index deletion (PG 14+, убирающая мусор при частых обновлениях неиндексированных колонок), ускоренный Vacuum и новый движок асинхронного I/O (AIO) в PG 18.</li>
        <li><strong>Масштабирование соединений.</strong> С PG 14 оптимизирован расчёт снимков при тысячах idle-сессий, хотя полноценный пулер (PgBouncer / Odyssey) всё равно обязателен.</li>
      </ul>
      <p>Но два фундаментальных отличия из статьи Uber <strong>никуда не делись в 2026 году</strong>:</p>
      <ol>
        <li><strong>Write Amplification при обновлении индексированных колонок.</strong> В PostgreSQL каждый <code>UPDATE</code> создаёт новую версию строки (tuple) в куче с новым физическим адресом <code>ctid</code>. Если обновилась хотя бы одна индексированная колонка (или на странице кончилось место для HOT-обновления), Postgres обязан вставить запись во <strong>все</strong> индексы таблицы — даже в те пять индексов, колонки которых вообще не менялись.</li>
        <li><strong>Объём репликации WAL.</strong> Физическая репликация PostgreSQL пересылает изменения страниц на уровне байтов (включая Full Page Writes по 8 КБ после checkpoint). При интенсивных случайных обновлениях поток WAL в разы толще компактного логического Binlog MySQL.</li>
      </ol>

      <div class="widget-card" id="pgMysqlDuelDiagram">
        <div class="widget-header">
          <div>
            <div class="widget-title">Путь одного UPDATE: PostgreSQL (Heap) против MySQL (InnoDB)</div>
            <div class="widget-subtitle">Кликните по любому шагу, чтобы увидеть разницу в записи на диск и блокировках</div>
          </div>
          <span class="badge badge-amber">Head-to-Head Internals</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 272" role="img" aria-label="Сравнение пути UPDATE в PostgreSQL через кучу и обновление всех индексов с путём UPDATE в MySQL InnoDB на месте через Undo Log">
              <defs>
                <marker id="duelArrow10" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="752" height="114" rx="14" fill="none" stroke="var(--accent-border)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--accent)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">POSTGRESQL 17/18 · APPEND-ONLY HEAP + CTID</text>

              <rect x="14" y="144" width="752" height="114" rx="14" fill="none" stroke="var(--amber-border)" stroke-dasharray="5 4" />
              <text x="28" y="164" fill="var(--amber)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">MYSQL 8.4 INNODB · IN-PLACE CLUSTERED PK + UNDO LOG</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="234" y1="80" x2="278" y2="80" marker-end="url(#duelArrow10)" />
                <line class="svg-arrow" x1="502" y1="80" x2="546" y2="80" marker-end="url(#duelArrow10)" />
                <line class="svg-arrow" x1="234" y1="210" x2="278" y2="210" marker-end="url(#duelArrow10)" />
                <line class="svg-arrow" x1="502" y1="210" x2="546" y2="210" marker-end="url(#duelArrow10)" />
              </g>

              <g class="svg-node active" data-node="pg_heap" tabindex="0">
                <rect x="30" y="48" width="204" height="64" rx="10" />
                <text class="node-label" x="132" y="75" text-anchor="middle">1. Новая версия в Heap</text>
                <text class="node-sub" x="132" y="94" text-anchor="middle">старый tuple → xmax, новый ctid</text>
              </g>

              <g class="svg-node" data-node="pg_idx" tabindex="0">
                <rect x="280" y="48" width="222" height="64" rx="10" />
                <text class="node-label" x="391" y="75" text-anchor="middle">2. Обновление индексов</text>
                <text class="node-sub" x="391" y="94" text-anchor="middle">HOT или правка ВСЕХ индексов</text>
              </g>

              <g class="svg-node" data-node="pg_vac" tabindex="0">
                <rect x="548" y="48" width="202" height="64" rx="10" />
                <text class="node-label" x="649" y="75" text-anchor="middle">3. WAL (FPW) + Autovacuum</text>
                <text class="node-sub" x="649" y="94" text-anchor="middle">фоновая уборка dead tuples</text>
              </g>

              <g class="svg-node" data-node="my_undo" tabindex="0">
                <rect x="30" y="178" width="204" height="64" rx="10" />
                <text class="node-label" x="132" y="205" text-anchor="middle">1. Старая версия → Undo</text>
                <text class="node-sub" x="132" y="224" text-anchor="middle">дельта в Rollback Segment</text>
              </g>

              <g class="svg-node" data-node="my_inplace" tabindex="0">
                <rect x="280" y="178" width="222" height="64" rx="10" />
                <text class="node-label" x="391" y="205" text-anchor="middle">2. In-place в Clustered PK</text>
                <text class="node-sub" x="391" y="224" text-anchor="middle">нетронутые индексы не пишутся</text>
              </g>

              <g class="svg-node" data-node="my_logs" tabindex="0">
                <rect x="548" y="178" width="202" height="64" rx="10" />
                <text class="node-label" x="649" y="205" text-anchor="middle">3. Redo + Binlog + Purge</text>
                <text class="node-sub" x="649" y="224" text-anchor="middle">компактный ROW-лог на реплики</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="duelInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="ten-criteria">10 инженерных критериев без фанатизма</h2>
      <p>Если убрать симпатии к брендам, различия сводятся к десяти измеримым осям. Ни одна из двух СУБД не выигрывает со счётом 10:0 — у каждой есть зона уверенного превосходства.</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Критерий</th>
              <th>PostgreSQL 17/18</th>
              <th>MySQL 8.4 (InnoDB)</th>
              <th>Кто сильнее</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>1. Частые UPDATE с 5–8 индексами</strong></td>
              <td>При смене индексированного поля пишет во все индексы, растёт bloat и нагрузка на Autovacuum.</td>
              <td>Обновляет строку на месте и трогает только изменённый индекс; нет bloat основной таблицы.</td>
              <td class="mono">MySQL InnoDB</td>
            </tr>
            <tr>
              <td><strong>2. Сложные запросы и планировщик</strong></td>
              <td>Сильный CBO, Hash/Merge/Parallel Joins, Bitmap Index Scan, CTE, Lateral, расширенная статистика.</td>
              <td>Hash Join появился в 8.0, но нет полноценного Parallel Query и Bitmap Index Scan; оптимизатор проще.</td>
              <td class="mono">PostgreSQL</td>
            </tr>
            <tr>
              <td><strong>3. Индексы и типы данных</strong></td>
              <td>B-Tree, GIN, GiST, SP-GiST, BRIN, Partial и Expression индексы, JSONB, Arrays, Ranges, UUID.</td>
              <td>B+Tree, Fulltext, Spatial, Functional (8.0); нет Partial-индексов, JSON без бинарного GIN.</td>
              <td class="mono">PostgreSQL</td>
            </tr>
            <tr>
              <td><strong>4. Потоки и тысячи соединений</strong></td>
              <td>Процесс на соединение (5–10 МБ RAM); без PgBouncer/Odyssey деградирует на > 300 активных сессиях.</td>
              <td>Поточная модель (~256 КБ стек на поток), спокойнее переваривает 1 000–3 000 соединений без прокси.</td>
              <td class="mono">MySQL InnoDB</td>
            </tr>
            <tr>
              <td><strong>5. Чтение по PK vs Secondary</strong></td>
              <td>Одинаковый путь для PK и вторичного индекса (1 индекс → куча); дешёвые secondary lookups.</td>
              <td>Мгновенные диапазоны по Clustered PK, но вторичный поиск делает Double Lookup по двум деревьям.</td>
              <td class="mono">Ничья (зависит от PK)</td>
            </tr>
            <tr>
              <td><strong>6. Расширения (PostGIS, векторы, FTS)</strong></td>
              <td>PostGIS, pgvector/pgvectorscale, TimescaleDB, ParadeDB, Citus — одна БД закрывает 5 классов задач.</td>
              <td>Экосистема расширений минимальна; для гео/векторов/поиска раньше нужна внешняя БД.</td>
              <td class="mono">PostgreSQL</td>
            </tr>
            <tr>
              <td><strong>7. Целостность и транзакционный DDL</strong></td>
              <td>Транзакционный DDL (можно откатить миграцию), строгие типы, deferrable constraints, SSI.</td>
              <td>DDL делает неявный COMMIT (упавшая миграция остаётся наполовину применённой), нет SSI.</td>
              <td class="mono">PostgreSQL</td>
            </tr>
            <tr>
              <td><strong>8. Горизонтальный шардинг (зрелость)</strong></td>
              <td>Citus хорош для multi-tenant SaaS, но онлайн-решардинг и глобальный масштаб слабее Vitess.</td>
              <td>Vitess (CNCF graduated, Slack, YouTube, Shopify) — эталонный онлайн-шардинг с VReplication.</td>
              <td class="mono">MySQL + Vitess</td>
            </tr>
            <tr>
              <td><strong>9. Эксплуатационные грабли</strong></td>
              <td>XID Wraparound, настройка Autovacuum, bloat, необходимость пулера.</td>
              <td>Gap Lock дедлоки, History List Length, двойной журнал Redo+Binlog, выбор PK критичен с дня 1.</td>
              <td class="mono">Ничья (разные грабли)</td>
            </tr>
            <tr>
              <td><strong>10. Лицензия и управление проектом</strong></td>
              <td>PostgreSQL License (пермиссивная, независимое сообщество, без единого корпоративного владельца).</td>
              <td>GPLv2 под контролем Oracle (Enterprise-фичи вроде Thread Pool закрыты; альтернативы — Percona, MariaDB).</td>
              <td class="mono">PostgreSQL</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="widget-card" id="duelTabsWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Детальный разбор четырёх зон столкновения</div>
            <div class="widget-subtitle">Переключайте вкладки, чтобы увидеть реальные плюсы обеих СУБД в деталях</div>
          </div>
          <span class="badge badge-violet">4 Deep Dives</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="storage">Хранение и UPDATE</button>
            <button type="button" class="tab-btn" data-tab="repl">Репликация и HA</button>
            <button type="button" class="tab-btn" data-tab="sql">SQL и расширения</button>
            <button type="button" class="tab-btn" data-tab="ops">DDL, пулинг и лицензии</button>
          </div>

          <div class="tab-panel active" data-panel="storage">
            <p><strong>Где выигрывает InnoDB:</strong> таблица статусов, счётчиков или геолокации водителей с 50 000 <code>UPDATE/s</code> и 6 вторичными индексами. Пока обновляются колонки <code>lat/lon/updated_at</code>, InnoDB правит страницу в памяти на месте и не трогает остальные 5 индексов. В Postgres при смене даже одной индексированной колонки (например, <code>status</code>) HOT-оптимизация отключается, и одна строка порождает запись во все 6 индексов плюс работу для Autovacuum.</p>
            <p><strong>Где выигрывает PostgreSQL:</strong> таблицы с большим числом вторичных индексов и чтением по ним (нет double lookup), массовые <code>ROLLBACK</code> (откат в Postgres мгновенный — просто помечается статус транзакции, тогда как InnoDB обязан физически откатывать изменения по Undo Log), и сценарии, где <code>fillfactor = 80</code> позволяет почти всем обновлениям идти через HOT.</p>
          </div>

          <div class="tab-panel" data-panel="repl">
            <p><strong>WAL (PostgreSQL):</strong> физическая потоковая репликация копирует страницы бит в бит — реплика никогда не расходится с мастером и поддерживает DDL без усилий. Главный минус: по сети летит больше трафика (особенно Full Page Writes), а мажорный апгрейд (PG 16 → 18) требует отдельной настройки логической репликации или короткого простоя на <code>pg_upgrade</code>.</p>
            <p><strong>Binlog (MySQL):</strong> логический поток <code>ROW</code> компактен, позволяет реплицировать между разными мажорными версиями (MySQL 8.0 → 8.4) с нулевым простоем при переключении, а также менять индексы на реплике. Главный минус: дополнительный 2PC между Redo и Binlog и риск тяжёлого lag на таблицах без первичного ключа.</p>
          </div>

          <div class="tab-panel" data-panel="sql">
            <p><strong>PostgreSQL как платформа:</strong> частичные индексы (<code>CREATE INDEX ... WHERE status = 'pending'</code>) экономят 95% места на очередях; <code>GIN</code> ускоряет произвольный поиск по <code>JSONB</code>; <code>BRIN</code> индексирует 500 ГБ логов за 2 МБ; <code>RETURNING</code> отдаёт изменённые строки за один сетевой RTT. Поверх одного кластера работают PostGIS, pgvector и ParadeDB.</p>
            <p><strong>MySQL 8.4:</strong> догнал базу по оконным функциям, рекурсивным CTE, функциональным индексам и <code>CHECK</code>-ограничениям (наконец-то реально проверяются с 8.0.16). Но для сложных аналитических запросов на OLTP-реплике, полнотекстового поиска с морфологией, векторного RAG или гео-расчётов MySQL заставит раньше подключать вторую БД.</p>
          </div>

          <div class="tab-panel" data-panel="ops">
            <p><strong>Онлайн-DDL:</strong> в PostgreSQL транзакционный DDL позволяет безопасно откатить миграцию, а <code>CREATE INDEX CONCURRENTLY</code> не блокирует запись — но короткий <code>ACCESS EXCLUSIVE LOCK</code> при <code>ALTER TABLE</code> способен выстроить очередь за долгим SELECT, если не выставить <code>lock_timeout</code>. В MySQL 8.4 добавление колонки в конец или середину работает через <code>ALGORITHM=INSTANT</code> за миллисекунды, а тяжёлые перестройки десятилетиями автоматизированы через <code>gh-ost</code> (GitHub) и <code>pt-online-schema-change</code>.</p>
            <p><strong>Лицензионный фактор:</strong> вокруг MySQL всегда висит тень Oracle — часть полезных enterprise-модулей (Thread Pool, Audit, Data Masking) закрыта в платной версии, из-за чего многие ставят Percona Server for MySQL. PostgreSQL полностью открыт под пермиссивной лицензией, и весь рынок облаков и расширений инвестирует в него.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="duel-simulator">Симулятор выбора: PostgreSQL 17/18 против MySQL 8.4</h2>
      <p>Задайте реальные параметры вашего проекта — калькулятор взвесит write amplification, потребность в расширениях, нагрузку на соединения и горизонт шардирования, показав честный перевес одного из движков.</p>

      <div class="widget-card" id="pgMysqlSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор дуэли: PostgreSQL vs MySQL (InnoDB)</div>
            <div class="widget-subtitle">Подберите профиль нагрузки или нажмите пресет реального сервиса</div>
          </div>
          <span class="badge badge-accent">Workload Matcher</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="duelPresets">
            <button type="button" class="preset-btn active" data-preset="saas">B2B SaaS + JSON + отчёты</button>
            <button type="button" class="preset-btn" data-preset="uber">High-UPDATE трекинг (кейс Uber)</button>
            <button type="button" class="preset-btn" data-preset="vitess">Глобальный e-commerce (Vitess)</button>
            <button type="button" class="preset-btn" data-preset="rag">AI / Гео / Поиск в одной БД</button>
            <button type="button" class="preset-btn" data-preset="fintech">Финтех / строгий ACID</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Интенсивность UPDATE по индексированным полям</span>
                <span class="calc-field-val" id="duelUpdateVal">25%</span>
              </span>
              <input type="range" id="duelUpdateInput" min="0" max="100" step="5" value="25" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Сложность SQL, JSONB, гео/векторов и расширений</span>
                <span class="calc-field-val" id="duelSqlVal">75 / 100</span>
              </span>
              <input type="range" id="duelSqlInput" min="0" max="100" step="5" value="75" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Число клиентских соединений от сервисов</span>
                <span class="calc-field-val" id="duelConnVal">400</span>
              </span>
              <input type="range" id="duelConnInput" min="50" max="3000" step="50" value="400" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Вероятность выхода на multi-shard > 15 ТБ</span>
                <span class="calc-field-val" id="duelShardVal">20%</span>
              </span>
              <input type="range" id="duelShardInput" min="0" max="100" step="10" value="20" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Оценка PostgreSQL 17/18</div>
              <div class="metric-value" id="duelPgScore">86 / 100</div>
              <div class="metric-hint" id="duelPgHint">Упор в SQL и расширения</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Оценка MySQL 8.4 (InnoDB)</div>
              <div class="metric-value" id="duelMyScore">64 / 100</div>
              <div class="metric-hint" id="duelMyHint">Упор в UPDATE и потоки</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Главный операционный риск</div>
              <div class="metric-value" id="duelRisk">PgBouncer</div>
              <div class="metric-hint" id="duelRiskHint">Что настроить до запуска</div>
            </div>
          </div>

          <div class="bar-rows" id="duelBars"></div>
          <div class="calc-verdict" id="duelVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="replication-and-ddl">Безопасные миграции: два разных рецепта против простоя</h2>
      <p>Ошибки в DDL роняют продакшен чаще, чем баги в планировщике. Механика блокировок в PostgreSQL и MySQL различается настолько, что привычки из одной базы напрямую вредят в другой.</p>
      <pre><code>-- PostgreSQL: ВСЕГДА задавайте lock_timeout перед ALTER TABLE,
-- иначе ожидание короткого lock выстроит в очередь весь OLTP-трафик:
SET lock_timeout = '2s';
ALTER TABLE orders ADD COLUMN promo_code TEXT;
-- Индексы в продакшене только без блокировки записи:
CREATE INDEX CONCURRENTLY idx_orders_promo ON orders (promo_code)
  WHERE promo_code IS NOT NULL;

-- MySQL 8.4: явно требуйте ALGORITHM=INSTANT (или INPLACE),
-- чтобы случайно не запустить многочасовую COPY-перестройку таблицы:
ALTER TABLE orders
  ADD COLUMN promo_code VARCHAR(32) NULL,
  ALGORITHM=INSTANT;</code></pre>
      <p>В PostgreSQL 11+ добавление колонки с константным <code>DEFAULT</code> мгновенно и не переписывает таблицу (metadata-only), а вот изменение типа колонки (например, <code>INT</code> → <code>BIGINT</code>) блокирует таблицу на всё время переписывания — для этого нужен multi-step expand/contract или <code>pg_repack</code>. В MySQL 8.4 <code>ALGORITHM=INSTANT</code> поддерживает до 64 мгновенных версий строки (row versions), после чего всё равно потребуется пересборка через <code>gh-ost</code> или <code>ALGORITHM=INPLACE</code>.</p>
    </section>

    <section class="lesson-section">
      <h2 id="licenses-and-myths">Четыре мифа дуэли, которые пора оставить в прошлом</h2>
      <div class="accordion-list" id="duelMyths">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Миф 1. «MySQL — это несерьёзная база для блогов, в ней нет ACID»</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Этот стереотип умер вместе с движком MyISAM пятнадцать лет назад. Современный MySQL 8.4 с InnoDB, <code>STRICT_TRANS_TABLES</code>, <code>innodb_flush_log_at_trx_commit=1</code> и <code>sync_binlog=1</code> — полноценная транзакционная СУБД, на которой работают GitHub, Shopify, Slack, Booking и Uber. Недостатки MySQL лежат в планировщике, типах и лицензии Oracle, а не в «игрушечности».</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Миф 2. «PostgreSQL всегда медленнее MySQL на записи»</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>На вставках (<code>INSERT</code>) и на обновлениях неиндексированных колонок с настроенным <code>fillfactor</code> (HOT-обновления) PostgreSQL идёт вровень с MySQL, а при случайном ключе часто обходит InnoDB за счёт отсутствия перестройки кластерного дерева. Просадка Postgres начинается именно на частых <code>UPDATE</code> по индексированным полям в таблицах с большим числом вторичных индексов.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Миф 3. «В 2026 году всегда нужно выбирать PostgreSQL без исключений»</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Для 75–85% новых проектов PostgreSQL действительно лучший выбор по умолчанию благодаря SQL, расширениям, пермиссивной лицензии и найму. Но если у команды уже есть сильная экспертиза MySQL/Percona, нагрузка — тысячи UPDATE по первичному ключу в секунду, или уже запланирован горизонтальный рост через Vitess, перевод на PostgreSQL ради моды принесёт только расходы и новые аварии.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Миф 4. «MariaDB — это просто полностью совместимый бесплатный MySQL»</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>В 2026 году MariaDB 10.11/11.4 и MySQL 8.4 разошлись как два разных продукта: несовместимый формат GTID, разные бинарные файлы данных, разная реализация JSON (в MariaDB это псевдоним <code>LONGTEXT</code>), разные оптимизаторы и несовместимая репликация. Если нужен полностью совместимый открытый MySQL с enterprise-фичами (Thread Pool, бэкапы XtraBackup) — смотрят на <strong>Percona Server for MySQL</strong>, а не на MariaDB.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев дуэли</h2>
      <p>Примите инженерное решение в каждом кейсе без оглядки на моду.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: защита выбора БД в RFC</div>
        <p>Представьте, что вы пишете RFC для нового сервиса доставки еды (заказы, курьеры с обновлением GPS каждые 5 секунд, поиск ресторанов по геозоне и сложные финансовые сверки). Распишите в заметках аргументы за PostgreSQL 17/18 и за MySQL 8.4: какая часть схемы выиграет от PostGIS и частичных индексов, а какую таблицу (например, телеметрию координат курьеров) стоит вынести из горячего OLTP-обновления или настроить с <code>fillfactor</code>.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Uber Engineering — «Why Uber Engineering Switched from Postgres to MySQL» (2016) и технические разборы 2023–2025</strong> — первоисточник главной дискуссии индустрии и разбор того, что изменилось за десятилетие.</li>
        <li><strong>Postgres.ai — Postgres vs MySQL Modern Comparison</strong> — инженерные замеры write amplification, HOT-обновлений, репликации и поведения под нагрузкой.</li>
        <li><strong>Stack Overflow Developer Survey &amp; DB-Engines Ranking (2024–2026)</strong> — динамика экосистемы, найма и облачной поддержки обоих движков.</li>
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

    /* 1. Interactive UPDATE Comparison Diagram */
    const nodeDetails = {
      pg_heap: {
        title: 'PostgreSQL: запись новой версии строки в Heap',
        badge: 'Append-Only MVCC',
        desc: 'Старая версия строки не перезаписывается: в ней выставляется xmax текущей транзакции, а рядом (в той же или другой 8 КБ странице) создаётся новая версия с новым физическим адресом ctid.',
        leftLabel: 'Сильная сторона',
        leftVal: 'Мгновенный ROLLBACK: если транзакция откатилась, старую строку не нужно восстанавливать — достаточно пометить транзакцию как aborted.',
        rightLabel: 'Цена решения',
        rightVal: 'Старая строка превращается в dead tuple и занимает место на странице и в RAM до прохода Autovacuum.'
      },
      pg_idx: {
        title: 'PostgreSQL: HOT или обновление ВСЕХ индексов',
        badge: 'Write Amplification',
        desc: 'Если изменились только неиндексированные колонки и на той же странице есть свободное место (fillfactor < 100), срабатывает HOT — индексы не трогаются. Но если изменена хоть одна индексированная колонка, новый ctid пишется во ВСЕ индексы таблицы.',
        leftLabel: 'Как смягчить',
        leftVal: 'Удаляйте лишние индексы, задавайте fillfactor=75..85 для часто обновляемых таблиц и не индексируйте «дребезжащие» колонки вроде updated_at.',
        rightLabel: 'Где болит',
        rightVal: 'Таблица с 8 индексами и частой сменой поля status генерирует в 5–8 раз больше индексных записей, чем InnoDB.'
      },
      pg_vac: {
        title: 'PostgreSQL: физический WAL (FPW) + Autovacuum',
        badge: 'Операционная дисциплина',
        desc: 'Первая правка каждой 8 КБ страницы после checkpoint пишет в WAL полную копию страницы (Full Page Write). В фоне Autovacuum чистит dead tuples и предотвращает Transaction ID Wraparound.',
        leftLabel: 'Плюс физической репликации',
        leftVal: 'Реплики получают точные байты страниц — дрейф данных невозможен, а DDL реплицируется автоматически.',
        rightLabel: 'Скрытая нагрузка',
        rightVal: 'Высокий поток WAL нагружает сеть до реплик и I/O дисков; дефолтный Autovacuum под большой нагрузкой нужно ускорять.'
      },
      my_undo: {
        title: 'MySQL InnoDB: сохранение дельты в Undo Log',
        badge: 'Rollback Segment',
        desc: 'Перед правкой строки на месте InnoDB записывает обратную дельту (что было раньше) в Undo Log и связывает строку с этой записью через указатель DB_ROLL_PTR.',
        leftLabel: 'Плюс для кэша',
        leftVal: 'В Buffer Pool в основной таблице всегда лежит только одна актуальная версия строки — мёртвые версии не засоряют горячие страницы таблицы.',
        rightLabel: 'Цена отката',
        rightVal: 'Если большая транзакция на 500 000 строк делает ROLLBACK, InnoDB обязан физически открутить все изменения назад, что может занять минуты.'
      },
      my_inplace: {
        title: 'MySQL InnoDB: обновление на месте в Clustered PK',
        badge: 'Стабильный PK',
        desc: 'Строка перезаписывается прямо внутри листа кластерного индекса. Поскольку вторичные индексы ссылаются на значение PK, а не на физический адрес страницы, нетронутые вторичные индексы вообще не участвуют в записи.',
        leftLabel: 'Где это побеждает',
        leftVal: 'При 6 вторичных индексах и обновлении колонки status пишется только кластерная страница и один индекс status — остальные 5 спят.',
        rightLabel: 'Ограничение',
        rightVal: 'Если вы меняете сам PRIMARY KEY или строка заметно выросла и вызвала page split, выигрыш исчезает.'
      },
      my_logs: {
        title: 'MySQL InnoDB: Redo Log + компактный Binlog + Purge',
        badge: 'Логическая репликация',
        desc: 'По сети на реплики едет компактный логический Binlog (только изменённые колонки при binlog_row_image=MINIMAL), а фоновый Purge позже освобождает ненужные сегменты Undo.',
        leftLabel: 'Операционный плюс',
        leftVal: 'Меньше сетевого трафика между дата-центрами и беспростойный апгрейд мажорных версий через переключение на реплику.',
        rightLabel: 'Цена двух журналов',
        rightVal: 'Внутренний 2PC между Redo и Binlog плюс необходимость следить за History List Length.'
      }
    };

    const inspectorEl = rootEl.querySelector('#duelInspector');
    const svgNodes = rootEl.querySelectorAll('#pgMysqlDuelDiagram .svg-node');

    function selectNode(key) {
      const data = nodeDetails[key] || nodeDetails.pg_heap;
      svgNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === key));
      inspectorEl.innerHTML = `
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
      node.addEventListener('click', () => selectNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectNode(node.dataset.node);
        }
      });
    });
    selectNode('pg_heap');

    /* 2. Tabs */
    const tabBtns = rootEl.querySelectorAll('#duelTabsWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#duelTabsWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 3. Interactive Duel Simulator */
    const presets = {
      saas: { upd: 25, sql: 75, conn: 400, shard: 20 },
      uber: { upd: 90, sql: 20, conn: 2200, shard: 70 },
      vitess: { upd: 65, sql: 25, conn: 1800, shard: 90 },
      rag: { upd: 20, sql: 95, conn: 300, shard: 10 },
      fintech: { upd: 40, sql: 80, conn: 600, shard: 20 }
    };

    const updInput = rootEl.querySelector('#duelUpdateInput');
    const sqlInput = rootEl.querySelector('#duelSqlInput');
    const connInput = rootEl.querySelector('#duelConnInput');
    const shardInput = rootEl.querySelector('#duelShardInput');

    const updVal = rootEl.querySelector('#duelUpdateVal');
    const sqlVal = rootEl.querySelector('#duelSqlVal');
    const connVal = rootEl.querySelector('#duelConnVal');
    const shardVal = rootEl.querySelector('#duelShardVal');

    const pgScoreEl = rootEl.querySelector('#duelPgScore');
    const pgHintEl = rootEl.querySelector('#duelPgHint');
    const myScoreEl = rootEl.querySelector('#duelMyScore');
    const myHintEl = rootEl.querySelector('#duelMyHint');
    const riskEl = rootEl.querySelector('#duelRisk');
    const riskHintEl = rootEl.querySelector('#duelRiskHint');
    const barsEl = rootEl.querySelector('#duelBars');
    const verdictEl = rootEl.querySelector('#duelVerdict');
    const presetBtns = rootEl.querySelectorAll('#duelPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateSim() {
      const upd = Number(updInput.value);
      const sql = Number(sqlInput.value);
      const conn = Number(connInput.value);
      const shard = Number(shardInput.value);

      updVal.textContent = `${upd}%`;
      sqlVal.textContent = `${sql} / 100`;
      connVal.textContent = String(conn);
      shardVal.textContent = `${shard}%`;

      const pgScore = clamp(
        Math.round(72 + sql * 0.34 - Math.max(0, upd - 40) * 0.42 - (conn > 1200 ? 6 : 0) - Math.max(0, shard - 60) * 0.22),
        22,
        98
      );
      const myScore = clamp(
        Math.round(58 + upd * 0.26 + shard * 0.22 + (conn > 1000 ? 8 : 0) - sql * 0.32),
        22,
        96
      );

      pgScoreEl.textContent = `${pgScore} / 100`;
      pgHintEl.textContent = upd >= 70 ? 'Тюнинг HOT, fillfactor и Autovacuum' : 'Отличный баланс SQL и расширений';

      myScoreEl.textContent = `${myScore} / 100`;
      myHintEl.textContent = sql >= 70 ? 'Потребуется внешняя БД для поиска/гео' : 'Минимум write amplification и зрелый Vitess';

      let risk = 'PgBouncer / Odyssey';
      let riskHint = 'Выставите transaction pooling до продакшена';
      if (myScore > pgScore && upd >= 65) {
        risk = 'Gap Locks / PK';
        riskHint = 'Выберите монотонный PK и рассмотрите READ COMMITTED';
      } else if (shard >= 70) {
        risk = 'Ключ шардирования';
        riskHint = 'Заложите shard key в схему заранее (Vitess / Citus)';
      } else if (upd >= 65) {
        risk = 'Index Bloat / WAL';
        riskHint = 'Ограничьте индексы и настройте Autovacuum + fillfactor';
      }
      riskEl.textContent = risk;
      riskHintEl.textContent = riskHint;

      const bars = [
        {
          name: 'PostgreSQL 17/18',
          score: pgScore,
          cls: pgScore >= 75 ? 'bar-fill-ok' : pgScore >= 55 ? 'bar-fill-warn' : 'bar-fill-bad'
        },
        {
          name: 'MySQL 8.4 (InnoDB)',
          score: myScore,
          cls: myScore >= 75 ? 'bar-fill-ok' : myScore >= 55 ? 'bar-fill-warn' : 'bar-fill-bad'
        }
      ];

      barsEl.innerHTML = bars
        .map(
          (b) => `
          <div class="bar-row">
            <strong>${b.name}</strong>
            <div class="bar-track"><div class="bar-fill ${b.cls}" style="width: ${b.score}%"></div></div>
            <span class="mono" style="text-align: right; color: var(--text-secondary);">${b.score}/100</span>
          </div>`
        )
        .join('');

      const diff = pgScore - myScore;
      let verdict = '';
      if (diff >= 12) {
        verdict = `Уверенный перевес у <strong>PostgreSQL 17/18</strong> (+${diff} ${pluralRu(diff, ['балл', 'балла', 'баллов'])}): богатый SQL, частичные и GIN-индексы, транзакционный DDL и расширения закрывают задачи без второй БД. При ${conn} соединениях ставьте PgBouncer/Odyssey в режиме transaction pooling.`;
      } else if (diff <= -10) {
        verdict = `Перевес на стороне <strong>MySQL 8.4 (InnoDB)</strong> (+${Math.abs(diff)} ${pluralRu(Math.abs(diff), ['балл', 'балла', 'баллов'])}): при высокой доле обновлений (${upd}%), ${conn} соединениях и перспективе горизонтального роста через Vitess in-place хранение и компактный Binlog сэкономят железо и нервы.`;
      } else {
        verdict = `Пограничный профиль (разница всего ${Math.abs(diff)} ${pluralRu(Math.abs(diff), ['балл', 'балла', 'баллов'])}): справятся оба движка. Решающий фактор здесь — <strong>экспертиза команды и существующая инфраструктура</strong>. Если стартуете с чистого листа без привязки к Vitess, чаще практичнее взять PostgreSQL и сразу настроить <code>fillfactor</code> и Autovacuum.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [updInput, sqlInput, connInput, shardInput].forEach((inp) => {
      inp.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateSim();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        updInput.value = p.upd;
        sqlInput.value = p.sql;
        connInput.value = p.conn;
        shardInput.value = p.shard;
        updateSim();
      });
    });
    updateSim();

    /* 4. Accordion */
    rootEl.querySelectorAll('#duelMyths .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 5. Quiz (answers evenly spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Какая из технических претензий из знаменитой статьи Uber 2016 года остаётся фундаментально верной и для PostgreSQL 17/18 в 2026 году?',
        options: [
          'В PostgreSQL до сих пор отсутствует встроенная логическая репликация.',
          'При UPDATE хотя бы одной индексированной колонки (или без места под HOT) PostgreSQL обязан записать новый ctid во все индексы таблицы, создавая write amplification.',
          'PostgreSQL до сих пор не поддерживает индексы по JSON.',
          'PostgreSQL не может работать на Linux с дисками NVMe.'
        ],
        answer: 1,
        explanation: 'Логическая репликация давно появилась, но append-only MVCC с ctid во вторичных индексах остаётся частью архитектуры Postgres: обновление индексированного поля отключает HOT и затрагивает все индексы таблицы.'
      },
      {
        q: '2. В таблице PostgreSQL 10 млн строк, и вам нужно проиндексировать только 25 000 активных заказов со статусом pending (остальные 99.75% уже закрыты). Какое преимущество Postgres здесь решает задачу наиболее экономно?',
        options: [
          'Частичный индекс (Partial Index) с условием WHERE status = \'pending\', который займёт считанные мегабайты вместо сотен.',
          'Кластерный индекс по умолчанию, который сам сжимает закрытые заказы.',
          'Отказ от WAL на этой таблице.',
          'Переключение на уровень изоляции Read Uncommitted.'
        ],
        answer: 0,
        explanation: 'Partial-индексы в PostgreSQL позволяют индексировать строго нужный срез строк. В MySQL 8.4 полноценных partial-индексов до сих пор нет (их обходят искусственными генерируемыми колонками с NULL).'
      },
      {
        q: '3. Во время деплоя миграция из трёх операторов ALTER TABLE упала с ошибкой на третьем шаге. Чем поведение PostgreSQL принципиально отличается от MySQL InnoDB?',
        options: [
          'Обе базы полностью откатывают все три оператора автоматически.',
          'MySQL откатит все три шага через Undo Log, а PostgreSQL оставит первые два применёнными.',
          'В PostgreSQL DDL транзакционен — при откате транзакции отменятся все три шага; в MySQL каждый ALTER TABLE делает неявный COMMIT, оставляя схему в промежуточном состоянии.',
          'В обеих базах DDL-миграции запрещено запускать без остановки сервиса.'
        ],
        answer: 2,
        explanation: 'Транзакционный DDL — сильная сторона PostgreSQL. В MySQL DDL вызывает неявный commit до и после оператора, поэтому падение посреди многошаговой миграции требует ручного отката или идемпотентных скриптов.'
      },
      {
        q: '4. Команда строит глобальный e-commerce с прогнозом роста до 40 ТБ и десятков шардов и хочет готовое battle-tested решение для онлайн-решардинга с минимальной кастомной разработкой. Какая связка исторически имеет здесь преимущество?',
        options: [
          'Одиночный инстанс PostgreSQL без пулера соединений.',
          'SQLite с репликацией в S3.',
          'MariaDB с движком MyISAM.',
          'MySQL (InnoDB / Percona) в связке с Vitess и его механизмом VReplication для онлайн-решардинга.'
        ],
        answer: 3,
        explanation: 'Vitess (проект CNCF, проверенный в YouTube, Slack, Shopify и GitHub) — самый зрелый инструмент горизонтального шардинга и беспростойного переразбиения шардов поверх MySQL.'
      },
      {
        q: '5. Почему в PostgreSQL перед ALTER TABLE на нагруженной таблице критично выставлять lock_timeout = \'2s\', даже если сама операция добавления колонки выполняется за 5 миллисекунд?',
        options: [
          'Потому что ожидающий короткий ACCESS EXCLUSIVE LOCK встаёт в очередь за длинным SELECT и мгновенно блокирует все последующие запросы к таблице, пока тот SELECT не завершится.',
          'Потому что без lock_timeout PostgreSQL принудительно запускает VACUUM FULL.',
          'Потому что без lock_timeout обрывается физическая репликация.',
          'Потому что ALTER TABLE в PostgreSQL всегда переписывает всю таблицу с нуля.'
        ],
        answer: 0,
        explanation: 'Эффект очереди блокировок (lock queue): сам ALTER быстрый, но пока он ждёт завершения долгого читателя, все новые SELECT/UPDATE встают за ним и сервис «замерзает». Короткий lock_timeout с ретраем решает проблему.'
      },
      {
        q: '6. Компании нужен открытый MySQL 8.4 с Thread Pool и горячими физическими бэкапами без покупки коммерческой лицензии Oracle MySQL Enterprise. Что выбрать, чтобы сохранить полную бинарную и протокольную совместимость с MySQL 8.4?',
        options: [
          'Перейти на MariaDB 11 — её файлы данных и GTID полностью совместимы с MySQL 8.4.',
          'Использовать MySQL Community Edition, включив скрытый флаг enterprise_thread_pool.',
          'Использовать Percona Server for MySQL (плюс Percona XtraBackup) — drop-in замена с открытым Thread Pool и совместимостью с MySQL 8.4.',
          'Использовать PostgreSQL с обёрткой mysql_fdw.'
        ],
        answer: 2,
        explanation: 'MariaDB давно разошлась с MySQL по формату данных и GTID. Percona Server for MySQL остаётся drop-in заменой MySQL 8.4 с открытым Thread Pool, расширенной телеметрией и бесплатным XtraBackup.'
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
