window.DB_LESSONS['04-wal-durability-and-recovery'] = {
  lead: 'Буква D в ACID кажется очевидной, пока питание сервера не пропадает посреди записи 8 КБ страницы. Разбираем Write-Ahead Logging, цену fsync, Group Commit, защиту от torn pages, контрольные точки и протокол восстановления ARIES.',
  html: `
    <section class="lesson-section">
      <h2 id="why-wal">Зачем нужен WAL: физика случайной перезаписи и сбоев</h2>
      <p>Представьте, что транзакция списывает 1 000 рублей со счёта А, начисляет их на счёт Б и обновляет два вторичных индекса. Это четыре разные страницы в разных частях файла данных. Если писать их напрямую на диск во время <code>COMMIT</code>, база столкнётся сразу с двумя катастрофами:</p>
      <ul>
        <li><strong>Медленный случайный I/O:</strong> четыре синхронные случайные записи убьют пропускную способность и привяжут каждый коммит к задержке перезаписи страниц.</li>
        <li><strong>Несогласованное состояние при обрыве питания:</strong> если свет выключится после записи счёта А, но до счёта Б, деньги просто исчезнут, а B-Tree индекс окажется наполовину расщеплённым и битым.</li>
      </ul>
      <p>Решение, придуманное ещё в 1970-х и доведённое до стандарта в протоколе <strong>ARIES</strong> (IBM, C. Mohan, 1992), называется <strong>Write-Ahead Logging (WAL)</strong>. Его правило простое: <em>ни одна грязная страница данных не имеет права попасть на диск раньше, чем описывающая её запись в журнале WAL будет надёжно сброшена на постоянный носитель (fsync)</em>. А при <code>COMMIT</code> достаточно сбросить только последовательный кусок журнала WAL — сами грязные страницы остаются в оперативной памяти (Buffer Pool) и доезжают до файлов данных позже, в фоне.</p>

      <div class="widget-card" id="walDiagramWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Путь коммита, Checkpoint и три фазы восстановления ARIES</div>
            <div class="widget-subtitle">Кликните по любому блоку, чтобы разобрать гарантии сохранности и поведение при аварии</div>
          </div>
          <span class="badge badge-cobalt">Durability &amp; ARIES</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 266" role="img" aria-label="Схема Write-Ahead Logging, Group Commit, Checkpointer и протокола ARIES">
              <defs>
                <marker id="l04Arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="240" height="238" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ОПЕРАТИВНАЯ ПАМЯТЬ</text>

              <rect x="270" y="14" width="244" height="238" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="284" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ДИСК (NVME / EBS)</text>

              <rect x="530" y="14" width="236" height="238" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="544" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ВОССТАНОВЛЕНИЕ ARIES</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="134" y1="108" x2="134" y2="132" marker-end="url(#l04Arrow)" />
                <line class="svg-arrow" x1="238" y1="80" x2="286" y2="80" marker-end="url(#l04Arrow)" />
                <line class="svg-arrow" x1="238" y1="162" x2="286" y2="162" marker-end="url(#l04Arrow)" />
                <line class="svg-arrow" x1="392" y1="110" x2="392" y2="132" marker-end="url(#l04Arrow)" />
                <line class="svg-arrow" x1="498" y1="80" x2="544" y2="74" marker-end="url(#l04Arrow)" />
                <line class="svg-arrow" x1="648" y1="104" x2="648" y2="126" marker-end="url(#l04Arrow)" />
                <line class="svg-arrow" x1="648" y1="178" x2="648" y2="196" marker-end="url(#l04Arrow)" />
              </g>

              <g class="svg-node active" data-node="walbuf" tabindex="0">
                <rect x="30" y="52" width="208" height="56" rx="10" />
                <text class="node-label" x="134" y="75" text-anchor="middle">WAL Buffers + Group Commit</text>
                <text class="node-sub" x="134" y="93" text-anchor="middle">склейка десятков COMMIT в 1 fsync</text>
              </g>

              <g class="svg-node" data-node="dirty" tabindex="0">
                <rect x="30" y="134" width="208" height="56" rx="10" />
                <text class="node-label" x="134" y="157" text-anchor="middle">Dirty Pages (Buffer Pool)</text>
                <text class="node-sub" x="134" y="175" text-anchor="middle">изменены в RAM, ждут сброса</text>
              </g>

              <g class="svg-node" data-node="bgwriter" tabindex="0">
                <rect x="30" y="202" width="208" height="38" rx="8" />
                <text class="node-label" x="134" y="220" text-anchor="middle">Checkpointer &amp; BgWriter</text>
                <text class="node-sub" x="134" y="233" text-anchor="middle">размазанный сброс на диск</text>
              </g>

              <g class="svg-node" data-node="walfile" tabindex="0">
                <rect x="288" y="52" width="210" height="58" rx="10" />
                <text class="node-label" x="393" y="75" text-anchor="middle">Файлы WAL + fsync / FUA</text>
                <text class="node-sub" x="393" y="93" text-anchor="middle">16 МБ сегменты · LSN + FPW</text>
              </g>

              <g class="svg-node" data-node="datafiles" tabindex="0">
                <rect x="288" y="134" width="210" height="58" rx="10" />
                <text class="node-label" x="393" y="157" text-anchor="middle">Data Files + Torn Page Guard</text>
                <text class="node-sub" x="393" y="175" text-anchor="middle">FPW (PG) / Doublewrite (InnoDB)</text>
              </g>

              <g class="svg-node" data-node="diskcache" tabindex="0">
                <rect x="288" y="202" width="210" height="38" rx="8" />
                <text class="node-label" x="393" y="220" text-anchor="middle">Кэш контроллера SSD (PLP)</text>
                <text class="node-sub" x="393" y="233" text-anchor="middle">конденсаторы защиты питания</text>
              </g>

              <g class="svg-node" data-node="analysis" tabindex="0">
                <rect x="546" y="48" width="204" height="54" rx="10" />
                <text class="node-label" x="648" y="71" text-anchor="middle">1. ARIES Analysis</text>
                <text class="node-sub" x="648" y="88" text-anchor="middle">поиск грязных страниц с checkpoint</text>
              </g>

              <g class="svg-node" data-node="redo" tabindex="0">
                <rect x="546" y="128" width="204" height="50" rx="10" />
                <text class="node-label" x="648" y="149" text-anchor="middle">2. ARIES Redo</text>
                <text class="node-sub" x="648" y="165" text-anchor="middle">повтор истории с RecLSN вперед</text>
              </g>

              <g class="svg-node" data-node="undo" tabindex="0">
                <rect x="546" y="198" width="204" height="42" rx="8" />
                <text class="node-label" x="648" y="216" text-anchor="middle">3. ARIES Undo (CLR)</text>
                <text class="node-sub" x="648" y="231" text-anchor="middle">откат незавершённых (InnoDB)</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="walInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="fsync-group-commit">fsync, кэш контроллера и магия Group Commit</h2>
      <p>Вызов <code>write()</code> в Linux лишь копирует байты в Page Cache ядра. Если сервер обесточится через миллисекунду, эти байты исчезнут. Чтобы заставить ОС и контроллер SSD физически зафиксировать журнал на энергонезависимой флеш-памяти, база вызывает <code>fsync()</code> или <code>fdatasync()</code> (либо пишет через <code>O_DSYNC</code>).</p>
      <p>У <code>fsync</code> жёсткая физическая цена: на серверном локальном NVMe с защитой от потери питания (конденсаторы Power Loss Protection) один <code>fdatasync</code> занимает 0.15–0.4 мс, на облачном сетевом томе AWS gp3 — 0.8–2.0 мс, на обычном потребительском SSD без PLP — 2–5 мс (а дешёвые диски иногда просто врут ОС о завершении сброса, теряя данные при выключении света).</p>
      <p>Отсюда следует парадокс: <strong>один поток клиента при задержке fsync 1 мс физически не может сделать больше 1 000 коммитов в секунду</strong>. Как тогда PostgreSQL и MySQL выдают 30 000–60 000 TPS с включённым <code>fsync</code>?</p>
      <p>Ответ — <strong>Group Commit</strong>. Пока первый поток ждёт завершения <code>fsync</code> для своей записи в WAL, ещё 25 параллельных соединений успевают положить свои записи коммита в WAL-буфер в памяти. Как только диск завершает первый <code>fsync</code>, лидер следующей пачки сбрасывает записи всех 25 транзакций <strong>одним единственным вызовом fsync</strong>. Амортизированная цена сброса падает в 25 раз, а задержка на каждого клиента остаётся прежней (~1–2 мс). Поэтому на бенчмарках один клиент выдаёт 800 TPS, а 32 клиента — уже 22 000 TPS.</p>
    </section>

    <section class="lesson-section">
      <h2 id="torn-pages-fpw">Torn Pages: как спасти 8 КБ страницу от разрыва пополам</h2>
      <p>Операционная система и диск оперируют секторами по 512 байт или 4 КБ. Страница базы данных больше: 8 КБ в PostgreSQL и 16 КБ в MySQL InnoDB. Если во время сброса грязной страницы на диск пропадёт электричество, контроллер может успеть записать первые 4 КБ новой версии страницы, а вторые 4 КБ останутся от старой версии. Такая повреждённая страница называется <strong>torn page</strong> (разорванной страницей).</p>
      <p>Обычная дельта-запись в WAL («прибавь +50 к смещению 4120») не сможет починить разорванную страницу: контрольная сумма сломана, а структура слотов в верхней и нижней половине блока больше не совпадает. Два главных движка решают эту проблему принципиально по-разному:</p>
      <ul>
        <li><strong>Full Page Writes (PostgreSQL):</strong> при <em>первом</em> изменении любой страницы после последнего checkpoint PostgreSQL пишет в WAL не короткую дельту в 80 байт, а <strong>всю 8 КБ страницу целиком</strong> (сжатую при <code>wal_compression = lz4/zstd</code>). При восстановлении после сбоя WAL сначала накатывает целый образ страницы поверх битого блока на диске, а уже потом применяет последующие дельты. Платить приходится резким всплеском объёма WAL сразу после каждого checkpoint — особенно при случайных обновлениях или UUIDv4.</li>
        <li><strong>Doublewrite Buffer (MySQL InnoDB):</strong> перед тем как перезаписать разбросанные 16 КБ страницы в основном файле таблицы, InnoDB сначала последовательно сбрасывает пачку этих страниц в отдельную выделенную область — Doublewrite Buffer — и делает ей <code>fsync</code>. Только потом страницы пишутся на свои постоянные места. Если страница разорвалась при записи в таблицу, при старте InnoDB берёт её целую копию из Doublewrite Buffer и накатывает поверх Redo Log. Объём Redo Log остаётся компактным, но все грязные страницы записываются на диск дважды.</li>
      </ul>

      <div class="callout callout-trap">
        <div class="callout-title">Опасный совет из интернета: «выключи full_page_writes ради ускорения»</div>
        <p>Отключение <code>full_page_writes = off</code> в PostgreSQL уменьшает объём WAL на 30–60%, но оставляет базу беззащитной перед torn pages. Безопасно выключать его можно лишь на файловых системах с атомарным Copy-on-Write (например, ZFS с размером записи 8 КБ) или аппаратной поддержкой атомарных 8 КБ записей NVMe. На обычном ext4/xfs с EBS отключение FPW рано или поздно заканчивается тихим повреждением таблицы после краша.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="checkpoint-spikes">Контрольные точки (Checkpoint) и почему база «задыхается» раз в 5 минут</h2>
      <p>Журнал WAL не может расти бесконечно: иначе место на диске кончится, а восстановление после сбоя займёт часы. Периодически база выполняет <strong>Checkpoint</strong> — гарантированно сбрасывает на диск все грязные страницы из буферного пула, ставшие грязными до момента начала контрольной точки, и записывает в управляющий файл (<code>pg_control</code>) отметку LSN. Все сегменты WAL старше этой отметки можно переиспользовать или удалить.</p>
      <p>На дефолтных настройках PostgreSQL прошлых лет (<code>checkpoint_timeout = 5min</code>, малый <code>max_wal_size = 1GB</code>) возникали знаменитые <strong>checkpoint storms</strong>: каждые 2–3 минуты база упиралась в <code>max_wal_size</code>, экстренно сбрасывала гигабайты грязных страниц на диск, забивала канал NVMe, а сразу после окончания checkpoint поток Full Page Writes заново раздувал WAL, запуская следующий цикл ещё быстрее.</p>
      <p>Три настройки лечат эти спайки почти в любом продакшен-кластере PostgreSQL:</p>
      <pre><code># Здоровый базовый тюнинг WAL и Checkpoint для PostgreSQL 15–18
max_wal_size = 16GB                # реже вынужденные чекпоинты и меньше Full Page Writes
min_wal_size = 4GB                 # держим пул готовых сегментов без лишних аллокаций
checkpoint_timeout = 15min         # плановый интервал (баланс с временем recovery)
checkpoint_completion_target = 0.9 # размазываем сброс на 90% интервала (дефолт с PG 14)
wal_compression = zstd             # сжимает Full Page Writes на 50–70% при копеечном CPU</code></pre>
    </section>

    <section class="lesson-section">
      <h2 id="wal-simulator">Лаборатория: калькулятор Group Commit, WAL и Checkpoint I/O</h2>
      <p>Посмотрите на числах, как задержка <code>fsync</code> и параллелизм клиентов задают потолок TPS, а интервал контрольной точки и <code>checkpoint_completion_target</code> превращают разрушительный шторм I/O в ровный фон.</p>

      <div class="widget-card" id="walCalcWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор Durability: Group Commit TPS и нагрузка Checkpoint</div>
            <div class="widget-subtitle">Оценка пропускной способности коммитов, объёма FPW и времени восстановления после сбоя</div>
          </div>
          <span class="badge badge-accent">WAL &amp; Checkpoint Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="walPresets">
            <button type="button" class="preset-btn active" data-preset="nvme">Локальный NVMe (PLP)</button>
            <button type="button" class="preset-btn" data-preset="ebs">Облачный EBS gp3</button>
            <button type="button" class="preset-btn" data-preset="syncAz">Синхронная реплика (2 AZ)</button>
            <button type="button" class="preset-btn" data-preset="badCheckpoint">Дефолтный частый Checkpoint</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Задержка одного fsync / sync-commit (мс)</span>
                <span class="calc-field-val" id="walFsyncVal">0.4 мс</span>
              </span>
              <input type="range" id="walFsyncInput" min="2" max="50" step="2" value="4" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Параллельные пишущие клиенты (Group Commit)</span>
                <span class="calc-field-val" id="walClientsVal">16</span>
              </span>
              <input type="range" id="walClientsInput" min="1" max="64" step="1" value="16" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Интервал между Checkpoint (минут)</span>
                <span class="calc-field-val" id="walIntervalVal">15 мин</span>
              </span>
              <input type="range" id="walIntervalInput" min="2" max="30" step="1" value="15" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>checkpoint_completion_target (размазывание I/O)</span>
                <span class="calc-field-val" id="walTargetVal">0.9</span>
              </span>
              <input type="range" id="walTargetInput" min="1" max="9" step="1" value="9" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Потолок 1 потока / Group Commit</div>
              <div class="metric-value" id="walTpsOut">2 500 / 26 400</div>
              <div class="metric-hint" id="walTpsHint">TPS при склейке коммитов</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Пиковый сброс Checkpoint</div>
              <div class="metric-value" id="walFlushOut">18 МБ/с</div>
              <div class="metric-hint" id="walFlushHint">Ровный фон без удара по p99</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Оценка Recovery после краша</div>
              <div class="metric-value" id="walRecOut">~14 сек</div>
              <div class="metric-hint" id="walRecHint">Повтор WAL с последнего checkpoint</div>
            </div>
          </div>

          <div class="bar-rows" id="walBars"></div>
          <div class="calc-verdict" id="walVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="durability-duel">Дуэль режимов сохранности: PostgreSQL, MySQL и Redis</h2>
      <p>Не каждой таблице нужна железная гарантия «ни одного потерянного байта». Потерять платёж недопустимо, а потерять 200 миллисекунд кликов пользователя или счётчик просмотров при падении узла вполне приемлемо ради 5× прироста скорости. Сравните, как три популярные базы управляют этим компромиссом.</p>

      <div class="widget-card" id="durabilityTabsWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Настройки Durability: Postgres vs MySQL InnoDB vs Redis/Valkey</div>
            <div class="widget-subtitle">Переключайте вкладки, чтобы увидеть точное окно потери данных и цену в latency</div>
          </div>
          <span class="badge badge-amber">Durability Duel</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="pg">PostgreSQL (synchronous_commit)</button>
            <button type="button" class="tab-btn" data-tab="mysql">MySQL InnoDB (flush_log_at_trx_commit)</button>
            <button type="button" class="tab-btn" data-tab="redis">Redis / Valkey (AOF appendfsync)</button>
          </div>

          <div class="tab-panel active" data-panel="pg">
            <p><code>synchronous_commit = on</code> (по умолчанию): ждёт локального <code>fsync</code> WAL (и подтверждения от синхронной реплики, если задан <code>synchronous_standby_names</code>). Ноль потерь подтверждённых транзакций.</p>
            <p><code>synchronous_commit = off</code>: подтверждает <code>COMMIT</code> клиенту сразу после записи в WAL-буфер, а <code>wal_writer</code> сбрасывает его на диск раз в <code>wal_writer_delay</code> (200 мс). Целостность базы <strong>не ломается</strong> (в отличие от <code>fsync = off</code>!), но при падении сервера пропадут последние ~0.2–0.6 сек транзакций. Его можно включать точечно на уровне одной транзакции: <code>SET LOCAL synchronous_commit = off;</code>.</p>
            <p><code>fsync = off</code>: запрещено в продакшене. При краше ОС файловая система оставит повреждённую базу, которую придётся поднимать из бэкапа.</p>
          </div>

          <div class="tab-panel" data-panel="mysql">
            <p><code>innodb_flush_log_at_trx_commit = 1</code> (по умолчанию, строгий ACID): пишет Redo Log в файл и вызывает <code>fsync</code> на каждом коммите (с Group Commit). В паре с <code>sync_binlog = 1</code> гарантирует нулевую потерю данных и согласованность с репликами.</p>
            <p><code>= 2</code>: пишет Redo Log в Page Cache ОС на каждом коммите, но <code>fsync</code> делает раз в секунду. Переживает падение процесса <code>mysqld</code> без потерь, но при потере питания сервера теряет до 1 секунды транзакций.</p>
            <p><code>= 0</code>: сбрасывает буфер в файл и вызывает <code>fsync</code> раз в секунду. Максимальный TPS, но даже падение одного процесса MySQL теряет последнюю секунду записей.</p>
          </div>

          <div class="tab-panel" data-panel="redis">
            <p><code>appendfsync always</code>: <code>fsync</code> после каждой команды записи. Убивает главное преимущество однопоточного Redis — пропускная способность падает со сотен тысяч до нескольких тысяч операций/сек.</p>
            <p><code>appendfsync everysec</code> (стандарт продакшена): фоновый поток вызывает <code>fsync</code> раз в секунду. Потеря при краше — до 1–2 секунд записей. Именно поэтому Redis/Valkey редко держат единственным источником правды для финансовых транзакций.</p>
            <p><code>appendfsync no</code>: отдача сброса на усмотрение ядра Linux (обычно раз в 30 сек). Подходит только для чистого кэша.</p>
          </div>
        </div>
      </div>

      <p>После нештатной перезагрузки запускается <strong>ARIES</strong> (или его адаптация). В классическом ARIES (MySQL InnoDB, DB2, SQL Server) три фазы: <strong>Analysis</strong> сканирует журнал с последнего checkpoint и выясняет, какие страницы были грязными и какие транзакции не успели закоммититься; <strong>Redo</strong> повторяет вообще все записи вперёд от самой ранней грязной страницы (repeating history), восстанавливая точное состояние памяти на момент аварии; <strong>Undo</strong> откатывает назад незавершённые транзакции, записывая компенсационные записи (CLR), чтобы повторный краш во время восстановления не сломал откат. В PostgreSQL фаза Undo при старте вообще не нужна: благодаря хранению версий в куче незавершённые транзакции просто помечены как невалидные в статусе транзакций (<code>pg_xact</code>) и игнорируются читателями до прихода <code>VACUUM</code>.</p>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте, как WAL, Group Commit, Full Page Writes и настройки сохранности ведут себя при реальных сбоях.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: проверьте профиль Checkpoint своей БД</div>
        <p>В PostgreSQL откройте статистику контрольных точек (<code>SELECT * FROM pg_stat_checkpointer;</code> в PG 17+ или <code>pg_stat_bgwriter</code> в версиях до 16) и выпишите в заметки: (1) соотношение плановых чекпоинтов (<code>num_timed</code>) к вынужденным (<code>num_requested</code>) — если вынужденных больше 10–15%, пора увеличивать <code>max_wal_size</code>; (2) включено ли сжатие WAL (<code>wal_compression</code>); (3) есть ли фоновые задачи вроде телеметрии, которым безопасно поставить <code>SET LOCAL synchronous_commit = off</code>.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>C. Mohan et al. — «ARIES: A Transaction Recovery Method Supporting Fine-Granularity Locking and Partial Rollbacks Using Write-Ahead Logging» (ACM TODS, 1992)</strong> — фундаментальная статья о протоколе восстановления, на которой выросли современные СУБД.</li>
        <li><strong>PostgreSQL Documentation — Reliability and the Write-Ahead Log</strong> — официальный разбор WAL, Full Page Writes, асинхронного коммита и настройки контрольных точек.</li>
        <li><strong>Evan Jones — «Durability and fsync Reality Check»</strong> — практический анализ того, как ОС, файловые системы и контроллеры дисков реально обрабатывают fsync и потерю питания.</li>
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

    /* 1. Interactive WAL & ARIES Diagram */
    const nodeDetails = {
      walbuf: {
        title: 'WAL Buffers и Group Commit',
        badge: 'Склейка коммитов',
        desc: 'Все транзакции складывают записи изменений в кольцевой WAL-буфер в памяти (в PG обычно 16–64 МБ). При COMMIT база не дергает fsync на каждую строку по отдельности, а объединяет одновременно коммитящие потоки в один физический сброс.',
        leftLabel: 'Эффект Group Commit',
        leftVal: 'Позволяет обойти потолок 1 000 fsync/сек на диске и выдавать 20–50k TPS при 32–64 параллельных клиентах.',
        rightLabel: 'Цена одиночного потока',
        rightVal: 'Синхронный цикл INSERT в одном соединении без батчинга всё равно упрётся в 1000 / fsync_ms транзакций в секунду.'
      },
      dirty: {
        title: 'Грязные страницы в Buffer Pool',
        badge: 'Steal / No-Force',
        desc: 'Изменения сначала применяются к страницам в оперативной памяти. Движок работает в политике No-Force (не обязан сбрасывать страницу данных при COMMIT) и Steal (может вытеснить страницу незавершённой транзакции на диск, если WAL уже записан).',
        leftLabel: 'Почему это ускоряет OLTP',
        leftVal: 'Если одну популярную страницу обновили 500 раз за 10 минут, на диск в файл данных она запишется всего один раз при checkpoint.',
        rightLabel: 'Риск накопления',
        rightVal: 'Слишком большой объём грязных страниц удлиняет время восстановления после аварии и создаёт волну I/O на checkpoint.'
      },
      bgwriter: {
        title: 'Checkpointer и Background Writer',
        badge: 'Плавный сброс I/O',
        desc: 'Background Writer постоянно понемногу сбрасывает старые грязные страницы, чтобы у клиентов всегда были чистые буферы. Checkpointer гарантирует сброс всех страниц до точки отсечения LSN, растягивая работу на checkpoint_completion_target (обычно 0.9).',
        leftLabel: 'Главный сигнал в мониторинге',
        leftVal: 'Если вынужденные чекпоинты по max_wal_size (requested) происходят чаще плановых (timed), увеличьте max_wal_size.',
        rightLabel: 'Типовая ошибка',
        rightVal: 'Маленький checkpoint_completion_target (например, 0.2) сбрасывает гигабайты залпом, роняя p99 всех запросов.'
      },
      walfile: {
        title: 'Сегменты WAL + fsync',
        badge: '16 МБ · Append-Only',
        desc: 'Последовательные файлы журнала, где каждая запись имеет строго растущий 64-битный адрес LSN (Log Sequence Number). Кроме восстановления, этот же поток WAL питает потоковую репликацию и PITR-бэкапы.',
        leftLabel: 'Full Page Writes',
        leftVal: 'Первая правка страницы после checkpoint пишет в WAL её полный образ (8 КБ), защищая от torn pages.',
        rightLabel: 'Сжатие WAL',
        rightVal: 'Опция wal_compression = lz4 или zstd сокращает объём журнала и репликационный трафик в 2–3 раза.'
      },
      datafiles: {
        title: 'Файлы данных и защита от Torn Pages',
        badge: 'FPW / Doublewrite',
        desc: 'Основные файлы таблиц и индексов (в Postgres нарезаются по 1 ГБ). Поскольку страница БД (8–16 КБ) больше сектора диска (512 Б / 4 КБ), обрыв питания может разорвать страницу наполовину.',
        leftLabel: 'Подход PostgreSQL',
        leftVal: 'Full Page Writes в WAL — компактнее запись в сами таблицы, но больше объём WAL сразу после checkpoint.',
        rightLabel: 'Подход MySQL InnoDB',
        rightVal: 'Doublewrite Buffer — все сбрасываемые страницы сначала пишутся в буферную область целиком, зато Redo Log остаётся маленьким.'
      },
      diskcache: {
        title: 'Кэш контроллера SSD и PLP',
        badge: 'Аппаратная физика',
        desc: 'У каждого SSD есть быстрая DRAM-память контроллера. Серверные NVMe оснащены конденсаторами Power Loss Protection (PLP), успевающими сбросить DRAM на флеш при обрыве тока. Дешёвые диски без PLP могут потерять подтверждённые fsync данные.',
        leftLabel: 'Как проверить диск',
        leftVal: 'Утилита pg_test_fsync показывает реальное время синхронного сброса. Подозрительно низкие 5 мкс на обычном SATA SSD часто означают отключённые барьеры записи.',
        rightLabel: 'В облаке',
        rightVal: 'Сетевые тома (EBS, Ceph) реплицируют блок по сети внутри хранилища до ответа на fsync — отсюда задержка 0.7–2 мс.'
      },
      analysis: {
        title: 'Фаза 1: ARIES Analysis',
        badge: 'Карта состояния',
        desc: 'При старте после аварии база читает журнал с последней завершённой контрольной точки и строит две таблицы: список активных (незакоммиченных) транзакций и таблицу грязных страниц (Dirty Page Table) с минимальным RecLSN.',
        leftLabel: 'Что это даёт',
        leftVal: 'Определяет точную стартовую точку в журнале, с которой нужно начинать восстановление страниц.',
        rightLabel: 'От чего зависит скорость',
        rightVal: 'От объёма WAL, накопившегося со времени последнего успешного checkpoint.'
      },
      redo: {
        title: 'Фаза 2: ARIES Redo (Repeating History)',
        badge: 'Повтор всех записей',
        desc: 'Движок проходит журнал вперёд от минимального RecLSN и применяет все изменения, чей LSN новее, чем pd_lsn на самой странице на диске. Причём повторяются даже записи незавершённых транзакций, чтобы точно воссоздать состояние до сбоя.',
        leftLabel: 'Идемпотентность по LSN',
        leftVal: 'Если на странице уже лежит более новый pd_lsn, запись WAL просто пропускается — повторный сбой во время recovery безопасен.',
        rightLabel: 'PostgreSQL заканчивает здесь',
        rightVal: 'В Postgres после Redo база сразу открывается для клиентов: откат незавершённых транзакций не требуется благодаря MVCC в куче.'
      },
      undo: {
        title: 'Фаза 3: ARIES Undo и CLR (InnoDB)',
        badge: 'Откат незавершённых',
        desc: 'Движки с перезаписью на месте (InnoDB, Oracle, SQL Server) идут назад по цепочкам активных на момент краша транзакций и откатывают их изменения по Undo Log, фиксируя компенсационные записи (CLR) в журнале.',
        leftLabel: 'Зачем нужны CLR',
        leftVal: 'Чтобы при повторном отключении питания прямо во время отката не откатывать уже откаченное дважды.',
        rightLabel: 'Практическое последствие',
        rightVal: 'Если перед падением в InnoDB шёл огромный незакоммиченный UPDATE на 50 млн строк, фаза Undo может занять десятки минут.'
      }
    };

    const inspectorEl = rootEl.querySelector('#walInspector');
    const svgNodes = rootEl.querySelectorAll('#walDiagramWidget .svg-node');

    function selectNode(key) {
      const data = nodeDetails[key] || nodeDetails.walbuf;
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
    selectNode('walbuf');

    /* 2. Interactive WAL & Checkpoint Calculator */
    const presets = {
      nvme: { fsync: 4, clients: 16, interval: 15, target: 9 },
      ebs: { fsync: 14, clients: 24, interval: 15, target: 9 },
      syncAz: { fsync: 34, clients: 32, interval: 15, target: 9 },
      badCheckpoint: { fsync: 10, clients: 24, interval: 3, target: 2 }
    };

    const fsyncInput = rootEl.querySelector('#walFsyncInput');
    const clientsInput = rootEl.querySelector('#walClientsInput');
    const intervalInput = rootEl.querySelector('#walIntervalInput');
    const targetInput = rootEl.querySelector('#walTargetInput');

    const fsyncVal = rootEl.querySelector('#walFsyncVal');
    const clientsVal = rootEl.querySelector('#walClientsVal');
    const intervalVal = rootEl.querySelector('#walIntervalVal');
    const targetVal = rootEl.querySelector('#walTargetVal');

    const tpsOut = rootEl.querySelector('#walTpsOut');
    const tpsHint = rootEl.querySelector('#walTpsHint');
    const flushOut = rootEl.querySelector('#walFlushOut');
    const flushHint = rootEl.querySelector('#walFlushHint');
    const recOut = rootEl.querySelector('#walRecOut');
    const recHint = rootEl.querySelector('#walRecHint');
    const barsEl = rootEl.querySelector('#walBars');
    const verdictEl = rootEl.querySelector('#walVerdict');
    const presetBtns = rootEl.querySelectorAll('#walPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateCalc() {
      const fsyncMs = Number(fsyncInput.value) / 10; // 0.2 .. 5.0 ms
      const clients = Number(clientsInput.value);
      const intervalMin = Number(intervalInput.value);
      const target = Number(targetInput.value) / 10; // 0.1 .. 0.9

      fsyncVal.textContent = `${fsyncMs.toFixed(1)} мс`;
      clientsVal.textContent = `${clients}`;
      intervalVal.textContent = `${intervalMin} мин`;
      targetVal.textContent = target.toFixed(1);

      const singleTps = Math.round(1000 / fsyncMs);
      // Sublinear scaling of Group Commit due to WAL lock & buffer serialization
      const groupFactor = clients === 1 ? 1 : 1 + Math.pow(clients - 1, 0.82) * 0.92;
      const groupTps = Math.min(85000, Math.round(singleTps * groupFactor));

      // Assume realistic workload using 40% of capacity, generating dirty pages with deduplication over interval
      const activeTps = Math.min(groupTps, 12000);
      const fpwMultiplier = intervalMin <= 5 ? 2.4 : intervalMin <= 10 ? 1.6 : 1.15;
      // Approximate dirty data accumulated per checkpoint window (MB)
      const dirtyWindowMB = Math.round((activeTps * 0.45 * intervalMin * 60) / 1024 * Math.pow(10 / Math.max(3, intervalMin), 0.25));
      const flushDurationSec = Math.max(10, intervalMin * 60 * target);
      const flushMBs = Math.max(1, Math.round(dirtyWindowMB / flushDurationSec));

      // WAL generated per interval (MB) including FPW effect
      const walPerIntervalMB = Math.round((activeTps * 0.75 * fpwMultiplier * intervalMin * 60) / 1024);
      // Crash recovery replay rate ~140 MB/s on NVMe
      const recoverySec = Math.max(2, Math.round((walPerIntervalMB * 0.65) / 140));

      tpsOut.textContent = `${singleTps.toLocaleString('ru-RU')} / ${groupTps.toLocaleString('ru-RU')}`;
      tpsHint.textContent =
        clients === 1
          ? 'Без параллелизма упор строго в 1 fsync'
          : `Group Commit ускоряет в ${(groupTps / singleTps).toFixed(1)}×`;

      flushOut.textContent = `${flushMBs} МБ/с`;
      flushHint.textContent =
        flushMBs > 120
          ? 'Риск Checkpoint Storm и скачка p99'
          : flushMBs > 55
          ? 'Заметная фоновая нагрузка на диск'
          : 'Ровный фоновый сброс без удара по p99';

      recOut.textContent = recoverySec >= 60 ? `~${(recoverySec / 60).toFixed(1)} мин` : `~${recoverySec} сек`;
      recHint.textContent = `WAL между чекпоинтами: ~${(walPerIntervalMB / 1024).toFixed(1)} ГБ`;

      const commitSpeedScore = clamp(Math.round((groupTps / 40000) * 100), 8, 100);
      const smoothScore = clamp(Math.round(100 - (flushMBs / 220) * 100), 10, 98);
      const fpwScore = clamp(Math.round(100 - (fpwMultiplier - 1) * 52), 18, 95);
      const recScore = clamp(Math.round(100 - (recoverySec / 90) * 100), 15, 98);

      const bars = [
        { label: 'Пропускная способность TPS', val: commitSpeedScore, text: `${groupTps.toLocaleString('ru-RU')} TPS` },
        { label: 'Плавность Checkpoint I/O', val: smoothScore, text: `${flushMBs} МБ/с сброс` },
        { label: 'Экономия Full Page Writes', val: fpwScore, text: `коэфф. ${fpwMultiplier.toFixed(2)}×` },
        { label: 'Скорость Recovery (RTO)', val: recScore, text: recoverySec >= 60 ? `${(recoverySec / 60).toFixed(1)} мин` : `${recoverySec} сек` }
      ];

      barsEl.innerHTML = bars
        .map((b) => {
          const cls = b.val >= 70 ? 'bar-fill-ok' : b.val >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${b.label}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${b.val}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${b.text}</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (target <= 0.3 || intervalMin <= 4) {
        verdict = `<strong>Слишком агрессивный Checkpoint:</strong> частые контрольные точки (раз в ${intervalMin} мин) с коротким окном размазывания (${target.toFixed(1)}) дают всплеск сброса ${flushMBs} МБ/с и раздувают Full Page Writes (коэфф. ${fpwMultiplier.toFixed(2)}×). Поднимите <code>checkpoint_timeout</code> до 15 мин, <code>checkpoint_completion_target</code> до 0.9 и включите <code>wal_compression = zstd</code>.`;
      } else if (fsyncMs >= 2.5 && clients <= 4) {
        verdict = `<strong>Задержка fsync душит поток:</strong> при ${fsyncMs.toFixed(1)} мс на коммит и всего ${clients} ${pluralRu(clients, ['клиенте', 'клиентах', 'клиентах'])} база выдаст максимум ${groupTps.toLocaleString('ru-RU')} TPS. Поможет батчинг записей в одну транзакцию, больше параллельных воркеров (для Group Commit) или перенос некритичных записей на <code>synchronous_commit = off</code>.`;
      } else {
        verdict = `<strong>Устойчивая конфигурация WAL:</strong> Group Commit поднимает потолок с ${singleTps.toLocaleString('ru-RU')} до ${groupTps.toLocaleString('ru-RU')} TPS, плавный сброс ${flushMBs} МБ/с не мешает чтению, а восстановление после сбоя займёт около ${recoverySec >= 60 ? (recoverySec / 60).toFixed(1) + ' мин' : recoverySec + ' сек'}.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [fsyncInput, clientsInput, intervalInput, targetInput].forEach((inp) => {
      inp.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateCalc();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        fsyncInput.value = p.fsync;
        clientsInput.value = p.clients;
        intervalInput.value = p.interval;
        targetInput.value = p.target;
        updateCalc();
      });
    });
    updateCalc();

    /* 3. Tabs (Durability Duel) */
    const tabBtns = rootEl.querySelectorAll('#durabilityTabsWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#durabilityTabsWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Quiz (6 questions, evenly spread answers 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Однопоточный скрипт в цикле делает по 1 короткому INSERT + COMMIT в PostgreSQL на облачном EBS (fsync ≈ 1.2 мс) и упирается в ~800 TPS. При запуске 32 таких же воркеров параллельно база спокойно выдаёт 18 000 TPS. Что дало этот прирост?',
        options: [
          'При 32 соединениях PostgreSQL автоматически выключает fsync.',
          'Сработал Group Commit: параллельные транзакции склеиваются в один физический вызов fsync в WAL.',
          'EBS автоматически переключился в оперативную память сервера.',
          'Планировщик объединил 32 INSERT в один запрос COPY.'
        ],
        answer: 1,
        explanation: 'Один поток ждёт каждый fsync последовательно (1000 / 1.2 ≈ 830 TPS). При параллелизме десятки коммитов попадают в один буфер WAL и подтверждаются за один fsync.'
      },
      {
        q: '2. Зачем PostgreSQL при первом изменении страницы после checkpoint записывает в WAL всю 8 КБ страницу целиком (Full Page Write), хотя изменился всего один 8-байтовый счётчик?',
        options: [
          'Для защиты от torn pages — если питание пропадёт посреди сброса 8 КБ страницы на диск с 4 КБ секторами, дельта-запись не сможет восстановить разорванный блок.',
          'Потому что формат WAL не поддерживает запись дельт меньше 8 КБ.',
          'Чтобы ускорить чтение SELECT из файлов WAL.',
          'Чтобы реплика могла работать без собственных файлов данных.'
        ],
        answer: 0,
        explanation: 'Полный образ страницы в WAL позволяет при recovery полностью перезаписать потенциально разорванный 8 КБ блок на диске, а уже поверх него безопасно накатить последующие дельты.'
      },
      {
        q: '3. В чём ключевое различие между отключением fsync (fsync = off) и асинхронным коммитом (synchronous_commit = off) в PostgreSQL?',
        options: [
          'Разницы нет — оба параметра одинаково ломают целостность базы при отключении питания.',
          'fsync = off теряет только последние 200 мс, а synchronous_commit = off может повредить структуру таблиц.',
          'synchronous_commit = off сохраняет полную целостность базы и рискует только потерей последних ~0.2–0.6 сек подтверждённых транзакций, тогда как fsync = off при сбое питания способен разрушить сами файлы данных.',
          'synchronous_commit = off отключает репликацию, а fsync = off — нет.'
        ],
        answer: 2,
        explanation: 'При synchronous_commit = off правило WAL (журнал на диск раньше грязных страниц) строго соблюдается, поэтому база всегда стартует консистентной. fsync = off нарушает порядок сброса на диск и ведёт к коррупции.'
      },
      {
        q: '4. На графиках мониторинга PostgreSQL каждые 3 минуты p99 всех запросов подскакивает с 5 мс до 250 мс, а в pg_stat_checkpointer 95% чекпоинтов помечены как requested (вынужденные). Какая комбинация правок бьёт точно в причину?',
        options: [
          'Уменьшить shared_buffers до 128 МБ и выставить checkpoint_timeout = 30s.',
          'Выключить autovacuum на всех таблицах.',
          'Перевести все таблицы в UNLOGGED.',
          'Увеличить max_wal_size (например, до 16–32 ГБ), оставить checkpoint_completion_target = 0.9 и включить wal_compression = zstd.'
        ],
        answer: 3,
        explanation: 'Маленький max_wal_size запускает частые вынужденные чекпоинты, которые вызывают всплески сброса и новые волны Full Page Writes. Расширение max_wal_size и сжатие WAL убирают этот порочный круг.'
      },
      {
        q: '5. Почему MySQL InnoDB в отличие от PostgreSQL способен подолгу «просыпаться» после внезапного kill -9, если прямо перед этим шла гигантская незакоммиченная транзакция UPDATE на 20 млн строк?',
        options: [
          'InnoDB изменяет страницы таблицы на месте (in-place), поэтому в фазе ARIES Undo при старте обязан физически откатить изменения незакоммиченной транзакции по Undo Log.',
          'У MySQL нет Write-Ahead Log (Redo Log), и он проверяет все таблицы целиком.',
          'InnoDB при каждом старте перестраивает все B+Tree индексы с нуля.',
          'MySQL не использует LSN на страницах данных.'
        ],
        answer: 0,
        explanation: 'В InnoDB грязные страницы незавершённой транзакции уже могли попасть на диск (Steal), поэтому их нужно откатить в фазе Undo. В PostgreSQL новые версии просто остаются невидимыми в куче и чистятся фоновым VACUUM.'
      },
      {
        q: '6. Сервис пишет некритичные события аналитики кликов в PostgreSQL и одновременно в той же базе проводит финансовые списания. Можно ли ускорить запись кликов через асинхронный коммит, не подвергая риску платежи?',
        options: [
          'Нет, synchronous_commit задаётся только глобально на весь кластер и требует перезапуска.',
          'Да, достаточно выполнить SET LOCAL synchronous_commit = off внутри транзакций записи кликов, оставив глобально on для платежей.',
          'Да, но только если вынести клики в Redis с appendfsync always.',
          'Нет, потому что WAL общий и асинхронный коммит одной сессии автоматически отменяет fsync для платежей.'
        ],
        answer: 1,
        explanation: 'synchronous_commit в PostgreSQL настраивается вплоть до отдельной транзакции или пользователя (ALTER ROLE). Финансовые транзакции продолжат строго ждать fsync (и синхронную реплику).'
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
