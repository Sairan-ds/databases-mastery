window.DB_LESSONS['20-dynamodb-architecture'] = {
  lead: 'Amazon DynamoDB — одна из немногих баз, способных выдавать стабильные 3–8 мс на 100 миллионах запросов в секунду без единого сервера в вашем управлении. Но внутри она давно устроена не так, как в старой статье Dynamo 2007 года. Разбираем современную архитектуру Paxos-партиций, физический потолок 1 000 WCU / 3 000 RCU, коварство GSI и честные плюсы/минусы Single-Table Design.',
  html: `
    <section class="lesson-section">
      <h2 id="modern-dynamodb">От кольца Dynamo 2007 к архитектуре DynamoDB образца 2022–2026</h2>
      <p>На собеседованиях инженеры часто пересказывают знаменитую статью Amazon Dynamo 2007 года: лидерлесс-кольцо, векторные часы, чтение с кворумом и разрешение конфликтов в клиенте. Реальный Amazon DynamoDB, подробно описанный командой AWS на USENIX ATC 2022, устроен принципиально иначе. Отказ от векторных часов и лидерлесс-репликации позволил убрать головную боль конфликтов на стороне приложения и дать строгие чтения (Strongly Consistent Reads) и ACID-транзакции (<code>TransactWriteItems</code>).</p>
      <p>Каждый запрос клиента сначала попадает в слой stateless <strong>Request Routers</strong>. Маршрутизатор проверяет аутентификацию, лимиты таблицы и ищет нужную физическую партицию в распределённом кэше метаданных <strong>MemDS</strong> (попадание в локальный кэш превышает 99.75%). Затем запрос идёт напрямую на <strong>лидера репликационной группы (Paxos)</strong>, состоящей из трёх Storage Nodes в трёх разных зонах доступности (AZ). Каждая Storage Node хранит партицию в локальном B-Tree поверх SSD и пишет изменения в журнал репликации. Коммит подтверждается после записи на лидера и минимум одного фолловера (кворум 2 из 3).</p>
      <p>Кликните по узлам на схеме ниже, чтобы проследить путь записи и чтения через Request Router, MemDS, Paxos-группу и асинхронную репликацию в GSI/Streams.</p>

      <div class="widget-card" id="ddbArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Внутренний путь запроса в Amazon DynamoDB (USENIX ATC 2022)</div>
            <div class="widget-subtitle">Кликните по любому компоненту, чтобы увидеть задержки, кворум и скрытые ограничения</div>
          </div>
          <span class="badge badge-cobalt">Paxos &amp; Partition Map</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Путь запроса в Amazon DynamoDB через Request Router, MemDS, Storage Node Paxos, Log Propagator и GSI">
              <defs>
                <marker id="ddbArrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="234" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">МАРШРУТИЗАЦИЯ И ЛИМИТЫ</text>

              <rect x="264" y="14" width="246" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="278" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">STORAGE GROUP (3 AZ · PAXOS)</text>

              <rect x="526" y="14" width="240" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="540" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">АСИНХРОННЫЕ ПРОЕКЦИИ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="131" y1="118" x2="131" y2="152" marker-end="url(#ddbArrow)" />
                <line class="svg-arrow" x1="232" y1="84" x2="278" y2="84" marker-end="url(#ddbArrow)" />
                <line class="svg-arrow" x1="387" y1="118" x2="387" y2="152" marker-end="url(#ddbArrow)" />
                <line class="svg-arrow" x1="494" y1="84" x2="540" y2="84" marker-end="url(#ddbArrow)" />
                <line class="svg-arrow" x1="494" y1="184" x2="540" y2="184" marker-end="url(#ddbArrow)" />
              </g>

              <g class="svg-node active" data-node="router" tabindex="0">
                <rect x="30" y="54" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="81" text-anchor="middle">Request Router + GAC</text>
                <text class="node-sub" x="131" y="100" text-anchor="middle">auth · token buckets · TLS</text>
              </g>

              <g class="svg-node" data-node="memds" tabindex="0">
                <rect x="30" y="154" width="202" height="64" rx="10" />
                <text class="node-label" x="131" y="182" text-anchor="middle">MemDS (Partition Map)</text>
                <text class="node-sub" x="131" y="201" text-anchor="middle">hash(PK) → partition · 99.75%</text>
              </g>

              <g class="svg-node" data-node="leader" tabindex="0">
                <rect x="280" y="54" width="214" height="62" rx="10" />
                <text class="node-label" x="387" y="81" text-anchor="middle">Paxos Leader (AZ 1)</text>
                <text class="node-sub" x="387" y="100" text-anchor="middle">B-Tree + WAL · 1k WCU / 3k RCU</text>
              </g>

              <g class="svg-node" data-node="followers" tabindex="0">
                <rect x="280" y="154" width="214" height="64" rx="10" />
                <text class="node-label" x="387" y="182" text-anchor="middle">2 Paxos Followers (AZ 2/3)</text>
                <text class="node-sub" x="387" y="201" text-anchor="middle">кворум 2/3 · eventual reads</text>
              </g>

              <g class="svg-node" data-node="gsi" tabindex="0">
                <rect x="542" y="54" width="208" height="62" rx="10" />
                <text class="node-label" x="646" y="81" text-anchor="middle">Global Secondary Index (GSI)</text>
                <text class="node-sub" x="646" y="100" text-anchor="middle">свои партиции · backpressure!</text>
              </g>

              <g class="svg-node" data-node="streams" tabindex="0">
                <rect x="542" y="154" width="208" height="64" rx="10" />
                <text class="node-label" x="646" y="182" text-anchor="middle">Streams &amp; Global Tables</text>
                <text class="node-sub" x="646" y="201" text-anchor="middle">CDC 24ч · multi-region LWW</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="ddbInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="partitions-and-units">Физика партиций: RCU, WCU и потолок 1 000 / 3 000</h2>
      <p>Вся модель производительности и биллинга DynamoDB строится на двух ключах: <strong>Partition Key (PK)</strong> и необязательном <strong>Sort Key (SK)</strong>. Хэш от Partition Key определяет, на какую физическую партицию попадёт запись; внутри партиции элементы с одинаковым PK хранятся отсортированными по Sort Key в B-Tree, что позволяет быстро делать диапазонные выборки (<code>Query</code> с <code>BEGINS_WITH</code> или <code>BETWEEN</code>).</p>
      <p>Независимо от того, сколько денег вы платите AWS (Provisioned или On-Demand), у одной физической партиции есть жёсткие аппаратные потолки:</p>
      <ul>
        <li><strong>Объём:</strong> до <strong>10 ГБ</strong> данных на партицию. При превышении DynamoDB автоматически делит партицию пополам (split by size).</li>
        <li><strong>Запись:</strong> максимум <strong>1 000 WCU</strong> (Write Capacity Units) в секунду. 1 WCU — это запись 1 элемента размером до <strong>1 КБ</strong> (округление всегда вверх: запись 1.1 КБ стоит 2 WCU, а транзакционная запись <code>TransactWriteItems</code> стоит 2× WCU).</li>
        <li><strong>Чтение:</strong> максимум <strong>3 000 RCU</strong> (Read Capacity Units) в секунду. 1 RCU — это одно <em>строгое</em> чтение до <strong>4 КБ</strong> или два <em>eventual</em> чтения до 4 КБ (т.е. 0.5 RCU за eventual read).</li>
        <li><strong>Размер элемента:</strong> строгий лимит <strong>400 КБ</strong> на один item (включая имена всех атрибутов!).</li>
      </ul>
      <p>Если нагрузка на конкретную партицию регулярно превышает 1 000 WCU или 3 000 RCU, вступает <strong>Adaptive Capacity</strong> и автоматический <strong>Split for Heat</strong>: DynamoDB делит горячую партицию по диапазону хэшей (или даже по Sort Key). Однако если 100% трафика бьёт в <em>один-единственный ключ PK</em> (например, счётчик глобальных лайков или <code>status = 'ACTIVE'</code>), разделить один ключ невозможно — вы неизбежно получите ошибки <code>ProvisionedThroughputExceededException</code> (throttling). Лечение на уровне модели данных: <strong>write sharding</strong> (добавление случайного суффикса <code>key#0..9</code> к Partition Key).</p>
    </section>

    <section class="lesson-section">
      <h2 id="ddb-simulator">Калькулятор партиций, Hot Key Throttling и экономики DynamoDB</h2>
      <p>Посчитайте расход RCU/WCU, нагрузку на самую горячую партицию и месячный счёт для режимов Provisioned и On-Demand. Обратите внимание, как перекос трафика (skew) на один ключ или рост размера JSON-документа моментально пробивают физический потолок партиции.</p>

      <div class="widget-card" id="ddbSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор партиций, Throttling и стоимости DynamoDB</div>
            <div class="widget-subtitle">Проверка потолка 1 000 WCU / 3 000 RCU и сравнение On-Demand vs Provisioned</div>
          </div>
          <span class="badge badge-accent">Partition &amp; Billing Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="ddbPresets">
            <button type="button" class="preset-btn active" data-preset="even">Ровный KV (сессии / профили)</button>
            <button type="button" class="preset-btn" data-preset="hot">Горячий ключ (flash sale)</button>
            <button type="button" class="preset-btn" data-preset="fat">Тяжёлые JSON по 24 КБ</button>
            <button type="button" class="preset-btn" data-preset="spiky">Пиковый стартап (On-Demand)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Средний размер элемента (КБ)</span>
                <span class="calc-field-val" id="dSizeVal">2 КБ</span>
              </span>
              <input type="range" id="dSizeInput" min="1" max="40" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Чтения в секунду (eventual reads/s)</span>
                <span class="calc-field-val" id="dReadVal">6 000 req/s</span>
              </span>
              <input type="range" id="dReadInput" min="200" max="30000" step="200" value="6000" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Записи в секунду (writes/s)</span>
                <span class="calc-field-val" id="dWriteVal">1 500 req/s</span>
              </span>
              <input type="range" id="dWriteInput" min="100" max="15000" step="100" value="1500" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля трафика в самый горячий PK (Hot Key Skew)</span>
                <span class="calc-field-val" id="dSkewVal">8%</span>
              </span>
              <input type="range" id="dSkewInput" min="2" max="60" step="2" value="8" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Суммарная мощность таблицы</div>
              <div class="metric-value" id="dTotalCap">3 000 WCU · 3 000 RCU</div>
              <div class="metric-hint" id="dTotalHint">Округление 1 КБ (W) и 4 КБ (R)</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Пик на 1 горячей партиции</div>
              <div class="metric-value" id="dHotLoad">240 WCU / 240 RCU</div>
              <div class="metric-hint" id="dHotHint">Потолок: 1 000 WCU / 3 000 RCU</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Оценка счёта (Prov vs On-Demand)</div>
              <div class="metric-value" id="dCostPair">$1 680 vs $5 100</div>
              <div class="metric-hint" id="dCostHint">В месяц без учёта GSI и диска</div>
            </div>
          </div>

          <div class="bar-rows" id="dBars"></div>
          <div class="calc-verdict" id="dVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="gsi-lsi-streams">Индексы (GSI vs LSI), DynamoDB Streams и Global Tables</h2>
      <p>В DynamoDB нельзя просто написать <code>WHERE email = ?</code> без индекса — такой запрос вырождается в <code>Scan</code>, который читает всю таблицу целиком, сжигает бюджет RCU и тормозит. Для альтернативных путей доступа существуют два вида индексов:</p>
      <ul>
        <li><strong>LSI (Local Secondary Index):</strong> имеет тот же Partition Key, что и основная таблица, но другой Sort Key. Хранится в тех же физических партициях, обновляется синхронно (поддерживает strong consistency), но создаётся только при создании таблицы и накладывает жёсткий лимит <strong>10 ГБ на одну коллекцию ключей</strong> (все элементы с одним PK).</li>
        <li><strong>GSI (Global Secondary Index):</strong> собственный Partition Key и Sort Key, собственные физические партиции и собственный бюджет WCU/RCU. Обновляется <strong>асинхронно</strong> (только eventual consistency). Главная ловушка GSI — <strong>обратное давление (backpressure)</strong>: если в режиме Provisioned у GSI не хватает WCU, очередь репликации заполняется, и DynamoDB начинает троттлить записи в <em>основную таблицу</em>.</li>
        <li><strong>DynamoDB Streams &amp; Global Tables:</strong> Streams выдаёт упорядоченный по ключу поток изменений (хранится 24 часа), который удобно отправлять в Lambda, OpenSearch или ClickHouse. Global Tables строит active-active репликацию между регионами AWS с разрешением конфликтов по правилу <strong>Last-Writer-Wins (LWW)</strong>.</li>
      </ul>
    </section>

    <section class="lesson-section">
      <h2 id="single-table-duel">Single-Table Design против Multi-Table и альтернатив</h2>
      <p>В сообществе DynamoDB много лет не утихает спор вокруг <strong>Single-Table Design</strong> (популяризованного Rick Houlihan и Alex DeBrie): вместо отдельных таблиц <code>users</code>, <code>orders</code> и <code>order_items</code> все сущности складываются в одну таблицу с общими ключами вроде <code>PK = USER#42</code>, <code>SK = ORDER#2026-04-01</code>. Это позволяет вытащить профиль пользователя и его последние 20 заказов за один сетевой запрос <code>Query</code> без JOIN.</p>
      <p>На уровне Staff+ важно видеть цену этого приёма. Переключите вкладки ниже, чтобы сравнить Single-Table, классический Multi-Table в DynamoDB, ScyllaDB Alternator и PostgreSQL.</p>

      <div class="widget-card" id="ddbDesignTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Выбор модели и альтернативы DynamoDB</div>
            <div class="widget-subtitle">Когда Single-Table Design реально нужен, а когда превращается в нечитаемый ребус</div>
          </div>
          <span class="badge badge-violet">Modeling &amp; Duel</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="std">Single-Table Design</button>
            <button type="button" class="tab-btn" data-tab="mtd">Multi-Table в DynamoDB</button>
            <button type="button" class="tab-btn" data-tab="alternator">ScyllaDB Alternator</button>
            <button type="button" class="tab-btn" data-tab="pg">PostgreSQL</button>
          </div>

          <div class="tab-panel active" data-panel="std">
            <p><strong>Когда оправдан:</strong> сверхвысокая нагрузка в сервисах со стабильными, давно известными паттернами чтения (корзина, профиль + заказы, игровые сессии), где экономия одного сетевого hop (3–5 мс) и единый пул пропускной способности критичны для SLA.</p>
            <p><strong>Скрытая цена:</strong> порог входа для новых разработчиков резко растёт (атрибуты перегружены именами <code>GSI1PK</code> / <code>GSI1SK</code>), сложнее настраивать разные политики бэкапов и IAM-прав на сущности, а добавление нового бизнес-фильтра требует скрипта обратной миграции (backfill) по миллионам разнородных записей.</p>
          </div>

          <div class="tab-panel" data-panel="mtd">
            <p><strong>Когда оправдан:</strong> в 70% микросервисов на AWS (особенно в режиме On-Demand, где больше не нужно делить один пул RCU между мелкими таблицами). Отдельная таблица на каждую сущность упрощает код, метрики, экспорт в S3/аналитику и онбординг команды.</p>
            <p><strong>Компромисс:</strong> иногда придётся сделать два параллельных сетевых запроса вместо одного <code>Query</code> (+2–4 мс к задержке), что в большинстве веб-API полностью приемлемо.</p>
          </div>

          <div class="tab-panel" data-panel="alternator">
            <p><strong>ScyllaDB Alternator:</strong> открытый DynamoDB-совместимый API поверх кластера ScyllaDB. Позволяет уйти от AWS vendor lock-in и кратно снизить счёт на предсказуемых высоких нагрузках (от 50k+ WCU/RCU, где DynamoDB стоит десятки тысяч долларов в месяц).</p>
            <p><strong>Компромисс:</strong> вы снова отвечаете за серверы, диски, апгрейды и мониторинг кластера (либо платите за ScyllaDB Cloud), а часть специфических фич AWS (например, тесная интеграция с Lambda/EventBridge) требует дополнительной обвязки.</p>
          </div>

          <div class="tab-panel" data-panel="pg">
            <p><strong>Когда лучше остаться на PostgreSQL:</strong> если продукт находится на этапе поиска рынка (access patterns меняются каждую неделю), нужны ad-hoc фильтры, аналитика, сложные транзакции и нагрузка укладывается в 20–30k RPS. Замораживать схему в DynamoDB до стабилизации требований продукта — верный способ тормозить фичи.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="ddb-traps">Четыре боевые ловушки DynamoDB</h2>
      <p>DynamoDB редко падает по вине AWS, но часто бьёт по счёту и p99 из-за ошибок проектирования ключей и индексов.</p>

      <div class="accordion-list" id="ddbTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Троттлинг GSI, который вешает основную таблицу</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>На основной таблице стоит 5 000 WCU, а на Global Secondary Index — 1 000 WCU. При всплеске записей GSI не успевает применять обновления, буфер репликации переполняется, и DynamoDB включает backpressure: <strong>основная таблица начинает возвращать ThrottlingException</strong>, хотя её собственные 5 000 WCU загружены на 40%. Правило: WCU на GSI должно быть не меньше, чем поток мутаций, попадающих в этот индекс, а лучше использовать On-Demand или синхронный autoscaling.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. FilterExpression не экономит деньги и RCU</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Параметр <code>FilterExpression</code> в <code>Query</code> или <code>Scan</code> применяется <em>после</em> того, как DynamoDB прочитал данные с диска и списал RCU. Если <code>Query</code> прочитал 10 МБ элементов и отфильтровал 99%, вернув 10 КБ JSON, вы всё равно заплатите RCU за все 10 МБ. Фильтрацию нужно переносить в Sort Key или в разреженный (sparse) GSI.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Неудачный ключ с низкой кардинальностью (status, date)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Выбор поля вроде <code>status</code> (значения <code>NEW</code>, <code>PAID</code>, <code>DONE</code>) или сегодняшней даты в качестве Partition Key собирает 100% трафика на 1–3 горячих ключах. Никакой Adaptive Capacity не разобьёт один одинаковый PK. Используйте высококардинальные ключи (<code>user_id</code>, <code>order_id</code>) или добавляйте хэш-суффикс (write sharding).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Global Tables и потеря обновлений при Last-Writer-Wins</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если два пользователя в США и Европе одновременно обновили один и тот же баланс в Global Tables, победит запись с более поздним timestamp, а вторая молча пропадёт. Global Tables подходят для профилей, сессий и идемпотентных событий, но не для конкурентных списаний денег без строгой региональной привязки владельца ключа.</p>
          </div>
        </div>
      </div>

      <div class="callout callout-note">
        <div class="callout-title">DAX (DynamoDB Accelerator) vs Valkey перед DynamoDB</div>
        <p>Если 95% трафика — чтение одних и тех же горячих ключей (каталог, конфиги), один запрос к DynamoDB стоит ~3–6 мс и деньги за каждый RCU. Кэш перед таблицей (DAX с тем же API или Valkey) опускает чтение до ~0.4 мс и срезает счёт за RCU в 5–10 раз. Главное — помнить, что DAX кэширует только eventual reads и не ускоряет запись.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте понимание партиций, индексов и ценообразования Amazon DynamoDB.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: проектирование ключей под паттерны доступа</div>
        <p>Возьмите небольшой сервис (например, трекер доставок: курьеры, заказы, статусы) и выпишите в заметки все 4–5 запросов, которые делает приложение. Для каждого запроса определите: (1) какой Partition Key + Sort Key закроет его за один <code>Query</code> без <code>Scan</code>; (2) где возникнет риск hot partition (например, общий статус «в пути»); (3) нужен ли здесь Single-Table Design или чище завести 2–3 отдельные таблицы.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Mostafa Elhemali et al. — «Amazon DynamoDB: A Scalable, Predictably Performant, and Fully Managed NoSQL Database Service» (USENIX ATC 2022)</strong> — официальная статья AWS о современной архитектуре Request Routers, MemDS, Paxos-репликации, GAC и Split for Heat.</li>
        <li><strong>Alex DeBrie — «The DynamoDB Book»</strong> — самое полное практическое руководство по моделированию ключей, GSI/LSI, write sharding и Single-Table Design.</li>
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

    /* 1. Interactive DynamoDB Path SVG */
    const nodeDetails = {
      router: {
        title: 'Request Router и Global Admission Control (GAC)',
        badge: 'Stateless · 1–2 мс',
        desc: 'Принимает HTTP/TLS-запросы, проверяет IAM-права и контролирует лимиты таблицы через распределённые token buckets (GAC), распределяя квоту RCU/WCU по роутерам.',
        leftLabel: 'Почему нет ручного пула',
        leftVal: 'В отличие от PostgreSQL, клиенты ходят по HTTP(S), а слой роутеров сам масштабируется на тысячи серверов.',
        rightLabel: 'Полезная деталь',
        rightVal: 'Включайте HTTP keep-alive в AWS SDK, иначе повторные TLS-рукопожатия добавят 10–25 мс к каждому запросу.'
      },
      memds: {
        title: 'MemDS — кэш карты партиций',
        badge: 'Hit rate > 99.75%',
        desc: 'Хранит отображение диапазонов хэшей Partition Key на конкретные Storage Nodes и их лидера. Асинхронно обновляется при сплитах партиций или смене лидера.',
        leftLabel: 'Почему latency стабильна',
        leftVal: 'Маршрутизатор знает точный адрес лидера партиции локально и сразу шлёт запрос в один сетевой hop.',
        rightLabel: 'При сплите партиции',
        rightVal: 'Если карта устарела на секунду, Storage Node отклоняет запрос, роутер обновляет метаданные из MemDS и прозрачно повторяет.'
      },
      leader: {
        title: 'Лидер Paxos-группы на Storage Node (AZ 1)',
        badge: 'B-Tree + WAL · 1k WCU / 3k RCU',
        desc: 'Все записи и строго консистентные чтения (Strongly Consistent Reads) проходят через лидера партиции. Внутри узла данные лежат в B-Tree на NVMe SSD, а записи журналируются.',
        leftLabel: 'Физический потолок',
        leftVal: 'Одна партиция ограничена 10 ГБ, 1 000 WCU и 3 000 RCU. При перегреве по диапазону срабатывает Split for Heat.',
        rightLabel: 'Неделимый предел',
        rightVal: 'Один конкретный Partition Key невозможно разделить на две партиции — при 2 000 записей/с в один ключ нужен write sharding.'
      },
      followers: {
        title: 'Две реплики Paxos (AZ 2 и AZ 3)',
        badge: 'Кворум 2 из 3 · Eventual Read',
        desc: 'Запись подтверждается клиенту сразу после того, как лидер и минимум один фолловер сбросили её на диск. Eventual чтения балансируются между всеми тремя репликами (стоят вдвое дешевле по RCU).',
        leftLabel: 'Отказоустойчивость',
        leftVal: 'Падение целой зоны доступности (AZ) переживается автоматически: перевыбор лидера занимает доли секунды–несколько секунд.',
        rightLabel: 'Бэкапы без нагрузки',
        rightVal: 'Log Propagator непрерывно отправляет WAL-сегменты в S3, обеспечивая Point-in-Time Recovery (PITR) за последние 35 дней.'
      },
      gsi: {
        title: 'Global Secondary Index (GSI)',
        badge: 'Асинхронный · Eventual',
        desc: 'Полноценная скрытая таблица со своим Partition Key и своими партициями. Обновления из базовой таблицы доезжают сюда асинхронно (обычно за 10–100 мс).',
        leftLabel: 'Опасность backpressure',
        leftVal: 'Если GSI затроттлен по WCU, очередь репликации забивается и начинает троттлить записи в основную таблицу.',
        rightLabel: 'Экономия на проекции',
        rightVal: 'Проецируйте в GSI только нужные поля (KEYS_ONLY или INCLUDE), а не ALL — это экономит WCU и стоимость хранения.'
      },
      streams: {
        title: 'DynamoDB Streams и Global Tables',
        badge: 'CDC 24ч · Multi-Region LWW',
        desc: 'Streams публикует упорядоченные события изменений по ключам (для Lambda, OpenSearch, аналитики). Global Tables реплицирует записи между регионами AWS в режиме active-active.',
        leftLabel: 'Конфликты в Global Tables',
        leftVal: 'Разрешаются по принципу Last-Writer-Wins (по метке времени): не используйте для конкурентных списаний одного баланса из двух регионов.',
        rightLabel: 'Связка с аналитикой',
        rightVal: 'Вместо Scan по таблице делайте экспорт в S3 или поток через Streams -> Kinesis -> ClickHouse/Snowflake.'
      }
    };

    const inspectorEl = rootEl.querySelector('#ddbInspector');
    const svgNodes = rootEl.querySelectorAll('#ddbArchWidget .svg-node');

    function selectNode(nodeKey) {
      const data = nodeDetails[nodeKey] || nodeDetails.router;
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
    selectNode('router');

    /* 2. DynamoDB Partition & Cost Simulator */
    const presets = {
      even: { size: 2, read: 6000, write: 1500, skew: 8 },
      hot: { size: 2, read: 8000, write: 4000, skew: 40 },
      fat: { size: 24, read: 4000, write: 1200, skew: 10 },
      spiky: { size: 1, read: 1000, write: 300, skew: 12 }
    };

    const sizeInput = rootEl.querySelector('#dSizeInput');
    const readInput = rootEl.querySelector('#dReadInput');
    const writeInput = rootEl.querySelector('#dWriteInput');
    const skewInput = rootEl.querySelector('#dSkewInput');

    const sizeVal = rootEl.querySelector('#dSizeVal');
    const readVal = rootEl.querySelector('#dReadVal');
    const writeVal = rootEl.querySelector('#dWriteVal');
    const skewVal = rootEl.querySelector('#dSkewVal');

    const totalCapEl = rootEl.querySelector('#dTotalCap');
    const totalHintEl = rootEl.querySelector('#dTotalHint');
    const hotLoadEl = rootEl.querySelector('#dHotLoad');
    const hotHintEl = rootEl.querySelector('#dHotHint');
    const costPairEl = rootEl.querySelector('#dCostPair');
    const costHintEl = rootEl.querySelector('#dCostHint');
    const barsEl = rootEl.querySelector('#dBars');
    const verdictEl = rootEl.querySelector('#dVerdict');
    const presetBtns = rootEl.querySelectorAll('#ddbPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function fmtNum(n) {
      return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    }

    function updateSim() {
      const sizeKb = Number(sizeInput.value);
      const reads = Number(readInput.value);
      const writes = Number(writeInput.value);
      const skewPct = Number(skewInput.value);

      sizeVal.textContent = `${sizeKb} КБ`;
      readVal.textContent = `${fmtNum(reads)} req/s`;
      writeVal.textContent = `${fmtNum(writes)} req/s`;
      skewVal.textContent = `${skewPct}%`;

      // Capacity math: WCU = ceil(sizeKb / 1), RCU (eventual) = 0.5 * ceil(sizeKb / 4)
      const wcuPerWrite = Math.ceil(sizeKb / 1);
      const rcuPerRead = 0.5 * Math.ceil(sizeKb / 4);

      const totalWcu = Math.round(writes * wcuPerWrite);
      const totalRcu = Math.round(reads * rcuPerRead);

      const hotWcu = Math.round((totalWcu * skewPct) / 100);
      const hotRcu = Math.round((totalRcu * skewPct) / 100);

      totalCapEl.textContent = `${fmtNum(totalWcu)} WCU · ${fmtNum(totalRcu)} RCU`;
      totalHintEl.textContent = `1 запись = ${wcuPerWrite} WCU · 1 eventual чтение = ${rcuPerRead} RCU`;

      hotLoadEl.textContent = `${fmtNum(hotWcu)} WCU / ${fmtNum(hotRcu)} RCU`;
      const isWriteThrottled = hotWcu > 1000;
      const isReadThrottled = hotRcu > 3000;
      hotHintEl.textContent =
        isWriteThrottled || isReadThrottled
          ? 'ПРОБИТ ФИЗИЧЕСКИЙ ПОТОЛОК 1 ПАРТИЦИИ!'
          : 'В пределах 1 000 WCU / 3 000 RCU на партицию';

      // AWS US-East-1 approximate pricing (2025/2026):
      // Provisioned: ~$0.00065/WCU-hr (~$0.47/WCU-mo), ~$0.00013/RCU-hr (~$0.095/RCU-mo) + 30% headroom
      const provCost = (totalWcu * 0.47 + totalRcu * 0.095) * 1.3;
      // On-Demand: $0.625 per 1M WRU (after 2024 price drop ~50%), $0.125 per 1M RRU
      const secPerMonth = 2592000;
      const onDemandCost = ((totalWcu * secPerMonth) / 1e6) * 0.625 + ((totalRcu * secPerMonth) / 1e6) * 0.125;

      costPairEl.textContent = `$${fmtNum(provCost)} vs $${fmtNum(onDemandCost)}`;
      costHintEl.textContent = 'Provisioned (+30% запас) против On-Demand (24/7)';

      const wUtil = clamp(Math.round((hotWcu / 1000) * 100), 2, 100);
      const rUtil = clamp(Math.round((hotRcu / 3000) * 100), 2, 100);
      const sizeEff = clamp(Math.round(100 - (sizeKb - 1) * 2.2), 14, 98);

      const bars = [
        {
          name: 'Нагрузка hot-партиции (WCU)',
          pct: wUtil,
          cls: hotWcu > 1000 ? 'bar-fill-bad' : hotWcu > 700 ? 'bar-fill-warn' : 'bar-fill-ok',
          note: `${fmtNum(hotWcu)} / 1 000 WCU`
        },
        {
          name: 'Нагрузка hot-партиции (RCU)',
          pct: rUtil,
          cls: hotRcu > 3000 ? 'bar-fill-bad' : hotRcu > 2100 ? 'bar-fill-warn' : 'bar-fill-ok',
          note: `${fmtNum(hotRcu)} / 3 000 RCU`
        },
        {
          name: 'Эффективность размера item',
          pct: sizeEff,
          cls: sizeKb <= 4 ? 'bar-fill-ok' : sizeKb <= 12 ? 'bar-fill-warn' : 'bar-fill-bad',
          note: `${wcuPerWrite} WCU на 1 запись`
        }
      ];

      barsEl.innerHTML = bars
        .map(
          (b) => `
          <div class="bar-row">
            <strong>${b.name}</strong>
            <div class="bar-track"><div class="bar-fill ${b.cls}" style="width: ${b.pct}%"></div></div>
            <span class="mono" style="text-align: right; color: var(--text-secondary);">${b.note}</span>
          </div>
        `
        )
        .join('');

      let msg = '';
      if (isWriteThrottled || isReadThrottled) {
        const shardsRec = Math.max(2, Math.ceil(Math.max(hotWcu / 750, hotRcu / 2200)));
        msg = `<strong>Риск жёсткого Throttling!</strong> Самая горячая партиция получает ${fmtNum(hotWcu)} WCU и ${fmtNum(hotRcu)} RCU при потолке 1 000 / 3 000. Если это один ключ PK, добавьте write sharding на ${shardsRec} ${pluralRu(shardsRec, ['бакет', 'бакета', 'бакетов'])} (<code>PK#0..${shardsRec - 1}</code>)${isReadThrottled ? ' или поставьте DAX/Valkey перед чтением' : ''}.`;
      } else if (sizeKb >= 16) {
        msg = `<strong>Тяжёлые элементы (${sizeKb} КБ) раздувают счёт:</strong> каждая запись списывает ${wcuPerWrite} WCU, что тянет чек к $${fmtNum(provCost)}/мес. Вынесите крупные неиндексируемые поля (описания, вложения) в S3 или сожмите payload (gzip/zstd).`;
      } else if (provCost > 8000) {
        msg = `<strong>Высокий чек DynamoDB (~$${fmtNum(provCost)}/мес):</strong> при ровной круглосуточной нагрузке Provisioned с Reserved Capacity дешевле On-Demand, но на таком масштабе стоит посчитать сравнение с ScyllaDB Alternator (экономия часто 2–3×).`;
      } else {
        msg = `<strong>Здоровый профиль DynamoDB:</strong> горячая партиция укладывается в лимиты (${fmtNum(hotWcu)} WCU, ${fmtNum(hotRcu)} RCU). При стабильном 24/7 трафике берите Provisioned + Autoscaling (~$${fmtNum(provCost)}/мес), при редких пиках и ночных простоях — On-Demand.`;
      }
      verdictEl.innerHTML = msg;
    }

    [sizeInput, readInput, writeInput, skewInput].forEach((inp) => {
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
        sizeInput.value = p.size;
        readInput.value = p.read;
        writeInput.value = p.write;
        skewInput.value = p.skew;
        updateSim();
      });
    });
    updateSim();

    /* 3. Tabs */
    const tabBtns = rootEl.querySelectorAll('#ddbDesignTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#ddbDesignTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#ddbTraps .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 5. Quiz (6 questions, evenly distributed answers: 1, 2, 0, 3, 1, 3) */
    const quizData = [
      {
        q: '1. Основная таблица DynamoDB имеет лимит 10 000 WCU и загружена только на 35%, но клиенты массово получают ProvisionedThroughputExceededException на запись. В чём частая скрытая причина?',
        options: [
          'AWS отключил Paxos-репликацию в одной из трёх зон доступности.',
          'У одного из Global Secondary Index (GSI) не хватает WCU, очередь репликации переполнилась, и включился backpressure на основную таблицу (или трафик бьёт в 1 горячий PK > 1 000 WCU).',
          'В таблице включён Point-in-Time Recovery (PITR), который режет запись втрое.',
          'Клиент использует eventual consistency вместо strong consistency при записи.'
        ],
        answer: 1,
        explanation: 'Две главные причины троттлинга при «свободном» бюджете таблицы — перегретый одиночный Partition Key (>1 000 WCU) и backpressure от недоразмеренного GSI.'
      },
      {
        q: '2. Запрос Query с FilterExpression сканирует 400 КБ записей внутри партиции и возвращает клиенту ровно 1 элемент размером 2 КБ (eventual read). Сколько RCU спишет DynamoDB?',
        options: [
          '0.5 RCU, так как клиент получил только 2 КБ данных.',
          '1 RCU, округление до 4 КБ по размеру ответа.',
          '50 RCU (400 КБ / 4 КБ × 0.5), потому что FilterExpression применяется после чтения данных с диска и не снижает расход RCU.',
          '0 RCU, если включён режим On-Demand.'
        ],
        answer: 2,
        explanation: 'Биллинг RCU всегда считается по объёму прочитанных элементов ДО применения FilterExpression. Для экономии фильтрация должна опираться на Sort Key или индекс.'
      },
      {
        q: '3. Чем современная архитектура Amazon DynamoDB (USENIX ATC 2022) принципиально отличается от оригинальной статьи Dynamo 2007 года?',
        options: [
          'Вместо лидерлесс-кольца с векторными часами используются Request Routers, кэш метаданных MemDS и репликация партиций через группы Paxos с лидером.',
          'DynamoDB перешла на однопоточное хранение в оперативной памяти без SSD.',
          'DynamoDB отказалась от Partition Key и теперь индексирует все колонки автоматически через B-Tree.',
          'Репликация между тремя AZ стала асинхронной с потерей данных при сбое лидера.'
        ],
        answer: 0,
        explanation: 'Лидерная Paxos-группа из 3 реплик убрала конфликты векторных часов на клиенте и сделала возможными Strongly Consistent Reads и ACID-транзакции.'
      },
      {
        q: '4. Сервис считает просмотры популярного видео в реальном времени (4 500 инкрементов в секунду по одному video_id). Как избежать троттлинга в DynamoDB?',
        options: [
          'Перевести таблицу из Provisioned в On-Demand — это снимет лимит 1 000 WCU на один ключ.',
          'Создать Local Secondary Index (LSI) по полю views.',
          'Увеличить размер элемента до 400 КБ.',
          'Применить write sharding (разбить счётчик на ключи video_id#0..9 и агрегировать при чтении) либо накапливать батчи в памяти/Valkey перед сбросом.'
        ],
        answer: 3,
        explanation: 'Даже в On-Demand один физический ключ ограничен 1 000 WCU на партицию. Разбиение на N суффиксов или буферизация в кэше/потоке снимает горячую точку.'
      },
      {
        q: '5. Команда стартапа строит новый B2B-продукт, где требования и фильтры поиска меняются каждый спринт. Стоит ли внедрять Single-Table Design в DynamoDB с первого дня?',
        options: [
          'Да, Single-Table Design ускоряет изменение бизнес-логики и любые ad-hoc фильтры.',
          'Нет: Single-Table Design требует заранее замороженных паттернов доступа и усложняет миграции. Для быстро меняющегося продукта лучше PostgreSQL или Multi-Table.',
          'Да, потому что DynamoDB запрещает создавать больше одной таблицы на аккаунт AWS.',
          'Да, если дополнительно включить Global Tables в пяти регионах.'
        ],
        answer: 1,
        explanation: 'Single-Table Design оптимизирует миллисекунды при известных, стабильных запросах, но тормозит разработку, когда запросы и сущности меняются каждую неделю.'
      },
      {
        q: '6. Какое жёсткое ограничение есть у Local Secondary Index (LSI), которого нет у Global Secondary Index (GSI)?',
        options: [
          'LSI не поддерживает строго консистентные чтения.',
          'LSI нельзя использовать вместе с Sort Key.',
          'LSI всегда обновляется с задержкой в несколько минут.',
          'LSI ограничивает суммарный размер всех записей с одним Partition Key (item collection) до 10 ГБ и не может быть добавлен к уже существующей таблице.'
        ],
        answer: 3,
        explanation: 'Поскольку LSI живёт в той же физической партиции, что и основная таблица, AWS не может разбить item collection больше 10 ГБ и не позволяет прикрепить LSI после создания таблицы.'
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
