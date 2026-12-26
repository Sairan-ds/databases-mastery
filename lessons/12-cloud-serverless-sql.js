window.DB_LESSONS['12-cloud-serverless-sql'] = {
  lead: 'Классический PostgreSQL и MySQL проектировались под локальный диск рядом с процессором. Облачные движки нового поколения — AWS Aurora и Neon — разорвали эту связку: Compute теперь отправляет вниз только поток WAL, а сами страницы собирает распределённый слой хранения. Разбираем, как устроены Aurora, Neon, PlanetScale и Supabase, и где облачный биллинг обгоняет выделенный сервер в разы.',
  html: `
    <section class="lesson-section">
      <h2 id="log-is-database">«Журнал — это и есть база данных»: разделение Compute и Storage</h2>
      <p>Если запустить обычный PostgreSQL или MySQL в облаке (например, в AWS RDS Multi-AZ на дисках EBS), каждая запись оплачивается по сети многократно: Compute пишет WAL, синхронно реплицирует блоки диска на Standby в другой зоне, сбрасывает 8–16 КБ грязные страницы на диск (плюс Full Page Writes / Doublewrite), а затем ещё и пересылает копию на Read Replicas и в бэкапы S3. В сумме сетевой и дисковый I/O усиливается в 5–10 раз.</p>
      <p>В 2017 году команда Amazon опубликовала статью об <strong>Aurora</strong> с тезисом <em>«The Log is the Database»</em>. Идея простая и радикальная: <strong>Compute-узел вообще перестаёт записывать страницы данных на диск</strong>. Всё, что он шлёт по сети в распределённый слой хранения — компактные записи WAL (redo log records). Уже сам слой хранения применяет эти записи к страницам по требованию, хранит 6 копий в 3 зонах доступности (кворум записи 4 из 6, кворум чтения 3 из 6) и непрерывно сливает снимки в S3.</p>
      <p>Позже эту архитектуру переосмыслили в открытом проекте <strong>Neon</strong> для чистого PostgreSQL: поток WAL принимают легковесные узлы консенсуса <strong>Safekeepers</strong> (протокол Paxos), далее его асинхронно разбирает <strong>Pageserver</strong> (собирая страницы и сбрасывая холодные слои в S3), а сам Postgres Compute становится почти stateless — его можно остановить до нуля за секунды и поднять за ~300–500 мс.</p>

      <div class="widget-card" id="cloudSqlDiagram">
        <div class="widget-header">
          <div>
            <div class="widget-title">Архитектура разделённых Compute и Storage (Aurora / Neon)</div>
            <div class="widget-subtitle">Кликните по любому слою, чтобы увидеть, где рождаются мгновенные ветки, а где — скрытые задержки</div>
          </div>
          <span class="badge badge-cobalt">Disaggregated Storage</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Архитектура разделения Compute и Storage: stateless SQL Compute, Read Replicas, Safekeepers Paxos, Pageserver и S3 объектное хранилище">
              <defs>
                <marker id="cloudArrow12" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="236" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">STATELESS COMPUTE</text>

              <rect x="266" y="14" width="242" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="280" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">WAL &amp; STORAGE ENGINE</text>

              <rect x="524" y="14" width="242" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="538" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ХОЛОДНЫЙ СЛОЙ И ВЕТКИ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="234" y1="86" x2="282" y2="86" marker-end="url(#cloudArrow12)" />
                <line class="svg-arrow" x1="234" y1="188" x2="282" y2="188" marker-end="url(#cloudArrow12)" />
                <line class="svg-arrow" x1="387" y1="120" x2="387" y2="152" marker-end="url(#cloudArrow12)" />
                <line class="svg-arrow" x1="492" y1="188" x2="540" y2="86" marker-end="url(#cloudArrow12)" />
                <line class="svg-arrow" x1="492" y1="188" x2="540" y2="188" marker-end="url(#cloudArrow12)" />
              </g>

              <g class="svg-node active" data-node="compute" tabindex="0">
                <rect x="30" y="54" width="204" height="66" rx="10" />
                <text class="node-label" x="132" y="82" text-anchor="middle">Primary Compute (SQL)</text>
                <text class="node-sub" x="132" y="101" text-anchor="middle">шлёт только WAL · автоскейл</text>
              </g>

              <g class="svg-node" data-node="replica" tabindex="0">
                <rect x="30" y="154" width="204" height="66" rx="10" />
                <text class="node-label" x="132" y="182" text-anchor="middle">Read Replicas / Branches</text>
                <text class="node-sub" x="132" y="201" text-anchor="middle">общий storage · lag 10–30 мс</text>
              </g>

              <g class="svg-node" data-node="safekeepers" tabindex="0">
                <rect x="284" y="54" width="206" height="66" rx="10" />
                <text class="node-label" x="387" y="82" text-anchor="middle">Safekeepers / Quorum 4/6</text>
                <text class="node-sub" x="387" y="101" text-anchor="middle">надёжный приём WAL (3 AZ)</text>
              </g>

              <g class="svg-node" data-node="pageserver" tabindex="0">
                <rect x="284" y="154" width="206" height="66" rx="10" />
                <text class="node-label" x="387" y="182" text-anchor="middle">Pageserver / Storage Nodes</text>
                <text class="node-sub" x="387" y="201" text-anchor="middle">сборка 8 КБ страниц по LSN</text>
              </g>

              <g class="svg-node" data-node="s3tier" tabindex="0">
                <rect x="542" y="54" width="208" height="66" rx="10" />
                <text class="node-label" x="646" y="82" text-anchor="middle">S3 Object Storage</text>
                <text class="node-sub" x="646" y="101" text-anchor="middle">иммутабельные слои + PITR</text>
              </g>

              <g class="svg-node" data-node="cowbranch" tabindex="0">
                <rect x="542" y="154" width="208" height="66" rx="10" />
                <text class="node-label" x="646" y="182" text-anchor="middle">Copy-on-Write Branch</text>
                <text class="node-sub" x="646" y="201" text-anchor="middle">клон 500 ГБ БД за 1 сек</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="cloudInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="aurora-neon-planetscale-supabase">Четыре модели облачного SQL: сравнение без маркетинга</h2>
      <p>Под ярлыком «Cloud / Serverless SQL» продают совершенно разные инженерные продукты. Одни переписали дисковый слой СУБД с нуля (Aurora, Neon), другие построили управляемый шардинг поверх MySQL (PlanetScale), а третьи обернули стандартный PostgreSQL в платформу для бэкенда (Supabase).</p>

      <div class="widget-card" id="cloudTabsWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">AWS Aurora vs Neon vs PlanetScale vs Supabase / RDS</div>
            <div class="widget-subtitle">Переключайте вкладки: архитектура, сильные стороны, узкие места и lock-in</div>
          </div>
          <span class="badge badge-violet">4 Cloud Platforms</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="aurora">AWS Aurora</button>
            <button type="button" class="tab-btn" data-tab="neon">Neon (Serverless PG)</button>
            <button type="button" class="tab-btn" data-tab="planetscale">PlanetScale (Vitess)</button>
            <button type="button" class="tab-btn" data-tab="supabase">Supabase &amp; Managed RDS</button>
          </div>

          <div class="tab-panel active" data-panel="aurora">
            <p><strong>Архитектура:</strong> закрытый форк PostgreSQL и MySQL с проприетарным распределённым storage-слоем (6 копий по 3 AZ, кворум записи 4/6). До 15 Read Replicas читают один и тот же том хранилища с лагом 10–30 мс; есть режим Aurora Serverless v2 с плавным изменением ACU без разрыва соединений и опцией scale-to-zero (с конца 2024).</p>
            <p><strong>Сильные стороны:</strong> проверенная годами стабильность в AWS, быстрый failover (&lt; 30 с), Fast Cloning (Copy-on-Write клон базы), Global Database (репликация между регионами &lt; 1 с).</p>
            <p><strong>Цена и риски:</strong> жёсткий lock-in в AWS; в тарифе Aurora Standard оплата идёт <strong>за каждый миллион I/O-запросов</strong> (на write-heavy базе счёт за I/O легко обгоняет цену compute — в таких случаях переключаются на режим I/O-Optimized, где compute дороже на ~30%, но I/O включён).</p>
          </div>

          <div class="tab-panel" data-panel="neon">
            <p><strong>Архитектура:</strong> открытый storage-слой на Rust (Safekeepers + Pageserver + S3) под стандартным PostgreSQL (с 2025 года проект развивается в составе Databricks). Compute работает в лёгких microVM и масштабируется автоматически в заданном диапазоне CU, а при простое засыпает до 0.</p>
            <p><strong>Сильные стороны:</strong> мгновенное ветвление БД (Database Branching) на каждый Pull Request в CI, нулевая оплата за простаивающие dev/staging-базы, открытый исходный код storage-слоя и стандартная совместимость с Postgres (включая pgvector).</p>
            <p><strong>Цена и риски:</strong> холодный старт уснувшего Compute занимает ~300–800 мс плюс прогрев пустого Buffer Pool (частично смягчается Local File Cache на NVMe); при круглосуточной тяжёлой нагрузке 24/7 биллинг по CU выходит дороже выделенного RDS или bare-metal сервера.</p>
          </div>

          <div class="tab-panel" data-panel="planetscale">
            <p><strong>Архитектура:</strong> управляемая платформа поверх <strong>Vitess + MySQL (InnoDB)</strong> (а с 2025 года также анонсировала линейку PlanetScale for Postgres на локальных NVMe). В MySQL-варианте работает на выделенных локальных NVMe-дисках без сетевого storage-слоя, обеспечивая минимальную задержку и онлайн-схему Deploy Requests (на базе VReplication).</p>
            <p><strong>Сильные стороны:</strong> безопасные non-blocking миграции схемы с проверками и откатом, встроенный путь к горизонтальному шардированию через Vitess, предсказуемый latency на локальном NVMe.</p>
            <p><strong>Цена и риски:</strong> после закрытия бесплатного Hobby-тарифа в 2024 году платформа сфокусировалась на продакшен-сегменте (от $39+/мес на выделенных ресурсах); в MySQL-шардинге исторически приходилось учитывать ограничения на внешние ключи между шардами.</p>
          </div>

          <div class="tab-panel" data-panel="supabase">
            <p><strong>Архитектура:</strong> важно не путать уровень. Под капотом Supabase работает <strong>обычный выделенный PostgreSQL на стандартном облачном диске</strong> (EBS/сетевой том) с пулером Supavisor. Поверх него добавлены готовые сервисы: PostgREST (авто-API), GoTrue (Auth), Realtime (CDC через WAL), Storage и Edge Functions.</p>
            <p><strong>Сильные стороны:</strong> минимальный порог входа, полный контроль над чистым PostgreSQL (любой <code>pg_dump</code> переносится на обычный RDS/VPS за вечер), прозрачный фиксированный биллинг без счёта за каждый I/O-запрос.</p>
            <p><strong>Цена и риски:</strong> нет «магии» разделённого storage-слоя — реплики копируют весь диск, а ветвление (Branching) разворачивает отдельный инстанс Postgres, а не мгновенный CoW-снимок 500 ГБ.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="tco-calculator">Экономика облачного SQL: когда Serverless экономит, а когда сжигает бюджет</h2>
      <p>Главное правило облачного биллинга простое: <strong>Serverless продаёт вам гибкость по цене 1.5–3× за час активного ядра</strong>. Если база спит 18 часов в сутки (dev, staging, preview-ветки PR, B2B-инструмент с трафиком строго в рабочие часы) — вы экономите до 70%. Если же нагрузка ровная 24/7 и генерирует сотни миллионов I/O в месяц, выделенный сервер или Managed RDS почти всегда дешевле.</p>

      <div class="widget-card" id="cloudTcoWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор TCO: Serverless vs Aurora vs Managed RDS vs Dedicated VM</div>
            <div class="widget-subtitle">Ориентировочное сравнение ежемесячного бюджета по профилю нагрузки и числу веток CI</div>
          </div>
          <span class="badge badge-accent">Cloud Economics Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="tcoPresets">
            <button type="button" class="preset-btn active" data-preset="dev_ci">Стартап + 15 Preview-веток CI</button>
            <button type="button" class="preset-btn" data-preset="steady">Ровный продакшен 24/7 (OLTP)</button>
            <button type="button" class="preset-btn" data-preset="spiky">Дневные пики (6 ч/сутки)</button>
            <button type="button" class="preset-btn" data-preset="write_heavy">Write-heavy сервис (высокий I/O)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Объём базы данных (ГБ)</span>
                <span class="calc-field-val" id="tcoSizeVal">120 ГБ</span>
              </span>
              <input type="range" id="tcoSizeInput" min="10" max="1000" step="10" value="120" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Активных часов нагрузки в сутки</span>
                <span class="calc-field-val" id="tcoHoursVal">8 ч/сут</span>
              </span>
              <input type="range" id="tcoHoursInput" min="1" max="24" step="1" value="8" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Интенсивность дискового I/O (млн операций/мес)</span>
                <span class="calc-field-val" id="tcoIoVal">180M I/O</span>
              </span>
              <input type="range" id="tcoIoInput" min="20" max="2500" step="20" value="180" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Число временных preview/staging веток</span>
                <span class="calc-field-val" id="tcoBranchesVal">15 веток</span>
              </span>
              <input type="range" id="tcoBranchesInput" min="0" max="30" step="1" value="15" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Самый экономичный вариант</div>
              <div class="metric-value" id="tcoCheapest">Neon Serverless</div>
              <div class="metric-hint" id="tcoCheapestHint">С учётом веток и простоя</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Доля счёта Aurora за I/O</div>
              <div class="metric-value" id="tcoAuroraIo">~$36/мес</div>
              <div class="metric-hint" id="tcoAuroraIoHint">Стандартный тариф $0.20 / 1M I/O</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Разброс чека (макс / мин)</div>
              <div class="metric-value" id="tcoSpread">3.2×</div>
              <div class="metric-hint" id="tcoSpreadHint">Цена ошибки выбора тарифа</div>
            </div>
          </div>

          <div class="bar-rows" id="tcoBars"></div>
          <div class="calc-verdict" id="tcoVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="branching-and-cold-start">Copy-on-Write ветвление и реальная цена холодного старта</h2>
      <p>Database Branching в Neon (и Fast Cloning в Aurora) работает по принципу <strong>Copy-on-Write поверх журнала LSN</strong>. Когда вы создаёте ветку для нового Pull Request от 400 ГБ базы, ни один гигабайт не копируется. Pageserver просто записывает метаданные: «ветка <code>pr-482</code> стартует с точки LSN <code>0/8F4A210</code> родительской ветки». Все чтения идут из общих иммутабельных слоёв родителя, а в отдельное хранилище пишутся только те несколько мегабайт, которые изменили ваши миграции и тесты.</p>
      <pre><code># Пример типового шага в GitHub Actions с Neon CLI:
# За 1–2 секунды поднимаем изолированную копию staging-схемы под каждый PR
neonctl branches create --name "pr-\${PR_NUMBER}" --parent staging
DATABASE_URL=$(neonctl connection-string "pr-\${PR_NUMBER}")
# Прогоняем реальные миграции и интеграционные тесты против живой ветки
npm run db:migrate &amp;&amp; npm run test:integration</code></pre>
      <p>Обратная сторона serverless — <strong>холодный старт и пустой кэш</strong>. Когда compute-узел просыпается после <code>scale-to-zero</code>, первый TCP-запрос ждёт 300–800 мс на запуск microVM и Postgres, а следующие несколько секунд база работает на пустом <code>shared_buffers</code>, вытягивая горячие страницы по сети из Pageserver. Для dev/staging и редких админок это незаметно; для платёжного API с жёстким SLA <code>p99 &lt; 30 мс</code> отключайте scale-to-zero и держите минимальный горячий compute (<code>min_cu &gt;= 1..2</code>).</p>
    </section>

    <section class="lesson-section">
      <h2 id="cloud-traps">Четыре ловушки облачного SQL</h2>
      <div class="accordion-list" id="cloudTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Сюрприз в счёте Aurora Standard за I/O-операции</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>В Aurora Standard вы платите $0.20 за каждый миллион чтений/записей к storage-слою. Если рабочий набор перестал помещаться в RAM compute-узла и пошёл шквал промахов кэша (или тяжёлый Autovacuum / массовый апдейт), строка I/O в счёте AWS может внезапно вырасти с $50 до $1 800 за месяц. Решение: считать долю I/O заранее и при превышении ~25% от общего чека переключать кластер в режим <strong>Aurora I/O-Optimized</strong>.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Сетевая задержка до storage-слоя при промахе кэша</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>На локальном NVMe промах кэша стоит ~80 мкс. В архитектуре с разделённым storage (Aurora, Neon) каждая отсутствующая в RAM страница запрашивается по сети у storage-узла или Pageserver (~0.5–2 мс). Если запрос делает 500 случайных чтений мимо кэша, задержка вырастает на сотни миллисекунд. Поэтому локальный NVMe-кэш на compute-узле (как LFC в Neon или достаточный объём RAM) критичен.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Невидимый Vendor Lock-in на операционных фичах</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Даже если снаружи у вас «совместимый PostgreSQL», процессы команды быстро срастаются с проприетарными фичами: Aurora Fast Clone, Global Database, IAM-аутентификация, или ветвление Neon в CI. Сделать <code>pg_dump</code> можно всегда, но перенести 5 ТБ без простоя потребует настройки логической репликации и переписывания половины CI/CD. Закладывайте план выхода (exit strategy) в RFC заранее.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Проблема 10 000 соединений от Serverless-функций (Lambda / Edge)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если 2 000 параллельных AWS Lambda или Vercel Functions откроют прямые TCP-соединения к Postgres, база умрёт по памяти. Для serverless-приложений обязателен внешний пулер (<strong>RDS Proxy</strong>, <strong>Neon built-in PgBouncer</strong>, <strong>Supavisor</strong>) либо HTTP/WebSocket-драйвер, который мультиплексирует запросы поверх одного короткого пула внутри прокси.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев облачного SQL</h2>
      <p>Проверьте умение отличать реальную экономию облачных архитектур от дорогих иллюзий.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит облачного счёта БД</div>
        <p>Откройте биллинг вашей текущей (или планируемой) базы данных и разложите его в заметках на четыре строки: Compute, Storage, I/O + сетевой трафик между AZ и окружения Dev/Staging/CI. Проверьте две гипотезы: (1) сколько вы тратите на простаивающие ночью staging-базы; (2) превышает ли строка I/O 25% счёта в Aurora Standard (сигнал к переходу на I/O-Optimized или увеличению RAM).</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Alexandre Verbitski et al. — «Amazon Aurora: Design Considerations for High Throughput Cloud-Native Relational Databases» (SIGMOD 2017)</strong> — классическая статья о принципе «The Log is the Database» и кворуме 4/6.</li>
        <li><strong>Neon Architecture Documentation — Storage &amp; Compute Separation</strong> — устройство Safekeepers, Pageserver, LFC и Copy-on-Write ветвления поверх PostgreSQL.</li>
        <li><strong>PlanetScale &amp; Vitess Architecture Documentation</strong> — неблокирующие миграции схемы, VReplication и архитектура на локальных NVMe.</li>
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

    /* 1. Interactive Cloud SQL Architecture Diagram */
    const nodeDetails = {
      compute: {
        title: 'Primary Compute (Stateless SQL-узел)',
        badge: 'Только WAL вниз',
        desc: 'Выполняет парсинг SQL, планирование, транзакции и кэширует горячие страницы в RAM. Не сбрасывает грязные страницы на локальный диск — вместо этого отправляет поток WAL в слой хранения.',
        leftLabel: 'Что это даёт',
        leftVal: 'Мгновенное вертикальное масштабирование (изменение vCPU/RAM без копирования данных) и scale-to-zero при простое.',
        rightLabel: 'Цена решения',
        rightVal: 'При промахе кэша страница летит по сети из storage-слоя (~0.5–2 мс против ~80 мкс на локальном NVMe).'
      },
      replica: {
        title: 'Read Replicas / Ветки чтения',
        badge: 'Общий Storage · Lag 10–30 мс',
        desc: 'Реплики не хранят собственную копию диска — они подключаются к тому же слою хранения и получают от Primary лишь лёгкий поток обновлений кэша (invalidations / LSN).',
        leftLabel: 'Плюс перед RDS',
        leftVal: 'Добавление новой реплики к 4 ТБ базе занимает минуты, а не часы копирования диска, и вы не платите за вторую копию хранения.',
        rightLabel: 'Скрытый нюанс',
        rightVal: 'Если реплика перегружена чтением, нагрузка всё равно бьёт в общий storage-слой (и общий счёт за I/O).'
      },
      safekeepers: {
        title: 'Safekeepers (Neon) / Quorum 4 из 6 (Aurora)',
        badge: '3 AZ Durability',
        desc: 'Принимают поток WAL и гарантируют сохранность транзакции до ответа клиенту. В Aurora запись подтверждается при ответе 4 из 6 storage-узлов в 3 зонах; в Neon работает Paxos-кворум Safekeepers.',
        leftLabel: 'Отказоустойчивость',
        leftVal: 'Переживают потерю целой зоны доступности (AZ) плюс ещё одного узла без потери данных и без остановки записи (при схеме 4/6 для чтений/записей).',
        rightLabel: 'Задержка коммита',
        rightVal: 'Определяется кросс-AZ сетевым RTT (~1–2 мс) к ближайшему кворуму.'
      },
      pageserver: {
        title: 'Pageserver / Distributed Storage Nodes',
        badge: 'Сборка страниц по LSN',
        desc: 'Применяет записи WAL к старым версиям страниц и отдаёт Compute готовую 8 КБ страницу на запрошенный момент времени (LSN). Убирает необходимость делать Full Page Writes и тяжёлые чекпоинты на Compute.',
        leftLabel: 'Быстрый recovery',
        leftVal: 'После падения Compute не нужно проигрывать гигабайты WAL: страницы уже собраны в storage-слое, восстановление занимает секунды.',
        rightLabel: 'Узкое место',
        rightVal: 'Длинные цепочки дельт WAL без фоновой компакции слоёв замедляют сборку страницы на лету.'
      },
      s3tier: {
        title: 'S3 Object Storage (холодный слой и PITR)',
        badge: 'Иммутабельные слои',
        desc: 'Холодные слои страниц и история WAL непрерывно сбрасываются в объектное хранилище. Это даёт дешёвое хранение терабайт и Point-in-Time Recovery (откат на любую секунду) без ночных дампов.',
        leftLabel: 'Экономика',
        leftVal: 'Хранение старых версий и архивных слоёв в S3 стоит в 4–5 раз дешевле горячих SSD-томов.',
        rightLabel: 'Холодное чтение',
        rightVal: 'Первое чтение давно не трогавшихся данных, выгруженных в S3, будет заметно медленнее (десятки миллисекунд).'
      },
      cowbranch: {
        title: 'Copy-on-Write Branch (ветвление БД)',
        badge: 'Клон за 1 сек · 0 байт копий',
        desc: 'Создание изолированной ветки для PR, тестирования миграции или отладки бага — это запись одного указателя на родительский LSN. Платятся только изменённые в ветке страницы.',
        leftLabel: 'Где меняет процессы',
        leftVal: 'Каждый PR в CI тестирует миграции на реалистичном объёме данных без ручного восстановления дампов.',
        rightLabel: 'Гигиена безопасности',
        rightVal: 'Не ветвите напрямую прод-базу с персональными данными (PII) в dev-окружения — используйте обезличенную staging-ветку.'
      }
    };

    const inspectorEl = rootEl.querySelector('#cloudInspector');
    const svgNodes = rootEl.querySelectorAll('#cloudSqlDiagram .svg-node');

    function selectNode(key) {
      const data = nodeDetails[key] || nodeDetails.compute;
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
    selectNode('compute');

    /* 2. Tabs */
    const tabBtns = rootEl.querySelectorAll('#cloudTabsWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#cloudTabsWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 3. Interactive Cloud TCO Calculator */
    const presets = {
      dev_ci: { size: 120, hours: 8, io: 180, branches: 15 },
      steady: { size: 400, hours: 24, io: 600, branches: 2 },
      spiky: { size: 200, hours: 6, io: 260, branches: 6 },
      write_heavy: { size: 500, hours: 24, io: 2200, branches: 3 }
    };

    const sizeInput = rootEl.querySelector('#tcoSizeInput');
    const hoursInput = rootEl.querySelector('#tcoHoursInput');
    const ioInput = rootEl.querySelector('#tcoIoInput');
    const branchesInput = rootEl.querySelector('#tcoBranchesInput');

    const sizeVal = rootEl.querySelector('#tcoSizeVal');
    const hoursVal = rootEl.querySelector('#tcoHoursVal');
    const ioVal = rootEl.querySelector('#tcoIoVal');
    const branchesVal = rootEl.querySelector('#tcoBranchesVal');

    const cheapestEl = rootEl.querySelector('#tcoCheapest');
    const cheapestHintEl = rootEl.querySelector('#tcoCheapestHint');
    const auroraIoEl = rootEl.querySelector('#tcoAuroraIo');
    const auroraIoHintEl = rootEl.querySelector('#tcoAuroraIoHint');
    const spreadEl = rootEl.querySelector('#tcoSpread');
    const spreadHintEl = rootEl.querySelector('#tcoSpreadHint');
    const barsEl = rootEl.querySelector('#tcoBars');
    const verdictEl = rootEl.querySelector('#tcoVerdict');
    const presetBtns = rootEl.querySelectorAll('#tcoPresets .preset-btn');

    function updateTco() {
      const sizeGb = Number(sizeInput.value);
      const activeHours = Number(hoursInput.value);
      const ioMillion = Number(ioInput.value);
      const branches = Number(branchesInput.value);

      sizeVal.textContent = `${sizeGb} ГБ`;
      hoursVal.textContent = `${activeHours} ч/сут`;
      ioVal.textContent = `${ioMillion}M I/O`;
      branchesVal.textContent = `${branches} ${pluralRu(branches, ['ветка', 'ветки', 'веток'])}`;

      // Stylized monthly USD estimates for a 4 vCPU / 16 GB equivalent workload
      const activeHoursMo = activeHours * 30;
      const baseVcpu = 4;

      // 1. Self-hosted / Dedicated VM (NVMe) + replica + small branch VMs (ops labor noted in verdict)
      const vmCost = Math.round(115 + sizeGb * 0.14 + branches * 18);

      // 2. Managed RDS Multi-AZ (fixed compute + gp3 storage + extra dev instances for branches)
      const rdsCost = Math.round(310 + sizeGb * 0.23 + branches * 42);

      // 3. Aurora Standard (compute 24/7 or scaled + storage $0.10/GB + I/O $0.20/1M + CoW branches cheap compute)
      const auroraIoCost = Math.round(ioMillion * 0.20);
      const auroraCompute = Math.round(280 * (0.45 + 0.55 * (activeHours / 24)));
      const auroraStdCost = Math.round(auroraCompute + sizeGb * 0.10 + auroraIoCost + branches * 7);

      // 4. Aurora I/O-Optimized (+30% compute, $0.225/GB storage, $0 I/O)
      const auroraIoOptCost = Math.round(auroraCompute * 1.3 + sizeGb * 0.225 + branches * 9);

      // 5. Neon Serverless (pay per active CU-hour ~$0.16/CU-hr + storage ~$0.35/GB + cheap CoW branches)
      const neonCost = Math.round(activeHoursMo * baseVcpu * 0.16 + sizeGb * 0.35 + branches * 4);

      const options = [
        { name: 'Neon Serverless PG', cost: neonCost, note: 'scale-to-zero + CoW' },
        { name: 'Aurora Standard', cost: auroraStdCost, note: `вкл. $${auroraIoCost} за I/O` },
        { name: 'Aurora I/O-Optimized', cost: auroraIoOptCost, note: 'I/O включён в тариф' },
        { name: 'Managed RDS Multi-AZ', cost: rdsCost, note: 'фикс. диск + инстансы' },
        { name: 'Dedicated VM (self-host)', cost: vmCost, note: 'без учёта часов DBA' }
      ];

      const sorted = [...options].sort((a, b) => a.cost - b.cost);
      const minOpt = sorted[0];
      const maxOpt = sorted[sorted.length - 1];
      const maxCost = Math.max(1, maxOpt.cost);

      cheapestEl.textContent = `${minOpt.name} (~$${minOpt.cost})`;
      cheapestHintEl.textContent = minOpt.note;

      const ioSharePct = Math.round((auroraIoCost / Math.max(1, auroraStdCost)) * 100);
      auroraIoEl.textContent = `$${auroraIoCost}/мес (${ioSharePct}%)`;
      auroraIoHintEl.textContent = ioSharePct >= 28 ? 'Выгоднее Aurora I/O-Optimized!' : 'Умеренная доля I/O в счёте';

      spreadEl.textContent = `${(maxOpt.cost / Math.max(1, minOpt.cost)).toFixed(1)}×`;
      spreadHintEl.textContent = `От $${minOpt.cost} до $${maxOpt.cost} в месяц`;

      barsEl.innerHTML = options
        .map((opt) => {
          const pct = Math.max(10, Math.round((opt.cost / maxCost) * 100));
          const ratio = opt.cost / Math.max(1, minOpt.cost);
          const cls = ratio <= 1.3 ? 'bar-fill-ok' : ratio <= 2.1 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${opt.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${pct}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">~$${opt.cost}/мес</span>
            </div>`;
        })
        .join('');

      let verdict = '';
      if (ioSharePct >= 30 && activeHours >= 18) {
        verdict = `Высокий I/O (${ioMillion}M/мес) и работа ${activeHours} ч/сут съедают плюсы Serverless: в Aurora Standard один лишь I/O стоит <strong>$${auroraIoCost}/мес (${ioSharePct}% чека)</strong>, поэтому <strong>Aurora I/O-Optimized (~$${auroraIoOptCost})</strong> или <strong>Managed RDS (~$${rdsCost})</strong> выигрывают с отрывом. Self-hosted VM (~$${vmCost}) ещё дешевле по железу, если в команде есть кому дежурить по бэкапам и failover.`;
      } else if (activeHours <= 10 || branches >= 10) {
        verdict = `Прерывистая нагрузка (${activeHours} ч/сут) и ${branches} ${pluralRu(branches, ['preview-ветка', 'preview-ветки', 'preview-веток'])} — золотая ниша <strong>Neon Serverless (~$${neonCost}/мес)</strong>: Copy-on-Write ветвление и scale-to-zero экономят в ${(rdsCost / Math.max(1, neonCost)).toFixed(1)}× против содержания отдельных RDS-инстансов под каждую ветку.`;
      } else {
        verdict = `При ровной нагрузке ${activeHours} ч/сут и умеренном I/O (${ioMillion}M/мес) Serverless теряет ценовое преимущество: <strong>Neon (~$${neonCost})</strong> обгоняет <strong>Managed RDS (~$${rdsCost})</strong> и <strong>Aurora Standard (~$${auroraStdCost})</strong>. Выбор между ними здесь определяется не экономией, а тем, нужны ли вам мгновенные CoW-ветки, глобальные реплики или минимальный vendor lock-in.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [sizeInput, hoursInput, ioInput, branchesInput].forEach((inp) => {
      inp.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateTco();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        sizeInput.value = p.size;
        hoursInput.value = p.hours;
        ioInput.value = p.io;
        branchesInput.value = p.branches;
        updateTco();
      });
    });
    updateTco();

    /* 4. Accordion */
    rootEl.querySelectorAll('#cloudTraps .accordion-item').forEach((item) => {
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
        q: '1. Что конкретно означает архитектурный принцип «The Log is the Database» в AWS Aurora и Neon?',
        options: [
          'База вообще не хранит таблицы, а каждый SELECT каждый раз перечитывает весь журнал с начала времён.',
          'Compute-узел отправляет в распределённый слой хранения только компактные записи WAL (redo), а не 8–16 КБ грязные страницы данных; сборкой страниц, репликацией и бэкапами занимается слой хранения.',
          'Вся база хранится исключительно в текстовых логах приложения.',
          'В такой БД полностью отключён кэш страниц в оперативной памяти.'
        ],
        answer: 1,
        explanation: 'Передача только WAL-дельт вместо целых страниц (и без Full Page Writes / Doublewrite) кратно снижает сетевой I/O и ускоряет восстановление после сбоя.'
      },
      {
        q: '2. После переезда высоконагруженного write-heavy сервиса на AWS Aurora Standard счёт за месяц неожиданно вырос в 2.5 раза, хотя размер Compute не менялся. Какую строку счёта нужно проверить первой и как её исправить?',
        options: [
          'Строку I/O Requests ($0.20 за миллион операций к storage-слою) — при доле I/O выше ~25–30% чека выгодно переключить кластер в тариф Aurora I/O-Optimized или увеличить RAM для роста cache hit ratio.',
          'Строку DNS-запросов Route53.',
          'Строку хранения логов ошибок парсера SQL.',
          'Стоимость SSL-сертификатов подключения.'
        ],
        answer: 0,
        explanation: 'Поштучная тарификация I/O — главный источник сюрпризов в Aurora Standard на базах с промахами кэша и активной записью. Переход на I/O-Optimized фиксирует предсказуемый чек.'
      },
      {
        q: '3. Как Neon создаёт изолированную ветку 500 ГБ базы данных под новый Pull Request за ~1 секунду?',
        options: [
          'Копирует все 500 ГБ данных на отдельный NVMe-диск в фоне за счёт параллельного сжатия.',
          'Выполняет pg_dump и pg_restore в памяти.',
          'Использует Copy-on-Write поверх LSN в Pageserver: фиксирует указатель на момент времени родительской ветки, а физически сохраняет только новые страницы, изменённые в ветке.',
          'Создаёт пустую базу без данных и имитирует ответы на запросы.'
        ],
        answer: 2,
        explanation: 'Поскольку страницы в Pageserver иммутабельны и версионированы по LSN, форк базы сводится к созданию метаданных новой ветки без копирования байтов.'
      },
      {
        q: '4. Команда запускает платёжный сервис с жёстким SLA p99 < 25 мс и ровным трафиком 24/7, где время от времени случаются паузы трафика на 5 минут ночью. Стоит ли включать для него агрессивный scale-to-zero в Serverless Postgres?',
        options: [
          'Да, scale-to-zero ускоряет p99 за счёт очистки памяти.',
          'Да, потому что пробуждение compute занимает менее 1 миллисекунды.',
          'Без разницы: при scale-to-zero кэш shared_buffers остаётся прогретым.',
          'Нет: холодный старт compute (300–800 мс) плюс прогрев пустого Buffer Pool нарушат SLA p99 на первых запросах после паузы; нужно держать минимальный горячий compute.'
        ],
        answer: 3,
        explanation: 'Scale-to-zero идеален для dev/staging/preview и некритичных к первому отклику сервисов, но для жёсткого p99 в продакшене оставляют тёплый минимум compute.'
      },
      {
        q: '5. Чем архитектура хранения Supabase принципиально отличается от Neon и AWS Aurora?',
        options: [
          'Supabase работает на стандартном PostgreSQL с обычным облачным блочным диском, добавляя поверх него платформу (Auth, PostgREST, Realtime, Supavisor), а не проприетарный разделённый storage-слой.',
          'Supabase использует движок InnoDB от MySQL.',
          'Supabase хранит все таблицы исключительно в Cloudflare R2 без локального диска.',
          'Supabase не поддерживает SQL-запросы и работает только через GraphQL.'
        ],
        answer: 0,
        explanation: 'Supabase — это BaaS-платформа вокруг классического PostgreSQL. Плюсы — прозрачный биллинг без счёта за I/O и лёгкая переносимость; минус — нет разделённого CoW storage-слоя.'
      },
      {
        q: '6. Вы подключаете 1 500 параллельных AWS Lambda функций к облачному PostgreSQL. Что произойдёт без внешнего пулера соединений и как правильно организовать доступ?',
        options: [
          'PostgreSQL автоматически объединит все 1 500 TCP-соединений в один поток без потерь.',
          'Lambda-функции автоматически кэшируют соединения между разными контейнерами.',
          'Каждый коннект породит отдельный процесс Postgres (~5–10 МБ RAM), база упрётся в max_connections и переключение контекста; нужен внешний пулер (RDS Proxy / PgBouncer / Supavisor) или HTTP-прокси.',
          'Достаточно выставить max_connections = 50000 на сервере с 4 ГБ RAM.'
        ],
        answer: 2,
        explanation: 'Serverless-функции создают всплески короткоживущих соединений, которые быстро исчерпывают лимит процессов Postgres. Внешний transaction pooler перед БД обязателен.'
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
