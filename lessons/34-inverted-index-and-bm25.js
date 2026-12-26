window.DB_LESSONS['34-inverted-index-and-bm25'] = {
  lead: 'Один запрос вида WHERE title LIKE \'%кроссовки%\' на таблице из пяти миллионов товаров легко переводит OLTP-базу в 100% CPU и роняет оформление заказов. Разбираем устройство инвертированного индекса (Lucene и Tantivy), FST, posting lists, формулу ранжирования BM25, фасеты в Doc Values и реальные границы pg_trgm и tsvector.',
  html: `
    <section class="lesson-section">
      <h2 id="why-like-fails">Почему LIKE '%слово%' убивает B-Tree и зачем нужен инвертированный индекс</h2>
      <p>Классический B-Tree индекс в PostgreSQL или MySQL хранит строки в лексикографическом порядке. Он за 3–4 перехода по страницам находит префикс <code>WHERE title LIKE 'iphone%'</code> (при правильной локали <code>text_pattern_ops</code>), потому что все подходящие ключи лежат непрерывным диапазоном. Стоит поставить знак процента в начале — <code>LIKE '%iphone%'</code> — и порядок букв с начала строки перестаёт помогать. Планировщик вынужден выполнить полный скан таблицы (Sequential Scan), прочитать гигабайты страниц, вымыть горячий кэш буферного пула и забить диск.</p>
      <p>Даже триграммный индекс (<code>pg_trgm</code> поверх GIN), который режет слово на тройки символов и ускоряет поиск подстроки, не решает задачу пользовательского поиска. Пользователь вводит <em>«беговые кроссовки найк»</em>, а в карточке написано <em>«Кроссовок для бега Nike Pegasus»</em>. Чтобы найти этот товар и поставить его выше статьи «как почистить кроссовки», движку нужны три механизма: нормализация и морфология текста, быстрое пересечение списков документов по терминам (<strong>инвертированный индекс</strong>) и статистическое ранжирование релевантности (<strong>BM25</strong>).</p>
    </section>

    <section class="lesson-section">
      <h2 id="inverted-index-pipeline">От строки до сегмента: как устроены Lucene и Tantivy изнутри</h2>
      <p>Полнотекстовые движки — Apache Lucene (внутри Elasticsearch, OpenSearch и Solr) и Tantivy на Rust (внутри ParadeDB и Quickwit) — строят <strong>LSM-дерево для текста</strong>. Данные индексируются в память, затем сбрасываются на диск в виде неизменяемых <em>сегментов</em>, которые в фоне сливаются в более крупные. Кликните по каждому этапу конвейера на схеме, чтобы увидеть, где тратятся RAM, CPU и I/O.</p>

      <div class="widget-card" id="searchPipeWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Конвейер индексации и структуры сегмента Lucene / Tantivy</div>
            <div class="widget-subtitle">Кликните по любому этапу, чтобы разобрать токенизацию, FST, posting lists и Doc Values</div>
          </div>
          <span class="badge badge-cobalt">Search Engine Internals</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Конвейер полнотекстового поиска: анализатор текста, FST словарь терминов, posting lists, сегменты LSM и колоночные Doc Values">
              <defs>
                <marker id="srchArrow34" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="222" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">АНАЛИЗ ТЕКСТА (INGEST)</text>

              <rect x="252" y="14" width="272" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="266" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ИНВЕРТИРОВАННЫЙ ИНДЕКС</text>

              <rect x="540" y="14" width="226" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="554" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">СЕГМЕНТЫ И ФАСЕТЫ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="125" y1="118" x2="125" y2="148" marker-end="url(#srchArrow34)" />
                <line class="svg-arrow" x1="222" y1="184" x2="268" y2="86" marker-end="url(#srchArrow34)" />
                <line class="svg-arrow" x1="388" y1="118" x2="388" y2="148" marker-end="url(#srchArrow34)" />
                <line class="svg-arrow" x1="508" y1="86" x2="554" y2="86" marker-end="url(#srchArrow34)" />
                <line class="svg-arrow" x1="508" y1="184" x2="554" y2="184" marker-end="url(#srchArrow34)" />
              </g>

              <g class="svg-node active" data-node="analyzer" tabindex="0">
                <rect x="28" y="52" width="194" height="64" rx="10" />
                <text class="node-label" x="125" y="79" text-anchor="middle">Tokenizer + Char Filters</text>
                <text class="node-sub" x="125" y="99" text-anchor="middle">HTML-strip · разбиение</text>
              </g>

              <g class="svg-node" data-node="morphology" tabindex="0">
                <rect x="28" y="150" width="194" height="68" rx="10" />
                <text class="node-label" x="125" y="179" text-anchor="middle">Морфология и синонимы</text>
                <text class="node-sub" x="125" y="199" text-anchor="middle">lowercase · стеммер / ё→е</text>
              </g>

              <g class="svg-node" data-node="fst" tabindex="0">
                <rect x="270" y="52" width="236" height="64" rx="10" />
                <text class="node-label" x="388" y="79" text-anchor="middle">Term Dictionary (FST в RAM)</text>
                <text class="node-sub" x="388" y="99" text-anchor="middle">префиксный автомат · Levenshtein</text>
              </g>

              <g class="svg-node" data-node="postings" tabindex="0">
                <rect x="270" y="150" width="236" height="68" rx="10" />
                <text class="node-label" x="388" y="179" text-anchor="middle">Posting Lists (DocIDs + Pos)</text>
                <text class="node-sub" x="388" y="199" text-anchor="middle">Delta · Bitpacking · Roaring</text>
              </g>

              <g class="svg-node" data-node="segments" tabindex="0">
                <rect x="556" y="52" width="194" height="64" rx="10" />
                <text class="node-label" x="653" y="79" text-anchor="middle">Immutable Segments</text>
                <text class="node-sub" x="653" y="99" text-anchor="middle">refresh 1s · background merge</text>
              </g>

              <g class="svg-node" data-node="docvalues" tabindex="0">
                <rect x="556" y="150" width="194" height="68" rx="10" />
                <text class="node-label" x="653" y="179" text-anchor="middle">Doc Values (Columnar)</text>
                <text class="node-sub" x="653" y="199" text-anchor="middle">фасеты · фильтры · SORT</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="searchPipeInspector"></div>
        </div>
      </div>

      <p>Ключевой фокус скорости пересечения — плотное сжатие <strong>posting lists</strong>. Для каждого слова хранится отсортированный список целочисленных внутренних идентификаторов документов (<code>DocID</code>), например <code>[104, 109, 121, 122, 130]</code>. На диске пишутся не сами числа, а дельты <code>[104, 5, 12, 1, 8]</code>, упакованные блоками по 128 значений с помощью Frame-of-Reference (FOR) и SIMD bit-packing. Для плотных фильтров (например, <code>in_stock = true</code>) используются <strong>Roaring Bitmaps</strong> — гибридные битовые маски, пересечение которых выполняется за доли миллисекунды побитовым <code>AND</code> на SIMD-регистрах.</p>
    </section>

    <section class="lesson-section">
      <h2 id="bm25-and-facets">BM25, Block-Max WAND, опечатки и фасеты</h2>
      <p>Найти 80 000 документов, содержащих слова «кофе» и «машина», недостаточно — пользователю нужны лучшие 20 на первой странице. Классический TF-IDF страдал от двух пороков: повторение слова 50 раз в спамном описании давало в 50 раз больший вес, а длинные статьи автоматически обыгрывали короткие точные заголовки. Современный стандарт — вероятностная модель <strong>Okapi BM25</strong>:</p>
      <pre><code>score(D, Q) = Σ IDF(t) · [ tf(t, D) · (k1 + 1) ] / [ tf(t, D) + k1 · (1 - b + b · |D| / avgdl) ]

где:
  IDF(t) = ln( (N - df(t) + 0.5) / (df(t) + 0.5) + 1 )   — редкость слова в базе
  tf(t, D)  — число вхождений слова t в документ D
  |D|/avgdl — отношение длины документа к средней длине по индексу
  k1 ≈ 1.2  — скорость насыщения частоты (после 3–5 повторов бонус почти не растёт)
  b  ≈ 0.75 — сила штрафа за длинный документ (0 = без штрафа, 1 = строгий штраф)</code></pre>
      <p>Два инженерных ускорения делают BM25 и нечёткий поиск быстрыми на десятках миллионов документов:</p>
      <ul>
        <li><strong>Block-Max WAND (Weak AND):</strong> когда пользователю нужны только <code>top 20</code> результатов, движку незачем считать BM25 для всех 500 000 совпавших документов. В каждый блок posting list заранее записан максимальный возможный вклад (max impact) этого блока. Как только набраны 20 кандидатов с высоким минимальным порогом, алгоритм перепрыгивает целые блоки документов, которые математически не способны побить 20-е место. Это ускоряет популярные запросы в 3–10 раз.</li>
        <li><strong>Levenshtein Automaton для опечаток:</strong> вместо перебора всех слов словаря для поиска опечатки на расстоянии 1–2 редактирований (<code>айфон</code> → <code>айфн</code>), Lucene строит конечный автомат Левенштейна и пересекает его напрямую с графом FST словаря терминов. Это работает за миллисекунды, но только при ненулевом <code>prefix_length</code> или ограниченном числе расширений, иначе на коротких словах автомат заденет половину словаря.</li>
        <li><strong>Почему фасеты и сортировка живут в Doc Values:</strong> инвертированный индекс отвечает на вопрос «в каких документах есть слово X?», но бесполезен для вопроса «какова цена и бренд у этих 10 000 найденных товаров, чтобы построить фильтр слева и отсортировать по цене?». Для этого рядом в каждом сегменте хранится прямая колоночная структура <strong>Doc Values</strong> (отображение <code>DocID → значения полей</code>), отображаемая в память через <code>mmap</code> (OS Page Cache).</li>
      </ul>
    </section>

    <section class="lesson-section">
      <h2 id="bm25-lab">Лаборатория BM25: как спам, длина текста и редкость меняют выдачу</h2>
      <p>Поиграйте параметрами формулы BM25 и сравните два документа: короткую точную карточку товара (Документ A — параметры ниже) против длинного SEO-текста со спамом ключевых слов (Документ B — длина 3× от средней, 12 повторов слова). Смотрите, как насыщение <code>k1</code> и штраф за длину <code>b</code> защищают выдачу.</p>

      <div class="widget-card" id="bm25LabWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Интерактивный симулятор формулы Okapi BM25</div>
            <div class="widget-subtitle">Влияние частоты (tf), редкости (df/N), длины текста и коэффициентов k1 и b на релевантность</div>
          </div>
          <span class="badge badge-accent">BM25 Ranking Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="bm25Presets">
            <button type="button" class="preset-btn active" data-preset="sku">Точный заголовок товара</button>
            <button type="button" class="preset-btn" data-preset="rare">Редкий артикул (0.05% базы)</button>
            <button type="button" class="preset-btn" data-preset="stop">Частое слово (40% базы)</button>
            <button type="button" class="preset-btn" data-preset="spam">Длинная статья с «водой»</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Вхождений слова в Документ A (tf)</span>
                <span class="calc-field-val" id="bmTfVal">2</span>
              </span>
              <input type="range" id="bmTfInput" min="1" max="20" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Относительная длина Документа A (|D| / avgdl)</span>
                <span class="calc-field-val" id="bmLenVal">0.6×</span>
              </span>
              <input type="range" id="bmLenInput" min="2" max="40" step="2" value="6" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля документов с этим словом в базе (df / N)</span>
                <span class="calc-field-val" id="bmDfVal">2.0%</span>
              </span>
              <input type="range" id="bmDfInput" min="1" max="600" step="1" value="20" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Штраф за длину документа (b)</span>
                <span class="calc-field-val" id="bmBVal">0.75</span>
              </span>
              <input type="range" id="bmBInput" min="0" max="100" step="5" value="75" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Вес редкости IDF(t)</div>
              <div class="metric-value" id="bmIdfOut">3.91</div>
              <div class="metric-hint" id="bmIdfHint">Чем реже слово, тем выше IDF</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Итоговый BM25 (Документ A)</div>
              <div class="metric-value" id="bmScoreA">5.88</div>
              <div class="metric-hint" id="bmScoreAHint">k1 = 1.2 (стандарт Lucene)</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Длинный SEO-спам (Документ B)</div>
              <div class="metric-value" id="bmScoreB">5.12</div>
              <div class="metric-hint" id="bmScoreBHint">tf = 12, длина = 3.0× avgdl</div>
            </div>
          </div>

          <div class="bar-rows" id="bm25Bars"></div>
          <div class="calc-verdict" id="bm25Verdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="trgm-vs-fts-vs-lucene">B-Tree vs pg_trgm vs Postgres tsvector vs Lucene / Tantivy</h2>
      <p>Не каждый текстовый поиск требует отдельного кластера. Важно различать четыре уровня индексации текста и понимать, где заканчиваются возможности встроенных индексов PostgreSQL и начинается территория Lucene/Tantivy.</p>

      <div class="widget-card" id="searchStructTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Четыре уровня текстовых индексов</div>
            <div class="widget-subtitle">От префиксного B-Tree до полноценного сегментного движка с BM25 и фасетами</div>
          </div>
          <span class="badge badge-violet">Index Comparison</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="trgm">pg_trgm (GIN / GiST)</button>
            <button type="button" class="tab-btn" data-tab="tsvector">PostgreSQL tsvector (FTS)</button>
            <button type="button" class="tab-btn" data-tab="lucene">Lucene / Tantivy (BM25)</button>
          </div>

          <div class="tab-panel active" data-panel="trgm">
            <p><strong>Как работает:</strong> разбивает строку на пересекающиеся тройки букв (<code>кот</code> → <code>"  к"</code>, <code>" ко"</code>, <code>"кот"</code>, <code>"от "</code>) и кладёт их в GIN-индекс. Ускоряет <code>ILIKE '%подстрока%'</code>, регулярные выражения и поиск по схожести (опечаткам).</p>
            <p><strong>Границы:</strong> индекс раздувается в 2–4 раза больше исходного текста, плохо работает на коротких словах (1–2 символа), не знает морфологии и не умеет ранжировать по IDF/BM25. Хорош для поиска по email, номеру телефона, SKU и именам пользователей до нескольких миллионов строк.</p>
          </div>

          <div class="tab-panel" data-panel="tsvector">
            <p><strong>Как работает:</strong> встроенный инвертированный индекс PostgreSQL поверх GIN. Умеет словари и стемминг (включая русский Snowball), фразовый поиск (<code>&lt;-&gt;</code>), веса полей (A/B/C/D) и базовое ранжирование <code>ts_rank</code>.</p>
            <p><strong>Границы:</strong> встроенный <code>ts_rank</code> <strong>не знает глобальной статистики IDF</strong> (сколько документов в таблице содержат слово), поэтому в Postgres FTS нет настоящего BM25 и нет Block-Max WAND. При миллионе совпадений ранжирование вынуждено вычитать все миллион строк из кучи (heap) для подсчёта ранга, что даёт задержку в секунды.</p>
          </div>

          <div class="tab-panel" data-panel="lucene">
            <p><strong>Как работает:</strong> специализированный движок сегментов (Elasticsearch, OpenSearch, ParadeDB на Tantivy) с FST в памяти, Block-Max WAND, настоящим BM25, Levenshtein Automaton, синонимами и колоночными Doc Values для мгновенных фасетов и фильтров.</p>
            <p><strong>Границы:</strong> сегменты иммутабельны, обновления происходят через пометку старого документа (bit vector) и запись нового, поэтому индекс требует фонового слияния (merge) и вводит понятие задержки видимости (refresh interval) — за исключением транзакционного ParadeDB внутри Postgres.</p>
          </div>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Возможность</th>
              <th>B-Tree (text_pattern)</th>
              <th>pg_trgm (GIN)</th>
              <th>Postgres tsvector</th>
              <th>Lucene / Tantivy</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Подстрока <code>%abc%</code></strong></td>
              <td>Нет (полный скан)</td>
              <td>Да</td>
              <td>Нет (только целые токены)</td>
              <td>Через n-gram / wildcard</td>
            </tr>
            <tr>
              <td><strong>Русская морфология</strong></td>
              <td>Нет</td>
              <td>Нет</td>
              <td>Да (Snowball / Ispell)</td>
              <td>Да (Snowball / Hunspell / AOT)</td>
            </tr>
            <tr>
              <td><strong>Настоящий BM25 + WAND</strong></td>
              <td>Нет</td>
              <td>Нет (только similarity)</td>
              <td>Нет (нет IDF и WAND)</td>
              <td>Да (из коробки)</td>
            </tr>
            <tr>
              <td><strong>Быстрые фасеты (фильтры)</strong></td>
              <td>Через GROUP BY (медленно)</td>
              <td>Нет</td>
              <td>Через GROUP BY (медленно)</td>
              <td>Да (Doc Values)</td>
            </tr>
            <tr>
              <td><strong>ACID без задержки</strong></td>
              <td>Да</td>
              <td>Да</td>
              <td>Да</td>
              <td>Нет в Elastic; да в ParadeDB</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="search-index-traps">Четыре инженерные ловушки текстового поиска</h2>
      <p>Разберите ошибки настройки анализаторов и памяти, которые чаще всего портят качество выдачи или роняют поисковые узлы.</p>

      <div class="accordion-list" id="searchTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Русская морфология, буква «ё» и ложный стемминг</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Стандартный стеммер Snowball просто отрезает окончания по правилам: для русского языка он работает быстро, но не связывает супплетивные формы («человек / люди», «хороший / лучше») и иногда склеивает разные слова с общим корнем. Вторая классическая беда — буква «ё»: без char-filter замены <code>ё → е</code> запрос «щетка» не найдёт «щётка для обуви». Для качественного русскоязычного e-commerce используют словарный лемматизатор (например, плагин Russian Morphology на базе AOT или Hunspell) плюс обязательную нормализацию «ё» и синонимы брендов (<code>iphone ↔ айфон</code>).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. «Я сохранил товар, а поиск его не видит» (Refresh Interval)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>В Lucene/Elasticsearch новый документ сначала попадает в буфер памяти и translog, и становится видимым для поиска только после операции <code>refresh</code> (по умолчанию раз в 1 секунду), которая создаёт новый мини-сегмент в OS Page Cache. Попытка вызывать <code>refresh=true</code> на каждой записи создаёт тысячи крошечных сегментов и кладёт кластер фоновым слиянием. В продукте это решают либо интерфейсом («оптимистичное обновление» карточки из OLTP), либо транзакционным ParadeDB.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Сортировка и агрегация по текстовому полю (взрыв Fielddata)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Поля типа <code>text</code> не имеют колоночных <code>doc_values</code> на диске. Если разработчик включает <code>fielddata: true</code>, чтобы отсортировать или сгруппировать результаты по <code>text</code>-полю, Elasticsearch разворачивает весь инвертированный индекс обратно в JVM Heap, что мгновенно приводит к OutOfMemoryError. Для точных фильтров, фасетов и сортировок всегда используют мульти-поле типа <code>keyword</code> (с <code>doc_values: true</code>).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Leading Wildcard (*phone*) и Fuzzy с prefix_length=0</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Запрос <code>*phone*</code> заставляет движок сканировать весь словарь терминов FST, сводя на нет преимущество индекса. Аналогично нечёткий поиск с <code>fuzziness: 2</code> и <code>prefix_length: 0</code> расширяет короткий запрос в сотни вариантов и резко бьёт по p99. Для мгновенного автодополнения используют <code>edge_ngram</code> на этапе индексации (с отдельным простым анализатором на чтении), а не wildcard на лету.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-34">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте понимание внутренней механики инвертированного индекса, BM25, Doc Values и ограничений PostgreSQL FTS.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-34">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: проектирование схемы анализатора для каталога</div>
        <p>Возьмите карточку товара из вашего домена (название, артикул SKU, описание, бренд, цена, наличие). Запишите в заметки для каждого поля: (1) какой тип индексации ему нужен (инвертированный <code>text</code> с морфологией, точный <code>keyword</code> с Doc Values, числовой диапазон или <code>edge_ngram</code>); (2) какие char-filters и синонимы нужны для русского/английского ввода; (3) какие веса полей (boost) вы дадите заголовку против описания, чтобы длинные тексты не перебивали точные совпадения.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Christopher D. Manning, Prabhakar Raghavan, Hinrich Schütze — «Introduction to Information Retrieval» (Cambridge / Stanford)</strong> — фундаментальный учебник по инвертированным индексам, сжатию posting lists и ранжированию.</li>
        <li><strong>Stephen Robertson &amp; Hugo Zaragoza — «The Probabilistic Relevance Framework: BM25 and Beyond» (2009)</strong> — строгий разбор формулы Okapi BM25 и выбора параметров k1 и b.</li>
        <li><strong>Apache Lucene &amp; Tantivy (Rust) Architecture Documentation</strong> — устройство сегментов, FST, Block-Max WAND, Levenshtein Automaton и колоночных Doc Values.</li>
        <li><strong>PostgreSQL Documentation — Full Text Search &amp; pg_trgm</strong> — реальные возможности и ограничения встроенных текстовых индексов GIN.</li>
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

    /* 1. Interactive Pipeline SVG */
    const pipeDetails = {
      analyzer: {
        title: 'Character Filters и Tokenizer',
        badge: 'Первичная очистка',
        desc: 'Сначала Character Filters очищают HTML-теги и нормализуют символы (например, «ё → е»). Затем Tokenizer режет поток текста на токены по границам слов, пробелам и пунктуации (Standard / ICU / Edge N-Gram).',
        leftLabel: 'Типовая ошибка',
        leftVal: 'Standard Tokenizer режет артикул «AB-402/X» на три куска. Для SKU и кодов деталей нужен keyword или whitespace-анализатор.',
        rightLabel: 'Золотое правило',
        rightVal: 'Один и тот же анализатор должен применяться при индексации и при поиске (исключение — edge_ngram и индексация синонимов).'
      },
      morphology: {
        title: 'Token Filters: регистр, морфология и синонимы',
        badge: 'Качество поиска',
        desc: 'Приводит токены к нижнему регистру, удаляет стоп-слова (осторожно с запросами вроде «быть или не быть»), сводит словоформы к основе (стеммер Snowball) или начальной форме (лемматизатор) и подставляет синонимы.',
        leftLabel: 'Стеммер vs Лемматизатор',
        leftVal: 'Стеммер быстрее, но грубее отсекает окончания. Словарный лемматизатор (AOT/Hunspell) точнее на русском языке и лучше связывает падежи.',
        rightLabel: 'Синонимы на поиске',
        rightVal: 'Расширение синонимов на этапе запроса (search-time) позволяет обновлять словарь синонимов без полной переиндексации миллионов карточек.'
      },
      fst: {
        title: 'Term Dictionary и Term Index (FST в RAM)',
        badge: 'Конечный автомат',
        desc: 'Отсортированный словарь всех уникальных термов сегмента. Чтобы не держать весь словарь в RAM, его префиксы сжимаются в Finite State Transducer (FST), который занимает в десятки раз меньше памяти и указывает на блок термов на диске.',
        leftLabel: 'Нечёткий поиск',
        leftVal: 'Поиск опечаток строит Levenshtein Automaton и пересекает его напрямую с FST, мгновенно отбирая похожие слова.',
        rightLabel: 'Когда FST пухнет',
        rightVal: 'Случайные UUID, хэши или числа с плавающей точкой в text-полях раздувают словарь до десятков миллионов уникальных термов и сжирают RAM.'
      },
      postings: {
        title: 'Posting Lists (DocID, TF, Positions)',
        badge: 'Delta + Roaring',
        desc: 'Для каждого терма хранит отсортированный список DocID, частоту термина (tf) для BM25 и опционально позиции слов для фразового поиска «"кроссовки для бега"». Сжимается через delta-encoding + SIMD bit-packing.',
        leftLabel: 'Быстрое пересечение',
        leftVal: 'Списки снабжены Skip Lists и Block-Max метаданными: алгоритм WAND пропускает целые блоки, не способные попасть в top-K.',
        rightLabel: 'Экономия диска',
        rightVal: 'Если фразовый поиск по полю не нужен, отключение позиций (index_options: freqs) уменьшает размер индекса в 2–3 раза.'
      },
      segments: {
        title: 'Immutable Segments и фоновый Merge',
        badge: 'LSM для текста',
        desc: 'Каждый сегмент — полноценный мини-индекс. Новые документы пишутся в буфер памяти и при refresh (раз в 1с) становятся новым сегментом. Удаления просто ставят бит в .liv-файле, а реальная очистка происходит при фоновом слиянии.',
        leftLabel: 'Плюс иммутабельности',
        leftVal: 'Файлы сегментов никогда не меняются — их безопасно и эффективно кэширует ядро ОС (OS Page Cache) без блокировок чтения.',
        rightLabel: 'Цена слияний',
        rightVal: 'При высокой скорости обновлений (много удалённых версий) фоновый merge съедает дисковый I/O и CPU, вызывая скачки задержки.'
      },
      docvalues: {
        title: 'Doc Values (прямой колоночный индекс)',
        badge: 'Фасеты и SORT',
        desc: 'Хранит значения полей по номеру документа (DocID → цена, категория, бренд, рейтинг) в сжатом колоночном виде на диске (mmap). Обеспечивает быструю сортировку и подсчёт фасетов после отбора кандидатов.',
        leftLabel: 'Почему это быстро',
        leftVal: 'Не занимает JVM Heap (в отличие от устаревшего fielddata) и последовательно сканируется через Page Cache ядра.',
        rightLabel: 'Когда отключать',
        rightVal: 'Для полей, по которым никогда не фильтруют и не сортируют (например, длинный JSON или URL картинки), doc_values: false экономит диск.'
      }
    };

    const inspector = rootEl.querySelector('#searchPipeInspector');
    const svgNodes = rootEl.querySelectorAll('#searchPipeWidget .svg-node');

    function selectPipe(key) {
      const data = pipeDetails[key] || pipeDetails.analyzer;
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
      node.addEventListener('click', () => selectPipe(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectPipe(node.dataset.node);
        }
      });
    });
    selectPipe('analyzer');

    /* 2. BM25 Interactive Lab */
    const presets = {
      sku: { tf: 2, len: 6, df: 20, b: 75 },
      rare: { tf: 1, len: 8, df: 1, b: 75 },
      stop: { tf: 4, len: 10, df: 400, b: 75 },
      spam: { tf: 14, len: 34, df: 30, b: 75 }
    };

    const tfInput = rootEl.querySelector('#bmTfInput');
    const lenInput = rootEl.querySelector('#bmLenInput');
    const dfInput = rootEl.querySelector('#bmDfInput');
    const bInput = rootEl.querySelector('#bmBInput');

    const tfVal = rootEl.querySelector('#bmTfVal');
    const lenVal = rootEl.querySelector('#bmLenVal');
    const dfVal = rootEl.querySelector('#bmDfVal');
    const bVal = rootEl.querySelector('#bmBVal');

    const idfOut = rootEl.querySelector('#bmIdfOut');
    const idfHint = rootEl.querySelector('#bmIdfHint');
    const scoreAOut = rootEl.querySelector('#bmScoreA');
    const scoreAHint = rootEl.querySelector('#bmScoreAHint');
    const scoreBOut = rootEl.querySelector('#bmScoreB');
    const scoreBHint = rootEl.querySelector('#bmScoreBHint');
    const barsEl = rootEl.querySelector('#bm25Bars');
    const verdictEl = rootEl.querySelector('#bm25Verdict');
    const presetBtns = rootEl.querySelectorAll('#bm25Presets .preset-btn');

    function calcBm25(tf, lenRatio, idf, k1, b) {
      const denom = tf + k1 * (1 - b + b * lenRatio);
      return idf * ((tf * (k1 + 1)) / Math.max(0.0001, denom));
    }

    function updateBm25() {
      const tf = Number(tfInput.value);
      const lenRatio = Number(lenInput.value) / 10; // 0.2 .. 4.0
      const dfPromille = Number(dfInput.value); // 1..600 out of 1000 => 0.1% .. 60%
      const b = Number(bInput.value) / 100;
      const k1 = 1.2;

      const N = 100000;
      const df = Math.max(5, Math.round((dfPromille / 1000) * N));
      const dfPct = (dfPromille / 10).toFixed(1);

      tfVal.textContent = `${tf} ${pluralRu(tf, ['раз', 'раза', 'раз'])}`;
      lenVal.textContent = `${lenRatio.toFixed(1)}× avgdl`;
      dfVal.textContent = `${dfPct}%`;
      bVal.textContent = b.toFixed(2);

      // Lucene BM25 IDF
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const scoreA = calcBm25(tf, lenRatio, idf, k1, b);
      // Reference Document B: long SEO spam (tf=12, lenRatio=3.0)
      const scoreB = calcBm25(12, 3.0, idf, k1, b);
      // Naive TF-IDF comparison (linear tf without length norm)
      const tfFactorA = (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * lenRatio));
      const tfFactorB = (12 * (k1 + 1)) / (12 + k1 * (1 - b + b * 3.0));

      idfOut.textContent = idf.toFixed(2);
      idfHint.textContent =
        idf > 5
          ? 'Очень редкий термин — даёт максимальный вес'
          : idf > 2
          ? 'Хороший информативный термин'
          : 'Слишком частое слово — слабо различает документы';

      scoreAOut.textContent = scoreA.toFixed(2);
      scoreAHint.textContent = `Насыщение TF = ${tfFactorA.toFixed(2)} (потолок ${(k1 + 1).toFixed(1)})`;

      scoreBOut.textContent = scoreB.toFixed(2);
      scoreBHint.textContent = `tf=12, длина 3.0× → TF-фактор ${tfFactorB.toFixed(2)}`;

      const maxBar = Math.max(scoreA, scoreB, 10);
      const rows = [
        { name: 'Документ A (ваш)', val: scoreA, pct: Math.min(100, Math.round((scoreA / maxBar) * 100)), cls: scoreA >= scoreB ? 'bar-fill-ok' : 'bar-fill-warn' },
        { name: 'Документ B (SEO-спам)', val: scoreB, pct: Math.min(100, Math.round((scoreB / maxBar) * 100)), cls: scoreB > scoreA ? 'bar-fill-bad' : 'bar-fill-warn' }
      ];

      barsEl.innerHTML = rows
        .map((r) => `
          <div class="bar-row">
            <strong>${r.name}</strong>
            <div class="bar-track"><div class="bar-fill ${r.cls}" style="width: ${r.pct}%"></div></div>
            <span class="mono" style="text-align: right; color: var(--text-secondary);">score ${r.val.toFixed(2)}</span>
          </div>
        `)
        .join('');

      let verdict = '';
      if (idf < 1.2) {
        verdict = `Слово встречается в <strong>${dfPct}%</strong> всех документов, поэтому его IDF упал до <strong>${idf.toFixed(2)}</strong>. В многословном запросе BM25 автоматически приглушит это слово и отдаст приоритет более редким терминам (например, бренду или модели).`;
      } else if (b < 0.25) {
        verdict = `Вы ослабили штраф за длину (<code>b = ${b.toFixed(2)}</code>): теперь длинный SEO-текст с 12 повторами (${scoreB.toFixed(2)}) легко перебивает короткий точный документ (${scoreA.toFixed(2)}). Для заголовков товаров <code>b</code> обычно держат в районе 0.6–0.85.`;
      } else if (scoreA > scoreB) {
        verdict = `<strong>Документ A побеждает SEO-спам</strong> (${scoreA.toFixed(2)} против ${scoreB.toFixed(2)}): хотя в документе B слово повторено 12 раз, насыщение <code>k1 = 1.2</code> не даёт линейного бонуса, а штраф длины <code>b = ${b.toFixed(2)}</code> наказывает раздутый текст.`;
      } else {
        verdict = `<strong>Документ B пока выше</strong> (${scoreB.toFixed(2)} против ${scoreA.toFixed(2)}): при относительной длине ${lenRatio.toFixed(1)}× и <code>tf = ${tf}</code> документ A слишком длинный или слабый по вхождениям. Попробуйте сократить длину документа A или усилить <code>b</code>.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [tfInput, lenInput, dfInput, bInput].forEach((el) => {
      el.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateBm25();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tfInput.value = p.tf;
        lenInput.value = p.len;
        dfInput.value = p.df;
        bInput.value = p.b;
        updateBm25();
      });
    });
    updateBm25();

    /* 3. Tabs */
    const tabBtns = rootEl.querySelectorAll('#searchStructTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#searchStructTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#searchTraps .accordion-item').forEach((item) => {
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
        q: '1. Почему в формуле BM25 параметр насыщения k1 ≈ 1.2 делает «набивку ключевыми словами» (повторение слова 30 раз в описании) почти бесполезной?',
        options: [
          'Потому что BM25 обнуляет вес любого слова, встретившегося больше 3 раз.',
          'Потому что дробь с tf в числителе и знаменателе асимптотически стремится к потолку (k1 + 1), и после 3–5 повторений каждое новое вхождение даёт пренебрежимо малый прирост.',
          'Потому что индекс сохраняет максимум 2 вхождения слова в документе.',
          'Потому что k1 отключает вычисление IDF для длинных документов.'
        ],
        answer: 1,
        explanation: 'Нелинейное насыщение tf/(tf + k1...) — главное отличие BM25 от наивного TF-IDF: 20 повторов слова не дают веса в 20 раз выше одного точного упоминания.'
      },
      {
        q: '2. Почему встроенный PostgreSQL FTS (tsvector + GIN + ts_rank) начинает тормозить на популярных запросах, которые совпадают с 500 000 товаров, даже если запрошен LIMIT 20?',
        options: [
          'Потому что GIN-индекс в Postgres не хранит глобальный IDF и Block-Max WAND: чтобы выбрать top-20 по ts_rank, движку приходится вычитать и просчитать все 500 000 совпавших строк из таблицы.',
          'Потому что PostgreSQL не умеет применять LIMIT вместе с оператором @@.',
          'Потому что tsvector работает только для английского языка.',
          'Потому что GIN-индексы всегда хранятся вне буферного пула.'
        ],
        answer: 0,
        explanation: 'Отсутствие Block-Max WAND и хранения норм/статистики внутри индекса вынуждает Postgres оценивать ранг для всех кандидатов до сортировки.'
      },
      {
        q: '3. Зачем в Lucene/Elasticsearch помимо инвертированного индекса для каждого сегмента строится колоночная структура Doc Values?',
        options: [
          'Для ускорения нечёткого поиска по опечаткам через автомат Левенштейна.',
          'Для хранения исходного JSON документа на случай сбоя диска.',
          'Для быстрой сортировки, диапазонных фильтров и подсчёта фасетов (брендов, категорий, цен) по найденным DocID без загрузки инвертированного индекса в JVM Heap.',
          'Для сжатия posting lists с помощью Roaring Bitmaps.'
        ],
        answer: 2,
        explanation: 'Инвертированный индекс отображает «слово → DocID», а сортировка и фасеты требуют обратного направления «DocID → значение поля», которое лежит в колоночных Doc Values.'
      },
      {
        q: '4. Пользователь ищет в каталоге «щетка для одежды», но товар «Щётка для чистки пальто» не находится. Как правильно исправить проблему на стороне анализатора?',
        options: [
          'Включить leading wildcard *етка* для всех запросов пользователей.',
          'Увеличить параметр fuzziness до 3 на каждом слове.',
          'Отключить стемминг и перейти на поиск через LIKE.',
          'Добавить в анализатор Character Filter (mapping), приводящий «ё» к «е» (и «Ё» к «Е») одинаково при индексации и при поиске.'
        ],
        answer: 3,
        explanation: 'Нормализация «ё → е» в char_filter решает проблему детерминированно, без штрафа за нечёткий поиск и без потери точности.'
      },
      {
        q: '5. Как алгоритм Block-Max WAND ускоряет поиск top-20 результатов по популярному многословному запросу?',
        options: [
          'Хранит максимальный возможный вклад (impact) каждого блока posting list и перепрыгивает целые блоки документов, которые математически не могут обойти текущий 20-й результат.',
          'Останавливает поиск после проверки первых 20 документов в первом сегменте.',
          'Заранее кэширует все возможные комбинации слов в Redis.',
          'Отбрасывает самое длинное слово в запросе пользователя.'
        ],
        answer: 0,
        explanation: 'Block-Max WAND гарантирует математически точный top-K, избегая полного прохода по миллионным posting lists.'
      },
      {
        q: '6. После создания нового товара в админке (запись в PostgreSQL + отправка в Elasticsearch) автотест через 100 мс делает поиск в Elastic и не находит товар. В чём наиболее вероятная причина?',
        options: [
          'Elasticsearch потерял пакет по TCP.',
          'Не сработал фоновый merge больших сегментов, который запускается раз в сутки.',
          'Документ попал в буфер памяти и translog, но ещё не прошёл refresh (по умолчанию раз в 1 секунду), создающий доступный для поиска сегмент.',
          'Формула BM25 дала новому документу отрицательный score.'
        ],
        answer: 2,
        explanation: 'Lucene обеспечивает near real-time видимость через периодический refresh. Для тестов допустим явный refresh, но в продакшене на каждой записи вызывать его нельзя.'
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
