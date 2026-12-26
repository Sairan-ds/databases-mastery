window.DB_LESSONS['08-postgresql-indexes-and-planner'] = {
  lead: 'Умение создать индекс по колонке из WHERE — уровень джуниора. Уровень Staff+ начинается там, где вы понимаете, почему планировщик игнорирует ваш индекс, когда GIN с fastupdate роняет p99, как BRIN заменяет 20 ГБ B-Tree на 64 КБ и как читать EXPLAIN (ANALYZE, BUFFERS) по буферам, а не только по времени.',
  html: `
    <section class="lesson-section">
      <h2 id="composite-partial-include">За пределами простого B-Tree: порядок колонок, Partial и INCLUDE</h2>
      <p>90% задач в OLTP закрывает B-Tree, но разница между «индекс есть» и «индекс спроектирован под запрос» легко даёт 20–100× по числу прочитанных страниц. Три приёма позволяют выжать из B-Tree максимум без лишнего расхода RAM:</p>
      <ul>
        <li><strong>Правило равенства перед диапазоном (Equality → Sort / Range):</strong> для запроса <code>WHERE tenant_id = $1 AND status = 'open' AND created_at &gt; $2 ORDER BY created_at DESC LIMIT 20</code> индекс <code>(tenant_id, status, created_at DESC)</code> сразу сужает поиск до одного узкого участка листьев и отдаёт 20 строк в уже готовом порядке без сортировки. Стоит поставить <code>created_at</code> на первое место — и база вынуждена сканировать все свежие события всех тенантов, отбрасывая 99% строк.</li>
        <li><strong>Частичный индекс (Partial Index):</strong> если 98% заказов в таблице уже в статусе <code>completed</code>, а воркеры ищут только <code>WHERE status = 'pending'</code>, индекс <code>CREATE INDEX ... ON orders (created_at) WHERE status = 'pending'</code> будет весить <strong>в 50 раз меньше</strong>, целиком поместится в RAM и вообще не будет обновляться при изменении завершённых заказов (сохраняя HOT).</li>
        <li><strong>Покрывающий индекс (<code>INCLUDE</code>):</strong> добавляет полезные колонки только в <em>листовые</em> страницы индекса, не раздувая внутренние узлы и не меняя порядок сортировки. Для <code>SELECT amount, currency FROM orders WHERE user_id = $1</code> индекс <code>(user_id) INCLUDE (amount, currency)</code> включает <strong>Index-Only Scan</strong> — при свежей Visibility Map база не делает ни одного похода в таблицу.</li>
      </ul>

      <div class="widget-card" id="idxDiagramWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Карта индексов и методов сканирования PostgreSQL</div>
            <div class="widget-subtitle">Кликните по любому методу скана или семейству индексов, чтобы увидеть механику и границы применимости</div>
          </div>
          <span class="badge badge-cobalt">Index &amp; Scan Map</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 272" role="img" aria-label="Схема выбора метода сканирования и типа индекса в планировщике PostgreSQL">
              <defs>
                <marker id="l08Arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="228" height="244" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ПЛАНИРОВЩИК (COST MODEL)</text>

              <rect x="258" y="14" width="248" height="244" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="272" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">СПОСОБЫ ЧТЕНИЯ КУЧИ</text>

              <rect x="522" y="14" width="244" height="244" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="536" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">СПЕЦИАЛИЗИРОВАННЫЕ ИНДЕКСЫ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="128" y1="112" x2="128" y2="138" marker-end="url(#l08Arrow)" />
                <line class="svg-arrow" x1="226" y1="80" x2="272" y2="76" marker-end="url(#l08Arrow)" />
                <line class="svg-arrow" x1="226" y1="168" x2="272" y2="152" marker-end="url(#l08Arrow)" />
                <line class="svg-arrow" x1="226" y1="184" x2="272" y2="220" marker-end="url(#l08Arrow)" />
                <line class="svg-arrow" x1="490" y1="76" x2="536" y2="76" marker-end="url(#l08Arrow)" />
                <line class="svg-arrow" x1="490" y1="152" x2="536" y2="152" marker-end="url(#l08Arrow)" />
                <line class="svg-arrow" x1="490" y1="220" x2="536" y2="220" marker-end="url(#l08Arrow)" />
              </g>

              <g class="svg-node active" data-node="stats" tabindex="0">
                <rect x="30" y="50" width="196" height="60" rx="10" />
                <text class="node-label" x="128" y="73" text-anchor="middle">pg_statistic (ANALYZE)</text>
                <text class="node-sub" x="128" y="91" text-anchor="middle">MCV, гистограммы, корреляция</text>
              </g>

              <g class="svg-node" data-node="costs" tabindex="0">
                <rect x="30" y="140" width="196" height="62" rx="10" />
                <text class="node-label" x="128" y="164" text-anchor="middle">Cost Model &amp; Joins</text>
                <text class="node-sub" x="128" y="182" text-anchor="middle">random_page_cost · NL/Hash/Merge</text>
              </g>

              <g class="svg-node" data-node="ioscan" tabindex="0">
                <rect x="274" y="48" width="216" height="58" rx="10" />
                <text class="node-label" x="382" y="71" text-anchor="middle">Index / Index-Only Scan</text>
                <text class="node-sub" x="382" y="89" text-anchor="middle">селективность &lt; 1–3% · B-Tree</text>
              </g>

              <g class="svg-node" data-node="bitmap" tabindex="0">
                <rect x="274" y="122" width="216" height="60" rx="10" />
                <text class="node-label" x="382" y="146" text-anchor="middle">Bitmap Index + Heap Scan</text>
                <text class="node-sub" x="382" y="164" text-anchor="middle">3–20% · сортирует блоки по диску</text>
              </g>

              <g class="svg-node" data-node="seqscan" tabindex="0">
                <rect x="274" y="198" width="216" height="44" rx="8" />
                <text class="node-label" x="382" y="217" text-anchor="middle">Sequential Scan (Parallel)</text>
                <text class="node-sub" x="382" y="232" text-anchor="middle">&gt;15–25% · быстрое линейное чтение</text>
              </g>

              <g class="svg-node" data-node="gin" tabindex="0">
                <rect x="538" y="48" width="212" height="58" rx="10" />
                <text class="node-label" x="644" y="71" text-anchor="middle">GIN (JSONB, Arrays, FTS)</text>
                <text class="node-sub" x="644" y="89" text-anchor="middle">инвертированный · fastupdate trap</text>
              </g>

              <g class="svg-node" data-node="gist" tabindex="0">
                <rect x="538" y="122" width="212" height="60" rx="10" />
                <text class="node-label" x="644" y="146" text-anchor="middle">GiST / SP-GiST</text>
                <text class="node-sub" x="644" y="164" text-anchor="middle">гео, диапазоны, EXCLUDE, KNN</text>
              </g>

              <g class="svg-node" data-node="brin" tabindex="0">
                <rect x="538" y="198" width="212" height="44" rx="8" />
                <text class="node-label" x="644" y="217" text-anchor="middle">BRIN (Block Range Index)</text>
                <text class="node-sub" x="644" y="232" text-anchor="middle">КБ вместо ГБ для append-only</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="idxInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="index-families">Дуэль семейств индексов: B-Tree vs GIN vs GiST vs BRIN</h2>
      <p>Одно из сильнейших преимуществ PostgreSQL перед классическим MySQL — расширяемый слой индексных методов. Неправильно выбранный тип индекса может весить 30 ГБ вместо 128 КБ или тормозить каждую вставку в 10 раз. Переключайте вкладки ниже, чтобы разобрать четыре главных семейства и их скрытые углы.</p>

      <div class="widget-card" id="indexTypesTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Сравнение семейств индексов PostgreSQL</div>
            <div class="widget-subtitle">Устройство, поддерживаемые операторы, цена записи и рабочие DDL-шаблоны</div>
          </div>
          <span class="badge badge-amber">Index Families</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="btree">B-Tree (OLTP база)</button>
            <button type="button" class="tab-btn" data-tab="gin">GIN (JSONB / FTS)</button>
            <button type="button" class="tab-btn" data-tab="gist">GiST (Гео / Диапазоны)</button>
            <button type="button" class="tab-btn" data-tab="brin">BRIN (Append-only)</button>
          </div>

          <div class="tab-panel active" data-panel="btree">
            <p><strong>Операторы:</strong> <code>=</code>, <code>&lt;</code>, <code>&lt;=</code>, <code>&gt;</code>, <code>&gt;=</code>, <code>BETWEEN</code>, <code>IN</code>, <code>IS NULL</code>, префиксный <code>LIKE 'abc%'</code> (с <code>text_pattern_ops</code>).</p>
            <p><strong>Сильные стороны:</strong> поддержка <code>UNIQUE</code>, <code>ORDER BY</code> без сортировки, дедупликация дубликатов (с PG 13), <code>INCLUDE</code> для Index-Only Scan.</p>
            <pre><code>CREATE INDEX CONCURRENTLY idx_orders_active_user
  ON orders (user_id, created_at DESC)
  INCLUDE (total_cents)
  WHERE status IN ('pending', 'processing');</code></pre>
          </div>

          <div class="tab-panel" data-panel="gin">
            <p><strong>Операторы:</strong> вхождение элементов в JSONB (<code>@&gt;</code>, <code>?</code>, <code>?|</code>), массивы (<code>@&gt;</code>, <code>&amp;&amp;</code>), полнотекстовый поиск (<code>@@</code>), триграммы <code>pg_trgm</code> для <code>ILIKE '%word%'</code>.</p>
            <p><strong>Главная ловушка — <code>fastupdate = on</code> (по умолчанию):</strong> обновление инвертированного дерева при каждой вставке дорого, поэтому GIN складывает новые ключи в неотсортированный <code>pending list</code> (до 4 МБ). Когда список переполняется, <em>случайный клиентский запрос</em> вынужден синхронно сбрасывать весь список в основное дерево — p99 внезапно улетает с 3 мс до 800 мс! На таблицах с высокой записью ставят <code>fastupdate = off</code> (стабильный, чуть более дорогой INSERT) либо уменьшают <code>gin_pending_list_limit</code>. Для JSONB с запросами только через <code>@&gt;</code> используйте класс операторов <code>jsonb_path_ops</code> — он в 2–3 раза компактнее дефолтного.</p>
            <pre><code>CREATE INDEX CONCURRENTLY idx_products_attrs_gin
  ON products USING gin (attrs jsonb_path_ops)
  WITH (fastupdate = off);</code></pre>
          </div>

          <div class="tab-panel" data-panel="gist">
            <p><strong>Операторы:</strong> пересечение диапазонов (<code>tstzrange &amp;&amp;</code>), геометрия PostGIS (<code>ST_DWithin</code>), поиск ближайших соседей (KNN <code>ORDER BY point &lt;-&gt; $1 LIMIT 10</code>), ограничения исключения <code>EXCLUDE</code>.</p>
            <p><strong>Особенность:</strong> дерево с пересекающимися ограничивающими областями (bounding boxes), поэтому поиск может проверять несколько веток. Работает медленнее GIN на полнотексте, но быстрее обновляется и незаменим для диапазонов и геоданных.</p>
            <pre><code>-- Атомарный запрет пересекающихся броней одной переговорки
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE bookings ADD CONSTRAINT no_room_overlap
  EXCLUDE USING gist (room_id WITH =, period WITH &amp;&amp;);</code></pre>
          </div>

          <div class="tab-panel" data-panel="brin">
            <p><strong>Как работает:</strong> не хранит отдельные строки — сохраняет лишь <code>(min, max)</code> значения для каждого блока из 128 страниц кучи подряд (по умолчанию 1 МБ таблицы). Для таблицы логов на 500 ГБ по <code>created_at</code> обычный B-Tree весит ~12 ГБ, а <strong>BRIN — всего 150 КБ</strong>!</p>
            <p><strong>Строгое условие:</strong> физическая корреляция колонки с порядком хранения строк должна быть близка к 1.0 (append-only вставка по времени без массовых перестановок). Если строки перемешаны (например, <code>user_id</code>), в каждом 1 МБ блоке окажется диапазон от минимума до максимума всей таблицы, и BRIN станет бесполезен. Для более точных границ можно уменьшить <code>pages_per_range = 32</code>.</p>
            <pre><code>CREATE INDEX CONCURRENTLY idx_audit_log_created_brin
  ON audit_log USING brin (created_at)
  WITH (pages_per_range = 32);</code></pre>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="planner-simulator">Лаборатория: симулятор планировщика и цены random_page_cost</h2>
      <p>Почему PostgreSQL иногда упорно делает <code>Seq Scan</code> вместо созданного вами B-Tree индекса? Планировщик считает стоимость в условных единицах: чтение одной страницы подряд (<code>seq_page_cost = 1.0</code>) против случайного чтения страницы (<code>random_page_cost</code>, который до сих пор по умолчанию равен <strong>4.0</strong> — пережиток эпохи вращающихся HDD!). На SSD и NVMe случайное чтение почти не дороже последовательного, поэтому дефолт <code>4.0</code> заставляет Postgres слишком рано бросать индексы.</p>
      <p>Подвигайте ползунки ниже, чтобы увидеть, как селективность, физическая корреляция и <code>random_page_cost</code> переключают план между Index Scan, Bitmap Heap Scan, BRIN и Seq Scan, а также меняют выбор алгоритма JOIN.</p>

      <div class="widget-card" id="plannerSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор планировщика PostgreSQL: выбор скана и алгоритма JOIN</div>
            <div class="widget-subtitle">Оценка числа страниц и стоимости плана в зависимости от селективности, корреляции и диска</div>
          </div>
          <span class="badge badge-accent">Cost Model Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="planPresets">
            <button type="button" class="preset-btn active" data-preset="pointNvme">Точечный поиск (NVMe 1.1)</button>
            <button type="button" class="preset-btn" data-preset="hddTrap">Ловушка random_page_cost=4.0</button>
            <button type="button" class="preset-btn" data-preset="midRange">Отчёт 8% строк (Bitmap)</button>
            <button type="button" class="preset-btn" data-preset="appendBrin">Логи 50M по дате (BRIN)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Количество строк в таблице</span>
                <span class="calc-field-val" id="plRowsVal">20 млн</span>
              </span>
              <input type="range" id="plRowsInput" min="1" max="100" step="1" value="20" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Селективность фильтра (% подходящих строк)</span>
                <span class="calc-field-val" id="plSelVal">0.5%</span>
              </span>
              <input type="range" id="plSelInput" min="1" max="350" step="1" value="5" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>random_page_cost (1.1 NVMe → 4.0 HDD дефолт)</span>
                <span class="calc-field-val" id="plRpcVal">1.1</span>
              </span>
              <input type="range" id="plRpcInput" min="11" max="40" step="1" value="11" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Физическая корреляция колонки (pg_stats)</span>
                <span class="calc-field-val" id="plCorrVal">0.15</span>
              </span>
              <input type="range" id="plCorrInput" min="0" max="100" step="5" value="15" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Выбор планировщика</div>
              <div class="metric-value" id="plWinnerOut">Index Scan</div>
              <div class="metric-hint" id="plWinnerHint">Минимальная расчётная стоимость</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Отобранных строк</div>
              <div class="metric-value" id="plMatchOut">100 тыс.</div>
              <div class="metric-hint" id="plMatchHint">Всего страниц таблицы: ~400 тыс.</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Оптимальный JOIN</div>
              <div class="metric-value" id="plJoinOut">Nested Loop</div>
              <div class="metric-hint" id="plJoinHint">При индексе на внутренней таблице</div>
            </div>
          </div>

          <div class="bar-rows" id="plBars"></div>
          <div class="calc-verdict" id="plVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="joins-and-stats">Три алгоритма JOIN и почему статистика врёт на зависимых колонках</h2>
      <p>Любое соединение двух таблиц в PostgreSQL выполняется одним из трёх физических операторов:</p>
      <ul>
        <li><strong>Nested Loop Join:</strong> для каждой строки внешнего результата ищет совпадения во внутренней таблице (обычно по B-Tree индексу). Мгновенный, когда внешняя выборка маленькая (десятки или сотни строк), но катастрофичен, если планировщик ошибся со статистикой и прогнал цикл 500 000 раз!</li>
        <li><strong>Hash Join:</strong> строит хэш-таблицу в <code>work_mem</code> из меньшей стороны и одним проходом сопоставляет большую сторону. Лучший выбор для средних и крупных несортированных выборок с равенством (<code>=</code>). Если хэш не влезает в <code>work_mem</code>, появляются временные файлы на диске (<code>Batches: 8</code> — сигнал просадки скорости).</li>
        <li><strong>Merge Join:</strong> сливает два уже отсортированных потока за один линейный проход (как merge sort). Идеален, когда обе стороны уже отсортированы по ключу JOIN (например, скан по B-Tree) или таблицы огромны и не помещаются в хэш.</li>
      </ul>
      <p>Главная причина провальных планов в продакшене — <strong>неверная оценка числа строк (cardinality misestimation)</strong>. По умолчанию PostgreSQL считает колонки статистически независимыми: если в таблице автомобилей <code>brand = 'Audi'</code> — 5% строк, а <code>model = 'Q7'</code> — 1% строк, планировщик перемножит их и решит, что <code>brand = 'Audi' AND model = 'Q7'</code> даст <code>0.05 × 0.01 = 0.05%</code> (в 20 раз меньше реальности!). Поверив в крошечную оценку, он выберет Nested Loop вместо Hash Join и уронит запрос с 15 мс до 12 секунд.</p>
      <p>В PostgreSQL 10+ это лечится <strong>расширенной статистикой (Extended Statistics)</strong>:</p>
      <pre><code>-- Сообщаем планировщику о зависимости между колонками
CREATE STATISTICS st_cars_brand_model (dependencies, ndistinct, mcv)
  ON brand, model FROM cars;
ANALYZE cars;</code></pre>
    </section>

    <section class="lesson-section">
      <h2 id="explain-analyze-buffers">Как читать EXPLAIN (ANALYZE, BUFFERS) как Staff-инженер</h2>
      <p>Никогда не смотрите на один только <code>EXPLAIN ANALYZE</code> без опции <code>BUFFERS</code>. Время выполнения (<code>actual time</code>) сильно плавает от разогрева кэша и соседей по серверу, а число прочитанных 8 КБ страниц (<code>Buffers: shared hit=... read=...</code>) объективно и воспроизводимо. Умножьте сумму <code>hit + read</code> на 8 КБ — это реальный объём данных, который перелопатил запрос.</p>
      <pre><code>EXPLAIN (ANALYZE, BUFFERS, SETTINGS)
SELECT id, total_cents FROM orders
WHERE tenant_id = 17 AND status = 'pending'
ORDER BY created_at DESC LIMIT 20;

/* На что смотреть в первую очередь:
   1. rows=15 vs actual rows=84000  → ошибка оценки в >10×: нужен ANALYZE или CREATE STATISTICS
   2. Rows Removed by Filter: 185000 → индекс не покрывает условие WHERE (неверный порядок колонок)
   3. Buffers: shared hit=92000 read=14000 → запрос перечитал 848 МБ ради 20 строк!
   4. Heap Fetches: 42000 внутри Index-Only Scan → отстаёт Autovacuum / устарела Visibility Map
   5. Sort Method: external merge Disk: 64200kB → не хватило work_mem, сортировка ушла на диск */</code></pre>

      <div class="callout callout-trap">
        <div class="callout-title">Ловушка функций поверх индексированной колонки (Non-SARGable предикат)</div>
        <p>Условие <code>WHERE date_trunc('day', created_at) = '2026-04-10'</code> или <code>WHERE lower(email) = 'a@b.ru'</code> полностью отключает обычный B-Tree индекс по <code>created_at</code> или <code>email</code>. Либо переписывайте условие в диапазон (<code>created_at &gt;= '2026-04-10' AND created_at &lt; '2026-04-11'</code>), либо создавайте функциональный индекс <code>ON users (lower(email))</code>.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте умение подбирать типы индексов и диагностировать планы <code>EXPLAIN (ANALYZE, BUFFERS)</code>.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит топ-3 тяжёлых запросов через BUFFERS</div>
        <p>Откройте <code>pg_stat_statements</code> (сортировка по <code>shared_blks_hit + shared_blks_read</code> или <code>total_exec_time</code>) и прогоните самый тяжёлый запрос через <code>EXPLAIN (ANALYZE, BUFFERS)</code>. Запишите в заметки: (1) сколько мегабайт буферов он прочитал ради итогового числа строк; (2) где оценка <code>rows</code> расходится с <code>actual rows</code> более чем в 10×; (3) какой один составной, частичный или BRIN-индекс (или <code>random_page_cost = 1.1</code>) сократит число буферов в 10–100 раз.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Markus Winand — «Use The Index, Luke!»</strong> — эталонное практическое руководство по устройству составных индексов, покрывающих планов и типичных ошибок SQL-запросов.</li>
        <li><strong>PostgreSQL Documentation — Index Types, Extended Statistics &amp; Using EXPLAIN</strong> — официальное описание B-Tree, GIN, GiST, BRIN и модели стоимости планировщика.</li>
        <li><strong>Henrietta Dombrovskaya, Boris Novikov, Anna Bailliekova — «PostgreSQL Query Optimization» (Apress)</strong> — системный разбор чтения сложных планов и оптимизации реальных OLTP/OLAP-нагрузок.</li>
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

    /* 1. Interactive Index & Scan Diagram */
    const nodeDetails = {
      stats: {
        title: 'Статистика планировщика (pg_statistic / pg_stats)',
        badge: 'ANALYZE + Extended Stats',
        desc: 'Собирает выборку страниц таблицы и сохраняет для каждой колонки: долю NULL, число уникальных значений (n_distinct), список самых частых значений (MCV), гистограмму распределения и физическую корреляцию с порядком на диске.',
        leftLabel: 'Где статистика ошибается',
        leftVal: 'На взаимозависимых колонках (город + индекс, бренд + модель) и перекошенных данных при малом default_statistics_target (100).',
        rightLabel: 'Инструменты лечения',
        rightVal: 'CREATE STATISTICS (mcv, dependencies, ndistinct) и увеличение STATISTICS до 500–1000 для проблемных колонок.'
      },
      costs: {
        title: 'Модель стоимости (Cost Model) и выбор JOIN',
        badge: 'random_page_cost',
        desc: 'Планировщик оценивает каждый кандидатный план в условных единицах I/O и CPU и выбирает план с минимальной ценой. Дефолтный random_page_cost = 4.0 завышает цену индексных чтений на SSD/NVMe.',
        leftLabel: 'Обязательный тюнинг на NVMe',
        leftVal: 'random_page_cost = 1.1 (или 1.2–1.5 для сетевых EBS) и effective_cache_size ≈ 70–75% всей RAM сервера.',
        rightLabel: 'Выбор алгоритма JOIN',
        rightVal: 'Мало строк → Nested Loop; средние/большие без сортировки → Hash Join; уже отсортированные → Merge Join.'
      },
      ioscan: {
        title: 'Index Scan и Index-Only Scan',
        badge: 'Высокая селективность',
        desc: 'Читает подходящие ключи прямо из индекса. В Index Scan по каждому ключу идёт в кучу за строкой; в Index-Only Scan (с INCLUDE или всеми нужными колонками в ключе) обходится без кучи, если страница помечена all-visible в Visibility Map.',
        leftLabel: 'Когда выигрывает',
        leftVal: 'Когда отбирается <1–3% строк, либо есть LIMIT 20 по порядку индекса (ORDER BY без сортировки).',
        rightLabel: 'Когда проигрывает',
        rightVal: 'На низкой корреляции и 5–15% строк хаотичные прыжки по куче читают одни и те же страницы повторно.'
      },
      bitmap: {
        title: 'Bitmap Index Scan + Bitmap Heap Scan',
        badge: 'Средняя селективность (2–20%)',
        desc: 'Сначала собирает все подходящие ctid из одного или нескольких индексов в битовую карту в памяти (work_mem), сортирует номера страниц кучи по возрастанию и затем читает каждую страницу таблицы строго один раз последовательно.',
        leftLabel: 'Уникальный плюс',
        leftVal: 'Умеет комбинировать два разных индекса (BitmapAnd / BitmapOr) для условий вида WHERE a = 1 OR b = 2.',
        rightLabel: 'Ловушка lossy bitmap',
        rightVal: 'Если битовая карта не влезает в work_mem, она деградирует до уровня страниц (lossy), и Postgres перепроверяет все строки на каждой странице (Rows Removed by Index Recheck).'
      },
      seqscan: {
        title: 'Sequential Scan (включая Parallel Seq Scan)',
        badge: 'Линейный скан > 15–25%',
        desc: 'Последовательно читает всю таблицу блоками подряд, используя read-ahead ядра Linux и несколько параллельных воркеров. Для большой доли строк это физически быстрее, чем прыгать по B-Tree.',
        leftLabel: 'Миф про Seq Scan',
        leftVal: 'Seq Scan — не ошибка сам по себе. На маленьких таблицах (<10 страниц) или при отборе 30% строк он объективно быстрее индекса.',
        rightLabel: 'Когда это авария',
        rightVal: 'Когда Seq Scan по таблице в 50 ГБ запускается 200 раз в секунду в горячем OLTP-эндпоинте.'
      },
      gin: {
        title: 'GIN (Generalized Inverted Index)',
        badge: 'JSONB · Arrays · FTS',
        desc: 'Инвертированный индекс: отображает каждый токен/элемент/ключ JSON на упорядоченный список (posting list / posting tree) всех ctid, где он встречается.',
        leftLabel: 'Цена поддержки',
        leftVal: 'Одна вставка JSON с 40 полями обновляет 40 списков в GIN — запись заметно дороже B-Tree.',
        rightLabel: 'Главный параметр',
        rightVal: 'fastupdate = off убирает непредсказуемые спайки p99 при сбросе pending list.'
      },
      gist: {
        title: 'GiST и SP-GiST',
        badge: 'Диапазоны · Гео · EXCLUDE',
        desc: 'Обобщённое сбалансированное дерево поиска (аналог R-Tree). Хранит ограничивающие прямоугольники/интервалы, поддерживая пересечения (&&), вхождения и KNN-сортировку по расстоянию (<->).',
        leftLabel: 'Уникальная суперсила',
        leftVal: 'Ограничение EXCLUDE USING gist прямо в DDL для защиты от пересекающихся броней без SERIALIZABLE.',
        rightLabel: 'Где осторожнее',
        rightVal: 'На высокопересекающихся интервалах может просматривать много веток — проверяйте Buffers в EXPLAIN.'
      },
      brin: {
        title: 'BRIN (Block Range Index)',
        badge: 'Минимум диска (КБ)',
        desc: 'Хранит сводку min/max для диапазонов последовательных страниц кучи (по умолчанию 128 страниц = 1 МБ). Занимает в 10 000 раз меньше места, чем B-Tree, и почти не замедляет INSERT.',
        leftLabel: 'Идеальный сценарий',
        leftVal: 'Огромные append-only таблицы логов, событий, телеметрии с фильтром по created_at или event_id.',
        rightLabel: 'Когда бесполезен',
        rightVal: 'При частых UPDATE/DELETE, перемешивающих физический порядок строк, или на колонках с низкой корреляцией.'
      }
    };

    const inspectorEl = rootEl.querySelector('#idxInspector');
    const svgNodes = rootEl.querySelectorAll('#idxDiagramWidget .svg-node');

    function selectNode(key) {
      const data = nodeDetails[key] || nodeDetails.stats;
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
    selectNode('stats');

    /* 2. Tabs (Index Families) */
    const tabBtns = rootEl.querySelectorAll('#indexTypesTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#indexTypesTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 3. Interactive Planner Cost & Join Simulator */
    const presets = {
      pointNvme: { rows: 20, sel: 5, rpc: 11, corr: 15 },
      hddTrap: { rows: 20, sel: 45, rpc: 40, corr: 10 },
      midRange: { rows: 20, sel: 80, rpc: 12, corr: 20 },
      appendBrin: { rows: 50, sel: 25, rpc: 11, corr: 98 }
    };

    const rowsInput = rootEl.querySelector('#plRowsInput');
    const selInput = rootEl.querySelector('#plSelInput');
    const rpcInput = rootEl.querySelector('#plRpcInput');
    const corrInput = rootEl.querySelector('#plCorrInput');

    const rowsVal = rootEl.querySelector('#plRowsVal');
    const selVal = rootEl.querySelector('#plSelVal');
    const rpcVal = rootEl.querySelector('#plRpcVal');
    const corrVal = rootEl.querySelector('#plCorrVal');

    const winnerOut = rootEl.querySelector('#plWinnerOut');
    const winnerHint = rootEl.querySelector('#plWinnerHint');
    const matchOut = rootEl.querySelector('#plMatchOut');
    const matchHint = rootEl.querySelector('#plMatchHint');
    const joinOut = rootEl.querySelector('#plJoinOut');
    const joinHint = rootEl.querySelector('#plJoinHint');
    const barsEl = rootEl.querySelector('#plBars');
    const verdictEl = rootEl.querySelector('#plVerdict');
    const presetBtns = rootEl.querySelectorAll('#planPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updatePlanner() {
      const rowsM = Number(rowsInput.value);
      const selPct = Number(selInput.value) / 10; // 0.1% .. 35.0%
      const rpc = Number(rpcInput.value) / 10; // 1.1 .. 4.0
      const corr = Number(corrInput.value) / 100; // 0.00 .. 1.00

      rowsVal.textContent = `${rowsM} млн`;
      selVal.textContent = `${selPct.toFixed(1)}%`;
      rpcVal.textContent = rpc.toFixed(1);
      corrVal.textContent = corr.toFixed(2);

      const totalRows = rowsM * 1_000_000;
      const rowsPerPage = 50; // ~160B row in 8KB page
      const totalPages = Math.round(totalRows / rowsPerPage);
      const matchRows = Math.round(totalRows * (selPct / 100));

      // Simplified PostgreSQL cost model (seq_page_cost = 1.0, cpu_tuple_cost = 0.01)
      const seqCost = Math.round(totalPages * 1.0 + totalRows * 0.01);

      // Index Scan cost depends strongly on correlation (corr^2 interpolates sequential vs random)
      const idxLeafPages = Math.max(4, Math.round((matchRows / 280) + 4));
      const worstHeapPages = Math.min(totalPages, matchRows);
      const bestHeapPages = Math.max(1, Math.round(totalPages * (selPct / 100)));
      const effectiveIndexPages = bestHeapPages + (1 - corr * corr) * (worstHeapPages - bestHeapPages);
      const effectivePageCost = 1.0 + (1 - corr * corr) * (rpc - 1.0);
      const indexScanCost = Math.round(idxLeafPages * rpc + effectiveIndexPages * effectivePageCost + matchRows * 0.015);

      // Bitmap Heap Scan uses Mackert-Lohman style page hits: N * (1 - (1 - 1/N)^k)
      const bitmapPages = Math.round(totalPages * (1 - Math.exp(-matchRows / totalPages)));
      // Bitmap reads pages in physical order -> cheaper than pure random I/O
      const bitmapPageCost = 1.0 + (rpc - 1.0) * Math.max(0.15, 1 - (bitmapPages / totalPages));
      const bitmapCost = Math.round(idxLeafPages * rpc + bitmapPages * bitmapPageCost + matchRows * 0.012);

      // BRIN Scan: tiny metadata + reads contiguous ranges matching correlation
      const brinFraction = corr >= 0.9 ? Math.min(1, (selPct / 100) * 1.15 + 0.01) : Math.min(1, (selPct / 100) + (1 - corr) * 0.88);
      const brinPages = Math.round(totalPages * brinFraction);
      const brinCost = Math.round(25 + brinPages * 1.05 + totalRows * brinFraction * 0.011);

      const candidates = [
        { name: 'B-Tree Index Scan', cost: indexScanCost },
        { name: 'Bitmap Heap Scan', cost: bitmapCost },
        { name: 'BRIN Index Scan', cost: brinCost },
        { name: 'Sequential Scan', cost: seqCost }
      ];

      const sorted = [...candidates].sort((a, b) => a.cost - b.cost);
      const winner = sorted[0];
      const maxCost = Math.max(...candidates.map((c) => c.cost), 1);

      winnerOut.textContent = winner.name.replace(' Index Scan', ' Scan');
      winnerHint.textContent = `Cost ≈ ${winner.cost.toLocaleString('ru-RU')} усл. ед.`;

      matchOut.textContent = matchRows >= 1_000_000 ? `${(matchRows / 1_000_000).toFixed(2)} млн` : `${Math.round(matchRows / 1000).toLocaleString('ru-RU')} тыс.`;
      matchHint.textContent = `Страниц таблицы: ${totalPages.toLocaleString('ru-RU')}`;

      let joinChoice = 'Hash Join';
      let joinHintText = 'Оптимально для среднего и крупного объёма';
      if (matchRows <= 35000 && rpc <= 2.0) {
        joinChoice = 'Nested Loop';
        joinHintText = 'Малая выборка + индекс на второй таблице';
      } else if (corr >= 0.85 && matchRows >= 500000) {
        joinChoice = 'Merge Join';
        joinHintText = 'Высокая корреляция — данные уже в порядке';
      }
      joinOut.textContent = joinChoice;
      joinHint.textContent = joinHintText;

      barsEl.innerHTML = candidates
        .map((c) => {
          const pct = clamp(Math.round((c.cost / maxCost) * 100), 4, 100);
          const isBest = c.name === winner.name;
          const cls = isBest ? 'bar-fill-ok' : c.cost <= winner.cost * 1.6 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${c.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${pct}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${c.cost.toLocaleString('ru-RU')}${isBest ? ' ★' : ''}</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (winner.name === 'BRIN Index Scan') {
        verdict = `<strong>Звёздный час BRIN:</strong> при корреляции ${corr.toFixed(2)} и выборке ${selPct.toFixed(1)}% BRIN отбрасывает ~${Math.round((1 - brinFraction) * 100)}% таблицы, занимая килобайты вместо гигабайт B-Tree. Убедитесь, что таблица действительно append-only и не переписывается массовыми UPDATE.`;
      } else if (winner.name === 'Sequential Scan' && rpc >= 3.0 && selPct <= 10) {
        verdict = `<strong>Ловушка дефолтного random_page_cost = ${rpc.toFixed(1)}:</strong> при выборке всего ${selPct.toFixed(1)}% планировщик отказался от индекса в пользу Seq Scan, потому что считает случайное чтение в ${rpc.toFixed(1)}× дороже линейного. На NVMe/SSD сдвиньте ползунок <code>random_page_cost</code> к <strong>1.1</strong> — и индекс снова выиграет!`;
      } else if (winner.name === 'Bitmap Heap Scan') {
        verdict = `<strong>Побеждает Bitmap Heap Scan:</strong> при селективности ${selPct.toFixed(1)}% и низкой корреляции (${corr.toFixed(2)}) обычный Index Scan прыгал бы по одним и тем же страницам кучи много раз. Bitmap собирает ctid, упорядочивает ~${bitmapPages.toLocaleString('ru-RU')} ${pluralRu(bitmapPages, ['страницу', 'страницы', 'страниц'])} и читает каждую ровно один раз.`;
      } else if (winner.name === 'Sequential Scan') {
        verdict = `<strong>Seq Scan оправдан физикой:</strong> вы запрашиваете ${selPct.toFixed(1)}% таблицы (${matchRows.toLocaleString('ru-RU')} ${pluralRu(matchRows, ['строку', 'строки', 'строк'])}). Прочитать всю таблицу линейно (параллельно на нескольких ядрах) дешевле, чем дергать индекс. Если запрос частый — нужен более селективный фильтр или колоночная OLAP-база.`;
      } else {
        verdict = `<strong>Побеждает B-Tree Index Scan:</strong> высокая селективность (${selPct.toFixed(1)}%) позволяет точечно прочитать минимальный набор страниц. Если добавить нужные поля из SELECT в <code>INCLUDE</code> и поддерживать свежую Visibility Map, план ускорится ещё сильнее через Index-Only Scan.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [rowsInput, selInput, rpcInput, corrInput].forEach((inp) => {
      inp.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updatePlanner();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        rowsInput.value = p.rows;
        selInput.value = p.sel;
        rpcInput.value = p.rpc;
        corrInput.value = p.corr;
        updatePlanner();
      });
    });
    updatePlanner();

    /* 4. Quiz (6 questions, evenly spread answers 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Горячий запрос в PostgreSQL выглядит так: SELECT id, amount FROM orders WHERE merchant_id = $1 AND created_at >= $2 ORDER BY created_at DESC LIMIT 20. Какой составной B-Tree индекс даст минимальное число прочитанных буферов и уберёт сортировку?',
        options: [
          'ON orders (created_at DESC, merchant_id)',
          'ON orders (merchant_id, created_at DESC) INCLUDE (amount)',
          'Отдельный индекс на merchant_id и отдельный индекс на amount',
          'BRIN-индекс по колонке merchant_id'
        ],
        answer: 1,
        explanation: 'Колонка равенства (merchant_id) идёт первой, колонка диапазона и сортировки (created_at DESC) — второй, а INCLUDE (amount) позволяет выполнить Index-Only Scan без походов в кучу.'
      },
      {
        q: '2. В продакшене таблица каталога имеет GIN-индекс по колонке tags (с настройками по умолчанию). 99% INSERT проходят за 2 мс, но раз в пару минут случайный INSERT зависает на 650 мс. Что вызывает эти периодические спайки?',
        options: [
          'Механизм fastupdate = on в GIN: накопившийся pending list (до 4 МБ) синхронно сбрасывается в основное дерево прямо во время случайного клиентского INSERT.',
          'Окончание 32-битных Transaction ID каждые две минуты.',
          'Планировщик переключает GIN-индекс в режим Sequential Scan.',
          'Нехватка оперативной памяти для Hash Join.'
        ],
        answer: 0,
        explanation: 'Это знаменитый GIN fastupdate spike. Перевод индекса в fastupdate = off (либо уменьшение gin_pending_list_limit + регулярный vacuum) делает p99 записи ровным.'
      },
      {
        q: '3. Таблица аудит-логов на 600 ГБ наполняется строго последовательно (INSERT с текущим created_at, без UPDATE и DELETE). Частые запросы ищут события за последний час. Инженер хочет сэкономить ~15 ГБ диска и RAM, которые сейчас занимает B-Tree по created_at. Что лучше всего его заменит?',
        options: [
          'GIN-индекс по created_at.',
          'Хэш-индекс (USING hash) по created_at.',
          'BRIN-индекс (USING brin) по created_at: при физической корреляции ~1.0 он займёт сотни килобайт вместо 15 ГБ и быстро отбросит старые диапазоны страниц.',
          'Увеличение random_page_cost до 10.0.'
        ],
        answer: 2,
        explanation: 'Для строго монотонных append-only таблиц BRIN — идеальный инструмент: крошечный размер (всегда в L2/RAM), почти нулевая цена вставки и быстрая фильтрация по времени.'
      },
      {
        q: '4. В EXPLAIN (ANALYZE, BUFFERS) медленного запроса с условием WHERE country = \'DE\' AND city = \'Berlin\' планировщик оценил выборку в rows=12, а фактически нашлось actual rows=48000, из-за чего выбрал Nested Loop вместо Hash Join. Какой шаг точнее всего устранит корень ошибки?',
        options: [
          'Увеличить shared_buffers в два раза.',
          'Перевести таблицу в UNLOGGED.',
          'Заменить оператор = на LIKE.',
          'Создать расширенную статистику CREATE STATISTICS ... (dependencies, mcv) ON country, city и выполнить ANALYZE.'
        ],
        answer: 3,
        explanation: 'Без расширенной статистики Postgres считает country и city независимыми и перемножает их вероятности, занижая оценку в тысячи раз. CREATE STATISTICS учит планировщик реальной связи колонок.'
      },
      {
        q: '5. После переезда PostgreSQL на быстрые локальные NVMe-диски вы заметили, что планировщик игнорирует хороший индекс при выборке ~4% таблицы и делает Seq Scan, хотя индексный план на NVMe в 5 раз быстрее. Какой параметр postgresql.conf почти наверняка забыли поменять с дефолта?',
        options: [
          'random_page_cost (остался 4.0 от эпохи HDD — для NVMe его снижают до 1.1).',
          'autovacuum_naptime.',
          'max_connections.',
          'wal_level.'
        ],
        answer: 0,
        explanation: 'При random_page_cost = 4.0 планировщик считает случайное чтение по индексу в 4 раза дороже последовательного скана, что неверно для SSD/NVMe.'
      },
      {
        q: '6. В таблице 50 млн заявок, из которых 49.5 млн уже закрыты (status = \'closed\') и только 500 тыс. активны (status = \'open\'). Веб-сервис постоянно фильтрует только активные заявки по user_id. Как спроектировать индекс с минимальным влиянием на диск, кэш и скорость UPDATE закрытых заявок?',
        options: [
          'Создать полный индекс ON tickets (status, user_id) по всей таблице.',
          'Создать частичный индекс CREATE INDEX ON tickets (user_id) WHERE status = \'open\'.',
          'Создать BRIN-индекс по user_id.',
          'Создать GIN-индекс по колонке status.'
        ],
        answer: 1,
        explanation: 'Частичный индекс будет в ~100 раз меньше полного, целиком поместится в RAM и перестанет раздуваться и тормозить обновления 99% закрытых записей.'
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
