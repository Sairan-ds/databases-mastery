window.DB_LESSONS['15-cockroachdb-vs-yugabytedb'] = {
  lead: 'Обе базы говорят с клиентом по протоколу PostgreSQL, строят Multi-Raft поверх LSM-дерева и обещают пережить гибель дата-центра. Но внутри лежат две противоположные архитектурные ставки: переписать SQL-движок с нуля на Go (CockroachDB) или прикрутить настоящий верхний слой PostgreSQL на C к распределённому хранилищу (YugabyteDB). Разбираем дуэль честно — по совместимости, планировщику, изоляции, лицензиям и отказам.',
  html: `
    <section class="lesson-section">
      <h2 id="two-philosophies">Две инженерные ставки: переписать Postgres с нуля или переиспользовать его код</h2>
      <p>Если посмотреть на список требований к «распределённому PostgreSQL», сразу возникает дилемма: верхняя половина PostgreSQL (парсер, анализатор, планировщик, PL/pgSQL, триггеры, сотни типов и расширений) создавалась тридцать лет, но она ничего не знает о сети и Raft. Нижняя половина распределённой БД требует Multi-Raft, HLC и шардирования.</p>
      <p>Два главных конкурента ответили на эту дилемму противоположным образом:</p>
      <ul>
        <li><strong>CockroachDB (Re-implementation на Go + Pebble):</strong> инженеры Cockroach Labs написали весь стек с нуля на Go — от проволочного протокола <code>pgwire</code> и парсера до распределённого стоимостного оптимизатора (CBO), движка исполнения (DistSQL + векторизованное выполнение) и собственного LSM-хранилища <strong>Pebble</strong> (переписали с C++ RocksDB на Go, чтобы убрать cgo-накладные расходы). Все компоненты живут внутри <strong>одного симметричного бинарника</strong> без выделенных master-узлов.</li>
        <li><strong>YugabyteDB (Reuse PostgreSQL C-слоя + C++ DocDB):</strong> инженеры Yugabyte взяли реальный верхний слой PostgreSQL на C (парсер, анализатор, планировщик, PL/pgSQL, триггеры, курсоры — слой <strong>YSQL</strong>, на базе PG 11 → PG 15 в YugabyteDB 2.25/2025) и подменили его дисковый движок на распределённый C++ слой <strong>DocDB</strong> (модифицированный RocksDB + Multi-Raft). Кластер состоит из двух ролей: <strong>YB-Master</strong> (метаданные и балансировка, обычно 3 узла) и <strong>YB-TServer</strong> (SQL-слой + таблеты данных).</li>
      </ul>
      <p>Эта развилка объясняет 90% различий между двумя базами в продакшене: у CockroachDB оптимизатор изначально спроектирован под распределённость и гео-локальность, но часть фич PostgreSQL отсутствует; у YugabyteDB высочайшая совместимость с Postgres, но C-планировщику приходится постоянно «объяснять» распределённую природу DocDB (pushdown предикатов и батчинг сетевых вызовов).</p>

      <div class="widget-card" id="crdbYbDiagram">
        <div class="widget-header">
          <div>
            <div class="widget-title">Сравнение стеков: CockroachDB (Go + Pebble) против YugabyteDB (PG C + DocDB)</div>
            <div class="widget-subtitle">Кликните по любому слою, чтобы увидеть сильную сторону и узкое место конкретной реализации</div>
          </div>
          <span class="badge badge-amber">Stack vs Stack</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 272" role="img" aria-label="Сравнение архитектуры CockroachDB на Go с Pebble и YugabyteDB на базе C-слоя PostgreSQL с DocDB и RocksDB">
              <defs>
                <marker id="cyArrow15" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="752" height="114" rx="14" fill="none" stroke="var(--accent-border)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--accent)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">COCKROACHDB · ЕДИНЫЙ БИНАРНИК НА GO (RE-IMPLEMENTATION)</text>

              <rect x="14" y="144" width="752" height="114" rx="14" fill="none" stroke="var(--emerald-border)" stroke-dasharray="5 4" />
              <text x="28" y="164" fill="var(--emerald)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">YUGABYTEDB · C-СЛОЙ POSTGRESQL + C++ DOCDB (REUSE PG)</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="234" y1="80" x2="278" y2="80" marker-end="url(#cyArrow15)" />
                <line class="svg-arrow" x1="502" y1="80" x2="546" y2="80" marker-end="url(#cyArrow15)" />
                <line class="svg-arrow" x1="234" y1="210" x2="278" y2="210" marker-end="url(#cyArrow15)" />
                <line class="svg-arrow" x1="502" y1="210" x2="546" y2="210" marker-end="url(#cyArrow15)" />
              </g>

              <g class="svg-node active" data-node="crdb_sql" tabindex="0">
                <rect x="30" y="48" width="204" height="64" rx="10" />
                <text class="node-label" x="132" y="75" text-anchor="middle">Go SQL + Geo-CBO</text>
                <text class="node-sub" x="132" y="94" text-anchor="middle">pgwire · DistSQL · Vectorized</text>
              </g>

              <g class="svg-node" data-node="crdb_kv" tabindex="0">
                <rect x="280" y="48" width="222" height="64" rx="10" />
                <text class="node-label" x="391" y="75" text-anchor="middle">Multi-Raft Ranges (512 МБ)</text>
                <text class="node-sub" x="391" y="94" text-anchor="middle">Range sharding · Parallel Commit</text>
              </g>

              <g class="svg-node" data-node="crdb_pebble" tabindex="0">
                <rect x="548" y="48" width="202" height="64" rx="10" />
                <text class="node-label" x="649" y="75" text-anchor="middle">Pebble LSM (чистый Go)</text>
                <text class="node-sub" x="649" y="94" text-anchor="middle">без cgo · единый процесс</text>
              </g>

              <g class="svg-node" data-node="yb_sql" tabindex="0">
                <rect x="30" y="178" width="204" height="64" rx="10" />
                <text class="node-label" x="132" y="205" text-anchor="middle">YSQL (код PostgreSQL C)</text>
                <text class="node-sub" x="132" y="224" text-anchor="middle">PL/pgSQL · триггеры · расширения</text>
              </g>

              <g class="svg-node" data-node="yb_raft" tabindex="0">
                <rect x="280" y="178" width="222" height="64" rx="10" />
                <text class="node-label" x="391" y="205" text-anchor="middle">YB-TServer + YB-Master</text>
                <text class="node-sub" x="391" y="224" text-anchor="middle">Hash/Range Tablets · Raft</text>
              </g>

              <g class="svg-node" data-node="yb_docdb" tabindex="0">
                <rect x="548" y="178" width="202" height="64" rx="10" />
                <text class="node-label" x="649" y="205" text-anchor="middle">DocDB (C++ RocksDB)</text>
                <text class="node-sub" x="649" y="224" text-anchor="middle">без GC · документные строки</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="cyInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="head-to-head-tabs">Честное сравнение по 5 инженерным осям</h2>
      <p>В блогах обоих вендоров полно предвзятых таблиц с зелёными галочками. Ниже — инженерный разрез без маркетинга: в чём каждый из двух движков объективно выигрывает, а где проигрывает.</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Критерий</th>
              <th>CockroachDB</th>
              <th>YugabyteDB</th>
              <th>Где перевес</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Совместимость с PostgreSQL</strong></td>
              <td>Протокол и базовый SQL на ~85–90%; ограниченные триггеры/PLpgSQL (часть добавлена в v23–24, но без сторонних C-расширений PG).</td>
              <td>Высочайшая: нативный парсер PG, PL/pgSQL, триггеры, хранимые процедуры, <code>pg_trgm</code>, <code>pgcrypto</code>, <code>pgvector</code>, сложные типы.</td>
              <td class="mono">YugabyteDB</td>
            </tr>
            <tr>
              <td><strong>Шардирование по умолчанию</strong></td>
              <td>Строго <strong>Range-sharded</strong> (авто-сплит по 512 МБ и по нагрузке); hash-sharded индексы задаются явно.</td>
              <td><strong>Hash-sharded</strong> по умолчанию (защищает от hotspot на <code>SERIAL</code>) + явный <strong>Range-sharded</strong> (<code>ASC/DESC</code>) для диапазонов.</td>
              <td class="mono">Зависит от ключей</td>
            </tr>
            <tr>
              <td><strong>Multi-Region и Geo-CBO</strong></td>
              <td>Эталонные декларативные цели выживания (<code>SURVIVE REGION FAILURE</code>, <code>REGIONAL BY ROW</code>, <code>GLOBAL</code>) и зрелый Geo-CBO.</td>
              <td>Поддерживает Tablespaces и Geo-partitioning, но настройка и планирование глобальных JOIN менее автоматизированы.</td>
              <td class="mono">CockroachDB</td>
            </tr>
            <tr>
              <td><strong>Уровни изоляции</strong></td>
              <td>По умолчанию <strong>SERIALIZABLE</strong> (требует retry на <code>40001</code>); <code>READ COMMITTED</code> появился в v23.2/24.x как опция.</td>
              <td>Поддерживает <strong>READ COMMITTED</strong> (удобнее для миграции легаси PG), <code>REPEATABLE READ</code> (SI) и <code>SERIALIZABLE</code>.</td>
              <td class="mono">YugabyteDB (миграция) / CRDB (строгость)</td>
            </tr>
            <tr>
              <td><strong>Операционка и топология</strong></td>
              <td>Один бинарник, нет отдельной роли Master, зрелая авто-балансировка ренджей, но Go GC может влиять на хвост p99 под большим кэшем.</td>
              <td>C++ (нет GC-пауз, предсказуемая память), но две роли (YB-Master + YB-TServer) и процессы PG на коннекты (требуется встроенный YSQL Connection Manager).</td>
              <td class="mono">CockroachDB (простота) / YB (C++ память)</td>
            </tr>
            <tr>
              <td><strong>Лицензия (2024–2026)</strong></td>
              <td><strong>Не Open Source:</strong> сначала BSL, а с конца 2024 — единая проприетарная CockroachDB Software License (бесплатно для малого бизнеса с выручкой &lt; $10M, иначе платный Enterprise).</td>
              <td><strong>Apache 2.0</strong> для ядра базы (включая репликацию, шифрование, бэкапы); коммерческая платформа — YugabyteDB Anywhere (оркестратор/UI).</td>
              <td class="mono">YugabyteDB</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="widget-card" id="crdbYbTabsWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Четыре решающих отличия под микроскопом</div>
            <div class="widget-subtitle">Переключайте вкладки, чтобы увидеть реальные последствия выбора в продакшене</div>
          </div>
          <span class="badge badge-violet">4 Engineering Axes</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="compat">Совместимость с PG</button>
            <button type="button" class="tab-btn" data-tab="storage">Pebble vs DocDB</button>
            <button type="button" class="tab-btn" data-tab="iso">Изоляция и 40001</button>
            <button type="button" class="tab-btn" data-tab="license">Лицензия и TCO</button>
          </div>

          <div class="tab-panel active" data-panel="compat">
            <p><strong>Реалии переноса с PostgreSQL:</strong> если у вас старое приложение с 40 хранимыми функциями на PL/pgSQL, триггерами аудита, составными типами и расширением <code>pg_trgm</code>, на CockroachDB переезд превратится в месяцы переписывания бизнес-логики. YugabyteDB с большой вероятностью поднимет эту схему почти без правок.</p>
            <p><strong>Скрытый нюанс YSQL:</strong> совместимость синтаксиса не равна совместимости производительности. Поскольку планировщик взят из одноузлового PostgreSQL, сложные многотабличные JOIN могут выбрать Nested Loop, который на одном узле стоил 3 мс, а в распределённом кластере превращается в 5 000 сетевых RPC до DocDB (в новых версиях Yugabyte это активно лечат через Batched Nested Loop Join и Cost-Based Optimizer).</p>
          </div>

          <div class="tab-panel" data-panel="storage">
            <p><strong>CockroachDB (Pebble):</strong> чистый Go-движок, написанный командой Cockroach Labs специально под их нужды (удалили cgo-барьер, ввели поддержку range keys и MVCC-оптимизаций). Все таблицы лежат в едином отсортированном пространстве ключей (Range Sharding): диапазонные сканы быстрые, но монотонный ключ требует явного <code>USING HASH</code>.</p>
            <p><strong>YugabyteDB (DocDB на базе C++ RocksDB):</strong> отсутствие сборщика мусора (GC) даёт стабильную работу с большими объёмами RAM и предсказуемую память. Строка хранится как тонкий документ из атрибутов (можно обновить одну колонку без перезаписи всей строки — экономит место при широких строках). Hash-шардирование по умолчанию спасает от горячих <code>SERIAL</code>-ключей, но для эффективного <code>ORDER BY created_at</code> нужно явно задавать range-кластеризацию колонки.</p>
          </div>

          <div class="tab-panel" data-panel="iso">
            <p><strong>CockroachDB:</strong> историческая визитная карточка — <strong><code>SERIALIZABLE</code> по умолчанию</strong>. Это полностью защищает от Write Skew и фантомов без ручных блокировок, но при высокой конкуренции за одну строку приложение начинает ловить ошибку <code>SQLSTATE 40001 (restart transaction)</code>. Без грамотных client-side retry-циклов (или перехода на появившийся <code>READ COMMITTED</code> для некритичных путей) сервисы сыплют 500-ми под пиком.</p>
            <p><strong>YugabyteDB:</strong> поддерживает <code>READ COMMITTED</code> (с внутренним прозрачным ретраем Read Restart на сервере!), <code>REPEATABLE READ</code> (Snapshot Isolation) и <code>SERIALIZABLE</code>. Для команд, переезжающих с обычного PostgreSQL (где дефолт — Read Committed), это резко снижает порог входа и число правок в коде.</p>
          </div>

          <div class="tab-panel" data-panel="license">
            <p><strong>Лицензионный перелом 2024 года:</strong> CockroachDB долгое время жил на BSL (Business Source License, с отложенным переходом в Apache 2.0 через 3 года), а в ноябре 2024 года перешёл на единую проприетарную <strong>CockroachDB Software License</strong>: для компаний с выручкой до $10M или в некоммерческом/dev-использовании база бесплатна, но для среднего и крупного продакшена требует платной Enterprise-подписки (на бесплатной версии исчез даже отдельный open-source релиз).</p>
            <p><strong>YugabyteDB:</strong> ядро распределённой СУБД остаётся под честной пермиссивной лицензией <strong>Apache 2.0</strong> — его можно свободно разворачивать в собственном on-premise дата-центре без отчислений за ядра и без страха аудита лицензий.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="isolation-and-retries">Практика кода: ретраи 40001 и выбор шардирования</h2>
      <p>Независимо от выбора между двумя базами, переход с одиночного PostgreSQL на Distributed SQL меняет способ написания схемы и транзакций. Посмотрите на два обязательных паттерна:</p>
      <pre><code>-- 1. YugabyteDB: явно разделяем HASH-ключ (равномерная запись по узлам)
-- и RANGE-ключ (быстрая сортировка внутри аккаунта):
CREATE TABLE ledger_entries (
  account_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  entry_id UUID NOT NULL,
  amount_cents BIGINT NOT NULL,
  PRIMARY KEY ((account_id) HASH, created_at DESC, entry_id)
);

-- 2. CockroachDB: декларативная локальность для глобального кластера +
-- обязательный цикл retry на SQLSTATE 40001 в коде приложения (при SERIALIZABLE):
CREATE TABLE accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  region crdb_internal_region NOT NULL,
  balance_cents BIGINT NOT NULL
) LOCALITY REGIONAL BY ROW AS region;</code></pre>
      <p>Обратите внимание на синтаксис <code>PRIMARY KEY ((account_id) HASH, created_at DESC)</code> в YugabyteDB — это прямая аналогия с Partition Key + Clustering Key из Cassandra, только с полным SQL и ACID поверх Multi-Raft. В CockroachDB тот же эффект достигается комбинацией <code>REGIONAL BY ROW</code> и hash-sharded вторичных индексов.</p>
    </section>

    <section class="lesson-section">
      <h2 id="decision-simulator">Симулятор выбора: CockroachDB vs YugabyteDB vs Остаться на PostgreSQL</h2>
      <p>Самая частая ошибка на архитектурном ревью — выбирать между CockroachDB и YugabyteDB в ситуации, когда на самом деле лучше вообще остаться на обычном PostgreSQL. Проверьте ваш сценарий: калькулятор оценивает сразу трёх кандидатов.</p>

      <div class="widget-card" id="crdbYbSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Матрица выбора: CockroachDB vs YugabyteDB vs PostgreSQL</div>
            <div class="widget-subtitle">Задайте требования к совместимости, multi-region и лицензии — получите честный расклад</div>
          </div>
          <span class="badge badge-accent">Architecture Selector</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="cyPresets">
            <button type="button" class="preset-btn active" data-preset="global_fintech">Глобальный Active-Active финтех</button>
            <button type="button" class="preset-btn" data-preset="pg_migration">Миграция сложного PG + PL/pgSQL</button>
            <button type="button" class="preset-btn" data-preset="onprem_oss">Строгий On-Premise / Apache 2.0</button>
            <button type="button" class="preset-btn" data-preset="single_region">Обычный SaaS в одном регионе</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Зависимость от фич Postgres (PL/pgSQL, триггеры, расширения)</span>
                <span class="calc-field-val" id="cyCompatVal">30 / 100</span>
              </span>
              <input type="range" id="cyCompatInput" min="0" max="100" step="5" value="30" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Потребность в Multi-Region Active-Active / RPO=0 при падении ДЦ</span>
                <span class="calc-field-val" id="cyMultiRegVal">90 / 100</span>
              </span>
              <input type="range" id="cyMultiRegInput" min="0" max="100" step="5" value="90" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Требование открытой лицензии (без проприетарного Enterprise)</span>
                <span class="calc-field-val" id="cyLicenseVal">25 / 100</span>
              </span>
              <input type="range" id="cyLicenseInput" min="0" max="100" step="5" value="25" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Готовность команды к retry 40001 и перепроектированию схемы</span>
                <span class="calc-field-val" id="cyRetryVal">85 / 100</span>
              </span>
              <input type="range" id="cyRetryInput" min="0" max="100" step="5" value="85" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Лидер по профилю</div>
              <div class="metric-value" id="cyWinnerVal">CockroachDB</div>
              <div class="metric-hint" id="cyWinnerHint">Сильный Geo-CBO и операционка</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Отрыв от 2-го места</div>
              <div class="metric-value" id="cyMarginVal">+14 баллов</div>
              <div class="metric-hint" id="cyMarginHint">Уверенный перевес</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Главный риск выбора</div>
              <div class="metric-value" id="cyRiskVal">Лицензия / 40001</div>
              <div class="metric-hint" id="cyRiskHint">Проверьте бюджет Enterprise</div>
            </div>
          </div>

          <div class="bar-rows" id="cyBars"></div>
          <div class="calc-verdict" id="cyVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="failure-and-jepsen">Сценарии отказов, выводы Jepsen и 4 подводных камня</h2>
      <p>Независимые аудиты <strong>Jepsen</strong> (Кайл Кингсбери) проверяли обе базы жёсткими инъекциями сбоев: сетевые разрывы (split-brain), скачки часов, внезапные перезагрузки процессов и паузы диска. Обе команды проявили инженерную зрелость — найденные краевые баги (вроде аномалий изоляции при определённых сбоях и скачках часов) оперативно закрывались патчами, и в своих документированных режимах при настроенном Chrony/NTP обе базы подтвердили строгую консистентность.</p>
      <p>При падении одного узла (или одной зоны в 3-AZ топологии) поведение похоже: в течение 3–10 секунд Raft переизбирает нового лидера для пострадавших ренджей/таблетов, активные транзакции на умершем узле откатываются (клиент делает retry), а через несколько минут без возврата узла кластер запускает фоновую ре-репликацию, восстанавливая фактор репликации 3 на выживших узлах.</p>

      <h3>Четыре подводных камня при внедрении CockroachDB и YugabyteDB</h3>
      <div class="accordion-list" id="crdbYbTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Камень 1. Сетевые Nested Loop JOIN в YugabyteDB (YSQL)</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Когда планировщик YSQL выбирает классический Nested Loop Join между двумя распределёнными таблицами, каждая строка внешней таблицы может породить отдельный сетевой RPC в DocDB. Запрос, который в локальном Postgres летал за 4 мс, превращается в 400 мс. Лечение: проверять <code>EXPLAIN (ANALYZE, DIST)</code> (флаг <code>DIST</code> показывает точное число RPC к DocDB!), включать <strong>Batched Nested Loop Join</strong> и использовать <strong>Colocated Tables</strong> для небольших и средних связанных таблиц.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Камень 2. Шторм ретраев 40001 на горячей строке в CockroachDB</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если 50 воркеров одновременно обновляют одну общую строку баланса или глобального счётчика в режиме <code>SERIALIZABLE</code>, возникает лавина конфликтов сериализации (<code>40001</code>) и экспоненциальный рост задержек. Лечение: убрать горячие глобальные счётчики (перейти на append-only журнал проводок или шардированные счётчики), минимизировать время удержания транзакций и не делать сетевых вызовов внутри <code>BEGIN ... COMMIT</code>.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Камень 3. Неправильный выбор Colocated vs Sharded таблиц в YugabyteDB</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если в базе 400 таблиц (из которых 390 весят по 10 МБ), создание по 8–16 Raft-таблетов на каждую мелкую таблицу породит 6 000 лишних Raft-групп, съедая CPU и память на пустые heartbeats. Для баз со множеством мелких таблиц в YugabyteDB включайте <strong>Colocated Database</strong> (все мелкие таблицы живут в одном общем таблете, а в отдельные шарды выносятся только 5–10 гигантских таблиц).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Камень 4. Лицензионный и бюджетовый сюрприз при масштабировании</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Помните про экономику: 3-кратная репликация Raft + сетевой консенсус + координация требуют в <strong>2–4× больше CPU и RAM на ту же 1 000 TPS</strong>, чем одиночный PostgreSQL с асинхронной репликой, а в случае CockroachDB Enterprise — ещё и лицензионную оплату за vCPU. Внедряйте Distributed SQL только там, где бизнес реально готов платить за автоматическое выживание при падении дата-центра и горизонтальную запись.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев дуэли CockroachDB vs YugabyteDB</h2>
      <p>Проверьте способность выбрать правильный движок и избежать типовых граблей на миграции.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит готовности вашего Postgres к переезду в Distributed SQL</div>
        <p>Посмотрите на вашу текущую схему PostgreSQL и выпишите в заметки четыре пункта: (1) есть ли триггеры, функции PL/pgSQL и расширения (<code>pg_trgm</code>, <code>PostGIS</code>, <code>pgvector</code>) — они сразу смещают весы к YugabyteDB или отказу от переезда; (2) какие таблицы используют <code>SERIAL</code> PK (риск hotspot в CockroachDB); (3) умеет ли ваш код автоматически повторять транзакции при ошибке <code>SQLSTATE 40001</code>; (4) нужен ли бизнесу реальный Multi-Region Active-Active или достаточно PostgreSQL + Patroni в одном регионе.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>CockroachDB Architecture &amp; Licensing Documentation</strong> — устройство SQL/DistSQL на Go, хранилища Pebble, Multi-Region survival goals и условия лицензии CockroachDB Software License.</li>
        <li><strong>YugabyteDB Architecture — YSQL &amp; DocDB Whitepaper</strong> — интеграция C-слоя PostgreSQL с распределённым C++ DocDB, Colocated Tables и Batched Nested Loop Join.</li>
        <li><strong>Kyle Kingsbury (Jepsen) — Jepsen Analyses of CockroachDB &amp; YugabyteDB</strong> — независимые отчёты о тестировании консистентности обеих СУБД при сбоях сети и часов.</li>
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

    /* 1. Interactive Stack Comparison Diagram */
    const nodeDetails = {
      crdb_sql: {
        title: 'CockroachDB: SQL-слой и Geo-CBO на Go',
        badge: 'Переписан с нуля под кластер',
        desc: 'Парсер, стоимостной оптимизатор и векторизованный движок исполнения (DistSQL) с первого дня знают про топологию регионов, локальность ренджей и стоимость сетевых пересылок.',
        leftLabel: 'Сильная сторона',
        leftVal: 'Отличное планирование распределённых и гео-распределённых запросов, простая декларативная настройка REGIONAL BY ROW и GLOBAL таблиц.',
        rightLabel: 'Цена решения',
        rightVal: 'Нет полной совместимости с экзотикой PostgreSQL: сторонние C-расширения (PostGIS в полном объёме, pg_trgm, pgvector) не подключаются напрямую.'
      },
      crdb_kv: {
        title: 'CockroachDB: Multi-Raft Ranges (512 МБ)',
        badge: 'Range Sharding + Parallel Commit',
        desc: 'Единое отсортированное пространство ключей автоматически режется на ренджи по 512 МБ и перебалансируется без участия администратора и без выделенных master-узлов.',
        leftLabel: 'Операционный плюс',
        leftVal: 'Симметричные узлы (один бинарник): масштабирование кластера — это запуск новых одинаковых нод, которые сами заберут часть ренджей.',
        rightLabel: 'Ловушка ключей',
        rightVal: 'Монотонные ключи (SERIAL, timestamp) создают горячий правый Range — нужен UUID или hash-sharded индекс.'
      },
      crdb_pebble: {
        title: 'CockroachDB: Pebble (LSM-движок на чистом Go)',
        badge: 'Без cgo-барьера',
        desc: 'Собственный LSM-движок, вдохновлённый RocksDB/LevelDB, но написанный на Go специально под MVCC-шаблоны CockroachDB и диапазонные ключи.',
        leftLabel: 'Зачем ушли с RocksDB',
        leftVal: 'Убрали дорогой мост cgo между Go и C++, упростили профилирование памяти и получили полный контроль над компакцией под MVCC.',
        rightLabel: 'Нюанс Go Runtime',
        rightVal: 'При огромном кэше и пиковых аллокациях приходится внимательно следить за бюджетом памяти (--cache, --max-sql-memory) и паузами Go GC.'
      },
      yb_sql: {
        title: 'YugabyteDB: YSQL (настоящий C-слой PostgreSQL)',
        badge: 'Максимальная PG-совместимость',
        desc: 'Переиспользует оригинальный C-код парсера, анализатора, планировщика и процедурного движка PostgreSQL, подключая его к распределённому хранилищу DocDB.',
        leftLabel: 'Сильная сторона',
        leftVal: 'Работают PL/pgSQL, триггеры, курсоры, хранимые процедуры, расширения (pg_trgm, pgcrypto, pgvector) и привычный READ COMMITTED.',
        rightLabel: 'Узкое место',
        rightVal: 'Планировщик Postgres исторически одноузловой — сложные JOIN требуют контроля через EXPLAIN (ANALYZE, DIST) и включения pushdown/BNL.'
      },
      yb_raft: {
        title: 'YugabyteDB: YB-Master + YB-TServer (Hash/Range Tablets)',
        badge: 'Hash по умолчанию · Colocation',
        desc: 'YB-Master (3 узла через Raft) хранит метаданные каталога и управляет балансировкой, а YB-TServer обслуживает YSQL-запросы и хранит таблеты данных.',
        leftLabel: 'Плюс Hash Sharding',
        leftVal: 'Первичный ключ по умолчанию хэшируется, поэтому даже старые схемы с SERIAL не создают hotspot на одном узле.',
        rightLabel: 'Операционный нюанс',
        rightVal: 'Две роли процессов в кластере; для сотен мелких таблиц обязательно включайте Colocated Database, чтобы не плодить тысячи пустых Raft-таблетов.'
      },
      yb_docdb: {
        title: 'YugabyteDB: DocDB поверх модифицированного C++ RocksDB',
        badge: 'C++ без GC · Document Storage',
        desc: 'Хранит реляционную строку как набор версионированных колонок (document model поверх LSM) в C++ RocksDB без пауз сборщика мусора.',
        leftLabel: 'Плюс для широких строк',
        leftVal: 'UPDATE одной колонки в таблице из 50 столбцов дописывает только дельту этой колонки, а не всю строку целиком.',
        rightLabel: 'Цена гибкости',
        rightVal: 'Сборка полной строки при чтении требует чтения нескольких под-ключей внутри одного LSM-блока.'
      }
    };

    const inspectorEl = rootEl.querySelector('#cyInspector');
    const svgNodes = rootEl.querySelectorAll('#crdbYbDiagram .svg-node');

    function selectNode(key) {
      const data = nodeDetails[key] || nodeDetails.crdb_sql;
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
    selectNode('crdb_sql');

    /* 2. Tabs */
    const tabBtns = rootEl.querySelectorAll('#crdbYbTabsWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#crdbYbTabsWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 3. Interactive Decision Simulator */
    const presets = {
      global_fintech: { compat: 30, multireg: 90, license: 25, retry: 85 },
      pg_migration: { compat: 90, multireg: 65, license: 50, retry: 25 },
      onprem_oss: { compat: 70, multireg: 75, license: 95, retry: 60 },
      single_region: { compat: 75, multireg: 15, license: 60, retry: 40 }
    };

    const compatInput = rootEl.querySelector('#cyCompatInput');
    const multiregInput = rootEl.querySelector('#cyMultiRegInput');
    const licenseInput = rootEl.querySelector('#cyLicenseInput');
    const retryInput = rootEl.querySelector('#cyRetryInput');

    const compatVal = rootEl.querySelector('#cyCompatVal');
    const multiregVal = rootEl.querySelector('#cyMultiRegVal');
    const licenseVal = rootEl.querySelector('#cyLicenseVal');
    const retryVal = rootEl.querySelector('#cyRetryVal');

    const winnerVal = rootEl.querySelector('#cyWinnerVal');
    const winnerHint = rootEl.querySelector('#cyWinnerHint');
    const marginVal = rootEl.querySelector('#cyMarginVal');
    const marginHint = rootEl.querySelector('#cyMarginHint');
    const riskVal = rootEl.querySelector('#cyRiskVal');
    const riskHint = rootEl.querySelector('#cyRiskHint');
    const barsEl = rootEl.querySelector('#cyBars');
    const verdictEl = rootEl.querySelector('#cyVerdict');
    const presetBtns = rootEl.querySelectorAll('#cyPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateSim() {
      const compat = Number(compatInput.value);
      const multireg = Number(multiregInput.value);
      const license = Number(licenseInput.value);
      const retry = Number(retryInput.value);

      compatVal.textContent = `${compat} / 100`;
      multiregVal.textContent = `${multireg} / 100`;
      licenseVal.textContent = `${license} / 100`;
      retryVal.textContent = `${retry} / 100`;

      const crdbScore = clamp(
        Math.round(52 + multireg * 0.44 + retry * 0.18 - compat * 0.28 - license * 0.36),
        14,
        96
      );
      const ybScore = clamp(
        Math.round(46 + compat * 0.30 + multireg * 0.28 + license * 0.26 - (100 - retry) * 0.08),
        20,
        96
      );
      const pgScore = clamp(
        Math.round(92 + compat * 0.14 + license * 0.08 - multireg * 0.72),
        16,
        98
      );

      const candidates = [
        { name: 'CockroachDB', score: crdbScore, hint: 'Зрелый Geo-CBO и авто-баланс' },
        { name: 'YugabyteDB', score: ybScore, hint: 'Совместимость PG + Apache 2.0' },
        { name: 'PostgreSQL (1 регион)', score: pgScore, hint: 'Минимальная цена и p99' }
      ];
      const sorted = [...candidates].sort((a, b) => b.score - a.score);
      const best = sorted[0];
      const second = sorted[1];
      const margin = best.score - second.score;

      winnerVal.textContent = best.name;
      winnerHint.textContent = best.hint;

      marginVal.textContent = `+${margin} ${pluralRu(margin, ['балл', 'балла', 'баллов'])}`;
      marginHint.textContent = margin >= 12 ? 'Уверенный перевес' : 'Пограничный кейс — нужен PoC';

      if (best.name === 'CockroachDB') {
        riskVal.textContent = license >= 55 ? 'Лицензия Enterprise' : 'Ретраи 40001';
        riskHint.textContent = license >= 55 ? 'Проверьте условия CockroachDB Software License' : 'Заложите retry-логику и откажитесь от SERIAL';
      } else if (best.name === 'YugabyteDB') {
        riskVal.textContent = 'RPC в JOIN / Таблеты';
        riskHint.textContent = 'Проверяйте EXPLAIN (ANALYZE, DIST) и Colocated DB';
      } else {
        riskVal.textContent = 'Падение региона';
        riskHint.textContent = 'RPO>0 при асинхронной DR-реплике в другом регионе';
      }

      barsEl.innerHTML = candidates
        .map((c) => {
          const cls = c.score >= 72 ? 'bar-fill-ok' : c.score >= 48 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${c.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${c.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${c.score}/100</span>
            </div>`;
        })
        .join('');

      let verdict = '';
      if (best.name.startsWith('PostgreSQL')) {
        verdict = `Не платите налог Distributed SQL зря: при низком требовании Multi-Region (${multireg}/100) обычный <strong>PostgreSQL 17/18 + Patroni</strong> в одном регионе (3 AZ) даст в 2–4× ниже latency и TCO, сохраняя 100% совместимость и открытую лицензию.`;
      } else if (best.name === 'CockroachDB') {
        verdict = `Побеждает <strong>CockroachDB</strong>: при жёстком требовании глобального Active-Active (${multireg}/100) и готовности адаптировать приложение (${retry}/100) его Geo-CBO, декларативный <code>REGIONAL BY ROW</code> и единый бинарник снижают операционную боль. Заранее согласуйте бюджет на коммерческую лицензию.`;
      } else {
        verdict = `Побеждает <strong>YugabyteDB</strong>: высокая зависимость от фич PostgreSQL (${compat}/100) и требование открытой лицензии Apache 2.0 (${license}/100) делают нативный C-слой YSQL и Read Committed оптимальным выбором. Перед продакшеном обязательно прогоните тяжёлые JOIN под <code>EXPLAIN (ANALYZE, DIST)</code> и включите Colocated Tables для мелких таблиц.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [compatInput, multiregInput, licenseInput, retryInput].forEach((inp) => {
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
        compatInput.value = p.compat;
        multiregInput.value = p.multireg;
        licenseInput.value = p.license;
        retryInput.value = p.retry;
        updateSim();
      });
    });
    updateSim();

    /* 4. Accordion */
    rootEl.querySelectorAll('#crdbYbTraps .accordion-item').forEach((item) => {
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
        q: '1. В чём фундаментальное архитектурное различие SQL-слоя CockroachDB и YugabyteDB?',
        options: [
          'CockroachDB переписал парсер, оптимизатор (CBO) и исполнение SQL с нуля на Go под распределённость, а YugabyteDB переиспользовал реальный C-код верхнего слоя PostgreSQL поверх своего C++ хранилища DocDB.',
          'CockroachDB использует движок MySQL InnoDB, а YugabyteDB — SQLite.',
          'YugabyteDB не поддерживает протокол PostgreSQL и работает только по HTTP.',
          'CockroachDB не использует протокол консенсуса Raft.'
        ],
        answer: 0,
        explanation: 'Именно развилка «re-implementation (Go) vs reuse PostgreSQL (C)» определяет разницу в совместимости с PL/pgSQL/расширениями и в поведении планировщика на распределённых JOIN.'
      },
      {
        q: '2. Банк с жёсткой политикой информационной безопасности разворачивает гео-распределённый кластер в собственных on-premise ЦОДах, переносит 60 процедур PL/pgSQL и не может принимать проприетарные лицензии с оплатой за ядра. Какой вариант логичнее в 2026 году?',
        options: [
          'CockroachDB Community Edition — у него по-прежнему пермиссивная лицензия MIT и 100% поддержка всех C-расширений PostgreSQL.',
          'YugabyteDB — его ядро открыто под Apache 2.0, а нативный слой YSQL сохраняет PL/pgSQL, триггеры и Read Committed.',
          'AWS Aurora Global Database в собственном on-premise ЦОДе.',
          'SQLite на сетевом диске NFS.'
        ],
        answer: 1,
        explanation: 'После перехода CockroachDB на единую проприетарную лицензию в конце 2024 года и с учётом зависимости от PL/pgSQL YugabyteDB (Apache 2.0) закрывает оба требования.'
      },
      {
        q: '3. При нагрузочном тестировании мигрированного сервиса в YugabyteDB простой JOIN двух таблиц внезапно выполняется 380 мс вместо 5 мс в PostgreSQL. Какая диагностика сразу покажет корень проблемы?',
        options: [
          'Проверить скорость работы сборщика мусора Go GC в DocDB.',
          'Выполнить VACUUM FULL на таблетах RocksDB.',
          'Запустить EXPLAIN (ANALYZE, DIST) и проверить, не порождает ли Nested Loop Join сотни последовательных сетевых RPC к DocDB (и при необходимости включить Batched Nested Loop Join или Colocated Tables).',
          'Отключить уровень изоляции Read Committed.'
        ],
        answer: 2,
        explanation: 'Флаг DIST в EXPLAIN ANALYZE YugabyteDB показывает число сетевых чтений (Storage Read Requests) к DocDB — это главный инструмент поиска «болтливых» распределённых JOIN.'
      },
      {
        q: '4. После переезда на CockroachDB под высокой конкурентной нагрузкой на таблицу балансов клиенты начали получать ошибки SQLSTATE 40001. Что это за ошибка и как с ней правильно работать?',
        options: [
          'Это фатальная порча диска Pebble — нужно срочно восстанавливаться из бэкапа.',
          'Это ошибка несовместимости версии драйвера PostgreSQL.',
          'Это означает, что на узле кончилось место под WAL.',
          'Это конфликт сериализации в режиме SERIALIZABLE: нужно реализовать идемпотентный цикл retry транзакции на стороне клиента и снизить конкуренцию за одну горячую строку (или оценить READ COMMITTED для некритичных путей).'
        ],
        answer: 3,
        explanation: 'Оптимистичная/сериализуемая обработка конфликтов в CockroachDB сигнализирует о необходимости повтора через стандартный SQLSTATE 40001.'
      },
      {
        q: '5. Зачем в YugabyteDB существует режим Colocated Database, если вся суть Distributed SQL — шардировать таблицы по узлам?',
        options: [
          'Чтобы сложить сотни мелких таблиц (по 1–50 МБ) в один общий Raft-таблет, избежав тысяч лишних Raft-групп и сетевых JOIN между ними, а в отдельные шарды вынести только несколько гигантских таблиц.',
          'Чтобы отключить репликацию Raft и оставить одну копию данных.',
          'Чтобы перенести все таблицы на клиентский браузер.',
          'Чтобы заменить RocksDB на файловый формат CSV.'
        ],
        answer: 0,
        explanation: 'Сотни мелких справочников не нуждаются в шардировании — их совместное размещение в одном таблете экономит CPU/RAM на Raft heartbeats и делает JOIN между ними локальными.'
      },
      {
        q: '6. Команда запускает новый B2B-сервис в одном регионе AWS (500 ГБ данных, 2 500 TPS) и выбирает между CockroachDB и YugabyteDB «на вырост». Какой вопрос уровня Staff+ стоит задать первым?',
        options: [
          'Какой язык программирования быстрее: Go или C++?',
          'Сколько звёзд на GitHub у каждого репозитория?',
          'Зачем вообще платить 2–4× за CPU/RAM и сетевой кворум Distributed SQL в одном регионе, если одиночный PostgreSQL с Patroni/RDS Multi-AZ и репликой чтения закроет эту нагрузку с запасом в 10× и более низким p99?',
          'Поддерживают ли обе базы тёмную тему в веб-консоли?'
        ],
        answer: 2,
        explanation: 'Главный антипаттерн NewSQL — внедрять его в одном регионе на объёме, который спокойно держит классический PostgreSQL. Платить за Multi-Raft оправдано при реальном требовании Active-Active multi-region или горизонтальной записи за пределами одного сервера.'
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
