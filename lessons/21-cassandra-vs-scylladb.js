window.DB_LESSONS['21-cassandra-vs-scylladb'] = {
  lead: 'Apache Cassandra и ScyllaDB говорят на одном языке CQL, хранят данные в LSM-деревьях и реплицируются кворумами R + W > N. Но одна написана на Java поверх JVM и кэша ОС, а вторая — на C++ поверх фреймворка Seastar с привязкой шарда к ядру CPU. Разбираем кейс Discord (177 нод → 72 ноды), физику хвостов p99, новинки Cassandra 5.0 (Accord, SAI) и лицензионные риски ScyllaDB.',
  html: `
    <section class="lesson-section">
      <h2 id="shared-foundation">Общий фундамент: кольцо, кворумы R + W &gt; N и ремонт расхождений</h2>
      <p>И Cassandra, и ScyllaDB унаследовали лидерлесс-архитектуру (masterless): любой узел кластера может принять запрос как координатор, вычислить токен по Partition Key (Murmur3) и разослать запись на <code>N</code> реплик (обычно <code>RF = 3</code>). Единой точки отказа нет, а пропускная способность записи растёт почти линейно с добавлением серверов.</p>
      <p>Силу консистентности выбирает сам разработчик на уровне каждого запроса через параметры <code>W</code> (сколько реплик должны подтвердить запись) и <code>R</code> (сколько реплик опрашиваются при чтении):</p>
      <ul>
        <li><strong><code>ONE</code> / <code>LOCAL_ONE</code>:</strong> минимальная задержка, но риск прочитать устаревшее значение.</li>
        <li><strong><code>LOCAL_QUORUM</code> (при RF=3 это 2 из 3):</strong> золотой стандарт продакшена. Условие <code>R + W &gt; N</code> (<code>2 + 2 &gt; 3</code>) гарантирует пересечение множеств реплик: при чтении хотя бы одна из опрошенных нод видела последнюю успешную запись, а координатор выбирает самую свежую версию по timestamp.</li>
        <li><strong>Механизмы сходимости:</strong> если реплика временно недоступна, координатор сохраняет «подсказку» (<strong>Hinted Handoff</strong>, обычно до 3 часов); при чтении расхождения чинит <strong>Read Repair</strong>; для долгосрочной консистентности и удаления устаревших tombstones регулярно запускают <strong>Anti-Entropy Repair</strong> (обмен деревьями Меркла или инкрементальный ремонт).</li>
      </ul>
    </section>

    <section class="lesson-section">
      <h2 id="jvm-vs-seastar">Внутри одного узла: почему JVM проигрывает Seastar по хвостам p99</h2>
      <p>При одинаковой логической модели данных поведение под нагрузкой радикально отличается. Классическая Cassandra работает внутри JVM: десятки пулов потоков конкурируют за общие структуры в куче через блокировки, данные кэшируются через Linux OS Page Cache, а дисковый compaction делит пропускную способность SSD с клиентским трафиком без жёсткого квотирования на уровне БД. Когда на узле лежит 2–4 ТБ и поток аллокаций высокий, сборщик мусора (даже современные ZGC/Shenandoah в новых JDK) и переключения контекста потоков периодически дают всплески p99 до 40–150 мс. Поэтому стандартная рекомендация для Cassandra — держать не более 1–2 ТБ на узел, что раздувает число серверов в кластере.</p>
      <p><strong>ScyllaDB</strong> переписала архитектуру Cassandra на C++20 поверх асинхронного фреймворка <strong>Seastar</strong>:</p>
      <ul>
        <li><strong>Shard-per-Core (Shared-Nothing):</strong> на 32-ядерном сервере запускается 32 независимых шарда-реактора, по одному на физическое ядро CPU. У каждого шарда свой кусок RAM, свой кэш, свой LSM-движок и свой диапазон токенов. Никаких общих мьютексов между ядрами, а shard-aware драйвер шлёт запрос сразу на нужное ядро.</li>
        <li><strong>Без JVM GC и без OS Page Cache:</strong> память управляется вручную (LSA — Log-Structured Allocator), а чтение с диска идёт в обход кэша Linux через <code>O_DIRECT</code> и асинхронные очереди NVMe (<code>io_uring</code> / <code>linux-aio</code>).</li>
        <li><strong>Встроенный I/O Scheduler:</strong> ScyllaDB сама расставляет приоритеты между клиентскими запросами и фоновым compaction/repair. Пользовательское чтение всегда получает приоритет над слиянием SSTable, благодаря чему один узел ScyllaDB уверенно обслуживает 5–15 ТБ на локальном NVMe с p99 ниже 5–15 мс.</li>
      </ul>
      <p>Кликните по блокам на схеме сравнения узлов ниже, чтобы увидеть разницу в работе потоков, памяти и дисков.</p>

      <div class="widget-card" id="scyllaArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Анатомия узла: Apache Cassandra (JVM) против ScyllaDB (Seastar C++)</div>
            <div class="widget-subtitle">Кликните по любому слою, чтобы сравнить причины спайков p99 и плотность данных</div>
          </div>
          <span class="badge badge-cobalt">JVM vs Shared-Nothing</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Сравнение внутреннего устройства узла Apache Cassandra на JVM и ScyllaDB на C++ Seastar">
              <defs>
                <marker id="scyllaArrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="366" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">APACHE CASSANDRA 5.0 (JVM + OS KERNEL)</text>

              <rect x="400" y="14" width="366" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="414" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">SCYLLADB (C++ SEASTAR · SHARD-PER-CORE)</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="197" y1="110" x2="197" y2="128" marker-end="url(#scyllaArrow)" />
                <line class="svg-arrow" x1="197" y1="176" x2="197" y2="192" marker-end="url(#scyllaArrow)" />
                <line class="svg-arrow" x1="583" y1="110" x2="583" y2="128" marker-end="url(#scyllaArrow)" />
                <line class="svg-arrow" x1="583" y1="176" x2="583" y2="192" marker-end="url(#scyllaArrow)" />
              </g>

              <g class="svg-node active" data-node="cass_threads" tabindex="0">
                <rect x="30" y="50" width="334" height="58" rx="10" />
                <text class="node-label" x="197" y="75" text-anchor="middle">Thread Pools + JVM Heap (G1 / ZGC)</text>
                <text class="node-sub" x="197" y="93" text-anchor="middle">общая память · паузы GC · ~1–2 ТБ/ноду</text>
              </g>

              <g class="svg-node" data-node="cass_cache" tabindex="0">
                <rect x="30" y="130" width="334" height="46" rx="10" />
                <text class="node-label" x="197" y="151" text-anchor="middle">Linux OS Page Cache + Buffered I/O</text>
                <text class="node-sub" x="197" y="167" text-anchor="middle">compaction вымывает горячий кэш чтений</text>
              </g>

              <g class="svg-node" data-node="cass_disk" tabindex="0">
                <rect x="30" y="194" width="334" height="44" rx="10" />
                <text class="node-label" x="197" y="214" text-anchor="middle">SSTable + UCS / SAI / Accord (5.0)</text>
                <text class="node-sub" x="197" y="230" text-anchor="middle">Apache 2.0 · зрелый open source</text>
              </g>

              <g class="svg-node" data-node="scylla_cores" tabindex="0">
                <rect x="416" y="50" width="334" height="58" rx="10" />
                <text class="node-label" x="583" y="75" text-anchor="middle">1 Core = 1 Shard (No Locks, No GC)</text>
                <text class="node-sub" x="583" y="93" text-anchor="middle">shard-aware драйвер · ~5–15 ТБ/ноду</text>
              </g>

              <g class="svg-node" data-node="scylla_cache" tabindex="0">
                <rect x="416" y="130" width="334" height="46" rx="10" />
                <text class="node-label" x="583" y="151" text-anchor="middle">Userspace LSA Cache + Direct I/O</text>
                <text class="node-sub" x="583" y="167" text-anchor="middle">собственный I/O scheduler (OLTP &gt; Compaction)</text>
              </g>

              <g class="svg-node" data-node="scylla_disk" tabindex="0">
                <rect x="416" y="194" width="334" height="44" rx="10" />
                <text class="node-label" x="583" y="214" text-anchor="middle">Raw NVMe Queues + Raft Tablets</text>
                <text class="node-sub" x="583" y="230" text-anchor="middle">p99 3–15 мс · Source-Available / Enterprise</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="scyllaInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="discord-case-and-2026">Кейс Discord и ответ Cassandra 5.0 в 2024–2026</h2>
      <p>Самая известная публичная миграция этого класса — история Discord (2023), хранившего триллионы сообщений чатов. Кластер из <strong>177 узлов Cassandra</strong> постоянно требовал ручного вмешательства дежурных: длинные паузы JVM GC при чтении горячих каналов, лавинообразные задержки при ремонте и непредсказуемый хвост p99 чтений на уровне <strong>40–125 мс</strong>. После переезда на <strong>72 узла ScyllaDB</strong> (сокращение числа серверов в 2.5 раза при большем объёме на диск) и добавления Rust-сервисов data-services для коалесцинга одинаковых запросов, p99 чтений упал до <strong>~15 мс</strong>, а p99 записей — до <strong>~5 мс</strong>.</p>
      <p>Но ошибочно считать, что Cassandra осталась в 2016 году. Релиз <strong>Apache Cassandra 5.0</strong> и ветка развития 2025–2026 принесли крупнейшее обновление за десятилетие:</p>
      <ul>
        <li><strong>UCS (Unified Compaction Strategy) и Trie Memtables/Indexes:</strong> значительно уменьшили усиление записи, расход памяти и накладные расходы индексов.</li>
        <li><strong>SAI (Storage-Attached Indexes) и Vector Search:</strong> встроенные локальные вторичные индексы и векторный поиск ANN без раздувания диска, как в старых SASI/2i.</li>
        <li><strong>CEP-15 (Accord):</strong> протокол распределённых ACID-транзакций без лидера и без лишних сетевых раундов старого Paxos LWT (Lightweight Transactions).</li>
        <li><strong>Лицензионный фактор:</strong> в конце 2024 года ScyllaDB отказалась от свободной AGPL-ветки Open Source в пользу модели <strong>Source-Available / ScyllaDB Enterprise</strong> (с ограничениями на бесплатное использование в крупном продакшене). Apache Cassandra остаётся на 100% открытой под лицензией <strong>Apache 2.0</strong>.</li>
      </ul>
      <p>В свою очередь, ScyllaDB перешла на <strong>Tablets</strong> (динамическое управление шардами поверх Raft-топологии вместо статичных vnodes), что ускорило расширение кластера и ремонт данных в разы, сделав добавление новых нод почти мгновенным.</p>
    </section>

    <section class="lesson-section">
      <h2 id="quorum-simulator">Симулятор кворумов (R + W &gt; N) и сайзинга кластера</h2>
      <p>Настройте фактор репликации, уровни консистентности чтения/записи и целевой масштаб системы. Симулятор проверит математику строгой консистентности <code>R + W &gt; N</code>, покажет, сколько отказов узлов переживёт кластер, и оценит число серверов для Cassandra 5.0 против ScyllaDB.</p>

      <div class="widget-card" id="quorumSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор кворумов и сайзинга: Cassandra 5.0 vs ScyllaDB</div>
            <div class="widget-subtitle">Проверка R + W &gt; N, отказоустойчивости и плотности серверов</div>
          </div>
          <span class="badge badge-accent">Quorum &amp; Fleet Sizing</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="qPresets">
            <button type="button" class="preset-btn active" data-preset="quorum">Продакшен LOCAL_QUORUM (RF=3)</button>
            <button type="button" class="preset-btn" data-preset="eventual">Макс. доступность ONE/ONE</button>
            <button type="button" class="preset-btn" data-preset="rf5">Критичный фин-лог (RF=5)</button>
            <button type="button" class="preset-btn" data-preset="discord">Масштаб Discord (180 ТБ, 1M ops/s)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Фактор репликации N (RF)</span>
                <span class="calc-field-val" id="qRfVal">RF = 3</span>
              </span>
              <input type="range" id="qRfInput" min="3" max="5" step="2" value="3" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Кворум записи W и чтения R (1=ONE, 2=QUORUM, 3=ALL)</span>
                <span class="calc-field-val" id="qClVal">W=QUORUM · R=QUORUM</span>
              </span>
              <input type="range" id="qClInput" min="1" max="4" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Объём уникальных данных (ТБ, до репликации)</span>
                <span class="calc-field-val" id="qDataVal">40 ТБ</span>
              </span>
              <input type="range" id="qDataInput" min="5" max="200" step="5" value="40" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Суммарная нагрузка (тыс. ops/sec)</span>
                <span class="calc-field-val" id="qOpsVal">200k ops/s</span>
              </span>
              <input type="range" id="qOpsInput" min="20" max="1200" step="20" value="200" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Условие R + W &gt; N</div>
              <div class="metric-value" id="qStrongVal">2 + 2 &gt; 3 (Да)</div>
              <div class="metric-hint" id="qStrongHint">Строгое чтение последней записи</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Переживает падение узлов</div>
              <div class="metric-value" id="qFaultVal">1 узел (W и R)</div>
              <div class="metric-hint" id="qFaultHint">Без потери доступности</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Оценка флота (Cassandra vs Scylla)</div>
              <div class="metric-value" id="qNodesVal">75 vs 24 ноды</div>
              <div class="metric-hint" id="qNodesHint">По диску (~1.8 vs ~6 ТБ) и ops/s</div>
            </div>
          </div>

          <div class="bar-rows" id="qBars"></div>
          <div class="calc-verdict" id="qVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="three-way-comparison">Выбор в классе Wide-Column: Cassandra 5.0 vs ScyllaDB vs DynamoDB</h2>
      <p>На практике эти три базы часто попадают в один шортлист RFC. Переключите вкладки, чтобы сравнить их по лицензии, железу и цене владения.</p>

      <div class="widget-card" id="wcTabsWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Шортлист Wide-Column: честные границы каждого игрока</div>
            <div class="widget-subtitle">Сравнение по лицензии, p99, требованиям к железу и команде</div>
          </div>
          <span class="badge badge-violet">Wide-Column Duel</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="scylla">ScyllaDB</button>
            <button type="button" class="tab-btn" data-tab="cass">Apache Cassandra 5.0</button>
            <button type="button" class="tab-btn" data-tab="ddb">Amazon DynamoDB</button>
          </div>

          <div class="tab-panel active" data-panel="scylla">
            <p><strong>Когда побеждает:</strong> сотни тысяч и миллионы операций в секунду, десятки–сотни терабайт, жёсткий SLA по p99 (&lt; 10–15 мс) и выделенные серверы с быстрыми локальными NVMe SSD (или ScyllaDB Cloud). Заметно сокращает размер флота (часто в 2.5–4× меньше машин, чем Cassandra).</p>
            <p><strong>Ограничения:</strong> требует выделенных ядер и быстрых дисков (на дешёвых облачных EBS и в общих k8s-нодах без CPU pinning преимущества Seastar тают); с конца 2024 года для крупного коммерческого продакшена требуется проверка лицензии Source-Available / покупка Enterprise.</p>
          </div>

          <div class="tab-panel" data-panel="cass">
            <p><strong>Когда побеждает:</strong> жёсткое корпоративное требование чистого Apache 2.0 без коммерческого vendor lock-in, уже есть Java/JVM-экспертиза и налаженная автоматизация эксплуатации, либо нужны свежие возможности Cassandra 5.0 (SAI, Accord, встроенный векторный поиск).</p>
            <p><strong>Ограничения:</strong> больше серверов на тот же объём данных, более сложная тонкая настройка JVM GC (ZGC / Shenandoah / G1) и более чувствительный хвост p99 под тяжёлым compaction.</p>
          </div>

          <div class="tab-panel" data-panel="ddb">
            <p><strong>Когда побеждает:</strong> команда небольшая, инфраструктура в AWS и нет желания держать SRE-дежурства по ремонту кластера, компакциям и замене дисков NVMe. На нагрузках до ~10–30k RPS DynamoDB часто дешевле зарплаты инженеров эксплуатации.</p>
            <p><strong>Ограничения:</strong> при росте за 50–100k+ WCU/RCU облачный чек DynamoDB становится в 3–6 раз дороже собственного кластера ScyllaDB или Cassandra, плюс жёсткая привязка к AWS.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="wc-traps">Четыре классические аварии Cassandra и ScyllaDB</h2>
      <p>Независимо от того, написан движок на Java или C++, обе базы используют LSM-деревья и модель Wide-Column. Ошибки в схеме данных бьют по ним одинаково больно.</p>

      <div class="accordion-list" id="wcTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Шторм надгробий (Tombstone Storm)</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Удаление строки или истечение TTL в LSM-дереве не стирает байты с диска сразу, а записывает маркер удаления — <strong>tombstone</strong>. Если реализовать очередь задач в таблице Cassandra/ScyllaDB (пишем и тут же удаляем), запрос <code>SELECT</code> вынужден перебирать десятки тысяч tombstones в памяти ради 10 живых строк. Задержка взлетает до секунд, а при превышении порога (100 000 tombstones) запрос просто падает. Никогда не используйте Wide-Column как FIFO-очередь и избегайте записи <code>NULL</code>-полей (каждый <code>NULL</code> в CQL создаёт tombstone).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Безразмерная партиция (Large Partition &gt; 100 МБ)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если в чате Partition Key — просто <code>channel_id</code>, популярный канал за год накопит 50 миллионов сообщений (гигабайты в одной партиции). Это ломает балансировку диска, перегружает одну репликационную группу и вызывает гигантские паузы при compaction и чтении. Решение — <strong>time bucketing</strong> в составном Partition Key: <code>PRIMARY KEY ((channel_id, bucket_month), message_id)</code> (как сделал Discord с 10-дневными бакетами).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Воскрешение удалённых данных (Zombie Data)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Tombstone хранится на диске ровно <code>gc_grace_seconds</code> (по умолчанию 10 дней), после чего вычищается compaction. Если одна из трёх реплик лежала дольше 10 дней (или вы не запускали регулярный <code>repair</code> чаще <code>gc_grace_seconds</code>), а потом вернулась в кластер, она не знает об удалении и через Read Repair распространит давно удалённую запись обратно на все живые ноды.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Запуск ScyllaDB на слабых виртуалках с сетевым диском</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Seastar в ScyllaDB спроектирован под монопольное владение ядрами CPU (polling mode) и высокопроизводительные локальные NVMe SSD. Если запустить ScyllaDB в шумном Kubernetes с разделяемым CPU и дешёвым EBS на 3 000 IOPS, планировщик ОС начнёт прерывать реакторы, и p99 станет хуже, чем у обычной Cassandra.</p>
          </div>
        </div>
      </div>

      <div class="callout callout-trap">
        <div class="callout-title">Признак ошибочного выбора Wide-Column</div>
        <p>Если на этапе проектирования таблицы вам хочется добавить <code>ALLOW FILTERING</code>, сделать <code>JOIN</code> в коде по пяти таблицам или часто обновлять случайные поля — вам не нужна ни Cassandra, ни ScyllaDB. Вернитесь к PostgreSQL или Distributed SQL.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте знание кворумов, Seastar, JVM GC и ловушек эксплуатации Wide-Column баз.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: расчёт бакетов и кворума</div>
        <p>Спроектируйте в заметках таблицу хранения истории уведомлений для 10 млн пользователей (до 500 уведомлений в день на активного пользователя, хранение 180 дней): (1) выберите составной Partition Key с бакетированием по времени так, чтобы одна партиция не превышала 20–50 МБ; (2) выберите Clustering Key и порядок сортировки; (3) обоснуйте выбор <code>RF</code>, <code>W</code>, <code>R</code> и интервала запуска <code>repair</code>.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Discord Engineering — «How Discord Stores Trillions of Messages» (2023)</strong> — детальный постмортем переезда со 177 нод Cassandra на 72 ноды ScyllaDB и разбор проблем JVM GC и горячих партиций.</li>
        <li><strong>ScyllaDB — Seastar &amp; Shard-per-Core Architecture Whitepaper</strong> — устройство thread-per-core реакторов, LSA-памяти, Direct I/O и планировщика дисков.</li>
        <li><strong>Apache Cassandra 5.0 Architecture &amp; CEP-15 (Accord)</strong> — официальная документация по Unified Compaction, SAI, Trie-структурам и безлидерным ACID-транзакциям Accord.</li>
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

    /* 1. Interactive Node Internals SVG */
    const nodeDetails = {
      cass_threads: {
        title: 'Cassandra: пулы потоков и сборка мусора JVM',
        badge: 'Java · ~1–2 ТБ на узел',
        desc: 'Разные стадии запроса (сеть, мутация, чтение, compaction) бегут в отдельных пулах потоков с общей памятью. Высокий поток аллокаций нагружает GC, из-за чего рекомендуемый объём данных на узел исторически ограничен 1–2 ТБ.',
        leftLabel: 'Что улучшилось в 5.0',
        leftVal: 'Поддержка JDK 17/21 с ZGC/Shenandoah и Trie Memtables заметно снизили паузы GC по сравнению со старым CMS/G1.',
        rightLabel: 'Цена архитектуры',
        rightVal: 'Переключения контекста между потоками и накладные расходы JVM всё равно требуют в 2–4 раза больше серверов на ту же нагрузку.'
      },
      cass_cache: {
        title: 'Linux OS Page Cache в Cassandra',
        badge: 'Buffered I/O',
        desc: 'Cassandra полагается на файловый кэш ядра ОС для кэширования SSTable. При агрессивном фоновом compaction или repair кэш ОС вымывается, а клиентские чтения начинают промахиваться на диск.',
        leftLabel: 'Плюс подхода',
        leftVal: 'Проще работать на стандартных облачных виртуалках и смешанных хостах без тонкой привязки к железу.',
        rightLabel: 'Минус подхода',
        rightVal: 'Ядро Linux не отличает срочный клиентский SELECT от фонового слияния файлов — отсюда скачки p99.'
      },
      cass_disk: {
        title: 'Новинки Cassandra 5.0: UCS, SAI и Accord',
        badge: 'Apache 2.0 · 100% OSS',
        desc: 'Unified Compaction Strategy адаптирует слияния под профиль нагрузки, SAI даёт быстрые вторичные индексы и векторный поиск, а CEP-15 Accord внедряет распределённые транзакции без медленных раундов Paxos LWT.',
        leftLabel: 'Главное преимущество',
        leftVal: 'Полностью открытая лицензия Apache 2.0 под управлением Apache Software Foundation без риска смены условий.',
        rightLabel: 'Где выбирать',
        rightVal: 'Крупные организации с сильной JVM-инфраструктурой и запретом на source-available лицензии.'
      },
      scylla_cores: {
        title: 'ScyllaDB Seastar: 1 ядро CPU = 1 независимый шард',
        badge: 'C++20 · Zero Locks · Zero GC',
        desc: 'Каждое физическое ядро сервера крутит собственный цикл событий со своей памятью и своим набором токенов. Нет блокировок между потоками, нет пауз сборки мусора, нет переключений контекста.',
        leftLabel: 'Shard-Aware драйвер',
        leftVal: 'Клиент вычисляет токен и открывает соединение напрямую к нужному ядру сервера, минуя лишний hop внутри узла.',
        rightLabel: 'Плотность хранения',
        rightVal: 'Один узел на быстрых NVMe спокойно обслуживает 5–15 ТБ данных, сокращая флот в 2.5–4 раза (как в кейсе Discord).'
      },
      scylla_cache: {
        title: 'Userspace LSA Cache и встроенный I/O Scheduler',
        badge: 'O_DIRECT · приоритеты OLTP',
        desc: 'ScyllaDB обходит OS Page Cache через O_DIRECT и сама управляет кэшем (Log-Structured Allocator). Собственный планировщик диска квотирует IOPS: клиентский трафик всегда в приоритете над compaction и repair.',
        leftLabel: 'Эффект на хвост p99',
        leftVal: 'Даже во время массового перестроения SSTable задержка чтений остаётся стабильной в коридоре 3–15 мс.',
        rightLabel: 'Требование к среде',
        rightVal: 'Нужно выделенное железо (bare-metal или AWS i4i с локальным NVMe) и предварительная калибровка iotune.'
      },
      scylla_disk: {
        title: 'Raw NVMe Queues и динамические Raft Tablets',
        badge: 'Source-Available / Enterprise',
        desc: 'Вместо статичных vnodes современные версии ScyllaDB используют Tablets под управлением Raft-топологии: при добавлении нод планшеты мигрируют быстро и предсказуемо без деградации кластера.',
        leftLabel: 'Операционный выигрыш',
        leftVal: 'Ускоренное масштабирование, меньше нод в мониторинге, совместимость с CQL и DynamoDB API (Alternator).',
        rightLabel: 'Лицензионный нюанс',
        rightVal: 'Учитывайте переход ScyllaDB к Source-Available / Enterprise модели при планировании бюджета и юридическом согласовании.'
      }
    };

    const inspectorEl = rootEl.querySelector('#scyllaInspector');
    const svgNodes = rootEl.querySelectorAll('#scyllaArchWidget .svg-node');

    function selectNode(nodeKey) {
      const data = nodeDetails[nodeKey] || nodeDetails.cass_threads;
      svgNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === nodeKey));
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
    selectNode('cass_threads');

    /* 2. Quorum & Fleet Sizing Simulator */
    const presets = {
      quorum: { rf: 3, cl: 2, data: 40, ops: 200 },
      eventual: { rf: 3, cl: 1, data: 30, ops: 300 },
      rf5: { rf: 5, cl: 2, data: 25, ops: 120 },
      discord: { rf: 3, cl: 2, data: 180, ops: 1000 }
    };

    const rfInput = rootEl.querySelector('#qRfInput');
    const clInput = rootEl.querySelector('#qClInput');
    const dataInput = rootEl.querySelector('#qDataInput');
    const opsInput = rootEl.querySelector('#qOpsInput');

    const rfVal = rootEl.querySelector('#qRfVal');
    const clVal = rootEl.querySelector('#qClVal');
    const dataVal = rootEl.querySelector('#qDataVal');
    const opsVal = rootEl.querySelector('#qOpsVal');

    const strongValEl = rootEl.querySelector('#qStrongVal');
    const strongHintEl = rootEl.querySelector('#qStrongHint');
    const faultValEl = rootEl.querySelector('#qFaultVal');
    const faultHintEl = rootEl.querySelector('#qFaultHint');
    const nodesValEl = rootEl.querySelector('#qNodesVal');
    const nodesHintEl = rootEl.querySelector('#qNodesHint');
    const barsEl = rootEl.querySelector('#qBars');
    const verdictEl = rootEl.querySelector('#qVerdict');
    const presetBtns = rootEl.querySelectorAll('#qPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateSim() {
      const n = Number(rfInput.value); // 3 or 5
      const clMode = Number(clInput.value); // 1=ONE/ONE, 2=QUORUM/QUORUM, 3=QUORUM/ONE, 4=ALL/ONE
      const dataTb = Number(dataInput.value);
      const opsK = Number(opsInput.value);

      const q = Math.floor(n / 2) + 1;
      let w = q;
      let r = q;
      let clText = 'W=QUORUM · R=QUORUM';
      if (clMode === 1) {
        w = 1;
        r = 1;
        clText = 'W=ONE · R=ONE';
      } else if (clMode === 3) {
        w = q;
        r = 1;
        clText = 'W=QUORUM · R=ONE';
      } else if (clMode === 4) {
        w = n;
        r = 1;
        clText = 'W=ALL · R=ONE';
      }

      rfVal.textContent = `RF = ${n}`;
      clVal.textContent = clText;
      dataVal.textContent = `${dataTb} ТБ`;
      opsVal.textContent = `${opsK}k ops/s`;

      const isStrong = r + w > n;
      strongValEl.textContent = `${r} + ${w} ${isStrong ? '>' : '≤'} ${n} (${isStrong ? 'Да' : 'Нет'})`;
      strongHintEl.textContent = isStrong
        ? 'Множества R и W пересекаются (свежее чтение)'
        : 'Eventual consistency: возможно чтение старой версии';

      const maxDownWrite = n - w;
      const maxDownRead = n - r;
      const minDown = Math.min(maxDownWrite, maxDownRead);
      faultValEl.textContent =
        maxDownWrite === 0
          ? '0 узлов на запись!'
          : `${minDown} ${pluralRu(minDown, ['узел', 'узла', 'узлов'])} (W:${maxDownWrite}, R:${maxDownRead})`;
      faultHintEl.textContent =
        maxDownWrite === 0
          ? 'W=ALL остановит запись при падении 1 ноды'
          : 'Допустимое число одновременно упавших реплик';

      // Node sizing (total disk = dataTb * n * 1.4 compaction headroom)
      const totalDiskTb = dataTb * n * 1.4;
      const cassByDisk = Math.ceil(totalDiskTb / 2.2); // ~2.2 TB usable per Cassandra node
      const cassByOps = Math.ceil((opsK * (w + r)) / (2 * 18)); // ~18k eff ops/node safe
      const cassNodes = Math.max(n, cassByDisk, cassByOps);

      const scyllaByDisk = Math.ceil(totalDiskTb / 7.5); // ~7.5 TB usable per Scylla NVMe node
      const scyllaByOps = Math.ceil((opsK * (w + r)) / (2 * 65)); // ~65k eff ops/node safe
      const scyllaNodes = Math.max(n, scyllaByDisk, scyllaByOps);

      const fleetRatio = (cassNodes / Math.max(1, scyllaNodes)).toFixed(1);

      nodesValEl.textContent = `${cassNodes} vs ${scyllaNodes} ${pluralRu(scyllaNodes, ['нода', 'ноды', 'нод'])}`;
      nodesHintEl.textContent = `Флот ScyllaDB в ${fleetRatio}× компактнее (RF=${n})`;

      const cassP99 = Math.round(18 + (opsK / cassNodes) * 0.45 + (w === n ? 22 : w * 4));
      const scyllaP99 = Math.round(4 + (opsK / scyllaNodes) * 0.08 + (w === n ? 10 : w * 1.5));

      const cassScore = clamp(Math.round(84 - Math.max(0, cassNodes - 15) * 0.7 - (cassP99 > 35 ? 12 : 0)), 24, 92);
      const scyllaScore = clamp(Math.round(78 + (cassNodes >= 18 ? 14 : 0) + (opsK >= 200 ? 6 : -4)), 35, 97);
      const ddbScore = clamp(Math.round(88 - opsK * 0.065 - dataTb * 0.25), 18, 95);

      const rows = [
        { name: 'ScyllaDB (Seastar NVMe)', score: scyllaScore, note: `${scyllaNodes} ${pluralRu(scyllaNodes, ['нода', 'ноды', 'нод'])} · p99 ~${scyllaP99} мс` },
        { name: 'Apache Cassandra 5.0', score: cassScore, note: `${cassNodes} ${pluralRu(cassNodes, ['нода', 'ноды', 'нод'])} · p99 ~${cassP99} мс` },
        { name: 'Amazon DynamoDB (Managed)', score: ddbScore, note: opsK > 250 ? 'дорогой чек AWS' : 'без SRE-флота' }
      ];

      barsEl.innerHTML = rows
        .map((row) => {
          const cls = row.score >= 72 ? 'bar-fill-ok' : row.score >= 48 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${row.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${row.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${row.score}/100 · ${row.note}</span>
            </div>
          `;
        })
        .join('');

      let msg = '';
      if (maxDownWrite === 0) {
        msg = `<strong>Опасная настройка W=ALL!</strong> Хотя условие <code>R + W &gt; N</code> формально выполнено, отказ любого одного сервера из ${n} реплик мгновенно заблокирует запись. В продакшене почти всегда используют <code>LOCAL_QUORUM</code> на запись и чтение.`;
      } else if (!isStrong) {
        msg = `<strong>Режим Eventual Consistency (${r} + ${w} &le; ${n}):</strong> кластер переживает отказ до ${maxDownWrite} ${pluralRu(maxDownWrite, ['узла', 'узлов', 'узлов'])}, но чтение может вернуть устаревшее значение. Подходит для счётчиков, телеметрии и лент, но не для финансовых статусов.`;
      } else if (cassNodes >= 24) {
        msg = `<strong>На этом масштабе (${dataTb} ТБ, ${opsK}k ops/s) выигрывает ScyllaDB:</strong> ${scyllaNodes} ${pluralRu(scyllaNodes, ['узел', 'узла', 'узлов'])} против ${cassNodes} у Cassandra (экономия флота в ${fleetRatio}×) и заметно ровнее p99 (~${scyllaP99} мс против ~${cassP99} мс). Если критична чистая лицензия Apache 2.0 — выбирайте Cassandra 5.0 с ZGC и UCS.`;
      } else {
        msg = `<strong>Умеренный масштаб (${dataTb} ТБ, ${opsK}k ops/s):</strong> при <code>LOCAL_QUORUM</code> (RF=${n}) вы получаете строгие чтения и переживаете отказ ${minDown} ${pluralRu(minDown, ['узла', 'узлов', 'узлов'])}. Оба движка справятся; сравните стоимость лицензии ScyllaDB Enterprise, цену облачного DynamoDB и стоимость администрирования Cassandra 5.0.`;
      }
      verdictEl.innerHTML = msg;
    }

    [rfInput, clInput, dataInput, opsInput].forEach((inp) => {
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
        rfInput.value = p.rf;
        clInput.value = p.cl;
        dataInput.value = p.data;
        opsInput.value = p.ops;
        updateSim();
      });
    });
    updateSim();

    /* 3. Tabs */
    const tabBtns = rootEl.querySelectorAll('#wcTabsWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#wcTabsWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#wcTraps .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 5. Quiz (6 questions, evenly distributed answers: 2, 0, 1, 3, 2, 0) */
    const quizData = [
      {
        q: '1. Почему в кейсе Discord переход со 177 нод Apache Cassandra на 72 ноды ScyllaDB радикально снизил p99 чтений (с 40–125 мс до ~15 мс)?',
        options: [
          'ScyllaDB отказалась от LSM-деревьев и хранит все триллионы сообщений только в RAM.',
          'ScyllaDB отключила репликацию (RF=1) и перестала записывать данные на диск.',
          'Архитектура C++ Seastar (shard-per-core без блокировок, отсутствие пауз JVM GC и собственный I/O scheduler поверх Direct I/O) убрала непредсказуемые паузы и позволила держать кратно больше данных на одном NVMe-узле.',
          'Discord перевёл все таблицы на протокол PostgreSQL.'
        ],
        answer: 2,
        explanation: 'Отсутствие JVM GC, обход OS Page Cache и приоритезация клиентских запросов над фоновым compaction в планировщике I/O Seastar дали ровный p99 и высокую плотность на узел.'
      },
      {
        q: '2. В кластере Cassandra/ScyllaDB с RF=3 команда настроила запись W=ONE и чтение R=LOCAL_QUORUM (2). Гарантирует ли это чтение последней записанной версии?',
        options: [
          'Нет: R + W = 3, что не больше N (3), поэтому две опрошенные при чтении реплики могут не включать ту единственную реплику, на которую успела прийти запись.',
          'Да, потому что LOCAL_QUORUM всегда опрашивает мастера таблицы.',
          'Да, если в кластере включён Hinted Handoff.',
          'Нет, потому что в Cassandra нельзя комбинировать ONE и LOCAL_QUORUM.'
        ],
        answer: 0,
        explanation: 'Для строгого пересечения множеств записи и чтения требуется строгое неравенство R + W > N. При RF=3 стандарт — W=2 и R=2 (2 + 2 > 3).'
      },
      {
        q: '3. Разработчики сделали в ScyllaDB таблицу-очередь фоновых задач: воркеры вставляют задачу, читают её и сразу делают DELETE. Через неделю чтение 50 свежих задач стало падать по таймауту. В чём причина?',
        options: [
          'Закончилось место в таблице маршрутизации Murmur3.',
          'Накопились сотни тысяч tombstones (маркеров удаления), которые ещё не вычищены compaction, и каждый SELECT вынужден просматривать их все в памяти.',
          'В ScyllaDB нельзя выполнять команду DELETE чаще 10 раз в секунду.',
          'Отключился shard-aware драйвер на стороне воркеров.'
        ],
        answer: 1,
        explanation: 'Очередь с частыми удалениями — классический антипаттерн для LSM/Wide-Column (Tombstone Storm). Для очередей используют Kafka, RabbitMQ, NATS или PostgreSQL SKIP LOCKED.'
      },
      {
        q: '4. Как в Cassandra и ScyllaDB предотвратить «воскрешение» удалённых записей (Zombie Data) после возвращения в строй реплики, которая долго была недоступна?',
        options: [
          'Уменьшить gc_grace_seconds до 10 секунд.',
          'Полностью отключить Anti-Entropy Repair, чтобы ноды не обменивались старыми ключами.',
          'Перевести все чтения на уровень ALL.',
          'Запускать Anti-Entropy Repair регулярно с интервалом меньше gc_grace_seconds, а ноду, пролежавшую дольше gc_grace_seconds, не возвращать напрямую, а переналивать с нуля.'
        ],
        answer: 3,
        explanation: 'Если мёртвая нода пропустила время жизни tombstones (gc_grace_seconds), она принесёт обратно в кластер удалённые строки. Такую ноду заменяют чистой репликой.'
      },
      {
        q: '5. Что принесла Apache Cassandra 5.0 (2024–2026), усилив свои позиции в дуэли со ScyllaDB?',
        options: [
          'Полный перепис движка с Java на Rust.',
          'Переход на проприетарную коммерческую лицензию.',
          'Storage-Attached Indexes (SAI), Unified Compaction Strategy (UCS), Trie Memtables/Indexes и протокол безлидерных ACID-транзакций Accord (CEP-15) при сохранении открытой лицензии Apache 2.0.',
          'Замену языка CQL на графовый язык Cypher.'
        ],
        answer: 2,
        explanation: 'Cassandra 5.0 существенно подтянула эффективность LSM, добавила современные индексы SAI и новый консенсус Accord, оставаясь на 100% открытой под Apache 2.0.'
      },
      {
        q: '6. Таблица сообщений чата имеет ключ PRIMARY KEY (channel_id, message_id). В популярном канале за полгода скопилось 40 млн сообщений (8 ГБ в одной партиции), и узел начал тормозить. Как исправить модель?',
        options: [
          'Добавить временной бакет в Partition Key — например, PRIMARY KEY ((channel_id, bucket_month), message_id), ограничив размер одной партиции десятками мегабайт.',
          'Увеличить фактор репликации RF с 3 до 5.',
          'Добавить к запросу ключевое слово ALLOW FILTERING.',
          'Убрать Clustering Key message_id из первичного ключа.'
        ],
        answer: 0,
        explanation: 'Составной Partition Key с бакетированием по дням или месяцам ограничивает рост каждой партиции, равномерно распределяя горячий канал по кластеру.'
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
