window.DB_LESSONS['39-pgvector-vs-qdrant-milvus-pinecone'] = {
  lead: 'В 2023 году каждая AI-команда ставила отдельную векторную БД. К 2026 году индустрия отрезвела: с появлением pgvector 0.8 (iterative scans, halfvec, binary) и pgvectorscale (StreamingDiskANN) до 50 миллионов векторов уверенно живут внутри PostgreSQL. Разбираем, где побеждает Postgres, а где Qdrant, Milvus или Pinecone реально окупают свою сложность.',
  html: `
    <section class="lesson-section">
      <h2 id="rag-acl-problem">Главная проблема RAG в продакшене — не миллисекунды, а права доступа</h2>
      <p>На хакатоне RAG состоит из двух шагов: нарезать PDF на чанки и положить их в Pinecone или Qdrant. В настоящем продукте у каждого документа есть владелец, отдел, уровень секретности, срок жизни и статус удаления. Вчера сотрудник имел доступ к папке «Финансы», сегодня его перевели в другой департамент, а один договор вообще удалили по требованию юристов.</p>
      <p>Если документы и права доступа (ACL) лежат в PostgreSQL, а эмбеддинги уехали в отдельную векторную БД, у вас появляется <strong>распределённая синхронизация состояния</strong>. Любая задержка или ошибка в пайплайне означает утечку данных: LLM процитирует пользователю абзац из удалённого или чужого документа. Вторая головная боль — транзакционность: документ уже обновили в основной БД, а в векторной лежат старые чанки вместе с новыми.</p>
      <p>Именно поэтому первый вопрос архитектора при проектировании AI-поиска звучит так: <em>«Какая физическая причина мешает хранить векторы рядом с документами и правами в PostgreSQL?»</em> Кликните по элементам схемы ниже, чтобы сравнить одноконтурную и двухконтурную архитектуры RAG.</p>

      <div class="widget-card" id="ragAclWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Одноконтурный RAG (Postgres) против выделенной векторной БД</div>
            <div class="widget-subtitle">Кликните по любому блоку, чтобы увидеть цену по синхронизации ACL, транзакциям и масштабу</div>
          </div>
          <span class="badge badge-cobalt">RAG Architecture</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 258" role="img" aria-label="Сравнение RAG внутри PostgreSQL с pgvector/pgvectorscale и двухбазовой архитектуры с CDC и Qdrant/Milvus">
              <defs>
                <marker id="ragArrow39" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="752" height="106" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">КОНТУР 1: ВСЁ В POSTGRESQL (ДО ~10–50M ВЕКТОРОВ)</text>

              <rect x="14" y="136" width="752" height="108" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="156" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10" font-weight="700">КОНТУР 2: ВЫДЕЛЕННАЯ ВЕКТОРНАЯ БД (QDRANT / MILVUS / PINECONE)</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="210" y1="78" x2="254" y2="78" marker-end="url(#ragArrow39)" />
                <line class="svg-arrow" x1="504" y1="78" x2="548" y2="78" marker-end="url(#ragArrow39)" />
                <line class="svg-arrow" x1="196" y1="202" x2="236" y2="202" marker-end="url(#ragArrow39)" />
                <line class="svg-arrow" x1="406" y1="202" x2="444" y2="202" marker-end="url(#ragArrow39)" />
                <line class="svg-arrow" x1="600" y1="202" x2="632" y2="202" marker-end="url(#ragArrow39)" />
              </g>

              <g class="svg-node active" data-node="pgtx" tabindex="0">
                <rect x="28" y="48" width="182" height="60" rx="10" />
                <text class="node-label" x="119" y="74" text-anchor="middle">Единая транзакция</text>
                <text class="node-sub" x="119" y="92" text-anchor="middle">doc + ACL + vector</text>
              </g>

              <g class="svg-node" data-node="pgvec" tabindex="0">
                <rect x="256" y="48" width="248" height="60" rx="10" />
                <text class="node-label" x="380" y="74" text-anchor="middle">pgvector + pgvectorscale</text>
                <text class="node-sub" x="380" y="92" text-anchor="middle">HNSW / DiskANN + BM25 (ParadeDB)</text>
              </g>

              <g class="svg-node" data-node="pgrls" tabindex="0">
                <rect x="550" y="48" width="200" height="60" rx="10" />
                <text class="node-label" x="650" y="74" text-anchor="middle">JOIN / RLS без лага</text>
                <text class="node-sub" x="650" y="92" text-anchor="middle">0 мс рассинхрона прав</text>
              </g>

              <g class="svg-node" data-node="oltp" tabindex="0">
                <rect x="28" y="172" width="168" height="60" rx="10" />
                <text class="node-label" x="112" y="198" text-anchor="middle">OLTP (Postgres)</text>
                <text class="node-sub" x="112" y="216" text-anchor="middle">источник правды + ACL</text>
              </g>

              <g class="svg-node" data-node="sync" tabindex="0">
                <rect x="238" y="172" width="168" height="60" rx="10" />
                <text class="node-label" x="322" y="198" text-anchor="middle">Outbox / CDC Sync</text>
                <text class="node-sub" x="322" y="216" text-anchor="middle">дедуп + реиндекс ACL</text>
              </g>

              <g class="svg-node" data-node="qdrant" tabindex="0">
                <rect x="446" y="172" width="154" height="60" rx="10" />
                <text class="node-label" x="523" y="198" text-anchor="middle">Qdrant / Milvus</text>
                <text class="node-sub" x="523" y="216" text-anchor="middle">шарды · payload · Rust/C++</text>
              </g>

              <g class="svg-node" data-node="recheck" tabindex="0">
                <rect x="634" y="172" width="118" height="60" rx="10" />
                <text class="node-label" x="693" y="198" text-anchor="middle">ACL Check</text>
                <text class="node-sub" x="693" y="216" text-anchor="middle">сверка с OLTP</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="ragInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="contenders-anatomy">Анатомия четырёх игроков: от pgvector до Milvus и Pinecone</h2>
      <p><strong>pgvector + pgvectorscale (PostgreSQL).</strong> Сам <code>pgvector</code> 0.8 закрыл большинство ранних претензий: добавил <code>halfvec</code> (FP16), <code>bit</code> (бинарная квантизация), разреженные векторы <code>sparsevec</code> для SPLADE/BM25 и <strong>iterative index scans</strong>, которые не возвращают пустую выдачу при строгом <code>WHERE</code>. Сверху ставится открытое расширение <code>pgvectorscale</code> от команды Timescale с индексом <strong>StreamingDiskANN</strong> и статистической бинарной квантизацией (SBQ). На бенчмарке 50M векторов 768d на одном сервере с NVMe эта связка держит p95 около 15–25 мс при кратно меньшем счёте, чем облачный Pinecone, и при этом сохраняет полную транзакционность PostgreSQL.</p>
      <p><strong>Qdrant (Rust).</strong> Лучший выбор среди выделенных векторных БД среднего и крупного масштаба. Написан на Rust без пауз GC, хранит данные сегментами, умеет гибкую квантизацию (Scalar, Binary, Product) с хранением оригиналов на диске (mmap / on-disk payload) и отлично работает со сложными фильтрами по метаданным. У Qdrant продумана мульти-тенантность: вместо создания 50 000 отдельных коллекций он строит внутри одной коллекции tenant-aware HNSW с доп. рёбрами внутри каждого <code>tenant_id</code>. Плюс встроенные Named Vectors (несколько эмбеддингов на один объект) и гибридные запросы (dense + sparse).</p>
      <p><strong>Milvus 2.x (Go + C++ Knowhere).</strong> Тяжёлая распределённая система, спроектированная по принципу облачного разделения compute и storage (S3/MinIO для сегментов, etcd для метаданных, Pulsar/Kafka или Woodpecker для лога, отдельные ноды QueryNode, DataNode, IndexNode). Milvus имеет смысл, когда речь идёт о сотнях миллионов и миллиардах векторов, высоком QPS и потребности в GPU-ускорении сборки индексов (CAGRA). На 2 миллионах векторов его инфраструктурный «обвес» — явный перебор (хотя для локального старта есть Milvus Lite/Standalone).</p>
      <p><strong>Pinecone Serverless и Weaviate.</strong> Pinecone снял главную боль ранних лет — плату за простаивающие поды — перейдя на Serverless-архитектуру с хранением индексов поверх объектного хранилища и оплатой за Read/Write Units. Удобно для быстрого старта и команд без DBA, но закрытый код, vendor lock-in и рост чека на высоком QPS с частыми апдейтами. Weaviate (Go) интересен встроенными модулями гибридного поиска (BM25 + вектор) и мульти-тенантностью с выгрузкой холодных тенантов на диск, но на тяжёлой конкурентности чаще уступает Qdrant по предсказуемости памяти.</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Критерий</th>
              <th>pgvector + pgvectorscale</th>
              <th>Qdrant</th>
              <th>Milvus 2.x</th>
              <th>Pinecone Serverless</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Ядро и язык</strong></td>
              <td class="mono">C / Rust (внутри PG)</td>
              <td class="mono">Rust (без GC)</td>
              <td class="mono">Go + C++ (Knowhere)</td>
              <td class="mono">Proprietary SaaS</td>
            </tr>
            <tr>
              <td><strong>Комфортный масштаб</strong></td>
              <td class="mono">До 10–50M векторов</td>
              <td class="mono">1M – 300M+ векторов</td>
              <td class="mono">50M – 10B+ векторов</td>
              <td class="mono">100k – 1B+ (SaaS)</td>
            </tr>
            <tr>
              <td><strong>ACID и JOIN с ACL</strong></td>
              <td>Нативные (одна БД)</td>
              <td>Через CDC + payload</td>
              <td>Через CDC + partition key</td>
              <td>Через API sync + namespaces</td>
            </tr>
            <tr>
              <td><strong>Гибрид (BM25 + ANN)</strong></td>
              <td>PG FTS / ParadeDB + RRF</td>
              <td>Встроенный Sparse + RRF</td>
              <td>BM25 (2.5+) + Dense</td>
              <td>Sparse-Dense + Rerank API</td>
            </tr>
            <tr>
              <td><strong>Горизонтальный шардинг</strong></td>
              <td>Ограничен (1 узел / Citus)</td>
              <td>Встроенный (Raft)</td>
              <td>Полный cloud-native</td>
              <td>Автоматический (managed)</td>
            </tr>
            <tr>
              <td><strong>Сложность эксплуатации</strong></td>
              <td>Нулевая (если PG уже есть)</td>
              <td>Низкая–средняя</td>
              <td>Высокая (много компонент)</td>
              <td>Нулевая (но lock-in)</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="vector-db-simulator">Симулятор выбора векторной БД под ваш продукт</h2>
      <p>Выберите сценарий или настройте параметры нагрузки: число векторов, жёсткость прав доступа (ACL), QPS поиска и долю обновлений/удалений. Модель оценит риск рассинхрона, ориентировочный бюджет и покажет, какой движок даст лучший баланс скорости и простоты.</p>

      <div class="widget-card" id="vectorDbSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор дуэли: pgvector vs Qdrant vs Milvus vs Pinecone</div>
            <div class="widget-subtitle">Подбор векторного хранилища по объёму, QPS, динамике обновлений и требованиям к ACL</div>
          </div>
          <span class="badge badge-accent">Vector DB Selector</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="vdbPresets">
            <button type="button" class="preset-btn active" data-preset="corpRag">Корп. RAG с жёстким ACL</button>
            <button type="button" class="preset-btn" data-preset="saasMulti">Multi-tenant SaaS (40M)</button>
            <button type="button" class="preset-btn" data-preset="visualSearch">Поиск по 250M товаров/фото</button>
            <button type="button" class="preset-btn" data-preset="mvp">MVP стартапа без DBA</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Объём векторов (млн, 1536d)</span>
                <span class="calc-field-val" id="vdbCountVal">8 млн</span>
              </span>
              <input type="range" id="vdbCountInput" min="1" max="300" step="1" value="8" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Нагрузка векторного поиска (QPS)</span>
                <span class="calc-field-val" id="vdbQpsVal">80 QPS</span>
              </span>
              <input type="range" id="vdbQpsInput" min="5" max="2000" step="5" value="80" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Сложность прав доступа (ACL) и JOIN с OLTP (0–10)</span>
                <span class="calc-field-val" id="vdbAclVal">9 / 10</span>
              </span>
              <input type="range" id="vdbAclInput" min="0" max="10" step="1" value="9" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Готовность команды эксплуатировать кластер (0–10)</span>
                <span class="calc-field-val" id="vdbOpsVal">4 / 10</span>
              </span>
              <input type="range" id="vdbOpsInput" min="0" max="10" step="1" value="4" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Оценка RAM (SQ8 / DiskANN)</div>
              <div class="metric-value" id="vdbRamVal">14 ГБ</div>
              <div class="metric-hint" id="vdbRamHint">С квантизацией и NVMe</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Риск утечки / лага ACL</div>
              <div class="metric-value" id="vdbAclRiskVal">Критический</div>
              <div class="metric-hint" id="vdbAclRiskHint">При выносе во вторую БД</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Нужен ли шардинг</div>
              <div class="metric-value" id="vdbShardVal">Нет (1 узел)</div>
              <div class="metric-hint" id="vdbShardHint">По объёму и QPS</div>
            </div>
          </div>

          <div class="bar-rows" id="vdbBars"></div>
          <div class="calc-verdict" id="vdbVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="duel-details">Подробный разбор претендентов: плюсы и точки отказа</h2>
      <p>Переключайте вкладки, чтобы сравнить, как каждый из четырёх движков ведёт себя в бою спустя год после запуска.</p>

      <div class="widget-card" id="vectorDuelTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Карточки конкурентов: векторные БД в 2026</div>
            <div class="widget-subtitle">Реальные границы применения без вендорских слайдов</div>
          </div>
          <span class="badge badge-violet">4 претендента</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="pg">pgvector + pgvectorscale</button>
            <button type="button" class="tab-btn" data-tab="qd">Qdrant</button>
            <button type="button" class="tab-btn" data-tab="mv">Milvus 2.x</button>
            <button type="button" class="tab-btn" data-tab="pc">Pinecone / Weaviate</button>
          </div>

          <div class="tab-panel active" data-panel="pg">
            <p><strong>Где побеждает:</strong> корпоративный RAG с правами доступа, B2B SaaS до 10–50M векторов, продукты, где уже есть PostgreSQL и хочется делать <code>JOIN</code> между документами, пользователями и векторами в одном запросе.</p>
            <p><strong>Как готовить правильно:</strong> используйте <code>halfvec</code> или <code>StreamingDiskANN</code>, включите <code>hnsw.iterative_scan = relaxed_order</code> в pgvector 0.8+, вынесите тяжёлые векторные запросы на отдельную read-реплику с быстрым NVMe, чтобы не отбирать CPU у транзакций.</p>
            <p><strong>Потолок:</strong> горизонтальное масштабирование записи/поиска на 100M+ векторов при сотнях QPS и пересборка гигантского индекса без деградации основного OLTP-узла.</p>
          </div>

          <div class="tab-panel" data-panel="qd">
            <p><strong>Где побеждает:</strong> выделенный поисковый движок на 10M–300M векторов, мульти-тенантность на тысячи клиентов в одной коллекции, сложные фильтры по JSON-полям, мультивекторный поиск (ColBERT / named vectors) и гибрид dense+sparse из коробки.</p>
            <p><strong>Сильная сторона:</strong> Rust-движок без GC-пауз, предсказуемая память, удобный mmap-режим с хранением векторов на NVMe и прозрачный встроенный шардинг.</p>
            <p><strong>Цена владения:</strong> нужно построить надёжный Outbox/CDC-конвейер из основной БД и продумать финальную проверку прав доступа (post-check ACL), чтобы не пропустить смену ролей в окне репликации.</p>
          </div>

          <div class="tab-panel" data-panel="mv">
            <p><strong>Где побеждает:</strong> поисковые и рекомендательные платформы уровня сотен миллионов и миллиардов векторов (визуальный поиск, антифрод по эмбеддингам, крупные медиа-каталоги), где нужно раздельно масштабировать чтение, запись и GPU-индексацию.</p>
            <p><strong>Цена владения:</strong> полноценный распределённый кластер (S3/MinIO + etcd + брокер + пул сервисов Milvus). Требует выделенной платформенной экспертизы — ставить его ради 3 млн чанков документации экономически бессмысленно.</p>
          </div>

          <div class="tab-panel" data-panel="pc">
            <p><strong>Где побеждает:</strong> Pinecone Serverless удобен для быстрого вывода AI-фичи командой из 2–3 разработчиков без инфраструктурного инженера, особенно при рваном трафике. Weaviate хорош для быстрых прототипов со встроенным гибридом BM25+вектор и выгрузкой холодных тенантов.</p>
            <p><strong>Риски:</strong> закрытая платформа Pinecone создаёт vendor lock-in и не даёт разместить данные on-premise (часто блокер для финтеха и корпоративных клиентов), а при росте QPS и частых перезаписях метаданных биллинг быстро обгоняет собственный кластер Qdrant или Postgres.</p>
          </div>
        </div>
      </div>

      <div class="callout callout-note">
        <div class="callout-title">Паттерн безопасного ACL при работе с двумя базами</div>
        <p>Если объём всё-таки вынудил вынести векторы в Qdrant или Milvus, делайте двухслойную защиту: (1) грубый фильтр по <code>tenant_id</code> и <code>public/group_ids</code> передавайте прямо в векторную БД через payload-индекс; (2) полученные top-30 идентификаторов чанков перепроверяйте одним быстрым запросом <code>WHERE id = ANY($1)</code> в PostgreSQL (или сервисе прав) перед отправкой контекста в LLM. Это добавляет 2–4 мс, но полностью закрывает дыру с лагом репликации прав.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев по выбору векторной БД</h2>
      <p>Разберите шесть типовых архитектурных споров вокруг AI-поиска и выберите решение без лишней инфраструктуры.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит необходимости отдельной векторной БД</div>
        <p>Представьте, что завтра ваша команда запускает семантический поиск по внутренним документам или каталогу. Запишите в заметки три конкретных порога выхода (exit triggers), при достижении которых вы переедете с <code>pgvector + pgvectorscale</code> на Qdrant или Milvus: порог по числу векторов, порог по QPS/p99 и порог по нагрузке на OLTP-реплику. Пока ни один порог не пробит, вторая база не нужна.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>pgvector &amp; pgvectorscale (Timescale) Documentation and Benchmarks</strong> — устройство <code>halfvec</code>, <code>iterative_scan</code> и StreamingDiskANN с SBQ внутри PostgreSQL.</li>
        <li><strong>Qdrant Architecture &amp; Filtering Internals</strong> — сегменты, tenant-aware HNSW, payload-индексы и режимы квантизации на Rust.</li>
        <li><strong>Milvus 2.x Distributed Architecture Whitepaper</strong> — разделение compute/storage, движок Knowhere и масштабирование на миллиарды векторов.</li>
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

    /* 1. Interactive RAG ACL Diagram */
    const ragNodes = {
      pgtx: {
        title: 'Единая ACID-транзакция в PostgreSQL',
        badge: '0 рассинхрона',
        desc: 'Обновление текста документа, удаление чанков, изменение матрицы прав доступа и запись новых эмбеддингов происходят в одном COMMIT. Невозможно прочитать удалённый или чужой чанк из-за отставания конвейера.',
        leftLabel: 'Что упрощается',
        leftVal: 'Нет Outbox, Debezium, очереди реиндексации и скриптов ночной сверки расхождений.',
        rightLabel: 'Важный нюанс',
        rightVal: 'Сам вызов внешней API-модели эмбеддингов нельзя держать внутри открытой транзакции: сначала получите вектор, потом откройте короткий COMMIT.'
      },
      pgvec: {
        title: 'pgvector 0.8 + pgvectorscale (StreamingDiskANN)',
        badge: 'До 10–50M векторов',
        desc: 'HNSW на halfvec/SQ8 для горячих наборов или StreamingDiskANN на локальном NVMe для десятков миллионов векторов. В паре с pg_search (ParadeDB) или tsvector даёт полноценный гибридный поиск (BM25 + ANN) на чистом SQL.',
        leftLabel: 'Изоляция нагрузки',
        leftVal: 'Тяжёлые векторные запросы обычно уводят на выделенную физическую read-реплику Postgres, чтобы они не конкурировали с OLTP-записью.',
        rightLabel: 'Когда становится тесно',
        rightVal: 'Свыше ~50–100M векторов, при сотнях QPS с тяжёлыми фильтрами или при необходимости горизонтального шардинга векторов.'
      },
      pgrls: {
        title: 'Проверка прав (JOIN / Row-Level Security) на лету',
        badge: 'Безопасный RAG',
        desc: 'Прямо в одном SQL-запросе можно связать чанки с таблицами ролей, групп, папок и дат истечения доступа. В pgvector 0.8 iterative scan сам добирает нужное число разрешённых кандидатов.',
        leftLabel: 'Защита от утечек',
        leftVal: 'Отзыв доступа у уволенного сотрудника срабатывает мгновенно в ту же миллисекунду.',
        rightLabel: 'Следите за планом',
        rightVal: 'Всегда проверяйте EXPLAIN (ANALYZE, BUFFERS): для очень узких ролей планировщику выгоднее B-Tree + точный перебор.'
      },
      oltp: {
        title: 'Основная OLTP-БД как источник правды',
        badge: 'System of Record',
        desc: 'В двухконтурной схеме документы, версии, метаданные и таблица прав доступа всё равно остаются в реляционной БД. Векторная БД выступает вторичным производным индексом, который можно пересобрать.',
        leftLabel: 'Золотое правило',
        leftVal: 'Никогда не храните единственную копию бизнес-данных только внутри векторной БД.',
        rightLabel: 'Цена обновлений',
        rightVal: 'Смена доступа к целой папке из 50 000 документов потребует массового обновления payload в векторной БД.'
      },
      sync: {
        title: 'Слой синхронизации (Outbox / CDC)',
        badge: 'Eventual Consistency',
        desc: 'Изменения документов и прав попадают в Outbox или WAL (Debezium), проходят воркер нарезки и генерации эмбеддингов и идемпотентно записываются в Qdrant/Milvus по стабильному doc_id + chunk_id.',
        leftLabel: 'Типовая поломка',
        leftVal: 'Если воркер упал на удалении, в векторной БД остаются «призрачные» чанки, которые продолжают всплывать в ответах LLM.',
        rightLabel: 'Защита',
        rightVal: 'Регулярная сверка версий и мягкий TTL/версионирование чанков.'
      },
      qdrant: {
        title: 'Выделенная векторная БД (Qdrant / Milvus)',
        badge: '50M – 1B+ векторов',
        desc: 'Специализированные сегменты, tenant-aware HNSW, нативная квантизация с хранением оригиналов на NVMe, встроенный горизонтальный шардинг и высокий QPS без влияния на транзакционный Postgres.',
        leftLabel: 'Когда окупается',
        leftVal: 'Огромный каталог товаров, мультимодальный поиск по картинкам/видео, тысячи QPS, десятки тысяч тенантов с изоляцией.',
        rightLabel: 'Операционный налог',
        rightVal: 'Отдельный кластер, бэкапы снапшотов, мониторинг сегментов и обновления версий.'
      },
      recheck: {
        title: 'Финальная сверка прав доступа (ACL Post-Check)',
        badge: 'Обязательный барьер',
        desc: 'Перед передачей найденных фрагментов в промпт LLM приложение запрашивает актуальные права по top-30 doc_id в основном OLTP или сервисе авторизации и отбрасывает устаревшие.',
        leftLabel: 'Цена проверки',
        leftVal: 'Один batch-запрос по первичным ключам занимает 1–3 мс.',
        rightLabel: 'Что спасает',
        rightVal: 'Исключает утечку закрытых документов в окне задержки CDC-репликации.'
      }
    };

    const inspectorEl = rootEl.querySelector('#ragInspector');
    const svgNodes = rootEl.querySelectorAll('#ragAclWidget .svg-node');

    function selectRagNode(key) {
      const item = ragNodes[key] || ragNodes.pgtx;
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
      node.addEventListener('click', () => selectRagNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectRagNode(node.dataset.node);
        }
      });
    });
    selectRagNode('pgtx');

    /* 2. Vector DB Selector Simulator */
    const presets = {
      corpRag: { count: 8, qps: 80, acl: 9, ops: 4 },
      saasMulti: { count: 45, qps: 350, acl: 7, ops: 6 },
      visualSearch: { count: 250, qps: 1400, acl: 2, ops: 8 },
      mvp: { count: 2, qps: 20, acl: 5, ops: 1 }
    };

    const countInput = rootEl.querySelector('#vdbCountInput');
    const qpsInput = rootEl.querySelector('#vdbQpsInput');
    const aclInput = rootEl.querySelector('#vdbAclInput');
    const opsInput = rootEl.querySelector('#vdbOpsInput');

    const countVal = rootEl.querySelector('#vdbCountVal');
    const qpsVal = rootEl.querySelector('#vdbQpsVal');
    const aclVal = rootEl.querySelector('#vdbAclVal');
    const opsVal = rootEl.querySelector('#vdbOpsVal');

    const ramVal = rootEl.querySelector('#vdbRamVal');
    const ramHint = rootEl.querySelector('#vdbRamHint');
    const aclRiskVal = rootEl.querySelector('#vdbAclRiskVal');
    const aclRiskHint = rootEl.querySelector('#vdbAclRiskHint');
    const shardVal = rootEl.querySelector('#vdbShardVal');
    const shardHint = rootEl.querySelector('#vdbShardHint');
    const barsEl = rootEl.querySelector('#vdbBars');
    const verdictEl = rootEl.querySelector('#vdbVerdict');
    const presetBtns = rootEl.querySelectorAll('#vdbPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateVdbSim() {
      const countM = Number(countInput.value); // 1 .. 300 M
      const qps = Number(qpsInput.value); // 5 .. 2000
      const acl = Number(aclInput.value); // 0 .. 10
      const ops = Number(opsInput.value); // 0 .. 10

      countVal.textContent = `${countM} млн`;
      qpsVal.textContent = `${qps} QPS`;
      aclVal.textContent = `${acl} / 10`;
      opsVal.textContent = `${ops} / 10`;

      // SQ8 + graph ~1.8 GB per 1M vectors (1536d); DiskANN ~0.75 GB RAM per 1M
      const sq8RamGb = Math.max(2, Math.round(countM * 1.8));
      const diskAnnRamGb = Math.max(2, Math.round(countM * 0.75));
      ramVal.textContent = countM > 40 ? `~${diskAnnRamGb} ГБ (DiskANN)` : `~${sq8RamGb} ГБ (SQ8)`;
      ramHint.textContent = countM > 40 ? `Или ~${sq8RamGb} ГБ для чистого SQ8 в RAM` : `Плюс ~${Math.round(countM * 6)} ГБ на NVMe (FP32)`;

      if (acl >= 7) {
        aclRiskVal.textContent = 'Высокий';
        aclRiskHint.textContent = 'Смена прав требует строгой консистентности или post-check';
      } else if (acl >= 4) {
        aclRiskVal.textContent = 'Умеренный';
        aclRiskHint.textContent = 'Хватит фильтра по tenant_id + аккуратного CDC';
      } else {
        aclRiskVal.textContent = 'Низкий';
        aclRiskHint.textContent = 'Публичный каталог или слабые ограничения доступа';
      }

      const needsSharding = countM >= 80 || qps >= 700;
      shardVal.textContent = needsSharding ? 'Да (кластер)' : countM >= 35 || qps >= 300 ? 'Желателен' : 'Нет (1 узел)';
      shardHint.textContent = needsSharding ? 'Один сервер упрётся в RAM/CPU на поиске' : 'Достаточно вертикального узла с NVMe + реплики';

      const pgScore = clamp(
        Math.round(78 + acl * 3.4 - Math.max(0, countM - 25) * 0.45 - Math.max(0, qps - 200) * 0.04 + (ops <= 4 ? 8 : 0)),
        12,
        98
      );
      const qdrantScore = clamp(
        Math.round(68 + Math.min(countM, 150) * 0.16 + Math.min(qps, 1000) * 0.02 - (acl >= 8 && countM <= 15 ? 16 : 0) + (ops >= 4 ? 8 : -6)),
        20,
        97
      );
      const milvusScore = clamp(
        Math.round(28 + Math.max(0, countM - 30) * 0.28 + Math.max(0, qps - 300) * 0.025 + ops * 2.5 - (countM < 30 ? 18 : 0)),
        10,
        96
      );
      const pineconeScore = clamp(
        Math.round(72 - ops * 3.8 - acl * 2.5 - (qps > 600 ? 15 : 0) - (countM > 100 ? 10 : 0)),
        15,
        92
      );

      const engines = [
        { name: 'pgvector + pgvectorscale', score: pgScore, tag: countM <= 40 ? '1 БД + ACID' : 'тесно >50M' },
        { name: 'Qdrant (Rust)', score: qdrantScore, tag: 'шарды + payload' },
        { name: 'Milvus 2.x', score: milvusScore, tag: countM >= 80 ? '100M–1B+ масштаб' : 'тяжёлый обвес' },
        { name: 'Pinecone Serverless', score: pineconeScore, tag: '0 ops / SaaS' }
      ];

      barsEl.innerHTML = engines
        .map((e) => {
          const fillClass = e.score >= 70 ? 'bar-fill-ok' : e.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${e.name}</strong>
              <div class="bar-track"><div class="bar-fill ${fillClass}" style="width: ${e.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${e.score}/100 · ${e.tag}</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (countM <= 30 && qps <= 300 && acl >= 6) {
        verdict = `Лидирует <strong>pgvector + pgvectorscale</strong>: ${countM} млн векторов и ${qps} QPS уверенно живут внутри PostgreSQL (на read-реплике с NVMe), а жёсткие права доступа (${acl}/10) проверяются транзакционно без CDC и риска утечек.`;
      } else if (countM >= 120 && qps >= 800 && ops >= 7) {
        verdict = `На масштабе <strong>${countM} млн векторов</strong> и <strong>${qps} QPS</strong> оправдан распределённый кластер: <strong>Qdrant</strong> (проще в эксплуатации и предсказуемее по памяти на Rust) либо <strong>Milvus 2.x</strong>, если планируете рост к миллиарду векторов и GPU-индексацию.`;
      } else if (ops <= 2 && countM <= 15 && acl <= 5) {
        verdict = `При минимальной готовности к эксплуатации (${ops}/10) разумны два пути: <strong>pgvector</strong> (если PostgreSQL уже стоит в проекте) или <strong>Pinecone Serverless</strong> для быстрого запуска без управления серверами.`;
      } else {
        verdict = `Лидирует <strong>Qdrant</strong>: он закрывает ${countM} млн векторов и ${qps} QPS с гибкой фильтрацией метаданных, квантизацией и встроенным шардингом без тяжёлой инфраструктуры Milvus. Не забудьте Outbox-синхронизацию и финальную проверку ACL в основной БД.`;
      }

      verdictEl.innerHTML = verdict;
    }

    [countInput, qpsInput, aclInput, opsInput].forEach((inp) => {
      inp.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateVdbSim();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        countInput.value = p.count;
        qpsInput.value = p.qps;
        aclInput.value = p.acl;
        opsInput.value = p.ops;
        updateVdbSim();
      });
    });
    updateVdbSim();

    /* 3. Duel Tabs */
    const tabBtns = rootEl.querySelectorAll('#vectorDuelTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#vectorDuelTabs .tab-panel');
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
        q: '1. Корпоративный ассистент ищет по 4 миллионам фрагментов внутренних регламентов (1536d). Права доступа меняются каждый день: роли отделов, проектные группы и мгновенное удаление секретных файлов. Стек компании — PostgreSQL. Что выбрать?',
        options: [
          'Поднять распределённый кластер Milvus 2.x с MinIO, etcd и Pulsar.',
          'Выгрузить документы в Pinecone Serverless без проверки прав в Postgres.',
          'Остаться в PostgreSQL с pgvector 0.8 (halfvec + iterative scan) или pgvectorscale, проверяя ACL в одном SQL-запросе.',
          'Хранить эмбеддинги в Redis без персистентности.'
        ],
        answer: 2,
        explanation: '4 млн векторов — лёгкая задача для pgvector/pgvectorscale, а нахождение векторов рядом с таблицами ролей полностью исключает утечки из-за задержки синхронизации.'
      },
      {
        q: '2. У крупного маркетплейса 220 млн эмбеддингов товаров и фотографий, 1 200 QPS на визуальный поиск и сложные фильтры по наличию, цене и категориям. Основная БД — PostgreSQL. Почему здесь оправдана выделенная векторная БД?',
        options: [
          'Потому что 220 млн векторов при 1 200 QPS требуют распределённого шардинга, десятков ядер и изоляции от OLTP-транзакций; Qdrant или Milvus снимают эту нагрузку.',
          'Потому что PostgreSQL вообще не поддерживает косинусное расстояние.',
          'Потому что в векторных БД не нужны бэкапы.',
          'Потому что Qdrant автоматически заменяет PostgreSQL для хранения заказов.'
        ],
        answer: 0,
        explanation: 'На сотнях миллионов векторов и >1000 QPS один узел Postgres упирается в CPU/RAM и пересборку индексов; выделенный шардированный Qdrant или Milvus решает проблему масштаба.'
      },
      {
        q: '3. Команда вынесла RAG-чанки в Qdrant и синхронизирует их через Kafka. Безопасники указали на риск: между отзывом прав у сотрудника в Postgres и обновлением payload в Qdrant проходит 5–30 секунд. Как полностью закрыть риск утечки?',
        options: [
          'Уменьшить параметр ef_search в Qdrant.',
          'Переключиться с Cosine на L2-расстояние.',
          'Отключить квантизацию SQ8 в Qdrant.',
          'Оставить фильтр по tenant_id в Qdrant, а возвращённые top-30 id чанков проверять быстрым batch-запросом к актуальным правам в Postgres перед передачей в LLM.'
        ],
        answer: 3,
        explanation: 'Финальный ACL post-check по 30 первичным ключам в Postgres занимает 1–3 мс и гарантирует, что отозванный документ никогда не попадёт в контекст LLM.'
      },
      {
        q: '4. В SaaS-приложении 8 000 компаний-клиентов (тенантов), у каждой от 500 до 50 000 документов. Инженер предлагает создать в Qdrant 8 000 отдельных коллекций — по одной на клиента. Что пойдёт не так и как делают правильно?',
        options: [
          'Ничего страшного не произойдёт — каждая коллекция не тратит ни памяти, ни файловых дескрипторов.',
          'Тысячи коллекций раздувают метаданные, сегменты и память; правильно держать одну коллекцию с payload-индексом по tenant_id (tenant-aware HNSW).',
          'Qdrant запрещает использовать более одного тенанта на сервере.',
          'Нужно отключить HNSW и искать по всем тенантам без фильтра.'
        ],
        answer: 1,
        explanation: 'Многотысячные коллекции создают огромный оверхед на сегменты и фоновые процессы. Единая коллекция с tenant-aware payload индексом — рекомендуемый паттерн Qdrant.'
      },
      {
        q: '5. Чем расширение pgvectorscale (StreamingDiskANN) принципиально отличается от стандартного HNSW в pgvector?',
        options: [
          'Оно требует отдельного кластера etcd и S3.',
          'Оно работает только на GPU и не запускается на CPU.',
          'Оно полностью отключает поддержку WHERE-фильтров.',
          'Оно хранит сжатые коды в RAM, а граф и векторы читает с NVMe SSD, обслуживая десятки миллионов векторов при кратно меньшем объёме RAM.'
        ],
        answer: 3,
        explanation: 'StreamingDiskANN переносит граф на быстрый SSD и использует статистическую бинарную квантизацию (SBQ) в памяти, снижая требования к RAM в несколько раз.'
      },
      {
        q: '6. Команда добавила генерацию эмбеддингов через внешний HTTP API прямо внутрь блока BEGIN ... COMMIT в PostgreSQL при сохранении документа. К какой аварии это приведёт под нагрузкой?',
        options: [
          'Векторы запишутся в неверной кодировке UTF-8.',
          'Индекс HNSW автоматически переключится на IVF.',
          'Сетевой вызов API на 300–1500 мс держит открытой транзакцию БД: исчерпаются соединения пула, заблокируется VACUUM и встанут обновления таблицы.',
          'PostgreSQL откажется выполнять COMMIT для типа vector.'
        ],
        answer: 2,
        explanation: 'Сетевые вызовы к LLM/embedding API нельзя делать внутри транзакции БД. Сначала получите эмбеддинг (или поставьте задачу в очередь Outbox), затем выполните быстрый COMMIT.'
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
