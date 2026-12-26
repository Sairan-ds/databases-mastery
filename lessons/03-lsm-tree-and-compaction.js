window.DB_LESSONS['03-lsm-tree-and-compaction'] = {
  lead: 'LSM-деревья превращают хаотичную запись в последовательный поток на диск и держат сотни тысяч вставок в секунду. Но бесплатной скорости не бывает: на смену случайным перезаписям B-Tree приходят фоновый compaction, скачки p99, Write Stall и лавины tombstones.',
  html: `
    <section class="lesson-section">
      <h2 id="lsm-mechanics">Почему LSM принимает записи быстрее B+Tree</h2>
      <p>Когда B+Tree получает 50 000 обновлений в секунду по разбросанным ключам, движок вынужден искать и перезаписывать тысячи отдельных страниц по всему диску. <strong>Log-Structured Merge-Tree (LSM-Tree)</strong> ломает этот паттерн: файлы на диске вообще никогда не перезаписываются на месте. Любая запись — будь то вставка, обновление или удаление — просто дописывается в конец.</p>
      <p>Путь одной записи в RocksDB, Pebble (CockroachDB), Apache Cassandra или ScyllaDB выглядит предельно линейно:</p>
      <ol>
        <li><strong>Append-only WAL:</strong> изменение синхронно (или группой) дописывается в последовательный журнал на диске, чтобы пережить падение процесса.</li>
        <li><strong>Active MemTable (RAM):</strong> запись добавляется в отсортированную структуру в памяти (обычно SkipList или сбалансированное дерево). Время вставки — микросекунды, диска здесь нет.</li>
        <li><strong>Flush в SSTable (L0):</strong> когда MemTable достигает порога (обычно 64–128 МБ), она замораживается (Immutable MemTable), и фоновый поток сбрасывает её одним последовательным файлом на диск — <strong>SSTable</strong> (Sorted String Table).</li>
        <li><strong>Compaction в фоне:</strong> так как новые SSTable наслаиваются поверх старых, фоновые потоки периодически сливают несколько файлов в новые, отбрасывая перезаписанные версии и удалённые ключи.</li>
      </ol>
      <p>На этом фундаменте работают почти все современные write-heavy базы и движки распределённого SQL: RocksDB (внутри TiKV, YugabyteDB, MyRocks, Kafka Streams), Pebble (CockroachDB), движки Cassandra и ScyllaDB. Кликните по компонентам схемы ниже, чтобы разобрать путь записи и чтения.</p>

      <div class="widget-card" id="lsmDiagramWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Архитектура LSM-Tree: MemTable, SSTable, Bloom Filter и Compaction</div>
            <div class="widget-subtitle">Кликните по любому элементу, чтобы увидеть его роль в чтении, записи и сбоях</div>
          </div>
          <span class="badge badge-cobalt">LSM Data Path</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 266" role="img" aria-label="Путь записи и чтения в LSM-Tree через WAL, MemTable, Bloom Filter и уровни SSTable">
              <defs>
                <marker id="l03Arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="242" height="238" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ПРИЁМ ЗАПИСИ (RAM + WAL)</text>

              <rect x="272" y="14" width="234" height="238" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="286" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">УРОВНИ SSTABLE (NVME)</text>

              <rect x="522" y="14" width="244" height="238" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="536" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">УСКОРЕНИЕ ЧТЕНИЯ И ФОН</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="135" y1="108" x2="135" y2="128" marker-end="url(#l03Arrow)" />
                <line class="svg-arrow" x1="135" y1="184" x2="135" y2="198" marker-end="url(#l03Arrow)" />
                <line class="svg-arrow" x1="238" y1="156" x2="286" y2="82" marker-end="url(#l03Arrow)" />
                <line class="svg-arrow" x1="389" y1="110" x2="389" y2="132" marker-end="url(#l03Arrow)" />
                <line class="svg-arrow" x1="389" y1="184" x2="389" y2="200" marker-end="url(#l03Arrow)" />
                <line class="svg-arrow" x1="490" y1="82" x2="538" y2="82" marker-end="url(#l03Arrow)" />
                <line class="svg-arrow" x1="490" y1="158" x2="538" y2="158" marker-end="url(#l03Arrow)" />
                <line class="svg-arrow" x1="538" y1="220" x2="492" y2="220" marker-end="url(#l03Arrow)" />
              </g>

              <g class="svg-node active" data-node="wal" tabindex="0">
                <rect x="30" y="52" width="210" height="54" rx="10" />
                <text class="node-label" x="135" y="75" text-anchor="middle">WAL (Sequential Append)</text>
                <text class="node-sub" x="135" y="92" text-anchor="middle">защита MemTable при сбое</text>
              </g>

              <g class="svg-node" data-node="memtable" tabindex="0">
                <rect x="30" y="130" width="210" height="54" rx="10" />
                <text class="node-label" x="135" y="153" text-anchor="middle">Active + Imm MemTable</text>
                <text class="node-sub" x="135" y="170" text-anchor="middle">SkipList в RAM · 64–128 МБ</text>
              </g>

              <g class="svg-node" data-node="tombstone" tabindex="0">
                <rect x="30" y="200" width="210" height="40" rx="8" />
                <text class="node-label" x="135" y="218" text-anchor="middle">DELETE = Tombstone</text>
                <text class="node-sub" x="135" y="232" text-anchor="middle">маркер удаления, не стирание</text>
              </g>

              <g class="svg-node" data-node="l0" tabindex="0">
                <rect x="288" y="52" width="202" height="56" rx="10" />
                <text class="node-label" x="389" y="76" text-anchor="middle">L0 SSTables (пересекаются)</text>
                <text class="node-sub" x="389" y="94" text-anchor="middle">нужно проверять все файлы L0</text>
              </g>

              <g class="svg-node" data-node="l1" tabindex="0">
                <rect x="288" y="134" width="202" height="48" rx="10" />
                <text class="node-label" x="389" y="155" text-anchor="middle">L1..L2 SSTables (не пересек.)</text>
                <text class="node-sub" x="389" y="171" text-anchor="middle">бинарный поиск по диапазонам</text>
              </g>

              <g class="svg-node" data-node="ln" tabindex="0">
                <rect x="288" y="202" width="202" height="38" rx="8" />
                <text class="node-label" x="389" y="220" text-anchor="middle">L3..Ln (90% данных, Zstd/LZ4)</text>
                <text class="node-sub" x="389" y="233" text-anchor="middle">холодный плотный слой</text>
              </g>

              <g class="svg-node" data-node="bloom" tabindex="0">
                <rect x="540" y="52" width="210" height="58" rx="10" />
                <text class="node-label" x="645" y="76" text-anchor="middle">Bloom Filters (~10 бит/ключ)</text>
                <text class="node-sub" x="645" y="94" text-anchor="middle">~1% ложных срабатываний</text>
              </g>

              <g class="svg-node" data-node="blockcache" tabindex="0">
                <rect x="540" y="130" width="210" height="54" rx="10" />
                <text class="node-label" x="645" y="153" text-anchor="middle">Block Cache + Fence Pointers</text>
                <text class="node-sub" x="645" y="170" text-anchor="middle">горячие 4–16 КБ блоки в RAM</text>
              </g>

              <g class="svg-node" data-node="compaction" tabindex="0">
                <rect x="540" y="200" width="210" height="40" rx="8" />
                <text class="node-label" x="645" y="218" text-anchor="middle">Compaction Workers</text>
                <text class="node-sub" x="645" y="232" text-anchor="middle">слияние уровней и GC</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="lsmInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="read-path-bloom">Цена чтения в LSM: Bloom-фильтры, Block Cache и Range Scans</h2>
      <p>Если запись в LSM дешёвая, то чтение по ключу сложнее, чем в B+Tree. Нужная версия ключа может лежать в MemTable, в любом из 4–12 файлов уровня <code>L0</code> (их диапазоны ключей пересекаются, так как они сброшены подряд по времени), либо в одном из файлов на каждом нижележащем уровне <code>L1..Ln</code>. Без оптимизаций запрос несуществующего ключа обошёл бы 10–15 файлов на диске.</p>
      <p>От этого спасает <strong>Bloom-фильтр</strong> — компактный битовый массив в памяти для каждого SSTable. Он отвечает на вопрос «есть ли ключ в этом файле?» двумя способами: <em>точно нет</em> (тогда файл даже не открывается) или <em>возможно есть</em> (придётся прочитать индексный блок SSTable). При выделении <strong>10 бит на ключ</strong> вероятность ложного срабатывания падает до ~0.8%, а при 14 битах — до ~0.12%. На 100 млн ключей 10-битный фильтр занимает всего ~120 МБ RAM.</p>
      <p>У Bloom-фильтра есть фундаментальное ограничение: <strong>он бесполезен для обычных диапазонных запросов</strong> (<code>WHERE key BETWEEN 'a' AND 'z'</code>). Нельзя проверить в классическом фильтре, есть ли хоть один ключ в произвольном интервале. Для диапазонов приходится открывать итераторы по всем уровням одновременно и сливать их через min-heap. Частично помогают префиксные Bloom-фильтры (если все запросы идут по фиксированному префиксу вроде <code>tenant_id</code>) и кэширование индексных блоков в Block Cache.</p>
    </section>

    <section class="lesson-section">
      <h2 id="compaction-strategies">Стратегии Compaction: STCS против LCS против Universal</h2>
      <p>Выбор алгоритма фонового слияния напрямую задаёт три коэффициента RUM: усиление записи (WA), усиление чтения (RA) и усиление пространства (SA). Один и тот же RocksDB или ScyllaDB при смене стратегии compaction ведёт себя как две разные базы данных.</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Стратегия</th>
              <th>Где применяют</th>
              <th>Write Amp (WA)</th>
              <th>Read Amp (RA)</th>
              <th>Space Amp (SA)</th>
              <th>Главный риск</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Size-Tiered (STCS)</strong></td>
              <td>Cassandra по умолчанию, write-heavy телеметрия</td>
              <td class="mono">Низкое (4–12×)</td>
              <td class="mono">Высокое (много SSTable)</td>
              <td class="mono">Высокое (до 2.0×)</td>
              <td>Требует держать 50% диска свободным под слияние крупнейших файлов.</td>
            </tr>
            <tr>
              <td><strong>Leveled (LCS)</strong></td>
              <td>RocksDB по умолчанию, Pebble, CockroachDB, Scylla OLTP</td>
              <td class="mono">Высокое (15–40×)</td>
              <td class="mono">Низкое (1 файл на уровень L1+)</td>
              <td class="mono">Низкое (~1.11×)</td>
              <td>При коэффициенте уровней T=10 байт переписывается по ~10 раз на каждом уровне.</td>
            </tr>
            <tr>
              <td><strong>Time-Window (TWCS)</strong></td>
              <td>Временные ряды с TTL в Cassandra и ScyllaDB</td>
              <td class="mono">Минимальное (2–5×)</td>
              <td class="mono">Низкое для свежих окон</td>
              <td class="mono">Минимальное</td>
              <td>Ломается, если приходят данные с разным TTL или обновления старых окон.</td>
            </tr>
            <tr>
              <td><strong>Incremental / Universal</strong></td>
              <td>ScyllaDB ICS, RocksDB Universal (нагрузки со всплесками)</td>
              <td class="mono">Среднее (8–18×)</td>
              <td class="mono">Среднее</td>
              <td class="mono">Умеренное (~1.25–1.5×)</td>
              <td>Сложнее тюнинг, при резком росте всё ещё возможны длинные слияния.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>В <strong>Leveled Compaction</strong> каждый уровень <code>Li</code> в <code>T</code> раз больше предыдущего (обычно <code>T = 10</code>: L1 = 256 МБ, L2 = 2.5 ГБ, L3 = 25 ГБ, L4 = 250 ГБ). Внутри каждого уровня, начиная с L1, диапазоны ключей файлов не пересекаются. Когда файл из L1 спускается в L2, он перекрывает в среднем до 10 файлов в L2 и заставляет переписать их все. За 4 уровня одна и та же запись может быть переписана на SSD 25–35 раз — зато на диске хранится меньше 11% старого мусора, а точечные чтения предсказуемы.</p>
    </section>

    <section class="lesson-section">
      <h2 id="compaction-simulator">Лаборатория: симулятор Compaction и расчёта RUM</h2>
      <p>Сравните Size-Tiered и Leveled Compaction на реальном потоке записи. Посмотрите, как коэффициент роста уровней <code>T</code>, число уровней и биты Bloom-фильтра влияют на реальную нагрузку на NVMe, резерв диска и риск Write Stall.</p>

      <div class="widget-card" id="lsmSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор LSM Compaction: WA, RA, SA и запас NVMe</div>
            <div class="widget-subtitle">Подберите параметры под ваш поток записи и сравните стратегии слияния</div>
          </div>
          <span class="badge badge-accent">Compaction Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="lsmPresets">
            <button type="button" class="preset-btn active" data-preset="oltp">OLTP KV (RocksDB / Pebble)</button>
            <button type="button" class="preset-btn" data-preset="telemetry">Высокая запись (Телеметрия)</button>
            <button type="button" class="preset-btn" data-preset="tightDisk">Мало места на диске</button>
            <button type="button" class="preset-btn" data-preset="readHeavy">Много чтений отсутствующих ключей</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Входящий поток записи (МБ/с)</span>
                <span class="calc-field-val" id="lsmIngestVal">40 МБ/с</span>
              </span>
              <input type="range" id="lsmIngestInput" min="5" max="200" step="5" value="40" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Множитель уровней T (L<sub>i+1</sub> / L<sub>i</sub>)</span>
                <span class="calc-field-val" id="lsmRatioVal">10×</span>
              </span>
              <input type="range" id="lsmRatioInput" min="4" max="14" step="2" value="10" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Количество уровней L (L1..Ln)</span>
                <span class="calc-field-val" id="lsmLevelsVal">4</span>
              </span>
              <input type="range" id="lsmLevelsInput" min="3" max="6" step="1" value="4" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Бит на ключ в Bloom-фильтре</span>
                <span class="calc-field-val" id="lsmBloomVal">10 бит</span>
              </span>
              <input type="range" id="lsmBloomInput" min="0" max="16" step="2" value="10" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Write Amp (LCS / STCS)</div>
              <div class="metric-value" id="lsmWaOut">26× / 9×</div>
              <div class="metric-hint" id="lsmWaHint">Дисковая запись LCS: 1040 МБ/с</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Ложные чтения (Bloom FPR)</div>
              <div class="metric-value" id="lsmFprOut">0.82%</div>
              <div class="metric-hint" id="lsmFprHint">Лишних походов на диск на 1000 запросов: ~8</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Пик диска (LCS / STCS)</div>
              <div class="metric-value" id="lsmSaOut">1.11× / 2.0×</div>
              <div class="metric-hint" id="lsmSaHint">Запас места на compaction</div>
            </div>
          </div>

          <div class="bar-rows" id="lsmBars"></div>
          <div class="calc-verdict" id="lsmVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="lsm-failures">Четыре аварии LSM в продакшене: от Write Stall до Tombstone Storm</h2>
      <p>На коротких тестах LSM-базы показывают ровную линию графика. Настоящие проблемы вылезают через недели работы, когда заполняется диск, запускаются массовые удаления или compaction перестаёт успевать за входящим потоком. Разберите четыре типовых инцидента.</p>

      <div class="accordion-list" id="lsmTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Авария 1. Write Stall и заморозка записи из-за переполнения L0</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Когда входящий поток сбрасывает MemTable быстрее, чем фоновые потоки успевают разгребать уровень <code>L0</code>, число пересекающихся файлов в L0 растёт. Если их не остановить, чтения деградируют до сканирования десятков файлов. Поэтому RocksDB и Pebble намеренно тормозят клиентские записи (soft stall при 20 файлах L0), а при достижении жёсткого порога (36 файлов) полностью останавливают запись (hard stall). В мониторинге это выглядит как «пила»: 50k RPS → 0 RPS на 4 секунды → снова 50k RPS.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Авария 2. Tombstone Storm: очередь задач на Cassandra или RocksDB</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>В LSM команда <code>DELETE</code> ничего не стирает с диска — она записывает специальный маркер <strong>tombstone</strong>. Старая запись и сам маркер исчезнут только после того, как compaction дойдёт до самого нижнего уровня (в Cassandra ещё и не раньше <code>gc_grace_seconds</code>, по умолчанию 10 дней). Классическая антипаттерн-авария — построить очередь задач поверх Wide-Column таблицы: новые задачи пишутся, обработанные удаляются. Запрос «дай 10 свежих задач» вынужден прочитать 100 000 tombstones, прежде чем найти первую живую строку. Задержки улетают в секунды, а нода падает по OOM.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Авария 3. Заполнение диска до 60% при Size-Tiered Compaction</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>В STCS четыре файла по 150 ГБ сливаются в один новый файл на 600 ГБ. Пока идёт слияние, на диске должны лежать одновременно и старые 600 ГБ, и собираемые новые 600 ГБ. Если на диске объёмом 1.5 ТБ занято 950 ГБ (вроде бы «ещё 37% свободно!»), крупный compaction просто не стартует из-за нехватки места, L0 и мелкие уровни начинают бесконтрольно копиться, и кластер встаёт.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Авария 4. Compaction отбирает NVMe IOPS и CPU у читателей</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Слияние и сжатие Zstd потребляют гигабайты пропускной способности диска и десятки процентов CPU. Без ограничения скорости фонового compaction (<code>rate_limiter</code> в RocksDB или I/O scheduler в ScyllaDB) пиковое слияние забивает очереди NVMe и поднимает p99 клиентских чтений с 2 мс до 80 мс. Поэтому в ScyllaDB выделили отдельный динамический планировщик I/O, отдающий приоритет клиентским запросам.</p>
          </div>
        </div>
      </div>

      <pre><code># Фрагмент защитной конфигурации RocksDB для предсказуемого p99
level_compaction_dynamic_level_bytes = true   # держит space amp ~1.11x
max_background_jobs = 8                       # достаточно потоков под flush + compaction
rate_bytes_per_sec = 250_000_000              # лимит фонового I/O 250 МБ/с
bloom_bits_per_key = 10                       # ~0.8% FPR, экономит случайные чтения
level0_slowdown_writes_trigger = 20           # плавное торможение до жёсткого стопа
level0_stop_writes_trigger = 36</code></pre>
    </section>

    <section class="lesson-section">
      <h2 id="lsm-vs-btree-choice">Когда LSM реально побеждает B+Tree</h2>
      <p>Не стоит выбирать LSM-базу только из-за слов «быстрая запись». Современный PostgreSQL на хорошем NVMe спокойно принимает 20–40 тысяч вставок в секунду без экзотики. Реальный отрыв LSM-движков начинается при совпадении двух или трёх условий:</p>
      <ul>
        <li><strong>Отношение записи к чтению выше 40–50%</strong> при случайных ключах (телеметрия, профили пользователей, чаты, счётчики событий), когда B+Tree тонет в случайных перезаписях и Full Page Writes.</li>
        <li><strong>Данные сильно превышают объём RAM</strong> (десятки и сотни терабайт), а плотное сжатие неизменяемых SSTable (LZ4/Zstd) без пустых дыр внутри страниц даёт 2–4× экономии на SSD по сравнению с фрагментированным B+Tree.</li>
        <li><strong>Распределённая архитектура поверх шардов/таблетов:</strong> именно поэтому CockroachDB (Pebble), TiKV и YugabyteDB (RocksDB) строят хранение на LSM — с ним проще делать снимки шардов (snapshots) для перебалансировки Raft-групп, просто пересылая неизменяемые файлы SSTable.</li>
      </ul>
      <div class="callout callout-accent">
        <div class="callout-title">Гибридное правило: KV-разделение (WiscKey / BlobDB)</div>
        <p>Если значения (value) крупные — от 4–16 КБ и выше (например, JSON-документы или бинарные чанки), гонять их по 30 раз через уровни compaction расточительно. Современные движки (RocksDB BlobDB, BadgerDB, Titan в TiKV) выносят крупные значения в отдельные append-only файлы, а в LSM-дереве оставляют только ключи и короткие указатели на смещение. Это снижает Write Amplification в 5–10 раз.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте, сможете ли вы диагностировать проблемы LSM-движков и выбрать правильную стратегию слияния.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит Write Amplification вашей БД</div>
        <p>Если в вашем стеке есть база на LSM (Cassandra, ScyllaDB, RocksDB, CockroachDB, TiKV) или вы планируете её внедрение, выпишите в заметки четыре метрики: (1) выбранная стратегия compaction и текущий процент свободного места на томе; (2) суточный объём входящей записи против реального объёма записи на NVMe (из <code>iostat</code>) — их отношение и есть ваш фактический Write Amplification; (3) количество файлов в L0 на пике; (4) есть ли таблицы с массовым <code>DELETE</code> или коротким TTL, где копятся tombstones.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Patrick O’Neil, Edward Cheng, Dieter Gawlick, Elizabeth O’Neil — «The Log-Structured Merge-Tree (LSM-Tree)» (Acta Informatica, 1996)</strong> — исходная научная работа, описавшая преобразование случайной записи в последовательное слияние компонентов.</li>
        <li><strong>Facebook / Meta Engineering — RocksDB Architecture &amp; Compaction Guide</strong> — практическое руководство по Leveled/Universal compaction, Bloom-фильтрам, BlobDB и борьбе с Write Stall.</li>
        <li><strong>Cockroach Labs — Pebble Storage Engine Design</strong> — инженерный разбор создания чистого LSM-движка на Go поверх идей RocksDB для распределённого SQL.</li>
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

    /* 1. Interactive LSM Diagram */
    const nodeDetails = {
      wal: {
        title: 'Write-Ahead Log (WAL)',
        badge: 'Sequential Append',
        desc: 'Каждая мутация сначала дописывается в конец файла журнала. Как только MemTable успешно сброшена на диск в виде SSTable, соответствующий сегмент WAL удаляется.',
        leftLabel: 'Почему это быстро',
        leftVal: 'Нет случайных переходов по дереву: только последовательная запись, легко склеиваемая через Group Commit.',
        rightLabel: 'Скрытая опция',
        rightVal: 'В базах с кворумной репликацией (например, Cassandra с commitlog_sync=periodic) WAL иногда сбрасывают асинхронно, полагаясь на копии на других узлах.'
      },
      memtable: {
        title: 'Active и Immutable MemTable',
        badge: 'RAM · SkipList',
        desc: 'Отсортированный буфер в оперативной памяти. Все свежие записи попадают сюда мгновенно; при заполнении до лимита (обычно 64–128 МБ) буфер становится неизменяемым и ждёт сброса на диск.',
        leftLabel: 'Что происходит при чтении',
        leftVal: 'Чтение всегда начинается с Active MemTable и списка Immutable MemTable — самые свежие версии лежат прямо в RAM.',
        rightLabel: 'Риск нехватки памяти',
        rightVal: 'Если диск медленный и накопилось слишком много Immutable MemTable, движок включает Write Stall.'
      },
      tombstone: {
        title: 'Tombstone (маркер удаления)',
        badge: 'Отложенное удаление',
        desc: 'Удалить строку из неизменяемого файла SSTable нельзя. Вместо этого в MemTable пишется ключ с флагом «удалён» и меткой времени. Он перекрывает старые версии при чтении.',
        leftLabel: 'Когда место освободится',
        leftVal: 'Только после того, как compaction донесёт маркер до самого нижнего уровня, где точно нет более старых версий ключа.',
        rightLabel: 'Опасный паттерн',
        rightVal: 'Диапазонное чтение (range scan) по участку с тысячами tombstones вынуждено перебирать их все, резко замедляя запросы.'
      },
      l0: {
        title: 'Уровень L0 (свежие SSTable)',
        badge: 'Пересекающиеся ключи',
        desc: 'Сюда сбрасываются MemTable целиком. Поскольку в каждую MemTable попадали произвольные ключи, диапазоны ключей разных файлов L0 перекрываются.',
        leftLabel: 'Цена чтения в L0',
        leftVal: 'Нужно проверить каждый файл L0 от нового к старому (отсекая лишние через Bloom-фильтры).',
        rightLabel: 'Триггер Write Stall',
        rightVal: 'Слишком большое число файлов в L0 (например, 20–36) заставляет движок принудительно замедлять или останавливать запись.'
      },
      l1: {
        title: 'Уровни L1..L2 (Leveled SSTable)',
        badge: 'Без пересечений',
        desc: 'После слияния из L0 в L1 файлы разбиваются по непересекающимся диапазонам ключей. На каждом уровне Li≥1 нужный ключ может находиться максимум в одном файле.',
        leftLabel: 'Размер уровней',
        leftVal: 'Обычно каждый следующий уровень в 10 раз больше предыдущего (например, 256 МБ → 2.5 ГБ → 25 ГБ).',
        rightLabel: 'Поиск файла',
        rightVal: 'Манифест хранит мин/макс ключи каждого файла в RAM — нужный SSTable на уровне находится бинарным поиском за наносекунды.'
      },
      ln: {
        title: 'Нижний уровень Ln (холодное ядро)',
        badge: '~90% объёма БД',
        desc: 'При множителе T=10 около 90% всех данных базы лежит на самом нижнем уровне. Именно здесь применяют более сильное сжатие (Zstd), тогда как на верхних уровнях используют быстрый LZ4 или Snappy.',
        leftLabel: 'Экономия места',
        leftVal: 'Плотное сжатие без 30–40% пустых дыр внутри страниц B-Tree часто делает LSM-базу в 2–3 раза компактнее.',
        rightLabel: 'Сброс tombstones',
        rightVal: 'На этом уровне маркеры удаления наконец выбрасываются и перестают занимать диск.'
      },
      bloom: {
        title: 'Bloom Filters',
        badge: 'Фильтр промахов',
        desc: 'Компактная вероятностная структура для каждого SSTable. Позволяет пропустить ~99% файлов, в которых искомого ключа точно нет, не делая ни одного I/O на диск.',
        leftLabel: 'Цена в RAM',
        leftVal: '10 бит на ключ дают ~0.8% ложных срабатываний. На 1 млрд ключей это ~1.2 ГБ памяти — копейки ради экономии тысяч IOPS.',
        rightLabel: 'Где не работает',
        rightVal: 'Обычный Bloom-фильтр не ускоряет произвольные диапазоны (BETWEEN / >), если не задан фиксированный префикс.'
      },
      blockcache: {
        title: 'Block Cache и индексные блоки',
        badge: 'Кэш чтения в RAM',
        desc: 'Хранит распакованные 4–16 КБ блоки данных, индексные блоки (fence pointers) и сами Bloom-фильтры в памяти. Аналог буферного пула B-Tree, но только для чтения.',
        leftLabel: 'Тюнинг кэша',
        leftVal: 'Индексные и фильтр-блоки закрепляют в приоритетном сегменте кэша, чтобы потоковые чтения не вытесняли метаданные SSTable.',
        rightLabel: 'Последствие compaction',
        rightVal: 'Замена старых SSTable на новые инвалидирует кэшированные блоки, иногда вызывая кратковременный рост чтений с диска.'
      },
      compaction: {
        title: 'Compaction Workers',
        badge: 'Сборка мусора и сортировка',
        desc: 'Фоновые потоки выполняют k-way merge-sort нескольких SSTable, отбрасывают старые версии перезаписанных ключей и просроченные tombstones, записывая новые чистые файлы.',
        leftLabel: 'Усиление записи',
        leftVal: 'Главная скрытая цена LSM: одна клиентская запись может быть переписана в фоне 10–35 раз за свою жизнь.',
        rightLabel: 'Защита p99',
        rightVal: 'Обязательно ограничивайте скорость фонового I/O (rate limiter), чтобы слияния не забивали NVMe.'
      }
    };

    const inspectorEl = rootEl.querySelector('#lsmInspector');
    const svgNodes = rootEl.querySelectorAll('#lsmDiagramWidget .svg-node');

    function selectNode(key) {
      const data = nodeDetails[key] || nodeDetails.wal;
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
    selectNode('wal');

    /* 2. Interactive Compaction Simulator */
    const presets = {
      oltp: { ingest: 40, ratio: 10, levels: 4, bloom: 10 },
      telemetry: { ingest: 150, ratio: 8, levels: 5, bloom: 8 },
      tightDisk: { ingest: 55, ratio: 12, levels: 4, bloom: 10 },
      readHeavy: { ingest: 20, ratio: 10, levels: 4, bloom: 14 }
    };

    const ingestInput = rootEl.querySelector('#lsmIngestInput');
    const ratioInput = rootEl.querySelector('#lsmRatioInput');
    const levelsInput = rootEl.querySelector('#lsmLevelsInput');
    const bloomInput = rootEl.querySelector('#lsmBloomInput');

    const ingestVal = rootEl.querySelector('#lsmIngestVal');
    const ratioVal = rootEl.querySelector('#lsmRatioVal');
    const levelsVal = rootEl.querySelector('#lsmLevelsVal');
    const bloomVal = rootEl.querySelector('#lsmBloomVal');

    const waOut = rootEl.querySelector('#lsmWaOut');
    const waHint = rootEl.querySelector('#lsmWaHint');
    const fprOut = rootEl.querySelector('#lsmFprOut');
    const fprHint = rootEl.querySelector('#lsmFprHint');
    const saOut = rootEl.querySelector('#lsmSaOut');
    const saHint = rootEl.querySelector('#lsmSaHint');
    const barsEl = rootEl.querySelector('#lsmBars');
    const verdictEl = rootEl.querySelector('#lsmVerdict');
    const presetBtns = rootEl.querySelectorAll('#lsmPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateSim() {
      const ingest = Number(ingestInput.value);
      const T = Number(ratioInput.value);
      const L = Number(levelsInput.value);
      const bits = Number(bloomInput.value);

      ingestVal.textContent = `${ingest} МБ/с`;
      ratioVal.textContent = `${T}×`;
      levelsVal.textContent = `${L}`;
      bloomVal.textContent = bits === 0 ? 'выкл (0 бит)' : `${bits} бит`;

      // Theoretical & practical Write Amp estimates
      // LCS: WAL(1) + Flush(1) + ~(L-1) * (T * 0.65)
      const waLcs = Math.round(2 + (L - 1) * T * 0.65);
      // STCS: WAL(1) + Flush(1) + ~L * 1.8
      const waStcs = Math.round(2 + L * 1.8);

      const diskLcsMBs = ingest * waLcs;
      const diskStcsMBs = ingest * waStcs;

      // Bloom filter false positive rate: exp(-bits * (ln 2)^2)
      const fpr = bits === 0 ? 1.0 : Math.exp(-bits * Math.LN2 * Math.LN2);
      const fprPct = (fpr * 100);
      // Expected unnecessary SSTable lookups on a miss across L0 (4 files) + L levels
      const missChecksLcs = (4 + L) * fpr;
      const missChecksStcs = (4 + L * 2.5) * fpr;

      // Space amplification
      const saLcs = (1 + 1 / (T - 1));
      const saStcs = 2.0;

      waOut.textContent = `${waLcs}× / ${waStcs}×`;
      waHint.textContent = `Нагрузка NVMe: LCS ${diskLcsMBs} МБ/с · STCS ${diskStcsMBs} МБ/с`;

      fprOut.textContent = bits === 0 ? '100%' : fprPct < 0.1 ? `${fprPct.toFixed(2)}%` : `${fprPct.toFixed(2)}%`;
      fprHint.textContent = `Лишних I/O при промахе (LCS): ${missChecksLcs.toFixed(2)} файла`;

      saOut.textContent = `${saLcs.toFixed(2)}× / ${saStcs.toFixed(1)}×`;
      saHint.textContent = `Свободный запас диска: LCS ${Math.round((saLcs - 1) * 100)}% vs STCS 50%`;

      const nvmeCapMBs = 2000; // typical sustained NVMe write throughput
      const lcsLoadPct = clamp(Math.round((diskLcsMBs / nvmeCapMBs) * 100), 4, 100);
      const stcsLoadPct = clamp(Math.round((diskStcsMBs / nvmeCapMBs) * 100), 4, 100);
      const readScore = clamp(Math.round(100 - missChecksLcs * 14), 8, 99);
      const spaceScoreLcs = clamp(Math.round(100 - (saLcs - 1) * 180), 40, 96);

      const bars = [
        {
          label: 'Загрузка NVMe (LCS)',
          pct: lcsLoadPct,
          cls: lcsLoadPct >= 80 ? 'bar-fill-bad' : lcsLoadPct >= 50 ? 'bar-fill-warn' : 'bar-fill-ok',
          text: `${diskLcsMBs} МБ/с (${lcsLoadPct}%)`
        },
        {
          label: 'Загрузка NVMe (STCS)',
          pct: stcsLoadPct,
          cls: stcsLoadPct >= 80 ? 'bar-fill-bad' : stcsLoadPct >= 50 ? 'bar-fill-warn' : 'bar-fill-ok',
          text: `${diskStcsMBs} МБ/с (${stcsLoadPct}%)`
        },
        {
          label: 'Защита чтений (Bloom)',
          pct: readScore,
          cls: readScore >= 80 ? 'bar-fill-ok' : readScore >= 50 ? 'bar-fill-warn' : 'bar-fill-bad',
          text: `${missChecksLcs.toFixed(2)} лишних I/O`
        },
        {
          label: 'Эффективность диска (LCS)',
          pct: spaceScoreLcs,
          cls: spaceScoreLcs >= 75 ? 'bar-fill-ok' : 'bar-fill-warn',
          text: `SA ${saLcs.toFixed(2)}×`
        }
      ];

      barsEl.innerHTML = bars
        .map((b) => `
          <div class="bar-row">
            <strong>${b.label}</strong>
            <div class="bar-track"><div class="bar-fill ${b.cls}" style="width: ${b.pct}%"></div></div>
            <span class="mono" style="text-align: right; color: var(--text-secondary);">${b.text}</span>
          </div>
        `)
        .join('');

      let verdict = '';
      if (bits === 0) {
        verdict = `<strong>Bloom-фильтры выключены:</strong> каждый запрос отсутствующего ключа проверяет все ${4 + L} ${pluralRu(4 + L, ['файл', 'файла', 'файлов'])} в LCS (и ~${Math.round(4 + L * 2.5)} в STCS). Включите минимум 10 бит на ключ — это уберёт ~99% лишних дисковых чтений.`;
      } else if (diskLcsMBs > 1600) {
        verdict = `<strong>Риск Write Stall в Leveled Compaction:</strong> поток ${ingest} МБ/с при WA ${waLcs}× генерирует ${diskLcsMBs} МБ/с фоновой записи и упирается в предел NVMe. Для такого профиля выгоднее <strong>Size-Tiered</strong> (${diskStcsMBs} МБ/с, WA ${waStcs}×), <strong>TWCS</strong> для временных данных или снижение множителя T до 6–8.`;
      } else if (T >= 12) {
        verdict = `<strong>Упор на экономию диска:</strong> при T=${T} оверхед места в LCS падает до ${Math.round((saLcs - 1) * 100)}%, но усиление записи растёт до ${waLcs}×. Хорошо для плотных OLTP-кластеров с дорогими дисками и умеренной записью (${ingest} МБ/с).`;
      } else {
        verdict = `<strong>Сбалансированный профиль:</strong> Leveled Compaction тратит ${diskLcsMBs} МБ/с на диске (запас до предела NVMe достаточный), держит оверхед пространства в пределах ${Math.round((saLcs - 1) * 100)}% и с Bloom-фильтром ${bits} бит обеспечивает предсказуемый p99 чтения.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [ingestInput, ratioInput, levelsInput, bloomInput].forEach((inp) => {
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
        ingestInput.value = p.ingest;
        ratioInput.value = p.ratio;
        levelsInput.value = p.levels;
        bloomInput.value = p.bloom;
        updateSim();
      });
    });
    updateSim();

    /* 3. Accordion */
    rootEl.querySelectorAll('#lsmTraps .accordion-item').forEach((item) => {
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
        q: '1. На кластере RocksDB под пиковой нагрузкой график записи превратился в «пилу»: каждые 30 секунд приём записей падает почти до нуля на 3–5 секунд, а число файлов на уровне L0 держится около 36. Что происходит?',
        options: [
          'Происходит Write Stall: фоновый compaction не успевает разбирать уровень L0, и движок намеренно останавливает клиентскую запись, чтобы не убить чтения.',
          'Закончились 64-битные идентификаторы транзакций.',
          'Выключились Bloom-фильтры на нижнем уровне.',
          'Сработала сборка мусора в операционной системе Linux.'
        ],
        answer: 0,
        explanation: 'Это классический Write Stall по порогу L0. Лечится увеличением max_background_jobs, ускорением диска, настройкой rate limiter или переходом на менее затратную по WA стратегию слияния.'
      },
      {
        q: '2. Команда построила очередь фоновых задач поверх Cassandra: новые задачи вставляются, выполненные сразу удаляются через DELETE. Через неделю запрос первых 20 активных задач стал выполняться 6 секунд. В чём причина?',
        options: [
          'Увеличилась высота B+Tree из-за случайных ключей.',
          'Переполнился кэш DNS между узлами кластера.',
          'В партиции накопились сотни тысяч tombstones, и диапазон вынужден сканировать их все до первой живой записи.',
          'Cassandra не умеет сортировать записи внутри партиции.'
        ],
        answer: 2,
        explanation: 'Очереди с частыми удалениями — известный антипаттерн для LSM. Маркеры удаления (tombstones) остаются в SSTable до прохода compaction и gc_grace_seconds, отравляя диапазонные чтения.'
      },
      {
        q: '3. Почему в классическом LSM-дереве Bloom-фильтр блестяще ускоряет точечные запросы (GET key), но почти не помогает при произвольном диапазоне (WHERE key BETWEEN k1 AND k2)?',
        options: [
          'Потому что Bloom-фильтр хранится только для MemTable, а не для SSTable.',
          'Потому что хэш-функции Bloom-фильтра проверяют точное наличие конкретного ключа и не сохраняют порядок, нужный для проверки произвольного интервала.',
          'Потому что SSTable на диске не отсортированы по ключу.',
          'Потому что при диапазоне база отключает Block Cache.'
        ],
        answer: 1,
        explanation: 'Хэширование разрушает порядок ключей: по битовому массиву нельзя узнать, попадает ли хоть один ключ в интервал [k1, k2]. Для ограниченных случаев используют префиксные фильтры.'
      },
      {
        q: '4. Чем принципиально отличается Leveled Compaction (LCS) от Size-Tiered Compaction (STCS) по осям RUM?',
        options: [
          'LCS снижает Write Amplification, но требует вдвое больше места на диске.',
          'STCS и LCS имеют одинаковое усиление записи, разница только в алгоритме сжатия Zstd.',
          'STCS лучше для чтений и занимает меньше места, но медленнее на записи.',
          'LCS резко снижает усиление пространства (~1.11×) и ускоряет чтения, но платит более высоким Write Amplification в фоне (15–40×).'
        ],
        answer: 3,
        explanation: 'STCS экономит запись ценой 2× запаса диска и множества пересекающихся файлов. LCS держит данные компактно и предсказуемо на чтение, но многократно переписывает их при спуске по уровням.'
      },
      {
        q: '5. На сервере Cassandra со стратегией Size-Tiered Compaction диск объёмом 2 ТБ заполнился на 62% (1.24 ТБ). Почему дежурный инженер бьёт тревогу уже сейчас, а не при 90%?',
        options: [
          'Linux запрещает создавать файлы на диске при заполнении свыше 65%.',
          'Для крупного слияния STCS требуется временное свободное место, сопоставимое с объёмом сливаемых таблиц — на практике нужно держать около 50% диска свободным.',
          'При заполнении выше 60% NVMe SSD полностью отключает кэш чтения.',
          'Cassandra автоматически удаляет старые данные при достижении 65% диска.'
        ],
        answer: 1,
        explanation: 'Пока собирается новый большой SSTable, исходные файлы нельзя удалить. Если свободного места не хватает на крупнейший compaction, файлы начинают копиться и нода деградирует.'
      },
      {
        q: '6. В вашей базе на базе RocksDB ключи короткие (16 байт), а значения — JSON-документы по 32 КБ. Write Amplification на Leveled Compaction съедает весь ресурс SSD. Какое архитектурное решение внутри LSM-экосистемы решает эту проблему?',
        options: [
          'Отключить WAL и хранить всё только в MemTable.',
          'Увеличить число бит Bloom-фильтра с 10 до 32.',
          'Включить разделение ключей и значений (BlobDB / WiscKey), чтобы крупные значения лежали в отдельных файлах и не переписывались на каждом уровне compaction.',
          'Уменьшить размер MemTable до 1 МБ.'
        ],
        answer: 2,
        explanation: 'Подход WiscKey / BlobDB оставляет в LSM только ключи и короткие ссылки на крупные значения, радикально снижая объём переписываемых байтов при compaction.'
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
