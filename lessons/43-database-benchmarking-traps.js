window.DB_LESSONS['43-database-benchmarking-traps'] = {
  lead: 'Восемь из десяти публичных бенчмарков СУБД показывают красивую скорость в RAM за три минуты и скрывают реальный хвост p99.9 с помощью Coordinated Omission. Разбираем, как устроены честные нагрузочные тесты, почему открытая модель трафика разоблачает паузы compaction и как считать главную метрику бизнеса — доллары за 1 000 TPS при соблюдении SLA.',
  html: `
    <section class="lesson-section">
      <h2 id="coordinated-omission">Coordinated Omission: как генератор нагрузки врёт о задержке p99</h2>
      <p>В 2013 году Гил Тене (Gil Tene, Azul Systems) дал точное имя самой частой ошибке нагрузочного тестирования — <strong>Coordinated Omission (согласованный пропуск)</strong>. Почти любой дефолтный бенчмарк (<code>pgbench</code> без <code>--rate</code>, <code>sysbench</code> в обычном режиме, <code>redis-benchmark</code>) работает по <strong>закрытой модели (closed-loop)</strong>: клиентский поток шлёт запрос, ждёт ответа и только потом отправляет следующий.</p>
      <p>Что происходит, когда база на 2 секунды «подвисает» (из-за JVM Stop-the-World GC в Cassandra/Elastic, тяжёлого compaction в LSM или шторма чекпоинта fsync в Postgres)? Пока генератор ждёт ответа на один зависший запрос, он <strong>вежливо перестаёт слать новые запросы</strong>. В отчёт попадает всего 1 медленный запрос на 2 000 мс среди 10 000 быстрых — и 99-й перцентиль выглядит сказочно: «p99 = 6 мс!».</p>
      <p>В реальном продакшене пользователи и соседние микросервисы не знают, что у вашей БД сейчас пауза (<strong>открытая модель — open-loop</strong>). Они продолжают слать 1 000 запросов в секунду. За две секунды паузы перед базой выстраивается очередь из 2 000 запросов: первый ждёт 2 000 мс, тысячный ждёт 1 000 мс, и реальный p99 пробивает секунду вместо 6 миллисекунд. Кликните по элементам схемы ниже, чтобы увидеть разницу двух моделей измерения.</p>

      <div class="widget-card" id="benchArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Closed-Loop (самообман) против Open-Loop (реальный продакшен)</div>
            <div class="widget-subtitle">Кликните по любому блоку, чтобы разобрать механику искажения перцентилей и правильный протокол теста</div>
          </div>
          <span class="badge badge-cobalt">Latency Measurement</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 256" role="img" aria-label="Сравнение закрытой модели нагрузки с Coordinated Omission и открытой модели с фиксированным ритмом запросов">
              <defs>
                <marker id="benchArrow43" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="752" height="106" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">ЗАКРЫТАЯ МОДЕЛЬ (CLOSED-LOOP · СКРЫВАЕТ ПАУЗЫ)</text>

              <rect x="14" y="136" width="752" height="106" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="156" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">ОТКРЫТАЯ МОДЕЛЬ (OPEN-LOOP · ЧЕСТНЫЙ P99 / P99.9)</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="216" y1="78" x2="274" y2="78" marker-end="url(#benchArrow43)" />
                <line class="svg-arrow" x1="490" y1="78" x2="546" y2="78" marker-end="url(#benchArrow43)" />
                <line class="svg-arrow" x1="216" y1="200" x2="274" y2="200" marker-end="url(#benchArrow43)" />
                <line class="svg-arrow" x1="490" y1="200" x2="546" y2="200" marker-end="url(#benchArrow43)" />
              </g>

              <g class="svg-node" data-node="closedGen" tabindex="0">
                <rect x="28" y="48" width="188" height="60" rx="10" />
                <text class="node-label" x="122" y="74" text-anchor="middle">Генератор ждёт ответ</text>
                <text class="node-sub" x="122" y="92" text-anchor="middle">нет очереди при паузе</text>
              </g>

              <g class="svg-node" data-node="stall" tabindex="0">
                <rect x="276" y="48" width="214" height="60" rx="10" />
                <text class="node-label" x="383" y="74" text-anchor="middle">Пауза БД (GC / Compaction)</text>
                <text class="node-sub" x="383" y="92" text-anchor="middle">1 зависший запрос в отчёте</text>
              </g>

              <g class="svg-node" data-node="fakeP99" tabindex="0">
                <rect x="548" y="48" width="204" height="60" rx="10" />
                <text class="node-label" x="650" y="74" text-anchor="middle">«Красивый» p99</text>
                <text class="node-sub" x="650" y="92" text-anchor="middle">занижен в 5–50 раз</text>
              </g>

              <g class="svg-node active" data-node="openGen" tabindex="0">
                <rect x="28" y="170" width="188" height="60" rx="10" />
                <text class="node-label" x="122" y="196" text-anchor="middle">Фиксированный темп</text>
                <text class="node-sub" x="122" y="214" text-anchor="middle">--rate / intended start time</text>
              </g>

              <g class="svg-node" data-node="queue" tabindex="0">
                <rect x="276" y="170" width="214" height="60" rx="10" />
                <text class="node-label" x="383" y="196" text-anchor="middle">Реальная очередь + 3× RAM</text>
                <text class="node-sub" x="383" y="214" text-anchor="middle">холодный диск + 2–4ч прогон</text>
              </g>

              <g class="svg-node" data-node="trueSla" tabindex="0">
                <rect x="548" y="170" width="204" height="60" rx="10" />
                <text class="node-label" x="650" y="196" text-anchor="middle">Честный SLA и $/1k TPS</text>
                <text class="node-sub" x="650" y="214" text-anchor="middle">HdrHistogram · p99 / p99.9</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="benchInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="five-rules-of-honest-test">Пять правил инженерного бенчмарка, которому можно верить</h2>
      <p>Чтобы не потратить полгода на переезд к базе, которая «летала» на тесте, но развалилась в бою, соблюдайте пять жёстких условий протокола:</p>
      <ol>
        <li><strong>Датасет минимум в 2–3× больше доступной RAM.</strong> Если сервер имеет 64 ГБ памяти, грузите 150–200 ГБ данных (или искусственно ограничивайте RAM через <code>cgroup</code>). Иначе вы меряете кэш ядра и сетевой стек, а не дисковый движок, B-Tree split или чтение SSTable.</li>
        <li><strong>Неравномерное распределение ключей (Zipfian вместо Uniform).</strong> В реальном трафике 80% обращений приходится на 5–20% горячих сущностей (популярные товары, активные пользователи). Равномерный <code>random()</code> убивает любой кэш и даёт ложное преимущество LSM, а слишком узкий hot-set скрывает деградацию диска. В YCSB используйте <code>zipfian</code> или воспроизводите сэмпл реальных запросов.</li>
        <li><strong>Длительность прогона — от 2 до 6 часов.</strong> За первые 10 минут RocksDB/Scylla ещё не запустили глубокий leveled compaction, PostgreSQL не дошёл до цикла чекпоинтов и агрессивного autovacuum, а облачный диск EBS/gp3 ещё не исчерпал burst-кредиты IOPS. Первые 15–30 минут всегда отбрасывают как прогрев (warmup).</li>
        <li><strong>Одинаковые гарантии сохранности (Durability) и отказов.</strong> Сравнивайте яблоки с яблоками: <code>synchronous_commit=on</code> против <code>writeConcern: majority</code> против <code>QUORUM</code>, одинаковый фактор репликации (RF=3) и сетевой RTT между зонами доступности. Проверьте один тест с выключением одной ноды (failover) прямо под нагрузкой.</li>
        <li><strong>Метрика победителя — не пиковый TPS, а «цена за 1 000 TPS при p99 &lt; SLA».</strong> База А держит 40k TPS на кластере за $6 000/мес при p99 = 12 мс ($150 за 1k TPS). База Б держит 25k TPS на сервере за $1 500/мес при p99 = 8 мс ($60 за 1k TPS). Для бизнеса база Б в 2.5 раза эффективнее, хотя на «максимальном графике» проиграла.</li>
      </ol>
    </section>

    <section class="lesson-section">
      <h2 id="co-simulator">Симулятор Coordinated Omission и честной цены TPS</h2>
      <p>Посмотрите на числах, как одна пауза базы (GC, compaction или checkpoint fsync) искажает отчёт закрытого бенчмарка по сравнению с реальностью, и как размер датасета относительно RAM меняет стоимость 1 000 TPS.</p>

      <div class="widget-card" id="benchSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор искажения p99 (Coordinated Omission) и $/1k TPS</div>
            <div class="widget-subtitle">Сравнение «отчётного» p99 закрытого теста с реальным хвостом открытой очереди</div>
          </div>
          <span class="badge badge-accent">Benchmark Truth Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="benchPresets">
            <button type="button" class="preset-btn active" data-preset="vendorTrick">Хитрый вендорский тест</button>
            <button type="button" class="preset-btn" data-preset="compactionStall">Пауза Compaction / GC 1.5 с</button>
            <button type="button" class="preset-btn" data-preset="coldDisk">Честный тест (3× RAM)</button>
            <button type="button" class="preset-btn" data-preset="heavyCluster">Дорогой кластер (низкий SLA)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Целевой поток нагрузки (RPS)</span>
                <span class="calc-field-val" id="benchRpsVal">4 000 RPS</span>
              </span>
              <input type="range" id="benchRpsInput" min="200" max="20000" step="200" value="4000" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Длительность фоновой паузы БД раз в минуту (мс)</span>
                <span class="calc-field-val" id="benchStallVal">800 мс</span>
              </span>
              <input type="range" id="benchStallInput" min="0" max="3000" step="50" value="800" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Размер датасета относительно RAM</span>
                <span class="calc-field-val" id="benchRamVal">0.4× RAM</span>
              </span>
              <input type="range" id="benchRamInput" min="2" max="50" step="2" value="4" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Бюджет кластера ($/мес)</span>
                <span class="calc-field-val" id="benchCostVal">$2 400/мес</span>
              </span>
              <input type="range" id="benchCostInput" min="200" max="12000" step="200" value="2400" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Отчёт закрытого теста (p99)</div>
              <div class="metric-value" id="benchFakeP99">7 мс</div>
              <div class="metric-hint" id="benchFakeHint">С Coordinated Omission</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Реальный p99 (Open-Loop)</div>
              <div class="metric-value" id="benchRealP99">420 мс</div>
              <div class="metric-hint" id="benchRealHint">Искажение в 60×!</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Цена ($ за 1k TPS)</div>
              <div class="metric-value" id="benchUnitCost">$600</div>
              <div class="metric-hint" id="benchUnitHint">В месяц на 1 000 RPS</div>
            </div>
          </div>

          <div class="bar-rows" id="benchBars"></div>
          <div class="calc-verdict" id="benchVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="benchmark-tools">Инструментарий: pgbench, sysbench, YCSB, ClickBench и replay трафика</h2>
      <p>Не пишите самодельный цикл на Python с <code>time.time()</code> — в нём почти гарантированно окажется Coordinated Omission и узкое место на стороне самого клиента. Переключайте вкладки, чтобы выбрать подходящий инструмент и флаги запуска.</p>

      <div class="widget-card" id="benchToolsTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Практический гид по инструментам бенчмаркинга БД</div>
            <div class="widget-subtitle">Как правильно запускать каждый инструмент и чего он не умеет</div>
          </div>
          <span class="badge badge-violet">4 инструмента</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="pgb">pgbench</button>
            <button type="button" class="tab-btn" data-tab="sysb">sysbench</button>
            <button type="button" class="tab-btn" data-tab="ycsb">YCSB / NoSQLBench</button>
            <button type="button" class="tab-btn" data-tab="cb">ClickBench &amp; Replay</button>
          </div>

          <div class="tab-panel active" data-panel="pgb">
            <p><strong>Для чего:</strong> встроенный бенчмарк PostgreSQL. Стандартный сценарий имитирует банковские переводы (TPC-B), но настоящая польза — в кастомных SQL-скриптах (<code>-f custom.sql</code>) под ваши таблицы.</p>
            <p><strong>Обязательные флаги:</strong> задавайте <code>--rate=3000</code> (открытая модель с пуассоновским темпом!) и <code>--latency-limit</code>, чтобы убрать Coordinated Omission; выставляйте масштаб <code>-s</code> так, чтобы база превысила RAM в 2–3 раза (<code>-s 1000</code> ≈ 15 ГБ).</p>
            <p><strong>Типовая ошибка:</strong> запускать <code>pgbench -c 64 -T 60</code> на том же сервере, где стоит Postgres — клиент отъедает CPU, а 60 секунд даже не доходят до первого чекпоинта.</p>
          </div>

          <div class="tab-panel" data-panel="sysb">
            <p><strong>Для чего:</strong> стандарт де-факто для сравнения MySQL и PostgreSQL (профили <code>oltp_read_write</code>, <code>oltp_point_select</code>, <code>oltp_update_index</code>).</p>
            <p><strong>Обязательные флаги:</strong> <code>--rate=N</code> для честной открытой модели, <code>--rand-type=zipfian</code> вместо дефолтного <code>special</code>/<code>uniform</code>, <code>--tables=16 --table-size=10000000</code> для выхода за пределы буферного пула, <code>--percentile=99</code> и <code>--report-interval=10</code> для наблюдения динамики деградации во времени.</p>
          </div>

          <div class="tab-panel" data-panel="ycsb">
            <p><strong>Для чего:</strong> кросс-базовый стандарт Yahoo (профили A: 50%R/50%W, B: 95%R/5%W, C: 100%R, F: Read-Modify-Write) для KV, Wide-Column и документных БД (ScyllaDB, Cassandra, MongoDB, DynamoDB, CockroachDB).</p>
            <p><strong>Обязательные флаги:</strong> используйте <code>-p hdrhistogram.percentiles=95,99,99.9</code> и задавайте целевой темп <code>-target N</code> (а для Scylla/Cassandra ещё лучше подходит <code>cassandra-stress</code> или <strong>NoSQLBench</strong> с нативной коррекцией Coordinated Omission).</p>
          </div>

          <div class="tab-panel" data-panel="cb">
            <p><strong>ClickBench (OLAP):</strong> 100 млн реальных событий веб-аналитики и 43 аналитических SQL-запроса. Сила ClickBench — воспроизводимость, разделение холодного (cold) и горячего (hot) прогона и открытая публикация стоимости облачного инстанса. Слабость — плоская таблица без многотабличных <code>JOIN</code> (для JOIN смотрите TPC-H / TPC-DS).</p>
            <p><strong>Traffic Replay (золотой стандарт):</strong> ни один синтетический тест не заменит запись 1 часа реальных SQL-запросов продакшена (например, через <code>pg_stat_statements</code>, <code>pgaudit</code> или прокси) и прогон их на копии боевой базы. Если решение стоит сотен тысяч долларов, делайте именно replay.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="audit-checklist">Чек-лист за 2 минуты: как разобрать чужой бенчмарк из блога</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Что ищем в методике</th>
              <th>Красный флаг (маркетинг)</th>
              <th>Зелёный флаг (инженерия)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Соотношение данных и RAM</strong></td>
              <td>20 ГБ база на сервере 128 ГБ RAM.</td>
              <td>База в 2–4× больше RAM, указан cache hit ratio.</td>
            </tr>
            <tr>
              <td><strong>Модель нагрузки</strong></td>
              <td>Closed-loop «выжали максимум потоков», только средний latency.</td>
              <td>Open-loop (<code>--rate</code>), HdrHistogram, p99 и p99.9.</td>
            </tr>
            <tr>
              <td><strong>Длительность</strong></td>
              <td>3–5 минут после пустой базы.</td>
              <td>2–6 часов с прогревом, захвачены compaction и checkpoints.</td>
            </tr>
            <tr>
              <td><strong>Сохранность (Durability)</strong></td>
              <td>У «победителя» выключен fsync или RF=1.</td>
              <td>Идентичный fsync, RF=3 и кросс-AZ репликация.</td>
            </tr>
            <tr>
              <td><strong>Воспроизводимость и цена</strong></td>
              <td>Скрыты конфиги конкурента и стоимость железа.</td>
              <td>Репозиторий со скриптами, конфиги обеих БД и $/1k TPS.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3>Пример команды честного open-loop прогона в pgbench</h3>
      <p>Обратите внимание на четыре критических параметра: отдельный хост генератора, фиксированный темп <code>--rate</code>, длительность 2 часа (<code>-T 7200</code>) и вывод прогресса каждые 10 секунд (<code>-P 10</code>), чтобы сразу поймать просадку на чекпоинте или autovacuum:</p>
      <pre><code># 1. Инициализация базы ~45 ГБ (для сервера с 16 ГБ RAM — почти 3x RAM)
pgbench -i -s 3000 --foreign-keys -h db-bench.internal -U bench appdb

# 2. Открытый прогон 2 часа на целевом темпе 3500 TPS с контролем SLA
pgbench -h db-bench.internal -U bench \
  -c 64 -j 8 -T 7200 -P 10 \
  --rate=3500 --latency-limit=50 \
  -f ./workloads/orders_zipfian.sql appdb</code></pre>
      <p>После прогона сравните число транзакций, превысивших <code>--latency-limit=50</code>, график задержек по 10-секундным окнам и системные метрики диска (<code>iostat -xz</code>, <code>pg_stat_bgwriter</code>). Если хвост держится ровно оба часа, можно честно считать бюджет в долларах на 1 000 TPS.</p>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев по бенчмаркингу БД</h2>
      <p>Проверьте, сможете ли вы поймать подтасовку в тесте вендора и спроектировать честный прогон.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: мини-спецификация честного теста</div>
        <p>Представьте, что вам нужно сравнить два кандидата под ваш текущий проект (например, PostgreSQL 17 vs MySQL 8.4 или ClickHouse vs StarRocks). Запишите в заметки 5 параметров будущего теста: (1) объём датасета относительно RAM; (2) распределение ключей и реальные запросы; (3) открытый темп <code>--rate</code> и целевой p99 SLA; (4) длительность прогона и какой фоновый процесс нужно успеть увидеть; (5) одинаковые настройки durability для обоих участников.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Gil Tene — «How NOT to Measure Latency» (Strange Loop / QCon)</strong> — классический доклад о Coordinated Omission, HdrHistogram и ошибках усреднения перцентилей.</li>
        <li><strong>Brian Cooper et al. — «Benchmarking Cloud Serving Systems with YCSB» (ACM SoCC 2010)</strong> — стандартные профили нагрузок (A–F) и Zipfian-распределения.</li>
        <li><strong>ClickBench — Methodology &amp; Reproducibility</strong> — пример открытого, воспроизводимого аналитического бенчмарка с холодным/горячим кэшем и ценой железа.</li>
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

    /* 1. Interactive Closed vs Open Loop Diagram */
    const benchNodes = {
      closedGen: {
        title: 'Closed-Loop генератор (без --rate)',
        badge: 'Coordinated Omission',
        desc: 'Каждый поток шлёт следующий запрос только после получения ответа на предыдущий. При любой паузе БД генератор синхронно «замирает» вместе с сервером и перестаёт посылать запросы.',
        leftLabel: 'Почему это вводит в заблуждение',
        leftVal: 'Вместо тысяч пострадавших запросов в гистограмму попадает лишь один медленный запрос на поток.',
        rightLabel: 'Где встречается',
        rightVal: 'Дефолтные pgbench, sysbench, redis-benchmark и самописные циклы for без таймера отправок.'
      },
      stall: {
        title: 'Фоновая пауза БД (GC / Compaction / Checkpoint)',
        badge: 'Причина хвоста p99',
        desc: 'Почти все реальные инциденты с latency вызваны не средней скоростью запроса, а периодическими паузами на 200–3000 мс: Stop-the-World GC в JVM, write stall при compaction в LSM, переполнение dirty pages на чекпоинте или краткая блокировка.',
        leftLabel: 'Как не пропустить паузу',
        leftVal: 'Прогон должен идти 2–6 часов, а метрики сниматься с шагом 1–10 секунд (time-series p99), а не одним средним числом за весь тест.',
        rightLabel: 'Почему 5 минут мало',
        rightVal: 'На пустой базе за 5 минут фоновые процессы ещё не вышли на стационарный режим.'
      },
      fakeP99: {
        title: 'Заниженный «рекламный» p99',
        badge: 'Искажение 5–50×',
        desc: 'Если за 60 секунд прошло 20 000 быстрых запросов по 4 мс и одна пауза на 1 500 мс затронула 8 потоков, эти 8 точек составляют всего 0.04% выборки — они даже не попадают в p99 и p99.9!',
        leftLabel: 'Второй грех статистики',
        leftVal: 'Усреднять p99 с нескольких клиентских машин («среднее от перцентилей») математически бессмысленно — нужно сливать сырые HdrHistogram.',
        rightLabel: 'Итог в продакшене',
        rightVal: 'В бою на том же RPS приходят реальные пользователи с открытой очередью, и сервис падает по таймаутам.'
      },
      openGen: {
        title: 'Open-Loop генератор (фиксированный темп)',
        badge: '--rate / intended start',
        desc: 'Запросы планируются по независимому расписанию (пуассоновский поток, например 4 000/сек). Задержка считается от запланированного момента отправки (intended start time), включая время ожидания в очереди.',
        leftLabel: 'Как включить',
        leftVal: 'pgbench --rate=N, sysbench --rate=N, YCSB -target N + HdrHistogram (corrected), NoSQLBench.',
        rightLabel: 'Обязательное условие',
        rightVal: 'Генератор нагрузки всегда запускают на отдельной машине с запасом CPU и сети, иначе измеряется сам клиент.'
      },
      queue: {
        title: 'Честный стенд: 3× RAM, Zipfian и 2–4 часа',
        badge: 'Реализм среды',
        desc: 'Рабочий набор превышает RAM, чтобы честно нагружать SSD и алгоритмы вытеснения буфера. Ключи распределены по Zipfian, включён реальный fsync и репликация между зонами.',
        leftLabel: 'Не забудьте про облако',
        leftVal: 'На AWS EBS gp3/gp2 сначала выжгите burst-кредиты или берите фиксированные provisioned IOPS, иначе первые 30 минут покажут завышенную скорость.',
        rightLabel: 'Тест на отказ',
        rightVal: 'Прибейте одну ноду или реплику в середине теста — это сразу покажет реальную цену failover.'
      },
      trueSla: {
        title: 'Честная метрика: $/1k TPS при p99 < SLA',
        badge: 'Инженерный итог',
        desc: 'Вместо абстрактного «кто выжал больше TPS до отказа» фиксируем бизнес-SLA (например, p99 < 25 мс и p99.9 < 80 мс) и измеряем максимальный устойчивый RPS на этой границе, деля стоимость кластера на тысячи TPS.',
        leftLabel: 'Что сравниваем',
        leftVal: 'Итог сразу переводится на язык бюджета и архитектуры для RFC.',
        rightLabel: 'Бонус честного теста',
        rightVal: 'Сразу видны лимиты масштабирования и точные параметры тюнинга для продакшена.'
      }
    };

    const inspectorEl = rootEl.querySelector('#benchInspector');
    const svgNodes = rootEl.querySelectorAll('#benchArchWidget .svg-node');

    function selectBenchNode(key) {
      const item = benchNodes[key] || benchNodes.openGen;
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
      node.addEventListener('click', () => selectBenchNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectBenchNode(node.dataset.node);
        }
      });
    });
    selectBenchNode('openGen');

    /* 2. Coordinated Omission & Benchmark Truth Simulator */
    const presets = {
      vendorTrick: { rps: 4000, stall: 800, ram: 4, cost: 2400 },
      compactionStall: { rps: 6000, stall: 1500, ram: 24, cost: 3200 },
      coldDisk: { rps: 3000, stall: 250, ram: 34, cost: 1800 },
      heavyCluster: { rps: 12000, stall: 150, ram: 30, cost: 9600 }
    };

    const rpsInput = rootEl.querySelector('#benchRpsInput');
    const stallInput = rootEl.querySelector('#benchStallInput');
    const ramInput = rootEl.querySelector('#benchRamInput');
    const costInput = rootEl.querySelector('#benchCostInput');

    const rpsVal = rootEl.querySelector('#benchRpsVal');
    const stallVal = rootEl.querySelector('#benchStallVal');
    const ramVal = rootEl.querySelector('#benchRamVal');
    const costVal = rootEl.querySelector('#benchCostVal');

    const fakeP99El = rootEl.querySelector('#benchFakeP99');
    const fakeHintEl = rootEl.querySelector('#benchFakeHint');
    const realP99El = rootEl.querySelector('#benchRealP99');
    const realHintEl = rootEl.querySelector('#benchRealHint');
    const unitCostEl = rootEl.querySelector('#benchUnitCost');
    const unitHintEl = rootEl.querySelector('#benchUnitHint');
    const barsEl = rootEl.querySelector('#benchBars');
    const verdictEl = rootEl.querySelector('#benchVerdict');
    const presetBtns = rootEl.querySelectorAll('#benchPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateBenchSim() {
      const rps = Number(rpsInput.value);
      const stallMs = Number(stallInput.value);
      const ramRatio = Number(ramInput.value) / 10; // 0.2 .. 5.0
      const costUsd = Number(costInput.value);

      rpsVal.textContent = `${rps.toLocaleString('ru-RU')} RPS`;
      stallVal.textContent = `${stallMs} мс`;
      ramVal.textContent = `${ramRatio.toFixed(1)}× RAM`;
      costVal.textContent = `$${costUsd.toLocaleString('ru-RU')}/мес`;

      // Base service p99 without stall depends on disk pressure (ramRatio)
      const baseP99 = ramRatio <= 1 ? 4 + Math.round(ramRatio * 4) : Math.round(8 + (ramRatio - 1) * 9);

      // In closed-loop (say 32 client threads) over 60s window:
      // total requests ~ rps * 60, stalled samples ~ 32 -> fraction 32 / (rps * 60) << 1% -> p99 barely moves!
      const closedStallShare = 32 / Math.max(100, rps * 60);
      const fakeP99 = closedStallShare >= 0.01 ? Math.round(baseP99 + stallMs * 0.45) : Math.round(baseP99 + Math.min(8, stallMs * 0.004));

      // In open-loop over 60,000 ms window:
      // During stallMs + drain time (~0.5*stallMs), every arriving request waits linearly from stallMs down to 0.
      // 1% of 60,000 ms = 600 ms.
      // If stallMs > 600 ms, at least 1% of ALL requests wait at least (stallMs - 600) ms (plus drain effect ~1.25x).
      let realP99 = baseP99;
      if (stallMs > 0) {
        const affectedWindowMs = stallMs * 1.35; // stall + queue drain
        if (affectedWindowMs > 600) {
          // Top 1% cutoff falls inside the queue waiting triangle
          realP99 = Math.round(baseP99 + stallMs * (1 - 600 / affectedWindowMs));
        } else {
          // Stall affects < 1% of 60s window, affects p99.9 strongly and p99 mildly
          realP99 = Math.round(baseP99 + (affectedWindowMs / 600) * Math.min(stallMs * 0.35, 120));
        }
      }

      const distortion = Math.max(1, realP99 / Math.max(1, fakeP99));
      const costPer1k = Math.round((costUsd / rps) * 1000);

      fakeP99El.textContent = `${fakeP99} мс`;
      fakeHintEl.textContent = ramRatio <= 1 ? 'Плюс весь датасет в RAM!' : 'Скрывает очередь при паузе';
      realP99El.textContent = `${realP99} мс`;
      realHintEl.textContent = distortion >= 2 ? `Искажение в ${distortion.toFixed(1)}×!` : 'Близко к отчёту теста';
      unitCostEl.textContent = `$${costPer1k.toLocaleString('ru-RU')}`;
      unitHintEl.textContent = 'За 1 000 RPS в месяц';

      const honestyScore = clamp(
        Math.round(
          95 -
            (ramRatio < 1.5 ? 38 : ramRatio < 2.2 ? 14 : 0) -
            (distortion >= 8 ? 42 : distortion >= 3 ? 25 : distortion >= 1.5 ? 10 : 0)
        ),
        10,
        96
      );
      const slaScore = clamp(Math.round(100 - Math.max(0, realP99 - 20) * 0.22), 10, 96);
      const econScore = clamp(Math.round(100 - Math.max(0, costPer1k - 200) * 0.06), 15, 96);

      const rows = [
        { name: 'Честность методики теста', score: honestyScore, label: ramRatio < 1.5 ? 'всё в RAM' : `${ramRatio.toFixed(1)}× RAM` },
        { name: 'Реальное соблюдение p99 SLA', score: slaScore, label: `${realP99} мс (Open-Loop)` },
        { name: 'Экономика ($/1k TPS)', score: econScore, label: `$${costPer1k}/1k TPS` }
      ];

      barsEl.innerHTML = rows
        .map((r) => {
          const fillClass = r.score >= 70 ? 'bar-fill-ok' : r.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${r.name}</strong>
              <div class="bar-track"><div class="bar-fill ${fillClass}" style="width: ${r.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${r.score}/100 · ${r.label}</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (ramRatio < 1.2 && distortion >= 3) {
        verdict = `<strong>Классический маркетинговый бенчмарк:</strong> датасет (${ramRatio.toFixed(1)}× RAM) целиком сидит в кэше, а закрытый генератор скрыл паузу в ${stallMs} мс, занизив p99 в <strong>${distortion.toFixed(1)}×</strong> (${fakeP99} мс вместо реальных ${realP99} мс). Таким цифрам доверять нельзя.`;
      } else if (distortion >= 3) {
        verdict = `<strong>Ловушка Coordinated Omission:</strong> пауза в ${stallMs} мс раз в минуту даёт очередь в ~${Math.round((rps * stallMs) / 1000).toLocaleString('ru-RU')} запросов и реальный p99 = <strong>${realP99} мс</strong>, хотя закрытый тест рапортует ${fakeP99} мс. Перезапустите тест с <code>--rate=${rps}</code> и HdrHistogram.`;
      } else if (ramRatio < 1.5) {
        verdict = `Пауз почти нет, но датасет (<strong>${ramRatio.toFixed(1)}× RAM</strong>) слишком мал для проверки дискового движка. Увеличьте базу минимум до 2.5–3× RAM, чтобы проверить реальный random IOPS и работу кэша страниц.`;
      } else {
        verdict = `<strong>Добротный инженерный прогон:</strong> датасет превышает RAM (${ramRatio.toFixed(1)}×), искажение минимально, реальный p99 ≈ <strong>${realP99} мс</strong>, а удельная стоимость составляет <strong>$${costPer1k} в месяц за 1 000 RPS</strong>. Осталось подтвердить стабильность на прогоне 2–4 часа.`;
      }

      verdictEl.innerHTML = verdict;
    }

    [rpsInput, stallInput, ramInput, costInput].forEach((inp) => {
      inp.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateBenchSim();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        rpsInput.value = p.rps;
        stallInput.value = p.stall;
        ramInput.value = p.ram;
        costInput.value = p.cost;
        updateBenchSim();
      });
    });
    updateBenchSim();

    /* 3. Tooling Tabs */
    const tabBtns = rootEl.querySelectorAll('#benchToolsTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#benchToolsTabs .tab-panel');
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
        q: '1. Что именно искажает Coordinated Omission при нагрузочном тестировании БД?',
        options: [
          'Закрытый генератор ждёт ответа на зависший запрос и перестаёт слать новые во время паузы БД, из-за чего в гистограмме пропадает очередь ожидания и p99/p99.9 занижаются в разы.',
          'Операционная система случайно сжимает сетевые пакеты TCP.',
          'База данных отключает все индексы после первых 60 секунд.',
          'Диск NVMe начинает отдавать старые кэшированные значения.'
        ],
        answer: 0,
        explanation: 'При паузе БД в закрытой модели генератор синхронно тормозит сам себя. Открытая модель (--rate / intended start time) честно фиксирует рост очереди.'
      },
      {
        q: '2. Инженер сравнивает PostgreSQL и ScyllaDB с помощью 10-минутного теста на 15 ГБ данных (сервер имеет 64 ГБ RAM). Какой главный изъян делает этот тест бесполезным для прогноза продакшена на 2 ТБ?',
        options: [
          'ScyllaDB не запускается на серверах с 64 ГБ RAM.',
          'Датасет полностью поместился в RAM (диск не проверяется), а за 10 минут не успели проявиться тяжёлый compaction в LSM и циклы autovacuum/checkpoint в Postgres.',
          '15 ГБ слишком много для 10-минутного теста.',
          'В обоих движках за 10 минут не успевает включиться парсер запросов.'
        ],
        answer: 1,
        explanation: 'Честный тест движка хранения требует датасета в 2–3× больше RAM и длительности 2–6 часов, чтобы фон (compaction, vacuum, checkpoints) вышел в установившийся режим.'
      },
      {
        q: '3. База А показала максимум 50 000 TPS на кластере за $10 000/мес при p99 = 85 мс. База Б держит 20 000 TPS на кластере за $2 000/мес при p99 = 11 мс. Требование бизнеса: p99 < 25 мс. Какой вывод верен?',
        options: [
          'База А однозначно лучше, потому что 50 000 больше 20 000.',
          'Нужно усреднить их TPS и выбрать базу с более новым логотипом.',
          'База Б выигрывает и по соблюдению SLA (11 мс против 85 мс), и по экономике ($100 против $200 за 1k TPS; чтобы получить 50k TPS, горизонтальная или вертикальная стоимость Б ниже).',
          'Обе базы нельзя сравнивать, пока не отключить fsync.'
        ],
        answer: 2,
        explanation: 'Пиковый TPS за пределами SLA бесполезен. Главная метрика сравнения — стоимость 1 000 TPS при строгом соблюдении p99/p99.9 SLA.'
      },
      {
        q: '4. Почему нельзя взять p99, посчитанный на каждом из 10 клиентских генераторов нагрузки, и просто вычислить среднее арифметическое этих десяти чисел?',
        options: [
          'Потому что p99 всегда выражается в целых секундах.',
          'Потому что среднее от перцентилей математически неверно: если на одном узле из-за перекоса шарда p99 = 400 мс, а на девяти — 5 мс, среднее скроет проблему. Нужно объединять сырые гистограммы (HdrHistogram).',
          'Потому что генераторы нагрузки используют разные часовые пояса.',
          'Потому что среднее всегда оказывается выше максимума.'
        ],
        answer: 1,
        explanation: 'Перцентили не аддитивны. Для сводной картины по нескольким клиентам или интервалам сливают бины HdrHistogram.'
      },
      {
        q: '5. Вы тестируете OLAP-движки для витрин со сложными звёздными схемами и 5-табличными JOIN, но опираетесь только на публичную таблицу ClickBench. В чём риск такого решения?',
        options: [
          'ClickBench запускается только на ARM-процессорах.',
          'В ClickBench все запросы выполняются на 10 строках.',
          'ClickBench не измеряет время выполнения запросов.',
          'ClickBench тестирует одну плоскую денормализованную таблицу без JOIN — он отлично показывает скорость сканирования колонок, но не проверяет оптимизатор JOIN (для этого нужны TPC-H/TPC-DS или свои запросы).'
        ],
        answer: 3,
        explanation: 'Любой бенчмарк проверяет только свою модель данных. Для плоских логов ClickBench идеален; для многотабличных JOIN его нужно дополнять TPC-H или replay реальных запросов.'
      },
      {
        q: '6. Какой флаг нужно обязательно добавить к pgbench или sysbench, чтобы перейти от закрытой модели к открытой и честно измерить хвосты задержек под целевым RPS?',
        options: [
          '--no-vacuum',
          '--single-transaction',
          '--rate=N (целевой поток транзакций в секунду)',
          '--unlogged-tables'
        ],
        answer: 2,
        explanation: 'Флаг --rate=N задаёт независимое расписание отправки транзакций (open-loop) и учитывает время ожидания в очереди, устраняя Coordinated Omission.'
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
