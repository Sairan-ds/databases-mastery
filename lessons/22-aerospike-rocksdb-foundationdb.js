window.DB_LESSONS['22-aerospike-rocksdb-foundationdb'] = {
  lead: 'Помимо массовых кэшей и Wide-Column, в инфраструктуре крупнейших систем работают три узкоспециализированных шедевра: Aerospike с субмиллисекундным чтением напрямую с сырых NVMe, встраиваемый RocksDB внутри десятков современных БД и FoundationDB — транзакционное ядро, на котором Apple и Snowflake строят свои облака. Разбираем устройство каждого и границы их применения.',
  html: `
    <section class="lesson-section">
      <h2 id="three-specialists">Три инженерных специалиста: зачем они нужны поверх Redis и Postgres</h2>
      <p>Большинство продуктовых задач закрывают PostgreSQL, Valkey и ClickHouse. Но стоит выйти в AdTech с бюджетом ответа 2 мс на 500 ТБ профилей пользователей, в потоковую обработку внутри сервиса с миллионами локальных обращений к состоянию или в построение собственной распределённой БД уровня Snowflake — универсальные решения упираются в физику стоимости RAM, сети или консенсуса.</p>
      <p>В этих трёх крайних углах пространства компромиссов живут три специализированных Key-Value движка: <strong>Aerospike</strong>, <strong>RocksDB</strong> и <strong>FoundationDB</strong>. Каждый из них блестяще решает одну конкретную задачу и осознанно отказывается от лишнего.</p>
      <p>Кликните по узлам на схеме ниже, чтобы увидеть, как радикально отличаются их пути чтения, записи и хранения.</p>

      <div class="widget-card" id="specKvWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Три архитектуры специализированных KV: Aerospike, RocksDB, FoundationDB</div>
            <div class="widget-subtitle">Кликните по любому блоку, чтобы разобрать физику I/O, память и модель отказов</div>
          </div>
          <span class="badge badge-cobalt">Specialized KV Map</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Сравнение архитектур Aerospike Hybrid Memory, встраиваемого RocksDB и модульного FoundationDB">
              <defs>
                <marker id="specKvArrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="236" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">AEROSPIKE (HMA)</text>

              <rect x="266" y="14" width="246" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="280" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ROCKSDB (EMBEDDED)</text>

              <rect x="528" y="14" width="238" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="542" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">FOUNDATIONDB (UNBUNDLED)</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="132" y1="118" x2="132" y2="152" marker-end="url(#specKvArrow)" />
                <line class="svg-arrow" x1="389" y1="118" x2="389" y2="152" marker-end="url(#specKvArrow)" />
                <line class="svg-arrow" x1="647" y1="118" x2="647" y2="152" marker-end="url(#specKvArrow)" />
              </g>

              <g class="svg-node active" data-node="aero_idx" tabindex="0">
                <rect x="30" y="54" width="204" height="62" rx="10" />
                <text class="node-label" x="132" y="81" text-anchor="middle">Primary Index в RAM (64 Б)</text>
                <text class="node-sub" x="132" y="100" text-anchor="middle">RIPEMD-160 · sprig trees</text>
              </g>

              <g class="svg-node" data-node="aero_nvme" tabindex="0">
                <rect x="30" y="154" width="204" height="64" rx="10" />
                <text class="node-label" x="132" y="182" text-anchor="middle">Raw NVMe (без ФС Linux)</text>
                <text class="node-sub" x="132" y="201" text-anchor="middle">ровно 1 I/O · p99 &lt; 1 мс</text>
              </g>

              <g class="svg-node" data-node="rocks_mem" tabindex="0">
                <rect x="282" y="54" width="214" height="62" rx="10" />
                <text class="node-label" x="389" y="81" text-anchor="middle">In-Process C++ Library</text>
                <text class="node-sub" x="389" y="100" text-anchor="middle">0 мс сети · MemTable + BlockCache</text>
              </g>

              <g class="svg-node" data-node="rocks_lsm" tabindex="0">
                <rect x="282" y="154" width="214" height="64" rx="10" />
                <text class="node-label" x="389" y="182" text-anchor="middle">Column Families + SSTables</text>
                <text class="node-sub" x="389" y="201" text-anchor="middle">Bloom/Ribbon · Leveled LSM</text>
              </g>

              <g class="svg-node" data-node="fdb_tx" tabindex="0">
                <rect x="544" y="54" width="206" height="62" rx="10" />
                <text class="node-label" x="647" y="81" text-anchor="middle">Layers + Stateless Proxies</text>
                <text class="node-sub" x="647" y="100" text-anchor="middle">OCC Resolver · Strict ACID</text>
              </g>

              <g class="svg-node" data-node="fdb_log" tabindex="0">
                <rect x="544" y="154" width="206" height="64" rx="10" />
                <text class="node-label" x="647" y="182" text-anchor="middle">TxLog + Storage Servers</text>
                <text class="node-sub" x="647" y="201" text-anchor="middle">Simulation Tested · &le; 5 с txn</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="specKvInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="aerospike-hma">Aerospike: Hybrid Memory Architecture и 1 I/O с сырого NVMe</h2>
      <p>В AdTech (биржи ставок RTB), телекоме и антифроде платёжных систем типичная задача выглядит так: хранить 5 миллиардов профилей пользователей по 2 КБ (10 ТБ сырых данных, 20 ТБ с RF=2) и отвечать за <strong>&lt; 1–2 мс по p99</strong> при 500 000 RPS. Положить 20 ТБ в Redis/Valkey обойдётся в сотни тысяч долларов в год только на оперативной памяти. Обычная дисковая БД вроде Cassandra или Postgres на промахах кэша делает 3–5 обращений к диску и не укладывается в субмиллисекундный SLA.</p>
      <p><strong>Aerospike</strong> закрыл этот разрыв с помощью <strong>Hybrid Memory Architecture (HMA)</strong>:</p>
      <ul>
        <li><strong>Индекс в RAM занимает ровно 64 байта на запись:</strong> в оперативной памяти хранится только хэш ключа (RIPEMD-160), точный адрес (смещение в байтах на конкретном NVMe-диске), TTL и метаданные версии. Для 5 миллиардов ключей индекс занимает ~320 ГБ RAM на одну копию (640 ГБ при RF=2) вместо 25+ ТБ в чистом in-memory кэше, давая экономию RAM в 30–40 раз.</li>
        <li><strong>Прямой доступ к сырому NVMe (без ext4/XFS):</strong> Aerospike работает с блочным устройством напрямую, минуя файловую систему Linux и page cache. Зная точное смещение из RAM-индекса, сервер читает запись ровно за <strong>одно физическое обращение к NVMe</strong> (~80–150 мкс).</li>
        <li><strong>Запись большими блоками и дефрагментация:</strong> мелкие записи копятся в буфере (Write Block, обычно 128 КБ–1 МБ) и пишутся на флеш последовательно, продлевая ресурс SSD и избегая хаотичной перезаписи.</li>
        <li><strong>All-Flash и Strong Consistency:</strong> если ключей десятки миллиардов и даже 64 байта на ключ не влезают в RAM, индекс тоже выносят на выделенный NVMe (All-Flash, +1 I/O). В Enterprise-версии доступен режим Strong Consistency (проверен Jepsen).</li>
      </ul>
    </section>

    <section class="lesson-section">
      <h2 id="rocksdb-embedded">RocksDB: невидимый двигатель половины современных БД</h2>
      <p><strong>RocksDB</strong> (форк LevelDB от Meta на C++) работает не как сетевой сервер базы данных, а как встраиваемая библиотека (embedded LSM Key-Value engine), которую линкуют прямо в процесс приложения или СУБД. Сетевой hop равен нулю: чтение из Block Cache занимает микросекунды, а пропускная способность на одном NVMe достигает миллионов операций в секунду.</p>
      <p>Вы сталкиваетесь с RocksDB каждый день, даже если никогда не подключали его вручную. Он работает под капотом <strong>TiKV (TiDB)</strong>, <strong>YugabyteDB (DocDB)</strong>, <strong>MyRocks (MySQL в Meta)</strong>, <strong>Apache Kafka Streams</strong>, <strong>Apache Flink (State Backend)</strong>, <strong>ArangoDB</strong>, а его чистая Go-реинкарнация <strong>Pebble</strong> питает <strong>CockroachDB</strong>.</p>
      <p>Инженерная сила RocksDB кроется в сотнях тонких рычагов управления LSM под конкретную нагрузку:</p>
      <ul>
        <li><strong>Column Families:</strong> логическое разделение одной базы на независимые пространства ключей с собственными MemTable, параметрами compaction и TTL, но с общим WAL для атомарных записей сразу в несколько семейств.</li>
        <li><strong>Prefix Bloom / Ribbon Filters:</strong> фильтры Риббона экономят ~25–30% RAM по сравнению с классическими Bloom-фильтрами при том же проценте ложных срабатываний, ускоряя точечные чтения и префиксные сканы (<code>Prefix Seek</code>).</li>
        <li><strong>Когда встраивать RocksDB в свой сервис:</strong> потоковые агрегаторы (Flink/Kafka Streams), локальные индексы ML-фич, маршрутизаторы с таблицами на десятки гигабайт, которые не влезают в RAM, но должны читаться без сетевой задержки. Главное ограничение простое: RocksDB локален для одного узла, поэтому репликацию, шардирование и консенсус вы строите снаружи (обычно поверх Raft или лога Kafka).</li>
      </ul>
    </section>

    <section class="lesson-section">
      <h2 id="foundationdb-unbundled">FoundationDB: «фундамент» облаков и детерминированная симуляция</h2>
      <p>Если RocksDB служит строительным блоком для одного узла, то <strong>FoundationDB</strong> (создан в 2009, куплен Apple в 2015, открыт под Apache 2.0 в 2018) стал распределённым транзакционным фундаментом для целого кластера. На нём построены метаданные и слои хранения <strong>Apple CloudKit</strong>, <strong>Snowflake</strong> (слой метаданных), <strong>Wavefront</strong>, <strong>Tigris</strong> и часть инфраструктуры <strong>ClickHouse Cloud</strong>.</p>
      <p>FoundationDB намеренно предоставляет минималистичный API: упорядоченные байтовые ключи и значения плюс <strong>строгие распределённые ACID-транзакции (Strict Serializable)</strong>. Все богатые модели данных (таблицы SQL, документы, графы, очереди, индексы) строятся выше в stateless <strong>слоях (Layers)</strong>, таких как открытый <em>FoundationDB Record Layer</em>, обслуживающий миллиарды пользователей iCloud.</p>
      <p>Две идеи сделали FoundationDB легендой распределённых систем:</p>
      <ul>
        <li><strong>Unbundled Architecture (разделение ролей):</strong> транзакционный конвейер распилен на независимые процессы: <em>GRV Proxies</em> (выдача версии чтения), <em>Commit Proxies</em>, <em>Resolvers</em> (проверка конфликтов оптимистичного OCC в памяти за микросекунды), <em>Transaction Logs</em> (быстрая запись журнала на диск) и <em>Storage Servers</em> (отдающие чтения). Узлы записи и чтения масштабируются независимо.</li>
        <li><strong>Deterministic Simulation Testing:</strong> FoundationDB написан на собственном диалекте C++ с акторами (Flow), где сеть, таймеры, диски и генератор случайных чисел полностью абстрагированы. Перед каждым релизом кластер прогоняет миллионы симулированных часов хаоса (обрывы пакетов, порча дисков, зависания процессов, перекосы часов) в одном детерминированном потоке. Любой найденный баг консистентности воспроизводится со 100% точностью по одному 64-битному seed.</li>
      </ul>
      <p><strong>Жёсткие ограничения FoundationDB:</strong> максимальная длительность одной транзакции составляет <strong>5 секунд</strong> (дальше принудительный откат <code>transaction_too_old</code>), максимальный размер транзакции ограничен <strong>10 МБ</strong>, размер значения — до 100 КБ. Это осознанный дизайн ради стабильной производительности OCC-резолверов и быстрой очистки версий.</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Критерий</th>
              <th>Aerospike (HMA)</th>
              <th>RocksDB (Embedded)</th>
              <th>FoundationDB</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Роль в архитектуре</strong></td>
              <td>Сетевая субмиллисекундная БД (AdTech, антифрод)</td>
              <td>Встраиваемый локальный движок (C++ library)</td>
              <td>Распределённый ACID KV-фундамент под Layers</td>
            </tr>
            <tr>
              <td><strong>Физика чтения</strong></td>
              <td class="mono">RAM Index (64 Б) → 1 I/O с raw NVMe</td>
              <td class="mono">In-process Block Cache / Bloom → NVMe</td>
              <td class="mono">Сетевой RPC → Storage Server (Redwood/SQLite)</td>
            </tr>
            <tr>
              <td><strong>ACID-транзакции</strong></td>
              <td class="mono">На уровне 1 записи (+ Strong Consistency)</td>
              <td class="mono">Локальные на 1 узле (Optimistic/Pessimistic)</td>
              <td class="mono">Глобальные Strict Serializable (до 5 с / 10 МБ)</td>
            </tr>
            <tr>
              <td><strong>Репликация / масштаб</strong></td>
              <td class="mono">Петабайты, миллионы RPS, XDR кросс-ДЦ</td>
              <td class="mono">Нет (1 узел; репликация снаружи)</td>
              <td class="mono">Сотни узлов, авто-шардинг и failover</td>
            </tr>
            <tr>
              <td><strong>Лицензия</strong></td>
              <td class="mono">AGPL (Community) / Enterprise</td>
              <td class="mono">Apache 2.0 / GPLv2</td>
              <td class="mono">Apache 2.0 (100% OSS)</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="ram-sizing-lab">Калькулятор RAM и выбора: Aerospike HMA vs Valkey vs RocksDB vs FoundationDB</h2>
      <p>Посчитайте, во сколько раз Aerospike Hybrid Memory Architecture экономит оперативную память по сравнению с Valkey/Redis на миллиардах ключей, и проверьте, какой из специализированных KV-движков подходит под ваши ограничения по сети, ACID и объёму.</p>

      <div class="widget-card" id="specKvSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор памяти HMA и выбора специализированного KV</div>
            <div class="widget-subtitle">Сравнение RAM (Aerospike 64 Б/ключ vs Valkey) и оценка применимости RocksDB и FoundationDB</div>
          </div>
          <span class="badge badge-accent">HMA &amp; Engine Fit Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="specPresets">
            <button type="button" class="preset-btn active" data-preset="adtech">AdTech / Антифрод (2 млрд ключей)</button>
            <button type="button" class="preset-btn" data-preset="stream">State Backend внутри Flink/сервиса</button>
            <button type="button" class="preset-btn" data-preset="metadata">Метаданные облака (Strict ACID)</button>
            <button type="button" class="preset-btn" data-preset="hotcache">Небольшой горячий кэш (50M ключей)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Количество ключей (миллионов)</span>
                <span class="calc-field-val" id="sKeysVal">2 000 млн (2 млрд)</span>
              </span>
              <input type="range" id="sKeysInput" min="20" max="5000" step="20" value="2000" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Средний размер значения (байт)</span>
                <span class="calc-field-val" id="sValSizeVal">1 536 Б</span>
              </span>
              <input type="range" id="sValSizeInput" min="128" max="8192" step="128" value="1536" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Режим доступа (0=Сетевой KV, 1=Локальный in-process, 2=Multi-key ACID)</span>
                <span class="calc-field-val" id="sModeVal">Сетевой субмиллисек. KV</span>
              </span>
              <input type="range" id="sModeInput" min="0" max="2" step="1" value="0" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Фактор репликации (для сетевых БД)</span>
                <span class="calc-field-val" id="sRfVal">RF = 2</span>
              </span>
              <input type="range" id="sRfInput" min="2" max="3" step="1" value="2" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">RAM для Aerospike (64 Б/ключ)</div>
              <div class="metric-value" id="sAeroRam">256 ГБ</div>
              <div class="metric-hint" id="sAeroHint">Только Primary Index в RAM</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">RAM для Valkey / Redis (всё в RAM)</div>
              <div class="metric-value" id="sValkeyRam">7.8 ТБ</div>
              <div class="metric-hint" id="sValkeyHint">Данные + dict + CoW оверхед</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Экономия RAM (Aerospike vs Valkey)</div>
              <div class="metric-value" id="sSavingRatio">30.5×</div>
              <div class="metric-hint" id="sSavingHint">NVMe объём: ~6.1 ТБ сырых</div>
            </div>
          </div>

          <div class="bar-rows" id="sBars"></div>
          <div class="calc-verdict" id="sVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="niche-traps">Ловушки нишевых движков: за что приходится платить</h2>
      <p>Ни один из этих трёх движков не стоит брать «про запас». У каждого есть жёсткие эксплуатационные углы, о которые больно бьются команды без профильного опыта.</p>

      <div class="accordion-list" id="specTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Aerospike: расчёт 64 байт индекса и дефрагментация NVMe</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>При 10 миллиардах мелких ключей по 50 байт индекс Aerospike (64 Б × 10 млрд = 640 ГБ на 1 копию) окажется больше самих пользовательских данных. Кроме того, raw NVMe нельзя заполнять под завязку: обычно нужно держать 40–50% свободного пространства на флеше, чтобы фоновая дефрагментация блоков (<code>defrag-lwm-pct</code>) не вызывала write-блокировки.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. RocksDB: Write Stall и взрыв памяти Block Cache</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Дефолтные настройки RocksDB рассчитаны на скромные машины. Под плотной записью без настройки числа фоновых потоков compaction (<code>max_background_jobs</code>), размера буферов и лимитов L0 база уходит в <strong>Write Stall</strong> (принудительное торможение записей до полной остановки). А в сервисах с десятками экземпляров RocksDB без общего <code>WriteBufferManager</code> и shared Block Cache процесс быстро съедает всю RAM контейнера.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. FoundationDB: лимит 5 секунд, 10 МБ и «пустой» API</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>В FoundationDB нет SQL, вторичных индексов, агрегаций и схемы из коробки — всё это нужно проектировать как Layer поверх отсортированных байтовых ключей (либо брать готовый Record Layer на Java). Любая долгая транзакция (&gt; 5 секунд) или крупная пачка записей (&gt; 10 МБ) принудительно откатывается; аналитические сканы и бэкапы приходится разбивать на цепочки коротких транзакций.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Использование встроенного RocksDB вместо сетевой БД там, где нужно общее состояние</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если пять подов вашего веб-сервиса должны видеть общие обновляемые данные, локальный RocksDB в каждом поде не поможет — вам придётся строить поверх него Raft, бэкапы и восстановление дисков. По сути вы начнёте писать собственную TiKV или CockroachDB. В таких задачах проще взять готовую сетевую БД.</p>
          </div>
        </div>
      </div>

      <div class="callout callout-note">
        <div class="callout-title">Когда FoundationDB выигрывает у etcd и TiKV</div>
        <p><strong>etcd</strong> отлично держит метаданные Kubernetes до 4–8 ГБ и пары тысяч записей/с, но плохо масштабируется горизонтально (одна Raft-группа на весь кластер). <strong>FoundationDB</strong> способен хранить десятки терабайт метаданных и выдавать миллионы транзакций в секунду со строгим ACID — именно поэтому Snowflake и Apple выбрали его как «мозг» своих облачных платформ.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте умение подбирать Aerospike, RocksDB и FoundationDB под экстремальные инженерные требования.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: расчёт индекса HMA и выбор embedded vs network</div>
        <p>Представьте антифрод-сервис на 1 миллиард карточных профилей (средний размер 1 КБ, RF=2, бюджет ответа &lt; 2 мс, 200k RPS). Посчитайте в заметках: (1) сколько RAM потребуется для Valkey/Redis против Aerospike HMA (64 Б на ключ); (2) почему здесь не подойдёт одиночный локальный RocksDB на каждом из 40 stateless-подов приложения; (3) какие изменения потребовались бы, если бы антифроду вдруг понадобились строгие кросс-ключевые транзакции (FoundationDB).</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Jingyu Zhou et al. — «FoundationDB: A Distributed Unbundled Transactional Key Value Store» (SIGMOD 2021)</strong> — классическая статья о разделённой архитектуре, OCC-резолверах и детерминированной симуляции отказов.</li>
        <li><strong>Aerospike Hybrid Memory Architecture Whitepaper</strong> — разбор 64-байтового Primary Index в RAM, прямого блочного доступа к NVMe и дефрагментации флеш-памяти.</li>
        <li><strong>Meta Engineering — RocksDB Tuning Guide</strong> — практическое руководство по настройке Column Families, Block Cache, Ribbon Filters и защите от Write Stall.</li>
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

    /* 1. Interactive Specialized KV SVG */
    const nodeDetails = {
      aero_idx: {
        title: 'Aerospike Primary Index в RAM (64 байта на ключ)',
        badge: 'RIPEMD-160 · sprig trees',
        desc: 'Каждая запись занимает ровно 64 байта в RAM независимо от размера значения на диске (будь то 500 Б или 100 КБ). Индекс хранит 20-байтный дайджест ключа, точное смещение на NVMe, TTL и метаданные.',
        leftLabel: 'Огромный плюс',
        leftVal: 'Для 2 млрд записей по 2 КБ нужно ~128 ГБ RAM на копию вместо ~5 ТБ в чистом in-memory хранилище.',
        rightLabel: 'Когда невыгодно',
        rightVal: 'Если значения крошечные (10–30 байт), 64-байтовый индекс в RAM может оказаться больше самих данных; тогда используют All-Flash индекс.'
      },
      aero_nvme: {
        title: 'Прямой доступ к raw NVMe без файловой системы',
        badge: 'ровно 1 I/O · p99 < 1 мс',
        desc: 'Aerospike обходит ext4/XFS и кэш ОС, читая нужный блок напрямую по физическому смещению на SSD. Записи накапливаются в буферы и сбрасываются крупными последовательными блоками.',
        leftLabel: 'Предсказуемость',
        leftVal: 'Субмиллисекундный p99 на десятках и сотнях терабайт — ключевое требование AdTech (RTB), телекома и платёжного антифрода.',
        rightLabel: 'Правило эксплуатации',
        rightVal: 'Держите 40–50% свободного места на сыром NVMe, чтобы фоновый дефрагментатор успевал освобождать блоки без торможения записи.'
      },
      rocks_mem: {
        title: 'RocksDB: встраиваемая C++ библиотека в процессе',
        badge: '0 мс сети · Embedded',
        desc: 'Запускается прямо внутри адресного пространства приложения или СУБД (TiKV, Yugabyte, Kafka Streams, Flink). Горячие чтения из Block Cache и MemTable проходят за микросекунды без TCP-стека.',
        leftLabel: 'Главное преимущество',
        leftVal: 'Нулевые сетевые задержки и миллионы локальных операций в секунду на одном сервере.',
        rightLabel: 'Граница применимости',
        rightVal: 'Это не распределённая база: репликацию, маршрутизацию и восстановление при потере хоста обеспечивает внешний слой (Raft или Kafka).'
      },
      rocks_lsm: {
        title: 'Column Families, Ribbon Filters и Leveled LSM',
        badge: 'Гибкий тюнинг I/O',
        desc: 'Позволяет хранить независимые таблицы в одном инстансе с общим атомарным WAL, настраивать сжатие по уровням (LZ4 наверху, Zstd внизу) и экономить ~25–30% памяти через фильтры Риббона.',
        leftLabel: 'Главный риск',
        leftVal: 'Недоразмеренные потоки compaction вызывают Write Stall — внезапное зависание всех записей до разбора L0-уровня.',
        rightLabel: 'Контроль памяти',
        rightVal: 'При множестве шардов RocksDB в одном процессе обязательно используйте общий Block Cache и WriteBufferManager.'
      },
      fdb_tx: {
        title: 'FoundationDB: Layers и Stateless Proxies + OCC Resolver',
        badge: 'Strict Serializable · Apache 2.0',
        desc: 'Приложения общаются с базой через логические слои (Layers), превращающие таблицы/документы в байтовые ключи. Транзакции проверяются на конфликты в оперативной памяти Resolvers по оптимистичной схеме OCC.',
        leftLabel: 'Почему так масштабируется',
        leftVal: 'Нет распределённых пессимистичных блокировок; чтение и запись разнесены по разным stateless прокси.',
        rightLabel: 'Жёсткие лимиты',
        rightVal: 'Максимум 5 секунд на транзакцию и 10 МБ объёма изменений — нарушившие лимит транзакции принудительно откатываются.'
      },
      fdb_log: {
        title: 'Transaction Logs, Storage Servers и Simulation Testing',
        badge: 'Unbundled · Надёжность Apple/Snowflake',
        desc: 'Журнал транзакций (TxLog) физически отделён от серверов чтения (Storage Servers). Вся система перед релизами проходит миллионы часов детерминированной симуляции сетевых и дисковых сбоев.',
        leftLabel: 'Где незаменим',
        leftVal: 'Слой метаданных для облачных платформ (Snowflake, iCloud), биллинг-ядра и кастомные распределённые БД.',
        rightLabel: 'Скрытая цена',
        rightVal: 'Нет встроенного SQL и админки «из коробки» — требуется инженерная культура разработки собственных слоёв данных.'
      }
    };

    const inspectorEl = rootEl.querySelector('#specKvInspector');
    const svgNodes = rootEl.querySelectorAll('#specKvWidget .svg-node');

    function selectNode(nodeKey) {
      const data = nodeDetails[nodeKey] || nodeDetails.aero_idx;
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
    selectNode('aero_idx');

    /* 2. HMA RAM Sizing & Engine Fit Calculator */
    const presets = {
      adtech: { keys: 2000, size: 1536, mode: 0, rf: 2 },
      stream: { keys: 400, size: 512, mode: 1, rf: 2 },
      metadata: { keys: 600, size: 1024, mode: 2, rf: 3 },
      hotcache: { keys: 60, size: 512, mode: 0, rf: 2 }
    };

    const keysInput = rootEl.querySelector('#sKeysInput');
    const sizeInput = rootEl.querySelector('#sValSizeInput');
    const modeInput = rootEl.querySelector('#sModeInput');
    const rfInput = rootEl.querySelector('#sRfInput');

    const keysVal = rootEl.querySelector('#sKeysVal');
    const sizeVal = rootEl.querySelector('#sValSizeVal');
    const modeVal = rootEl.querySelector('#sModeVal');
    const rfVal = rootEl.querySelector('#sRfVal');

    const aeroRamEl = rootEl.querySelector('#sAeroRam');
    const aeroHintEl = rootEl.querySelector('#sAeroHint');
    const valkeyRamEl = rootEl.querySelector('#sValkeyRam');
    const valkeyHintEl = rootEl.querySelector('#sValkeyHint');
    const savingEl = rootEl.querySelector('#sSavingRatio');
    const savingHintEl = rootEl.querySelector('#sSavingHint');
    const barsEl = rootEl.querySelector('#sBars');
    const verdictEl = rootEl.querySelector('#sVerdict');
    const presetBtns = rootEl.querySelectorAll('#specPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function fmtRam(gb) {
      if (gb >= 1024) return `${(gb / 1024).toFixed(1)} ТБ`;
      return `${Math.round(gb)} ГБ`;
    }

    function updateSim() {
      const keysM = Number(keysInput.value); // millions
      const valBytes = Number(sizeInput.value);
      const mode = Number(modeInput.value);
      const rf = Number(rfInput.value);

      keysVal.textContent = keysM >= 1000 ? `${(keysM / 1000).toFixed(2)} млрд` : `${keysM} млн`;
      sizeVal.textContent = valBytes >= 1024 ? `${(valBytes / 1024).toFixed(1)} КБ` : `${valBytes} Б`;
      rfVal.textContent = `RF = ${rf}`;

      const modeNames = [
        'Сетевой субмиллисек. KV',
        'Локальное состояние (in-process)',
        'Глобальный Multi-key ACID'
      ];
      modeVal.textContent = modeNames[mode] || modeNames[0];

      // Aerospike HMA: 64 bytes per key * RF (in GiB)
      const aeroRamGb = (keysM * 1e6 * 64 * rf) / (1024 ** 3);
      // Raw NVMe data needed (with 1.8x defrag headroom)
      const nvmeDataGb = (keysM * 1e6 * (valBytes + 64) * rf * 1.8) / (1024 ** 3);
      // Valkey / Redis: (valBytes + 96B key+dict overhead) * RF * 1.35 (frag/CoW)
      const valkeyRamGb = (keysM * 1e6 * (valBytes + 96) * rf * 1.35) / (1024 ** 3);

      const ratio = valkeyRamGb / Math.max(0.1, aeroRamGb);

      aeroRamEl.textContent = fmtRam(aeroRamGb);
      aeroHintEl.textContent =
        aeroRamGb > 1500
          ? 'Рассмотрите All-Flash индекс на NVMe'
          : `64 Б × ${keysM}M × RF=${rf}`;

      valkeyRamEl.textContent = fmtRam(valkeyRamGb);
      valkeyHintEl.textContent = 'Все данные + метаданные + CoW';

      savingEl.textContent = `${ratio.toFixed(1)}×`;
      savingHintEl.textContent = `Нужно NVMe (с дефрагм.): ~${fmtRam(nvmeDataGb)}`;

      // Suitability scores
      const aeroScore = clamp(
        Math.round(mode === 0 ? 64 + Math.min(30, ratio * 1.2) + (valkeyRamGb > 256 ? 8 : -16) : mode === 2 ? 28 : 22),
        12,
        97
      );
      const rocksScore = clamp(
        Math.round(mode === 1 ? 95 : 24),
        14,
        96
      );
      const fdbScore = clamp(
        Math.round(mode === 2 ? 94 : mode === 0 && valkeyRamGb > 200 ? 48 : 30),
        16,
        96
      );
      const valkeyScore = clamp(
        Math.round(mode === 0 ? 92 - Math.max(0, valkeyRamGb - 180) * 0.08 : mode === 2 ? 20 : 35),
        10,
        96
      );

      const engines = [
        { name: 'Aerospike (HMA NVMe)', score: aeroScore, note: `${fmtRam(aeroRamGb)} RAM · < 1 мс` },
        { name: 'RocksDB (Embedded C++)', score: rocksScore, note: mode === 1 ? '0 мс сети · in-process' : 'только 1 узел' },
        { name: 'FoundationDB (ACID Layers)', score: fdbScore, note: mode === 2 ? 'Strict Serializable' : 'нужен свой Layer' },
        { name: 'Valkey / Dragonfly (RAM)', score: valkeyScore, note: `${fmtRam(valkeyRamGb)} RAM` }
      ];

      barsEl.innerHTML = engines
        .map((e) => {
          const cls = e.score >= 72 ? 'bar-fill-ok' : e.score >= 46 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${e.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${e.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${e.score}/100 · ${e.note}</span>
            </div>
          `;
        })
        .join('');

      let msg = '';
      if (mode === 1) {
        msg = `Побеждает <strong>встраиваемый RocksDB</strong>: состояние хранится локально в процессе сервиса без сетевых перелётов (0 мс RTT). Настройте общий Block Cache, фильтры Риббона и число фоновых потоков compaction для защиты от Write Stall.`;
      } else if (mode === 2) {
        msg = `Побеждает <strong>FoundationDB</strong>: строгий распределённый ACID (Strict Serializable) на масштабе ${keysM}M ключей с разделением TxLog и Storage Servers. Укладывайте транзакции в жёсткий лимит 5 секунд и 10 МБ и продумайте свой Layer (или Record Layer).`;
      } else if (valkeyRamGb <= 220) {
        msg = `На таком объёме (<strong>${fmtRam(valkeyRamGb)} RAM</strong> в Valkey/Dragonfly) не стоит усложнять эксплуатацию сырыми NVMe-дисками Aerospike: обычный Valkey или Dragonfly проще в поддержке и даст полные структуры данных.`;
      } else {
        msg = `Побеждает <strong>Aerospike HMA</strong>: хранение полного набора в RAM потребует ~${fmtRam(valkeyRamGb)}, тогда как 64-байтовый индекс Aerospike уместится в <strong>${fmtRam(aeroRamGb)} RAM</strong> (экономия в ${ratio.toFixed(1)}×), сохраняя чтение за 1 физический I/O с NVMe (&lt; 1 мс).`;
      }
      verdictEl.innerHTML = msg;
    }

    [keysInput, sizeInput, modeInput, rfInput].forEach((inp) => {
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
        keysInput.value = p.keys;
        sizeInput.value = p.size;
        modeInput.value = p.mode;
        rfInput.value = p.rf;
        updateSim();
      });
    });
    updateSim();

    /* 3. Accordion */
    rootEl.querySelectorAll('#specTraps .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 4. Quiz (6 questions, evenly distributed answers: 0, 3, 1, 2, 0, 3) */
    const quizData = [
      {
        q: '1. Как Aerospike Hybrid Memory Architecture (HMA) обеспечивает p99 чтения ниже 1 мс на десятках терабайт данных при минимальном расходе RAM?',
        options: [
          'Держит в RAM компактный Primary Index (64 байта на ключ) с точным физическим смещением и читает значение за 1 прямой I/O с сырого NVMe без файловой системы Linux.',
          'Сжимает все значения алгоритмом Zstd до 10 байт и хранит их целиком в L3-кэше процессора.',
          'Использует однопоточный цикл событий и переносит все данные в swap при нехватке RAM.',
          'Размещает копию всей базы на стороне каждого клиентского приложения.'
        ],
        answer: 0,
        explanation: 'Сочетание 64-байтового индекса в RAM и прямого блочного доступа к raw NVMe убирает лишние переходы по дереву и накладные расходы файловой системы ОС.'
      },
      {
        q: '2. Команда хочет встроить RocksDB в 20 подов веб-API в Kubernetes, чтобы все поды могли совместно обновлять и видеть единую корзину пользователей. Почему это ошибочное решение?',
        options: [
          'RocksDB работает только на языке Python и не имеет биндингов под Go или Java.',
          'RocksDB не умеет сохранять данные на диск после перезапуска процесса.',
          'RocksDB запрещает создавать больше 100 000 ключей в одном процессе.',
          'RocksDB — локальный встраиваемый движок для одного узла без встроенной репликации и консенсуса; для общего состояния между подами нужна сетевая БД или собственный Raft-слой.'
        ],
        answer: 3,
        explanation: 'RocksDB идеален для локального состояния (Kafka Streams, Flink, узел хранения внутри распределённой БД), но сам по себе не синхронизирует данные между разными серверами.'
      },
      {
        q: '3. Какую инженерную практику создатели FoundationDB считают главной причиной его исключительной надёжности в облаках Apple и Snowflake?',
        options: [
          'Полный отказ от использования сети TCP в пользу UDP-броадкаста.',
          'Детерминированное симуляционное тестирование (Deterministic Simulation Testing): прогон миллионов часов сетевых, дисковых и процессорных сбоев с точным воспроизведением любого бага по одному seed.',
          'Отказ от ACID-транзакций в пользу eventual consistency без кворумов.',
          'Хранение всего кластера на одном физическом сервере с 64 ТБ RAM.'
        ],
        answer: 1,
        explanation: 'Абстракция всех источников недетерминизма (время, сеть, диски, случайность) позволяет находить и воспроизводить редчайшие гонки распределённых систем до попадания кода в прод.'
      },
      {
        q: '4. В FoundationDB фоновая задача пытается просканировать и обновить 500 000 ключей внутри одной транзакции (время работы ~18 секунд, объём ~45 МБ). Что произойдёт?',
        options: [
          'FoundationDB автоматически переведёт кластер в режим чтения на 18 секунд и успешно завершит коммит.',
          'Транзакция выполнится успешно, но без гарантии Serializable.',
          'Транзакция гарантированно упадёт: FoundationDB жёстко ограничивает время жизни транзакции 5 секундами и объём изменений 10 МБ, требуя разбивать такие задачи на короткие батчи.',
          'Resolvers увеличат лимит памяти и перенесут транзакцию в отдельный OLAP-кластер.'
        ],
        answer: 2,
        explanation: 'Жёсткие лимиты (5 с и 10 МБ) — осознанный компромисс архитектуры FoundationDB, который держит OCC-резолверы сверхбыстрыми и защищает кластер от раздутия MVCC-версий.'
      },
      {
        q: '5. В потоковом процессоре на базе RocksDB под высокой нагрузкой записи внезапно замерли на несколько секунд (Write Stall), хотя CPU загружен лишь на 40%. В чём вероятная причина?',
        options: [
          'Фоновые потоки compaction не успевают сливать SSTable с уровня L0, и RocksDB принудительно затормозил приём новых записей, чтобы не взорвать чтение и память.',
          'В RocksDB закончились 16 384 хэш-слота.',
          'Процесс вызвал fork() с включённым THP.',
          'Закончился лимит 1 000 WCU на партицию.'
        ],
        answer: 0,
        explanation: 'Write Stall — защитный механизм LSM-дерева при отставании compaction на L0. Лечится увеличением max_background_jobs, подбором размеров буферов и пропускной способности NVMe.'
      },
      {
        q: '6. Рекламная биржа (RTB) хранит 3 миллиарда профилей по 1 КБ (3 ТБ уникальных данных, RF=2) с бюджетом 1.5 мс на чтение. Почему в этом кейсе Aerospike HMA радикально выгоднее Valkey?',
        options: [
          'Потому что Valkey не поддерживает хранение бинарных данных размером 1 КБ.',
          'Потому что Aerospike не использует оперативную память вообще.',
          'Потому что Valkey не умеет работать на Linux.',
          'Потому что в Valkey придётся держать в дорогой RAM ~8–9 ТБ (данные + метаданные + CoW), тогда как индекс Aerospike HMA займёт всего ~384 ГБ RAM, а сами данные лягут на дешёвые быстрые NVMe.'
        ],
        answer: 3,
        explanation: '64 байта индекса в RAM против ~1.4 КБ данных + оверхеда в Valkey дают экономию оперативной памяти более чем в 20 раз при сохранении субмиллисекундного чтения с NVMe.'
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
