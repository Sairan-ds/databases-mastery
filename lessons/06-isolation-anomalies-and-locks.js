window.DB_LESSONS['06-isolation-anomalies-and-locks'] = {
  lead: 'Названия уровней изоляции из стандарта SQL-92 вводят инженеров в заблуждение уже тридцать лет: «Repeatable Read» в PostgreSQL и в MySQL работают по-разному, а «Read Committed» спокойно пропускает потерю денег при параллельных списаниях. Разбираем реальные аномалии, Write Skew, SSI, Gap Locks и защитные паттерны.',
  html: `
    <section class="lesson-section">
      <h2 id="sql92-myth">Почему табличка из стандарта SQL-92 обманчива</h2>
      <p>Почти на каждом собеседовании рисуют матрицу из стандарта ANSI SQL-92: четыре уровня изоляции и три аномалии (Dirty Read, Non-Repeatable Read, Phantom Read). Проблема в том, что в 1995 году Hal Berenson и Джим Грей доказали в знаменитой статье <em>«A Critique of ANSI SQL Isolation Levels»</em>: эта матрица была написана под старую пессимистическую блокировку (2PL) и вообще <strong>не описывает MVCC</strong>.</p>
      <p>Из-за этой двусмысленности базы под одним и тем же названием дают разные гарантии:</p>
      <ul>
        <li><strong>Read Uncommitted в PostgreSQL не существует:</strong> если вы запросите <code>READ UNCOMMITTED</code>, Postgres тихо поднимет уровень до <code>READ COMMITTED</code>. Грязных чтений (Dirty Read) в Postgres нет физически.</li>
        <li><strong>Repeatable Read в PostgreSQL — это Snapshot Isolation (SI):</strong> транзакция получает один снимок в начале. Фантомных чтений (Phantom Read) в нём нет, и потерянное обновление (Lost Update) на одной строке он пресекает ошибкой <code>40001</code>, но пропускает <strong>Write Skew</strong>.</li>
        <li><strong>Repeatable Read в MySQL InnoDB — гибрид MVCC и Next-Key Locks:</strong> обычные <code>SELECT</code> читают из снимка, а <code>UPDATE / SELECT ... FOR UPDATE</code> ставят блокировки на строки и промежутки между ними (<strong>Gap Locks</strong>) по текущим данным. Причём простой <code>READ-MODIFY-WRITE</code> без <code>FOR UPDATE</code> в MySQL может пропустить Lost Update, если чтение было из старого снимка!</li>
        <li><strong>CockroachDB работает только в Serializable</strong> (по умолчанию), а Oracle под именем <code>SERIALIZABLE</code> на самом деле реализует лишь Snapshot Isolation.</li>
      </ul>
    </section>

    <section class="lesson-section">
      <h2 id="write-skew-ssi">Write Skew и как Serializable Snapshot Isolation (SSI) его ловит</h2>
      <p>Самая коварная аномалия в финансовых и складских системах — <strong>Write Skew</strong> (асимметрия записи). Её классический пример: правило больницы «на дежурстве должен оставаться минимум один врач». Сейчас дежурят Алиса и Боб (итого 2). В одну миллисекунду оба нажимают кнопку «уйти с дежурства»:</p>
      <ol>
        <li>Транзакция T1 (Алиса) в <code>REPEATABLE READ</code> (Snapshot Isolation) проверяет: <code>SELECT count(*) FROM doctors WHERE on_call = true;</code> → видит <strong>2</strong>.</li>
        <li>Транзакция T2 (Боб) в том же снимке проверяет: <code>SELECT count(*) FROM doctors WHERE on_call = true;</code> → тоже видит <strong>2</strong>.</li>
        <li>T1 выполняет <code>UPDATE doctors SET on_call = false WHERE name = 'Alice';</code> и коммитится.</li>
        <li>T2 выполняет <code>UPDATE doctors SET on_call = false WHERE name = 'Bob';</code> и тоже коммитится — строки <strong>разные</strong>, строковых конфликтов нет!</li>
      </ol>
      <p>Итог: в больнице осталось <strong>0 дежурных врачей</strong>, хотя обе транзакции выполнились на <code>REPEATABLE READ</code> без единой ошибки. То же самое происходит при списании с двух связанных счетов с общим лимитом овердрафта или бронировании переговорки на пересекающееся время.</p>
      <p>Чтобы остановить Write Skew без тяжёлой пессимистической блокировки всей таблицы (2PL), PostgreSQL с версии 9.1 реализует <strong>SSI (Serializable Snapshot Isolation)</strong>. Движок не блокирует читателей, но ставит лёгкие неблокирующие маркеры <strong>SIREAD locks</strong> на прочитанные строки и страницы и строит в памяти граф зависимостей <code>rw-antidependency</code> (транзакция A прочитала данные, которые позже изменила транзакция B). Как только обнаруживается опасная структура из двух смежных <code>rw</code>-рёбер (цикл зависимостей), PostgreSQL немедленно прерывает одну из транзакций с кодом <code>SQLSTATE 40001 (could not serialize access due to read/write dependencies)</code>. Код приложения ловит <code>40001</code> и повторяет транзакцию.</p>

      <div class="widget-card" id="isoDiagramWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Механика Write Skew, SSI и блокировок (2PL / Gap Locks)</div>
            <div class="widget-subtitle">Кликните по любому элементу, чтобы увидеть, как транзакции конфликтуют и как движки ловят аномалию</div>
          </div>
          <span class="badge badge-cobalt">Concurrency &amp; SSI Map</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 266" role="img" aria-label="Граф rw-зависимостей Write Skew, маркеры SIREAD и механизмы блокировок">
              <defs>
                <marker id="l06Arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="460" height="238" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ЦИКЛ WRITE SKEW (RW-АНТИЗАВИСИМОСТЬ)</text>

              <rect x="490" y="14" width="276" height="238" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="504" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ЗАЩИТА ДВИЖКОВ И ПРИЛОЖЕНИЯ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="208" y1="80" x2="274" y2="80" marker-end="url(#l06Arrow)" />
                <line class="svg-arrow" x1="274" y1="100" x2="208" y2="100" marker-end="url(#l06Arrow)" />
                <line class="svg-arrow" x1="120" y1="114" x2="120" y2="164" marker-end="url(#l06Arrow)" />
                <line class="svg-arrow" x1="366" y1="114" x2="366" y2="164" marker-end="url(#l06Arrow)" />
                <line class="svg-arrow" x1="458" y1="90" x2="506" y2="78" marker-end="url(#l06Arrow)" />
                <line class="svg-arrow" x1="458" y1="196" x2="506" y2="152" marker-end="url(#l06Arrow)" />
              </g>

              <g class="svg-node active" data-node="t1" tabindex="0">
                <rect x="30" y="52" width="176" height="60" rx="10" />
                <text class="node-label" x="118" y="75" text-anchor="middle">Транзакция T1</text>
                <text class="node-sub" x="118" y="93" text-anchor="middle">читает {A, B} → правит A</text>
              </g>

              <g class="svg-node" data-node="t2" tabindex="0">
                <rect x="276" y="52" width="180" height="60" rx="10" />
                <text class="node-label" x="366" y="75" text-anchor="middle">Транзакция T2</text>
                <text class="node-sub" x="366" y="93" text-anchor="middle">читает {A, B} → правит B</text>
              </g>

              <g class="svg-node" data-node="rowA" tabindex="0">
                <rect x="30" y="166" width="176" height="62" rx="10" />
                <text class="node-label" x="118" y="191" text-anchor="middle">Строка A (Алиса)</text>
                <text class="node-sub" x="118" y="209" text-anchor="middle">Row Lock от T1 · SIREAD от T2</text>
              </g>

              <g class="svg-node" data-node="rowB" tabindex="0">
                <rect x="276" y="166" width="180" height="62" rx="10" />
                <text class="node-label" x="366" y="191" text-anchor="middle">Строка B (Боб)</text>
                <text class="node-sub" x="366" y="209" text-anchor="middle">Row Lock от T2 · SIREAD от T1</text>
              </g>

              <g class="svg-node" data-node="ssi" tabindex="0">
                <rect x="508" y="50" width="242" height="56" rx="10" />
                <text class="node-label" x="629" y="73" text-anchor="middle">PostgreSQL SSI (SIREAD)</text>
                <text class="node-sub" x="629" y="91" text-anchor="middle">ловит цикл → ABORT 40001</text>
              </g>

              <g class="svg-node" data-node="gaplock" tabindex="0">
                <rect x="508" y="122" width="242" height="56" rx="10" />
                <text class="node-label" x="629" y="145" text-anchor="middle">InnoDB Next-Key / Gap Locks</text>
                <text class="node-sub" x="629" y="163" text-anchor="middle">блокирует диапазон (риск Deadlock)</text>
              </g>

              <g class="svg-node" data-node="forupdate" tabindex="0">
                <rect x="508" y="194" width="242" height="44" rx="8" />
                <text class="node-label" x="629" y="213" text-anchor="middle">Явный SELECT FOR UPDATE</text>
                <text class="node-sub" x="629" y="228" text-anchor="middle">материализация конфликта в SQL</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="isoInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="anomaly-matrix">Интерактивная матрица: что реально произойдёт в PostgreSQL, MySQL и CockroachDB</h2>
      <p>Выберите уровень изоляции конкретной СУБД и тип конкурентной аномалии ниже, чтобы увидеть, допустит ли движок повреждение инварианта, заблокирует ли вторую транзакцию или прервёт её с ошибкой ретрая.</p>

      <div class="widget-card" id="isoMatrixWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Симулятор изоляции: проверка аномалий по СУБД</div>
            <div class="widget-subtitle">Переключайте движок/уровень и сценарий конфликта, чтобы проверить гарантии и защиту</div>
          </div>
          <span class="badge badge-accent">Hermitage Isolation Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="isoEnginePresets">
            <button type="button" class="preset-btn active" data-engine="pg_rc">PostgreSQL Read Committed</button>
            <button type="button" class="preset-btn" data-engine="pg_rr">PostgreSQL Repeatable Read (SI)</button>
            <button type="button" class="preset-btn" data-engine="pg_ser">PostgreSQL Serializable (SSI)</button>
            <button type="button" class="preset-btn" data-engine="my_rc">MySQL Read Committed</button>
            <button type="button" class="preset-btn" data-engine="my_rr">MySQL Repeatable Read</button>
            <button type="button" class="preset-btn" data-engine="crdb_ser">CockroachDB Serializable</button>
          </div>

          <div class="preset-row" id="isoScenarioPresets">
            <button type="button" class="preset-btn active" data-scen="lost_update">Lost Update (read-modify-write)</button>
            <button type="button" class="preset-btn" data-scen="write_skew">Write Skew (2 врача на смене)</button>
            <button type="button" class="preset-btn" data-scen="phantom">Phantom Read (вставка в диапазон)</button>
            <button type="button" class="preset-btn" data-scen="read_skew">Read Skew (перевод между счетами)</button>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Исход сценария</div>
              <div class="metric-value" id="isoOutcomeOut">Аномалия!</div>
              <div class="metric-hint" id="isoOutcomeHint">Потеря денег без ошибки БД</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Поведение транзакции T2</div>
              <div class="metric-value" id="isoBehaviorOut">Перезаписывает</div>
              <div class="metric-hint" id="isoBehaviorHint">Без ретрая или блокировки</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Нужен ли retry-цикл в коде?</div>
              <div class="metric-value" id="isoRetryOut">Нет</div>
              <div class="metric-hint" id="isoRetryHint">Но нужен явный lock или версия</div>
            </div>
          </div>

          <div class="bar-rows" id="isoBars"></div>
          <div class="calc-verdict" id="isoVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="row-gap-deadlocks">Row Locks, Gap Locks в MySQL и природа дедлоков</h2>
      <p>На <code>READ COMMITTED</code> в PostgreSQL два параллельных запроса <code>UPDATE accounts SET balance = balance - 100 WHERE id = 1;</code> не теряют обновление: первый берёт строковую блокировку (row-level lock), второй ждёт его коммита, затем <em>перечитывает</em> свежую закоммиченную версию строки и применяет своё вычитание уже к новому балансу. Потеря обновления (Lost Update) происходит, только когда вы вынесли логику в код приложения: сделали отдельный <code>SELECT balance</code>, посчитали в Go/Java <code>newBalance = balance - 100</code> и отправили <code>UPDATE ... SET balance = $1</code>.</p>
      <p>В MySQL InnoDB на уровне <code>REPEATABLE READ</code> (стоит по умолчанию!) появляется дополнительный слой — <strong>Gap Locks</strong> и <strong>Next-Key Locks</strong>. Если транзакция делает <code>SELECT * FROM orders WHERE user_id = 42 FOR UPDATE</code> (или даже обычный <code>UPDATE</code> по неуникальному индексу), InnoDB блокирует не только найденные строки, но и <em>промежутки (gaps) в B-Tree индексе вокруг них</em>, чтобы другая транзакция не могла вставить фантомную строку с <code>user_id = 42</code>.</p>
      <p>Обратная сторона Gap Locks — <strong>внезапные дедлоки на INSERT</strong>, которые ставят в тупик разработчиков, перешедших с Postgres на MySQL. Две транзакции могут вставлять строки с совершенно разными ключами, но попасть в один и тот же заблокированный промежуток индекса (Insert Intention Lock vs Gap Lock) и получить <code>Error 1213: Deadlock found when trying to get lock</code>. Именно поэтому в крупных инсталляциях MySQL команды нередко осознанно переключают уровень изоляции на <code>READ COMMITTED</code> (отключая большинство Gap Locks) в паре с <code>binlog_format = ROW</code>.</p>

      <div class="callout callout-trap">
        <div class="callout-title">Скрытая ловушка: блокировки внешних ключей (FOREIGN KEY) в PostgreSQL</div>
        <p>Вставка строки в дочернюю таблицу <code>order_items(order_id)</code> в PostgreSQL ставит лёгкую блокировку <code>FOR KEY SHARE</code> на родительскую строку в <code>orders</code>. Если параллельно другая транзакция делает <code>UPDATE orders SET status = 'paid'</code>, она берёт <code>FOR NO KEY UPDATE</code> (если не меняются ключевые поля) — эти две блокировки совместимы. Но если в коде стоит излишний <code>SELECT ... FOR UPDATE</code> на родительский заказ, он конфликтует с <code>FOR KEY SHARE</code> и неожиданно выстраивает все вставки позиций в очередь (или в дедлок). Для обновления неключевых полей в Postgres используйте <code>SELECT ... FOR NO KEY UPDATE</code>.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="locking-patterns">Четыре рабочих паттерна защиты инвариантов в коде</h2>
      <p>Знать теорию изоляции мало — нужно понимать, какой инструмент выбрать под конкретную бизнес-операцию: списание денег, очередь воркеров, редактирование карточки в админке или сложное правило по нескольким таблицам. Переключите вкладки ниже, чтобы сравнить четыре боевых паттерна.</p>

      <div class="widget-card" id="lockPatternsTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Паттерны конкурентного доступа в продакшене</div>
            <div class="widget-subtitle">От пессимистического FOR UPDATE до оптимистических версий и SKIP LOCKED</div>
          </div>
          <span class="badge badge-violet">Concurrency Patterns</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="pess">SELECT FOR UPDATE</button>
            <button type="button" class="tab-btn" data-tab="skip">FOR UPDATE SKIP LOCKED</button>
            <button type="button" class="tab-btn" data-tab="opt">Optimistic (version)</button>
            <button type="button" class="tab-btn" data-tab="ssi">SERIALIZABLE + Retry</button>
          </div>

          <div class="tab-panel active" data-panel="pess">
            <p><strong>Где лучший выбор:</strong> горячие строки с высокой вероятностью конфликта (кошельки, остатки популярного товара, лимит промокода).</p>
            <p><strong>Правило против дедлоков:</strong> при блокировке нескольких строк (например, перевод с кошелька A на кошелёк B) всегда сортируйте ID в строго одинаковом порядке (<code>ORDER BY id ASC</code>), прежде чем брать lock.</p>
            <pre><code>BEGIN;
SELECT id, balance FROM accounts
WHERE id IN ($1, $2)
ORDER BY id ASC
FOR NO KEY UPDATE;
-- проверяем баланс в коде и обновляем оба счёта
COMMIT;</code></pre>
          </div>

          <div class="tab-panel" data-panel="skip">
            <p><strong>Где лучший выбор:</strong> Outbox-паттерн и очереди фоновых задач прямо в PostgreSQL или MySQL 8+.</p>
            <p><strong>Почему работает быстро:</strong> 20 параллельных воркеров одновременно забирают свободные задачи, мгновенно перепрыгивая через строки, которые уже заблокированы соседями. Нет очередей ожидания и дедлоков.</p>
            <pre><code>WITH next_job AS (
  SELECT id FROM outbox_jobs
  WHERE status = 'pending' AND run_at &lt;= now()
  ORDER BY run_at ASC
  LIMIT 10
  FOR UPDATE SKIP LOCKED
)
UPDATE outbox_jobs SET status = 'processing'
WHERE id IN (SELECT id FROM next_job)
RETURNING *;</code></pre>
          </div>

          <div class="tab-panel" data-panel="opt">
            <p><strong>Где лучший выбор:</strong> низкая частота конфликтов и длительное редактирование человеком (форма товара в админке, профиль клиента). Не держит блокировки БД, пока пользователь думает.</p>
            <p><strong>Механика:</strong> строка несёт счётчик <code>version</code>. При сохранении проверяем, что версия не изменилась. Если <code>rows_affected = 0</code>, возвращаем клиенту <code>409 Conflict</code> или перечитываем и повторяем.</p>
            <pre><code>UPDATE products
SET price = $1, version = version + 1
WHERE id = $2 AND version = $3;
-- если обновлено 0 строк — кто-то успел изменить товар раньше</code></pre>
          </div>

          <div class="tab-panel" data-panel="ssi">
            <p><strong>Где лучший выбор:</strong> сложные кросс-строковые инварианты (Write Skew, бронирование слотов без жёсткой родительской сущности), где сложно материализовать единый объект блокировки.</p>
            <p><strong>Обязательное требование:</strong> оберните транзакцию в идемпотентный цикл повторов с экспоненциальной задержкой на <code>SQLSTATE 40001</code> (serialization failure) и <code>40P01</code> (deadlock). Держите транзакцию максимально короткой и без внешних HTTP-вызовов внутри.</p>
          </div>
        </div>
      </div>

      <div class="callout callout-note">
        <div class="callout-title">Материализация конфликта вместо SERIALIZABLE</div>
        <p>В примере с бронированием переговорки на время <code>[10:00, 11:00)</code> даже <code>SELECT FOR UPDATE</code> не сработает, если в базе ещё нет ни одной строки за этот день — блокировать просто нечего! В PostgreSQL эту задачу элегантно решает ограничение исключения <code>EXCLUDE USING gist (room_id WITH =, during WITH &amp;&amp;)</code> прямо в схеме таблицы: сам индекс GiST атомарно запретит пересечение интервалов на любом уровне изоляции без ретраев <code>40001</code>.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Разберите шесть боевых ситуаций с деньгами, очередями, Gap Locks и Write Skew.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: найдите потенциальный Lost Update или Write Skew в своём коде</div>
        <p>Выберите один критичный бизнес-эндпоинт в вашем проекте (списание бонусов, резерв товара, отмена заказа, обработка вебхука). Проследите в коде путь от <code>SELECT</code> до <code>UPDATE/INSERT</code> и запишите в заметки: (1) на каком уровне изоляции выполняется транзакция; (2) что случится, если два одинаковых запроса придут одновременно в одну миллисекунду; (3) есть ли защита в БД (уникальный индекс, <code>FOR UPDATE</code>, проверка <code>version</code>, <code>SERIALIZABLE</code> + retry) или система держится только на удаче.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Hal Berenson, Phil Bernstein, Jim Gray et al. — «A Critique of ANSI SQL Isolation Levels» (SIGMOD 1995)</strong> — классическая статья, формализовавшая Snapshot Isolation, Lost Update и Write Skew.</li>
        <li><strong>Martin Kleppmann — Hermitage: Testing Transaction Isolation Levels (GitHub)</strong> — практический набор воспроизводимых SQL-тестов, показывающий реальное поведение Postgres, MySQL, Oracle, SQL Server и CockroachDB.</li>
        <li><strong>Dan R. K. Ports &amp; Kevin Grittner — «Serializable Snapshot Isolation in PostgreSQL» (VLDB 2012)</strong> — подробное описание реализации SSI и маркеров <code>SIREAD</code> в PostgreSQL.</li>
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

    /* 1. Interactive Concurrency & SSI Diagram */
    const nodeDetails = {
      t1: {
        title: 'Транзакция T1 (уход Алисы с дежурства)',
        badge: 'Читает {A, B} → правит A',
        desc: 'T1 открывает снимок, видит двух активных врачей (Алису и Боба) и обновляет только строку Алисы. Так как T2 позже изменит строку Боба, прочитанную T1, между ними возникает rw-антизависимость T1 → T2.',
        leftLabel: 'Что видит Snapshot Isolation',
        leftVal: 'T1 не конфликтует по записи с T2 (разные строки), поэтому SI спокойно коммитит T1.',
        rightLabel: 'Что видит SSI',
        rightVal: 'Отмечает, что T1 взяла SIREAD-маркер на строку Боба, а T2 её изменила.'
      },
      t2: {
        title: 'Транзакция T2 (уход Боба с дежурства)',
        badge: 'Читает {A, B} → правит B',
        desc: 'T2 работает параллельно в том же снимке: тоже видит двух врачей и обновляет строку Боба. Поскольку T1 изменила строку Алисы, прочитанную T2, возникает обратное ребро T2 → T1.',
        leftLabel: 'Опасный цикл',
        leftVal: 'Две встречные rw-зависимости T1 ↔ T2 означают, что результат не соответствует ни порядку (T1 затем T2), ни (T2 затем T1).',
        rightLabel: 'Действие SSI',
        rightVal: 'При попытке коммита T2 PostgreSQL прерывает её с SQLSTATE 40001. Повтор T2 увидит 1 врача и откажет Бобу.'
      },
      rowA: {
        title: 'Строка A (Алиса)',
        badge: 'Row Lock T1 + SIREAD T2',
        desc: 'T1 держит обычную эксклюзивную строковую блокировку на A. T2 не блокируется при чтении A (благодаря MVCC), но в режиме SERIALIZABLE оставляет предикатный маркер SIREAD.',
        leftLabel: 'Отличие SIREAD от Lock',
        leftVal: 'SIREAD-маркер никого не заставляет ждать — он лишь фиксирует факт чтения в специальной таблице памяти.',
        rightLabel: 'Ограничение памяти',
        rightVal: 'Если SIREAD-маркеров слишком много, Postgres укрупняет их со строки до страницы или таблицы, что повышает число ложных 40001.'
      },
      rowB: {
        title: 'Строка B (Боб)',
        badge: 'Row Lock T2 + SIREAD T1',
        desc: 'T2 держит строковую блокировку на B, пока T1 имеет на неё SIREAD-маркер. Строки A и B не пересекаются, поэтому обычные строковые блокировки и стандартный MVCC конфликта не замечают.',
        leftLabel: 'Почему это так коварно',
        leftVal: 'В тестах на одном потоке код работает безупречно; баг проявляется только под гонкой в продакшене.',
        rightLabel: 'Схожие кейсы',
        rightVal: 'Двойная трата с двух счетов, овербукинг переговорки, дубль уникального бизнес-правила без UNIQUE-индекса.'
      },
      ssi: {
        title: 'PostgreSQL SSI (Serializable Snapshot Isolation)',
        badge: 'Оптимистичный Serializable',
        desc: 'Позволяет читателям и писателям не блокировать друг друга, но отслеживает опасные rw-структуры. Даёт строгую сериализуемость ценой редких ложных откатов (40001) и требования retry-цикла в коде.',
        leftLabel: 'Главное условие внедрения',
        leftVal: 'Все транзакции, участвующие в инварианте, обязаны работать на SERIALIZABLE — смешивание с READ COMMITTED ломает защиту.',
        rightLabel: 'Цена по CPU/RAM',
        rightVal: 'Обычно 5–15% накладных расходов и рост частоты ретраев при высокой конкуренции на горячих страницах.'
      },
      gaplock: {
        title: 'MySQL InnoDB Next-Key и Gap Locks',
        badge: 'Блокировка диапазона',
        desc: 'На уровне REPEATABLE READ изменяющие запросы и SELECT FOR UPDATE в InnoDB блокируют не только найденные записи, но и пустые промежутки между ключами в B-Tree индексе.',
        leftLabel: 'Что защищает',
        leftVal: 'Предотвращает вставку фантомов в заблокированный диапазон при locking reads.',
        rightLabel: 'Побочный эффект',
        rightVal: 'Неочевидные дедлоки между параллельными INSERT в соседние ключи, если не перейти на READ COMMITTED.'
      },
      forupdate: {
        title: 'Явный SELECT ... FOR UPDATE / FOR NO KEY UPDATE',
        badge: 'Пессимистичная защита',
        desc: 'Принудительно сериализует конкурирующие транзакции на конкретных строках даже на уровне READ COMMITTED. Работает только на уже существующих строках.',
        leftLabel: 'Если строк ещё нет',
        leftVal: 'Блокируйте родительскую строку (например, строку расписания врача или аккаунта) или используйте UNIQUE / EXCLUDE constraint.',
        rightLabel: 'Защита от дедлоков',
        rightVal: 'Всегда блокируйте строки в строго детерминированном порядке (ORDER BY id ASC).'
      }
    };

    const inspectorEl = rootEl.querySelector('#isoInspector');
    const svgNodes = rootEl.querySelectorAll('#isoDiagramWidget .svg-node');

    function selectNode(key) {
      const data = nodeDetails[key] || nodeDetails.t1;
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
    selectNode('t1');

    /* 2. Interactive Hermitage Isolation Matrix Simulator */
    const matrixData = {
      pg_rc: {
        label: 'PostgreSQL Read Committed (дефолт)',
        safety: 45,
        throughput: 96,
        retryRisk: 5,
        scenarios: {
          lost_update: {
            outcome: 'Происходит!',
            outcomeHint: 'При SELECT → расчёт в коде → UPDATE',
            behavior: 'Тихо перезаписывает',
            behaviorHint: 'Одиночный атомарный UPDATE безопасен',
            retry: 'Нет (нужен lock)',
            retryHint: 'Используйте FOR NO KEY UPDATE или version',
            verdict: '<strong>Опасная зона Read Committed:</strong> если приложение прочитало баланс (1000) в T1 и T2, посчитало в памяти и отправило <code>SET balance = 900</code>, одно списание пропадёт. Защита: атомарный <code>SET balance = balance - 100</code>, <code>SELECT FOR NO KEY UPDATE</code> или оптимистичная колонка <code>version</code>.'
          },
          write_skew: {
            outcome: 'Происходит!',
            outcomeHint: 'Инвариант по 2 строкам нарушен',
            behavior: 'Обе TX коммитятся',
            behaviorHint: 'Нет отслеживания rw-зависимостей',
            retry: 'Нет (нужен lock)',
            retryHint: 'Блокируйте общую сущность или SERIALIZABLE',
            verdict: '<strong>Write Skew не ловится на Read Committed:</strong> T1 и T2 видят двух дежурных врачей и меняют разные строки без конфликтов. Решение: <code>SELECT ... FOR UPDATE</code> по всем строкам смены, материализованная строка смены или <code>SERIALIZABLE</code>.'
          },
          phantom: {
            outcome: 'Происходит!',
            outcomeHint: 'Второй SELECT в TX видит новую строку',
            behavior: 'Новый снимок на запрос',
            behaviorHint: 'Каждый оператор получает свежий snapshot',
            retry: 'Нет',
            retryHint: 'Для единого снимка нужен Repeatable Read',
            verdict: '<strong>На Read Committed снимок обновляется на каждом SQL-операторе:</strong> если между двумя <code>SELECT</code> в одной транзакции сосед вставил строку в диапазон, второй <code>SELECT</code> её увидит. Для согласованных отчётов используйте <code>REPEATABLE READ</code>.'
          },
          read_skew: {
            outcome: 'Происходит!',
            outcomeHint: 'Сумма по двум счетам «поехала»',
            behavior: 'Разные снимки для 2 SELECT',
            behaviorHint: 'Видно половину чужого перевода',
            retry: 'Нет',
            retryHint: 'Перейдите на Repeatable Read',
            verdict: '<strong>Read Skew на Read Committed:</strong> если T1 читает счёт A до чужого перевода, а счёт B — сразу после коммита перевода, итоговая сумма окажется больше или меньше реальной. <code>REPEATABLE READ</code> полностью убирает эту аномалию.'
          }
        }
      },
      pg_rr: {
        label: 'PostgreSQL Repeatable Read (Snapshot Isolation)',
        safety: 78,
        throughput: 88,
        retryRisk: 28,
        scenarios: {
          lost_update: {
            outcome: 'Защищено!',
            outcomeHint: 'Первый писатель побеждает (First-Committer-Wins)',
            behavior: 'ABORT 40001',
            behaviorHint: 'could not serialize access due to concurrent update',
            retry: 'Да (40001)',
            retryHint: 'Приложение обязано повторить T2',
            verdict: '<strong>PostgreSQL SI ловит Lost Update на одной строке:</strong> если T2 пытается обновить строку, изменённую после старта снимка T2, PostgreSQL прерывает T2 с ошибкой <code>40001</code>. Это серьёзнее, чем требует стандарт SQL-92, но требует retry-логики в приложении.'
          },
          write_skew: {
            outcome: 'Происходит!',
            outcomeHint: 'Главная дыра Snapshot Isolation',
            behavior: 'Обе TX коммитятся',
            behaviorHint: 'Разные строки — нет write-write конфликта',
            retry: 'Не спасает',
            retryHint: 'Нужен SERIALIZABLE или явный FOR UPDATE',
            verdict: '<strong>Классическая ловушка PostgreSQL Repeatable Read:</strong> инженеры часто думают, что оно защищает от любых гонок, но Snapshot Isolation проверяет только write-write конфликты на одной строке. Write Skew по разным строкам проходит свободно.'
          },
          phantom: {
            outcome: 'Защищено!',
            outcomeHint: 'Единый снимок на всю транзакцию',
            behavior: 'Стабильный диапазон',
            behaviorHint: 'Новые вставки соседей невидимы',
            retry: 'Нет',
            retryHint: 'Бесплатно за счёт MVCC-снимка',
            verdict: '<strong>Фантомных чтений в PostgreSQL Repeatable Read нет:</strong> транзакция держит один снимок MVCC от первого оператора до коммита. Вставки других транзакций в тот же диапазон останутся невидимыми.'
          },
          read_skew: {
            outcome: 'Защищено!',
            outcomeHint: 'Согласованный срез всей БД',
            behavior: 'Атомарная видимость',
            behaviorHint: 'Видит либо оба счёта до, либо оба после',
            retry: 'Нет',
            retryHint: 'Идеально для бэкапов и отчётов',
            verdict: '<strong>Read Skew полностью исключён:</strong> именно поэтому <code>pg_dump</code> и финансовые сверки запускают в транзакции <code>BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;</code>.'
          }
        }
      },
      pg_ser: {
        label: 'PostgreSQL Serializable (SSI)',
        safety: 100,
        throughput: 74,
        retryRisk: 48,
        scenarios: {
          lost_update: {
            outcome: 'Защищено!',
            outcomeHint: 'Пресекается на уровне SI + SSI',
            behavior: 'ABORT 40001',
            behaviorHint: 'Требует retry в коде приложения',
            retry: 'Обязательно (40001)',
            retryHint: 'Экспоненциальный backoff',
            verdict: '<strong>Полная защита от Lost Update:</strong> вторая транзакция получает <code>40001</code>, перечитывает свежий баланс на повторе и корректно завершает списание.'
          },
          write_skew: {
            outcome: 'Защищено!',
            outcomeHint: 'SSI отслеживает rw-цикл через SIREAD',
            behavior: 'ABORT 40001',
            behaviorHint: 'read/write dependencies among transactions',
            retry: 'Обязательно (40001)',
            retryHint: 'Ложные срабатывания тоже возможны',
            verdict: '<strong>Главное назначение SSI:</strong> маркеры <code>SIREAD</code> фиксируют, что T1 и T2 прочитали данные, изменённые друг другом. Вторая транзакция прерывается с <code>40001</code>, сохраняя последнего врача на смене.'
          },
          phantom: {
            outcome: 'Защищено!',
            outcomeHint: 'Предикатные маркеры на страницах индекса',
            behavior: 'Стабильный результат / 40001',
            behaviorHint: 'Отслеживаются даже новые вставки в диапазон',
            retry: 'Обязательно (40001)',
            retryHint: 'Держите транзакции короткими',
            verdict: '<strong>Полная защита от фантомов и write-skew с вставками:</strong> SIREAD-маркеры ставятся на индексные страницы диапазона, поэтому вставка новой строки в прочитанный интервал тоже попадёт в граф зависимостей.'
          },
          read_skew: {
            outcome: 'Защищено!',
            outcomeHint: 'Гарантия эквивалентности последовательному порядку',
            behavior: 'Согласованный снимок',
            behaviorHint: 'Для read-only добавляйте DEFERRABLE',
            retry: 'Для read-write — да',
            retryHint: 'READ ONLY DEFERRABLE не получает 40001',
            verdict: '<strong>Секрет PostgreSQL для длинных аналитических запросов в SSI:</strong> модификатор <code>ISOLATION LEVEL SERIALIZABLE READ ONLY DEFERRABLE</code> подождёт безопасный снимок на старте и гарантированно не упадёт с <code>40001</code>.'
          }
        }
      },
      my_rc: {
        label: 'MySQL InnoDB Read Committed',
        safety: 45,
        throughput: 95,
        retryRisk: 12,
        scenarios: {
          lost_update: {
            outcome: 'Происходит!',
            outcomeHint: 'При SELECT → расчёт в коде → UPDATE',
            behavior: 'Перезапись без ошибки',
            behaviorHint: 'Защита через FOR UPDATE или атомарный UPDATE',
            retry: 'Только на deadlock',
            retryHint: 'Gap Locks в основном отключены',
            verdict: '<strong>Популярный режим для высоконагруженного MySQL:</strong> в <code>READ COMMITTED</code> отключаются почти все Gap Locks, поэтому резко падает число дедлоков на вставках. Но Lost Update из кода нужно явно закрывать через <code>SELECT ... FOR UPDATE</code> или <code>version</code>.'
          },
          write_skew: {
            outcome: 'Происходит!',
            outcomeHint: 'Нет защиты от асимметрии записи',
            behavior: 'Обе TX коммитятся',
            behaviorHint: 'Разные строки не конфликтуют',
            retry: 'Не спасает',
            retryHint: 'Блокируйте общую родительскую строку',
            verdict: '<strong>Write Skew свободно проходит на MySQL Read Committed:</strong> требуется явная блокировка связанных строк (<code>FOR UPDATE</code>) или сериализация по родительскому ключу.'
          },
          phantom: {
            outcome: 'Происходит!',
            outcomeHint: 'Свежий Read View на каждый SELECT',
            behavior: 'Появляются новые строки',
            behaviorHint: 'Аналогично Postgres Read Committed',
            retry: 'Нет',
            retryHint: 'Нужен Repeatable Read для стабильного среза',
            verdict: '<strong>Каждый SELECT в MySQL Read Committed создаёт новый Read View:</strong> закоммиченные вставки соседей сразу видны внутри открытой транзакции.'
          },
          read_skew: {
            outcome: 'Происходит!',
            outcomeHint: 'Два SELECT видят разные моменты времени',
            behavior: 'Несогласованные итоги',
            behaviorHint: 'Нужен REPEATABLE READ',
            retry: 'Нет',
            retryHint: 'Для отчётов переключайте сессию в RR',
            verdict: '<strong>Read Skew возможен:</strong> как и в Postgres Read Committed, два последовательных чтения в одной транзакции могут поймать состояние до и после чужого перевода.'
          }
        }
      },
      my_rr: {
        label: 'MySQL InnoDB Repeatable Read (дефолт)',
        safety: 72,
        throughput: 82,
        retryRisk: 34,
        scenarios: {
          lost_update: {
            outcome: 'Происходит (!)',
            outcomeHint: 'Коварное отличие InnoDB от Postgres SI!',
            behavior: 'T2 перезаписывает T1',
            behaviorHint: 'UPDATE в InnoDB работает по текущим данным (current read)',
            retry: 'Нет (нужен FOR UPDATE)',
            retryHint: 'Без FOR UPDATE InnoDB не бросает 40001',
            verdict: '<strong>Ловушка, на которой обжигаются даже Senior-разработчики:</strong> в отличие от PostgreSQL, <code>REPEATABLE READ</code> в MySQL InnoDB <em>не отменяет</em> T2 при конфликте <code>SELECT → UPDATE</code>! Обычный <code>SELECT</code> читает старый снимок, а <code>UPDATE</code> берёт свежую строку и тихо затирает изменение T1. Всегда добавляйте <code>SELECT ... FOR UPDATE</code>.'
          },
          write_skew: {
            outcome: 'Происходит (без FOR UPDATE)',
            outcomeHint: 'Обычный SELECT читает снимок без Gap Lock',
            behavior: 'Обе TX коммитятся',
            behaviorHint: 'С FOR UPDATE — блокируется Gap Lock (риск Deadlock)',
            retry: 'На Error 1213 (Deadlock)',
            retryHint: 'Добавьте FOR UPDATE к первому SELECT',
            verdict: '<strong>Двойственное поведение InnoDB:</strong> простой <code>SELECT</code> не ставит блокировок, поэтому Write Skew проходит. Если добавить <code>SELECT ... FOR UPDATE</code> по условию диапазона, InnoDB поставит Next-Key / Gap Locks и остановит Write Skew, но может выдать <code>Error 1213 (Deadlock)</code>.'
          },
          phantom: {
            outcome: 'Защищено (с оговоркой)',
            outcomeHint: 'Снимок защищает SELECT, но не UPDATE!',
            behavior: '«Скрытый фантом» при UPDATE',
            behaviorHint: 'UPDATE может зацепить чужую свежую строку и сделать её видимой',
            retry: 'На deadlock',
            retryHint: 'Знаменитая аномалия InnoDB из Hermitage',
            verdict: '<strong>Известный нюанс InnoDB:</strong> обычные <code>SELECT</code> фантомов не видят. Но если внутри <code>REPEATABLE READ</code> вы выполните <code>UPDATE ... WHERE ...</code>, он обновит даже только что вставленную соседом строку, после чего эта «фантомная» строка внезапно появится в вашем следующем <code>SELECT</code>!'
          },
          read_skew: {
            outcome: 'Защищено!',
            outcomeHint: 'Единый Read View на обычные SELECT',
            behavior: 'Стабильный срез',
            behaviorHint: 'Чтение старых версий через Undo Log',
            retry: 'Нет',
            retryHint: 'Но помните про рост History List Length',
            verdict: '<strong>Обычные SELECT в MySQL Repeatable Read полностью защищены от Read Skew:</strong> движок реконструирует нужные версии из Undo Log на момент первого чтения транзакции.'
          }
        }
      },
      crdb_ser: {
        label: 'CockroachDB Serializable (дефолт)',
        safety: 100,
        throughput: 66,
        retryRisk: 52,
        scenarios: {
          lost_update: {
            outcome: 'Защищено!',
            outcomeHint: 'Строгая сериализуемость поверх MVCC + HLC',
            behavior: 'Retry / 40001',
            behaviorHint: 'Write intents и сдвиг метки времени',
            retry: 'Обязательно (40001)',
            retryHint: 'Используйте встроенный retry loop драйвера',
            verdict: '<strong>CockroachDB запрещает ослабленные уровни по умолчанию:</strong> конфликтующая запись гарантированно сериализуется либо возвращает <code>40001 (RETRY_SERIALIZABLE)</code>.'
          },
          write_skew: {
            outcome: 'Защищено!',
            outcomeHint: 'Timestamp Cache отслеживает чтения по ключам',
            behavior: 'Сдвиг timestamp или 40001',
            behaviorHint: 'Не даёт записать в прошлое относительно чужого чтения',
            retry: 'Обязательно (40001)',
            retryHint: 'Высокая конкуренция снижает TPS',
            verdict: '<strong>Write Skew невозможен в CockroachDB:</strong> каждый leaseholder держит Timestamp Cache последних чтений; попытка второй транзакции записать конфликтный ключ вынуждает её перезапуститься со свежим timestamp.'
          },
          phantom: {
            outcome: 'Защищено!',
            outcomeHint: 'Диапазоны чтений пишутся в Timestamp Cache',
            behavior: 'Сериализация диапазона',
            behaviorHint: 'Вставка в прочитанный интервал вызывает конфликт',
            retry: 'Обязательно (40001)',
            retryHint: 'Избегайте широких сканов в write-TX',
            verdict: '<strong>Фантомы исключены на уровне распределённого KV-слоя:</strong> любые вставки в диапазон, прочитанный активной транзакцией, отслеживаются через интервальный Timestamp Cache.'
          },
          read_skew: {
            outcome: 'Защищено!',
            outcomeHint: 'Согласованное чтение по HLC-метке',
            behavior: 'Атомарный срез по всем шардам',
            behaviorHint: 'С точностью до max_offset часов',
            retry: 'Редко (при uncertainty window)',
            retryHint: 'Используйте AS OF SYSTEM TIME для аналитики',
            verdict: '<strong>Глобальный согласованный срез даже между разными шардами:</strong> для быстрых аналитических чтений без конфликтов с писателями CockroachDB предлагает <code>AS OF SYSTEM TIME follower_read_timestamp()</code>.'
          }
        }
      }
    };

    let currentEngine = 'pg_rc';
    let currentScen = 'lost_update';

    const engineBtns = rootEl.querySelectorAll('#isoEnginePresets .preset-btn');
    const scenBtns = rootEl.querySelectorAll('#isoScenarioPresets .preset-btn');
    const outcomeOut = rootEl.querySelector('#isoOutcomeOut');
    const outcomeHint = rootEl.querySelector('#isoOutcomeHint');
    const behaviorOut = rootEl.querySelector('#isoBehaviorOut');
    const behaviorHint = rootEl.querySelector('#isoBehaviorHint');
    const retryOut = rootEl.querySelector('#isoRetryOut');
    const retryHint = rootEl.querySelector('#isoRetryHint');
    const barsEl = rootEl.querySelector('#isoBars');
    const verdictEl = rootEl.querySelector('#isoVerdict');

    function renderMatrix() {
      const eng = matrixData[currentEngine];
      const sc = eng.scenarios[currentScen];

      outcomeOut.textContent = sc.outcome;
      outcomeHint.textContent = sc.outcomeHint;
      behaviorOut.textContent = sc.behavior;
      behaviorHint.textContent = sc.behaviorHint;
      retryOut.textContent = sc.retry;
      retryHint.textContent = sc.retryHint;

      const bars = [
        {
          label: 'Строгость гарантий',
          val: eng.safety,
          cls: eng.safety >= 80 ? 'bar-fill-ok' : eng.safety >= 60 ? 'bar-fill-warn' : 'bar-fill-bad',
          text: `${eng.safety}/100`
        },
        {
          label: 'Пропускная способность',
          val: eng.throughput,
          cls: eng.throughput >= 80 ? 'bar-fill-ok' : eng.throughput >= 65 ? 'bar-fill-warn' : 'bar-fill-bad',
          text: `${eng.throughput}/100`
        },
        {
          label: 'Частота конфликтов / retry',
          val: eng.retryRisk,
          cls: eng.retryRisk <= 20 ? 'bar-fill-ok' : eng.retryRisk <= 40 ? 'bar-fill-warn' : 'bar-fill-bad',
          text: eng.retryRisk <= 15 ? 'низкая' : eng.retryRisk <= 35 ? 'умеренная' : 'высокая'
        }
      ];

      barsEl.innerHTML = bars
        .map((b) => `
          <div class="bar-row">
            <strong>${b.label}</strong>
            <div class="bar-track"><div class="bar-fill ${b.cls}" style="width: ${b.val}%"></div></div>
            <span class="mono" style="text-align: right; color: var(--text-secondary);">${b.text}</span>
          </div>
        `)
        .join('');

      verdictEl.innerHTML = sc.verdict;
    }

    engineBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        currentEngine = btn.dataset.engine;
        engineBtns.forEach((b) => b.classList.toggle('active', b === btn));
        renderMatrix();
      });
    });

    scenBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        currentScen = btn.dataset.scen;
        scenBtns.forEach((b) => b.classList.toggle('active', b === btn));
        renderMatrix();
      });
    });
    renderMatrix();

    /* 3. Tabs (Locking Patterns) */
    const tabBtns = rootEl.querySelectorAll('#lockPatternsTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#lockPatternsTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Quiz (6 questions, evenly spread answers 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Два клиента одновременно переводят деньги: T1 переводит со счёта 10 на счёт 20, T2 — со счёта 20 на счёт 10. Обе транзакции делают два отдельных SELECT ... FOR UPDATE по очереди, без сортировки ID. Что гарантированно начнёт происходить под нагрузкой?',
        options: [
          'Аномалия Dirty Read.',
          'Дедлоки (SQLSTATE 40P01 / Error 1213): T1 заблокирует 10 и ждёт 20, а T2 заблокирует 20 и ждёт 10.',
          'Автоматический переход в режим SERIALIZABLE.',
          'Остановка репликации WAL на реплики.'
        ],
        answer: 1,
        explanation: 'Цикл ожидания блокировок возникает из-за разного порядка захвата. Простое правило «всегда блокируй ID по возрастанию (ORDER BY id ASC)» полностью устраняет такие дедлоки.'
      },
      {
        q: '2. Система бронирования в PostgreSQL переключила транзакции на REPEATABLE READ, чтобы защититься от двойного бронирования одной комнаты на пересекающееся время. Код сначала делает SELECT count(*) пересекающихся броней, и если 0 — делает INSERT. Почему двойные брони всё равно продолжают появляться?',
        options: [
          'Потому что PostgreSQL не поддерживает REPEATABLE READ для команды INSERT.',
          'Потому что нужно было включить full_page_writes.',
          'Потому что два параллельных INSERT вставляют разные строки (Write Skew), а Snapshot Isolation в Repeatable Read ловит только конфликт обновления одной и той же существующей строки.',
          'Потому что count(*) всегда работает в Read Uncommitted.'
        ],
        answer: 2,
        explanation: 'Write Skew с новыми строками проходит через Snapshot Isolation. Надёжное решение — SERIALIZABLE (с retry 40001) либо индекс исключения EXCLUDE USING gist прямо в таблице.'
      },
      {
        q: '3. В MySQL InnoDB на уровне REPEATABLE READ (по умолчанию) транзакция прочитала баланс обычным SELECT (1000), посчитала в приложении 1000 - 100 и выполнила UPDATE accounts SET balance = 900 WHERE id = 5. Параллельно другая транзакция сделала то же самое. Чем поведение InnoDB опасно отличается от PostgreSQL REPEATABLE READ?',
        options: [
          'InnoDB не выдаст ошибку сериализации, а молча перезапишет результат первой транзакции (Lost Update), тогда как PostgreSQL прервёт вторую транзакцию ошибкой 40001.',
          'InnoDB заблокирует всю таблицу целиком на 10 секунд.',
          'PostgreSQL пропустит Lost Update, а InnoDB выдаст ошибку 40001.',
          'Обе базы поведут себя абсолютно одинаково.'
        ],
        answer: 0,
        explanation: 'В InnoDB обычный SELECT читает снимок, а UPDATE работает в режиме current read без проверки на конфликт снимков. Чтобы предотвратить Lost Update в MySQL, нужен SELECT ... FOR UPDATE, атомарный SET balance = balance - 100 или колонка version.'
      },
      {
        q: '4. Вам нужно реализовать пул из 30 воркеров, которые забирают задачи из таблицы outbox_jobs в PostgreSQL без дублирования и без простоя в очередях блокировок. Какой SQL-механизм создан именно для этого?',
        options: [
          'LOCK TABLE outbox_jobs IN ACCESS EXCLUSIVE MODE;',
          'ISOLATION LEVEL READ UNCOMMITTED + LIMIT 1.',
          'Отключить MVCC для таблицы outbox_jobs.',
          'SELECT ... ORDER BY run_at LIMIT N FOR UPDATE SKIP LOCKED.'
        ],
        answer: 3,
        explanation: 'SKIP LOCKED позволяет каждому воркеру мгновенно пропускать строки, уже захваченные другими воркерами, обеспечивая высокую параллельность без дедлоков.'
      },
      {
        q: '5. Команда перевела финансовую операцию в PostgreSQL на ISOLATION LEVEL SERIALIZABLE (SSI), но забыла добавить обработку ошибки SQLSTATE 40001 в коде сервиса. Что произойдёт в продакшене под нагрузкой?',
        options: [
          'PostgreSQL сам автоматически повторит транзакцию на сервере до 10 раз.',
          'База начнёт отдавать пользователям ошибки 500 при каждом обнаруженном rw-конфликте или укрупнении SIREAD-маркеров, так как SSI требует клиентского retry-цикла.',
          'Уровень изоляции автоматически откатится до Read Committed.',
          'Ничего страшного — ошибки 40001 случаются только при падении диска.'
        ],
        answer: 1,
        explanation: 'Сервер БД не может сам повторить многооператорную транзакцию, в которой часть решений принимал код приложения. Клиентский идемпотентный retry на 40001 обязателен для SERIALIZABLE.'
      },
      {
        q: '6. После запуска нового микросервиса на MySQL 8.4 в логах посыпались дедлоки Error 1213 на параллельных INSERT по разным ключам в одну таблицу. Какая особенность InnoDB чаще всего стоит за этим?',
        options: [
          'Слишком маленький размер страницы 8 КБ.',
          'Отсутствие первичного ключа в таблице.',
          'Gap Locks / Next-Key Locks на уровне изоляции REPEATABLE READ (по умолчанию), блокирующие пустые промежутки между ключами в индексе.',
          'Включённый механизм HOT-обновлений.'
        ],
        answer: 2,
        explanation: 'Next-Key и Gap Locks в MySQL REPEATABLE READ часто сталкиваются с Insert Intention Locks при параллельных вставках. Переход на READ COMMITTED (с binlog_format=ROW) убирает большинство Gap-дедлоков.'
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
