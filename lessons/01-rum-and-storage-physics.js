window.DB_LESSONS['01-rum-and-storage-physics'] = {
  lead: 'Любой спор «PostgreSQL против ScyllaDB» или «ClickHouse против Snowflake» упирается в одни и те же ограничения железа: цену случайного чтения с диска, объём RAM и три оси RUM-гипотезы. Разбираем физику хранилищ, чтобы отличать реальные инженерные плюсы от маркетинга вендоров.',
  html: `
    <section class="lesson-section">
      <h2 id="hardware-reality">Куда уходит миллисекунда: физика от сокета до NVMe</h2>
      <p>На диаграммах в докладах база данных выглядит как аккуратный цилиндр с подписью «100k RPS». В реальности каждый запрос проходит цепочку из сети, планировщика ОС, буферов памяти и флеш-контроллера SSD. Между самым быстрым и самым медленным звеном этой цепочки лежат пять порядков величины: обращение к кэшу процессора занимает около 1–15 наносекунд, чтение из RAM — ~100 нс, а случайное чтение страницы с NVMe SSD — уже 50–150 микросекунд (в облачном сетевом диске вроде AWS gp3 — 500–1500 мкс).</p>
      <p>Из этой разницы вытекает первое правило выбора СУБД: <strong>база быстра ровно настолько, насколько её структуры данных согласованы с тем, как работает память и диск</strong>. Пока горячий рабочий набор помещается в RAM, почти любая база выглядит блестяще. Как только индекс или таблица вываливаются за пределы оперативной памяти, на первый план выходят структура страниц, порядок записи на диск и стоимость одного промаха кэша.</p>
      <p>Кликните по узлам пути запроса на схеме ниже (или выберите их с клавиатуры), чтобы увидеть реальные задержки, узкие места и то, как разные классы баз обходят эти ограничения.</p>

      <div class="widget-card" id="storagePathWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Путь запроса в СУБД: от TCP-пакета до флеш-памяти</div>
            <div class="widget-subtitle">Кликните по любому слою, чтобы открыть задержки и архитектурные различия между БД</div>
          </div>
          <span class="badge badge-cobalt">Latency &amp; I/O Map</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 248" role="img" aria-label="Путь запроса через пулер соединений, память СУБД, WAL, NVMe и репликацию">
              <defs>
                <marker id="dbArrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="236" height="220" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">СЕТЬ И КОНКУРЕНТНОСТЬ</text>

              <rect x="266" y="14" width="246" height="220" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="280" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ПАМЯТЬ (RAM / КЭШ)</text>

              <rect x="528" y="14" width="238" height="220" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="542" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ДИСК И НАДЁЖНОСТЬ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="132" y1="116" x2="132" y2="146" marker-end="url(#dbArrow)" />
                <line class="svg-arrow" x1="234" y1="180" x2="282" y2="86" marker-end="url(#dbArrow)" />
                <line class="svg-arrow" x1="389" y1="118" x2="389" y2="146" marker-end="url(#dbArrow)" />
                <line class="svg-arrow" x1="496" y1="84" x2="544" y2="84" marker-end="url(#dbArrow)" />
                <line class="svg-arrow" x1="496" y1="180" x2="544" y2="180" marker-end="url(#dbArrow)" />
              </g>

              <g class="svg-node active" data-node="network" tabindex="0">
                <rect x="30" y="52" width="204" height="62" rx="10" />
                <text class="node-label" x="132" y="79" text-anchor="middle">TCP-сеть и парсинг</text>
                <text class="node-sub" x="132" y="98" text-anchor="middle">0.2–1.5 мс в одном AZ</text>
              </g>

              <g class="svg-node" data-node="pooler" tabindex="0">
                <rect x="30" y="148" width="204" height="64" rx="10" />
                <text class="node-label" x="132" y="176" text-anchor="middle">Пулер и воркеры БД</text>
                <text class="node-sub" x="132" y="195" text-anchor="middle">процессы vs потоки vs cores</text>
              </g>

              <g class="svg-node" data-node="buffer" tabindex="0">
                <rect x="284" y="52" width="210" height="64" rx="10" />
                <text class="node-label" x="389" y="80" text-anchor="middle">Buffer Pool / MemTable</text>
                <text class="node-sub" x="389" y="99" text-anchor="middle">~100 нс RAM · hit ratio</text>
              </g>

              <g class="svg-node" data-node="pagecache" tabindex="0">
                <rect x="284" y="148" width="210" height="64" rx="10" />
                <text class="node-label" x="389" y="176" text-anchor="middle">OS Page Cache / Direct IO</text>
                <text class="node-sub" x="389" y="195" text-anchor="middle">двойное кэширование vs O_DIRECT</text>
              </g>

              <g class="svg-node" data-node="wal" tabindex="0">
                <rect x="546" y="52" width="204" height="64" rx="10" />
                <text class="node-label" x="648" y="80" text-anchor="middle">WAL + fsync / Реплика</text>
                <text class="node-sub" x="648" y="99" text-anchor="middle">seq write · 0.3–3 мс commit</text>
              </g>

              <g class="svg-node" data-node="nvme" tabindex="0">
                <rect x="546" y="148" width="204" height="64" rx="10" />
                <text class="node-label" x="648" y="176" text-anchor="middle">Файлы данных (NVMe)</text>
                <text class="node-sub" x="648" y="195" text-anchor="middle">50–150 мкс локально / 1 мс EBS</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="pathInspector"></div>
        </div>
      </div>

      <div class="callout callout-note">
        <div class="callout-title">Локальный NVMe против сетевого диска в облаке</div>
        <p>Инженеры часто переносят бенчмарки с ноутбука на облачный инстанс с сетевым томом (EBS gp3, Ceph, Persistent Disk) и удивляются падению скорости в 5–10 раз. Локальный NVMe даёт сотни тысяч IOPS при задержке ~80 мкс, тогда как базовый сетевой том в облаке часто ограничен 3 000–16 000 IOPS и задержкой 0.6–1.5 мс на каждый промах кэша. В таких условиях выигрывает та база, которая делает меньше случайных походов на диск.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="rum-conjecture">RUM-гипотеза: три оси, которые нельзя победить одновременно</h2>
      <p>В 2016 году исследователи Гарварда (Manos Athanassoulis, Stratos Idreos и коллеги) сформулировали <strong>RUM-гипотезу</strong> для структур доступа к данным. Любой движок хранения балансирует между тремя видами накладных расходов:</p>
      <ul>
        <li><strong>Read Overhead (R — усиление чтения):</strong> сколько лишних байтов и страниц приходится прочитать с диска или из памяти, чтобы получить нужную запись. Если вы читаете 200 байт клиента, а база вытаскивает 3 страницы B-Tree по 8 КБ (24 КБ), усиление чтения превышает 100×.</li>
        <li><strong>Update Overhead (U — усиление записи):</strong> сколько байтов реально записывается на диск при изменении одного поля. В B-Tree изменение 16 байт перезаписывает всю страницу 8–16 КБ плюс запись в WAL (иногда с полной копией страницы — Full Page Write). В LSM-дереве данные сначала дописываются последовательно, но потом многократно переписываются во время фонового слияния (compaction).</li>
        <li><strong>Memory / Space Overhead (M — усиление пространства):</strong> сколько места на диске и в RAM занимает структура поверх чистых пользовательских данных. Индексы, пустое место внутри страниц (30–40% в фрагментированном B-Tree), старые версии строк MVCC, Bloom-фильтры и граф связей HNSW легко раздувают базу в 2–6 раз.</li>
      </ul>
      <p>Смысл RUM-гипотезы жёсткий: <strong>уменьшая любые две величины, вы неизбежно платите третьей</strong>. Поэтому не бывает «базы, которая быстрее всех на запись, быстрее всех на чтение и занимает меньше всех места». Каждый популярный класс СУБД — это осознанная ставка на две оси из трёх.</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Класс движка</th>
              <th>Типовые базы</th>
              <th>Усиление чтения (R)</th>
              <th>Усиление записи (U)</th>
              <th>Память / место (M)</th>
              <th>За что платят</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>B+Tree (in-place / heap)</strong></td>
              <td>PostgreSQL, MySQL InnoDB, SQLite, MongoDB WiredTiger</td>
              <td class="mono">Низкое–среднее (3–4 страницы)</td>
              <td class="mono">Высокое (случайный I/O, 10–30×)</td>
              <td class="mono">Среднее (1.5–2.5× из-за пустот и MVCC)</td>
              <td>Случайные перезаписи страниц и фрагментация при высокой скорости вставок.</td>
            </tr>
            <tr>
              <td><strong>LSM-Tree (log-structured)</strong></td>
              <td>ScyllaDB, Cassandra, RocksDB, Pebble (CockroachDB), TiKV</td>
              <td class="mono">Среднее–высокое (несколько уровней SSTable)</td>
              <td class="mono">Низкое на приёме, 10–40× в фоне (compaction)</td>
              <td class="mono">Низкое (плотное сжатие уровней)</td>
              <td>Фоновый compaction отбирает CPU и I/O, создавая скачки хвоста p99.</td>
            </tr>
            <tr>
              <td><strong>Columnar (MergeTree / Parquet)</strong></td>
              <td>ClickHouse, DuckDB, StarRocks, Apache Doris, Snowflake</td>
              <td class="mono">Минимальное на сканах колонок, высокое на 1 строке</td>
              <td class="mono">Высокое на мелких вставках и UPDATE</td>
              <td class="mono">Очень низкое (сжатие 5–20×)</td>
              <td>Точечные <code>UPDATE</code> и <code>DELETE</code> дороги; вставки нужны батчами.</td>
            </tr>
            <tr>
              <td><strong>In-Memory Hash / Skiplist</strong></td>
              <td>Valkey, Redis, Dragonfly, Memcached</td>
              <td class="mono">Минимальное (1 переход в RAM)</td>
              <td class="mono">Минимальное (RAM + seq AOF)</td>
              <td class="mono">Очень высокое (всё в дорогой RAM, 1.5–3×)</td>
              <td>Стоимость 1 ТБ RAM в десятки раз выше 1 ТБ NVMe; жёсткий потолок объёма.</td>
            </tr>
            <tr>
              <td><strong>Inverted Index / HNSW</strong></td>
              <td>Elasticsearch, OpenSearch, ParadeDB, Qdrant, Milvus, pgvector</td>
              <td class="mono">Низкое для поиска по словам / векторам</td>
              <td class="mono">Высокое (перестройка сегментов / графа)</td>
              <td class="mono">Высокое (индекс часто больше исходных данных)</td>
              <td>Огромный расход RAM (особенно HNSW и JVM-куча) и задержка видимости записей.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="rum-lab">Лаборатория: движок под вашим профилем нагрузки</h2>
      <p>Посмотрите, как меняется расклад между четырьмя фундаментальными движками при смене характера трафика. Выберите один из готовых сценариев продакшена или подвиньте ползунки вручную: модель пересчитает давление на кэш, усиление записи, ожидаемый p99 и покажет, какой класс БД выигрывает на этом профиле.</p>

      <div class="widget-card" id="rumSimulatorWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор «Движок под нагрузкой»</div>
            <div class="widget-subtitle">Оценка пригодности B+Tree, LSM-Tree, Columnar и In-Memory KV по профилю трафика</div>
          </div>
          <span class="badge badge-accent">RUM Trade-off Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="simPresets">
            <button type="button" class="preset-btn active" data-preset="fintech">Финтех OLTP</button>
            <button type="button" class="preset-btn" data-preset="iot">Телеметрия / IoT</button>
            <button type="button" class="preset-btn" data-preset="olap">BI-аналитика событий</button>
            <button type="button" class="preset-btn" data-preset="cache">Горячий кэш / сессии</button>
            <button type="button" class="preset-btn" data-preset="saas">B2B SaaS с отчётами</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля операций записи (INSERT / UPDATE)</span>
                <span class="calc-field-val" id="writeRatioVal">30%</span>
              </span>
              <input type="range" id="writeRatioInput" min="0" max="95" step="5" value="30" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля аналитических сканов (GROUP BY / диапазоны)</span>
                <span class="calc-field-val" id="scanRatioVal">10%</span>
              </span>
              <input type="range" id="scanRatioInput" min="0" max="90" step="5" value="10" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Отношение рабочего набора к объёму RAM</span>
                <span class="calc-field-val" id="ramRatioVal">1.2×</span>
              </span>
              <input type="range" id="ramRatioInput" min="2" max="80" step="2" value="12" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Средний размер записи (байт)</span>
                <span class="calc-field-val" id="rowSizeVal">512 Б</span>
              </span>
              <input type="range" id="rowSizeInput" min="128" max="4096" step="128" value="512" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Оценка попаданий в RAM</div>
              <div class="metric-value" id="simHitRate">88%</div>
              <div class="metric-hint" id="simHitHint">Рабочий набор почти в памяти</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Усиление записи (B-Tree 8 КБ)</div>
              <div class="metric-value" id="simWriteAmp">16×</div>
              <div class="metric-hint" id="simWriteAmpHint">Страница + WAL при UPDATE</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Главный ограничитель</div>
              <div class="metric-value" id="simBottleneck">IOPS / Locks</div>
              <div class="metric-hint" id="simBottleneckHint">Узкое место на этом профиле</div>
            </div>
          </div>

          <div class="bar-rows" id="simEngineBars"></div>
          <div class="calc-verdict" id="simVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="vendor-benchmarks">Как читать чужие бенчмарки и не купить «убийцу PostgreSQL»</h2>
      <p>Каждый месяц в ленте появляется статья с графиком: «Наша новая база X обгоняет PostgreSQL / Elastic / ClickHouse в 12 раз». Почти всегда цифры на графике формально не сфальсифицированы — автор просто подобрал условия теста так, чтобы скрыть слабую ось своего движка по RUM.</p>
      <p>Разберите четыре классические ловушки. После этого вы сможете за две минуты проверить любой громкий бенчмарк до того, как тащить новую базу в свой RFC.</p>

      <div class="accordion-list" id="benchmarkTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Весь тестовый датасет полностью поместился в RAM</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>На сервере 128 ГБ оперативной памяти, а тестовая база весит 20 ГБ. После первых 30 секунд прогрева диск вообще перестаёт участвовать в чтениях. В таком режиме вы измеряете парсер протокола и планировщик потоков, а не движок хранения. Стоит вырасти данным до 300 ГБ — и лидер с красивого графика может просесть в 15 раз из-за случайных чтений с диска или нехватки места под HNSW/индексы.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Сравнение разных гарантий сохранности (fsync и репликация)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Одна база коммитит транзакцию строго через <code>fsync</code> в WAL и синхронную реплику, а конкурент в тесте подтверждает запись сразу после попадания в буфер памяти (асинхронный сброс раз в секунду). Разница по TPS легко достигает 5–10×. Всегда проверяйте настройки durability: <code>synchronous_commit</code>, <code>innodb_flush_log_at_trx_commit</code>, <code>writeConcern: majority</code>, <code>fsync</code> в AOF.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Слишком короткий прогон до старта фоновой работы</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Тест длится 3–5 минут. За это время LSM-движок ещё не накопил нижние уровни для тяжёлого compaction, а PostgreSQL ещё не раздул таблицу настолько, чтобы autovacuum начал бороться с основным трафиком за IOPS. Настоящая картина p99 проявляется на прогоне от 1–4 часов под устойчивой нагрузкой, когда фон работает на полную мощность.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Игнорирование «налога на вторую БД»</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Даже если специализированная база быстрее на 40% в изолированном запросе, её появление в архитектуре добавляет CDC или Outbox, мониторинг, бэкапы, мажорные обновления, онколл-компетенции команды и риск рассинхрона данных с основной БД. На уровне Staff+ побеждает решение с лучшим соотношением <em>инженерной пользы к стоимости эксплуатации</em>, а не с максимальным пиковым числом в бенчмарке.</p>
          </div>
        </div>
      </div>

      <div class="callout callout-trap">
        <div class="callout-title">Правило проверки перед выбором конкурента</div>
        <p>Прежде чем добавлять вторую БД рядом с PostgreSQL, ответьте письменно на один вопрос: <strong>какая физическая причина делает задачу невыполнимой в текущей базе на горизонте 18–24 месяцев?</strong> Если ответ звучит как «новая база современнее» или «у конкурентов в блоге так», почти наверняка вы покупаете лишнюю операционную сложность.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="rfc-levels">Как выбирают базу данных на разных грейдах</h2>
      <p>На техническом интервью и на архитектурном ревью (RFC) по одному лишь способу аргументации выбора БД сразу виден инженерный уровень автора. Переключите вкладки ниже, чтобы сравнить рассуждения по одной и той же задаче: хранение каталога, заказов и истории событий маркетплейса.</p>

      <div class="widget-card" id="levelsTabsWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Аргументация выбора БД в RFC: Middle vs Senior vs Staff+</div>
            <div class="widget-subtitle">Один и тот же продукт — три глубины инженерного анализа</div>
          </div>
          <span class="badge badge-violet">L4 → L5 → L6</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="l4">Middle (L4)</button>
            <button type="button" class="tab-btn" data-tab="l5">Senior (L5)</button>
            <button type="button" class="tab-btn" data-tab="l6">Staff+ (L6)</button>
          </div>

          <div class="tab-panel active" data-panel="l4">
            <p><strong>Подход:</strong> выбирает БД по ярлыку категории и привычке.</p>
            <p>«Для заказов возьмём PostgreSQL, для товаров — MongoDB (у них разные атрибуты), для поиска — Elasticsearch, для кэша — Redis, для аналитики — ClickHouse». На схеме сразу пять разных баз ещё до запуска MVP.</p>
            <p><strong>Чего не хватает:</strong> нет цифр нагрузки, не посчитан объём рабочего набора, не продумана синхронизация между пятью хранилищами и непонятно, кто будет дежурить по всем этим кластерам.</p>
          </div>

          <div class="tab-panel" data-panel="l5">
            <p><strong>Подход:</strong> считает объём, профиль чтения/записи и понимает пределы одного движка.</p>
            <p>«На старте у нас 300k товаров и 2k RPS на чтение, рабочий набор 18 ГБ помещается в RAM. Храним заказы и товары (атрибуты в <code>JSONB + GIN</code>) в одном PostgreSQL, добавляем Valkey для горячих карточек. Отдельную MongoDB не берём — JSONB закрывает задачу без второй БД. Поиск вынесем в OpenSearch или Meilisearch, когда перестанет хватать встроенного полнотекста».</p>
            <p><strong>Сильная сторона:</strong> трезвый баланс простоты и производительности, опора на реальные числа.</p>
          </div>

          <div class="tab-panel" data-panel="l6">
            <p><strong>Подход:</strong> проектирует эволюцию хранилищ, точки слома (exit triggers) и бюджет владения.</p>
            <p>«Стартуем с минимального ядра: PostgreSQL 17 (OLTP + JSONB + ParadeDB/FTS) + Valkey. В RFC фиксируем количественные триггеры разделения: (1) если поток событий кликстрима превысит 20k/s или аналитика начнёт отбирать более 25% IOPS реплики — выносим события через Outbox/CDC в ClickHouse; (2) если каталог вырастет за 5M SKU со сложной морфологией и фасетами — подключаем OpenSearch. Сразу проектируем схему событий так, чтобы переезд прошёл без простоя и без двойной записи из приложения».</p>
            <p><strong>Главное отличие:</strong> видит не только текущую схему, но и стоимость переезда через год.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>В каждом вопросе нужно принять решение под конкретными ограничениями железа и нагрузки. Выбирайте вариант и разбирайте последствия.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: RUM-паспорт вашей текущей базы</div>
        <p>Возьмите основную базу вашего текущего рабочего проекта (или пет-проекта) и запишите в заметки четыре числа: (1) общий объём данных на диске против объёма RAM сервера; (2) соотношение чтений и записей (включая долю <code>UPDATE</code>); (3) текущий cache hit ratio буферного пула; (4) какой запрос сегодня создаёт больше всего I/O или держит самые долгие блокировки. Посмотрите, в какую из трёх осей RUM вы упрётесь первыми при росте трафика в 5×.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Manos Athanassoulis et al. — «Designing Access Methods: The RUM Conjecture» (EDBT 2016)</strong> — оригинальная статья, строго вводящая три оси (Read, Update, Memory) и объясняющая, почему B-Tree, LSM и колоночные движки образуют единое пространство компромиссов.</li>
        <li><strong>Alex Petrov — «Database Internals» (O’Reilly, 2019), главы 1–2</strong> — лучшая инженерная книга по устройству дисковых движков хранения и распределённых БД.</li>
        <li><strong>Martin Kleppmann — «Designing Data-Intensive Applications», глава 3 (Storage and Retrieval)</strong> — классическое введение в сравнение OLTP (B-Tree, LSM) и OLAP (колоночное хранение).</li>
        <li><strong>CMU 15-445 (Andy Pavlo) — Database Systems (лекции про Storage &amp; Buffer Pools)</strong> — открытый курс Университета Карнеги — Меллона о том, как современные СУБД работают с памятью и диском.</li>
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

    /* 1. Interactive Storage Path Diagram */
    const nodeDetails = {
      network: {
        title: 'TCP-сеть, TLS и парсинг протокола',
        badge: '0.2–1.5 мс в одном AZ',
        desc: 'Даже простейший запрос SELECT 1 в локальной сети дата-центра тратит 0.2–0.5 мс на сетевой RTT. Поэтому цикл из 200 мелких запросов (N+1) из кода убивает latency быстрее, чем тяжёлый SQL-запрос.',
        leftLabel: 'Как это обходят БД',
        leftVal: 'SQLite и DuckDB работают внутри процесса приложения (0 мс на сеть). В клиент-серверных БД спасают батчинг, pipelining (Redis/Valkey) и перенос агрегаций в один SQL-запрос.',
        rightLabel: 'Скрытая ловушка',
        rightVal: 'Разнесение приложения и БД в разные зоны доступности (AZ) добавляет 1–2 мс на каждый round-trip, а кросс-регион — 30–120 мс.'
      },
      pooler: {
        title: 'Пулер соединений и модель потоков СУБД',
        badge: 'Конкурентность CPU',
        desc: 'PostgreSQL исторически создаёт отдельный процесс ОС на каждое соединение (~5–10 МБ RAM + переключение контекста), MySQL использует потоки, а ScyllaDB и Dragonfly привязывают один цикл событий к каждому ядру CPU без общих блокировок.',
        leftLabel: 'Что происходит без пулера',
        leftVal: '500 микросервисов с пулом по 20 коннектов дают 10 000 соединений: Postgres тратит больше CPU на переключение контекста и спинлоки, чем на полезную работу.',
        rightLabel: 'Инженерный стандарт',
        rightVal: 'PgBouncer или Odyssey в режиме transaction pooling перед Postgres; для MySQL — ProxySQL; для Scylla/Redis — мультиплексирование и shard-aware драйверы.'
      },
      buffer: {
        title: 'Buffer Pool (B-Tree) и MemTable (LSM)',
        badge: '~100 нс · RAM',
        desc: 'Горячие страницы таблиц и индексов (в Postgres — shared_buffers, в InnoDB — innodb_buffer_pool) живут в оперативной памяти. Пока cache hit ratio выше 99%, база почти не ждёт диск на чтениях.',
        leftLabel: 'Разница движков',
        leftVal: 'В B-Tree буферный пул кэширует фиксированные страницы по 8–16 КБ. В LSM (RocksDB, Scylla) свежие записи сначала летят в отсортированную MemTable в RAM, а чтения кэшируются в Block Cache.',
        rightLabel: 'Типовая авария',
        rightVal: 'Один ночной аналитический запрос без индекса вымывает горячий кэш, и утренний OLTP-трафик внезапно начинает читать каждую страницу с диска.'
      },
      pagecache: {
        title: 'OS Page Cache против Direct I/O (O_DIRECT)',
        badge: 'Кэш ядра ОС',
        desc: 'PostgreSQL и ClickHouse опираются на Page Cache ядра Linux, из-за чего в Postgres страница может лежать одновременно и в shared_buffers, и в кэше ОС. InnoDB и ScyllaDB используют O_DIRECT, управляя памятью и очередями диска напрямую.',
        leftLabel: 'Плюсы и минусы',
        leftVal: 'OS Page Cache прощает ошибки настройки, но плохо понимает семантику СУБД (например, sequential scan вытесняет горячие индексы). Direct I/O даёт предсказуемый p99 и экономит RAM.',
        rightLabel: 'Практический вывод',
        rightVal: 'Для InnoDB выделяют 70–80% RAM под buffer pool; для PostgreSQL обычно оставляют 25–40% под shared_buffers, отдавая остальное кэшу ОС.'
      },
      wal: {
        title: 'Write-Ahead Log (WAL), fsync и репликация',
        badge: '0.3–3 мс на commit',
        desc: 'Чтобы пережить выключение питания без потери подтверждённых транзакций, СУБД сначала последовательно дописывает изменение в журнал (WAL / Redo Log) и вызывает fsync, и только потом в фоне сбрасывает грязные страницы.',
        leftLabel: 'Group Commit',
        leftVal: 'Одиночный fsync на диске ограничен ~1–3 тыс./сек. Чтобы держать 50k TPS, современные БД склеивают десятки параллельных коммитов в один вызов fsync.',
        rightLabel: 'Цена синхронной реплики',
        rightVal: 'Синхронная репликация или кворум Raft (CockroachDB, YugabyteDB, Spanner) добавляют к каждому коммиту сетевой RTT до удалённой зоны.'
      },
      nvme: {
        title: 'Файлы данных на NVMe SSD / облачном диске',
        badge: '50–150 мкс локально',
        desc: 'Даже современные NVMe любят последовательные и крупноблочные операции и резко теряют предсказуемость при хаотичной перезаписи 8 КБ страниц (внутренняя сборка мусора контроллера SSD усиливает запись дополнительно).',
        leftLabel: 'Что читают разные БД',
        leftVal: 'OLTP-база читает по 1–4 страницы (8–64 КБ) на запрос; ClickHouse и DuckDB читают непрерывные колонки по мегабайтам, утилизируя пропускную способность диска до нескольких ГБ/с.',
        rightLabel: 'Облачный нюанс',
        rightVal: 'На сетевых дисках (EBS, Ceph) IOPS и throughput тарифицируются отдельно — дешёвый том с исчерпанным burst-балансом способен уронить продакшен за минуту.'
      }
    };

    const inspectorEl = rootEl.querySelector('#pathInspector');
    const svgNodes = rootEl.querySelectorAll('#storagePathWidget .svg-node');

    function selectNode(nodeKey) {
      const data = nodeDetails[nodeKey] || nodeDetails.network;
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
    selectNode('network');

    /* 2. Interactive RUM Workload Simulator */
    const presets = {
      fintech: { write: 30, scan: 10, ram: 12, row: 512 },
      iot: { write: 85, scan: 25, ram: 44, row: 256 },
      olap: { write: 15, scan: 85, ram: 56, row: 1024 },
      cache: { write: 20, scan: 0, ram: 6, row: 256 },
      saas: { write: 25, scan: 35, ram: 20, row: 1024 }
    };

    const writeInput = rootEl.querySelector('#writeRatioInput');
    const scanInput = rootEl.querySelector('#scanRatioInput');
    const ramInput = rootEl.querySelector('#ramRatioInput');
    const rowInput = rootEl.querySelector('#rowSizeInput');

    const writeVal = rootEl.querySelector('#writeRatioVal');
    const scanVal = rootEl.querySelector('#scanRatioVal');
    const ramVal = rootEl.querySelector('#ramRatioVal');
    const rowVal = rootEl.querySelector('#rowSizeVal');

    const hitRateEl = rootEl.querySelector('#simHitRate');
    const hitHintEl = rootEl.querySelector('#simHitHint');
    const writeAmpEl = rootEl.querySelector('#simWriteAmp');
    const writeAmpHintEl = rootEl.querySelector('#simWriteAmpHint');
    const bottleneckEl = rootEl.querySelector('#simBottleneck');
    const bottleneckHintEl = rootEl.querySelector('#simBottleneckHint');
    const barsEl = rootEl.querySelector('#simEngineBars');
    const verdictEl = rootEl.querySelector('#simVerdict');
    const presetBtns = rootEl.querySelectorAll('#simPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateSimulator() {
      const writePct = Number(writeInput.value);
      const scanPct = Number(scanInput.value);
      const ramRatio = Number(ramInput.value) / 10; // 0.2 .. 8.0
      const rowSize = Number(rowInput.value);

      writeVal.textContent = `${writePct}%`;
      scanVal.textContent = `${scanPct}%`;
      ramVal.textContent = `${ramRatio.toFixed(1)}×`;
      rowVal.textContent = rowSize >= 1024 ? `${(rowSize / 1024).toFixed(1)} КБ` : `${rowSize} Б`;

      // Estimated RAM hit rate (Zipf-like working set decay)
      const hitRate = ramRatio <= 1
        ? clamp(Math.round(99 - ramRatio * 3), 95, 99)
        : clamp(Math.round(100 * Math.pow(1 / ramRatio, 0.58)), 18, 94);

      hitRateEl.textContent = `${hitRate}%`;
      hitHintEl.textContent =
        hitRate >= 95
          ? 'Горячий набор целиком в памяти'
          : hitRate >= 70
          ? 'Часть запросов идёт на SSD'
          : 'Интенсивный дисковый I/O на каждом запросе';

      // B-Tree write amplification on 8 KB page + WAL overhead
      const pageBytes = 8192;
      const rawWriteAmp = Math.max(2, Math.round((pageBytes / rowSize) * 1.35 + (writePct > 60 ? 4 : 1)));
      writeAmpEl.textContent = `${rawWriteAmp}×`;
      writeAmpHintEl.textContent =
        rawWriteAmp >= 20
          ? 'Мелкие UPDATE переписывают целые страницы'
          : 'Умеренная цена перезаписи страниц';

      // Bottleneck diagnosis
      let bottleneck = 'CPU / Планировщик';
      let bottleneckHint = 'Диск почти не нагружен, упор в ядра и сеть';
      if (scanPct >= 55) {
        bottleneck = 'Scan Bandwidth';
        bottleneckHint = 'Нужно читать десятки ГБ колонок на запрос';
      } else if (writePct >= 65 && ramRatio >= 1.5) {
        bottleneck = 'Write IOPS / Compaction';
        bottleneckHint = 'Случайная запись перегрузит B-Tree страницы';
      } else if (hitRate < 65) {
        bottleneck = 'Random Read IOPS';
        bottleneckHint = 'Промахи кэша бьют в задержку SSD/EBS';
      } else if (writePct >= 25 && scanPct <= 25) {
        bottleneck = 'WAL fsync / Locks';
        bottleneckHint = 'Ограничение по конкурентным транзакциям';
      }
      bottleneckEl.textContent = bottleneck;
      bottleneckHintEl.textContent = bottleneckHint;

      // Engine suitability scores (0..100)
      const btreeScore = clamp(
        Math.round(92 - Math.max(0, writePct - 35) * 0.72 - scanPct * 0.62 - Math.max(0, ramRatio - 2.5) * 3.5),
        12,
        96
      );
      const lsmScore = clamp(
        Math.round(58 + writePct * 0.48 - scanPct * 0.45 + (ramRatio > 1.5 ? 10 : -4) - (writePct < 15 ? 12 : 0)),
        18,
        95
      );
      const columnarScore = clamp(
        Math.round(22 + scanPct * 0.88 - Math.max(0, writePct - 35) * 0.35 + (ramRatio > 2 ? 8 : 0) - (scanPct < 20 ? 14 : 0)),
        10,
        97
      );
      const memScore = clamp(
        Math.round(96 - scanPct * 0.75 - Math.max(0, ramRatio - 1.0) * 18 - (writePct > 75 ? 10 : 0)),
        8,
        98
      );

      // Rough p99 estimate labels
      const engines = [
        {
          name: 'B+Tree (Postgres / MySQL)',
          score: btreeScore,
          p99: scanPct > 55 ? '120–900 мс' : hitRate > 85 ? '2–8 мс' : '15–45 мс'
        },
        {
          name: 'LSM-Tree (Scylla / RocksDB)',
          score: lsmScore,
          p99: scanPct > 60 ? '80–400 мс' : writePct > 50 ? '3–12 мс' : '5–18 мс'
        },
        {
          name: 'Columnar (ClickHouse / DuckDB)',
          score: columnarScore,
          p99: scanPct > 40 ? '25–150 мс (скан)' : 'не для OLTP'
        },
        {
          name: 'In-Memory (Valkey / Dragonfly)',
          score: memScore,
          p99: ramRatio <= 1.2 ? '0.3–1.2 мс' : 'не влезает в RAM'
        }
      ];

      barsEl.innerHTML = engines
        .map((eng) => {
          const fillClass = eng.score >= 70 ? 'bar-fill-ok' : eng.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${eng.name}</strong>
              <div class="bar-track"><div class="bar-fill ${fillClass}" style="width: ${eng.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${eng.score}/100 · ${eng.p99}</span>
            </div>
          `;
        })
        .join('');

      const sorted = [...engines].sort((a, b) => b.score - a.score);
      const winner = sorted[0];
      const runnerUp = sorted[1];
      const isIntRatio = Math.abs(ramRatio - Math.round(ramRatio)) < 0.01;
      const ratioText = isIntRatio ? String(Math.round(ramRatio)) : ramRatio.toFixed(1);
      const ratioUnit = isIntRatio ? pluralRu(Math.round(ramRatio), ['раз', 'раза', 'раз']) : 'раза';
      const ramWarning =
        ramRatio > 3
          ? ` Рабочий набор превышает RAM в ${ratioText} ${ratioUnit}, поэтому чисто in-memory база экономически невыгодна.`
          : '';

      let advice = '';
      if (scanPct >= 55 && writePct >= 45) {
        advice = `Смешанный тяжёлый профиль (и частые записи, и аналитика). Одна БД будет страдать: классический выход — OLTP/LSM на приём плюс батчевая репликация (CDC) в колоночный ClickHouse или StarRocks.${ramWarning}`;
      } else if (winner.name.startsWith('Columnar')) {
        advice = `Лидирует <strong>${winner.name}</strong>: при ${scanPct}% аналитических сканов колоночное хранение и векторизация дают отрыв в 10–50× по объёму читаемых данных. Главное — писать батчами, а не одиночными UPDATE.${ramWarning}`;
      } else if (winner.name.startsWith('In-Memory')) {
        advice = `Лидирует <strong>${winner.name}</strong>: набор данных помещается в RAM, сканов почти нет, поэтому субмиллисекундный доступ окупается. Для надёжного хранения состояния комбинируйте с <strong>${runnerUp.name}</strong>.`;
      } else if (winner.name.startsWith('LSM-Tree')) {
        advice = `Лидирует <strong>${winner.name}</strong>: высокая доля записей (${writePct}%) и большой объём данных превращают случайные перезаписи B-Tree в узкое место. Заложите запас CPU/NVMe под фоновый compaction.${ramWarning}`;
      } else {
        advice = `Лидирует <strong>${winner.name}</strong>: сбалансированный транзакционный профиль. Второе место — ${runnerUp.name}. Не спешите добавлять второй движок, пока не упрётесь в реальный потолок IOPS или объём аналитики.${ramWarning}`;
      }

      verdictEl.innerHTML = advice;
    }

    [writeInput, scanInput, ramInput, rowInput].forEach((inp) => {
      inp.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateSimulator();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        writeInput.value = p.write;
        scanInput.value = p.scan;
        ramInput.value = p.ram;
        rowInput.value = p.row;
        updateSimulator();
      });
    });
    updateSimulator();

    /* 3. Accordion */
    rootEl.querySelectorAll('#benchmarkTraps .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 4. Tabs (L4 / L5 / L6) */
    const tabBtns = rootEl.querySelectorAll('#levelsTabsWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#levelsTabsWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 5. Quiz (6 questions, answers evenly spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Вендор показывает бенчмарк: его новая БД в 9 раз быстрее PostgreSQL на 20 ГБ данных на сервере со 128 ГБ RAM. Что критичнее всего перепроверить первым делом?',
        options: [
          'Язык программирования, на котором написан клиентский драйвер теста.',
          'Сколько потоков было на стороне клиента-генератора нагрузки.',
          'Как поведёт себя база, когда датасет превысит RAM в 3–4 раза, и включён ли одинаковый fsync на обоих серверах.',
          'Поддерживает ли база графический интерфейс администратора.'
        ],
        answer: 2,
        explanation: '20 ГБ целиком помещаются в 128 ГБ RAM — дисковый движок в таком тесте почти не проверяется. Вторая частая причина отрыва в 5–10× — ослабленный fsync у победителя.'
      },
      {
        q: '2. Согласно RUM-гипотезе, какой ценой LSM-движки (RocksDB, ScyllaDB, Cassandra) получают очень высокую скорость приёма записей?',
        options: [
          'Повышенной ценой чтений (проверка нескольких SSTable) и фоновым compaction, который усиливает запись и может давать скачки p99.',
          'Полным отказом от хранения данных на диске и переходом в RAM.',
          'Невозможностью сжимать данные на диске из-за фиксированных страниц.',
          'Отказом от журнала WAL перед записью в память.'
        ],
        answer: 0,
        explanation: 'LSM переводит случайные записи в последовательные, но платит за это проверкой нескольких уровней при чтении (смягчается Bloom-фильтрами) и фоновым слиянием файлов.'
      },
      {
        q: '3. Сервис пишет 80 000 телеметрических событий в секунду (по 200 байт), а аналитики раз в минуту строят агрегаты по миллионам строк за последние 30 дней. Какой класс хранилища физически лучше подходит под задачу?',
        options: [
          'Чисто in-memory KV вроде Memcached — у него минимальная задержка чтения.',
          'Графовая база вроде Neo4j — для быстрого обхода связей между событиями.',
          'Документная БД с хранением каждого события в отдельном JSON без батчинга.',
          'Колоночная OLAP-база (ClickHouse / StarRocks) с батчевой вставкой — минимальный объём чтения на агрегатах и сжатие 5–15×.'
        ],
        answer: 3,
        explanation: 'Колоночные движки читают только нужные для агрегата столбцы и отлично сжимают однотипную телеметрию, экономя и диск, и I/O. Главное — группировать события в батчи.'
      },
      {
        q: '4. После переноса PostgreSQL с локального NVMe-сервера на облачный том EBS (3 000 IOPS) задержка p99 выросла с 4 мс до 38 мс, хотя CPU загружен лишь на 20%. Что наиболее вероятно произошло?',
        options: [
          'Стал медленнее работать парсер SQL из-за виртуализации.',
          'Рабочий набор не помещается в RAM, и каждый промах кэша теперь ждёт ~1 мс на сетевом диске и упирается в лимит IOPS.',
          'PostgreSQL перестал использовать B-Tree индексы после переезда.',
          'В облаке отключился Group Commit для WAL.'
        ],
        answer: 1,
        explanation: 'На локальном NVMe промах кэша стоит ~80 мкс, на сетевом диске — в 10–15 раз дороже, плюс жёсткий потолок IOPS выстраивает очередь. CPU при этом простаивает в ожидании I/O.'
      },
      {
        q: '5. Команда стартапа с 150k пользователей и 400 RPS предлагает добавить рядом с PostgreSQL отдельную MongoDB только ради хранения настроек профиля с переменными полями. Какое решение ближе к уровню Staff+?',
        options: [
          'Хранить переменные настройки в колонке JSONB с GIN-индексом в существующем PostgreSQL и зафиксировать метрический порог, при котором вопрос пересмотрят.',
          'Сразу поднять кластер MongoDB из трёх нод и настроить Debezium для синхронизации пользователей.',
          'Перевести вообще всю биллинговую систему на MongoDB, чтобы не держать две базы.',
          'Хранить настройки в виде сериализованной строки в Redis без бэкапа.'
        ],
        answer: 0,
        explanation: 'На таком масштабе JSONB в Postgres закрывает задачу без налога на вторую БД (эксплуатация, бэкапы, рассинхрон). Отдельная документная база оправдана лишь при явном физическом пределе.'
      },
      {
        q: '6. Почему на строковой OLTP-таблице из 80 колонок аналитический запрос «посчитать сумму по одной колонке за год» работает в десятки раз медленнее, чем в колоночной БД?',
        options: [
          'Потому что реляционные БД не умеют выполнять функцию SUM() параллельно.',
          'Потому что строковые БД хранят числа в текстовом формате вместо бинарного.',
          'Потому что строковому движку приходится прочитать с диска все 80 колонок каждой строки, тогда как колоночный читает только один сжатый столбец.',
          'Потому что в OLTP-базах нельзя создать индекс на дату.'
        ],
        answer: 2,
        explanation: 'В строковом хранении все поля одной записи лежат рядом на странице. Даже если нужна одна колонка из 80, с диска поднимаются целые страницы со всеми остальными 79 полями.'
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
