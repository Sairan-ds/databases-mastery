window.DB_LESSONS['23-kv-and-wide-column-modeling'] = {
  lead: 'В реляционной базе сначала проектируют таблицы сущностей, а потом пишут запросы. В Cassandra, ScyllaDB и DynamoDB порядок обратный: схема рождается из списка конкретных запросов. Разбираем, как проектировать ключи, почему неограниченные партиции и tombstones кладут кластер, и где проходит граница применимости Wide-Column.',
  html: `
    <section class="lesson-section">
      <h2 id="query-first-mindset">От сущностей к запросам: почему Wide-Column переворачивает SQL</h2>
      <p>Команды с опытом в PostgreSQL при переходе на Cassandra, ScyllaDB или DynamoDB часто повторяют одну и ту же ошибку: переносят нормализованную схему один к одному. Создают таблицу <code>users</code>, рядом <code>orders</code>, отдельно <code>order_items</code>, а потом пытаются склеивать данные в коде приложения. Через месяц задержка чтения вырастает в десять раз, а разработчики приходят к выводу, что NoSQL не работает.</p>
      <p>Корень проблемы в физике хранилища. Wide-Column база распределяет строки по десяткам узлов через хэш ключа партиции (Partition Key) и раскладывает данные внутри диска в LSM-деревьях. В ней нет распределённых <code>JOIN</code>, а сканирование без ключа партиции заставляет координатор опрашивать все узлы кластера сразу (full cluster scan). Чтобы получить чтение за 2–5 мс на сотнях терабайт, <strong>один запрос чтения должен попадать строго в одну партицию на одном узле</strong>.</p>
      <p>Из этого рождается метод <strong>Query-First Data Modeling</strong>: сначала фиксируют точный список запросов приложения, и под каждый уникальный способ фильтрации проектируют отдельную таблицу. Хранилище стоит дёшево, а случайные сетевые походы по кластеру дороги, поэтому данные сознательно дублируют при записи ради мгновенного последовательного чтения.</p>

      <div class="callout callout-note">
        <div class="callout-title">Цена гибкости</div>
        <p>В PostgreSQL появление нового фильтра «покажи заказы со статусом X за последний месяц по курьеру Y» решается одним индексом <code>CREATE INDEX CONCURRENTLY</code> за полчаса. В Cassandra или DynamoDB новый паттерн доступа обычно означает создание новой таблицы, изменение кода записи (двойная запись или CDC) и бэкфилл исторических данных на терабайты.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="partition-clustering-anatomy">Анатомия ключа: Partition Key, Clustering Key и раскладка на диске</h2>
      <p>Первичный ключ в CQL (Cassandra / ScyllaDB) состоит из двух частей: <code>PRIMARY KEY ((partition_key), clustering_col1, clustering_col2)</code>. В DynamoDB им соответствуют Partition Key (PK) и Sort Key (SK). Эти две части отвечают за совершенно разные уровни физики: первая решает, <em>на какой сервер</em> ляжет строка, вторая определяет <em>порядок байтов внутри файла SSTable</em> на этом сервере.</p>

<pre><code>CREATE TABLE messages_by_channel (
  channel_id   uuid,
  bucket       int,          -- номер 10-дневного окна, например 202604
  message_id   timeuuid,     -- сортировка по времени внутри бакета
  author_id    uuid,
  body         text,
  PRIMARY KEY ((channel_id, bucket), message_id)
) WITH CLUSTERING ORDER BY (message_id DESC);</code></pre>

      <p>В примере выше составной ключ <code>(channel_id, bucket)</code> хэшируется функцией Murmur3 и отправляет все сообщения одного канала за 10 дней на один набор реплик. Внутри партиции строки физически отсортированы по убыванию <code>message_id</code>. Запрос последних 50 сообщений читает один непрерывный диапазон диска без сортировки в памяти.</p>
      <p>Кликните по блокам на схеме ниже, чтобы проследить путь записи и чтения через хэш-кольцо, партицию и файлы SSTable.</p>

      <div class="widget-card" id="wcLayoutWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Физическая раскладка Wide-Column: от Partition Key до SSTable</div>
            <div class="widget-subtitle">Выберите элемент схемы, чтобы увидеть его роль в латентности и отказоустойчивости</div>
          </div>
          <span class="badge badge-cobalt">Storage Anatomy</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 250" role="img" aria-label="Путь данных от Partition Key через токен-кольцо, кластерную сортировку и SSTable с tombstones">
              <defs>
                <marker id="wc23Arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="234" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">МАРШРУТИЗАЦИЯ</text>

              <rect x="266" y="14" width="246" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="280" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ПАРТИЦИЯ НА УЗЛЕ</text>

              <rect x="530" y="14" width="236" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="544" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ДИСК (LSM / SSTABLE)</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="131" y1="116" x2="131" y2="148" marker-end="url(#wc23Arrow)" />
                <line class="svg-arrow" x1="234" y1="180" x2="282" y2="86" marker-end="url(#wc23Arrow)" />
                <line class="svg-arrow" x1="389" y1="116" x2="389" y2="148" marker-end="url(#wc23Arrow)" />
                <line class="svg-arrow" x1="496" y1="84" x2="544" y2="84" marker-end="url(#wc23Arrow)" />
                <line class="svg-arrow" x1="496" y1="180" x2="544" y2="180" marker-end="url(#wc23Arrow)" />
              </g>

              <g class="svg-node active" data-node="pk" tabindex="0">
                <rect x="30" y="52" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="79" text-anchor="middle">Partition Key + Bucket</text>
                <text class="node-sub" x="131" y="98" text-anchor="middle">Murmur3(channel_id, bucket)</text>
              </g>

              <g class="svg-node" data-node="ring" tabindex="0">
                <rect x="30" y="150" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="177" text-anchor="middle">Token Ring / Реплики</text>
                <text class="node-sub" x="131" y="196" text-anchor="middle">RF=3 · LOCAL_QUORUM</text>
              </g>

              <g class="svg-node" data-node="clustering" tabindex="0">
                <rect x="284" y="52" width="210" height="62" rx="10" />
                <text class="node-label" x="389" y="79" text-anchor="middle">Clustering Order</text>
                <text class="node-sub" x="389" y="98" text-anchor="middle">сортировка по timeuuid DESC</text>
              </g>

              <g class="svg-node" data-node="wide" tabindex="0">
                <rect x="284" y="150" width="210" height="62" rx="10" />
                <text class="node-label" x="389" y="177" text-anchor="middle">Размер партиции</text>
                <text class="node-sub" x="389" y="196" text-anchor="middle">цель: &lt; 100 МБ и &lt; 100k строк</text>
              </g>

              <g class="svg-node" data-node="bloom" tabindex="0">
                <rect x="546" y="52" width="204" height="62" rx="10" />
                <text class="node-label" x="648" y="79" text-anchor="middle">Bloom + Partition Index</text>
                <text class="node-sub" x="648" y="98" text-anchor="middle">пропуск лишних SSTable</text>
              </g>

              <g class="svg-node" data-node="tombstone" tabindex="0">
                <rect x="546" y="150" width="204" height="62" rx="10" />
                <text class="node-label" x="648" y="177" text-anchor="middle">Tombstones + TTL</text>
                <text class="node-sub" x="648" y="196" text-anchor="middle">живут до gc_grace_seconds</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="wcLayoutInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="bucketing-and-sizing">Неограниченные партиции и Time Bucketing</h2>
      <p>Самая частая производственная авария в Wide-Column хранилищах — неограниченный рост партиции (unbounded partition). Допустим, вы выбрали <code>PRIMARY KEY (sensor_id, ts)</code> для датчика IoT, который шлёт показания каждую секунду. За сутки накапливается 86 400 строк, за год — 31.5 млн строк и гигабайты данных в одной партиции.</p>
      <p>Одна партиция не дробится между серверами: она всегда лежит целиком на одних и тех же репликах. Когда её объём переваливает за 100–200 МБ (в Cassandra 4/5 и ScyllaDB пороги предупреждений начинаются со 100 МБ), compaction начинает переписывать гигантский блок целиком, индекс внутри партиции раздувает RAM, а стриминг при замене упавшего узла затягивается на часы. В DynamoDB жёсткий физический потолок одной партиции для LSI составляет 10 ГБ, а пропускная способность упирается в 1 000 WCU и 3 000 RCU на партицию.</p>
      <p>Решает проблему <strong>Time Bucketing</strong> (или искусственный шардинг ключа): в Partition Key добавляют временное окно (час, сутки, декаду, месяц) или суффикс <code>shard_id = hash(id) % N</code>. Подберите параметры нагрузки в симуляторе ниже и проверьте, как размер бакета и доля удалений влияют на здоровье партиции.</p>

      <div class="widget-card" id="wcSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор партиции и риска Tombstone-шторма</div>
            <div class="widget-subtitle">Подберите временной бакет так, чтобы партиция оставалась быстрой и компактной</div>
          </div>
          <span class="badge badge-accent">Partition Sizing Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="wcPresets">
            <button type="button" class="preset-btn active" data-preset="chat">Крупный чат-канал</button>
            <button type="button" class="preset-btn" data-preset="iot">Датчик телеметрии (1/сек)</button>
            <button type="button" class="preset-btn" data-preset="queue">Очередь задач (антипаттерн)</button>
            <button type="button" class="preset-btn" data-preset="orders">История заказов клиента</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Записей в партицию в сутки</span>
                <span class="calc-field-val" id="wcWritesVal">12 000</span>
              </span>
              <input type="range" id="wcWritesInput" min="500" max="100000" step="500" value="12000" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Средний размер строки (байт)</span>
                <span class="calc-field-val" id="wcRowVal">640 Б</span>
              </span>
              <input type="range" id="wcRowInput" min="128" max="4096" step="128" value="640" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Длина временного бакета (дней)</span>
                <span class="calc-field-val" id="wcBucketVal">10 дней</span>
              </span>
              <input type="range" id="wcBucketInput" min="1" max="365" step="1" value="10" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля удалений / перезаписей с NULL</span>
                <span class="calc-field-val" id="wcDelVal">5%</span>
              </span>
              <input type="range" id="wcDelInput" min="0" max="95" step="5" value="5" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Объём одной партиции</div>
              <div class="metric-value" id="wcPartSize">73.2 МБ</div>
              <div class="metric-hint" id="wcPartHint">Норма: до 100 МБ</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Строк в партиции</div>
              <div class="metric-value" id="wcRowCount">120 000</div>
              <div class="metric-hint" id="wcRowHint">Влияет на индекс и compaction</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Tombstones на чтение</div>
              <div class="metric-value" id="wcTombCount">6 000</div>
              <div class="metric-hint" id="wcTombHint">Порог отказа: 100 000</div>
            </div>
          </div>

          <div class="bar-rows" id="wcRiskBars"></div>
          <div class="calc-verdict" id="wcVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="tombstone-storms">Tombstone-шторм: почему удаления и очереди убивают LSM-хранилище</h2>
      <p>Из-за иммутабельной природы SSTable удаление строки в Cassandra и ScyllaDB не стирает байты с диска. Вместо этого движок записывает маркер удаления — <strong>tombstone</strong>. Физически маркер исчезнет только после того, как пройдёт период <code>gc_grace_seconds</code> (по умолчанию 10 дней, чтобы успел отработать repair на упавших репликах) и все SSTable, содержащие старую строку и маркер, сольются в compaction.</p>
      <p>Пока маркеры живы, любой запрос диапазона внутри партиции обязан прочитать их все в память, чтобы убедиться, какие строки скрыты. В Cassandra срабатывают защитные предохранители: при 1 000 прочитанных tombstones пишется предупреждение в лог, а при 100 000 (<code>tombstone_failure_threshold</code>) запрос падает с исключением <code>TombstoneOverwhelmingException</code>.</p>
      <p>Три неочевидных источника tombstones в продакшене:</p>
      <ul>
        <li><strong>Очередь задач на таблице Wide-Column.</strong> Вы кладёте 50 000 задач в одну партицию <code>queue_id = 'default'</code>, воркеры читают с начала и удаляют выполненные. Через сутки в начале партиции лежит 50 000 tombstones, и каждый <code>SELECT ... LIMIT 10</code> сканирует десятки тысяч мёртвых меток, роняя кластер.</li>
        <li><strong>Запись <code>null</code> в необязательные колонки.</strong> Драйвер ORM, вставляющий полную структуру со значениями <code>null</code> для пустых полей, создаёт ячейковый tombstone на каждое пустое поле в каждой вставленной строке.</li>
        <li><strong>Перезапись коллекций (<code>list</code>, <code>set</code>, <code>map</code>) целиком.</strong> Команда <code>SET tags = {'a', 'b'}</code> сначала кладёт range tombstone на старую коллекцию, а потом дописывает новую.</li>
      </ul>

      <div class="callout callout-trap">
        <div class="callout-title">Спасение для временных рядов: TWCS</div>
        <p>Если данные живут фиксированное время (например, логи или метрики с TTL 30 дней), используйте <strong>TimeWindowCompactionStrategy (TWCS)</strong> с одинаковым TTL на все строки и без точечных <code>DELETE</code>. Тогда целая SSTable истекает одновременно и удаляется с диска одной операцией <code>unlink()</code> без чтения tombstones.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="denormalization-duel">Дуэль моделей: денормализация Wide-Column против нормализации SQL</h2>
      <p>В реляционной базе нормализация защищает от аномалий обновления: имя пользователя хранится в одной строке, а на него ссылаются тысячи заказов. В Wide-Column ради скорости чтения имя или заголовок часто копируют в 3–5 проекций. Переключите вкладки ниже, чтобы сравнить цену обеих моделей на реальных событиях в жизни продукта.</p>

      <div class="widget-card" id="wcDuelTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Query-First Wide-Column против нормализованного SQL</div>
            <div class="widget-subtitle">Четыре сценария эксплуатации, где проявляется настоящая цена выбора</div>
          </div>
          <span class="badge badge-violet">Modeling Duel</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="newfilter">Новый фильтр</button>
            <button type="button" class="tab-btn" data-tab="update">Правка поля</button>
            <button type="button" class="tab-btn" data-tab="scale">Рост записи 10×</button>
            <button type="button" class="tab-btn" data-tab="tco">Команда и TCO</button>
          </div>

          <div class="tab-panel active" data-panel="newfilter">
            <p><strong>Сценарий:</strong> продакт просит добавить в админку поиск заказов по номеру телефона и статусу доставки.</p>
            <p><strong>PostgreSQL:</strong> один <code>CREATE INDEX CONCURRENTLY ON orders (phone, status)</code>. Занимает 15–40 минут, код записи не меняется, исторические данные доступны сразу.</p>
            <p><strong>Wide-Column:</strong> таблица <code>orders_by_user</code> бесполезна. Создаётся таблица <code>orders_by_phone_status</code>, добавляется синхронизация записи (Outbox/CDC или батч-запись), запускается Spark/мигратор для переноса миллиарда старых строк. Срок — 1–2 недели инженерного времени.</p>
          </div>

          <div class="tab-panel" data-panel="update">
            <p><strong>Сценарий:</strong> пользователь сменил название компании, которое продублировано в четырёх таблицах-проекциях.</p>
            <p><strong>PostgreSQL:</strong> один <code>UPDATE companies SET name = ... WHERE id = ...</code> внутри ACID-транзакции. Аномалий рассинхрона нет.</p>
            <p><strong>Wide-Column:</strong> нужно обновить все четыре таблицы. Logged Batch в Cassandra гарантирует лишь атомарность доставки, но не изоляцию и не транзакцию между партициями; при большой нагрузке кросс-партиционные батчи перегружают координатор. В реальных системах денормализованные копии либо не обновляют задним числом (исторический снимок), либо синхронизируют асинхронно через CDC.</p>
          </div>

          <div class="tab-panel" data-panel="scale">
            <p><strong>Сценарий:</strong> поток событий вырос с 15k до 150k записей в секунду, общий объём достиг 40 ТБ.</p>
            <p><strong>PostgreSQL:</strong> одиночный узел упирается в WAL, IOPS, bloat и время репликации; приходится внедрять ручное шардирование или Citus и переписывать кросс-шардовые запросы.</p>
            <p><strong>Wide-Column (ScyllaDB / DynamoDB / Cassandra):</strong> при грамотном Partition Key без горячих ключей добавление узлов (или авто-сплит в DynamoDB) масштабирует пропускную способность линейно с сохранением p99 в пределах 3–10 мс.</p>
          </div>

          <div class="tab-panel" data-panel="tco">
            <p><strong>Сценарий:</strong> оценка стоимости владения на 2 года для продуктовой команды из 12 бэкендеров.</p>
            <p><strong>PostgreSQL:</strong> схему понимает каждый разработчик, десятки готовых миграторов, богатый SQL для отчётов и разбора инцидентов, минимальный риск архитектурного болота.</p>
            <p><strong>Wide-Column:</strong> требует строгой дисциплины ревью схемы, регулярного repair, контроля размеров партиций и мониторинга tombstones. Оправдан там, где профиль доступа стабилен годами (мессенджер, лента телеметрии, профиль игрока, каталог сессий).</p>
          </div>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Критерий</th>
              <th>Wide-Column (Scylla / Cassandra / DynamoDB)</th>
              <th>Реляционная БД (PostgreSQL / MySQL)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Стабильность запросов</strong></td>
              <td>Фиксированные 3–8 паттернов на годы вперёд</td>
              <td>Частые изменения фильтров, ad-hoc отчёты</td>
            </tr>
            <tr>
              <td><strong>Объём и скорость записи</strong></td>
              <td class="mono">50k–1M+ write/s, 10–500 ТБ</td>
              <td class="mono">До 20–50k write/s, до 5–15 ТБ на узел</td>
            </tr>
            <tr>
              <td><strong>Отказоустойчивость записи</strong></td>
              <td>Multi-DC active-active (кворум без единого лидера)</td>
              <td>Один лидер на запись (или NewSQL ценой RTT)</td>
            </tr>
            <tr>
              <td><strong>Модель обновлений</strong></td>
              <td>Append-heavy, редкие удаления, TTL целыми окнами</td>
              <td>Частые точечные UPDATE, сложные транзакции</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="wide-column-traps">Четыре признака, что вы зря выбрали Wide-Column</h2>
      <p>Перед защитой RFC с Cassandra, ScyllaDB или DynamoDB проверьте проект по этим четырём маркерам. Если совпало хотя бы два, почти наверняка стоит остаться на PostgreSQL (или развести хранение на Postgres + ClickHouse).</p>

      <div class="accordion-list" id="wcTrapsAccordion">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Признак 1. В запросах регулярно появляется ALLOW FILTERING или вторичные индексы</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Опция <code>ALLOW FILTERING</code> в CQL честно предупреждает: база собирается прочитать миллионы строк с нескольких узлов и выбросить 99% из них в памяти координатора. Вторичные индексы (даже современные SAI в Cassandra 5) плохо работают на колонках с очень высокой или очень низкой кардинальностью и всё равно бьют по всем узлам, если не указан Partition Key.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Признак 2. Данные активно обновляются по статусам или удаляются поштучно</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Типичный пример — таблица активных заказов, где строка пять раз меняет статус, а потом удаляется или переносится. Если статус входит в ключ, приходится удалять старую строку и вставлять новую, плодя tombstones. В реляционной БД такой цикл жизни строки естественен, а в Wide-Column он быстро превращается в борьбу с compaction.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Признак 3. Нужны транзакции на несколько сущностей или строгий баланс</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Lightweight Transactions (LWT через Paxos/Raft) в Cassandra и <code>TransactWriteItems</code> в DynamoDB работают, но требуют 2–4 сетевых раунд-трипа и резко снижают пропускную способность на горячих ключах. Если ядро бизнеса — переводы денег, списания остатков и сложные инварианты, берите SQL или Distributed SQL.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Признак 4. Общая база весит меньше 2 ТБ, а пиковая запись ниже 15k RPS</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>На этом масштабе один хорошо настроенный сервер PostgreSQL с партиционированием и NVMe справляется с запасом, сохраняя транзакции, <code>JOIN</code> и простоту развития продукта. Сложность денормализованных таблиц в Wide-Column начинает окупаться там, где одиночный SQL-узел физически упирается в потолок записи, объёма или требует active-active в нескольких дата-центрах.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев моделирования</h2>
      <p>Выберите решение для каждой задачи с учётом физики партиций, tombstones и стоимости эволюции схемы.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: спроектируйте ключ партиции для ленты событий</div>
        <p>Представьте сервис истории операций для 10 млн пользователей. У обычного клиента 5 операций в месяц, а у корпоративных мерчантов (0.1% аккаунтов) — до 200 000 операций в сутки. Запишите в заметки схему <code>PRIMARY KEY</code> для ScyllaDB или DynamoDB: какой временной бакет выбрать, как защититься от горячей партиции у мерчантов и как приложение будет собирать последние 50 операций на границе бакета.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>ScyllaDB University — Data Modeling Best Practices</strong> — подробный практический разбор выбора Partition Key, бакетирования и ограничений размера партиций.</li>
        <li><strong>Jeff Carpenter &amp; Eben Hewitt — «Cassandra: The Definitive Guide» (3rd Edition, O’Reilly)</strong> — классическое руководство по Query-First проектированию, внутреннему формату SSTable и жизненному циклу tombstones.</li>
        <li><strong>Alex DeBrie — «The DynamoDB Book»</strong> — системный разбор шаблонов проектирования ключей, борьбы с hot partitions и границ Single-Table Design.</li>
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

    /* 1. Interactive Storage Layout SVG */
    const nodeDetails = {
      pk: {
        title: 'Partition Key + Time Bucket',
        badge: 'Единица распределения',
        desc: 'Значение Partition Key проходит через хэш-функцию (Murmur3 в Cassandra/ScyllaDB) и превращается в 64-битный токен. Добавление временного бакета (например, год-месяц или 10-дневное окно) ограничивает верхний размер одной партиции.',
        leftLabel: 'Что пойдёт не так при плохом выборе',
        leftVal: 'Низкая кардинальность ключа (например, status или country) соберёт весь трафик на 1–3 узлах из 20 и создаст hot partition.',
        rightLabel: 'Хорошее правило',
        rightVal: 'Количество партиций должно в сотни раз превышать число ядер кластера, а горячие ключи — дробиться по бакету или write-sharding.'
      },
      ring: {
        title: 'Token Ring и кворумная репликация',
        badge: 'RF=3 · LOCAL_QUORUM',
        desc: 'Координатор (или shard-aware драйвер) по токену сразу знает, какие три узла владеют партицией, и отправляет запрос напрямую им. При LOCAL_QUORUM достаточно ответа двух из трёх реплик.',
        leftLabel: 'Почему нет JOIN',
        leftVal: 'Две разные партиции почти наверняка лежат на разных физических машинах. Склеивать их на лету при каждом запросе слишком дорого по сети.',
        rightLabel: 'Цена пропуска Partition Key',
        rightVal: 'Запрос без Partition Key превращается в scatter-gather по всем токенам кластера и деградирует пропорционально числу узлов.'
      },
      clustering: {
        title: 'Clustering Key (Sort Key)',
        badge: 'Порядок на диске',
        desc: 'Определяет физическую сортировку строк внутри одной партиции. Диапазонный запрос WHERE message_id < X LIMIT 50 выполняется последовательным чтением одного участка файла.',
        leftLabel: 'Скрытая сила',
        leftVal: 'Кластерная сортировка заменяет тяжёлый ORDER BY в памяти: данные уже лежат в нужном порядке (например, свежие сверху).',
        rightLabel: 'Ограничение',
        rightVal: 'Фильтровать по второму clustering-столбцу без фиксации первого нельзя — работает то же правило префикса, что и в составном B-Tree.'
      },
      wide: {
        title: 'Размер партиции (Wide Partition)',
        badge: 'Цель: < 100 МБ',
        desc: 'Хотя технически партиция вмещает до 2 млрд ячеек, на практике проблемы начинаются после 100–200 МБ: растёт давление на кэш индексов, утяжеляется compaction и ремонт реплик.',
        leftLabel: 'Симптомы переростка',
        leftVal: 'Отдельный узел внезапно тратит в 3–5 раз больше CPU/RAM, в логах появляются large partition warnings, а p99 прыгает до секунд.',
        rightLabel: 'Как чинить заранее',
        rightVal: 'Оценивайте максимальный поток для топ-0.1% самых активных сущностей (мерчантов, популярных чатов), а не средний по базе.'
      },
      bloom: {
        title: 'Bloom Filter и Partition Index',
        badge: 'Ускорение LSM-чтений',
        desc: 'Одна партиция может быть размазана по 5–15 SSTable на диске. Bloom-фильтр в RAM мгновенно отсекает файлы, где этого Partition Key точно нет, а Partition Index и Promoted Index наводят чтение на нужный блок.',
        leftLabel: 'Плата по RUM',
        leftVal: 'Чем больше партиций на узле, тем больше памяти съедают Bloom-фильтры и индексные сводки.',
        rightLabel: 'Выигрыш от бакетов',
        rightVal: 'При чтении свежих данных старые бакеты лежат в холодных SSTable и вообще не затрагиваются рабочими запросами.'
      },
      tombstone: {
        title: 'Tombstones и срок жизни TTL',
        badge: 'gc_grace_seconds',
        desc: 'Удаления и истёкшие TTL превращаются в маркеры tombstone. Движок обязан хранить их до gc_grace_seconds (обычно 864 000 с = 10 дней), чтобы упавшая реплика после возврата в строй не воскресила удалённую строку.',
        leftLabel: 'Главная авария',
        leftVal: 'Паттерн очереди или массовые DELETE внутри одной партиции накапливают >100k tombstones и обрушивают чтения по таймауту.',
        rightLabel: 'Безопасный выход',
        rightVal: 'Используйте TWCS с одинаковым TTL на таблицу или удаляйте целые устаревшие партиции / таблицы вместо точечных DELETE.'
      }
    };

    const layoutInspector = rootEl.querySelector('#wcLayoutInspector');
    const layoutNodes = rootEl.querySelectorAll('#wcLayoutWidget .svg-node');

    function selectLayoutNode(key) {
      const d = nodeDetails[key] || nodeDetails.pk;
      layoutNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === key));
      layoutInspector.innerHTML = `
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

    layoutNodes.forEach((node) => {
      node.addEventListener('click', () => selectLayoutNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectLayoutNode(node.dataset.node);
        }
      });
    });
    selectLayoutNode('pk');

    /* 2. Partition Sizing & Tombstone Simulator */
    const presets = {
      chat: { writes: 12000, row: 640, bucket: 10, del: 5 },
      iot: { writes: 86500, row: 256, bucket: 30, del: 0 },
      queue: { writes: 40000, row: 512, bucket: 7, del: 90 },
      orders: { writes: 500, row: 1024, bucket: 365, del: 10 }
    };

    const writesInput = rootEl.querySelector('#wcWritesInput');
    const rowInput = rootEl.querySelector('#wcRowInput');
    const bucketInput = rootEl.querySelector('#wcBucketInput');
    const delInput = rootEl.querySelector('#wcDelInput');

    const writesVal = rootEl.querySelector('#wcWritesVal');
    const rowVal = rootEl.querySelector('#wcRowVal');
    const bucketVal = rootEl.querySelector('#wcBucketVal');
    const delVal = rootEl.querySelector('#wcDelVal');

    const partSizeEl = rootEl.querySelector('#wcPartSize');
    const partHintEl = rootEl.querySelector('#wcPartHint');
    const rowCountEl = rootEl.querySelector('#wcRowCount');
    const rowHintEl = rootEl.querySelector('#wcRowHint');
    const tombCountEl = rootEl.querySelector('#wcTombCount');
    const tombHintEl = rootEl.querySelector('#wcTombHint');
    const riskBarsEl = rootEl.querySelector('#wcRiskBars');
    const verdictEl = rootEl.querySelector('#wcVerdict');
    const presetBtns = rootEl.querySelectorAll('#wcPresets .preset-btn');

    function clamp(v, lo, hi) {
      return Math.max(lo, Math.min(hi, v));
    }

    function updateSim() {
      const writesPerDay = Number(writesInput.value);
      const rowBytes = Number(rowInput.value);
      const bucketDays = Number(bucketInput.value);
      const delPct = Number(delInput.value);

      writesVal.textContent = writesPerDay.toLocaleString('ru-RU');
      rowVal.textContent = rowBytes >= 1024 ? `${(rowBytes / 1024).toFixed(1)} КБ` : `${rowBytes} Б`;
      bucketVal.textContent = `${bucketDays} ${pluralRu(bucketDays, ['день', 'дня', 'дней'])}`;
      delVal.textContent = `${delPct}%`;

      const totalRows = writesPerDay * bucketDays;
      // Overhead factor ~1.25 for cell metadata and headers in SSTable
      const sizeMB = (totalRows * rowBytes * 1.25) / (1024 * 1024);
      // Tombstones accumulate over min(bucketDays, 10) days (gc_grace_seconds = 10 days)
      const activeDelDays = Math.min(bucketDays, 10);
      const tombstones = Math.round(writesPerDay * activeDelDays * (delPct / 100));

      partSizeEl.textContent = sizeMB >= 1024 ? `${(sizeMB / 1024).toFixed(2)} ГБ` : `${sizeMB.toFixed(1)} МБ`;
      partHintEl.textContent =
        sizeMB <= 100 ? 'Безопасный диапазон (< 100 МБ)' : sizeMB <= 250 ? 'Жёлтая зона: тяжёлый compaction' : 'Критично: large partition (> 250 МБ)';

      rowCountEl.textContent = totalRows.toLocaleString('ru-RU');
      rowHintEl.textContent =
        totalRows <= 150000 ? 'Компактный индекс партиции' : 'Высокий расход памяти на Promoted Index';

      tombCountEl.textContent = tombstones.toLocaleString('ru-RU');
      tombHintEl.textContent =
        tombstones < 1000 ? 'Без влияния на чтения' : tombstones < 100000 ? 'Предупреждения и рост p99' : 'Падение запросов (> 100k лимит)';

      const sizeScore = clamp(Math.round((sizeMB / 300) * 100), 4, 100);
      const tombScore = clamp(Math.round((tombstones / 100000) * 100), 2, 100);
      const fanoutScore = clamp(Math.round((30 / bucketDays) * 12), 5, 95);

      const bars = [
        { label: 'Давление размера', pct: sizeScore, val: `${sizeMB.toFixed(0)} МБ`, cls: sizeMB <= 100 ? 'bar-fill-ok' : sizeMB <= 250 ? 'bar-fill-warn' : 'bar-fill-bad' },
        { label: 'Риск tombstones', pct: tombScore, val: tombstones.toLocaleString('ru-RU'), cls: tombstones < 5000 ? 'bar-fill-ok' : tombstones < 50000 ? 'bar-fill-warn' : 'bar-fill-bad' },
        { label: 'Дробление чтений', pct: fanoutScore, val: bucketDays === 1 ? 'частые склейки' : `бакет ${bucketDays} дн.`, cls: bucketDays >= 7 ? 'bar-fill-ok' : bucketDays >= 3 ? 'bar-fill-warn' : 'bar-fill-bad' }
      ];

      riskBarsEl.innerHTML = bars
        .map(
          (b) => `
          <div class="bar-row">
            <strong>${b.label}</strong>
            <div class="bar-track"><div class="bar-fill ${b.cls}" style="width: ${b.pct}%"></div></div>
            <span class="mono" style="text-align: right; color: var(--text-secondary);">${b.val}</span>
          </div>
        `
        )
        .join('');

      let verdict = '';
      if (tombstones >= 100000) {
        verdict = `<strong>Опасная конфигурация (Tombstone-шторм):</strong> за окно <code>gc_grace_seconds</code> в партиции скопится ~${tombstones.toLocaleString('ru-RU')} маркеров удаления, что превышает порог отказа Cassandra (100 000). Не используйте Wide-Column как очередь с частыми DELETE — переведите задачу на брокер (Kafka/RabbitMQ) или сбрасывайте данные целиком по TTL + TWCS.`;
      } else if (sizeMB > 250) {
        const recDays = Math.max(1, Math.floor((80 * 1024 * 1024) / (writesPerDay * rowBytes * 1.25)));
        verdict = `<strong>Переросшая партиция (${sizeMB.toFixed(0)} МБ):</strong> compaction и ремонт реплик будут вызывать спайки p99. Уменьшите временной бакет примерно до <strong>${recDays} ${pluralRu(recDays, ['дня', 'дней', 'дней'])}</strong> или добавьте write-sharding суффикс в Partition Key.`;
      } else if (tombstones >= 5000) {
        verdict = `<strong>Повышенная нагрузка от tombstones (${tombstones.toLocaleString('ru-RU')}):</strong> размер партиции в норме (${sizeMB.toFixed(1)} МБ), но сканирование диапазонов уже читает тысячи удалённых меток. Избегайте записи <code>null</code> и пересмотрите политику удалений.`;
      } else {
        verdict = `<strong>Сбалансированная партиция (${sizeMB.toFixed(1)} МБ, ${totalRows.toLocaleString('ru-RU')} строк):</strong> помещается в целевой лимит 100 МБ, риск tombstone-шторма низкий. При чтении истории приложению достаточно пролистывать соседние бакеты по мере скролла.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [writesInput, rowInput, bucketInput, delInput].forEach((el) => {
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
        writesInput.value = p.writes;
        rowInput.value = p.row;
        bucketInput.value = p.bucket;
        delInput.value = p.del;
        updateSim();
      });
    });
    updateSim();

    /* 3. Duel Tabs */
    const duelBtns = rootEl.querySelectorAll('#wcDuelTabs .tab-btn');
    const duelPanels = rootEl.querySelectorAll('#wcDuelTabs .tab-panel');
    duelBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        duelBtns.forEach((b) => b.classList.toggle('active', b === btn));
        duelPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#wcTrapsAccordion .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 5. Quiz (6 questions, answers spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Вы проектируете хранилище сообщений мессенджера в ScyllaDB. Какой PRIMARY KEY защитит от неограниченного роста партиции в популярных каналах на 50 000 сообщений в день?',
        options: [
          'PRIMARY KEY (channel_id, message_id)',
          'PRIMARY KEY ((channel_id, bucket_10d), message_id) WITH CLUSTERING ORDER BY (message_id DESC)',
          'PRIMARY KEY (message_id, channel_id)',
          'PRIMARY KEY ((author_id), channel_id, message_id)'
        ],
        answer: 1,
        explanation: 'Добавление временного бакета bucket_10d в Partition Key ограничивает размер каждой партиции десятками мегабайт, а сортировка по message_id DESC отдаёт последние сообщения одним последовательным чтением.'
      },
      {
        q: '2. Сервис использует таблицу Cassandra как очередь задач: воркеры берут старейшие строки из партиции queue_name = "main" и сразу вызывают DELETE. Через двое суток чтения падают с TombstoneOverwhelmingException. Почему?',
        options: [
          'Удаления в LSM-движке не стирают данные сразу, а пишут маркеры tombstone, которые копятся в начале партиции до истечения gc_grace_seconds и compaction.',
          'Cassandra не поддерживает команду DELETE для таблиц с clustering key.',
          'Воркеры забыли создать вторичный индекс по статусу задачи.',
          'Узлы кластера рассинхронизировали системное время NTP.'
        ],
        answer: 0,
        explanation: 'Каждый SELECT ... LIMIT N вынужден сканировать десятки тысяч tombstones в начале партиции, чтобы найти первые живые записи. Очередь с частыми удалениями — классический антипаттерн для Wide-Column.'
      },
      {
        q: '3. Почему в коде приложения, пишущем в ScyllaDB, советуют не отправлять явные null для незаполненных опциональных колонок при INSERT?',
        options: [
          'Драйвер CQL не умеет сериализовать значение null в бинарном протоколе.',
          'Колонка с null автоматически меняет Partition Key и переносит строку на другой узел.',
          'Каждый явный null записывается как tombstone на уровне ячейки, раздувая SSTable и замедляя чтения.',
          'Это запрещает использовать сжатие LZ4 на уровне таблицы.'
        ],
        answer: 2,
        explanation: 'Явная запись null интерпретируется движком как удаление значения в ячейке и создаёт tombstone. Незаполненные поля при INSERT нужно просто опускать (UNSET).'
      },
      {
        q: '4. Команда B2B CRM (400 ГБ данных, 2 500 RPS) хочет перенести таблицы сделок и клиентов в DynamoDB «на вырост», хотя продакты каждый спринт добавляют новые фильтры и отчёты по произвольным полям. Какое решение верно?',
        options: [
          'Переехать на DynamoDB и использовать Scan с FilterExpression для новых фильтров.',
          'Поднять кластер Cassandra и включать ALLOW FILTERING в запросах админки.',
          'Создать по 15 Global Secondary Index на каждую таблицу DynamoDB.',
          'Остаться на PostgreSQL: объём и RPS с большим запасом помещаются на один узел, а меняющиеся фильтры и JOIN в SQL на порядок дешевле в разработке.'
        ],
        answer: 3,
        explanation: 'Wide-Column окупается при стабильных паттернах доступа и высокой скорости записи/объёме. На 400 ГБ с частыми новыми фильтрами PostgreSQL побеждает и по скорости разработки, и по TCO.'
      },
      {
        q: '5. В таблице логов ScyllaDB все записи живут ровно 14 дней (одинаковый TTL), точечных DELETE и UPDATE нет. Какая стратегия compaction позволит удалять истёкшие данные почти бесплатно?',
        options: [
          'TimeWindowCompactionStrategy (TWCS): файлы SSTable группируются по временным окнам и удаляются целиком, когда истекает TTL всех записей в файле.',
          'SizeTieredCompactionStrategy с увеличением gc_grace_seconds до 30 дней.',
          'Отключить compaction полностью и запускать nodetool scrub вручную.',
          'Создать отдельный вторичный индекс по колонке created_at.'
        ],
        answer: 0,
        explanation: 'TWCS раскладывает данные по временным окнам, не смешивая старые и новые записи. Когда окно полностью протухает, файл SSTable просто удаляется с файловой системы без сканирования tombstones.'
      },
      {
        q: '6. В DynamoDB одна партиция получает 3 500 запросов записи по 1 КБ в секунду (например, счётчик популярного стрима), а остальные 10 000 партиций почти пустые. Что произойдёт?',
        options: [
          'DynamoDB автоматически объединит все записи в один файл без ограничений скорости.',
          'Таблица перейдёт в режим SQL и начнёт использовать B-Tree.',
          'Горячая партиция упрётся в физический лимит ~1 000 WCU/сек и начнёт возвращать ProvisionedThroughputExceededException; нужно дробить ключ (write sharding) или буферизовать агрегаты.',
          'Достаточно увеличить общий лимит таблицы On-Demand, и одиночная партиция выдержит 50 000 WCU/сек.'
        ],
        answer: 2,
        explanation: 'Даже в режиме On-Demand отдельная физическая партиция DynamoDB ограничена ~1 000 WCU и ~3 000 RCU. Снимают узкое место добавлением случайного суффикса (write sharding) или предагрегацией.'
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
