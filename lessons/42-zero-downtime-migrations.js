window.DB_LESSONS['42-zero-downtime-migrations'] = {
  lead: 'Один невинный ALTER TABLE в пятницу способен за 15 секунд остановить весь продакшен — даже если сама операция длится 2 миллисекунды. Разбираем механику очереди блокировок ACCESS EXCLUSIVE, паттерн Expand-Contract, безопасный Backfill и четырёхшаговый переезд с одной СУБД на другую без окна техработ.',
  html: `
    <section class="lesson-section">
      <h2 id="lock-queue-mystery">Как «мгновенный» ALTER TABLE роняет весь сервис за секунды</h2>
      <p>Разработчики знают, что в PostgreSQL 11+ команда <code>ALTER TABLE orders ADD COLUMN promo_code text DEFAULT ''</code> больше не переписывает таблицу целиком и выполняется за миллисекунды. Но на живой таблице с 3 000 RPS она всё равно регулярно вызывает полный простой сайта. Причина — <strong>эффект очереди блокировок (Lock Queue Amplification)</strong>.</p>
      <p>Почти любой <code>ALTER TABLE</code> в Postgres запрашивает блокировку <code>ACCESS EXCLUSIVE</code>, которая несовместима даже с обычным <code>SELECT</code>. Представьте, что прямо сейчас в таблице идёт долгий аналитический отчёт или забытая транзакция <code>idle in transaction</code> длиной 45 секунд (она держит <code>ACCESS SHARE</code>):</p>
      <ol>
        <li>Миграция просит <code>ACCESS EXCLUSIVE</code> и встаёт в очередь за этим долгим запросом.</li>
        <li>В ту же миллисекунду все <strong>новые</strong> <code>SELECT</code>, <code>INSERT</code> и <code>UPDATE</code> видят в очереди ожидающий <code>ACCESS EXCLUSIVE</code> и по правилам справедливости (FIFO) встают <strong>за ним</strong>.</li>
        <li>Через 3 секунды пул соединений приложения (PgBouncer / HikariCP) забит под завязку, все запросы отдают 504 Gateway Timeout, хотя сама миграция ещё даже не начала выполняться.</li>
      </ol>
      <p>Лекарство обязательно в каждом DDL-скрипте: <code>SET lock_timeout = '2s';</code> (плюс цикл ретраев с экспоненциальной паузой в инструменте миграций). Если за 2 секунды блокировку взять не удалось, миграция вежливо отменяется и мгновенно разблокирует очередь трафика, а через 10 секунд пробует снова.</p>

      <div class="callout callout-trap">
        <div class="callout-title">Правило железной дисциплины для DDL</div>
        <p>В продакшене запрещён любой <code>ALTER TABLE</code> без явного <code>lock_timeout</code> и запрещён любой <code>CREATE INDEX</code> без <code>CONCURRENTLY</code>. Автоматизируйте эту проверку в CI линтером миграций (например, <code>squawk</code> для Postgres), чтобы опасный SQL не доходил до релиза.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="expand-contract-and-cutover">Expand-Contract и переезд между СУБД без простоя</h2>
      <p>Когда нужно переименовать колонку, сменить тип данных (<code>int</code> → <code>bigint</code>) или вообще перенести данные из MySQL в PostgreSQL (либо из Cassandra в ScyllaDB), прямое изменение «за один деплой» невозможно: старые и новые инстансы приложения работают одновременно во время rolling deploy. Вместо одного разрушительного шага используют <strong>четырёхфазный Expand-Contract</strong>.</p>
      <p>Кликните по фазам на схеме ниже, чтобы увидеть порядок деплоев, требования к обратной совместимости и точку безопасного отката на каждом этапе.</p>

      <div class="widget-card" id="migFlowWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Жизненный цикл Zero-Downtime миграции: схема и межбазовый переезд</div>
            <div class="widget-subtitle">Кликните по любой фазе, чтобы проверить инварианты, риски и план отката</div>
          </div>
          <span class="badge badge-cobalt">Expand-Contract Flow</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 232" role="img" aria-label="Четыре фазы миграции без простоя: Expand и Dual-Write, Throttled Backfill, Shadow Read и Сверка, Cutover и Contract">
              <defs>
                <marker id="migArrow42" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="190" y1="88" x2="214" y2="88" marker-end="url(#migArrow42)" />
                <line class="svg-arrow" x1="382" y1="88" x2="406" y2="88" marker-end="url(#migArrow42)" />
                <line class="svg-arrow" x1="574" y1="88" x2="598" y2="88" marker-end="url(#migArrow42)" />
                <line class="svg-arrow" x1="490" y1="138" x2="490" y2="162" marker-end="url(#migArrow42)" />
                <line class="svg-arrow" x1="298" y1="138" x2="298" y2="162" marker-end="url(#migArrow42)" />
              </g>

              <g class="svg-node active" data-node="expand" tabindex="0">
                <rect x="20" y="38" width="170" height="98" rx="10" />
                <text class="node-label" x="105" y="72" text-anchor="middle">Фаза 1: Expand</text>
                <text class="node-sub" x="105" y="92" text-anchor="middle">новая колонка / БД</text>
                <text class="node-sub" x="105" y="108" text-anchor="middle">+ Dual-Write / триггер</text>
              </g>

              <g class="svg-node" data-node="backfill" tabindex="0">
                <rect x="216" y="38" width="166" height="98" rx="10" />
                <text class="node-label" x="299" y="72" text-anchor="middle">Фаза 2: Backfill</text>
                <text class="node-sub" x="299" y="92" text-anchor="middle">батчи 1–5k строк</text>
                <text class="node-sub" x="299" y="108" text-anchor="middle">троттлинг по лагу</text>
              </g>

              <g class="svg-node" data-node="shadow" tabindex="0">
                <rect x="408" y="38" width="166" height="98" rx="10" />
                <text class="node-label" x="491" y="72" text-anchor="middle">Фаза 3: Shadow Read</text>
                <text class="node-sub" x="491" y="92" text-anchor="middle">сравнение ответов</text>
                <text class="node-sub" x="491" y="108" text-anchor="middle">diff = 0.00%</text>
              </g>

              <g class="svg-node" data-node="cutover" tabindex="0">
                <rect x="600" y="38" width="162" height="98" rx="10" />
                <text class="node-label" x="681" y="72" text-anchor="middle">Фаза 4: Cutover</text>
                <text class="node-sub" x="681" y="92" text-anchor="middle">переключение чтения</text>
                <text class="node-sub" x="681" y="108" text-anchor="middle">и Contract (DROP)</text>
              </g>

              <g class="svg-node" data-node="tools" tabindex="0">
                <rect x="194" y="164" width="210" height="52" rx="10" />
                <text class="node-label" x="299" y="187" text-anchor="middle">Инструменты онлайн-DDL</text>
                <text class="node-sub" x="299" y="204" text-anchor="middle">gh-ost · pg_repack · pgroll</text>
              </g>

              <g class="svg-node" data-node="rollback" tabindex="0">
                <rect x="424" y="164" width="210" height="52" rx="10" />
                <text class="node-label" x="529" y="187" text-anchor="middle">Обратная запись (Safety Net)</text>
                <text class="node-sub" x="529" y="204" text-anchor="middle">откат за 10 с без потерь</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="migInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="ddl-simulator">Симулятор блокировок DDL и скорости Backfill</h2>
      <p>Проверьте на числах, как длина самой старой активной транзакции и наличие <code>lock_timeout</code> влияют на простой трафика, а также сколько часов займёт безопасный backfill на большой таблице без обрушения реплики.</p>

      <div class="widget-card" id="migCalcWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор очереди блокировок и Backfill-миграции</div>
            <div class="widget-subtitle">Оценка простоя от ACCESS EXCLUSIVE, времени перелива и риска lag реплики</div>
          </div>
          <span class="badge badge-accent">Migration Safety Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="migPresets">
            <button type="button" class="preset-btn active" data-preset="safeDdl">Безопасный DDL (lock_timeout 2с)</button>
            <button type="button" class="preset-btn" data-preset="disaster">Забыли lock_timeout + отчёт 40с</button>
            <button type="button" class="preset-btn" data-preset="bigBackfill">Backfill 300M строк (аккуратно)</button>
            <button type="button" class="preset-btn" data-preset="tooFast">Слишком быстрый Backfill (лаг!)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Размер таблицы (млн строк)</span>
                <span class="calc-field-val" id="migRowsVal">100 млн</span>
              </span>
              <input type="range" id="migRowsInput" min="1" max="500" step="1" value="100" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Длина самой долгой активной транзакции (сек)</span>
                <span class="calc-field-val" id="migTxVal">18 сек</span>
              </span>
              <input type="range" id="migTxInput" min="0" max="120" step="2" value="18" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Скорость Backfill (тыс. строк/сек)</span>
                <span class="calc-field-val" id="migSpeedVal">8k / сек</span>
              </span>
              <input type="range" id="migSpeedInput" min="1" max="60" step="1" value="8" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Настройка lock_timeout (0 = без таймаута!)</span>
                <span class="calc-field-val" id="migTimeoutVal">2 сек</span>
              </span>
              <input type="range" id="migTimeoutInput" min="0" max="10" step="1" value="2" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Блокировка трафика (очередь)</div>
              <div class="metric-value" id="migBlockVal">2 сек (отмена)</div>
              <div class="metric-hint" id="migBlockHint">Вместо 18 с простоя</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Длительность Backfill</div>
              <div class="metric-value" id="migDurVal">3.5 ч</div>
              <div class="metric-hint" id="migDurHint">Батчи с паузами и VACUUM</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Давление на WAL и реплику</div>
              <div class="metric-value" id="migWalVal">Умеренное</div>
              <div class="metric-hint" id="migWalHint">~22 ГБ/ч доп. WAL</div>
            </div>
          </div>

          <div class="bar-rows" id="migBars"></div>
          <div class="calc-verdict" id="migVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="deadly-ddl-traps">Пять опасных DDL-операций и их безопасные аналоги</h2>
      <p>Раскройте каждый пункт: эти пять приёмов закрывают 95% миграционных инцидентов в PostgreSQL и MySQL.</p>

      <div class="accordion-list" id="migTrapsAcc">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>1. ADD CONSTRAINT CHECK / NOT NULL / FOREIGN KEY на большой таблице</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p><strong>Опасно:</strong> <code>ALTER TABLE orders ALTER COLUMN user_id SET NOT NULL;</code> держит <code>ACCESS EXCLUSIVE</code>, пока сканирует всю таблицу (минуты на 200M строк).</p>
            <p><strong>Безопасно (2 шага):</strong> сначала <code>ALTER TABLE orders ADD CONSTRAINT chk_uid CHECK (user_id IS NOT NULL) NOT VALID;</code> (берёт короткий лок, проверяет только новые строки), затем <code>ALTER TABLE orders VALIDATE CONSTRAINT chk_uid;</code> (сканирует таблицу под <code>SHARE UPDATE EXCLUSIVE</code>, не блокируя <code>SELECT/INSERT/UPDATE/DELETE</code>). В Postgres 12+ после валидации CHECK-ограничения последующий <code>SET NOT NULL</code> проходит мгновенно без сканирования.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>2. Создание и удаление индекса (CREATE / DROP INDEX)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p><strong>Опасно:</strong> обычный <code>CREATE INDEX</code> держит <code>SHARE</code>-блокировку и полностью замораживает <code>INSERT/UPDATE/DELETE</code> на всё время сборки.</p>
            <p><strong>Безопасно:</strong> <code>CREATE INDEX CONCURRENTLY</code> (и <code>DROP INDEX CONCURRENTLY</code>). Выполняется вне блока <code>BEGIN ... COMMIT</code>, делает два прохода без блокировки записи. Проверяйте потом <code>pg_index.indisvalid</code>: если сборка упала (например, из-за дубликата в <code>UNIQUE</code>), останется невалидный индекс, который тормозит запись и не помогает чтению — его нужно удалить через <code>DROP INDEX CONCURRENTLY</code>.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>3. Смена типа колонки (int → bigint или varchar → text)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p><strong>Опасно:</strong> <code>ALTER TABLE events ALTER COLUMN id TYPE bigint;</code> физически переписывает всю таблицу и все индексы под <code>ACCESS EXCLUSIVE</code>. На таблице в 500 ГБ это многочасовой простой.</p>
            <p><strong>Безопасно:</strong> Expand-Contract (новая колонка <code>id_v2 bigint</code>, триггер/dual-write, батчевый backfill, индекс <code>CONCURRENTLY</code>, переключение) либо специализированный инструмент вроде <code>gh-ost</code> (для MySQL) / <code>pgroll</code> (для Postgres с версионированными view).</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>4. ADD COLUMN с volatile DEFAULT (например, gen_random_uuid())</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p><strong>Нюанс Postgres 11+:</strong> константный <code>DEFAULT 0</code> или <code>DEFAULT now()</code> (если не volatile) мгновенно пишется в системный каталог без переписывания таблицы. А вот <code>DEFAULT gen_random_uuid()</code> или <code>random()</code> вычисляется уникально для каждой существующей строки и <strong>переписывает всю таблицу под эксклюзивным локом</strong>. Безопасно: добавить <code>NULL</code>-колонку, заполнить батчами, потом повесить <code>DEFAULT</code> для новых строк.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>5. Удаление колонки (DROP COLUMN) в одном релизе с удалением кода</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p><strong>Опасно:</strong> во время rolling deploy старые поды ещё выполняют <code>SELECT old_col</code> или <code>SELECT *</code> (ORM!). Как только миграция удалила колонку, старые поды начинают сыпать 500-ми ошибками.</p>
            <p><strong>Безопасно:</strong> релиз №1 — приложение перестаёт читать и писать колонку (и не использует <code>SELECT *</code>); релиз №2 (через день, когда откат кода уже не нужен) — <code>DROP COLUMN</code>.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="online-tools">Шаблон безопасной миграции и инструменты: gh-ost, pg_repack, pgroll</h2>
      <p>Ниже — эталонная последовательность добавления <code>NOT NULL</code> и индекса на боевой таблице PostgreSQL в 200M строк без единой секунды блокировки записи:</p>
      <pre><code>-- Шаг 1. Короткий лок с жёстким таймаутом (проверяет только новые строки)
SET lock_timeout = '2s';
ALTER TABLE orders
  ADD CONSTRAINT orders_account_id_not_null
  CHECK (account_id IS NOT NULL) NOT VALID;

-- Шаг 2. Фоновая валидация (SHARE UPDATE EXCLUSIVE — не мешает SELECT/DML)
SET lock_timeout = '0';
ALTER TABLE orders VALIDATE CONSTRAINT orders_account_id_not_null;

-- Шаг 3. В PG 12+ SET NOT NULL видит валидный CHECK и проходит мгновенно
SET lock_timeout = '2s';
ALTER TABLE orders ALTER COLUMN account_id SET NOT NULL;
ALTER TABLE orders DROP CONSTRAINT orders_account_id_not_null;

-- Шаг 4. Индекс строго вне транзакции, без блокировки записи
CREATE INDEX CONCURRENTLY idx_orders_account_created
  ON orders (account_id, created_at DESC);</code></pre>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Инструмент</th>
              <th>СУБД</th>
              <th>Как работает</th>
              <th>Когда незаменим</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>gh-ost</strong> (GitHub)</td>
              <td class="mono">MySQL / InnoDB</td>
              <td>Создаёт теневую таблицу с новой схемой, копирует чанки, применяет дельты из binlog (без триггеров!), потом атомарно меняет имена (<code>RENAME TABLE</code>).</td>
              <td>Любой тяжёлый <code>ALTER TABLE</code> в высоконагруженном MySQL с контролем lag реплики и паузой на лету.</td>
            </tr>
            <tr>
              <td><strong>pg_repack</strong></td>
              <td class="mono">PostgreSQL</td>
              <td>Собирает чистую копию раздутой таблицы/индекса в фоне, ловит дельты через временный триггер и подменяет файлы под миллисекундным локом.</td>
              <td>Возврат дискового пространства после bloat без блокировки <code>VACUUM FULL</code>.</td>
            </tr>
            <tr>
              <td><strong>pgroll</strong> (Xata)</td>
              <td class="mono">PostgreSQL</td>
              <td>Автоматизирует Expand-Contract через версионированные схемы (views), позволяя старой и новой версиям приложения работать со схемой параллельно.</td>
              <td>Команды с частыми релизами, которые хотят стандартизировать zero-downtime миграции схем.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев по миграциям без простоя</h2>
      <p>Проверьте свои рефлексы перед тем, как запускать следующую миграцию на продакшен-таблице.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: чек-лист миграций вашей команды</div>
        <p>Откройте последние 5 файлов SQL-миграций в вашем репозитории и проверьте их по четырём пунктам, записав находки в заметки: (1) задаётся ли <code>lock_timeout</code> в раннере миграций; (2) все ли новые индексы создаются с <code>CONCURRENTLY</code>; (3) есть ли в ORM скрытые <code>SELECT *</code>, которые сломаются при Expand-Contract; (4) кто контролирует скорость backfill и lag реплик при массовых <code>UPDATE</code>.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>GitHub Engineering — «gh-ost: GitHub’s Online Schema Migration for MySQL»</strong> — архитектура безтриггерных онлайн-миграций через binlog с динамическим троттлингом.</li>
        <li><strong>Xata — pgroll &amp; Zero-Downtime Postgres Migrations</strong> — автоматизация Expand-Contract и работа с версионированными представлениями в PostgreSQL.</li>
        <li><strong>Stripe Engineering — Online Migrations at Scale</strong> — классический разбор четырёхфазного переезда платёжных таблиц без секунды простоя.</li>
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

    /* 1. Interactive Expand-Contract Diagram */
    const migNodes = {
      expand: {
        title: 'Фаза 1: Expand и включение Dual-Write',
        badge: 'Обратно совместимо',
        desc: 'Добавляем новую колонку (nullable) или новую целевую БД. Выкатываем код, который пишет изменения сразу в старое и новое место (или вешаем лёгкий триггер / CDC-коннектор), но все чтения по-прежнему идут из старого источника.',
        leftLabel: 'Цена ошибки',
        leftVal: 'Минимальна: новая колонка/БД ещё не обслуживает пользовательские чтения; можно выключить запись флагом.',
        rightLabel: 'Частый промах',
        rightVal: 'Сразу повесить NOT NULL на новую колонку до того, как все старые поды перестали писать без неё.'
      },
      backfill: {
        title: 'Фаза 2: Троттленный Backfill исторических данных',
        badge: 'Батчи + мониторинг лага',
        desc: 'Заполняем исторические строки, созданные до включения Dual-Write. Идём по первичному ключу чанками по 1 000–5 000 строк с короткой паузой и автоматическим торможением, если lag реплики превышает 1–2 секунды или растёт CPU/WAL.',
        leftLabel: 'Идемпотентность',
        leftVal: 'Backfill не должен затирать более свежие обновления, уже записанные живым трафиком (проверяйте updated_at или WHERE new_col IS NULL).',
        rightLabel: 'Гигиена Postgres',
        rightVal: 'При обновлении сотен миллионов строк следите за autovacuum, иначе таблица раздуется в два раза.'
      },
      shadow: {
        title: 'Фаза 3: Shadow Read и сверка расхождений (Diff)',
        badge: 'Доказательство 0.00% diff',
        desc: 'Приложение начинает асинхронно читать данные из новой схемы/БД параллельно со старой (например, на 5% → 50% → 100% трафика), сравнивает ответы в фоне и логирует любое расхождение, возвращая пользователю проверенный старый ответ.',
        leftLabel: 'Что выявляется здесь',
        leftVal: 'Забытые фоновые джобы, админские скрипты, отличия в сортировке NULL/UTF-8 и таймзонах.',
        rightLabel: 'Критерий перехода',
        rightVal: 'Ноль расхождений на 100% трафика минимум 24–72 часа и сопоставимый p99 latency новой БД.'
      },
      cutover: {
        title: 'Фаза 4: Cutover (переключение) и Contract (очистка)',
        badge: 'Финал без простоя',
        desc: 'Переключаем чтения (затем первичную запись) на новую схему/БД по feature-флагу. Старый код и старую колонку/таблицу НЕ удаляем в тот же день — держим период охлаждения (дни/недели) и удаляем только отдельным релизом Contract.',
        leftLabel: 'Для переезда между СУБД',
        leftVal: 'В момент переключения записи допускается короткая пауза записи на 1–3 секунды (или read-only фриз) для слива последних событий CDC.',
        rightLabel: 'Когда делать DROP',
        rightVal: 'Только после подтверждения, что ни один под, cron или аналитический ETL не обращается к старой схеме.'
      },
      tools: {
        title: 'Онлайн-инструменты (gh-ost, pg_repack, pgroll)',
        badge: 'Автоматизация',
        desc: 'Вместо ручных скриптов для пересборки таблиц используют проверенные утилиты: gh-ost меняет схему MySQL через binlog с живой паузой, pg_repack убирает bloat в Postgres без VACUUM FULL, pgroll ведёт версионированные views.',
        leftLabel: 'Требование по диску',
        leftVal: 'Большинство инструментов теневого копирования требуют свободного места минимум на 1.2× размер мигрируемой таблицы.',
        rightLabel: 'Контроль скорости',
        rightVal: 'Всегда ограничивайте throttling по replication lag и загрузке IOPS.'
      },
      rollback: {
        title: 'Обратная запись (Reverse Sync) как страховка Cutover',
        badge: 'Откат за 10 сек',
        desc: 'При переезде на новую СУБД (например, MySQL → Postgres) после переключения на новую БД на 3–7 дней включают обратную синхронизацию (CDC из новой БД в старую). Если на 2-й день всплывёт критический баг, можно мгновенно вернуть трафик назад без потери свежих заказов.',
        leftLabel: 'Что даёт команде',
        leftVal: 'Снимает страх «точки невозврата» при переезде ядра бизнеса.',
        rightLabel: 'Осторожно с петлёй',
        rightVal: 'Обязательно помечайте реплицированные записи флагом источника, чтобы прямая и обратная синхронизация не зациклились.'
      }
    };

    const inspectorEl = rootEl.querySelector('#migInspector');
    const svgNodes = rootEl.querySelectorAll('#migFlowWidget .svg-node');

    function selectMigNode(key) {
      const item = migNodes[key] || migNodes.expand;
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
      node.addEventListener('click', () => selectMigNode(node.dataset.node));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectMigNode(node.dataset.node);
        }
      });
    });
    selectMigNode('expand');

    /* 2. Lock Queue & Backfill Simulator */
    const presets = {
      safeDdl: { rows: 100, tx: 18, speed: 8, timeout: 2 },
      disaster: { rows: 150, tx: 40, speed: 10, timeout: 0 },
      bigBackfill: { rows: 300, tx: 6, speed: 6, timeout: 2 },
      tooFast: { rows: 250, tx: 10, speed: 48, timeout: 2 }
    };

    const rowsInput = rootEl.querySelector('#migRowsInput');
    const txInput = rootEl.querySelector('#migTxInput');
    const speedInput = rootEl.querySelector('#migSpeedInput');
    const timeoutInput = rootEl.querySelector('#migTimeoutInput');

    const rowsVal = rootEl.querySelector('#migRowsVal');
    const txVal = rootEl.querySelector('#migTxVal');
    const speedVal = rootEl.querySelector('#migSpeedVal');
    const timeoutVal = rootEl.querySelector('#migTimeoutVal');

    const blockVal = rootEl.querySelector('#migBlockVal');
    const blockHint = rootEl.querySelector('#migBlockHint');
    const durVal = rootEl.querySelector('#migDurVal');
    const durHint = rootEl.querySelector('#migDurHint');
    const walVal = rootEl.querySelector('#migWalVal');
    const walHint = rootEl.querySelector('#migWalHint');
    const barsEl = rootEl.querySelector('#migBars');
    const verdictEl = rootEl.querySelector('#migVerdict');
    const presetBtns = rootEl.querySelectorAll('#migPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateMigCalc() {
      const rowsM = Number(rowsInput.value); // 1..500 M
      const longTxSec = Number(txInput.value); // 0..120 s
      const speedK = Number(speedInput.value); // 1..60 k rows/s
      const lockTimeout = Number(timeoutInput.value); // 0..10 s

      rowsVal.textContent = `${rowsM} млн`;
      txVal.textContent = `${longTxSec} сек`;
      speedVal.textContent = `${speedK}k / сек`;
      timeoutVal.textContent = lockTimeout === 0 ? 'Нет (∞)' : `${lockTimeout} сек`;

      // Lock blockage time: if lockTimeout == 0, traffic queues for full longTxSec!
      const blockedSec = lockTimeout === 0 ? longTxSec : Math.min(longTxSec, lockTimeout);
      const willRetry = lockTimeout > 0 && longTxSec > lockTimeout;

      if (longTxSec === 0) {
        blockVal.textContent = '<0.1 сек';
        blockHint.textContent = 'Нет конкурирующих долгих транзакций';
      } else if (willRetry) {
        blockVal.textContent = `≤${lockTimeout} с (ретрай)`;
        blockHint.textContent = `Очередь сброшена; спасено от ${longTxSec} с простоя`;
      } else {
        blockVal.textContent = `${blockedSec} сек простоя`;
        blockHint.textContent = lockTimeout === 0 ? 'Весь трафик встал в очередь за DDL!' : 'Уложилось в окно таймаута';
      }

      // Backfill duration
      const totalSec = (rowsM * 1_000_000) / (speedK * 1000);
      const totalHours = totalSec / 3600;
      if (totalHours < 1) {
        durVal.textContent = `${Math.max(1, Math.round(totalSec / 60))} мин`;
      } else if (totalHours < 48) {
        durVal.textContent = `${totalHours.toFixed(1)} ч`;
      } else {
        durVal.textContent = `${(totalHours / 24).toFixed(1)} дн.`;
      }
      durHint.textContent = `~${Math.round((rowsM * 1_000_000) / 5000).toLocaleString('ru-RU')} батчей по 5k строк`;

      // Rough WAL generation ~ 0.8 KB per updated row -> GB/hour
      const walGbHour = Math.round(((speedK * 1000 * 800) / (1024 ** 3)) * 3600);
      let walStatus = 'Низкое';
      if (walGbHour >= 80) walStatus = 'Опасное (лаг!)';
      else if (walGbHour >= 35) walStatus = 'Повышенное';
      else if (walGbHour >= 15) walStatus = 'Умеренное';

      walVal.textContent = walStatus;
      walHint.textContent = `~${walGbHour} ГБ/ч доп. WAL (+ bloat)`;

      const lockSafety =
        lockTimeout === 0
          ? longTxSec >= 10
            ? 12
            : longTxSec > 0
            ? 28
            : 38
          : lockTimeout > 5 && longTxSec >= 6
          ? 45
          : 94;
      const replicaSafety = clamp(Math.round(100 - Math.max(0, walGbHour - 15) * 0.9), 15, 96);

      const barData = [
        {
          name: 'Защита от блокировки трафика',
          score: lockSafety,
          label: lockTimeout === 0 ? 'нет lock_timeout!' : `timeout ${lockTimeout} с`
        },
        {
          name: 'Запас прочности реплик и VACUUM',
          score: replicaSafety,
          label: `${walGbHour} ГБ/ч WAL`
        }
      ];

      barsEl.innerHTML = barData
        .map((b) => {
          const fillClass = b.score >= 70 ? 'bar-fill-ok' : b.score >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${b.name}</strong>
              <div class="bar-track"><div class="bar-fill ${fillClass}" style="width: ${b.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${b.score}/100 · ${b.label}</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (lockTimeout === 0 && longTxSec >= 10) {
        verdict = `<strong>Риск полного простоя:</strong> без <code>lock_timeout</code> DDL встанет за транзакцией на ${longTxSec} сек и заблокирует все новые <code>SELECT/INSERT</code>, исчерпав пул соединений. Обязательно добавьте <code>SET lock_timeout = '2s'</code> и цикл ретраев.`;
      } else if (lockTimeout === 0) {
        verdict = `<strong>Опасная конфигурация — <code>lock_timeout</code> отключён:</strong> даже если прямо сейчас долгих транзакций почти нет (${longTxSec} сек), любой случайный отчёт или <code>idle in transaction</code> во время деплоя остановит всю очередь запросов. Выставьте <code>SET lock_timeout = '2s'</code> перед запуском DDL.${walGbHour >= 60 ? ` Плюс Backfill (${walGbHour} ГБ/ч WAL) слишком быстрый — снизьте темп до 5–12k строк/сек.` : ''}`;
      } else if (walGbHour >= 60) {
        verdict = `<strong>Слишком агрессивный Backfill:</strong> ${speedK}k строк/сек генерируют ~${walGbHour} ГБ/ч дополнительного WAL. Это вызовет рост replication lag, всплеск IOPS на чекпоинтах и отставание autovacuum. Снизьте скорость до 5–12k строк/сек и привяжите паузу к метрике lag реплики.`;
      } else {
        verdict = `<strong>Безопасный план миграции:</strong> <code>lock_timeout = '${lockTimeout}s'</code> не даст DDL остановить трафик, а батчевый Backfill на скорости ${speedK}k строк/сек (~${walGbHour} ГБ/ч WAL) спокойно перельёт ${rowsM} млн строк за <strong>${durVal.textContent}</strong> без деградации продакшена.`;
      }

      verdictEl.innerHTML = verdict;
    }

    [rowsInput, txInput, speedInput, timeoutInput].forEach((inp) => {
      inp.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateMigCalc();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        rowsInput.value = p.rows;
        txInput.value = p.tx;
        speedInput.value = p.speed;
        timeoutInput.value = p.timeout;
        updateMigCalc();
      });
    });
    updateMigCalc();

    /* 3. Deadly DDL Traps Accordion */
    rootEl.querySelectorAll('#migTrapsAcc .accordion-item').forEach((item) => {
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
        q: '1. На таблице orders (200M строк, 3 000 RPS) запустили «быстрый» ALTER TABLE ADD COLUMN flag boolean DEFAULT false без lock_timeout. Сайт упал на 50 секунд, хотя сама команда выполняется за 2 мс. Что случилось?',
        options: [
          'PostgreSQL 16 всегда переписывает таблицу при добавлении boolean-колонки.',
          'ALTER запросил ACCESS EXCLUSIVE, встал в очередь за долгой транзакцией (например, отчётом на 50 с), а все новые SELECT/INSERT выстроились за ним и забили пул соединений.',
          'Индекс B-Tree сломался из-за значения false.',
          'PgBouncer отключился из-за нового имени колонки.'
        ],
        answer: 1,
        explanation: 'Это классический эффект очереди блокировок (lock queue amplification). Лечится только явным lock_timeout (1–3 с) и ретраем.'
      },
      {
        q: '2. Нужно добавить ограничение NOT NULL на колонку account_id в таблице на 350M строк в PostgreSQL без простоя записи. Какой порядок команд правильный?',
        options: [
          'Выполнить ALTER TABLE ... ALTER COLUMN account_id SET NOT NULL напрямую в пик нагрузки.',
          'Пересоздать таблицу с нуля через DROP TABLE.',
          'Добавить CHECK (account_id IS NOT NULL) NOT VALID (с lock_timeout), затем выполнить VALIDATE CONSTRAINT (не блокирует запись), и после этого повесить NOT NULL.',
          'Отключить транзакции и поправить системный каталог pg_attribute вручную.'
        ],
        answer: 2,
        explanation: 'NOT VALID берёт короткий лок без сканирования старых строк, а VALIDATE CONSTRAINT проверяет таблицу под SHARE UPDATE EXCLUSIVE, позволяя параллельные чтения и записи.'
      },
      {
        q: '3. Во время сборки CREATE INDEX CONCURRENTLY в PostgreSQL операция прервалась из-за найденного дубликата в UNIQUE-индексе. Что осталось в базе и что нужно сделать?',
        options: [
          'В базе остался невалидный (INVALID) индекс, который тратит ресурсы на каждое изменение строк, но не используется планировщиком — его нужно удалить через DROP INDEX CONCURRENTLY, почистить дубли и пересобрать.',
          'PostgreSQL автоматически удалил индекс и откатил все дубликаты.',
          'Индекс работает наполовину и сам достроится ночью при autovacuum.',
          'Таблица перешла в режим только для чтения до перезапуска сервера.'
        ],
        answer: 0,
        explanation: 'Невалидный индекс — частая скрытая проблема после упавшего CONCURRENTLY: он продолжает замедлять INSERT/UPDATE, оставаясь бесполезным для SELECT.'
      },
      {
        q: '4. Команда мигрирует высоконагруженный сервис с MySQL на PostgreSQL без окна техработ. Перед окончательным переключением записи (Cutover) включили Shadow Read. Какую задачу решает Shadow Read?',
        options: [
          'Ускоряет Backfill исторических данных в 10 раз.',
          'Удаляет старую базу данных сразу после первого запроса.',
          'Заменяет необходимость создавать индексы в PostgreSQL.',
          'Позволяет сравнить реальные ответы новой БД со старой на боевом трафике без влияния на пользователей и поймать скрытые расхождения (diff) до переключения.'
        ],
        answer: 3,
        explanation: 'Shadow Read доказывает на живом трафике, что данные совпадают, типы/сортировки не разъехались, а latency новой базы укладывается в SLA.'
      },
      {
        q: '5. Почему в паттерне Expand-Contract удаление старой колонки (DROP COLUMN) нельзя объединять в один релиз с кодом, который перестал её читать?',
        options: [
          'Потому что во время rolling deploy старые поды приложения ещё работают и выполняют запросы со старой колонкой — после её удаления они сразу начнут падать с ошибками SQL.',
          'Потому что PostgreSQL запрещает делать DROP COLUMN чаще раза в месяц.',
          'Потому что DROP COLUMN физически сжимает диск и занимает 10 часов.',
          'Потому что git не позволяет коммитить SQL и код вместе.'
        ],
        answer: 0,
        explanation: 'Между деплоем кода, который не обращается к колонке, и миграцией DROP COLUMN всегда должен быть отдельный шаг (и безопасный запас времени на возможный откат релиза).'
      },
      {
        q: '6. Чем инструмент gh-ost принципиально удобнее триггерных утилит (вроде pt-online-schema-change) при тяжёлом ALTER TABLE в MySQL?',
        options: [
          'Он работает только для PostgreSQL.',
          'Он переносит изменения в теневую таблицу, читая binlog (без триггеров на рабочей таблице), и позволяет динамически ставить миграцию на паузу или снижать скорость при росте lag реплики.',
          'Он меняет схему прямо в оперативной памяти без записи на диск.',
          'Он полностью отключает binlog на время миграции.'
        ],
        answer: 1,
        explanation: 'Триггеры добавляют оверхед и риск взаимных блокировок прямо в боевые транзакции, а чтение binlog в gh-ost выносит работу из критического пути и даёт гибкий троттлинг.'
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
