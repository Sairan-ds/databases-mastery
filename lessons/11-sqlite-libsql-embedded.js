window.DB_LESSONS['11-sqlite-libsql-embedded'] = {
  lead: 'У SQLite нет сети, протокола TCP, пулера соединений и отдельного демона — движок работает прямо в адресном пространстве вашего процесса. Благодаря этому N+1 из ста запросов выполняется за 2 миллисекунды, а с WAL, Litestream и Turso (libSQL) встроенная БД уверенно держит реальный продакшен до определённого порога записи.',
  html: `
    <section class="lesson-section">
      <h2 id="zero-hop-physics">Физика нулевого сетевого перехода</h2>
      <p>В клиент-серверных БД вроде PostgreSQL или MySQL каждый SQL-запрос оплачивает сетевой налог: сериализация в сокет, переключение контекста в ядро ОС, передача по сети до узла БД (0.3–1.2 мс в одном AZ), парсинг и ответ обратно. Если веб-страница делает 80 мелких запросов (классический N+1 от ORM), приложение тратит 40–90 мс на ожидание сети, даже когда сами запросы исполняются за 20 микросекунд.</p>
      <p>SQLite — это С-библиотека, слинкованная с процессом приложения. Чтение страницы из локального файла через Page Cache ОС стоит <strong>10–40 микросекунд</strong> — на полтора-два порядка быстрее сетевого похода. Официальная документация SQLite прямо отмечает: на одном веб-сервере SQLite спокойно переваривает сотни тысяч просмотров страниц в сутки (и десятки тысяч чтений в секунду на NVMe), потому что 90% веб-приложений упираются в чтения, а не в конкурентные записи.</p>
      <p>Главная расплата за эту простоту — <strong>архитектура с одним писателем (Single Writer)</strong>. В любой момент времени писать в один файл SQLite может строго одна транзакция. Все остальные пишущие транзакции выстраиваются в очередь и ждут освобождения блокировки записи.</p>

      <div class="widget-card" id="sqliteArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Жизненный цикл SQLite в продакшене: WAL, Litestream и Embedded Replicas</div>
            <div class="widget-subtitle">Кликните по любому блоку (или выберите с клавиатуры), чтобы разобрать потоки чтения, записи и бэкапа</div>
          </div>
          <span class="badge badge-cobalt">Zero-Hop Storage</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Схема работы SQLite в WAL-режиме: потоки приложения, файл базы данных, WAL и SHM индекс, Litestream в S3 и Turso Embedded Replica">
              <defs>
                <marker id="sqArrow11" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="236" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ПРОЦЕСС ПРИЛОЖЕНИЯ</text>

              <rect x="266" y="14" width="242" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="280" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ЛОКАЛЬНЫЙ NVME</text>

              <rect x="524" y="14" width="242" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="538" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">НАДЁЖНОСТЬ И EDGE</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="234" y1="86" x2="282" y2="86" marker-end="url(#sqArrow11)" />
                <line class="svg-arrow" x1="234" y1="188" x2="282" y2="188" marker-end="url(#sqArrow11)" />
                <line class="svg-arrow" x1="387" y1="154" x2="387" y2="122" marker-end="url(#sqArrow11)" />
                <line class="svg-arrow" x1="492" y1="188" x2="540" y2="86" marker-end="url(#sqArrow11)" />
                <line class="svg-arrow" x1="492" y1="188" x2="540" y2="188" marker-end="url(#sqArrow11)" />
              </g>

              <g class="svg-node active" data-node="readers" tabindex="0">
                <rect x="30" y="54" width="204" height="66" rx="10" />
                <text class="node-label" x="132" y="82" text-anchor="middle">N читателей (Read Pool)</text>
                <text class="node-sub" x="132" y="101" text-anchor="middle">параллельно · ~20 мкс</text>
              </g>

              <g class="svg-node" data-node="writer" tabindex="0">
                <rect x="30" y="154" width="204" height="66" rx="10" />
                <text class="node-label" x="132" y="182" text-anchor="middle">1 писатель (Write Lock)</text>
                <text class="node-sub" x="132" y="201" text-anchor="middle">BEGIN IMMEDIATE · очередь</text>
              </g>

              <g class="svg-node" data-node="dbfile" tabindex="0">
                <rect x="284" y="54" width="206" height="66" rx="10" />
                <text class="node-label" x="387" y="82" text-anchor="middle">app.db (B-Tree страницы)</text>
                <text class="node-sub" x="387" y="101" text-anchor="middle">4 КБ страницы · OS Page Cache</text>
              </g>

              <g class="svg-node" data-node="walfile" tabindex="0">
                <rect x="284" y="154" width="206" height="66" rx="10" />
                <text class="node-label" x="387" y="182" text-anchor="middle">app.db-wal + app.db-shm</text>
                <text class="node-sub" x="387" y="201" text-anchor="middle">append-only frames · checkpoint</text>
              </g>

              <g class="svg-node" data-node="litestream" tabindex="0">
                <rect x="542" y="54" width="208" height="66" rx="10" />
                <text class="node-label" x="646" y="82" text-anchor="middle">Litestream → S3 / R2</text>
                <text class="node-sub" x="646" y="101" text-anchor="middle">стриминг WAL · RPO ~1 сек</text>
              </g>

              <g class="svg-node" data-node="turso" tabindex="0">
                <rect x="542" y="154" width="208" height="66" rx="10" />
                <text class="node-label" x="646" y="182" text-anchor="middle">Turso / libSQL Replicas</text>
                <text class="node-sub" x="646" y="201" text-anchor="middle">локальное чтение · remote write</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="sqliteInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="wal-and-pragmas">WAL-режим и обязательные PRAGMA для продакшена</h2>
      <p>Из коробки SQLite настроен консервативно для встраиваемых устройств 2000-х годов: режим журнала <code>DELETE</code> (rollback journal), который блокирует всех читателей на время записи, отключённые внешние ключи и крошечный кэш 2 МБ. Запускать веб-сервис на дефолтных настройках нельзя — приложение моментально посыплется ошибками <code>SQLITE_BUSY</code>.</p>
      <p>Включение <strong>WAL (Write-Ahead Logging)</strong> радикально меняет модель конкурентности: читатели больше не блокируют писателя, а писатель не блокирует читателей. Изменённые 4 КБ страницы последовательно дописываются в файл <code>app.db-wal</code>, а хеш-таблица в разделяемой памяти <code>app.db-shm</code> подсказывает читателям, где лежит свежая версия каждой страницы. Когда WAL дорастает до 1 000 страниц (~4 МБ), выполняется фоновый <strong>checkpoint</strong> — перенос страниц обратно в <code>app.db</code>.</p>

      <pre><code>-- Боевой набор PRAGMA при открытии КАЖДОГО соединения SQLite:
PRAGMA journal_mode = WAL;          -- параллельные чтения во время записи (хранится в файле БД)
PRAGMA synchronous = NORMAL;        -- fsync только на checkpoint; в WAL безопасно от коррупции при сбое питания
PRAGMA busy_timeout = 5000;         -- ждать освобождения write-lock до 5 сек вместо мгновенной ошибки
PRAGMA foreign_keys = ON;           -- в SQLite внешние ключи ВЫКЛЮЧЕНЫ по умолчанию на каждом соединении!
PRAGMA cache_size = -64000;         -- 64 МБ кэша страниц на соединение (минус означает килобайты)
PRAGMA temp_store = MEMORY;         -- временные таблицы и сортировки в RAM
PRAGMA mmap_size = 268435456;       -- 256 МБ memory-mapped I/O для ускорения чтений</code></pre>

      <div class="callout callout-trap">
        <div class="callout-title">Почему busy_timeout НЕ спасает при BEGIN DEFERRED</div>
        <p>По умолчанию команда <code>BEGIN</code> в SQLite — это <code>BEGIN DEFERRED</code>: транзакция стартует как читающая и пытается повысить блокировку до пишущей в момент первого <code>UPDATE</code>. Если две транзакции одновременно прочитали данные и обе решили обновиться, SQLite видит потенциальный дедлок и <strong>немедленно бросает <code>SQLITE_BUSY</code>, полностью игнорируя <code>busy_timeout</code></strong>. Лечение: для любых пишущих транзакций всегда открывайте <code>BEGIN IMMEDIATE</code> и разделяйте пулы соединений в приложении на Read Pool (много соединений) и Write Pool (1 соединение).</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="writer-ceiling-sim">Калькулятор реального потолка SQLite</h2>
      <p>Главный вопрос перед выбором SQLite для нового сервиса: когда именно упрёмся в одного писателя и придётся мигрировать на PostgreSQL? Поскольку один писатель в секунду имеет ровно 1 000 миллисекунд монопольного времени, его предел считается простой арифметикой (закон Литтла и загрузка одного обслуживающего канала).</p>
      <p>Проверьте свой профиль нагрузки: выберите пресет или подвигайте ползунки, чтобы увидеть загрузку writer-слота, ожидаемый риск <code>SQLITE_BUSY</code> и честную рекомендацию архитектуры.</p>

      <div class="widget-card" id="sqliteCeilingWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор потолка Single Writer: SQLite vs Turso vs PostgreSQL</div>
            <div class="widget-subtitle">Расчёт загрузки одного писателя и выбор между локальным файлом, репликой и серверной БД</div>
          </div>
          <span class="badge badge-accent">Single-Writer Math</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="sqPresets">
            <button type="button" class="preset-btn active" data-preset="saas_small">Небольшой SaaS / CRM</button>
            <button type="button" class="preset-btn" data-preset="content">Контент-портал (98% чтений)</button>
            <button type="button" class="preset-btn" data-preset="tenant">Database-per-Tenant (1 файл = 1 клиент)</button>
            <button type="button" class="preset-btn" data-preset="edge">Глобальный Edge-каталог</button>
            <button type="button" class="preset-btn" data-preset="chat">Высоконагруженный чат / биллинг</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Пиковый поток пишущих транзакций (Write TPS)</span>
                <span class="calc-field-val" id="sqWriteTpsVal">120 TPS</span>
              </span>
              <input type="range" id="sqWriteTpsInput" min="5" max="1500" step="5" value="120" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Средняя длительность write-транзакции (мс)</span>
                <span class="calc-field-val" id="sqWriteMsVal">2.0 мс</span>
              </span>
              <input type="range" id="sqWriteMsInput" min="2" max="120" step="2" value="20" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Пиковый поток чтений (Read RPS)</span>
                <span class="calc-field-val" id="sqReadRpsVal">4 000 RPS</span>
              </span>
              <input type="range" id="sqReadRpsInput" min="100" max="50000" step="100" value="4000" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Число инстансов / серверов приложения</span>
                <span class="calc-field-val" id="sqNodesVal">1 узел</span>
              </span>
              <input type="range" id="sqNodesInput" min="1" max="12" step="1" value="1" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Загрузка единственного писателя</div>
              <div class="metric-value" id="sqUtilVal">24%</div>
              <div class="metric-hint" id="sqUtilHint">Потолок: ~500 TPS при 2.0 мс</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Оценка ожидания write-очереди p99</div>
              <div class="metric-value" id="sqWaitVal">~3 мс</div>
              <div class="metric-hint" id="sqWaitHint">Риск SQLITE_BUSY низкий</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Рекомендуемый стек</div>
              <div class="metric-value" id="sqStackVal">SQLite + Litestream</div>
              <div class="metric-hint" id="sqStackHint">Простой деплой на одном NVMe</div>
            </div>
          </div>

          <div class="bar-rows" id="sqBars"></div>
          <div class="calc-verdict" id="sqVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="litestream-turso-d1">Litestream, Turso (libSQL) и Cloudflare D1: SQLite выходит из одного файла</h2>
      <p>Раньше главный аргумент против SQLite в вебе был операционным: «умрёт диск на VPS — потеряем всю базу, да и второй сервер приложения к файлу не подключить». В 2023–2026 годах вокруг SQLite вырос целый класс инструментов, которые закрывают отказоустойчивость и чтение с нескольких узлов.</p>

      <div class="widget-card" id="embeddedTabsWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Сравнение экосистемы: Litestream vs Turso (libSQL) vs Cloudflare D1 vs PostgreSQL</div>
            <div class="widget-subtitle">Переключайте вкладки, чтобы сравнить архитектуру, задержки и ограничения</div>
          </div>
          <span class="badge badge-violet">4 Architectures</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="litestream">SQLite + Litestream</button>
            <button type="button" class="tab-btn" data-tab="turso">Turso / libSQL</button>
            <button type="button" class="tab-btn" data-tab="d1">Cloudflare D1</button>
            <button type="button" class="tab-btn" data-tab="pg">PostgreSQL (эталон)</button>
          </div>

          <div class="tab-panel active" data-panel="litestream">
            <p><strong>Как устроено:</strong> sidecar-демон Litestream (написан Беном Джонсоном) держит длинную читающую транзакцию на локальном WAL-файле, перехватывает новые фреймы страниц по мере их записи и каждую секунду стримит сжатые дельты в объектное хранилище (S3, Cloudflare R2, MinIO). При гибели сервера новый контейнер восстанавливает БД из S3 за секунды с RPO ~1 с.</p>
            <p><strong>Плюсы:</strong> нулевой vendor lock-in, стоимость хранения — копейки за S3, чистый оригинальный SQLite без форков.</p>
            <p><strong>Ограничение:</strong> всё равно строго <strong>один активный сервер приложения</strong> с локальным диском (подходит для мощного вертикального узла на 8–32 vCPU, но не для 10 stateless-подов в Kubernetes).</p>
          </div>

          <div class="tab-panel" data-panel="turso">
            <p><strong>Как устроено:</strong> libSQL — открытый форк SQLite от команды Turso, добавляющий серверный HTTP/WebSocket-протокол (sqld), векторный тип, <code>ALTER TABLE</code>-расширения и механизм <strong>Embedded Replicas</strong>. В режиме Embedded Replica каждый из ваших 20 серверов приложения держит локальный файл SQLite для мгновенных чтений (0 мс по сети), а все записи прозрачно проксируются на удалённый Primary и асинхронно долетают обратно в локальные файлы.</p>
            <p><strong>Плюсы:</strong> чтение за микросекунды на многоузловом бэкенде и edge-локациях; отличная поддержка паттерна database-per-tenant (десятки тысяч баз в одном аккаунте).</p>
            <p><strong>Ограничение:</strong> асинхронная репликация означает возможный read-your-own-writes lag (если не ждать синхронизации фрейма), а запись всё равно идёт через один сетевой Primary.</p>
          </div>

          <div class="tab-panel" data-panel="d1">
            <p><strong>Как устроено:</strong> управляемый SQLite внутри Cloudflare Workers поверх Durable Objects. Одна база D1 привязана к одному Durable Object в выбранном регионе, с автоматической репликацией чтения (Read Replication) и встроенным Time Travel (откат на любую минуту последних 30 дней).</p>
            <p><strong>Плюсы:</strong> тесная интеграция с Cloudflare Workers, нулевое администрирование, дешёвый старт и database-per-tenant из коробки.</p>
            <p><strong>Ограничение:</strong> жёсткий лимит размера одной базы (до 10 ГБ на БД), один поток выполнения на Durable Object и сильный lock-in на платформу Cloudflare.</p>
          </div>

          <div class="tab-panel" data-panel="pg">
            <p><strong>Когда сразу брать PostgreSQL:</strong> если с первого дня нужен multi-instance деплой в Kubernetes с высокой конкурентной записью (&gt; 300–500 write TPS в одну общую базу), сложные транзакции с блокировками на уровне строк, строгие типы данных, расширения (PostGIS, pgvector, GIN) или стандартная команда DBA.</p>
            <p><strong>Главный контраст:</strong> в PostgreSQL вы платите ~0.5–1 мс за сетевой переход, но получаете полноценную многопоточную запись (MVCC на уровне строк, а не всего файла) и предсказуемый рост до терабайт.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="db-per-tenant-traps">Database-per-Tenant и 4 продакшен-ловушки SQLite</h2>
      <p>Самый сильный архитектурный паттерн для SQLite/libSQL в 2026 году — <strong>Database-per-Tenant (одна база на каждого клиента или рабочее пространство)</strong>. Вместо одной 500 ГБ таблицы со всеми клиентами и вечного страха забыть <code>WHERE tenant_id = ?</code> вы создаёте по отдельному файлу SQLite на каждого тенанта.</p>
      <p>Это мгновенно снимает главное ограничение SQLite: один писатель на файл больше не мешает, потому что 10 000 тенантов могут писать одновременно в 10 000 разных файлов. Бэкап, экспорт по GDPR и перенос крупного клиента на отдельный сервер сводятся к копированию одного файла. Но за это приходится платить дисциплиной в миграциях схемы: накатить <code>ALTER TABLE</code> на 50 000 файлов (включая «спящие», лежащие в S3) сложнее, чем на одну базу — обычно миграции запускают лениво при открытии базы тенанта.</p>

      <h3>Четыре ловушки SQLite в продакшене</h3>
      <div class="accordion-list" id="sqliteTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Бесконечный рост файла .db-wal из-за забытого читателя</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Checkpoint в SQLite не может перезаписать фреймы в WAL, которые ещё видны активной читающей транзакции. Если один запрос-отчёт завис (или в коде забыли закрыть курсор <code>rows.Close()</code> в Go), файл <code>app.db-wal</code> растёт с 4 МБ до десятков гигабайт, пока не забьёт диск, а каждое чтение замедляется из-за раздутого индекса <code>.db-shm</code>. Всегда закрывайте итераторы и контролируйте размер WAL в мониторинге.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Запуск SQLite поверх сетевой файловой системы (NFS, AWS EFS, SMB)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Файловые блокировки POSIX (<code>fcntl</code>) и разделяемая память <code>.db-shm</code> на сетевых ФС работают ненадёжно или вообще не синхронизируются между узлами. Попытка подключить два контейнера к одному файлу SQLite на AWS EFS рано или поздно заканчивается коррупцией базы (<code>database disk image is malformed</code>). SQLite обязан лежать строго на локальном блочном диске (NVMe, EBS одного узла).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Слабая типизация (Dynamic Typing) и скрытые баги в данных</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>По умолчанию SQLite позволяет записать строку <code>'abc'</code> в колонку с типом <code>INTEGER</code> — это механизм type affinity. В продакшене (SQLite 3.37+) объявляйте таблицы с ключевым словом <strong><code>STRICT</code></strong> в конце <code>CREATE TABLE ... (...) STRICT;</code> — тогда движок начнёт строго проверять типы данных и отклонять мусор при вставке.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Блокирующий fsync при synchronous = FULL вместо NORMAL в WAL</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>При <code>PRAGMA synchronous = FULL</code> каждый одиночный <code>INSERT</code> вызывает <code>fsync</code> на диск, ограничивая запись 100–300 TPS даже на хорошем SSD. В режиме WAL документация SQLite прямо рекомендует <code>synchronous = NORMAL</code>: повреждение файла базы при сбое питания исключено, а пропускная способность вставок вырастает в 5–10 раз (единственный компромисс — последние миллисекунды коммитов до checkpoint могут откатиться при внезапной потере питания сервера, но не при падении самого процесса приложения).</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев по SQLite и libSQL</h2>
      <p>Оцените, где встроенный SQL даёт кратное преимущество, а где станет источником аварий.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: расчёт перехода на SQLite или Database-per-Tenant</div>
        <p>Возьмите один из небольших внутренних сервисов или пет-проектов вашей команды и проверьте его по четырём вопросам в заметках: (1) каков пиковый Write TPS и сколько миллисекунд длится одна запись; (2) действительно ли этому сервису нужен multi-node кластер или одного сервера с SQLite + Litestream в S3 хватит с запасом в 10×; (3) какие <code>PRAGMA</code> и <code>STRICT</code>-таблицы вы включите на старте; (4) как организовать разделение Read Pool и Single Write Pool в вашем языке программирования.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>SQLite Documentation — Write-Ahead Logging &amp; Appropriate Uses For SQLite</strong> — официальный разбор механики WAL, чекпоинтов, <code>synchronous=NORMAL</code> и реальных границ применимости SQLite.</li>
        <li><strong>Ben Johnson — Litestream Architecture &amp; SQLite in Production</strong> — как работает непрерывная потоковая репликация WAL-фреймов в объектное хранилище S3.</li>
        <li><strong>Turso / libSQL Technical Documentation</strong> — устройство серверного протокола sqld, Embedded Replicas и архитектуры database-per-tenant.</li>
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

    /* 1. Interactive SQLite Architecture Diagram */
    const nodeDetails = {
      readers: {
        title: 'Пул параллельных читателей (Read Pool)',
        badge: '0 мс сеть · ~20 мкс',
        desc: 'В WAL-режиме десятки потоков приложения читают консистентный снимок базы одновременно, не мешая друг другу и не дожидаясь завершения пишущей транзакции.',
        leftLabel: 'Как настроить в коде',
        leftVal: 'Создайте отдельный пул соединений только для чтения (например, 8–16 коннектов с PRAGMA query_only = ON) и используйте OS Page Cache / mmap.',
        rightLabel: 'Скрытый риск',
        rightVal: 'Незакрытый курсор (rows.Close) удерживает старый снимок WAL и не даёт checkpoint очистить файл .db-wal.'
      },
      writer: {
        title: 'Единственный писатель (Single Write Pool)',
        badge: 'BEGIN IMMEDIATE',
        desc: 'В один файл SQLite одновременно пишет ровно одна транзакция. Вместо борьбы 50 потоков за файловый lock проще ограничить пишущий пул в приложении до 1 соединения и всегда начинать запись с BEGIN IMMEDIATE.',
        leftLabel: 'Как поднять Write TPS',
        leftVal: 'Держите транзакции короткими (без HTTP-вызовов внутри), группируйте массовые вставки в батчи по 500–2000 строк и ставьте synchronous = NORMAL.',
        rightLabel: 'Потолок канала',
        rightVal: 'Если одна транзакция длится 2 мс, абсолютный потолок — 500 TPS. При 0.2 мс в памяти + батчинге можно выжать 3 000–5 000 TPS.'
      },
      dbfile: {
        title: 'Основной файл базы (app.db)',
        badge: 'B-Tree · 4 КБ страницы',
        desc: 'Вся база (таблицы, индексы, схема) хранится в одном кроссплатформенном файле со страницами по 4 КБ. Читатели берут нетронутые страницы отсюда, а обновлённые — из WAL.',
        leftLabel: 'Плюс эксплуатации',
        leftVal: 'Бэкап, перенос на ноутбук разработчика для дебага и архивация сводятся к одному файлу.',
        rightLabel: 'Чего нельзя делать',
        rightVal: 'Не копируйте файл обычным cp во время работы — используйте sqlite3 .backup, VACUUM INTO или Litestream.'
      },
      walfile: {
        title: 'Журнал app.db-wal и индекс app.db-shm',
        badge: 'Append-Only · Checkpoint',
        desc: 'Новые версии страниц дописываются последовательно в конец .db-wal. Файл .db-shm отображается в общую память (mmap), чтобы читатели за O(1) узнавали, есть ли свежая версия страницы в WAL.',
        leftLabel: 'Checkpoint',
        leftVal: 'По умолчанию запускается автоматически каждые 1 000 страниц (~4 МБ), перенося изменения обратно в app.db.',
        rightLabel: 'Требование к ФС',
        rightVal: 'Из-за .db-shm все читатели и писатель обязаны находиться на одной машине с локальной файловой системой — NFS/EFS запрещены.'
      },
      litestream: {
        title: 'Litestream: непрерывный стриминг в S3 / R2',
        badge: 'RPO ~1 сек · Zero Lock-In',
        desc: 'Внешний легковесный демон мониторит локальный WAL, перехватывает закоммиченные страницы и асинхронно отправляет их в S3-совместимое хранилище, позволяя восстановить базу на новую машину за секунды.',
        leftLabel: 'Когда выбирать',
        leftVal: 'Классический веб-сервис на одном мощном сервере (VPS, Fly.io, выделенный контейнер с диском), где важна простота и копеечная цена.',
        rightLabel: 'Ограничение',
        rightVal: 'Не добавляет горизонтальных реплик чтения — это инструмент непрерывного бэкапа и быстрого disaster recovery.'
      },
      turso: {
        title: 'Turso / libSQL (Embedded Replicas)',
        badge: 'Multi-Node + Edge',
        desc: 'Каждый узел приложения хранит локальную read-only копию файла SQLite (чтение за микросекунды), а записи отправляются по сети на удалённый Primary и синхронизируются обратно фреймами WAL.',
        leftLabel: 'Сильная сторона',
        leftVal: 'Позволяет масштабировать число серверов приложения и раскладывать чтение по всему миру без потери нулевой задержки чтения.',
        rightLabel: 'Ограничение',
        rightVal: 'Записи платят сетевой RTT до Primary, а между записью и синхронизацией локальной реплики есть короткое окно replication lag.'
      }
    };

    const inspectorEl = rootEl.querySelector('#sqliteInspector');
    const svgNodes = rootEl.querySelectorAll('#sqliteArchWidget .svg-node');

    function selectNode(key) {
      const data = nodeDetails[key] || nodeDetails.readers;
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
    selectNode('readers');

    /* 2. Interactive Single-Writer Ceiling Simulator */
    const presets = {
      saas_small: { wtps: 120, wms: 20, rrps: 4000, nodes: 1 },
      content: { wtps: 30, wms: 15, rrps: 25000, nodes: 1 },
      tenant: { wtps: 40, wms: 12, rrps: 1200, nodes: 4 },
      edge: { wtps: 80, wms: 25, rrps: 32000, nodes: 8 },
      chat: { wtps: 900, wms: 35, rrps: 12000, nodes: 6 }
    };

    const wtpsInput = rootEl.querySelector('#sqWriteTpsInput');
    const wmsInput = rootEl.querySelector('#sqWriteMsInput');
    const rrpsInput = rootEl.querySelector('#sqReadRpsInput');
    const nodesInput = rootEl.querySelector('#sqNodesInput');

    const wtpsVal = rootEl.querySelector('#sqWriteTpsVal');
    const wmsVal = rootEl.querySelector('#sqWriteMsVal');
    const rrpsVal = rootEl.querySelector('#sqReadRpsVal');
    const nodesVal = rootEl.querySelector('#sqNodesVal');

    const utilVal = rootEl.querySelector('#sqUtilVal');
    const utilHint = rootEl.querySelector('#sqUtilHint');
    const waitVal = rootEl.querySelector('#sqWaitVal');
    const waitHint = rootEl.querySelector('#sqWaitHint');
    const stackVal = rootEl.querySelector('#sqStackVal');
    const stackHint = rootEl.querySelector('#sqStackHint');
    const barsEl = rootEl.querySelector('#sqBars');
    const verdictEl = rootEl.querySelector('#sqVerdict');
    const presetBtns = rootEl.querySelectorAll('#sqPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateSim() {
      const wtps = Number(wtpsInput.value);
      const wms = Number(wmsInput.value) / 10; // 0.2 .. 12.0 ms
      const rrps = Number(rrpsInput.value);
      const nodes = Number(nodesInput.value);

      wtpsVal.textContent = `${wtps} TPS`;
      wmsVal.textContent = `${wms.toFixed(1)} мс`;
      rrpsVal.textContent = `${rrps.toLocaleString('ru-RU')} RPS`;
      nodesVal.textContent = `${nodes} ${pluralRu(nodes, ['узел', 'узла', 'узлов'])}`;

      const maxTps = Math.max(1, Math.round(1000 / wms));
      const utilRaw = (wtps * wms) / 10; // percent (1000ms = 100%)
      const utilPct = Math.round(utilRaw);

      utilVal.textContent = utilPct > 150 ? '>150%' : `${utilPct}%`;
      utilHint.textContent = `Теоретический потолок 1 файла: ~${maxTps} TPS`;

      let waitText = '';
      let waitHintText = '';
      if (utilPct >= 95) {
        waitText = 'Очередь растёт ∞';
        waitHintText = 'Неизбежные SQLITE_BUSY и таймауты';
      } else if (utilPct >= 75) {
        const estMs = Math.round(wms * (utilPct / (100 - utilPct)) * 2.2);
        waitText = `~${Math.min(4500, estMs)} мс`;
        waitHintText = 'Опасная зона: любой всплеск забьёт очередь';
      } else {
        const estMs = Math.max(1, Math.round(wms * (1 + (utilPct / Math.max(15, 100 - utilPct)) * 1.4)));
        waitText = `~${estMs} мс`;
        waitHintText = 'Запас по записи комфортный';
      }
      waitVal.textContent = waitText;
      waitHint.textContent = waitHintText;

      let stack = 'SQLite + Litestream';
      let stackSub = 'Один узел, локальный NVMe, S3 бэкап';
      if (utilPct >= 75) {
        stack = 'PostgreSQL 17/18';
        stackSub = 'Нужна конкурентная запись на уровне строк';
      } else if (nodes > 1 && utilPct < 55) {
        stack = 'Turso / libSQL Replicas';
        stackSub = 'Локальное чтение на узлах + общий Primary';
      } else if (nodes > 1) {
        stack = 'PostgreSQL + PgBouncer';
        stackSub = 'Много узлов + заметная конкуренция записи';
      }
      stackVal.textContent = stack;
      stackHint.textContent = stackSub;

      const sqliteScore = clamp(
        Math.round(96 - Math.max(0, utilPct - 35) * 1.2 - (nodes > 1 ? 45 : 0)),
        8,
        98
      );
      const tursoScore = clamp(
        Math.round(86 - Math.max(0, utilPct - 45) * 1.05 + (nodes > 1 && rrps >= 5000 ? 8 : -6)),
        12,
        95
      );
      const pgScore = clamp(
        Math.round(62 + (utilPct > 50 ? 28 : 0) + (nodes > 1 ? 16 : 0) - (rrps > 20000 && nodes === 1 ? 8 : 0)),
        45,
        96
      );

      const bars = [
        { name: 'SQLite + Litestream', score: sqliteScore },
        { name: 'Turso / libSQL', score: tursoScore },
        { name: 'PostgreSQL 17/18', score: pgScore }
      ];

      barsEl.innerHTML = bars
        .map((b) => {
          const cls = b.score >= 72 ? 'bar-fill-ok' : b.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${b.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${b.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${b.score}/100</span>
            </div>`;
        })
        .join('');

      let verdict = '';
      if (utilPct >= 75) {
        verdict = `Писатель загружен на <strong>${utilPct}%</strong> (${wtps} TPS × ${wms.toFixed(1)} мс): один файл SQLite упрётся в блокировку записи и засыплет сервис ошибками <code>SQLITE_BUSY</code>. Либо сократите длительность транзакции/батчинг, либо разделите данные на Database-per-Tenant, либо сразу берите <strong>PostgreSQL</strong> с конкурентными записями на уровне строк.`;
      } else if (nodes > 1 && utilPct < 55) {
        verdict = `Нагрузка на запись умеренная (${utilPct}%), но приложение работает на <strong>${nodes} ${pluralRu(nodes, ['узле', 'узлах', 'узлах'])}</strong>. Обычный локальный файл SQLite здесь не расшарить (NFS/EFS сломают базу). Отличный вариант — <strong>Turso / libSQL с Embedded Replicas</strong> (чтения ${rrps.toLocaleString('ru-RU')} RPS идут локально за микросекунды) либо классический PostgreSQL, если важна строгая read-your-own-writes консистентность без lag.`;
      } else if (nodes > 1) {
        verdict = `При ${nodes} ${pluralRu(nodes, ['узле', 'узлах', 'узлах'])} и загрузке записи ${utilPct}% выигрыш от встраивания теряется: накладные расходы на проксирование записи к одному Primary и риски очередей перевесят. Выбирайте <strong>PostgreSQL</strong> с пулером.`;
      } else {
        verdict = `Идеальная территория <strong>SQLite (WAL) + Litestream</strong>: загрузка единственного писателя всего ${utilPct}%, чтения (${rrps.toLocaleString('ru-RU')} RPS) идут без сетевой задержки за десятки микросекунд, а Litestream даёт непрерывный бэкап в S3. Отдельный сервер PostgreSQL здесь добавит только сетевые задержки и лишний узел в эксплуатации.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [wtpsInput, wmsInput, rrpsInput, nodesInput].forEach((inp) => {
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
        wtpsInput.value = p.wtps;
        wmsInput.value = p.wms;
        rrpsInput.value = p.rrps;
        nodesInput.value = p.nodes;
        updateSim();
      });
    });
    updateSim();

    /* 3. Tabs */
    const tabBtns = rootEl.querySelectorAll('#embeddedTabsWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#embeddedTabsWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#sqliteTraps .accordion-item').forEach((item) => {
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
        q: '1. Вы включили PRAGMA journal_mode = WAL и PRAGMA busy_timeout = 5000, но при одновременных запросах приложение всё равно мгновенно падает с SQLITE_BUSY, не дожидаясь 5 секунд. В чём причина?',
        options: [
          'Транзакции открываются через обычный BEGIN (DEFERRED), читают данные и затем одновременно пытаются повыситься до записи — SQLite сразу бросает SQLITE_BUSY во избежание дедлока; нужно использовать BEGIN IMMEDIATE.',
          'Параметр busy_timeout не работает в режиме WAL.',
          'Значение 5000 задаётся в микросекундах, а не в миллисекундах.',
          'В WAL-режиме запрещены параллельные чтения.'
        ],
        answer: 0,
        explanation: 'Повышение блокировки с read до write внутри двух параллельных DEFERRED-транзакций создаёт классический upgrade deadlock. SQLite не ждёт busy_timeout и сразу прерывает одну из них. BEGIN IMMEDIATE захватывает write-lock сразу с ожиданием.'
      },
      {
        q: '2. Команда деплоит 4 реплики backend-контейнера в Kubernetes и решает положить общий файл SQLite на сетевой том AWS EFS (NFS), чтобы все поды работали с одной базой. Чем это закончится?',
        options: [
          'Всё заработает с нулевой задержкой чтения и автоматическим шардированием.',
          'Линейным ростом пропускной способности записи в 4 раза.',
          'Порчей файла базы данных (corruption) и зависаниями, потому что POSIX-блокировки и .db-shm поверх NFS/EFS не гарантируют согласованность между разными хостами.',
          'SQLite автоматически переключится в режим PostgreSQL.'
        ],
        answer: 2,
        explanation: 'WAL-режим опирается на общую память (.db-shm) и локальные файловые блокировки ОС. Расшаривать один файл SQLite между несколькими машинами по NFS/EFS категорически нельзя.'
      },
      {
        q: '3. Файл app.db весит 400 МБ, но за ночь файл app.db-wal вырос до 18 ГБ и забил диск, хотя авточекпоинт включён. Что вероятнее всего держит WAL от очистки?',
        options: [
          'Слишком большое значение PRAGMA cache_size.',
          'Долгая или незакрытая читающая транзакция (например, забытый rows.Close() в коде), чей снимок запрещает checkpoint перезаписывать старые фреймы WAL.',
          'Включённый PRAGMA foreign_keys = ON.',
          'Режим таблиц STRICT.'
        ],
        answer: 1,
        explanation: 'Пока жив хоть один читатель со старым снимком, checkpoint не может перевести указатель WAL к началу файла — новые коммиты бесконечно дописываются в хвост.'
      },
      {
        q: '4. Как архитектура Database-per-Tenant (отдельный файл SQLite/libSQL на каждого клиента SaaS) решает главное ограничение SQLite?',
        options: [
          'Она включает многопоточную запись внутри одного файла.',
          'Она полностью отключает журнал WAL.',
          'Она убирает необходимость делать миграции схемы.',
          'Ограничение «один писатель на файл» перестаёт быть общим бутылочным горлышком: тысячи клиентов пишут параллельно в разные файлы, изолированные друг от друга.'
        ],
        answer: 3,
        explanation: 'Каждый тенант получает собственный файл и собственный write-lock. Соседние клиенты не конкурируют за блокировку записи, а изоляция данных и бэкапы упрощаются.'
      },
      {
        q: '5. Какую задачу решает Litestream рядом с SQLite, а какую НЕ решает?',
        options: [
          'Решает непрерывный потоковый бэкап WAL-фреймов в S3/R2 (RPO ~1 сек) и быстрое восстановление, но НЕ даёт распределённую multi-writer запись с нескольких серверов.',
          'Заменяет B-Tree движок SQLite на колоночный формат Parquet.',
          'Превращает SQLite в синхронный Raft-кластер на 5 дата-центров.',
          'Автоматически переводит все запросы в диалект MySQL.'
        ],
        answer: 0,
        explanation: 'Litestream — это инструмент непрерывной репликации WAL в объектное хранилище ради отказоустойчивости и DR, а не система горизонтального шардирования.'
      },
      {
        q: '6. В чём главный компромисс режима Turso / libSQL Embedded Replicas по сравнению с обычным локальным SQLite на одном сервере?',
        options: [
          'Чтения начинают требовать 3 сетевых перехода в облако.',
          'В Embedded Replicas нельзя создавать индексы.',
          'Чтения остаются локальными за микросекунды на множестве узлов, но записи идут по сети на удалённый Primary и реплицируются обратно асинхронно (возможен короткий lag).',
          'Embedded Replicas полностью запрещают выполнять операции INSERT и UPDATE.'
        ],
        answer: 2,
        explanation: 'Embedded Replicas масштабируют чтение на много серверов с сохранением локальной задержки, но за это вы платите сетевым RTT на запись и асинхронностью обновления локальной копии.'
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
