window.DB_LESSONS['32-clickhouse-vs-starrocks-doris'] = {
  lead: 'Ещё пять лет назад ответ на вопрос «что ставить под real-time OLAP» почти автоматически звучал как ClickHouse. К 2026 году у него появились два сильных MPP-соперника: StarRocks и Apache Doris. Разбираем разницу в архитектуре кластера, оптимизации многотабличных JOIN, частых upsert-обновлениях и работе напрямую с Iceberg Lakehouse.',
  html: `
    <section class="lesson-section">
      <h2 id="olap-realtime-split">Почему рынок real-time OLAP перестал быть театром одного актёра</h2>
      <p>ClickHouse создавался для задачи Яндекс.Метрики: принимать миллионы событий в секунду, предельно плотно сжимать колонки и за десятки миллисекунд считать агрегаты по широким плоским таблицам. В этой дисциплине он по-прежнему выдаёт рекордную скорость на доллар железа и лидирует в ClickBench.</p>
      <p>Но у классического BI и корпоративной аналитики есть два требования, которые годами причиняли боль пользователям ClickHouse: <strong>многотабличные JOIN</strong> по схеме «звезда» или «снежинка» (5–8 таблиц фактов и измерений без предварительной денормализации) и <strong>частые точечные обновления строк</strong> (поток CDC из PostgreSQL/MySQL, где статусы заказов и остатки меняются десятки раз в минуту).</p>
      <p>Именно в эту брешь зашли <strong>Apache Doris</strong> (выросший из Baidu Palo) и его форк <strong>StarRocks</strong> (разработанный командой CelerData). Оба движка построены как полноценные MPP-системы (Massively Parallel Processing) с Cost-Based Optimizer (CBO), распределённым shuffle/broadcast JOIN, моделью хранения с быстрым upsert (Primary Key / Merge-on-Write) и нативным кэшированием таблиц Apache Iceberg. ClickHouse в 2024–2026 тоже сделал большой рывок (новый планировщик Analyzer, параллельный Hash Join, SharedMergeTree поверх S3, Lightweight Deletes и патчи), поэтому честное сравнение сегодня требует смотреть на внутреннюю механику обоих лагерей.</p>
    </section>

    <section class="lesson-section">
      <h2 id="mpp-vs-mergetree-arch">Два разных взгляда на кластер: ClickHouse против StarRocks / Doris</h2>
      <p>На уровне сети и ролей узлов эти системы устроены по-разному. В ClickHouse каждый узел исторически сам себе и координатор, и исполнитель (симметричная схема поверх ClickHouse Keeper, а в облаке — SharedMergeTree поверх S3). В StarRocks и Apache Doris роли строго разделены на лёгкие узлы координации <strong>FE (Frontend)</strong> с метаданными и CBO-оптимизатором и рабочие узлы <strong>BE / CN (Backend / Compute Nodes)</strong>, которые обмениваются данными по сети в процессе MPP-плана.</p>

      <div class="widget-card" id="olapArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Сравнение топологии кластера: ClickHouse vs StarRocks / Apache Doris</div>
            <div class="widget-subtitle">Кликните по любому компоненту, чтобы увидеть, как планируются запросы, JOIN и шардирование</div>
          </div>
          <span class="badge badge-cobalt">MPP vs MergeTree</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Сравнение архитектуры ClickHouse (Keeper, MergeTree шард, SharedMergeTree S3) и StarRocks/Doris (Frontend CBO, MPP Shuffle BE/CN, Primary Key MoW)">
              <defs>
                <marker id="olapArrow32" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="366" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">CLICKHOUSE (MERGETREE / SHARED)</text>

              <rect x="400" y="14" width="366" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="414" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">STARROCKS / APACHE DORIS (MPP)</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="197" y1="114" x2="112" y2="152" marker-end="url(#olapArrow32)" />
                <line class="svg-arrow" x1="197" y1="114" x2="282" y2="152" marker-end="url(#olapArrow32)" />
                <line class="svg-arrow" x1="583" y1="114" x2="498" y2="152" marker-end="url(#olapArrow32)" />
                <line class="svg-arrow" x1="583" y1="114" x2="668" y2="152" marker-end="url(#olapArrow32)" />
                <line class="svg-arrow" x1="566" y1="186" x2="598" y2="186" marker-end="url(#olapArrow32)" />
              </g>

              <g class="svg-node active" data-node="ch-coord" tabindex="0">
                <rect x="34" y="50" width="326" height="64" rx="10" />
                <text class="node-label" x="197" y="77" text-anchor="middle">ClickHouse Node + Keeper</text>
                <text class="node-sub" x="197" y="97" text-anchor="middle">Analyzer · Distributed Table · Local/Parallel</text>
              </g>

              <g class="svg-node" data-node="ch-parts" tabindex="0">
                <rect x="34" y="154" width="154" height="72" rx="10" />
                <text class="node-label" x="111" y="184" text-anchor="middle">MergeTree Parts</text>
                <text class="node-sub" x="111" y="204" text-anchor="middle">гранулы 8192 · MV</text>
              </g>

              <g class="svg-node" data-node="ch-s3" tabindex="0">
                <rect x="206" y="154" width="154" height="72" rx="10" />
                <text class="node-label" x="283" y="184" text-anchor="middle">SharedMergeTree</text>
                <text class="node-sub" x="283" y="204" text-anchor="middle">S3 + NVMe кэш</text>
              </g>

              <g class="svg-node" data-node="sr-fe" tabindex="0">
                <rect x="420" y="50" width="326" height="64" rx="10" />
                <text class="node-label" x="583" y="77" text-anchor="middle">Frontend Nodes (FE · Raft + CBO)</text>
                <text class="node-sub" x="583" y="97" text-anchor="middle">MySQL-протокол · Join Reorder · Catalog</text>
              </g>

              <g class="svg-node" data-node="sr-be" tabindex="0">
                <rect x="420" y="154" width="144" height="72" rx="10" />
                <text class="node-label" x="492" y="184" text-anchor="middle">BE / CN (MPP)</text>
                <text class="node-sub" x="492" y="204" text-anchor="middle">Shuffle / Broadcast</text>
              </g>

              <g class="svg-node" data-node="sr-pk" tabindex="0">
                <rect x="600" y="154" width="146" height="72" rx="10" />
                <text class="node-label" x="673" y="184" text-anchor="middle">Primary Key / Lake</text>
                <text class="node-sub" x="673" y="204" text-anchor="middle">Delete+Insert · Iceberg</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="olapArchInspector"></div>
        </div>
      </div>

      <p>Разница в интерфейсе тоже заметна сразу: StarRocks и Apache Doris говорят по <strong>протоколу MySQL</strong> (можно подключить любой BI-инструмент — Superset, Metabase, Tableau, PowerBI — стандартным MySQL-драйвером), а ClickHouse использует собственный HTTP/Native протокол и свой диалект SQL с десятками специализированных комбинаторов вроде <code>uniqExactIf</code> и <code>argMax</code>.</p>
    </section>

    <section class="lesson-section">
      <h2 id="joins-and-upserts">Два главных поля боя: многотабличные JOIN и real-time Upsert</h2>
      <h3>1. Как выполняются JOIN</h3>
      <p>В <strong>ClickHouse</strong> лучшим паттерном остаётся денормализация таблицы при записи (либо использование <code>Dictionaries</code> в RAM для справочников до нескольких гигабайт). Когда приходится делать распределённый <code>JOIN</code> двух больших таблиц по 500 млн строк, ClickHouse исторически пересылал правую таблицу на каждый шард или требовал явного ручного шардирования по ключу соединения (<code>GLOBAL JOIN</code>). В новых версиях добавили parallel hash join и алгоритмы с внешней памятью (<code>grace_hash</code>), но полноценного распределённого перераспределения данных между стадиями (multi-stage shuffle) с автоматической перестановкой 6 таблиц по гистограммам в open-source ядре всё ещё нет.</p>
      <p><strong>StarRocks и Apache Doris</strong> изначально построены как распределённые MPP-базы с полноценным <strong>Cost-Based Optimizer (CBO)</strong>. Оптимизатор собирает гистограммы колонок, сам меняет порядок соединения 5–10 таблиц, выбирает между Broadcast Join (рассылка маленького справочника), Shuffle Join (перехэширование обеих таблиц по сети), Bucket Shuffle и Colocate Join (нулевой сетевой трафик, если таблицы заранее разложены по общему ключу бакетов), а также проталкивает <strong>Runtime Filters</strong> (Bloom-фильтры из правой ветки JOIN прямо в сканер левой таблицы). На бенчмарках вроде TPC-H и SSB с нормализованными схемами StarRocks и Doris стабильно опережают ClickHouse в 2–6 раз.</p>

      <h3>2. Как работают UPDATE, DELETE и CDC Upsert</h3>
      <p>В <strong>ClickHouse</strong> канонический способ дедупликации потока обновлений из PostgreSQL — движок <code>ReplacingMergeTree</code>. Новые версии строки просто дописываются, а реальное схлопывание дублей происходит позже при фоновых слияниях кусков (Merge). Чтобы не видеть старые версии, запросу приходится писать модификатор <code>FINAL</code>, который на лету сортирует и схлопывает перекрывающиеся куски, съедая CPU и мешая параллельному скану (хотя с 2024 года <code>FINAL</code> научили распараллеливать по диапазонам). Точечные <code>ALTER TABLE UPDATE</code> переписывают целые куски; новые Lightweight Updates (patch parts) смягчают боль, но остаются компромиссом.</p>
      <p>В <strong>StarRocks (Primary Key Table)</strong> и <strong>Apache Doris (Unique Key с Merge-on-Write)</strong> реализован механизм <strong>Delete-and-Insert</strong>. При загрузке новой версии строки по первичному ключу движок сверяет ключ по локальному индексу первичных ключей, помечает старую позицию в компактном <em>Delete Bitmap</em> (Roaring Bitmap) и дописывает новую строку. Читателям не нужно делать сортировку или <code>FINAL</code> — они просто отбрасывают биты из bitmap за наносекунды. Поддерживается даже <strong>Partial Column Update</strong> (обновление 2 колонок из 50 без пересылки остальных 48), что делает загрузку CDC из Debezium/Kafka на порядок проще.</p>
    </section>

    <section class="lesson-section">
      <h2 id="olap-duel-simulator">Симулятор дуэли: ClickHouse vs StarRocks vs Doris vs Pinot</h2>
      <p>Выберите реальный сценарий или настройте параметры вашей аналитической нагрузки. Симулятор оценит давление на планировщик, сеть shuffle, память и механизм обновлений, после чего сравнит четыре real-time OLAP движка.</p>

      <div class="widget-card" id="olapDuelSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Выбор real-time OLAP движка под профиль нагрузки</div>
            <div class="widget-subtitle">Влияние глубины JOIN, доли CDC-обновлений, конкурентности QPS и запросов по Iceberg</div>
          </div>
          <span class="badge badge-accent">Real-Time OLAP Duel</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="olapPresets">
            <button type="button" class="preset-btn active" data-preset="logs">Логи и кликстрим (плоские)</button>
            <button type="button" class="preset-btn" data-preset="bi-star">BI Star Schema (5 таблиц)</button>
            <button type="button" class="preset-btn" data-preset="cdc-orders">CDC-витрина заказов (Upsert)</button>
            <button type="button" class="preset-btn" data-preset="lakehouse">Запросы поверх Iceberg S3</button>
            <button type="button" class="preset-btn" data-preset="userfacing">User-facing аналитика 1500 QPS</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Количество таблиц в типовом JOIN</span>
                <span class="calc-field-val" id="olapJoinsVal">1 (плоская)</span>
              </span>
              <input type="range" id="olapJoinsInput" min="1" max="7" step="1" value="1" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля обновлений и удалений (CDC Upsert)</span>
                <span class="calc-field-val" id="olapUpsertVal">0%</span>
              </span>
              <input type="range" id="olapUpsertInput" min="0" max="60" step="5" value="0" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Конкурентность запросов (QPS)</span>
                <span class="calc-field-val" id="olapQpsVal">40 QPS</span>
              </span>
              <input type="range" id="olapQpsInput" min="5" max="2000" step="5" value="40" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля запросов напрямую по внешнему Iceberg / S3</span>
                <span class="calc-field-val" id="olapLakeVal">10%</span>
              </span>
              <input type="range" id="olapLakeInput" min="0" max="100" step="10" value="10" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Сложность плана запроса</div>
              <div class="metric-value" id="olapPlanVal">Простой скан</div>
              <div class="metric-hint" id="olapPlanHint">Денормализованная таблица</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Нагрузка на обновления</div>
              <div class="metric-value" id="olapMutVal">Append-only</div>
              <div class="metric-hint" id="olapMutHint">Нет цены FINAL / Delete Bitmap</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Главный критерий выбора</div>
              <div class="metric-value" id="olapKeyFactor">Сжатие + Scan</div>
              <div class="metric-hint" id="olapKeyHint">Что решает исход дуэли</div>
            </div>
          </div>

          <div class="bar-rows" id="olapEngineBars"></div>
          <div class="calc-verdict" id="olapVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="head-to-head-tabs">Четыре претендента под микроскопом</h2>
      <p>Разберите сильные и слабые стороны каждого игрока, включая четвёртого нишевого участника — Apache Pinot, который часто всплывает в RFP на высоконагруженную пользовательскую аналитику.</p>

      <div class="widget-card" id="olapTabsWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Карточки конкурентов: ClickHouse, StarRocks, Apache Doris, Apache Pinot</div>
            <div class="widget-subtitle">Реальные плюсы, операционная цена и лицензии в 2026 году</div>
          </div>
          <span class="badge badge-violet">Engine Profiles</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="ch">ClickHouse</button>
            <button type="button" class="tab-btn" data-tab="sr">StarRocks</button>
            <button type="button" class="tab-btn" data-tab="doris">Apache Doris</button>
            <button type="button" class="tab-btn" data-tab="pinot">Apache Pinot</button>
          </div>

          <div class="tab-panel active" data-panel="ch">
            <p><strong>Где вне конкуренции:</strong> широкие плоские таблицы, логи, трейсы, OpenTelemetry (ClickStack), продуктовый кликстрим, максимальный коэффициент сжатия (в 1.5–3× компактнее конкурентов на строковых и телеметрических данных) и огромная русскоязычная и мировая инженерная база.</p>
            <p><strong>Ограничения:</strong> сложные многотабличные JOIN требуют переработки схемы (денормализация, Dictionaries, Materialized Views); частые CDC-обновления через ReplacingMergeTree требуют осторожности с <code>FINAL</code>; в self-hosted варианте нет SharedMergeTree (доступен в ClickHouse Cloud).</p>
          </div>

          <div class="tab-panel" data-panel="sr">
            <p><strong>Где выигрывает:</strong> сложные BI-витрины с 5–10 таблицами (CBO + Runtime Filters + Colocate Join), частые CDC-обновления по первичному ключу (Primary Key Table с Delete-and-Insert), высокая конкурентность дашбордов и запросы прямо поверх <strong>Apache Iceberg</strong> с локальным NVMe-кэшем данных и метаданных (режим Shared-Data).</p>
            <p><strong>Ограничения:</strong> более требователен к памяти на BE-узлах при тяжёлых shuffle JOIN; меньше готовых инструментов для логов и полнотекста по сравнению с ClickHouse; коммерческое ядро развивается компанией CelerData (само ядро открыто под Apache 2.0).</p>
          </div>

          <div class="tab-panel" data-panel="doris">
            <p><strong>Где выигрывает:</strong> проект высшего уровня Apache Software Foundation (Apache 2.0) с очень быстрым темпом релизов (Doris 2.x/3.x). Силён почти во всём том же, что и StarRocks (MPP CBO, Merge-on-Write Unique Key, Shared-Storage, Iceberg/Paimon Lakehouse), но дополнительно развивает встроенный <strong>инвертированный индекс</strong> для поиска по логам и полуструктурированный тип <code>VARIANT</code> для JSON.</p>
            <p><strong>Ограничения:</strong> часть документации и обсуждений исторически тяготеет к китайскому сообществу (хотя английская база в 2025–2026 сильно выросла); в западных облаках меньше managed-провайдеров, чем у ClickHouse (основной вендор — VeloDB).</p>
          </div>

          <div class="tab-panel" data-panel="pinot">
            <p><strong>Где выигрывает:</strong> создан в LinkedIn (используется в Uber, Stripe) специально для <strong>user-facing аналитики</strong> с тысячью и десятками тысяч QPS при p99 &lt; 30–50 мс (например, «кто смотрел мой профиль», статистика поездок в приложении). Главная фишка — <strong>Star-Tree Index</strong> (предагрегированное дерево по выбранным срезам) и чтение напрямую из Kafka.</p>
            <p><strong>Ограничения:</strong> тяжелая эксплуатация (JVM + Helix + Zookeeper), слабые ad-hoc JOIN и избыточность для внутренних BI-отчётов.</p>
          </div>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Критерий</th>
              <th>ClickHouse</th>
              <th>StarRocks</th>
              <th>Apache Doris</th>
              <th>Apache Pinot</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Язык ядра</strong></td>
              <td class="mono">C++</td>
              <td class="mono">C++ (BE) + Java (FE)</td>
              <td class="mono">C++ (BE) + Java (FE)</td>
              <td class="mono">Java (JVM)</td>
            </tr>
            <tr>
              <td><strong>Сложные JOIN (5+ таблиц)</strong></td>
              <td>Слабо–средне</td>
              <td>Отлично (CBO + Shuffle)</td>
              <td>Отлично (CBO + Shuffle)</td>
              <td>Ограниченно (v2 multi-stage)</td>
            </tr>
            <tr>
              <td><strong>Частые Upsert / CDC</strong></td>
              <td>ReplacingMergeTree (+FINAL)</td>
              <td>Primary Key (MoW, Partial Update)</td>
              <td>Unique Key (MoW, Partial Update)</td>
              <td>Upsert в реальном времени</td>
            </tr>
            <tr>
              <td><strong>Запросы к Iceberg S3</strong></td>
              <td>Базовая поддержка</td>
              <td>Очень сильно (NVMe Data Cache)</td>
              <td>Очень сильно (Multi-Catalog)</td>
              <td>Нет (свои сегменты)</td>
            </tr>
            <tr>
              <td><strong>Сжатие и логи/текст</strong></td>
              <td>Лидер рынка</td>
              <td>Хорошее (хуже CH на логах)</td>
              <td>Сильное (есть Inverted Index)</td>
              <td>Хорошее + Star-Tree</td>
            </tr>
            <tr>
              <td><strong>Лицензия</strong></td>
              <td class="mono">Apache 2.0</td>
              <td class="mono">Apache 2.0 (Linux Found.)</td>
              <td class="mono">Apache 2.0 (ASF)</td>
              <td class="mono">Apache 2.0 (ASF)</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="olap-duel-traps">Четыре провала при внедрении real-time OLAP</h2>
      <p>Большинство разочарований в ClickHouse, StarRocks или Doris происходит не из-за багов движка, а из-за попытки использовать инструмент против его физики.</p>

      <div class="accordion-list" id="olapTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Перенос Star Schema из 8 таблиц в ClickHouse «как есть»</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Команда копирует 8 нормализованных таблиц из PostgreSQL в ClickHouse и пускает поверх них Metabase с цепочкой <code>LEFT JOIN</code>. Правые таблицы начинают съедать десятки гигабайт RAM на каждом запросе, и кластер падает с <code>MEMORY_LIMIT_EXCEEDED</code>. Если вы выбираете ClickHouse, готовьтесь денормализовать факты через Kafka/Flink или Materialized Views. Если нужна нормализованная схема с произвольными JOIN — сразу берите StarRocks или Apache Doris.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. ReplacingMergeTree + FINAL под сотнями QPS дашборда</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>При подключении Debezium в ClickHouse команда включает <code>SELECT ... FROM orders FINAL</code> на всех графиках. На 5 QPS это работает сносно, но при 200 QPS слияние кусков в памяти на каждом чтении выжигает 100% CPU. Варианты лечения: группировка через <code>argMax</code> в Materialized View, периодическая агрегация витрины или выбор StarRocks/Doris с Merge-on-Write Primary Key.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Неправильный ключ бакетирования в StarRocks / Doris</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>В StarRocks и Doris таблицы разбиваются на хэш-бакеты (<code>DISTRIBUTED BY HASH(col) BUCKETS N</code>). Если выбрать колонку с перекосом (например, <code>country_id</code>, где 85% строк — одна страна), один узел BE получит 85% данных и станет узким местом на каждом запросе (data skew). Для быстрых JOIN без сетевого shuffle таблицы фактов и измерений должны иметь одинаковую группу колокации (<code>colocate_with</code>) по ключу соединения.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Выбор Apache Pinot ради 15 аналитиков и ad-hoc SQL</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Pinot — узкоспециализированный болид для тысяч однотипных пользовательских запросов в секунду. Ставить его для внутреннего BI-отдела из 20 аналитиков — значит получить сложный JVM-кластер (Controller, Broker, Server, Minion, Zookeeper) без комфортного ad-hoc SQL и с лишними затратами на сопровождение.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-32">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Выберите оптимальный OLAP-движок и разберите архитектурные последствия каждого варианта.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-32">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит ваших BI-запросов</div>
        <p>Возьмите 5 самых тяжёлых аналитических запросов вашей команды и классифицируйте их в заметках: (1) сколько таблиц соединяется в одном запросе; (2) какая доля строк в источнике обновляется задним числом (CDC); (3) какова пиковая конкурентность (QPS) и допустимый p99; (4) лежат ли сырые данные уже в S3/Iceberg. На основе этих четырёх фактов запишите короткий вердикт: ClickHouse с денормализацией или StarRocks/Doris на схеме «звезда».</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>ClickBench — A Benchmark For Analytical DBMS</strong> — открытый бенчмарк с методикой воспроизведения (обязательно различать плоский скан одной таблицы и многотабличные бенчмарки TPC-H / SSB).</li>
        <li><strong>StarRocks Architecture Documentation</strong> — устройство FE/BE, Cost-Based Optimizer, Primary Key Table (Delete-and-Insert) и Shared-Data поверх S3/Iceberg.</li>
        <li><strong>Apache Doris Architecture &amp; Merge-on-Write Whitepaper</strong> — сравнение моделей Duplicate/Aggregate/Unique Key и встроенных инвертированных индексов.</li>
        <li><strong>ClickHouse Documentation — Joins, ReplacingMergeTree &amp; SharedMergeTree</strong> — современные алгоритмы соединения и разделение хранения/вычислений в ClickHouse Cloud.</li>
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
    const archDetails = {
      'ch-coord': {
        title: 'ClickHouse Node + ClickHouse Keeper',
        badge: 'Симметричные узлы',
        desc: 'Любой узел может принять запрос и раздать подзапросы шардам через Distributed-таблицу. ClickHouse Keeper (C++ замена ZooKeeper на Raft) координирует репликацию и очередь слияний.',
        leftLabel: 'Сильная сторона',
        leftVal: 'Нет единого тяжёлого JVM-координатора, простое добавление реплик и минимальная задержка на локальных плоских таблицах.',
        rightLabel: 'Ограничение',
        rightVal: 'Нет полноценного multi-stage распределённого shuffle для цепочки из 5–8 больших JOIN — схема требует денормализации.'
      },
      'ch-parts': {
        title: 'MergeTree Parts и гранулы (8192 строки)',
        badge: 'Разреженный индекс',
        desc: 'Данные пишутся иммутабельными отсортированными кусками (parts), которые сливаются в фоне. Первичный индекс хранит одну метку на 8192 строки и целиком помещается в RAM.',
        leftLabel: 'Materialized Views',
        leftVal: 'Триггеры на вставку позволяют инкрементально считать агрегаты в реальном времени, отдавая дашборды за 5–15 мс.',
        rightLabel: 'Цена обновлений',
        rightVal: 'ReplacingMergeTree требует дедупликации на чтении (FINAL) или фонового слияния; точечные мутации дороги.'
      },
      'ch-s3': {
        title: 'SharedMergeTree (ClickHouse Cloud)',
        badge: 'Compute / Storage Split',
        desc: 'В облачной версии ClickHouse данные хранятся в S3, а узлы вычислений разделяют общие метаданные без физического копирования кусков между репликами, опираясь на локальный NVMe-кэш.',
        leftLabel: 'Плюс в облаке',
        leftVal: 'Мгновенное масштабирование узлов чтения под пик нагрузки без долгой переливки терабайт между дисками.',
        rightLabel: 'Лицензионный нюанс',
        rightVal: 'SharedMergeTree — проприетарный движок ClickHouse Cloud; в open-source self-hosted используется ReplicatedMergeTree.'
      },
      'sr-fe': {
        title: 'Frontend Nodes (FE · Raft + Cost-Based Optimizer)',
        badge: 'MySQL-протокол + CBO',
        desc: 'Отдельный слой координации и метаданных (на Java, консенсус Raft). Собирает статистику и гистограммы таблиц, строит оптимальный распределённый план JOIN и управляет правами доступа.',
        leftLabel: 'Совместимость с BI',
        leftVal: 'Говорит по стандартному протоколу MySQL — Superset, Tableau, Looker и JDBC-приложения подключаются без спецдрайверов.',
        rightLabel: 'Федерация каталогов',
        rightVal: 'Умеет подключать внешние каталоги Iceberg, Hive, Delta и Paimon как родные базы данных.'
      },
      'sr-be': {
        title: 'Backend / Compute Nodes (BE / CN · MPP C++)',
        badge: 'Векторизованный MPP',
        desc: 'Рабочие узлы на C++ выполняют SIMD-векторизованный скан и обмениваются потоками данных между собой по сети (Shuffle, Broadcast, Colocate Join) с проталкиванием Runtime Filters.',
        leftLabel: 'Высокая конкурентность',
        leftVal: 'Pipeline execution engine эффективно делит ядра между десятками и сотнями одновременных BI-запросов без блокировок.',
        rightLabel: 'Риск эксплуатации',
        rightVal: 'Сложные многотабличные shuffle-запросы требовательны к объёму RAM и сети между BE-узлами.'
      },
      'sr-pk': {
        title: 'Primary Key Table (MoW) и NVMe-кэш Iceberg',
        badge: 'Быстрые Upsert',
        desc: 'При обновлении строки по PK старая запись мгновенно помечается в Delete Bitmap (Merge-on-Write), а новая дописывается. При чтении Iceberg горячие Parquet-блоки кэшируются на локальном NVMe.',
        leftLabel: 'Победа в CDC',
        leftVal: 'Нет штрафа FINAL на чтении и поддерживается Partial Column Update — идеально для репликации заказов и витрин из OLTP.',
        rightLabel: 'Цена записи',
        rightVal: 'При загрузке требуется поиск ключа в индексе PK, поэтому пиковая скорость слепого приёма логов чуть ниже, чем у плоского MergeTree.'
      }
    };

    const inspector = rootEl.querySelector('#olapArchInspector');
    const svgNodes = rootEl.querySelectorAll('#olapArchWidget .svg-node');

    function selectArch(key) {
      const data = archDetails[key] || archDetails['ch-coord'];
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
      node.addEventListener('click', () => selectArch(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectArch(node.dataset.node);
        }
      });
    });
    selectArch('ch-coord');

    /* 2. Duel Simulator */
    const presets = {
      logs: { joins: 1, upsert: 0, qps: 40, lake: 10 },
      'bi-star': { joins: 5, upsert: 10, qps: 80, lake: 20 },
      'cdc-orders': { joins: 3, upsert: 45, qps: 60, lake: 10 },
      lakehouse: { joins: 4, upsert: 5, qps: 30, lake: 90 },
      userfacing: { joins: 1, upsert: 15, qps: 1500, lake: 0 }
    };

    const joinsInput = rootEl.querySelector('#olapJoinsInput');
    const upsertInput = rootEl.querySelector('#olapUpsertInput');
    const qpsInput = rootEl.querySelector('#olapQpsInput');
    const lakeInput = rootEl.querySelector('#olapLakeInput');

    const joinsVal = rootEl.querySelector('#olapJoinsVal');
    const upsertVal = rootEl.querySelector('#olapUpsertVal');
    const qpsVal = rootEl.querySelector('#olapQpsVal');
    const lakeVal = rootEl.querySelector('#olapLakeVal');

    const planEl = rootEl.querySelector('#olapPlanVal');
    const planHintEl = rootEl.querySelector('#olapPlanHint');
    const mutEl = rootEl.querySelector('#olapMutVal');
    const mutHintEl = rootEl.querySelector('#olapMutHint');
    const keyEl = rootEl.querySelector('#olapKeyFactor');
    const keyHintEl = rootEl.querySelector('#olapKeyHint');
    const barsEl = rootEl.querySelector('#olapEngineBars');
    const verdictEl = rootEl.querySelector('#olapVerdict');
    const presetBtns = rootEl.querySelectorAll('#olapPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateDuel() {
      const joins = Number(joinsInput.value);
      const upsert = Number(upsertInput.value);
      const qps = Number(qpsInput.value);
      const lake = Number(lakeInput.value);

      joinsVal.textContent = joins === 1 ? '1 (плоская)' : `${joins} ${pluralRu(joins, ['таблица', 'таблицы', 'таблиц'])}`;
      upsertVal.textContent = `${upsert}%`;
      qpsVal.textContent = `${qps} QPS`;
      lakeVal.textContent = `${lake}%`;

      if (joins <= 2) {
        planEl.textContent = 'Плоский скан';
        planHintEl.textContent = 'Минимальная нагрузка на оптимизатор';
      } else if (joins <= 4) {
        planEl.textContent = 'Star Schema';
        planHintEl.textContent = 'Нужны Broadcast/Shuffle JOIN и Runtime Filters';
      } else {
        planEl.textContent = 'Сложный граф JOIN';
        planHintEl.textContent = 'Критичен полноценный CBO с перестановкой таблиц';
      }

      if (upsert === 0) {
        mutEl.textContent = 'Append-only';
        mutHintEl.textContent = 'Чистая вставка новых событий';
      } else if (upsert <= 15) {
        mutEl.textContent = 'Редкие Upsert';
        mutHintEl.textContent = 'Справляется и ReplacingMergeTree, и MoW';
      } else {
        mutEl.textContent = 'Интенсивный CDC';
        mutHintEl.textContent = 'Merge-on-Write + Delete Bitmap дают кратный выигрыш';
      }

      let keyFactor = 'Сжатие + скорость скана';
      let keyHint = 'Сильная сторона плоского колоночного движка';
      if (qps >= 800 && joins <= 2) {
        keyFactor = 'Ultra-High QPS (p99)';
        keyHint = 'Очереди запросов и предагрегация Star-Tree';
      } else if (lake >= 60) {
        keyFactor = 'Iceberg + NVMe Cache';
        keyHint = 'Федеративное чтение без дублирования данных';
      } else if (joins >= 4 || upsert >= 25) {
        keyFactor = 'MPP CBO + Primary Key';
        keyHint = 'Нормализованные витрины и живой CDC';
      }
      keyEl.textContent = keyFactor;
      keyHintEl.textContent = keyHint;

      const chScore = clamp(
        Math.round(95 - (joins - 1) * 11 - upsert * 0.72 - lake * 0.35 - (qps > 1200 ? 12 : 0) + (joins === 1 && upsert <= 5 ? 5 : 0)),
        18,
        98
      );
      const srScore = clamp(
        Math.round(72 + (joins - 1) * 4.5 + upsert * 0.35 + lake * 0.25 - (qps > 1200 ? 18 : 0) - (joins === 1 && upsert === 0 && lake < 20 ? 12 : 0)),
        25,
        96
      );
      const dorisScore = clamp(
        Math.round(71 + (joins - 1) * 4.2 + upsert * 0.36 + lake * 0.22 - (qps > 1200 ? 18 : 0) - (joins === 1 && upsert === 0 && lake < 20 ? 10 : 0)),
        25,
        95
      );
      const pinotScore = clamp(
        Math.round(28 + Math.min(qps, 1600) * 0.044 - (joins - 1) * 10 - lake * 0.35 + (upsert > 0 && upsert <= 25 ? 6 : 0)),
        12,
        96
      );

      const engines = [
        { name: 'ClickHouse', score: chScore, tag: joins <= 2 && upsert <= 10 ? 'лидер по сжатию и скану' : 'потребует денормализации' },
        { name: 'StarRocks', score: srScore, tag: joins >= 3 || lake >= 50 ? 'сильный CBO + Iceberg' : 'чуть тяжелее на плоских логах' },
        { name: 'Apache Doris', score: dorisScore, tag: upsert >= 20 ? 'MoW + инвертированный индекс' : 'универсальный ASF MPP' },
        { name: 'Apache Pinot', score: pinotScore, tag: qps >= 800 && joins <= 2 ? 'создан под high-QPS API' : 'избыточен для BI / JOIN' }
      ];

      barsEl.innerHTML = engines
        .map((e) => {
          const fill = e.score >= 70 ? 'bar-fill-ok' : e.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${e.name}</strong>
              <div class="bar-track"><div class="bar-fill ${fill}" style="width: ${e.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${e.score}/100 · ${e.tag}</span>
            </div>
          `;
        })
        .join('');

      const sorted = [...engines].sort((a, b) => b.score - a.score);
      let verdict = '';
      if (qps >= 900 && joins <= 2 && lake <= 20) {
        verdict = `На профиле <strong>${qps} QPS</strong> для пользовательского API вперёд вырывается <strong>Apache Pinot</strong> (Star-Tree индекс, p99 &lt; 50 мс) или жёстко предагрегированный <strong>ClickHouse</strong> на Materialized Views.`;
      } else if (sorted[0].name === 'ClickHouse') {
        verdict = `Лидирует <strong>ClickHouse</strong>: при ${joins === 1 ? 'плоской таблице' : 'минимуме JOIN'} и ${upsert}% обновлений он даст лучшее сжатие диска, самую высокую скорость агрегации на единицу железа и простейшую экосистему.`;
      } else if (lake >= 60) {
        verdict = `Лидируют <strong>StarRocks и Apache Doris</strong>: при ${lake}% запросов напрямую по Iceberg S3 их локальный NVMe-кэш, Multi-Catalog и CBO позволяют анализировать Lakehouse без переливки данных в проприетарный формат.`;
      } else {
        verdict = `Лидируют <strong>StarRocks / Apache Doris</strong>: сочетание ${joins} таблиц в JOIN и ${upsert}% CDC-обновлений делает MPP-оптимизатор и Merge-on-Write Primary Key заметно предсказуемее, чем борьбу с денормализацией и <code>FINAL</code> в ClickHouse.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [joinsInput, upsertInput, qpsInput, lakeInput].forEach((el) => {
      el.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateDuel();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        joinsInput.value = p.joins;
        upsertInput.value = p.upsert;
        qpsInput.value = p.qps;
        lakeInput.value = p.lake;
        updateDuel();
      });
    });
    updateDuel();

    /* 3. Tabs */
    const tabBtns = rootEl.querySelectorAll('#olapTabsWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#olapTabsWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#olapTraps .accordion-item').forEach((item) => {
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
        q: '1. Почему StarRocks и Apache Doris обычно обходят ClickHouse на нормализованных схемах с 5–6 JOIN (например, заказы + клиенты + товары + склады + промокоды)?',
        options: [
          'Потому что StarRocks и Doris хранят данные построчно, как PostgreSQL.',
          'Потому что ClickHouse не умеет сжимать числовые колонки.',
          'Потому что у StarRocks/Doris есть полноценный Cost-Based Optimizer с перестановкой JOIN, распределённым Shuffle/Broadcast между BE-узлами и Runtime Filters.',
          'Потому что StarRocks всегда держит всю базу целиком в RAM и не использует диск.'
        ],
        answer: 2,
        explanation: 'MPP-оптимизатор с гистограммами, автоматическим выбором стратегии shuffle/broadcast и проталкиванием Bloom-фильтров резко сокращает объём пересылаемых строк.'
      },
      {
        q: '2. В чём главное архитектурное отличие Primary Key Table (StarRocks) / Unique Key MoW (Doris) от ReplacingMergeTree в ClickHouse при загрузке CDC-обновлений?',
        options: [
          'В режиме Merge-on-Write старая версия строки помечается в компактном Delete Bitmap сразу при записи, поэтому читатели не тратят CPU на сортировку и дедупликацию (FINAL) при каждом запросе.',
          'ReplacingMergeTree запрещает вставку более 1000 строк в секунду.',
          'StarRocks и Doris используют двухфазный коммит 2PC поверх ZooKeeper для каждой строки.',
          'ClickHouse не поддерживает колонки типа DateTime в ReplacingMergeTree.'
        ],
        answer: 0,
        explanation: 'Delete-and-Insert (Merge-on-Write) переносит стоимость поиска и пометки старой версии на этап записи, сохраняя максимальную скорость чтения.'
      },
      {
        q: '3. Компания собирает 800 000 структурированных логов и событий кликстрима в секунду (append-only, без обновлений, одна широкая таблица, критична минимальная цена дисков). Какой движок логичнее выбрать первым?',
        options: [
          'Apache Pinot ради встроенных JOIN между логами.',
          'ClickHouse — на append-only логах и широких плоских таблицах он даёт лучшее сжатие, рекордный скан и зрелую экосистему observability.',
          'StarRocks на кластере с 16 Frontend-нодами и Primary Key Table.',
          'PostgreSQL с GIN-индексом по каждой колонке.'
        ],
        answer: 1,
        explanation: 'На плоских неизменяемых потоках логов и кликстрима ClickHouse трудно превзойти по плотности хранения и скорости агрегаций.'
      },
      {
        q: '4. В StarRocks аналитики жалуются, что JOIN двух больших таблиц (по 2 млрд строк) перегружает сеть между узлами BE. Какой приём в схеме убирает сетевой shuffle полностью?',
        options: [
          'Отключить Cost-Based Optimizer и перевести запросы на один поток.',
          'Уменьшить количество бакетов таблицы до 1 на весь кластер.',
          'Перенести обе таблицы в строковый формат CSV.',
          'Включить Colocate Join: разложить обе таблицы по одинаковому ключу бакетирования и объединить их в одну colocation group, чтобы совпадающие ключи лежали на одних и тех же BE-узлах.'
        ],
        answer: 3,
        explanation: 'Colocate Join гарантирует локальное совпадение бакетов на каждом узле, превращая распределённый shuffle в быстрый локальный Hash Join.'
      },
      {
        q: '5. Команде нужно анализировать 120 ТБ данных, уже лежащих в Apache Iceberg в S3, с конкурентным BI-доступом для 80 сотрудников и без дублирования петабайтов во внутреннее хранилище. Что лучше подходит?',
        options: [
          'StarRocks или Apache Doris в режиме Data Lake Analytics с локальным NVMe-кэшем поверх внешнего Iceberg-каталога.',
          'Переложить все 120 ТБ в локальный файл SQLite на одном сервере.',
          'Apache Pinot, потому что он работает напрямую поверх файлов Iceberg.',
          'Одиночный инстанс PostgreSQL через расширение postgres_fdw.'
        ],
        answer: 0,
        explanation: 'И StarRocks, и Doris создавались как быстрый SQL-слой поверх Iceberg/Hive с локальным дисковым кэшем и CBO, не требующий копировать весь Lakehouse.'
      },
      {
        q: '6. Мобильное приложение показывает миллионам пользователей статистику их активности на главном экране (3 000 QPS, SLA p99 < 40 мс, фиксированный набор срезов, данные идут из Kafka). Какой движок спроектирован именно под этот класс задач?',
        options: [
          'Apache Spark в режиме batch каждые 15 минут.',
          'DuckDB в одном процессе веб-сервера.',
          'Apache Pinot (со Star-Tree индексом для предагрегации) либо выделенный ClickHouse с предагрегированными Materialized Views.',
          'Trino напрямую поверх сырых JSON-файлов в S3.'
        ],
        answer: 2,
        explanation: 'Высококонкурентная user-facing аналитика на тысячах QPS требует субсекундного serving-слоя с предагрегацией — здесь играют Pinot и тонко настроенный ClickHouse.'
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
