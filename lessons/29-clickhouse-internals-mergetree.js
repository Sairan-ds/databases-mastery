window.DB_LESSONS['29-clickhouse-internals-mergetree'] = {
  lead: 'ClickHouse способен агрегировать миллиарды строк за сотни миллисекунд на одном сервере, но без понимания MergeTree его легко уронить за час: мелкими вставками «Too many parts», неверным ORDER BY, частыми ALTER UPDATE или ожиданием мгновенной дедупликации в ReplacingMergeTree. Разбираем внутреннее устройство главного движка ClickHouse.',
  html: `
    <section class="lesson-section">
      <h2 id="mergetree-anatomy">Анатомия MergeTree: куски (Parts), гранулы и разреженный индекс</h2>
      <p>Сердце ClickHouse — семейство движков <strong>MergeTree</strong>. По духу оно близко к LSM-дереву, но спроектировано специально под колоночную аналитику. Каждый <code>INSERT</code> создаёт на диске новый неизменяемый каталог — <strong>кусок (data part)</strong>, отсортированный по ключу <code>ORDER BY</code>. В фоне ClickHouse непрерывно сливает мелкие куски в более крупные (отсюда и слово <em>Merge</em> в названии).</p>
      <p>Главное отличие ClickHouse от B-Tree баз — <strong>разреженный первичный индекс (Sparse Primary Index)</strong>. Вместо того чтобы хранить в индексе указатель на каждую строку (что на 10 млрд строк съело бы сотни гигабайт RAM), ClickHouse режет отсортированный кусок на <strong>гранулы</strong> по <code>index_granularity = 8192</code> строки и записывает в файл <code>primary.idx</code> только значения ключа <em>первой</em> строки каждой гранулы. Индекс для миллиарда строк занимает всего ~122 000 меток (несколько мегабайт) и целиком живёт в RAM.</p>
      <p>Кликните по компонентам MergeTree на схеме ниже, чтобы увидеть путь от <code>INSERT</code> до чтения конкретной гранулы с диска.</p>

      <div class="widget-card" id="chMergeWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Внутреннее устройство ClickHouse MergeTree</div>
            <div class="widget-subtitle">Выберите узел, чтобы разобрать файлы part, гранулы, засечки и фоновые слияния</div>
          </div>
          <span class="badge badge-cobalt">MergeTree Internals</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 250" role="img" aria-label="Схема ClickHouse MergeTree: батч INSERT, новый Part, primary.idx, файлы засечек mrk2, колоночные bin-файлы и фоновый Merge">
              <defs>
                <marker id="ch29Arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="234" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ЗАПИСЬ И СЛИЯНИЕ</text>

              <rect x="266" y="14" width="246" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="280" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ИНДЕКС И НАВИГАЦИЯ</text>

              <rect x="530" y="14" width="236" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="544" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">КОЛОНКИ НА ДИСКЕ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="131" y1="116" x2="131" y2="148" marker-end="url(#ch29Arrow)" />
                <line class="svg-arrow" x1="234" y1="84" x2="282" y2="84" marker-end="url(#ch29Arrow)" />
                <line class="svg-arrow" x1="389" y1="116" x2="389" y2="148" marker-end="url(#ch29Arrow)" />
                <line class="svg-arrow" x1="496" y1="84" x2="544" y2="84" marker-end="url(#ch29Arrow)" />
                <line class="svg-arrow" x1="496" y1="180" x2="544" y2="180" marker-end="url(#ch29Arrow)" />
              </g>

              <g class="svg-node active" data-node="part" tabindex="0">
                <rect x="30" y="52" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="79" text-anchor="middle">INSERT → новый Part</text>
                <text class="node-sub" x="131" y="98" text-anchor="middle">10k–100k строк · сортировка</text>
              </g>

              <g class="svg-node" data-node="merge" tabindex="0">
                <rect x="30" y="150" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="177" text-anchor="middle">Фоновый Merge</text>
                <text class="node-sub" x="131" y="196" text-anchor="middle">слияние кусков внутри партиции</text>
              </g>

              <g class="svg-node" data-node="primary" tabindex="0">
                <rect x="284" y="52" width="210" height="62" rx="10" />
                <text class="node-label" x="389" y="79" text-anchor="middle">primary.idx (в RAM)</text>
                <text class="node-sub" x="389" y="98" text-anchor="middle">1 метка на 8 192 строки</text>
              </g>

              <g class="svg-node" data-node="marks" tabindex="0">
                <rect x="284" y="150" width="210" height="62" rx="10" />
                <text class="node-label" x="389" y="177" text-anchor="middle">Засечки (.mrk2 / .mrk3)</text>
                <text class="node-sub" x="389" y="196" text-anchor="middle">смещение блока + внутри блока</text>
              </g>

              <g class="svg-node" data-node="bin" tabindex="0">
                <rect x="546" y="52" width="204" height="62" rx="10" />
                <text class="node-label" x="648" y="79" text-anchor="middle">Колонки (.bin, LZ4/Zstd)</text>
                <text class="node-sub" x="648" y="98" text-anchor="middle">гранулы внутри сжатых блоков</text>
              </g>

              <g class="svg-node" data-node="skip" tabindex="0">
                <rect x="546" y="150" width="204" height="62" rx="10" />
                <text class="node-label" x="648" y="177" text-anchor="middle">Skip Index / Projections</text>
                <text class="node-sub" x="648" y="196" text-anchor="middle">minmax, bloom_filter, 2-й порядок</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="chMergeInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="order-by-and-partition-by">Выбор ORDER BY и PARTITION BY: два главных решения в схеме</h2>
      <p>В ClickHouse <code>ORDER BY</code> определяет физическую сортировку данных и (по умолчанию) первичный индекс <code>PRIMARY KEY</code>. Ошибка в порядке колонок здесь обходится дороже всего, потому что поменять <code>ORDER BY</code> у таблицы на 50 ТБ без полной переливки нельзя.</p>
      <p>Базовое правило проектирования <code>ORDER BY</code>: <strong>сначала колонки, которые участвуют в большинстве фильтров <code>WHERE</code>, в порядке возрастания кардинальности</strong> (от низкой к высокой). Колонка <code>tenant_id</code> или <code>event_type</code> слева не только сужает бинарный поиск по <code>primary.idx</code>, но и радикально улучшает сжатие. Высококардинальную метку времени <code>event_time</code> (округлённую, например <code>toStartOfHour(event_time)</code> или сам timestamp) ставят после фильтров равенства.</p>

<pre><code>CREATE TABLE analytics.events (
  tenant_id   UInt32,
  event_type  LowCardinality(String),
  event_time  DateTime64(3) CODEC(Delta, ZSTD(1)),
  user_id     UInt64,
  country     LowCardinality(String),
  amount_rub  Decimal(12, 2)
)
ENGINE = MergeTree
PARTITION BY toYYYYMM(event_time)              -- 1 партиция в месяц (не по дням/часам!)
ORDER BY (tenant_id, event_type, toStartOfHour(event_time), user_id)
TTL event_time + INTERVAL 180 DAY DELETE;</code></pre>

      <p>Вторая критическая настройка — <strong><code>PARTITION BY</code></strong>. Партиции в ClickHouse нужны не столько для ускорения <code>SELECT</code> (с этим отлично справляется <code>ORDER BY</code>), сколько для <strong>управления жизненным циклом данных</strong>: мгновенного <code>DROP PARTITION</code> по TTL, архивирования на холодный S3-диск и изоляции слияний. Куски из разных партиций никогда не сливаются друг с другом. Если поставить <code>PARTITION BY user_id</code> или <code>toYYYYMMDDHH</code>, один батч создаст сотни мелких кусков в разных партициях и за минуты уронит кластер.</p>
    </section>

    <section class="lesson-section">
      <h2 id="parts-and-insert-simulator">Лаборатория: «Too many parts» и математика батчинга</h2>
      <p>Самая известная ошибка новичков в ClickHouse — <code>DB::Exception: Too many parts (3000)</code>. Когда десятки микросервисов шлют по одному <code>INSERT</code> на каждое событие (например, 200 вставок/сек по 1 строке), создаётся 200 новых кусков в секунду (а если батч затрагивает несколько партиций — число кусков умножается на число затронутых партиций). Фоновые потоки слияния не успевают склеивать такой поток, число активных кусков пробивает порог <code>parts_to_delay_insert</code> (по умолчанию 1 000) и <code>parts_to_throw_insert</code> (3 000), после чего ClickHouse останавливает приём записей.</p>
      <p>Лечат это двумя способами: <strong>батчингом на стороне клиента/Kafka</strong> (1 вставка в секунду по 10 000–100 000 строк) или встроенным буфером <strong><code>async_insert = 1</code></strong>, который копит мелкие вставки в памяти сервера и сбрасывает их единым куском. Проверьте поведение в симуляторе ниже.</p>

      <div class="widget-card" id="chInsertSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор нагрузки на MergeTree: генерация Parts и риск отказа</div>
            <div class="widget-subtitle">Посмотрите, как размер батча, разброс по партициям и async_insert влияют на стабильность кластера</div>
          </div>
          <span class="badge badge-accent">Ingestion Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="chPresets">
            <button type="button" class="preset-btn active" data-preset="batch">Здоровый батч (Kafka / Vector)</button>
            <button type="button" class="preset-btn" data-preset="micro">Одиночные INSERT из сервисов</button>
            <button type="button" class="preset-btn" data-preset="async">Async Inserts включены</button>
            <button type="button" class="preset-btn" data-preset="badpart">Переизбыток партиций в батче</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Количество INSERT-запросов в секунду</span>
                <span class="calc-field-val" id="chRpsVal">2/сек</span>
              </span>
              <input type="range" id="chRpsInput" min="1" max="300" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Строк в одном INSERT</span>
                <span class="calc-field-val" id="chRowsVal">25 000</span>
              </span>
              <input type="range" id="chRowsInput" min="0" max="11" step="1" value="9" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Затронутых партиций в одном INSERT</span>
                <span class="calc-field-val" id="chPartsVal">1 партиция</span>
              </span>
              <input type="range" id="chPartsInput" min="1" max="30" step="1" value="1" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Режим async_insert (буфер сервера)</span>
                <span class="calc-field-val" id="chAsyncVal">Выключен (0)</span>
              </span>
              <input type="range" id="chAsyncInput" min="0" max="1" step="1" value="0" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Новых кусков (Parts / сек)</div>
              <div class="metric-value" id="chNewParts">2.0 / с</div>
              <div class="metric-hint" id="chNewPartsHint">Норма: до 5–10 / с на таблицу</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Поток строк в секунду</div>
              <div class="metric-value" id="chThroughput">50 000 / с</div>
              <div class="metric-hint" id="chThroughputHint">Общий объём приёма</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Запас до Too many parts</div>
              <div class="metric-value" id="chHealth">Стабильно</div>
              <div class="metric-hint" id="chHealthHint">Порог отказа: 3 000 parts</div>
            </div>
          </div>

          <div class="bar-rows" id="chBars"></div>
          <div class="calc-verdict" id="chVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="engines-and-mutations">ReplacingMergeTree, Materialized Views и цена мутаций</h2>
      <p>В реальных системах события не всегда неизменяемы: статусы заказов обновляются, данные приходят с дублями из Kafka, а дашборды требуют мгновенных предагрегатов за год. Для этих задач в ClickHouse есть специализированные движки семейства MergeTree. Переключите вкладки ниже, чтобы увидеть их реальную механику и подводные камни.</p>

      <div class="widget-card" id="chEnginesTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Семейство MergeTree и работа с изменениями</div>
            <div class="widget-subtitle">ReplacingMergeTree + FINAL, AggregatingMergeTree + MV, Lightweight DELETE и Mutations</div>
          </div>
          <span class="badge badge-violet">Engine Variants</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="replacing">ReplacingMergeTree</button>
            <button type="button" class="tab-btn" data-tab="mv">Materialized Views</button>
            <button type="button" class="tab-btn" data-tab="delete">DELETE и UPDATE</button>
            <button type="button" class="tab-btn" data-tab="proj">Projections</button>
          </div>

          <div class="tab-panel active" data-panel="replacing">
            <p><strong>Как работает:</strong> при фоновом слиянии кусков оставляет только последнюю версию строки с одинаковым ключом <code>ORDER BY</code> (по максимальному столбцу версии <code>ver</code>).</p>
            <p><strong>Главный подвох:</strong> слияние происходит <em>асинхронно и не гарантирует сроков</em>. Обычный <code>SELECT</code> всё равно увидит дубликаты из неслитых кусков! Чтобы получить точный дедуплицированный результат, нужно писать <code>SELECT ... FROM orders FINAL</code> (или группировать через <code>argMax(status, ver)</code>). В современных версиях ClickHouse <code>FINAL</code> распараллелен и существенно ускорен, но всё ещё дороже обычного скана в 1.5–4×.</p>
          </div>

          <div class="tab-panel" data-panel="mv">
            <p><strong>Не кэш, а триггер на вставку:</strong> в отличие от PostgreSQL, <code>MATERIALIZED VIEW</code> в ClickHouse не пересчитывает всю таблицу по команде REFRESH. Это потоковый триггер, который срабатывает на каждый вставляемый блок и пишет предагрегированное состояние (<code>sumState</code>, <code>uniqState</code>) в целевую таблицу <strong><code>AggregatingMergeTree</code></strong>.</p>
<pre><code>CREATE MATERIALIZED VIEW analytics.hourly_revenue_mv
TO analytics.hourly_revenue AS
SELECT
  tenant_id,
  toStartOfHour(event_time) AS hour,
  sumState(amount_rub)      AS total_state,
  uniqState(user_id)        AS users_state
FROM analytics.events
GROUP BY tenant_id, hour;</code></pre>
            <p>Чтение дашборда за год (через <code>sumMerge</code> / <code>uniqMerge</code>) просматривает тысячи строк вместо миллиардов и отвечает за 5–15 мс.</p>
          </div>

          <div class="tab-panel" data-panel="delete">
            <p><strong>Тяжёлые мутации (<code>ALTER TABLE ... UPDATE / DELETE</code>):</strong> асинхронно <em>полностью переписывают</em> все затронутые куски (parts) на диске. Запуск 500 точечных мутаций в час гарантированно положит I/O и раздует очередь мутаций.</p>
            <p><strong>Lightweight DELETE (<code>DELETE FROM tbl WHERE ...</code>):</strong> вместо мгновенного переписывания всех колонок выставляет скрытую битовую маску <code>_row_exists = 0</code>. Это на порядки дешевле, а физически строки исчезают при следующем слиянии. Но для частых бизнес-апдейтов по статусам всё равно правильнее использовать вставку новой версии в <code>ReplacingMergeTree</code>.</p>
          </div>

          <div class="tab-panel" data-panel="proj">
            <p><strong>Projections (Проекции):</strong> позволяют хранить внутри той же таблицы дополнительную копию данных с <em>другим</em> <code>ORDER BY</code> (например, основной порядок по <code>(tenant_id, ts)</code>, а проекция — по <code>(user_id, ts)</code>). Оптимизатор ClickHouse сам выбирает проекцию для запроса, и она обновляется атомарно с основным куском.</p>
            <p><strong>Цена:</strong> удвоение места на диске и времени записи/слияния для затронутых колонок.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="clickhouse-traps">Пять продакшен-ловушек ClickHouse</h2>
      <p>Эти пять ошибок встречаются в реальных кластерах чаще всего — проверьте свою схему и запросы до выхода в продакшен.</p>

      <div class="accordion-list" id="chTrapsAccordion">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Ожидание, что ReplacingMergeTree сам удалит дубликаты при чтении</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Без модификатора <code>FINAL</code> или агрегации <code>argMax()</code> запросы <code>SUM()</code> и <code>COUNT()</code> по таблице <code>ReplacingMergeTree</code> будут периодически завышать цифры на свежих или неслитых кусках, а после ночного merge цифры «магически» уменьшатся.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Слишком дробное PARTITION BY (по часам или по клиенту)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Больше 1 000–2 000 партиций на таблицу превращают каждый кросс-партиционный батч в шторм мелких кусков, нагружают Keeper/ZooKeeper метаданными и замедляют старт сервера. Для большинства таблиц достаточно <code>PARTITION BY toYYYYMM(event_time)</code> (12 партиций в год).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Nullable повсюду вместо обычных типов с дефолтами</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Колонка <code>Nullable(Int64)</code> создаёт отдельный файл-маску <code>.null.bin</code>, хуже сжимается, мешает части SIMD-оптимизаций и замедляет <code>GROUP BY</code>. В ClickHouse там, где возможно, используют обычные типы с явным значением по умолчанию (<code>0</code>, <code>''</code>) и <code>LowCardinality(String)</code> для категорий.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Огромный JOIN двух миллиардных таблиц в памяти</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>ClickHouse исторически строит хэш-таблицу из <em>правой</em> таблицы целиком в RAM (если не включены алгоритмы <code>grace_hash</code> / <code>partial_merge</code>). Поставив миллиардную таблицу справа, легко получить мгновенный OOM. В ClickHouse таблицы либо денормализуют на этапе загрузки, либо подключают внешние <strong>Dictionaries</strong> (словари в памяти), либо ставят маленькую таблицу строго справа.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 5. Использование ClickHouse как OLTP-хранилища с точечными UPDATE</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>В ClickHouse нет привычных межстрочных ACID-транзакций с блокировками, а точечный <code>ALTER UPDATE</code> переписывает целые куски данных. Если задача требует частых транзакционных правок и сложных многотабличных <code>JOIN</code>, свяжите PostgreSQL (OLTP) через CDC/Kafka с ClickHouse (OLAP) или сравните ClickHouse со StarRocks / Apache Doris.</p>
          </div>
        </div>
      </div>

      <div class="callout callout-trap">
        <div class="callout-title">Бонус-инцидент: Memory limit exceeded на GROUP BY</div>
        <p>Аналитик запускает <code>SELECT user_id, uniqExact(session_id) FROM events GROUP BY user_id</code> на 200 млн уникальных пользователей. В отличие от HyperLogLog (<code>uniq()</code>, который тратит фиксированные ~16 КБ на ключ), функция <code>uniqExact()</code> хранит в оперативной памяти полную хэш-таблицу всех уникальных значений для каждого ключа и мгновенно вылетает с <code>Memory limit exceeded</code>. В продакшене для массовых дашбордов используют приближённые <code>uniq()</code> / <code>uniqCombined()</code> (точность ~99.5%) и настраивают <code>max_bytes_before_external_group_by</code> для безопасного сброса на диск.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев по ClickHouse MergeTree</h2>
      <p>Проверьте, сможете ли вы спроектировать устойчивую схему MergeTree и избежать главных аварий продакшена.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: спроектируйте DDL для витрины событий</div>
        <p>Представьте сервис аналитики мобильного приложения: 40 000 событий в секунду, 500 клиентов (<code>app_id</code>), 35 типов событий (<code>event_name</code>), 50 млн пользователей (<code>user_id</code>), глубина хранения — 1 год. Самые частые запросы: графики по <code>app_id</code> + <code>event_name</code> за последние 7 дней и воронка по конкретному <code>user_id</code> внутри <code>app_id</code>. Запишите в заметки DDL таблицы <code>MergeTree</code> (выбор <code>PARTITION BY</code>, <code>ORDER BY</code>, <code>LowCardinality</code>, <code>TTL</code>) и опишите, как организовать вставку без риска «Too many parts».</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>ClickHouse Documentation — MergeTree Family &amp; Primary Key Internals</strong> — официальное руководство по разреженным индексам, гранулам, засечкам, <code>ReplacingMergeTree</code> и <code>async_insert</code>.</li>
        <li><strong>Alexey Milovidov — ClickHouse Architecture &amp; Design Talks</strong> — технические разборы создателя ClickHouse о том, как устроены слияния кусков, векторизация, проекции и выбор структур данных под железо.</li>
        <li><strong>ClickHouse Knowledge Base — Best Practices for Schema Design &amp; Ingestion</strong> — практические правила выбора <code>ORDER BY</code>, батчинга вставок и работы с <code>Materialized Views</code>.</li>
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

    /* 1. Interactive MergeTree SVG */
    const mtDetails = {
      part: {
        title: 'Батч INSERT → неизменяемый Part',
        badge: '10k–100k строк за вставку',
        desc: 'Каждый INSERT сортируется в памяти по ключу ORDER BY, сжимается по колонкам и записывается на диск как новый независимый каталог (part). При репликации ReplicatedMergeTree дедуплицирует повторные батчи по хэшу блока.',
        leftLabel: 'Оптимальный ритм',
        leftVal: 'Около 1 вставки в секунду крупными батчами (10k–100k строк) — минимальная нагрузка на диск и фоновый Merge.',
        rightLabel: 'Если слать по 1 строке',
        rightVal: 'Включайте async_insert=1 (wait_for_async_insert=1 для надёжности) или буферизуйте поток через Kafka / Vector.'
      },
      merge: {
        title: 'Фоновый Merge (Слияние кусков)',
        badge: 'Аналог Compaction в LSM',
        desc: 'Фоновые потоки берут несколько небольших кусков внутри одной партиции, сливают их в один крупный отсортированный кусок, применяют логику движка (дедупликацию в ReplacingMergeTree, суммирование в Summing/AggregatingMergeTree) и удаляют старые куски.',
        leftLabel: 'Ресурсы на слияние',
        leftVal: 'Merge активно тратит CPU и дисковый I/O. При сильном перекосе в сторону мелких вставок слияния начинают отставать.',
        rightLabel: 'Граница партиций',
        rightVal: 'Куски из разных партиций никогда не сливаются — поэтому слишком мелкое партиционирование плодит тысячи вечных кусков.'
      },
      primary: {
        title: 'Разреженный индекс primary.idx',
        badge: '1 метка на 8 192 строки',
        desc: 'Хранит значение ключа сортировки для каждой 8192-й строки куска. Из-за компактности (мегабайты даже на миллиарды строк) целиком держится в RAM. Бинарный поиск по primary.idx находит диапазон гранул, в которых могут лежать нужные данные.',
        leftLabel: 'Эффект порядка колонок',
        leftVal: 'Первая колонка ORDER BY отсекает гранулы быстрее всего (бинарный поиск); вторая и третья работают хорошо, если слева невысокая кардинальность.',
        rightLabel: 'Цена гранулы',
        rightVal: 'Минимальная единица чтения — целая гранула (8 192 строки), поэтому точечный поиск 1 строки всё равно распакует блок с этой гранулой.'
      },
      marks: {
        title: 'Файлы засечек (.mrk2 / .mrk3)',
        badge: 'Мост от гранулы к .bin',
        desc: 'Для каждой колонки (или компактного куска целиком) файл засечек хранит пару смещений для каждой гранулы: смещение сжатого блока в файле .bin и смещение самой гранулы внутри уже распакованного блока.',
        leftLabel: 'Зачем два смещения',
        leftVal: 'Один сжатый блок (64 КБ – 1 МБ) обычно содержит несколько гранул. Засечка позволяет мгновенно прыгнуть к нужному блоку без сканирования файла с начала.',
        rightLabel: 'Compact vs Wide Parts',
        rightVal: 'Мелкие куски (< 10 МБ) ClickHouse хранит в формате Compact (все колонки в одном файле), чтобы не плодить сотни дескрипторов файлов.'
      },
      bin: {
        title: 'Сжатые файлы колонок (.bin)',
        badge: 'LZ4 (дефолт) / ZSTD + кодеки',
        desc: 'Каждая колонка в крупном (Wide) куске лежит в собственном сжатом файле. Поверх типизированных кодеков (Delta, DoubleDelta, T64, Gorilla) применяется LZ4 (быстрота) или ZSTD (экономия диска в 2–3×).',
        leftLabel: 'Тюнинг кодеков',
        leftVal: 'Для монотонных timestamp связка CODEC(Delta, ZSTD(1)) экономит до 80–90% места по сравнению с дефолтным LZ4.',
        rightLabel: 'Чтение',
        rightVal: 'Параллельные потоки читают независимые диапазоны гранул одновременно, полностью утилизируя NVMe.'
      },
      skip: {
        title: 'Data Skipping Indexes и Projections',
        badge: 'Вторичное ускорение',
        desc: 'Если запрос фильтрует по колонке, не стоящей в начале ORDER BY, помогают вторичные индексы пропуска гранул (minmax, set, bloom_filter, ngrambf_v1) либо Projections с альтернативным порядком сортировки.',
        leftLabel: 'Ограничение Skip-индексов',
        leftVal: 'Работают на уровне блоков из N гранул: эффективны только если значения локализованы, а не размазаны равномерно по всей таблице.',
        rightLabel: 'Когда брать Projection',
        rightVal: 'Если один и тот же датасет часто фильтруют двумя несовместимыми способами (например, по tenant_id и отдельно по order_id).'
      }
    };

    const mtInspector = rootEl.querySelector('#chMergeInspector');
    const mtNodes = rootEl.querySelectorAll('#chMergeWidget .svg-node');

    function selectMtNode(key) {
      const d = mtDetails[key] || mtDetails.part;
      mtNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === key));
      mtInspector.innerHTML = `
        <div class="inspector-head">
          <div class="inspector-title">${d.title}</div>
          <span class="badge badge-accent">${d.badge}</span>
        </div>
        <p style="margin: 0;">${d.desc}</p>
        <div class="inspector-grid">
          <div class="inspector-cell">
            <div class="inspector-cell-label">${d.leftLabel}</div>
            <div>${d.leftVal}</div>
          </div>
          <div class="inspector-cell">
            <div class="inspector-cell-label">${d.rightLabel}</div>
            <div>${d.rightVal}</div>
          </div>
        </div>
      `;
    }

    mtNodes.forEach((node) => {
      node.addEventListener('click', () => selectMtNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectMtNode(node.dataset.node);
        }
      });
    });
    selectMtNode('part');

    /* 2. Ingestion & Too Many Parts Simulator */
    const rowSteps = [1, 10, 50, 100, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000];
    const presets = {
      batch: { rps: 2, rows: 9, parts: 1, async: 0 },
      micro: { rps: 180, rows: 0, parts: 1, async: 0 },
      async: { rps: 180, rows: 3, parts: 1, async: 1 },
      badpart: { rps: 15, rows: 7, parts: 18, async: 0 }
    };

    const rpsInput = rootEl.querySelector('#chRpsInput');
    const rowsInput = rootEl.querySelector('#chRowsInput');
    const partsInput = rootEl.querySelector('#chPartsInput');
    const asyncInput = rootEl.querySelector('#chAsyncInput');

    const rpsVal = rootEl.querySelector('#chRpsVal');
    const rowsVal = rootEl.querySelector('#chRowsVal');
    const partsVal = rootEl.querySelector('#chPartsVal');
    const asyncVal = rootEl.querySelector('#chAsyncVal');

    const newPartsEl = rootEl.querySelector('#chNewParts');
    const newPartsHintEl = rootEl.querySelector('#chNewPartsHint');
    const tpEl = rootEl.querySelector('#chThroughput');
    const tpHintEl = rootEl.querySelector('#chThroughputHint');
    const healthEl = rootEl.querySelector('#chHealth');
    const healthHintEl = rootEl.querySelector('#chHealthHint');
    const barsEl = rootEl.querySelector('#chBars');
    const verdictEl = rootEl.querySelector('#chVerdict');
    const presetBtns = rootEl.querySelectorAll('#chPresets .preset-btn');

    function clamp(v, lo, hi) {
      return Math.max(lo, Math.min(hi, v));
    }

    function updateChSim() {
      const rps = Number(rpsInput.value);
      const rowIdx = clamp(Math.round(Number(rowsInput.value)), 0, rowSteps.length - 1);
      const rowsPerInsert = rowSteps[rowIdx];
      const touchedParts = Number(partsInput.value);
      const asyncOn = Number(asyncInput.value) === 1;

      rpsVal.textContent = `${rps}/сек`;
      rowsVal.textContent = rowsPerInsert.toLocaleString('ru-RU');
      partsVal.textContent = `${touchedParts} ${pluralRu(touchedParts, ['партиция', 'партиции', 'партиций'])}`;
      asyncVal.textContent = asyncOn ? 'Включён (буфер ~200 мс)' : 'Выключен (0)';

      const rowsPerSec = rps * rowsPerInsert;
      // With async_insert enabled (default flush ~200ms = ~5 flushes/s max per shard), raw RPS collapses to <=5 flushes/s
      const effectiveFlushesPerSec = asyncOn ? Math.min(rps, 5) : rps;
      const partsPerSec = effectiveFlushesPerSec * touchedParts;

      // Typical background merge capacity ~12-18 parts/s per table on healthy NVMe
      const mergeCap = 15;
      const loadRatio = partsPerSec / mergeCap;

      newPartsEl.textContent = `${partsPerSec.toFixed(1)} / с`;
      newPartsHintEl.textContent = asyncOn ? `Сжато из ${rps} INSERT/с буфером` : 'Прямая генерация кусков на диск';

      tpEl.textContent = `${rowsPerSec.toLocaleString('ru-RU')} / с`;
      tpHintEl.textContent = rowsPerSec >= 500000 ? 'Высокий поток (следите за I/O)' : 'Комфортный поток для 1 узла';

      let healthText = 'Стабильно';
      let healthHint = 'Фоновый Merge легко успевает';
      if (partsPerSec > 40) {
        const secToCrash = Math.max(15, Math.round(3000 / Math.max(1, partsPerSec - mergeCap)));
        healthText = 'Too many parts!';
        healthHint = `Отказ приёма примерно через ${secToCrash} с`;
      } else if (partsPerSec > 12) {
        healthText = 'Риск задержек';
        healthHint = 'Включится parts_to_delay_insert';
      }

      healthEl.textContent = healthText;
      healthHintEl.textContent = healthHint;

      const partPressure = clamp(Math.round((partsPerSec / 50) * 100), 4, 100);
      const mergeLoad = clamp(Math.round(loadRatio * 55), 5, 100);
      const batchEff = clamp(Math.round(Math.log10(Math.max(1, rowsPerInsert * (asyncOn ? Math.max(1, rps / 5) : 1))) * 20), 6, 100);

      const bars = [
        { name: 'Скорость роста Parts', pct: partPressure, val: `${partsPerSec.toFixed(0)}/с`, cls: partsPerSec <= 10 ? 'bar-fill-ok' : partsPerSec <= 25 ? 'bar-fill-warn' : 'bar-fill-bad' },
        { name: 'Нагрузка на Merge', pct: mergeLoad, val: `${Math.min(250, Math.round(loadRatio * 100))}%`, cls: loadRatio <= 0.7 ? 'bar-fill-ok' : loadRatio <= 1.1 ? 'bar-fill-warn' : 'bar-fill-bad' },
        { name: 'Эффективность батча', pct: batchEff, val: batchEff >= 70 ? 'оптимально' : 'слишком мелко', cls: batchEff >= 70 ? 'bar-fill-ok' : batchEff >= 40 ? 'bar-fill-warn' : 'bar-fill-bad' }
      ];

      barsEl.innerHTML = bars
        .map(
          (b) => `
          <div class="bar-row">
            <strong>${b.name}</strong>
            <div class="bar-track"><div class="bar-fill ${b.cls}" style="width: ${b.pct}%"></div></div>
            <span class="mono" style="text-align: right; color: var(--text-secondary);">${b.val}</span>
          </div>
        `
        )
        .join('');

      let verdict = '';
      if (partsPerSec > 40) {
        verdict = `<strong>Кластер упадёт с <code>Too many parts</code> (${partsPerSec.toFixed(0)} кусков/сек):</strong> фоновые слияния физически не успеют разобрать такой поток. ${touchedParts > 3 ? 'Сократите гранулярность <code>PARTITION BY</code> (перейдите на месяцы вместо дней/клиентов) и ' : ''}включите <code>async_insert = 1</code> либо буферизуйте записи батчами по 10k–100k строк через Kafka/Vector.`;
      } else if (partsPerSec > 12) {
        verdict = `<strong>Пограничная зона (${partsPerSec.toFixed(1)} кусков/сек):</strong> под пиковой нагрузкой ClickHouse начнёт искусственно тормозить вставки (<code>parts_to_delay_insert</code>). Укрупните батчи или уменьшите число партиций, затронутых одним батчем.`;
      } else {
        verdict = `<strong>Здоровый профиль загрузки (${partsPerSec.toFixed(1)} кусков/сек, ${rowsPerSec.toLocaleString('ru-RU')} строк/сек):</strong> фоновый Merge работает с большим запасом, куски крупные, сжатие и индекс <code>primary.idx</code> работают в штатном режиме.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [rpsInput, rowsInput, partsInput, asyncInput].forEach((el) => {
      el.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateChSim();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        rpsInput.value = p.rps;
        rowsInput.value = p.rows;
        partsInput.value = p.parts;
        asyncInput.value = p.async;
        updateChSim();
      });
    });
    updateChSim();

    /* 3. Engines Tabs */
    const engBtns = rootEl.querySelectorAll('#chEnginesTabs .tab-btn');
    const engPanels = rootEl.querySelectorAll('#chEnginesTabs .tab-panel');
    engBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        engBtns.forEach((b) => b.classList.toggle('active', b === btn));
        engPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#chTrapsAccordion .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 5. Quiz (6 questions, answers evenly spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Почему разреженный первичный индекс primary.idx в ClickHouse занимает всего несколько мегабайт даже на таблице из 1 миллиарда строк?',
        options: [
          'ClickHouse хранит индекс только для последней партиции, а старые сканирует полностью.',
          'primary.idx хранит ключи только первой строки каждой гранулы (по умолчанию 1 метка на 8 192 строки), а не указатель на каждую отдельную строку.',
          'ClickHouse сжимает B-Tree через алгоритм Zstd с потерей точности.',
          'Первичный индекс строится только для колонок типа Int32.'
        ],
        answer: 1,
        explanation: '1 миллиард / 8 192 ≈ 122 070 меток — такой индекс целиком лежит в оперативной памяти и позволяет мгновенно находить нужные гранулы бинарным поиском.'
      },
      {
        q: '2. Таблица заказов работает на движке ReplacingMergeTree(updated_at). Инженер вставил обновлённую строку для order_id = 555 и сразу выполнил SELECT count() FROM orders WHERE order_id = 555. Запрос вернул 2. Почему?',
        options: [
          'Дедупликация в ReplacingMergeTree выполняется асинхронно во время фонового слияния кусков; для чтения актуального состояния без дублей нужно использовать FINAL или argMax().',
          'ReplacingMergeTree не поддерживает обновление строк, только вставку уникальных ключей.',
          'Потому что забыли указать PARTITION BY order_id.',
          'В ClickHouse счётчик count() всегда удваивает число строк при наличии реплики.'
        ],
        answer: 0,
        explanation: 'Старая и новая версии лежат в разных неслитых кусках. Обычный SELECT читает оба куска, пока не указан FINAL (или агрегация по максимальной версии).'
      },
      {
        q: '3. 40 микросервисов пишут по 10 одиночных INSERT в секунду в одну таблицу MergeTree. Через 15 минут вставки падают с ошибкой Too many parts. Как правильно устранить проблему?',
        options: [
          'Увеличить число партиций, сделав PARTITION BY user_id.',
          'Отключить сжатие LZ4, чтобы куски записывались быстрее.',
          'Агрегировать записи в крупные батчи (10k–100k строк через Kafka/Vector или буфер клиента) либо включить async_insert = 1 на сервере ClickHouse.',
          'Запускать OPTIMIZE TABLE ... FINAL после каждого одиночного INSERT.'
        ],
        answer: 2,
        explanation: '400 вставок/сек создают 400 новых кусков в секунду, переполняя очередь слияний. Батчинг или async_insert сводит поток к единицам крупных кусков в секунду.'
      },
      {
        q: '4. В 90% запросов к таблице аналитики есть фильтр WHERE tenant_id = ? AND event_type = ? AND event_time >= ?. В таблице 300 тенантов, 20 типов событий и миллионы меток времени. Какой ORDER BY самый эффективный?',
        options: [
          'ORDER BY (event_time, user_id, tenant_id)',
          'ORDER BY (user_id, event_time)',
          'ORDER BY (event_time, event_type)',
          'ORDER BY (event_type, tenant_id, event_time) или (tenant_id, event_type, toStartOfHour(event_time)) — фильтруемые колонки от меньшей кардинальности к большей.'
        ],
        answer: 3,
        explanation: 'Размещение низкокардинальных фильтруемых колонок в начале ORDER BY максимизирует отсечение гранул и резко повышает степень колоночного сжатия.'
      },
      {
        q: '5. Как работает MATERIALIZED VIEW в ClickHouse в связке с AggregatingMergeTree?',
        options: [
          'Как потоковый триггер на каждый вставляемый блок данных: он инкрементально вычисляет промежуточные состояния агрегатов (sumState/uniqState) и дописывает их в целевую таблицу.',
          'Как снимок в PostgreSQL, который нужно полностью пересчитывать командой REFRESH MATERIALIZED VIEW раз в час.',
          'Как обычный SQL VIEW, который пересчитывает агрегат с нуля при каждом SELECT.',
          'Как кэш результатов последнего запроса в Redis.'
        ],
        answer: 0,
        explanation: 'Инкрементальные Materialized Views обрабатывают только свежевставленный блок на лету, позволяя мгновенно отдавать годовые дашборды без сканирования сырых событий.'
      },
      {
        q: '6. Почему в ClickHouse категорически не рекомендуют выполнять тысячи точечных ALTER TABLE ... UPDATE в минуту?',
        options: [
          'Команда ALTER UPDATE поддерживается только в облачном ClickHouse Cloud.',
          'Каждая мутация асинхронно переписывает целиком затронутые куски (parts) на диске, перегружая I/O и очередь слияний; для частых обновлений используют вставку новых версий (ReplacingMergeTree) или OLTP-БД.',
          'ALTER UPDATE удаляет файл primary.idx и отключает первичный индекс.',
          'После первого ALTER UPDATE таблица автоматически переводится в режим только для чтения.'
        ],
        answer: 1,
        explanation: 'Из-за неизменяемости сжатых колоночных кусков классические мутации дороги по I/O. В ClickHouse изменения моделируют как append новых версий или используют Lightweight DELETE там, где удаления редки.'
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
