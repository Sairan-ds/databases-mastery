window.DB_LESSONS['13-oltp-scaling-read-replicas-sharding'] = {
  lead: 'Прежде чем ломать транзакции и JOIN горизонтальным шардированием, одна реляционная база способна вырасти на два порядка за счёт правильных индексов, пулера соединений, реплик чтения и партиционирования. Разбираем пять ступеней лестницы OLTP-масштабирования и момент, когда действительно пора подключать Citus или Vitess.',
  html: `
    <section class="lesson-section">
      <h2 id="scaling-ladder">Лестница роста OLTP: почему 80% команд шардируют слишком рано</h2>
      <p>Современный одиночный сервер с 64–128 ядрами, 512 ГБ RAM и массивом локальных NVMe стоит дешевле одного месяца работы команды из пяти инженеров, которые будут поддерживать самописный шардинг. На таком железе правильно настроенный PostgreSQL или MySQL уверенно держит <strong>30 000–60 000 TPS и 5–15 ТБ данных</strong> без смены архитектуры.</p>
      <p>Шардирование — это билет в один конец: вы теряете дешёвые кросс-шардовые JOIN, глобальные уникальные ограничения, простые бэкапы на единый момент времени и предсказуемые транзакции. Поэтому в инженерной практике рост OLTP строят строго по ступеням, переходя к следующей только тогда, когда исчерпан ресурс предыдущей.</p>

      <div class="widget-card" id="scalingLadderDiagram">
        <div class="widget-header">
          <div>
            <div class="widget-title">Пять ступеней масштабирования реляционной OLTP-базы</div>
            <div class="widget-subtitle">Кликните по любой ступени (или выберите с клавиатуры), чтобы увидеть потолок и цену перехода</div>
          </div>
          <span class="badge badge-cobalt">OLTP Scaling Ladder</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 232" role="img" aria-label="Пять ступеней масштабирования OLTP: индексы и вертикальный рост, пулер соединений, реплики чтения, партиционирование и горизонтальный шардинг">
              <defs>
                <marker id="scaleArrow13" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="158" y1="88" x2="178" y2="88" marker-end="url(#scaleArrow13)" />
                <line class="svg-arrow" x1="308" y1="88" x2="328" y2="88" marker-end="url(#scaleArrow13)" />
                <line class="svg-arrow" x1="458" y1="88" x2="478" y2="88" marker-end="url(#scaleArrow13)" />
                <line class="svg-arrow" x1="608" y1="88" x2="628" y2="88" marker-end="url(#scaleArrow13)" />
              </g>

              <rect x="18" y="162" width="744" height="52" rx="10" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="390" y="185" text-anchor="middle" fill="var(--text-secondary)" font-family="var(--font-mono)" font-size="11" font-weight="700">СЛОЖНОСТЬ ЭКСПЛУАТАЦИИ И ЦЕНА ИЗМЕНЕНИЙ КОДА РАСТУТ СЛЕВА НАПРАВО →</text>
              <text x="390" y="203" text-anchor="middle" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5">Ступени 1–4 сохраняют единый Primary · Ступень 5 делит запись и ломает привычные JOIN/ACID</text>

              <g class="svg-node active" data-node="step1" tabindex="0">
                <rect x="20" y="34" width="138" height="108" rx="10" />
                <text class="node-sub" x="89" y="56" text-anchor="middle">СТУПЕНЬ 1</text>
                <text class="node-label" x="89" y="82" text-anchor="middle">SQL + Vertical</text>
                <text class="node-sub" x="89" y="104" text-anchor="middle">индексы, NVMe,</text>
                <text class="node-sub" x="89" y="120" text-anchor="middle">кэш Valkey</text>
              </g>

              <g class="svg-node" data-node="step2" tabindex="0">
                <rect x="180" y="34" width="128" height="108" rx="10" />
                <text class="node-sub" x="244" y="56" text-anchor="middle">СТУПЕНЬ 2</text>
                <text class="node-label" x="244" y="82" text-anchor="middle">Pooler</text>
                <text class="node-sub" x="244" y="104" text-anchor="middle">PgBouncer /</text>
                <text class="node-sub" x="244" y="120" text-anchor="middle">Odyssey / ProxySQL</text>
              </g>

              <g class="svg-node" data-node="step3" tabindex="0">
                <rect x="330" y="34" width="128" height="108" rx="10" />
                <text class="node-sub" x="394" y="56" text-anchor="middle">СТУПЕНЬ 3</text>
                <text class="node-label" x="394" y="82" text-anchor="middle">Read Replicas</text>
                <text class="node-sub" x="394" y="104" text-anchor="middle">разгрузка чтений,</text>
                <text class="node-sub" x="394" y="120" text-anchor="middle">борьба с lag</text>
              </g>

              <g class="svg-node" data-node="step4" tabindex="0">
                <rect x="480" y="34" width="128" height="108" rx="10" />
                <text class="node-sub" x="544" y="56" text-anchor="middle">СТУПЕНЬ 4</text>
                <text class="node-label" x="544" y="82" text-anchor="middle">Partitioning</text>
                <text class="node-sub" x="544" y="104" text-anchor="middle">B-Tree в RAM,</text>
                <text class="node-sub" x="544" y="120" text-anchor="middle">быстрый DROP</text>
              </g>

              <g class="svg-node" data-node="step5" tabindex="0">
                <rect x="630" y="34" width="130" height="108" rx="10" />
                <text class="node-sub" x="695" y="56" text-anchor="middle">СТУПЕНЬ 5</text>
                <text class="node-label" x="695" y="82" text-anchor="middle">Sharding</text>
                <text class="node-sub" x="695" y="104" text-anchor="middle">Citus / Vitess /</text>
                <text class="node-sub" x="695" y="120" text-anchor="middle">App Sharding</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="ladderInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="connection-pooling">Пулинг соединений: PgBouncer против Yandex Odyssey</h2>
      <p>Микросервисная архитектура ломает PostgreSQL задолго до исчерпания диска: 80 подов сервиса с пулом по 30 коннектов открывают 2 400 соединений. При 32 ядрах CPU оптимальное число одновременно активных процессов Postgres — порядка <strong>60–150</strong>. Остальные 2 250 процессов простаивают в памяти (~15 ГБ RAM впустую), а при всплеске трафика ядро ОС тратит больше времени на переключение контекста и конкуренцию за <code>ProcArrayLock</code>, чем на сами запросы.</p>
      <p>Режим пулера выбирают осознанно:</p>
      <ul>
        <li><strong>Session pooling</strong> — соединение сервера закреплено за клиентом до разрыва TCP. Работает всё, но экономия соединений минимальна.</li>
        <li><strong>Transaction pooling (стандарт продакшена)</strong> — клиент получает серверный коннект ровно на время транзакции <code>BEGIN ... COMMIT</code> (часто 1–5 мс), после чего коннект мгновенно отдаётся другому клиенту. Позволяет сжать 5 000 клиентских подключений до 80 реальных процессов Postgres.</li>
        <li><strong>Statement pooling</strong> — выдача на один SQL-оператор. Многооператорные транзакции невозможны; используется редко.</li>
      </ul>
      <p><strong>Ограничения Transaction pooling:</strong> нельзя полагаться на состояние сессии между транзакциями — сессионные <code>SET</code> (используйте <code>SET LOCAL</code> внутри транзакции), <code>LISTEN/NOTIFY</code>, сессионные advisory locks и временные таблицы (создавайте <code>ON COMMIT DROP</code>). С именованными prepared statements раньше были проблемы, но начиная с <strong>PgBouncer 1.21+</strong> (параметр <code>max_prepared_statements</code>) и в многопоточном <strong>Yandex Odyssey</strong> они поддерживаются в transaction-режиме.</p>
      <p>Когда выбирать <strong>Odyssey</strong> вместо <strong>PgBouncer</strong>: PgBouncer — однопоточный (упирается примерно в 15–30k RPS на один процесс, особенно при TLS-терминации, что обходят запуском нескольких инстансов с <code>SO_REUSEPORT</code>). Odyssey изначально многопоточный на C, сам держит тяжёлый TLS и умеет гибкие правила маршрутизации и ограничений по пользователям.</p>

      <pre><code>; Боевой фрагмент pgbouncer.ini для transaction pooling (PgBouncer 1.21+)
[pgbouncer]
pool_mode = transaction
max_client_conn = 5000
default_pool_size = 80            ; реальных коннектов к Postgres на пару (db, user)
reserve_pool_size = 20
reserve_pool_timeout = 3
max_prepared_statements = 200     ; поддержка prepared statements в transaction mode
server_idle_timeout = 300
ignore_startup_parameters = extra_float_digits, search_path</code></pre>
    </section>

    <section class="lesson-section">
      <h2 id="read-replicas-and-lag">Read Replicas и лечение Replication Lag</h2>
      <p>В 90% веб-приложений чтения составляют 80–95% трафика. Вынос аналитики, списков каталога и публичных страниц на 2–4 асинхронные реплики мгновенно разгружает Primary. Но асинхронная репликация всегда имеет задержку — обычно 5–50 мс, а во время тяжёлого <code>UPDATE</code> или checkpoint она может подскочить до нескольких секунд.</p>
      <p>Сразу после подключения реплик в продакшене всплывает классический баг — <strong>нарушение Read-Your-Own-Writes</strong>: пользователь меняет статус заказа (запись уходит на Primary), браузер делает редирект и читает карточку заказа с Read Replica, где изменение ещё не применилось — пользователь видит старый статус и жмёт кнопку второй раз.</p>
      <p>Четыре проверенных инженерных способа решить проблему:</p>
      <ol>
        <li><strong>Маршрутизация критичных чтений на Primary.</strong> Всё, что участвует в проверках прав, остатках, платёжных шагах и сразу после записи, читается с Primary; на реплики уходят только ленты, поиск, публичные каталоги и отчёты.</li>
        <li><strong>Временное «прилипание» пользователя (Sticky Primary Window).</strong> После любой записи пользователя пишем в Valkey/cookie флаг <code>primary_until = now + 3s</code>. Ближайшие 3 секунды все чтения этого пользователя идут на Primary, а потом возвращаются на реплику.</li>
        <li><strong>Контроль позиции журнала (LSN / GTID Causality Token).</strong> После коммита сервис сохраняет текущий <code>pg_current_wal_lsn()</code> (или MySQL GTID) в сессию. Перед чтением роутер проверяет, догнала ли реплика этот LSN (<code>pg_last_wal_replay_lsn() &gt;= token</code>): если догнала — читает с реплики, если отстаёт — прозрачно уходит на Primary.</li>
        <li><strong>Синхронная реплика (<code>synchronous_commit = on</code> / <code>remote_apply</code>).</strong> Гарантирует отсутствие лага, но добавляет сетевой RTT до реплики к каждому коммиту и снижает доступность записи при падении синхронного слейва (если нет кворума из нескольких кандидатов).</li>
      </ol>
    </section>

    <section class="lesson-section">
      <h2 id="scaling-simulator">Симулятор выбора ступени OLTP-масштабирования</h2>
      <p>Проверьте, на какой ступени лестницы находится ваша система прямо сейчас. Выберите готовый сценарий или задайте параметры нагрузки: калькулятор оценит загрузку Primary, число нужных реплик и подскажет, пора ли действительно шардировать или достаточно пулера с партиционированием.</p>

      <div class="widget-card" id="oltpScaleSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор ступени масштабирования OLTP</div>
            <div class="widget-subtitle">Оценка нагрузки на Primary, пулинг, реплики и порог перехода на Citus / Vitess</div>
          </div>
          <span class="badge badge-accent">Capacity Planner</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="scalePresets">
            <button type="button" class="preset-btn active" data-preset="growing_saas">Растущий SaaS (1.2 ТБ)</button>
            <button type="button" class="preset-btn" data-preset="portal">Медиа / Каталог (95% чтений)</button>
            <button type="button" class="preset-btn" data-preset="multitenant">B2B Multi-Tenant (12 ТБ)</button>
            <button type="button" class="preset-btn" data-preset="hyper">Глобальный маркетплейс (45 ТБ)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Пиковый поток чтений (Read RPS)</span>
                <span class="calc-field-val" id="scReadVal">14 000 RPS</span>
              </span>
              <input type="range" id="scReadInput" min="1000" max="150000" step="1000" value="14000" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Пиковый поток записей (Write TPS)</span>
                <span class="calc-field-val" id="scWriteVal">3 500 TPS</span>
              </span>
              <input type="range" id="scWriteInput" min="200" max="60000" step="200" value="3500" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Общий объём данных (ТБ)</span>
                <span class="calc-field-val" id="scSizeVal">1.2 ТБ</span>
              </span>
              <input type="range" id="scSizeInput" min="2" max="500" step="2" value="12" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Открытые клиентские соединения</span>
                <span class="calc-field-val" id="scConnVal">1 200</span>
              </span>
              <input type="range" id="scConnInput" min="100" max="10000" step="100" value="1200" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Рекомендуемая ступень</div>
              <div class="metric-value" id="scStageVal">Ступень 2–3</div>
              <div class="metric-hint" id="scStageHint">Pooler + 1–2 Read Replicas</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Оценка загрузки 1 Primary (запись)</div>
              <div class="metric-value" id="scPrimaryLoad">18%</div>
              <div class="metric-hint" id="scPrimaryHint">От лимита сильного NVMe узла</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Потребность в репликах / шардах</div>
              <div class="metric-value" id="scNodesNeed">1 Primary + 1 Replica</div>
              <div class="metric-hint" id="scNodesHint">Без учёта HA standby</div>
            </div>
          </div>

          <div class="bar-rows" id="scBars"></div>
          <div class="calc-verdict" id="scVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="partitioning-citus-vitess">Партиционирование, Citus и Vitess: честное сравнение подходов</h2>
      <p>Когда одна таблица переваливает за 200–500 ГБ, её B-Tree индексы перестают помещаться в RAM, а Autovacuum и бэкапы затягиваются на часы. Здесь сначала применяют <strong>партиционирование на одном узле</strong>, и только если исчерпан потолок записи или объёма диска одного сервера — переходят к распределённому шардированию.</p>

      <div class="widget-card" id="shardingTabsWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Партиционирование vs Citus vs Vitess vs App-level Sharding</div>
            <div class="widget-subtitle">Переключайте вкладки, чтобы разобрать механику, ограничения и точку применения</div>
          </div>
          <span class="badge badge-violet">4 Scaling Strategies</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="part">Партиционирование</button>
            <button type="button" class="tab-btn" data-tab="citus">Citus (PostgreSQL)</button>
            <button type="button" class="tab-btn" data-tab="vitess">Vitess (MySQL)</button>
            <button type="button" class="tab-btn" data-tab="app">App Sharding</button>
          </div>

          <div class="tab-panel active" data-panel="part">
            <p><strong>Что делает:</strong> режет огромную таблицу на куски (например, <code>orders_2026_01</code>, <code>orders_2026_02</code> по дате или <code>HASH(tenant_id)</code>) внутри одного сервера. Все свежие запросы бьют только в актуальную партицию — её индекс целиком живёт в RAM, а старые данные удаляются мгновенным <code>DROP TABLE</code> вместо тяжёлого <code>DELETE</code> + VACUUM.</p>
            <p><strong>Ограничение:</strong> не масштабирует запись за пределы одного сервера, а каждый <code>UNIQUE</code>/<code>PRIMARY KEY</code> обязан включать ключ партиционирования. Избегайте создания тысяч партиций (в Postgres оптимально до сотен активных партиций, иначе замедляется планирование запросов).</p>
          </div>

          <div class="tab-panel" data-panel="citus">
            <p><strong>Что делает:</strong> расширение PostgreSQL, превращающее кластер стандартных узлов в распределённую БД. Таблицы бывают трёх видов: <em>Distributed</em> (разрезаны по <code>tenant_id</code> и размещены на воркерах с <strong>colocation</strong> — заказы и клиенты одного тенанта лежат на одном шарде, поэтому JOIN и транзакции внутри тенанта локальны), <em>Reference</em> (мелкие справочники копируются на все узлы) и <em>Local</em>.</p>
            <p><strong>Сильная сторона:</strong> идеальное совпадение с B2B Multi-Tenant SaaS (где 99% запросов содержат <code>WHERE tenant_id = ?</code>) и сохранение расширений PostgreSQL.</p>
            <p><strong>Ограничение:</strong> запросы без ключа распределения уходят веером (scatter-gather) по всем шардам; ребалансировка шардов использует логическую репликацию и требует внимания при огромных таблицах.</p>
          </div>

          <div class="tab-panel" data-panel="vitess">
            <p><strong>Что делает:</strong> прокси-слой (VTGate) и менеджеры таблетов (VTTablet) поверх кластеров MySQL/InnoDB. Схема распределения описывается в <strong>VSchema</strong> (Vindexes). Приложение общается с VTGate как с обычным MySQL, а VTGate маршрутизирует запросы, пулит тысячи соединений и кэширует планы.</p>
            <p><strong>Главная фича — VReplication и онлайн-решардинг:</strong> позволяет разрезать перегруженный шард <code>0-80</code> на два (<code>0-40</code> и <code>40-80</code>) в фоне, догнать изменения по Binlog, сверить чексуммы и переключить трафик за миллисекунды без простоя.</p>
            <p><strong>Ограничение:</strong> дополнительная инфраструктура (VTGate, VTTablet, etcd/Consul), ограничения на сложные кросс-шардовые транзакции (атомарность 2PC в Vitess стоит дорого и используется точечно).</p>
          </div>

          <div class="tab-panel" data-panel="app">
            <p><strong>Что делает:</strong> логика маршрутизации (например, таблица соответствия <code>tenant_id → shard_cluster_id</code> в конфигурационном хранилище) живёт прямо в коде бэкенда. Каждый шард — совершенно обычный независимый кластер PostgreSQL или MySQL (так работают, например, Instagram, Notion и часть сервисов Discord/Slack).</p>
            <p><strong>Сильная сторона:</strong> нулевая зависимость от сторонних прокси и расширений, мгновенный апгрейд на свежий PostgreSQL 18, полная предсказуемость плана каждого запроса.</p>
            <p><strong>Ограничение:</strong> вы сами пишете и поддерживаете логику решардинга (переноса горячего клиента на другой шард без простоя), миграции схемы по всем шардам и сбор кросс-шардовой аналитики (через CDC в ClickHouse).</p>
          </div>
        </div>
      </div>

      <h3>Четыре грабли горизонтального шардирования</h3>
      <div class="accordion-list" id="shardingTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Грабля 1. Перекос нагрузки (Hot Shard / Celebrity Problem)</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Вы шардировали B2B-платформу по <code>tenant_id</code> на 16 шардов, но один корпоративный клиент создаёт 40% всего трафика. Его шард умирает на 100% CPU, пока остальные 15 простаивают. Лечение: сразу предусматривать <strong>изоляцию крупных тенантов</strong> (выделенный шард для «китов» в Citus/Vitess или суб-шардирование по составному ключу).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Грабля 2. Кросс-шардовые JOIN и распределённые 2PC-транзакции</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если <code>orders</code> шардированы по <code>buyer_id</code>, а <code>shipments</code> — по <code>seller_id</code>, каждый JOIN между ними превращается в сетевой scatter-gather по всему кластеру, а транзакция между двумя шардами требует двухфазного коммита (2PC). Проектируйте <strong>colocation</strong> — связанные сущности должны делить один ключ шардирования, а межагрегатные связи переводите на Outbox и асинхронные события.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Грабля 3. Глобальные автоинкременты и несогласованные бэкапы</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Обычный <code>BIGSERIAL</code> на каждом шарде породит дублирующиеся ID — переходите на <strong>UUIDv7</strong> или <strong>Snowflake ID</strong> (64-битный ID с timestamp + shard_id + sequence). Кроме того, бэкап 16 шардов по отдельности в разное время может нарушить ссылочную целостность между шардами при восстановлении.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Грабля 4. Отсутствие плана онлайн-решардинга при шардировании по mod N</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Наивная формула <code>shard = user_id % 4</code> при росте до 8 шардов вынуждает переложить 50% всех данных кластера. Надёжный стандарт — <strong>виртуальные шарды (например, 1 024 или 4 096 логических бакетов)</strong>, размазанных по 4 физическим серверам: когда серверов становится 8, вы просто переносите половину логических бакетов, не меняя хэш-функцию.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев масштабирования OLTP</h2>
      <p>Выберите правильный шаг по лестнице масштабирования для каждого случая.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: проектируем ключ шардирования до того, как он нужен</div>
        <p>Возьмите схему из 4–5 главных таблиц вашего проекта и попробуйте в заметках ответить на три вопроса: (1) какая ступень лестницы (1–5) актуальна для вас сейчас и через 2 года; (2) какой запрос сломается первым при появлении Read Replica с лагом 300 мс (read-your-own-writes); (3) если завтра база вырастет до 20 ТБ, какой единый ключ colocation (<code>tenant_id</code>, <code>account_id</code>, <code>order_id</code>) позволит положить связанные таблицы на один шард без кросс-шардовых JOIN?</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>PgBouncer &amp; Yandex Odyssey Documentation</strong> — режимы пулинга, поддержка prepared statements и многопоточная обработка соединений PostgreSQL.</li>
        <li><strong>Citus Data — Multi-Tenant &amp; Sharding Architecture</strong> — colocation, reference tables и изоляция крупных тенантов поверх PostgreSQL.</li>
        <li><strong>Vitess Documentation — Sharding, VSchema &amp; VReplication</strong> — архитектура VTGate/VTTablet и беспростойный онлайн-решардинг MySQL.</li>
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

    /* 1. Interactive Scaling Ladder Diagram */
    const stepDetails = {
      step1: {
        title: 'Ступень 1: Индексы, SQL-гигиена, кэш и вертикальный рост',
        badge: 'До ~5–15k TPS · 1–3 ТБ',
        desc: 'Самая дешёвая и быстрая ступень: убрать N+1 и Seq Scan через EXPLAIN (ANALYZE, BUFFERS), добавить покрывающие/частичные индексы, вынести горячие неизменяемые чтения в Valkey и перейти на сервер с большим объёмом RAM и локальным NVMe.',
        leftLabel: 'Почему с неё начинают',
        leftVal: 'Нулевой риск для целостности данных и транзакций; один исправленный индекс часто даёт 50× ускорения за 15 минут.',
        rightLabel: 'Сигнал идти дальше',
        rightVal: 'Число клиентских соединений от подов переваливает за 300–500 или чтения сжирают > 70% CPU Primary.'
      },
      step2: {
        title: 'Ступень 2: Пулер соединений (PgBouncer / Odyssey / ProxySQL)',
        badge: 'До 10 000+ клиентских сессий',
        desc: 'Мультиплексирует тысячи подключений от микросервисов и serverless-функций в 60–150 активных серверных соединений. Обязателен для любого серьёзного продакшена на PostgreSQL.',
        leftLabel: 'Что меняется в коде',
        leftVal: 'В transaction pooling нельзя опираться на сессионное состояние между транзакциями (SET без LOCAL, временные таблицы без ON COMMIT DROP).',
        rightLabel: 'Эффект',
        rightVal: 'Высвобождает гигабайты RAM и резко снижает хвосты p99 на всплесках трафика.'
      },
      step3: {
        title: 'Ступень 3: Read Replicas + защита от Replication Lag',
        badge: 'Масштабирование чтений ×5–10',
        desc: 'Вынос аналитики, списков, поиска и публичных страниц на 1–5 асинхронных реплик. Primary остаётся чистым для записей и критичных транзакционных чтений.',
        leftLabel: 'Главный риск',
        leftVal: 'Нарушение read-your-own-writes при лаге реплики. Решается разделением пулов, sticky-окном на Primary или токенами LSN/GTID.',
        rightLabel: 'Чего не решает',
        rightVal: 'Каждая реплика всё равно применяет 100% потока записей с Primary — потолок Write TPS остаётся прежним.'
      },
      step4: {
        title: 'Ступень 4: Декларативное партиционирование',
        badge: 'Таблицы от 200 ГБ до 10+ ТБ',
        desc: 'Разрезание гигантских таблиц по времени (месяц/неделя) или хэшу тенанта внутри одного сервера. Горячие индексы помещаются в RAM, а удаление старых данных превращается в мгновенный DROP TABLE.',
        leftLabel: 'Влияние на Autovacuum',
        leftVal: 'Autovacuum работает по маленьким активным партициям вместо сканирования 3 ТБ монстра; архивные партиции замораживаются один раз и не трогаются.',
        rightLabel: 'Ограничение',
        rightVal: 'Потолок CPU/диска записи всё ещё ограничен одним Primary-узлом.'
      },
      step5: {
        title: 'Ступень 5: Горизонтальное шардирование (Citus / Vitess / App)',
        badge: '> 30–50k Write TPS или > 15 ТБ',
        desc: 'Разделение потока записей и хранения между множеством независимых Primary-узлов. Единственный способ пробить потолок записи одного сервера в классическом OLTP.',
        leftLabel: 'Обязательное условие',
        leftVal: 'Продуманный ключ шардирования (colocation), виртуальные шарды для онлайн-решардинга и отказ от кросс-шардовых JOIN в горячем пути.',
        rightLabel: 'Альтернатива',
        rightVal: 'Если нужны глобальный Active-Active и авто-балансировка с SQL поверх нескольких регионов — переходите к урокам 14–15 (Distributed SQL).'
      }
    };

    const inspectorEl = rootEl.querySelector('#ladderInspector');
    const svgNodes = rootEl.querySelectorAll('#scalingLadderDiagram .svg-node');

    function selectNode(key) {
      const data = stepDetails[key] || stepDetails.step1;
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
    selectNode('step1');

    /* 2. Interactive OLTP Scaling Simulator */
    const presets = {
      growing_saas: { read: 14000, write: 3500, size: 12, conn: 1200 },
      portal: { read: 85000, write: 2000, size: 30, conn: 2500 },
      multitenant: { read: 45000, write: 16000, size: 120, conn: 4000 },
      hyper: { read: 130000, write: 48000, size: 450, conn: 8000 }
    };

    const readInput = rootEl.querySelector('#scReadInput');
    const writeInput = rootEl.querySelector('#scWriteInput');
    const sizeInput = rootEl.querySelector('#scSizeInput');
    const connInput = rootEl.querySelector('#scConnInput');

    const readVal = rootEl.querySelector('#scReadVal');
    const writeVal = rootEl.querySelector('#scWriteVal');
    const sizeVal = rootEl.querySelector('#scSizeVal');
    const connVal = rootEl.querySelector('#scConnVal');

    const stageVal = rootEl.querySelector('#scStageVal');
    const stageHint = rootEl.querySelector('#scStageHint');
    const primaryLoadEl = rootEl.querySelector('#scPrimaryLoad');
    const primaryHintEl = rootEl.querySelector('#scPrimaryHint');
    const nodesNeedEl = rootEl.querySelector('#scNodesNeed');
    const nodesHintEl = rootEl.querySelector('#scNodesHint');
    const barsEl = rootEl.querySelector('#scBars');
    const verdictEl = rootEl.querySelector('#scVerdict');
    const presetBtns = rootEl.querySelectorAll('#scalePresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateSim() {
      const readRps = Number(readInput.value);
      const writeTps = Number(writeInput.value);
      const sizeTb = Number(sizeInput.value) / 10; // 0.2 .. 50.0 TB
      const conns = Number(connInput.value);

      readVal.textContent = `${readRps.toLocaleString('ru-RU')} RPS`;
      writeVal.textContent = `${writeTps.toLocaleString('ru-RU')} TPS`;
      sizeVal.textContent = `${sizeTb.toFixed(1)} ТБ`;
      connVal.textContent = conns.toLocaleString('ru-RU');

      // Single strong NVMe primary ceiling: ~22k steady write TPS, ~12 TB comfortable single-node
      const writeLoadPct = Math.round((writeTps / 22000) * 100);
      const sizeLoadPct = Math.round((sizeTb / 12) * 100);
      const primaryStress = Math.max(writeLoadPct, sizeLoadPct);

      primaryLoadEl.textContent = primaryStress > 200 ? '>200%' : `${primaryStress}%`;
      primaryHintEl.textContent =
        writeLoadPct >= sizeLoadPct
          ? `Упор в поток записи (${writeTps.toLocaleString('ru-RU')} TPS)`
          : `Упор в объём данных (${sizeTb.toFixed(1)} ТБ на узел)`;

      const needSharding = writeTps > 18000 || sizeTb > 12;
      const shardsNeeded = needSharding ? Math.max(2, Math.ceil(Math.max(writeTps / 14000, sizeTb / 8))) : 1;
      const replicasNeeded = needSharding
        ? Math.max(0, Math.ceil(readRps / (shardsNeeded * 28000)) - 1)
        : readRps > 18000
        ? Math.ceil((readRps - 12000) / 22000)
        : 0;

      if (needSharding) {
        stageVal.textContent = 'Ступень 5: Sharding';
        stageHint.textContent = 'Citus (PG) / Vitess (MySQL) / App';
        nodesNeedEl.textContent = `${shardsNeeded} ${pluralRu(shardsNeeded, ['шард', 'шарда', 'шардов'])}${replicasNeeded > 0 ? ` + ${replicasNeeded} репл./шард` : ''}`;
        nodesHintEl.textContent = 'Плюс HA standby на каждый шард';
      } else if (sizeTb >= 1.5) {
        stageVal.textContent = 'Ступень 3–4';
        stageHint.textContent = 'Pooler + Partitioning' + (replicasNeeded > 0 ? ' + Replicas' : '');
        nodesNeedEl.textContent = `1 Primary${replicasNeeded > 0 ? ` + ${replicasNeeded} ${pluralRu(replicasNeeded, ['реплика', 'реплики', 'реплик'])}` : ''}`;
        nodesHintEl.textContent = 'Один Primary уверенно справляется';
      } else if (replicasNeeded > 0) {
        stageVal.textContent = 'Ступень 2–3';
        stageHint.textContent = 'Pooler + Read Replicas';
        nodesNeedEl.textContent = `1 Primary + ${replicasNeeded} ${pluralRu(replicasNeeded, ['реплика', 'реплики', 'реплик'])}`;
        nodesHintEl.textContent = 'Снимите чтения с Primary + кэш';
      } else if (conns > 300) {
        stageVal.textContent = 'Ступень 1–2';
        stageHint.textContent = 'Vertical + PgBouncer / Odyssey';
        nodesNeedEl.textContent = '1 Primary (+ HA standby)';
        nodesHintEl.textContent = 'Шардирование избыточно';
      } else {
        stageVal.textContent = 'Ступень 1';
        stageHint.textContent = 'Индексы + Vertical + Valkey';
        nodesNeedEl.textContent = '1 Primary (+ HA standby)';
        nodesHintEl.textContent = 'Минимальная операционная цена';
      }

      const singleScore = clamp(Math.round(98 - Math.max(0, primaryStress - 35) * 1.15 - (readRps > 28000 ? 28 : 0)), 8, 98);
      const replPartScore = clamp(Math.round(94 - Math.max(0, primaryStress - 65) * 1.25), 10, 96);
      const citusVitessScore = clamp(Math.round(45 + Math.min(50, primaryStress * 0.48) - (primaryStress < 45 ? 18 : 0)), 24, 96);
      const appShardScore = clamp(Math.round(35 + Math.min(55, primaryStress * 0.45) - (primaryStress < 60 ? 20 : 0)), 18, 92);

      const bars = [
        { name: 'Single Node + Pooler', score: singleScore },
        { name: 'Replicas + Partitioning', score: replPartScore },
        { name: 'Citus / Vitess', score: citusVitessScore },
        { name: 'App-level Sharding', score: appShardScore }
      ];

      barsEl.innerHTML = bars
        .map((b) => {
          const cls = b.score >= 72 ? 'bar-fill-ok' : b.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${b.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${b.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${b.score}/100</span>
            </div>`;
        })
        .join('');

      const poolNote =
        conns > 400
          ? ` При ${conns.toLocaleString('ru-RU')} соединениях пулер (PgBouncer/Odyssey) обязателен с первого дня.`
          : '';

      let verdict = '';
      if (needSharding) {
        verdict = `Одиночный Primary исчерпан (${writeTps.toLocaleString('ru-RU')} Write TPS, ${sizeTb.toFixed(1)} ТБ). Пора на <strong>Ступень 5 (~${shardsNeeded} ${pluralRu(shardsNeeded, ['шард', 'шарда', 'шардов'])})</strong>: для multi-tenant PostgreSQL смотрите на <strong>Citus</strong>, для глобального MySQL с онлайн-решардингом — на <strong>Vitess</strong>, а если нужен максимум контроля без прокси — на <strong>App Sharding с виртуальными бакетами</strong>.${poolNote}`;
      } else if (sizeTb >= 1.5 || replicasNeeded > 0) {
        verdict = `Шардировать ещё <strong>рано</strong>: нагрузка на запись (${writeLoadPct}% от одного сильного узла) спокойно укладывается в один Primary. Разгрузите ${readRps.toLocaleString('ru-RU')} Read RPS на ${Math.max(1, replicasNeeded)} ${pluralRu(Math.max(1, replicasNeeded), ['реплику', 'реплики', 'реплик'])} (плюс защита read-your-own-writes через sticky/LSN) и нарежьте крупные таблицы декларативным партиционированием.${poolNote}`;
      } else {
        verdict = `Один мощный Primary-узел легко держит этот профиль без шардирования и даже без сложных схем репликации чтения. Инвестируйте время в индексы, кэш Valkey и мониторинг <code>EXPLAIN (ANALYZE, BUFFERS)</code>.${poolNote}`;
      }
      verdictEl.innerHTML = verdict;
    }

    [readInput, writeInput, sizeInput, connInput].forEach((inp) => {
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
        readInput.value = p.read;
        writeInput.value = p.write;
        sizeInput.value = p.size;
        connInput.value = p.conn;
        updateSim();
      });
    });
    updateSim();

    /* 3. Tabs */
    const tabBtns = rootEl.querySelectorAll('#shardingTabsWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#shardingTabsWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#shardingTraps .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 5. Quiz (answers evenly spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Команда перевела PgBouncer в режим pool_mode = transaction, чтобы ужать 3 000 соединений до 80. Спустя час часть запросов начала падать с неожиданным часовым поясом и пропавшими временными таблицами. В чём причина?',
        options: [
          'В режиме transaction pooling серверное соединение возвращается в пул сразу после COMMIT, поэтому сессионные команды SET (без LOCAL) и обычные TEMP TABLE не сохраняются для следующего запроса того же клиента.',
          'PgBouncer в transaction mode запрещает выполнять SQL-команду SELECT.',
          'Транзакции в PgBouncer автоматически откатываются каждые 100 миллисекунд.',
          'В PostgreSQL нельзя использовать пулер при числе соединений больше 1 000.'
        ],
        answer: 0,
        explanation: 'Transaction pooling переиспользует один серверный коннект между разными клиентами на границе транзакций. Используйте SET LOCAL и ON COMMIT DROP внутри транзакции.'
      },
      {
        q: '2. После выноса GET-запросов на асинхронную Read Replica пользователи жалуются: сразу после редактирования профиля страница обновляется и показывает старое имя. Какое решение устраняет баг без перевода всех чтений обратно на Primary?',
        options: [
          'Увеличить размер shared_buffers на реплике в 4 раза.',
          'Передавать после записи позицию WAL LSN (или GTID) либо выставлять пользователю короткое sticky-окно на Primary (2–3 сек), а массовые чтения остальных пользователей оставить на репликах.',
          'Отключить WAL на Primary, чтобы реплика не тратила время на его чтение.',
          'Перевести все таблицы на тип UNLOGGED.'
        ],
        answer: 1,
        explanation: 'Sticky-окно на Primary или проверка LSN/GTID causality token гарантируют read-your-own-writes для автора изменения, сохраняя разгрузку чтений на репликах.'
      },
      {
        q: '3. Таблица events в PostgreSQL выросла до 2.4 ТБ, 95% запросов читают данные за последние 14 дней, а ежемесячная очистка DELETE WHERE created_at < now() - interval \'90 days\' вешает Autovacuum на 8 часов. Какой шаг по лестнице масштабирования даст максимальный эффект с минимальной сложностью?',
        options: [
          'Немедленно мигрировать всю систему на 16 шардов Vitess.',
          'Отключить Autovacuum на таблице events навсегда.',
          'Внедрить декларативное RANGE-партиционирование по created_at (по неделям или месяцам): горячие индексы поместятся в RAM, а удаление старых данных станет мгновенным DROP TABLE.',
          'Добавить 6 новых Read Replicas без изменения таблицы.'
        ],
        answer: 2,
        explanation: 'Партиционирование по времени решает обе проблемы на одном узле: рабочий набор (последние 14 дней) остаётся компактным в памяти, а DROP старой партиции не создаёт dead tuples и не грузит Autovacuum.'
      },
      {
        q: '4. Чем Vitess (VReplication) принципиально помогает при горизонтальном шардировании MySQL по сравнению с наивным шардированием в коде по формуле user_id % N?',
        options: [
          'Vitess полностью отменяет необходимость выбирать ключ шардирования.',
          'Vitess заменяет InnoDB на in-memory кэш Memcached.',
          'Vitess автоматически объединяет все шарды обратно в один физический файл.',
          'Vitess позволяет разрезать перегруженный шард на два в фоне через поток Binlog (VReplication), сверить данные и переключить трафик за миллисекунды без простоя и переписывания хэша в коде.'
        ],
        answer: 3,
        explanation: 'Онлайн-решардинг через VReplication — главная инженерная ценность Vitess, снимающая самую болезненную операцию шардированной БД.'
      },
      {
        q: '5. Вы проектируете B2B SaaS на PostgreSQL + Citus с таблицами tenants, users и invoices. Как правильно распределить таблицы, чтобы 99% транзакций и JOIN не уходили по сети между шардами?',
        options: [
          'Выбрать общий ключ colocation (tenant_id) для users и invoices, чтобы данные одного тенанта физически лежали на одном шарде, а мелкие общие справочники объявить Reference-таблицами.',
          'Шардировать users по email, а invoices по случайному UUID.',
          'Положить все таблицы на один координатор без распределения.',
          'Убрать все первичные ключи и использовать только кросс-шардовый 2PC.'
        ],
        answer: 0,
        explanation: 'Colocation по tenant_id гарантирует, что все данные одного клиента находятся на одном воркере: JOIN, внешние ключи и ACID-транзакции выполняются локально без сетевых пересылок.'
      },
      {
        q: '6. После запуска шардирования по tenant_id на 8 серверов нагрузка распределилась неравномерно: один крупнейший корпоративный клиент занимает 85% CPU на Шарде №3, а остальные 7 шардов загружены на 12%. Как называется эта проблема и каково стандартное решение?',
        options: [
          'Transaction ID Wraparound; решение — увеличить shared_buffers.',
          'Split-brain; решение — включить синхронную репликацию.',
          'Hot Shard / Celebrity skew; решение — выделить «киту» изолированный шард (tenant isolation в Citus/Vitess) либо использовать составной ключ / суб-шардирование для гигантских клиентов.',
          'Write Skew; решение — переключить уровень изоляции на Read Uncommitted.'
        ],
        answer: 2,
        explanation: 'Неравномерность размеров клиентов (Zipf-распределение) — классическая ловушка шардирования по tenant_id. В Citus для этого есть встроенная функция isolate_tenant_to_new_shard.'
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
