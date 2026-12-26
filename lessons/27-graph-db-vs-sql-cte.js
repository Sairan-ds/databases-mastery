window.DB_LESSONS['27-graph-db-vs-sql-cte'] = {
  lead: 'Почти у каждого проекта есть связи «многие ко многим», дерево категорий, оргструктура или роли пользователей. Но в 80% случаев отдельная графовая база вроде Neo4j только усложняет инфраструктуру и создаёт рассинхрон. Разбираем четыре проверенных способа хранить иерархии в PostgreSQL, механику WITH RECURSIVE, расширение Apache AGE и чёткую границу, за которой графовая БД действительно нужна.',
  html: `
    <section class="lesson-section">
      <h2 id="sql-trees-patterns">Четыре способа хранить деревья и иерархии в SQL</h2>
      <p>Частая ошибка — тащить Neo4j для каталога товаров на 5 уровней вложенности, дерева комментариев или корпоративной оргструктуры. Иерархические деревья прекрасно живут внутри обычного PostgreSQL: здесь не нужны глубокие произвольные обходы с циклами, зато критична транзакционная согласованность с остальными таблицами.</p>
      <p>В реляционных базах есть четыре классических паттерна для деревьев. Выбор между ними зависит от того, что происходит чаще: чтение всего поддерева или перенос ветки к новому родителю. Переключите вкладки, чтобы сравнить SQL-схемы и запросы.</p>

      <div class="widget-card" id="sqlTreeTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Паттерны деревьев в PostgreSQL: схемы и запросы</div>
            <div class="widget-subtitle">Сравнение Adjacency List, Materialized Path (ltree), Closure Table и Nested Sets</div>
          </div>
          <span class="badge badge-violet">SQL Tree Patterns</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="adj">Adjacency List</button>
            <button type="button" class="tab-btn" data-tab="path">Materialized Path (ltree)</button>
            <button type="button" class="tab-btn" data-tab="closure">Closure Table</button>
            <button type="button" class="tab-btn" data-tab="nested">Nested Sets</button>
          </div>

          <div class="tab-panel active" data-panel="adj">
            <p><strong>Идея:</strong> каждая строка хранит ссылку <code>parent_id</code> на родителя. Максимально простая запись и перенос узла (один <code>UPDATE</code>), а чтение поддерева идёт через <code>WITH RECURSIVE</code>.</p>
<pre><code>CREATE TABLE departments (
  id        bigint PRIMARY KEY,
  parent_id bigint REFERENCES departments(id),
  name      text NOT NULL
);
CREATE INDEX idx_departments_parent ON departments (parent_id);</code></pre>
            <p><strong>Когда брать:</strong> деревья глубиной до 6–10 уровней, умеренное число потомков (до тысяч узлов в ветке), частые правки структуры.</p>
          </div>

          <div class="tab-panel" data-panel="path">
            <p><strong>Идея:</strong> в строке хранится полный путь от корня. В PostgreSQL для этого есть встроенное расширение <strong><code>ltree</code></strong> с GiST-индексом: чтение любого поддерева и всех предков занимает доли миллисекунды без рекурсии.</p>
<pre><code>CREATE EXTENSION IF NOT EXISTS ltree;

CREATE TABLE categories (
  id   bigint PRIMARY KEY,
  path ltree NOT NULL,          -- например 'electronics.laptops.ultrabooks'
  name text NOT NULL
);
CREATE INDEX idx_categories_path_gist ON categories USING gist (path);

-- Все потомки ветки без WITH RECURSIVE:
SELECT id, name FROM categories WHERE path &lt;@ 'electronics.laptops';</code></pre>
            <p><strong>Цена:</strong> при переносе крупной ветки нужно обновить префикс <code>path</code> у всех её потомков; не подходит для общих графов с множеством родителей (DAG/циклы).</p>
          </div>

          <div class="tab-panel" data-panel="closure">
            <p><strong>Идея:</strong> отдельная таблица <code>node_paths(ancestor_id, descendant_id, depth)</code> хранит все пары «предок → потомок». Работает даже для направленных ациклических графов (DAG), где у узла несколько родителей.</p>
<pre><code>CREATE TABLE org_closure (
  ancestor_id   bigint NOT NULL,
  descendant_id bigint NOT NULL,
  depth         int NOT NULL,
  PRIMARY KEY (ancestor_id, descendant_id)
);

-- Все подчинённые на глубине до 3 уровней за один индексный скан:
SELECT descendant_id, depth
FROM org_closure
WHERE ancestor_id = 42 AND depth BETWEEN 1 AND 3;</code></pre>
            <p><strong>Цена:</strong> объём таблицы растёт как O(N × глубина), а перенос ветки требует пересчёта связей поддерева.</p>
          </div>

          <div class="tab-panel" data-panel="nested">
            <p><strong>Идея:</strong> каждому узлу присваиваются левая и правая границы (<code>lft</code>, <code>rgt</code>) обхода в глубину. Поддерево читается простым <code>WHERE lft BETWEEN parent.lft AND parent.rgt</code>.</p>
            <p><strong>Цена:</strong> вставка или перенос одного листа требует перенумеровать в среднем половину всей таблицы с жёсткими блокировками. В современном PostgreSQL <code>ltree</code> и Closure Table почти полностью вытеснили Nested Sets, оставив их лишь для статичных справочников, которые пересобираются целиком раз в сутки.</p>
          </div>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Паттерн в SQL</th>
              <th>Чтение поддерева</th>
              <th>Перенос ветки</th>
              <th>Циклы / DAG</th>
              <th>Лучшее применение</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Adjacency List + CTE</strong></td>
              <td class="mono">O(поддерево × log N)</td>
              <td class="mono">O(1)</td>
              <td>Да (с защитой от циклов)</td>
              <td>Комментарии, оргструктура, умеренный граф</td>
            </tr>
            <tr>
              <td><strong>Materialized Path (ltree)</strong></td>
              <td class="mono">O(log N + K) через GiST</td>
              <td class="mono">O(размер ветки)</td>
              <td>Только строгие деревья</td>
              <td>Каталоги, файловые пути, меню</td>
            </tr>
            <tr>
              <td><strong>Closure Table</strong></td>
              <td class="mono">O(log N + K) одним SELECT</td>
              <td class="mono">O(ветка × глубина)</td>
              <td>Да (DAG)</td>
              <td>Иерархии прав, сложные категории, много чтений</td>
            </tr>
            <tr>
              <td><strong>Nested Sets</strong></td>
              <td class="mono">O(log N + K) по BETWEEN</td>
              <td class="mono">O(N) — дорого</td>
              <td>Только деревья</td>
              <td>Почти неизменяемые справочники</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="recursive-cte-mechanics">Механика WITH RECURSIVE и защита от циклов</h2>
      <p>Рекурсивный CTE в PostgreSQL устроен не как рекурсия функций, а как <strong>итеративный цикл поверх временной рабочей таблицы (Working Table)</strong>. Сначала выполняется нерекурсивная база (стартовые вершины), затем на каждой итерации движок джойнит текущую рабочую таблицу с таблицей рёбер, пока новая порция строк не окажется пустой.</p>
      <p>В произвольном графе (переводы, подписки, ссылки между задачами) почти всегда есть циклы. Без защиты рекурсивный запрос уйдёт в бесконечный цикл и съест весь <code>work_mem</code> и диск. Начиная с PostgreSQL 14, встроен синтаксис стандарта SQL <strong><code>CYCLE ... SET is_cycle USING path</code></strong> (а также строгий лимит <code>depth &lt; 4</code>):</p>

<pre><code>WITH RECURSIVE reach(node_id, depth) AS (
  SELECT dst_id, 1
  FROM edges
  WHERE src_id = 1001
  UNION ALL
  SELECT e.dst_id, r.depth + 1
  FROM reach r
  JOIN edges e ON e.src_id = r.node_id
  WHERE r.depth &lt; 4
) CYCLE node_id SET is_cycle USING path
SELECT DISTINCT node_id, depth
FROM reach
WHERE NOT is_cycle;</code></pre>

      <p>Кликните по этапам выполнения рекурсивного CTE на схеме ниже, чтобы увидеть, где возникают промахи кэша и почему <code>UNION</code> отличается от <code>UNION ALL</code>.</p>

      <div class="widget-card" id="cteFlowWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Выполнение WITH RECURSIVE в планировщике PostgreSQL</div>
            <div class="widget-subtitle">Кликните по любому этапу, чтобы понять внутренний цикл и узкие места памяти</div>
          </div>
          <span class="badge badge-cobalt">Executor Flow</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 248" role="img" aria-label="Цикл выполнения WITH RECURSIVE: стартовый запрос, Working Table, Index Join по рёбрам, дедупликация и защита от циклов">
              <defs>
                <marker id="cte27Arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="234" height="220" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">СТАРТ И БУФЕР</text>

              <rect x="266" y="14" width="246" height="220" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="280" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ИТЕРАТИВНЫЙ ШАГ</text>

              <rect x="530" y="14" width="236" height="220" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="544" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ФИЛЬТРАЦИЯ И ВЫХОД</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="131" y1="116" x2="131" y2="148" marker-end="url(#cte27Arrow)" />
                <line class="svg-arrow" x1="234" y1="180" x2="282" y2="84" marker-end="url(#cte27Arrow)" />
                <line class="svg-arrow" x1="389" y1="116" x2="389" y2="148" marker-end="url(#cte27Arrow)" />
                <line class="svg-arrow" x1="496" y1="84" x2="544" y2="84" marker-end="url(#cte27Arrow)" />
                <line class="svg-arrow" x1="496" y1="180" x2="544" y2="180" marker-end="url(#cte27Arrow)" />
              </g>

              <g class="svg-node active" data-node="base" tabindex="0">
                <rect x="30" y="52" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="79" text-anchor="middle">Non-Recursive Term</text>
                <text class="node-sub" x="131" y="98" text-anchor="middle">стартовые вершины (шаг 1)</text>
              </g>

              <g class="svg-node" data-node="worktable" tabindex="0">
                <rect x="30" y="150" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="177" text-anchor="middle">Working Table (фронт)</text>
                <text class="node-sub" x="131" y="196" text-anchor="middle">текущий слой обхода в RAM</text>
              </g>

              <g class="svg-node" data-node="join" tabindex="0">
                <rect x="284" y="52" width="210" height="62" rx="10" />
                <text class="node-label" x="389" y="79" text-anchor="middle">Index-Only Join по edges</text>
                <text class="node-sub" x="389" y="98" text-anchor="middle">индекс (src_id, dst_id)</text>
              </g>

              <g class="svg-node" data-node="cycle" tabindex="0">
                <rect x="284" y="150" width="210" height="62" rx="10" />
                <text class="node-label" x="389" y="177" text-anchor="middle">CYCLE / глубина depth &lt; K</text>
                <text class="node-sub" x="389" y="196" text-anchor="middle">стоп-кран от зацикливания</text>
              </g>

              <g class="svg-node" data-node="dedup" tabindex="0">
                <rect x="546" y="52" width="204" height="62" rx="10" />
                <text class="node-label" x="648" y="79" text-anchor="middle">UNION vs UNION ALL</text>
                <text class="node-sub" x="648" y="98" text-anchor="middle">глобальный HashAggregate</text>
              </g>

              <g class="svg-node" data-node="spill" tabindex="0">
                <rect x="546" y="150" width="204" height="62" rx="10" />
                <text class="node-label" x="648" y="177" text-anchor="middle">work_mem и Temp Spill</text>
                <text class="node-sub" x="648" y="196" text-anchor="middle">сброс на диск при взрыве</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="cteFlowInspector"></div>
        </div>
      </div>

      <div class="callout callout-note">
        <div class="callout-title">Маленький трюк ускорения в 5–10× для графов в Postgres</div>
        <p>Если создать покрывающий индекс <code>CREATE INDEX ON edges (src_id, dst_id)</code> и регулярно держать таблицу в порядке с Autovacuum (обновлённая Visibility Map), рекурсивный шаг будет выполняться через <strong>Index-Only Scan</strong> — вообще без обращений к куче таблицы <code>edges</code>. Для графов на 10–30 млн рёбер при глубине 2–3 шага это часто укладывает запрос в 2–8 мс.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="apache-age-and-rebac">Apache AGE и графы прав доступа (ReBAC / Zanzibar)</h2>
      <p>Если команде нужен синтаксис Cypher, но поднимать отдельный кластер Neo4j не хочется, существует расширение <strong>Apache AGE</strong> для PostgreSQL. Оно позволяет писать гибридные запросы, комбинирующие <code>cypher(...)</code> и обычный SQL в одной транзакции. Однако чуда физики не происходит: под капотом AGE хранит вершины и рёбра в обычных таблицах PostgreSQL с <code>agtype</code> (аналог JSONB) и B-Tree индексами. Удобство языка Cypher вы получаете, но Index-Free Adjacency на глубоких обходах — нет.</p>
      <p>Отдельный популярный кейс — <strong>ReBAC</strong> (Relationship-Based Access Control), популяризированный статьёй Google <strong>Zanzibar</strong> (в опенсорсе: SpiceDB, OpenFGA). Проверка «имеет ли пользователь X право редактировать документ Y через папку → проект → команду → организацию» — это графовый обход глубиной 3–6 шагов, который выполняется на каждом API-запросе. Интересно, что и сам Zanzibar, и SpiceDB/OpenFGA часто хранят кортежи отношений (tuples) в реляционной БД (Spanner / PostgreSQL / CockroachDB), но выжимают субмиллисекундную скорость не за счёт Neo4j, а за счёт специализированного слоя кэширования подграфов, дедупликации запросов (request hedging) и чётких ограничений схемы прав.</p>
    </section>

    <section class="lesson-section">
      <h2 id="need-graph-simulator">Тест на необходимость: SQL против графовой БД под вашим профилем</h2>
      <p>Проверьте конкретную задачу вашего продукта. Изменяйте глубину обхода, структуру связей, нагрузку в RPS и частоту правок графа, чтобы увидеть, когда побеждает PostgreSQL, а когда пора выносить граф в Neo4j или Memgraph.</p>

      <div class="widget-card" id="graphNeedWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор выбора: SQL Trees / CTE vs Apache AGE vs Graph DB</div>
            <div class="widget-subtitle">Оценка инженерной оправданности отдельной графовой базы</div>
          </div>
          <span class="badge badge-accent">Decision Test</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="gnPresets">
            <button type="button" class="preset-btn active" data-preset="catalog">Каталог и оргструктура</button>
            <button type="button" class="preset-btn" data-preset="rebac">Права доступа (ReBAC)</button>
            <button type="button" class="preset-btn" data-preset="fraud">Real-time антифрод (5 шагов)</button>
            <button type="button" class="preset-btn" data-preset="deps">Граф зависимостей и пути</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Типовая глубина обхода (шагов)</span>
                <span class="calc-field-val" id="gnDepthVal">3 шага</span>
              </span>
              <input type="range" id="gnDepthInput" min="1" max="7" step="1" value="3" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Сложность топологии (0 = дерево, 100 = плотный граф с циклами)</span>
                <span class="calc-field-val" id="gnTopoVal">15%</span>
              </span>
              <input type="range" id="gnTopoInput" min="0" max="100" step="5" value="15" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Запросов обхода в секунду (RPS)</span>
                <span class="calc-field-val" id="gnRpsVal">120 RPS</span>
              </span>
              <input type="range" id="gnRpsInput" min="10" max="5000" step="10" value="120" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Количество рёбер в графе (млн)</span>
                <span class="calc-field-val" id="gnEdgesVal">2 млн</span>
              </span>
              <input type="range" id="gnEdgesInput" min="1" max="500" step="1" value="2" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Оценка p99 в PostgreSQL</div>
              <div class="metric-value" id="gnSqlLat">4.2 мс</div>
              <div class="metric-hint" id="gnSqlHint">ltree / Closure / Index-Only CTE</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Цена синхронизации 2-й БД</div>
              <div class="metric-value" id="gnSyncCost">Не окупается</div>
              <div class="metric-hint" id="gnSyncHint">Outbox + CDC + онколл</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Рекомендуемый слой</div>
              <div class="metric-value" id="gnRec">PostgreSQL</div>
              <div class="metric-hint" id="gnRecHint">Без отдельного граф-кластера</div>
            </div>
          </div>

          <div class="bar-rows" id="gnBars"></div>
          <div class="calc-verdict" id="gnVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="four-signs-accordion">Четыре честных признака, что пора брать графовую БД</h2>
      <p>Если на архитектурном ревью предлагают поднять Neo4j или Memgraph, проверьте задачу по этим четырём критериям. Настоящая потребность подтверждается, когда срабатывает минимум два пункта из списка.</p>

      <div class="accordion-list" id="graphSignsAccordion">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Признак 1. Переменная или большая глубина обхода (4+ шагов) в реальном времени</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Запрос ищет пути произвольной длины «от 3 до 6 рукопожатий» или кратчайший путь между двумя сущностями с фильтрацией по свойствам промежуточных рёбер. В SQL планировщик плохо оценивает кардинальность рекурсивного шага и начинает сваливаться в медленные планы или переполнение <code>work_mem</code>.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Признак 2. Нужны графовые алгоритмы вместо обычного чтения поддерева</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Поиск сообществ (Louvain / Leiden), вычисление центральности (PageRank, Betweenness), поиск компонент связности и колец отмывания на десятках миллионов рёбер. Писать и поддерживать такие алгоритмы на SQL мучительно и медленно, а в Neo4j GDS или Memgraph MAGE они работают из коробки.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Признак 3. Много разнородных типов сущностей и рёбер в одном запросе</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>В антифроде или графе знаний один путь может идти через <code>User → Card → Device → IP → Account → Merchant</code> в произвольном порядке. В реляционной БД такой полиморфный обход превращается в десятки таблиц связей и нечитаемые 150-строчные CTE, которые невозможно поддерживать.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Признак 4. Графовые запросы — основной продукт, а не редкий ночной отчёт</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если сложный обход запускается раз в ночь в аналитике, дешевле выгрузить рёбра в Python/Rust (NetworkX, igraph, DuckDB) или на временный узел и записать результат обратно в PostgreSQL. Постоянный кластер Neo4j/Memgraph окупается, когда графовые запросы работают в онлайне под жёстким SLA задержки.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев выбора</h2>
      <p>Выберите оптимальный инструмент для каждой задачи с учётом глубины, частоты обновлений и цены эксплуатации.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит графовой задачи в вашем продукте</div>
        <p>Выберите любую иерархию или сеть связей из вашей рабочей системы (категории, роли и группы, цепочки рефералов, связи транзакций). Запишите в заметки: (1) это дерево, DAG или граф с циклами; (2) максимальную глубину реальных запросов; (3) какой из четырёх SQL-паттернов закроет задачу в PostgreSQL и какая конкретная метрика (p99, глубина, размер) послужит триггером переезда на графовую БД.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>PostgreSQL Documentation — WITH Queries (Common Table Expressions) &amp; ltree Module</strong> — официальная документация по итеративному выполнению <code>WITH RECURSIVE</code>, директиве <code>CYCLE</code> и индексам GiST для <code>ltree</code>.</li>
        <li><strong>Apache AGE Documentation</strong> — архитектура графового расширения Cypher поверх таблиц PostgreSQL и его компромиссы.</li>
        <li><strong>Ruoming Pang et al. — «Zanzibar: Google’s Consistent, Global Authorization System» (USENIX ATC 2019)</strong> — первоисточник архитектуры ReBAC, показывающий, как проверять миллионы графовых прав в секунду без классической графовой БД.</li>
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

    /* 1. SQL Tree Patterns Tabs */
    const treeBtns = rootEl.querySelectorAll('#sqlTreeTabs .tab-btn');
    const treePanels = rootEl.querySelectorAll('#sqlTreeTabs .tab-panel');
    treeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        treeBtns.forEach((b) => b.classList.toggle('active', b === btn));
        treePanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 2. Interactive WITH RECURSIVE Diagram */
    const cteDetails = {
      base: {
        title: 'Non-Recursive Term (Стартовый запрос)',
        badge: 'Итерация 0',
        desc: 'Выполняется ровно один раз. Находит исходные вершины (например, один счёт или корень категории) и кладёт их одновременно в итоговый буфер и в Working Table.',
        leftLabel: 'Что важно проверить',
        leftVal: 'Стартовый запрос должен быть селективным (индекс по src_id), иначе на шаге 1 в Working Table попадёт половина таблицы.',
        rightLabel: 'Разница с деревом',
        rightVal: 'Для одного корня на шаге 0 в буфере 1 строка; для батчевой проверки — сотни.'
      },
      worktable: {
        title: 'Working Table (Текущий фронт обхода)',
        badge: 'Заменяется на каждом шаге',
        desc: 'Содержит только строки, найденные на предыдущей итерации (аналог очереди в BFS). После выполнения рекурсивного шага старая Working Table очищается и заменяется новой порцией вершин.',
        leftLabel: 'Ограничение планировщика',
        leftVal: 'На Working Table нельзя повесить индекс — планировщик почти всегда использует её как внешнюю сторону Nested Loop.',
        rightLabel: 'Сигнал тревоги',
        rightVal: 'Когда Working Table разрастается до сотен тысяч строк на 4-м шаге, Nested Loop превращается в миллионы обращений к B-Tree.'
      },
      join: {
        title: 'Index-Only Join по таблице рёбер',
        badge: 'Индекс (src_id, dst_id)',
        desc: 'Для каждой строки из Working Table Postgres ищет исходящие рёбра в таблице edges. Если создан составной индекс (src_id, dst_id) и обновлена Visibility Map, чтения идут только по индексу без захода в кучу.',
        leftLabel: 'Если нужен обратный обход',
        leftVal: 'Заведите второй индекс (dst_id, src_id) — без него обход «вверх по графу» свалится в Seq Scan.',
        rightLabel: 'Где предел SQL',
        rightVal: 'Каждый поиск всё равно спускается по B-Tree за O(log E), тогда как графовая БД идёт по прямому указателю за O(1).'
      },
      cycle: {
        title: 'Защита от циклов (CYCLE и depth < K)',
        badge: 'PostgreSQL 14+',
        desc: 'Директива CYCLE node_id SET is_cycle USING path автоматически накапливает массив пройденных вершин текущего пути и помечает повторный заход флагом is_cycle = true.',
        leftLabel: 'Скрытая цена path',
        leftVal: 'Хранение массива пути в каждой строке увеличивает потребление RAM и не мешает прийти в одну вершину десятком разных путей без цикла (ромбовидный граф).',
        rightLabel: 'Обязательная страховка',
        rightVal: 'Всегда ограничивайте глубину WHERE r.depth < K и ставьте statement_timeout на сервисного пользователя.'
      },
      dedup: {
        title: 'UNION против UNION ALL',
        badge: 'Глобальная дедупликация',
        desc: 'UNION (без ALL) хранит хэш-таблицу всех уже посещённых строк и отбрасывает дубликаты ещё до попадания в следующую Working Table. Это спасает от экспоненциального взрыва в ромбовидных графах.',
        leftLabel: 'Когда брать UNION',
        leftVal: 'Когда нужна просто достижимость вершин (reachability) без подсчёта всех возможных маршрутов.',
        rightLabel: 'Когда брать UNION ALL',
        rightVal: 'На строгих деревьях (где повторных путей нет) или когда нужно собрать все пути с их весами и стоимостью.'
      },
      spill: {
        title: 'work_mem и сброс на диск (Temp Spill)',
        badge: 'Деградация в 10–50×',
        desc: 'Как только промежуточный буфер CTE или хэш-таблица UNION перестаёт помещаться в work_mem, PostgreSQL сбрасывает временные файлы на диск (pg_pgsql_tmp).',
        leftLabel: 'Как увидеть в EXPLAIN',
        leftVal: 'Запустите EXPLAIN (ANALYZE, BUFFERS): появление строк temp read / temp written означает, что запрос вывалился на диск.',
        rightLabel: 'Вывод для архитектуры',
        rightVal: 'Регулярный temp spill на графовых запросах под нагрузкой — прямой сигнал пересмотреть модель или вынести граф в отдельный движок.'
      }
    };

    const cteInspector = rootEl.querySelector('#cteFlowInspector');
    const cteNodes = rootEl.querySelectorAll('#cteFlowWidget .svg-node');

    function selectCteNode(key) {
      const d = cteDetails[key] || cteDetails.base;
      cteNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === key));
      cteInspector.innerHTML = `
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

    cteNodes.forEach((node) => {
      node.addEventListener('click', () => selectCteNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectCteNode(node.dataset.node);
        }
      });
    });
    selectCteNode('base');

    /* 3. Graph Necessity Simulator */
    const presets = {
      catalog: { depth: 3, topo: 10, rps: 120, edges: 2 },
      rebac: { depth: 4, topo: 40, rps: 1800, edges: 25 },
      fraud: { depth: 5, topo: 95, rps: 600, edges: 220 },
      deps: { depth: 4, topo: 60, rps: 50, edges: 15 }
    };

    const depthInput = rootEl.querySelector('#gnDepthInput');
    const topoInput = rootEl.querySelector('#gnTopoInput');
    const rpsInput = rootEl.querySelector('#gnRpsInput');
    const edgesInput = rootEl.querySelector('#gnEdgesInput');

    const depthVal = rootEl.querySelector('#gnDepthVal');
    const topoVal = rootEl.querySelector('#gnTopoVal');
    const rpsVal = rootEl.querySelector('#gnRpsVal');
    const edgesVal = rootEl.querySelector('#gnEdgesVal');

    const sqlLatEl = rootEl.querySelector('#gnSqlLat');
    const sqlHintEl = rootEl.querySelector('#gnSqlHint');
    const syncCostEl = rootEl.querySelector('#gnSyncCost');
    const syncHintEl = rootEl.querySelector('#gnSyncHint');
    const recEl = rootEl.querySelector('#gnRec');
    const recHintEl = rootEl.querySelector('#gnRecHint');
    const barsEl = rootEl.querySelector('#gnBars');
    const verdictEl = rootEl.querySelector('#gnVerdict');
    const presetBtns = rootEl.querySelectorAll('#gnPresets .preset-btn');

    function clamp(v, lo, hi) {
      return Math.max(lo, Math.min(hi, v));
    }

    function updateNeedSim() {
      const depth = Number(depthInput.value);
      const topo = Number(topoInput.value);
      const rps = Number(rpsInput.value);
      const edgesM = Number(edgesInput.value);

      depthVal.textContent = `${depth} ${pluralRu(depth, ['шаг', 'шага', 'шагов'])}`;
      topoVal.textContent = topo <= 20 ? `${topo}% (дерево)` : topo <= 60 ? `${topo}% (DAG / связи)` : `${topo}% (плотный граф)`;
      rpsVal.textContent = `${rps.toLocaleString('ru-RU')} RPS`;
      edgesVal.textContent = `${edgesM} млн`;

      // Estimated SQL latency depending on whether tree pattern applies or dense recursive traversal
      const isTree = topo <= 25;
      const sqlMs = isTree
        ? 0.9 + depth * 0.45 + Math.log10(edgesM + 1) * 1.1
        : 1.5 + Math.pow(depth, 2.4) * (0.4 + topo / 45) * (0.7 + Math.log10(edgesM + 1) * 0.65);

      sqlLatEl.textContent = sqlMs >= 1000 ? `${(sqlMs / 1000).toFixed(2)} с` : `${sqlMs.toFixed(1)} мс`;
      sqlHintEl.textContent = isTree ? 'ltree / Closure Table без рекурсии' : 'WITH RECURSIVE + Index-Only Scan';

      const treeScore = clamp(Math.round(96 - topo * 0.82 - Math.max(0, depth - 5) * 4), 10, 96);
      const cteScore = clamp(
        Math.round(88 - Math.max(0, depth - 3) * 16 - (topo * 0.28) - Math.max(0, edgesM - 40) * 0.08 - (rps > 1000 && depth >= 4 ? 18 : 0)),
        12,
        92
      );
      const graphScore = clamp(
        Math.round(28 + Math.max(0, depth - 2) * 14 + topo * 0.36 + Math.min(18, edgesM * 0.08) + (rps >= 300 ? 10 : 0)),
        22,
        97
      );

      let winnerName = 'PostgreSQL (ltree / Closure)';
      let recShort = 'PostgreSQL Trees';
      let recHint = 'Без отдельной графовой БД';
      let syncText = 'Не окупается';

      if (graphScore >= Math.max(treeScore, cteScore) + 6) {
        winnerName = 'Графовая БД (Neo4j / Memgraph)';
        recShort = rps >= 400 ? 'Memgraph / Neo4j' : 'Neo4j / Memgraph';
        recHint = 'Глубокий онлайн-обход окупает 2-ю БД';
        syncText = 'Окупается';
      } else if (cteScore >= treeScore) {
        winnerName = 'PostgreSQL (WITH RECURSIVE / AGE)';
        recShort = 'PostgreSQL CTE';
        recHint = 'Индекс (src_id, dst_id) + CYCLE';
        syncText = 'Лишняя сложность';
      }

      syncCostEl.textContent = syncText;
      syncHintEl.textContent = syncText === 'Окупается' ? 'Выигрыш по p99 в 10–100×' : 'CDC и второй кластер не нужны';
      recEl.textContent = recShort;
      recHintEl.textContent = recHint;

      const options = [
        { name: 'SQL Trees (ltree / Closure)', score: treeScore },
        { name: 'PostgreSQL CTE / AGE', score: cteScore },
        { name: 'Graph DB (Neo4j / Memgraph)', score: graphScore }
      ];

      barsEl.innerHTML = options
        .map((o) => {
          const cls = o.score >= 72 ? 'bar-fill-ok' : o.score >= 48 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${o.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${o.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${o.score}/100</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (winnerName.startsWith('Графовая')) {
        verdict = `<strong>Графовая БД оправдана (${graphScore}/100):</strong> на глубине ${depth} ${pluralRu(depth, ['шаг', 'шага', 'шагов'])} по плотному графу (${edgesM} млн рёбер, ${rps} RPS) рекурсивный SQL упирается в ~${sqlMs >= 1000 ? (sqlMs / 1000).toFixed(1) + ' с' : sqlMs.toFixed(0) + ' мс'} и риск temp spill. Выносите проекцию связей через Outbox/CDC в ${rps >= 400 ? 'Memgraph (in-memory C++)' : 'Neo4j или Memgraph'}.`;
      } else if (isTree) {
        verdict = `<strong>Оставайтесь на PostgreSQL (${treeScore}/100):</strong> при древовидной структуре (топология ${topo}%) <code>ltree</code> или Closure Table выполняют запрос за ~${sqlMs.toFixed(1)} мс внутри основной БД с полным ACID и без CDC.`;
      } else {
        verdict = `<strong>PostgreSQL WITH RECURSIVE справляется (${cteScore}/100):</strong> при глубине ${depth} ${pluralRu(depth, ['шаг', 'шага', 'шагов'])} и ${edgesM} млн рёбер покрывающий индекс <code>(src_id, dst_id)</code> + <code>CYCLE</code> дают ~${sqlMs.toFixed(1)} мс. Если нужен синтаксис Cypher без второго кластера — рассмотрите Apache AGE, а для ReBAC-прав — SpiceDB/OpenFGA поверх Postgres.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [depthInput, topoInput, rpsInput, edgesInput].forEach((el) => {
      el.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateNeedSim();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        depthInput.value = p.depth;
        topoInput.value = p.topo;
        rpsInput.value = p.rps;
        edgesInput.value = p.edges;
        updateNeedSim();
      });
    });
    updateNeedSim();

    /* 4. Accordion */
    rootEl.querySelectorAll('#graphSignsAccordion .accordion-item').forEach((item) => {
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
        q: '1. У интернет-магазина дерево категорий на 8 000 узлов глубиной до 6 уровней. Категории читаются 20 000 раз в минуту и меняются пару раз в неделю. Какое решение в PostgreSQL самое чистое и быстрое?',
        options: [
          'Поднять кластер Neo4j из 3 узлов и синхронизировать категории через Debezium.',
          'Расширение ltree (Materialized Path) с GiST-индексом в существующем PostgreSQL.',
          'Хранить всё дерево в одной текстовой колонке CSV и парсить на клиенте.',
          'Отключить внешние ключи и запускать WITH RECURSIVE без индексов.'
        ],
        answer: 1,
        explanation: 'Для стабильного дерева категорий ltree + GiST выбирает любое поддерево за доли миллисекунды без рекурсии и без отдельной БД.'
      },
      {
        q: '2. Запрос WITH RECURSIVE по таблице подписок пользователей внезапно зависает и забивает диск временными файлами. В чём главная причина?',
        options: [
          'В графе подписок есть циклы (A → B → A), а запрос использует UNION ALL без ограничения глубины и без директивы CYCLE.',
          'PostgreSQL не поддерживает рекурсию глубже двух шагов.',
          'Таблица подписок использует тип bigint вместо uuid.',
          'Autovacuum заблокировал выполнение SELECT.'
        ],
        answer: 0,
        explanation: 'При UNION ALL в графе с циклами рекурсивный CTE бесконечно генерирует новые строки. Спасают UNION (глобальная дедупликация), CYCLE ... SET is_cycle и лимит глубины depth < K.'
      },
      {
        q: '3. Команда хочет подключить расширение Apache AGE в PostgreSQL, ожидая получить такое же ускорение в 50× на 6-шаговом антифроде, как у Memgraph. Сбудется ли это ожидание?',
        options: [
          'Да, потому что Apache AGE переписывает планировщик PostgreSQL на C++ in-memory указатели.',
          'Да, если увеличить shared_buffers до 4 ГБ.',
          'Нет: Apache AGE даёт удобный синтаксис Cypher внутри PostgreSQL, но под капотом по-прежнему использует реляционные таблицы и B-Tree индексы без Index-Free Adjacency.',
          'Нет, потому что Apache AGE работает только с деревьями без циклов.'
        ],
        answer: 2,
        explanation: 'Apache AGE снимает боль синтаксиса SQL для графов и оставляет данные в одной транзакции Postgres, но физически не заменяет нативный графовый движок на глубоких обходах.'
      },
      {
        q: '4. Какой главный недостаток паттерна Nested Sets (lft/rgt) при использовании в живом продукте с частыми добавлениями узлов?',
        options: [
          'Чтение поддерева требует рекурсивного CTE.',
          'Его невозможно использовать в PostgreSQL старше версии 12.',
          'Он занимает в 20 раз больше места на диске, чем Closure Table.',
          'Вставка или перенос одного узла вынуждает пересчитывать границы lft/rgt у значительной части таблицы, создавая массовые блокировки и bloat.'
        ],
        answer: 3,
        explanation: 'Nested Sets даёт быстрое чтение через BETWEEN, но крайне дорог на запись. Для изменяемых деревьев лучше подходят Adjacency List, ltree или Closure Table.'
      },
      {
        q: '5. Какой индекс в PostgreSQL сильнее всего ускорит обход исходящих рёбер в таблице edges(src_id, dst_id, weight) внутри WITH RECURSIVE, если запрос проверяет только достижимость без чтения weight?',
        options: [
          'Составной B-Tree индекс (src_id, dst_id), позволяющий движку выполнять Index-Only Scan без обращений к куче таблицы.',
          'BRIN-индекс по колонке weight.',
          'Отдельный хэш-индекс только на колонку dst_id.',
          'GIN-индекс по колонке src_id.'
        ],
        answer: 0,
        explanation: 'Составной B-Tree (src_id, dst_id) покрывает и условие поиска, и возвращаемое значение dst_id, превращая каждый шаг обхода в быстрый Index-Only Scan.'
      },
      {
        q: '6. В чём ключевой архитектурный урок системы Google Zanzibar (и её открытых аналогов SpiceDB / OpenFGA) для задач ReBAC-прав доступа?',
        options: [
          'Права доступа можно хранить только в RDF Triple Store на языке SPARQL.',
          'Массовые проверки графовых прав на миллионах RPS решаются не обязательным переездом на Neo4j, а строгой схемой кортежей отношений поверх SQL/Spanner в паре со специализированным кэшем подграфов.',
          'Нельзя проверять права глубже одного уровня вложенности папок.',
          'Каждую проверку доступа нужно отправлять напрямую в ClickHouse.'
        ],
        answer: 1,
        explanation: 'Zanzibar показал, что для ReBAC поверх транзакционного хранилища (Spanner/Postgres) решающую роль играют кэширование разрешений, zookie-токены консистентности и специализированный движок оценки графа прав.'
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
