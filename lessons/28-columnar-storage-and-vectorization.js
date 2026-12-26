window.DB_LESSONS['28-columnar-storage-and-vectorization'] = {
  lead: 'Один и тот же запрос GROUP BY по миллиарду строк в PostgreSQL выполняется две минуты, а в ClickHouse или DuckDB на том же сервере — меньше секунды. Секрет не в магии языков программирования, а в четырёх слоях физики: колоночной раскладке, типизированном сжатии, поздней материализации и SIMD-векторизации. Разбираем их до уровня кэш-линий CPU и формата Parquet.',
  html: `
    <section class="lesson-section">
      <h2 id="row-vs-column-physics">Строки против колонок: куда пропадают 95% пропускной способности диска</h2>
      <p>В строковой OLTP-базе (PostgreSQL, MySQL) все поля одной записи лежат на странице рядом: <code>[id, ts, user_id, country, price, ... ещё 75 колонок]</code>. Когда вы достаёте одну карточку заказа по ключу, это идеально — хватает одного чтения страницы 8 КБ. Но как только аналитик запускает <code>SELECT country, SUM(price) FROM events WHERE ts &gt;= '2026-01-01' GROUP BY country</code>, строковый движок обязан поднять с диска <strong>все 80 колонок каждой строки</strong>, протащить лишние 95% байтов через шину NVMe, оперативную память и L1/L2 кэш процессора, чтобы тут же их выбросить.</p>
      <p>Колоночное хранилище (ClickHouse, DuckDB, StarRocks, Apache Parquet) поворачивает таблицу на 90 градусов: значения каждой колонки лежат в отдельном непрерывном массиве. Запрос из примера выше физически читает с диска только три сжатых файла — <code>ts</code>, <code>country</code> и <code>price</code>. Остальные 77 колонок вообще не касаются ни диска, ни RAM, ни кэша CPU.</p>
      <p>Кликните по блокам на схеме ниже, чтобы проследить весь стек ускорения OLAP — от пропуска целых блоков по Min/Max до векторных инструкций AVX-512.</p>

      <div class="widget-card" id="colLayoutWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Стек ускорения OLAP: от диска до SIMD-регистров процессора</div>
            <div class="widget-subtitle">Кликните по любому слою, чтобы увидеть его вклад в отрыв в 50–100×</div>
          </div>
          <span class="badge badge-cobalt">Columnar Stack</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 250" role="img" aria-label="Стек колоночной обработки: строковые страницы против колоночных файлов, сжатие, Zone Maps, поздняя материализация и SIMD">
              <defs>
                <marker id="col28Arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="234" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">РАСКЛАДКА И СЖАТИЕ</text>

              <rect x="266" y="14" width="246" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="280" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ОТСЕЧЕНИЕ ЛИШНЕГО</text>

              <rect x="530" y="14" width="236" height="222" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="544" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ВЫПОЛНЕНИЕ В CPU</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="131" y1="116" x2="131" y2="148" marker-end="url(#col28Arrow)" />
                <line class="svg-arrow" x1="234" y1="180" x2="282" y2="84" marker-end="url(#col28Arrow)" />
                <line class="svg-arrow" x1="389" y1="116" x2="389" y2="148" marker-end="url(#col28Arrow)" />
                <line class="svg-arrow" x1="496" y1="84" x2="544" y2="84" marker-end="url(#col28Arrow)" />
                <line class="svg-arrow" x1="496" y1="180" x2="544" y2="180" marker-end="url(#col28Arrow)" />
              </g>

              <g class="svg-node active" data-node="columns" tabindex="0">
                <rect x="30" y="52" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="79" text-anchor="middle">Файлы по колонкам</text>
                <text class="node-sub" x="131" y="98" text-anchor="middle">читаем 3 из 80 столбцов</text>
              </g>

              <g class="svg-node" data-node="codecs" tabindex="0">
                <rect x="30" y="150" width="202" height="62" rx="10" />
                <text class="node-label" x="131" y="177" text-anchor="middle">RLE / Dict / Delta + Zstd</text>
                <text class="node-sub" x="131" y="196" text-anchor="middle">сжатие в 5–20× по типу</text>
              </g>

              <g class="svg-node" data-node="zonemaps" tabindex="0">
                <rect x="284" y="52" width="210" height="62" rx="10" />
                <text class="node-label" x="389" y="79" text-anchor="middle">Zone Maps (Min / Max)</text>
                <text class="node-sub" x="389" y="98" text-anchor="middle">пропуск блоков без чтения</text>
              </g>

              <g class="svg-node" data-node="latemat" tabindex="0">
                <rect x="284" y="150" width="210" height="62" rx="10" />
                <text class="node-label" x="389" y="177" text-anchor="middle">Late Materialization</text>
                <text class="node-sub" x="389" y="196" text-anchor="middle">сборка строк только в конце</text>
              </g>

              <g class="svg-node" data-node="vector" tabindex="0">
                <rect x="546" y="52" width="204" height="62" rx="10" />
                <text class="node-label" x="648" y="79" text-anchor="middle">Vectorized Execution</text>
                <text class="node-sub" x="648" y="98" text-anchor="middle">батчи по 1024–8192 значений</text>
              </g>

              <g class="svg-node" data-node="simd" tabindex="0">
                <rect x="546" y="150" width="204" height="62" rx="10" />
                <text class="node-label" x="648" y="177" text-anchor="middle">SIMD (AVX2 / AVX-512)</text>
                <text class="node-sub" x="648" y="196" text-anchor="middle">8–16 чисел за 1 такт CPU</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="colLayoutInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="compression-codecs">Типизированное сжатие: почему колонки сжимаются в 5–20× лучше строк</h2>
      <p>В строковой таблице рядом лежат совершенно разнородные байты: 8-байтный timestamp, затем строка URL, затем цена float, затем булев флаг. Универсальному алгоритму сжатия вроде LZ4 или Zstd сложно находить длинные повторы в такой мозаике (обычно выходит 1.5–3×). В колоночном блоке подряд идут десятки тысяч значений <strong>одного типа и часто отсортированных</strong>. Перед общим сжатием (LZ4/Zstd) применяют лёгкое специализированное кодирование, которое часто ещё и позволяет выполнять фильтры прямо по сжатым кодам.</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Алгоритм кодирования</th>
              <th>Как работает</th>
              <th>Идеальные данные</th>
              <th>Типовое сжатие</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>RLE (Run-Length Encoding)</strong></td>
              <td>Заменяет серию повторов парой <code>(значение, количество)</code>: <code>RU, RU, RU → (RU, 3)</code>.</td>
              <td>Отсортированные колонки с низкой кардинальностью (<code>country</code>, <code>status</code>, <code>date</code>).</td>
              <td class="mono">10–100×</td>
            </tr>
            <tr>
              <td><strong>Dictionary Encoding</strong></td>
              <td>Собирает словарь уникальных строк и хранит в колонке короткие целочисленные ID (<code>LowCardinality</code>).</td>
              <td>Строковые категории до 100k уникальных значений (браузер, город, тариф).</td>
              <td class="mono">4–15×</td>
            </tr>
            <tr>
              <td><strong>Delta + Bit-packing</strong></td>
              <td>Вместо 64-битных чисел хранит разности <code>x[i] - x[i-1]</code>, упакованные в минимальное число бит.</td>
              <td>Монотонные метки времени <code>timestamp</code>, счётчики, автоинкрементные ID.</td>
              <td class="mono">6–20×</td>
            </tr>
            <tr>
              <td><strong>Gorilla / DoubleDelta</strong></td>
              <td>Дельта-от-дельты для времени и XOR-разность для чисел с плавающей точкой (float64).</td>
              <td>Метрики CPU, температуры датчиков, котировки с плавным изменением.</td>
              <td class="mono">5–12×</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p>Эффект умножается: если сжатие уменьшило колонку в 10 раз, вы экономите не только диск, но и <strong>пропускную способность диска и сети (в 10× меньше байтов на чтение)</strong>, причём современные LZ4 и Zstd распаковывают данные на скорости 2–6 ГБ/с на одно ядро CPU.</p>
    </section>

    <section class="lesson-section">
      <h2 id="vectorization-and-simd">От Volcano к векторизации и SIMD: физика процессора</h2>
      <p>Даже когда данные уже в RAM, классический реляционный движок (модель <strong>Volcano / Iterator</strong>) обрабатывает таблицу по одной строке за раз. Для каждого кортежа вызывается виртуальная функция <code>next()</code> по цепочке операторов: Scan → Filter → Project → Aggregate. На миллиарде строк это миллиарды косвенных вызовов, постоянные промахи предсказателя ветвлений (branch misprediction) и пустующий конвейер процессора.</p>
      <p>В 2005 году авторы проекта <strong>MonetDB/X100</strong> (позже лёгшего в основу Vectorwise, Snowflake, DuckDB и ClickHouse) показали выход: <strong>векторизованное выполнение</strong>. Вместо одной строки оператор передаёт вверх сразу плотный массив — вектор из 1 024–8 192 значений одной колонки, который целиком помещается в кэш L1/L2 процессора (~32–256 КБ).</p>
      <p>Когда цикл идёт по непрерывному массиву <code>int32</code> без условных переходов (branchless), компилятор или ручной код задействует <strong>SIMD-инструкции</strong> (AVX2 — 256 бит, AVX-512 — 512 бит): одна инструкция процессора одновременно сравнивает или складывает 8–16 чисел за один такт. В результате скорость сканирования фильтра в RAM подскакивает с ~10 млн строк/с (Volcano) до <strong>1–5 млрд строк/с на одно ядро</strong>.</p>

      <div class="callout callout-note">
        <div class="callout-title">Цена колоночности по RUM: почему OLTP в ней страдает</div>
        <p>Попробуйте обновить одно поле или прочитать целиком одну строку по <code>id</code> из таблицы в 80 колонок. Строковый движок поднимет 1 страницу 8 КБ. Колоночному придётся открыть и распаковать блоки всех 80 колонок — это 80 отдельных чтений (или переписывание целого сжатого блока при <code>UPDATE</code>). Поэтому колоночные движки почти всегда работают на неизменяемых батчах.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="parquet-anatomy">Анатомия Apache Parquet: общий формат мира аналитики</h2>
      <p><strong>Apache Parquet</strong> — де-факто стандарт колоночного файла в современном Lakehouse (S3, Iceberg, Delta Lake, DuckDB, ClickHouse, Trino, Spark). Понимание его внутреннего устройства экономит десятки тысяч долларов на облачных сканах. Переключите вкладки ниже, чтобы разобрать четыре ключевых элемента Parquet.</p>

      <div class="widget-card" id="parquetTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Устройство файла Apache Parquet изнутри</div>
            <div class="widget-subtitle">Row Groups, Column Chunks, Footer, Late Materialization и проблема мелких файлов</div>
          </div>
          <span class="badge badge-violet">Parquet Internals</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="rg">Row Groups &amp; Footer</button>
            <button type="button" class="tab-btn" data-tab="pages">Pages &amp; Dictionary</button>
            <button type="button" class="tab-btn" data-tab="late">Late Materialization</button>
            <button type="button" class="tab-btn" data-tab="small">Проблема мелких файлов</button>
          </div>

          <div class="tab-panel active" data-panel="rg">
            <p><strong>Горизонтально + вертикально:</strong> Parquet сначала режет таблицу на крупные горизонтальные куски — <strong>Row Groups</strong> (обычно по 128–512 МБ, ~1–5 млн строк), а внутри каждой Row Group хранит данные поколоночно (Column Chunks).</p>
            <p>В самом конце файла лежит <strong>Footer</strong> с метаданными, схемой, смещениями колонок и статистикой <code>min</code> / <code>max</code> / <code>null_count</code> для каждой Row Group. При чтении с S3 DuckDB или Trino делает один HTTP Range GET на последние килобайты файла, проверяет <code>min/max</code> и вообще не скачивает ненужные Row Groups и ненужные колонки.</p>
          </div>

          <div class="tab-panel" data-panel="pages">
            <p>Каждый Column Chunk разбит на <strong>Pages</strong> (обычно ~1 МБ) — это минимальная единица сжатия и декодирования. В современном Parquet v2 добавлен <strong>Page Index</strong> (Column Index + Offset Index), который хранит <code>min/max</code> на уровне каждой 1-мегабайтной страницы, а не только всей Row Group.</p>
            <p>Если данные предварительно отсортированы по ключу фильтра (например, <code>tenant_id, event_date</code>), отсечение страниц пропускает до 99% файла без распаковки.</p>
          </div>

          <div class="tab-panel" data-panel="late">
            <p><strong>Поздняя материализация:</strong> допустим, запрос ищет <code>WHERE country = 'DE' AND price &gt; 500</code> и возвращает <code>user_agent</code>. Движок сначала сканирует только сжатую колонку <code>country</code> и строит битовую маску подходящих номеров строк (например, 2% строк).</p>
            <p>Затем колонку <code>price</code> проверяют только по этим 2%, и только для финальных 0.1% совпадений движок лезет в тяжёлую строковую колонку <code>user_agent</code>. Объём распакованных строк падает в сотни раз.</p>
          </div>

          <div class="tab-panel" data-panel="small">
            <p><strong>Антипаттерн S3:</strong> запись по 1 файлу Parquet на 50 КБ каждую секунду создаёт 86 400 файлов в сутки. На каждом файле движку приходится делать отдельный HTTP-запрос за Footer, терять эффективность словарей/сжатия и тратить 90% времени на сетевую латентность S3 вместо чтения данных. Целевой размер файла Parquet в озере данных — <strong>128 МБ – 1 ГБ</strong> (поддерживается фоновой компакцией в Iceberg/Delta).</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="columnar-io-calculator">Лаборатория: сколько гигабайт и секунд экономит колоночный движок</h2>
      <p>Сравните физический объём дискового I/O и время выполнения запроса между строковой БД (PostgreSQL Heap) и колоночной БД (ClickHouse / DuckDB / Parquet) на одном и том же NVMe SSD (пропускная способность последовательного скана ~2 ГБ/с).</p>

      <div class="widget-card" id="colSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор сканирования: Row Store vs Column Store</div>
            <div class="widget-subtitle">Подвигайте число колонок, размер таблицы и степень сжатия, чтобы увидеть математику отрыва</div>
          </div>
          <span class="badge badge-accent">Scan I/O Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="colPresets">
            <button type="button" class="preset-btn active" data-preset="events">Аналитика кликстрима (80 кол.)</button>
            <button type="button" class="preset-btn" data-preset="narrow">Узкая таблица транзакций (10 кол.)</button>
            <button type="button" class="preset-btn" data-preset="wide">Широкая витрина (150 кол.)</button>
            <button type="button" class="preset-btn" data-preset="selectall">SELECT * всех колонок</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Всего колонок в таблице</span>
                <span class="calc-field-val" id="csTotalColsVal">80</span>
              </span>
              <input type="range" id="csTotalColsInput" min="6" max="160" step="2" value="80" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Колонок в запросе (SELECT + WHERE)</span>
                <span class="calc-field-val" id="csUsedColsVal">3</span>
              </span>
              <input type="range" id="csUsedColsInput" min="1" max="80" step="1" value="3" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Объём таблицы (млн строк)</span>
                <span class="calc-field-val" id="csRowsVal">200 млн</span>
              </span>
              <input type="range" id="csRowsInput" min="10" max="1000" step="10" value="200" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Колоночное сжатие (RLE/Dict/Zstd)</span>
                <span class="calc-field-val" id="csCompVal">8×</span>
              </span>
              <input type="range" id="csCompInput" min="2" max="16" step="1" value="8" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Чтение с диска (Row Store)</div>
              <div class="metric-value" id="csRowGb">149.0 ГБ</div>
              <div class="metric-hint" id="csRowHint">Все колонки + заголовки строк</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Чтение с диска (Columnar)</div>
              <div class="metric-value" id="csColGb">0.60 ГБ</div>
              <div class="metric-hint" id="csColHint">Только нужные сжатые колонки</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Сокращение объёма I/O</div>
              <div class="metric-value" id="csFactor">248×</div>
              <div class="metric-hint" id="csFactorHint">Множитель ускорения по I/O</div>
            </div>
          </div>

          <div class="bar-rows" id="csBars"></div>
          <div class="calc-verdict" id="csVerdict"></div>
        </div>
      </div>

      <h3>Три ошибки, которые ломают скорость колоночного движка</h3>
      <div class="accordion-list" id="colTrapsAccordion">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ошибка 1. Привычка писать SELECT * в аналитических запросах и ORM</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>На таблице из 120 колонок запрос <code>SELECT * FROM events LIMIT 10000</code> с фильтром заставляет движок открыть, прочитать с диска и распаковать все 120 сжатых файлов, полностью сводя на нет колоночную проекцию. В BI и микросервисах всегда перечисляйте только те 3–8 колонок, которые реально уходят на график.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ошибка 2. Вставка по одной строке и хаотичная сортировка данных</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Колоночное сжатие и Zone Maps опираются на крупные отсортированные блоки (от 64k–1M строк). Если лить данные в Parquet по 50 строк на файл или хранить строки в случайном порядке UUID без сортировки по <code>(tenant_id, event_time)</code>, сжатие падает с 10× до 2×, а Min/Max отсечение перестаёт пропускать блоки.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ошибка 3. Высокая кардинальность внутри словарных колонок</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Dictionary Encoding отлично работает до десятков тысяч уникальных значений (страны, тарифы, браузеры). Если повесить словарный тип (например, <code>LowCardinality(String)</code> в ClickHouse) на уникальный <code>request_id</code> или полный URL с UTM-метками, словарь раздувается до гигабайт, тратит лишний CPU на хэширование и превращает оптимизацию в тормоз.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 вопросов по физике OLAP</h2>
      <p>Проверьте, как взаимодействуют раскладка колонок, сжатие, поздняя материализация и векторное выполнение.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: подберите кодеки для вашей аналитической таблицы</div>
        <p>Возьмите таблицу событий или заказов (8–12 колонок: <code>event_time</code>, <code>tenant_id</code>, <code>country</code>, <code>http_status</code>, <code>latency_ms</code>, <code>user_id</code>, <code>url</code>, <code>amount</code>). Запишите в заметки, какой порядок сортировки и какой алгоритм кодирования (RLE, Dictionary, Delta, Gorilla, Zstd) даст максимальное сжатие и лучшее отсечение Zone Maps для каждой колонки.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Daniel Abadi, Peter Boncz, Stavros Harizopoulos — «The Design and Implementation of Modern Column-Oriented Database Systems» (Foundations and Trends in Databases, 2013)</strong> — фундаментальный обзор колоночной архитектуры, сжатия и поздней материализации.</li>
        <li><strong>Peter Boncz, Marcin Zukowski, Niels Nes — «MonetDB/X100: Hyper-Pipelining Query Execution» (CIDR 2005)</strong> — классическая статья о векторизованном выполнении и кэш-эффективности CPU.</li>
        <li><strong>Apache Parquet File Format Specification</strong> — официальная спецификация Row Groups, Page Index, Dictionary/RLE и метаданных Footer.</li>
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

    /* 1. Interactive Columnar Stack SVG */
    const stackInfo = {
      columns: {
        title: 'Колоночная проекция (Projection Pushdown)',
        badge: 'Отсечение лишних столбцов',
        desc: 'Каждая колонка хранится в отдельном файле или чанке. Если в таблице 80 колонок, а аналитический запрос трогает 3, остальные 77 колонок вообще не считываются с диска и не занимают кэш процессора.',
        leftLabel: 'Главная выгода',
        leftVal: 'Объём I/O падает пропорционально отношению использованных колонок к общему числу колонок (часто в 10–30×).',
        rightLabel: 'Антипаттерн',
        rightVal: 'Привычка писать SELECT * в аналитической БД полностью уничтожает преимущество колоночной проекции.'
      },
      codecs: {
        title: 'Типизированное кодирование + Zstd/LZ4',
        badge: 'Сжатие 5–20×',
        desc: 'Однородные значения в колонке сжимаются на порядок лучше разнородных строк. Сначала работают лёгкие кодеки (RLE, Dictionary, Delta, Bit-packing), затем потоковый компрессор (LZ4 для скорости, Zstd для максимальной плотности).',
        leftLabel: 'Эффект сортировки',
        leftVal: 'Сортировка таблицы по (tenant_id, country, ts) превращает колонки с низкой кардинальностью в длинные серии повторов для RLE.',
        rightLabel: 'Работа без распаковки',
        rightVal: 'Сравнение country = "DE" на словарном коде превращается в сравнение одного байта uint8 вместо побайтового сравнения строк.'
      },
      zonemaps: {
        title: 'Zone Maps (Min / Max и гранулы)',
        badge: 'Пропуск целых блоков',
        desc: 'Для каждого блока строк (Row Group в Parquet, гранула в ClickHouse, micro-partition в Snowflake) хранятся минимальное и максимальное значения колонки. Если фильтр не пересекается с [min, max], блок пропускается целиком.',
        leftLabel: 'Когда работает идеально',
        leftVal: 'На отсортированных или монотонных данных (время, дата, ID тенанта). Пропускается до 95–99% объёма.',
        rightLabel: 'Когда перестаёт работать',
        rightVal: 'На хаотично перемешанных данных (например, фильтр по случайному UUID): в каждом блоке min близок к 0, max к максимуму.'
      },
      latemat: {
        title: 'Поздняя материализация (Late Materialization)',
        badge: 'Сборка строк в самом конце',
        desc: 'Колоночный движок не склеивает полную строку на старте сканирования. Сначала применяются самые селективные фильтры по дешёвым колонкам, строится битовая маска или список позиций, и только для прошедших строк читаются остальные колонки.',
        leftLabel: 'Экономия памяти и CPU',
        leftVal: 'Если фильтр отсеял 99% строк, тяжёлые текстовые колонки (URL, payload) распаковываются только для оставшегося 1%.',
        rightLabel: 'Преимущество перед OLTP',
        rightVal: 'В строковой таблице все поля уже склеены на странице — избежать их чтения с диска невозможно.'
      },
      vector: {
        title: 'Vectorized Execution (Батчи в L1/L2 кэше)',
        badge: '1024–8192 значений за вызов',
        desc: 'Операторы плана запроса обмениваются не одиночными строками, а векторами фиксированного размера, подобранного под кэш процессора. Накладные расходы на вызов функции амортизируются на тысячи значений.',
        leftLabel: 'Против модели Volcano',
        leftVal: 'Число виртуальных вызовов и переключений операторов снижается в ~1 000–4 000 раз.',
        rightLabel: 'Где применяется',
        rightVal: 'ClickHouse, DuckDB, Snowflake, Velox (Meta/Presto), StarRocks, Apache DataFusion, Polars.'
      },
      simd: {
        title: 'SIMD (Single Instruction, Multiple Data)',
        badge: 'AVX2 / AVX-512 / NEON',
        desc: 'Плотные однотипные массивы в векторах позволяют загружать сразу 8–16 чисел в один широкий регистр процессора и выполнять фильтрацию, сложение или хэширование одной инструкцией без ветвлений.',
        leftLabel: 'Пропускная способность CPU',
        leftVal: 'Обычный фильтр WHERE amount > 100 обрабатывает миллиарды элементов в секунду на ядро, упираясь только в скорость памяти.',
        rightLabel: 'Влияние NULL и строк',
        rightVal: 'Сложные регулярные выражения и частые Nullable-маски снижают эффективность SIMD — простые фиксированные типы всегда быстрее.'
      }
    };

    const stackInspector = rootEl.querySelector('#colLayoutInspector');
    const stackNodes = rootEl.querySelectorAll('#colLayoutWidget .svg-node');

    function selectStackNode(key) {
      const d = stackInfo[key] || stackInfo.columns;
      stackNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === key));
      stackInspector.innerHTML = `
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

    stackNodes.forEach((node) => {
      node.addEventListener('click', () => selectStackNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectStackNode(node.dataset.node);
        }
      });
    });
    selectStackNode('columns');

    /* 2. Parquet Tabs */
    const pqBtns = rootEl.querySelectorAll('#parquetTabs .tab-btn');
    const pqPanels = rootEl.querySelectorAll('#parquetTabs .tab-panel');
    pqBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        pqBtns.forEach((b) => b.classList.toggle('active', b === btn));
        pqPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 3. Row vs Column I/O Calculator */
    const presets = {
      events: { total: 80, used: 3, rows: 200, comp: 8 },
      narrow: { total: 10, used: 4, rows: 150, comp: 5 },
      wide: { total: 150, used: 4, rows: 300, comp: 10 },
      selectall: { total: 60, used: 60, rows: 100, comp: 6 }
    };

    const totalInput = rootEl.querySelector('#csTotalColsInput');
    const usedInput = rootEl.querySelector('#csUsedColsInput');
    const rowsInput = rootEl.querySelector('#csRowsInput');
    const compInput = rootEl.querySelector('#csCompInput');

    const totalVal = rootEl.querySelector('#csTotalColsVal');
    const usedVal = rootEl.querySelector('#csUsedColsVal');
    const rowsVal = rootEl.querySelector('#csRowsVal');
    const compVal = rootEl.querySelector('#csCompVal');

    const rowGbEl = rootEl.querySelector('#csRowGb');
    const rowHintEl = rootEl.querySelector('#csRowHint');
    const colGbEl = rootEl.querySelector('#csColGb');
    const colHintEl = rootEl.querySelector('#csColHint');
    const factorEl = rootEl.querySelector('#csFactor');
    const factorHintEl = rootEl.querySelector('#csFactorHint');
    const barsEl = rootEl.querySelector('#csBars');
    const verdictEl = rootEl.querySelector('#csVerdict');
    const presetBtns = rootEl.querySelectorAll('#colPresets .preset-btn');

    function clamp(v, lo, hi) {
      return Math.max(lo, Math.min(hi, v));
    }

    function updateColSim() {
      const totalCols = Number(totalInput.value);
      let usedCols = Number(usedInput.value);
      if (usedCols > totalCols) {
        usedCols = totalCols;
        usedInput.value = String(totalCols);
      }
      const rowsM = Number(rowsInput.value);
      const comp = Number(compInput.value);

      totalVal.textContent = String(totalCols);
      usedVal.textContent = `${usedCols} из ${totalCols}`;
      rowsVal.textContent = `${rowsM} млн`;
      compVal.textContent = `${comp}×`;

      // Average 10 bytes per column + 24 bytes tuple header in PostgreSQL row store (~1.1x page fill overhead)
      const rowBytesPerTuple = totalCols * 10 + 24;
      const rowReadGB = (rowsM * 1e6 * rowBytesPerTuple * 1.1) / (1024 * 1024 * 1024);

      // Columnar: only usedCols * 10 bytes divided by compression ratio
      const colReadGB = Math.max(0.02, (rowsM * 1e6 * usedCols * 10) / comp / (1024 * 1024 * 1024));
      const ioFactor = Math.max(1, Math.round((rowReadGB / colReadGB) * 10) / 10);

      // Scan time on NVMe ~2.0 GB/s + CPU overhead (Volcano row store ~0.55 GB/s effective per single/few cores, Vectorized ~4+ GB/s)
      const rowScanSec = rowReadGB / 0.85;
      const colScanSec = colReadGB / 2.2 + (rowsM * 0.0008);

      rowGbEl.textContent = rowReadGB >= 10 ? `${rowReadGB.toFixed(1)} ГБ` : `${rowReadGB.toFixed(2)} ГБ`;
      rowHintEl.textContent = `Скан ~${rowScanSec >= 60 ? (rowScanSec / 60).toFixed(1) + ' мин' : rowScanSec.toFixed(1) + ' с'}`;

      colGbEl.textContent = colReadGB >= 10 ? `${colReadGB.toFixed(1)} ГБ` : `${colReadGB.toFixed(2)} ГБ`;
      colHintEl.textContent = `Скан ~${colScanSec < 1 ? Math.round(colScanSec * 1000) + ' мс' : colScanSec.toFixed(2) + ' с'}`;

      factorEl.textContent = `${ioFactor}×`;
      factorHintEl.textContent = usedCols === totalCols ? 'Выигрыш только за счёт сжатия' : 'Проекция колонок × сжатие';

      const maxSec = Math.max(rowScanSec, colScanSec, 1);
      const bars = [
        { name: 'Columnar (ClickHouse / DuckDB)', sec: colScanSec, gb: colReadGB },
        { name: 'Row Store (PostgreSQL Heap)', sec: rowScanSec, gb: rowReadGB }
      ];

      barsEl.innerHTML = bars
        .map((b) => {
          const pct = clamp(Math.round((Math.log10(b.sec * 10 + 1) / Math.log10(maxSec * 10 + 1)) * 100), 5, 100);
          const cls = b.sec <= 1.5 ? 'bar-fill-ok' : b.sec <= 15 ? 'bar-fill-warn' : 'bar-fill-bad';
          const timeText = b.sec < 1 ? `${Math.round(b.sec * 1000)} мс` : b.sec >= 60 ? `${(b.sec / 60).toFixed(1)} мин` : `${b.sec.toFixed(1)} с`;
          return `
            <div class="bar-row">
              <strong>${b.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${pct}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${timeText}</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (usedCols >= totalCols * 0.8) {
        verdict = `<strong>Антипаттерн <code>SELECT *</code> (${usedCols} из ${totalCols} колонок):</strong> главное преимущество колоночной проекции потеряно. Колоночный движок всё ещё выигрывает в ${ioFactor}× за счёт сжатия (${comp}×) и SIMD, но для массовой выгрузки полных строк разница с OLTP минимальна.`;
      } else if (ioFactor >= 50) {
        verdict = `<strong>Разгромный отрыв по физике I/O (${ioFactor}×):</strong> строковой БД приходится перелопатить ${rowReadGB.toFixed(1)} ГБ, тогда как колоночный движок читает лишь ${colReadGB.toFixed(2)} ГБ и считает агрегат векторами за ${colScanSec < 1 ? Math.round(colScanSec * 1000) + ' мс' : colScanSec.toFixed(2) + ' с'}.`;
      } else {
        verdict = `<strong>Умеренный отрыв (${ioFactor}×):</strong> на узкой таблице из ${totalCols} колонок колоночный движок всё равно выигрывает за счёт сжатия (${comp}×) и SIMD-выполнения (${colReadGB.toFixed(2)} ГБ против ${rowReadGB.toFixed(1)} ГБ).`;
      }
      verdictEl.innerHTML = verdict;
    }

    [totalInput, usedInput, rowsInput, compInput].forEach((el) => {
      el.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateColSim();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        totalInput.value = p.total;
        usedInput.value = p.used;
        rowsInput.value = p.rows;
        compInput.value = p.comp;
        updateColSim();
      });
    });
    updateColSim();

    /* 3b. Columnar Traps Accordion */
    rootEl.querySelectorAll('#colTrapsAccordion .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 4. Quiz (6 questions, answers evenly spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Почему в колоночной БД и Apache Parquet аналитический запрос по 2 колонкам из 100 работает в десятки раз быстрее, чем в строковой OLTP-таблице?',
        options: [
          'Колоночная БД читает с диска только 2 сжатых столбца вместо всех 100, экономит полосу I/O и обрабатывает плотные массивы векторами с SIMD.',
          'Колоночная БД автоматически строит B-Tree индекс на каждую из 100 колонок.',
          'Строковые БД не умеют распараллеливать агрегацию SUM() на несколько ядер CPU.',
          'В Parquet все строки хранятся в незашифрованном JSON в оперативной памяти.'
        ],
        answer: 0,
        explanation: 'Двойной эффект: отсечение 98 ненужных колонок плюс типизированное сжатие 5–15× сокращают объём читаемых байтов в сотни раз, а SIMD ускоряет обработку в CPU.'
      },
      {
        q: '2. Какое кодирование лучше всего сожмёт отсортированную колонку country_code (180 уникальных значений на 500 млн строк)?',
        options: [
          'Хранение полных UTF-8 строк без сжатия.',
          'Dictionary Encoding в паре с RLE (Run-Length Encoding): повторяющиеся подряд коды схлопываются в пары (код, длина серии).',
          'XOR-кодирование Gorilla для чисел с плавающей точкой.',
          'Хэширование каждого значения через SHA-256.'
        ],
        answer: 1,
        explanation: 'На отсортированной колонке с низкой кардинальностью RLE поверх словаря сжимает миллионы одинаковых подряд значений до десятков байт.'
      },
      {
        q: '3. В чём суть оптимизации Late Materialization (поздняя материализация) в колоночных движках?',
        options: [
          'Отложенная запись вставленных строк на диск раз в 10 минут.',
          'Запуск аналитического запроса только ночью по расписанию.',
          'Сначала выполняются фильтры по дешёвым колонкам для получения битовой маски позиций, и только для прошедших строк читаются и распаковываются остальные колонки SELECT.',
          'Хранение метаданных таблицы в отдельном сервисе Redis.'
        ],
        answer: 2,
        explanation: 'Поздняя материализация позволяет вообще не распаковывать тяжёлые колонки для 99% строк, отсеянных условием WHERE.'
      },
      {
        q: '4. Сервис пишет события в S3 в формате Parquet по одному файлу размером 40 КБ каждые 2 секунды. Почему запросы DuckDB и Trino по этим данным стали выполняться в 15 раз медленнее?',
        options: [
          'Формат Parquet не поддерживает файлы меньше 1 МБ и переключается в CSV.',
          'У S3 отключились SIMD-инструкции процессора.',
          'Слишком маленькие файлы ломают алгоритм Delta-кодирования.',
          'Возникла проблема мелких файлов: движок тратит основное время на тысячи сетевых запросов к S3 и чтение Footer, а словарное сжатие и Zone Maps почти не работают.'
        ],
        answer: 3,
        explanation: 'Целевой размер Parquet-файла в S3 — 128 МБ – 1 ГБ. Десятки тысяч мелких файлов превращают аналитический скан в шторм HTTP-запросов и убивают сжатие.'
      },
      {
        q: '5. Почему векторизованное выполнение (обработка батчами по 1024–8192 значений) радикально быстрее классической модели Volcano (строка за строкой)?',
        options: [
          'Оно амортизирует виртуальные вызовы на тысячи значений, удерживает рабочие массивы в L1/L2 кэше и позволяет CPU применять SIMD-инструкции (AVX2/AVX-512) без лишних ветвлений.',
          'Оно полностью отключает проверку условий WHERE.',
          'Оно переносит выполнение SQL-запросов из оперативной памяти в контроллер SSD.',
          'В модели Volcano нельзя использовать функцию GROUP BY.'
        ],
        answer: 0,
        explanation: 'Векторизация убирает главный тормоз Volcano на аналитике — накладные расходы интерпретации на каждой строке и промахи предсказателя ветвлений CPU.'
      },
      {
        q: '6. Когда Zone Maps (метаданные min/max по Row Group в Parquet) практически не помогают ускорить запрос?',
        options: [
          'Когда таблица отсортирована по времени, а фильтр выбирает последние 2 часа.',
          'Когда таблица отсортирована по tenant_id, а запрос фильтрует одного крупного клиента.',
          'Когда запрос фильтрует по колонке со случайно перемешанными значениями (например, UUIDv4), так как в каждой Row Group диапазон [min, max] покрывает почти всё множество.',
          'Когда в запросе используется агрегация COUNT(*).'
        ],
        answer: 2,
        explanation: 'Min/Max статистика отсекает блоки только если данные физически сгруппированы или отсортированы по фильтруемой колонке (либо коррелируют с порядком сортировки).'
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
