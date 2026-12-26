window.DB_LESSONS['18-redis-internals-and-persistence'] = {
  lead: 'Redis и его форк Valkey удерживают 100 000+ запросов в секунду на одном ядре CPU, но способны лечь целиком от одной команды KEYS * или внезапного OOM во время ночного RDB-снимка. Разбираем event loop, внутренние кодировки, физику fork() с Copy-on-Write, фрагментацию памяти и 16 384 слота кластера.',
  html: `
    <section class="lesson-section">
      <h2 id="single-thread-myth">Почему однопоточный цикл быстрее мьютексов и где он ломается</h2>
      <p>Главный вопрос на собеседованиях: как Redis обрабатывает 100–250 тысяч операций в секунду на одном ядре, если в памяти нет многопоточности? Ответ прост: узкое место кэша почти никогда не в вычислениях, а в сетевом стеке и стоимости синхронизации потоков. Когда команды выполняются строго последовательно в одном цикле событий (<code>ae</code> event loop поверх <code>epoll</code>/<code>kqueue</code>), движку не нужны мьютексы, спинлоки, атомики и барьеры памяти. Вся горячая структура данных лежит в L1/L2/L3 кэше одного ядра CPU без инвалидации кэш-линий между ядрами.</p>
      <p>Начиная с Redis 6 (и в Valkey 8+), сетевое чтение и запись пакетов вынесли в пул <strong>I/O Threads</strong> (обычно 4–8 потоков для парсинга RESP и отправки буферов в сокеты, плюс TLS). Однако само исполнение команд над структурами данных остаётся однопоточным. Из этого следует жёсткий закон эксплуатации: <strong>любая команда со сложностью O(N), занявшая 200 миллисекунд, замораживает весь инстанс для всех остальных клиентов ровно на 200 миллисекунд</strong>.</p>
      <p>Кликните по узлам на схеме ниже, чтобы проследить путь команды от TCP-сокета до памяти и дисковой персистентности.</p>

      <div class="widget-card" id="redisArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Внутренний конвейер Redis / Valkey: сеть, память, fork() и диск</div>
            <div class="widget-subtitle">Кликните по любому узлу или выберите с клавиатуры, чтобы разобрать задержки и точки отказа</div>
          </div>
          <span class="badge badge-cobalt">Event Loop &amp; CoW Map</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 262" role="img" aria-label="Конвейер обработки команд Redis: I/O потоки, однопоточный event loop, структуры данных, fork Copy-on-Write, RDB и AOF">
              <defs>
                <marker id="redisArrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="234" height="234" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">СЕТЬ И EVENT LOOP</text>

              <rect x="264" y="14" width="244" height="234" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="278" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ПАМЯТЬ И АЛЛОКАТОР</text>

              <rect x="524" y="14" width="242" height="234" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="538" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ПЕРСИСТЕНТНОСТЬ И HA</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="131" y1="116" x2="131" y2="150" marker-end="url(#redisArrow)" />
                <line class="svg-arrow" x1="232" y1="184" x2="278" y2="86" marker-end="url(#redisArrow)" />
                <line class="svg-arrow" x1="386" y1="116" x2="386" y2="150" marker-end="url(#redisArrow)" />
                <line class="svg-arrow" x1="492" y1="84" x2="538" y2="84" marker-end="url(#redisArrow)" />
                <line class="svg-arrow" x1="492" y1="184" x2="538" y2="184" marker-end="url(#redisArrow)" />
              </g>

              <g class="svg-node active" data-node="iothreads" tabindex="0">
                <rect x="30" y="54" width="202" height="60" rx="10" />
                <text class="node-label" x="131" y="80" text-anchor="middle">I/O Threads (TLS + RESP)</text>
                <text class="node-sub" x="131" y="99" text-anchor="middle">epoll/kqueue · 4–8 потоков</text>
              </g>

              <g class="svg-node" data-node="eventloop" tabindex="0">
                <rect x="30" y="152" width="202" height="64" rx="10" />
                <text class="node-label" x="131" y="180" text-anchor="middle">Main Event Loop (1 ядро)</text>
                <text class="node-sub" x="131" y="199" text-anchor="middle">без мьютексов · O(1) vs O(N)</text>
              </g>

              <g class="svg-node" data-node="encodings" tabindex="0">
                <rect x="280" y="54" width="212" height="60" rx="10" />
                <text class="node-label" x="386" y="80" text-anchor="middle">Dict + Кодировки объектов</text>
                <text class="node-sub" x="386" y="99" text-anchor="middle">SDS · listpack · skiplist</text>
              </g>

              <g class="svg-node" data-node="jemalloc" tabindex="0">
                <rect x="280" y="152" width="212" height="64" rx="10" />
                <text class="node-label" x="386" y="180" text-anchor="middle">jemalloc &amp; Eviction</text>
                <text class="node-sub" x="386" y="199" text-anchor="middle">фрагментация · LRU / LFU</text>
              </g>

              <g class="svg-node" data-node="forkcow" tabindex="0">
                <rect x="540" y="54" width="210" height="60" rx="10" />
                <text class="node-label" x="645" y="80" text-anchor="middle">fork() + Copy-on-Write</text>
                <text class="node-sub" x="645" y="99" text-anchor="middle">RDB snapshot · AOF rewrite</text>
              </g>

              <g class="svg-node" data-node="aofrepl" tabindex="0">
                <rect x="540" y="152" width="210" height="64" rx="10" />
                <text class="node-label" x="645" y="180" text-anchor="middle">AOF Log &amp; Async Replica</text>
                <text class="node-sub" x="645" y="199" text-anchor="middle">everysec · Sentinel / Cluster</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="redisInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="internal-encodings">Внутренние кодировки: как один ключ экономит 60% памяти</h2>
      <p>Каждый ключ в глобальной хэш-таблице (<code>dict</code>) несёт накладные расходы порядка 60–96 байт на метаданные: указатели на ключ и значение, заголовок <code>redisObject</code> (16 байт), время LRU/LFU и записи в таблице TTL. Если хранить 50 миллионов счётчиков по 8 байт как отдельные строковые ключи, сами данные займут 400 МБ, а метаданные съедят около 4.5 ГБ RAM.</p>
      <p>Чтобы бороться с этим, Redis/Valkey автоматически переключает внутреннюю кодировку структур данных в зависимости от их размера:</p>
      <ul>
        <li><strong>SDS (Simple Dynamic String) и <code>int</code>/<code>embstr</code>:</strong> целые числа хранятся прямо в указателе <code>redisObject</code> без отдельной аллокации. Короткие строки до 44 байт (<code>embstr</code>) выделяются одним непрерывным куском памяти вместе с заголовком, что вдвое сокращает промахи кэша CPU.</li>
        <li><strong><code>listpack</code> (пришёл на смену <code>ziplist</code>):</strong> пока Hash, List или ZSET содержит мало элементов (например, до 512 полей в Hash размером до 64 байт), данные упакованы плотным массивом байтов без указателей. Сгруппировав 50 миллионов мелких ключей в 50 000 хэшей по 1 000 полей (bucketed hashes), вы сократите расход RAM в 4–5 раз.</li>
        <li><strong><code>skiplist</code> + <code>dict</code> для Sorted Set (ZSET):</strong> как только ZSET вырастает за порог <code>listpack</code>, движок хранит одновременно хэш-таблицу (для <code>ZSCORE</code> за O(1)) и список с пропусками (для диапазонов <code>ZRANGE</code> за O(log N + M)). Такой индекс быстр, но тратит ~100–130 байт на элемент.</li>
        <li><strong>HyperLogLog и Streams:</strong> HLL оценивает кардинальность миллиардов уникальных пользователей за фиксированные 12 КБ (погрешность 0.81%). Streams упаковывают сообщения в радикс-дерево (<code>rax</code>) из компактных <code>listpack</code>-блоков.</li>
      </ul>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Тип в API</th>
              <th>Компактная кодировка</th>
              <th>Полноразмерная кодировка</th>
              <th>Типовая цена / риск</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>String</strong></td>
              <td class="mono">int / embstr (&le; 44 Б)</td>
              <td class="mono">raw (SDS)</td>
              <td>Миллионы мелких ключей тратят 70–80% RAM на обёртки <code>dictEntry</code>.</td>
            </tr>
            <tr>
              <td><strong>Hash</strong></td>
              <td class="mono">listpack</td>
              <td class="mono">hashtable (dict)</td>
              <td>Переход в <code>hashtable</code> резко увеличивает память; <code>HGETALL</code> на 100k полей блокирует поток.</td>
            </tr>
            <tr>
              <td><strong>Sorted Set (ZSET)</strong></td>
              <td class="mono">listpack</td>
              <td class="mono">skiplist + dict</td>
              <td>Двойное индексирование даёт быстрые лидерборды, но ~120 Б оверхеда на элемент.</td>
            </tr>
            <tr>
              <td><strong>Set</strong></td>
              <td class="mono">intset / listpack</td>
              <td class="mono">hashtable</td>
              <td><code>SUNION</code> / <code>SINTER</code> на крупных множествах — частая причина спайков p99.</td>
            </tr>
            <tr>
              <td><strong>Stream</strong></td>
              <td class="mono">listpacks в rax</td>
              <td class="mono">listpacks в rax</td>
              <td>Без регулярного <code>MAXLEN ~</code> поток растёт бесконечно до OOM.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="persistence-cow">RDB, AOF и скрытая бомба fork() + Copy-on-Write</h2>
      <p>Главная причина ночных аварий Redis в продакшене — непонимание того, как создаётся снимок диска (<code>BGSAVE</code> для RDB или <code>BGREWRITEAOF</code> для сжатия журнала AOF). Чтобы не останавливать обслуживание клиентов на 30 секунд записи дампа, основной процесс вызывает системный вызов <code>fork()</code>. Ядро Linux создаёт дочерний процесс, не копируя гигабайты RAM сразу: родитель и ребёнок делят одни и те же физические страницы памяти (по 4 КБ) с флагом только для чтения.</p>
      <p>Как только родительский процесс изменяет хотя бы 1 байт в ключе (или обновляет метаданные LRU), ядро перехватывает page fault, копирует всю страницу целиком (<strong>Copy-on-Write</strong>) и выделяет новую физическую память. Если во время 40-секундного сохранения RDB ваш сервис активно перезаписывает ключи, расход RAM вырастает на 30–100% от объёма датасета. Если на сервере 64 ГБ RAM, а в Redis лежит 48 ГБ, через 15 секунд после старта <code>BGSAVE</code> Linux OOM Killer молча убивает процесс Redis.</p>
      <p>Ситуация становится катастрофической, если в Linux включены <strong>Transparent Huge Pages (THP)</strong>. Тогда размер страницы памяти — не 4 КБ, а <strong>2 МБ</strong>. Изменение одного 16-байтового счётчика во время <code>fork()</code> заставляет ядро копировать блок в 2 МБ (усиление копирования в 512 раз по сравнению с 4 КБ), вызывая мгновенный скачок задержки и лавинный OOM.</p>

      <div class="widget-card" id="cowSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор fork() Copy-on-Write, OOM и окна потери данных (RPO)</div>
            <div class="widget-subtitle">Проверьте, переживёт ли ваш инстанс Redis/Valkey ночной BGSAVE или переписывание AOF</div>
          </div>
          <span class="badge badge-accent">Memory &amp; Persistence Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="cowPresets">
            <button type="button" class="preset-btn active" data-preset="safe">Безопасный кэш (55% RAM)</button>
            <button type="button" class="preset-btn" data-preset="oom">Перегруженный узел + запись</button>
            <button type="button" class="preset-btn" data-preset="thp">Включённый THP (катастрофа)</button>
            <button type="button" class="preset-btn" data-preset="strict">Строгий AOF always</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Занято данными в Redis (от доступной RAM сервера)</span>
                <span class="calc-field-val" id="cowFillVal">55% (35 ГБ из 64)</span>
              </span>
              <input type="range" id="cowFillInput" min="25" max="90" step="5" value="55" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Интенсивность записи во время fork (изменённых ключей/с)</span>
                <span class="calc-field-val" id="cowWriteVal">15k write/s</span>
              </span>
              <input type="range" id="cowWriteInput" min="1" max="80" step="1" value="15" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Длительность сохранения снимка на диск (сек)</span>
                <span class="calc-field-val" id="cowDurVal">25 с</span>
              </span>
              <input type="range" id="cowDurInput" min="5" max="90" step="5" value="25" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Режим THP и fsync (0=THP off/everysec, 1=THP on, 2=AOF always)</span>
                <span class="calc-field-val" id="cowModeVal">THP off · AOF everysec</span>
              </span>
              <input type="range" id="cowModeInput" min="0" max="2" step="1" value="0" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Пиковое потребление RAM</div>
              <div class="metric-value" id="cowPeakRam">72%</div>
              <div class="metric-hint" id="cowPeakHint">База + CoW + фрагментация</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Задержка самого вызова fork()</div>
              <div class="metric-value" id="cowForkMs">18 мс</div>
              <div class="metric-hint" id="cowForkHint">Копирование таблицы страниц</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Окно потери данных (RPO)</div>
              <div class="metric-value" id="cowRpo">до 1–2 с</div>
              <div class="metric-hint" id="cowRpoHint">При внезапном отказе питания</div>
            </div>
          </div>

          <div class="bar-rows" id="cowBars"></div>
          <div class="calc-verdict" id="cowVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="frag-eviction-ha">Фрагментация памяти, политики eviction и выбор HA</h2>
      <p>Даже без <code>fork()</code> память в Redis может расти при неизменном числе ключей. Метрика <code>mem_fragmentation_ratio = used_memory_rss / used_memory</code> показывает отношение реальной памяти, выданной процессом ОС (<code>jemalloc</code>), к объёму логических данных. Норма лежит в коридоре <strong>1.03–1.3</strong>. Если значение выше <strong>1.5</strong>, страницы памяти стали «швейцарским сыром» из-за постоянного создания и удаления ключей разного размера (лечится включением <code>activedefrag yes</code>). Если соотношение упало <strong>ниже 1.0</strong> — процесс начал вытесняться в swap на диск, и задержка p99 пробивает секунды.</p>
      <p>Вторая критическая настройка — <code>maxmemory-policy</code>. Если оставить дефолт <code>noeviction</code> на кэше, при заполнении памяти любая команда <code>SET</code> вернёт ошибку, а сессии пользователей перестанут создаваться. Для чистого кэша стандартом стали <code>allkeys-lru</code> или <code>allkeys-lfu</code> (LFU лучше переживает одноразовые прогоны сканеров, сохраняя реально частые ключи). Для смешанного инстанса, где часть ключей без TTL — постоянные настройки, а часть с TTL — кэш, используют <code>volatile-lfu</code>.</p>

      <div class="widget-card" id="redisModesWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Выбор схемы сохранности и отказоустойчивости</div>
            <div class="widget-subtitle">Сравнение RDB, AOF, Sentinel и Redis Cluster по гарантиям и операционным рискам</div>
          </div>
          <span class="badge badge-violet">Persistence &amp; HA</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="rdb">RDB + AOF Hybrid</button>
            <button type="button" class="tab-btn" data-tab="sentinel">Redis Sentinel</button>
            <button type="button" class="tab-btn" data-tab="cluster">Redis Cluster (16 384 слота)</button>
          </div>

          <div class="tab-panel active" data-panel="rdb">
            <p><strong>Гибридный режим (<code>aof-use-rdb-preamble yes</code> + <code>appendfsync everysec</code>):</strong> промышленный стандарт для персистентного Redis. База пишет компактный RDB-заголовок при перезаписи лога (быстрый рестарт за секунды вместо проигрывания гигабайтов текстовых команд) и дописывает свежие команды в AOF с <code>fsync</code> раз в секунду.</p>
            <p><strong>Важный нюанс:</strong> режим <code>appendfsync always</code> снижает пропускную способность в 5–15 раз и всё равно не даёт распределённого кворума, как Raft. Если данные нельзя терять ни на миллисекунду (деньги, заказы), их первичный источник правды должен жить в PostgreSQL/InnoDB, а не в Redis.</p>
          </div>

          <div class="tab-panel" data-panel="sentinel">
            <p><strong>Sentinel (Primary + Replicas + 3/5 узлов Sentinel):</strong> решает отказоустойчивость без шардирования. Когда мастер падает, кворум Sentinel за 5–15 секунд повышает одну из реплик. Подходит, пока весь датасет помещается на один сервер (с запасом под CoW — до ~40–60 ГБ данных на 128 ГБ машине).</p>
            <p><strong>Риск потери записей при failover:</strong> репликация в Redis асинхронна. Команды, подтверждённые старым мастером за последние миллисекунды до сетевого разрыва (split-brain), пропадут после переключения. Частично риск снижают параметры <code>min-replicas-to-write 1</code> и <code>min-replicas-max-lag 5</code>.</p>
          </div>

          <div class="tab-panel" data-panel="cluster">
            <p><strong>Redis Cluster:</strong> делит всё пространство ключей на ровно <strong>16 384 хэш-слота</strong> (<code>CRC16(key) mod 16384</code>) и распределяет их между мастерами (минимум 3 мастера + 3 реплики). Почему именно 16 384? Битовая карта слотов занимает ровно 2 КБ и помещается в каждый gossip-пакет heartbeat без перегрузки сети.</p>
            <p><strong>Ограничение multi-key операций:</strong> команды вроде <code>MGET</code>, <code>SUNION</code> или Lua-скрипты работают только если все ключи лежат в одном слоте. Чтобы принудительно положить связанные ключи на один шард, используют hash tags в фигурных скобках: <code>user:{42}:profile</code> и <code>user:{42}:cart</code> хэшируются только по строке <code>42</code>.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="redis-killers">Пять способов уронить продакшен-Redis одной строчкой</h2>
      <p>Из-за однопоточного ядра Redis не прощает небрежных команд и неконтролируемого роста отдельных ключей. Разберите пять классических инцидентов, чтобы закрыть их ещё на ревью кода.</p>

      <div class="accordion-list" id="redisTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Команда KEYS *, SMEMBERS или HGETALL на миллионном ключе</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p><code>KEYS *</code> пробегает по всей глобальной хэш-таблице за один блокирующий проход. На 20 миллионах ключей это 1–3 секунды полного ступора инстанса: все микросервисы ловят таймауты, а Sentinel может ошибочно решить, что мастер умер, и запустить failover. В продакшене переименовывайте/запрещайте <code>KEYS</code> и <code>FLUSHALL</code> через ACL и используйте итеративные курсоры <code>SCAN</code> / <code>HSCAN</code> / <code>SSCAN</code> малыми батчами.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Big Keys и удаление через DEL вместо UNLINK</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Один ключ размером 200 МБ (например, огромный Hash или JSON-строка) создаёт сразу три проблемы: забивает сетевой канал одного шарда в Cluster, перегревает один узел (hot key) и при удалении через синхронный <code>DEL</code> блокирует главный поток на десятки миллисекунд на освобождение памяти. Для больших структур всегда используйте асинхронный <code>UNLINK</code> и включайте <code>lazyfree-lazy-eviction yes</code> / <code>lazyfree-lazy-expire yes</code>.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Cache Stampede (лавина промахов по одному TTL)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Тысяча воркеров положили горячие ключи в кэш с одинаковым TTL ровно на 1 час. В 14:00:00 ключи протухли одновременно, и 5 000 параллельных запросов пробили кэш напрямую в PostgreSQL, положив основную базу. Защита: случайный разброс TTL (jitter ±15%), мьютекс/singleflight на обновление ключа и ранняя фоновая перезагрузка (probabilistic early expiration).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Отказ от pipelining и N+1 по сети</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если код приложения в цикле делает 500 последовательных <code>GET</code> по 0.4 мс на сетевой RTT, итоговый запрос тормозит на 200 мс при нулевой загрузке Redis. Упаковка тех же команд в <code>MGET</code> или <code>PIPELINE</code> сокращает время до 1–2 мс.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 5. Полная пересинхронизация реплики (Full Resync Storm)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если буфер репликации (<code>repl-backlog-size</code>, дефолт всего 1 МБ!) переполнился во время короткого сетевого моргания, реплика не может догнать мастер инкрементально и запрашивает полную пересинхронизацию: мастер делает тяжёлый <code>fork()</code>, тратит CoW-память и забивает гигабитный канал дампом. В продакшене backlog поднимают до 64–512 МБ в зависимости от скорости записи.</p>
          </div>
        </div>
      </div>

      <div class="callout callout-trap">
        <div class="callout-title">Золотое правило эксплуатации памяти</div>
        <p>Если на инстансе Redis включены RDB или AOF, никогда не выставляйте <code>maxmemory</code> выше 60–65% от физической RAM хоста и обязательно отключайте Transparent Huge Pages на уровне ОС. Иначе первый же пик трафика во время снимка закончится убийством процесса через OOM Killer.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Разберите шесть боевых ситуаций из эксплуатации Redis и Valkey.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит вашего инстанса Redis / Valkey</div>
        <p>Проверьте на вашем стенде (или зафиксируйте как чек-лист для продакшена) пять метрик из <code>INFO memory</code>, <code>INFO persistence</code> и <code>INFO replication</code>: (1) отношение <code>used_memory_rss / used_memory</code>; (2) текущую <code>maxmemory-policy</code>; (3) значение <code>latest_fork_usec</code>; (4) размер <code>repl_backlog_size</code>; (5) отключены ли Transparent Huge Pages (<code>/sys/kernel/mm/transparent_hugepage/enabled</code>). Запишите найденные риски в заметки.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Redis / Valkey Internals &amp; Memory Optimization Documentation</strong> — официальные руководства по кодировкам <code>listpack</code>, настройке <code>jemalloc</code>, <code>activedefrag</code>, ACL и кластеризации на 16 384 слота.</li>
        <li><strong>Salvatore Sanfilippo (antirez) — «Redis Persistence Demystified»</strong> — классический разбор механики RDB, AOF, <code>fork()</code>, <code>fsync</code> и реальных границ надёжности персистентности.</li>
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

    /* 1. Interactive Redis Pipeline SVG */
    const nodeDetails = {
      iothreads: {
        title: 'Сетевые I/O потоки (RESP и TLS)',
        badge: 'Многопоточный ввод-вывод',
        desc: 'Читают TCP-сокеты, расшифровывают TLS и парсят протокол RESP параллельно на нескольких ядрах, разгружая главный поток на трафике от 50k+ RPS.',
        leftLabel: 'Что ускоряют',
        leftVal: 'Пропускную способность по сети и TLS в 2–3× на многоядерных машинах при множестве коротких GET/SET.',
        rightLabel: 'Чего НЕ решают',
        rightVal: 'Не ускоряют тяжёлые Lua-скрипты и O(N)-команды — те всё равно крутятся в одном главном цикле.'
      },
      eventloop: {
        title: 'Главный цикл событий (Single-Threaded Core)',
        badge: '1 ядро · 0 мьютексов',
        desc: 'Выполняет команды строго по одной из готовых буферов. Отсутствие блокировок даёт стабильные 0.1–0.5 мс на точечные операции, пока не прилетит медленная команда.',
        leftLabel: 'Как ловить тормоза',
        leftVal: 'SLOWLOG GET и Latency Monitor (latency-monitor-threshold 5) показывают команды, заморозившие event loop.',
        rightLabel: 'Инженерная гигиена',
        rightVal: 'Запретить KEYS, использовать SCAN, бить большие коллекции на батчи, выносить удаление больших ключей в UNLINK.'
      },
      encodings: {
        title: 'Глобальный dict и адаптивные кодировки',
        badge: 'SDS · listpack · skiplist',
        desc: 'Все ключи лежат в хэш-таблице (при росте рехэширование идёт инкрементально, маленькими шагами). Мелкие структуры упаковываются в плотный listpack без лишних указателей.',
        leftLabel: 'Оптимизация RAM',
        leftVal: 'Объединение миллионов мелких ключей в хэши по 500–1 000 полей в кодировке listpack экономит 60–80% памяти.',
        rightLabel: 'Скрытая деталь',
        rightVal: 'В Redis 7.4+ / Valkey появился TTL на отдельные поля Hash (HEXPIRE), что упростило группировку кэша.'
      },
      jemalloc: {
        title: 'Аллокатор jemalloc, фрагментация и Eviction',
        badge: 'RSS / used_memory',
        desc: 'Управляет выдачей памяти ОС и очисткой при достижении maxmemory. В отличие от классического LRU, Redis использует аппроксимированный LRU/LFU по выборке из 5–10 случайных ключей.',
        leftLabel: 'Диагностика фрагментации',
        leftVal: 'Если mem_fragmentation_ratio > 1.5 — включайте activedefrag. Если < 1.0 — процесс ушёл в swap, срочно добавляйте RAM.',
        rightLabel: 'Выбор политики',
        rightVal: 'allkeys-lfu или allkeys-lru для кэша; noeviction — только если Redis хранит критичные очереди/состояния с мониторингом памяти.'
      },
      forkcow: {
        title: 'Системный вызов fork() и Copy-on-Write',
        badge: 'Главный источник OOM',
        desc: 'Создаёт дочерний процесс для записи RDB или переписывания AOF. Сам вызов fork() синхронно копирует таблицы страниц (~0.5–1 мс на 1 ГБ RAM), после чего записи в родитель дублируют изменённые страницы.',
        leftLabel: 'Опасность THP',
        leftVal: 'Transparent Huge Pages увеличивают страницу с 4 КБ до 2 МБ: любое мелкое изменение ключа копирует 2 МБ и вызывает скачки latency и OOM.',
        rightLabel: 'Запас памяти',
        rightVal: 'Для узлов с включённой персистентностью держите maxmemory в пределах 55–65% от RAM сервера.'
      },
      aofrepl: {
        title: 'Журнал AOF и асинхронная репликация',
        badge: 'everysec · async repl',
        desc: 'AOF дописывает каждую мутирующую команду на диск (в режиме everysec — fsync раз в секунду в фоновом потоке). Реплики получают поток команд асинхронно.',
        leftLabel: 'RPO на практике',
        leftVal: 'При падении мастера возможна потеря последних ~1–2 секунд записей (AOF everysec) или буфера недолетевшей репликации.',
        rightLabel: 'Защита от Full Resync',
        rightVal: 'Увеличивайте repl-backlog-size с дефолтного 1 МБ до 64–512 МБ, чтобы короткий сбой сети не вызывал новый fork().'
      }
    };

    const inspectorEl = rootEl.querySelector('#redisInspector');
    const svgNodes = rootEl.querySelectorAll('#redisArchWidget .svg-node');

    function selectNode(nodeKey) {
      const data = nodeDetails[nodeKey] || nodeDetails.iothreads;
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
    selectNode('iothreads');

    /* 2. CoW & Persistence Risk Simulator */
    const presets = {
      safe: { fill: 55, write: 15, dur: 25, mode: 0 },
      oom: { fill: 80, write: 45, dur: 45, mode: 0 },
      thp: { fill: 60, write: 25, dur: 30, mode: 1 },
      strict: { fill: 50, write: 12, dur: 20, mode: 2 }
    };

    const fillInput = rootEl.querySelector('#cowFillInput');
    const writeInput = rootEl.querySelector('#cowWriteInput');
    const durInput = rootEl.querySelector('#cowDurInput');
    const modeInput = rootEl.querySelector('#cowModeInput');

    const fillVal = rootEl.querySelector('#cowFillVal');
    const writeVal = rootEl.querySelector('#cowWriteVal');
    const durVal = rootEl.querySelector('#cowDurVal');
    const modeVal = rootEl.querySelector('#cowModeVal');

    const peakRamEl = rootEl.querySelector('#cowPeakRam');
    const peakHintEl = rootEl.querySelector('#cowPeakHint');
    const forkMsEl = rootEl.querySelector('#cowForkMs');
    const forkHintEl = rootEl.querySelector('#cowForkHint');
    const rpoEl = rootEl.querySelector('#cowRpo');
    const rpoHintEl = rootEl.querySelector('#cowRpoHint');
    const barsEl = rootEl.querySelector('#cowBars');
    const verdictEl = rootEl.querySelector('#cowVerdict');
    const presetBtns = rootEl.querySelectorAll('#cowPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateSim() {
      const fillPct = Number(fillInput.value);
      const writesK = Number(writeInput.value); // thousands writes/sec
      const durSec = Number(durInput.value);
      const mode = Number(modeInput.value);

      const totalRamGb = 64;
      const usedGb = Math.round((totalRamGb * fillPct) / 100);
      const fragOverheadPct = 8; // jemalloc typical baseline

      fillVal.textContent = `${fillPct}% (${usedGb} ГБ из ${totalRamGb})`;
      writeVal.textContent = `${writesK}k write/s`;
      durVal.textContent = `${durSec} с`;

      const modeLabels = [
        'THP off · AOF everysec',
        'THP ON (2 МБ стр.) · AOF everysec',
        'THP off · AOF always'
      ];
      modeVal.textContent = modeLabels[mode] || modeLabels[0];

      // CoW touched fraction during fork
      const thpMultiplier = mode === 1 ? 3.2 : 1.0;
      const totalTouches = writesK * 1000 * durSec;
      // Probability a page gets dirtied (bounded by dataset size)
      const pagesEstimate = (usedGb * 1024 * 256) / thpMultiplier;
      const dirtyFraction = 1 - Math.exp(-totalTouches / Math.max(1, pagesEstimate * 2.4));
      const cowPct = Math.round(fillPct * clamp(dirtyFraction, 0.04, 0.92));

      const peakPct = Math.round(fillPct + fragOverheadPct + cowPct);
      const forkPauseMs = Math.round(usedGb * (mode === 1 ? 1.4 : 0.55));

      peakRamEl.textContent = `${peakPct}%`;
      peakHintEl.textContent =
        peakPct >= 98
          ? 'Критично: Linux OOM Killer убьёт процесс'
          : peakPct >= 85
          ? 'Опасно близко к пределу (риск swap)'
          : `Запас ~${Math.max(0, 100 - peakPct)}% RAM на хосте`;

      forkMsEl.textContent = `${forkPauseMs} мс`;
      forkHintEl.textContent =
        forkPauseMs >= 35
          ? 'Заметный спайк p99 при каждом старте снимка'
          : 'Приемлемая пауза копирования page tables';

      if (mode === 2) {
        rpoEl.textContent = '~0 (1 ком.)';
        rpoHintEl.textContent = 'Ценой падения TPS в 5–10× на fsync';
      } else {
        rpoEl.textContent = 'до 1–2 с';
        rpoHintEl.textContent = 'Окно AOF everysec / async repl';
      }

      const memSafety = clamp(100 - Math.max(0, peakPct - 55) * 2.1, 5, 98);
      const latencyStability = clamp(
        Math.round(94 - forkPauseMs * 0.9 - (mode === 1 ? 35 : 0) - (mode === 2 ? 42 : 0)),
        10,
        96
      );
      const durabilityScore = mode === 2 ? 92 : 76;

      const metrics = [
        { name: 'Запас от OOM при fork()', score: Math.round(memSafety), note: `пик ${peakPct}% RAM` },
        { name: 'Стабильность p99 latency', score: latencyStability, note: mode === 2 ? 'тормозит fsync' : `fork ~${forkPauseMs} мс` },
        { name: 'Сохранность при сбое узла', score: durabilityScore, note: mode === 2 ? 'AOF always' : 'AOF everysec' }
      ];

      barsEl.innerHTML = metrics
        .map((m) => {
          const cls = m.score >= 70 ? 'bar-fill-ok' : m.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${m.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${m.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${m.score}/100 · ${m.note}</span>
            </div>
          `;
        })
        .join('');

      let msg = '';
      if (peakPct >= 98) {
        msg = `<strong>Высокий риск OOM Killer!</strong> Суммарно данные (${fillPct}%), фрагментация (~${fragOverheadPct}%) и Copy-on-Write (+${cowPct}%) требуют ${peakPct}% памяти. ${mode === 1 ? 'Отключите Transparent Huge Pages немедленно, ' : ''}снизьте <code>maxmemory</code> до 55–60% или разбейте данные на шарды.`;
      } else if (mode === 1) {
        msg = `<strong>Включённый THP создаёт скрытую мину:</strong> страницы по 2 МБ раздули CoW до +${cowPct}% RAM и увеличили паузу <code>fork()</code> до ~${forkPauseMs} мс. Отключите THP в ОС (<code>never</code>) до выхода в прод.`;
      } else if (mode === 2) {
        msg = `<strong>Режим AOF always</strong> снижает окно потери данных почти до нуля, но жёсткий <code>fsync</code> на каждую команду режет пропускную способность в 5–10×. Для финансовых транзакций лучше хранить состояние в PostgreSQL, а Redis оставить в <code>everysec</code>.`;
      } else if (peakPct >= 85) {
        msg = `<strong>Запас на грани:</strong> пик ${peakPct}% RAM оставляет мало места ОС и сетевым буферам. При росте записи на 30% или долгом снимке сервер начнёт свопиться. Пора шардировать или увеличивать инстанс.`;
      } else {
        msg = `<strong>Здоровая конфигурация:</strong> пик ${peakPct}% RAM спокойно укладывается в хост (база ${fillPct}% + CoW ~${cowPct}%), THP выключен, пауза <code>fork()</code> ~${forkPauseMs} мс не нарушит SLA.`;
      }
      verdictEl.innerHTML = msg;
    }

    [fillInput, writeInput, durInput, modeInput].forEach((inp) => {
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
        fillInput.value = p.fill;
        writeInput.value = p.write;
        durInput.value = p.dur;
        modeInput.value = p.mode;
        updateSim();
      });
    });
    updateSim();

    /* 3. Tabs */
    const tabBtns = rootEl.querySelectorAll('#redisModesWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#redisModesWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#redisTraps .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 5. Quiz (6 questions, evenly distributed answers: 0, 2, 3, 1, 2, 0) */
    const quizData = [
      {
        q: '1. На сервере с 64 ГБ RAM запущен Redis с maxmemory 52 ГБ. Каждую ночь в 03:00 при запуске BGSAVE процесс убивает Linux OOM Killer. Что произошло?',
        options: [
          'При fork() активные записи приложения вызывают Copy-on-Write дублирование страниц памяти, и суммарный расход RAM превышает 64 ГБ.',
          'Команда BGSAVE загружает с диска старый дамп целиком в оперативную память перед записью нового.',
          'При BGSAVE отключается политика maxmemory-policy, и клиенты успевают записать 20 ГБ новых данных.',
          'Аллокатор jemalloc очищает всю память только после перезагрузки сервера.'
        ],
        answer: 0,
        explanation: '52 ГБ (81% RAM) не оставляют запаса под Copy-on-Write во время сохранения RDB. При активной записи память быстро уходит за 64 ГБ, и ядро убивает самый крупный процесс.'
      },
      {
        q: '2. Зачем в продакшене для Redis и Valkey обязательно отключают Transparent Huge Pages (THP) в Linux?',
        options: [
          'THP запрещает использовать больше 4 ГБ памяти на один процесс.',
          'THP отключает сетевые I/O потоки и переводит сокеты в блокирующий режим.',
          'При включённом THP страница памяти увеличивается с 4 КБ до 2 МБ, из-за чего мелкие записи во время fork() вызывают огромное копирование CoW и скачки задержки.',
          'THP ломает вычисление контрольной суммы CRC16 в Redis Cluster.'
        ],
        answer: 2,
        explanation: 'Изменение 16 байт во время BGSAVE при включённом THP заставляет ядро копировать страницу в 2 МБ вместо 4 КБ (в 512 раз больше памяти и CPU).'
      },
      {
        q: '3. Команда хочет выполнить атомарную операцию MGET над ключами user:42:profile и user:42:balance в Redis Cluster, но получает ошибку CROSSSLOT. Как исправить имена ключей?',
        options: [
          'Увеличить число слотов в кластере с 16 384 до 65 536.',
          'Заменить MGET на команду KEYS user:42:*.',
          'Включить режим appendfsync always на всех узлах кластера.',
          'Обернуть общую часть ключа в фигурные скобки (hash tag): user:{42}:profile и user:{42}:balance, чтобы оба ключа попали в один слот.'
        ],
        answer: 3,
        explanation: 'Redis Cluster вычисляет CRC16 только по подстроке внутри первых фигурных скобок {42}, гарантируя размещение связанных ключей на одном шарде.'
      },
      {
        q: '4. В мониторинге Redis метрика mem_fragmentation_ratio внезапно упала до 0.78, а p99 вырос с 0.8 мс до 95 мс. О чём говорит значение меньше 1.0?',
        options: [
          'Включилась суперэффективная компрессия listpack, и память сжалась на 22%.',
          'Физической RAM не хватило, и часть памяти процесса Redis вытеснена операционной системой в swap на диск.',
          'В базе накопились протухшие ключи с TTL, которые ещё не удалены.',
          'I/O потоки перестали сбрасывать сетевые буферы.'
        ],
        answer: 1,
        explanation: 'RSS меньше used_memory означает, что ОС сбросила часть страниц памяти Redis в дисковый swap. Любое чтение вытесненного ключа блокирует однопоточный event loop на миллисекунды.'
      },
      {
        q: '5. Нужно удалить ключ big_session_hash, в котором случайно скопилось 4 миллиона полей (~350 МБ), не останавливая продакшен. Какую команду выбрать?',
        options: [
          'Выполнить синхронный DEL big_session_hash — он работает за O(1).',
          'Перезапустить мастер Redis с флагом FLUSHDB.',
          'Использовать асинхронный UNLINK big_session_hash (или поэтапно удалять поля через HSCAN + HDEL), чтобы освобождение памяти прошло в фоновом потоке.',
          'Установить на ключ TTL в 1 секунду без включения lazyfree.'
        ],
        answer: 2,
        explanation: 'DEL для коллекции из миллионов элементов имеет сложность O(M) и блокирует главный поток. UNLINK мгновенно отвязывает ключ из словаря и освобождает память в фоновом потоке.'
      },
      {
        q: '6. После падения мастера Redis Sentinel за 8 секунд переключил трафик на реплику, но часть заказов, подтверждённых в последние 300 мс, исчезла. Почему это произошло?',
        options: [
          'Репликация в Redis асинхронна: мастер подтверждает запись клиенту до того, как команда долетела и применилась на реплике.',
          'Sentinel при переключении всегда откатывает базу к последнему RDB-снимку.',
          'После повышения реплики политика allkeys-lru удаляет самые свежие ключи.',
          'Реплики в Redis получают данные только раз в минуту по таймеру.'
        ],
        answer: 0,
        explanation: 'Асинхронная репликация — фундаментальное свойство Redis Sentinel и Cluster. Поэтому финансовые и транзакционные данные нельзя хранить с Redis как единственным источником правды.'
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
