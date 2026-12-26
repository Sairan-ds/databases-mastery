window.DB_LESSONS['40-just-use-postgres-vs-polyglot'] = {
  lead: 'У лозунга «Just Use Postgres for Everything» есть сильная инженерная основа и опасный предел. Считаем реальную стоимость добавления каждой новой БД в продакшен, разбираем, какие роли Postgres закрывает без боли, и проводим точную границу, где комбайн пора разбирать на 2–3 специализированных движка.',
  html: `
    <section class="lesson-section">
      <h2 id="polyglot-tax">Скрытый налог на вторую базу данных</h2>
      <p>На архитектурной доске добавление новой базы выглядит дёшево: один прямоугольник и стрелка «синхронизация». В реальной эксплуатации каждая дополнительная СУБД умножает поверхность отказов и съедает постоянную долю инженерного времени — то, что Дэн Маккинли в эссе «Choose Boring Technology» назвал расходом <strong>инновационных жетонов</strong>.</p>
      <p>Прежде чем подписывать RFC на «добавим ещё MongoDB, Neo4j и Elasticsearch рядом с Postgres», посмотрите на шесть скрытых статей расхода, которые приходят в комплекте с каждым новым движком. Кликните по блокам на схеме, чтобы увидеть реальную цену в часах команды и инцидентах.</p>

      <div class="widget-card" id="pgTaxWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Анатомия «налога на вторую БД» в продакшене</div>
            <div class="widget-subtitle">Кликните по любому компоненту, который появляется вместе со вторым хранилищем</div>
          </div>
          <span class="badge badge-cobalt">Operational TCO</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 256" role="img" aria-label="Шесть скрытых компонентов стоимости добавления второй базы данных">
              <defs>
                <marker id="pgTaxArrow40" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="210" y1="128" x2="274" y2="54" marker-end="url(#pgTaxArrow40)" />
                <line class="svg-arrow" x1="210" y1="128" x2="274" y2="128" marker-end="url(#pgTaxArrow40)" />
                <line class="svg-arrow" x1="210" y1="128" x2="274" y2="202" marker-end="url(#pgTaxArrow40)" />
                <line class="svg-arrow" x1="490" y1="54" x2="536" y2="54" marker-end="url(#pgTaxArrow40)" />
                <line class="svg-arrow" x1="490" y1="128" x2="536" y2="128" marker-end="url(#pgTaxArrow40)" />
                <line class="svg-arrow" x1="490" y1="202" x2="536" y2="202" marker-end="url(#pgTaxArrow40)" />
              </g>

              <g class="svg-node active" data-node="newdb" tabindex="0">
                <rect x="24" y="84" width="186" height="88" rx="12" />
                <text class="node-label" x="117" y="122" text-anchor="middle">+1 новая СУБД</text>
                <text class="node-sub" x="117" y="142" text-anchor="middle">кажется «1 строкой</text>
                <text class="node-sub" x="117" y="156" text-anchor="middle">в docker-compose»</text>
              </g>

              <g class="svg-node" data-node="sync" tabindex="0">
                <rect x="276" y="24" width="214" height="60" rx="10" />
                <text class="node-label" x="383" y="50" text-anchor="middle">Синхронизация (CDC/Outbox)</text>
                <text class="node-sub" x="383" y="68" text-anchor="middle">контракты · лаг · дедуп</text>
              </g>

              <g class="svg-node" data-node="backup" tabindex="0">
                <rect x="276" y="98" width="214" height="60" rx="10" />
                <text class="node-label" x="383" y="124" text-anchor="middle">Бэкапы, PITR и апгрейды</text>
                <text class="node-sub" x="383" y="142" text-anchor="middle">мажорные релизы · CVE</text>
              </g>

              <g class="svg-node" data-node="oncall" tabindex="0">
                <rect x="276" y="172" width="214" height="60" rx="10" />
                <text class="node-label" x="383" y="198" text-anchor="middle">Дежурство в 3 часа ночи</text>
                <text class="node-sub" x="383" y="216" text-anchor="middle">runbooks · алерты · bus factor</text>
              </g>

              <g class="svg-node" data-node="drift" tabindex="0">
                <rect x="538" y="24" width="218" height="60" rx="10" />
                <text class="node-label" x="647" y="50" text-anchor="middle">Расхождения (Data Drift)</text>
                <text class="node-sub" x="647" y="68" text-anchor="middle">ночная сверка и починка</text>
              </g>

              <g class="svg-node" data-node="sec" tabindex="0">
                <rect x="538" y="98" width="218" height="60" rx="10" />
                <text class="node-label" x="647" y="124" text-anchor="middle">Сеть, IAM, аудит, PII</text>
                <text class="node-sub" x="647" y="142" text-anchor="middle">ротация секретов · GDPR</text>
              </g>

              <g class="svg-node" data-node="hiring" tabindex="0">
                <rect x="538" y="172" width="218" height="60" rx="10" />
                <text class="node-label" x="647" y="198" text-anchor="middle">Локальный dev и CI</text>
                <text class="node-sub" x="647" y="216" text-anchor="middle">тесты · фикстуры · онбординг</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="pgTaxInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="postgres-superpowers">Что PostgreSQL уверенно закрывает сам (и где ломается)</h2>
      <p>Популярность подхода «Just Use Postgres» держится на том, что PostgreSQL давно перестал быть только таблицами с внешними ключами. Благодаря модульной архитектуре расширений один кластер Postgres способен закрывать сразу пять смежных задач — до чёткого количественного порога. Переключайте вкладки, чтобы увидеть реальный предел каждой роли.</p>

      <div class="widget-card" id="pgExtensionsTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Пять ролей PostgreSQL: где хватает, а где наступает слом</div>
            <div class="widget-subtitle">Числа, расширения и конкретные exit triggers для выноса задачи</div>
          </div>
          <span class="badge badge-violet">Postgres Headroom</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="json">Документы (JSONB)</button>
            <button type="button" class="tab-btn" data-tab="queue">Очереди (SKIP LOCKED)</button>
            <button type="button" class="tab-btn" data-tab="search">Поиск (FTS / ParadeDB)</button>
            <button type="button" class="tab-btn" data-tab="vec">Векторы и TSDB</button>
            <button type="button" class="tab-btn" data-tab="break">Где Postgres ломается</button>
          </div>

          <div class="tab-panel active" data-panel="json">
            <p><strong>Инструмент:</strong> <code>JSONB</code> + индекс <code>GIN (jsonb_path_ops)</code> + генерируемые колонки для частых фильтров.</p>
            <p><strong>Хватает:</strong> для каталогов с переменными атрибутами, настроек, профилей и вебхуков до сотен гигабайт. Вся транзакционность и SQL-джойны сохраняются.</p>
            <p><strong>Точка слома:</strong> частые точечные обновления одного поля внутри огромного (100+ КБ) документа, сжатого в TOAST: каждый <code>UPDATE</code> в Postgres переписывает всю версию целиком и разгоняет bloat.</p>
          </div>

          <div class="tab-panel" data-panel="queue">
            <p><strong>Инструмент:</strong> таблица задач + <code>SELECT ... FOR UPDATE SKIP LOCKED</code> (или готовые River, Graphile Worker, <code>pgmq</code>).</p>
            <p><strong>Хватает:</strong> для фоновых джобов, писем, биллинга и Transactional Outbox до ~1 000–5 000 сообщений/сек. Главный бонус: задача ставится в очередь в той же транзакции, что и бизнес-запись.</p>
            <p><strong>Точка слома:</strong> выше ~5–10k сообщений/сек таблица очереди начинает страдать от шторма мёртвых кортежей (dead tuples), агрессивного VACUUM и роста WAL. Для потоков телеметрии, реплея событий и многих независимых потребителей (fan-out) нужны Kafka / Redpanda / NATS JetStream.</p>
          </div>

          <div class="tab-panel" data-panel="search">
            <p><strong>Инструмент:</strong> встроенный <code>tsvector + GIN</code>, триграммы <code>pg_trgm</code> или расширение <code>ParadeDB (pg_search)</code> на движке Tantivy (Rust).</p>
            <p><strong>Хватает:</strong> для поиска по каталогу, CRM и базе знаний до ~5–20 млн документов без отдельного Elasticsearch и без лага репликации.</p>
            <p><strong>Точка слома:</strong> сложная e-commerce релевантность с десятками фасетных агрегаций, синонимами на 15 языках и сотнями QPS по 50M+ товаров — здесь нужен OpenSearch/Elasticsearch или Typesense/Meilisearch.</p>
          </div>

          <div class="tab-panel" data-panel="vec">
            <p><strong>Инструмент:</strong> <code>pgvector + pgvectorscale</code> для RAG; <code>TimescaleDB</code> для IoT и продуктовых временных рядов; <code>UNLOGGED</code>-таблицы для простого кэша.</p>
            <p><strong>Хватает:</strong> до 10–50M векторов и до ~50–100k вставок/сек телеметрии с SQL-джойнами.</p>
            <p><strong>Точка слома:</strong> 100M+ векторов на высоком QPS (Qdrant/Milvus), инфраструктурные K8s-метрики на миллионы серий (VictoriaMetrics), субмиллисекундный кэш на 100k RPS с TTL и структурами вроде Sorted Sets / Rate Limiter (Valkey).</p>
          </div>

          <div class="tab-panel" data-panel="break">
            <p>Есть три нагрузки, на которых попытка «дотянуть на одном Postgres» стабильно заканчивается авариями:</p>
            <ul>
              <li><strong>Тяжёлый OLAP по миллиардам строк:</strong> строковое хранение проигрывает колоночному (ClickHouse / StarRocks / DuckDB) в 20–100× по объёму читаемых данных и вымывает горячий кэш OLTP.</li>
              <li><strong>Сверхвысокая запись на сотни терабайт (100k+ writes/s):</strong> случайный I/O B-Tree, WAL и VACUUM уступают LSM-движкам вроде ScyllaDB или DynamoDB.</li>
              <li><strong>Многотерабайтные системные логи и трейсы:</strong> стоимость диска и IOPS в Postgres на порядок выше, чем в ClickHouse или VictoriaLogs.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="polyglot-calculator">Калькулятор полиглот-налога: прагматизм против зоопарка</h2>
      <p>Задайте размер вашей инженерной команды, текущее или планируемое число разных СУБД в стеке, объём аналитических данных и скорость записи. Модель посчитает реальный «налог на эксплуатацию» и подскажет, укладывается ли ваш стек в здоровое правило минимума (1–3 БД).</p>

      <div class="widget-card" id="polyglotCalcWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор «Just Use Postgres vs Polyglot»</div>
            <div class="widget-subtitle">Оценка операционного налога, запаса прочности Postgres и индекса зоопарка</div>
          </div>
          <span class="badge badge-accent">Stack Pragmatism Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="polyPresets">
            <button type="button" class="preset-btn active" data-preset="startup">Стартап (6 инженеров)</button>
            <button type="button" class="preset-btn" data-preset="zoo">Стартап-зоопарк (5 БД на 8 чел.)</button>
            <button type="button" class="preset-btn" data-preset="scaleup">Scale-up (35 инженеров, OLAP)</button>
            <button type="button" class="preset-btn" data-preset="highload">Highload (120k writes/s, 80 чел.)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Размер инженерной команды (чел.)</span>
                <span class="calc-field-val" id="polyTeamVal">6 чел.</span>
              </span>
              <input type="range" id="polyTeamInput" min="2" max="120" step="2" value="6" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Количество разных движков БД в стеке</span>
                <span class="calc-field-val" id="polyDbsVal">2 БД</span>
              </span>
              <input type="range" id="polyDbsInput" min="1" max="7" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Объём аналитики / событий / логов (ТБ)</span>
                <span class="calc-field-val" id="polyOlapVal">0.5 ТБ</span>
              </span>
              <input type="range" id="polyOlapInput" min="0" max="100" step="1" value="1" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Пиковый поток записей OLTP/событий (k/s)</span>
                <span class="calc-field-val" id="polyWriteVal">2 k/s</span>
              </span>
              <input type="range" id="polyWriteInput" min="1" max="150" step="1" value="2" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Операционный налог стека</div>
              <div class="metric-value" id="polyTaxHours">48 ч/мес</div>
              <div class="metric-hint" id="polyTaxPct">~5% времени всей команды</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Запас одного PostgreSQL</div>
              <div class="metric-value" id="polyPgHeadroom">Высокий</div>
              <div class="metric-hint" id="polyPgHint">Справится с буфером и репликой</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Рекомендуемое число БД</div>
              <div class="metric-value" id="polyRecDbs">1–2 БД</div>
              <div class="metric-hint" id="polyRecHint">Правило минимального стека</div>
            </div>
          </div>

          <div class="bar-rows" id="polyBars"></div>
          <div class="calc-verdict" id="polyVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="minimal-stack-rule">Правило минимального стека: 2–3 движка вместо 7</h2>
      <p>Опытные команды редко живут либо на «строго одном Postgres для всего на свете», либо на семи разных базах. В 90% зрелых технологических компаний стек данных сходится к компактному набору из <strong>2–3 ортогональных движков</strong>, каждый из которых закрывает физический предел предыдущего:</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Стадия продукта</th>
              <th>Минимальный стек</th>
              <th>Что закрывает каждый движок</th>
              <th>От чего осознанно отказались</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>MVP и ранний рост</strong><br><span class="mono">(до 1–5k RPS, &lt;1 ТБ)</span></td>
              <td><strong>PostgreSQL</strong> (+ Valkey по факту нужды)</td>
              <td>OLTP + JSONB + FTS + очереди (SKIP LOCKED) + pgvector.</td>
              <td>MongoDB, Elastic, Kafka, Qdrant, Neo4j, ClickHouse.</td>
            </tr>
            <tr>
              <td><strong>Зрелый продукт</strong><br><span class="mono">(5–30k RPS, 2–20 ТБ)</span></td>
              <td><strong>PostgreSQL + Valkey + ClickHouse</strong> (или DuckDB/Iceberg)</td>
              <td>Postgres: транзакции и истина; Valkey: кэш, сессии, rate-limit; ClickHouse: аналитика, логи и события через Outbox/CDC.</td>
              <td>Отдельная документная БД, графовая БД, отдельная TSDB для продуктовых метрик.</td>
            </tr>
            <tr>
              <td><strong>Крупный масштаб</strong><br><span class="mono">(50k+ RPS, 50+ ТБ)</span></td>
              <td><strong>Postgres/MySQL + Valkey + ClickHouse + 1 профильная</strong></td>
              <td>Профильная добавляется строго по пробитому порогу: OpenSearch (сложный e-com поиск), ScyllaDB (100k+ writes/s) или Qdrant (100M+ векторов).</td>
              <td>Дублирование движков одного класса в разных командах (одновременно Elastic + OpenSearch + Solr).</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="callout callout-trap">
        <div class="callout-title">Антипаттерн «микросервис — своя технология БД»</div>
        <p>Изоляция данных между сервисами (database-per-service) не означает, что каждому микросервису нужен отдельный <em>тип</em> СУБД. Десять сервисов отлично живут в десяти отдельных схемах или базах внутри одного стандартизованного стека PostgreSQL. Когда команда А ставит MongoDB, команда Б — Cassandra, а команда В — CockroachDB просто по вкусу тимлида, компания через два года тратит половину платформенного бюджета на борьбу с зоопарком.</p>
      </div>

      <h3>Пример прагматичной консолидации: очередь + JSONB в одном PostgreSQL</h3>
      <p>Вместо поднятия RabbitMQ и MongoDB для раннего продукта достаточно одного проверенного шаблона: хранение переменных атрибутов в <code>JSONB</code> и забор фоновых задач через <code>FOR UPDATE SKIP LOCKED</code> в той же транзакции.</p>
      <pre><code>-- Атомарный захват пачки задач без блокировки соседних воркеров
WITH next_jobs AS (
  SELECT id
  FROM background_jobs
  WHERE status = 'pending' AND run_at &lt;= now()
  ORDER BY run_at, id
  FOR UPDATE SKIP LOCKED
  LIMIT 50
)
UPDATE background_jobs j
SET status = 'running', started_at = now()
FROM next_jobs
WHERE j.id = next_jobs.id
RETURNING j.id, j.payload;</code></pre>
      <p>Этот запрос держит до 2–5 тыс. задач в секунду без внешнего брокера, с простыми ретраями и полной наблюдаемостью через обычный SQL. Как только скорость пробивает этот порог или появляется несколько независимых команд-потребителей, вы подключаете Kafka/Redpanda по заранее прописанному триггеру.</p>
    </section>

    <section class="lesson-section">
      <h2 id="exit-triggers">Как оформлять решение в RFC: метод Exit Triggers</h2>
      <p>Спор между сторонником «Just Use Postgres» и сторонником специализированной БД часто заходит в тупик, потому что один защищает простоту сегодня, а второй боится не успеть масштабироваться завтра. Снимает этот конфликт простой инструмент — <strong>количественные триггеры выхода (Exit Triggers)</strong> в RFC:</p>
      <ol>
        <li><strong>Зафиксируйте текущее ядро:</strong> например, «храним заказы, каталог и поисковый индекс в PostgreSQL (JSONB + ParadeDB)».</li>
        <li><strong>Определите 2–3 измеримые метрики слома:</strong> например, (а) p99 поиска превышает 150 мс на read-реплике при 200+ QPS; (б) каталог вырастает выше 10M SKU с фасетной фильтрацией по 12 атрибутам; (в) аналитические запросы съедают больше 30% IOPS реплики.</li>
        <li><strong>Сделайте переезд дешёвым заранее:</strong> изолируйте доступ за интерфейсом репозитория и не смешивайте сложные доменные транзакции с будущей внешней проекцией.</li>
      </ol>
      <p>Такой RFC успокаивает обе стороны: сегодня команда не платит налог за лишний кластер, но заранее знает точный момент и план переезда, когда рост трафика реально его окупит.</p>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев по выбору стека</h2>
      <p>Проверьте, где прагматично остаться в PostgreSQL, а где попытка сэкономить на втором движке приведёт к аварии.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: инвентаризация вашего зоопарка БД</div>
        <p>Выпишите в заметки все базы данных, кэши и поисковые движки, которые сегодня крутятся в вашем продакшене (включая очереди и мониторинг). Для каждой ответьте на два вопроса: (1) какой физический предел она закрывает (то, что не потянет основная БД); (2) сколько человек в команде уверенно починят её в 3 часа ночи. Если нашлась база с ответом «в принципе потянул бы Postgres» и «знает один уволившийся инженер» — вы нашли кандидата на упрощение архитектуры.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Dan McKinley — «Choose Boring Technology»</strong> — классическое эссе об «инновационных жетонах» и реальной цене добавления новых технологий в стек.</li>
        <li><strong>Stephan Schmidt — «Just Use Postgres for Everything»</strong> (и критические разборы пределов подхода в продакшене) — обзор ролей PostgreSQL от очередей до поиска и векторов.</li>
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

    /* 1. Interactive Polyglot Tax Diagram */
    const taxNodes = {
      newdb: {
        title: 'Иллюзия «одной строчки в docker-compose»',
        badge: 'Старт ≠ Прод',
        desc: 'Поднять новую БД локально занимает 10 минут. Превратить её в отказоустойчивый продакшен-кластер с бэкапами, мониторингом, алертами, шифрованием и планом восстановления после сбоя зоны — месяцы накопленной работы.',
        leftLabel: 'Главная ошибка оценки',
        leftVal: 'Считать только стоимость инстансов в облаке, забывая про инженерные часы поддержки.',
        rightLabel: 'Реальное правило',
        rightVal: 'Каждый дополнительный класс БД в компании требует минимум ~0.2–0.5 FTE постоянной поддержки на горизонте года.'
      },
      sync: {
        title: 'Конвейер синхронизации данных (Outbox / CDC)',
        badge: 'Самый хрупкий узел',
        desc: 'Вторая база почти никогда не живёт изолированно: данные из OLTP нужно доставлять в поиск, аналитику или векторный индекс. Появляются схемы событий, идемпотентность, ретраи, dead-letter queue и контроль лага.',
        leftLabel: 'Что ломается первым',
        leftVal: 'Изменение схемы колонки в Postgres незаметно ломает CDC-коннектор или схему в ClickHouse/OpenSearch.',
        rightLabel: 'Цена отладки',
        rightVal: 'Поиск причины, почему товар обновился в админке, но не обновился в поиске, занимает часы вместо минут.'
      },
      backup: {
        title: 'Бэкапы, PITR и мажорные обновления',
        badge: 'Непрерывный цикл',
        desc: 'У каждой СУБД свой инструмент бэкапа (pgBackRest, snapshots, clickhouse-backup), свой способ проверки восстановления (restore drill) и свой цикл мажорных апгрейдов с закрытием критических CVE.',
        leftLabel: 'Неприятный сюрприз',
        leftVal: 'Точку восстановления (PITR) нельзя легко синхронизировать до одной секунды сразу между тремя разными СУБД.',
        rightLabel: 'Скрытая работа',
        rightVal: 'Каждые 12–18 месяцев приходится выделять спринт на обновление версий каждого движка в стеке.'
      },
      oncall: {
        title: 'Ночной онколл и Bus Factor',
        badge: '3:00 AM тест',
        desc: 'Если в команде из 10 человек один инженер хорошо знает Elasticsearch или Cassandra, а он в отпуске — любой инцидент с JVM GC или compaction превращается в многочасовой простой.',
        leftLabel: 'Тест Staff+',
        leftVal: 'Кто, кроме автора RFC, сможет диагностировать деградацию этой БД ночью по метрикам?',
        rightLabel: 'Риск выгорания',
        rightVal: 'Чем шире зоопарк технологий, тем поверхностнее экспертиза команды в каждом конкретном движке.'
      },
      drift: {
        title: 'Расхождение данных (Data Drift) и сверка',
        badge: 'Reconciliation',
        desc: 'Даже с Transactional Outbox и Debezium баги в коде консьюмеров или сетевые аварии со временем создают расхождения между основной и вторичной БД. Приходится писать и поддерживать джобы сверки и переиндексации.',
        leftLabel: 'Типовой симптом',
        leftVal: 'В отчёте ClickHouse выручка отличается от Postgres на 1.4%, и никто не знает, какое число показывать финдиректору.',
        rightLabel: 'Цена исправления',
        rightVal: 'Полная переиндексация 50M документов в поиске может занимать сутки и требовать двойного объёма диска.'
      },
      sec: {
        title: 'Безопасность, IAM, аудит и удаление PII',
        badge: 'Compliance',
        desc: 'Каждая новая БД — это отдельные политики доступа, ротация паролей/сертификатов, аудит запросов и обязанность удалять персональные данные пользователя по закону сразу из всех хранилищ.',
        leftLabel: 'Забытое место',
        leftVal: 'Удалили пользователя из Postgres, но его email остался навсегда в логах ClickHouse и чанках Qdrant.',
        rightLabel: 'Сетевая периметрия',
        rightVal: 'Дополнительные VPC-правила, TLS-сертификаты и сканирование уязвимостей.'
      },
      hiring: {
        title: 'Локальная разработка, CI и онбординг',
        badge: 'DevEx',
        desc: 'Чтобы поднять стенд на ноутбуке или прогнать интеграционные тесты в CI, нужно запускать не один контейнер Postgres, а пять тяжёлых сервисов, которые съедают 16 ГБ RAM и замедляют пайплайн.',
        leftLabel: 'Влияние на скорость',
        leftVal: 'Время прогона CI и онбординга нового разработчика растёт пропорционально числу БД.',
        rightLabel: 'Побочный эффект',
        rightVal: 'Разработчики начинают мокать базы в тестах и пропускают реальные баги запросов в продакшен.'
      }
    };

    const inspectorEl = rootEl.querySelector('#pgTaxInspector');
    const svgNodes = rootEl.querySelectorAll('#pgTaxWidget .svg-node');

    function selectTaxNode(key) {
      const item = taxNodes[key] || taxNodes.newdb;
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
      node.addEventListener('click', () => selectTaxNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectTaxNode(node.dataset.node);
        }
      });
    });
    selectTaxNode('newdb');

    /* 2. Tabs */
    const tabBtns = rootEl.querySelectorAll('#pgExtensionsTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#pgExtensionsTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 3. Polyglot Tax Calculator */
    const presets = {
      startup: { team: 6, dbs: 2, olap: 1, writes: 2 },
      zoo: { team: 8, dbs: 5, olap: 2, writes: 3 },
      scaleup: { team: 36, dbs: 3, olap: 18, writes: 18 },
      highload: { team: 80, dbs: 4, olap: 65, writes: 120 }
    };

    const teamInput = rootEl.querySelector('#polyTeamInput');
    const dbsInput = rootEl.querySelector('#polyDbsInput');
    const olapInput = rootEl.querySelector('#polyOlapInput');
    const writeInput = rootEl.querySelector('#polyWriteInput');

    const teamVal = rootEl.querySelector('#polyTeamVal');
    const dbsVal = rootEl.querySelector('#polyDbsVal');
    const olapVal = rootEl.querySelector('#polyOlapVal');
    const writeVal = rootEl.querySelector('#polyWriteVal');

    const taxHoursEl = rootEl.querySelector('#polyTaxHours');
    const taxPctEl = rootEl.querySelector('#polyTaxPct');
    const pgHeadroomEl = rootEl.querySelector('#polyPgHeadroom');
    const pgHintEl = rootEl.querySelector('#polyPgHint');
    const recDbsEl = rootEl.querySelector('#polyRecDbs');
    const recHintEl = rootEl.querySelector('#polyRecHint');
    const barsEl = rootEl.querySelector('#polyBars');
    const verdictEl = rootEl.querySelector('#polyVerdict');
    const presetBtns = rootEl.querySelectorAll('#polyPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updatePolyCalc() {
      const team = Number(teamInput.value);
      const dbs = Number(dbsInput.value);
      const olapTb = Number(olapInput.value) * 0.5; // 0 .. 50 TB
      const writesK = Number(writeInput.value); // 1 .. 150 k/s

      teamVal.textContent = `${team} чел.`;
      dbsVal.textContent = `${dbs} ${pluralRu(dbs, ['БД', 'БД', 'БД'])}`;
      olapVal.textContent = olapTb === 0 ? '0 ТБ' : `${olapTb.toFixed(1)} ТБ`;
      writeVal.textContent = `${writesK} k/s`;

      // Base ops hours/month: 1st DB ~16h, each additional DB adds non-linear sync/ops cost (28h + 6h*(i-1))
      let opsHours = 16;
      for (let i = 2; i <= dbs; i++) {
        opsHours += 26 + (i - 2) * 9;
      }
      const totalTeamHours = team * 160;
      const taxPct = Math.min(95, (opsHours / totalTeamHours) * 100);

      taxHoursEl.textContent = `~${opsHours} ч/мес`;
      taxPctEl.textContent = `~${taxPct.toFixed(1)}% ёмкости всей команды`;

      // Postgres headroom
      let pgScore = clamp(Math.round(98 - olapTb * 2.1 - Math.max(0, writesK - 15) * 0.85), 8, 98);
      let pgLabel = 'Высокий';
      let pgHint = '1 Postgres (+ реплика) спокойно держит профиль';
      if (pgScore < 40) {
        pgLabel = 'Исчерпан';
        pgHint = 'Пробит физический предел по OLAP или потоку записи';
      } else if (pgScore < 70) {
        pgLabel = 'На пределе';
        pgHint = 'Пора готовить вынос аналитики или горячего потока';
      }
      pgHeadroomEl.textContent = pgLabel;
      pgHintEl.textContent = pgHint;

      // Recommended DB count
      let recMin = 1;
      let recMax = 2;
      if (olapTb >= 5 || writesK >= 40) {
        recMin = 2;
        recMax = 3;
      }
      if (olapTb >= 20 && writesK >= 60) {
        recMin = 3;
        recMax = 4;
      }
      recDbsEl.textContent = recMin === recMax ? `${recMin} БД` : `${recMin}–${recMax} БД`;
      recHintEl.textContent = dbs > recMax ? `Сейчас лишних движков: ${dbs - recMax}` : 'Стек в здоровых границах';

      const simplicityScore = clamp(Math.round(100 - Math.max(0, dbs - recMax) * 24 - Math.max(0, taxPct - 6) * 2.5), 10, 98);
      const scaleFitScore = clamp(
        Math.round(
          (pgScore >= 65 ? 92 : dbs >= recMin ? 88 : 38) - (olapTb > 15 && dbs === 1 ? 35 : 0) - (writesK > 60 && dbs <= 2 ? 25 : 0)
        ),
        12,
        96
      );
      const busFactorScore = clamp(Math.round(Math.min(100, (team / (dbs * 3.5)) * 65)), 12, 96);

      const metrics = [
        { name: 'Простота и фокус команды', score: simplicityScore, tag: `${taxPct.toFixed(1)}% налог` },
        { name: 'Соответствие физике нагрузки', score: scaleFitScore, tag: pgLabel },
        { name: 'Устойчивость онколла (Bus Factor)', score: busFactorScore, tag: `${(team / dbs).toFixed(1)} чел./БД` }
      ];

      barsEl.innerHTML = metrics
        .map((m) => {
          const fillClass = m.score >= 70 ? 'bar-fill-ok' : m.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${m.name}</strong>
              <div class="bar-track"><div class="bar-fill ${fillClass}" style="width: ${m.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${m.score}/100 · ${m.tag}</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (dbs > recMax && taxPct > 12) {
        verdict = `<strong>Диагноз: зоопарк БД.</strong> На команду из ${team} чел. приходится ${dbs} разных движков — это съедает ~${taxPct.toFixed(1)}% рабочего времени только на поддержку и синхронизацию, хотя профиль нагрузки (${olapTb.toFixed(1)} ТБ OLAP, ${writesK} k/s) закрывается стеком из <strong>${recMin}–${recMax} БД</strong>.`;
      } else if (dbs === 1 && (olapTb >= 8 || writesK >= 45)) {
        verdict = `<strong>Точка слома «Just Use Postgres».</strong> При ${olapTb.toFixed(1)} ТБ аналитики и ${writesK} k/s записей одиночный Postgres станет узким местом. Добавьте 1 профильный движок (ClickHouse под OLAP или ScyllaDB/Valkey под запись/кэш), зафиксировав чёткую границу через Outbox/CDC.`;
      } else if (dbs > recMax) {
        verdict = `В стеке <strong>${dbs} БД</strong> при оптимуме <strong>${recMin}–${recMax}</strong>. Команда пока тянет поддержку (${taxPct.toFixed(1)}% ёмкости), но перед добавлением ещё одного хранилища проверьте, нельзя ли консолидировать хотя бы два схожих движка.`;
      } else {
        verdict = `<strong>Здоровый прагматичный баланс.</strong> Стек из ${dbs} БД соответствует нагрузке (${olapTb.toFixed(1)} ТБ, ${writesK} k/s) и размеру команды (${team} чел., налог ~${taxPct.toFixed(1)}%). Пропишите exit triggers в RFC, чтобы расширять стек только по факту роста.`;
      }

      verdictEl.innerHTML = verdict;
    }

    [teamInput, dbsInput, olapInput, writeInput].forEach((inp) => {
      inp.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updatePolyCalc();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        teamInput.value = p.team;
        dbsInput.value = p.dbs;
        olapInput.value = p.olap;
        writeInput.value = p.writes;
        updatePolyCalc();
      });
    });
    updatePolyCalc();

    /* 4. Quiz (6 questions, answers evenly spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Стартап из 7 инженеров строит B2B CRM на 120k пользователей. Им нужны транзакции, гибкие кастомные поля карточек, очередь отправки писем (50/сек) и поиск по контактам. Что выбрать на старте?',
        options: [
          'PostgreSQL + MongoDB + RabbitMQ + Elasticsearch, чтобы сразу было «по-взрослому».',
          'Один PostgreSQL (таблицы + JSONB/GIN + очередь SKIP LOCKED + FTS/ParadeDB) с прописанными в RFC порогами выноса.',
          'Только MongoDB без реляционной БД.',
          'ClickHouse как основную базу транзакций и поиска.'
        ],
        answer: 1,
        explanation: 'Все четыре задачи на таком объёме с большим запасом решает один PostgreSQL, экономя команде десятки часов ежемесячной поддержки и синхронизации.'
      },
      {
        q: '2. В сервисе на PostgreSQL таблица фоновой очереди (SKIP LOCKED) выросла с 300 сообщений/сек до 18 000 событий/сек, а на события подписались ещё 4 команды аналитики и антифрода. Начался рост bloat и нагрузки на WAL. Какой ход правильный?',
        options: [
          'Выключить autovacuum на таблице очереди, чтобы не мешал CPU.',
          'Увеличить размер каждой строки очереди в 10 раз.',
          'Вынести высоконагруженный поток событий и fan-out в профильный брокер (Kafka / Redpanda), оставив в Postgres только компактный Outbox или прямое чтение WAL.',
          'Перевести таблицу очереди в UNLOGGED и игнорировать потерю событий при рестарте.'
        ],
        answer: 2,
        explanation: 'При >10k msg/s и нескольких независимых потребителях таблица-очередь в Postgres пробивает свой предел по MVCC/WAL. Профильный лог событий (Kafka/Redpanda) создан именно для этого.'
      },
      {
        q: '3. Что означает принцип «Exit Triggers» в архитектурном RFC при выборе минимального стека?',
        options: [
          'Заранее зафиксированные измеримые пороги нагрузки/задержки (например, p99 или объём ТБ), при пробитии которых команда выносит задачу в специализированную БД.',
          'Триггеры PostgreSQL, которые автоматически удаляют старые таблицы.',
          'Правило увольнять инженера за предложение новой базы.',
          'Скрипт аварийного выключения базы при перегреве CPU.'
        ],
        answer: 0,
        explanation: 'Exit triggers переводят спор «хватит ли Postgres» из эмоций в математику: сегодня не платим налог за вторую БД, но заранее знаем объективный момент переезда.'
      },
      {
        q: '4. Команда использует JSONB в PostgreSQL для хранения документа размером 180 КБ (в TOAST) и 400 раз в секунду обновляет в нём одно числовое поле counter. Почему диск и WAL растут аномально быстро?',
        options: [
          'Потому что PostgreSQL не сжимает числа в JSONB.',
          'Потому что индекс GIN блокирует запись чисел.',
          'Потому что JSONB хранится в RAM и сбрасывается целиком каждую секунду.',
          'Потому что при UPDATE в MVCC Postgres переписывает весь большой JSONB-документ как новую версию, вызывая огромное усиление записи; счётчик нужно вынести в отдельную обычную колонку/таблицу.'
        ],
        answer: 3,
        explanation: 'Изменение одного байта внутри большого JSONB-поля заставляет Postgres перезаписать весь объект и сгенерировать новую версию кортежа. Часто изменяемые поля выносят в отдельные колонки.'
      },
      {
        q: '5. В компании 15 микросервисов и 20 разработчиков. Архитектор настаивает на «database-per-service», и команды выбрали 6 разных СУБД (Postgres, MySQL, Mongo, Cassandra, Neo4j, CockroachDB). В чём главная ошибка?',
        options: [
          'Изоляция данных между сервисами (логические БД/схемы) перепутана с зоопарком разных движков: 20 человек не смогут качественно эксплуатировать и обновлять 6 СУБД.',
          'Микросервисам запрещено использовать PostgreSQL.',
          'В одной компании должно быть строго не меньше 10 разных БД.',
          'Все 15 микросервисов обязаны писать в одну общую таблицу.'
        ],
        answer: 0,
        explanation: 'Database-per-service требует логической изоляции данных и владения схемой, но не требует 6 разных технологий хранения.'
      },
      {
        q: '6. Какой набор из 3 баз данных чаще всего оказывается достаточным оптимумом для зрелого продукта с 15k RPS, кэшем и тяжёлой аналитикой по миллиардам событий?',
        options: [
          'MongoDB + Neo4j + Memcached.',
          'PostgreSQL (OLTP) + Valkey (кэш/rate-limit) + ClickHouse (аналитика/события/логи).',
          'SQLite + Prometheus + Pinecone.',
          'Три разных кластера NoSQL без реляционной БД.'
        ],
        answer: 1,
        explanation: 'Тройка Postgres + Valkey + ClickHouse ортогональна по RUM-осям: строгие транзакции, субмиллисекундный кэш и колоночный OLAP без дублирования ролей.'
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
