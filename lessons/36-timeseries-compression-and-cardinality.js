window.DB_LESSONS['36-timeseries-compression-and-cardinality'] = {
  lead: 'Одна пара чисел (64-битный timestamp и 64-битный float) занимает в памяти 16 байт, но в специализированной TSDB сжимается до 1.37 байта. При этом одна неосторожная метка user_id в Prometheus способна уронить мониторинг по OOM за десять минут. Разбираем алгоритм Gorilla, инвертированный индекс серий, retention за O(1) и физическую разницу между метриками, логами и трейсами.',
  html: `
    <section class="lesson-section">
      <h2 id="tsdb-physics">Почему временные ряды ломают обычные B-Tree таблицы</h2>
      <p>Временной ряд (time series) — это непрерывный поток точек вида <code>(metric_name, {labels}, timestamp, float64_value)</code>. Профиль нагрузки здесь радикально отличается от обычного OLTP: система принимает сотни тысяч или миллионы новых точек в секунду (почти чистый append-only), почти никогда не обновляет прошлое, читает длинные временные окна по набору тегов и регулярно удаляет старые данные старше 30–90 дней.</p>
      <p>Попытка сложить этот поток в обычную таблицу PostgreSQL с составным B-Tree индексом быстро натыкается на три физические стены:</p>
      <ul>
        <li><strong>Цена индекса и метаданных строки:</strong> заголовок кортежа (HeapTupleHeader) в PostgreSQL занимает 24 байта, плюс 16 байт на <code>(timestamp, value)</code>, плюс повторяющиеся строковые теги и записи в B-Tree. Итого одна точка весит 80–150 байт — в 60–100 раз больше, чем в TSDB.</li>
        <li><strong>Случайная запись в индекс по метрикам:</strong> хотя время растёт монотонно, точки от 50 000 разных серий (<code>series_id</code>) приходят вперемешку. Индекс <code>(series_id, timestamp)</code> получает случайные вставки в 50 000 разных листовых страниц B-Tree одновременно.</li>
        <li><strong>Катастрофа на удалении (Retention):</strong> ежедневная команда <code>DELETE FROM metrics WHERE ts &lt; now() - interval '30 days'</code> переписывает миллионы страниц, превращает половину таблицы в dead tuples и вешает Autovacuum на часы. В TSDB данные заранее режутся на временные блоки/чанки (например, по 2 часа или 1 дню), поэтому очистка старых данных — это мгновенное удаление директории с диска (<code>DROP partition / rm -rf block</code>) за O(1).</li>
      </ul>
    </section>

    <section class="lesson-section">
      <h2 id="gorilla-compression">Алгоритм Facebook Gorilla: как 16 байт сжимаются в 1.37 байта</h2>
      <p>В 2015 году инженеры Facebook опубликовали статью о системе мониторинга <strong>Gorilla</strong> (VLDB 2015), чьи идеи легли в основу форматов хранения Prometheus TSDB, VictoriaMetrics, M3DB и TimescaleDB. Вместо универсального сжатия вроде Gzip поверх сырых строк Gorilla использует два предельно дешёвых битовых кодирования отдельно для меток времени и значений.</p>

      <h3>1. Delta-of-Delta для меток времени (timestamps)</h3>
      <p>Мониторинг собирает метрики с почти постоянным шагом, например каждые 15 секунд: <code>1000, 1015, 1030, 1045, 1061</code>. Вместо хранения 64-битных чисел записывается вторая разность: <code>D = (t_n − t_{n-1}) − (t_{n-1} − t_{n-2})</code>.</p>
      <pre><code>Шаги:  t0=1000, t1=1015 (Δ=15), t2=1030 (Δ=15 → D=0), t3=1045 (Δ=15 → D=0), t4=1061 (Δ=16 → D=+1)

Битовая таблица Gorilla для D:
  D == 0            → пишем ровно 1 бит: '0'                  (более 96% всех меток времени!)
  D в [-63, 64]     → префикс '10'   + 7 бит значения         (9 бит)
  D в [-255, 256]   → префикс '110'  + 9 бит значения         (12 бит)
  D в [-2047, 2048] → префикс '1110' + 12 бит значения        (16 бит)
  иначе             → префикс '1111' + 32 бита                (36 бит)</code></pre>
      <p>В продакшене более 96% меток времени приходят точно по расписанию (<code>D = 0</code>), сжимая 64-битный timestamp до <strong>одного бита</strong> (коэффициент сжатия 64×).</p>

      <h3>2. Побитовый XOR для чисел с плавающей точкой (float64)</h3>
      <p>Значения метрик (загрузка CPU, температура, объём памяти, счётчики запросов) меняются плавно, поэтому соседние 64-битные IEEE-754 float имеют одинаковые старшие биты (знак и экспонента) и много нулей в хвосте. Gorilla вычисляет <code>v_n XOR v_{n-1}</code>:</p>
      <ul>
        <li>Если значение не изменилось (<code>XOR == 0</code>) — записывается ровно <strong>1 бит</strong> <code>0</code> (в реальных метриках это ~50–60% точек).</li>
        <li>Если значение изменилось, а значимые ненулевые биты XOR укладываются в то же окно ведущих и хвостовых нулей, что и у предыдущей точки — пишется префикс <code>10</code> и только сами значимые биты без заголовка.</li>
        <li>Если окно изменилось — пишется префикс <code>11</code>, 5 бит под длину ведущих нулей, 6 бит под длину значимого блока и сами значимые биты.</li>
      </ul>
      <p>Суммарно в статье Gorilla на продакшен-метриках Facebook пара <code>(timestamp, float64)</code> сжалась с 16 байт до <strong>1.37 байта</strong> (свыше 11×). В современных движках вроде VictoriaMetrics поверх аналогичных битовых потоков дополнительно применяют zstd-блоки и масштабирование десятичных чисел, опуская размер до <strong>0.4–0.9 байта на точку</strong>.</p>
    </section>

    <section class="lesson-section">
      <h2 id="tsdb-storage-svg">Внутреннее устройство TSDB: Head Block, чанки и инвертированный индекс серий</h2>
      <p>Откуда же берутся проблемы с памятью, если сами точки весят около одного байта? Главный потребитель RAM в TSDB — не числовые точки, а <strong>инвертированный индекс активных временных серий</strong>. Кликните по каждому блоку схемы (на примере архитектуры Prometheus TSDB), чтобы увидеть, где расходуется память и как рождаются блоки на диске.</p>

      <div class="widget-card" id="tsdbArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Анатомия TSDB (Prometheus / VictoriaMetrics): от приёма до удаления блока</div>
            <div class="widget-subtitle">Кликните по любому узлу, чтобы разобрать Head Block, индекс серий, компакцию и ретеншн</div>
          </div>
          <span class="badge badge-cobalt">TSDB Storage Engine</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Архитектура TSDB: приём метрик, Head Block в памяти, инвертированный индекс серий, дисковые блоки Gorilla, downsampling и удаление по retention">
              <defs>
                <marker id="tsdbArrow36" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="234" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ОПЕРАТИВНАЯ ПАМЯТЬ (HEAD)</text>

              <rect x="264" y="14" width="248" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="278" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ДИСКОВЫЕ БЛОКИ (IMMUTABLE)</text>

              <rect x="528" y="14" width="238" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="542" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ЖИЗНЕННЫЙ ЦИКЛ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="131" y1="118" x2="131" y2="148" marker-end="url(#tsdbArrow36)" />
                <line class="svg-arrow" x1="234" y1="86" x2="278" y2="86" marker-end="url(#tsdbArrow36)" />
                <line class="svg-arrow" x1="388" y1="118" x2="388" y2="148" marker-end="url(#tsdbArrow36)" />
                <line class="svg-arrow" x1="496" y1="86" x2="542" y2="86" marker-end="url(#tsdbArrow36)" />
                <line class="svg-arrow" x1="496" y1="184" x2="542" y2="184" marker-end="url(#tsdbArrow36)" />
              </g>

              <g class="svg-node active" data-node="head" tabindex="0">
                <rect x="28" y="52" width="206" height="64" rx="10" />
                <text class="node-label" x="131" y="79" text-anchor="middle">Head Block (2h в RAM)</text>
                <text class="node-sub" x="131" y="99" text-anchor="middle">открытые XOR-чанки + WAL</text>
              </g>

              <g class="svg-node" data-node="seriesidx" tabindex="0">
                <rect x="28" y="150" width="206" height="68" rx="10" />
                <text class="node-label" x="131" y="179" text-anchor="middle">Inverted Series Index</text>
                <text class="node-sub" x="131" y="199" text-anchor="middle">label=val → [SeriesID]</text>
              </g>

              <g class="svg-node" data-node="blocks" tabindex="0">
                <rect x="280" y="52" width="216" height="64" rx="10" />
                <text class="node-label" x="388" y="79" text-anchor="middle">2h Blocks (mmap на SSD)</text>
                <text class="node-sub" x="388" y="99" text-anchor="middle">120 точек/чанк · ~1.3 Б/точка</text>
              </g>

              <g class="svg-node" data-node="compaction" tabindex="0">
                <rect x="280" y="150" width="216" height="68" rx="10" />
                <text class="node-label" x="388" y="179" text-anchor="middle">Vertical / Time Compaction</text>
                <text class="node-sub" x="388" y="199" text-anchor="middle">слияние 2h → 6h → 18h → дни</text>
              </g>

              <g class="svg-node" data-node="rollup" tabindex="0">
                <rect x="544" y="52" width="206" height="64" rx="10" />
                <text class="node-label" x="647" y="79" text-anchor="middle">Downsampling / Rollups</text>
                <text class="node-sub" x="647" y="99" text-anchor="middle">15с → 5м → 1ч (min/max/avg)</text>
              </g>

              <g class="svg-node" data-node="retention" tabindex="0">
                <rect x="544" y="150" width="206" height="68" rx="10" />
                <text class="node-label" x="647" y="179" text-anchor="middle">Retention Drop за O(1)</text>
                <text class="node-sub" x="647" y="199" text-anchor="middle">удаление каталога без VACUUM</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="tsdbArchInspector"></div>
        </div>
      </div>

      <p>Каждая уникальная комбинация имени метрики и всех её тегов образует отдельную <strong>временную серию</strong> (<code>SeriesID</code>). Например, <code>http_requests_total{service="checkout", status="200", pod="checkout-7f9b"}</code> — это одна серия. Если добавить к ней тег <code>user_id</code> с 500 000 уникальных пользователей, число серий умножается на 500 000: каждая серия занимает в Head Block Prometheus примерно <strong>3–8 КБ RAM</strong> (буфер открытого чанка + записи в таблице символов и инвертированном индексе), и мониторинг мгновенно сжигает десятки гигабайт памяти.</p>
    </section>

    <section class="lesson-section">
      <h2 id="cardinality-and-compression-lab">Калькулятор взрыва кардинальности и Gorilla-сжатия</h2>
      <p>Проверьте, как один неосторожный тег превращает скромный мониторинг на 2 ГБ RAM в OOM-краш на сотни гигабайт, и сравните объём сырых точек с Gorilla-сжатием на диске.</p>

      <div class="widget-card" id="tsdbLabWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор кардинальности серий и сжатия Gorilla</div>
            <div class="widget-subtitle">Оценка активных серий, потребления RAM в Head Block и экономии диска</div>
          </div>
          <span class="badge badge-accent">Cardinality &amp; Compression Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="tsdbPresets">
            <button type="button" class="preset-btn active" data-preset="healthy">Здоровый кластер (200 подов)</button>
            <button type="button" class="preset-btn" data-preset="url-bug">Утечка URL с ID в тег path</button>
            <button type="button" class="preset-btn" data-preset="userid">Тег user_id попал в метрику</button>
            <button type="button" class="preset-btn" data-preset="iot">IoT-парк (2 000 датчиков, 5с)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Количество подов / инстансов / датчиков</span>
                <span class="calc-field-val" id="tsInstVal">200</span>
              </span>
              <input type="range" id="tsInstInput" min="10" max="2000" step="10" value="200" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Уникальных значений динамического тега (route / user_id)</span>
                <span class="calc-field-val" id="tsTagVal">15</span>
              </span>
              <input type="range" id="tsTagInput" min="1" max="100" step="1" value="15" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Число метрик (с учётом бакетов гистограмм) на инстанс</span>
                <span class="calc-field-val" id="tsMetVal">25</span>
              </span>
              <input type="range" id="tsMetInput" min="5" max="150" step="5" value="25" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Период сбора (scrape interval) / Ретеншн 30 дней</span>
                <span class="calc-field-val" id="tsScrapeVal">15 сек</span>
              </span>
              <input type="range" id="tsScrapeInput" min="5" max="60" step="5" value="15" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Активных временных серий</div>
              <div class="metric-value" id="tsSeriesOut">75 000</div>
              <div class="metric-hint" id="tsSeriesHint">inst × tag_values × metrics</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Оценка RAM (Prometheus Head)</div>
              <div class="metric-value" id="tsRamOut">0.4 ГБ</div>
              <div class="metric-hint" id="tsRamHint">~5 КБ RAM на активную серию</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Диск за 30 дней (Gorilla vs Raw)</div>
              <div class="metric-value" id="tsDiskOut">17.8 ГБ</div>
              <div class="metric-hint" id="tsDiskHint">Против 207 ГБ без сжатия (11.6×)</div>
            </div>
          </div>

          <div class="bar-rows" id="tsdbBars"></div>
          <div class="calc-verdict" id="tsdbVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="metrics-logs-traces">Метрики, логи и трейсы: почему их нельзя складывать в один индекс</h2>
      <p>Наблюдаемость (observability) опирается на три разных сигнала, и у каждого — своя физика кардинальности и сжатия. Попытка хранить высококардинальные события в TSDB для метрик ведёт к OOM, а попытка индексировать каждое поле каждого JSON-лога инвертированным индексом Lucene — к разорению на дисках и RAM.</p>

      <div class="widget-card" id="obsSignalsTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Три сигнала observability: структура хранения и допустимая кардинальность</div>
            <div class="widget-subtitle">Как распределить данные между TSDB, лог-хранилищем и колоночным OLAP</div>
          </div>
          <span class="badge badge-violet">Signals Physics</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="metrics">Числовые метрики (TSDB)</button>
            <button type="button" class="tab-btn" data-tab="logs">Структурированные логи</button>
            <button type="button" class="tab-btn" data-tab="traces">Трейсы и Wide Events</button>
          </div>

          <div class="tab-panel active" data-panel="metrics">
            <p><strong>Что это:</strong> агрегированные числовые показатели (RPS, ошибки, гистограммы p99, CPU, память) с <strong>жёстко ограниченным набором тегов</strong> (сервис, окружение, код ответа, шаблон маршрута <code>/orders/:id</code>).</p>
            <p><strong>Физика:</strong> максимальное сжатие Gorilla/Zstd (~1 байт/точка), быстрые агрегации и алерты на окнах от минут до года. При хранении дольше 14–30 дней применяют <strong>Downsampling (Rollups)</strong> — сворачивают 15-секундные точки в 5-минутные и часовые агрегаты (<code>min, max, sum, count</code>), сокращая диск ещё в 20–50 раз.</p>
          </div>

          <div class="tab-panel" data-panel="logs">
            <p><strong>Что это:</strong> текстовые и JSON-записи конкретных событий, где <em>обязательно</em> есть поля с бесконечной кардинальностью: <code>request_id</code>, <code>user_id</code>, <code>order_id</code>, стектрейс ошибки.</p>
            <p><strong>Почему классический Elastic разоряет на логах:</strong> Elasticsearch по умолчанию строит полноценный инвертированный индекс + Doc Values + <code>_source</code> на каждое поле JSON, из-за чего индекс весит <strong>1.5–2× от сырых логов</strong> и требует гигантскую JVM-кучу. Современный подход (VictoriaLogs, ClickHouse, Grafana Loki) либо вообще не индексирует произвольные поля (Loki индексирует только stream labels и сканирует сжатые чанки), либо использует легковесные bloom-фильтры и колоночное сжатие Zstd, сжимая логи в <strong>5–15 раз меньше сырого JSON</strong>.</p>
          </div>

          <div class="tab-panel" data-panel="traces">
            <p><strong>Что это:</strong> дерево спанов одного распределённого запроса через 15 микросервисов с произвольными тегами (<code>customer_tier</code>, <code>cart_value</code>, <code>feature_flag</code>) — так называемые <em>high-cardinality wide events</em>.</p>
            <p><strong>Физика:</strong> их хранят в колоночных движках (ClickHouse, Tempo поверх S3 Parquet) с сортировкой по <code>(service, timestamp, trace_id)</code> и Bloom-фильтром на <code>trace_id</code>. Это позволяет одновременно быстро искать конкретный трейс за миллисекунды и строить аналитические срезы по любому высококардинальному полю без взрыва серий.</p>
          </div>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Сигнал</th>
              <th>Типовые поля</th>
              <th>Кардинальность</th>
              <th>Сжатие к сырому</th>
              <th>Оптимальный движок</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Метрики</strong></td>
              <td><code>service, status, route</code> + float64</td>
              <td>Низкая (до млн серий)</td>
              <td class="mono">10–25× (Gorilla / Zstd)</td>
              <td>VictoriaMetrics, Prometheus/Mimir, TimescaleDB</td>
            </tr>
            <tr>
              <td><strong>Логи</strong></td>
              <td><code>ts, level, msg, trace_id, user_id</code></td>
              <td>Бесконечная</td>
              <td class="mono">5–15× (колонки + Zstd)</td>
              <td>VictoriaLogs, ClickHouse, Grafana Loki</td>
            </tr>
            <tr>
              <td><strong>Трейсы</strong></td>
              <td><code>trace_id, span_id, duration, attrs</code></td>
              <td>Бесконечная</td>
              <td class="mono">6–12× (Parquet / MergeTree)</td>
              <td>ClickHouse (OTel), Grafana Tempo (S3)</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="tsdb-traps">Четыре классические аварии TSDB и логов</h2>
      <p>Почти все падения мониторинга в продакшене происходят по одному из этих четырёх сценариев. Зафиксируйте их в чек-листе ревью метрик.</p>

      <div class="accordion-list" id="tsdbTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Сырой URL в теге path (вместо шаблона маршрута)</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Разработчик пишет middleware для Prometheus и кладёт в тег <code>path</code> значение <code>req.URL.Path</code>. Вместо <code>/api/users/:id</code> в TSDB летят миллионы уникальных путей <code>/api/users/849201</code>, плюс сканеры ботов шлют тысячи случайных 404-URL. Вдобавок на гистограмме задержек (12 бакетов <code>le</code>) каждый уникальный URL рождает сразу 14 серий! За 15 минут Head Block вырастает на десятки гигабайт и уходит в OOM-цикл. Всегда используйте нормализованный шаблон роутера и группируйте все 404 под один тег <code>path="unmatched"</code>.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Текучесть серий (High Churn Rate) при частых деплоях и CronJob</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Даже если в каждый момент времени активно всего 100 000 серий, но в Kubernetes каждые 2 минуты запускаются и умирают короткоживущие CronJob-поды со своим уникальным <code>pod_name</code>, за сутки через инвертированный индекс проходят миллионы мёртвых серий. Запросы за 7–30 дней начинают сканировать гигантские posting lists старых серий и падают по таймауту. Для короткоживущих задач удаляйте метку <code>pod</code> через <code>metric_relabel_configs</code>.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Попытка хранить и чистить телеметрию через DELETE в обычном Postgres</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Команда пишет IoT-телеметрию в одну большую таблицу PostgreSQL и запускает ночной скрипт <code>DELETE WHERE created_at &lt; now() - '30 days'</code>. Через пару месяцев таблица раздувается вдвое из-за bloat, WAL-архивы забивают диск, а удаление 50 миллионов строк блокирует репликацию. В PostgreSQL временные ряды всегда нужно резать на декларативные партиции по дням/неделям (или использовать TimescaleDB Hypertables), чтобы чистить старые данные через мгновенный <code>DROP TABLE partition_old</code>.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Dynamic Mapping в Elasticsearch на неструктурированных JSON-логах</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Микросервис залогировал словарь, где ключами JSON стали ID пользователей или произвольные HTTP-заголовки. Elasticsearch с включённым dynamic mapping создал по новому полю в схеме индекса на каждый ключ, пробил лимит <code>index.mapping.total_fields.limit</code> (1000 полей), раздул Cluster State на десятки мегабайт и остановил индексацию логов всего кластера (Mapping Explosion). Лечение: строгая схема, тип <code>flattened</code> или переход на VictoriaLogs / ClickHouse.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-36">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте, как вы применяете физику Gorilla, расчёт кардинальности и выбор между сигналами наблюдаемости.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-36">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит кардинальности ваших метрик</div>
        <p>Откройте метрики вашего основного сервиса (или Prometheus TSDB Status) и выпишите в заметки три пункта: (1) какая одна метрика (чаще всего HTTP- или gRPC-гистограмма) порождает больше всего временных серий (<code>topk(10, count by (__name__)({__name__=~".+"}))</code>); (2) есть ли среди её лейблов поля с потенциально неограниченным ростом (URL, ID клиента, имя хоста внешнего API, текст ошибки); (3) сколько места занимают ваши логи и индексируете ли вы в них лишние поля, по которым никто никогда не ищет.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Tuomas Pelkonen et al. — «Gorilla: A Fast, Scalable, In-Memory Time Series Database» (VLDB 2015)</strong> — оригинальная статья Facebook с полным битовым описанием Delta-of-Delta и XOR-сжатия.</li>
        <li><strong>Prometheus TSDB Format &amp; Compaction Specification (Fabian Reinartz — «Writing a Time Series Database from Scratch»)</strong> — классический разбор Head Block, чанков, инвертированного индекса серий и удаления блоков за O(1).</li>
        <li><strong>Aliaksandr Valialkin (VictoriaMetrics) — «How VictoriaMetrics Makes Instant Snapshots and Compresses Time Series»</strong> — практический разбор кардинальности, high churn и сжатия логов без mapping explosion.</li>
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

    /* 1. Interactive TSDB Storage SVG */
    const tsdbNodes = {
      head: {
        title: 'Head Block (активные чанки в RAM + WAL)',
        badge: 'Окно 2 часа',
        desc: 'Все свежие точки дописываются сначала в последовательный Write-Ahead Log (для восстановления после рестарта) и в открытые сжатые XOR-чанки в памяти по каждой активной серии.',
        leftLabel: 'Расход памяти',
        leftVal: 'Каждая активная серия держит буфер чанка и метаданные (~3–8 КБ в Prometheus). Миллион активных серий требует 5–8 ГБ RAM только под Head.',
        rightLabel: 'Сброс на диск',
        rightVal: 'Когда чанк заполняется (обычно 120 точек) или проходит 2 часа, данные сбрасываются в неизменяемый дисковый блок.'
      },
      seriesidx: {
        title: 'Inverted Series Index (label=value → SeriesID)',
        badge: 'Главный риск OOM',
        desc: 'Чтобы быстро выполнить PromQL-запрос {service="api", status="500"}, TSDB держит инвертированный индекс, отображающий каждую пару тег=значение на отсортированный список SeriesID.',
        leftLabel: 'Взрыв кардинальности',
        leftVal: 'Уникальный тег вроде user_id или request_id создаёт миллионы новых пар в таблице символов и убивает память раньше, чем заполнится диск.',
        rightLabel: 'Цена Churn',
        rightVal: 'Частое пересоздание подов со случайными именами раздувает posting lists мёртвых серий и замедляет запросы за неделю/месяц.'
      },
      blocks: {
        title: 'Immutable 2h Blocks (mmap на SSD)',
        badge: '~1.3 байта / точка',
        desc: 'Неизменяемая директория на диске со своим мини-индексом серий и сжатыми чанками Delta-of-Delta + XOR. Читается через mmap (OS Page Cache) без блокировок записи.',
        leftLabel: 'Почему это так компактно',
        leftVal: 'Вместо 16 байт на пару (ts, float) + 100 байт заголовков SQL-строки каждая точка весит ~1.3 байта (а с Zstd — меньше 1 байта).',
        rightLabel: 'Ограничение',
        rightVal: 'Данные внутри блока иммутабельны: вставка точек далеко в прошлое (out-of-order) требует отдельных буферов и усложняет компакцию.'
      },
      compaction: {
        title: 'Фоновая компакция блоков (2h → 6h → 18h → дни)',
        badge: 'LSM по времени',
        desc: 'Фоновый процесс объединяет мелкие 2-часовые блоки в более крупные (до 10% от окна ретеншна), перестраивая их инвертированные индексы и удаляя перекрытия.',
        leftLabel: 'Польза для чтений',
        leftVal: 'Запрос за 30 дней открывает 10 крупных блоков вместо 360 мелких, экономя файловые дескрипторы и время слияния индексов.',
        rightLabel: 'Нагрузка на I/O',
        rightVal: 'При огромном числе серий пик компакции требует запас по RAM и дисковой пропускной способности.'
      },
      rollup: {
        title: 'Downsampling / Rollups (агрегация истории)',
        badge: 'Экономия 20–50×',
        desc: 'Для графиков за квартал или год 15-секундное разрешение избыточно (на экране всего 1000 пикселей). Фоновые правила сворачивают ряды в 5-минутные и 1-часовые бакеты (min, max, sum, count).',
        leftLabel: 'Важная оговорка',
        leftVal: 'Среднее от средних считать неверно — сохраняйте sum и count отдельно. Квантили p99 после агрегации по сырым числам теряются, если не хранить гистограммы.',
        rightLabel: 'Где встроено',
        rightVal: 'Встроено в Thanos, VictoriaMetrics Enterprise, TimescaleDB Continuous Aggregates и Materialized Views в ClickHouse.'
      },
      retention: {
        title: 'Retention Drop за O(1)',
        badge: '0 bloat · 0 VACUUM',
        desc: 'Поскольку блоки строго разделены по временным границам, удаление данных старше 30 дней сводится к удалению устаревшей папки блока целиком — без перезаписи страниц и без мусора.',
        leftLabel: 'Контраст с OLTP',
        leftVal: 'В обычной B-Tree таблице удаление 100 млн старых строк генерирует десятки гигабайт WAL и роняет базу на autovacuum.',
        rightLabel: 'Нюанс блока',
        rightVal: 'Блок удаляется целиком только тогда, когда максимальная метка времени в нём становится старше порога retention.'
      }
    };

    const inspector = rootEl.querySelector('#tsdbArchInspector');
    const svgNodes = rootEl.querySelectorAll('#tsdbArchWidget .svg-node');

    function selectNode(key) {
      const data = tsdbNodes[key] || tsdbNodes.head;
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
      node.addEventListener('click', () => selectNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectNode(node.dataset.node);
        }
      });
    });
    selectNode('head');

    /* 2. Cardinality & Gorilla Compression Calculator */
    // Non-linear scale for dynamic tag cardinality slider (1..100 -> 1 .. 25,000 unique values)
    function sliderToTagCard(v) {
      if (v <= 20) return v; // 1..20 linear
      // 21..100 exponential up to 25000
      const t = (v - 20) / 80;
      return Math.round(20 * Math.pow(1250, t));
    }

    const presets = {
      healthy: { inst: 200, tagSlider: 15, met: 25, scrape: 15 },
      'url-bug': { inst: 150, tagSlider: 62, met: 30, scrape: 15 },
      userid: { inst: 80, tagSlider: 92, met: 20, scrape: 15 },
      iot: { inst: 2000, tagSlider: 4, met: 15, scrape: 5 }
    };

    const instInput = rootEl.querySelector('#tsInstInput');
    const tagInput = rootEl.querySelector('#tsTagInput');
    const metInput = rootEl.querySelector('#tsMetInput');
    const scrapeInput = rootEl.querySelector('#tsScrapeInput');

    const instVal = rootEl.querySelector('#tsInstVal');
    const tagVal = rootEl.querySelector('#tsTagVal');
    const metVal = rootEl.querySelector('#tsMetVal');
    const scrapeVal = rootEl.querySelector('#tsScrapeVal');

    const seriesOut = rootEl.querySelector('#tsSeriesOut');
    const seriesHint = rootEl.querySelector('#tsSeriesHint');
    const ramOut = rootEl.querySelector('#tsRamOut');
    const ramHint = rootEl.querySelector('#tsRamHint');
    const diskOut = rootEl.querySelector('#tsDiskOut');
    const diskHint = rootEl.querySelector('#tsDiskHint');
    const barsEl = rootEl.querySelector('#tsdbBars');
    const verdictEl = rootEl.querySelector('#tsdbVerdict');
    const presetBtns = rootEl.querySelectorAll('#tsdbPresets .preset-btn');

    function fmtNum(n) {
      if (n >= 1000000) return `${(n / 1000000).toFixed(2)} млн`;
      return Math.round(n).toLocaleString('ru-RU');
    }

    function fmtGb(gb) {
      if (gb >= 1024) return `${(gb / 1024).toFixed(2)} ТБ`;
      if (gb >= 10) return `${gb.toFixed(1)} ГБ`;
      return `${gb.toFixed(2)} ГБ`;
    }

    function updateCalc() {
      const inst = Number(instInput.value);
      const tagCard = sliderToTagCard(Number(tagInput.value));
      const met = Number(metInput.value);
      const scrapeSec = Number(scrapeInput.value);

      instVal.textContent = inst.toLocaleString('ru-RU');
      tagVal.textContent = tagCard.toLocaleString('ru-RU');
      metVal.textContent = `${met} ${pluralRu(met, ['метрика', 'метрики', 'метрик'])}`;
      scrapeVal.textContent = `${scrapeSec} сек`;

      const activeSeries = inst * tagCard * met;
      seriesOut.textContent = fmtNum(activeSeries);
      seriesHint.textContent = `${inst} × ${tagCard.toLocaleString('ru-RU')} × ${met}`;

      // Prometheus Head RAM ~ 5 KB per active series; VictoriaMetrics ~ 1.2 KB per active series
      const promRamGb = (activeSeries * 5) / (1024 * 1024);
      const vmRamGb = (activeSeries * 1.2) / (1024 * 1024);
      ramOut.textContent = fmtGb(promRamGb);
      ramHint.textContent = `В VictoriaMetrics ~${fmtGb(vmRamGb)} RAM (~4× экономичнее)`;

      // 30 days samples
      const samplesPerSeries30d = (30 * 86400) / scrapeSec;
      const totalSamples = activeSeries * samplesPerSeries30d;
      const rawGb = (totalSamples * 16) / (1024 * 1024 * 1024); // 16 bytes (ts + float64)
      const gorillaGb = (totalSamples * 1.37) / (1024 * 1024 * 1024); // 1.37 bytes/sample
      const pgBtreeGb = (totalSamples * 96) / (1024 * 1024 * 1024); // ~96 bytes/row in Postgres heap+index

      diskOut.textContent = fmtGb(gorillaGb);
      diskHint.textContent = `Сырые (16 Б): ${fmtGb(rawGb)} · Postgres B-Tree: ${fmtGb(pgBtreeGb)}`;

      // Health bars
      const cardLoadPct = Math.min(100, Math.round((Math.log10(Math.max(10, activeSeries)) / 8) * 100));
      const promRamPct = Math.min(100, Math.round((promRamGb / 64) * 100));
      const gorillaSavePct = Math.min(100, Math.round((gorillaGb / Math.max(0.01, rawGb)) * 100));

      const rows = [
        {
          name: 'Давление кардинальности',
          pct: cardLoadPct,
          cls: activeSeries < 1000000 ? 'bar-fill-ok' : activeSeries < 8000000 ? 'bar-fill-warn' : 'bar-fill-bad',
          txt: `${fmtNum(activeSeries)} серий`
        },
        {
          name: 'RAM Prometheus (шкала 64 ГБ)',
          pct: Math.max(4, promRamPct),
          cls: promRamGb < 12 ? 'bar-fill-ok' : promRamGb < 40 ? 'bar-fill-warn' : 'bar-fill-bad',
          txt: fmtGb(promRamGb)
        },
        {
          name: 'Размер Gorilla vs Raw (16 Б)',
          pct: Math.max(8, gorillaSavePct),
          cls: 'bar-fill-ok',
          txt: `${fmtGb(gorillaGb)} (сжатие 11.7×)`
        }
      ];

      barsEl.innerHTML = rows
        .map((r) => `
          <div class="bar-row">
            <strong>${r.name}</strong>
            <div class="bar-track"><div class="bar-fill ${r.cls}" style="width: ${r.pct}%"></div></div>
            <span class="mono" style="text-align: right; color: var(--text-secondary);">${r.txt}</span>
          </div>
        `)
        .join('');

      let verdict = '';
      if (activeSeries >= 10000000) {
        verdict = `<strong>OOM-катастрофа (взрыв кардинальности):</strong> <strong>${fmtNum(activeSeries)}</strong> активных серий потребуют около <strong>${fmtGb(promRamGb)}</strong> RAM только на Head Block Prometheus. Уберите высококардинальный тег (${tagCard.toLocaleString('ru-RU')} значений) из метрик и перенесите эти детали в логи или трейсы (ClickHouse / VictoriaLogs).`;
      } else if (activeSeries >= 1500000) {
        verdict = `<strong>Опасная зона кардинальности:</strong> <strong>${fmtNum(activeSeries)}</strong> серий съедят ~<strong>${fmtGb(promRamGb)}</strong> RAM в одном инстансе Prometheus. Стоит проверить нормализацию тегов (убрать лишние бакеты гистограмм и сырые URL) либо перейти на более экономную VictoriaMetrics (~${fmtGb(vmRamGb)} RAM).`;
      } else {
        verdict = `<strong>Здоровый профиль TSDB:</strong> <strong>${fmtNum(activeSeries)}</strong> активных серий спокойно помещаются в ~<strong>${fmtGb(promRamGb)}</strong> RAM. За 30 дней алгоритм Gorilla сожмёт поток с <strong>${fmtGb(rawGb)}</strong> сырых данных до <strong>${fmtGb(gorillaGb)}</strong> на диске (против ~${fmtGb(pgBtreeGb)} в обычной таблице Postgres).`;
      }
      verdictEl.innerHTML = verdict;
    }

    [instInput, tagInput, metInput, scrapeInput].forEach((el) => {
      el.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateCalc();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        instInput.value = p.inst;
        tagInput.value = p.tagSlider;
        metInput.value = p.met;
        scrapeInput.value = p.scrape;
        updateCalc();
      });
    });
    updateCalc();

    /* 3. Tabs */
    const tabBtns = rootEl.querySelectorAll('#obsSignalsTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#obsSignalsTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#tsdbTraps .accordion-item').forEach((item) => {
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
        q: '1. Почему в алгоритме Facebook Gorilla более 96% 64-битных меток времени (timestamps) сжимаются ровно до одного бита?',
        options: [
          'Потому что Gorilla удаляет метки времени и восстанавливает их примерно по номеру строки.',
          'Потому что все timestamps переводятся в 8-битное целое число.',
          'Потому что хранится вторая разность Delta-of-Delta: при регулярном интервале сбора (например, 15с) D = 0 и кодируется одним битом «0».',
          'Потому что Gorilla сжимает данные с потерями, округляя время до часа.'
        ],
        answer: 2,
        explanation: 'Delta-of-Delta даёт ноль всякий раз, когда интервал между соседними точками совпадает с предыдущим, сжимая 64 бита до 1 бита без потери точности.'
      },
      {
        q: '2. Разработчик добавил в Prometheus-метрику http_request_duration_seconds (гистограмма с 10 бакетами) тег user_id, чтобы видеть задержку конкретного клиента. Через 20 минут Prometheus упал с OOMKilled. Что именно съело всю RAM?',
        options: [
          'Взрыв числа активных временных серий: каждый уникальный user_id умножил число серий в Head Block и раздул инвертированный индекс label=value → SeriesID в оперативной памяти.',
          'Чанки значений float64 перестали сжиматься алгоритмом XOR из-за ID пользователя.',
          'Диск SSD не успел удалить блоки старше 30 дней.',
          'Протокол HTTP не умеет передавать числовые значения тегов.'
        ],
        answer: 0,
        explanation: 'Высокая кардинальность бьёт в первую очередь по оперативной памяти Head Block и инвертированному индексу серий, а не по объёму самих точек.'
      },
      {
        q: '3. Почему в TSDB и партиционированном PostgreSQL удаление данных старше 30 дней работает за миллисекунды, тогда как обычный DELETE в одной таблице кладёт базу на часы?',
        options: [
          'Потому что TSDB не использует журнал WAL при записи данных.',
          'Потому что DELETE в SQL всегда запускает пересортировку всех оставшихся строк.',
          'Потому что в TSDB данные не хранятся на диске дольше суток.',
          'Потому что TSDB режет данные на независимые временные блоки (или партиции), и очистка сводится к удалению каталога/файла целиком за O(1) без создания dead tuples и работы VACUUM.'
        ],
        answer: 3,
        explanation: 'Разбиение по временным интервалам превращает дорогой построчный DELETE в бесплатную операцию файловой системы.'
      },
      {
        q: '4. Как именно алгоритм Gorilla сжимает 64-битные числа с плавающей точкой (float64) без потерь?',
        options: [
          'Округляет все значения до двух знаков после запятой и хранит как текст.',
          'Вычисляет побитовый XOR с предыдущим значением: при равенстве пишет 1 бит «0», иначе записывает только значимые средние биты, отбрасывая общие ведущие и хвостовые нули.',
          'Заменяет все дробные числа на разницу с медианой за день.',
          'Хранит только минимумы и максимумы за каждые 10 минут.'
        ],
        answer: 1,
        explanation: 'У плавно меняющихся IEEE-754 float совпадают старшие биты (знак и экспонента) и часть младших; XOR превращает их в нули, позволяя хранить только узкое окно отличий.'
      },
      {
        q: '5. Команде нужно искать ошибки конкретного пользователя по user_id и request_id, а также строить агрегаты «сколько 500-х ошибок по каждому крупному клиенту за неделю». Куда правильно отправлять эти данные?',
        options: [
          'В Prometheus как метрику с тегами user_id и request_id.',
          'В Redis как строковые ключи без TTL.',
          'В отдельный индекс Elasticsearch с dynamic mapping для каждого вложенного поля JSON.',
          'В структурированные логи или трейсы (ClickHouse / VictoriaLogs / OpenTelemetry) — они рассчитаны на бесконечную кардинальность и колоночное сжатие без взрыва серий.'
        ],
        answer: 3,
        explanation: 'Метрики TSDB созданы для низкокардинальных агрегатов и алертов; любые события с user_id и request_id принадлежат слою логов и трейсов.'
      },
      {
        q: '6. В Kubernetes-кластере каждую минуту запускается короткий CronJob, который отдаёт 40 метрик с уникальным именем пода (pod="job-284910-x9a2") и завершается. Активных серий в моменте мало, но запросы к Prometheus за 14 дней стали тормозить и падать. В чём причина?',
        options: [
          'Высокая текучесть серий (High Churn Rate): за 14 дней в инвертированном индексе накопились миллионы мёртвых серий от одноразовых подов, раздув индексные блоки.',
          'Алгоритм Delta-of-Delta не работает для интервалов ровно в 1 минуту.',
          'Kubernetes запрещает Prometheus собирать метрики чаще раза в 5 минут.',
          'Сработала автоматическая агрегация Downsampling.'
        ],
        answer: 0,
        explanation: 'Churn так же опасен, как высокая мгновенная кардинальность: сотни тысяч мёртвых серий оседают в индексе блоков и убивают запросы на длинных окнах.'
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
