window.DB_LESSONS['19-redis-vs-valkey-dragonfly-memcached'] = {
  lead: 'После лицензионного раскола 2024 года «просто поставь Redis» перестало быть автоматическим ответом. В 2026 на одном поле конкурируют открытый Valkey под крылом Linux Foundation, проприетарно-AGPL Redis 8, многопоточный Dragonfly на shared-nothing и ветеран Memcached. Разбираем внутреннюю архитектуру, память, ядра CPU и миграцию без простоя.',
  html: `
    <section class="lesson-section">
      <h2 id="license-split">Раскол 2024–2026: как появился Valkey и что изменилось в Redis 8</h2>
      <p>В марте 2024 года компания Redis Inc. перевела исходный код Redis с открытой лицензии BSD-3-Clause на двойную source-available лицензию RSALv2 / SSPLv1. Формально целью были облачные провайдеры, перепродававшие managed Redis, но удар задел дистрибутивы Linux, корпоративных юристов и всю открытую инфраструктуру.</p>
      <p>Ответ индустрии оказался мгновенным: уже через неделю AWS, Google Cloud, Oracle, Ericsson и Snap создали под управлением Linux Foundation форк <strong>Valkey</strong> на базе последней BSD-версии Redis 7.2.4, забрав с собой большую часть ключевых мейнтейнеров кода. В 2025 году Redis Inc. отреагировала на отток пользователей и выпустила Redis 8 с добавлением лицензии AGPLv3 (рядом с RSALv2/SSPL) и встроенными модулями (JSON, Search, TimeSeries, Bloom).</p>
      <p>К 2026 году ландшафт устоялся. <strong>Valkey 8/9</strong> стал де-факто стандартным open-source выбором в AWS ElastiCache, GCP Memorystore, Kubernetes-чартах и новых инсталляциях: он полностью совместим по протоколу RESP, сохранил BSD-3 и самостоятельно развивает многопоточный ввод-вывод, компактные хэш-таблицы и оптимизацию CPU. Redis 8 остаётся сильным продуктом там, где критична коммерческая поддержка Redis Enterprise и экосистема Redis Query Engine, если юристов устраивает AGPLv3 или платная лицензия.</p>
    </section>

    <section class="lesson-section">
      <h2 id="threading-duel">Три модели многопоточности и памяти на одном сервере</h2>
      <p>Настоящая инженерная дуэль сегодня идёт не только вокруг лицензий, но и вокруг того, как кэш утилизирует современный сервер на 32–64 ядра и 256 ГБ RAM. У четырёх конкурентов три принципиально разные архитектуры.</p>
      <p>Кликните по узлам на схеме ниже, чтобы сравнить работу ядер, хэш-таблиц и снимков диска в Valkey/Redis, Dragonfly и Memcached.</p>

      <div class="widget-card" id="cacheDuelWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Архитектура ядер и памяти: Valkey/Redis vs Dragonfly vs Memcached</div>
            <div class="widget-subtitle">Кликните по любому блоку, чтобы увидеть плюсы, потолок RPS и слабые места</div>
          </div>
          <span class="badge badge-cobalt">Core &amp; Memory Architecture</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Сравнение архитектуры потоков и памяти Valkey/Redis, Dragonfly и Memcached">
              <defs>
                <marker id="cacheDuelArrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="236" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">VALKEY / REDIS</text>

              <rect x="266" y="14" width="246" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="280" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">DRAGONFLY (C++)</text>

              <rect x="528" y="14" width="238" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="542" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">MEMCACHED</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="132" y1="118" x2="132" y2="152" marker-end="url(#cacheDuelArrow)" />
                <line class="svg-arrow" x1="389" y1="118" x2="389" y2="152" marker-end="url(#cacheDuelArrow)" />
                <line class="svg-arrow" x1="647" y1="118" x2="647" y2="152" marker-end="url(#cacheDuelArrow)" />
              </g>

              <g class="svg-node active" data-node="valkey_cpu" tabindex="0">
                <rect x="30" y="54" width="204" height="62" rx="10" />
                <text class="node-label" x="132" y="81" text-anchor="middle">1 Core + Async I/O Threads</text>
                <text class="node-sub" x="132" y="100" text-anchor="middle">до ~1M RPS (Valkey 8/9)</text>
              </g>

              <g class="svg-node" data-node="valkey_mem" tabindex="0">
                <rect x="30" y="154" width="204" height="64" rx="10" />
                <text class="node-label" x="132" y="182" text-anchor="middle">Dict / Hashtable + fork()</text>
                <text class="node-sub" x="132" y="201" text-anchor="middle">CoW RAM + кластер для ядер</text>
              </g>

              <g class="svg-node" data-node="df_cpu" tabindex="0">
                <rect x="282" y="54" width="214" height="62" rx="10" />
                <text class="node-label" x="389" y="81" text-anchor="middle">Shared-Nothing + Fibers</text>
                <text class="node-sub" x="389" y="100" text-anchor="middle">io_uring · все ядра 1 узла</text>
              </g>

              <g class="svg-node" data-node="df_mem" tabindex="0">
                <rect x="282" y="154" width="214" height="64" rx="10" />
                <text class="node-label" x="389" y="182" text-anchor="middle">Dash Table + Forkless Snap</text>
                <text class="node-sub" x="389" y="201" text-anchor="middle">без CoW скачка · -30% RAM</text>
              </g>

              <g class="svg-node" data-node="mc_cpu" tabindex="0">
                <rect x="544" y="54" width="206" height="62" rx="10" />
                <text class="node-label" x="647" y="81" text-anchor="middle">Multi-Thread + Fine Locks</text>
                <text class="node-sub" x="647" y="100" text-anchor="middle">простой KV · до ~1–2M RPS</text>
              </g>

              <g class="svg-node" data-node="mc_mem" tabindex="0">
                <rect x="544" y="154" width="206" height="64" rx="10" />
                <text class="node-label" x="647" y="182" text-anchor="middle">Slab Allocator (классы 1 МБ)</text>
                <text class="node-sub" x="647" y="201" text-anchor="middle">нет фрагментации · нет диска</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="cacheDuelInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="dragonfly-and-memcached">Чем берут Dragonfly и ветеран Memcached</h2>
      <p><strong>Dragonfly</strong> переосмыслил кэш под серверы с 16–64 ядрами и Linux <code>io_uring</code>. Вместо того чтобы поднимать 16 процессов Valkey в кластере на одной машине и бороться с <code>CROSSSLOT</code>, Dragonfly запускает один процесс, разбивая пространство ключей между потоками по принципу <strong>shared-nothing</strong> (как ScyllaDB): каждый поток владеет своим фрагментом ключей без глобальных блокировок. Для координации multi-key транзакций (<code>MGET</code>, <code>MULTI/EXEC</code>, Lua) используется лёгкий алгоритм распределённых транзакций VLL прямо внутри процесса через файберы.</p>
      <p>Два инженерных преимущества Dragonfly в памяти ощущаются сразу на больших объёмах (100+ ГБ):</p>
      <ul>
        <li><strong>Dash Table вместо классической dict:</strong> открытая сегментная хэш-таблица снижает накладные расходы на указатели примерно на 25–35% и избавляет от удвоения таблицы во время рехэширования.</li>
        <li><strong>Forkless Snapshotting:</strong> снимки RDB делаются в фоновых файберах через версию бакетов без системного <code>fork()</code>. На узле со 128 ГБ RAM вы можете безопасно занять 105–110 ГБ данными, не оставляя 40% памяти пустыми под Copy-on-Write.</li>
      </ul>
      <p>Обратная сторона Dragonfly — лицензия <strong>BSL 1.1</strong> (переходит в Apache 2.0 с задержкой 5 лет), более молодой код и меньшая проверенность в редких краевых сценариях вроде сложного Redis Cluster resharding или специфических модулей.</p>
      <p><strong>Memcached</strong> многие списывают со счетов напрасно. Он умеет хранить только плоские ключ-значение (без ZSET, Streams, Lua и персистентности), зато делает это с минимальной сложностью. Его <strong>Slab Allocator</strong> заранее нарезает память на 1-мегабайтные страницы и делит их на классы чанков (96 Б, 120 Б, 152 Б, ... до 1 МБ). Память не фрагментируется годами, все ядра сервера работают из коробки, а простая клиентская схема консистентного хэширования (или прокси вроде Mcrouter, как в Meta) позволяет держать тысячи узлов кэша без gossip-протоколов и ребалансировки слотов.</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Параметр</th>
              <th>Valkey 8/9</th>
              <th>Redis 8</th>
              <th>Dragonfly</th>
              <th>Memcached</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Лицензия (2026)</strong></td>
              <td class="mono">BSD-3-Clause (чистый OSS)</td>
              <td class="mono">RSALv2 / SSPL / AGPLv3</td>
              <td class="mono">BSL 1.1 (source-available)</td>
              <td class="mono">BSD-3-Clause (чистый OSS)</td>
            </tr>
            <tr>
              <td><strong>Утилизация ядер (1 узел)</strong></td>
              <td class="mono">1 ядро команд + I/O потоки</td>
              <td class="mono">1 ядро команд + I/O потоки</td>
              <td class="mono">Все ядра (shared-nothing)</td>
              <td class="mono">Все ядра (fine locks)</td>
            </tr>
            <tr>
              <td><strong>Структуры данных</strong></td>
              <td class="mono">Полные (Hash, ZSET, Streams, HLL)</td>
              <td class="mono">Полные + встроенные Search/JSON/Vector</td>
              <td class="mono">Полные (совместим с Redis + Memcached API)</td>
              <td class="mono">Только плоские KV (до 1 МБ)</td>
            </tr>
            <tr>
              <td><strong>Снимки и CoW-риск</strong></td>
              <td class="mono">fork() + CoW (нужен запас RAM)</td>
              <td class="mono">fork() + CoW (нужен запас RAM)</td>
              <td class="mono">Forkless (без скачка CoW)</td>
              <td class="mono">Нет диска (чистый кэш)</td>
            </tr>
            <tr>
              <td><strong>Горизонтальный кластер</strong></td>
              <td class="mono">Зрелый (16 384 слота)</td>
              <td class="mono">Зрелый (Cluster / Enterprise)</td>
              <td class="mono">Вертикальный 1 узел до 1 ТБ; кластер моложе</td>
              <td class="mono">Клиентский хэш (без кластера)</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="sizing-simulator">Симулятор: выбор и сайзинг кэш-кластера</h2>
      <p>Задайте целевой RPS, объём данных, число ядер на сервере и требования к структурам данных или персистентности. Симулятор посчитает нужное количество шардов, реальный расход RAM с учётом CoW/накладных расходов и покажет, кто выигрывает на вашем профиле.</p>

      <div class="widget-card" id="cacheSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Сайзинг-симулятор: Valkey vs Redis 8 vs Dragonfly vs Memcached</div>
            <div class="widget-subtitle">Оценка узлов, запаса RAM под fork() и итоговой пригодности под нагрузку</div>
          </div>
          <span class="badge badge-accent">In-Memory Duel Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="cachePresets">
            <button type="button" class="preset-btn active" data-preset="standard">Типовой веб-продукт (80k RPS)</button>
            <button type="button" class="preset-btn" data-preset="vertical">Жирный кэш на 1 сервере (600k RPS)</button>
            <button type="button" class="preset-btn" data-preset="purecache">Чистый HTML/API кэш (400k RPS)</button>
            <button type="button" class="preset-btn" data-preset="searchmod">Нужны JSON + Secondary Index</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Целевой трафик (тыс. RPS)</span>
                <span class="calc-field-val" id="cRpsVal">80k RPS</span>
              </span>
              <input type="range" id="cRpsInput" min="20" max="1200" step="20" value="80" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Чистый объём данных (ГБ)</span>
                <span class="calc-field-val" id="cDataVal">40 ГБ</span>
              </span>
              <input type="range" id="cDataInput" min="5" max="400" step="5" value="40" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Ядер CPU на одном сервере</span>
                <span class="calc-field-val" id="cCoresVal">16 vCPU</span>
              </span>
              <input type="range" id="cCoresInput" min="4" max="64" step="4" value="16" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Требования (0=KV кэш, 1=Структуры+RDB, 2=Search/JSON/Vector)</span>
                <span class="calc-field-val" id="cFeatVal">Структуры + RDB/AOF</span>
              </span>
              <input type="range" id="cFeatInput" min="0" max="2" step="1" value="1" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">RAM для Valkey / Redis (1 копия)</div>
              <div class="metric-value" id="cValkeyRam">74 ГБ</div>
              <div class="metric-hint" id="cValkeyHint">Данные + dict + CoW запас</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">RAM для Dragonfly (1 копия)</div>
              <div class="metric-value" id="cDfRam">46 ГБ</div>
              <div class="metric-hint" id="cDfHint">Dash Table + forkless снимки</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Шардов Valkey vs Dragonfly</div>
              <div class="metric-value" id="cShardsPair">1 vs 1</div>
              <div class="metric-hint" id="cShardsHint">По потолку RPS и объёму</div>
            </div>
          </div>

          <div class="bar-rows" id="cBars"></div>
          <div class="calc-verdict" id="cVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="contender-profiles">Честный разбор четырёх претендентов в 2026</h2>
      <p>Переключите вкладки, чтобы увидеть, в каких задачах каждый из четырёх движков остаётся лучшим выбором без оговорок.</p>

      <div class="widget-card" id="fourTabsWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Профили победителей: Valkey, Redis 8, Dragonfly, Memcached</div>
            <div class="widget-subtitle">Операционная зрелость, лицензия и ниша каждого решения</div>
          </div>
          <span class="badge badge-violet">2026 Selection Guide</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="valkey">Valkey (дефолт)</button>
            <button type="button" class="tab-btn" data-tab="redis8">Redis 8</button>
            <button type="button" class="tab-btn" data-tab="dragonfly">Dragonfly</button>
            <button type="button" class="tab-btn" data-tab="memcached">Memcached</button>
          </div>

          <div class="tab-panel active" data-panel="valkey">
            <p><strong>Кому подходит:</strong> 80% всех новых и существующих проектов. Полная совместимость с клиентами Redis (Go, Python, Java, Node.js), чистая BSD-3 лицензия без юридических споров, поддержка всех крупных облаков и быстрые релизы Valkey 8/9 (многопоточный I/O даёт до ~1M RPS на инстанс в синтетике и 250–400k RPS в реальном трафике).</p>
            <p><strong>Минусы:</strong> для масштабирования за пределы одного ядра команд всё равно нужен Valkey Cluster со всеми ограничениями multi-key и слотов, плюс остаётся запас RAM под <code>fork()</code>.</p>
          </div>

          <div class="tab-panel" data-panel="redis8">
            <p><strong>Кому подходит:</strong> командам, которые используют встроенные модули (RediSearch, RedisJSON, TimeSeries, Bloom, векторный поиск) в одном сервере или покупают Redis Enterprise с active-active CRDT между регионами.</p>
            <p><strong>Минусы:</strong> лицензионные условия (AGPLv3 для open-source сборки или коммерческая лицензия для закрытого SaaS) требуют согласования с юристами; в AWS/GCP управляемый Redis постепенно вытеснен Valkey.</p>
          </div>

          <div class="tab-panel" data-panel="dragonfly">
            <p><strong>Кому подходит:</strong> командам с 100–600 ГБ горячих данных и 300k–1M+ RPS, которые устали администрировать 12–24 шарда Redis Cluster, бороться с <code>CROSSSLOT</code> и переплачивать за двойную RAM под CoW. Один мощный сервер Dragonfly (+ реплика) часто заменяет целый кластер Redis с экономией 40–60% облачного счёта.</p>
            <p><strong>Минусы:</strong> лицензия BSL 1.1; меньше многолетнего боевого опыта в нетипичных сценариях; требует современного ядра Linux (5.10+ для максимального эффекта <code>io_uring</code>).</p>
          </div>

          <div class="tab-panel" data-panel="memcached">
            <p><strong>Кому подходит:</strong> чистый эфемерный кэш поверх БД (карточки товаров, сессии, фрагменты API) на высокой многопоточной нагрузке, где не нужны структуры данных, списки и сохранение на диск.</p>
            <p><strong>Минусы:</strong> нет ZSET, Hash, Streams, pub/sub и персистентности; жёсткий лимит размера значения (1 МБ по умолчанию); при резком изменении распределения размеров значений возможна «кальцификация слэбов» (лечится <code>slab_automove</code>).</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="migration-traps">Миграция с Redis на Valkey без простоя и частые грабли</h2>
      <p>Переезд с Redis 7.0/7.2 на Valkey 8 — одна из самых безопасных миграций в инфраструктуре, поскольку на уровне протокола репликации и формата RDB они совместимы. Вы подключаете Valkey как реплику к живому мастеру Redis (<code>REPLICAOF old-redis 6379</code>), ждёте завершения синхронизации, переключаете клиентский трафик (через Sentinel или смену DNS/балансировщика) и повышаете Valkey до мастера (<code>REPLICAOF NO ONE</code>). Откат или переезд на Redis 8.x сложнее из-за новых версий RDB-формата.</p>

      <div class="accordion-list" id="cacheTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Слэб-кальцификация (Slab Calcification) в Memcached</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>В начале недели приложение кэшировало объекты по 2 КБ, и Memcached отдал 90% памяти под слэб-класс 2 КБ. После релиза размер карточек вырос до 8 КБ: новые ключи попадают в тесный класс 8 КБ и вытесняются через секунду, хотя класс 2 КБ стоит почти пустой. Включайте <code>slab_automove=1</code> (в современных версиях включён по умолчанию) и следите за статистикой <code>evictions</code> по каждому слэб-классу.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Переезд с Redis 7.4/8.0 на Valkey через репликацию</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Репликация «вживую» идеально работает с Redis 6.x / 7.0 / 7.2 на Valkey 7.2 / 8.x. Но если вы уже обновились до Redis 7.4 или Redis 8 с новыми типами команд и версией RDB, Valkey отклонит RDB-поток мастера. В этом случае миграция идёт через двойную запись (dual-write), инструмент вроде RIOT/redis-shake или холодный прогрев нового кластера кэша.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Ожидание, что Dragonfly ускорит плохие клиенты с N+1</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если один HTTP-запрос последовательно шлёт 300 команд <code>GET</code> по сети с RTT 0.4 мс, смена Valkey на многопоточный Dragonfly не снизит время ответа со 120 мс до 5 мс — все 120 мс съедает сетевой пинг. Dragonfly решает потолок CPU сервера и проблему памяти <code>fork()</code>, а не сетевой N+1 в коде.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Использование кэша без TTL как «бесплатной БД»</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Какой бы движок вы ни выбрали (Valkey, Dragonfly или Memcached), если смешать в одном инстансе невытесняемые бизнес-состояния (rate limits, блокировки, очереди) и горячий кэш каталога, в один день кэш вытеснит важные ключи или упрётся в OOM. Разносите кэш и stateful-структуры по разным инстансам с разными <code>maxmemory-policy</code>.</p>
          </div>
        </div>
      </div>

      <div class="callout callout-note">
        <div class="callout-title">Короткое правило выбора на 2026 год</div>
        <p>По умолчанию берите <strong>Valkey</strong> (открытый стандарт, минимальный риск). Переходите на <strong>Dragonfly</strong>, если упёрлись в 10+ шардов Redis Cluster или в стоимость RAM под <code>fork()</code> на 100+ ГБ данных. Выбирайте <strong>Memcached</strong> для сверхпростого многопоточного кэша без структур и диска. Оставайтесь на <strong>Redis 8</strong>, если вам критичны встроенные модули Search/JSON или коммерческий Enterprise с активной мультирегиональной репликацией.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте, насколько точно вы выбираете между Valkey, Redis 8, Dragonfly и Memcached под реальные ограничения.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит вашего кэш-слоя</div>
        <p>Оцените ваш текущий кэш в заметках по четырём пунктам: (1) какая версия и лицензия Redis/Valkey/Memcached работает в проде сейчас; (2) используете ли вы специфические структуры данных (ZSET, Streams, Lua, RediSearch) или 95% команд — простые <code>GET</code>/<code>SET</code>; (3) сколько шардов держит кластер и какую долю RAM вы держите в резерве под <code>fork()</code>; (4) имеет ли смысл план плавного переезда на Valkey 8 или консолидации кластера в Dragonfly.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Linux Foundation — Valkey Technical Roadmap &amp; Architecture</strong> — развитие асинхронных I/O потоков, новой компактной хэш-таблицы и совместимости в Valkey 8/9.</li>
        <li><strong>DragonflyDB Architecture Paper — Shared-Nothing &amp; Dash Hashing</strong> — подробный разбор файберов, <code>io_uring</code>, Dash Table и forkless-снимков памяти.</li>
        <li><strong>Meta Engineering — «Scaling Memcache at Facebook» (NSDI 2013)</strong> — классическая статья о том, как простой многопоточный кэш масштабируется до миллиардов запросов в секунду.</li>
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

    /* 1. Interactive Architecture Duel SVG */
    const nodeDetails = {
      valkey_cpu: {
        title: 'Valkey / Redis: 1 ядро исполнения + асинхронные I/O потоки',
        badge: 'BSD-3 (Valkey) · RESP',
        desc: 'Сетевые потоки парсят RESP и снимают нагрузку с TLS, а команды над данными идут строго последовательно на одном ядре. В Valkey 8+ переписанный асинхронный I/O заметно поднял потолок одного узла.',
        leftLabel: 'Сильная сторона',
        leftVal: 'Максимальная экосистема клиентов, предсказуемость, простая семантика Lua-скриптов и полная поддержка всех облаков.',
        rightLabel: 'Потолок одного процесса',
        rightVal: 'Сложные команды (ZSET, Lua, крупные Hash) упираются в 1 ядро CPU — дальше нужен Cluster из нескольких процессов/узлов.'
      },
      valkey_mem: {
        title: 'Хэш-таблица dict + снимки через fork()',
        badge: 'Запас 35–45% RAM',
        desc: 'Глобальная хэш-таблица требует ~60–96 Б метаданных на ключ. Для RDB и AOF rewrite вызывается fork(), который при активной записи дублирует изменённые страницы (Copy-on-Write).',
        leftLabel: 'Улучшения Valkey 8/9',
        leftVal: 'Уменьшенные метаданные ключей и оптимизация памяти под слоты кластера сокращают оверхед на 10–25% по сравнению со старым Redis 7.0.',
        rightLabel: 'Главная цена',
        rightVal: 'На 200 ГБ данных приходится держать ~320–360 ГБ RAM (плюс реплики) ради безопасности при BGSAVE.'
      },
      df_cpu: {
        title: 'Dragonfly: Shared-Nothing Thread-per-Core + Fibers',
        badge: 'C++ · io_uring · Все ядра',
        desc: 'Каждый поток привязан к своему ядру CPU и владеет собственной партицией ключей без общих мьютексов. Асинхронные файберы поверх io_uring позволяют одному узлу на 32–64 ядрах выдавать миллионы RPS.',
        leftLabel: 'Сильная сторона',
        leftVal: 'Один узел заменяет 10–20 шардов Redis Cluster без возни с hash tags и ошибками CROSSSLOT.',
        rightLabel: 'Ограничения',
        rightVal: 'Лицензия BSL 1.1; требует современного Linux-ядра; более молодой проект, чем Redis/Valkey.'
      },
      df_mem: {
        title: 'Dash Table и Forkless Snapshotting',
        badge: '-30% RAM · нет CoW',
        desc: 'Сегментная хэш-таблица Dash экономит память на указателях и растёт сегментами без глобального рехэша. Снимки RDB делаются версионированием бакетов без fork().',
        leftLabel: 'Экономия на железе',
        leftVal: 'Можно безопасно утилизировать 80–85% физической RAM сервера даже при регулярных бэкапах под плотной записью.',
        rightLabel: 'Совместимость',
        rightVal: 'Говорит сразу на двух протоколах: Redis (RESP) и Memcached, упрощая миграцию существующих приложений.'
      },
      mc_cpu: {
        title: 'Memcached: многопоточность с тонкими блокировками',
        badge: 'BSD-3 · Простой KV',
        desc: 'Изначально написан многопоточным. Легко масштабируется на 16–32 ядра для простых операций GET/SET/INCR, без Lua-скриптов, транзакций и репликации.',
        leftLabel: 'Когда незаменим',
        leftVal: 'Массовый кэш простых объектов (HTML, JSON-карточки, ответы БД), где потеря узла не страшна и решается клиентским хэшированием.',
        rightLabel: 'Чего нет вообще',
        rightVal: 'Никаких списков, сортированных множеств, потоков, pub/sub и встроенной репликации/диска.'
      },
      mc_mem: {
        title: 'Slab Allocator в Memcached',
        badge: '0% фрагментации',
        desc: 'Память заранее делится на страницы по 1 МБ, разбитые на классы чанков фиксированного размера. Удаление и вставка не фрагментируют кучу даже за месяцы аптайма.',
        leftLabel: 'Плюс в эксплуатации',
        leftVal: 'Стабильное потребление памяти без сюрпризов RSS и без пауз на дефрагментацию или fork().',
        rightLabel: 'Подводный камень',
        rightVal: 'Жёсткий лимит 1 МБ на элемент по умолчанию и риск slab calcification при резкой смене размера объектов (нужен slab_automove).'
      }
    };

    const inspectorEl = rootEl.querySelector('#cacheDuelInspector');
    const svgNodes = rootEl.querySelectorAll('#cacheDuelWidget .svg-node');

    function selectNode(nodeKey) {
      const data = nodeDetails[nodeKey] || nodeDetails.valkey_cpu;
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
    selectNode('valkey_cpu');

    /* 2. Sizing & Contender Simulator */
    const presets = {
      standard: { rps: 80, data: 40, cores: 16, feat: 1 },
      vertical: { rps: 600, data: 180, cores: 32, feat: 1 },
      purecache: { rps: 400, data: 120, cores: 32, feat: 0 },
      searchmod: { rps: 120, data: 60, cores: 16, feat: 2 }
    };

    const rpsInput = rootEl.querySelector('#cRpsInput');
    const dataInput = rootEl.querySelector('#cDataInput');
    const coresInput = rootEl.querySelector('#cCoresInput');
    const featInput = rootEl.querySelector('#cFeatInput');

    const rpsVal = rootEl.querySelector('#cRpsVal');
    const dataVal = rootEl.querySelector('#cDataVal');
    const coresVal = rootEl.querySelector('#cCoresVal');
    const featVal = rootEl.querySelector('#cFeatVal');

    const valkeyRamEl = rootEl.querySelector('#cValkeyRam');
    const valkeyHintEl = rootEl.querySelector('#cValkeyHint');
    const dfRamEl = rootEl.querySelector('#cDfRam');
    const dfHintEl = rootEl.querySelector('#cDfHint');
    const shardsPairEl = rootEl.querySelector('#cShardsPair');
    const shardsHintEl = rootEl.querySelector('#cShardsHint');
    const barsEl = rootEl.querySelector('#cBars');
    const verdictEl = rootEl.querySelector('#cVerdict');
    const presetBtns = rootEl.querySelectorAll('#cachePresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateSim() {
      const rps = Number(rpsInput.value); // thousands
      const dataGb = Number(dataInput.value);
      const cores = Number(coresInput.value);
      const feat = Number(featInput.value);

      rpsVal.textContent = `${rps}k RPS`;
      dataVal.textContent = `${dataGb} ГБ`;
      coresVal.textContent = `${cores} vCPU`;

      const featLabels = [
        'Чистый KV кэш (без диска)',
        'Структуры (ZSET/Hash) + RDB',
        'Search / JSON / Vector модули'
      ];
      featVal.textContent = featLabels[feat] || featLabels[1];

      // RAM sizing (1 primary copy)
      const needPersist = feat >= 1;
      const valkeyRam = Math.round(dataGb * 1.25 * (needPersist ? 1.48 : 1.15));
      const dfRam = Math.round(dataGb * 1.02 * (needPersist ? 1.15 : 1.08));

      // Shards needed
      const valkeyNodeRpsCap = Math.min(280, 120 + cores * 4); // realistic prod cap with I/O threads
      const valkeyShards = Math.max(1, Math.ceil(rps / valkeyNodeRpsCap), Math.ceil(valkeyRam / 96));

      const dfNodeRpsCap = cores * 45; // shared-nothing ~45k RPS per core realistic
      const dfShards = Math.max(1, Math.ceil(rps / dfNodeRpsCap), Math.ceil(dfRam / 320));

      valkeyRamEl.textContent = `${valkeyRam} ГБ`;
      valkeyHintEl.textContent = needPersist ? 'Включая dict и ~48% запас под fork()' : 'Данные + dict + фрагментация';

      dfRamEl.textContent = `${dfRam} ГБ`;
      dfHintEl.textContent = `Экономия ~${Math.max(0, valkeyRam - dfRam)} ГБ (Dash + forkless)`;

      shardsPairEl.textContent = `${valkeyShards} vs ${dfShards}`;
      shardsHintEl.textContent =
        valkeyShards > 1 && dfShards === 1
          ? `Dragonfly держит нагрузку на 1 узле вместо ${valkeyShards} шардов`
          : 'Число первичных шардов без реплик';

      // Scores
      const valkeyScore = clamp(
        Math.round(92 - (valkeyShards > 4 ? (valkeyShards - 4) * 5 : 0) - (feat === 2 ? 28 : 0) - (dataGb > 200 ? 10 : 0)),
        25,
        96
      );
      const redis8Score = clamp(
        Math.round(78 + (feat === 2 ? 18 : -4) - (valkeyShards > 4 ? (valkeyShards - 4) * 5 : 0)),
        25,
        96
      );
      const dfScore = clamp(
        Math.round(74 + (valkeyShards >= 3 && dfShards === 1 ? 18 : 0) + (dataGb >= 100 && needPersist ? 10 : 0) - (feat === 2 ? 16 : 0) - (cores < 8 ? 14 : 0)),
        22,
        96
      );
      const mcScore = clamp(
        Math.round(feat === 0 ? 86 + (rps >= 250 ? 8 : 0) + (cores >= 16 ? 3 : 0) : 14),
        10,
        97
      );

      const engines = [
        { name: 'Valkey 8/9 (BSD-3)', score: valkeyScore, note: `${valkeyShards} ${pluralRu(valkeyShards, ['шард', 'шарда', 'шардов'])} · ${valkeyRam} ГБ` },
        { name: 'Dragonfly (Shared-Nothing)', score: dfScore, note: `${dfShards} ${pluralRu(dfShards, ['узел', 'узла', 'узлов'])} · ${dfRam} ГБ` },
        { name: 'Redis 8 (Модули / AGPL)', score: redis8Score, note: feat === 2 ? 'Search + JSON' : 'AGPL / Enterprise' },
        { name: 'Memcached (Slab KV)', score: mcScore, note: feat === 0 ? 'все ядра · 0 frag' : 'нет структур/диска' }
      ];

      barsEl.innerHTML = engines
        .map((e) => {
          const cls = e.score >= 72 ? 'bar-fill-ok' : e.score >= 48 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${e.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${e.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${e.score}/100 · ${e.note}</span>
            </div>
          `;
        })
        .join('');

      const sorted = [...engines].sort((a, b) => b.score - a.score);
      const win = sorted[0];
      let text = '';
      if (win.name.startsWith('Memcached')) {
        text = `Лидирует <strong>Memcached</strong>: для чистого KV-кэша на ${rps}k RPS без структур данных и диска многопоточность и slab-аллокатор дают максимальную простоту и нулевую фрагментацию (альтернатива — Valkey, если завтра появятся Hash/ZSET).`;
      } else if (win.name.startsWith('Redis 8')) {
        text = `Лидирует <strong>Redis 8</strong>: встроенные модули Search, JSON и векторный поиск позволяют не поднимать отдельную поисковую базу. Заранее согласуйте лицензию AGPLv3 или Redis Enterprise с юристами.`;
      } else if (win.name.startsWith('Dragonfly')) {
        text = `Лидирует <strong>Dragonfly</strong>: при ${rps}k RPS и ${dataGb} ГБ на ${cores}-ядерном сервере он заменяет ${valkeyShards} ${pluralRu(valkeyShards, ['шард', 'шарда', 'шардов'])} Valkey одним узлом и экономит ~${Math.max(0, valkeyRam - dfRam)} ГБ RAM за счёт Dash Table и forkless-снимков.`;
      } else {
        text = `Лидирует <strong>Valkey 8/9</strong>: на таком объёме (${dataGb} ГБ, ${rps}k RPS) чистая BSD-3 лицензия, зрелый тулинг и полная совместимость с экосистемой Redis перевешивают выигрыш от перехода на альтернативные движки.`;
      }
      verdictEl.innerHTML = text;
    }

    [rpsInput, dataInput, coresInput, featInput].forEach((inp) => {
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
        rpsInput.value = p.rps;
        dataInput.value = p.data;
        coresInput.value = p.cores;
        featInput.value = p.feat;
        updateSim();
      });
    });
    updateSim();

    /* 3. Tabs */
    const tabBtns = rootEl.querySelectorAll('#fourTabsWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#fourTabsWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#cacheTraps .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 5. Quiz (6 questions, evenly distributed answers: 3, 1, 0, 2, 3, 1) */
    const quizData = [
      {
        q: '1. Почему в 2024–2026 годах крупные облака (AWS, Google Cloud) и многие компании массово перевели managed-кэши с Redis на Valkey?',
        options: [
          'Redis перестал поддерживать Linux и перешёл только на Windows.',
          'Valkey отказался от протокола RESP в пользу SQL-запросов.',
          'Redis удалил из движка поддержку строк и хэшей.',
          'Redis Inc. сменила BSD-3 на source-available лицензии (RSALv2/SSPL, позже с опцией AGPLv3), а Valkey сохранил открытую BSD-3 под управлением Linux Foundation и полную совместимость с Redis 7.2.'
        ],
        answer: 3,
        explanation: 'Лицензионный раскол стал главным драйвером: Valkey забрал основную массу коммиттеров, сохранил BSD-3 и обеспечил безболезненный переход с Redis 7.2.'
      },
      {
        q: '2. За счёт каких двух механизмов Dragonfly экономит 30–50% памяти по сравнению с Redis/Valkey при включённых RDB-снимках?',
        options: [
          'Хранит все ключи только на NVMe SSD, вообще не используя RAM.',
          'Использует компактную хэш-таблицу Dash Table и делает снимки без fork() (Forkless Snapshotting), избавляясь от резерва памяти под Copy-on-Write.',
          'Автоматически удаляет 40% самых старых ключей перед каждым снимком.',
          'Переводит все строки в 7-битную кодировку ASCII.'
        ],
        answer: 1,
        explanation: 'Dash Table снижает накладные расходы на структуру ключей, а отсутствие fork() убирает необходимость оставлять 35–45% RAM пустыми ради защиты от CoW OOM.'
      },
      {
        q: '3. Команда держит 12 шардов Redis Cluster ради 500k RPS и 160 ГБ горячих данных, но страдает от ошибок CROSSSLOT и высокой цены облачных инстансов. Какую альтернативу стоит рассмотреть в первую очередь?',
        options: [
          'Консолидация на один мощный многоядерный сервер Dragonfly (+ реплика) с shared-nothing архитектурой.',
          'Переход на PostgreSQL с синхронной репликацией в три региона.',
          'Запуск 12 шардов Memcached с хранением Sorted Sets и Streams.',
          'Отключение всех I/O потоков и переход на один узел Redis 6.'
        ],
        answer: 0,
        explanation: 'Именно на 100–500 ГБ и сотнях тысяч RPS вертикальный Dragonfly на одном 32–64-ядерном хосте снимает боль кластерных слотов и сокращает бюджет на железо.'
      },
      {
        q: '4. В продакшене работает Redis 7.2.4, нужно перейти на Valkey 8 без простоя (zero downtime). Какой самый надёжный путь?',
        options: [
          'Остановить Redis, вручную переконвертировать файлы AOF в CSV и залить в Valkey.',
          'Удалить все ключи в Redis и перезапустить микросервисы с новым адресом.',
          'Подключить узел Valkey 8 как реплику к живому мастеру Redis 7.2 (REPLICAOF), дождаться синхронизации, переключить трафик и сделать REPLICAOF NO ONE.',
          'Запустить оба процесса на одном TCP-порту 6379 на одном сервере.'
        ],
        answer: 2,
        explanation: 'Valkey 8 обратно совместим по протоколу репликации и формату RDB с Redis 7.2, поэтому живая репликация и переключение мастера проходят с минимальной паузой.'
      },
      {
        q: '5. В каком сценарии Memcached в 2026 году всё ещё остаётся сильнее Valkey и Redis?',
        options: [
          'Хранение распределённых очередей сообщений с подтверждением доставки (Streams).',
          'Построение игровых лидербордов на 50 миллионов игроков с диапазонами по рангу.',
          'Персистентное хранилище конфигураций, переживающее полную перезагрузку дата-центра.',
          'Высоконагруженный эфемерный KV-кэш плоских объектов до 1 МБ на многоядерных серверах, где важны нулевая фрагментация (slab allocator) и простота эксплуатации.'
        ],
        answer: 3,
        explanation: 'Slab-аллокатор, простая многопоточность и отсутствие дискового состояния делают Memcached отличным чистым кэшем там, где не нужны сложные типы данных.'
      },
      {
        q: '6. После обновления сервиса в Memcached резко выросли вытеснения (evictions) свежих ключей, хотя общая память заполнена лишь на 60%. Что случилось?',
        options: [
          'Memcached автоматически уменьшил лимит памяти вдвое после рестарта клиента.',
          'Произошла кальцификация слэбов (slab calcification): новый размер объектов попал в узкий слэб-класс, а свободная память осталась закреплена за старым размером чанков.',
          'Закончились 16 384 хэш-слота в кластере Memcached.',
          'Включился процесс fork() для сохранения RDB-снимка.'
        ],
        answer: 1,
        explanation: 'Память в Memcached закрепляется за слэб-классами (1 МБ страницами). При смене размера объектов нужен механизм slab_automove, перераспределяющий страницы между классами.'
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
