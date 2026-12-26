window.DB_LESSONS['14-distributed-sql-architecture'] = {
  lead: 'Distributed SQL (Google Spanner, CockroachDB, YugabyteDB, TiDB) обещает сразу три вещи: привычный SQL, строгий ACID поверх десятков узлов и выживание при гибели целого дата-центра. Но скорость света и протокол консенсуса не обмануть — разбираем Multi-Raft, часы TrueTime/HLC, Parallel Commits и точную физическую цену кросс-региональной транзакции.',
  html: `
    <section class="lesson-section">
      <h2 id="anatomy-multi-raft">Анатомия Distributed SQL: Ranges, Tablets и Multi-Raft</h2>
      <p>Если поставить один протокол консенсуса Raft на весь кластер базы данных, все записи начнут сериализоваться через единственного лидера — масштабируемость записи будет хуже, чем у одного PostgreSQL. Поэтому все современные Distributed SQL базы используют архитектуру <strong>Multi-Raft поверх отсортированного KV-хранилища</strong> (обычно на базе LSM-движка вроде Pebble или RocksDB).</p>
      <p>Всё пространство ключей (все строки всех таблиц и индексов) автоматически режется на непрерывные диапазоны — <strong>Ranges</strong> в CockroachDB (обычно по 512 МБ) или <strong>Tablets</strong> в Spanner и YugabyteDB. Каждый такой диапазон реплицируется независимо в своей маленькой Raft-группе (обычно из 3 или 5 реплик, разложенных по разным зонам доступности или регионам). Когда рендж перерастает лимит размера или становится слишком горячим по QPS, кластер автоматически делит его пополам (Range Split) и переносит часть лидеров на менее загруженные узлы.</p>
      <p>На крупном кластере из 30 узлов одновременно работают <strong>десятки и сотни тысяч независимых Raft-групп</strong>. Чтобы не утопить сеть в миллионах heartbeat-пакетов, движки объединяют heartbeats на уровне пар узлов (coalesced heartbeats) и вводят понятие <strong>Leaseholder</strong> (владельца аренды, обычно совпадающего с Raft Leader): именно Leaseholder обслуживает консистентные чтения локально, без раунда консенсуса, пока действует его временная аренда.</p>

      <div class="widget-card" id="distSqlDiagram">
        <div class="widget-header">
          <div>
            <div class="widget-title">Жизненный цикл распределённой транзакции в Distributed SQL</div>
            <div class="widget-subtitle">Кликните по любому узлу (или выберите с клавиатуры), чтобы увидеть сетевые RTT и работу Multi-Raft</div>
          </div>
          <span class="badge badge-cobalt">Multi-Raft + 2PC</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Путь распределённой SQL транзакции через SQL Gateway, Transaction Coordinator, Write Intents, Multi-Raft кворум и Parallel Commit">
              <defs>
                <marker id="distArrow14" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="236" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">SQL И КООРДИНАЦИЯ</text>

              <rect x="266" y="14" width="242" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="280" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">MULTI-RAFT + WRITE INTENTS</text>

              <rect x="524" y="14" width="242" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="538" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">КВОРУМ И ВРЕМЯ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="132" y1="120" x2="132" y2="152" marker-end="url(#distArrow14)" />
                <line class="svg-arrow" x1="234" y1="188" x2="282" y2="86" marker-end="url(#distArrow14)" />
                <line class="svg-arrow" x1="234" y1="188" x2="282" y2="188" marker-end="url(#distArrow14)" />
                <line class="svg-arrow" x1="492" y1="86" x2="540" y2="86" marker-end="url(#distArrow14)" />
                <line class="svg-arrow" x1="492" y1="188" x2="540" y2="188" marker-end="url(#distArrow14)" />
              </g>

              <g class="svg-node active" data-node="gateway" tabindex="0">
                <rect x="30" y="54" width="204" height="66" rx="10" />
                <text class="node-label" x="132" y="82" text-anchor="middle">SQL Gateway Node</text>
                <text class="node-sub" x="132" y="101" text-anchor="middle">парсер, CBO, любой узел</text>
              </g>

              <g class="svg-node" data-node="coordinator" tabindex="0">
                <rect x="30" y="154" width="204" height="66" rx="10" />
                <text class="node-label" x="132" y="182" text-anchor="middle">Txn Coordinator + Record</text>
                <text class="node-sub" x="132" y="201" text-anchor="middle">PENDING → STAGING → COMMIT</text>
              </g>

              <g class="svg-node" data-node="rangeA" tabindex="0">
                <rect x="284" y="54" width="206" height="66" rx="10" />
                <text class="node-label" x="387" y="82" text-anchor="middle">Range A (Leaseholder)</text>
                <text class="node-sub" x="387" y="101" text-anchor="middle">Write Intent (ключ счёта A)</text>
              </g>

              <g class="svg-node" data-node="rangeB" tabindex="0">
                <rect x="284" y="154" width="206" height="66" rx="10" />
                <text class="node-label" x="387" y="182" text-anchor="middle">Range B (Leaseholder)</text>
                <text class="node-sub" x="387" y="201" text-anchor="middle">Write Intent (ключ счёта B)</text>
              </g>

              <g class="svg-node" data-node="quorum" tabindex="0">
                <rect x="542" y="54" width="208" height="66" rx="10" />
                <text class="node-label" x="646" y="82" text-anchor="middle">Raft Quorum (2 из 3 AZ)</text>
                <text class="node-sub" x="646" y="101" text-anchor="middle">1 RTT до ближайшей зоны</text>
              </g>

              <g class="svg-node" data-node="clocks" tabindex="0">
                <rect x="542" y="154" width="208" height="66" rx="10" />
                <text class="node-label" x="646" y="182" text-anchor="middle">Часы (HLC / TrueTime / TSO)</text>
                <text class="node-sub" x="646" y="201" text-anchor="middle">глобальный порядок MVCC</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="distInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="time-and-clocks">Главная проблема распределённого ACID: как упорядочить время</h2>
      <p>На одном сервере PostgreSQL порядок транзакций задаётся простым счётчиком в общей памяти (Transaction ID). Когда база размазана на 50 серверов в трёх городах, общей памяти нет, а системные часы серверов (NTP) неизбежно разъезжаются на 5–150 миллисекунд. Если транзакция <code>T2</code> реально началась после коммита <code>T1</code>, но часы узла <code>T2</code> отстают на 40 мс, <code>T2</code> получит более раннюю метку времени и не увидит закоммиченные данные <code>T1</code> — сломается внешняя консистентность (linearizability).</p>
      <p>В индустрии Distributed SQL сложились три конкурирующих подхода к часам. Переключите вкладки ниже, чтобы сравнить их механику и компромиссы.</p>

      <div class="widget-card" id="clockTabsWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Битва часов: TrueTime vs Hybrid Logical Clocks (HLC) vs Timestamp Oracle (TSO)</div>
            <div class="widget-subtitle">Три инженерных решения проблемы рассинхрона часов между узлами</div>
          </div>
          <span class="badge badge-violet">Distributed Time</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="truetime">TrueTime (Google Spanner)</button>
            <button type="button" class="tab-btn" data-tab="hlc">HLC (CockroachDB / YugabyteDB)</button>
            <button type="button" class="tab-btn" data-tab="tso">Centralized TSO (TiDB)</button>
          </div>

          <div class="tab-panel active" data-panel="truetime">
            <p><strong>Как устроено:</strong> в каждом дата-центре Google стоят аппаратные атомные часы и GPS-приёмники. API <code>TrueTime.now()</code> возвращает не точку, а гарантированный доверительный интервал <code>[earliest, latest]</code> с погрешностью <code>ε</code> всего <strong>1–7 мс</strong>. Перед тем как вернуть клиенту подтверждение коммита, Spanner делает <strong>Commit Wait</strong> — просто ждёт <code>2ε</code> (несколько миллисекунд), пока интервал неопределённости гарантированно пройдёт на всех серверах планеты.</p>
            <p><strong>Что это даёт:</strong> строгую внешнюю консистентность (External Consistency / Strict Serializability) и дешёвые глобальные snapshot-чтения без перезапусков.</p>
            <p><strong>Цена:</strong> невозможно повторить на обычном железе вне GCP (или специализированных облачных часов вроде AWS Time Sync с PTP), плюс гарантированная пауза Commit Wait на каждой записи.</p>
          </div>

          <div class="tab-panel" data-panel="hlc">
            <p><strong>Как устроено:</strong> на обычных серверах с NTP/Chrony аппаратных атомных часов нет, а погрешность часов достигает десятков миллисекунд (максимальный допуск <code>max_offset</code> обычно 250–500 мс). CockroachDB и YugabyteDB используют <strong>Hybrid Logical Clocks (HLC)</strong> — комбинацию физического времени и логического счётчика, который передаётся в каждом RPC-сообщении и подтягивает отстающие часы вперёд.</p>
            <p><strong>Цена решения:</strong> вместо Commit Wait при чтении используется <strong>Read Restart (окно неопределённости)</strong>: если читающая транзакция с меткой <code>t</code> встречает запись в интервале <code>(t, t + max_offset]</code>, она не уверена, случилась ли та запись до или после, поэтому сдвигает свой timestamp вверх и перезапускает чтение. При рассинхроне NTP выше <code>max_offset</code> узел принудительно убивает сам себя (suicide), чтобы не нарушить целостность!</p>
          </div>

          <div class="tab-panel" data-panel="tso">
            <p><strong>Как устроено:</strong> в TiDB (и FoundationDB) есть центральный сервис выдачи монотонных меток времени — <strong>Placement Driver / TSO</strong>. Каждая транзакция берёт <code>start_ts</code> и <code>commit_ts</code> у лидера TSO (запросы склеиваются батчами, поэтому один TSO выдаёт миллионы меток в секунду).</p>
            <p><strong>Плюсы:</strong> полная независимость от рассинхрона системных часов NTP и детерминированный глобальный порядок транзакций в пределах одного региона.</p>
            <p><strong>Ограничение:</strong> в гео-распределённом кластере из 3 континентов поход за меткой к удалённому TSO добавляет полный межрегиональный RTT (частично смягчается локальными TSO для локальных таблиц).</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="latency-simulator">Калькулятор цены скорости света и кворума</h2>
      <p>Инженеры часто ждут от Distributed SQL задержки «как в Postgres, только на три континента». Свет в оптоволокне движется со скоростью ~200 000 км/с (~5 мс на 1 000 км в одну сторону, ~10 мс на RTT). Каждый раунд Raft-кворума и каждая фаза 2PC умножают этот физический предел.</p>
      <p>Проверьте в симуляторе, как меняется задержка транзакции при переходе от 3 зон одного региона к 3 континентам и сколько миллисекунд отыгрывают <strong>Parallel Commits</strong> и <strong>Follower Reads</strong>.</p>

      <div class="widget-card" id="distLatencySimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор задержки Distributed SQL: физика RTT, кворума и Parallel Commits</div>
            <div class="widget-subtitle">Сравните топологии размещения, 2PC vs Parallel Commits и сильные vs Follower чтения</div>
          </div>
          <span class="badge badge-accent">Speed-of-Light Math</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="distPresets">
            <button type="button" class="preset-btn active" data-preset="single_reg">1 регион / 3 AZ (RTT ~1.5 мс)</button>
            <button type="button" class="preset-btn" data-preset="us_multi">3 региона США (RTT ~38 мс)</button>
            <button type="button" class="preset-btn" data-preset="global">Глобально: US + EU + Asia (RTT ~110 мс)</button>
            <button type="button" class="preset-btn" data-preset="geo_opt">Geo-Partitioning + Follower Reads</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Сетевой RTT до ближайшей кворумной зоны (мс)</span>
                <span class="calc-field-val" id="dlRttVal">1.5 мс</span>
              </span>
              <input type="range" id="dlRttInput" min="1" max="160" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Затрагиваемых ренджей / шардов в транзакции</span>
                <span class="calc-field-val" id="dlRangesVal">2 ренджа</span>
              </span>
              <input type="range" id="dlRangesInput" min="1" max="6" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Протокол коммита (0 = классический 2PC, 1 = Parallel Commits)</span>
                <span class="calc-field-val" id="dlCommitModeVal">Parallel Commits</span>
              </span>
              <input type="range" id="dlCommitModeInput" min="0" max="1" step="1" value="1" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Режим чтения (0 = Strong Leaseholder, 1 = Follower Read)</span>
                <span class="calc-field-val" id="dlReadModeVal">Strong Leaseholder</span>
              </span>
              <input type="range" id="dlReadModeInput" min="0" max="1" step="1" value="0" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Оценка Write Commit (p50)</div>
              <div class="metric-value" id="dlWriteMs">7 мс</div>
              <div class="metric-hint" id="dlWriteHint">Сетевой консенсус + fsync</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Оценка Read Latency (p50)</div>
              <div class="metric-value" id="dlReadMs">3 мс</div>
              <div class="metric-hint" id="dlReadHint">Через локальный Leaseholder</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Наценка к локальному Postgres</div>
              <div class="metric-value" id="dlMultiplier">3.5×</div>
              <div class="metric-hint" id="dlMultHint">База Postgres в 1 AZ ~2 мс</div>
            </div>
          </div>

          <div class="bar-rows" id="dlBars"></div>
          <div class="calc-verdict" id="dlVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="parallel-commits-and-follower-reads">Как NewSQL срезает лишние RTT: Parallel Commits и Follower Reads</h2>
      <p>В классическом распределённом 2PC транзакция платит минимум <strong>два последовательных раунда консенсуса</strong>: сначала пишет Write Intents во все затронутые ренджи (1-й Raft RTT), ждёт подтверждения всех участников, и только потом переключает Transaction Record в статус <code>COMMITTED</code> (2-й Raft RTT). При межрегиональном RTT 40 мс одна запись стоит &gt; 85 мс.</p>
      <p>В CockroachDB (SIGMOD 2020) эту проблему обошли протоколом <strong>Parallel Commits</strong>: координатор отправляет запись последнего пакета Write Intents и запись Transaction Record в статусе <strong><code>STAGING</code></strong> (со списком всех ключей-интентов) <strong>одновременно в одном раунде Raft</strong>. Как только и интенты, и staging-запись набрали кворум, транзакция логически считается зафиксированной и клиент мгновенно получает <code>OK</code> за <strong>1 раунд консенсуса</strong>! Финальное переключение записи в <code>COMMITTED</code> и снятие интентов происходят уже в фоне асинхронно.</p>
      <p>Для ускорения чтений в глобальном кластере используют <strong>Follower Reads</strong>: если приложению не нужны данные строго за последние 5 секунд (например, каталог товаров, профиль, справочники), запрос читает с ближайшей локальной реплики-фолловера на чуть прошлую метку времени (в CockroachDB — <code>AS OF SYSTEM TIME follower_read_timestamp()</code>, примерно <code>now() - 4.8s</code>), полностью минуя межконтинентальный поход к Leaseholder.</p>

      <pre><code>-- Пример в CockroachDB: локальное чтение с ближайшей реплики без похода к удалённому лидеру
SELECT sku, title, price_cents
FROM products
AS OF SYSTEM TIME follower_read_timestamp()
WHERE category_id = 17;

-- Geo-partitioning: привязываем строки европейских клиентов к региону eu-central
ALTER TABLE accounts SET LOCALITY REGIONAL BY ROW;
-- Теперь Leaseholder и кворум для EU-строк живут в Европе (коммит ~4 мс вместо 90 мс).</code></pre>
    </section>

    <section class="lesson-section">
      <h2 id="geo-partitioning-and-failures">Geo-partitioning, Data Domiciling и 4 ловушки Distributed SQL</h2>
      <p>Размазывать кворум всех данных равномерно по США, Европе и Азии — верный способ получить 150 мс на каждом <code>INSERT</code>. На практике глобальные кластеры проектируют через <strong>Geo-partitioning (Regional-by-Row)</strong>: у каждой строки есть колонка региона, и движок помещает Leaseholder и большинство реплик этой строки строго в домашний регион пользователя. Это одновременно решает две задачи: снижает задержку коммита со 120 мс до 5–10 мс и выполняет законы о локализации персональных данных (GDPR, 152-ФЗ).</p>

      <h3>Четыре скрытых грабли Distributed SQL</h3>
      <div class="accordion-list" id="distSqlTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Грабля 1. Горячий рендж на монотонном SERIAL / timestamp-ключе</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>То, что в InnoDB и PostgreSQL было плюсом (монотонный <code>AUTO_INCREMENT</code>), в range-sharded Distributed SQL превращается в аварию: все новые вставки бьют строго в последний правый Range на одном сервере, пока остальные 29 узлов кластера простаивают. Для равномерного распределения записи в Distributed SQL используют <strong>UUIDv4</strong> или <strong>hash-sharded индексы</strong> (префикс хэша перед timestamp).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Грабля 2. Отказ узлов по рассинхрону NTP (Clock Skew Suicide)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если на узлах с HLC (CockroachDB / YugabyteDB) сломается демон синхронизации времени (Chrony / NTP) и часы узла убегут дальше <code>max_offset</code> (обычно 500 мс), узел немедленно остановит сам себя, чтобы не выдать некорректные транзакционные метки. Надёжная настройка Chrony с локальными серверами времени — критическая часть эксплуатации NewSQL.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Грабля 3. Чётное число дата-центров (2 региона вместо 3)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Для кворума Raft нужно строгое большинство (<code>⌊N/2⌋ + 1</code>). В кластере из 2 дата-центров потеря одного ДЦ не даёт оставшемуся собрать большинство (1 из 2 — не кворум), и запись останавливается полностью! Чтобы автоматически переживать потерю целого региона, требуется минимум <strong>3 региона</strong> (или 2 региона + легковесный 3-й регион-арбитр только для голосующих Raft-реплик без хранения данных).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Грабля 4. Скрытые кросс-региональные вторичные индексы</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Вы настроили <code>REGIONAL BY ROW</code> для таблицы пользователей, но оставили глобальный <code>UNIQUE INDEX (email)</code>. Теперь каждая регистрация нового пользователя в Европе обязана ходить за кворумом уникальности в глобальный индекс через океан — и задержка снова улетает в 100+ мс. Проверяйте локальность каждого вторичного индекса через <code>EXPLAIN ANALYZE (DISTSQL)</code>.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев по Distributed SQL</h2>
      <p>Проверьте, насколько хорошо вы чувствуете механику Multi-Raft, часов и кворумных задержек.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: бюджет миллисекунд для глобальной таблицы</div>
        <p>Представьте сервис с пользователями в Москве, Франкфурте и Сингапуре (межрегиональные RTT ~45 мс и ~160 мс). Набросайте в заметках топологию из 3 регионов: какие таблицы вы сделаете <code>REGIONAL BY ROW</code> (локальный коммит), какие справочники — <code>GLOBAL</code> (чтение локально за 1 мс, редкая запись с кворумом), а какие аналитические запросы переведёте на <code>Follower Reads</code>. Проверьте, нет ли в вашей схеме глобальных <code>UNIQUE</code>-индексов, которые разрушат локальность записи.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>James Corbett et al. — «Spanner: Google’s Globally-Distributed Database» (OSDI 2012)</strong> — фундаментальная статья о TrueTime, Commit Wait и глобально распределённом ACID.</li>
        <li><strong>Rebecca Taft et al. — «CockroachDB: The Resilient Geo-Distributed SQL Database» (SIGMOD 2020)</strong> — подробный разбор Multi-Raft, Parallel Commits, HLC и geo-partitioning.</li>
        <li><strong>Sandeep Kulkarni et al. — «Logical Physical Clocks and Consistent Snapshots in Globally Distributed Databases»</strong> — оригинальная работа о Hybrid Logical Clocks (HLC).</li>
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

    /* 1. Interactive Distributed SQL Architecture Diagram */
    const nodeDetails = {
      gateway: {
        title: 'SQL Gateway Node (любой узел кластера)',
        badge: 'Stateless SQL Layer',
        desc: 'Клиент подключается к любому узлу кластера (обычно ближайшему за балансировщиком). Этот узел парсит SQL, строит распределённый план (DistSQL) и пересылает KV-операции владельцам нужных ренджей.',
        leftLabel: 'Плюс топологии',
        leftVal: 'Нет единой точки входа — потеря любого узла просто перенаправляет TCP-соединения на соседний узел.',
        rightLabel: 'Скрытый hop',
        rightVal: 'Если Gateway сидит в Европе, а Leaseholder нужной строки — в США, запрос платит полный межрегиональный RTT ещё до начала Raft-кворума.'
      },
      coordinator: {
        title: 'Transaction Coordinator и Transaction Record',
        badge: 'Атомарность 2PC / Parallel Commit',
        desc: 'Создаёт единственную запись состояния транзакции (Transaction Record) в одном из ренджей. Атомарное переключение этой записи в COMMITTED (или STAGING при Parallel Commits) делает все Write Intents видимыми одновременно.',
        leftLabel: 'Что ускоряет коммит',
        leftVal: 'Parallel Commits отправляет запись последнего интента и STAGING-записи в одном раунде Raft, срезая половину сетевой задержки.',
        rightLabel: 'Цена конфликта',
        rightVal: 'Если другая транзакция упирается в Write Intent, ей приходится опрашивать Transaction Record, чтобы понять, активна ли транзакция или уже закоммичена.'
      },
      rangeA: {
        title: 'Range A / Tablet A (Leaseholder)',
        badge: '512 МБ срез ключей',
        desc: 'Отвечает за непрерывный диапазон ключей (например, счета A..M). Пишет предварительные MVCC-блокировки (Write Intents) в свой локальный LSM-движок через Raft и обслуживает сильные чтения без раунда консенсуса.',
        leftLabel: 'Авто-балансировка',
        leftVal: 'При росте размера или QPS диапазон автоматически делится на два (Range Split) и переносится на свободный узел.',
        rightLabel: 'Ловушка горячего ключа',
        rightVal: 'Монотонный SERIAL-ключ складывает 100% новых вставок строго в один правый Range.'
      },
      rangeB: {
        title: 'Range B / Tablet B (второй участник транзакции)',
        badge: 'Кросс-шардовый ACID',
        desc: 'Второй диапазон (например, счета N..Z) получает свой Write Intent параллельно с Range A. После подтверждения кворумом и фиксации Transaction Record интент в фоне превращается в обычную MVCC-запись.',
        leftLabel: 'Главное отличие от Vitess/Citus',
        leftVal: 'Кросс-шардовые ACID-транзакции и глобальные вторичные индексы работают «из коробки» без ручного 2PC в коде.',
        rightLabel: 'Цена удобства',
        rightVal: 'Чем больше ренджей (особенно в разных регионах) задевает одна транзакция, тем выше хвост p99 и риск конфликтов сериализации.'
      },
      quorum: {
        title: 'Raft Quorum (2 из 3 или 3 из 5 реплик)',
        badge: 'Переживает падение AZ/региона',
        desc: 'Каждая запись в Range должна быть сохранена и сброшена через fsync на строгом большинстве реплик Raft-группы до подтверждения транзакции. При 3 репликах в 3 зонах достаточно ответа Leaseholder + 1 ближайшей зоны.',
        leftLabel: 'Правило 3 зон',
        leftVal: 'Кластер из 2 зон не переживает потерю одной зоны (1 из 2 не образует кворум). Для автоматического failover нужно минимум 3 независимых домена отказа.',
        rightLabel: 'Дисковый коммит',
        rightVal: 'На каждой реплике запись попадает в Raft Log (LSM WAL + fsync), что добавляет 1–3 мс сверх сетевого RTT.'
      },
      clocks: {
        title: 'Глобальные часы: TrueTime, HLC или TSO',
        badge: 'Порядок MVCC без общей памяти',
        desc: 'Назначают транзакциям глобально согласованные метки времени. TrueTime ждёт 2ε при коммите (~7 мс); HLC использует окно неопределённости и Read Restart при чтении; TSO выдаёт метки из центрального узла.',
        leftLabel: 'Критичный мониторинг',
        leftVal: 'В кластерах с HLC следите за clock offset (Chrony/NTP) — рассинхрон > 250–500 мс вызовет аварийный останов узла.',
        rightLabel: 'Follower Reads',
        rightVal: 'Чтение на прошлую метку времени (now() - 4.8s) закрывает окно неопределённости и позволяет читать с локального фолловера.'
      }
    };

    const inspectorEl = rootEl.querySelector('#distInspector');
    const svgNodes = rootEl.querySelectorAll('#distSqlDiagram .svg-node');

    function selectNode(key) {
      const data = nodeDetails[key] || nodeDetails.gateway;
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
    selectNode('gateway');

    /* 2. Clock Tabs */
    const tabBtns = rootEl.querySelectorAll('#clockTabsWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#clockTabsWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 3. Interactive Speed-of-Light & Quorum Latency Simulator */
    const presets = {
      single_reg: { rtt: 2, ranges: 2, commitMode: 1, readMode: 0 },
      us_multi: { rtt: 38, ranges: 2, commitMode: 1, readMode: 0 },
      global: { rtt: 110, ranges: 3, commitMode: 0, readMode: 0 },
      geo_opt: { rtt: 4, ranges: 1, commitMode: 1, readMode: 1 }
    };

    const rttInput = rootEl.querySelector('#dlRttInput');
    const rangesInput = rootEl.querySelector('#dlRangesInput');
    const commitInput = rootEl.querySelector('#dlCommitModeInput');
    const readInput = rootEl.querySelector('#dlReadModeInput');

    const rttVal = rootEl.querySelector('#dlRttVal');
    const rangesVal = rootEl.querySelector('#dlRangesVal');
    const commitVal = rootEl.querySelector('#dlCommitModeVal');
    const readVal = rootEl.querySelector('#dlReadModeVal');

    const writeMsEl = rootEl.querySelector('#dlWriteMs');
    const writeHintEl = rootEl.querySelector('#dlWriteHint');
    const readMsEl = rootEl.querySelector('#dlReadMs');
    const readHintEl = rootEl.querySelector('#dlReadHint');
    const multEl = rootEl.querySelector('#dlMultiplier');
    const multHintEl = rootEl.querySelector('#dlMultHint');
    const barsEl = rootEl.querySelector('#dlBars');
    const verdictEl = rootEl.querySelector('#dlVerdict');
    const presetBtns = rootEl.querySelectorAll('#distPresets .preset-btn');

    function updateSim() {
      const rtt = Number(rttInput.value);
      const ranges = Number(rangesInput.value);
      const parallelCommit = Number(commitInput.value) === 1;
      const followerRead = Number(readInput.value) === 1;

      rttVal.textContent = `${rtt} мс`;
      rangesVal.textContent = `${ranges} ${pluralRu(ranges, ['рендж', 'ренджа', 'ренджей'])}`;
      commitVal.textContent = parallelCommit ? 'Parallel Commits (1 RTT)' : 'Классический 2PC (2 RTT)';
      readVal.textContent = followerRead ? 'Follower Read (локально)' : 'Strong Leaseholder';

      // Consensus rounds: 1 RTT for Parallel Commits or single-range; 2 RTT for classic multi-range 2PC
      const consensusRounds = ranges === 1 || parallelCommit ? 1 : 2;
      const localOverheadMs = 2.5 + ranges * 0.8; // SQL parse + LSM WAL fsync + serialization
      const coordHopMs = ranges > 1 ? Math.round(rtt * 0.25) : 0;
      const writeP50 = Math.round(consensusRounds * rtt + localOverheadMs + coordHopMs);

      const readP50 = followerRead
        ? Math.max(1, Math.round(1.5 + ranges * 0.5))
        : Math.max(2, Math.round(2.0 + ranges * 0.6 + (rtt > 20 ? rtt * 0.35 : 0)));

      const localPgBase = 2.2;
      const mult = writeP50 / localPgBase;

      writeMsEl.textContent = `${writeP50} мс`;
      writeHintEl.textContent = `${consensusRounds} ${pluralRu(consensusRounds, ['раунд', 'раунда', 'раундов'])} Raft × ${rtt} мс + fsync`;

      readMsEl.textContent = `${readP50} мс`;
      readHintEl.textContent = followerRead ? 'Локальный фолловер (AS OF SYSTEM TIME)' : 'Сильное чтение с Leaseholder';

      multEl.textContent = `${mult.toFixed(1)}×`;
      multHintEl.textContent = 'К одиночному PostgreSQL (~2.2 мс)';

      const classic2pcMs = Math.round((ranges === 1 ? 1 : 2) * rtt + localOverheadMs + coordHopMs);
      const parallelMs = Math.round(1 * rtt + localOverheadMs + coordHopMs);
      const maxScale = Math.max(40, classic2pcMs, writeP50, 20);

      const bars = [
        {
          name: 'Локальный PostgreSQL (1 AZ)',
          ms: 2,
          cls: 'bar-fill-ok'
        },
        {
          name: 'Distributed SQL (Parallel)',
          ms: parallelMs,
          cls: parallelMs <= 15 ? 'bar-fill-ok' : parallelMs <= 60 ? 'bar-fill-warn' : 'bar-fill-bad'
        },
        {
          name: 'Distributed SQL (2PC)',
          ms: classic2pcMs,
          cls: classic2pcMs <= 15 ? 'bar-fill-ok' : classic2pcMs <= 60 ? 'bar-fill-warn' : 'bar-fill-bad'
        },
        {
          name: followerRead ? 'Чтение (Follower Read)' : 'Чтение (Strong)',
          ms: readP50,
          cls: readP50 <= 10 ? 'bar-fill-ok' : readP50 <= 35 ? 'bar-fill-warn' : 'bar-fill-bad'
        }
      ];

      barsEl.innerHTML = bars
        .map((b) => {
          const pct = Math.max(4, Math.min(100, Math.round((b.ms / maxScale) * 100)));
          return `
            <div class="bar-row">
              <strong>${b.name}</strong>
              <div class="bar-track"><div class="bar-fill ${b.cls}" style="width: ${pct}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">~${b.ms} мс</span>
            </div>`;
        })
        .join('');

      let verdict = '';
      if (rtt <= 5) {
        verdict = `Внутри одного региона (3 AZ, RTT ${rtt} мс) распределённый ACID обходится в <strong>~${writeP50} мс на запись</strong> (в ${mult.toFixed(1)}× дороже одиночного Postgres, но всё ещё отлично для большинства OLTP-сервисов) и автоматически переживает падение целой зоны доступности с RPO = 0.`;
      } else if (!parallelCommit && ranges > 1) {
        const saved = classic2pcMs - parallelMs;
        verdict = `Классический 2PC через регионы (RTT ${rtt} мс) стоит <strong>~${writeP50} мс</strong> на транзакцию. Включение <strong>Parallel Commits</strong> сэкономит сразу ~${saved} мс (минус 1 раунд кворума), а для снижения коммита ниже 10 мс привяжите строки к домашним регионам через <code>REGIONAL BY ROW</code>.`;
      } else {
        verdict = `При межрегиональном кворуме (RTT ${rtt} мс) даже с Parallel Commits физика скорости света задаёт жёсткий пол записи <strong>~${writeP50} мс</strong>. Не кладите такие коммиты внутрь N+1 циклов; разгрузите чтения через <strong>Follower Reads (~${readP50} мс)</strong> и используйте Geo-partitioning, чтобы большинство записей закрывалось внутри домашнего региона.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [rttInput, rangesInput, commitInput, readInput].forEach((inp) => {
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
        rttInput.value = p.rtt;
        rangesInput.value = p.ranges;
        commitInput.value = p.commitMode;
        readInput.value = p.readMode;
        updateSim();
      });
    });
    updateSim();

    /* 4. Accordion */
    rootEl.querySelectorAll('#distSqlTraps .accordion-item').forEach((item) => {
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
        q: '1. Зачем Distributed SQL базы (Spanner, CockroachDB, YugabyteDB) используют Multi-Raft (десятки тысяч независимых Raft-групп по 64–512 МБ) вместо одного общего Raft-журнала на весь кластер?',
        options: [
          'Потому что один Raft-лидер сериализует все записи через один сервер и не даёт масштабировать поток записи; разбиение на тысячи независимых ренджей/таблетов позволяет разным узлам быть лидерами для разных диапазонов ключей.',
          'Потому что протокол Raft запрещает хранить больше 512 МБ данных.',
          'Чтобы отключить fsync на всех узлах кластера.',
          'Чтобы каждый SQL-запрос выполнялся без индексов.'
        ],
        answer: 0,
        explanation: 'Multi-Raft превращает кластер в горизонтально масштабируемый массив независимых консенсус-групп, которые автоматически делятся и переезжают между серверами.'
      },
      {
        q: '2. Чем подход Hybrid Logical Clocks (CockroachDB / YugabyteDB) отличается от Google Spanner TrueTime при обеспечении согласованного порядка транзакций?',
        options: [
          'HLC требует установки атомных часов и GPS в каждый сервер.',
          'TrueTime держит узкую аппаратную погрешность (1–7 мс) и делает короткий Commit Wait при записи, а HLC работает на обычном NTP, избегая Commit Wait ценой возможного Read Restart в окне неопределённости при чтении.',
          'HLC полностью отменяет необходимость синхронизации времени NTP между серверами.',
          'TrueTime работает только в пределах одного физического сервера.'
        ],
        answer: 1,
        explanation: 'Без атомных часов Google погрешность NTP слишком велика для Commit Wait на каждой записи (ждать 250 мс неприемлемо), поэтому HLC переносит обработку неопределённости на редкие Read Restarts.'
      },
      {
        q: '3. Как протокол Parallel Commits в CockroachDB сокращает задержку распределённой транзакции вдвое?',
        options: [
          'Он вообще перестаёт реплицировать транзакцию через Raft.',
          'Он записывает транзакцию только в один рендж и откладывает остальные на сутки.',
          'Он отправляет последний пакет Write Intents и запись Transaction Record в статусе STAGING параллельно в одном раунде Raft — как только оба набрали кворум, клиенту сразу возвращается OK, а статус COMMITTED пишется асинхронно.',
          'Он сжимает TCP-пакеты алгоритмом Zstd.'
        ],
        answer: 2,
        explanation: 'Вместо двух последовательных раундов консенсуса (сначала Write Intents, потом COMMITTED) Parallel Commits укладывает подтверждение транзакции в 1 сетевой RTT кворума.'
      },
      {
        q: '4. Архитектор развернул 6 узлов Distributed SQL ровно в двух дата-центрах (по 3 узла в каждом), рассчитывая автоматически пережить отключение одного ДЦ без остановки записи. Почему план провалится?',
        options: [
          'Потому что 6 узлов слишком много для Multi-Raft.',
          'Потому что Raft не работает между двумя зданиями.',
          'Потому что 3 узла в одном ДЦ не могут хранить больше 1 ТБ.',
          'Потому что для кворума Raft нужно строгое большинство (> 50%); при падении одного из 2 ДЦ оставшиеся 3 узла из 6 (или 1 из 2) не образуют большинство, и кластер остановит запись. Нужно минимум 3 домена отказа.'
        ],
        answer: 3,
        explanation: 'Кворум в чётном числе зон не переживает потерю половины голосов. Минимальная топология для авто-выживания при падении региона — 3 независимых дата-центра (или 2 ДЦ + 3-й арбитр).'
      },
      {
        q: '5. После миграции таблицы событий из PostgreSQL в range-sharded Distributed SQL (CockroachDB) вы оставили PRIMARY KEY BIGSERIAL (монотонный автоинкремент). При 15 000 INSERT/s один узел горит на 100% CPU, а остальные 9 узлов кластера простаивают. В чём причина?',
        options: [
          'Все последовательно растущие ключи попадают строго в последний (правый) Range, который обслуживается одним Leaseholder; для равномерного распределения нужны UUIDv4 или hash-sharded ключи.',
          'На остальных 9 узлах отключён протокол TCP.',
          'BIGSERIAL запрещено использовать вместе с HLC.',
          'Это означает, что в кластере не включён Follower Read.'
        ],
        answer: 0,
        explanation: 'Монотонный ключ в range-partitioned базе создаёт классический write hotspot на правом крае дерева. Рандомизация префикса ключа (UUIDv4 или hash-bucket) распределяет вставки по всему кластеру.'
      },
      {
        q: '6. В глобальном кластере (США + Европа + Азия) карточка товара открывается за 95 мс, потому что Leaseholder таблицы products лежит в США, а пользователь — в Токио. Какой механизм позволит читать каталог в Токио за ~2 мс без потери консистентности снимка?',
        options: [
          'Перевести таблицу в режим UNLOGGED.',
          'Увеличить число реплик Raft с 3 до 9.',
          'Использовать Follower Reads (чтение с ближайшей локальной реплики на метку времени на несколько секунд в прошлом, например AS OF SYSTEM TIME follower_read_timestamp()).',
          'Отключить протокол HLC на азиатских узлах.'
        ],
        answer: 2,
        explanation: 'Follower Read читает консистентный исторический снимок с ближайшей реплики, полностью избегая межконтинентального похода к Leaseholder.'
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
