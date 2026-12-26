window.DB_LESSONS['41-cdc-debezium-and-outbox'] = {
  lead: 'Как только в системе появляется вторая база — поиск, аналитика, векторный индекс или кэш — возникает проблема синхронизации. Прямая двойная запись из приложения гарантированно приводит к расхождению данных. Разбираем Transactional Outbox, чтение WAL через Debezium, ловушку переполненного replication slot и регулярную сверку расхождений.',
  html: `
    <section class="lesson-section">
      <h2 id="dual-write-failure">Почему двойная запись из кода (Dual-Write) всегда ломается</h2>
      <p>Самый естественный код, который пишет разработчик при появлении OpenSearch, ClickHouse или Qdrant рядом с PostgreSQL, выглядит так: сначала <code>COMMIT</code> в Postgres, следующей строкой HTTP-запрос на запись во вторую базу (или публикация события в Kafka). Этот шаблон называется <strong>Dual-Write</strong>, и на масштабе продакшена у него три неустранимых дефекта:</p>
      <ul>
        <li><strong>Частичный отказ (crash between writes):</strong> Postgres подтвердил заказ, но через 2 миллисекунды под приложения получил OOMKill, сетевой таймаут или деплой. Событие во вторую базу так и не ушло. Товар есть в OLTP, но навсегда пропал из поиска.</li>
        <li><strong>Гонка порядка (race condition):</strong> запрос А обновил цену товара на 1000 ₽, запрос Б через 5 мс — на 1200 ₽. В Postgres транзакции легли в порядке А → Б (итого 1200 ₽), но сетевые пакеты во вторую базу дошли в обратном порядке Б → А. Теперь в поиске висит старая цена 1000 ₽, пока товар кто-то снова не отредактирует.</li>
        <li><strong>Почему не спасает распределённый 2PC (XA):</strong> двухфазный коммит между разнородными СУБД вроде PostgreSQL и Elasticsearch либо вообще не поддерживается, либо превращает недоступность вторичного поискового кластера в остановку приёма платежей в основном OLTP.</li>
      </ul>
      <p>Выход — сделать <strong>единственный источник записи (Single Source of Truth)</strong> и выводить изменения во вторичные хранилища асинхронно из уже зафиксированной транзакции. На практике это решается двумя способами: <strong>Transactional Outbox</strong> и <strong>Log-based CDC (Debezium)</strong>. Кликните по элементам конвейера ниже, чтобы разобрать каждый шаг и его точки отказа.</p>

      <div class="widget-card" id="cdcArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Надёжный конвейер синхронизации: Outbox → WAL → Debezium → Consumer</div>
            <div class="widget-subtitle">Кликните по любому узлу, чтобы увидеть гарантии доставки, порядок событий и главные риски</div>
          </div>
          <span class="badge badge-cobalt">CDC &amp; Outbox Pipeline</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 246" role="img" aria-label="Конвейер синхронизации баз через Transactional Outbox, WAL, логический слот, Debezium, Kafka и идемпотентный консьюмер">
              <defs>
                <marker id="cdcArrow41" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="240" height="218" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">ИСТОЧНИК (POSTGRES / MYSQL)</text>

              <rect x="272" y="14" width="222" height="218" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="286" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">ТРАНСПОРТ CDC</text>

              <rect x="512" y="14" width="254" height="218" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="526" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">ПРИЁМНИКИ И СВЕРКА</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="134" y1="112" x2="134" y2="144" marker-end="url(#cdcArrow41)" />
                <line class="svg-arrow" x1="240" y1="176" x2="286" y2="84" marker-end="url(#cdcArrow41)" />
                <line class="svg-arrow" x1="383" y1="114" x2="383" y2="144" marker-end="url(#cdcArrow41)" />
                <line class="svg-arrow" x1="480" y1="176" x2="528" y2="84" marker-end="url(#cdcArrow41)" />
                <line class="svg-arrow" x1="639" y1="114" x2="639" y2="144" marker-end="url(#cdcArrow41)" />
              </g>

              <g class="svg-node active" data-node="outbox" tabindex="0">
                <rect x="28" y="50" width="212" height="62" rx="10" />
                <text class="node-label" x="134" y="77" text-anchor="middle">1 TX: Таблица + Outbox</text>
                <text class="node-sub" x="134" y="96" text-anchor="middle">атомарный COMMIT</text>
              </g>

              <g class="svg-node" data-node="walSlot" tabindex="0">
                <rect x="28" y="146" width="212" height="62" rx="10" />
                <text class="node-label" x="134" y="173" text-anchor="middle">WAL + Replication Slot</text>
                <text class="node-sub" x="134" y="192" text-anchor="middle">pgoutput / MySQL binlog</text>
              </g>

              <g class="svg-node" data-node="debezium" tabindex="0">
                <rect x="288" y="50" width="190" height="62" rx="10" />
                <text class="node-label" x="383" y="77" text-anchor="middle">Debezium Connector</text>
                <text class="node-sub" x="383" y="96" text-anchor="middle">Outbox Router SMT · LSN</text>
              </g>

              <g class="svg-node" data-node="broker" tabindex="0">
                <rect x="288" y="146" width="190" height="62" rx="10" />
                <text class="node-label" x="383" y="173" text-anchor="middle">Kafka / Redpanda</text>
                <text class="node-sub" x="383" y="192" text-anchor="middle">ключ = aggregate_id</text>
              </g>

              <g class="svg-node" data-node="consumer" tabindex="0">
                <rect x="530" y="50" width="218" height="62" rx="10" />
                <text class="node-label" x="639" y="77" text-anchor="middle">Idempotent Consumer</text>
                <text class="node-sub" x="639" y="96" text-anchor="middle">at-least-once · версия / LSN</text>
              </g>

              <g class="svg-node" data-node="reconcile" tabindex="0">
                <rect x="530" y="146" width="218" height="62" rx="10" />
                <text class="node-label" x="639" y="173" text-anchor="middle">Reconciliation (Сверка)</text>
                <text class="node-sub" x="639" y="192" text-anchor="middle">контроль дрейфа и починка</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="cdcInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="outbox-vs-cdc">Outbox (Polling), Outbox + Debezium и Direct Table CDC</h2>
      <p>Инженеры часто противопоставляют Outbox и Debezium, хотя на деле они отлично сочетаются. Разница лежит в двух осях: <strong>как мы достаём изменения из БД</strong> (SQL-опрос таблицы или чтение журнала WAL/Binlog) и <strong>какой контракт публикуем наружу</strong> (явное доменное событие из таблицы <code>outbox</code> или сырой снимок внутренней таблицы).</p>

      <div class="widget-card" id="cdcPatternTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Сравнение четырёх паттернов синхронизации БД</div>
            <div class="widget-subtitle">От опасного Dual-Write до зрелого Outbox + Log-based CDC</div>
          </div>
          <span class="badge badge-violet">4 паттерна</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="dual">Dual-Write (антипаттерн)</button>
            <button type="button" class="tab-btn" data-tab="poll">Outbox + Polling</button>
            <button type="button" class="tab-btn" data-tab="outboxcdc">Outbox + Debezium (WAL)</button>
            <button type="button" class="tab-btn" data-tab="directcdc">Direct Table CDC</button>
          </div>

          <div class="tab-panel active" data-panel="dual">
            <p><strong>Механика:</strong> код сервиса пишет в БД №1 и сразу делает запрос в БД №2 или Kafka.</p>
            <p><strong>Вердикт:</strong> допустим только для некритичного кэша с коротким TTL (инвалидация Valkey), где потеря одного события самоизлечивается за 60 секунд. Для поиска, аналитики выручки, биллинга и прав доступа RAG приводит к тихому и необратимому расхождению данных.</p>
          </div>

          <div class="tab-panel" data-panel="poll">
            <p><strong>Механика:</strong> бизнес-изменение и строка в таблице <code>outbox_events</code> пишутся в одной транзакции. Фоновый воркер каждые 100–500 мс читает батч через <code>FOR UPDATE SKIP LOCKED</code>, отправляет в брокер/приёмник и помечает отправленным (или удаляет).</p>
            <p><strong>Плюсы:</strong> нет Kafka Connect и Debezium, нет риска переполнения WAL из-за логического слота, просто отлаживать обычным SQL.</p>
            <p><strong>Ограничения:</strong> создаёт дополнительную нагрузку на чтение/VACUUM таблицы outbox; комфортный потолок — примерно 1–5 тыс. событий/сек. Обязательно партиционируйте outbox по дням и чистите через <code>DROP TABLE</code> вместо массового <code>DELETE</code>.</p>
          </div>

          <div class="tab-panel" data-panel="outboxcdc">
            <p><strong>Механика:</strong> приложение по-прежнему пишет явное доменное событие в таблицу <code>outbox_events</code> внутри транзакции, но вместо polling-воркера Debezium читает <code>INSERT</code> напрямую из журнала WAL (<code>pgoutput</code>) и маршрутизирует события в топики Kafka через Outbox Event Router SMT.</p>
            <p><strong>Плюсы:</strong> латентность 10–50 мс, нулевая нагрузка SELECT на таблицу outbox, чистый доменный контракт (внутренние таблицы можно спокойно рефакторить без поломки потребителей). В Postgres 14+ можно даже писать в outbox и сразу удалять строку внутри той же или следующей транзакции — WAL всё равно доставит запись.</p>
            <p><strong>Цена:</strong> нужно эксплуатировать Debezium + Kafka Connect и строго мониторить replication slot.</p>
          </div>

          <div class="tab-panel" data-panel="directcdc">
            <p><strong>Механика:</strong> Debezium (или PeerDB / ClickPipes) подписывается напрямую на бизнес-таблицы (<code>orders</code>, <code>users</code>) через WAL/Binlog и реплицирует каждую строку «как есть» в ClickHouse, Iceberg или DWH.</p>
            <p><strong>Плюсы:</strong> не нужно менять код легаси-сервиса и дописывать outbox; идеально для выгрузки сырых таблиц в аналитический контур (ELT в ClickHouse/Snowflake/Iceberg).</p>
            <p><strong>Риски:</strong> жёсткая сцепка по схеме (переименование колонки в OLTP ломает потребителей), отсутствие бизнес-контекста (по сырому <code>UPDATE status='cancelled'</code> непонятно, отменил клиент или антифрод) и тяжёлый первоначальный снапшот огромных таблиц.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="wal-slot-trap">Главная операционная авария CDC: забытый Replication Slot</h2>
      <p>В PostgreSQL логическая репликация (<code>wal_level = logical</code>) опирается на <strong>replication slot</strong>. Слот хранит позицию (LSN), до которой внешний потребитель (Debezium) подтвердил чтение журнала. Пока Debezium не пришлёт подтверждение нового LSN, PostgreSQL <strong>не имеет права удалять или переиспользовать старые сегменты WAL</strong>.</p>
      <p>Типичный сценарий ночного инцидента: в пятницу вечером упал коннектор Debezium (или сменили пароль пользователя репликации, или коннектор выключили на стейджинге и забыли удалить слот). Суббота и воскресенье проходят под обычным трафиком, WAL копится по 15–40 ГБ в час, и в воскресенье днём диск с <code>pg_wal</code> заполняется на 100%. <strong>Основная OLTP-база падает в panic и полностью останавливает запись.</strong></p>
      <p>В MySQL с Binlog ситуация чуть мягче (<code>binlog_expire_logs_seconds</code> сам удаляет старые логи, поэтому мастер не упадёт, но отстающий Debezium потеряет позицию и потребует полного переснапшота). В PostgreSQL обязательны три защитных барьера:</p>
      <ol>
        <li><strong><code>max_slot_wal_keep_size</code> (PG 13+):</strong> жёсткий потолок (например, <code>50GB</code>), после которого Postgres принудительно инвалидирует мёртвый слот и освобождает диск, спасая основную БД от падения.</li>
        <li><strong>Алерт на <code>pg_wal_lsn_diff(pg_current_wal_lsn(), confirmed_flush_lsn)</code>:</strong> будит дежурного при отставании слота больше 5–10 ГБ (задолго до потолка диска).</li>
        <li><strong>Heartbeat-таблица Debezium:</strong> в тихой базе (или при репликации редко обновляемой таблицы) продвигает <code>confirmed_flush_lsn</code> раз в минуту, чтобы слот не держал старые WAL от других активных таблиц того же инстанса.</li>
      </ol>
    </section>

    <section class="lesson-section">
      <h2 id="wal-simulator">Симулятор WAL-слота и отказоустойчивости CDC</h2>
      <p>Посмотрите, за сколько часов упавший коннектор Debezium забьёт диск основной базы, как спасёт <code>max_slot_wal_keep_size</code> и сколько времени займёт разбор накопленного лага после восстановления.</p>

      <div class="widget-card" id="cdcSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор переполнения WAL-слота и восстановления CDC</div>
            <div class="widget-subtitle">Оценка риска падения PostgreSQL при остановке Debezium и подбор max_slot_wal_keep_size</div>
          </div>
          <span class="badge badge-accent">WAL Slot Safety Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="cdcPresets">
            <button type="button" class="preset-btn active" data-preset="normal">Штатная работа (краткий сбой 2ч)</button>
            <button type="button" class="preset-btn" data-preset="weekend">Упал Debezium на выходные (36ч)</button>
            <button type="button" class="preset-btn" data-preset="highwrite">Высокая запись (60 ГБ/ч WAL)</button>
            <button type="button" class="preset-btn" data-preset="safe">С защитой max_slot_wal_keep_size</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Скорость генерации WAL в Postgres (ГБ/час)</span>
                <span class="calc-field-val" id="walRateVal">12 ГБ/ч</span>
              </span>
              <input type="range" id="walRateInput" min="1" max="100" step="1" value="12" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Время простоя Debezium / консьюмера (часов)</span>
                <span class="calc-field-val" id="downtimeVal">2 часа</span>
              </span>
              <input type="range" id="downtimeInput" min="1" max="72" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Свободное место на диске под pg_wal (ГБ)</span>
                <span class="calc-field-val" id="walDiskVal">200 ГБ</span>
              </span>
              <input type="range" id="walDiskInput" min="40" max="1000" step="20" value="200" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Лимит max_slot_wal_keep_size (0 = без лимита)</span>
                <span class="calc-field-val" id="walLimitVal">120 ГБ</span>
              </span>
              <input type="range" id="walLimitInput" min="0" max="500" step="20" value="120" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Накопленный WAL за простой</div>
              <div class="metric-value" id="walAccumVal">24 ГБ</div>
              <div class="metric-hint" id="walAccumHint">12% свободного диска</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Время до 100% диска</div>
              <div class="metric-value" id="walTtfVal">16.7 ч</div>
              <div class="metric-hint" id="walTtfHint">Без учёта лимита слота</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Исход для основной БД</div>
              <div class="metric-value" id="walStatusVal">Безопасно</div>
              <div class="metric-hint" id="walStatusHint">Штатное дочитывание</div>
            </div>
          </div>

          <div class="bar-rows" id="cdcBars"></div>
          <div class="calc-verdict" id="cdcVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="idempotency-reconciliation">Идемпотентность и Reconciliation: доверяй, но сверяй</h2>
      <p>Любой надёжный CDC-конвейер даёт гарантию <strong>at-least-once</strong> (минимум один раз). При перезапуске Debezium, ребалансировке партиций Kafka или сетевом сбое при коммите оффсета одно и то же событие прилетит в консьюмер дважды или трижды. Поэтому приёмник обязан быть <strong>идемпотентным</strong>:</p>
      <ul>
        <li><strong>Upsert по стабильному ключу + защита от старых версий:</strong> в OpenSearch или Qdrant передавайте монотонный номер версии (<code>version</code> или <code>updated_at + lsn</code>) и применяйте обновление только если <code>incoming_version &gt;= stored_version</code>. Это защищает от отката состояния при реплее старого события.</li>
        <li><strong>ClickHouse:</strong> используйте <code>ReplacingMergeTree(ver)</code>, где дубликат с тем же ключом и версией схлопнется при фоновом слиянии (а для точных отчётов учитывайте <code>FINAL</code> или дедупликацию в запросе).</li>
        <li><strong>Обязательная сверка (Reconciliation):</strong> даже безупречный конвейер ломается из-за багов сериализации, ручных SQL-правок или пропущенного tombstone. В зрелых системах раз в сутки или раз в час крутится лёгкая джоба сверки: сравнивает агрегатные контрольные суммы (<code>COUNT</code>, <code>SUM</code>, <code>hash_agg</code> по окнам времени) между источником и приёмником и точечно перевыкладывает расходящиеся ID.</li>
      </ul>

      <div class="callout callout-note">
        <div class="callout-title">Дешёвый трюк с ключом партиционирования Kafka</div>
        <p>Чтобы события одной сущности (например, заказа <code>order_id = 9182</code>) всегда приходили в консьюмер строго в том порядке, в котором они закоммитились в Postgres, задавайте <code>aggregate_id</code> ключом сообщения Kafka. Порядок внутри одной партиции Kafka гарантирован, а разные заказы обрабатываются параллельно.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев по CDC и Outbox</h2>
      <p>Разберите шесть практических отказов при склейке нескольких баз данных.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит точек расхождения в вашем проекте</div>
        <p>Найдите в кодовой базе своего проекта место, где сервис обновляет данные сразу в двух местах (например, Postgres + Kafka, Postgres + Elastic или MySQL + Redis). Запишите в заметки: (1) что произойдёт, если под упадёт ровно между двумя вызовами; (2) включён ли у ваших логических слотов <code>max_slot_wal_keep_size</code> и алерт на отставание LSN; (3) есть ли скрипт сверки расхождений между источником и производной БД.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Debezium Architecture Documentation (PostgreSQL &amp; MySQL Connectors)</strong> — логическая репликация <code>pgoutput</code>, Outbox Event Router SMT, heartbeat и снапшоты.</li>
        <li><strong>Chris Richardson — «Microservices Patterns»: Transactional Outbox</strong> — разбор атомарной публикации событий и идемпотентных потребителей.</li>
        <li><strong>Martin Kleppmann — «Turning the Database Inside-Out»</strong> — фундаментальный доклад о журнале изменений как основе для производных индексов, кэшей и аналитики.</li>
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

    /* 1. Interactive CDC Pipeline Diagram */
    const cdcNodes = {
      outbox: {
        title: 'Атомарная запись: Бизнес-таблица + Outbox',
        badge: 'Единый COMMIT',
        desc: 'Изменение заказа и вставка доменного события в таблицу outbox_events выполняются в одной локальной ACID-транзакции PostgreSQL. Либо сохраняются оба, либо откатываются оба.',
        leftLabel: 'Что решает',
        leftVal: 'Полностью устраняет проблему падения сервиса между записью в БД и отправкой события в брокер.',
        rightLabel: 'Гигиена таблицы Outbox',
        rightVal: 'При использовании Debezium запись можно удалять сразу после вставки или держать суточные партиции с быстрым DROP TABLE.'
      },
      walSlot: {
        title: 'WAL и Logical Replication Slot (pgoutput)',
        badge: 'Опасная зона диска',
        desc: 'PostgreSQL декодирует уже записанный WAL в поток логических изменений (INSERT/UPDATE/DELETE) строго в порядке коммитов. Слот запоминает подтверждённый LSN и удерживает все последующие сегменты WAL на диске.',
        leftLabel: 'Обязательная защита',
        leftVal: 'max_slot_wal_keep_size + алерт на размер лага слота + heartbeat-таблица для редких таблиц.',
        rightLabel: 'Нюанс UPDATE/DELETE',
        rightVal: 'Для получения старых значений колонок при UPDATE/DELETE в Direct CDC требуется REPLICA IDENTITY FULL (увеличивает объём WAL).'
      },
      debezium: {
        title: 'Debezium Connector + Outbox Router SMT',
        badge: 'Log-based CDC',
        desc: 'Читает поток из слота репликации без нагрузки SELECT на таблицы, разворачивает JSON-конверт из таблицы outbox с помощью Outbox Event Router и отправляет чистое событие в целевой топик.',
        leftLabel: 'Начальный снапшот',
        leftVal: 'Для Outbox начальный снапшот почти не нужен; для Direct CDC на терабайтной таблице используйте инкрементальный снапшот (chunked), чтобы не держать долгую транзакцию.',
        rightLabel: 'Гарантия доставки',
        rightVal: 'At-least-once: после рестарта коннектора последние несколько сообщений могут уйти повторно.'
      },
      broker: {
        title: 'Kafka / Redpanda как буфер и лог событий',
        badge: 'Ordering by Key',
        desc: 'Развязывает скорость записи в OLTP от скорости индексации в OpenSearch, ClickHouse или Qdrant. Если поиск лёг на 30 минут, события спокойно копятся в брокере, а не тормозят транзакции и не держат WAL-слот Postgres.',
        leftLabel: 'Сохранение порядка',
        leftVal: 'Ключ партиционирования = ID сущности (order_id / doc_id) гарантирует строгий порядок обновлений одного объекта.',
        rightLabel: 'Когда брокер не нужен',
        rightVal: 'Если приёмник один (например, только ClickHouse) и поток умеренный, иногда достаточно прямой связки PeerDB/ClickPipes или простого Outbox-воркера.'
      },
      consumer: {
        title: 'Идемпотентный Consumer и защита версий',
        badge: 'At-least-once → Safe',
        desc: 'Применяет батчами изменения во вторую БД. При получении дубликата результат не портится, а при получении более старой версии события (меньший version/LSN) запись игнорируется.',
        leftLabel: 'Оптимизация записи',
        leftVal: 'В ClickHouse и OpenSearch консьюмер собирает микробатчи (например, по 1000 событий или раз в 1 секунду), снижая нагрузку в десятки раз.',
        rightLabel: 'Обработка ядовитых сообщений',
        rightVal: 'Ошибки парсинга уходят в Dead-Letter Queue (DLQ) с алертом, а не вешают всю партицию в бесконечном цикле.'
      },
      reconcile: {
        title: 'Reconciliation: регулярная сверка расхождений',
        badge: 'Страховка данных',
        desc: 'Фоновая джоба периодически сверяет контрольные агрегаты (число строк, суммы, хэши ID за последний час/сутки) между OLTP и вторичными базами, автоматически перевыкладывая найденные расхождения.',
        leftLabel: 'Зачем при наличии CDC',
        leftVal: 'Ловит человеческие ошибки, баги маппинга, ручные фиксы в БД и сбои при переснапшоте.',
        rightLabel: 'Принцип проектирования',
        rightVal: 'Любая вторичная БД (поиск, вектор, витрина) должна иметь проверенный регламент полной пересборки из источника правды.'
      }
    };

    const inspectorEl = rootEl.querySelector('#cdcInspector');
    const svgNodes = rootEl.querySelectorAll('#cdcArchWidget .svg-node');

    function selectCdcNode(key) {
      const item = cdcNodes[key] || cdcNodes.outbox;
      svgNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === key));
      inspectorEl.innerHTML = `
        <div class="inspector-head">
          <div class="inspector-title">${item.title}</div>
          <span class="badge badge-accent">${item.badge}</span>
        </div>
        <p style="margin: 0;">${item.desc}</p>
        <div class="inspector-grid">
          <div class="inspector-cell">
            <div class="inspector-cell-label">${item.leftLabel}</div>
            <div>${item.leftVal}</div>
          </div>
          <div class="inspector-cell">
            <div class="inspector-cell-label">${item.rightLabel}</div>
            <div>${item.rightVal}</div>
          </div>
        </div>
      `;
    }

    svgNodes.forEach((node) => {
      node.addEventListener('click', () => selectCdcNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectCdcNode(node.dataset.node);
        }
      });
    });
    selectCdcNode('outbox');

    /* 2. Pattern Tabs */
    const tabBtns = rootEl.querySelectorAll('#cdcPatternTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#cdcPatternTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 3. WAL Slot Safety Simulator */
    const presets = {
      normal: { rate: 12, down: 2, disk: 200, limit: 120 },
      weekend: { rate: 15, down: 36, disk: 240, limit: 0 },
      highwrite: { rate: 60, down: 8, disk: 300, limit: 0 },
      safe: { rate: 30, down: 18, disk: 320, limit: 180 }
    };

    const rateInput = rootEl.querySelector('#walRateInput');
    const downInput = rootEl.querySelector('#downtimeInput');
    const diskInput = rootEl.querySelector('#walDiskInput');
    const limitInput = rootEl.querySelector('#walLimitInput');

    const rateVal = rootEl.querySelector('#walRateVal');
    const downVal = rootEl.querySelector('#downtimeVal');
    const diskVal = rootEl.querySelector('#walDiskVal');
    const limitVal = rootEl.querySelector('#walLimitVal');

    const accumVal = rootEl.querySelector('#walAccumVal');
    const accumHint = rootEl.querySelector('#walAccumHint');
    const ttfVal = rootEl.querySelector('#walTtfVal');
    const ttfHint = rootEl.querySelector('#walTtfHint');
    const statusVal = rootEl.querySelector('#walStatusVal');
    const statusHint = rootEl.querySelector('#walStatusHint');
    const barsEl = rootEl.querySelector('#cdcBars');
    const verdictEl = rootEl.querySelector('#cdcVerdict');
    const presetBtns = rootEl.querySelectorAll('#cdcPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateWalSim() {
      const rate = Number(rateInput.value); // GB/h
      const down = Number(downInput.value); // hours
      const disk = Number(diskInput.value); // GB free
      const limit = Number(limitInput.value); // GB (0 = unlimited)

      rateVal.textContent = `${rate} ГБ/ч`;
      downVal.textContent = `${down} ${pluralRu(down, ['час', 'часа', 'часов'])}`;
      diskVal.textContent = `${disk} ГБ`;
      limitVal.textContent = limit === 0 ? 'Не задан (∞)' : `${limit} ГБ`;

      const rawAccumGb = rate * down;
      const effectiveWalGb = limit > 0 ? Math.min(rawAccumGb, limit) : rawAccumGb;
      const diskUsedPct = Math.round((effectiveWalGb / disk) * 100);
      const ttfHours = disk / rate;

      accumVal.textContent = `${rawAccumGb} ГБ`;
      accumHint.textContent =
        limit > 0 && rawAccumGb > limit
          ? `Усечено лимитом до ${limit} ГБ (${Math.min(100, diskUsedPct)}% диска)`
          : `${Math.min(100, diskUsedPct)}% от свободного места`;

      ttfVal.textContent = `${ttfHours.toFixed(1)} ч`;
      ttfHint.textContent =
        limit > 0 && limit < disk
          ? `Слот сбросится через ${(limit / rate).toFixed(1)} ч (до заполнения диска)`
          : 'Без лимита Postgres упадёт на этом рубеже';

      const slotInvalidated = limit > 0 && rawAccumGb > limit && limit < disk;
      const dbCrashed = (limit === 0 && rawAccumGb >= disk) || (limit >= disk && rawAccumGb >= disk);
      const warningZone = !dbCrashed && !slotInvalidated && diskUsedPct >= 70;

      if (dbCrashed) {
        statusVal.textContent = 'ПАДЕНИЕ БД';
        statusHint.textContent = 'pg_wal забил диск на 100%';
      } else if (slotInvalidated) {
        statusVal.textContent = 'БД спасена';
        statusHint.textContent = 'Слот инвалидирован, нужен реснапшот';
      } else if (warningZone) {
        statusVal.textContent = 'Опасно';
        statusHint.textContent = 'Близко к переполнению диска';
      } else {
        statusVal.textContent = 'Безопасно';
        statusHint.textContent = 'Debezium штатно догонит лаг';
      }

      // Catch-up speed ~ 2.5x normal rate if not invalidated
      const catchupHours = (rawAccumGb / (rate * 2.5)).toFixed(1);
      const diskBarPct = clamp(diskUsedPct, 3, 100);
      const safetyScore = dbCrashed ? 10 : slotInvalidated ? 65 : warningZone ? 48 : 94;
      const recLimit = Math.max(20, Math.round((disk * 0.65) / 20) * 20);

      const rows = [
        {
          name: 'Заполнение диска pg_wal',
          pct: diskBarPct,
          cls: diskBarPct >= 90 ? 'bar-fill-bad' : diskBarPct >= 65 ? 'bar-fill-warn' : 'bar-fill-ok',
          label: `${Math.min(100, diskUsedPct)}% (${Math.min(disk, effectiveWalGb)} / ${disk} ГБ)`
        },
        {
          name: 'Защищённость основной БД',
          pct: safetyScore,
          cls: safetyScore >= 70 ? 'bar-fill-ok' : safetyScore >= 45 ? 'bar-fill-warn' : 'bar-fill-bad',
          label: `${safetyScore}/100`
        }
      ];

      barsEl.innerHTML = rows
        .map(
          (r) => `
          <div class="bar-row">
            <strong>${r.name}</strong>
            <div class="bar-track"><div class="bar-fill ${r.cls}" style="width: ${r.pct}%"></div></div>
            <span class="mono" style="text-align: right; color: var(--text-secondary);">${r.label}</span>
          </div>
        `
        )
        .join('');

      let verdict = '';
      if (dbCrashed) {
        verdict = `<strong>Авария OLTP:</strong> за ${down} ${pluralRu(down, ['час', 'часа', 'часов'])} накопилось ${rawAccumGb} ГБ WAL при свободном диске ${disk} ГБ. Без корректного <code>max_slot_wal_keep_size</code> PostgreSQL остановится через <strong>${ttfHours.toFixed(1)} ч</strong>. Задайте <code>max_slot_wal_keep_size = '${recLimit}GB'</code> и алерт на лаг от ${Math.round(recLimit * 0.3)} ГБ.`;
      } else if (slotInvalidated) {
        verdict = `<strong>Сработала страховка:</strong> на отметке ${limit} ГБ Postgres принудительно инвалидировал слот и очистил старый WAL. Основной OLTP продолжил работать без простоя! После починки Debezium потребуется пересоздать слот и выполнить инкрементальный снапшот или сверку за окно простоя.`;
      } else if (warningZone) {
        verdict = `<strong>Пограничный режим:</strong> диск под WAL занят на ${diskUsedPct}%. Рекомендуем выставить <code>max_slot_wal_keep_size = '${recLimit}GB'</code> (около 65% свободного пространства), чтобы ночной сбой коннектора не положил основную БД. После старта Debezium догонит лаг примерно за ${catchupHours} ч.`;
      } else {
        verdict = `<strong>Штатный запас:</strong> накоплено ${rawAccumGb} ГБ WAL (${diskUsedPct}% диска). После возвращения Debezium поток догонит актуальный LSN ориентировочно за <strong>${catchupHours} ч</strong> без переснапшота.${limit === 0 ? ` Обязательно задайте <code>max_slot_wal_keep_size = '${recLimit}GB'</code> — сейчас лимит отключён.` : ''}`;
      }

      verdictEl.innerHTML = verdict;
    }

    [rateInput, downInput, diskInput, limitInput].forEach((inp) => {
      inp.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateWalSim();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        rateInput.value = p.rate;
        downInput.value = p.down;
        diskInput.value = p.disk;
        limitInput.value = p.limit;
        updateWalSim();
      });
    });
    updateWalSim();

    /* 4. Quiz (6 questions, answers evenly spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Сервис оформления заказов делает COMMIT в PostgreSQL, а следующей строкой публикует событие в Kafka, из которого ClickHouse строит финансовые отчёты. В конце месяца выручка в ClickHouse оказалась меньше на 0.4%. В чём наиболее вероятная причина?',
        options: [
          'ClickHouse случайно округляет числа типа Decimal.',
          'Антипаттерн Dual-Write: часть подов упала или получила сетевой таймаут между COMMIT в Postgres и отправкой в Kafka, и события потерялись навсегда.',
          'В Kafka нельзя отправлять сообщения из PostgreSQL.',
          'Не включён индекс BRIN на таблице заказов.'
        ],
        answer: 1,
        explanation: 'Двойная запись без Transactional Outbox или Log-based CDC неизбежно теряет события при сбоях между двумя операциями.'
      },
      {
        q: '2. Почему в зрелых системах часто комбинируют Transactional Outbox И Debezium (чтение таблицы outbox через WAL), а не подписываются Debezium напрямую на внутренние таблицы сервиса?',
        options: [
          'Потому что Outbox задаёт стабильный доменный контракт события (внутренние таблицы можно рефакторить без поломки потребителей), а Debezium забирает его из WAL без polling-нагрузки на БД.',
          'Потому что Debezium технически не умеет читать обычные таблицы PostgreSQL.',
          'Потому что это отключает необходимость в идемпотентности на стороне консьюмера.',
          'Потому что Outbox полностью освобождает от мониторинга replication slot.'
        ],
        answer: 0,
        explanation: 'Outbox изолирует внешний контракт событий от внутренней реляционной схемы, а чтение через WAL снимает лишние SELECT-запросы и даёт низкую задержку.'
      },
      {
        q: '3. В PostgreSQL подняли логическую репликацию для Debezium, а на выходных коннектор завис из-за истекшего сертификата Kafka. Какая настройка спасёт основную OLTP-базу от остановки из-за переполнения диска pg_wal?',
        options: [
          'Выключение autovacuum.',
          'Увеличение shared_buffers до 90% RAM.',
          'Задание max_slot_wal_keep_size ниже объёма свободного диска плюс алерт на рост отставания confirmed_flush_lsn.',
          'Смена уровня изоляции на Serializable.'
        ],
        answer: 2,
        explanation: 'max_slot_wal_keep_size гарантирует, что Postgres пожертвует зависшим слотом вместо того, чтобы забить диск WAL и уронить основную транзакционную БД.'
      },
      {
        q: '4. В БД на 100 таблиц Debezium слушает только одну редко обновляемую таблицу справочников, но при этом объём pg_wal на диске продолжает расти на десятки гигабайт в день из-за других активных таблиц. Как починить слот?',
        options: [
          'Перезапускать PostgreSQL каждый час.',
          'Удалить все остальные 99 таблиц.',
          'Перевести базу в режим read-only.',
          'Включить heartbeat-таблицу в Debezium (heartbeat.interval.ms + heartbeat.action.query), чтобы слот регулярно продвигал confirmed_flush_lsn.'
        ],
        answer: 3,
        explanation: 'WAL общий на весь инстанс Postgres. Если отслеживаемая таблица молчит, confirmed_flush_lsn стоит на месте и удерживает WAL всех остальных таблиц. Heartbeat-записи раз в минуту двигают слот вперёд.'
      },
      {
        q: '5. Два обновления цены одного товара ушли в Kafka, но консьюмер перезапустился и обработал повторно более старое событие (at-least-once). Как защитить индекс OpenSearch от отката цены назад?',
        options: [
          'Передавать с событием монотонный номер версии (version или LSN) и применять запись только если incoming_version >= stored_version.',
          'Запретить консьюмеру перезапускаться.',
          'Хранить все события в одной партиции Kafka для всей компании без ключей.',
          'Перезаписывать весь индекс целиком при каждом изменении цены.'
        ],
        answer: 0,
        explanation: 'Идемпотентность с проверкой монотонной версии (optimistic versioning) защищает вторичную БД как от дубликатов, так и от запоздалых событий.'
      },
      {
        q: '6. Зачем нужна регулярная джоба сверки (Reconciliation), если команда уже внедрила Transactional Outbox и Debezium?',
        options: [
          'Чтобы полностью заменить Kafka и удалить Debezium.',
          'Чтобы увеличить нагрузку на диск для прогрева кэша.',
          'Чтобы находить и автоматически чинить тихий дрейф данных от багов сериализации, ручных SQL-правок, ошибок консьюмера или сбоев при переснапшоте.',
          'Чтобы сжимать WAL-файлы на лету.'
        ],
        answer: 2,
        explanation: 'CDC гарантирует доставку байтов, но не страхует от логических багов в маппере консьюмера, DLQ или ручных исправлений. Сверка агрегатов быстро выявляет и лечит расхождения.'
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
