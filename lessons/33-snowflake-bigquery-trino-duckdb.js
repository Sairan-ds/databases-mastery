window.DB_LESSONS['33-snowflake-bigquery-trino-duckdb'] = {
  lead: 'Выбор аналитического хранилища почти никогда не проигрывают на бенчмарках скорости — его проигрывают на счетах из облака и стоимости команды сопровождения. Разбираем внутреннюю архитектуру и модели биллинга Snowflake, Google BigQuery, Trino и DuckDB, чтобы посчитать честный 3-летний TCO до подписания контракта.',
  html: `
    <section class="lesson-section">
      <h2 id="decoupled-olap-era">Разделение хранения и вычислений: четыре разных реализации</h2>
      <p>Старые корпоративные DWH вроде Teradata, Greenplum или раннего AWS Redshift связывали диски и процессоры в одном узле: если выросли данные, приходилось докупать дорогие серверы с лишним CPU, даже когда аналитики спали. Все современные платформы разорвали эту связку, но сделали это четырьмя разными способами:</p>
      <ul>
        <li><strong>Snowflake (Elastic Virtual Warehouses):</strong> данные лежат в объектном хранилище (S3/GCS/Azure) в виде неизменяемых <em>micro-partitions</em> (50–500 МБ до сжатия) либо открытых Iceberg-таблиц. Вычисления выделяются независимыми кластерами (Virtual Warehouses: XS, S, M, L, XL...), которые стартуют за секунды, изолируют команды друг от друга и автоматически уходят в спячку при простое.</li>
        <li><strong>Google BigQuery (Serverless Dremel + Colossus):</strong> вообще скрывает понятие серверов. Данные хранятся в распределённой ФС Google Colossus в колоночном формате Capacitor, а запросы выполняются пулом тысяч <em>слотов</em> (виртуальных единиц CPU/RAM) поверх сети Jupiter. Пользователь платит либо за каждый просканированный терабайт (On-Demand), либо за резервированные/автомасштабируемые слоты (Editions).</li>
        <li><strong>Trino (ранее PrestoSQL):</strong> чистый федеративный MPP-движок запросов без собственного хранилища. Координатор строит план и раздаёт задачи stateless-воркерам, которые читают Iceberg/Parquet из S3, PostgreSQL, Kafka или ClickHouse и могут объединять их в одном SQL-запросе. Полный контроль и ноль lock-in, но кластер нужно обслуживать самим (или покупать Starburst).</li>
        <li><strong>DuckDB / MotherDuck:</strong> радикальное упрощение для 90% объёмов до нескольких терабайт. Вместо кластера вычислений используется один мощный узел (или локальный воркер), который напрямую читает S3 Parquet/Iceberg по фиксированной цене обычной виртуальной машины.</li>
      </ul>
    </section>

    <section class="lesson-section">
      <h2 id="dwh-architecture-map">Карта архитектур: где хранятся данные и кто считает запрос</h2>
      <p>Кликните по слоям диаграммы ниже, чтобы сравнить, как четыре платформы управляют кэшем, метаданными, изоляцией нагрузки и доступом к открытым форматам.</p>

      <div class="widget-card" id="dwhMapWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Четыре архитектуры облачной и открытой аналитики</div>
            <div class="widget-subtitle">Кликните по любому компоненту, чтобы увидеть механику выполнения и скрытые ограничения</div>
          </div>
          <span class="badge badge-cobalt">Cloud DWH &amp; Query Engines</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Архитектурная карта Snowflake, BigQuery, Trino и DuckDB поверх объектного и колоночного хранилища">
              <defs>
                <marker id="dwhArrow33" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="752" height="106" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">СЛОЙ ВЫЧИСЛЕНИЙ (COMPUTE &amp; BILLING MODEL)</text>

              <rect x="14" y="138" width="752" height="112" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="158" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">СЛОЙ МЕТАДАННЫХ И ОБЪЕКТНОГО ХРАНИЛИЩА (STORAGE)</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="112" y1="108" x2="152" y2="170" marker-end="url(#dwhArrow33)" />
                <line class="svg-arrow" x1="298" y1="108" x2="365" y2="170" marker-end="url(#dwhArrow33)" />
                <line class="svg-arrow" x1="484" y1="108" x2="590" y2="170" marker-end="url(#dwhArrow33)" />
                <line class="svg-arrow" x1="670" y1="108" x2="625" y2="170" marker-end="url(#dwhArrow33)" />
              </g>

              <g class="svg-node active" data-node="snowflake" tabindex="0">
                <rect x="28" y="46" width="168" height="62" rx="10" />
                <text class="node-label" x="112" y="73" text-anchor="middle">Snowflake Warehouses</text>
                <text class="node-sub" x="112" y="92" text-anchor="middle">XS–4XL · credits/sec</text>
              </g>

              <g class="svg-node" data-node="bigquery" tabindex="0">
                <rect x="214" y="46" width="168" height="62" rx="10" />
                <text class="node-label" x="298" y="73" text-anchor="middle">BigQuery (Dremel)</text>
                <text class="node-sub" x="298" y="92" text-anchor="middle">$/TB scan или Slots</text>
              </g>

              <g class="svg-node" data-node="trino" tabindex="0">
                <rect x="400" y="46" width="168" height="62" rx="10" />
                <text class="node-label" x="484" y="73" text-anchor="middle">Trino MPP Cluster</text>
                <text class="node-sub" x="484" y="92" text-anchor="middle">Coordinator + Workers</text>
              </g>

              <g class="svg-node" data-node="duck" tabindex="0">
                <rect x="586" y="46" width="168" height="62" rx="10" />
                <text class="node-label" x="670" y="73" text-anchor="middle">DuckDB / Single Node</text>
                <text class="node-sub" x="670" y="92" text-anchor="middle">1 VM · нулевой shuffle</text>
              </g>

              <g class="svg-node" data-node="sf-storage" tabindex="0">
                <rect x="28" y="172" width="222" height="64" rx="10" />
                <text class="node-label" x="139" y="199" text-anchor="middle">Micro-partitions + Services</text>
                <text class="node-sub" x="139" y="218" text-anchor="middle">Result Cache · FoundationDB</text>
              </g>

              <g class="svg-node" data-node="bq-storage" tabindex="0">
                <rect x="278" y="172" width="222" height="64" rx="10" />
                <text class="node-label" x="389" y="199" text-anchor="middle">Colossus + Capacitor</text>
                <text class="node-sub" x="389" y="218" text-anchor="middle">Physical vs Logical Bytes</text>
              </g>

              <g class="svg-node" data-node="open-lake" tabindex="0">
                <rect x="528" y="172" width="226" height="64" rx="10" />
                <text class="node-label" x="641" y="199" text-anchor="middle">Open S3 + Apache Iceberg</text>
                <text class="node-sub" x="641" y="218" text-anchor="middle">Parquet · без lock-in</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="dwhMapInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="billing-physics">Экономика биллинга: почему один и тот же SQL стоит в 10 раз по-разному</h2>
      <p>На уровне Staff+ выбор DWH начинается не с синтаксиса SQL, а с механики тарификации. Именно модель оплаты диктует, какие ошибки аналитиков окажутся бесплатными, а какие приведут к срочному разбору с финансовым директором.</p>
      <ul>
        <li><strong>Snowflake (посекундные кредиты с минимумом 60 секунд):</strong> вы платите за время работы включённого Virtual Warehouse. Склад размера <code>X-Small</code> потребляет 1 кредит/час (~$2–4 в зависимости от редакции Standard/Enterprise), <code>Small</code> — 2 кредита, <code>Medium</code> — 4, <code>Large</code> — 8. За счёт линейного масштабирования запрос, который на XS идёт 8 минут, на L часто проходит за 1 минуту за те же деньги — но только если данных достаточно, чтобы занять все узлы L. Повторные идентичные запросы отдаются из бесплатного 24-часового Result Cache, вообще не будя склад.</li>
        <li><strong>BigQuery (On-Demand против Capacity Editions):</strong> в режиме On-Demand вы платите ~$6.25 за каждый просканированный терабайт (минимум 10 МБ на колонку). Один неудачный <code>SELECT *</code> по 10 ТБ таблице без фильтра по дате стоит $62.5 — а в цикле из BI-инструмента сгорает $3 000 за час. На больших объёмах сканирования компании переходят на <em>Editions</em> (Standard/Enterprise/Enterprise Plus) с оплатой за слото-часы ($0.04–0.06 за слот-час) и автоскейлингом слотов. Зато хранение в BigQuery в режиме physical bytes (с учётом сжатия 4–8×) часто обходится дешевле логического объёма.</li>
        <li><strong>Trino поверх S3 + Iceberg:</strong> вы платите только за сырое железо (EC2/Kubernetes, часто со спотовыми воркерами) и хранение в S3 (~$23/ТБ). Но добавляется скрытая статья, которую новички забывают вписать в таблицу: <strong>зарплата инженеров Data Platform</strong> (настройка кластера, автоскейлинг, обновления, мониторинг, компакция Iceberg). Для команды из 5 человек один выделенный инженер ($80k–160k/год) стоит дороже всего годового счёта Snowflake.</li>
        <li><strong>DuckDB / MotherDuck:</strong> одна машина на 16 vCPU / 64 ГБ RAM в облаке стоит ~$300–500 в месяц (а по запросу на 2 часа в день — вообще $30/мес). Это делает DuckDB непобедимым по цене для малых и средних объёмов ETL и ad-hoc.</li>
      </ul>
    </section>

    <section class="lesson-section">
      <h2 id="tco-calculator">Калькулятор TCO: сравниваем реальный месячный бюджет четырёх стеков</h2>
      <p>Подставьте параметры вашей компании или выберите пресет. Калькулятор считает полный бюджет в месяц: хранение + вычисления + реальную долю затрат на сопровождение инфраструктуры (FTE), чтобы сравнение managed-облака и self-hosted Trino было честным.</p>

      <div class="widget-card" id="dwhTcoWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор ежемесячного TCO аналитической платформы</div>
            <div class="widget-subtitle">Хранение + Вычисления + Стоимость сопровождения (инженерное время)</div>
          </div>
          <span class="badge badge-accent">TCO Economics Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="tcoPresets">
            <button type="button" class="preset-btn active" data-preset="startup">Стартап (1 ТБ, 4 аналитика)</button>
            <button type="button" class="preset-btn" data-preset="mid">Средний B2B (20 ТБ, BI-день)</button>
            <button type="button" class="preset-btn" data-preset="scale">Крупный e-com (120 ТБ, 24/7)</button>
            <button type="button" class="preset-btn" data-preset="burst">Редкие тяжёлые сканы (30 ТБ/день)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Объём данных в хранилище (сжатый)</span>
                <span class="calc-field-val" id="tcoStorageVal">2 ТБ</span>
              </span>
              <input type="range" id="tcoStorageInput" min="1" max="200" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Суммарно сканируется запросами в день</span>
                <span class="calc-field-val" id="tcoScanVal">1.5 ТБ/день</span>
              </span>
              <input type="range" id="tcoScanInput" min="1" max="100" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Активных часов работы аналитики в день</span>
                <span class="calc-field-val" id="tcoHoursVal">6 ч/день</span>
              </span>
              <input type="range" id="tcoHoursInput" min="1" max="24" step="1" value="6" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля инженера на self-hosted инфраструктуру ($/мес)</span>
                <span class="calc-field-val" id="tcoOpsVal">$4 000</span>
              </span>
              <input type="range" id="tcoOpsInput" min="0" max="15000" step="1000" value="4000" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Скан за месяц</div>
              <div class="metric-value" id="tcoMonthScan">60 ТБ</div>
              <div class="metric-hint" id="tcoMonthScanHint">Влияет на BigQuery On-Demand</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Самый дешёвый вариант</div>
              <div class="metric-value" id="tcoCheapest">DuckDB</div>
              <div class="metric-hint" id="tcoCheapestHint">Минимальный полный TCO</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Экономия за 3 года</div>
              <div class="metric-value" id="tcoSavings">$98 000</div>
              <div class="metric-hint" id="tcoSavingsHint">Лидер против самого дорогого</div>
            </div>
          </div>

          <div class="bar-rows" id="tcoBars"></div>
          <div class="calc-verdict" id="tcoVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="dwh-comparison-tabs">Честная дуэль: когда побеждает каждая из четырёх платформ</h2>
      <p>Разберите детали эксплуатации, экосистемы и выхода из lock-in по каждому игроку.</p>

      <div class="widget-card" id="dwhTabsWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Профили платформ: Snowflake, BigQuery, Trino и DuckDB</div>
            <div class="widget-subtitle">Сильные стороны, реальные минусы и сценарии, где платформа окупается</div>
          </div>
          <span class="badge badge-violet">Platform Profiles</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="sf">Snowflake</button>
            <button type="button" class="tab-btn" data-tab="bq">Google BigQuery</button>
            <button type="button" class="tab-btn" data-tab="trino">Trino / Starburst</button>
            <button type="button" class="tab-btn" data-tab="duck">DuckDB + ClickHouse</button>
          </div>

          <div class="tab-panel active" data-panel="sf">
            <p><strong>За что любят:</strong> минимальный порог входа, изолированные Virtual Warehouses (отдельный склад для ETL, отдельный для BI, отдельный для Data Science — никто никому не мешает), Zero-Copy Cloning (мгновенная копия prod-базы на 50 ТБ для тестов без копирования байтов), поддержка Iceberg-таблиц и работа сразу в AWS, GCP и Azure.</p>
            <p><strong>Где больно:</strong> без жёстких Resource Monitors и auto-suspend счёт незаметно улетает в десятки тысяч долларов; высокая задержка на мелких точечных запросах (не подходит под user-facing API).</p>
          </div>

          <div class="tab-panel" data-panel="bq">
            <p><strong>За что любят:</strong> настоящий serverless — не нужно подбирать размер кластера XS/M/XL и ждать прогрева; феноменальная пропускная способность на сканах десятков терабайт за секунды; встроенный BI Engine (in-memory ускоритель), BigQuery ML и тесная связка с экосистемой GCP и GA4.</p>
            <p><strong>Где больно:</strong> жёсткая привязка к Google Cloud; в On-Demand режиме один неаккуратный запрос без partition filter стоит сотни долларов; тонкая настройка слотов и резерваций в Editions требует опыта.</p>
          </div>

          <div class="tab-panel" data-panel="trino">
            <p><strong>За что любят:</strong> абсолютная независимость от облачного вендора, открытый Apache 2.0, нативная работа с Apache Iceberg/Delta/Hudi и <strong>федерация</strong> (один SQL объединяет данные из S3 Iceberg, PostgreSQL и Elasticsearch). При больших постоянных объёмах сканирования (десятки ТБ/день) и наличии платформы self-hosted Trino в 2–4 раза дешевле Snowflake и BigQuery.</p>
            <p><strong>Где больно:</strong> требует сильной Data Platform команды (тюнинг памяти JVM, fault-tolerant execution, автоскейлинг воркеров, права доступа через Ranger/OPA, обслуживание Iceberg).</p>
          </div>

          <div class="tab-panel" data-panel="duck">
            <p><strong>За что любят:</strong> связка «S3 Parquet/Iceberg + DuckDB для пакетных расчётов и ad-hoc + ClickHouse Cloud/Self-hosted для горячих BI-витрин» часто закрывает задачи компании с 1–30 ТБ данных за доли от цены классического корпоративного DWH.</p>
            <p><strong>Где больно:</strong> меньше «коробочного» governance (единый каталог прав на колонки, аудит доступа, маскирование PII из коробки), чем в Snowflake или BigQuery — всё это придётся собирать осознанно.</p>
          </div>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Критерий</th>
              <th>Snowflake</th>
              <th>BigQuery</th>
              <th>Trino (+ Iceberg)</th>
              <th>DuckDB (Single Node)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Модель оплаты</strong></td>
              <td>Кредиты/сек за склад + S3</td>
              <td>$/ТБ скана или слот-часы</td>
              <td>VM / K8s + S3 + инженеры</td>
              <td>1 VM (или MotherDuck)</td>
            </tr>
            <tr>
              <td><strong>Мультиоблачность</strong></td>
              <td>AWS, GCP, Azure</td>
              <td>Только GCP (Omni — огранич.)</td>
              <td>Любое облако и bare-metal</td>
              <td>Где угодно (локально / облако)</td>
            </tr>
            <tr>
              <td><strong>Федерация источников</strong></td>
              <td>Внешние таблицы / Iceberg</td>
              <td>BigLake / External Tables</td>
              <td>Лучшая (50+ коннекторов)</td>
              <td>PG, MySQL, SQLite, S3, Iceberg</td>
            </tr>
            <tr>
              <td><strong>Порог входа команды</strong></td>
              <td class="mono">Очень низкий</td>
              <td class="mono">Очень низкий</td>
              <td class="mono">Высокий (нужен Platform)</td>
              <td class="mono">Минимальный</td>
            </tr>
            <tr>
              <td><strong>Управление правами / PII</strong></td>
              <td>Зрелое (RBAC, Masking, CLS)</td>
              <td>Зрелое (IAM, Policy Tags)</td>
              <td>Через Apache Ranger / Starburst</td>
              <td>На уровне бакета / каталога</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="dwh-cost-traps">Четыре способа сжечь годовой бюджет облачного DWH за выходные</h2>
      <p>Облачный биллинг прощает слабую оптимизацию ровно до конца месяца. Разберите четыре реальных инцидента, которые регулярно случаются в продакшене.</p>

      <div class="accordion-list" id="dwhTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Auto-suspend на 10 минут при кроне раз в 5 минут в Snowflake</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Склад размера <code>Large</code> (8 кредитов/час) настроен на засыпание через 10 минут бездействия. Аналитик повесил лёгкий скрипт проверки качества данных раз в 5 минут. В итоге склад не засыпает <em>никогда</em>: работает 24 часа × 30 дней и сжигает 5 760 кредитов (~$17 000/мес) ради крошечной проверки. Правило: ставьте <code>AUTO_SUSPEND = 60</code> секунд и выносите частые лёгкие задачи на отдельный <code>X-Small</code> склад.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. SELECT * без require_partition_filter в BigQuery On-Demand</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>В BigQuery колонки тарифицируются по объёму прочитанных байтов. Запрос <code>SELECT * FROM events LIMIT 100</code> в BigQuery <strong>не ограничивает объём сканирования</strong>: он просканирует все 15 ТБ таблицы за $93, чтобы вернуть 100 строк. Обязательно включайте опцию <code>require_partition_filter = true</code> на всех крупных таблицах и задавайте квоту <code>maximum_bytes_billed</code> для пользователей и BI-аккаунтов.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Недооценка перегрузки Координатора в Trino</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>В Trino можно добавить хоть 100 воркеров, но классический кластер имеет один координатор, который парсит SQL, общается с Iceberg-каталогом и планирует сплиты. При 200 одновременных мелких дашбордных запросах или миллионах мелких файлов в S3 координатор уходит в 100% CPU и GC-паузы, роняя весь кластер. Лечится компакцией файлов, пулами ресурсов (Resource Groups) и маршрутизацией между несколькими кластерами (Trino Gateway).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Кросс-региональный egress-трафик поверх S3</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Данные лежат в AWS <code>us-east-1</code>, а аналитический кластер (Snowflake / BigQuery / Trino) подняли в <code>eu-central-1</code> или в другом облаке. Скачивание 10 ТБ в день через границу региона или облака по тарифу ~$0.02–0.09/ГБ превращается в $6 000–$27 000 в месяц только за сетевой трафик, не считая деградации задержки. Вычисления всегда должны жить в том же регионе, что и бакет данных.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-33">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте умение читать экономику облачных DWH, предотвращать утечки бюджета и выбирать движок под масштаб компании.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-33">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: FinOps-чек-лист для вашего DWH</div>
        <p>Запишите в заметки четыре защитных барьера для вашего текущего или планируемого аналитического стека: (1) лимит сканирования или кредитов на один запрос и на день (Resource Monitor / <code>maximum_bytes_billed</code>); (2) разделение тяжёлого ETL и пользовательского BI по разным пулам вычислений; (3) правило партиционирования и кластеризации для топ-3 самых дорогих таблиц; (4) порог месячного счёта, при котором вы пересчитаете экономику в пользу перехода с managed DWH на Iceberg + Trino/DuckDB (или наоборот).</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Benoit Dageville et al. — «The Snowflake Elastic Data Warehouse» (SIGMOD 2016)</strong> — классическая статья о трёхслойной архитектуре Snowflake, micro-partitions и виртуальных складах.</li>
        <li><strong>Sergey Melnik et al. — «Dremel: A Decade of Interactive SQL Analysis at Web Scale» (VLDB 2020)</strong> — эволюция движка Google BigQuery от дерева серверов к бессерверным слотам и формату Capacitor.</li>
        <li><strong>Matt Fuller, Manfred Moser, Martin Traverso — «Trino: The Definitive Guide» (O’Reilly)</strong> — подробный разбор архитектуры координатора, воркеров, коннекторов и тюнинга Trino.</li>
        <li><strong>Snowflake, Google Cloud BigQuery &amp; Starburst Pricing Documentation</strong> — актуальные правила тарификации кредитов, слотов Editions и хранения.</li>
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

    /* 1. Interactive DWH Map Diagram */
    const mapDetails = {
      snowflake: {
        title: 'Snowflake Virtual Warehouses',
        badge: 'Изоляция нагрузок',
        desc: 'Независимые кластеры вычислений (от XS = 1 узел до 6XL), подключающиеся к единому хранилищу. Локальный SSD-кэш склада сохраняет горячие micro-partitions, пока склад не уснул.',
        leftLabel: 'Главный плюс',
        leftVal: 'Ночной ETL на XL-складе никак не замедляет утренний BI-отдел на отдельном M-складе. Автомасштабирование Multi-Cluster снимает очереди.',
        rightLabel: 'Главная ловушка',
        rightVal: 'Кредиты тикают за всё время бодрствования склада, даже если он занят на 5%. Обязательны короткий auto-suspend и Resource Monitors.'
      },
      bigquery: {
        title: 'Google BigQuery (Dremel Serverless Slots)',
        badge: 'Ноль управления серверами',
        desc: 'Запрос разбивается на стадии, которые исполняют тысячи общих слотов Google с обменом через распределённую память (shuffle tier). Старт без прогрева кластера.',
        leftLabel: 'Два режима оплаты',
        leftVal: 'On-Demand (~$6.25/ТБ скана) выгоден при редких запросах; Editions (слоты) защищают бюджет при интенсивном сканировании десятков ТБ/день.',
        rightLabel: 'Главная ловушка',
        rightVal: 'SELECT * LIMIT 100 в On-Demand всё равно тарифицирует полный скан таблицы. Защита: require_partition_filter и maximum_bytes_billed.'
      },
      trino: {
        title: 'Trino MPP Cluster (Coordinator + Workers)',
        badge: 'Федерация и Apache 2.0',
        desc: 'Stateless-кластер на Java, читающий данные напрямую из десятков коннекторов (Iceberg, Delta, Postgres, Kafka, ClickHouse) без копирования в закрытый формат.',
        leftLabel: 'Экономика масштаба',
        leftVal: 'На объёмах скана > 20–50 ТБ/день на спотовых узлах K8s/EC2 обходится в 2–4 раза дешевле коммерческих DWH.',
        rightLabel: 'Цена владения',
        rightVal: 'Нет бесплатной магии: нужны инженеры для тюнинга JVM, памяти, безопасности (Ranger), автоскейлинга и компакции Iceberg.'
      },
      duck: {
        title: 'DuckDB / Single-Node Analytics',
        badge: 'Фиксированная цена 1 VM',
        desc: 'Встраиваемый C++ движок, запускаемый на одной крупной машине или в контейнерах оркестратора (Airflow/Dagster) напрямую поверх Parquet и Iceberg в S3.',
        leftLabel: 'Где бьёт всех по TCO',
        leftVal: 'Для датасетов 0.1–5 ТБ и пакетного ETL/dbt убирает и счета облачных DWH, и сложность распределённых кластеров.',
        rightLabel: 'Где упирается',
        rightVal: 'Не заменяет корпоративный многопользовательский DWH с сотнями одновременных аналитиков и сложным RBAC/маскированием колонок.'
      },
      'sf-storage': {
        title: 'Snowflake Cloud Services & Micro-partitions',
        badge: 'Автоматический pruning',
        desc: 'Таблицы автоматически режутся на неизменяемые колоночные micro-partitions (50–500 МБ до сжатия). Слой Cloud Services (метаданные поверх FoundationDB) хранит min/max каждой колонки и Result Cache.',
        leftLabel: 'Zero-Copy Cloning',
        leftVal: 'Копирование 50 ТБ таблицы для staging-среды занимает секунды и не удваивает счёт за хранение, пока строки не изменены.',
        rightLabel: 'Открытость',
        rightVal: 'Snowflake поддерживает Iceberg-таблицы (в том числе через открытый каталог Apache Polaris), снижая риск жёсткого lock-in.'
      },
      'bq-storage': {
        title: 'Google Colossus + Capacitor Storage',
        badge: 'Physical vs Logical Bytes',
        desc: 'Колоночный формат Capacitor на распределённой ФС Colossus с автоматическим ре-кодированием, сортировкой и Time Travel (до 7 дней).',
        leftLabel: 'Хитрость экономии',
        leftVal: 'Переключение биллинга хранения на Physical Bytes (сжатый размер) часто режет счёт за хранение в 2–4 раза, если данные хорошо сжимаются.',
        rightLabel: 'Неактивные данные',
        rightVal: 'Партиции, не менявшиеся 90 дней, автоматически дешевеют вдвое (Long-Term Storage).'
      },
      'open-lake': {
        title: 'Open Object Storage (S3/GCS) + Apache Iceberg',
        badge: '~$23 / ТБ в месяц',
        desc: 'Открытые Parquet-файлы под управлением каталога Iceberg. Одни и те же данные без копирования читают Trino, DuckDB, Spark, StarRocks, ClickHouse и Snowflake.',
        leftLabel: 'Стратегический плюс',
        leftVal: 'Вычислительный движок можно сменить за неделю без миграции петабайтов и без переговоров с вендором о выгрузке.',
        rightLabel: 'Обязательная рутина',
        rightVal: 'Требует регулярной компакции мелких файлов и чистки снапшотов (либо использования managed-слоя вроде AWS S3 Tables).'
      }
    };

    const inspector = rootEl.querySelector('#dwhMapInspector');
    const svgNodes = rootEl.querySelectorAll('#dwhMapWidget .svg-node');

    function selectMapNode(key) {
      const data = mapDetails[key] || mapDetails.snowflake;
      svgNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === key));
      inspector.innerHTML = `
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
      node.addEventListener('click', () => selectMapNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectMapNode(node.dataset.node);
        }
      });
    });
    selectMapNode('snowflake');

    /* 2. TCO Calculator */
    const presets = {
      startup: { storage: 2, scan: 2, hours: 6, ops: 4000 },
      mid: { storage: 20, scan: 12, hours: 12, ops: 6000 },
      scale: { storage: 120, scan: 55, hours: 22, ops: 8000 },
      burst: { storage: 40, scan: 35, hours: 3, ops: 5000 }
    };

    const storageInput = rootEl.querySelector('#tcoStorageInput');
    const scanInput = rootEl.querySelector('#tcoScanInput');
    const hoursInput = rootEl.querySelector('#tcoHoursInput');
    const opsInput = rootEl.querySelector('#tcoOpsInput');

    const storageVal = rootEl.querySelector('#tcoStorageVal');
    const scanVal = rootEl.querySelector('#tcoScanVal');
    const hoursVal = rootEl.querySelector('#tcoHoursVal');
    const opsVal = rootEl.querySelector('#tcoOpsVal');

    const monthScanEl = rootEl.querySelector('#tcoMonthScan');
    const monthScanHintEl = rootEl.querySelector('#tcoMonthScanHint');
    const cheapestEl = rootEl.querySelector('#tcoCheapest');
    const cheapestHintEl = rootEl.querySelector('#tcoCheapestHint');
    const savingsEl = rootEl.querySelector('#tcoSavings');
    const savingsHintEl = rootEl.querySelector('#tcoSavingsHint');
    const barsEl = rootEl.querySelector('#tcoBars');
    const verdictEl = rootEl.querySelector('#tcoVerdict');
    const presetBtns = rootEl.querySelectorAll('#tcoPresets .preset-btn');

    function fmtUsd(n) {
      return '$' + Math.round(n).toLocaleString('en-US');
    }

    function updateTco() {
      const storageTb = Number(storageInput.value);
      const scanDayTb = Number(scanInput.value);
      const hoursDay = Number(hoursInput.value);
      const opsCost = Number(opsInput.value);

      storageVal.textContent = `${storageTb} ТБ`;
      scanVal.textContent = `${scanDayTb} ТБ/день`;
      hoursVal.textContent = `${hoursDay} ч/день`;
      opsVal.textContent = fmtUsd(opsCost);

      const monthScanTb = scanDayTb * 30;
      monthScanEl.textContent = `${monthScanTb.toLocaleString('ru-RU')} ТБ`;
      monthScanHintEl.textContent =
        monthScanTb > 300
          ? 'Высокий скан: BigQuery On-Demand станет дорогим'
          : 'Умеренный объём сканирования в месяц';

      // Storage base (~$23/TB S3/Snowflake, ~$20/TB BQ logical/compressed mix)
      const s3Storage = storageTb * 23;
      const bqStorage = storageTb * 20;

      // 1. Snowflake: warehouse size scales with daily scan density per active hour
      const tbPerHour = scanDayTb / Math.max(1, hoursDay);
      const sfCreditsPerHour = tbPerHour <= 0.5 ? 2 : tbPerHour <= 2 ? 4 : tbPerHour <= 6 ? 8 : 16;
      const sfCreditPrice = 3.0; // Enterprise avg
      const sfCompute = sfCreditsPerHour * hoursDay * 30 * sfCreditPrice;
      const sfTotal = s3Storage + sfCompute + Math.round(opsCost * 0.15);

      // 2. BigQuery On-Demand ($6.25/TB scanned, first 1TB free)
      const bqOdCompute = Math.max(0, monthScanTb - 1) * 6.25;
      const bqOdTotal = bqStorage + bqOdCompute + Math.round(opsCost * 0.12);

      // 3. BigQuery Editions (Autoscale slots ~$0.06/slot-hour, 100-slot increments)
      const neededSlots = Math.max(100, Math.ceil((tbPerHour * 140) / 100) * 100);
      const bqSlotCompute = neededSlots * hoursDay * 30 * 0.06;
      const bqSlotTotal = bqStorage + bqSlotCompute + Math.round(opsCost * 0.18);

      // 4. Self-hosted Trino + Iceberg (EC2/K8s compute + S3 + Platform Ops FTE)
      const trinoNodes = Math.max(3, Math.ceil(tbPerHour * 2.5) + 1);
      const trinoCompute = trinoNodes * 0.42 * hoursDay * 30 + 180; // coordinator + spot/on-demand workers
      const trinoTotal = s3Storage + trinoCompute + opsCost;

      // 5. DuckDB (1 strong VM + S3 + light ops) - note feasibility limit
      const duckFeasible = storageTb <= 15 && scanDayTb <= 8;
      const duckCompute = storageTb <= 3 ? 280 : 680;
      const duckTotal = s3Storage + duckCompute + Math.round(opsCost * 0.25);

      const options = [
        { name: 'Snowflake (Warehouses)', cost: sfTotal, detail: `${sfCreditsPerHour} кред/ч`, feasible: true },
        { name: 'BigQuery On-Demand', cost: bqOdTotal, detail: `$6.25/ТБ`, feasible: true },
        { name: 'BigQuery Editions (Slots)', cost: bqSlotTotal, detail: `${neededSlots} слотов`, feasible: true },
        { name: 'Trino + Iceberg (Self)', cost: trinoTotal, detail: `${trinoNodes} ${pluralRu(trinoNodes, ['узел', 'узла', 'узлов'])} + Ops`, feasible: true },
        { name: 'DuckDB + S3 (1 узел)', cost: duckTotal, detail: duckFeasible ? '1 крупная VM' : 'выше предела 1 узла', feasible: duckFeasible }
      ];

      const validOptions = options.filter((o) => o.feasible);
      const sorted = [...validOptions].sort((a, b) => a.cost - b.cost);
      const best = sorted[0];
      const worst = sorted[sorted.length - 1];
      const maxCost = Math.max(...options.map((o) => o.cost), 1);

      cheapestEl.textContent = best.name.split(' ')[0];
      cheapestHintEl.textContent = `${fmtUsd(best.cost)}/мес (${best.detail})`;

      const savings3y = Math.max(0, (worst.cost - best.cost) * 36);
      savingsEl.textContent = fmtUsd(savings3y);
      savingsHintEl.textContent = `${best.name.split(' ')[0]} против ${worst.name.split(' ')[0]}`;

      barsEl.innerHTML = options
        .map((o) => {
          const pct = Math.max(8, Math.round((o.cost / maxCost) * 100));
          const fill = !o.feasible
            ? 'bar-fill-bad'
            : o.cost <= best.cost * 1.25
            ? 'bar-fill-ok'
            : o.cost <= best.cost * 2.1
            ? 'bar-fill-warn'
            : 'bar-fill-bad';
          const rightText = o.feasible ? `${fmtUsd(o.cost)}/мес · ${o.detail}` : `не подходит · ${o.detail}`;
          return `
            <div class="bar-row">
              <strong>${o.name}</strong>
              <div class="bar-track"><div class="bar-fill ${fill}" style="width: ${pct}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${rightText}</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (best.name.startsWith('DuckDB')) {
        verdict = `На объёме <strong>${storageTb} ТБ</strong> и скане ${scanDayTb} ТБ/день побеждает <strong>DuckDB поверх S3</strong> (${fmtUsd(best.cost)}/мес): кластеры и облачные DWH на этом масштабе создают лишнюю переплату, а self-hosted Trino съедается стоимостью инженера (${fmtUsd(opsCost)}/мес).`;
      } else if (best.name.startsWith('Trino')) {
        verdict = `При скане <strong>${monthScanTb} ТБ/мес</strong> и ${hoursDay} ч/день активной работы <strong>Trino + Iceberg</strong> (${fmtUsd(best.cost)}/мес с учётом инженеров) становится самым выгодным выбором: экономия на вычислениях полностью окупает свою Data Platform команду.`;
      } else if (best.name.startsWith('BigQuery On-Demand')) {
        verdict = `Выигрывает <strong>BigQuery On-Demand</strong> (${fmtUsd(best.cost)}/мес): при умеренном скане (${scanDayTb} ТБ/день) и коротких всплесках плата строго за байты бьёт и постоянно включённые склады, и содержание своей команды Trino.`;
      } else if (best.name.startsWith('BigQuery Editions')) {
        verdict = `Выигрывает <strong>BigQuery Editions</strong> (${fmtUsd(best.cost)}/мес на ${neededSlots} слотах): объём сканирования (${monthScanTb} ТБ/мес) уже перерос тариф On-Demand (${fmtUsd(bqOdTotal)}/мес), но слоты всё ещё дешевле содержания собственной инфраструктуры.`;
      } else {
        verdict = `Оптимальный баланс — <strong>Snowflake</strong> (${fmtUsd(best.cost)}/мес на ${sfCreditsPerHour} кред/ч): при ${hoursDay} ч/день активной работы auto-suspend удерживает счёт ниже BigQuery On-Demand (${fmtUsd(bqOdTotal)}/мес), не требуя штата инженеров под Trino.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [storageInput, scanInput, hoursInput, opsInput].forEach((el) => {
      el.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateTco();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        storageInput.value = p.storage;
        scanInput.value = p.scan;
        hoursInput.value = p.hours;
        opsInput.value = p.ops;
        updateTco();
      });
    });
    updateTco();

    /* 3. Tabs */
    const tabBtns = rootEl.querySelectorAll('#dwhTabsWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#dwhTabsWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#dwhTraps .accordion-item').forEach((item) => {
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
        q: '1. Аналитик в BigQuery (тариф On-Demand) выполняет «SELECT * FROM clickstream LIMIT 50» по таблице на 12 ТБ, чтобы посмотреть примеры строк. Сколько данных он просканирует и оплатит?',
        options: [
          'Ровно 50 строк (~10 КБ), потому что LIMIT останавливает чтение на старте.',
          'Все 12 ТБ таблицы (~$75 за один клик), так как LIMIT применяется уже после сканирования выбранных колонок; для просмотра образца нужен бесплатный Table Preview.',
          'Только 10 МБ благодаря кэшу метаданных Colossus.',
          'Ноль, потому что запросы с LIMIT в BigQuery не тарифицируются.'
        ],
        answer: 1,
        explanation: 'LIMIT в BigQuery не снижает объём сканирования в On-Demand. Защитой служат Table Preview API, выбор конкретных колонок и обязательные partition filters.'
      },
      {
        q: '2. В Snowflake склад размера Large (8 кредитов/час) имеет AUTO_SUSPEND = 600 секунд. Небольшой Airflow-датчик проверяет свежесть данных раз в 7 минут. К чему это приведёт?',
        options: [
          'Склад никогда не успеет уснуть и будет списывать 8 кредитов каждый час круглосуточно (~$17k/мес) ради микроскопических запросов.',
          'Snowflake автоматически понизит размер склада до X-Small для мелких запросов.',
          'Датчик получит ошибку таймаута, потому что Large-склад не принимает короткие SQL-запросы.',
          'Запросы датчика будут бесплатными, если в них нет GROUP BY.'
        ],
        answer: 0,
        explanation: 'Таймер auto-suspend сбрасывается при каждом запросе, который не попал в Result Cache. Для кронов нужно ставить AUTO_SUSPEND = 60 и выносить их на отдельный X-Small склад.'
      },
      {
        q: '3. Стартап из 12 разработчиков хранит 1.5 ТБ данных и тратит $1 200/мес на Snowflake. Новый техлид предлагает «сэкономить и переехать на свой кластер Trino + Iceberg в Kubernetes». Что упущено в расчёте?',
        options: [
          'Trino не умеет читать таблицы меньше 10 ТБ.',
          'Формат Iceberg не работает в Kubernetes.',
          'Скрытый TCO эксплуатации: даже половина рабочего времени одного инженера Data Platform стоит $4 000–$7 000/мес, что в разы перекрывает весь счёт Snowflake.',
          'В Trino нельзя писать запросы с оконными функциями.'
        ],
        answer: 2,
        explanation: 'Self-hosted Trino экономит деньги только на масштабе, когда экономия на облачном compute существенно превышает стоимость команды сопровождения.'
      },
      {
        q: '4. Компания хранит 80 ТБ в AWS S3 (Iceberg) и ежедневно сканирует 60 ТБ силами 30 аналитиков и регулярного ETL, причём уже есть сильная Data Platform команда из 4 инженеров. Какой вариант даёт лучший контроль TCO и отсутствие vendor lock-in?',
        options: [
          'BigQuery On-Demand через кросс-облачное чтение из AWS S3.',
          'Один локальный файл DuckDB на ноутбуке руководителя аналитики.',
          'Загрузить все 80 ТБ в один сервер PostgreSQL и строить отчёты по нему.',
          'Trino (или StarRocks) поверх существующего S3 Iceberg в том же регионе AWS со спотовыми воркерами и общим каталогом.'
        ],
        answer: 3,
        explanation: 'При 1 800 ТБ скана в месяц BigQuery On-Demand стоил бы >$11 000/мес плюс кросс-облачный egress. При готовой платформенной команде Trino/StarRocks в том же регионе AWS кратно дешевле.'
      },
      {
        q: '5. Зачем в Snowflake существует механизм Zero-Copy Cloning, и как он работает физически?',
        options: [
          'Создаёт независимую копию таблицы или базы на уровне метаданных (ссылок на те же неизменяемые micro-partitions), не копируя байты до момента реальных изменений (Copy-on-Write).',
          'Сжимает базу алгоритмом Gzip и скачивает её на локальный компьютер разработчика.',
          'Выключает все реплики чтения, чтобы освободить место на диске.',
          'Переносит данные из S3 в оперативную память виртуального склада.'
        ],
        answer: 0,
        explanation: 'Поскольку micro-partitions иммутабельны, клонирование 50 ТБ таблицы для staging-проверки dbt занимает секунды и стоит $0 за хранение неизменённых блоков.'
      },
      {
        q: '6. После миграции BigQuery-таблиц с тарификации Logical Bytes на Physical Bytes счёт за хранение упал в 3.2 раза без удаления данных. Почему это произошло?',
        options: [
          'Google отключил репликацию между дата-центрами для этой таблицы.',
          'BigQuery перестал хранить данные в колоночном формате.',
          'Колоночный формат Capacitor сжимает однотипные аналитические данные в 4–8 раз, поэтому оплата за реальный сжатый объём (даже по более высокой ставке за ГБ) оказалась выгоднее логического объёма.',
          'Все таблицы старше 7 дней автоматически удалились.'
        ],
        answer: 2,
        explanation: 'Если коэффициент сжатия таблицы превышает ~2.5× (типично для событий и логов), биллинг по Physical Bytes стабильно экономит бюджет (с поправкой на объём Time Travel и fail-safe).'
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
