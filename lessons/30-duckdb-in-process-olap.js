window.DB_LESSONS['30-duckdb-in-process-olap'] = {
  lead: 'Десять лет индустрия строила кластеры Hadoop и Spark ради датасетов, которые сегодня помещаются в память одного облачного сервера. Разбираем устройство DuckDB, чтение Parquet прямо с S3 по HTTP Range Requests, out-of-core выполнение и точную границу, за которой один узел всё же уступает ClickHouse или Trino.',
  html: `
    <section class="lesson-section">
      <h2 id="duckdb-in-process">Зачем аналитике встроенный движок: от кластеров к одному узлу</h2>
      <p>В 2023 году Джордан Тигани (один из создателей Google BigQuery и основатель MotherDuck) опубликовал анализ реальных объёмов корпоративных хранилищ: у 90% компаний общий объём аналитических данных меньше 1 ТБ, а 99% запросов сканируют менее 100 ГБ. В 2012 году для такого объёма требовался кластер из десятка машин, потому что типовой сервер нёс 16 ГБ RAM и медленные HDD. В 2026 году одна виртуальная машина среднего класса даёт 64–192 ГБ RAM, 32–64 ядра и локальный NVMe на 5–7 ГБ/с.</p>
      <p>В этих условиях распределённый кластер (Spark, Trino, Presto) тратит больше времени на сериализацию, сетевой shuffle, запуск JVM-контейнеров и координацию, чем на сами вычисления. <strong>DuckDB</strong> закрывает эту нишу как «SQLite для аналитики»: это встраиваемая колоночная OLAP-СУБД на C++11 без внешних зависимостей, которая живёт прямо внутри процесса Python, Go, Rust, Node.js, Java или CLI.</p>
      <p>Нулевой сетевой слой меняет саму механику работы с данными. Передача таблицы из 10 миллионов строк из PostgreSQL или ClickHouse в Python через драйвер и сериализацию занимает секунды и сжигает гигабайты памяти на копии буферов. DuckDB читает и отдаёт данные напрямую в Apache Arrow, Pandas DataFrame или Polars с нулевым копированием (zero-copy), используя векторизованное выполнение на всех ядрах CPU.</p>

      <div class="widget-card" id="duckArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Архитектура DuckDB внутри процесса приложения</div>
            <div class="widget-subtitle">Кликните по любому блоку, чтобы разобрать механику векторизации, памяти и работы с S3</div>
          </div>
          <span class="badge badge-cobalt">In-Process OLAP</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 256" role="img" aria-label="Схема архитектуры DuckDB: процесс приложения, векторизованный движок, буферный менеджер и источники Parquet, S3 и Iceberg">
              <defs>
                <marker id="duckArrow30" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="218" height="228" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ПРОЦЕСС ПРИЛОЖЕНИЯ</text>

              <rect x="248" y="14" width="268" height="228" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="262" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ЯДРО DUCKDB (C++ LIBRARY)</text>

              <rect x="532" y="14" width="234" height="228" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="546" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ДАННЫЕ И РАСШИРЕНИЯ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="216" y1="86" x2="262" y2="86" marker-end="url(#duckArrow30)" />
                <line class="svg-arrow" x1="216" y1="184" x2="262" y2="184" marker-end="url(#duckArrow30)" />
                <line class="svg-arrow" x1="382" y1="120" x2="382" y2="148" marker-end="url(#duckArrow30)" />
                <line class="svg-arrow" x1="500" y1="86" x2="546" y2="86" marker-end="url(#duckArrow30)" />
                <line class="svg-arrow" x1="500" y1="184" x2="546" y2="184" marker-end="url(#duckArrow30)" />
              </g>

              <g class="svg-node active" data-node="host" tabindex="0">
                <rect x="28" y="52" width="188" height="66" rx="10" />
                <text class="node-label" x="122" y="80" text-anchor="middle">Python / Go / CLI / WASM</text>
                <text class="node-sub" x="122" y="100" text-anchor="middle">0 мс сеть · Arrow zero-copy</text>
              </g>

              <g class="svg-node" data-node="catalog" tabindex="0">
                <rect x="28" y="150" width="188" height="66" rx="10" />
                <text class="node-label" x="122" y="178" text-anchor="middle">SQL-оптимизатор (CBO)</text>
                <text class="node-sub" x="122" y="198" text-anchor="middle">pushdown · join reorder</text>
              </g>

              <g class="svg-node" data-node="vector" tabindex="0">
                <rect x="264" y="52" width="236" height="66" rx="10" />
                <text class="node-label" x="382" y="80" text-anchor="middle">Vectorized Morsel Engine</text>
                <text class="node-sub" x="382" y="100" text-anchor="middle">векторы 2048 строк · все ядра</text>
              </g>

              <g class="svg-node" data-node="buffer" tabindex="0">
                <rect x="264" y="150" width="236" height="66" rx="10" />
                <text class="node-label" x="382" y="178" text-anchor="middle">Buffer Manager + Spill</text>
                <text class="node-sub" x="382" y="198" text-anchor="middle">out-of-core на NVMe temp</text>
              </g>

              <g class="svg-node" data-node="localfile" tabindex="0">
                <rect x="548" y="52" width="204" height="66" rx="10" />
                <text class="node-label" x="650" y="80" text-anchor="middle">Файл .duckdb (Row Groups)</text>
                <text class="node-sub" x="650" y="100" text-anchor="middle">122 880 строк · ALP / FSST</text>
              </g>

              <g class="svg-node" data-node="remote" tabindex="0">
                <rect x="548" y="150" width="204" height="66" rx="10" />
                <text class="node-label" x="650" y="178" text-anchor="middle">S3 Parquet / Iceberg / PG</text>
                <text class="node-sub" x="650" y="198" text-anchor="middle">HTTP Range · federal ATTACH</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="duckArchInspector"></div>
        </div>
      </div>

      <p>Внутри ядра используется модель <strong>morsel-driven parallelism</strong> (идея из исследовательской СУБД HyPer): данные разбиваются на небольшие порции (morsels), а пул рабочих потоков динамически разбирает их без жёстких барьеров. Каждый оператор обрабатывает векторы по 2048 значений, которые целиком помещаются в кэш L1/L2 процессора. За счёт этого DuckDB легко обгоняет однопоточный Pandas в 10–50 раз на группировках и соединениях.</p>
    </section>

    <section class="lesson-section">
      <h2 id="duckdb-parquet-s3">Чтение Parquet и Iceberg прямо с S3 без скачивания файла</h2>
      <p>Самый частый сценарий внедрения DuckDB в продакшене — вообще не создавать локальную базу, а обращаться напрямую к файлам Parquet, CSV, JSON или таблицам Apache Iceberg в объектном хранилище (S3, GCS, R2, MinIO). При этом DuckDB не скачивает гигабайтные архивы целиком.</p>
      <p>Механика экономии трафика держится на четырёх последовательных отсечениях:</p>
      <ol>
        <li><strong>Отсечение партиций (Hive Partition Pruning):</strong> если файлы разложены по путям вроде <code>s3://logs/year=2026/month=03/day=14/*.parquet</code>, а запрос фильтрует <code>WHERE month = 3 AND day = 14</code>, движок сразу отбрасывает остальные каталоги до открытия файлов.</li>
        <li><strong>Чтение футера по HTTP Range Request:</strong> DuckDB запрашивает последние несколько килобайт каждого Parquet-файла, где лежит метаинформация о схеме, смещениях колонок и статистике Row Groups.</li>
        <li><strong>Проекция колонок (Projection Pushdown):</strong> в таблице 90 столбцов, а в <code>SELECT</code> и <code>WHERE</code> участвуют три. DuckDB делает Range-запросы ровно по байтовым диапазонам этих трёх колонок, отбрасывая остальные 96% объёма файла.</li>
        <li><strong>Фильтрация по min/max (Zone Maps / Filter Pushdown):</strong> у каждой Row Group в футере Parquet записаны минимальное и максимальное значения колонок. Если запрос ищет <code>amount &gt; 50000</code>, а в группе максимум равен 1200, вся группа пропускается без чтения по сети.</li>
      </ol>

      <pre><code>-- Пример: агрегация 400 ГБ событий в S3 с чтением только 3 колонок и нужных дней
INSTALL httpfs;
LOAD httpfs;

SELECT
  country,
  count(*) AS orders,
  quantile_cont(total_usd, 0.95) AS p95_check
FROM read_parquet('s3://analytics-prod/orders/dt=2026-03-*/part-*.parquet', hive_partitioning = true)
WHERE dt BETWEEN '2026-03-10' AND '2026-03-16'
  AND status = 'paid'
GROUP BY country
ORDER BY orders DESC;</code></pre>

      <p>Если данные всё же нужно хранить локально в собственном формате <code>.duckdb</code>, таблица раскладывается на Row Groups по 122 880 строк. Внутри каждой группы столбцы сжимаются адаптивно: Dictionary, RLE, Bit-packing, <strong>FSST</strong> (сжатие коротких строк с быстрым выборочным доступом без распаковки блока) и <strong>ALP</strong> (Adaptive Lossless Floating-Point — алгоритм сжатия чисел с плавающей точкой без потерь). На реальных аналитических наборах файл <code>.duckdb</code> нередко оказывается компактнее даже сжатого Parquet и читается быстрее за счёт готовых min/max-индексов и отсутствия парсинга внешнего формата.</p>

      <div class="callout callout-note">
        <div class="callout-title">Федеративный доступ через ATTACH</div>
        <p>DuckDB умеет подключать внешние базы через расширения <code>postgres</code>, <code>mysql</code> и <code>sqlite</code>: команда <code>ATTACH 'dbname=shop host=...' AS pg (TYPE POSTGRES, READ_ONLY)</code> позволяет объединить справочник клиентов из PostgreSQL с выгрузкой логов из S3 Parquet в одном SQL-запросе без написания ETL-скрипта. Фильтры и проекции при этом пробрасываются в исходную БД.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="duckdb-out-of-core">Out-of-core: что происходит, когда 500 ГБ данных встречают 32 ГБ RAM</h2>
      <p>Главное заблуждение о DuckDB звучит так: «Это in-memory база, на датасете больше RAM она упадёт с OOM». Так вела себя первая версия, а также ранний Pandas. Начиная с версий 0.9–1.2 команда DuckDB переписала основные тяжёлые операторы (Hash Join, Hash Aggregation, Window Functions и Sort) в <strong>out-of-core</strong> режиме.</p>
      <p>Движок управляет памятью через собственный Buffer Manager. По умолчанию лимит памяти составляет 80% от системной RAM (задаётся через <code>SET memory_limit = '24GB'</code>). Когда промежуточные хэш-таблицы при <code>GROUP BY</code> с десятками миллионов уникальных ключей или крупный <code>JOIN</code> перестают помещаться в бюджет, буферный менеджер партиционирует данные на сегменты и сбрасывает неактивные партиции во временную директорию (<code>temp_directory</code>) на NVMe SSD, сжимая их на лету.</p>
      <p>На практике это значит, что на ноутбуке с 16 ГБ RAM и свободными 100 ГБ на NVMe можно отсортировать и сгруппировать 80–150 ГБ сырого Parquet без падения по памяти. Скорость падает в 2–4 раза по сравнению с чистой RAM, потому что часть данных проходит через временный диск, но запрос завершается предсказуемо. Единственное жёсткое условие: на диске с <code>temp_directory</code> должен быть запас свободного места, иначе процесс упрётся в <code>Out of Disk Space</code>.</p>
    </section>

    <section class="lesson-section">
      <h2 id="duckdb-sizing-lab">Калькулятор: хватит ли одного узла DuckDB или пора строить кластер</h2>
      <p>Проверьте свой аналитический сценарий в модели ниже. Выберите пресет или настройте параметры: калькулятор оценит реальный объём данных после column/partition pruning, время скана на одном узле, давление на память (out-of-core spill) и покажет, где выигрывает DuckDB, а где нужен ClickHouse или распределённый движок.</p>

      <div class="widget-card" id="duckCalcWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор предела одного узла DuckDB</div>
            <div class="widget-subtitle">Оценка объёма I/O, out-of-core давления и сравнение с ClickHouse, MotherDuck и Trino</div>
          </div>
          <span class="badge badge-accent">Single-Node Sizing Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="duckPresets">
            <button type="button" class="preset-btn active" data-preset="laptop">Аналитика на ноутбуке</button>
            <button type="button" class="preset-btn" data-preset="etl">Ночной ETL 300 ГБ Parquet</button>
            <button type="button" class="preset-btn" data-preset="bi">BI-дашборд 40 пользователей</button>
            <button type="button" class="preset-btn" data-preset="lake">Ad-hoc по 2 ТБ в S3</button>
            <button type="button" class="preset-btn" data-preset="stream">Онлайн-запись событий 5k/s</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Полный объём Parquet / данных в контуре</span>
                <span class="calc-field-val" id="duckSizeVal">120 ГБ</span>
              </span>
              <input type="range" id="duckSizeInput" min="10" max="3000" step="10" value="120" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля колонок и партиций, реально читаемых запросом</span>
                <span class="calc-field-val" id="duckScanPctVal">15%</span>
              </span>
              <input type="range" id="duckScanPctInput" min="1" max="100" step="1" value="15" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Одновременных запросов / пользователей (QPS)</span>
                <span class="calc-field-val" id="duckConcVal">2</span>
              </span>
              <input type="range" id="duckConcInput" min="1" max="120" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Оперативная память узла (RAM)</span>
                <span class="calc-field-val" id="duckRamVal">32 ГБ</span>
              </span>
              <input type="range" id="duckRamInput" min="8" max="256" step="8" value="32" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Реальное чтение после Pushdown</div>
              <div class="metric-value" id="duckEffRead">18.0 ГБ</div>
              <div class="metric-hint" id="duckEffReadHint">Колоночный скан + pruning</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Оценка времени запроса (1 узел)</div>
              <div class="metric-value" id="duckLatency">7.2 сек</div>
              <div class="metric-hint" id="duckLatencyHint">С учётом распаковки и I/O</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Режим памяти узла</div>
              <div class="metric-value" id="duckMemMode">В RAM</div>
              <div class="metric-hint" id="duckMemHint">Без сброса на временный SSD</div>
            </div>
          </div>

          <div class="bar-rows" id="duckEngineBars"></div>
          <div class="calc-verdict" id="duckVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="duckdb-vs-rivals">Честная дуэль: DuckDB vs ClickHouse vs Spark vs Polars</h2>
      <p>DuckDB часто ставят в один ряд с ClickHouse и Spark, хотя это разные классы инструментов. ClickHouse и Trino работают как постоянно запущенные серверные кластеры для многопользовательских запросов, а DuckDB встраивается в приложение или воркер пайплайна. Переключайте вкладки, чтобы сравнить их по реальным точкам пересечения.</p>

      <div class="widget-card" id="duckDuelTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Сравнение конкурентов вокруг DuckDB</div>
            <div class="widget-subtitle">Где встроенный OLAP экономит десятки тысяч долларов, а где упирается в потолок</div>
          </div>
          <span class="badge badge-violet">Head-to-Head</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="vs-ch">DuckDB vs ClickHouse</button>
            <button type="button" class="tab-btn" data-tab="vs-spark">DuckDB vs Spark / Trino</button>
            <button type="button" class="tab-btn" data-tab="vs-polars">DuckDB vs Polars / Pandas</button>
            <button type="button" class="tab-btn" data-tab="motherduck">MotherDuck (гибрид)</button>
          </div>

          <div class="tab-panel active" data-panel="vs-ch">
            <p><strong>ClickHouse</strong> — сетевая серверная СУБД для непрерывного приёма сотен тысяч событий в секунду и одновременного обслуживания сотен пользовательских дашбордов с p99 &lt; 100 мс. У него есть свой движок хранения MergeTree, репликация, инкрементальные Materialized Views и шардирование.</p>
            <p><strong>DuckDB</strong> выигрывает в пакетных задачах, CI/CD-проверках данных, аналитических воркерах, ML-подготовке фич и локальном исследовании Parquet/Iceberg. Ему не нужен выделенный кластер и дежурный DBA. Примечательно, что в экосистеме ClickHouse появился <code>chDB</code> (встраиваемый ClickHouse), но по зрелости out-of-core JOIN и работе с внешними форматами DuckDB остаётся стандартом де-факто.</p>
          </div>

          <div class="tab-panel" data-panel="vs-spark">
            <p><strong>Apache Spark</strong> оправдан, когда трансформация требует чтения и перемешивания (shuffle) многих терабайт за один проход, отказоустойчивости при падении узла посреди 3-часовой джобы или сложного streaming-пайплайна с состоянием.</p>
            <p>На задачах объёмом 10–500 ГБ замена Spark-кластера из 5–10 узлов на один контейнер с DuckDB (например, внутри Airflow, Dagster или dbt-duckdb) часто ускоряет пайплайн в 3–10 раз и режет счёт за облако в 5–8 раз, потому что пропадают накладные расходы JVM, прогрева кластера и сетевого shuffle.</p>
          </div>

          <div class="tab-panel" data-panel="vs-polars">
            <p><strong>Pandas</strong> работает в одном потоке, копирует данные в памяти и падает по OOM на файлах, которые лишь втрое меньше RAM. <strong>Polars</strong> (на Rust поверх Arrow) — достойный соперник DuckDB: оба векторизованы, оба умеют lazy execution и streaming, оба читают Parquet с pushdown.</p>
            <p>Выбор между ними часто упирается в интерфейс: если команда пишет DataFrame-код на Python/Rust и делает сложные трансформации выражений, Polars удобен и строг по типам. Если нужен полный аналитический SQL (оконные функции, ASOF JOIN, PIVOT, рекурсивные CTE, чтение Iceberg и прямые запросы к Postgres), у DuckDB преимущество и более зрелый out-of-core spill для сложных JOIN.</p>
          </div>

          <div class="tab-panel" data-panel="motherduck">
            <p><strong>MotherDuck</strong> — облачная платформа от соавторов DuckDB, которая реализует <em>гибридное выполнение</em> (dual execution): один и тот же SQL-план может прочитать локальный файл на ноутбуке, объединить его с 200 ГБ таблицей в облачном хранилище MotherDuck и перенести вычисление туда, где меньше пересылка данных. Это снимает ограничение одиночного файла для командной работы, но возвращает вопрос стоимости облачного сервиса и привязки к платформе.</p>
          </div>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Критерий</th>
              <th>DuckDB</th>
              <th>ClickHouse</th>
              <th>Apache Spark</th>
              <th>Polars</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Модель развёртывания</strong></td>
              <td>Библиотека в процессе (0 серверов)</td>
              <td>Сервер / кластер (шарды, Keeper)</td>
              <td>Кластер JVM (Driver + Executors)</td>
              <td>Библиотека Python / Rust</td>
            </tr>
            <tr>
              <td><strong>Потолок данных на запрос</strong></td>
              <td class="mono">До ~1–3 ТБ Parquet (1 мощный узел)</td>
              <td class="mono">Петабайты (кластер)</td>
              <td class="mono">Десятки петабайт</td>
              <td class="mono">До ~100–500 ГБ (streaming)</td>
            </tr>
            <tr>
              <td><strong>Многопользовательский BI</strong></td>
              <td>Слабо (один процесс, lock файла)</td>
              <td>Сильно (сотни QPS)</td>
              <td>Слабо (высокий старт задачи)</td>
              <td>Нет (библиотека скрипта)</td>
            </tr>
            <tr>
              <td><strong>Сложные SQL JOIN</strong></td>
              <td>Отлично (CBO + out-of-core)</td>
              <td>Средне (лучше денормализация)</td>
              <td>Отлично (распределённый shuffle)</td>
              <td>Хорошо (DataFrame API)</td>
            </tr>
            <tr>
              <td><strong>Операционная цена</strong></td>
              <td class="mono">Минимальная</td>
              <td class="mono">Средняя–высокая</td>
              <td class="mono">Высокая</td>
              <td class="mono">Минимальная</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="duckdb-traps">Четыре границы, где DuckDB ломает ожидания</h2>
      <p>Простота запуска провоцирует команды ставить DuckDB туда, где его архитектура физически не рассчитана на нагрузку. Разберите четыре типовые ошибки до того, как переносить сервис в продакшен.</p>

      <div class="accordion-list" id="duckTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Несколько процессов пишут в один файл .duckdb</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Как и SQLite, локальный файл <code>.duckdb</code> допускает либо множество процессов только на чтение (<code>READ_ONLY</code>), либо ровно один процесс с правом записи (внутри которого может быть много потоков). Если вы поднимете 8 воркеров Kubernetes поверх общего сетевого диска NFS/EFS и попытаетесь писать в один файл, вы получите ошибку блокировки файла или повреждение при кривых блокировках NFS. Для конкурентной записи от разных сервисов пишите отдельные Parquet-файлы в S3 или используйте серверную СУБД.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Высококонкурентный user-facing API поверх одного файла</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>DuckDB настроен максимально агрессивно утилизировать все ядра CPU ради минимальной задержки одного тяжёлого запроса. Если в сервис одновременно прилетают 60 пользовательских дашбордов, запросы начинают бороться за потоки и буфер памяти. Выходом служит либо кэширование витрин и жёсткий пул очереди, либо переход на ClickHouse / StarRocks, где управление конкурентными запросами и кэш меток встроены в серверную архитектуру.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Одиночные INSERT и частые точечные UPDATE</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>DuckDB хранит данные в сжатых колоночных Row Groups по 122 880 строк. Вставка по одной строке в транзакции создаёт тысячи мелких несжатых фрагментов, раздувает WAL и роняет скорость до сотен операций в секунду. Подача данных должна идти батчами от десятков тысяч строк (через <code>COPY</code>, Appender API или <code>INSERT INTO ... SELECT FROM parquet</code>). Если вам нужны десятки тысяч точечных <code>UPDATE</code> в секунду, оставайтесь в PostgreSQL или SQLite.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Тысячи мелких Parquet-файлов в S3 съедают бюджет и время</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если стриминговый конвейер сбрасывает в S3 по одному Parquet-файлу размером 50 КБ каждую секунду, за месяц накопится 2.5 миллиона файлов. Даже при чтении одного столбца DuckDB придётся сделать миллионы HTTP-запросов <code>LIST</code> и <code>GET</code>: сетевые RTT и биллинг S3 API-запросов убьют всю экономию. Оптимальный размер одного Parquet-файла для S3 и DuckDB — от 100 МБ до 1 ГБ, с регулярной компакцией.</p>
          </div>
        </div>
      </div>

      <div class="callout callout-trap">
        <div class="callout-title">Правило перехода с DuckDB на кластер</div>
        <p>Переезжать с DuckDB на ClickHouse, StarRocks или Trino пора при выполнении хотя бы одного из трёх условий: (1) горячий рабочий набор одного скана стабильно превышает 500–1000 ГБ и упирается в пропускную способность диска/сети одного узла; (2) нужна конкурентная аналитика для десятков и сотен пользователей с SLA p99 &lt; 200 мс; (3) данные поступают непрерывным потоком и должны появляться в отчётах через 1–5 секунд.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-30">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Разберите шесть практических ситуаций с DuckDB, S3 Parquet и выбором между встроенным и кластерным OLAP.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-30">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит ваших ETL-задач</div>
        <p>Возьмите самый тяжёлый или самый дорогой ночной ETL/отчёт в вашей компании и запишите в заметки три числа: (1) сколько гигабайт сырых данных он реально читает за прогон; (2) сколько времени занимает запуск и работа текущего кластера (Spark / DWH); (3) есть ли там конкурентные писатели или это чистый пакетный расчёт витрины. Оцените, поместится ли эта задача на один контейнер с DuckDB (16 vCPU, 64 ГБ RAM) с прямым чтением и записью Parquet в S3.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Mark Raasveldt &amp; Hannes Mühleisen — «DuckDB: an Embeddable Analytical Database» (SIGMOD 2019)</strong> — оригинальная статья авторов о требованиях к встроенному OLAP и векторизованном выполнении.</li>
        <li><strong>Jordan Tigani — «Big Data is Dead» (MotherDuck Blog, 2023)</strong> — разбор реального распределения объёмов данных в корпоративных хранилищах и причин возврата к single-node аналитике.</li>
        <li><strong>DuckDB Engineering Blog — «Out-of-Core Hash Aggregation &amp; External Sorting»</strong> — детали устройства Buffer Manager и алгоритмов сброса на диск при превышении RAM.</li>
        <li><strong>Afroozeh et al. — «ALP: Adaptive Lossless Floating-Point Compression» (SIGMOD 2024)</strong> — алгоритм сжатия вещественных колонок, внедрённый в формат хранения DuckDB.</li>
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

    /* 1. Interactive Architecture Diagram */
    const archNodes = {
      host: {
        title: 'Процесс приложения (Python, Go, Rust, CLI, WASM)',
        badge: '0 мс на сеть',
        desc: 'DuckDB линкуется как обычная библиотека внутри вашего приложения. Нет отдельного демона, TCP-сокетов, пулера соединений и парсинга сетевого протокола.',
        leftLabel: 'Zero-Copy обмен',
        leftVal: 'Результаты передаются в Apache Arrow, Pandas и Polars напрямую через указатели в памяти без сериализации строк.',
        rightLabel: 'Ограничение модели',
        rightVal: 'Память и CPU делятся с основным приложением: тяжёлый запрос способен отобрать ресурсы у веб-воркера, если не задать memory_limit и threads.'
      },
      catalog: {
        title: 'Cost-Based SQL Optimizer',
        badge: 'Полный аналитический SQL',
        desc: 'Планировщик переставляет порядок JOIN по статистике, проталкивает фильтры и проекции вплоть до чтения Parquet/S3 и поддерживает оконные функции, ASOF JOIN и PIVOT.',
        leftLabel: 'Projection & Filter Pushdown',
        leftVal: 'Отбрасывает ненужные столбцы и целые Row Groups по min/max до того, как байты попадут в память.',
        rightLabel: 'Late Materialization',
        rightVal: 'Читает сначала фильтруемые колонки, собирает позиции подошедших строк и только потом подгружает остальные столбцы.'
      },
      vector: {
        title: 'Vectorized Morsel-Driven Engine',
        badge: '2048 строк / вектор',
        desc: 'Операторы работают не с одной строкой за раз (модель Volcano), а с плотными массивами по 2048 значений, укладываясь в кэш L1/L2 процессора и активно используя SIMD.',
        leftLabel: 'Morsel Parallelism',
        leftVal: 'Потоки динамически разбирают куски данных без перекосов, загружая все 16–64 ядра CPU.',
        rightLabel: 'Зачем это важно',
        rightVal: 'Убирает виртуальные вызовы на каждую строку и даёт скорость скана в несколько миллиардов строк в секунду на одном узле.'
      },
      buffer: {
        title: 'Buffer Manager и Out-of-Core Spill',
        badge: 'Больше, чем RAM',
        desc: 'Управляет жёстким лимитом памяти (обычно 80% RAM). Когда хэш-таблицы GROUP BY, окна или JOIN переполняют бюджет, данные партиционируются и сбрасываются во временный каталог на NVMe.',
        leftLabel: 'Что уже умеет spill',
        leftVal: 'Hash Join, Hash Aggregation, Sort, Window Functions и построение промежуточных результатов.',
        rightLabel: 'Что проверить в проде',
        rightVal: 'Всегда указывайте temp_directory на быстром локальном SSD с запасом места в 2–3× от ожидаемого промежуточного объёма.'
      },
      localfile: {
        title: 'Локальный файл .duckdb (Row Groups)',
        badge: '122 880 строк / группа',
        desc: 'Собственный транзакционный формат хранения с MVCC. Каждая колонка в группе сжимается своим алгоритмом: Bit-packing, RLE, Dictionary, FSST для строк и ALP для чисел с плавающей точкой.',
        leftLabel: 'Плюс своего формата',
        leftVal: 'Часто сжимает данные плотнее Parquet и читается быстрее за счёт встроенных zone maps и отсутствия конвертации.',
        rightLabel: 'Ограничение блокировок',
        rightVal: 'Один процесс-писатель на файл. Множество процессов могут открывать файл одновременно только в режиме READ_ONLY.'
      },
      remote: {
        title: 'Внешние источники: S3 Parquet, Iceberg, Postgres',
        badge: 'HTTP Range Requests',
        desc: 'Через модульные расширения (httpfs, iceberg, delta, postgres, mysql) DuckDB напрямую читает таблицы в объектном хранилище и внешние OLTP-базы.',
        leftLabel: 'Экономия сети',
        leftVal: 'Читает только футер Parquet и байтовые диапазоны нужных колонок и Row Groups, не скачивая файл целиком.',
        rightLabel: 'Узкое место',
        rightVal: 'Тысячи мелких файлов по 100 КБ в S3 создают шквал HTTP-запросов: файлы нужно укрупнять до 100–512 МБ.'
      }
    };

    const archInspector = rootEl.querySelector('#duckArchInspector');
    const archSvgNodes = rootEl.querySelectorAll('#duckArchWidget .svg-node');

    function selectArchNode(key) {
      const data = archNodes[key] || archNodes.host;
      archSvgNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === key));
      archInspector.innerHTML = `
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

    archSvgNodes.forEach((node) => {
      node.addEventListener('click', () => selectArchNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectArchNode(node.dataset.node);
        }
      });
    });
    selectArchNode('host');

    /* 2. Single-Node Sizing Calculator */
    const presets = {
      laptop: { size: 120, scanPct: 15, conc: 2, ram: 32 },
      etl: { size: 300, scanPct: 40, conc: 1, ram: 64 },
      bi: { size: 250, scanPct: 12, conc: 40, ram: 64 },
      lake: { size: 2000, scanPct: 30, conc: 6, ram: 128 },
      stream: { size: 400, scanPct: 8, conc: 85, ram: 64 }
    };

    const sizeInput = rootEl.querySelector('#duckSizeInput');
    const scanPctInput = rootEl.querySelector('#duckScanPctInput');
    const concInput = rootEl.querySelector('#duckConcInput');
    const ramInput = rootEl.querySelector('#duckRamInput');

    const sizeVal = rootEl.querySelector('#duckSizeVal');
    const scanPctVal = rootEl.querySelector('#duckScanPctVal');
    const concVal = rootEl.querySelector('#duckConcVal');
    const ramVal = rootEl.querySelector('#duckRamVal');

    const effReadEl = rootEl.querySelector('#duckEffRead');
    const effReadHintEl = rootEl.querySelector('#duckEffReadHint');
    const latencyEl = rootEl.querySelector('#duckLatency');
    const latencyHintEl = rootEl.querySelector('#duckLatencyHint');
    const memModeEl = rootEl.querySelector('#duckMemMode');
    const memHintEl = rootEl.querySelector('#duckMemHint');
    const barsEl = rootEl.querySelector('#duckEngineBars');
    const verdictEl = rootEl.querySelector('#duckVerdict');
    const presetBtns = rootEl.querySelectorAll('#duckPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateCalc() {
      const sizeGb = Number(sizeInput.value);
      const scanPct = Number(scanPctInput.value);
      const conc = Number(concInput.value);
      const ramGb = Number(ramInput.value);

      sizeVal.textContent = sizeGb >= 1000 ? `${(sizeGb / 1000).toFixed(2)} ТБ` : `${sizeGb} ГБ`;
      scanPctVal.textContent = `${scanPct}%`;
      concVal.textContent = `${conc} ${pluralRu(conc, ['запрос', 'запроса', 'запросов'])}`;
      ramVal.textContent = `${ramGb} ГБ`;

      const effReadGb = Math.max(0.5, (sizeGb * scanPct) / 100);
      effReadEl.textContent = effReadGb >= 1000 ? `${(effReadGb / 1000).toFixed(2)} ТБ` : `${effReadGb.toFixed(1)} ГБ`;
      effReadHintEl.textContent =
        scanPct <= 20
          ? `Отсечено ${100 - scanPct}% объёма за счёт pruning и колонок`
          : 'Широкий скан: читается заметная доля датасета';

      // Working memory estimate (decompressed active chunks + hash tables)
      const neededMemGb = effReadGb * 0.45 * Math.min(conc, 10) * 0.35 + effReadGb * 0.35;
      const ramBudget = ramGb * 0.8;
      const spillRatio = neededMemGb / ramBudget;

      let memMode = 'В RAM';
      let memHint = 'Помещается в 80% лимит Buffer Manager';
      let spillPenalty = 1.0;

      if (spillRatio > 3.5) {
        memMode = 'Тяжёлый Spill';
        memHint = 'Интенсивный сброс на NVMe, высокий риск деградации';
        spillPenalty = 3.2;
      } else if (spillRatio > 1.0) {
        memMode = 'Out-of-core';
        memHint = `Сброс ~${Math.round(neededMemGb - ramBudget)} ГБ во временный NVMe`;
        spillPenalty = 1.85;
      }
      memModeEl.textContent = memMode;
      memHintEl.textContent = memHint;

      // Single-node effective scan bandwidth (~2.5 GB/s Parquet from fast S3/NVMe, degrades under contention)
      const baseBandwidth = 2.5;
      const concContention = conc <= 4 ? 1 + (conc - 1) * 0.12 : 1.36 + (conc - 4) * 0.22;
      const estSec = (effReadGb / baseBandwidth) * spillPenalty * concContention;

      latencyEl.textContent = estSec >= 60 ? `${(estSec / 60).toFixed(1)} мин` : `${estSec.toFixed(1)} сек`;
      latencyHintEl.textContent =
        estSec < 10
          ? 'Интерактивный отклик на одном узле'
          : estSec < 60
          ? 'Хорошо для ETL и ad-hoc, тяжело для UI'
          : 'Один узел перегружен очередью или объёмом I/O';

      const duckScore = clamp(
        Math.round(96 - Math.max(0, effReadGb - 150) * 0.08 - Math.max(0, conc - 5) * 0.9 - Math.max(0, spillRatio - 1.2) * 14),
        12,
        98
      );
      const mdScore = clamp(
        Math.round(84 - Math.max(0, effReadGb - 400) * 0.04 - Math.max(0, conc - 15) * 0.55 - (sizeGb < 50 && conc <= 2 ? 14 : 0)),
        22,
        92
      );
      const chScore = clamp(
        Math.round(48 + Math.min(conc, 60) * 0.72 + Math.min(sizeGb, 1500) * 0.015 - (conc <= 2 && sizeGb < 150 ? 18 : 0)),
        30,
        97
      );
      const trinoScore = clamp(
        Math.round(32 + Math.min(effReadGb, 800) * 0.065 + Math.min(sizeGb, 2500) * 0.012 + (conc > 10 ? 10 : 0) - (sizeGb < 250 ? 18 : 0)),
        18,
        95
      );

      const engines = [
        { name: 'DuckDB (1 узел)', score: duckScore, note: estSec < 15 && conc <= 6 ? 'оптимально' : conc > 15 ? 'упор в конкурентность' : 'длинный скан' },
        { name: 'MotherDuck (гибрид)', score: mdScore, note: conc <= 20 ? 'без администрирования' : 'не для high-QPS API' },
        { name: 'ClickHouse (кластер)', score: chScore, note: conc >= 15 ? 'лучший p99 под QPS' : 'лишний кластер на малом объёме' },
        { name: 'Trino / Spark + Iceberg', score: trinoScore, note: effReadGb >= 300 ? 'масштабирует скан' : 'дорогая координация' }
      ];

      barsEl.innerHTML = engines
        .map((e) => {
          const fill = e.score >= 70 ? 'bar-fill-ok' : e.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${e.name}</strong>
              <div class="bar-track"><div class="bar-fill ${fill}" style="width: ${e.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${e.score}/100 · ${e.note}</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (conc >= 25) {
        verdict = `При <strong>${conc}</strong> одновременных запросах одиночный процесс DuckDB станет узким местом из-за борьбы за ядра и память. Для многопользовательских дашбордов и user-facing аналитики выигрывает серверный <strong>ClickHouse</strong> (или StarRocks).`;
      } else if (effReadGb >= 400 || spillRatio > 3.0) {
        verdict = `Один запрос поднимает <strong>${effReadGb.toFixed(0)} ГБ</strong>, и на узле с ${ramGb} ГБ RAM начинается тяжёлый сброс на диск. Для регулярных сканов такого масштаба выгоднее распределить чтение по воркерам <strong>Trino / Spark поверх Iceberg</strong> или взять более крупный узел + агрегированные витрины.`;
      } else {
        verdict = `Идеальная территория <strong>DuckDB</strong>: после pruning читается <strong>${effReadGb.toFixed(1)} ГБ</strong>, конкурентность низкая (${conc}), расчёт укладывается примерно в <strong>${latencyEl.textContent}</strong> без затрат на содержание кластера.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [sizeInput, scanPctInput, concInput, ramInput].forEach((el) => {
      el.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateCalc();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        sizeInput.value = p.size;
        scanPctInput.value = p.scanPct;
        concInput.value = p.conc;
        ramInput.value = p.ram;
        updateCalc();
      });
    });
    updateCalc();

    /* 3. Tabs */
    const tabBtns = rootEl.querySelectorAll('#duckDuelTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#duckDuelTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#duckTraps .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const open = !item.classList.contains('open');
        item.classList.toggle('open', open);
        if (icon) icon.textContent = open ? '−' : '+';
      });
    });

    /* 5. Quiz (answers evenly spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Как DuckDB выполняет SELECT по 3 колонкам из 120-колоночного файла Parquet размером 80 ГБ в S3 без скачивания всего объекта?',
        options: [
          'Просит S3-сервер выполнить SQL-фильтрацию на стороне AWS и вернуть JSON.',
          'Читает футер Parquet по HTTP Range Request, отбрасывает неподходящие Row Groups по min/max и скачивает только байтовые диапазоны 3 нужных колонок.',
          'Сначала скачивает файл на локальный диск, индексирует его в B-Tree и удаляет лишние колонки.',
          'Разбивает файл с помощью внешнего кластера Spark, который запускается в фоне.'
        ],
        answer: 1,
        explanation: 'Parquet хранит метаданные и статистику Row Groups в футере. Через HTTP Range Requests DuckDB вычитывает только футер и нужные колонки подошедших групп.'
      },
      {
        q: '2. Воркер данных на 16 ГБ RAM запускает GROUP BY с 40 миллионами уникальных ключей по 70 ГБ Parquet в DuckDB. Что произойдёт при правильно настроенном temp_directory?',
        options: [
          'Движок автоматически переключит часть операторов в out-of-core режим, сбрасывая партиции хэш-таблицы на диск и завершая запрос медленнее, но без OOM.',
          'DuckDB немедленно упадёт с ошибкой Out of Memory, потому что умеет работать только в RAM.',
          'Движок молча отбросит часть строк, чтобы уложиться в 16 ГБ.',
          'Запрос переключится на однопоточное чтение без использования кэша процессора.'
        ],
        answer: 0,
        explanation: 'Buffer Manager контролирует memory_limit и сбрасывает неактивные партиции хэш-агрегаций, сортировок и JOIN во временную директорию на диске.'
      },
      {
        q: '3. Команда хочет развернуть 12 микросервисов в Kubernetes, чтобы каждый из них напрямую писал события в один общий файл analytics.duckdb на сетевом диске EFS. Почему это плохая идея?',
        options: [
          'DuckDB не поддерживает запись строк в кодировке UTF-8.',
          'В формате .duckdb нельзя хранить больше 10 миллионов строк.',
          'Локальный файл .duckdb не поддерживает параллельную запись из нескольких процессов: начнутся конфликты файловых блокировок, а сетевой диск убьёт I/O.',
          'DuckDB запрещает делать INSERT из контейнеров Linux.'
        ],
        answer: 2,
        explanation: 'Файл .duckdb допускает только одного писателя. Для многопроцессной записи сервисы должны сбрасывать батчи в Parquet/S3 (или Iceberg) либо писать в серверную СУБД.'
      },
      {
        q: '4. Ночной пайплайн на Spark обрабатывает 180 ГБ Parquet за 22 минуты на 6 серверах (m6i.4xlarge), где большая часть времени уходит на запуск контейнеров и сетевой shuffle. Какой вариант стоит проверить первым?',
        options: [
          'Переписать пайплайн на хранимые процедуры внутри PostgreSQL.',
          'Добавить ещё 12 узлов Spark, чтобы ускорить прогрев JVM.',
          'Перенести сырые файлы в MongoDB и считать агрегаты через JavaScript map-reduce.',
          'Прогнать тот же SQL в DuckDB на одном крупном контейнере (например, 16–32 vCPU и 64–128 ГБ RAM) напрямую поверх S3 Parquet.'
        ],
        answer: 3,
        explanation: '180 ГБ Parquet — классическая зона победы одного узла DuckDB: исчезают накладные расходы кластера и сетевого shuffle, а стоимость часто падает в несколько раз.'
      },
      {
        q: '5. Почему вставка 500 000 строк в DuckDB через цикл из 500 000 отдельных транзакций INSERT работает в сотни раз медленнее, чем один вызов COPY или Appender?',
        options: [
          'Потому что одиночные транзакции дробят колоночные Row Groups (122 880 строк), лишают данные сжатия и тратят время на тысячи коммитов в WAL.',
          'Потому что оператор INSERT в DuckDB всегда отправляет данные на внешний сервер MotherDuck.',
          'Потому что при INSERT отключается проверка типов столбцов.',
          'Потому что в DuckDB нет поддержки транзакций для локальных файлов.'
        ],
        answer: 0,
        explanation: 'Колоночные движки требуют батчевой загрузки, чтобы формировать крупные сжатые Row Groups и амортизировать цену записи в журнал.'
      },
      {
        q: '6. Стриминговый сервис сохраняет в S3 по одному Parquet-файлу размером 40 КБ каждые 2 секунды. Через два месяца запрос DuckDB за 30 дней стал выполняться 4 минуты, хотя суммарный объём всего 50 ГБ. В чём причина?',
        options: [
          'У DuckDB закончилась лицензия на расширение httpfs.',
          'В S3 накопилось более миллиона мелких файлов, и движок тратит почти всё время на сетевые запросы LIST и чтение миллионов футеров.',
          'Формат Parquet портится при хранении дольше 30 дней.',
          'Алгоритм сжатия ALP не работает на данных старше месяца.'
        ],
        answer: 1,
        explanation: 'Проблема мелких файлов (small files problem) бьёт по любому движку поверх S3. Регулярная компакция до файлов по 128–512 МБ сокращает время скана в десятки раз.'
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
