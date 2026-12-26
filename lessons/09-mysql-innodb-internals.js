window.DB_LESSONS['09-mysql-innodb-internals'] = {
  lead: 'В MySQL движок InnoDB устроен иначе, чем куча PostgreSQL: таблица здесь физически и есть B+Tree по первичному ключу, а старые версии строк живут отдельно в Undo Log. От этого зависят размер всех индексов, цена каждого вторичного поиска, неожиданные дедлоки на Gap Locks и работа связки Redo Log + Binlog.',
  html: `
    <section class="lesson-section">
      <h2 id="clustered-index">Clustered Index: почему первичный ключ — это и есть таблица</h2>
      <p>В PostgreSQL строки таблицы лежат в отдельной куче (heap), а первичный ключ — такой же B-Tree индекс, как все остальные, просто с ограничением уникальности. В InnoDB всё устроено наоборот: данные строки физически хранятся прямо в листьях B+Tree первичного ключа. Эта структура называется <strong>кластерным индексом (Clustered Index)</strong>.</p>
      <p>Если вы явно не объявили <code>PRIMARY KEY</code>, InnoDB берёт первый <code>UNIQUE NOT NULL</code> индекс. Если нет и его, движок молча создаёт скрытый 6-байтный суррогатный ключ <code>GEN_CLUST_INDEX</code>. Такой скрытый ключ не виден запросам, использует общий глобальный счётчик под мьютексом и при высокой конкурентности вставок превращается в точку контеншена.</p>
      <p>Размер страницы InnoDB по умолчанию равен <strong>16 КБ</strong> (против 8 КБ в PostgreSQL). Внутренние узлы дерева хранят только ключи и 4-байтные номера дочерних страниц, а листовые страницы — полные строки таблицы, отсортированные по первичному ключу и связанные двусвязным списком. Благодаря этому диапазонный запрос <code>WHERE id BETWEEN 10000 AND 10500</code> читает страницы последовательно, без единого лишнего прыжка по диску.</p>
      <p>Но у кластерного хранения есть жёсткая обратная сторона: <strong>порядок вставки ключей напрямую диктует уровень фрагментации</strong>. Монотонный <code>BIGINT AUTO_INCREMENT</code> или <code>UUIDv7</code> (сортируемый по времени) всегда дописывает новые строки в правый край дерева, заполняя страницы на ~93% (InnoDB оставляет 1/16 страницы под будущие обновления). Случайный <code>UUIDv4</code> бьёт в случайные листья уже существующего дерева, провоцирует постоянные разбиения страниц (page splits), роняет заполненность до 50–65% и раздувает таблицу почти вдвое.</p>

      <div class="widget-card" id="innodbArchWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Внутренняя архитектура MySQL / InnoDB</div>
            <div class="widget-subtitle">Кликните по любому компоненту (или выберите с клавиатуры), чтобы разобрать его роль и сбои</div>
          </div>
          <span class="badge badge-cobalt">InnoDB 8.4 Internals</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 264" role="img" aria-label="Архитектура InnoDB: клиентские потоки, Buffer Pool, Change Buffer, Redo Log, Binlog, Undo Tablespaces и файлы данных ibd">
              <defs>
                <marker id="innoArrow09" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="236" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ПАМЯТЬ (RAM · O_DIRECT)</text>

              <rect x="266" y="14" width="242" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="280" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ЖУРНАЛЫ И 2PC</text>

              <rect x="524" y="14" width="242" height="236" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="538" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ДИСКОВЫЕ СТРУКТУРЫ</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="132" y1="120" x2="132" y2="152" marker-end="url(#innoArrow09)" />
                <line class="svg-arrow" x1="234" y1="86" x2="282" y2="86" marker-end="url(#innoArrow09)" />
                <line class="svg-arrow" x1="387" y1="120" x2="387" y2="152" marker-end="url(#innoArrow09)" />
                <line class="svg-arrow" x1="492" y1="86" x2="540" y2="86" marker-end="url(#innoArrow09)" />
                <line class="svg-arrow" x1="492" y1="188" x2="540" y2="188" marker-end="url(#innoArrow09)" />
              </g>

              <g class="svg-node active" data-node="bufferpool" tabindex="0">
                <rect x="30" y="54" width="204" height="66" rx="10" />
                <text class="node-label" x="132" y="82" text-anchor="middle">Buffer Pool (LRU 5/8 + 3/8)</text>
                <text class="node-sub" x="132" y="101" text-anchor="middle">16 КБ страницы · 70–80% RAM</text>
              </g>

              <g class="svg-node" data-node="changebuf" tabindex="0">
                <rect x="30" y="154" width="204" height="66" rx="10" />
                <text class="node-label" x="132" y="182" text-anchor="middle">Change Buffer</text>
                <text class="node-sub" x="132" y="201" text-anchor="middle">отложенные secondary writes</text>
              </g>

              <g class="svg-node" data-node="redobinlog" tabindex="0">
                <rect x="284" y="54" width="206" height="66" rx="10" />
                <text class="node-label" x="387" y="82" text-anchor="middle">Redo Log + Binlog (2PC)</text>
                <text class="node-sub" x="387" y="101" text-anchor="middle">физический WAL + логический лог</text>
              </g>

              <g class="svg-node" data-node="undolog" tabindex="0">
                <rect x="284" y="154" width="206" height="66" rx="10" />
                <text class="node-label" x="387" y="182" text-anchor="middle">Undo Log и Purge</text>
                <text class="node-sub" x="387" y="201" text-anchor="middle">MVCC версии · History List</text>
              </g>

              <g class="svg-node" data-node="doublewrite" tabindex="0">
                <rect x="542" y="54" width="208" height="66" rx="10" />
                <text class="node-label" x="646" y="82" text-anchor="middle">Doublewrite Buffer</text>
                <text class="node-sub" x="646" y="101" text-anchor="middle">защита от torn 16 КБ pages</text>
              </g>

              <g class="svg-node" data-node="tablespace" tabindex="0">
                <rect x="542" y="154" width="208" height="66" rx="10" />
                <text class="node-label" x="646" y="182" text-anchor="middle">Файлы .ibd (Clustered B+Tree)</text>
                <text class="node-sub" x="646" y="201" text-anchor="middle">PK + Secondary Indexes</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="innodbInspector"></div>
        </div>
      </div>

      <pre><code>-- В MySQL 8+ хранить UUID как CHAR(36) в PRIMARY KEY — ошибка по памяти и I/O.
-- Если нужен UUID, используйте BINARY(16) и UUID_TO_BIN(..., 1) (перестановка timestamp вперёд):
CREATE TABLE orders (
  id BINARY(16) NOT NULL,
  tenant_id BIGINT NOT NULL,
  status TINYINT NOT NULL,
  amount_cents BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_tenant_created (tenant_id, created_at)
) ENGINE=InnoDB;

INSERT INTO orders (id, tenant_id, status, amount_cents)
VALUES (UUID_TO_BIN(UUID(), 1), 42, 1, 15900);</code></pre>
    </section>

    <section class="lesson-section">
      <h2 id="secondary-lookups">Вторичные индексы, Double Lookup и цена «толстого» PK</h2>
      <p>В PostgreSQL вторичный индекс хранит физический адрес строки в куче — 6-байтный <code>ctid</code> (номер страницы и смещение). В InnoDB физический адрес строки меняется при каждом разбиении страницы кластерного дерева, поэтому вторичный индекс хранит не указатель на страницу, а <strong>полное значение первичного ключа</strong>.</p>
      <p>Из этого вытекают два последствия, которые постоянно бьют по продакшену:</p>
      <ol>
        <li><strong>Размножение размера PK по всей базе.</strong> Если первичный ключ занимает 36 байт (строковый <code>CHAR(36)</code> UUID) или 48 байт (составной бизнес-ключ), а на таблице висит 6 вторичных индексов, эти байты копируются в каждый лист и каждый внутренний узел всех шести индексов. Индексы перестают помещаться в Buffer Pool, и cache hit ratio падает.</li>
        <li><strong>Double Lookup (двойной проход по B+Tree).</strong> Запрос <code>SELECT amount_cents FROM orders WHERE tenant_id = 42</code> сначала спускается по вторичному дереву <code>idx_tenant_created</code> (3–4 страницы), находит там <code>id</code>, а затем для каждой найденной строки спускается второй раз по кластерному дереву <code>PRIMARY KEY</code> (ещё 3–4 страницы), чтобы забрать колонку <code>amount_cents</code>.</li>
      </ol>
      <p>При этом у такой схемы есть сильный плюс: <strong>при <code>UPDATE</code> неключевых колонок вторичные индексы не трогаются вообще</strong> (если строка не переехала и не изменились индексированные колонки). Даже при разбиении кластерной страницы и физическом перемещении строки вторичные индексы остаются валидными — ведь значение PK не поменялось. А если запрос просит только колонки вторичного индекса плюс сам PK, срабатывает покрывающий индекс (<code>Using index</code> в <code>EXPLAIN</code>) без второго спуска.</p>

      <div class="widget-card" id="innodbPkSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор цены первичного ключа и Double Lookup в InnoDB</div>
            <div class="widget-subtitle">Проверьте, как выбор PK и число вторичных индексов раздувают Buffer Pool и I/O</div>
          </div>
          <span class="badge badge-accent">Clustered Index Math</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="pkPresets">
            <button type="button" class="preset-btn active" data-preset="bigint">BIGINT AUTO_INCREMENT (8 Б)</button>
            <button type="button" class="preset-btn" data-preset="uuidv7">BINARY(16) UUIDv7 (16 Б)</button>
            <button type="button" class="preset-btn" data-preset="char36">CHAR(36) UUIDv4 (36 Б)</button>
            <button type="button" class="preset-btn" data-preset="composite">Составной строковый PK (56 Б)</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Количество строк в таблице</span>
                <span class="calc-field-val" id="pkRowsVal">50M</span>
              </span>
              <input type="range" id="pkRowsInput" min="5" max="200" step="5" value="50" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Число вторичных индексов</span>
                <span class="calc-field-val" id="pkSecCountVal">5</span>
              </span>
              <input type="range" id="pkSecCountInput" min="1" max="10" step="1" value="5" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доступный Buffer Pool (ГБ)</span>
                <span class="calc-field-val" id="pkRamVal">32 ГБ</span>
              </span>
              <input type="range" id="pkRamInput" min="8" max="128" step="8" value="32" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Строк на один вторичный lookup</span>
                <span class="calc-field-val" id="pkLookupRowsVal">25</span>
              </span>
              <input type="range" id="pkLookupRowsInput" min="1" max="100" step="1" value="25" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Накладные расходы PK во вторичных индексах</div>
              <div class="metric-value" id="pkOverheadGb">2.2 ГБ</div>
              <div class="metric-hint" id="pkOverheadHint">Только копии PK + page fill</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Суммарный размер таблицы + индексов</div>
              <div class="metric-value" id="pkTotalGb">24.5 ГБ</div>
              <div class="metric-hint" id="pkTotalHint">Доля покрытия Buffer Pool</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Оценка чтений страниц на 1 запрос</div>
              <div class="metric-value" id="pkPageReads">14 стр.</div>
              <div class="metric-hint" id="pkPageReadsHint">Secondary + PK double lookup</div>
            </div>
          </div>

          <div class="bar-rows" id="pkBars"></div>
          <div class="calc-verdict" id="pkVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="change-and-doublewrite">Buffer Pool, Change Buffer и Doublewrite Buffer</h2>
      <p>В отличие от PostgreSQL, который полагается на Page Cache операционной системы, InnoDB в продакшене запускают с <code>innodb_flush_method = O_DIRECT</code>. Движок сам управляет памятью и избегает двойного кэширования, поэтому под <code>innodb_buffer_pool_size</code> обычно отдают <strong>70–80% RAM</strong> выделенного сервера.</p>
      <p>Внутри Buffer Pool страницы лежат в модифицированном списке LRU, поделённом на две части: <strong>New Sublist (5/8)</strong> для горячих страниц и <strong>Old Sublist (3/8)</strong> для новых. Свежая страница с диска попадает в голову Old Sublist и переносится в горячую зону только если к ней обратились повторно спустя <code>innodb_old_blocks_time</code> (по умолчанию 1000 мс). Один случайный <code>mysqldump</code> или аналитический скан таблицы прокрутит Old Sublist, но не вымоет горячие индексы OLTP.</p>
      <h3>Change Buffer: амортизация случайных записей во вторичные индексы</h3>
      <p>Когда транзакция вставляет или удаляет строку, ей нужно обновить все вторичные индексы. Если нужной листовой страницы вторичного индекса сейчас нет в Buffer Pool, InnoDB не читает её с диска немедленно (для неуникальных индексов). Вместо этого изменение пишется в <strong>Change Buffer</strong> — отдельное B-Tree внутри памяти и системного tablespace. Позже, когда страницу всё равно прочитают запросом или в фоновом потоке, накопленные правки сольются пакетом. На жёстких дисках и облачных томах с жёстким лимитом IOPS это срезает до 50–70% случайных чтений при вставках. Для <code>UNIQUE</code>-индексов фокус не работает: уникальность приходится проверять сразу.</p>
      <h3>Doublewrite Buffer против Torn Pages</h3>
      <p>Файловая система Linux сбрасывает данные блоками по 4 КБ, а страница InnoDB весит 16 КБ. Если сервер обесточится в середине записи страницы, на диске окажется «разорванная» страница (torn page): первые 8 КБ новые, вторые 8 КБ старые. Редо-лог InnoDB физико-логический (он описывает дельту к корректной странице), поэтому восстановить битую страницу из одного Redo Log нельзя.</p>
      <p>PostgreSQL решает эту проблему через Full Page Writes (записывая в WAL целую страницу при первом изменении после checkpoint, что раздувает WAL). InnoDB идёт другим путём: перед сбросом грязных страниц в файлы <code>.ibd</code> он последовательно записывает их пачкой в <strong>Doublewrite Buffer</strong> (последовательный I/O на диске + <code>fsync</code>), а затем переносит на рабочие места. Если питание пропало, при старте движок просто копирует целую страницу из Doublewrite Buffer и накатывает Redo Log поверх неё.</p>
    </section>

    <section class="lesson-section">
      <h2 id="locks-and-isolation">Next-Key и Gap Locks: откуда берутся загадочные дедлоки</h2>
      <p>Уровень изоляции по умолчанию в MySQL — <code>REPEATABLE READ</code>. При обычном <code>SELECT</code> работает MVCC: запрос читает снимок (Read View) по состоянию на начало транзакции без блокировок, восстанавливая старые версии строк по цепочке в Undo Log. Но как только вы делаете блокирующее чтение (<code>SELECT ... FOR UPDATE</code>), <code>UPDATE</code> или <code>DELETE</code>, включается механизм <strong>Next-Key Locking</strong>.</p>
      <p>Next-Key Lock — это комбинация блокировки самой индексной записи (Record Lock) и <strong>Gap Lock</strong> на промежуток перед ней. Например, если в индексе есть значения <code>10</code> и <code>20</code>, запрос <code>SELECT * FROM jobs WHERE id = 15 FOR UPDATE</code> заблокирует пустой интервал <code>(10, 20)</code>, даже если строки с <code>id = 15</code> не существует. Сделано это исторически для подавления фантомов и совместимости со старой statement-based репликацией.</p>

      <div class="callout callout-trap">
        <div class="callout-title">Классический дедлок на пустом месте в REPEATABLE READ</div>
        <p>Две транзакции одновременно выполняют проверку и вставку несуществующего заказа: <code>SELECT id FROM orders WHERE ext_id = 15 FOR UPDATE</code>, затем <code>INSERT INTO orders (ext_id) VALUES (15)</code>. Gap Locks совместимы друг с другом (обе транзакции спокойно берут Gap Lock на интервал <code>(10, 20)</code>). Но затем обе пытаются взять <strong>Insert Intention Lock</strong> внутри чужого Gap Lock — и мгновенно ловят <code>ERROR 1213 (40001): Deadlock found</code> на совершенно пустом диапазоне.</p>
      </div>

      <p>Поэтому на высоконагруженных системах в MySQL 8+ многие команды сознательно переводят транзакции в <strong><code>READ COMMITTED</code></strong> (при обязательном <code>binlog_format = ROW</code>): Gap Locks в этом режиме отключаются (кроме проверок внешних ключей и дубликатов уникального индекса), а блокировки на несовпавшие строки снимаются сразу после фильтрации. Ценой становится потеря стабильного снимка внутри одной транзакции (каждый <code>SELECT</code> видит свежий снимок).</p>
    </section>

    <section class="lesson-section">
      <h2 id="binlog-and-gtid">Redo Log + Binlog, внутренний 2PC и GTID-репликация</h2>
      <p>В архитектуре MySQL два уровня: серверный слой (SQL-парсер, оптимизатор, репликация) и подключаемый движок хранения (InnoDB). Из-за этого в базе живут сразу <strong>два журнала</strong>:</p>
      <ul>
        <li><strong>Redo Log (слой InnoDB)</strong> — физико-логический кольцевой журнал фиксированного размера (в MySQL 8.4 задаётся через <code>innodb_redo_log_capacity</code>). Нужен исключительно для crash recovery самого узла.</li>
        <li><strong>Binary Log / Binlog (слой MySQL Server)</strong> — логический поток событий (в продакшене почти всегда <code>binlog_format = ROW</code>, где пишутся изменённые строки до и после). Нужен для репликации, Point-in-Time Recovery и CDC (Debezium).</li>
      </ul>
      <p>Если сервер упадёт между записью в Redo Log и записью в Binlog, мастер и реплики разойдутся. Чтобы этого не случилось, MySQL исполняет <strong>внутренний двухфазный коммит (Internal XA / 2PC)</strong> на каждую пишущую транзакцию:</p>
      <ol>
        <li><strong>Prepare:</strong> InnoDB пишет Redo Log со статусом <code>PREPARE</code> и вызывает <code>fsync</code>.</li>
        <li><strong>Binlog Commit:</strong> сервер пишет транзакцию в Binlog и вызывает <code>fsync</code> (если <code>sync_binlog = 1</code>).</li>
        <li><strong>Engine Commit:</strong> InnoDB ставит пометку <code>COMMIT</code> в Redo Log.</li>
      </ol>
      <p>Два <code>fsync</code> на коммит звучат дорого, но MySQL склеивает параллельные транзакции через <strong>Binary Log Group Commit</strong>: десятки конкурирующих транзакций сбрасываются одним-двумя системными вызовами. А для надёжного переключения мастера используется <strong>GTID (Global Transaction Identifier)</strong> — уникальный идентификатор вида <code>source_uuid:transaction_no</code>. С GTID реплике не нужно помнить точный файл и байтовое смещение binlog на старом мастере: при failover она просто говорит новому мастеру список уже применённых диапазонов GTID и автоматически добирает недостающее.</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Параметр MySQL 8.4</th>
              <th>Строгий продакшен (Zero Data Loss)</th>
              <th>Ослабленный режим</th>
              <th>Цена и риск</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="mono">innodb_flush_log_at_trx_commit</td>
              <td class="mono">1</td>
              <td class="mono">2 (в буфер ОС) или 0 (раз в сек)</td>
              <td>При 2 и сбое питания теряется до 1 секунды подтверждённых транзакций, зато TPS на медленном диске растёт в 2–4×.</td>
            </tr>
            <tr>
              <td class="mono">sync_binlog</td>
              <td class="mono">1</td>
              <td class="mono">0 или 100</td>
              <td>При сбое питания мастер может зафиксировать транзакцию в InnoDB, но не дописать в Binlog — реплика отстанет навсегда.</td>
            </tr>
            <tr>
              <td class="mono">binlog_format</td>
              <td class="mono">ROW (+ binlog_row_image=MINIMAL/FULL)</td>
              <td class="mono">STATEMENT</td>
              <td>STATEMENT ломается на недетерминированных функциях (<code>UUID()</code>, <code>LIMIT</code> без <code>ORDER BY</code>) и требует Gap Locks.</td>
            </tr>
            <tr>
              <td class="mono">gtid_mode</td>
              <td class="mono">ON (+ enforce_gtid_consistency=ON)</td>
              <td class="mono">OFF</td>
              <td>Без GTID ручное переподключение реплик к новому мастеру (позиции файла binlog) чревато потерей или дублем транзакций.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3>Четыре типовые аварии InnoDB в продакшене</h3>
      <div class="accordion-list" id="innodbTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Авария 1. Раздувание History List Length из-за забытой транзакции</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Пока в базе висит открытая транзакция в <code>REPEATABLE READ</code> (например, зависший BI-скрипт или транзакция в состоянии <code>Sleep</code> после открытия Read View), поток <strong>Purge</strong> не может удалить старые версии строк из Undo Log. History List Length улетает в миллионы, Undo tablespaces распухают на десятки гигабайт, а все запросы начинают пробегать длинные цепочки старых версий — латентность деградирует у всей базы. Лечение: мониторинг <code>SHOW ENGINE INNODB STATUS</code> / <code>trx_rseg_history_len</code> и жёсткие таймауты <code>max_execution_time</code> и <code>wait_timeout</code>.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Авария 2. Огромный replication lag на таблице без первичного ключа</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>В режиме <code>binlog_format = ROW</code> событие <code>UPDATE</code> или <code>DELETE</code> передаёт образ строки. Если у таблицы нет <code>PRIMARY KEY</code> или <code>UNIQUE</code>-ключа, реплика при применении каждой изменённой строки вынуждена делать <strong>полный скан таблицы (Full Table Scan)</strong>, чтобы найти эту строку. Один массовый <code>UPDATE</code> на 50 000 строк может повесить реплику на часы. В MySQL 8 включите <code>sql_require_primary_key = ON</code>.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Авария 3. Скачки записи из-за тесного Redo Log (Checkpoint Age)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Если <code>innodb_redo_log_capacity</code> слишком мал (например, дефолтные 100 МБ на нагруженном сервере), кольцевой журнал быстро догоняет хвост несброшенных грязных страниц. InnoDB переходит в режим <strong>sync flushing</strong> и замораживает новые транзакции, пока не сбросит грязные страницы на диск. Под OLTP обычно выделяют 4–16 ГБ Redo Log, чтобы сглаживать всплески записи.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Авария 4. Потеря скорости на Secondary Index Scan при неактуальной статистике и I/O</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>Запрос по неселективному вторичному индексу, возвращающий 15% таблицы, может запустить десятки тысяч случайных double lookups в кластерный индекс и забить диск. Если оптимизатор ошибается в оценке кардинальности (или таблица сильно фрагментирована после массовых удалений), спасают покрывающие индексы (добавление нужных колонок в индекс), Multi-Range Read (MRR) и периодический <code>ANALYZE TABLE</code>.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 сценариев по InnoDB</h2>
      <p>Разберите реальные продакшен-ситуации с кластерным индексом, блокировками и репликацией MySQL.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит InnoDB по чек-листу</div>
        <p>Если у вас под рукой есть инстанс MySQL 8 (или локальный Docker-контейнер), выполните три проверки и запишите результаты в заметки: (1) найдите таблицы без явного <code>PRIMARY KEY</code> или со строковым <code>VARCHAR/CHAR(36)</code> в роли PK; (2) посмотрите <code>SHOW ENGINE INNODB STATUS</code> — проверьте <code>History list length</code>, секцию <code>LATEST DETECTED DEADLOCK</code> и hit rate Buffer Pool; (3) проверьте значения <code>innodb_flush_log_at_trx_commit</code>, <code>sync_binlog</code>, <code>binlog_format</code> и <code>transaction_isolation</code>.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Silvia Botros &amp; Jeremy Tinley — «High Performance MySQL» (4th Edition, O’Reilly)</strong> — подробный практический разбор InnoDB, индексов, репликации и деградации под нагрузкой.</li>
        <li><strong>MySQL 8.4 Reference Manual — InnoDB Storage Engine Architecture</strong> — официальная документация по Buffer Pool, Change Buffer, Doublewrite Buffer, Undo/Redo и блокировкам Next-Key.</li>
        <li><strong>Jeremy Cole — InnoDB Internals Blog Series</strong> — серия инженерных статей с разбором бинарного формата 16 КБ страниц, заголовков записей и структуры B+Tree в InnoDB.</li>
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

    /* 1. Interactive InnoDB Architecture Diagram */
    const nodeDetails = {
      bufferpool: {
        title: 'InnoDB Buffer Pool (New/Old LRU Sublist)',
        badge: '70–80% RAM · O_DIRECT',
        desc: 'Главный кэш 16 КБ страниц таблиц, индексов, Undo и адаптивного хэш-индекса. С O_DIRECT работает в обход OS Page Cache, не тратя память на двойное кэширование.',
        leftLabel: 'Защита от сканов',
        leftVal: 'Новые страницы попадают в Old Sublist (3/8 пула) и переходят в горячую зону (5/8) только после повторного обращения через innodb_old_blocks_time (1 с).',
        rightLabel: 'Настройка на продакшене',
        rightVal: 'Разбивайте пул на несколько instances (innodb_buffer_pool_instances = 8..16 при пуле > 8 ГБ), чтобы снизить конкуренцию за внутренний мьютекс LRU.'
      },
      changebuf: {
        title: 'Change Buffer (буфер изменений вторичных индексов)',
        badge: 'Ускорение INSERT/DELETE',
        desc: 'Если нужной листовой страницы неуникального вторичного индекса нет в RAM, InnoDB не делает случайное чтение с диска сразу — правка буферизуется и сливается позже при чтении страницы или в фоне.',
        leftLabel: 'Когда помогает',
        leftVal: 'На таблицах больше RAM с 3–6 неуникальными индексами и высокой скоростью вставок, особенно на сетевых облачных дисках (EBS).',
        rightLabel: 'Когда отключают',
        rightVal: 'На очень быстрых локальных NVMe с большим RAM некоторые команды снижают или отключают Change Buffer (innodb_change_buffering=none), чтобы избежать багов мержа и задержек при recovery.'
      },
      redobinlog: {
        title: 'Redo Log + Binary Log (внутренний 2PC)',
        badge: 'Durability & Replication',
        desc: 'Два разных журнала: физический кольцевой Redo Log (crash recovery InnoDB) и логический Binlog (репликация, PITR, CDC). На каждый коммит выполняется внутренний двухфазный протокол с Group Commit.',
        leftLabel: 'Безопасная связка',
        leftVal: 'innodb_flush_log_at_trx_commit = 1 и sync_binlog = 1 гарантируют, что мастер и реплика не разойдутся даже при обрыве питания.',
        rightLabel: 'Размер Redo Log',
        rightVal: 'В MySQL 8.4 задавайте innodb_redo_log_capacity (4–16 ГБ под активный OLTP), иначе частые чекпоинты вызовут скачки записи.'
      },
      undolog: {
        title: 'Undo Tablespaces и поток Purge',
        badge: 'MVCC · Откат транзакций',
        desc: 'При UPDATE InnoDB меняет строку на месте (in-place), а предыдущую версию записывает в Undo Log и связывает через скрытый указатель DB_ROLL_PTR. Читатели со старым Read View отматывают версию назад.',
        leftLabel: 'Плюс перед Postgres',
        leftVal: 'Нет раздутия основной таблицы мёртвыми строками и нет необходимости обновлять вторичные индексы при правке неключевых полей.',
        rightLabel: 'Главная угроза',
        rightVal: 'Долгая транзакция останавливает очистку (Purge), History List Length растёт в миллионы, замедляя все запросы к горячим строкам.'
      },
      doublewrite: {
        title: 'Doublewrite Buffer',
        badge: 'Защита от Torn Pages',
        desc: 'Последовательный буфер на диске, куда InnoDB сначала сбрасывает 16 КБ страницы целиком, прежде чем записывать их в рабочие файлы .ibd. Защищает от частичной записи 4 КБ блоков ОС при сбое питания.',
        leftLabel: 'Цена защиты',
        leftVal: 'Пишет страницы дважды, но первая запись строго последовательная и групповая, поэтому просадка IOPS обычно не превышает 5–10%.',
        rightLabel: 'Когда можно отключить',
        rightVal: 'Только на ФС с атомарными записями (например, ZFS или Fusion-io atomic writes) — на обычном ext4/xfs отключать опасно.'
      },
      tablespace: {
        title: 'Файлы данных .ibd (Clustered B+Tree)',
        badge: 'PRIMARY KEY = Таблица',
        desc: 'В режиме innodb_file_per_table = ON каждая таблица хранится в своём файле .ibd, где листья первичного B+Tree содержат полные строки, а вторичные индексы ссылаются на значение PK.',
        leftLabel: 'Идеальный ключ',
        leftVal: 'Короткий и монотонный: BIGINT UNSIGNED AUTO_INCREMENT (8 Б) или BINARY(16) UUIDv7. Заполняет страницы на ~93% без лишних page splits.',
        rightLabel: 'Внешние поля (Off-page)',
        rightVal: 'Крупные TEXT/BLOB/JSON в формате DYNAMIC выносятся на отдельные overflow-страницы, оставляя в кластерном листе лишь 20-байтный указатель.'
      }
    };

    const inspectorEl = rootEl.querySelector('#innodbInspector');
    const svgNodes = rootEl.querySelectorAll('#innodbArchWidget .svg-node');

    function selectNode(key) {
      const data = nodeDetails[key] || nodeDetails.bufferpool;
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
    selectNode('bufferpool');

    /* 2. Interactive PK & Double Lookup Calculator */
    const pkProfiles = {
      bigint: { name: 'BIGINT (8 Б)', pkBytes: 8, fillFactor: 0.91, sequential: true },
      uuidv7: { name: 'BINARY(16) UUIDv7 (16 Б)', pkBytes: 16, fillFactor: 0.90, sequential: true },
      char36: { name: 'CHAR(36) UUIDv4 (36 Б)', pkBytes: 36, fillFactor: 0.62, sequential: false },
      composite: { name: 'Составной строковый PK (56 Б)', pkBytes: 56, fillFactor: 0.66, sequential: false }
    };
    let activeProfile = 'bigint';

    const rowsInput = rootEl.querySelector('#pkRowsInput');
    const secCountInput = rootEl.querySelector('#pkSecCountInput');
    const ramInput = rootEl.querySelector('#pkRamInput');
    const lookupRowsInput = rootEl.querySelector('#pkLookupRowsInput');

    const rowsVal = rootEl.querySelector('#pkRowsVal');
    const secCountVal = rootEl.querySelector('#pkSecCountVal');
    const ramVal = rootEl.querySelector('#pkRamVal');
    const lookupRowsVal = rootEl.querySelector('#pkLookupRowsVal');

    const overheadGbEl = rootEl.querySelector('#pkOverheadGb');
    const overheadHintEl = rootEl.querySelector('#pkOverheadHint');
    const totalGbEl = rootEl.querySelector('#pkTotalGb');
    const totalHintEl = rootEl.querySelector('#pkTotalHint');
    const pageReadsEl = rootEl.querySelector('#pkPageReads');
    const pageReadsHintEl = rootEl.querySelector('#pkPageReadsHint');
    const pkBarsEl = rootEl.querySelector('#pkBars');
    const pkVerdictEl = rootEl.querySelector('#pkVerdict');
    const pkPresetBtns = rootEl.querySelectorAll('#pkPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function updatePkSim() {
      const prof = pkProfiles[activeProfile];
      const rowsM = Number(rowsInput.value);
      const secCount = Number(secCountInput.value);
      const ramGb = Number(ramInput.value);
      const lookupRows = Number(lookupRowsInput.value);

      rowsVal.textContent = `${rowsM}M`;
      secCountVal.textContent = String(secCount);
      ramVal.textContent = `${ramGb} ГБ`;
      lookupRowsVal.textContent = `${lookupRows} ${pluralRu(lookupRows, ['строка', 'строки', 'строк'])}`;

      const rowCount = rowsM * 1e6;
      const baseRowPayload = 180; // avg business columns + InnoDB 19B header (TRX_ID, ROLL_PTR, header)
      const clusteredBytes = (rowCount * (baseRowPayload + prof.pkBytes)) / prof.fillFactor;
      const clusteredGb = clusteredBytes / (1024 ** 3);

      // Each secondary index stores indexed col (~20B) + PK + 6B overhead
      const secColBase = 26;
      const secFill = prof.sequential ? 0.78 : 0.65;
      const pkCopyInSecBytes = (rowCount * prof.pkBytes * secCount) / secFill;
      const secTotalBytes = (rowCount * (secColBase + prof.pkBytes) * secCount) / secFill;
      const pkOverheadGb = pkCopyInSecBytes / (1024 ** 3);
      const secTotalGb = secTotalBytes / (1024 ** 3);
      const totalGb = clusteredGb + secTotalGb;

      // Buffer Pool fit ratio
      const fitPct = clamp(Math.round((ramGb / totalGb) * 100), 6, 100);
      // Secondary tree height + double lookup pages
      const treeHeight = rowsM > 80 ? 4 : 3;
      const secLeafPages = Math.max(1, Math.ceil(lookupRows / 120));
      const cacheMissProb = clamp(1 - ramGb / (totalGb * 1.15), 0.02, 0.92);
      const logicalPages = treeHeight + secLeafPages + lookupRows * (prof.sequential ? 1.4 : 2.3);
      const diskReads = Math.max(1, Math.round(logicalPages * cacheMissProb));

      overheadGbEl.textContent = `${pkOverheadGb.toFixed(1)} ГБ`;
      overheadHintEl.textContent = `${prof.pkBytes} Б × ${secCount} ${pluralRu(secCount, ['индекс', 'индекса', 'индексов'])} с учётом fill factor`;

      totalGbEl.textContent = `${totalGb.toFixed(1)} ГБ`;
      totalHintEl.textContent = `В Buffer Pool помещается ~${fitPct}% данных`;

      pageReadsEl.textContent = `${Math.round(logicalPages)} лог. / ${diskReads} SSD`;
      pageReadsHintEl.textContent = `Двойной проход (secondary → PK) на ${lookupRows} ${pluralRu(lookupRows, ['строку', 'строки', 'строк'])}`;

      const baselineTotal = ((rowCount * (baseRowPayload + 8)) / 0.91 + (rowCount * (secColBase + 8) * secCount) / 0.78) / (1024 ** 3);
      const bloatRatio = totalGb / baselineTotal;

      const bars = [
        {
          label: 'Покрытие Buffer Pool',
          pct: fitPct,
          text: `${fitPct}% в RAM`,
          cls: fitPct >= 75 ? 'bar-fill-ok' : fitPct >= 40 ? 'bar-fill-warn' : 'bar-fill-bad'
        },
        {
          label: 'Раздутие к BIGINT',
          pct: clamp(Math.round((bloatRatio / 2.6) * 100), 15, 100),
          text: `${bloatRatio.toFixed(2)}× размера`,
          cls: bloatRatio <= 1.25 ? 'bar-fill-ok' : bloatRatio <= 1.7 ? 'bar-fill-warn' : 'bar-fill-bad'
        },
        {
          label: 'Риск Page Splits',
          pct: prof.sequential ? 16 : 86,
          text: prof.sequential ? 'Низкий (append-right)' : 'Высокий (random insert)',
          cls: prof.sequential ? 'bar-fill-ok' : 'bar-fill-bad'
        }
      ];

      pkBarsEl.innerHTML = bars
        .map(
          (b) => `
          <div class="bar-row">
            <strong>${b.label}</strong>
            <div class="bar-track"><div class="bar-fill ${b.cls}" style="width: ${b.pct}%"></div></div>
            <span class="mono" style="text-align: right; color: var(--text-secondary);">${b.text}</span>
          </div>`
        )
        .join('');

      let verdict = '';
      if (!prof.sequential && totalGb > ramGb) {
        verdict = `Опасная конфигурация: <strong>${prof.name}</strong> раздувает таблицу и ${secCount} ${pluralRu(secCount, ['индекс', 'индекса', 'индексов'])} до ${totalGb.toFixed(1)} ГБ (${bloatRatio.toFixed(2)}× от BIGINT), данные вываливаются из ${ramGb} ГБ Buffer Pool, а каждый вторичный поиск превращается в ~${diskReads} ${pluralRu(diskReads, ['случайное чтение', 'случайных чтения', 'случайных чтений'])} с диска. Переходите на <code>BIGINT</code> или <code>BINARY(16)</code> UUIDv7 и рассмотрите покрывающие индексы.`;
      } else if (!prof.sequential) {
        verdict = `Пока датасет (${totalGb.toFixed(1)} ГБ) помещается в Buffer Pool (${ramGb} ГБ), проблема маскируется. Но случайный порядок <strong>${prof.name}</strong> уже создаёт постоянные page splits и перерасход памяти в ${bloatRatio.toFixed(2)}× — при росте таблицы в 2× p99 резко просядет.`;
      } else if (totalGb > ramGb * 1.6) {
        verdict = `Ключ <strong>${prof.name}</strong> выбран грамотно (минимум фрагментации), но общий объём (${totalGb.toFixed(1)} ГБ) заметно превышает ${ramGb} ГБ RAM. Чтобы сократить ~${diskReads} ${pluralRu(diskReads, ['дисковое чтение', 'дисковых чтения', 'дисковых чтений'])} на double lookup, добавьте часто читаемые колонки в составной покрывающий индекс или увеличьте Buffer Pool.`;
      } else {
        verdict = `Здоровый профиль InnoDB: <strong>${prof.name}</strong> держит кластерное дерево плотным (~${Math.round(prof.fillFactor * 100)}% заполнения), копии PK во вторичных индексах занимают всего ${pkOverheadGb.toFixed(1)} ГБ, а рабочий набор уверенно держится в памяти.`;
      }
      pkVerdictEl.innerHTML = verdict;
    }

    pkPresetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeProfile = btn.dataset.preset;
        pkPresetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        updatePkSim();
      });
    });
    [rowsInput, secCountInput, ramInput, lookupRowsInput].forEach((inp) => {
      inp.addEventListener('input', updatePkSim);
    });
    updatePkSim();

    /* 3. Accordion */
    rootEl.querySelectorAll('#innodbTraps .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 4. Quiz (answers spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Команда перевела PRIMARY KEY таблицы с 80M строк и 6 вторичными индексами с BIGINT на строковый CHAR(36) UUIDv4. После релиза размер всех индексов вырос почти вдвое и просел cache hit ratio. Почему пострадали даже те вторичные индексы, которые не содержат колонку id?',
        options: [
          'InnoDB при использовании CHAR(36) автоматически отключает сжатие всех страниц.',
          'В InnoDB каждый вторичный индекс физически хранит полное значение PRIMARY KEY вместо адреса строки, а случайный UUIDv4 дополнительно фрагментирует страницы.',
          'Строковый ключ запрещает работу Buffer Pool для вторичных индексов.',
          'MySQL перестал использовать B+Tree и переключился на Hash-индекс.'
        ],
        answer: 1,
        explanation: 'Листья вторичного индекса в InnoDB всегда ссылаются на значение кластерного ключа (PK). Раздувание PK с 8 до 36 байт умножается на число всех вторичных индексов, а случайность UUIDv4 снижает заполненность страниц.'
      },
      {
        q: '2. В MySQL на уровне изоляции REPEATABLE READ два параллельных воркера проверяют SELECT ... WHERE ext_id = 42 FOR UPDATE (строки ещё нет), а затем делают INSERT этой строки. Оба регулярно падают с ошибкой Deadlock. Каков точный механизм сбоя?',
        options: [
          'Оба воркера одновременно берут совместимый Gap Lock на пустой интервал, а затем каждый пытается взять Insert Intention Lock, блокируясь о чужой Gap Lock.',
          'В InnoDB запрещено выполнять SELECT FOR UPDATE и INSERT внутри одной транзакции.',
          'Во время INSERT срабатывает Doublewrite Buffer и сбрасывает первую транзакцию.',
          'Поток Purge удаляет новую строку до её коммита.'
        ],
        answer: 0,
        explanation: 'Gap Locks не конфликтуют друг с другом, поэтому обе транзакции захватывают один и тот же пустой промежуток. Затем при INSERT обе ждут снятия чужого Gap Lock — возникает взаимная блокировка.'
      },
      {
        q: '3. Зачем в InnoDB существует Doublewrite Buffer, если все изменения уже пишутся в Redo Log до коммита?',
        options: [
          'Чтобы ускорить SELECT-запросы, дублируя горячие таблицы в оперативной памяти.',
          'Чтобы реплицировать транзакции на слейвы вместо Binary Log.',
          'Чтобы сбрасывать 16 КБ страницы атомарно через последовательный буфер и защититься от разорванных страниц (torn pages) при сбое питания, которые Redo Log сам по себе восстановить не может.',
          'Чтобы хранить старые версии строк для MVCC вместо Undo Log.'
        ],
        answer: 2,
        explanation: 'ОС пишет блоками по 4 КБ, а страница InnoDB — 16 КБ. Если питание пропадёт посреди сброса страницы, Redo Log (он физико-логический) не сможет накатиться на повреждённую страницу. Doublewrite Buffer даёт целую копию.'
      },
      {
        q: '4. На реплике MySQL с binlog_format = ROW резко вырос lag до 40 минут после одного UPDATE на 20 000 строк в таблице audit_events, хотя на мастере запрос выполнился за 0.4 секунды. Что вероятнее всего не так с этой таблицей?',
        options: [
          'У таблицы включён Change Buffer, который запрещён на репликах.',
          'У таблицы слишком много колонок VARCHAR.',
          'На мастере отключён Doublewrite Buffer.',
          'У таблицы отсутствует PRIMARY KEY и UNIQUE-индексы, из-за чего реплика делает Full Table Scan на каждую из 20 000 строк из Binlog.'
        ],
        answer: 3,
        explanation: 'В ROW-формате реплика ищет каждую изменяемую строку по PK/UNIQUE. Без ключа ей приходится сканировать всю таблицу целиком для каждой записи из пакета.'
      },
      {
        q: '5. Мониторинг показывает скачок History List Length с 500 до 8 000 000, место под Undo tablespaces растёт, а чтение горячей таблицы orders замедлилось в 6 раз. Что нужно искать в первую очередь?',
        options: [
          'Старую незакрытую транзакцию (часто в статусе Sleep или зависший аналитический SELECT), которая держит Read View и блокирует работу потока Purge.',
          'Нехватку соединений в параметре max_connections.',
          'Отключённый GTID на реплике чтения.',
          'Слишком большой размер innodb_buffer_pool_size.'
        ],
        answer: 0,
        explanation: 'Пока открыта старая транзакция, Purge не имеет права удалять версии строк в Undo Log моложе её снимка. Цепочки версий растут, и каждый запрос вынужден их проматывать.'
      },
      {
        q: '6. Вы настраиваете финансовую базу MySQL 8.4 с репликацией, где недопустима потеря подтверждённых платежей и расхождение мастера со слейвом при отключении электричества. Какую комбинацию настроек нужно выставить?',
        options: [
          'innodb_flush_log_at_trx_commit = 0 и sync_binlog = 0.',
          'innodb_flush_log_at_trx_commit = 2 и binlog_format = STATEMENT.',
          'innodb_flush_log_at_trx_commit = 1, sync_binlog = 1, binlog_format = ROW и gtid_mode = ON.',
          'Отключить Binlog и полагаться только на Change Buffer.'
        ],
        answer: 2,
        explanation: 'Только пара innodb_flush_log_at_trx_commit = 1 и sync_binlog = 1 с внутренним 2PC гарантирует сохранность каждого коммита и точную согласованность Redo Log с Binlog.'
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
