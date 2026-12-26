window.DB_LESSONS['26-graph-databases-neo4j-memgraph'] = {
  lead: 'Когда запрос ищет цепочку переводов через 5 подставных счетов или кратчайший маршрут по графу зависимостей, реляционная база начинает на каждом шаге заново лезть в глобальный B-Tree индекс. Графовые базы решают эту задачу через Index-Free Adjacency, но платят за неё проблемой супер-узлов и сложностью шардинга. Сравниваем Neo4j, Memgraph и Amazon Neptune.',
  html: `
    <section class="lesson-section">
      <h2 id="property-graph-vs-rdf">Property Graph против RDF и стандарт ISO GQL</h2>
      <p>Индустрия графовых баз разделилась на две модели данных. Первая — <strong>RDF Triple Store</strong> (субъект–предикат–объект, язык SPARQL): хороша для онтологий, семантических графов знаний и открытых справочников вроде Wikidata, но громоздка, когда нужно повесить свойства на само ребро (например, сумму и дату перевода).</p>
      <p>Вторая модель — <strong>Labeled Property Graph (LPG)</strong> — доминирует в прикладной разработке (Neo4j, Memgraph, Amazon Neptune, TigerGraph). Здесь и узлы, и направленные рёбра имеют метки (labels/types) и произвольные пары ключ–значение. В 2024 году вышел первый международный стандарт языка графовых запросов <strong>ISO/IEC 39075 (GQL)</strong>, выросший напрямую из синтаксиса Cypher:</p>

<pre><code>-- Поиск кольца отмывания денег глубиной 3–5 переводов (Cypher / GQL)
MATCH p = (a:Account {id: $accId})-[t:TRANSFERRED*3..5]-&gt;(a)
WHERE all(r IN relationships(p) WHERE r.amount &gt; 50000 AND r.ts &gt;= $since)
RETURN [n IN nodes(p) | n.id] AS ring, reduce(s = 0, r IN relationships(p) | s + r.amount) AS total
LIMIT 20;</code></pre>

      <p>На бумаге этот запрос выглядит лаконичнее рекурсивного SQL, но главная причина существования графовых баз — не синтаксис, а физическая раскладка указателей на диске и в памяти. В стандарте ISO GQL 2024 года дополнительно закрепили типобезопасные схемы графов (Graph Types), сопоставление путей разной семантики (<code>WALK</code>, <code>TRAIL</code>, <code>ACYCLIC</code>, <code>SIMPLE</code>) и единую модель работы с рёбрами, что постепенно убирает зависимость от диалекта одного вендора.</p>
      <p>Разница между RDF и Property Graph хорошо видна на финансовом примере. В Property Graph перевод описывается одним ребром <code>(:Account)-[:TRANSFERRED {amount: 75000, currency: 'RUB', ts: 1744400000}]-&gt;(:Account)</code>. В классическом RDF у ребра нет атрибутов, поэтому для каждого перевода приходится создавать искусственную промежуточную вершину (ретификацию) и четыре отдельных триплета, что усложняет обход и раздувает память (хотя расширение RDF-star частично сгладило проблему).</p>
    </section>

    <section class="lesson-section">
      <h2 id="index-free-adjacency">Index-Free Adjacency: почему переход по ребру стоит O(1)</h2>
      <p>В реляционной БД таблицы <code>accounts</code> и <code>transfers</code> не знают физических адресов друг друга. Чтобы найти исходящие переводы от одного счёта, SQL-движок ищет <code>account_id</code> в глобальном B-Tree индексе таблицы <code>transfers</code> — это O(log E) на каждом узле, где E — общее число всех рёбер в базе. На глубине 4–5 шагов, когда фронт обхода разрастается до десятков тысяч вершин, число обращений к индексу взлетает до сотен тысяч.</p>
      <p>Нативный графовый движок использует <strong>Index-Free Adjacency</strong> (смежность без индекса): каждый узел хранит прямой физический указатель (смещение в файле или адрес в RAM) на двусвязный список своих рёбер, а каждое ребро хранит прямые указатели на начальный и конечный узел. Индекс нужен только <em>один раз</em> — чтобы найти стартовую вершину. Каждый следующий переход по ребру занимает O(1) и вообще не зависит от того, миллион в базе вершин или миллиард.</p>
      <p>Кликните по структурам хранения на схеме ниже, чтобы увидеть разницу между дисковыми записями Neo4j и указателями в RAM у Memgraph.</p>

      <div class="widget-card" id="graphStorageWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Физика Index-Free Adjacency: от стартового индекса к указателям рёбер</div>
            <div class="widget-subtitle">Выберите блок схемы, чтобы изучить раскладку байтов и узкие места обхода</div>
          </div>
          <span class="badge badge-cobalt">Graph Storage Map</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 250" role="img" aria-label="Схема Index-Free Adjacency: индекс старта, Node Store, Relationship Store, Property Store, Memgraph RAM и Supernode">
              <defs>
                <marker id="g26Arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="234" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ВХОД И ВЕРШИНЫ</text>

              <rect x="266" y="14" width="246" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="280" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">РЁБРА И СВОЙСТВА</text>

              <rect x="530" y="14" width="236" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="544" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ПАМЯТЬ И РИСКИ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="131" y1="116" x2="131" y2="148" marker-end="url(#g26Arrow)" />
                <line class="svg-arrow" x1="234" y1="180" x2="282" y2="84" marker-end="url(#g26Arrow)" />
                <line class="svg-arrow" x1="389" y1="116" x2="389" y2="148" marker-end="url(#g26Arrow)" />
                <line class="svg-arrow" x1="496" y1="84" x2="544" y2="84" marker-end="url(#g26Arrow)" />
                <line class="svg-arrow" x1="496" y1="180" x2="544" y2="180" marker-end="url(#g26Arrow)" />
              </g>

              <g class="svg-node active" data-node="entry" tabindex="0">
                <rect x="30" y="52" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="79" text-anchor="middle">Стартовый индекс</text>
                <text class="node-sub" x="131" y="98" text-anchor="middle">1 поиск O(log N) по :Account</text>
              </g>

              <g class="svg-node" data-node="nodes" tabindex="0">
                <rect x="30" y="150" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="177" text-anchor="middle">Node Store (фикс. размер)</text>
                <text class="node-sub" x="131" y="196" text-anchor="middle">offset = id × 15 Б · ptr → rel</text>
              </g>

              <g class="svg-node" data-node="rels" tabindex="0">
                <rect x="284" y="52" width="210" height="62" rx="10" />
                <text class="node-label" x="389" y="79" text-anchor="middle">Relationship Store</text>
                <text class="node-sub" x="389" y="98" text-anchor="middle">34 Б · двусвязный список рёбер</text>
              </g>

              <g class="svg-node" data-node="props" tabindex="0">
                <rect x="284" y="150" width="210" height="62" rx="10" />
                <text class="node-label" x="389" y="177" text-anchor="middle">Property Store</text>
                <text class="node-sub" x="389" y="196" text-anchor="middle">отдельно, чтобы не мешать обходу</text>
              </g>

              <g class="svg-node" data-node="memgraph" tabindex="0">
                <rect x="546" y="52" width="204" height="62" rx="10" />
                <text class="node-label" x="648" y="79" text-anchor="middle">Memgraph (C++ RAM)</text>
                <text class="node-sub" x="648" y="98" text-anchor="middle">прямые указатели ~100 нс/hop</text>
              </g>

              <g class="svg-node" data-node="supernode" tabindex="0">
                <rect x="546" y="150" width="204" height="62" rx="10" />
                <text class="node-label" x="648" y="177" text-anchor="middle">Supernode (Dense Node)</text>
                <text class="node-sub" x="648" y="196" text-anchor="middle">100k–10M рёбер на одном узле</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="graphStorageInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="hop-explosion-sim">Лаборатория: взрыв глубины обхода и эффект супер-узла</h2>
      <p>Посмотрите, как число пройденных рёбер и задержка меняются при увеличении глубины обхода от 1 до 5 шагов и при встрече с супер-узлом (например, аккаунт маркетплейса или банка, у которого сотни тысяч связей). Сравниваются три движка: in-memory Memgraph (C++), дисковый Neo4j (JVM + Page Cache) и реляционный B-Tree (PostgreSQL с индексными <code>JOIN</code>).</p>

      <div class="widget-card" id="graphHopSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор обхода графа: Hops × Ветвление × Супер-узел</div>
            <div class="widget-subtitle">Оценка числа переходов и задержки в Memgraph, Neo4j и SQL B-Tree</div>
          </div>
          <span class="badge badge-accent">Traversal Cost Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="ghPresets">
            <button type="button" class="preset-btn active" data-preset="fraud">Антифрод (4 шага)</button>
            <button type="button" class="preset-btn" data-preset="org">Оргструктура (2 шага)</button>
            <button type="button" class="preset-btn" data-preset="celeb">Соцсеть с супер-узлом</button>
            <button type="button" class="preset-btn" data-preset="deep">Граф зависимостей (5 шагов)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Глубина обхода (количество шагов / hops)</span>
                <span class="calc-field-val" id="ghHopsVal">4 шага</span>
              </span>
              <input type="range" id="ghHopsInput" min="1" max="5" step="1" value="4" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Среднее число связей у вершины (degree)</span>
                <span class="calc-field-val" id="ghDegVal">12</span>
              </span>
              <input type="range" id="ghDegInput" min="3" max="40" step="1" value="12" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Размер графа (млн вершин)</span>
                <span class="calc-field-val" id="ghSizeVal">50 млн</span>
              </span>
              <input type="range" id="ghSizeInput" min="1" max="200" step="1" value="50" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Встреча с супер-узлом (тыс. рёбер)</span>
                <span class="calc-field-val" id="ghSuperVal">0</span>
              </span>
              <input type="range" id="ghSuperInput" min="0" max="200" step="10" value="0" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Пройдено рёбер (оценка)</div>
              <div class="metric-value" id="ghEdgesVal">22 620</div>
              <div class="metric-hint" id="ghEdgesHint">С учётом фильтрации и циклов</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Спусков по B-Tree в SQL</div>
              <div class="metric-value" id="ghBtreeVal">~45 000</div>
              <div class="metric-hint" id="ghBtreeHint">Глубина индекса зависит от N</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Ускорение графовой БД</div>
              <div class="metric-value" id="ghSpeedupVal">14×</div>
              <div class="metric-hint" id="ghSpeedupHint">Против B-Tree JOIN на этом шаге</div>
            </div>
          </div>

          <div class="bar-rows" id="ghBars"></div>
          <div class="calc-verdict" id="ghVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="neo4j-memgraph-neptune">Дуэль движков: Neo4j против Memgraph против Amazon Neptune</h2>
      <p>Когда решение в пользу графовой БД принято, на столе обычно оказываются три главных игрока. У каждого свой компромисс по памяти, экосистеме и цене владения. Переключите вкладки и сверьте итоговую таблицу.</p>

      <div class="widget-card" id="graphEnginesTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Сравнение лидеров: Neo4j vs Memgraph vs Amazon Neptune</div>
            <div class="widget-subtitle">Диск + JVM против in-memory C++ против облачного managed-графа</div>
          </div>
          <span class="badge badge-violet">Graph Duel</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="neo4j">Neo4j</button>
            <button type="button" class="tab-btn" data-tab="memgraph">Memgraph</button>
            <button type="button" class="tab-btn" data-tab="neptune">Amazon Neptune</button>
          </div>

          <div class="tab-panel active" data-panel="neo4j">
            <p><strong>Архитектура:</strong> нативное дисковое хранилище (Node/Relationship/Property stores) + Page Cache, написано на Java/JVM, ACID, Cypher и GQL, библиотека алгоритмов GDS (PageRank, Louvain, Shortest Path).</p>
            <p><strong>Плюсы:</strong> самая зрелая экосистема, визуализатор, огромный набор готовых графовых алгоритмов, база может превышать объём RAM (хотя горячий граф всё равно держат в Page Cache).</p>
            <p><strong>Минусы:</strong> паузы JVM GC под большой кучей, высокая стоимость Enterprise-лицензии (кластеризация и Fabric — платные), узкое горло на одном писателе в базе.</p>
          </div>

          <div class="tab-panel" data-panel="memgraph">
            <p><strong>Архитектура:</strong> C++ in-memory движок с прямыми указателями в RAM, без JVM и сборщика мусора; персистентность через WAL и снапшоты на диск; полная совместимость с протоколом Bolt и Cypher.</p>
            <p><strong>Плюсы:</strong> предсказуемый субмиллисекундный и низкомиллисекундный p99, в 5–20× выше скорость потоковых обновлений (Kafka/Redpanda прямо в граф) для real-time антифрода.</p>
            <p><strong>Минусы:</strong> жёсткий потолок по объёму RAM сервера (1 ТБ графа в RAM стоит дорого); экосистема моложе, чем у Neo4j.</p>
          </div>

          <div class="tab-panel" data-panel="neptune">
            <p><strong>Архитектура:</strong> облачный сервис AWS с разделением Compute и распределённого storage (как в Aurora), поддержка сразу двух моделей (Property Graph через openCypher/Gremlin и RDF через SPARQL). Есть Neptune Analytics для in-memory алгоритмов.</p>
            <p><strong>Плюсы:</strong> нулевое администрирование серверов, реплики чтения, авто-бэкапы и интеграция с IAM/KMS.</p>
            <p><strong>Минусы:</strong> внутри не классический Index-Free Adjacency, а квад-индексы поверх storage-движка (проще масштабировать хранение, но переходы дороже, чем в C++ RAM), плюс сильный AWS lock-in.</p>
          </div>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Параметр</th>
              <th>Neo4j</th>
              <th>Memgraph</th>
              <th>Amazon Neptune</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Язык и рантайм</strong></td>
              <td>Java (JVM)</td>
              <td>C++ (без GC)</td>
              <td>Managed AWS (раздельный storage)</td>
            </tr>
            <tr>
              <td><strong>Где живёт граф</strong></td>
              <td>Диск + Page Cache</td>
              <td>RAM (+ WAL/снапшоты)</td>
              <td>Облачный распределённый storage</td>
            </tr>
            <tr>
              <td><strong>Языки запросов</strong></td>
              <td>Cypher / ISO GQL</td>
              <td>Cypher (протокол Bolt)</td>
              <td>openCypher, Gremlin, SPARQL</td>
            </tr>
            <tr>
              <td><strong>Лучший сценарий</strong></td>
              <td>Графы знаний, аналитика GDS, корпоративный стандарт</td>
              <td>Real-time антифрод, потоки из Kafka, жёсткий SLA p99</td>
              <td>AWS-инфраструктура без своей команды DBA</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="supernodes-and-sharding">Две главные боли графовых БД: супер-узлы и шардинг</h2>
      <p>Вендоры графовых баз любят показывать ускорение в 1 000× на 5-шаговом обходе, но реже рассказывают о двух фундаментальных барьерах, в которые упирается почти каждый крупный граф.</p>

      <div class="accordion-list" id="graphTrapsAccordion">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Боль 1. Супер-узлы (Supernodes / Dense Nodes)</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>В реальных графах степень вершин распределена по степенному закону. У обычного пользователя 10 транзакций, а у счёта крупного маркетплейса, государства или популярной звезды — 5 миллионов входящих рёбер. Один обход, зацепивший такой супер-узел, вынужден перебирать миллионы указателей и умирает по таймауту. Лечат это разбиением по типам и направлениям рёбер, искусственным расщеплением супер-узла по временным бакетам (например, <code>Merchant_2026_04</code>) или явной остановкой обхода на вершинах со степенью выше порога.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Боль 2. Невозможность дешёвого горизонтального шардинга</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Задача разбиения произвольного графа на N серверов с минимальным числом рёбер между ними (minimum-cut graph partitioning) относится к NP-трудным. Как только ребро ведёт на другой физический сервер, преимущество Index-Free Adjacency исчезает: вместо 100 нс по указателю в памяти вы получаете 0.5 мс по сети на каждый шаг. Поэтому на практике большинство графовых кластеров масштабируют <strong>вертикально</strong> (серверы на 512 ГБ–2 ТБ RAM) плюс реплики чтения, а шардируют только графы с естественной изоляцией (например, отдельный граф на каждого тенанта).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Боль 3. Двойная жизнь рядом с основной OLTP-БД</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Графовые БД редко держат как единственный источник правды для биллинга и транзакций. Чаще это вторичная проекция, куда события льются из PostgreSQL через Outbox/Debezium и Kafka. Заложите в оценку время на конвейер синхронизации, дедупликацию и сверку расхождений.</p>
          </div>
        </div>
      </div>

      <div class="callout callout-trap">
        <div class="callout-title">Типовой инцидент: «забыли ограничить степень вершины»</div>
        <p>В платёжном антифроде связывают пользователей через общий <code>IP</code> и <code>Device</code>, чтобы находить фермы ботов. Пока в базе тестовые аккаунты, запрос «найди всех клиентов в 3 шагах от этого платежа» летит за 4 мс. В продакшене клиент заходит через мобильный CGNAT-шлюз сотового оператора, где за одним IP сидят 180 000 реальных людей: на втором шаге обход взрывается до миллионов вершин, исчерпывает кучу памяти и роняет узел. Защита проста — на уровне инжеста не связывать публичные NAT/VPN-адреса или ограничивать обход условием по степени вершины (<code>COUNT { (n)--() } &lt; 500</code>).</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев по графовым БД</h2>
      <p>Проверьте, как устроены указатели смежности, чем отличаются Neo4j и Memgraph и как обходить супер-узлы.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: найдите супер-узел в своей предметной области</div>
        <p>Представьте антифрод-граф платёжного сервиса: вершины — <code>User</code>, <code>Card</code>, <code>Device</code>, <code>IP</code>, <code>Merchant</code>. Какие из этих вершин почти гарантированно станут супер-узлами (подсказка: корпоративный NAT/VPN-IP или крупный маркетплейс)? Запишите в заметки схему графа и правило обхода, которое не позволит запросу антифрода зависнуть на таких вершинах.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Ian Robinson, Jim Webber, Emil Eifrem — «Graph Databases» (O’Reilly)</strong> — классическое описание Property Graph, Index-Free Adjacency и фиксированных файловых структур хранения.</li>
        <li><strong>ISO/IEC 39075 — Graph Query Language (GQL) Standard (2024)</strong> — официальный международный стандарт языка графовых запросов.</li>
        <li><strong>Memgraph &amp; Neo4j Architecture Docs</strong> — разбор модели памяти C++ in-memory против дискового Page Cache JVM и работы с плотными вершинами (dense nodes).</li>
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

    /* 1. Interactive Graph Storage SVG */
    const storageInfo = {
      entry: {
        title: 'Стартовый индекс (Entry Point Lookup)',
        badge: 'O(log N) один раз',
        desc: 'Чтобы начать обход (например, от конкретного аккаунта), графовая БД всё-таки делает один поиск по B-Tree индексу метки :Account(id). После того как стартовый узел найден, глобальные индексы больше не нужны.',
        leftLabel: 'Если забыть индекс',
        leftVal: 'Движок сделает NodeByLabelScan по всем миллионам вершин ещё до начала обхода рёбер.',
        rightLabel: 'Дальнейший путь',
        rightVal: 'От найденного ID сразу вычисляется прямое смещение в Node Store без обращений к деревьям.'
      },
      nodes: {
        title: 'Node Store (записи фиксированной длины)',
        badge: 'offset = nodeId × 15 Б',
        desc: 'В классической схеме Neo4j каждая запись вершины имеет фиксированный размер (15 байт): флаг использования, ID первого ребра, ID первого свойства и метки. Это позволяет прыгнуть к любой вершине по формуле без индекса.',
        leftLabel: 'Почему свойства вынесены',
        leftVal: 'Пока запрос просто проверяет наличие пути (топологию), движку не нужно подгружать тяжёлые текстовые свойства вершин.',
        rightLabel: 'Кэш-локальность',
        rightVal: 'Компактные записи по 15 байт сотнями помещаются в одну страницу кэша процессора и ОС.'
      },
      rels: {
        title: 'Relationship Store (двусвязные списки рёбер)',
        badge: 'O(1) на каждый переход',
        desc: 'Каждая запись ребра (~34 байта) хранит startNode, endNode, тип ребра и указатели prev/next для обоих концов. Переход к соседу — это прямое разыменование указателя, независящее от общего числа строк в базе.',
        leftLabel: 'Главное отличие от SQL',
        leftVal: 'В реляционной БД таблица связей индексируется глобально: с ростом таблицы в 100× растёт высота B-Tree и число промахов кэша.',
        rightLabel: 'Оптимизация плотных узлов',
        rightVal: 'Для вершин с большим числом связей рёбра дополнительно группируются по типу и направлению (Relationship Group Store).'
      },
      props: {
        title: 'Property Store (хранилище атрибутов)',
        badge: 'Ленивое чтение',
        desc: 'Числа и короткие строки укладываются прямо в цепочку блоков свойств, а длинные строки и массивы уходят в динамические хранилища. Читаются только для тех вершин и рёбер, которые прошли фильтр.',
        leftLabel: 'Совет по моделированию',
        leftVal: 'Выносите ключевые категории в типы рёбер (например, :PAID_2026 вместо свойства type="paid"), чтобы отсекать лишние ветки без чтения Property Store.',
        rightLabel: 'Сходство с колонками',
        rightVal: 'Разделение топологии и свойств даёт эффект, похожий на позднюю материализацию в колоночных БД.'
      },
      memgraph: {
        title: 'Memgraph (In-Memory C++ Engine)',
        badge: '~100 нс на указатель',
        desc: 'Хранит вершины и рёбра целиком в оперативной памяти как нативные C++ структуры с прямыми указателями (skip-lists / adjacency lists) и MVCC. Нет пауз JVM GC и промахов на дисковый I/O при обходе.',
        leftLabel: 'Выигрыш',
        leftVal: 'Стабильный p99 в единицы миллисекунд даже при параллельной потоковой загрузке событий из Kafka.',
        rightLabel: 'Ограничение',
        rightVal: 'Весь граф обязан помещаться в RAM: при росте за 1–2 ТБ стоимость памяти быстро обгоняет дисковые решения.'
      },
      supernode: {
        title: 'Supernode (эффект знаменитости)',
        badge: 'Главный враг графа',
        desc: 'Вершина, к которой привязаны сотни тысяч или миллионы рёбер (популярный аккаунт, крупный продавец, общий VPN IP). Проход через неё превращает O(1) переход в линейное сканирование миллионов записей.',
        leftLabel: 'Симптом в проде',
        leftVal: '99% запросов антифрода идут за 4 мс, а 1% запросов, зацепивших корпоративный счёт, умирает по таймауту 30 секунд.',
        rightLabel: 'Защита',
        rightVal: 'Разделение по временным бакетам, фильтрация по типу ребра или отсечение вершин со степенью > N в коде обхода.'
      }
    };

    const gInspector = rootEl.querySelector('#graphStorageInspector');
    const gNodes = rootEl.querySelectorAll('#graphStorageWidget .svg-node');

    function selectGNode(key) {
      const d = storageInfo[key] || storageInfo.entry;
      gNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === key));
      gInspector.innerHTML = `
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

    gNodes.forEach((node) => {
      node.addEventListener('click', () => selectGNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectGNode(node.dataset.node);
        }
      });
    });
    selectGNode('entry');

    /* 2. Graph Traversal & Supernode Simulator */
    const presets = {
      fraud: { hops: 4, deg: 12, size: 50, sup: 0 },
      org: { hops: 2, deg: 6, size: 5, sup: 0 },
      celeb: { hops: 3, deg: 10, size: 80, sup: 120 },
      deep: { hops: 5, deg: 8, size: 100, sup: 10 }
    };

    const hopsInput = rootEl.querySelector('#ghHopsInput');
    const degInput = rootEl.querySelector('#ghDegInput');
    const sizeInput = rootEl.querySelector('#ghSizeInput');
    const supInput = rootEl.querySelector('#ghSuperInput');

    const hopsVal = rootEl.querySelector('#ghHopsVal');
    const degVal = rootEl.querySelector('#ghDegVal');
    const sizeVal = rootEl.querySelector('#ghSizeVal');
    const supVal = rootEl.querySelector('#ghSuperVal');

    const edgesEl = rootEl.querySelector('#ghEdgesVal');
    const edgesHintEl = rootEl.querySelector('#ghEdgesHint');
    const btreeEl = rootEl.querySelector('#ghBtreeVal');
    const btreeHintEl = rootEl.querySelector('#ghBtreeHint');
    const speedupEl = rootEl.querySelector('#ghSpeedupVal');
    const speedupHintEl = rootEl.querySelector('#ghSpeedupHint');
    const barsEl = rootEl.querySelector('#ghBars');
    const verdictEl = rootEl.querySelector('#ghVerdict');
    const presetBtns = rootEl.querySelectorAll('#ghPresets .preset-btn');

    function clamp(v, lo, hi) {
      return Math.max(lo, Math.min(hi, v));
    }

    function updateGraphSim() {
      const hops = Number(hopsInput.value);
      const deg = Number(degInput.value);
      const sizeM = Number(sizeInput.value);
      const superK = Number(supInput.value);

      hopsVal.textContent = `${hops} ${pluralRu(hops, ['шаг', 'шага', 'шагов'])}`;
      degVal.textContent = String(deg);
      sizeVal.textContent = `${sizeM} млн`;
      supVal.textContent = superK === 0 ? 'нет' : `${superK}k рёбер`;

      // Effective branching factor damped by visited set & selectivity (~0.68)
      let frontier = 1;
      let visitedEdges = 0;
      const effDeg = Math.max(2, deg * 0.65);
      for (let h = 1; h <= hops; h += 1) {
        const stepEdges = Math.round(frontier * effDeg);
        visitedEdges += stepEdges;
        frontier = Math.min(180000, Math.round(frontier * effDeg * 0.55));
      }
      const superEdges = superK * 1000;
      const totalEdges = Math.min(2500000, visitedEdges + superEdges);

      // SQL B-Tree lookups scale with tree depth log2(totalEdgesInDB)
      const treeDepth = Math.max(3, Math.round(Math.log(sizeM * 1e6 * deg) / Math.log(180)) + 1);
      const btreePageHits = Math.round(Math.max(1, totalEdges * 0.35) * treeDepth);

      // Estimated latencies in ms
      const memgraphMs = Math.max(0.4, 0.3 + totalEdges * 0.00028);
      const neo4jMs = Math.max(1.2, 0.9 + totalEdges * 0.00095 + (sizeM > 60 ? totalEdges * 0.00035 : 0));
      const sqlMs = Math.max(0.8, 0.6 + btreePageHits * 0.0026 + (hops >= 4 ? Math.pow(hops - 2, 2.1) * 14 : 0));

      const speedup = Math.max(1, Math.round((sqlMs / neo4jMs) * 10) / 10);

      edgesEl.textContent = totalEdges.toLocaleString('ru-RU');
      edgesHintEl.textContent = superK > 0 ? `Из них ${superEdges.toLocaleString('ru-RU')} на супер-узле` : 'Без захода в плотный узел';

      btreeEl.textContent = btreePageHits.toLocaleString('ru-RU');
      btreeHintEl.textContent = `Высота индекса: ~${treeDepth} уровня`;

      speedupEl.textContent = `${speedup}×`;
      speedupHintEl.textContent = speedup >= 5 ? 'Index-Free Adjacency заметно отрывается' : 'SQL держится близко к графу';

      const maxMs = Math.max(sqlMs, neo4jMs, memgraphMs, 10);
      const rows = [
        { name: 'Memgraph (RAM C++)', ms: memgraphMs },
        { name: 'Neo4j (Page Cache)', ms: neo4jMs },
        { name: 'PostgreSQL (B-Tree JOIN)', ms: sqlMs }
      ];

      barsEl.innerHTML = rows
        .map((r) => {
          const pct = clamp(Math.round((Math.log10(r.ms + 1) / Math.log10(maxMs + 1)) * 100), 6, 100);
          const cls = r.ms <= 15 ? 'bar-fill-ok' : r.ms <= 120 ? 'bar-fill-warn' : 'bar-fill-bad';
          const label = r.ms >= 1000 ? `${(r.ms / 1000).toFixed(2)} с` : `${r.ms.toFixed(1)} мс`;
          return `
            <div class="bar-row">
              <strong>${r.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${pct}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${label}</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (superK >= 80) {
        verdict = `<strong>Ловушка супер-узла (${superK}k рёбер):</strong> даже нативный графовый движок резко теряет скорость (Neo4j ~${neo4jMs.toFixed(0)} мс, Memgraph ~${memgraphMs.toFixed(0)} мс), потому что вынужден перебирать гигантский список смежности. Нужна переработка модели: временные бакеты или обход с отсечением плотных вершин.`;
      } else if (hops <= 2 && totalEdges < 2000) {
        verdict = `<strong>Неглубокий обход (${hops} ${pluralRu(hops, ['шаг', 'шага', 'шагов'])}):</strong> PostgreSQL справляется за ~${sqlMs.toFixed(1)} мс. На такой глубине отдельная графовая БД почти никогда не оправдывает стоимость синхронизации и эксплуатации.`;
      } else if (hops >= 4) {
        verdict = `<strong>Глубокий многошаговый обход (${hops} ${pluralRu(hops, ['шаг', 'шага', 'шагов'])}, ${sizeM} млн вершин):</strong> в SQL число индексных обращений взрывается (~${btreePageHits.toLocaleString('ru-RU')} обращений, ~${sqlMs >= 1000 ? (sqlMs / 1000).toFixed(1) + ' с' : sqlMs.toFixed(0) + ' мс'}). Графовая БД с Index-Free Adjacency укладывается в десятки миллисекунд (Memgraph ~${memgraphMs.toFixed(1)} мс, Neo4j ~${neo4jMs.toFixed(1)} мс).`;
      } else {
        verdict = `<strong>Средняя глубина (3 шага):</strong> графовые движки уже быстрее SQL в ${speedup}×. Если такие запросы составляют горячий путь реального времени (антифрод, рекомендации) — графовая БД окупается; если запускаются редко — проверьте оптимизированный SQL.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [hopsInput, degInput, sizeInput, supInput].forEach((el) => {
      el.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateGraphSim();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        hopsInput.value = p.hops;
        degInput.value = p.deg;
        sizeInput.value = p.size;
        supInput.value = p.sup;
        updateGraphSim();
      });
    });
    updateGraphSim();

    /* 3. Engines Tabs */
    const tabBtns = rootEl.querySelectorAll('#graphEnginesTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#graphEnginesTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#graphTrapsAccordion .accordion-item').forEach((item) => {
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
        q: '1. Почему при глубоком обходе (4–6 шагов) в графе на 100 млн вершин база с Index-Free Adjacency работает на порядки быстрее классических SQL JOIN?',
        options: [
          'Потому что графовые базы автоматически шардируют каждую вершину на отдельный сервер.',
          'Потому что в SQL запрещено объединять одну и ту же таблицу больше трёх раз.',
          'Потому что каждый переход по ребру идёт по прямому указателю за O(1) и не зависит от общего числа рёбер в базе, тогда как SQL делает поиск O(log E) в глобальном индексе на каждом шаге.',
          'Потому что язык Cypher компилируется в GPU-шейдеры.'
        ],
        answer: 2,
        explanation: 'Index-Free Adjacency превращает локальный обход в цепочку прямых переходов по адресам памяти или файла: стоимость зависит только от числа реально посещённых соседей, а не от размера всей таблицы.'
      },
      {
        q: '2. В антифрод-графе 99% запросов укладываются в 6 мс, но при проверке клиентов одного крупного корпоративного провайдера запрос висит 20 секунд. В чём наиболее вероятная причина?',
        options: [
          'Обход попал в супер-узел (например, общий корпоративный IP или крупный мерчант) с сотнями тысяч рёбер, и движок линейно перебирает весь его список смежности.',
          'В Neo4j закончился лимит 16 МБ на размер одной вершины.',
          'Остановился фоновый compaction SSTable.',
          'Стандарт ISO GQL не поддерживает фильтрацию по дате.'
        ],
        answer: 0,
        explanation: 'Супер-узел с огромным числом связей — классическая причина хвостов p99.9 в графах. Его либо дробят по временным бакетам, либо исключают из обхода по порогу степени вершины.'
      },
      {
        q: '3. Команде нужен real-time антифрод на 40 ГБ активного графа, поток обновлений идёт из Kafka со скоростью 25 000 событий/с, а жёсткий SLA ответа — p99 < 10 мс. Какой движок физически ближе к задаче?',
        options: [
          'RDF Triple Store на диске с ночным пересчётом SPARQL.',
          'Memgraph: in-memory C++ движок без пауз JVM GC и с прямым потоковым приёмом из Kafka.',
          'Хранение графа в S3 Parquet с чтением через Trino.',
          'Одиночный инстанс Neo4j с 8 ГБ RAM и холодным диском.'
        ],
        answer: 1,
        explanation: '40 ГБ графа комфортно помещаются в RAM одного современного сервера (128–256 ГБ), а отсутствие сборщика мусора JVM и нативные указатели C++ в Memgraph обеспечивают стабильный низкий p99.'
      },
      {
        q: '4. Почему произвольный граф крайне плохо поддаётся горизонтальному шардингу между 10 серверами?',
        options: [
          'В графовых базах нет первичных ключей, по которым можно посчитать хэш.',
          'Протокол Bolt работает только с одним TCP-соединением.',
          'Графовые базы не поддерживают репликацию WAL.',
          'Разрез графа с минимумом межсерверных рёбер NP-труден, а каждый переход по ребру на другой сервер превращает 100 нс указателя в ~0.5–1 мс сетевого RTT.'
        ],
        answer: 3,
        explanation: 'Сетевой прыжок на каждый шаг обхода уничтожает главный выигрыш Index-Free Adjacency, поэтому графы чаще масштабируют вертикально и репликами чтения, либо шардируют строго по изолированным тенантам.'
      },
      {
        q: '5. Зачем в нативных графовых хранилищах (например, Neo4j) свойства вершин и рёбер хранят в отдельном файле Property Store, а не рядом с указателями топологии?',
        options: [
          'Чтобы при поиске путей и проверке структуры связей не читать с диска и не засорять кэш тяжёлыми строками и атрибутами, которые не нужны для самого обхода.',
          'Потому что Java не умеет сериализовать строки и числа в одном файле.',
          'Чтобы разрешить хранение документов больше 100 МБ.',
          'Из-за требований стандарта RDF Triple Store.'
        ],
        answer: 0,
        explanation: 'Отделение компактных записей узлов и рёбер от свойств позволяет держать всю топологию графа в кэше и проверять пути без лишнего I/O.'
      },
      {
        q: '6. В чём ключевое отличие модели Labeled Property Graph от RDF Triple Store?',
        options: [
          'RDF не поддерживает направленные связи между сущностями.',
          'В Property Graph можно хранить произвольные свойства (сумму, дату, вес) прямо на рёбрах и узлах, что естественно для бизнес-задач; RDF оперирует тройками субъект–предикат–объект и силён в онтологиях.',
          'Property Graph работает только в оперативной памяти, а RDF — только на диске.',
          'Стандарт ISO GQL полностью запрещает использование Property Graph.'
        ],
        answer: 1,
        explanation: 'Свойства прямо на рёбрах делают Property Graph удобным для платежей, логистики, прав доступа и антифрода, тогда как RDF силён в семантических графах знаний.'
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
