window.DB_LESSONS['31-open-table-formats-iceberg'] = {
  lead: 'Долгое время аналитику приходилось выбирать между закрытым дорогим DWH и «болотом из Parquet-файлов в S3», где падение скрипта оставляло битые данные. Разбираем, как Apache Iceberg, Delta Lake и Hudi строят ACID-таблицы поверх объектного хранилища, чтобы одни и те же файлы читали Trino, Spark, DuckDB, ClickHouse и Snowflake.',
  html: `
    <section class="lesson-section">
      <h2 id="lakehouse-problem">Почему «папка с Parquet в S3» разваливается в продакшене</h2>
      <p>Объектное хранилище вроде Amazon S3 стоит около $23 за терабайт в месяц, масштабируется практически бесконечно и переживает потерю целого дата-центра. Казалось бы, достаточно раскладывать туда Parquet-файлы по папкам вида <code>dt=2026-03-14/</code> (так работал классический Data Lake в стиле Apache Hive). На практике такая схема ломается на четырёх вещах:</p>
      <ul>
        <li><strong>Нет атомарных коммитов:</strong> если Spark-джоба записала 140 из 200 файлов новой партиции и упала, читатели увидят половину данных. Операции переименования директории в S3 не существует (rename превращается в копирование + удаление каждого объекта).</li>
        <li><strong>Нельзя безопасно обновлять и удалять строки:</strong> чтобы выполнить запрос GDPR на удаление одного клиента из 50 ТБ истории, приходится вручную переписывать десятки директорий, останавливая параллельных читателей.</li>
        <li><strong>Медленное планирование через S3 LIST:</strong> при 500 тысячах файлов в бакете один только обход каталогов до старта запроса занимает десятки секунд и бьёт в лимиты API объектного хранилища.</li>
        <li><strong>Хрупкая схема и партиционирование:</strong> переименование колонки ломает чтение старых файлов, а смена партиционирования с дня на час требует полностью перезалить всю таблицу.</li>
      </ul>
      <p><strong>Open Table Formats (OTF)</strong> — Apache Iceberg, Delta Lake и Apache Hudi — решают эту проблему, добавляя поверх неизменяемых Parquet/ORC-файлов версионированный слой метаданных. Сами данные остаются в дешёвом S3, а таблица получает ACID-снапшоты, Time Travel, эволюцию схемы и доступ из любого совместимого движка без vendor lock-in.</p>
    </section>

    <section class="lesson-section">
      <h2 id="iceberg-metadata-tree">Анатомия Apache Iceberg: дерево метаданных и атомарный коммит</h2>
      <p>Apache Iceberg создали в Netflix именно для того, чтобы навсегда избавиться от <code>S3 LIST</code> и сделать переключение состояния таблицы одной атомарной операцией. Вся таблица описывается неизменяемым деревом из четырёх уровней. Кликните по каждому слою на схеме, чтобы увидеть, как проходит чтение и запись.</p>

      <div class="widget-card" id="icebergMetaWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Слои метаданных Apache Iceberg поверх S3</div>
            <div class="widget-subtitle">Кликните по узлу, чтобы разобрать формат файла, роль при коммите и отсечение данных</div>
          </div>
          <span class="badge badge-cobalt">Iceberg Spec v2/v3</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Дерево метаданных Apache Iceberg: Каталог, Metadata JSON, Manifest List, Manifest Files, Data и Delete Parquet">
              <defs>
                <marker id="iceArrow31" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="12" y="14" width="186" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="24" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">КАТАЛОГ (CAS)</text>

              <rect x="212" y="14" width="352" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="226" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">МЕТАДАННЫЕ В S3 (IMMUTABLE)</text>

              <rect x="578" y="14" width="190" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="590" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">ФАЙЛЫ ДАННЫХ (S3)</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="184" y1="128" x2="226" y2="86" marker-end="url(#iceArrow31)" />
                <line class="svg-arrow" x1="388" y1="118" x2="388" y2="148" marker-end="url(#iceArrow31)" />
                <line class="svg-arrow" x1="480" y1="184" x2="590" y2="86" marker-end="url(#iceArrow31)" />
                <line class="svg-arrow" x1="480" y1="184" x2="590" y2="184" marker-end="url(#iceArrow31)" />
              </g>

              <g class="svg-node active" data-node="catalog" tabindex="0">
                <rect x="26" y="92" width="158" height="72" rx="10" />
                <text class="node-label" x="105" y="122" text-anchor="middle">Iceberg Catalog</text>
                <text class="node-sub" x="105" y="142" text-anchor="middle">REST / Polaris / Glue</text>
              </g>

              <g class="svg-node" data-node="metajson" tabindex="0">
                <rect x="228" y="52" width="320" height="64" rx="10" />
                <text class="node-label" x="388" y="80" text-anchor="middle">Metadata File (v12.metadata.json)</text>
                <text class="node-sub" x="388" y="99" text-anchor="middle">schema · partition-spec · snapshots</text>
              </g>

              <g class="svg-node" data-node="manlist" tabindex="0">
                <rect x="228" y="150" width="154" height="68" rx="10" />
                <text class="node-label" x="305" y="179" text-anchor="middle">Manifest List</text>
                <text class="node-sub" x="305" y="198" text-anchor="middle">Avro · срез снапшота</text>
              </g>

              <g class="svg-node" data-node="manifest" tabindex="0">
                <rect x="394" y="150" width="154" height="68" rx="10" />
                <text class="node-label" x="471" y="179" text-anchor="middle">Manifest Files</text>
                <text class="node-sub" x="471" y="198" text-anchor="middle">Avro · min/max колонок</text>
              </g>

              <g class="svg-node" data-node="datafiles" tabindex="0">
                <rect x="592" y="52" width="162" height="66" rx="10" />
                <text class="node-label" x="673" y="80" text-anchor="middle">Data Files</text>
                <text class="node-sub" x="673" y="100" text-anchor="middle">Parquet / ORC / Avro</text>
              </g>

              <g class="svg-node" data-node="delfiles" tabindex="0">
                <rect x="592" y="150" width="162" height="68" rx="10" />
                <text class="node-label" x="673" y="179" text-anchor="middle">Delete Files (MoR)</text>
                <text class="node-sub" x="673" y="198" text-anchor="middle">Position / Equality</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="icebergInspector"></div>
        </div>
      </div>

      <p>Как происходит атомарный коммит (Optimistic Concurrency Control): писатель создаёт в S3 новые файлы данных, новый Manifest, новый Manifest List и новый файл <code>v13.metadata.json</code>. Пока ни один читатель их не видит — каталог всё ещё указывает на <code>v12.metadata.json</code>. В самом конце писатель делает атомарную операцию <code>Compare-And-Swap</code> (CAS) в каталоге: «если текущий указатель равен <code>v12</code>, переключи на <code>v13</code>». Если за это время другой писатель уже переключил указатель на <code>v13</code>, первый писатель перечитывает свежий снапшот, проверяет отсутствие конфликтов на уровне файлов и повторяет CAS на <code>v14</code>.</p>
    </section>

    <section class="lesson-section">
      <h2 id="iceberg-features">Hidden Partitioning, Evolution и выбор между CoW и MoR</h2>
      <p>Помимо ACID-снапшотов и Time Travel (<code>SELECT * FROM orders FOR SYSTEM_TIME AS OF ...</code>), у Iceberg есть три архитектурных свойства, которые радикально упрощают жизнь Data Platform команде:</p>
      <ul>
        <li><strong>Эволюция схемы по Field ID:</strong> в Iceberg каждая колонка идентифицируется уникальным числовым ID, а не именем. Переименование <code>price</code> в <code>price_usd</code>, добавление или удаление столбца происходит за миллисекунды в метаданных без переписывания петабайтов Parquet и без риска «воскресить» старые данные при создании колонки с тем же именем.</li>
        <li><strong>Hidden Partitioning и Partition Evolution:</strong> аналитику больше не нужно помнить, что таблица разбита по искусственной колонке <code>event_date_str</code> и писать двойной фильтр. Он фильтрует по обычному <code>WHERE event_ts &gt;= '2026-03-01'</code>, а Iceberg сам применяет преобразование <code>day(event_ts)</code>. Ещё сильнее — можно сменить партиционирование с <code>month(ts)</code> на <code>day(ts)</code> на живой таблице: старые файлы останутся помесячными, новые станут подневными, а планировщик прозрачно прочтёт оба среза.</li>
        <li><strong>Copy-on-Write (CoW) против Merge-on-Read (MoR):</strong> при <code>UPDATE</code> или <code>DELETE</code> в режиме CoW движок полностью переписывает затронутые Parquet-файлы. Чтение остаётся максимально быстрым, но изменение одной строки в 256 МБ файле вызывает огромное усиление записи. В режиме MoR рядом с файлом данных дописывается маленький <em>Delete File</em> (Position Delete с точным номером строки или Equality Delete со значением ключа). Запись становится быстрой, но читателям приходится склеивать данные и удаления на лету, пока фоновая компакция не сольёт их.</li>
      </ul>
    </section>

    <section class="lesson-section">
      <h2 id="iceberg-maintenance-sim">Симулятор обслуживания Lakehouse: цена мелких файлов и MoR</h2>
      <p>Open Table Formats не работают в режиме «настроил и забыл». Если писать в Iceberg каждые 2 минуты и не запускать фоновую компакцию, таблица деградирует за неделю. Попробуйте разные режимы записи и обслуживания ниже, чтобы увидеть, как растут файлы, усиление записи и задержка чтения.</p>

      <div class="widget-card" id="icebergLabWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор эксплуатации Iceberg: CoW vs MoR и Compaction</div>
            <div class="widget-subtitle">Влияние частоты коммитов, доли мутаций и регулярности обслуживания на чтение и запись</div>
          </div>
          <span class="badge badge-accent">Lakehouse Ops Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="icePresets">
            <button type="button" class="preset-btn active" data-preset="batch">Часовой батч DWH</button>
            <button type="button" class="preset-btn" data-preset="cdc">CDC-поток (каждые 2 мин)</button>
            <button type="button" class="preset-btn" data-preset="gdpr">Редкие GDPR-удаления</button>
            <button type="button" class="preset-btn" data-preset="neglected">Заброшенная таблица (без компакции)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Коммитов (снапшотов) в час</span>
                <span class="calc-field-val" id="iceCommitsVal">2 / ч</span>
              </span>
              <input type="range" id="iceCommitsInput" min="1" max="60" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля UPDATE / DELETE в потоке</span>
                <span class="calc-field-val" id="iceMutVal">5%</span>
              </span>
              <input type="range" id="iceMutInput" min="0" max="60" step="5" value="5" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Интервал фоновой компакции (часов)</span>
                <span class="calc-field-val" id="iceCompVal">24 ч</span>
              </span>
              <input type="range" id="iceCompInput" min="1" max="168" step="1" value="24" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля режима Merge-on-Read (0% = CoW, 100% = MoR)</span>
                <span class="calc-field-val" id="iceMorVal">0% (CoW)</span>
              </span>
              <input type="range" id="iceMorInput" min="0" max="100" step="100" value="0" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Неуплотнённых файлов в окне</div>
              <div class="metric-value" id="iceFilesVal">96</div>
              <div class="metric-hint" id="iceFilesHint">До следующего rewrite_data_files</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Усиление записи (Write Amp)</div>
              <div class="metric-value" id="iceWriteAmp">4.5×</div>
              <div class="metric-hint" id="iceWriteAmpHint">Перезапись затронутых файлов</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Штраф на чтение и планирование</div>
              <div class="metric-value" id="iceReadPen">1.15×</div>
              <div class="metric-hint" id="iceReadPenHint">По сравнению с идеалом</div>
            </div>
          </div>

          <div class="bar-rows" id="iceHealthBars"></div>
          <div class="calc-verdict" id="iceVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="iceberg-vs-delta-hudi">Дуэль форматов: Apache Iceberg vs Delta Lake vs Apache Hudi</h2>
      <p>Ещё в 2022 году рынок Lakehouse был разделён на три враждующих лагеря. К 2025–2026 году ландшафт консолидировался: <strong>Apache Iceberg</strong> стал фактическим открытым стандартом для мульти-движковых платформ (его поддерживают Snowflake, BigQuery, AWS S3 Tables, DuckDB, ClickHouse, Trino, StarRocks, Flink и Spark), а <strong>Delta Lake</strong> ответил слоем совместимости <strong>UniForm</strong>, который генерирует метаданные Iceberg поверх файлов Delta. Сравните все три формата на вкладках.</p>

      <div class="widget-card" id="otfDuelTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Iceberg vs Delta Lake vs Hudi — инженерное сравнение</div>
            <div class="widget-subtitle">Метаданные, каталоги, совместимость и реальная область применения</div>
          </div>
          <span class="badge badge-violet">Format Duel</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="iceberg">Apache Iceberg</button>
            <button type="button" class="tab-btn" data-tab="delta">Delta Lake (UniForm)</button>
            <button type="button" class="tab-btn" data-tab="hudi">Apache Hudi</button>
            <button type="button" class="tab-btn" data-tab="catalogs">Каталоги (REST / Polaris / S3 Tables)</button>
          </div>

          <div class="tab-panel active" data-panel="iceberg">
            <p><strong>Сильные стороны:</strong> независимое управление Apache Software Foundation, открытая спецификация REST Catalog, Hidden Partitioning, Partition Evolution и самая широкая нативная поддержка во всех современных OLAP-движках.</p>
            <p><strong>Ограничения:</strong> требует выбора и настройки каталога (Polaris, Nessie, Unity, Glue, JDBC); встроенная компакция и expire snapshots не идут в коробке с «голым» S3 — их запускают оркестратором или управляемым сервисом вроде AWS S3 Tables.</p>
          </div>

          <div class="tab-panel" data-panel="delta">
            <p><strong>Сильные стороны:</strong> линейный JSON-журнал транзакций (<code>_delta_log/000001.json</code> + Parquet-чекпоинты каждые 10–100 коммитов), отличная интеграция с Databricks, <strong>Deletion Vectors</strong> (битовые маски удалённых строк вместо перезаписи файлов) и <strong>Liquid Clustering</strong>, заменяющий ручное партиционирование.</p>
            <p><strong>Нюанс:</strong> через <strong>Delta UniForm</strong> (и проект Apache XTable) таблицу Delta могут читать Iceberg-клиенты, но запись в таком режиме обычно остаётся привязанной к экосистеме Delta/Databricks.</p>
          </div>

          <div class="tab-panel" data-panel="hudi">
            <p><strong>Сильные стороны:</strong> изначально создавался в Uber для тяжёлого потокового CDC-приёма с частыми обновлениями по первичному ключу. Имеет встроенные индексы ключей (Bloom, Bucket, Record-Level Index), которые быстро находят, в каком файле лежит обновляемая строка, и умеет запускать асинхронную компакцию прямо внутри писателя.</p>
            <p><strong>Нюанс:</strong> более сложная внутренняя структура метаданных (timeline) и заметно меньшая доля новых внедрений вне специализированных streaming-команд по сравнению с Iceberg и Delta.</p>
          </div>

          <div class="tab-panel" data-panel="catalogs">
            <p>В 2025–2026 главный спор сместился с формата файлов на <strong>каталог</strong> — единую точку контроля прав доступа, CAS-коммитов и фонового обслуживания. На рынке сошлись открытый <strong>Apache Polaris</strong> (вклад Snowflake), <strong>Unity Catalog OSS</strong> (Databricks), <strong>Project Nessie</strong> (git-подобное ветвление таблиц) и облачные сервисы вроде <strong>AWS S3 Tables</strong>, которые берут на себя компакцию и чистку снапшотов автоматически.</p>
          </div>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Параметр</th>
              <th>Apache Iceberg</th>
              <th>Delta Lake</th>
              <th>Apache Hudi</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Модель метаданных</strong></td>
              <td>Дерево (Metadata → Manifest List → Manifest)</td>
              <td>Линейный лог (<code>_delta_log</code> + checkpoints)</td>
              <td>Timeline + Metadata Table</td>
            </tr>
            <tr>
              <td><strong>Быстрые удаления</strong></td>
              <td>Position / Equality Delete Files (v3: Deletion Vectors)</td>
              <td>Deletion Vectors (Roaring Bitmaps)</td>
              <td>Delta Log (Avro) в режиме MoR</td>
            </tr>
            <tr>
              <td><strong>Эволюция партиций</strong></td>
              <td>Нативная (Hidden Partitioning)</td>
              <td>Liquid Clustering (динамическая кластеризация)</td>
              <td>Ограничена (перезапись при смене схемы)</td>
            </tr>
            <tr>
              <td><strong>Индекс по PK для Upsert</strong></td>
              <td>Нет встроенного глобального (поиск по статистике)</td>
              <td>По Z-Order / Liquid Clustering</td>
              <td>Встроенный Record-Level / Bucket Index</td>
            </tr>
            <tr>
              <td><strong>Экосистема движков</strong></td>
              <td>Максимальная (стандарт индустрии)</td>
              <td>Сильная (ядро — Databricks + UniForm)</td>
              <td>Средняя (Spark, Flink, Trino)</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="lakehouse-traps">Четыре скрытые ловушки Lakehouse в продакшене</h2>
      <p>Хранить петабайты в S3 дёшево, но эксплуатация открытых таблиц имеет свои отказы, которые редко попадают в рекламные презентации.</p>

      <div class="accordion-list" id="lakehouseTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Забытые expire_snapshots и remove_orphan_files раздувают счёт S3</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Поскольку Iceberg и Delta хранят историю для Time Travel, обычная команда <code>DELETE</code> или <code>MERGE</code> физически не удаляет старые Parquet-файлы из S3. Если не настроить регулярный <code>expire_snapshots</code> (например, хранить историю 7 дней) и <code>remove_orphan_files</code> (очистка файлов от упавших джоб), объём бакета за пару месяцев вырастает в 5–10 раз относительно живых данных.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Конфликты CAS при десятках параллельных писателей</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Оптимистичная блокировка в каталоге хорошо работает для 2–10 писателей в минуту, но при сотне микросервисов, одновременно коммитящих в одну таблицу, начинаются штормы ретраев и провалы транзакций. В Iceberg пишут через агрегирующие конвейеры (Kafka → Flink / Kafka Connect Iceberg Sink с окном коммита 1–5 минут), а не напрямую из бэкенда.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Накопление Equality Deletes в Merge-on-Read</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Equality Deletes позволяют записать «удали все строки с <code>order_id = 42</code>» без предварительного чтения таблицы. Но при каждом чтении движку приходится сравнивать каждую строку старых Data Files со всеми накопленными Equality Delete файлами (фактически скрытый Anti-Join). Без агрессивной фоновой компакции чтение замедляется на порядок.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Ожидание миллисекундных дашбордов прямо поверх S3</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Чтение метаданных каталога, манифестов и Parquet-файлов из S3 почти всегда стоит сотни миллисекунд или единицы секунд (холодный старт). Если продукту нужны пользовательские графики с p99 &lt; 100 мс и 500 QPS, слой Lakehouse используют как единый источник правды и холодный архив, а горячие витрины догружают в ClickHouse или StarRocks (либо включают локальный SSD-кэш в StarRocks/Doris).</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-31">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте, как вы ориентируетесь в дереве метаданных Iceberg, CoW/MoR и выборе открытого формата таблиц.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-31">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: регламент обслуживания Iceberg-таблицы</div>
        <p>Представьте таблицу <code>events</code> (50 ТБ в S3, поступает 150 ГБ в сутки через Flink каждые 5 минут, 3% записей обновляются в течение первых 48 часов). Распишите в заметках четыре параметра её обслуживания: (1) стратегия CoW или MoR для свежих партиций; (2) целевой размер файла и расписание <code>rewrite_data_files</code>; (3) окно хранения снапшотов (Time Travel) для <code>expire_snapshots</code>; (4) как защититься от orphan files после падений Flink.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Apache Iceberg Table Specification (v2 &amp; v3)</strong> — официальная спецификация дерева метаданных, оптимистичных коммитов, Hidden Partitioning и Deletion Vectors.</li>
        <li><strong>Michael Armbrust et al. — «Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics» (CIDR 2021)</strong> — программная статья о сближении Data Lake и Data Warehouse.</li>
        <li><strong>Ryan Blue (Netflix / Tabular) — доклады по архитектуре Apache Iceberg</strong> — разбор отказов Hive-таблиц в S3 и мотивации каждого слоя метаданных.</li>
        <li><strong>Delta Lake UniForm &amp; Apache XTable Documentation</strong> — механизмы трансляции метаданных между Iceberg, Delta и Hudi без копирования Parquet-файлов.</li>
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

    /* 1. Interactive Iceberg Metadata Diagram */
    const metaNodes = {
      catalog: {
        title: 'Iceberg Catalog (REST, Apache Polaris, Nessie, Glue)',
        badge: 'Единственная точка CAS',
        desc: 'Хранит отображение имени таблицы на путь к текущему Metadata File (например, s3://bucket/db/orders/metadata/v12.metadata.json). Обеспечивает атомарность коммитов через Compare-And-Swap.',
        leftLabel: 'Почему без каталога нельзя',
        leftVal: 'Само объектное хранилище долго не давало надежных многофайловых транзакций. Каталог сериализует переключение версий снапшотов.',
        rightLabel: 'Стандарт 2025–2026',
        rightVal: 'Iceberg REST Catalog позволяет Trino, DuckDB, Spark и Snowflake безопасно читать и писать одну таблицу с единым контролем прав.'
      },
      metajson: {
        title: 'Metadata File (vN.metadata.json)',
        badge: 'Иммутабельный JSON',
        desc: 'Содержит полную историю схем (с числовыми field ID), историю спецификаций партиционирования, список активных снапшотов и указатель current-snapshot-id.',
        leftLabel: 'Time Travel',
        leftVal: 'Чтобы прочитать таблицу по состоянию на вчера, движок просто берёт старый snapshot-id из этого JSON — данные ещё лежат в S3.',
        rightLabel: 'Цена частых коммитов',
        rightVal: 'Каждый коммит создаёт новый JSON. При коммитах каждые 10 секунд без очистки метаданных файл быстро раздувается на мегабайты.'
      },
      manlist: {
        title: 'Manifest List (snap-XXXX.avro)',
        badge: 'Срез одного снапшота',
        desc: 'Один Avro-файл на каждый снапшот. Перечисляет все Manifest-файлы, входящие в эту версию таблицы, плюс диапазоны партиций (min/max partition values) для каждого манифеста.',
        leftLabel: 'Первое отсечение',
        leftVal: 'Планировщик читает Manifest List и мгновенно выкидывает целые Manifest-файлы, чьи даты партиций не пересекаются с WHERE.',
        rightLabel: 'Переиспользование',
        rightVal: 'Неизменённые Manifest-файлы из прошлого снапшота просто переиспользуются по ссылке, поэтому коммит дешёвый.'
      },
      manifest: {
        title: 'Manifest File (Avro)',
        badge: 'Статистика на уровне файлов',
        desc: 'Список конкретных Parquet/ORC файлов данных (или Delete-файлов) вместе со статистикой по каждой колонке: количество строк, null-счётчики, min и max значения.',
        leftLabel: 'Замена S3 LIST',
        leftVal: 'Движок ни разу не вызывает S3 LIST. Он берёт точные URI только тех Parquet-файлов, чьи min/max подходят под фильтр запроса.',
        rightLabel: 'Скрытая оптимизация',
        rightVal: 'Процедура rewrite_manifests объединяет мелкие манифесты и группирует файлы по партициям, ускоряя планирование в разы.'
      },
      datafiles: {
        title: 'Data Files (Parquet / ORC / Avro)',
        badge: 'Иммутабельные данные',
        desc: 'Обычные открытые колоночные файлы в S3. После записи файл никогда не изменяется на месте — это гарантирует изоляцию читателей (Snapshot Isolation) без блокировок.',
        leftLabel: 'Оптимальный размер',
        leftVal: '128–512 МБ на файл: достаточно крупно для последовательного чтения с S3, но позволяет распараллелить скан между десятками воркеров.',
        rightLabel: 'Сортировка внутри',
        rightVal: 'Сортировка (Z-Order / Sort Order) по частым фильтрам вроде tenant_id сужает min/max в манифестах и сокращает чтение в 5–20×.'
      },
      delfiles: {
        title: 'Delete Files (Position / Equality / Deletion Vectors)',
        badge: 'Режим Merge-on-Read',
        desc: 'Позволяют удалять и обновлять строки без немедленной перезаписи гигантских Parquet-файлов. Position Delete хранит пару (путь файла, номер строки); Equality Delete — значение ключа.',
        leftLabel: 'В Iceberg v3',
        leftVal: 'Появились компактные бинарные Deletion Vectors (Puffin / Roaring Bitmap), как в Delta Lake — они резко ускоряют применение удалений при чтении.',
        rightLabel: 'Обязательное условие',
        rightVal: 'Delete-файлы нужно регулярно сливать в новые Data Files через фоновую компакцию, иначе чтение начнёт тормозить.'
      }
    };

    const inspector = rootEl.querySelector('#icebergInspector');
    const svgNodes = rootEl.querySelectorAll('#icebergMetaWidget .svg-node');

    function selectMetaNode(key) {
      const data = metaNodes[key] || metaNodes.catalog;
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
      node.addEventListener('click', () => selectMetaNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectMetaNode(node.dataset.node);
        }
      });
    });
    selectMetaNode('catalog');

    /* 2. Lakehouse Maintenance Simulator */
    const presets = {
      batch: { commits: 1, mut: 5, comp: 24, mor: 0 },
      cdc: { commits: 30, mut: 35, comp: 4, mor: 100 },
      gdpr: { commits: 2, mut: 10, comp: 48, mor: 0 },
      neglected: { commits: 20, mut: 25, comp: 168, mor: 100 }
    };

    const commitsInput = rootEl.querySelector('#iceCommitsInput');
    const mutInput = rootEl.querySelector('#iceMutInput');
    const compInput = rootEl.querySelector('#iceCompInput');
    const morInput = rootEl.querySelector('#iceMorInput');

    const commitsVal = rootEl.querySelector('#iceCommitsVal');
    const mutVal = rootEl.querySelector('#iceMutVal');
    const compVal = rootEl.querySelector('#iceCompVal');
    const morVal = rootEl.querySelector('#iceMorVal');

    const filesEl = rootEl.querySelector('#iceFilesVal');
    const filesHintEl = rootEl.querySelector('#iceFilesHint');
    const waEl = rootEl.querySelector('#iceWriteAmp');
    const waHintEl = rootEl.querySelector('#iceWriteAmpHint');
    const rpEl = rootEl.querySelector('#iceReadPen');
    const rpHintEl = rootEl.querySelector('#iceReadPenHint');
    const barsEl = rootEl.querySelector('#iceHealthBars');
    const verdictEl = rootEl.querySelector('#iceVerdict');
    const presetBtns = rootEl.querySelectorAll('#icePresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateSim() {
      const commits = Number(commitsInput.value);
      const mutPct = Number(mutInput.value);
      const compHours = Number(compInput.value);
      const isMor = Number(morInput.value) === 100;

      commitsVal.textContent = `${commits} / ч`;
      mutVal.textContent = `${mutPct}%`;
      compVal.textContent = `${compHours} ${pluralRu(compHours, ['час', 'часа', 'часов'])}`;
      morVal.textContent = isMor ? 'Merge-on-Read (MoR)' : 'Copy-on-Write (CoW)';

      // Uncompacted files accumulated before next compaction window
      const filesPerCommit = isMor ? (mutPct > 0 ? 3 : 2) : 2;
      const rawFiles = Math.round(commits * compHours * filesPerCommit);
      filesEl.textContent = rawFiles.toLocaleString('ru-RU');
      filesHintEl.textContent =
        rawFiles > 2000
          ? 'Критический переизбыток мелких файлов и манифестов'
          : rawFiles > 400
          ? 'Заметный рост времени планирования запросов'
          : 'Здоровое число файлов в окне';

      // Write Amplification
      const writeAmp = isMor
        ? 1.2 + (mutPct / 100) * 1.4
        : 1.1 + (mutPct / 100) * 28;
      waEl.textContent = `${writeAmp.toFixed(1)}×`;
      waHintEl.textContent = isMor
        ? 'Дописываются только компактные Delete Files'
        : mutPct >= 15
        ? 'CoW переписывает целые Parquet-файлы при каждом UPDATE'
        : 'Умеренная перезапись файлов';

      // Read & Planning Penalty
      const smallFilesPenalty = 1 + Math.min(rawFiles / 1200, 4.5);
      const deleteMergePenalty = isMor ? 1 + (mutPct / 100) * Math.min(compHours / 12, 3.5) : 1.0;
      const totalReadPenalty = smallFilesPenalty * deleteMergePenalty;

      rpEl.textContent = `${totalReadPenalty.toFixed(2)}×`;
      rpHintEl.textContent =
        totalReadPenalty > 3
          ? 'Чтение сильно деградирует (нужна частая компакция)'
          : totalReadPenalty > 1.6
          ? 'Умеренные накладные расходы на слияние и манифесты'
          : 'Близко к скорости чистого Parquet';

      const ingestScore = clamp(Math.round(100 - writeAmp * 4.5 - (commits > 30 && !isMor ? 15 : 0)), 10, 98);
      const readScore = clamp(Math.round(105 - totalReadPenalty * 22), 10, 98);
      const opsScore = clamp(Math.round(95 - (rawFiles > 1500 ? 40 : rawFiles / 50) - (compHours > 72 && commits > 10 ? 25 : 0)), 12, 96);

      const metrics = [
        { name: 'Скорость записи (Ingest)', score: ingestScore, label: `${writeAmp.toFixed(1)}× WA` },
        { name: 'Скорость чтения (BI / SQL)', score: readScore, label: `${totalReadPenalty.toFixed(2)}× штраф` },
        { name: 'Здоровье метаданных', score: opsScore, label: `${rawFiles} ${pluralRu(rawFiles, ['файл', 'файла', 'файлов'])}` }
      ];

      barsEl.innerHTML = metrics
        .map((m) => {
          const fill = m.score >= 70 ? 'bar-fill-ok' : m.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${m.name}</strong>
              <div class="bar-track"><div class="bar-fill ${fill}" style="width: ${m.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${m.score}/100 · ${m.label}</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (!isMor && mutPct >= 20 && commits >= 6) {
        verdict = `<strong>Перегрузка на записи:</strong> при ${commits} коммитах/ч и ${mutPct}% обновлений стратегия Copy-on-Write переписывает гигабайты старых Parquet на каждом батче (${writeAmp.toFixed(1)}×). Переключайте таблицу на <strong>Merge-on-Read</strong> и запускайте компакцию каждые 2–6 часов.`;
      } else if (rawFiles > 1500) {
        verdict = `<strong>Авария мелких файлов:</strong> за ${compHours} ч без обслуживания накопится ${rawFiles} ${pluralRu(rawFiles, ['файл', 'файла', 'файлов'])}. Чтение и планирование замедляются в ${totalReadPenalty.toFixed(1)}×. Сократите интервал <code>rewrite_data_files</code> или укрупните окно коммитов.`;
      } else if (isMor && compHours >= 24 && mutPct >= 20) {
        verdict = `<strong>Накопление Delete Files:</strong> запись идёт быстро, но при редкой компакции (раз в ${compHours} ч) читатели платят штраф ${totalReadPenalty.toFixed(2)}× за склейку удалений на лету. Сократите интервал компакции до 2–6 часов.`;
      } else {
        verdict = `<strong>Сбалансированный режим:</strong> выбранная стратегия (${isMor ? 'Merge-on-Read' : 'Copy-on-Write'}) и расписание компакции удерживают и усиление записи (${writeAmp.toFixed(1)}×), и штраф на чтение (${totalReadPenalty.toFixed(2)}×) в здоровом коридоре.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [commitsInput, mutInput, compInput, morInput].forEach((el) => {
      el.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateSim();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        commitsInput.value = p.commits;
        mutInput.value = p.mut;
        compInput.value = p.comp;
        morInput.value = p.mor;
        updateSim();
      });
    });
    updateSim();

    /* 3. Tabs */
    const tabBtns = rootEl.querySelectorAll('#otfDuelTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#otfDuelTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#lakehouseTraps .accordion-item').forEach((item) => {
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
        q: '1. Как Apache Iceberg обеспечивает атомарность коммита новой порции данных в S3, где нет транзакций между объектами?',
        options: [
          'Блокирует весь бакет S3 на чтение на время записи Parquet-файлов.',
          'Сначала записывает новые неизменяемые Data/Manifest/Metadata файлы в S3, а затем одной атомарной операцией Compare-And-Swap (CAS) переключает указатель текущей версии в каталоге.',
          'Хранит все новые записи в оперативной памяти каталога до конца дня.',
          'Переименовывает папку с партицией после завершения работы Spark.'
        ],
        answer: 1,
        explanation: 'Читатели видят только старую версию метаданных, пока CAS-переключение указателя в каталоге не завершится успешно. При сбое до CAS старые данные остаются нетронутыми.'
      },
      {
        q: '2. Таблица Iceberg объёмом 80 ТБ три года партиционировалась по месяцам, но трафик вырос в 20 раз, и теперь нужны дневные партиции. Что потребуется сделать?',
        options: [
          'Создать новую таблицу и переписать все 80 ТБ истории, иначе Iceberg не сможет читать смешанные партиции.',
          'Отключить все индексы в Manifest List и перейти на S3 LIST.',
          'Включить Partition Evolution в метаданных: старые файлы останутся с месячными партициями, новые будут писаться по дням, а планировщик прозрачно прочтёт оба периода.',
          'Конвертировать все файлы из Parquet в Avro.'
        ],
        answer: 2,
        explanation: 'Iceberg хранит историю partition-spec в метаданных и привязывает каждый Manifest к его спецификации, поэтому партиционирование меняется на лету без переписывания старых данных.'
      },
      {
        q: '3. Поток CDC обновляет 25% строк в активных партициях Iceberg каждые 3 минуты. В режиме Copy-on-Write джоба перестала успевать за окном. Какая мера решает проблему архитектурно?',
        options: [
          'Перевести таблицу в режим Merge-on-Read (MoR), чтобы писать компактные Delete Files при коммите, и настроить регулярную фоновую компакцию.',
          'Уменьшить размер Parquet-файлов до 1 МБ, чтобы переписывать меньше данных.',
          'Отключить Time Travel и удалить каталог Iceberg.',
          'Перенести метаданные из Avro в CSV.'
        ],
        answer: 0,
        explanation: 'Merge-on-Read радикально снижает усиление записи при частых UPDATE/DELETE, перенося пересборку файлов в асинхронную компакцию.'
      },
      {
        q: '4. После запуска ежедневных DELETE-запросов в Iceberg объём занятого места в S3 не уменьшился, а за два месяца вырос в 4 раза. В чём причина?',
        options: [
          'Формат Parquet не поддерживает удаление колонок.',
          'S3 тарифицирует удалённые файлы в двойном размере.',
          'Из-за иммутабельности и Time Travel старые файлы остаются в бакете до тех пор, пока не запущены процедуры expire_snapshots и remove_orphan_files.',
          'Каждый DELETE дублирует Manifest List на все узлы кластера.'
        ],
        answer: 2,
        explanation: 'Пока на старый файл ссылается хотя бы один неистекший снапшот, физически из S3 он не удаляется. Регулярная чистка снапшотов обязательна.'
      },
      {
        q: '5. Почему в Iceberg переименование колонки или удаление столбца с последующим добавлением нового столбца с тем же именем не приводит к подмене данных из старых Parquet-файлов?',
        options: [
          'Потому что Iceberg при переименовании сразу перезаписывает все исторические файлы.',
          'Потому что в Iceberg запрещено переименовывать колонки.',
          'Потому что чтение идёт строго по порядковому номеру колонки в SELECT.',
          'Потому что каждая колонка привязана к уникальному неизменному числовому Field ID, а не к строковому имени.'
        ],
        answer: 3,
        explanation: 'Идентификация по Field ID гарантирует безопасную эволюцию схемы: новая колонка с тем же именем получает новый ID и не подхватывает данные старой.'
      },
      {
        q: '6. Команде нужен продуктовый дашборд внутри личного кабинета клиентов с 300 QPS и задержкой p99 до 80 мс. Менеджер предлагает «подключить дашборд напрямую к Iceberg в S3 через Trino, чтобы не платить за ClickHouse». Каков главный риск?',
        options: [
          'Iceberg не поддерживает SQL-запросы с GROUP BY.',
          'S3-метаданные и чтение Parquet по сети дают задержки в сотни миллисекунд и секунды, а Trino не рассчитан на высокую конкурентность с SLA 80 мс — нужен слой serving-витрин (ClickHouse / StarRocks).',
          'Trino умеет читать только формат Delta Lake.',
          'Объектное хранилище S3 блокирует доступ при более чем 10 запросах в секунду.'
        ],
        answer: 1,
        explanation: 'Lakehouse идеален как дешёвый открытый слой хранения, ETL и ad-hoc/BI, но для высококонкурентной user-facing аналитики с p99 < 100 мс поверх него ставят serving OLAP-движок.'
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
