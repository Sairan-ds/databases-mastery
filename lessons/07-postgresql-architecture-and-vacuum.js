window.DB_LESSONS['07-postgresql-architecture-and-vacuum'] = {
  lead: 'PostgreSQL на дефолтных настройках спокойно живёт до первых 50–100 миллионов строк, а затем неожиданно начинает раздуваться, терять Index-Only Scan и угрожать остановкой из-за переполнения Transaction ID. Разбираем процессную архитектуру, Visibility Map, TOAST, правильный тюнинг Autovacuum и безопасную борьбу с bloat.',
  html: `
    <section class="lesson-section">
      <h2 id="pg-process-model">Процессы, память и четыре файла одной таблицы</h2>
      <p>В отличие от многопоточных MySQL и ScyllaDB, PostgreSQL до сих пор использует <strong>процессную модель</strong>: на каждое клиентское соединение родительский процесс <code>postmaster</code> порождает отдельный процесс ОС (backend). Каждый такой процесс держит собственный кэш системного каталога и рабочую память (<code>work_mem</code>), потребляя 5–15 МБ RAM даже в простое. Поэтому открывать 2 000 прямых соединений из микросервисов в Postgres — верный способ потратить гигабайты памяти и десятки процентов CPU на переключение контекста и конкуренцию за спинлоки (<code>ProcArrayLock</code>). Стандартом продакшена остаётся пулер соединений (PgBouncer или Yandex Odyssey) в режиме <code>transaction pooling</code> перед базой.</p>
      <p>Сама таблица в файловой системе PostgreSQL состоит не из одного файла, а из четырёх связанных слоёв (forks):</p>
      <ul>
        <li><strong>Основной файл кучи (Main Fork):</strong> 8 КБ страницы со строками (нарезаются по 1 ГБ: <code>16384</code>, <code>16384.1</code>, ...).</li>
        <li><strong>Free Space Map (<code>_fsm</code>):</strong> компактное дерево-карта, показывающее, на каких страницах кучи есть свободные байты для новых вставок (с точностью 32 байта).</li>
        <li><strong>Visibility Map (<code>_vm</code>):</strong> битовая карта из 2 бит на каждую 8 КБ страницу: <code>all-visible</code> (все строки на странице видны всем текущим транзакциям) и <code>all-frozen</code> (все XID заморожены, VACUUM может вообще пропускать эту страницу).</li>
        <li><strong>TOAST-таблица (<code>pg_toast_*</code>):</strong> скрытая вспомогательная таблица, куда уезжают сжатые и нарезанные на чанки по ~2 КБ длинные значения (<code>TEXT</code>, <code>JSONB</code>, <code>BYTEA</code>), не влезающие в стандартную 8 КБ страницу.</li>
      </ul>

      <div class="widget-card" id="pgArchDiagramWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Внутренняя архитектура PostgreSQL: процессы, буферы и слои таблицы</div>
            <div class="widget-subtitle">Кликните по любому компоненту, чтобы изучить его механику, метрики и типовые сбои</div>
          </div>
          <span class="badge badge-cobalt">PostgreSQL Internals</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 270" role="img" aria-label="Схема процессов, общей памяти, Autovacuum и слоёв таблицы PostgreSQL">
              <defs>
                <marker id="l07Arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="222" height="242" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ПРОЦЕССЫ И КЛИЕНТЫ</text>

              <rect x="252" y="14" width="256" height="242" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="266" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ОБЩАЯ ПАМЯТЬ + ФОН</text>

              <rect x="524" y="14" width="242" height="242" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="538" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">СЛОИ ТАБЛИЦЫ НА ДИСКЕ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="125" y1="108" x2="125" y2="134" marker-end="url(#l07Arrow)" />
                <line class="svg-arrow" x1="220" y1="164" x2="266" y2="84" marker-end="url(#l07Arrow)" />
                <line class="svg-arrow" x1="380" y1="112" x2="380" y2="134" marker-end="url(#l07Arrow)" />
                <line class="svg-arrow" x1="492" y1="82" x2="538" y2="74" marker-end="url(#l07Arrow)" />
                <line class="svg-arrow" x1="492" y1="164" x2="538" y2="146" marker-end="url(#l07Arrow)" />
                <line class="svg-arrow" x1="492" y1="218" x2="538" y2="218" marker-end="url(#l07Arrow)" />
              </g>

              <g class="svg-node active" data-node="pooler" tabindex="0">
                <rect x="30" y="52" width="190" height="56" rx="10" />
                <text class="node-label" x="125" y="75" text-anchor="middle">PgBouncer / Odyssey</text>
                <text class="node-sub" x="125" y="93" text-anchor="middle">5000 клиентов → 60 бэкендов</text>
              </g>

              <g class="svg-node" data-node="backends" tabindex="0">
                <rect x="30" y="136" width="190" height="58" rx="10" />
                <text class="node-label" x="125" y="160" text-anchor="middle">Backend-процессы</text>
                <text class="node-sub" x="125" y="178" text-anchor="middle">work_mem на каждый узел плана</text>
              </g>

              <g class="svg-node" data-node="clog" tabindex="0">
                <rect x="30" y="206" width="190" height="38" rx="8" />
                <text class="node-label" x="125" y="224" text-anchor="middle">pg_xact (32-bit XID)</text>
                <text class="node-sub" x="125" y="237" text-anchor="middle">статусы транз. + wraparound</text>
              </g>

              <g class="svg-node" data-node="sharedbuf" tabindex="0">
                <rect x="268" y="52" width="224" height="58" rx="10" />
                <text class="node-label" x="380" y="76" text-anchor="middle">shared_buffers (25–40% RAM)</text>
                <text class="node-sub" x="380" y="94" text-anchor="middle">8 КБ буферы + OS Page Cache</text>
              </g>

              <g class="svg-node" data-node="autovac" tabindex="0">
                <rect x="268" y="136" width="224" height="56" rx="10" />
                <text class="node-label" x="380" y="160" text-anchor="middle">Autovacuum Workers</text>
                <text class="node-sub" x="380" y="178" text-anchor="middle">очистка, freeze XID, ANALYZE</text>
              </g>

              <g class="svg-node" data-node="bgproc" tabindex="0">
                <rect x="268" y="204" width="224" height="40" rx="8" />
                <text class="node-label" x="380" y="222" text-anchor="middle">Checkpointer &amp; WAL Writer</text>
                <text class="node-sub" x="380" y="236" text-anchor="middle">сброс грязных страниц и WAL</text>
              </g>

              <g class="svg-node" data-node="heap" tabindex="0">
                <rect x="540" y="48" width="210" height="52" rx="10" />
                <text class="node-label" x="645" y="71" text-anchor="middle">Heap + FSM (_fsm)</text>
                <text class="node-sub" x="645" y="88" text-anchor="middle">основные 8 КБ страницы и места</text>
              </g>

              <g class="svg-node" data-node="vm" tabindex="0">
                <rect x="540" y="116" width="210" height="58" rx="10" />
                <text class="node-label" x="645" y="140" text-anchor="middle">Visibility Map (_vm)</text>
                <text class="node-sub" x="645" y="158" text-anchor="middle">all-visible → Index-Only Scan</text>
              </g>

              <g class="svg-node" data-node="toast" tabindex="0">
                <rect x="540" y="190" width="210" height="54" rx="10" />
                <text class="node-label" x="645" y="213" text-anchor="middle">TOAST (pg_toast_*)</text>
                <text class="node-sub" x="645" y="230" text-anchor="middle">сжатие LZ4/pglz, чанки &gt;2 КБ</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="pgArchInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="vacuum-and-vm">Зачем нужен Autovacuum: четыре обязательные задачи</h2>
      <p>Новички думают, что <code>VACUUM</code> лишь освобождает место от удалённых строк, и иногда даже пытаются выключить <code>autovacuum = off</code>, чтобы «не тормозил базу». Это верный путь к простою всего кластера. У Autovacuum четыре обязательные функции:</p>
      <ol>
        <li><strong>Очистка мёртвых кортежей и ссылок в индексах:</strong> освобождает слоты в куче и заносит свободное место в Free Space Map, чтобы новые вставки переиспользовали старые страницы вместо бесконечного роста файла.</li>
        <li><strong>Обновление Visibility Map (<code>_vm</code>):</strong> без него в PostgreSQL <strong>не работает Index-Only Scan</strong>! Индекс в Postgres не хранит <code>xmin/xmax</code>. Чтобы вернуть ответ прямо из индекса, не заходя в таблицу, планировщик проверяет бит <code>all-visible</code> в Visibility Map. Если Autovacuum отстаёт, <code>Heap Fetches</code> в <code>EXPLAIN ANALYZE</code> взлетают, и быстрый Index-Only Scan деградирует до сотен тысяч случайных чтений кучи.</li>
        <li><strong>Заморозка XID (Freezing) против Transaction ID Wraparound:</strong> счётчик транзакций XID в PostgreSQL 32-битный (~4.2 млрд значений), организованный по кругу: 2 млрд в прошлом и 2 млрд в будущем. Если строка не была «заморожена» (<code>xmin</code> заменён на специальный вечный флаг Frozen) до того, как возраст старейшего XID таблицы подойдёт к 2 млрд, старые данные внезапно окажутся «в будущем» и пропадут! Чтобы не допустить потери данных, за ~3 млн до порога PostgreSQL <strong>принудительно останавливает приём любых записей</strong> и требует ручного <code>VACUUM FREEZE</code> в однопользовательском режиме.</li>
        <li><strong>Сбор статистики (Autoanalyze):</strong> обновляет <code>pg_statistic</code> (гистограммы, MCV, корреляцию), без которых планировщик начинает выбирать катастрофические планы запросов.</li>
      </ol>
      <p>В PostgreSQL 17 и 18 сам механизм <code>VACUUM</code> получил крупнейшие улучшения за десятилетие: старый плоский массив <code>maintenance_work_mem</code> (ограниченный 1 ГБ) заменили на компактную структуру <strong>TidStore</strong> (Radix Tree), снизив расход памяти до 20× и убрав лишние повторные проходы по индексам, а асинхронный I/O (AIO в PG 18) ускорил чтение холодных страниц во время очистки.</p>
    </section>

    <section class="lesson-section">
      <h2 id="toast-internals">Как устроен TOAST и когда большие JSONB ломают производительность</h2>
      <p>Строка в PostgreSQL не может пересекать границу 8 КБ страницы. Когда размер строки превышает порог ~2 КБ (<code>TOAST_TUPLE_THRESHOLD</code>), запускается механизм <strong>TOAST</strong> (The Oversized-Attribute Storage Technique):</p>
      <ul>
        <li>Сначала Postgres пытается сжать длинные колонки (<code>pglz</code> или более быстрый <code>lz4</code> через <code>default_toast_compression = 'lz4'</code>).</li>
        <li>Если строка всё ещё больше ~2 КБ, большое значение нарезается на куски по ~2 000 байт и выносится во вспомогательную таблицу <code>pg_toast_&lt;oid&gt;</code>, а в основной таблице остаётся лишь 18-байтовый указатель (TOAST pointer).</li>
      </ul>
      <p>Инженерная польза TOAST огромна: если запрос делает <code>SELECT id, status FROM orders</code> и не трогает тяжёлую колонку <code>payload_jsonb</code> (50 КБ), PostgreSQL вообще <strong>не читает</strong> TOAST-таблицу! Но есть и две ловушки: (1) если вы часто делаете <code>UPDATE orders SET payload_jsonb = jsonb_set(...)</code>, переписывается всё сжатое значение целиком (вставка новых чанков в TOAST), создавая огромный bloat и нагрузку на WAL; (2) при генерации более 4 миллиардов уникальных TOAST-значений в одной таблице возникает конкуренция за свободные 32-битные OID чанков, резко тормозящая вставки.</p>
    </section>

    <section class="lesson-section">
      <h2 id="autovacuum-simulator">Лаборатория: калькулятор Autovacuum, Bloat и XID Wraparound</h2>
      <p>На таблице в 200 миллионов строк дефолтный <code>autovacuum_vacuum_scale_factor = 0.2</code> означает, что Autovacuum вообще <strong>не проснётся</strong>, пока в таблице не накопится <strong>40 миллионов мёртвых строк</strong>! Подвигайте ползунки ниже, чтобы рассчитать порог запуска, реальную скорость I/O очистки и время до аварийного freeze / wraparound.</p>

      <div class="widget-card" id="vacSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор Autovacuum и таймер XID Wraparound</div>
            <div class="widget-subtitle">Сравните «дефолтный» Postgres с настроенным под высокую OLTP-нагрузку</div>
          </div>
          <span class="badge badge-accent">Autovacuum &amp; XID Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="vacPresets">
            <button type="button" class="preset-btn active" data-preset="defaultBig">Таблица 200M на дефолтах</button>
            <button type="button" class="preset-btn" data-preset="tunedBig">Тюнинг под 200M строк</button>
            <button type="button" class="preset-btn" data-preset="highXid">Бешеный поток XID (12k TPS)</button>
            <button type="button" class="preset-btn" data-preset="smallHot">Горячая таблица 5M строк</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Размер таблицы (миллионов живых строк)</span>
                <span class="calc-field-val" id="vacRowsVal">200 млн</span>
              </span>
              <input type="range" id="vacRowsInput" min="1" max="500" step="1" value="200" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>autovacuum_vacuum_scale_factor</span>
                <span class="calc-field-val" id="vacScaleVal">0.20 (20%)</span>
              </span>
              <input type="range" id="vacScaleInput" min="1" max="200" step="1" value="200" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>autovacuum_vacuum_cost_limit (бюджет I/O)</span>
                <span class="calc-field-val" id="vacCostVal">200</span>
              </span>
              <input type="range" id="vacCostInput" min="200" max="4000" step="200" value="200" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Пишущие транзакции (XID в секунду)</span>
                <span class="calc-field-val" id="vacXidVal">3 000/с</span>
              </span>
              <input type="range" id="vacXidInput" min="200" max="20000" step="200" value="3000" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Порог мёртвых строк до старта</div>
              <div class="metric-value" id="vacThreshOut">40.0 млн</div>
              <div class="metric-hint" id="vacThreshHint">Ожидание: ~3.7 ч при текущем XID</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Лимит чтения/записи Vacuum</div>
              <div class="metric-value" id="vacIoOut">~39 МБ/с</div>
              <div class="metric-hint" id="vacIoHint">При cost_delay = 2 мс и dirty_cost = 20</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">До Freeze (200M) / Wraparound (2B)</div>
              <div class="metric-value" id="vacWrapOut">0.8 дн / 7.7 дн</div>
              <div class="metric-hint" id="vacWrapHint">Если очистка заблокирована</div>
            </div>
          </div>

          <div class="bar-rows" id="vacBars"></div>
          <div class="calc-verdict" id="vacVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="pg-emergencies">Четыре реальные аварии PostgreSQL и как их чинить без простоя</h2>
      <p>Большинство ночных вызовов дежурного DBA по PostgreSQL сводятся к одному из четырёх сценариев ниже. Разверните каждый, чтобы запомнить симптомы и безопасный протокол лечения.</p>

      <div class="accordion-list" id="pgTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Авария 1. Дефолтный scale_factor = 0.2 на таблице в 300M строк</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Пока в таблице не накопится 60 миллионов мёртвых строк, Autovacuum спит. Таблица и её индексы раздуваются на десятки гигабайт, Visibility Map устаревает, Index-Only Scan ломается. А когда Autovacuum наконец просыпается, он молотит гигантский объём мусора часами. <strong>Решение:</strong> на крупных таблицах переводите триггер на фиксированный порог (например, <code>scale_factor = 0.005</code> или <code>0.0</code> + <code>threshold = 200000</code>).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Авария 2. Запуск VACUUM FULL в разгар рабочего дня</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Увидев, что таблица на 120 ГБ наполовину состоит из bloat, инженер запускает <code>VACUUM FULL orders;</code>. В отличие от обычного <code>VACUUM</code>, команда <code>VACUUM FULL</code> берёт блокировку <strong>ACCESS EXCLUSIVE</strong> — полностью останавливает и запись, и даже <code>SELECT</code> на всё время перезаписи 120 ГБ! <strong>Решение:</strong> для онлайн-сжатия раздутых таблиц используйте утилиту <strong>pg_repack</strong> (или <code>pg_squeeze</code>), которая пересобирает таблицу в фоне с минимальной блокировкой на доли секунды в самом конце, а для индексов — <code>REINDEX INDEX CONCURRENTLY</code>.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Авария 3. Остановка записей из-за Transaction ID Wraparound</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>В логах появляется <code>ERROR: database is not accepting commands to avoid wraparound data loss</code>. Причины обычно две: либо Autovacuum был задушен крошечным <code>cost_limit</code> и не успевал замораживать горячую таблицу, либо мёртвый слот репликации / зависшая транзакция / забытая prepared transaction (<code>pg_prepared_xacts</code>) удерживали старый XID. <strong>Профилактика:</strong> алерт на <code>max(age(datfrozenxid)) &gt; 500_000_000</code>, контроль <code>pg_replication_slots</code> (и <code>max_slot_wal_keep_size</code>) и щедрый бюджет I/O для Autovacuum на NVMe.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Авария 4. OOM Killer из-за завышенного work_mem</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Инженер выставил <code>work_mem = 256MB</code>, решив, что это лимит на соединение. На деле <code>work_mem</code> выделяется на <em>каждый</em> узел сортировки или Hash Join внутри запроса. Один сложный запрос с 5 Hash Join и 4 параллельными воркерами способен съесть <code>256 МБ × 5 × 4 = 5 ГБ</code> памяти! Сто таких запросов одновременно вызывают Linux OOM Killer, который убивает процесс Postgres и запускает аварийный рестарт всего кластера. Ставьте умеренный глобальный <code>work_mem = 16–32MB</code> и поднимайте его через <code>SET LOCAL work_mem</code> только для конкретных тяжёлых отчётов.</p>
          </div>
        </div>
      </div>

      <pre><code>-- Боевая настройка Autovacuum для крупной горячей таблицы (PostgreSQL 15–18)
ALTER TABLE orders SET (
  fillfactor = 85,                        -- резерв под HOT-обновления
  autovacuum_vacuum_scale_factor = 0.01,  -- запуск при 1% мёртвых строк вместо 20%
  autovacuum_vacuum_threshold = 50000,
  autovacuum_analyze_scale_factor = 0.005,
  autovacuum_vacuum_cost_limit = 2000     -- снимаем удушение I/O на NVMe
);

-- Глобальные защитные параметры postgresql.conf
-- autovacuum_max_workers = 5
-- autovacuum_vacuum_cost_delay = 2ms
-- autovacuum_freeze_max_age = 400000000
-- idle_in_transaction_session_timeout = '30s'
-- max_slot_wal_keep_size = 50GB</code></pre>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте готовность к реальной эксплуатации PostgreSQL под высокой нагрузкой.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: чек-лист здоровья вашего PostgreSQL</div>
        <p>Выполните на dev или prod-реплике три проверки и запишите цифры в заметки: (1) максимальный возраст XID по базам (<code>SELECT datname, age(datfrozenxid) FROM pg_database;</code>) — если выше 300 млн, проверьте настройки freeze; (2) есть ли неактивные слоты репликации (<code>SELECT slot_name, active, pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) FROM pg_replication_slots;</code>); (3) топ-3 таблицы по <code>n_dead_tup</code> в <code>pg_stat_user_tables</code> и их индивидуальный <code>scale_factor</code>.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Егор Рогов — «PostgreSQL Internals» (Postgres Professional)</strong> — исчерпывающее руководство по процессам, памяти, TOAST, Visibility Map, VACUUM и заморозке транзакций.</li>
        <li><strong>PostgreSQL Documentation — Routine Vacuuming, TOAST &amp; Resource Consumption</strong> — официальная документация по настройке <code>autovacuum_vacuum_cost_limit</code>, предотвращению wraparound и формату страниц.</li>
        <li><strong>Nikolay Samokhvalov (Postgres.ai) — Postgres How-Tos &amp; Bloat Analysis</strong> — практические методики диагностики bloat, работы с <code>pg_repack</code> и высоконагруженного тюнинга Autovacuum.</li>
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

    /* 1. Interactive PostgreSQL Architecture Diagram */
    const nodeDetails = {
      pooler: {
        title: 'Пулер соединений (PgBouncer / Odyssey)',
        badge: 'Transaction Pooling',
        desc: 'Принимает тысячи клиентских подключений от микросервисов и мультиплексирует их в 40–100 реальных backend-процессов Postgres, пропорциональных числу ядер CPU.',
        leftLabel: 'Что ломается в transaction mode',
        leftVal: 'Сессионные фичи: временные таблицы, LISTEN/NOTIFY и старые named prepared statements (PgBouncer 1.21+ уже поддерживает protocol-level prepared statements).',
        rightLabel: 'Эффект',
        rightVal: 'Убирает переключение контекста ОС и contention на ProcArrayLock при сотнях активных приложений.'
      },
      backends: {
        title: 'Backend-процессы и work_mem',
        badge: '1 процесс на коннект',
        desc: 'Каждый процесс обслуживает одно соединение, парсит SQL, строит план и выполняет его. Память work_mem выделяется отдельно на каждую сортировку и хэш-таблицу внутри плана.',
        leftLabel: 'Оценка памяти',
        leftVal: '500 соединений × 10 МБ накладных расходов = 5 ГБ RAM ещё до запуска единого запроса.',
        rightLabel: 'Защита от OOM',
        rightVal: 'Держите max_connections умеренным (100–300 за пулером) и не завышайте глобальный work_mem.'
      },
      clog: {
        title: 'pg_xact и 32-битный счётчик XID',
        badge: 'Wraparound Limit 2B',
        desc: 'Хранит по 2 бита статуса (в работе / committed / aborted) для каждого ID транзакции. Причём XID тратится только транзакциями, которые что-то меняют (INSERT/UPDATE/DELETE) — чистые SELECT XID не расходуют.',
        leftLabel: 'Порог опасности',
        leftVal: 'При приближении возраста старейшей незамороженной таблицы к 2 млрд Postgres прекращает принимать запись.',
        rightLabel: 'Скрытый враг',
        rightVal: 'Подтранзакции (SAVEPOINT в цикле) тоже тратят XID и при >64 на транзакцию переполняют кэш Subtrans SLRU.'
      },
      sharedbuf: {
        title: 'shared_buffers + OS Page Cache',
        badge: 'Двойной кэш',
        desc: 'Общая область буферов 8 КБ страниц для всех процессов Postgres. Обычно выделяют 25–40% оперативной памяти сервера, оставляя остальное под Page Cache ядра Linux и work_mem.',
        leftLabel: 'Почему не 80% RAM как в InnoDB',
        leftVal: 'PostgreSQL работает через буферизованный I/O (кроме экспериментов с Direct I/O в новых версиях), и слишком большой shared_buffers утяжеляет чекпоинты.',
        rightLabel: 'Проверка эффективности',
        rightVal: 'В pg_stat_database соотношение blks_hit / (blks_hit + blks_read) для OLTP обычно держат выше 99%.'
      },
      autovac: {
        title: 'Autovacuum Workers',
        badge: 'Очистка + Freeze + Analyze',
        desc: 'Пул фоновых воркеров (по умолчанию всего 3!), которые по очереди обходят таблицы, преодолевшие порог мёртвых строк или возраст XID. Все воркеры делят один общий бюджет I/O (autovacuum_vacuum_cost_limit)!',
        leftLabel: 'Частая ошибка настройки',
        leftVal: 'Увеличили autovacuum_max_workers с 3 до 10, не подняв cost_limit: каждый воркер стал работать в 3.3 раза медленнее!',
        rightLabel: 'Победа PostgreSQL 17',
        rightVal: 'Новая структура TidStore убрала потолок памяти в 1 ГБ и многократные проходы по индексам.'
      },
      bgproc: {
        title: 'Checkpointer и WAL Writer',
        badge: 'Фоновая запись',
        desc: 'WAL Writer периодически сбрасывает WAL-буферы (критично для асинхронных коммитов), Checkpointer плавно сбрасывает грязные страницы из shared_buffers в файлы таблиц.',
        leftLabel: 'Связь с Autovacuum',
        leftVal: 'Агрессивный VACUUM FREEZE создаёт много грязных страниц и WAL — учитывайте это в размере max_wal_size.',
        rightLabel: 'Мониторинг',
        rightVal: 'pg_stat_checkpointer и pg_stat_progress_vacuum показывают прогресс работы в реальном времени.'
      },
      heap: {
        title: 'Main Heap и Free Space Map (_fsm)',
        badge: '8 КБ страницы',
        desc: 'Неупорядоченная куча строк. При вставке новой строки PostgreSQL заглядывает в _fsm, чтобы найти существующую страницу со свободным местом и не расширять файл на диске.',
        leftLabel: 'Откуда берётся bloat',
        leftVal: 'Если старые версии долго не очищались, таблица выросла новыми страницами. Обычный VACUUM оставляет пустоту внутри файла.',
        rightLabel: 'Как вернуть место в ОС',
        rightVal: 'Только онлайн-пересборка через pg_repack / pg_squeeze (или партиционирование с DROP старых партиций).'
      },
      vm: {
        title: 'Visibility Map (_vm)',
        badge: 'Ключ к Index-Only Scan',
        desc: 'Крошечная битовая карта (всего ~0.003% от размера таблицы): по 2 бита на каждую 8 КБ страницу кучи — all-visible и all-frozen.',
        leftLabel: 'Эффект на SELECT',
        leftVal: 'Если бит all-visible = 1, Index-Only Scan вообще не читает страницу таблицы. Если 0 — приходится делать Heap Fetch.',
        rightLabel: 'Эффект на VACUUM',
        rightVal: 'Страницы с флагом all-frozen полностью пропускаются при анти-wraparound очистке, сокращая её время в десятки раз.'
      },
      toast: {
        title: 'TOAST (pg_toast_*)',
        badge: 'Значения > 2 КБ',
        desc: 'Автоматически сжимает (pglz / lz4) и выносит длинные поля за пределы основной кучи, сохраняя 8 КБ страницы компактными для быстрого сканирования.',
        leftLabel: 'Рекомендация PG 14+',
        leftVal: 'Переключите default_toast_compression = lz4: он сжимает и распаковывает в 3–5 раз быстрее старого pglz.',
        rightLabel: 'Антипаттерн',
        rightVal: 'Хранение огромных часто обновляемых JSON-массивов в одной колонке: каждый мелкий UPDATE переписывает весь TOAST-объект.'
      }
    };

    const inspectorEl = rootEl.querySelector('#pgArchInspector');
    const svgNodes = rootEl.querySelectorAll('#pgArchDiagramWidget .svg-node');

    function selectNode(key) {
      const data = nodeDetails[key] || nodeDetails.pooler;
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
    selectNode('pooler');

    /* 2. Interactive Autovacuum & XID Wraparound Calculator */
    const presets = {
      defaultBig: { rows: 200, scale: 200, cost: 200, xid: 3000 },
      tunedBig: { rows: 200, scale: 10, cost: 2400, xid: 3000 },
      highXid: { rows: 150, scale: 20, cost: 800, xid: 14000 },
      smallHot: { rows: 5, scale: 20, cost: 1200, xid: 4000 }
    };

    const rowsInput = rootEl.querySelector('#vacRowsInput');
    const scaleInput = rootEl.querySelector('#vacScaleInput');
    const costInput = rootEl.querySelector('#vacCostInput');
    const xidInput = rootEl.querySelector('#vacXidInput');

    const rowsVal = rootEl.querySelector('#vacRowsVal');
    const scaleVal = rootEl.querySelector('#vacScaleVal');
    const costVal = rootEl.querySelector('#vacCostVal');
    const xidVal = rootEl.querySelector('#vacXidVal');

    const threshOut = rootEl.querySelector('#vacThreshOut');
    const threshHint = rootEl.querySelector('#vacThreshHint');
    const ioOut = rootEl.querySelector('#vacIoOut');
    const ioHint = rootEl.querySelector('#vacIoHint');
    const wrapOut = rootEl.querySelector('#vacWrapOut');
    const wrapHint = rootEl.querySelector('#vacWrapHint');
    const barsEl = rootEl.querySelector('#vacBars');
    const verdictEl = rootEl.querySelector('#vacVerdict');
    const presetBtns = rootEl.querySelectorAll('#vacPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateSim() {
      const rowsM = Number(rowsInput.value);
      const scale = Number(scaleInput.value) / 1000; // 0.001 .. 0.200
      const costLimit = Number(costInput.value);
      const xidRate = Number(xidInput.value);

      rowsVal.textContent = `${rowsM} млн`;
      scaleVal.textContent = `${scale.toFixed(3)} (${(scale * 100).toFixed(1)}%)`;
      costVal.textContent = `${costLimit}`;
      xidVal.textContent = `${xidRate.toLocaleString('ru-RU')}/с`;

      const deadThreshold = Math.round(50 + rowsM * 1_000_000 * scale);
      const deadThreshM = deadThreshold / 1_000_000;

      // With default cost_delay = 2ms (500 cycles/sec) and cost_page_dirty = 20 (avg mix ~10 cost per page -> 8KB)
      // Dirty-heavy throughput: (costLimit / 20) * 500 pages/sec * 8KB = costLimit * 0.195 MB/s
      const dirtyMBs = Math.max(4, Math.round((costLimit / 20) * 500 * 8 / 1024));
      const readMissMBs = Math.round((costLimit / 2) * 500 * 8 / 1024);

      // Days until 200M freeze trigger and 2B hard shutdown
      const daysToFreeze = 200_000_000 / (xidRate * 86400);
      const daysToWraparound = 2_000_000_000 / (xidRate * 86400);

      // Hours until threshold triggers assuming ~35% of XIDs hit this hot table
      const tableUpdRate = Math.max(10, xidRate * 0.35);
      const hoursToWake = deadThreshold / (tableUpdRate * 3600);

      // Estimated bloat accumulated before wakeup (~250B per dead tuple)
      const bloatGB = (deadThreshold * 250) / (1024 * 1024 * 1024);

      threshOut.textContent = deadThreshM >= 1 ? `${deadThreshM.toFixed(1)} млн` : `${Math.round(deadThreshold / 1000)} тыс.`;
      threshHint.textContent = `~${bloatGB.toFixed(1)} ГБ мусора · старт раз в ${hoursToWake >= 24 ? (hoursToWake / 24).toFixed(1) + ' дн' : hoursToWake.toFixed(1) + ' ч'}`;

      ioOut.textContent = `${dirtyMBs} МБ/с`;
      ioHint.textContent = `Запись грязных (чтение промахов до ${readMissMBs} МБ/с)`;

      wrapOut.textContent = `${daysToFreeze.toFixed(1)} / ${daysToWraparound.toFixed(1)} дн`;
      wrapHint.textContent =
        daysToWraparound < 3
          ? 'Критически быстрый расход XID!'
          : 'До анти-wraparound freeze / аварийного стопа';

      const bloatHealth = clamp(Math.round(100 - (bloatGB / 12) * 100), 6, 98);
      const ioHealth = clamp(Math.round((dirtyMBs / 250) * 100), 10, 100);
      const xidSafety = clamp(Math.round((daysToWraparound / 14) * 100), 8, 100);

      const bars = [
        {
          label: 'Контроль bloat до старта',
          val: bloatHealth,
          cls: bloatHealth >= 70 ? 'bar-fill-ok' : bloatHealth >= 40 ? 'bar-fill-warn' : 'bar-fill-bad',
          text: `${bloatGB.toFixed(1)} ГБ до старта`
        },
        {
          label: 'Пропускная мощь Vacuum',
          val: ioHealth,
          cls: ioHealth >= 60 ? 'bar-fill-ok' : ioHealth >= 30 ? 'bar-fill-warn' : 'bar-fill-bad',
          text: `${dirtyMBs} МБ/с dirty I/O`
        },
        {
          label: 'Запас до XID Wraparound',
          val: xidSafety,
          cls: xidSafety >= 65 ? 'bar-fill-ok' : xidSafety >= 30 ? 'bar-fill-warn' : 'bar-fill-bad',
          text: `${daysToWraparound.toFixed(1)} дн без freeze`
        }
      ];

      barsEl.innerHTML = bars
        .map((b) => `
          <div class="bar-row">
            <strong>${b.label}</strong>
            <div class="bar-track"><div class="bar-fill ${b.cls}" style="width: ${b.val}%"></div></div>
            <span class="mono" style="text-align: right; color: var(--text-secondary);">${b.text}</span>
          </div>
        `)
        .join('');

      let verdict = '';
      if (deadThreshM >= 10) {
        verdict = `<strong>Слишком редкий запуск Autovacuum:</strong> таблица накопит ${deadThreshM.toFixed(1)} млн мёртвых строк (~${bloatGB.toFixed(1)} ГБ мусора) до первого прохода очистки, сломает Index-Only Scan и устроит многочасовой шторм I/O. Снизьте <code>autovacuum_vacuum_scale_factor</code> до <code>0.005–0.01</code> и поднимите <code>cost_limit</code> до 1500–3000.`;
      } else if (daysToWraparound < 3) {
        verdict = `<strong>Высокий расход XID (${xidRate.toLocaleString('ru-RU')}/с):</strong> при полной блокировке freeze база упрётся в аварийный стоп уже через <strong>${daysToWraparound.toFixed(1)} ${pluralRu(Math.ceil(daysToWraparound), ['день', 'дня', 'дней'])}</strong>! Вынесите частые мелкие записи в батчи, проверьте отсутствие лишних <code>SAVEPOINT</code> и поднимите <code>autovacuum_vacuum_cost_limit</code> минимум до 2000–4000.`;
      } else if (costLimit <= 400 && rowsM >= 50) {
        verdict = `<strong>Удушенный I/O бюджет (${dirtyMBs} МБ/с):</strong> на современной NVMe-подсистеме дефолтный <code>cost_limit = ${costLimit}</code> заставит Autovacuum отставать от трафика. Поднятие до 1500–3000 ускорит очистку в 6–10 раз без заметного вреда для OLTP.`;
      } else {
        verdict = `<strong>Здоровая конфигурация Autovacuum:</strong> очистка стартует при ${deadThreshM >= 1 ? deadThreshM.toFixed(1) + ' млн' : Math.round(deadThreshold / 1000) + ' тыс.'} мёртвых строк (~${bloatGB.toFixed(1)} ГБ), успевает обрабатывать грязные страницы на скорости ${dirtyMBs} МБ/с и держит Visibility Map свежей.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [rowsInput, scaleInput, costInput, xidInput].forEach((inp) => {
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
        rowsInput.value = p.rows;
        scaleInput.value = p.scale;
        costInput.value = p.cost;
        xidInput.value = p.xid;
        updateSim();
      });
    });
    updateSim();

    /* 3. Accordion */
    rootEl.querySelectorAll('#pgTraps .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 4. Quiz (6 questions, evenly spread answers 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Вы настроили покрывающий индекс в PostgreSQL, и план показывает Index-Only Scan, но запрос всё равно читает десятки тысяч страниц с диска, а в EXPLAIN ANALYZE видно высокое число Heap Fetches. Что не так?',
        options: [
          'B-Tree индекс повреждён и требует полной переустановки сервера.',
          'Visibility Map (_vm) устарела (не помечены биты all-visible), потому что Autovacuum редко доходит до таблицы, и Postgres вынужден ходить в кучу для проверки видимости MVCC.',
          'В PostgreSQL Index-Only Scan работает только на таблицах без первичного ключа.',
          'Слишком маленький размер буфера WAL.'
        ],
        answer: 1,
        explanation: 'Индексы PostgreSQL не хранят xmin/xmax. Index-Only Scan пропускает чтение кучи, только когда для страницы установлен бит all-visible в Visibility Map, который обновляет VACUUM.'
      },
      {
        q: '2. Таблица на 180 ГБ раздулась до 55% мёртвого пространства (bloat) после инцидента с зависшей транзакцией. Нужно вернуть ~90 ГБ обратно в файловую систему без остановки продакшена. Какую команду выбрать?',
        options: [
          'VACUUM FULL table_name; — это самый быстрый и безопасный онлайн-способ.',
          'Обычный VACUUM table_name; — он мгновенно обрежет файл в середине и вернёт все 90 ГБ в ОС.',
          'Онлайн-пересборка через pg_repack (или pg_squeeze), так как VACUUM FULL берёт блокировку ACCESS EXCLUSIVE и останавливает даже SELECT на всё время работы.',
          'TRUNCATE TABLE table_name; — с сохранением живых строк.'
        ],
        answer: 2,
        explanation: 'Обычный VACUUM освобождает место только внутри файла (кроме хвостовых пустых страниц), а VACUUM FULL кладёт продакшен блокировкой ACCESS EXCLUSIVE. pg_repack пересобирает таблицу в фоне с минимальным локом на переключении.'
      },
      {
        q: '3. Команда решила ускорить очистку в PostgreSQL и увеличила autovacuum_max_workers с 3 до 12, оставив autovacuum_vacuum_cost_limit = 200 без изменений. Что произошло на самом деле?',
        options: [
          'Суммарная скорость I/O всех воркеров осталась прежней, а каждый отдельный воркер стал работать в 4 раза медленнее, так как cost_limit делится на всех активных воркеров.',
          'Скорость очистки выросла ровно в 4 раза.',
          'PostgreSQL автоматически умножил cost_limit на 4.',
          'Autovacuum полностью отключился из-за нехватки памяти.'
        ],
        answer: 0,
        explanation: 'Это классическая ловушка тюнинга Postgres: autovacuum_vacuum_cost_limit — общий бюджет на все запущенные воркеры сразу (если не переопределён на самой таблице).'
      },
      {
        q: '4. В таблице 10 млн строк, каждая содержит колонку payload_jsonb размером 45 КБ. Запрос SELECT id, created_at FROM events WHERE user_id = 42 работает за 2 мс и почти не читает диск. Почему тяжёлый JSONB не замедлил этот запрос?',
        options: [
          'Потому что PostgreSQL хранит все JSONB в отдельном процессе Redis.',
          'Потому что тип JSONB всегда сжимается до 8 байт.',
          'Потому что B-Tree автоматически переписывает все колонки в кэш L1.',
          'Благодаря TOAST: большие поля сжаты и вынесены во вспомогательную таблицу pg_toast_*, и пока запрос не запрашивает payload_jsonb, TOAST-страницы вообще не читаются.'
        ],
        answer: 3,
        explanation: 'В основной 8 КБ странице лежит только 18-байтовый указатель на TOAST, поэтому запросы к лёгким колонкам не тратят I/O на гигабайты тяжёлого JSON.'
      },
      {
        q: '5. После добавления нового микросервиса, который открывает 1 500 прямых соединений к PostgreSQL, CPU базы ушёл в 100% на системных вызовах ядра, а p99 вырос в 8 раз, хотя число запросов в секунду почти не изменилось. Что нужно поставить перед базой?',
        options: [
          'Пулер соединений (PgBouncer или Odyssey) в режиме transaction pooling, чтобы свести 1 500 клиентских сессий к ~40–80 реальным backend-процессам.',
          'Поднять max_connections до 10 000 и work_mem до 512 МБ.',
          'Отключить Visibility Map для снижения нагрузки на CPU.',
          'Заменить все B-Tree индексы на Hash.'
        ],
        answer: 0,
        explanation: 'Процессная архитектура Postgres плохо переносит тысячи активных бэкендов из-за переключения контекста и спинлоков. Transaction pooling решает проблему радикально.'
      },
      {
        q: '6. Почему в PostgreSQL нужно отслеживать возраст старейшего XID (age(datfrozenxid)) и не допускать его приближения к 2 миллиардам?',
        options: [
          'После 2 млрд все индексы переходят в режим read-only на 24 часа.',
          'Счётчик XID 32-битный и циклический: без своевременной заморозки (VACUUM FREEZE) старые строки окажутся «в будущем» и пропадут, поэтому Postgres за ~3 млн до порога сам остановит все записи.',
          'При 2 млрд PostgreSQL автоматически удаляет старые таблицы.',
          'Счётчик XID ограничивает максимальное число строк в таблице ровно 2 миллиардами.'
        ],
        answer: 1,
        explanation: 'Transaction ID Wraparound — одна из самых серьёзных аварий PostgreSQL. Защита: мониторинг age(datfrozenxid), живой Autovacuum с достаточным cost_limit и отсутствие зависших транзакций/слотов.'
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
