window.DB_LESSONS['16-tidb-spanner-ydb'] = {
  lead: 'CockroachDB и YugabyteDB строят распределённый SQL вокруг протокола PostgreSQL, но на практике крупные системы часто уходят к трём другим тяжеловесам: TiDB с живой аналитикой поверх транзакций, Google Spanner с атомными часами TrueTime и опенсорсному YDB от Яндекса. Разбираем, как устроены их часы, консенсус и хранение, и когда встроенный HTAP экономит миллионы, а когда ломает прод.',
  html: `
    <section class="lesson-section">
      <h2 id="three-architectures">Три пути к распределённому SQL за пределами PostgreSQL</h2>
      <p>Классическая проблема распределённых транзакций проста: как выдать глобально упорядоченную метку времени без единого узкого горлышка, пережить отказ дата-центра и при этом не просадить чтение и запись в десятки раз. CockroachDB и YugabyteDB решают её через гибридные логические часы (HLC) на каждом узле и платят за рассинхрон часов окнами ожидания чтения (read restarts).</p>
      <p>TiDB, Google Cloud Spanner и YDB пошли тремя разными путями. TiDB от PingCAP выбрал MySQL-совместимость, централизованный генератор меток времени (TSO) и вторую колоночную копию данных TiFlash для аналитики в реальном времени. Spanner опирается на аппаратные GPS-приёмники и атомные часы в дата-центрах Google, чтобы гарантировать внешнюю консистентность через API TrueTime. YDB строит распределённое хранилище на акторной модели и таблетах поверх сырых дисков, отделяя compute от storage и избегая привязки к одному облачному провайдеру.</p>
      <p>На схеме ниже показана архитектура HTAP-контура TiDB, а в инспекторе по клику на каждый узел можно сравнить, какой компонент выполняет ту же роль в Spanner и YDB.</p>

      <div class="widget-card" id="tidbArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Контур TiDB (TiKV + TiFlash) и аналоги слоёв в Spanner / YDB</div>
            <div class="widget-subtitle">Кликните по любому компоненту или выберите его с клавиатуры, чтобы увидеть задержки, узкие места и эквиваленты</div>
          </div>
          <span class="badge badge-cobalt">HTAP &amp; Distributed SQL Map</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Архитектура TiDB с SQL-слоем, Placement Driver TSO, TiKV Multi-Raft и колоночным TiFlash">
              <defs>
                <marker id="tidbArrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="224" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ВЫЧИСЛЕНИЯ И ЧАСЫ</text>

              <rect x="254" y="14" width="250" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="268" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">OLTP ХРАНИЛИЩЕ (ROW)</text>

              <rect x="520" y="14" width="246" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="534" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">OLAP КОНТУР (COLUMNAR)</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="126" y1="118" x2="126" y2="152" marker-end="url(#tidbArrow)" />
                <line class="svg-arrow" x1="222" y1="84" x2="270" y2="84" marker-end="url(#tidbArrow)" />
                <line class="svg-arrow" x1="222" y1="186" x2="270" y2="186" marker-end="url(#tidbArrow)" />
                <line class="svg-arrow" x1="488" y1="84" x2="536" y2="84" marker-end="url(#tidbArrow)" />
                <line class="svg-arrow" x1="643" y1="118" x2="643" y2="152" marker-end="url(#tidbArrow)" />
                <path class="svg-arrow" d="M 126 52 L 126 42 L 643 42 L 643 52" stroke-dasharray="4 3" marker-end="url(#tidbArrow)" />
              </g>

              <g class="svg-node active" data-node="sql" tabindex="0">
                <rect x="30" y="54" width="192" height="62" rx="10" />
                <text class="node-label" x="126" y="81" text-anchor="middle">TiDB SQL Layer</text>
                <text class="node-sub" x="126" y="100" text-anchor="middle">stateless · MySQL wire</text>
              </g>

              <g class="svg-node" data-node="pd" tabindex="0">
                <rect x="30" y="154" width="192" height="64" rx="10" />
                <text class="node-label" x="126" y="182" text-anchor="middle">PD &amp; Timestamp Oracle</text>
                <text class="node-sub" x="126" y="201" text-anchor="middle">etcd · глобальный TSO</text>
              </g>

              <g class="svg-node" data-node="tikv" tabindex="0">
                <rect x="272" y="54" width="214" height="62" rx="10" />
                <text class="node-label" x="379" y="81" text-anchor="middle">TiKV (Multi-Raft)</text>
                <text class="node-sub" x="379" y="100" text-anchor="middle">Rust · RocksDB · Regions 96 МБ</text>
              </g>

              <g class="svg-node" data-node="percolator" tabindex="0">
                <rect x="272" y="154" width="214" height="64" rx="10" />
                <text class="node-label" x="379" y="182" text-anchor="middle">2PC (Percolator + Async)</text>
                <text class="node-sub" x="379" y="201" text-anchor="middle">Prewrite → Commit · MVCC</text>
              </g>

              <g class="svg-node" data-node="learner" tabindex="0">
                <rect x="538" y="54" width="210" height="62" rx="10" />
                <text class="node-label" x="643" y="81" text-anchor="middle">Raft Learner Stream</text>
                <text class="node-sub" x="643" y="100" text-anchor="middle">асинхронная реплика · ReadIndex</text>
              </g>

              <g class="svg-node" data-node="tiflash" tabindex="0">
                <rect x="538" y="154" width="210" height="64" rx="10" />
                <text class="node-label" x="643" y="182" text-anchor="middle">TiFlash (DeltaTree)</text>
                <text class="node-sub" x="643" y="201" text-anchor="middle">C++ · колоночный MPP</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="tidbInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="tidb-internals">TiDB: как устроен реальный HTAP без отдельного ETL</h2>
      <p>TiDB разделён на три независимых класса узлов. Stateless SQL-слой (<code>tidb-server</code> на Go) принимает MySQL-соединения, строит стоимостной план выполнения и координирует распределённые транзакции. Хранилище TiKV на Rust бьёт диапазон ключей на регионы (Regions) по 96 МБ (в последних версиях динамически до 256 МБ) и реплицирует каждый регион отдельной группой Raft поверх локального RocksDB. Мозг кластера, Placement Driver (PD), хранит карту регионов в etcd, балансирует лидеров и раздаёт монотонные метки времени TSO.</p>
      <p>Главная особенность TiDB в индустрии распределённого SQL — движок TiFlash. Вместо выгрузки данных через Debezium и Kafka в ClickHouse, узел TiFlash подключается к нужным Raft-группам TiKV в роли <strong>Raft Learner</strong>. Он не участвует в голосовании за кворум записи, поэтому не тормозит коммиты OLTP. Поток записей преобразуется на лету из строкового формата в колоночный движок DeltaTree (сжатые колонки + дельта-слой для свежих правок).</p>
      <p>Чтобы аналитический запрос к TiFlash не читал устаревшие данные, перед сканированием колонок узел отправляет лёгкий запрос <code>ReadIndex</code> лидеру Raft в TiKV. TiFlash ждёт, пока локальный лог догонит этот индекс (обычно 5–30 мс в одном регионе), и выполняет векторизованный MPP-запрос на изолированных CPU-узлах. Оптимизатор TiDB сам решает на уровне таблицы и стоимости плана: пойти за точечным заказом в TiKV или просканировать миллионы строк за месяц в TiFlash.</p>

      <div class="callout callout-note">
        <div class="callout-title">Цена центрального Timestamp Oracle (PD)</div>
        <p>Внутри одного региона PD выдаёт миллионы TSO в секунду с задержкой менее 0.5 мс, объединяя запросы в батчи. Но при геораспределении через два континента каждый узел TiDB за 60 мс от лидера PD вынужден ходить за меткой времени по сети минимум дважды за транзакцию (<code>start_ts</code> и <code>commit_ts</code>). Поэтому TiDB идеален в одном регионе с тремя AZ, но заметно уступает Spanner и CockroachDB при глобальной active-active записи через океан.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="spanner-and-ydb">Google Cloud Spanner и YDB: TrueTime против акторов и BlobStorage</h2>
      <h3>Google Cloud Spanner: внешняя консистентность и цена lock-in</h3>
      <p>Google Spanner стал прародителем всей волны NewSQL после статьи на OSDI 2012. Его хранилище бьёт таблицы на сплиты (splits), реплицируемые группами Multi-Paxos поверх распределённой файловой системы Colossus. Вычислительные узлы (Spanserver) отделены от дисков, что упрощает ребалансировку и восстановление узла.</p>
      <p>Технический козырь Spanner — <strong>TrueTime</strong>. Обычный NTP в дата-центре легко расходится на 50–250 мс. Google поставил в стойки серверы с GPS-антеннами и рубидиевыми атомными часами, гарантируя, что реальное время лежит внутри интервала <code>[earliest, latest]</code> шириной <code>2ε</code> (обычно 1–7 мс). При коммите транзакции координатор берёт метку <code>s = TT.now().latest</code> и выдерживает короткую паузу <strong>commit wait</strong> (около <code>2ε</code>), пока реальное время не пройдёт эту границу на всех машинах планеты.</p>
      <p>Этот трюк даёт <strong>внешнюю консистентность (External Consistency)</strong>: если транзакция T1 завершилась раньше старта T2 по настенным часам, T2 гарантированно увидит результат T1 без глобального координатора вроде TSO. Кроме того, чтения без блокировок (stale reads и strong reads на фиксированном timestamp) обслуживаются с ближайшей реплики без похода к лидеру.</p>
      <ul>
        <li><strong>PostgreSQL-интерфейс:</strong> Spanner больше не требует писать на экзотическом диалекте GoogleSQL; поверх того же движка доступен PostgreSQL-диалект (хотя не все расширения и фичи родного Postgres поддерживаются).</li>
        <li><strong>Графы, векторы и Dual-Region:</strong> в 2024–2026 Google добавил Spanner Graph (ISO GQL), векторный поиск и конфигурации Dual-Region с SLA 99.999% (менее 5.3 минуты простоя в год).</li>
        <li><strong>Обратная сторона:</strong> жёсткая привязка к Google Cloud и высокая цена входа. Даже с гранулярностью Processing Units (от 100 PU) продакшен-кластер на несколько узлов с репликацией и хранилищем быстро выходит в тысячи долларов в месяц, а перенести схему с interleaved tables на self-hosted базу крайне болезненно.</li>
      </ul>

      <h3>YDB: акторы, таблеты и собственный слой хранения на bare-metal</h3>
      <p>YDB (Yandex Database, открыта под Apache 2.0 в 2022 году) создавалась для внутренних сервисов масштаба Алисы, Маркета, Облака и Такси. В отличие от TiDB и CockroachDB, которые опираются на готовую библиотеку RocksDB/Pebble поверх локальной файловой системы Linux, YDB контролирует весь стек сам.</p>
      <p>Архитектура YDB строго разделена на два уровня. Внизу работает <strong>Distributed Storage (BlobStorage)</strong>: пулы дисков NVMe/SSD объединены в отказоустойчивые группы с erasure coding (например, <code>block-4-2</code> хранит данные с накладными расходами всего 1.5× вместо 3× при тройной репликации Raft, переживая отказ двух дисков; для 3 дата-центров используется схема <code>mirror-3-dc</code>). Выше живут stateless динамические узлы, на которых запускаются <strong>таблеты (Tablets)</strong> — однопоточные автоматы внутри высокопроизводительной C++ акторной системы.</p>
      <p>Ключевой таблет для пользовательских данных — <code>DataShard</code>. Он хранит свой диапазон первичных ключей в собственном LSM-подобном движке поверх BlobStorage. Распределённые транзакции через несколько шардов планируются детерминированным конвейером <strong>Coordinator + Mediator</strong>: координатор назначает шаг планирования, медиаторы рассылают упорядоченный план всем затронутым DataShard, и те применяют изменения в едином порядке без классических распределённых дедлоков 2PC. В результате YDB обеспечивает строгую сериализуемость (Strict Serializable) при высокой пропускной способности.</p>
      <p>В 2024–2026 годах YDB активно развивает колоночные таблицы (ColumnShard) для аналитики, Changefeed (аналог CDC в топики) и встроенные брокеры сообщений (Topics) внутри того же кластера. Главный барьер входа — диалект <strong>YQL</strong> (близкий к SQL, но со строгой типизацией и обязательным указанием параметров) и заметно меньшая экосистема готовых ORM, миграторов и сторонних инструментов по сравнению с PostgreSQL и MySQL.</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Критерий</th>
              <th>TiDB (TiKV + TiFlash)</th>
              <th>Google Cloud Spanner</th>
              <th>YDB (Apache 2.0)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Лицензия и хостинг</strong></td>
              <td>Apache 2.0 (self-hosted или TiDB Cloud)</td>
              <td>Проприетарный managed-сервис только в GCP</td>
              <td>Apache 2.0 (bare-metal, k8s, Yandex Cloud)</td>
            </tr>
            <tr>
              <td><strong>Язык и протокол</strong></td>
              <td>MySQL 8.0 wire-совместимость</td>
              <td>GoogleSQL и PostgreSQL-диалект</td>
              <td>YQL (gRPC SDK для Go, C++, Java, Python)</td>
            </tr>
            <tr>
              <td><strong>Упорядочивание времени</strong></td>
              <td>Центральный TSO в Placement Driver (etcd)</td>
              <td>Аппаратный TrueTime (GPS + атомные часы)</td>
              <td>Детерминированный планировщик (Coordinator / Mediator)</td>
            </tr>
            <tr>
              <td><strong>Репликация и диск</strong></td>
              <td>Multi-Raft (3×) поверх RocksDB</td>
              <td>Multi-Paxos (3–5×) поверх Colossus</td>
              <td>BlobStorage: mirror-3-dc или erasure coding 1.5×</td>
            </tr>
            <tr>
              <td><strong>Изоляция по умолчанию</strong></td>
              <td>Snapshot Isolation (Repeatable Read)</td>
              <td>Strict Serializable (External Consistency)</td>
              <td>Strict Serializable</td>
            </tr>
            <tr>
              <td><strong>Встроенный HTAP / OLAP</strong></td>
              <td>Зрелый: TiFlash (Raft Learner + MPP)</td>
              <td>Ограничен (Data Boost для батч-экспорта)</td>
              <td>Развивается: ColumnShard (колоночные таблицы)</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="htap-simulator">Лаборатория: TiDB vs Spanner vs YDB vs раздельный OLTP + OLAP</h2>
      <p>Главный архитектурный вопрос при взгляде на TiDB или Spanner: брать единый распределённый комбайн или оставить PostgreSQL/MySQL для транзакций и переливать данные через CDC в ClickHouse? Подвигайте ползунки профиля нагрузки или выберите сценарий ниже, чтобы увидеть оценку латентности, влияние аналитики на OLTP и рейтинг четырёх решений.</p>

      <div class="widget-card" id="htapSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор выбора: TiDB, Spanner, YDB или связка OLTP + ClickHouse</div>
            <div class="widget-subtitle">Влияние аналитических сканов, географии и свежести отчётов на архитектуру</div>
          </div>
          <span class="badge badge-accent">Distributed &amp; HTAP Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="htapPresets">
            <button type="button" class="preset-btn active" data-preset="realtime-bi">Финтех с живыми дашбордами</button>
            <button type="button" class="preset-btn" data-preset="global-gcp">Глобальный биллинг в GCP</button>
            <button type="button" class="preset-btn" data-preset="onprem-highload">On-prem 150k TPS (bare-metal)</button>
            <button type="button" class="preset-btn" data-preset="heavy-olap">Тяжёлая аналитика по петабайту</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Нагрузка OLTP (тыс. транзакций/сек)</span>
                <span class="calc-field-val" id="htapTpsVal">35k TPS</span>
              </span>
              <input type="range" id="htapTpsInput" min="5" max="200" step="5" value="35" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля тяжёлых OLAP-сканов в общем CPU</span>
                <span class="calc-field-val" id="htapOlapVal">35%</span>
              </span>
              <input type="range" id="htapOlapInput" min="0" max="85" step="5" value="35" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Межрегиональный RTT (2 мс = один регион / 3 AZ)</span>
                <span class="calc-field-val" id="htapRttVal">2 мс</span>
              </span>
              <input type="range" id="htapRttInput" min="2" max="120" step="2" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Допустимая задержка свежести аналитики (сек)</span>
                <span class="calc-field-val" id="htapFreshVal">1 с</span>
              </span>
              <input type="range" id="htapFreshInput" min="0" max="300" step="5" value="0" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Оценка write p99 (TiDB)</div>
              <div class="metric-value" id="htapTidbP99">9 мс</div>
              <div class="metric-hint" id="htapTidbHint">TSO + 2PC + Raft в 1 регионе</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Оценка write p99 (Spanner)</div>
              <div class="metric-value" id="htapSpannerP99">12 мс</div>
              <div class="metric-hint" id="htapSpannerHint">Paxos + commit wait (TrueTime)</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Вердикт по HTAP</div>
              <div class="metric-value" id="htapMode">HTAP оправдан</div>
              <div class="metric-hint" id="htapModeHint">Свежесть &lt; 5 с без ETL</div>
            </div>
          </div>

          <div class="bar-rows" id="htapBars"></div>
          <div class="calc-verdict" id="htapVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="htap-vs-split">Когда HTAP работает, а когда лучше развести OLTP и OLAP</h2>
      <p>Обещание HTAP (Hybrid Transactional/Analytical Processing) звучит заманчиво: одна база для транзакций и отчётов, нулевой ETL, никакой возни с Debezium и рассинхроном схем. На практике HTAP выигрывает лишь в узком, но важном коридоре задач.</p>
      <p>Переключите вкладки ниже, чтобы разобрать сильные стороны каждого из четырёх подходов и их чёткие границы применимости.</p>

      <div class="widget-card" id="engineCompareTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Инженерный разбор конкурентов: где каждый сильнее</div>
            <div class="widget-subtitle">Сравнение эксплуатационного профиля и ограничений</div>
          </div>
          <span class="badge badge-violet">Head-to-Head</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="tidb">TiDB (TiKV + TiFlash)</button>
            <button type="button" class="tab-btn" data-tab="spanner">Google Spanner</button>
            <button type="button" class="tab-btn" data-tab="ydb">YDB</button>
            <button type="button" class="tab-btn" data-tab="split">OLTP + CDC + ClickHouse</button>
          </div>

          <div class="tab-panel active" data-panel="tidb">
            <p><strong>Когда брать:</strong> у вас уже есть MySQL-приложения, которые упёрлись в вертикальный предел (или устали от ручного шардирования), и бизнесу нужны оперативные отчёты с задержкой 0–2 секунды (риск-скоринг, витрина остатков, оперативный биллинг).</p>
            <p><strong>Слабые места:</strong> зависимость от центрального TSO мешает в multi-region active-active; не поддерживаются некоторые редкие фичи MySQL (триггеры, хранимые процедуры); на тяжёлой аналитике по десяткам терабайт сырых логов ClickHouse всё равно быстрее и в 3–5 раз дешевле по железу.</p>
          </div>

          <div class="tab-panel" data-panel="spanner">
            <p><strong>Когда брать:</strong> инфраструктура уже живёт в GCP, нужна глобальная строгая консистентность (биллинг, финтех, глобальный каталог, геймдев-инвентарь) и SLA 99.999%, а команды DBA на поддержку 30 узлов NewSQL нет.</p>
            <p><strong>Слабые места:</strong> жёсткий vendor lock-in на Google Cloud, высокая стоимость при больших объёмах данных (особенно в multi-region), обязательная дисциплина по проектированию ключей (монотонные <code>AUTO_INCREMENT</code> создают горячий сплит).</p>
          </div>

          <div class="tab-panel" data-panel="ydb">
            <p><strong>Когда брать:</strong> собственный дата-центр или bare-metal с десятками терабайт и десятками/сотнями тысяч TPS, требование открытой лицензии Apache 2.0 без коммерческих ограничений BSL, строгая сериализуемость и экономия дискового пространства через erasure coding.</p>
            <p><strong>Слабые места:</strong> необходимость писать запросы на YQL и использовать нативные SDK вместо привычных ORM для Postgres/MySQL; более высокий порог входа в эксплуатацию и диагностику акторов/таблетов; скромное мировое сообщество за пределами СНГ.</p>
          </div>

          <div class="tab-panel" data-panel="split">
            <p><strong>Когда брать:</strong> аналитические запросы тяжёлые, непредсказуемые и меняются каждый день (BI, ad-hoc отчёты аналитиков, кликстрим), при этом задержка свежести данных 5–60 секунд полностью устраивает бизнес.</p>
            <p><strong>Почему это остаётся базовым вариантом:</strong> физическая изоляция сбоев. Неудачный <code>JOIN</code> аналитика на 500 миллионов строк в ClickHouse никогда не разбудит дежурного по платежам в PostgreSQL. Ценой служит конвейер CDC (Debezium / pgoutput) и отслеживание миграций схем.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="prod-traps">Четыре производственные ловушки в TiDB, Spanner и YDB</h2>
      <p>В распределённом SQL падения редко выглядят как «сервер выключился». Чаще система формально жива, но хвост задержек p99 внезапно вырастает с 8 мс до 2 секунд из-за особенностей ключей, часов или фоновой репликации.</p>

      <div class="accordion-list" id="tidbTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Монотонные ключи и Hot Region / Hot Split</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Во всех трёх системах данные физически отсортированы по первичному ключу (range-partitioned). Если вставлять записи с монотонно растущим <code>BIGSERIAL</code> или <code>timestamp</code>, 100% новых вставок летят в самый последний регион/сплит/таблет на одном физическом сервере. Кластер из 20 машин простаивает на 95%, а одна нода задыхается. Решение: <code>AUTO_RANDOM</code> в TiDB, UUIDv4 или bit-reversed sequences в Spanner, хэш-префикс первичного ключа в YDB.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Перегрузка TiFlash и отставание Raft Learner</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Хотя TiFlash не блокирует коммит OLTP в TiKV, массовый залив данных (bulk load) или тяжёлые аналитические запросы на недоразмеренных нодах TiFlash заставляют learner отставать от лидера Raft. Тогда <code>ReadIndex</code> начинает ждать по несколько секунд, и аналитические запросы валятся по таймауту. Для TiFlash нужен отдельный пул NVMe и запас CPU минимум 40%.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Крупные транзакции в распределённом 2PC</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Попытка обновить 200 000 строк одним <code>UPDATE</code> в TiDB, Spanner или YDB превращается в гигантский двухфазный коммит с блокировкой тысяч регионов и ростом памяти координатора. В Spanner есть жёсткий лимит на число мутаций в транзакции (обычно 80 000), в TiDB сработает <code>txn-total-size-limit</code>. Массовые правки в распределённом SQL всегда бьют на батчи по 500–2 000 строк.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Ложная вера в «полную совместимость» диалектов</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Spanner с PostgreSQL-интерфейсом и TiDB с протоколом MySQL снимают 80% боли переезда, но не превращают распределённый движок в одиночный Postgres/MySQL. План запросов без учёта локальности данных (например, отсутствие <code>INTERLEAVE IN PARENT</code> в Spanner или случайный cross-region join в TiDB) легко увеличивает задержку в 10 раз на абсолютно валидном SQL.</p>
          </div>
        </div>
      </div>

      <div class="callout callout-trap">
        <div class="callout-title">Правило проверки HTAP перед внедрением</div>
        <p>Если ваши аналитики готовы терпеть задержку данных 10–30 секунд, а объём исторических событий растёт быстрее 1 ТБ в месяц, не покупайте распределённый HTAP ради отчётов. Отдельный ClickHouse или StarRocks обойдётся дешевле по CPU и диску и защитит транзакционное ядро от плохих запросов.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>В каждом сценарии выберите архитектурно точное решение с учётом физики часов, консенсуса и хранения.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит ключей и свежести аналитики</div>
        <p>Возьмите самую нагруженную таблицу вашего проекта и запишите в заметки три пункта: (1) как устроен её первичный ключ и не создаст ли он hot split при переносе в range-sharded базу (TiDB / Spanner / YDB); (2) какая максимальная задержка данных (в секундах) действительно нужна для оперативных отчётов по этой таблице; (3) какой максимальный размер одной транзакции (в строках и мегабайтах) встречается в коде и фоновых задачах.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Dongxu Huang et al. — «TiDB: A Raft-based HTAP Database» (VLDB 2020)</strong> — подробное описание Multi-Raft в TiKV, алгоритма Raft Learner и колоночного движка TiFlash с ReadIndex.</li>
        <li><strong>Google Cloud Spanner Architecture &amp; PostgreSQL Interface Documentation</strong> — устройство TrueTime, commit wait, interleaved tables и ограничений PG-диалекта.</li>
        <li><strong>YDB Open Source Architecture Documentation</strong> — разбор акторной системы, BlobStorage с erasure coding, таблетов DataShard и детерминированного планировщика транзакций.</li>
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
    const nodeDetails = {
      sql: {
        title: 'TiDB SQL Layer (stateless compute)',
        badge: 'MySQL 8.0 · Go',
        desc: 'Парсит SQL, строит стоимостной план (CBO) и выбирает, читать ли строки из TiKV или колонки из TiFlash. Не хранит пользовательских данных, поэтому горизонтально масштабируется добавлением подов за балансировщиком.',
        leftLabel: 'Аналог в Google Spanner',
        leftVal: 'Spanserver query layer (GoogleSQL или PostgreSQL-диалект), который работает поверх распределённых сплитов и умеет пушить фильтры вниз.',
        rightLabel: 'Аналог в YDB',
        rightVal: 'Динамические узлы с Query Processor (KQP), компилирующие YQL-запросы в граф задач для акторов DataShard.'
      },
      pd: {
        title: 'Placement Driver (PD) и Timestamp Oracle (TSO)',
        badge: 'etcd · < 0.5 мс в 1 AZ',
        desc: 'Хранит метаданные всех регионов TiKV, перемещает лидеров для снятия горячих точек и раздаёт строго возрастающие метки времени TSO батчами (до миллионов в секунду внутри региона).',
        leftLabel: 'Аналог в Google Spanner',
        leftVal: 'TrueTime API на базе GPS и атомных часов: глобального узла TSO нет, вместо него транзакция ждёт commit wait (~2–7 мс).',
        rightLabel: 'Аналог в YDB',
        rightVal: 'Таблеты Hive (балансировка), SchemeShard (схема) и Coordinator/Mediator для упорядочивания распределённых транзакций.'
      },
      tikv: {
        title: 'TiKV — транзакционное строковое хранилище',
        badge: 'Rust · Multi-Raft + RocksDB',
        desc: 'Разбивает пространство ключей на диапазоны (Regions по ~96 МБ). Каждый регион — отдельная Raft-группа (обычно 3 реплики), записывающая данные в локальный RocksDB.',
        leftLabel: 'Аналог в Google Spanner',
        leftVal: 'Multi-Paxos группы поверх Colossus (распределённой ФС), где данные сплитов лежат на отдельном storage-уровне.',
        rightLabel: 'Аналог в YDB',
        rightVal: 'Таблеты DataShard поверх BlobStorage: вместо тройного Raft-лога на диск часто используется erasure coding 1.5× или mirror-3-dc.'
      },
      percolator: {
        title: 'Распределённый 2PC (Percolator + Async Commit)',
        badge: 'Snapshot Isolation · MVCC',
        desc: 'Реализует оптимистичные и пессимистичные транзакции поверх TiKV: фаза Prewrite ставит блокировки и пишет значения, фаза Commit фиксирует первичный ключ. Async Commit сокращает число сетевых раундов вдвое.',
        leftLabel: 'Аналог в Google Spanner',
        leftVal: '2PL + 2PC с TrueTime commit wait: даёт строгую сериализуемость (External Consistency), но держит пессимистичные блокировки на записи.',
        rightLabel: 'Аналог в YDB',
        rightVal: 'Детерминированное планирование через Coordinator + Mediator: затронутые шарды применяют план в едином порядке без распределённых дедлоков.'
      },
      learner: {
        title: 'Raft Learner Stream (мост в аналитику)',
        badge: '5–30 мс лаг · без влияния на кворум',
        desc: 'TiFlash подписывается на Raft-логи нужных регионов TiKV как не голосующий участник (Learner). Запись в OLTP не ждёт TiFlash, поэтому аналитика не ломает SLA платежей.',
        leftLabel: 'Как гарантируется свежесть',
        leftVal: 'Перед чтением колонок TiFlash делает лёгкий запрос ReadIndex к лидеру Raft и дочитывает лог до актуальной позиции.',
        rightLabel: 'Аналог в Spanner / YDB',
        rightVal: 'В Spanner — Data Boost (изолированные compute-ресурсы на чтение сплитов); в YDB — Changefeed или колоночные таблицы ColumnShard.'
      },
      tiflash: {
        title: 'TiFlash (колоночный движок DeltaTree + MPP)',
        badge: 'C++ · Векторизация',
        desc: 'Преобразует поток строк в сжатые колонки и выполняет распределённые агрегации и JOIN в режиме MPP (Massively Parallel Processing) между узлами TiFlash.',
        leftLabel: 'Когда выигрывает',
        leftVal: 'Оперативные дашборды, фрод-мониторинг и агрегаты по миллионам строк с требованием свежести менее 1–2 секунд.',
        rightLabel: 'Граница применимости',
        rightVal: 'На сотнях терабайт сырого кликстрима и сложных ad-hoc витринах отдельный ClickHouse или StarRocks быстрее и экономичнее.'
      }
    };

    const inspectorEl = rootEl.querySelector('#tidbInspector');
    const svgNodes = rootEl.querySelectorAll('#tidbArchWidget .svg-node');

    function selectNode(nodeKey) {
      const data = nodeDetails[nodeKey] || nodeDetails.sql;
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
    selectNode('sql');

    /* 2. HTAP & Engine Simulator */
    const presets = {
      'realtime-bi': { tps: 35, olap: 35, rtt: 2, fresh: 0 },
      'global-gcp': { tps: 45, olap: 15, rtt: 70, fresh: 30 },
      'onprem-highload': { tps: 150, olap: 15, rtt: 4, fresh: 60 },
      'heavy-olap': { tps: 25, olap: 75, rtt: 2, fresh: 30 }
    };

    const tpsInput = rootEl.querySelector('#htapTpsInput');
    const olapInput = rootEl.querySelector('#htapOlapInput');
    const rttInput = rootEl.querySelector('#htapRttInput');
    const freshInput = rootEl.querySelector('#htapFreshInput');

    const tpsVal = rootEl.querySelector('#htapTpsVal');
    const olapVal = rootEl.querySelector('#htapOlapVal');
    const rttVal = rootEl.querySelector('#htapRttVal');
    const freshVal = rootEl.querySelector('#htapFreshVal');

    const tidbP99El = rootEl.querySelector('#htapTidbP99');
    const tidbHintEl = rootEl.querySelector('#htapTidbHint');
    const spannerP99El = rootEl.querySelector('#htapSpannerP99');
    const spannerHintEl = rootEl.querySelector('#htapSpannerHint');
    const htapModeEl = rootEl.querySelector('#htapMode');
    const htapModeHintEl = rootEl.querySelector('#htapModeHint');
    const barsEl = rootEl.querySelector('#htapBars');
    const verdictEl = rootEl.querySelector('#htapVerdict');
    const presetBtns = rootEl.querySelectorAll('#htapPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateSim() {
      const tps = Number(tpsInput.value);
      const olap = Number(olapInput.value);
      const rtt = Number(rttInput.value);
      const fresh = Number(freshInput.value);

      tpsVal.textContent = `${tps}k TPS`;
      olapVal.textContent = `${olap}%`;
      rttVal.textContent = rtt <= 4 ? `${rtt} мс (1 регион)` : `${rtt} мс (geo)`;
      freshVal.textContent = fresh === 0 ? '< 1 с (real-time)' : `${fresh} с`;

      // Latency estimates
      // TiDB: 2 TSO round-trips + Raft quorum + 2PC overhead
      const tidbP99 = Math.round(5 + rtt * 2.4 + (tps > 120 ? 8 : tps * 0.04) + (olap > 60 ? 5 : 0));
      // Spanner: Paxos quorum + TrueTime commit wait (~6ms)
      const spannerP99 = Math.round(8 + rtt * 1.15 + (tps > 120 ? 4 : 1));
      // YDB: Coordinator/Mediator + storage quorum
      const ydbP99 = Math.round(6 + rtt * 1.55 + (tps > 150 ? 4 : 1));

      tidbP99El.textContent = `${tidbP99} мс`;
      tidbHintEl.textContent = rtt > 25 ? 'Центральный TSO добавляет 2×RTT' : 'TSO и Raft внутри одного региона';

      spannerP99El.textContent = `${spannerP99} мс`;
      spannerHintEl.textContent = rtt > 25 ? 'Нет центрального TSO, только Paxos + 2ε' : 'Paxos + ~6 мс commit wait';

      const needRealtimeHtap = fresh <= 5 && olap >= 20 && olap <= 55;
      if (olap < 15) {
        htapModeEl.textContent = 'Чистый OLTP';
        htapModeHintEl.textContent = 'TiFlash не нужен, хватит строкового слоя';
      } else if (needRealtimeHtap) {
        htapModeEl.textContent = 'HTAP оправдан';
        htapModeHintEl.textContent = 'TiFlash снимет риск-аналитику без ETL';
      } else if (olap > 55) {
        htapModeEl.textContent = 'Разделить OLTP+OLAP';
        htapModeHintEl.textContent = 'Тяжёлые сканы выгоднее вынести в ClickHouse';
      } else {
        htapModeEl.textContent = 'CDC + ClickHouse';
        htapModeHintEl.textContent = `Лаг ${fresh} с позволяет дешёвую репликацию`;
      }

      // Scores 0..100
      const tidbScore = clamp(
        Math.round(82 + (needRealtimeHtap ? 12 : 0) - Math.max(0, rtt - 15) * 0.55 - Math.max(0, olap - 55) * 0.5 - (tps > 140 ? 8 : 0)),
        18,
        96
      );
      const spannerScore = clamp(
        Math.round(74 + (rtt >= 20 ? 18 : -4) - Math.max(0, olap - 35) * 0.65 - (fresh === 0 && olap > 30 ? 10 : 0)),
        20,
        96
      );
      const ydbScore = clamp(
        Math.round(72 + (tps >= 80 ? 15 : 0) + (rtt <= 20 ? 6 : -Math.min(18, (rtt - 20) * 0.25)) - Math.max(0, olap - 45) * 0.55),
        22,
        95
      );
      const splitScore = clamp(
        Math.round(68 + (olap >= 40 ? 22 : olap * 0.3) + (fresh >= 10 ? 12 : -18) - (rtt >= 30 ? 22 : 0) - (tps >= 90 ? 14 : 0)),
        16,
        97
      );

      const engines = [
        { name: 'TiDB (TiKV + TiFlash)', score: tidbScore, tag: `p99 ~${tidbP99} мс` },
        { name: 'Google Cloud Spanner', score: spannerScore, tag: `p99 ~${spannerP99} мс` },
        { name: 'YDB (Bare-metal / Cloud)', score: ydbScore, tag: `p99 ~${ydbP99} мс` },
        { name: 'OLTP + CDC + ClickHouse', score: splitScore, tag: fresh === 0 ? 'лаг CDC > 1 с' : 'изоляция OLAP' }
      ];

      barsEl.innerHTML = engines
        .map((e) => {
          const cls = e.score >= 72 ? 'bar-fill-ok' : e.score >= 48 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${e.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${e.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${e.score}/100 · ${e.tag}</span>
            </div>
          `;
        })
        .join('');

      const sorted = [...engines].sort((a, b) => b.score - a.score);
      const best = sorted[0];
      let text = '';
      if (best.name.startsWith('Google')) {
        text = `Побеждает <strong>Google Cloud Spanner</strong>: при межрегиональном RTT ${rtt} мс аппаратный TrueTime избегает лишних походов к центральному TSO и держит строгую внешнюю консистентность. Главный компромисс — бюджет GCP и привязка к облаку.`;
      } else if (best.name.startsWith('TiDB')) {
        text = `Побеждает <strong>TiDB (TiKV + TiFlash)</strong>: в одном регионе TSO работает за доли миллисекунды, а Raft Learner даёт свежую колоночную аналитику без поддержки отдельного CDC-конвейера.`;
      } else if (best.name.startsWith('YDB')) {
        text = `Побеждает <strong>YDB</strong>: на высокой OLTP-нагрузке (${tps}k TPS) на своём железе детерминированные транзакции и erasure coding в BlobStorage дают лучшую плотность по дискам и CPU без коммерческих ограничений лицензии.`;
      } else {
        text = `Побеждает связка <strong>OLTP + CDC + ClickHouse</strong>: доля аналитики (${olap}%) слишком велика для HTAP, а допустимый лаг свежести (${fresh} с) позволяет вынести тяжёлые агрегаты на отдельный дешёвый кластер без риска для транзакций.`;
      }
      verdictEl.innerHTML = text;
    }

    [tpsInput, olapInput, rttInput, freshInput].forEach((inp) => {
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
        tpsInput.value = p.tps;
        olapInput.value = p.olap;
        rttInput.value = p.rtt;
        freshInput.value = p.fresh;
        updateSim();
      });
    });
    updateSim();

    /* 3. Comparison Tabs */
    const tabBtns = rootEl.querySelectorAll('#engineCompareTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#engineCompareTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#tidbTraps .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 5. Quiz (6 questions, evenly distributed answers: 1, 3, 0, 2, 1, 3) */
    const quizData = [
      {
        q: '1. Почему в TiDB подключение колоночного движка TiFlash не замедляет подтверждение (commit) OLTP-транзакций в TiKV?',
        options: [
          'TiFlash читает ночные дампы из S3 и вообще не подключён к Raft-группам.',
          'TiFlash участвует в Raft-группах как не голосующий Raft Learner, поэтому кворум записи закрывается без ожидания колоночных узлов.',
          'TiDB временно отключает WAL на время работы аналитических запросов.',
          'TiFlash хранит все данные в оперативной памяти тех же серверов, где запущен TiKV.'
        ],
        answer: 1,
        explanation: 'Роль Raft Learner изолирует путь записи OLTP от скорости обработки колонок. При чтении свежесть гарантируется механизмом ReadIndex к лидеру Raft.'
      },
      {
        q: '2. Зачем Google Spanner выдерживает короткую паузу (commit wait) на длительность неопределённости часов TrueTime (2ε) перед возвратом ответа клиенту?',
        options: [
          'Чтобы успеть сжать страницы данных перед сбросом на диск.',
          'Чтобы дождаться завершения всех фоновых компакций LSM-дерева.',
          'Чтобы снизить расход сетевого трафика между дата-центрами Google.',
          'Чтобы гарантировать внешнюю консистентность: любая транзакция, начатая позже по реальному времени, получит строго большую метку времени.'
        ],
        answer: 3,
        explanation: 'Ожидание прохождения интервала неопределённости 2ε (обычно 1–7 мс) гарантирует, что порядок меток времени совпадает с реальным физическим порядком завершения транзакций на всех серверах.'
      },
      {
        q: '3. Команда развернула TiDB в трёх географических регионах (RTT 75 мс между ними) с единым Placement Driver в одном регионе. Почему латентность простых транзакций выросла выше 150 мс?',
        options: [
          'Узлы TiDB из удалённых регионов вынуждены ходить по сети к центральному PD за метками времени TSO (минимум на старте и коммите) поверх кворума Raft.',
          'TiDB не поддерживает протокол TCP на расстояниях больше 1 000 км.',
          'В удалённых регионах автоматически включается полное сканирование таблиц без индексов.',
          'TiKV сжимает каждый пакет алгоритмом Zstd только при межрегиональном трафике.'
        ],
        answer: 0,
        explanation: 'Централизованный Timestamp Oracle (TSO) быстр внутри одного региона (< 0.5 мс), но на глобальных дистанциях добавляет лишние сетевые перелёты к каждому старту и коммиту.'
      },
      {
        q: '4. Как YDB экономит дисковое пространство по сравнению с классическим 3× Multi-Raft при хранении десятков терабайт в одном дата-центре?',
        options: [
          'Удаляет старые версии строк сразу после записи без поддержки MVCC.',
          'Хранит индексы и таблицы только в оперативной памяти без записи на NVMe.',
          'Использует собственный слой Distributed Storage (BlobStorage) с erasure coding (например, block-4-2 с накладными расходами ~1.5× вместо 3×).',
          'Отключает репликацию для всех таблиц размером больше 100 ГБ.'
        ],
        answer: 2,
        explanation: 'Отделение таблетов от BlobStorage позволяет YDB хранить блоки с кодированием Рида — Соломона (1.5× на диске с переживанием отказа двух дисков), что радикально дешевле тройной репликации.'
      },
      {
        q: '5. После миграции высоконагруженной таблицы заказов из MySQL в TiDB с первичным ключом AUTO_INCREMENT скорость вставки упёрлась в потолок, хотя 11 из 12 серверов TiKV почти простаивают. В чём причина?',
        options: [
          'TiDB не умеет распараллеливать вставки на больше чем один поток SQL-клиента.',
          'Монотонно растущие ключи направляют 100% вставок в один последний диапазон (Hot Region) на одном лидере TiKV.',
          'Placement Driver заблокировал создание новых регионов из-за лимита лицензии.',
          'RocksDB внутри TiKV не поддерживает параллельную запись из разных соединений.'
        ],
        answer: 1,
        explanation: 'В range-sharded системах (TiDB, Spanner, YDB) последовательные ключи создают горячую точку на правом краю диапазона. Нужны AUTO_RANDOM, UUIDv4 или хэш-префикс.'
      },
      {
        q: '6. Бизнесу нужны ad-hoc BI-отчёты аналитиков по 80 ТБ истории событий с допустимым отставанием данных до 1 минуты. Какая архитектура лучше всего защитит OLTP и бюджет?',
        options: [
          'Перенести все 80 ТБ событий в Google Spanner и выполнять BI-агрегации напрямую.',
          'Добавить в основную OLTP-таблицу 15 составных индексов и запускать отчёты на мастере.',
          'Включить TiFlash на всех 80 ТБ исторических логов внутри транзакционного кластера.',
          'Оставить горячий OLTP в транзакционной БД и переливать события через CDC/Kafka в выделенный ClickHouse или StarRocks.'
        ],
        answer: 3,
        explanation: 'При допустимом лаге до минуты и десятках терабайт сырых событий специализированный OLAP-движок выигрывает по цене хранения, скорости сканирования и полной изоляции от OLTP.'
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
