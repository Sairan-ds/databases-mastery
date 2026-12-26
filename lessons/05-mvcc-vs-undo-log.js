window.DB_LESSONS['05-mvcc-vs-undo-log'] = {
  lead: 'Читатели в современных OLTP-базах не блокируют писателей, а писатели не блокируют читателей — всё держится на MVCC. Но PostgreSQL и MySQL InnoDB реализовали многоверсионность двумя противоположными способами, и именно здесь рождается половина их знаменитых различий в продакшене.',
  html: `
    <section class="lesson-section">
      <h2 id="mvcc-two-worlds">Две философии MVCC: версионирование в куче против Undo Log</h2>
      <p><strong>MVCC (Multi-Version Concurrency Control)</strong> позволяет каждой транзакции видеть согласованный снимок (snapshot) данных на определённый момент времени, пока другие транзакции параллельно меняют те же строки. Когда транзакция выполняет <code>UPDATE</code>, старую версию строки нельзя сразу уничтожить: на неё всё ещё может смотреть запущенный минуту назад запрос.</p>
      <p>Главный архитектурный выбор любой реляционной СУБД — <strong>где физически хранить старые и новые версии строки</strong>. Индустрия разделилась на два лагеря:</p>
      <ul>
        <li><strong>Append-Only Heap (PostgreSQL):</strong> <code>UPDATE</code> логически эквивалентен <code>DELETE + INSERT</code>. Старая версия остаётся на месте в основной таблице (куче), получая отметку «удалена транзакцией <code>xmax</code>», а новая версия вставляется как отдельная полная строка с новым физическим адресом <code>ctid</code> и полем <code>xmin</code>. Позже фоновый <code>VACUUM</code> собирает мёртвые версии (dead tuples).</li>
        <li><strong>In-Place Update + Undo Log (MySQL InnoDB, Oracle):</strong> <code>UPDATE</code> перезаписывает строку прямо на месте в кластерном индексе. Старые значения (точнее, дельта для восстановления старой версии) копируются в отдельный кольцевой сегмент — <strong>Undo Log</strong>, а в заголовке свежей строки сохраняется ссылка <code>DB_ROLL_PTR</code> на предыдущую версию. Если старая транзакция читает строку, InnoDB «отматывает» её назад по цепочке Undo Log.</li>
      </ul>
      <p>Это одно решение тянет за собой шлейф последствий: цену обновления вторичных индексов, скорость <code>ROLLBACK</code>, раздутие таблиц (bloat) и поведение базы при забытой транзакции. Кликните по элементам схемы ниже, чтобы сравнить оба подхода в деталях.</p>

      <div class="widget-card" id="mvccDiagramWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">PostgreSQL Heap MVCC против MySQL InnoDB Undo Log</div>
            <div class="widget-subtitle">Кликните по любому блоку, чтобы увидеть, что происходит при UPDATE, ROLLBACK и длинном SELECT</div>
          </div>
          <span class="badge badge-cobalt">MVCC Internals</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 274" role="img" aria-label="Сравнение архитектуры MVCC в PostgreSQL Heap и MySQL InnoDB Undo Log">
              <defs>
                <marker id="l05Arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="368" height="246" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">POSTGRESQL: APPEND-ONLY HEAP</text>

              <rect x="398" y="14" width="368" height="246" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="412" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">MYSQL INNODB: IN-PLACE + UNDO LOG</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="198" y1="104" x2="112" y2="132" marker-end="url(#l05Arrow)" />
                <line class="svg-arrow" x1="198" y1="104" x2="284" y2="132" marker-end="url(#l05Arrow)" />
                <line class="svg-arrow" x1="194" y1="162" x2="206" y2="162" marker-end="url(#l05Arrow)" />
                <line class="svg-arrow" x1="284" y1="192" x2="220" y2="206" marker-end="url(#l05Arrow)" />

                <line class="svg-arrow" x1="582" y1="104" x2="582" y2="132" marker-end="url(#l05Arrow)" />
                <line class="svg-arrow" x1="582" y1="192" x2="582" y2="206" marker-end="url(#l05Arrow)" />
              </g>

              <g class="svg-node active" data-node="pgIndexes" tabindex="0">
                <rect x="44" y="48" width="308" height="56" rx="10" />
                <text class="node-label" x="198" y="71" text-anchor="middle">Вторичные индексы PG (указывают на ctid)</text>
                <text class="node-sub" x="198" y="88" text-anchor="middle">при non-HOT UPDATE правятся ВСЕ индексы!</text>
              </g>

              <g class="svg-node" data-node="pgOld" tabindex="0">
                <rect x="30" y="134" width="162" height="56" rx="10" />
                <text class="node-label" x="111" y="156" text-anchor="middle">Старая версия (v1)</text>
                <text class="node-sub" x="111" y="173" text-anchor="middle">xmin=100, xmax=105</text>
              </g>

              <g class="svg-node" data-node="pgNew" tabindex="0">
                <rect x="208" y="134" width="160" height="56" rx="10" />
                <text class="node-label" x="288" y="156" text-anchor="middle">Новая версия (v2)</text>
                <text class="node-sub" x="288" y="173" text-anchor="middle">xmin=105, xmax=0 · HOT?</text>
              </g>

              <g class="svg-node" data-node="pgVacuum" tabindex="0">
                <rect x="44" y="208" width="308" height="40" rx="8" />
                <text class="node-label" x="198" y="226" text-anchor="middle">VACUUM + Heap Pruning</text>
                <text class="node-sub" x="198" y="239" text-anchor="middle">вычищает dead tuples и ссылки из индексов</text>
              </g>

              <g class="svg-node" data-node="innoSec" tabindex="0">
                <rect x="428" y="48" width="308" height="56" rx="10" />
                <text class="node-label" x="582" y="71" text-anchor="middle">Вторичные индексы InnoDB (хранят PK)</text>
                <text class="node-sub" x="582" y="88" text-anchor="middle">не трогаются, если их колонка не менялась</text>
              </g>

              <g class="svg-node" data-node="innoClust" tabindex="0">
                <rect x="428" y="134" width="308" height="56" rx="10" />
                <text class="node-label" x="582" y="156" text-anchor="middle">Кластерный индекс (In-Place v2)</text>
                <text class="node-sub" x="582" y="173" text-anchor="middle">DB_TRX_ID=105 · DB_ROLL_PTR → Undo</text>
              </g>

              <g class="svg-node" data-node="innoUndo" tabindex="0">
                <rect x="428" y="208" width="308" height="40" rx="8" />
                <text class="node-label" x="582" y="226" text-anchor="middle">Undo Log (v1 → v0) + Purge Threads</text>
                <text class="node-sub" x="582" y="239" text-anchor="middle">History List Length растёт при долгих транз.</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="mvccInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="postgres-hot">Как устроен UPDATE в PostgreSQL и когда спасает HOT</h2>
      <p>Каждая строка в куче PostgreSQL несёт 23-байтовый системный заголовок, в котором лежат два ключевых числа: <code>xmin</code> (ID транзакции, создавшей версию) и <code>xmax</code> (ID транзакции, удалившей или обновившей версию; 0, если строка актуальна). Когда ваш запрос начинается, он получает снимок (Snapshot): минимальный активный XID, максимальный выданный XID и список текущих незавершённых транзакций. Сравнивая <code>xmin/xmax</code> каждой строки со своим снимком, запрос мгновенно решает, видит ли он эту версию.</p>
      <p>Вся боль PostgreSQL при частых обновлениях (именно она стала главной причиной известного переезда Uber с Postgres на MySQL в 2016 году) связана со вторичными индексами. Индекс в Postgres указывает напрямую на физический адрес кортежа <code>ctid = (страница, слот)</code>. Если у таблицы 8 индексов и вы обновили одну-единственную колонку <code>updated_at</code>, по которой построен индекс, новая версия строки получает новый <code>ctid</code> — и PostgreSQL обязан вставить новую запись во <strong>все 8 индексов</strong> (write amplification на индексах).</p>
      <p>От этой беды защищает механизм <strong>HOT (Heap-Only Tuples)</strong>. Он срабатывает автоматически, но только если выполнены <em>оба</em> условия:</p>
      <ol>
        <li>В команде <code>UPDATE</code> не изменилась <strong>ни одна</strong> колонка, входящая хоть в один индекс (включая частичные индексы, индексы по выражениям и <code>INCLUDE</code>-колонки).</li>
        <li>На <strong>той же самой 8 КБ странице</strong> таблицы есть свободное место, чтобы положить туда новую версию строки.</li>
      </ol>
      <p>Если оба условия выполнены, старая запись оставляет внутри страницы короткую ссылку на новую, а все 8 индексов вообще не трогаются! Более того, при следующем чтении этой страницы Postgres умеет на лету «подрезать» старую мёртвую версию прямо в памяти (<strong>HOT pruning</strong>), не дожидаясь полного <code>VACUUM</code>. Именно поэтому для таблиц с частыми обновлениями неиндексированных полей (баланс, счётчики, статусы) в Postgres ставят <code>ALTER TABLE ... SET (fillfactor = 80);</code> — чтобы на каждой странице всегда был запас под HOT.</p>
    </section>

    <section class="lesson-section">
      <h2 id="innodb-undo">Как устроен UPDATE в InnoDB: цена длинных транзакций и History List Length</h2>
      <p>В MySQL InnoDB таблица физически отсортирована по первичному ключу (Clustered Index), а каждый вторичный индекс хранит значение <code>PK</code>, а не адрес слота на странице. Когда вы обновляете неиндексированное поле (или даже одно из индексированных полей), InnoDB перезаписывает строку на месте в кластерном индексе. Остальные 7 вторичных индексов не меняются — их ссылка по <code>PK</code> остаётся валидной.</p>
      <p>Но у модели Undo Log есть два собственных болезненных угла:</p>
      <ul>
        <li><strong>Долгий ROLLBACK:</strong> в PostgreSQL откат транзакции, обновившей 5 млн строк, занимает <em>меньше миллисекунды</em> — достаточно пометить XID как «aborted» в <code>pg_xact</code>. В InnoDB эти 5 млн строк уже перезаписаны на месте в таблице, поэтому <code>ROLLBACK</code> (или сбой сервера) заставляет движок идти по Undo Log и физически переписывать все 5 млн строк обратно.</li>
        <li><strong>Рост History List Length (HLL):</strong> старые версии в Undo Log удаляют фоновые потоки <code>Purge</code>. Если кто-то открыл транзакцию с <code>REPEATABLE READ</code> (дефолт в MySQL!) и ушёл на обед на 2 часа, Purge не имеет права очистить ни одну версию, созданную после старта той транзакции. <strong>History List Length</strong> раздувается до миллионов записей, Undo tablespace растёт на десятки гигабайт, а все обычные <code>SELECT</code> начинают замедляться, перебирая длинные цепочки старых версий.</li>
      </ul>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Критерий</th>
              <th>PostgreSQL (Heap MVCC)</th>
              <th>MySQL InnoDB (Undo Log)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>UPDATE неиндексированного поля</strong></td>
              <td>Очень быстро при HOT (если есть место на странице), иначе правятся все индексы.</td>
              <td>Быстро всегда: правка на месте + запись дельты в Undo Log, индексы не трогаются.</td>
            </tr>
            <tr>
              <td><strong>UPDATE 1 индексированного поля (из 8 индексов)</strong></td>
              <td><strong>Тяжело:</strong> HOT не работает, вставляются новые записи во все 8 индексов.</td>
              <td><strong>Легко:</strong> обновляется только 1 затронутый вторичный индекс + кластерная строка.</td>
            </tr>
            <tr>
              <td><strong>Скорость ROLLBACK большой транзакции</strong></td>
              <td>Мгновенно (O(1) — отметка статуса транзакции).</td>
              <td>Долго (O(N) — физический откат строк по Undo Log).</td>
            </tr>
            <tr>
              <td><strong>Раздутие таблицы (Bloat)</strong></td>
              <td>Высокий риск без тюнинга Autovacuum и контроля долгих транзакций.</td>
              <td>Основная таблица почти не раздувается от UPDATE, растёт Undo tablespace.</td>
            </tr>
            <tr>
              <td><strong>Вторичный поиск по индексу</strong></td>
              <td>Прямой переход по <code>ctid</code> (1 шаг в кучу), но проверка видимости требует чтения кучи (или Visibility Map).</td>
              <td>Double lookup: поиск PK во вторичном индексе, затем поиск строки в кластерном B+Tree.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="mvcc-simulator">Лаборатория: цена UPDATE в PostgreSQL против InnoDB</h2>
      <p>Промоделируйте профиль обновлений вашей таблицы. Посмотрите, как число вторичных индексов, обновление индексированного поля и «забытая» длинная транзакция меняют реальную нагрузку на запись, накопление мёртвых версий и раздутие диска в обоих движках.</p>

      <div class="widget-card" id="mvccCalcWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор MVCC: Write Amplification и Bloat при UPDATE</div>
            <div class="widget-subtitle">Сравнение PostgreSQL (с HOT и без HOT) и MySQL InnoDB под разным профилем обновлений</div>
          </div>
          <span class="badge badge-accent">MVCC Trade-off Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="mvccPresets">
            <button type="button" class="preset-btn active" data-preset="hotBalance">Баланс (HOT-friendly)</button>
            <button type="button" class="preset-btn" data-preset="uberCase">Статус с индексами (кейс Uber)</button>
            <button type="button" class="preset-btn" data-preset="longTx">Забытая транзакция 45 мин</button>
            <button type="button" class="preset-btn" data-preset="wideTable">Много индексов + высокий RPS</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Интенсивность UPDATE (операций/сек)</span>
                <span class="calc-field-val" id="mvccUpsVal">3 000/с</span>
              </span>
              <input type="range" id="mvccUpsInput" min="200" max="15000" step="200" value="3000" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Количество вторичных индексов на таблице</span>
                <span class="calc-field-val" id="mvccIdxVal">6</span>
              </span>
              <input type="range" id="mvccIdxInput" min="0" max="12" step="1" value="6" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля UPDATE, меняющих индексированную колонку</span>
                <span class="calc-field-val" id="mvccIdxUpdVal">10%</span>
              </span>
              <input type="range" id="mvccIdxUpdInput" min="0" max="100" step="10" value="10" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Возраст самой старой открытой транзакции (мин)</span>
                <span class="calc-field-val" id="mvccAgeVal">1 мин</span>
              </span>
              <input type="range" id="mvccAgeInput" min="0" max="120" step="5" value="0" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Записей в индексы на 1 UPDATE</div>
              <div class="metric-value" id="mvccIdxOpsOut">1.6 / 0.1</div>
              <div class="metric-hint" id="mvccIdxOpsHint">PostgreSQL vs InnoDB</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Замороженный мусор (Dead / HLL)</div>
              <div class="metric-value" id="mvccDeadOut">0.2 млн</div>
              <div class="metric-hint" id="mvccDeadHint">Нельзя очистить до конца старой TX</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Прирост Bloat / Undo за окно</div>
              <div class="metric-value" id="mvccBloatOut">~45 МБ</div>
              <div class="metric-hint" id="mvccBloatHint">Давление на буферный пул</div>
            </div>
          </div>

          <div class="bar-rows" id="mvccBars"></div>
          <div class="calc-verdict" id="mvccVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="mvcc-traps">Четыре ловушки MVCC, которые регулярно кладут продакшен</h2>
      <p>Независимо от того, выбрали вы PostgreSQL или MySQL, многоверсионность ломается в одних и тех же точках: когда кто-то не даёт системе продвинуть горизонт очистки вперёд. Разберите четыре реальных инцидента.</p>

      <div class="accordion-list" id="mvccTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Транзакция в состоянии «idle in transaction»</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Бэкенд открыл транзакцию <code>BEGIN</code>, сделал <code>SELECT</code>, а затем пошёл в внешний платёжный шлюз по HTTP, который завис на 40 минут (или программист забыл <code>COMMIT</code> в ветке ошибки). Пока эта пустая транзакция держит снимок, в PostgreSQL <code>VACUUM</code> не может убрать ни одной мёртвой строки во <em>всей базе</em>, а в InnoDB останавливается <code>Purge</code> и раздувает History List Length. Защита в Postgres обязательна: <code>idle_in_transaction_session_timeout = '30s'</code>.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Аналитический отчёт на OLTP-реплике с hot_standby_feedback = on</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Команда перенесла тяжёлый двухчасовой отчёт на read-реплику PostgreSQL и включила <code>hot_standby_feedback = on</code>, чтобы реплика не отменяла запрос из-за конфликта с VACUUM. Подвох в том, что теперь реплика сообщает свой старый горизонт XID обратно на <strong>мастер</strong>. Двухчасовой отчёт на реплике останавливает очистку горячих таблиц на мастере, раздувая боевую OLTP-базу на десятки гигабайт.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Индекс на updated_at убивает HOT-обновления</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Таблица заказов в PostgreSQL имеет 9 индексов. Разработчик добавил индекс на колонку <code>updated_at</code> «для редкой выгрузки инкремента». Но <code>updated_at</code> меняется при <em>каждом</em> <code>UPDATE</code>! В ту же секунду доля HOT-обновлений (<code>n_tup_hot_upd / n_tup_upd</code>) падает с 85% до 0%, и каждое обновление статуса начинает переписывать все 9 индексов. Объём WAL и bloat индексов вырастает в несколько раз.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Незавершённый pg_dump на горячей базе</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Логический бэкап через <code>pg_dump</code> (или <code>mysqldump --single-transaction</code>) открывает одну длинную транзакцию в режиме <code>REPEATABLE READ</code>, чтобы дамп был согласованным. На базе объёмом 300 ГБ такой дамп идёт 2–3 часа — всё это время горизонт очистки заморожен. Для крупных OLTP-баз используют физические бэкапы (<code>pgBackRest</code>, <code>WAL-G</code>, <code>Percona XtraBackup</code>), которые не держат MVCC-снимок.</p>
          </div>
        </div>
      </div>

      <pre><code>-- Диагностика HOT-обновлений и долгих транзакций в PostgreSQL
SELECT relname,
       n_tup_upd,
       n_tup_hot_upd,
       round(100.0 * n_tup_hot_upd / NULLIF(n_tup_upd, 0), 1) AS hot_pct
FROM pg_stat_user_tables
WHERE n_tup_upd &gt; 10000
ORDER BY n_tup_upd DESC;

-- Поиск транзакций, которые прямо сейчас держат горизонт VACUUM
SELECT pid, state, age(backend_xmin) AS xmin_age,
       now() - xact_start AS tx_duration, left(query, 80)
FROM pg_stat_activity
WHERE backend_xmin IS NOT NULL
ORDER BY age(backend_xmin) DESC;</code></pre>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте, как знание двух моделей MVCC помогает находить причины деградации и выбирать правильные настройки.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: проверьте HOT-долю или History List Length</div>
        <p>Если у вас PostgreSQL — выполните запрос к <code>pg_stat_user_tables</code> выше и запишите в заметки 3 таблицы с самым большим <code>n_tup_upd</code> и низкой долей <code>hot_pct</code> (ниже 50%). Проверьте, какая индексированная колонка (часто <code>updated_at</code>) мешает HOT, и выставлен ли <code>idle_in_transaction_session_timeout</code>. Если у вас MySQL — проверьте <code>SHOW ENGINE INNODB STATUS</code> на значение <code>History list length</code> и убедитесь, что оно не растёт выше нескольких десятков тысяч.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Yingjun Wu, Joy Arulraj, Jiexi Lin, Ran Xian, Andrew Pavlo (CMU 15-721) — «An Empirical Evaluation of In-Memory Multi-Version Concurrency Control» (VLDB 2017)</strong> — классическое сравнение стратегий хранения версий (Append-Only, Time-Travel, Delta/Undo) и сборки мусора.</li>
        <li><strong>Егор Рогов — «PostgreSQL 14 Internals» (Postgres Professional)</strong> — глубочайший разбор снимков видимости, <code>xmin/xmax</code>, HOT-цепочек и очистки страниц в PostgreSQL.</li>
        <li><strong>MySQL 8.4 Reference Manual — InnoDB Multi-Versioning &amp; Purge Configuration</strong> — официальное описание Undo Tablespaces, <code>DB_ROLL_PTR</code> и работы потоков Purge.</li>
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

    /* 1. Interactive MVCC Diagram */
    const nodeDetails = {
      pgIndexes: {
        title: 'Вторичные индексы PostgreSQL (ссылка на ctid)',
        badge: 'Прямой указатель',
        desc: 'Каждый индекс в Postgres (включая первичный ключ) хранит физический адрес кортежа ctid = (блок, слот). Это даёт быстрый одношаговый доступ к строке в куче, но создаёт проблему при UPDATE: смена ctid требует обновить все индексы таблицы, если не сработал HOT.',
        leftLabel: 'Цена 10 индексов',
        leftVal: 'Один non-HOT UPDATE создаёт 10 новых индексных записей и 10 старых мёртвых записей, которые потом вычищает VACUUM.',
        rightLabel: 'Как улучшить',
        rightVal: 'Удалять лишние индексы на часто меняющихся полях (updated_at) и снижать fillfactor таблицы до 75–85%.'
      },
      pgOld: {
        title: 'Старая версия строки (Dead Tuple)',
        badge: 'xmin / xmax в куче',
        desc: 'После UPDATE прежняя версия строки не стирается: в её заголовок записывается xmax = ID обновляющей транзакции. Все транзакции со снимком старше xmax продолжают читать её без блокировок.',
        leftLabel: 'Когда станет мусором',
        leftVal: 'Как только завершится самая старая транзакция в кластере, чей снимок мог видеть эту версию.',
        rightLabel: 'Почему ROLLBACK мгновенный',
        rightVal: 'Если новая транзакция откатилась, достаточно отметить её XID как aborted — старая версия снова считается живой.'
      },
      pgNew: {
        title: 'Новая версия строки и HOT-цепочка',
        badge: 'Heap-Only Tuple',
        desc: 'Если не менялась ни одна индексированная колонка и на той же 8 КБ странице нашлось место, новая версия кладётся рядом и связывается со старой внутренней ссылкой. Вторичные индексы вообще не затрагиваются.',
        leftLabel: 'Условия HOT',
        leftVal: '1) Ни одна колонка из любого индекса не изменена. 2) На той же heap-странице хватает свободных байтов.',
        rightLabel: 'Встроенная мини-уборка',
        rightVal: 'HOT pruning убирает старые версии внутри страницы прямо при обычных чтениях, снижая нагрузку на VACUUM.'
      },
      pgVacuum: {
        title: 'VACUUM и очистка кучи',
        badge: 'Сборщик мусора PG',
        desc: 'Регулярно обходит страницы таблицы, удаляет ссылки на мёртвые кортежи из всех индексов, помечает освобождённые слоты в Free Space Map для повторного использования и обновляет Visibility Map.',
        leftLabel: 'Чего VACUUM не делает',
        leftVal: 'Обычный VACUUM редко возвращает место обратно в ОС — он освобождает пространство внутри файла под будущие вставки.',
        rightLabel: 'Главный враг',
        rightVal: 'Долгие транзакции и idle in transaction, замораживающие горизонт xmin.'
      },
      innoSec: {
        title: 'Вторичные индексы InnoDB (ссылка на PK)',
        badge: 'Логическая ссылка',
        desc: 'Листья вторичного индекса в InnoDB хранят не физический адрес страницы, а значение первичного ключа. Благодаря этому при обновлении неиндексированного (или другого) поля остальные индексы не требуют ни одной записи.',
        leftLabel: 'Плюс на UPDATE',
        leftVal: 'Огромный выигрыш на таблицах с 6–12 индексами и частыми обновлениями одного поля (кейс Uber).',
        rightLabel: 'Минус на SELECT',
        rightVal: 'Если нужной колонки нет во вторичном индексе, движок делает второй поиск по кластерному B+Tree (double lookup).'
      },
      innoClust: {
        title: 'Кластерный индекс (In-Place Update)',
        badge: 'DB_TRX_ID + DB_ROLL_PTR',
        desc: 'Вся таблица InnoDB — это B+Tree по первичному ключу. Новая версия строки записывается прямо поверх старой на той же 16 КБ странице, поэтому сама таблица почти не раздувается от UPDATE.',
        leftLabel: 'Служебные поля строки',
        leftVal: 'Каждая строка несёт 6-байтовый DB_TRX_ID (кто менял последним) и 7-байтовый DB_ROLL_PTR (указатель в Undo Log).',
        rightLabel: 'Обратная сторона',
        rightVal: 'Если транзакция сделала ROLLBACK или база упала, все изменённые строки приходится физически откатывать обратно.'
      },
      innoUndo: {
        title: 'Undo Log и потоки Purge',
        badge: 'History List Length',
        desc: 'Хранит дельты старых версий строк для чтения старыми снимками и для отката транзакций. Фоновые потоки Purge удаляют старые сегменты, когда ни один активный Read View больше на них не ссылается.',
        leftLabel: 'Критическая метрика',
        leftVal: 'History List Length (HLL). В здоровом OLTP — сотни или тысячи; миллионы означают зависшую транзакцию и деградацию чтений.',
        rightLabel: 'Потеря скорости SELECT',
        rightVal: 'Длинная цепочка версий заставляет старые запросы реконструировать строку, прыгая по страницам Undo Log.'
      }
    };

    const inspectorEl = rootEl.querySelector('#mvccInspector');
    const svgNodes = rootEl.querySelectorAll('#mvccDiagramWidget .svg-node');

    function selectNode(key) {
      const data = nodeDetails[key] || nodeDetails.pgIndexes;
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
    selectNode('pgIndexes');

    /* 2. Interactive MVCC Calculator */
    const presets = {
      hotBalance: { ups: 3000, idx: 6, idxUpd: 10, age: 0 },
      uberCase: { ups: 4000, idx: 9, idxUpd: 90, age: 5 },
      longTx: { ups: 5000, idx: 5, idxUpd: 40, age: 45 },
      wideTable: { ups: 10000, idx: 10, idxUpd: 70, age: 15 }
    };

    const upsInput = rootEl.querySelector('#mvccUpsInput');
    const idxInput = rootEl.querySelector('#mvccIdxInput');
    const idxUpdInput = rootEl.querySelector('#mvccIdxUpdInput');
    const ageInput = rootEl.querySelector('#mvccAgeInput');

    const upsVal = rootEl.querySelector('#mvccUpsVal');
    const idxVal = rootEl.querySelector('#mvccIdxVal');
    const idxUpdVal = rootEl.querySelector('#mvccIdxUpdVal');
    const ageVal = rootEl.querySelector('#mvccAgeVal');

    const idxOpsOut = rootEl.querySelector('#mvccIdxOpsOut');
    const idxOpsHint = rootEl.querySelector('#mvccIdxOpsHint');
    const deadOut = rootEl.querySelector('#mvccDeadOut');
    const deadHint = rootEl.querySelector('#mvccDeadHint');
    const bloatOut = rootEl.querySelector('#mvccBloatOut');
    const bloatHint = rootEl.querySelector('#mvccBloatHint');
    const barsEl = rootEl.querySelector('#mvccBars');
    const verdictEl = rootEl.querySelector('#mvccVerdict');
    const presetBtns = rootEl.querySelectorAll('#mvccPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updateCalc() {
      const ups = Number(upsInput.value);
      const secIdx = Number(idxInput.value);
      const idxUpdPct = Number(idxUpdInput.value);
      const ageMin = Number(ageInput.value);

      upsVal.textContent = `${ups.toLocaleString('ru-RU')}/с`;
      idxVal.textContent = `${secIdx}`;
      idxUpdVal.textContent = `${idxUpdPct}%`;
      ageVal.textContent = ageMin === 0 ? '< 1 мин' : `${ageMin} мин`;

      const totalPgIndexes = secIdx + 1; // + PK in Postgres
      // Assuming ~85% HOT success when no indexed col changes (with tuned fillfactor)
      const nonHotShare = (idxUpdPct / 100) + (1 - idxUpdPct / 100) * 0.15;
      const pgIdxWritesPerUpd = totalPgIndexes * nonHotShare;
      // In InnoDB, only the modified secondary index (avg 1.1) is touched when an indexed column changes
      const innoIdxWritesPerUpd = secIdx === 0 ? 0 : (idxUpdPct / 100) * Math.min(secIdx, 1.2);

      const effectiveMin = Math.max(0.5, ageMin);
      const frozenVersionsM = (ups * effectiveMin * 60) / 1_000_000;
      // Postgres stores full tuple (~320B avg) + dead index entries; InnoDB stores compact undo delta (~140B)
      const pgBloatMB = Math.round(frozenVersionsM * (320 + pgIdxWritesPerUpd * 48));
      const innoUndoMB = Math.round(frozenVersionsM * 140);

      idxOpsOut.textContent = `${pgIdxWritesPerUpd.toFixed(1)} / ${innoIdxWritesPerUpd.toFixed(1)}`;
      idxOpsHint.textContent = `PostgreSQL (HOT ${Math.round((1 - nonHotShare) * 100)}%) vs InnoDB`;

      deadOut.textContent = frozenVersionsM >= 1 ? `${frozenVersionsM.toFixed(1)} млн` : `${Math.round(frozenVersionsM * 1000)} тыс.`;
      deadHint.textContent =
        ageMin === 0
          ? 'Горизонт очистки движется свободно'
          : `Заблокировано транзакцией возрастом ${ageMin} мин`;

      bloatOut.textContent = pgBloatMB >= 1024 ? `${(pgBloatMB / 1024).toFixed(1)} ГБ` : `${pgBloatMB} МБ`;
      bloatHint.textContent = `Undo в InnoDB: ${innoUndoMB >= 1024 ? (innoUndoMB / 1024).toFixed(1) + ' ГБ' : innoUndoMB + ' МБ'}`;

      const pgWriteLoad = clamp(Math.round((ups * (1 + pgIdxWritesPerUpd)) / 800), 6, 100);
      const innoWriteLoad = clamp(Math.round((ups * (1 + innoIdxWritesPerUpd)) / 800), 6, 100);
      const hotHealth = clamp(Math.round((1 - nonHotShare) * 100), 0, 100);
      const horizonHealth = clamp(Math.round(100 - Math.min(100, (ageMin / 60) * 85)), 5, 100);

      const bars = [
        {
          label: 'Индексная запись (PG)',
          val: pgWriteLoad,
          cls: pgWriteLoad >= 75 ? 'bar-fill-bad' : pgWriteLoad >= 45 ? 'bar-fill-warn' : 'bar-fill-ok',
          text: `${Math.round(ups * pgIdxWritesPerUpd).toLocaleString('ru-RU')} idx/с`
        },
        {
          label: 'Индексная запись (InnoDB)',
          val: innoWriteLoad,
          cls: innoWriteLoad >= 75 ? 'bar-fill-bad' : innoWriteLoad >= 45 ? 'bar-fill-warn' : 'bar-fill-ok',
          text: `${Math.round(ups * innoIdxWritesPerUpd).toLocaleString('ru-RU')} idx/с`
        },
        {
          label: 'Эффективность HOT (PG)',
          val: hotHealth,
          cls: hotHealth >= 65 ? 'bar-fill-ok' : hotHealth >= 35 ? 'bar-fill-warn' : 'bar-fill-bad',
          text: `${hotHealth}% HOT`
        },
        {
          label: 'Здоровье горизонта очистки',
          val: horizonHealth,
          cls: horizonHealth >= 75 ? 'bar-fill-ok' : horizonHealth >= 40 ? 'bar-fill-warn' : 'bar-fill-bad',
          text: ageMin === 0 ? 'нет лага' : `${ageMin} мин лаг`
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

      let verdict = '';
      if (ageMin >= 20) {
        verdict = `<strong>Авария горизонта MVCC:</strong> открытая транзакция возрастом ${ageMin} мин удерживает ~${frozenVersionsM.toFixed(1)} млн старых версий. В PostgreSQL куча и индексы раздуются на ~${pgBloatMB >= 1024 ? (pgBloatMB / 1024).toFixed(1) + ' ГБ' : pgBloatMB + ' МБ'}, а в InnoDB вырастет History List Length и затормозятся SELECT. Лечится жёстким <code>idle_in_transaction_session_timeout</code> и выносом аналитики из OLTP.`;
      } else if (secIdx >= 6 && idxUpdPct >= 50) {
        verdict = `<strong>Зона преимущества InnoDB (кейс Uber):</strong> при ${secIdx} вторичных индексах и обновлении индексированной колонки в ${idxUpdPct}% случаев PostgreSQL теряет HOT и делает ${pgIdxWritesPerUpd.toFixed(1)} индексных записей на каждый UPDATE против ${innoIdxWritesPerUpd.toFixed(1)} в InnoDB. В Postgres здесь нужно убирать лишние индексы на часто обновляемых полях или выносить мутабельные статусы в отдельную узкую таблицу.`;
      } else {
        verdict = `<strong>Комфортный режим для обоих движков:</strong> в PostgreSQL HOT закрывает ~${hotHealth}% обновлений (при наличии свободного места через <code>fillfactor = 80</code>), а короткие транзакции позволяют VACUUM и InnoDB Purge мгновенно убирать старые версии.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [upsInput, idxInput, idxUpdInput, ageInput].forEach((inp) => {
      inp.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateCalc();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        upsInput.value = p.ups;
        idxInput.value = p.idx;
        idxUpdInput.value = p.idxUpd;
        ageInput.value = p.age;
        updateCalc();
      });
    });
    updateCalc();

    /* 3. Accordion */
    rootEl.querySelectorAll('#mvccTraps .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 4. Quiz (6 questions, evenly spread answers 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. На горячей таблице заказов в PostgreSQL (8 индексов) после добавления безобидного B-Tree индекса на колонку updated_at объём WAL вырос в 2.8 раза, а индексы стали быстро раздуваться. Почему это произошло?',
        options: [
          'Колонка timestamp занимает слишком много места в shared_buffers.',
          'PostgreSQL запрещает иметь больше 8 индексов на одной таблице.',
          'Поскольку updated_at меняется на каждом UPDATE, отключились HOT-обновления, и каждое изменение строки теперь вынуждено вставлять новые записи во все 9 индексов.',
          'Добавление индекса автоматически переключило таблицу в режим SERIALIZABLE.'
        ],
        answer: 2,
        explanation: 'HOT требует, чтобы ни одна индексированная колонка не менялась. Индекс на updated_at ломает HOT для 100% обновлений строки.'
      },
      {
        q: '2. Транзакция по ошибке начала массовый UPDATE на 8 млн строк и была отменена командой ROLLBACK на последней секунде. Как поведут себя PostgreSQL и MySQL InnoDB?',
        options: [
          'PostgreSQL откатится почти мгновенно (пометит XID как aborted, мусор уберёт VACUUM), а InnoDB будет физически восстанавливать 8 млн строк из Undo Log, что может занять минуты.',
          'Оба движка откатятся одинаково мгновенно за 1 миллисекунду.',
          'InnoDB откатится мгновенно, а PostgreSQL будет полчаса переписывать кучу назад.',
          'В обеих СУБД ROLLBACK для более чем 1 млн строк невозможен.'
        ],
        answer: 0,
        explanation: 'Append-Only куча Postgres хранит старые версии нетронутыми — откат стоит O(1). In-place обновление InnoDB требует физически вернуть старые байты из Undo Log.'
      },
      {
        q: '3. Почему в MySQL InnoDB вторичные индексы не приходится переписывать при обновлении несвязанной колонки, даже если строка переехала на другую страницу?',
        options: [
          'Потому что в MySQL нет вторичных индексов на таблицах с MVCC.',
          'Потому что вторичные индексы InnoDB ссылаются на логический первичный ключ (PK), а не на физический адрес страницы/слота.',
          'Потому что InnoDB хранит все вторичные индексы только в RAM.',
          'Потому что InnoDB обновляет вторичные индексы раз в сутки по расписанию.'
        ],
        answer: 1,
        explanation: 'Ссылка по PK изолирует вторичные индексы от физических перемещений строки, хотя и добавляет double lookup при чтении.'
      },
      {
        q: '4. В PostgreSQL на таблице с частыми обновлениями колонки balance (индекса на balance нет) доля HOT-обновлений всё равно держится около 5%. Что скорее всего забыли настроить?',
        options: [
          'Забыли включить расширение pg_stat_statements.',
          'Не создали индекс по колонке balance.',
          'Не выключили full_page_writes.',
          'У таблицы остался fillfactor = 100 по умолчанию: страницы забиты под завязку, поэтому новая версия не помещается на ту же 8 КБ страницу.'
        ],
        answer: 3,
        explanation: 'Второе обязательное условие HOT — свободное место на той же странице таблицы. Снижение fillfactor до 75–85% (с последующим pg_repack) сразу поднимает долю HOT.'
      },
      {
        q: '5. На сервере MySQL резко замедлились все SELECT-запросы, а в SHOW ENGINE INNODB STATUS показатель History list length вырос с 500 до 4 800 000. Что нужно искать в первую очередь?',
        options: [
          'Старую незакрытую транзакцию (часто забытый REPEATABLE READ или долгий mysqldump), которая держит Read View и не даёт потокам Purge чистить Undo Log.',
          'Поломку сетевой карты между приложением и БД.',
          'Переполнение 32-битного автоинкремента в системной таблице.',
          'Слишком маленький размер буфера сортировки sort_buffer_size.'
        ],
        answer: 0,
        explanation: 'Рост History List Length — прямой симптом того, что старый снимок (Read View) блокирует очистку Undo Log, из-за чего читателям приходится обходить длинные цепочки старых версий.'
      },
      {
        q: '6. Команда вынесла тяжёлый трёхчасовой BI-запрос на read-реплику PostgreSQL и включила hot_standby_feedback = on, чтобы запрос не прерывался. Какой скрытый удар это нанесёт по основному мастеру?',
        options: [
          'Мастер перейдёт в режим только для чтения на все 3 часа.',
          'Реплика передаст свой старый горизонт xmin на мастер, остановив там очистку мёртвых кортежей и вызвав раздутие горячих OLTP-таблиц.',
          'У мастера отключится потоковая репликация WAL.',
          'На мастере все индексы станут невалидными.'
        ],
        answer: 1,
        explanation: 'hot_standby_feedback защищает длинный запрос на реплике ценой заморозки горизонта очистки на мастере. Для тяжёлой аналитики лучше использовать отдельную отложенную реплику или выгружать данные в OLAP.'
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
