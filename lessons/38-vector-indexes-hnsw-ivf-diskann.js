window.DB_LESSONS['38-vector-indexes-hnsw-ivf-diskann'] = {
  lead: 'Точный поиск ближайших соседей по 10 миллионам эмбеддингов размерности 1536 требует пересчитать 15 миллиардов умножений на каждый запрос. Разбираем, как работают приближённые индексы IVF, HNSW и DiskANN, сколько памяти экономит квантизация и почему обычный фильтр WHERE способен обнулить выдачу.',
  html: `
    <section class="lesson-section">
      <h2 id="curse-of-dimensionality">Почему B-Tree бесполезен для векторов, а Flat-поиск упирается в память</h2>
      <p>Эмбеддинг документа или картинки — это массив из 384, 768, 1536 или 3072 чисел с плавающей точкой (<code>float32</code>). Один вектор размерности 1536 весит 6 КБ. Десять миллионов таких векторов занимают 60 ГБ сырых чисел ещё до создания какого-либо индекса.</p>
      <p>Классический B-Tree работает с одномерным порядком, а R-Tree и KD-Tree деградируют уже после 15–20 измерений: в пространстве из 1536 координат почти все точки оказываются примерно на одинаковом расстоянии друг от друга (проклятие размерности), и дерево вынуждено обходить почти все ветви. Точный линейный перебор (Flat / Exact kNN) гарантирует 100% полноту (Recall@10 = 1.0), но чтение 60 ГБ из RAM даже при пропускной способности 50 ГБ/с занимает больше секунды на один запрос.</p>
      <p>Выход — алгоритмы <strong>ANN (Approximate Nearest Neighbor)</strong>: мы сознательно меняем 100% точность на 95–99% Recall@10, но сокращаем число проверяемых векторов в тысячу раз и получаем задержку 3–15 мс. Перед выбором индекса всегда фиксируют метрику близости: <strong>Cosine</strong> (угол между векторами, инвариантен к длине), <strong>Dot Product</strong> (скалярное произведение, эквивалентно косинусу для L2-нормализованных векторов и считается быстрее) или <strong>L2 / Euclidean</strong> (расстояние в пространстве).</p>

      <div class="widget-card" id="vectorArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Три семейства векторных индексов и конвейер гибридного поиска</div>
            <div class="widget-subtitle">Кликните по любому узлу, чтобы увидеть структуру в памяти/на диске и цену по RAM</div>
          </div>
          <span class="badge badge-cobalt">ANN Internals</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Сравнение IVF, HNSW, DiskANN и этапа квантизации с переранжированием">
              <defs>
                <marker id="vecArrow38" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="160" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="26" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">ЗАПРОС</text>

              <rect x="192" y="14" width="326" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="206" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">ИНДЕКС (Кандидаты)</text>

              <rect x="536" y="14" width="230" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="550" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">ТОЧНЫЙ РАНГ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="160" y1="96" x2="208" y2="76" marker-end="url(#vecArrow38)" />
                <line class="svg-arrow" x1="160" y1="136" x2="208" y2="144" marker-end="url(#vecArrow38)" />
                <line class="svg-arrow" x1="160" y1="176" x2="208" y2="212" marker-end="url(#vecArrow38)" />
                <line class="svg-arrow" x1="504" y1="76" x2="552" y2="96" marker-end="url(#vecArrow38)" />
                <line class="svg-arrow" x1="504" y1="144" x2="552" y2="112" marker-end="url(#vecArrow38)" />
                <line class="svg-arrow" x1="504" y1="212" x2="552" y2="196" marker-end="url(#vecArrow38)" />
              </g>

              <g class="svg-node" data-node="query" tabindex="0">
                <rect x="28" y="76" width="132" height="122" rx="10" />
                <text class="node-label" x="94" y="122" text-anchor="middle">Query Vector</text>
                <text class="node-sub" x="94" y="142" text-anchor="middle">1536 × float32</text>
                <text class="node-sub" x="94" y="158" text-anchor="middle">+ WHERE filter</text>
              </g>

              <g class="svg-node" data-node="ivf" tabindex="0">
                <rect x="210" y="48" width="294" height="54" rx="10" />
                <text class="node-label" x="357" y="72" text-anchor="middle">IVF (Inverted File / Кластеры)</text>
                <text class="node-sub" x="357" y="90" text-anchor="middle">k-means центроиды · nlist / nprobe</text>
              </g>

              <g class="svg-node active" data-node="hnsw" tabindex="0">
                <rect x="210" y="116" width="294" height="54" rx="10" />
                <text class="node-label" x="357" y="140" text-anchor="middle">HNSW (Многослойный граф)</text>
                <text class="node-sub" x="357" y="158" text-anchor="middle">RAM-first · M / ef_construction / ef_search</text>
              </g>

              <g class="svg-node" data-node="diskann" tabindex="0">
                <rect x="210" y="184" width="294" height="54" rx="10" />
                <text class="node-label" x="357" y="208" text-anchor="middle">DiskANN / Vamana (NVMe SSD)</text>
                <text class="node-sub" x="357" y="226" text-anchor="middle">сжатые коды в RAM + граф на диске</text>
              </g>

              <g class="svg-node" data-node="rescore" tabindex="0">
                <rect x="554" y="64" width="196" height="72" rx="10" />
                <text class="node-label" x="652" y="94" text-anchor="middle">Oversampling &amp; Rescore</text>
                <text class="node-sub" x="652" y="114" text-anchor="middle">top-100 (int8/1-bit) → top-10 FP32</text>
              </g>

              <g class="svg-node" data-node="hybrid" tabindex="0">
                <rect x="554" y="160" width="196" height="72" rx="10" />
                <text class="node-label" x="652" y="190" text-anchor="middle">Hybrid Search (BM25 + ANN)</text>
                <text class="node-sub" x="652" y="210" text-anchor="middle">RRF слияние + cross-encoder</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="vectorInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="ivf-hnsw-diskann">IVF против HNSW против DiskANN: механика и цена</h2>
      <p><strong>IVF (Inverted File Index)</strong> делит пространство на <code>nlist</code> кластеров алгоритмом k-means (обычно корень из числа векторов, например 4000 кластеров для 16M записей). При запросе база находит <code>nprobe</code> ближайших центроидов и перебирает только векторы внутри этих корзин. Плюс IVF — быстрое построение и минимальные накладные расходы памяти. Минус — низкий Recall на границах кластеров и чувствительность к перекосу данных после массовых вставок без переобучения центроидов.</p>
      <p><strong>HNSW (Hierarchical Navigable Small World)</strong> — индустриальный стандарт последних лет. Представьте многоуровневый skip-list, но в виде графа: верхние слои содержат редкие вершины с длинными прыжками через всё пространство, а нижний слой — плотный граф всех точек. Параметр <code>M</code> (обычно 16–32) задаёт число рёбер на вершину, <code>ef_construction</code> — качество графа при сборке, а <code>ef_search</code> — глубину очереди кандидатов при запросе. HNSW даёт 96–99% Recall за единицы миллисекунд, но требует держать граф и векторы в оперативной памяти. Как только HNSW выпадает из RAM на диск, случайные прыжки по рёбрам превращаются в шторм random IOPS.</p>
      <p><strong>DiskANN (алгоритм Vamana от Microsoft Research)</strong> создан специально под быстрый NVMe SSD. Вместо иерархии слоёв он строит однослойный граф с ограниченным диаметром, причём каждый узел на диске хранит рядом и полный вектор, и список соседей (чтобы прочитать всё за один блок NVMe). В оперативной памяти держат лишь сильно сжатые коды (Product Quantization или бинарную квантизацию — 5–15% от исходного объёма). В 2024–2026 годах этот подход стал мейнстримом благодаря <code>pgvectorscale</code> (StreamingDiskANN) и дисковым режимам Qdrant/Milvus.</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Индекс</th>
              <th>Расход RAM (10M × 1536d)</th>
              <th>Скорость сборки</th>
              <th>p99 поиска</th>
              <th>Recall@10</th>
              <th>Когда выбирать</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Flat (Exact)</strong></td>
              <td class="mono">60 ГБ (или с диска)</td>
              <td class="mono">0 сек (нет индекса)</td>
              <td class="mono">400–2500 мс</td>
              <td class="mono">100%</td>
              <td>До 50–100 тыс. векторов или внутри узкого фильтра.</td>
            </tr>
            <tr>
              <td><strong>IVF-Flat / IVF-PQ</strong></td>
              <td class="mono">62 ГБ (Flat) / 4–8 ГБ (PQ)</td>
              <td class="mono">Быстрая (минуты)</td>
              <td class="mono">10–40 мс</td>
              <td class="mono">85–95%</td>
              <td>Стабильные датасеты с ограниченным бюджетом сборки.</td>
            </tr>
            <tr>
              <td><strong>HNSW (FP32)</strong></td>
              <td class="mono">~75–95 ГБ</td>
              <td class="mono">Медленная (десятки минут)</td>
              <td class="mono">2–10 мс</td>
              <td class="mono">96–99%</td>
              <td>Когда RAM хватает, нужны минимальная задержка и высокий recall.</td>
            </tr>
            <tr>
              <td><strong>HNSW + SQ8 / BQ</strong></td>
              <td class="mono">~20–30 ГБ (SQ8) / ~5–12 ГБ (BQ)</td>
              <td class="mono">Средняя–медленная</td>
              <td class="mono">2–12 мс</td>
              <td class="mono">93–98% (с rescore)</td>
              <td>Золотой стандарт 2026: экономия RAM в 4–16× почти без потери точности.</td>
            </tr>
            <tr>
              <td><strong>DiskANN / Vamana</strong></td>
              <td class="mono">~6–14 ГБ RAM + NVMe</td>
              <td class="mono">Средняя</td>
              <td class="mono">8–25 мс</td>
              <td class="mono">94–98%</td>
              <td>Десятки и сотни миллионов векторов, когда RAM стоит дороже NVMe.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quantization-math">Квантизация: как ужать 60 ГБ векторов до 4–15 ГБ без потери смысла</h2>
      <p>Держать все эмбеддинги в 32-битных float в оперативной памяти — самая частая статья перерасхода в AI-системах. Современные модели эмбеддингов избыточны по точности, поэтому применяют три уровня сжатия:</p>
      <ul>
        <li><strong>Half-precision (FP16 / BF16):</strong> сокращает объём ровно в 2 раза с потерей Recall меньше 0.1%. Почти бесплатный шаг по умолчанию.</li>
        <li><strong>Scalar Quantization (SQ8 / int8):</strong> переводит каждое значение из 4 байт в 1 байт (0..255) по статистике распределения. Память падает в 4 раза, а SIMD-инструкции CPU считают расстояния по целым числам быстрее. При пересчёте top-50 кандидатов по исходным FP16/FP32 с диска (<strong>oversampling + rescoring</strong>) итоговый Recall возвращается к 97–99%.</li>
        <li><strong>Binary Quantization (BQ, 1 bit):</strong> заменяет каждую координату знаком (0 или 1) — сжатие в 32 раза! Расстояние превращается в побитовый <code>XOR + POPCNT</code>, который процессор считает за наносекунды. Работает хорошо на длинных эмбеддингах (от 1024–1536 измерений, например OpenAI text-embedding-3 или Cohere), но требует oversampling 4–10× и обязательного rescoring по полным векторам.</li>
        <li><strong>Product Quantization (PQ):</strong> режет вектор на подвекторы (например, 96 кусков по 16 чисел) и заменяет каждый кусок 1-байтовым номером ближайшего центроида из кодовой книги. Даёт сжатие в 16–64× и лежит в основе DiskANN.</li>
      </ul>
    </section>

    <section class="lesson-section">
      <h2 id="vector-calculator">Калькулятор памяти, квантизации и фильтрации ANN</h2>
      <p>Проверьте, сколько реальной оперативной памяти съест ваш векторный индекс, и посмотрите, что происходит с полнотой и стратегией поиска, когда пользователь добавляет строгий фильтр <code>WHERE tenant_id = 42 AND status = 'published'</code>.</p>

      <div class="widget-card" id="vectorCalcWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор памяти HNSW / DiskANN и селективности фильтра</div>
            <div class="widget-subtitle">Оценка RAM под векторы + рёбра графа, выбор квантизации и стратегия WHERE</div>
          </div>
          <span class="badge badge-accent">Vector Sizing Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="vecPresets">
            <button type="button" class="preset-btn active" data-preset="rag1m">RAG стартап (1M × 1536d)</button>
            <button type="button" class="preset-btn" data-preset="ecom10m">Каталог 10M × 768d + фильтр</button>
            <button type="button" class="preset-btn" data-preset="corp50m">Корп. база 50M × 1536d</button>
            <button type="button" class="preset-btn" data-preset="narrow">Узкий тенант (селективность 1%)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Количество векторов (млн)</span>
                <span class="calc-field-val" id="vecCountVal">1.0 млн</span>
              </span>
              <input type="range" id="vecCountInput" min="1" max="1000" step="1" value="10" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Размерность эмбеддинга (dims)</span>
                <span class="calc-field-val" id="vecDimVal">1536</span>
              </span>
              <input type="range" id="vecDimInput" min="0" max="3" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Квантизация в памяти</span>
                <span class="calc-field-val" id="vecQuantVal">SQ8 (int8, 4×)</span>
              </span>
              <input type="range" id="vecQuantInput" min="0" max="3" step="1" value="2" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля строк, проходящих WHERE (селективность)</span>
                <span class="calc-field-val" id="vecSelectivityVal">25%</span>
              </span>
              <input type="range" id="vecSelectivityInput" min="1" max="100" step="1" value="25" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Сырые векторы (FP32)</div>
              <div class="metric-value" id="vecRawRam">6.0 ГБ</div>
              <div class="metric-hint" id="vecRawHint">На диске без графа</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">HNSW в RAM (с квантизацией)</div>
              <div class="metric-value" id="vecHnswRam">1.8 ГБ</div>
              <div class="metric-hint" id="vecHnswHint">Векторы + рёбра M=16</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">DiskANN в RAM (+ NVMe)</div>
              <div class="metric-value" id="vecDiskAnnRam">0.8 ГБ</div>
              <div class="metric-hint" id="vecDiskAnnHint">Сжатые коды в RAM</div>
            </div>
          </div>

          <div class="bar-rows" id="vecIndexBars"></div>
          <div class="calc-verdict" id="vecVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="filtering-and-hybrid">Почему WHERE ломает векторный поиск и зачем нужен Hybrid RRF</h2>
      <p>В реальном продукте почти никогда не ищут «10 самых похожих чанков во всей базе». Всегда есть фильтр: <code>WHERE org_id = 17 AND role_level &lt;= 2 AND deleted_at IS NULL</code>. Совместить графовый обход HNSW со скалярным фильтром сложно:</p>
      <ul>
        <li><strong>Post-filtering (сначала ANN, потом WHERE):</strong> база берет top-20 по вектору, а затем фильтр выкидывает 19 чужих записей. Пользователь получает 1 результат вместо 10 — классическая ошибка ранних версий pgvector.</li>
        <li><strong>Pre-filtering (сначала WHERE, потом поиск):</strong> если фильтр оставил 5 000 строк из 10 млн (селективность 0.05%), точный перебор по этим 5 000 строкам быстрее и точнее любого графа. Если же фильтр оставил 30% базы (3 млн строк), линейный перебор снова умирает.</li>
        <li><strong>Filtered Graph Traversal / Iterative Scan (Qdrant, ACORN, pgvector 0.8+):</strong> во время обхода графа движок проверяет битовую маску фильтра и при недостатке кандидатов динамически расширяет поиск (iterative scan) либо строит дополнительные короткие рёбра между узлами одного тенанта (как в Qdrant payload index).</li>
      </ul>
      <p>Вторая реальность RAG: чистый векторный поиск плохо находит точные артикулы (<code>SKU-48291-B</code>), номера договоров и редкие аббревиатуры. Поэтому в продакшене почти всегда используют <strong>гибридный поиск</strong>: параллельно запускают полнотекстовый BM25 и векторный ANN, а два списка рангов склеивают формулой <strong>Reciprocal Rank Fusion (RRF)</strong>: <code>score = 1/(k + rank_bm25) + 1/(k + rank_vec)</code> с константой <code>k = 60</code>. После этого top-30 кандидатов можно прогнать через лёгкий cross-encoder реранкер.</p>
    </section>

    <section class="lesson-section">
      <h2 id="vector-traps">Четыре ловушки векторных индексов в продакшене</h2>
      <p>Раскройте каждый пункт, чтобы проверить свой будущий AI-поиск до запуска в бой.</p>

      <div class="accordion-list" id="vectorTrapsAcc">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Binary Quantization на коротких векторах без rescoring</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Бинарная квантизация сжимает память в 32 раза, но на коротких эмбеддингах (384 измерения) теряет слишком много информации — Recall падает до 60–75%. BQ уверенно работает на размерностях от 1024–1536 и строго в паре с oversampling (например, взять 50–100 кандидатов по 1-битным кодам и пересчитать их по полным векторам с NVMe).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Путаница между Cosine, Dot Product и L2</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если модель обучена под косинусное сходство, а индекс создан под <code>L2</code> на ненормализованных векторах, длинные векторы искажают порядок выдачи. Проверьте, возвращает ли модель L2-нормализованные векторы (длина = 1.0): если да, то <code>Dot Product</code> даёт тот же порядок, что и <code>Cosine</code>, но без лишнего деления на нормы.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Деградация HNSW после тысяч DELETE и UPDATE</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Удаление вершины из графа HNSW не может просто стереть её — порвутся маршруты к другим узлам. Большинство движков помечают вершину флагом tombstones (soft delete). После переиндексации 30–50% базы граф зарастает «мёртвыми» узлами: задержка растёт, а Recall падает, пока не пройдёт пересборка сегмента или <code>REINDEX CONCURRENTLY</code>.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Недооценка памяти при сборке индекса HNSW</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Построение HNSW в PostgreSQL (<code>pgvector</code>) зависит от <code>maintenance_work_mem</code>. Если индекс весит 12 ГБ, а <code>maintenance_work_mem</code> оставили по умолчанию 64 МБ, сборка вылетает на диск и вместо 8 минут тянется 6 часов, забивая IOPS всего сервера.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев по векторным индексам</h2>
      <p>Проверьте, сможете ли вы рассчитать память, выбрать квантизацию и починить фильтрацию без потери качества поиска.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: расчёт бюджета памяти под ваш RAG</div>
        <p>Оцените объём корпоративной базы знаний или каталога в вашем проекте: число чанков, модель эмбеддингов (размерность) и главные фильтры <code>WHERE</code> (тенант, права доступа, язык). Запишите в заметки, сколько ГБ займёт HNSW в FP32, сколько — с SQ8, и какую селективность даёт ваш самый частый фильтр. Это сразу покажет, нужен ли вам DiskANN или хватит квантизованного HNSW в RAM.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Yu. Malkov &amp; D. Yashunin — «Efficient and Robust Approximate Nearest Neighbor Search Using HNSW» (IEEE TPAMI, 2018)</strong> — оригинальная статья по многослойному графу HNSW и параметрам <code>M</code>, <code>efConstruction</code>, <code>efSearch</code>.</li>
        <li><strong>Suhas Jayaram Subramanya et al. — «DiskANN: Fast Accurate Billion-point Nearest Neighbor Search on a Single Node» (NeurIPS 2019)</strong> — алгоритм Vamana и совмещение сжатых кодов в RAM с графом на NVMe SSD.</li>
        <li><strong>Qdrant &amp; Timescale (pgvectorscale) Quantization Benchmarks</strong> — практические замеры Scalar/Binary/SBQ квантизации, oversampling и фильтрованного поиска.</li>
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

    /* 1. Interactive Vector Architecture Diagram */
    const vecNodesInfo = {
      query: {
        title: 'Вектор запроса и скалярный фильтр',
        badge: 'Embedding + WHERE',
        desc: 'Текст пользователя превращается в вектор размерности 384–3072. Почти всегда рядом идут бизнес-фильтры (tenant_id, права доступа, дата, наличие товара), которые радикально меняют план выполнения.',
        leftLabel: 'Нормализация',
        leftVal: 'Если векторы L2-нормализованы заранее, Dot Product заменяет Cosine без лишних вычислений корня.',
        rightLabel: 'Главная сложность',
        rightVal: 'Узкий фильтр (0.1% таблицы) лучше отрабатывать точным перебором после B-Tree, а широкий (30%) — через фильтрованный обход графа.'
      },
      ivf: {
        title: 'IVF (Inverted File / кластеры k-means)',
        badge: 'nlist · nprobe',
        desc: 'Пространство режется на k кластеров. Запрос сравнивается с центроидами, после чего сканируются только nprobe ближайших корзин.',
        leftLabel: 'Сильная сторона',
        leftVal: 'Низкий расход RAM поверх самих векторов и быстрая сборка индекса.',
        rightLabel: 'Слабая сторона',
        rightVal: 'Сдвиг распределения данных при массовых вставках ухудшает баланс корзин и требует переобучения центроидов.'
      },
      hnsw: {
        title: 'HNSW (Hierarchical Navigable Small World)',
        badge: 'RAM-first граф',
        desc: 'Многослойный граф, где поиск стартует с разреженного верхнего слоя и жадно спускается к плотному нижнему. Очередь кандидатов ef_search задаёт баланс между Recall и скоростью.',
        leftLabel: 'Сколько ест граф',
        leftVal: 'При M=16 на каждый вектор хранится ~150–250 байт рёбер плюс сам вектор (6 КБ для 1536d FP32, 1.5 КБ для SQ8).',
        rightLabel: 'Опасность свопа',
        rightVal: 'Если HNSW не влезает в RAM, каждый шаг по графу вызывает случайное чтение с диска и latency взлетает с 4 мс до 200+ мс.'
      },
      diskann: {
        title: 'DiskANN / Vamana (граф на NVMe SSD)',
        badge: 'RAM 10% + NVMe',
        desc: 'В памяти лежат только сжатые коды (PQ или бинарные), а сам однослойный граф вместе с полными векторами хранится на быстром локальном NVMe SSD так, чтобы соседние данные читались одним блоком.',
        leftLabel: 'Экономия бюджета',
        leftVal: 'Позволяет обслуживать 50–100M векторов на сервере с 32–64 ГБ RAM вместо кластера на 512 ГБ RAM.',
        rightLabel: 'Требование к железу',
        rightVal: 'Нужен быстрый локальный NVMe SSD с низким random read latency; на дешёвом сетевом диске с лимитом 3000 IOPS DiskANN заметно тормозит.'
      },
      rescore: {
        title: 'Oversampling и Rescoring (двухэтапный поиск)',
        badge: 'SQ8 / BQ → FP32',
        desc: 'Индекс в RAM быстро отбирает с запасом top-50 или top-100 кандидатов по сжатым 8-битным или 1-битным векторам, а затем читает их исходные FP16/FP32 с диска и пересчитывает точные расстояния.',
        leftLabel: 'Что даёт',
        leftVal: 'Возвращает 97–99% Recall при экономии оперативной памяти в 4–16 раз.',
        rightLabel: 'Цена по I/O',
        rightVal: '50–100 случайных чтений с локального NVMe стоят всего 2–6 мс.'
      },
      hybrid: {
        title: 'Гибридный поиск: BM25 + ANN через RRF',
        badge: 'RRF (k=60)',
        desc: 'Векторы понимают синонимы («договор аренды» ≈ «контракт найма»), а BM25 точно ловит коды ошибок, артикулы и фамилии. RRF объединяет оба списка по позициям без сложной калибровки шкал.',
        leftLabel: 'Почему не сумма скоров',
        leftVal: 'BM25 не ограничен сверху (0..40+), а Cosine лежит в [-1..1]; RRF работает с рангами и не требует подбора весов под каждый домен.',
        rightLabel: 'Финальный штрих',
        rightVal: 'Cross-encoder реранкер на top-20 часто даёт больше прироста качества RAG, чем замена векторной БД.'
      }
    };

    const inspectorEl = rootEl.querySelector('#vectorInspector');
    const svgNodes = rootEl.querySelectorAll('#vectorArchWidget .svg-node');

    function selectVecNode(key) {
      const item = vecNodesInfo[key] || vecNodesInfo.hnsw;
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
      node.addEventListener('click', () => selectVecNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectVecNode(node.dataset.node);
        }
      });
    });
    selectVecNode('hnsw');

    /* 2. Vector Memory, Quantization & Filtering Calculator */
    const dimsList = [384, 768, 1536, 3072];
    const quantModes = [
      { label: 'FP32 (без сжатия, 1×)', bytesPerDim: 4, recallPenalty: 0 },
      { label: 'FP16 (halfvec, 2×)', bytesPerDim: 2, recallPenalty: 0.2 },
      { label: 'SQ8 (int8, 4×)', bytesPerDim: 1, recallPenalty: 1.2 },
      { label: 'Binary (1-bit + rescore, 32×)', bytesPerDim: 0.125, recallPenalty: 3.5 }
    ];

    const presets = {
      rag1m: { count: 10, dimIdx: 2, quantIdx: 2, sel: 25 },
      ecom10m: { count: 100, dimIdx: 1, quantIdx: 2, sel: 12 },
      corp50m: { count: 500, dimIdx: 2, quantIdx: 3, sel: 35 },
      narrow: { count: 50, dimIdx: 2, quantIdx: 1, sel: 1 }
    };

    const countInput = rootEl.querySelector('#vecCountInput');
    const dimInput = rootEl.querySelector('#vecDimInput');
    const quantInput = rootEl.querySelector('#vecQuantInput');
    const selInput = rootEl.querySelector('#vecSelectivityInput');

    const countVal = rootEl.querySelector('#vecCountVal');
    const dimVal = rootEl.querySelector('#vecDimVal');
    const quantVal = rootEl.querySelector('#vecQuantVal');
    const selVal = rootEl.querySelector('#vecSelectivityVal');

    const rawRamEl = rootEl.querySelector('#vecRawRam');
    const rawHintEl = rootEl.querySelector('#vecRawHint');
    const hnswRamEl = rootEl.querySelector('#vecHnswRam');
    const hnswHintEl = rootEl.querySelector('#vecHnswHint');
    const diskAnnRamEl = rootEl.querySelector('#vecDiskAnnRam');
    const diskAnnHintEl = rootEl.querySelector('#vecDiskAnnHint');
    const barsEl = rootEl.querySelector('#vecIndexBars');
    const verdictEl = rootEl.querySelector('#vecVerdict');
    const presetBtns = rootEl.querySelectorAll('#vecPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function fmtGb(gb) {
      if (gb < 1) return `${Math.max(10, Math.round(gb * 1024))} МБ`;
      if (gb >= 1024) return `${(gb / 1024).toFixed(2)} ТБ`;
      return `${gb.toFixed(1)} ГБ`;
    }

    function updateVecCalc() {
      const countM = Number(countInput.value) / 10; // 0.1M .. 100.0M
      const dims = dimsList[Number(dimInput.value)] || 1536;
      const qMode = quantModes[Number(quantInput.value)] || quantModes[2];
      const selPct = Number(selInput.value); // 1 .. 100

      countVal.textContent = countM < 1 ? `${Math.round(countM * 1000)}k` : `${countM.toFixed(1)} млн`;
      dimVal.textContent = String(dims);
      quantVal.textContent = qMode.label;
      selVal.textContent = `${selPct}%`;

      const vecCount = countM * 1_000_000;
      const rawBytes = vecCount * dims * 4;
      const rawGb = rawBytes / (1024 ** 3);

      // HNSW graph overhead: ~220 bytes per vector for M=16 + quantized vectors * 1.15 allocator overhead
      const hnswVecBytes = vecCount * dims * qMode.bytesPerDim;
      const hnswGraphBytes = vecCount * 220;
      const hnswGb = ((hnswVecBytes + hnswGraphBytes) * 1.15) / (1024 ** 3);

      // DiskANN RAM: ~1/16 to 1/12 of raw FP32 (PQ/SBQ codes) + small cache
      const diskAnnGb = Math.max(0.15, (rawGb * 0.11) + (countM * 0.04));

      rawRamEl.textContent = fmtGb(rawGb);
      rawHintEl.textContent = `${dims * 4} байт на 1 вектор`;
      hnswRamEl.textContent = fmtGb(hnswGb);
      hnswHintEl.textContent = `Векторы ${fmtGb(hnswVecBytes / (1024 ** 3))} + граф ${fmtGb(hnswGraphBytes / (1024 ** 3))}`;
      diskAnnRamEl.textContent = fmtGb(diskAnnGb);
      diskAnnHintEl.textContent = `Плюс ~${fmtGb(rawGb * 1.35)} на NVMe SSD`;

      const filteredRows = Math.round(vecCount * (selPct / 100));
      const bqTooShort = Number(quantInput.value) === 3 && dims < 1024;

      const flatScore = clamp(Math.round(filteredRows <= 50000 ? 95 : filteredRows <= 200000 ? 68 : 20), 10, 96);
      const hnswScore = clamp(
        Math.round(92 - (hnswGb > 64 ? 26 : hnswGb > 24 ? 10 : 0) - (selPct < 3 ? 18 : 0) - (bqTooShort ? 22 : 0)),
        18,
        96
      );
      const diskAnnScore = clamp(
        Math.round(62 + (rawGb > 20 ? 26 : 6) + (countM >= 10 ? 10 : -8) - (selPct < 2 ? 12 : 0)),
        20,
        96
      );
      const ivfScore = clamp(
        Math.round(64 - (selPct < 5 ? 16 : 0) - (countM > 30 ? 10 : 0)),
        20,
        82
      );

      const candidates = [
        { name: 'HNSW (в RAM)', score: hnswScore, tag: `${fmtGb(hnswGb)} RAM` },
        { name: 'DiskANN (NVMe)', score: diskAnnScore, tag: `${fmtGb(diskAnnGb)} RAM` },
        { name: 'IVF-Flat / PQ', score: ivfScore, tag: 'быстрая сборка' },
        { name: 'Exact Flat (после WHERE)', score: flatScore, tag: `${filteredRows < 1000 ? filteredRows : Math.round(filteredRows / 1000) + 'k'} строк` }
      ];

      barsEl.innerHTML = candidates
        .map((c) => {
          const fillClass = c.score >= 70 ? 'bar-fill-ok' : c.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${c.name}</strong>
              <div class="bar-track"><div class="bar-fill ${fillClass}" style="width: ${c.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${c.score}/100 · ${c.tag}</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (filteredRows <= 40000) {
        verdict = `После фильтра WHERE остаётся всего ~<strong>${filteredRows.toLocaleString('ru-RU')}</strong> записей. Обычный B-Tree по полям фильтра + точный линейный перебор (Flat) дадут 100% Recall быстрее и надёжнее, чем обход графа ANN.`;
      } else if (bqTooShort) {
        verdict = `Осторожно: <strong>Binary Quantization</strong> на размерности ${dims} сильно роняет Recall. Переключитесь на <strong>SQ8 (int8)</strong> — памяти всё равно нужно немного (${fmtGb((vecCount * dims + hnswGraphBytes) * 1.15 / (1024 ** 3))}), а точность сохранится.`;
      } else if (hnswGb > 48) {
        verdict = `HNSW даже с текущей квантизацией требует <strong>${fmtGb(hnswGb)} RAM</strong> — это дорогой сервер. Оптимальный ход — <strong>DiskANN / StreamingDiskANN</strong> на локальном NVMe (${fmtGb(diskAnnGb)} RAM) либо переход на SQ8/Binary + oversampling 5× с rescoring.`;
      } else {
        const filterNote =
          selPct < 10
            ? ` При узком фильтре (${selPct}%) обязательно включите iterative scan (pgvector 0.8+) или payload-индекс (Qdrant), иначе post-filtering обрежет выдачу.`
            : '';
        verdict = `Оптимальный выбор — <strong>HNSW (${qMode.label.split(' ')[0]})</strong>: индекс уверенно помещается в <strong>${fmtGb(hnswGb)} RAM</strong> и обеспечит p99 в пределах 3–12 мс.${filterNote}`;
      }

      verdictEl.innerHTML = verdict;
    }

    [countInput, dimInput, quantInput, selInput].forEach((inp) => {
      inp.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateVecCalc();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        countInput.value = p.count;
        dimInput.value = p.dimIdx;
        quantInput.value = p.quantIdx;
        selInput.value = p.sel;
        updateVecCalc();
      });
    });
    updateVecCalc();

    /* 3. Traps Accordion */
    rootEl.querySelectorAll('#vectorTrapsAcc .accordion-item').forEach((item) => {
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
        q: '1. В таблице 10 млн документов с векторами 1536 × float32. Пользователь ищет в рамках своей организации WHERE org_id = 512, где всего 1 800 документов. Какой план даст лучший Recall и latency?',
        options: [
          'B-Tree индекс по org_id (pre-filtering) + точный перебор расстояний по 1 800 строкам.',
          'Обойти глобальный HNSW для top-10 и затем отфильтровать по org_id.',
          'Построить IVF на 100 000 кластеров и задать nprobe = 1.',
          'Перевести векторы в бинарный вид без rescoring.'
        ],
        answer: 0,
        explanation: '1 800 векторов перебираются точно меньше чем за 2 мс с Recall 100%. Post-filtering поверх глобального HNSW при селективности 0.018% почти наверняка вернёт 0 результатов.'
      },
      {
        q: '2. Сервер имеет 32 ГБ RAM, а индекс HNSW на 15 млн векторов (1536d FP32) требует ~115 ГБ. Какие два инженерных хода снизят требования к RAM в 4–10 раз без потери качества выдачи?',
        options: [
          'Уменьшить параметр ef_search до 1.',
          'Заменить Cosine на L2 и отключить WAL.',
          'Применить квантизацию (SQ8 / Binary + oversampling/rescoring) или перейти на дисковый индекс DiskANN на локальном NVMe.',
          'Сжать таблицу на диске через gzip и убрать индекс.'
        ],
        answer: 2,
        explanation: 'SQ8 сжимает векторы в 4 раза, Binary — в 32 раза (с rescoring), а DiskANN держит в RAM лишь сжатые коды, вынося сам граф и полные векторы на быстрый NVMe.'
      },
      {
        q: '3. Почему в корпоративном поиске по документации и товарам чистый векторный поиск почти всегда дополняют BM25 через Reciprocal Rank Fusion (RRF)?',
        options: [
          'Потому что векторные индексы не поддерживают русский язык.',
          'Потому что плотные эмбеддинги хорошо ловят смысл и синонимы, но слабо находят точные артикулы, коды ошибок и редкие имена — их закрывает BM25.',
          'Потому что BM25 экономит оперативную память графа HNSW.',
          'Потому что RRF полностью заменяет необходимость строить индекс.'
        ],
        answer: 1,
        explanation: 'Эмбеддинги сглаживают редкие лексемы вроде «ERR_4092_X» или «SKU-8812». Гибрид BM25 + ANN через RRF объединяет точность лексического поиска и семантику.'
      },
      {
        q: '4. В RAG-сервисе внедрили Binary Quantization для эмбеддингов 1536d. Память упала в 20 раз, но пользователи жалуются, что верхние 3 ответа часто нерелевантны. Что забыли добавить в пайплайн?',
        options: [
          'Переключиться с косинусного расстояния на сортировку по id.',
          'Увеличить размерность векторов до 10 000.',
          'Убрать B-Tree индексы на метаданных.',
          'Oversampling (взять top-50/100 по 1-битным кодам) и Rescoring по исходным FP16/FP32 векторам.'
        ],
        answer: 3,
        explanation: '1-битный вектор слишком грубо различает близких кандидатов. Oversampling с последующим пересчётом top-K по полным векторам возвращает Recall к 95–98%.'
      },
      {
        q: '5. После шести месяцев ежедневного обновления и удаления документов HNSW-индекс стал отвечать в 3 раза медленнее, а качество выдачи просело. Какая физическая причина стоит за этим?',
        options: [
          'Накопление soft-deleted вершин (tombstones) в графе нарушает маршрутизацию рёбер и заставляет обходить «мёртвые» узлы до пересборки сегментов/REINDEX.',
          'Процессор перестал поддерживать AVX2 инструкции.',
          'Размерность сохранённых векторов со временем увеличилась.',
          'Квантизация SQ8 автоматически отключилась после 1 млн вставок.'
        ],
        answer: 0,
        explanation: 'В графе HNSW нельзя дёшево удалить узел без риска разорвать связность. Помеченные удалёнными узлы копят мусор, пока фоновая пересборка сегментов или REINDEX не восстановит граф.'
      },
      {
        q: '6. Какую роль играет параметр ef_search во время запроса к HNSW?',
        options: [
          'Задаёт максимальное число измерений в одном векторе.',
          'Управляет размером списка динамических кандидатов при обходе графа: выше ef_search — выше Recall, но выше latency и расход CPU.',
          'Определяет, сколько байт отводится под один float.',
          'Включает или выключает сжатие данных на NVMe.'
        ],
        answer: 1,
        explanation: 'ef_search — главная ручка времени запроса в HNSW: позволяет гибко балансировать между полнотой (Recall) и временем отклика без пересборки индекса.'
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
