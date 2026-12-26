window.DB_LESSONS['37-timescaledb-victoriametrics-clickhouse'] = {
  lead: 'Рынок временных рядов и логов за последние годы раскололся на три лагеря: расширение поверх PostgreSQL (TimescaleDB), специализированный экономный стек VictoriaMetrics/VictoriaLogs и универсальный колоночный ClickHouse. Разбираем физику каждого движка, реальные цифры по памяти и диску, а также момент, когда пора уходить с Prometheus и Elasticsearch.',
  html: `
    <section class="lesson-section">
      <h2 id="tsdb-landscape">Почему метрики, IoT и логи больше не живут в одной корзине</h2>
      <p>Десять лет назад ответ для наблюдаемости был предсказуем: Prometheus собирает метрики, Elasticsearch хранит логи, а для IoT-сенсоров ставят InfluxDB. К 2026 году эта тройка потеряла монополию по простой финансовой причине. С ростом микросервисов и OpenTelemetry объём телеметрии стал расти быстрее выручки компаний, а счета за RAM для кластеров Prometheus/Mimir и JVM-кучи Elasticsearch начали обгонять бюджет основных продуктовых баз.</p>
      <p>Сегодня инженер выбирает между четырьмя зрелыми подходами: <strong>TimescaleDB</strong> (временные ряды и SQL внутри PostgreSQL), <strong>VictoriaMetrics / VictoriaLogs</strong> (сверхкомпактный стек на Go для метрик и логов), <strong>ClickHouse</strong> (колоночный комбайн для логов, трейсов и продуктовых событий) и связкой <strong>Prometheus / Mimir / Grafana Loki</strong>. Победитель зависит от двух вопросов: нужно ли джойнить ряды с реляционными бизнес-таблицами и какая у ваших данных кардинальность.</p>

      <div class="widget-card" id="tsdbArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Как устроена запись и хранение в четырёх стеках телеметрии</div>
            <div class="widget-subtitle">Кликните по любому движку, чтобы разобрать формат на диске, расход RAM и главные ограничения</div>
          </div>
          <span class="badge badge-cobalt">TSDB &amp; Logs Map</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Сравнение архитектуры хранения TimescaleDB, VictoriaMetrics/VictoriaLogs, ClickHouse и Prometheus/Loki/Elastic">
              <defs>
                <marker id="tsdbArrow37" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="166" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="26" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">ИСТОЧНИКИ</text>

              <rect x="198" y="14" width="568" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="212" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">ДВИЖКИ ХРАНЕНИЯ И ИНДЕКСЫ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="166" y1="90" x2="216" y2="76" marker-end="url(#tsdbArrow37)" />
                <line class="svg-arrow" x1="166" y1="126" x2="216" y2="146" marker-end="url(#tsdbArrow37)" />
                <line class="svg-arrow" x1="166" y1="168" x2="216" y2="210" marker-end="url(#tsdbArrow37)" />
                <line class="svg-arrow" x1="464" y1="76" x2="508" y2="76" marker-end="url(#tsdbArrow37)" />
                <line class="svg-arrow" x1="464" y1="146" x2="508" y2="146" marker-end="url(#tsdbArrow37)" />
                <line class="svg-arrow" x1="464" y1="210" x2="508" y2="210" marker-end="url(#tsdbArrow37)" />
              </g>

              <g class="svg-node" data-node="ingest" tabindex="0">
                <rect x="28" y="64" width="138" height="148" rx="10" />
                <text class="node-label" x="97" y="114" text-anchor="middle">Сбор телеметрии</text>
                <text class="node-sub" x="97" y="134" text-anchor="middle">OTel / Vector</text>
                <text class="node-sub" x="97" y="150" text-anchor="middle">vmagent / IoT</text>
                <text class="node-sub" x="97" y="166" text-anchor="middle">батчинг потоков</text>
              </g>

              <g class="svg-node active" data-node="timescale" tabindex="0">
                <rect x="218" y="48" width="246" height="54" rx="10" />
                <text class="node-label" x="341" y="72" text-anchor="middle">TimescaleDB (PostgreSQL)</text>
                <text class="node-sub" x="341" y="90" text-anchor="middle">Hypertables · Row → Columnstore</text>
              </g>

              <g class="svg-node" data-node="victoria" tabindex="0">
                <rect x="218" y="118" width="246" height="54" rx="10" />
                <text class="node-label" x="341" y="142" text-anchor="middle">VictoriaMetrics / VictoriaLogs</text>
                <text class="node-sub" x="341" y="160" text-anchor="middle">MergeTree-подобные блоки · Go</text>
              </g>

              <g class="svg-node" data-node="clickhouse" tabindex="0">
                <rect x="218" y="184" width="246" height="54" rx="10" />
                <text class="node-label" x="341" y="208" text-anchor="middle">ClickHouse (ClickStack)</text>
                <text class="node-sub" x="341" y="226" text-anchor="middle">MergeTree · гранулы 8192 · Bloom</text>
              </g>

              <g class="svg-node" data-node="pgjoin" tabindex="0">
                <rect x="510" y="48" width="240" height="54" rx="10" />
                <text class="node-label" x="630" y="72" text-anchor="middle">SQL JOIN с OLTP-данными</text>
                <text class="node-sub" x="630" y="90" text-anchor="middle">Continuous Aggregates · PostGIS</text>
              </g>

              <g class="svg-node" data-node="promql" tabindex="0">
                <rect x="510" y="118" width="240" height="54" rx="10" />
                <text class="node-label" x="630" y="142" text-anchor="middle">MetricsQL &amp; LogsQL (без JVM)</text>
                <text class="node-sub" x="630" y="160" text-anchor="middle">~0.6–1.2 Б/точку · низкий RAM</text>
              </g>

              <g class="svg-node" data-node="otel" tabindex="0">
                <rect x="510" y="184" width="240" height="54" rx="10" />
                <text class="node-label" x="630" y="208" text-anchor="middle">Логи + Трейсы + События</text>
                <text class="node-sub" x="630" y="226" text-anchor="middle">петабайты · S3-тир · SQL OLAP</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="tsdbInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="timescaledb-internals">TimescaleDB: гибрид OLTP и колоночного сжатия в PostgreSQL</h2>
      <p>TimescaleDB работает как расширение PostgreSQL. Его главная абстракция — <strong>Hypertable</strong>, виртуальная таблица, которую планировщик автоматически режет на физические чанки (обычно по 1 дню или 1 неделе). Пока чанк горячий, он остаётся обычной строковой таблицей с B-Tree индексами: туда легко делать <code>INSERT</code>, точечные <code>UPDATE</code> и <code>UPSERT</code> опоздавших пакетов от IoT-датчиков.</p>
      <p>Как только чанк остывает (например, старше 7 дней), фоновая политика переводит его в <strong>гибридное колоночное хранилище</strong> (Columnstore / Compression). Строки группируются по ключу <code>segmentby</code> (например, <code>device_id</code>), сортируются по <code>orderby</code> (<code>ts DESC</code>), а по 1000 значений каждой колонки упаковываются в массивы с Delta-of-Delta, Gorilla и Dictionary-кодированием. Типичное сжатие на телеметрии датчиков и финансовых свечах достигает 90–95% (в 10–20 раз меньше диска).</p>
      <p>Сила TimescaleDB проявляется там, где временные ряды связаны с бизнес-сущностями. В одном SQL-запросе можно сделать <code>JOIN</code> таблицы показаний счётчиков с таблицей клиентов, тарифов и геозон из PostGIS, а поверх настроить <code>Continuous Aggregates</code> — инкрементальные материализованные представления, которые пересчитывают почасовые и суточные итоги автоматически.</p>

      <div class="callout callout-trap">
        <div class="callout-title">Где TimescaleDB проигрывает специализированным TSDB</div>
        <p>TimescaleDB не создан для инфраструктурного мониторинга на миллионы активных Prometheus-серий с произвольными тегами и PromQL. Каждая вставка проходит через парсер, планировщик и WAL PostgreSQL, а слишком мелкие чанки раздувают метаданные каталога. На чистом потоке системных метрик VictoriaMetrics выигрывает по расходу RAM и CPU в 3–6 раз.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="victoriametrics-victorialogs">VictoriaMetrics и VictoriaLogs: почему Go без JVM бьёт Prometheus и Elastic</h2>
      <p>Prometheus проектировался как локальный сборщик с простым форматом блоков TSDB, где активные серии и их инвертированный индекс живут в памяти (Head Block). Когда в Kubernetes поднимаются тысячи подов, а деплои происходят по 20 раз в день, старые серии умирают, новые рождаются (churn), и потребление RAM в Prometheus или Grafana Mimir улетает в десятки и сотни гигабайт.</p>
      <p><strong>VictoriaMetrics</strong> (автор Александр Валялкин) решает ту же задачу иначе: хранит блоки в структуре, близкой к LSM/MergeTree, жёстко переиспользует буферы в Go для минимизации пауз сборщика мусора и сжимает данные адаптивно (Zstd поверх дельт и масштабирования float). На практике на одном и том же потоке в 5–10 млн активных серий VictoriaMetrics потребляет в 3–5 раз меньше оперативной памяти, чем Prometheus/Mimir, и занимает около 0.4–1.0 байта на сэмпл на диске (против 1.3–2.5 байт в Prometheus).</p>
      <p>В 2024–2026 годах рядом с ним быстро вырос <strong>VictoriaLogs</strong>. Классические системы логов страдают от двух крайностей: Elasticsearch индексирует каждое слово в тяжёлом Lucene-индексе и тратит гигабайты JVM-кучи, а Grafana Loki, наоборот, индексирует только метки (labels) и вынужден делать медленный перебор сжатых чанков (grep), как только вам нужно найти один <code>trace_id</code> или редкую ошибку за неделю.</p>
      <p>VictoriaLogs занимает середину: он разбивает логи на потоки (streams), хранит поля колоночно и строит легковесные фильтры Блума на токены внутри блоков. В результате он поддерживает быстрый полнотекстовый поиск по высококардинальным полям (<code>user_id</code>, <code>request_id</code>, IP) без взрыва индекса и при этом расходует в 5–15 раз меньше RAM и диска, чем кластер Elasticsearch на том же потоке.</p>
    </section>

    <section class="lesson-section">
      <h2 id="clickhouse-observability">ClickHouse в наблюдаемости: один движок для логов, трейсов и событий</h2>
      <p>Когда поток логов и распределённых трейсов OpenTelemetry переваливает за несколько терабайт в день, а поверх этих данных строят графики падений, продуктовые воронки, SLA-отчёты по клиентам и поиск аномалий по произвольным полям, на сцену выходит <strong>ClickHouse</strong>.</p>
      <p>Секрет экономии ClickHouse — отсутствие тяжёлого глобального инвертированного индекса. Вместо него данные сортируются по составному ключу <code>ORDER BY (service_name, severity, timestamp)</code>, разреженный индекс хранит по 1 метке на 8192 строки, а для поиска подстрок и идентификаторов добавляют вторичные skipping-индексы (<code>tokenbf_v1</code>, <code>ngrambf_v1</code>). В новых версиях ClickHouse появился полноценный тип данных <code>JSON</code>, который автоматически раскладывает динамические вложенные поля в отдельные подколонки без ручного описания сотен столбцов.</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Параметр</th>
              <th>TimescaleDB</th>
              <th>VictoriaMetrics / VictoriaLogs</th>
              <th>ClickHouse</th>
              <th>Prometheus / Loki / Elastic</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Главный сценарий</strong></td>
              <td>IoT, финтех-свечи, продуктовые ряды с SQL JOIN</td>
              <td>K8s-метрики (PromQL) и логи без боли по RAM</td>
              <td>Петабайтные логи, трейсы OTel и единый OLAP</td>
              <td>Стандартный стек CNCF (Prom/Loki) или сложный поиск (Elastic)</td>
            </tr>
            <tr>
              <td><strong>Язык запросов</strong></td>
              <td class="mono">Полный PostgreSQL SQL</td>
              <td class="mono">MetricsQL (PromQL+) / LogsQL</td>
              <td class="mono">SQL (аналитический)</td>
              <td class="mono">PromQL / LogQL / KQL-ES</td>
            </tr>
            <tr>
              <td><strong>Расход RAM на 5M серий</strong></td>
              <td class="mono">Не профильный (высокий)</td>
              <td class="mono">~8–16 ГБ</td>
              <td class="mono">~16–32 ГБ (зависит от схемы)</td>
              <td class="mono">~40–90 ГБ (Prom/Mimir)</td>
            </tr>
            <tr>
              <td><strong>Сжатие логов на диске</strong></td>
              <td class="mono">Среднее (PG TOAST/col)</td>
              <td class="mono">8–15× (колоночные потоки)</td>
              <td class="mono">8–20× (Zstd + LowCardinality)</td>
              <td class="mono">Elastic ~1–2×, Loki ~7–10×</td>
            </tr>
            <tr>
              <td><strong>Высокая кардинальность</strong></td>
              <td>Хорошо при правильном <code>segmentby</code></td>
              <td>Отлично в VictoriaLogs; хорошо в VM с кэшем</td>
              <td>Отлично (колонки + skipping-индексы)</td>
              <td>Убивает Prometheus и Loki; дорого в Elastic</td>
            </tr>
            <tr>
              <td><strong>Порог эксплуатации</strong></td>
              <td>Низкий (обычный Postgres)</td>
              <td>Очень низкий (один бинарник)</td>
              <td>Средний–высокий (кластер, Keeper, схемы)</td>
              <td>Высокий на масштабе (Mimir, Elastic JVM)</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="tsdb-simulator">Калькулятор стека телеметрии: RAM, диск и вердикт под ваш профиль</h2>
      <p>Подберите готовый сценарий или задайте параметры своей инфраструктуры: число активных метрических серий, поток сырых логов в гигабайтах в сутки, срок хранения и потребность в SQL-джойнах с бизнес-таблицами. Модель оценит размер сжатого хранилища, давление на RAM и покажет, какой стек оправдан.</p>

      <div class="widget-card" id="tsdbCalcWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор выбора TSDB и хранилища логов</div>
            <div class="widget-subtitle">Сравнение TimescaleDB, VictoriaMetrics/VictoriaLogs, ClickHouse и классического стека</div>
          </div>
          <span class="badge badge-accent">Observability TCO</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="tsdbPresets">
            <button type="button" class="preset-btn active" data-preset="k8s">K8s мониторинг + логи</button>
            <button type="button" class="preset-btn" data-preset="iot">IoT-датчики + SQL-биллинг</button>
            <button type="button" class="preset-btn" data-preset="highlogs">Крупный продакшен (4 ТБ логов/день)</button>
            <button type="button" class="preset-btn" data-preset="startup">Небольшой сервис (50 ГБ/день)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Активные серии метрик (млн)</span>
                <span class="calc-field-val" id="seriesVal">3.0 млн</span>
              </span>
              <input type="range" id="seriesInput" min="0" max="200" step="5" value="30" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Сырой поток логов и трейсов (ГБ/день)</span>
                <span class="calc-field-val" id="logsVal">400 ГБ/день</span>
              </span>
              <input type="range" id="logsInput" min="0" max="5000" step="50" value="400" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Глубина хранения (дней)</span>
                <span class="calc-field-val" id="retentionVal">30 дней</span>
              </span>
              <input type="range" id="retentionInput" min="7" max="365" step="1" value="30" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Нужны SQL JOIN с бизнес-таблицами и апдейты (0–10)</span>
                <span class="calc-field-val" id="sqlJoinVal">2 / 10</span>
              </span>
              <input type="range" id="sqlJoinInput" min="0" max="10" step="1" value="2" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Диск логов: VictoriaLogs / CH</div>
              <div class="metric-value" id="diskCompactVal">1.2 ТБ</div>
              <div class="metric-hint" id="diskElasticHint">Против ~16.8 ТБ в Elastic</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">RAM под метрики: VM vs Prom</div>
              <div class="metric-value" id="ramMetricsVal">8 vs 32 ГБ</div>
              <div class="metric-hint" id="ramMetricsHint">Оценка при 15 с scrape interval</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Риск кардинальности</div>
              <div class="metric-value" id="cardRiskVal">Умеренный</div>
              <div class="metric-hint" id="cardRiskHint">Проверка ограничений индекса</div>
            </div>
          </div>

          <div class="bar-rows" id="tsdbScoreBars"></div>
          <div class="calc-verdict" id="tsdbVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="head-to-head-duel">Честная дуэль: когда выбирать каждый из четырёх вариантов</h2>
      <p>Переключайте вкладки, чтобы увидеть конкретные инженерные аргументы «за», «против» и точку выхода для каждого стека.</p>

      <div class="widget-card" id="tsdbDuelTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Карточки конкурентов: TSDB и логи в 2026</div>
            <div class="widget-subtitle">Реальные плюсы, скрытые ограничения и типовые промахи внедрения</div>
          </div>
          <span class="badge badge-violet">4 стека</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="ts">TimescaleDB</button>
            <button type="button" class="tab-btn" data-tab="vm">VictoriaMetrics / Logs</button>
            <button type="button" class="tab-btn" data-tab="ch">ClickHouse</button>
            <button type="button" class="tab-btn" data-tab="pl">Prometheus / Loki / Elastic</button>
          </div>

          <div class="tab-panel active" data-panel="ts">
            <p><strong>Когда брать:</strong> телеметрия — часть самого продукта. Примеры: трекинг транспорта и датчиков IoT, биржевые свечи и стаканы, показания умных счётчиков, аналитика энергопотребления, где отчёты джойнят ряды с таблицами клиентов и договоров.</p>
            <p><strong>Главный плюс:</strong> один PostgreSQL, знакомые бэкапы (pgBackRest), транзакции, <code>Continuous Aggregates</code> и PostGIS. Нет отдельного контура синхронизации.</p>
            <p><strong>Когда не брать:</strong> для сбора системных метрик Kubernetes (нет нативного PromQL, лишний расход ресурсов) и для многотерабайтных текстовых логов.</p>
          </div>

          <div class="tab-panel" data-panel="vm">
            <p><strong>Когда брать:</strong> инфраструктурный и прикладной мониторинг (метрики + логи), когда Prometheus/Mimir и Elasticsearch стали слишком дорогими или нестабильными, а заводить команду под ClickHouse не хочется.</p>
            <p><strong>Главный плюс:</strong> простейшая эксплуатация (статический бинарник Go), совместимость с PromQL и Grafana, экономия RAM в 3–5× против Prometheus и в 5–15× против Elastic, безболезненный поиск по <code>trace_id</code> в VictoriaLogs.</p>
            <p><strong>Когда не брать:</strong> если поверх логов и событий аналитики строят сложные SQL-витрины с <code>JOIN</code>, окнами и выгрузками в BI (тут удобнее ClickHouse).</p>
          </div>

          <div class="tab-panel" data-panel="ch">
            <p><strong>Когда брать:</strong> единая платформа наблюдаемости (OpenTelemetry: логи + трейсы + метрики) плюс продуктовые события в одной колоночной базе, особенно от 1–2 ТБ сырых данных в день и выше.</p>
            <p><strong>Главный плюс:</strong> феноменальная скорость аналитических запросов по произвольным столбцам, зрелый тиринг горячих данных на NVMe и холодных в S3, готовые решения вроде ClickStack / HyperDX / SigNoz.</p>
            <p><strong>Когда не брать:</strong> в небольшой команде без опыта с ClickHouse Keeper, шардированием и подбором <code>ORDER BY</code>: неправильно спроектированная схема превращает кластер в источник проблем с <code>Too many parts</code>.</p>
          </div>

          <div class="tab-panel" data-panel="pl">
            <p><strong>Когда брать:</strong> Prometheus — для локального мониторинга небольшого кластера до 1–2 млн серий; Loki — если вы ищете логи строго по фиксированным меткам сервиса и храните чанки дёшево в S3; Elasticsearch/OpenSearch — когда нужен сложный полнотекстовый поиск с морфологией, а не хранилище системных логов.</p>
            <p><strong>Главный риск:</strong> переплата за железо при росте кардинальности. Один разработчик, добавивший <code>user_id</code> в лейбл метрики Prometheus или поток Loki, способен уложить мониторинг всей компании за 15 минут.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев по TSDB и логам</h2>
      <p>Разберите шесть практических ситуаций из продакшена и выберите архитектуру без переплаты за лишнее железо.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит счёта за наблюдаемость</div>
        <p>Откройте дашборд текущего мониторинга и логов в вашем проекте и выпишите в заметки четыре числа: (1) количество активных метрических серий и объём RAM, который съедает TSDB; (2) сырой объём логов в ГБ/день и сколько ГБ они реально занимают на диске; (3) какие 3 метрики создают больше всего серий (проверьте кардинальность тегов); (4) как часто инженеры ищут в логах по полям с высокой кардинальностью вроде <code>request_id</code>. Оцените, окупится ли переход на VictoriaLogs или ClickHouse на горизонте года.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>TimescaleDB Architecture &amp; Compression Documentation</strong> — разбор Hypertables, гибридного колоночного сжатия, политики ретеншна и Continuous Aggregates.</li>
        <li><strong>Aliaksandr Valialkin — VictoriaMetrics &amp; VictoriaLogs Technical Design Articles</strong> — подробное объяснение формата хранения, борьбы с высокой кардинальностью и экономии памяти по сравнению с Prometheus и Elasticsearch.</li>
        <li><strong>ClickHouse for Observability (ClickStack / OpenTelemetry)</strong> — схемы хранения логов и трейсов, skipping-индексы, новый тип <code>JSON</code> и тиринг в S3.</li>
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
    const archInfo = {
      ingest: {
        title: 'Слой сбора и буферизации телеметрии',
        badge: 'OTel / Vector / vmagent',
        desc: 'Сырые метрики и логи почти никогда не шлют поштучно напрямую в БД. Агенты (OpenTelemetry Collector, Vector, Fluent Bit, vmagent) склеивают записи в батчи, режут мусорные поля и буферизуют трафик на диске при кратковременной недоступности хранилища.',
        leftLabel: 'Что ломается без батчинга',
        leftVal: 'ClickHouse падает в «Too many parts», TimescaleDB тратит CPU на тысячи мелких коммитов WAL.',
        rightLabel: 'Скрытая экономия',
        rightVal: 'Отбрасывание дублирующихся debug-логов и лишних лейблов на агенте часто снижает счёт за хранилище на 30–60% ещё до смены БД.'
      },
      timescale: {
        title: 'TimescaleDB: Hypertables и колоночное сжатие',
        badge: 'PostgreSQL Extension',
        desc: 'Свежий чанк пишется в обычные строковые страницы Postgres с поддержкой UPDATE и уникальных индексов. Остывшие чанки фоновый воркер сжимает в колоночные сегменты с Delta-of-Delta и Gorilla-кодированием.',
        leftLabel: 'Сильная сторона',
        leftVal: 'Полный SQL, ACID-транзакции, JOIN с бизнес-таблицами и PostGIS внутри одного кластера.',
        rightLabel: 'Ограничение',
        rightVal: 'Тяжёлые точечные UPDATE по уже сжатым чанкам декомпрессируют сегмент; не подходит как замена Prometheus на миллионах тегированных серий.'
      },
      victoria: {
        title: 'VictoriaMetrics и VictoriaLogs',
        badge: 'Go · Без JVM',
        desc: 'Собственный движок слияния блоков (близкий по идее к LSM/MergeTree), кэширование индекса на диске с контролем памяти и колоночное хранение потоков логов с фильтрами Блума по токенам.',
        leftLabel: 'Реальная экономия',
        leftVal: 'В 3–5× меньше RAM, чем у Prometheus/Mimir на тех же сериях, и в 5–15× меньше диска/RAM, чем у Elasticsearch на логах.',
        rightLabel: 'Простота внедрения',
        rightVal: 'Single-node версия закрывает нагрузки до ~1–2 млн вставок/сек на одном мощном сервере без кластерной магии.'
      },
      clickhouse: {
        title: 'ClickHouse (MergeTree + Skipping Indexes)',
        badge: 'Columnar OLAP',
        desc: 'Данные лежат в отсортированных по ключу кусках (parts) с разреженным индексом. Для поиска по тексту и идентификаторам поверх гранул строят компактные Bloom-фильтры, а холодные партиции прозрачно уезжают в S3.',
        leftLabel: 'Сильная сторона',
        leftVal: 'Хранит логи, трейсы, метрики и бизнес-события в одном SQL-контуре на десятках и сотнях терабайт.',
        rightLabel: 'Цена владения',
        rightVal: 'Нужно уметь проектировать ORDER BY, следить за слияниями, памятью агрегаций и эксплуатировать кластер с ClickHouse Keeper.'
      },
      pgjoin: {
        title: 'Реляционные JOIN и Continuous Aggregates',
        badge: 'IoT & Product TSDB',
        desc: 'Когда телеметрия напрямую участвует в биллинге, SLA-отчётах или UI клиента («покажи расход по активным грузовикам из зоны Москва за месяц»), один запрос в TimescaleDB заменяет сложный ETL между двумя базами.',
        leftLabel: 'Как ускоряют отчёты',
        leftVal: 'Continuous Aggregates инкрементально поддерживают минутные и часовые витрины поверх свежих данных.',
        rightLabel: 'Точка слома',
        rightVal: 'Если поток событий вырос за 100–200k строк/с или объём сырых рядов ушёл за десятки терабайт, аналитику лучше вынести в ClickHouse.'
      },
      promql: {
        title: 'MetricsQL и LogsQL в одном контуре',
        badge: 'Observability Stack',
        desc: 'MetricsQL полностью совместим с PromQL и добавляет удобные функции сглаживания и работы с пропусками. LogsQL позволяет делать конвейерную фильтрацию, агрегации и поиск по высококардинальным полям за миллисекунды.',
        leftLabel: 'Против Grafana Loki',
        leftVal: 'В отличие от Loki, VictoriaLogs не заставляет прятать trace_id от индекса и не делает медленный перебор гигабайтов текста при поиске одной ошибки.',
        rightLabel: 'Граница применимости',
        rightVal: 'Узкоспециализированный стек наблюдаемости: сложные межтабличные JOIN с продуктовыми данными сюда не переносят.'
      },
      otel: {
        title: 'Единое хранилище OpenTelemetry и S3-тиринг',
        badge: 'Петабайтный масштаб',
        desc: 'В крупных компаниях разрозненные кластеры Elastic (логи), Jaeger/Cassandra (трейсы) и Mimir (метрики) часто консолидируют в ClickHouse: один движок, один язык SQL и дешёвое хранение старых данных в объектном хранилище.',
        leftLabel: 'Новый тип JSON',
        leftVal: 'Динамические атрибуты логов и спанов раскладываются по отдельным сжатым подколонкам без взрыва схемы.',
        rightLabel: 'Главное правило',
        rightVal: 'Обязательно задавайте TTL по партициям и батчинг на OTel Collector (минимум по 5–20 тыс. строк на вставку).'
      }
    };

    const inspectorEl = rootEl.querySelector('#tsdbInspector');
    const svgNodes = rootEl.querySelectorAll('#tsdbArchWidget .svg-node');

    function selectArchNode(key) {
      const item = archInfo[key] || archInfo.timescale;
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
      node.addEventListener('click', () => selectArchNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectArchNode(node.dataset.node);
        }
      });
    });
    selectArchNode('timescale');

    /* 2. Observability & TSDB Stack Calculator */
    const presets = {
      k8s: { series: 30, logs: 400, retention: 30, sqlJoin: 1 },
      iot: { series: 10, logs: 50, retention: 180, sqlJoin: 9 },
      highlogs: { series: 80, logs: 4000, retention: 60, sqlJoin: 4 },
      startup: { series: 5, logs: 50, retention: 14, sqlJoin: 2 }
    };

    const seriesInput = rootEl.querySelector('#seriesInput');
    const logsInput = rootEl.querySelector('#logsInput');
    const retentionInput = rootEl.querySelector('#retentionInput');
    const sqlJoinInput = rootEl.querySelector('#sqlJoinInput');

    const seriesVal = rootEl.querySelector('#seriesVal');
    const logsVal = rootEl.querySelector('#logsVal');
    const retentionVal = rootEl.querySelector('#retentionVal');
    const sqlJoinVal = rootEl.querySelector('#sqlJoinVal');

    const diskCompactVal = rootEl.querySelector('#diskCompactVal');
    const diskElasticHint = rootEl.querySelector('#diskElasticHint');
    const ramMetricsVal = rootEl.querySelector('#ramMetricsVal');
    const ramMetricsHint = rootEl.querySelector('#ramMetricsHint');
    const cardRiskVal = rootEl.querySelector('#cardRiskVal');
    const cardRiskHint = rootEl.querySelector('#cardRiskHint');
    const scoreBarsEl = rootEl.querySelector('#tsdbScoreBars');
    const verdictEl = rootEl.querySelector('#tsdbVerdict');
    const presetBtns = rootEl.querySelectorAll('#tsdbPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function fmtStorage(gb) {
      if (gb < 1) return `${Math.round(gb * 1024)} МБ`;
      if (gb >= 1024) return `${(gb / 1024).toFixed(1)} ТБ`;
      return `${Math.round(gb)} ГБ`;
    }

    function updateCalc() {
      const seriesM = Number(seriesInput.value) / 10; // 0 .. 20.0 M
      const logsGbDay = Number(logsInput.value); // 0 .. 5000
      const retentionDays = Number(retentionInput.value); // 7 .. 365
      const sqlJoin = Number(sqlJoinInput.value); // 0 .. 10

      seriesVal.textContent = `${seriesM.toFixed(1)} млн`;
      logsVal.textContent = logsGbDay >= 1000 ? `${(logsGbDay / 1000).toFixed(1)} ТБ/день` : `${logsGbDay} ГБ/день`;
      retentionVal.textContent = `${retentionDays} ${pluralRu(retentionDays, ['день', 'дня', 'дней'])}`;
      sqlJoinVal.textContent = `${sqlJoin} / 10`;

      const rawLogsTotalGb = logsGbDay * retentionDays;
      const compactDiskGb = rawLogsTotalGb / 10; // ~10x compression in VictoriaLogs/ClickHouse
      const elasticDiskGb = rawLogsTotalGb * 1.35; // inverted index + doc_values + replicas overhead

      diskCompactVal.textContent = rawLogsTotalGb === 0 ? '0 ГБ' : fmtStorage(compactDiskGb);
      diskElasticHint.textContent =
        rawLogsTotalGb === 0
          ? 'Логи не хранятся в этом профиле'
          : `Против ~${fmtStorage(elasticDiskGb)} в Elasticsearch (1 реплика)`;

      // Metrics RAM estimate: ~2.4 GB per 1M active series in VM, ~9.5 GB per 1M in Prometheus/Mimir
      const vmRamGb = seriesM === 0 ? 1 : Math.max(2, Math.round(seriesM * 2.4 + 1));
      const promRamGb = seriesM === 0 ? 2 : Math.max(4, Math.round(seriesM * 9.5 + 2));
      ramMetricsVal.textContent = seriesM === 0 ? 'Нет метрик' : `${vmRamGb} vs ${promRamGb} ГБ`;
      ramMetricsHint.textContent =
        seriesM === 0
          ? 'Основная нагрузка идёт на логи или ряды SQL'
          : `Экономия RAM в VictoriaMetrics: ~${Math.max(1, Math.round(promRamGb - vmRamGb))} ГБ`;

      let riskLabel = 'Низкий';
      let riskHint = 'Индексы серий помещаются с запасом';
      if (seriesM >= 10 || logsGbDay >= 2000) {
        riskLabel = 'Высокий';
        riskHint = 'Prometheus/Elastic резко вырастут в цене; нужен колоночный/VM стек';
      } else if (seriesM >= 4 || logsGbDay >= 500) {
        riskLabel = 'Средний';
        riskHint = 'Следите за churn тегов и откажитесь от индексации всех полей в Lucene';
      }
      cardRiskVal.textContent = riskLabel;
      cardRiskHint.textContent = riskHint;

      const tsScore = clamp(
        Math.round(35 + sqlJoin * 7.2 - seriesM * 2.8 - (logsGbDay / 120) + (logsGbDay <= 100 ? 12 : -8)),
        10,
        96
      );
      const vmScore = clamp(
        Math.round(74 + Math.min(seriesM, 15) * 1.4 + (logsGbDay > 0 && logsGbDay <= 2000 ? 12 : 4) - sqlJoin * 4.5 - (logsGbDay > 3000 ? 8 : 0)),
        18,
        97
      );
      const chScore = clamp(
        Math.round(48 + (logsGbDay / 75) + (retentionDays > 90 ? 10 : 0) + (sqlJoin >= 3 && sqlJoin <= 7 ? 10 : 0) - (logsGbDay < 150 && seriesM < 3 ? 16 : 0)),
        15,
        97
      );
      const promElasticScore = clamp(
        Math.round(68 - seriesM * 3.1 - (logsGbDay / 65) - (retentionDays > 60 ? 10 : 0) - sqlJoin * 3.5),
        8,
        82
      );

      const stacks = [
        { name: 'VictoriaMetrics + Logs', score: vmScore, tag: `${vmRamGb} ГБ RAM` },
        { name: 'ClickHouse (ClickStack)', score: chScore, tag: rawLogsTotalGb > 0 ? `${fmtStorage(compactDiskGb)} диска` : 'SQL OLAP' },
        { name: 'TimescaleDB (Postgres)', score: tsScore, tag: sqlJoin >= 6 ? 'SQL JOIN + ACID' : 'IoT / продукт' },
        { name: 'Prometheus + Elastic', score: promElasticScore, tag: `${promRamGb} ГБ RAM` }
      ];

      scoreBarsEl.innerHTML = stacks
        .map((s) => {
          const fillClass = s.score >= 70 ? 'bar-fill-ok' : s.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${s.name}</strong>
              <div class="bar-track"><div class="bar-fill ${fillClass}" style="width: ${s.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${s.score}/100 · ${s.tag}</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (sqlJoin >= 7 && logsGbDay <= 300) {
        verdict = `Лидирует <strong>TimescaleDB</strong>: временные ряды тесно связаны с реляционными таблицами (${sqlJoin}/10), поэтому выгода от SQL JOIN и отсутствия второго хранилища перевешивает. Включите колоночное сжатие для чанков старше 7 дней и настройте Continuous Aggregates.`;
      } else if (logsGbDay >= 1500 || (logsGbDay >= 800 && retentionDays >= 60)) {
        verdict = `Лидирует <strong>ClickHouse</strong>: при ${logsGbDay} ГБ/день и хранении ${retentionDays} ${pluralRu(retentionDays, ['день', 'дня', 'дней'])} сырой объём достигает ${fmtStorage(rawLogsTotalGb)}. ClickHouse сожмёт его до ~${fmtStorage(compactDiskGb)}, поддержит S3-тиринг и позволит анализировать логи, трейсы и продуктовые события одним SQL-запросом.`;
      } else if (seriesM <= 1 && logsGbDay <= 100 && sqlJoin <= 3) {
        verdict = `На малом масштабе хорошо сработает одиночный узел <strong>VictoriaMetrics + VictoriaLogs</strong> (минимум RAM и обслуживания) либо уже стоящий <strong>Prometheus + Loki</strong>, если команда не хочет менять привычный стек.`;
      } else {
        verdict = `Лидирует <strong>VictoriaMetrics + VictoriaLogs</strong>: стек укладывается в ~${vmRamGb} ГБ RAM для метрик и ~${fmtStorage(compactDiskGb)} диска для логов без тяжёлой JVM и сложного администрирования кластера. Классическая связка Prometheus + Elastic на этом объёме потребует примерно в 4–8 раз больше ресурсов.`;
      }

      verdictEl.innerHTML = verdict;
    }

    [seriesInput, logsInput, retentionInput, sqlJoinInput].forEach((inp) => {
      inp.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateCalc();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        seriesInput.value = p.series;
        logsInput.value = p.logs;
        retentionInput.value = p.retention;
        sqlJoinInput.value = p.sqlJoin;
        updateCalc();
      });
    });
    updateCalc();

    /* 3. Duel Tabs */
    const tabBtns = rootEl.querySelectorAll('#tsdbDuelTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#tsdbDuelTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Quiz (6 questions, answers evenly spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Платформа умного автопарка хранит GPS-координаты 80 000 грузовиков раз в 30 секунд. В личном кабинете нужно джойнить треки с таблицами клиентов, договоров и полигонами геозон PostGIS. Какой движок выбрать первым?',
        options: [
          'Grafana Loki — он дёшево сжимает чанки в S3.',
          'TimescaleDB поверх PostgreSQL — Hypertables, сжатие старых чанков и нативный SQL JOIN с PostGIS без второй БД.',
          'Prometheus — у него есть PromQL для агрегации точек.',
          'Elasticsearch — чтобы индексировать координаты как текст.'
        ],
        answer: 1,
        explanation: 'Когда временные ряды нужно постоянно джойнить с бизнес-таблицами и геоданными PostGIS, TimescaleDB закрывает задачу внутри одного PostgreSQL без отдельного ETL.'
      },
      {
        q: '2. Кластер Prometheus на 6 млн активных серий в Kubernetes съедает 64 ГБ RAM и периодически падает по OOM после массового деплоя подов. Что быстрее и дешевле решит проблему при сохранении совместимости с Grafana и PromQL?',
        options: [
          'Перенести все метрики Kubernetes в TimescaleDB и переписать алерты на SQL.',
          'Выключить алерты на время деплоев.',
          'Перейти на VictoriaMetrics (с vmagent) и одновременно убрать высококардинальные метки с высоким churn.',
          'Увеличить размер диска SSD без изменения движка.'
        ],
        answer: 2,
        explanation: 'VictoriaMetrics совместим с PromQL (MetricsQL) и потребляет в 3–5 раз меньше RAM при высоком churn серий, а чистка лишних лейблов убирает первопричину взрыва кардинальности.'
      },
      {
        q: '3. Команда переехала с Elasticsearch на Grafana Loki ради экономии диска, но теперь поиск по конкретному request_id или user_id за последние 7 дней занимает 40–90 секунд. Почему так вышло и какая альтернатива закрывает оба требования?',
        options: [
          'Loki не индексирует тело лога и сканирует сжатые чанки перебором; VictoriaLogs или ClickHouse с Bloom-индексами дают быстрый поиск по high-cardinality полям при компактном хранении.',
          'Loki хранит логи без сжатия, поэтому чтение с диска упирается в пропускную способность.',
          'В Loki отключён HTTPS, из-за чего Grafana замедляет отрисовку.',
          'Нужно добавить request_id в список label-меток Loki — это ускорит индекс.'
        ],
        answer: 0,
        explanation: 'Добавлять request_id в метки Loki нельзя — это уничтожит индекс потоков. VictoriaLogs (фильтры Блума на токены) и ClickHouse решают поиск по произвольным ID без цены Lucene.'
      },
      {
        q: '4. Крупный e-commerce генерирует 3.5 ТБ сырых логов и трейсов OpenTelemetry в сутки. Аналитики и SRE хотят хранить их 90 дней, выносить старые данные в S3 и строить SQL-отчёты по SLA в разрезе категорий товаров. Что выбрать?',
        options: [
          'Остаться на PostgreSQL с обычным партиционированием по дням.',
          'Поставить TimescaleDB на один сервер с большим диском.',
          'Использовать чистый Prometheus с retention 90 дней.',
          'ClickHouse с OTel Collector, батчевыми вставками, skipping-индексами и тирингом холодных партиций в S3.'
        ],
        answer: 3,
        explanation: 'При 3.5 ТБ/день × 90 дней (>300 ТБ сырых данных) ClickHouse даёт 10–15× сжатие, прозрачный S3-тиринг и полноценный аналитический SQL поверх единого хранилища логов и трейсов.'
      },
      {
        q: '5. В TimescaleDB чанки старше 7 дней переведены в сжатый колоночный формат (segmentby = device_id). Какой паттерн записи резко ухудшит производительность сжатых чанков?',
        options: [
          'Одиночные частые UPDATE и DELETE разрозненных строк внутри уже сжатых старых чанков.',
          'Последовательная вставка свежих показаний в текущий несжатый чанк.',
          'Удаление целых старых чанков целиком через политику drop_chunks.',
          'Чтение агрегатов по одному device_id за последний месяц.'
        ],
        answer: 0,
        explanation: 'Колоночные сегменты оптимизированы под чтение и удаление целиком. Частые случайные изменения в старых сжатых чанках вызывают распаковку и перезапись сегментов.'
      },
      {
        q: '6. После подключения OpenTelemetry Collector напрямую к ClickHouse через HTTP кластер начал выдавать ошибку «Too many parts» через два часа работы. В чём причина?',
        options: [
          'В ClickHouse нельзя хранить строки длиннее 256 байт.',
          'Закончились свободные порты TCP на узле ClickHouse.',
          'Слишком маленькие и частые INSERT (по несколько строк) создают тысячи мелких кусков быстрее, чем фоновый merge успевает их склеивать.',
          'В таблице не создан B-Tree индекс на timestamp.'
        ],
        answer: 2,
        explanation: 'Каждая синхронная вставка в MergeTree создаёт новый part на диске. Спасает буферизация батчей в OTel Collector (по 10–50k строк или раз в 1–5 секунд) либо включение async_insert.'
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
