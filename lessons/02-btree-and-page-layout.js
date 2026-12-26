window.DB_LESSONS['02-btree-and-page-layout'] = {
  lead: 'Индекс B+Tree кажется абстрактным деревом из учебника, пока продакшен не начинает терять IOPS из-за случайных UUIDv4 и расщепления 8 КБ страниц. Разбираем физическую разметку Slotted Pages, математику высоты дерева, работу буферного пула и цену каждого выбора первичного ключа.',
  html: `
    <section class="lesson-section">
      <h2 id="slotted-pages">Как устроена страница на диске: Slotted Page 8 КБ и 16 КБ</h2>
      <p>Реляционная база данных не умеет прочитать с диска одну строку длиной 120 байт. Минимальная единица обмена между памятью и файлом данных называется <strong>страницей</strong> (page). В PostgreSQL её размер по умолчанию равен 8 КБ (8 192 байта), в MySQL InnoDB — 16 КБ (16 384 байта), в SQLite — 4 КБ.</p>
      <p>Внутри страницы почти все классические OLTP-движки применяют схему <strong>Slotted Page</strong>. Это хитрая компоновка, позволяющая вставлять, обновлять и сдвигать записи переменной длины так, чтобы внешние ссылки из индексов не ломались при каждой перестановке байтов внутри блока.</p>
      <ul>
        <li><strong>Заголовок страницы (Page Header):</strong> в PostgreSQL занимает ровно 24 байта. Хранит LSN последнего изменения в WAL (<code>pd_lsn</code>), контрольную сумму, смещения границ свободного места (<code>pd_lower</code> и <code>pd_upper</code>) и флаги видимости.</li>
        <li><strong>Массив указателей (ItemId / Line Pointers):</strong> растёт от заголовка вниз, по 4 байта на каждую запись. Индекс ссылается не на байтовое смещение строки, а на пару <code>(номер_страницы, номер_слота)</code> — в PostgreSQL это 6-байтовый <code>ctid</code>. Если внутри страницы убрать «дырку» от удалённой строки, достаточно поменять смещение в слоте, не трогая индексы.</li>
        <li><strong>Свободное пространство (Free Space):</strong> пустая область посередине между концом массива указателей и началом полезных данных.</li>
        <li><strong>Кортежи (Tuples):</strong> сами строки или ключи индекса. Они складываются от конца страницы вверх, навстречу массиву указателей.</li>
        <li><strong>Специальная область (Special Space):</strong> в конце страницы B-Tree хранятся указатели на левую и правую соседние страницы того же уровня и номер уровня дерева. Благодаря им диапазонный запрос <code>BETWEEN</code> идёт по листьям слева направо, не возвращаясь к корню.</li>
      </ul>

      <div class="widget-card" id="btreeDiagramWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Анатомия B+Tree и Slotted Page (PostgreSQL 8 КБ)</div>
            <div class="widget-subtitle">Кликните по узлу дерева или области внутри страницы, чтобы увидеть структуру байтов и узкие места</div>
          </div>
          <span class="badge badge-cobalt">Page &amp; Tree Map</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 276" role="img" aria-label="Схема уровней B+Tree и внутренней компоновки Slotted Page">
              <defs>
                <marker id="l02Arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="424" height="248" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ИЕРАРХИЯ B+TREE (ВЫСОТА 3–4)</text>

              <rect x="454" y="14" width="312" height="248" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="468" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ВНУТРИ ЛИСТОВОЙ СТРАНИЦЫ (8 192 Б)</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="226" y1="100" x2="128" y2="128" marker-end="url(#l02Arrow)" />
                <line class="svg-arrow" x1="226" y1="100" x2="324" y2="128" marker-end="url(#l02Arrow)" />
                <line class="svg-arrow" x1="128" y1="176" x2="128" y2="202" marker-end="url(#l02Arrow)" />
                <line class="svg-arrow" x1="324" y1="176" x2="324" y2="202" marker-end="url(#l02Arrow)" />
                <line class="svg-arrow" x1="214" y1="228" x2="236" y2="228" marker-end="url(#l02Arrow)" />
                <line class="svg-arrow" x1="414" y1="228" x2="466" y2="132" marker-end="url(#l02Arrow)" />
              </g>

              <g class="svg-node active" data-node="root" tabindex="0">
                <rect x="124" y="48" width="204" height="52" rx="10" />
                <text class="node-label" x="226" y="71" text-anchor="middle">Root Page (уровень 2)</text>
                <text class="node-sub" x="226" y="88" text-anchor="middle">почти всегда в RAM · ~400 ключей</text>
              </g>

              <g class="svg-node" data-node="branch" tabindex="0">
                <rect x="34" y="130" width="188" height="46" rx="10" />
                <text class="node-label" x="128" y="150" text-anchor="middle">Internal Branch</text>
                <text class="node-sub" x="128" y="166" text-anchor="middle">ключи-разделители + page_id</text>
              </g>

              <g class="svg-node" data-node="branchRight" tabindex="0">
                <rect x="234" y="130" width="188" height="46" rx="10" />
                <text class="node-label" x="328" y="150" text-anchor="middle">Internal Branch (правый)</text>
                <text class="node-sub" x="328" y="166" text-anchor="middle">горячий хвост BigSerial/UUIDv7</text>
              </g>

              <g class="svg-node" data-node="leaf" tabindex="0">
                <rect x="34" y="204" width="178" height="46" rx="10" />
                <text class="node-label" x="123" y="224" text-anchor="middle">Leaf Page #410</text>
                <text class="node-sub" x="123" y="240" text-anchor="middle">ключи + ctid / PK · sibling link</text>
              </g>

              <g class="svg-node" data-node="leafRight" tabindex="0">
                <rect x="238" y="204" width="176" height="46" rx="10" />
                <text class="node-label" x="326" y="224" text-anchor="middle">Leaf Page #411 (Split!)</text>
                <text class="node-sub" x="326" y="240" text-anchor="middle">fillfactor 90% · right-link</text>
              </g>

              <g class="svg-node" data-node="header" tabindex="0">
                <rect x="470" y="48" width="280" height="42" rx="8" />
                <text class="node-label" x="610" y="66" text-anchor="middle">Page Header (24 Б) + Line Pointers (4 Б×N)</text>
                <text class="node-sub" x="610" y="81" text-anchor="middle">pd_lsn, pd_lower, pd_upper · слоты ↓</text>
              </g>

              <g class="svg-node" data-node="freespace" tabindex="0">
                <rect x="470" y="100" width="280" height="40" rx="8" />
                <text class="node-label" x="610" y="118" text-anchor="middle">Free Space (резерв под вставки / HOT)</text>
                <text class="node-sub" x="610" y="132" text-anchor="middle">заполняется с двух сторон навстречу</text>
              </g>

              <g class="svg-node" data-node="tuples" tabindex="0">
                <rect x="470" y="150" width="280" height="46" rx="8" />
                <text class="node-label" x="610" y="170" text-anchor="middle">Index Tuples (растут снизу вверх ↑)</text>
                <text class="node-sub" x="610" y="186" text-anchor="middle">key + ctid (6 Б) + дедупликация дублей</text>
              </g>

              <g class="svg-node" data-node="special" tabindex="0">
                <rect x="470" y="206" width="280" height="42" rx="8" />
                <text class="node-label" x="610" y="224" text-anchor="middle">Special Space (Lehman-Yao right-link)</text>
                <text class="node-sub" x="610" y="239" text-anchor="middle">btpo_prev, btpo_next, high key</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="btreeInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="fanout-and-height">Математика fanout: почему миллиард строк находится за 4 шага</h2>
      <p>Сила B+Tree держится на высоком коэффициенте ветвления (<strong>fanout</strong>) — числе дочерних страниц, на которые ссылается один внутренний узел. В отличие от бинарного дерева, где каждый шаг делит поиск пополам и на миллиард записей нужно 30 переходов, страница B+Tree размером 8 КБ вмещает сотни ключей-разделителей.</p>
      <p>Прикинем числа для 8-байтового ключа <code>BIGINT</code> в PostgreSQL. Запись во внутреннем узле занимает сам ключ (8 байт), заголовок индексного кортежа (8 байт) и указатель слота (4 байта) — примерно 20–24 байта. С учётом выравнивания и запаса на свободное место на странице 8 КБ помещается около 300–350 ссылок на дочерние страницы.</p>
      <ul>
        <li><strong>Уровень 1 (корень):</strong> 1 страница, указывает на ~320 узлов.</li>
        <li><strong>Уровень 2 (ветви):</strong> 320 страниц (~2.5 МБ), указывают на ~102 000 узлов.</li>
        <li><strong>Уровень 3 (ветви):</strong> 102 000 страниц (~800 МБ), указывают на ~32 млн листовых страниц.</li>
        <li><strong>Уровень 4 (листья):</strong> при 200 записях на лист это уже <strong>более 6 миллиардов строк</strong>.</li>
      </ul>
      <p>Первые два-три уровня занимают десятки или сотни мегабайт и почти всегда целиком лежат в буферном пуле RAM. Поэтому поиск по ключу даже в таблице на миллиард строк часто делает всего <strong>один</strong> реальный поход на диск — за нужной листовой страницей (плюс один поход в кучу за самой строкой в PostgreSQL, если сработает обычный Index Scan, а не Index-Only Scan).</p>
      <p>Картина резко портится, когда ключ становится широким. Стоит заменить 8-байтовый <code>BIGINT</code> на текстовый ключ длиной 80–120 байт (например, URL, составной строковый ID или длинный email), и fanout падает в 4–5 раз. Индекс раздувается, внутренние узлы перестают влезать в кэш, высота дерева растёт на 1–2 уровня, а число случайных чтений с SSD удваивается.</p>
    </section>

    <section class="lesson-section">
      <h2 id="page-split-fillfactor">Page Split, фрагментация и Fillfactor</h2>
      <p>Когда в листовую страницу нужно вставить новый ключ, а свободного места в ней уже нет, движок выполняет <strong>Page Split</strong> (расщепление страницы). Алгоритм выделяет новую страницу, переносит туда часть ключей, обновляет указатели соседей и добавляет новый ключ-разделитель в родительский узел. Если родитель тоже полон, расщепление каскадом идёт вверх, иногда до самого корня.</p>
      <p>Последствия Page Split сильно зависят от того, в какое место дерева попадают вставки:</p>
      <ul>
        <li><strong>Монотонный рост (вставка в правый край):</strong> PostgreSQL и InnoDB распознают вставку в самый правый лист. Вместо деления 50/50 движок оставляет старую страницу заполненной на ~90% (в PG) или ~93% (в InnoDB) и кладёт новый ключ в свежую правую страницу. Индекс остаётся плотным, а в горячем кэше участвует одна-единственная «правая» страница.</li>
        <li><strong>Случайная вставка (в середину дерева):</strong> страница делится пополам (50/50). В среднем по дереву плотность падает до ~69% (теорема Яо для случайных B-Tree), а при сочетании вставок и удалений проседает до 40–55%. На диске и в RAM вы храните почти вдвое больше страниц, чем нужно для тех же данных.</li>
      </ul>
      <p>Для защиты от лишних расщеплений на часто обновляемых индексах и для включения HOT-обновлений в таблицах PostgreSQL существует параметр <code>FILLFACTOR</code>. Для B-Tree индекса в PostgreSQL он равен 90% по умолчанию: при первоначальном <code>CREATE INDEX</code> движок оставляет 10% каждой страницы пустыми под будущие вставки. Для неизменяемых архивных индексов его выгодно поднять до <code>100</code>, чтобы сжать объём на 10%. Для таблиц с частыми <code>UPDATE</code> (например, счётчики или статусы заказов) <code>FILLFACTOR</code> самой таблицы снижают до <code>70–85</code>, оставляя место внутри heap-страницы для новых версий строк.</p>

      <div class="callout callout-note">
        <div class="callout-title">Отличие PostgreSQL (8 КБ) и InnoDB (16 КБ) при вставках</div>
        <p>В PostgreSQL таблица хранится отдельно в неупорядоченной куче (Heap), а первичный ключ — такой же отдельный B-Tree индекс. В MySQL InnoDB вся таблица физически является кластерным B+Tree по первичному ключу, а каждый вторичный индекс хранит значение первичного ключа вместо физического адреса. Поэтому случайный 16-байтовый первичный ключ в InnoDB бьёт вдвойне: он фрагментирует саму таблицу (расщепляя 16 КБ блоки с полными строками) и раздувает все вторичные индексы.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="btree-simulator">Лаборатория: калькулятор B+Tree, fanout и цены ключа</h2>
      <p>Проверьте на числах, как выбор первичного ключа и размера страницы меняет высоту дерева, объём индекса и нагрузку на кэш. Выберите один из типовых пресетов или измените параметры вручную.</p>

      <div class="widget-card" id="btreeCalcWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор B+Tree: Fanout, размер индекса и нагрузка от Split</div>
            <div class="widget-subtitle">Сравнение монотонных и случайных ключей на таблицах от 1 млн до 500 млн строк</div>
          </div>
          <span class="badge badge-accent">B+Tree Sizing Lab</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="btPresets">
            <button type="button" class="preset-btn active" data-preset="bigserial">BigSerial (8 Б · PG 8 КБ)</button>
            <button type="button" class="preset-btn" data-preset="uuidv7">UUIDv7 (16 Б · монотонный)</button>
            <button type="button" class="preset-btn" data-preset="uuidv4">UUIDv4 (16 Б · случайный)</button>
            <button type="button" class="preset-btn" data-preset="innodbUuid">UUIDv4 в InnoDB (16 КБ)</button>
            <button type="button" class="preset-btn" data-preset="emailKey">Строковый ключ 48 Б</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Количество строк в таблице</span>
                <span class="calc-field-val" id="btRowsVal">50 млн</span>
              </span>
              <input type="range" id="btRowsInput" min="1" max="500" step="1" value="50" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Размер ключа (байт)</span>
                <span class="calc-field-val" id="btKeySizeVal">8 Б</span>
              </span>
              <input type="range" id="btKeySizeInput" min="4" max="96" step="4" value="8" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Размер страницы (КБ)</span>
                <span class="calc-field-val" id="btPageSizeVal">8 КБ</span>
              </span>
              <input type="range" id="btPageSizeInput" min="8" max="16" step="8" value="8" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Случайность вставок (0% монотонно → 100% хаос)</span>
                <span class="calc-field-val" id="btRandomVal">5%</span>
              </span>
              <input type="range" id="btRandomInput" min="0" max="100" step="5" value="5" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Fanout / Высота дерева</div>
              <div class="metric-value" id="btHeightOut">340 / 3 ур.</div>
              <div class="metric-hint" id="btHeightHint">Внутренние уровни помещаются в RAM</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Объём индекса на диске</div>
              <div class="metric-value" id="btSizeOut">1.1 ГБ</div>
              <div class="metric-hint" id="btSizeHint">Плотность листьев ~90%</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Горячий рабочий набор вставок</div>
              <div class="metric-value" id="btHotOut">~16 МБ</div>
              <div class="metric-hint" id="btHotHint">Правый край держится в буфере</div>
            </div>
          </div>

          <div class="bar-rows" id="btBars"></div>
          <div class="calc-verdict" id="btVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="uuid-duel">Дуэль первичных ключей: BigSerial vs UUIDv4 vs UUIDv7</h2>
      <p>Споры о первичном ключе в API тянутся годами. Автоинкрементный <code>BIGINT</code> прост и компактен, но раскрывает объём бизнеса по URL (<code>/orders/10452</code>) и плохо подходит, если ID нужно генерировать на клиенте или в нескольких шардах без координации. Случайный <strong>UUIDv4</strong> решает распределённую генерацию, но ломает локальность B+Tree.</p>
      <p>Что именно происходит в базе с 200 млн строк при вставке 5 000 новых записей в секунду с ключом <code>UUIDv4</code>? Каждый новый ключ падает в случайную листовую страницу по всему 12-гигабайтному индексу. Если буферный пул меньше индекса, почти каждая вставка вызывает промах кэша: сначала чтение случайной страницы с диска, потом изменение, потом запись полной страницы в WAL (Full Page Write в Postgres) и сброс грязной страницы на диск. Пропускная способность падает в 3–10 раз, а объём WAL взлетает в разы.</p>
      <p>В мае 2024 года стандарт <strong>RFC 9562</strong> закрепил <strong>UUIDv7</strong>. Первые 48 бит в нём занимает Unix-время в миллисекундах, а оставшиеся 74 бита — криптографическая случайность (и опциональный монотонный счётчик в пределах миллисекунды). Новые ключи сортируются по времени и ложатся в правый край B+Tree почти так же аккуратно, как <code>BIGINT</code>.</p>

      <div class="widget-card" id="pkDuelTabs">
        <div class="widget-header">
          <div>
            <div class="widget-title">Сравнение ключей в продакшене: BigSerial, UUIDv4, UUIDv7</div>
            <div class="widget-subtitle">Переключайте вкладки, чтобы сравнить физику B-Tree, безопасность и совместимость</div>
          </div>
          <span class="badge badge-amber">Key Duel</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="bigserial">BIGINT / IDENTITY</button>
            <button type="button" class="tab-btn" data-tab="uuidv4">UUIDv4 (случайный)</button>
            <button type="button" class="tab-btn" data-tab="uuidv7">UUIDv7 (RFC 9562)</button>
          </div>

          <div class="tab-panel active" data-panel="bigserial">
            <p><strong>Размер:</strong> 8 байт. Максимальный fanout, минимальный размер первичного и всех внешних ключей (в InnoDB и при множестве таблиц с <code>FOREIGN KEY</code> экономия достигает гигабайт).</p>
            <p><strong>Поведение в B+Tree:</strong> вставки идут строго в правый край, плотность листьев 90%+, горячий набор вставок — единицы мегабайт. Редкий побочный эффект при экстремальной нагрузке (десятки тысяч вставок/сек на одном узле) — конкуренция потоков за latch самой правой страницы.</p>
            <p><strong>Когда выбирать:</strong> внутренние таблицы, биллинг, аналитические факты и любой монолитный OLTP, где внешний публичный ID можно выдать отдельно (или не показывать наружу).</p>
          </div>

          <div class="tab-panel" data-panel="uuidv4">
            <p><strong>Размер:</strong> 16 байт (в бинарном типе <code>uuid</code>; никогда не храните UUID как <code>VARCHAR(36)</code> — это 37 байт плюс сравнение строк по локали).</p>
            <p><strong>Поведение в B+Tree:</strong> худший сценарий для дискового кэша. Как только размер индекса превышает свободную RAM, скорость вставок обваливается, страницы дробятся 50/50, а объём Full Page Writes в WAL вырастает в 3–6 раз.</p>
            <p><strong>Когда допустим:</strong> небольшие таблицы (до пары миллионов строк, целиком в RAM), либо когда нужна непредсказуемость идентификатора в публичном API, а в базе он лежит во вторичном уникальном индексе при внутреннем PK <code>BIGINT</code> (или когда таблица маленькая и почти не растёт).</p>
          </div>

          <div class="tab-panel" data-panel="uuidv7">
            <p><strong>Размер:</strong> 16 байт в стандартном типе <code>uuid</code>. Полная совместимость с существующими клиентами, ORM и колонками <code>UUID</code>. В PostgreSQL 18 функция <code>uuidv7()</code> появилась в ядре.</p>
            <p><strong>Поведение в B+Tree:</strong> локальность записи близка к <code>BIGINT</code> — свежие ключи попадают в узкий правый диапазон страниц, кэш почти не вымывается, а индекс остаётся плотным (85–92%).</p>
            <p><strong>Нюанс:</strong> первые 48 бит раскрывают миллисекунду создания записи. Если время создания объекта является коммерческой тайной (например, приватный документ), используйте отдельный непрозрачный токен для внешнего URL.</p>
          </div>
        </div>
      </div>

      <pre><code>-- Проверка реальной фрагментации B-Tree в PostgreSQL через pgstattuple
CREATE EXTENSION IF NOT EXISTS pgstattuple;

SELECT
  tree_level,
  pg_size_pretty(index_size) AS size,
  round(avg_leaf_density::numeric, 1) AS leaf_density_pct,
  round(leaf_fragmentation::numeric, 1) AS frag_pct
FROM pgstatindex('orders_pkey');

-- Перестройка раздутого индекса без блокировки чтения и записи
REINDEX INDEX CONCURRENTLY orders_pkey;</code></pre>
    </section>

    <section class="lesson-section">
      <h2 id="buffer-pool-eviction">Буферный пул: почему наивный LRU ломается на одном Seq Scan</h2>
      <p>Даже идеальное дерево B+Tree бесполезно, если буферный пул вытесняет из памяти горячий корень и ветви индекса. Классический алгоритм <strong>LRU</strong> (вытеснить страницу, к которой дольше всего не обращались) в базах данных терпит крах на банальной задаче: <em>последовательном сканировании большой таблицы</em>.</p>
      <p>Представьте сервер с 32 ГБ буферного пула, где 20 ГБ занимают горячие страницы заказов и пользователей. Ночью запускается выгрузка или отчёт, читающий архивную таблицу на 50 ГБ подряд. При наивном LRU каждая страница архива попадает в голову списка «самых свежих», хотя к ней больше никогда не обратятся. За несколько секунд весь горячий кэш вымывается на диск — это называется <strong>sequential flooding</strong>.</p>
      <p>Современные СУБД защищаются от этого двумя способами:</p>
      <ul>
        <li><strong>Clock-Sweep + Ring Buffer (PostgreSQL):</strong> буферы организованы в кольцо со счётчиком использования <code>usage_count</code> от 0 до 5. «Стрелка часов» обходит буферы и уменьшает счётчик на 1, вытесняя страницы с нулём. Для больших <code>Seq Scan</code> и <code>VACUUM</code> PostgreSQL выделяет крошечный кольцевой буфер (всего 256 КБ для скана и 16 МБ для vacuum в современных версиях), так что сканирование перезаписывает собственные буферы и не трогает остальной <code>shared_buffers</code>.</li>
        <li><strong>Midpoint Insertion / LRU-K (MySQL InnoDB):</strong> список LRU разделён на две части — «молодую» (5/8) и «старую» (3/8). Новая страница с диска вставляется не в начало, а в середину (границу старой части). В «молодую» горячую зону она попадёт, только если к ней обратятся повторно позже чем через <code>innodb_old_blocks_time</code> (по умолчанию 1000 мс). Одноразовый скан пролетает через старую зону и исчезает.</li>
      </ul>

      <div class="callout callout-trap">
        <div class="callout-title">Типовая авария: «заполненный индекс пережил удаление 80% строк, но не сжался»</div>
        <p>Инженеры часто чистят архивную таблицу командой <code>DELETE FROM events WHERE created_at &lt; now() - interval '90 days'</code> и ждут, что индекс B-Tree освободит место на диске. Страницы освобождаются для переиспользования только после того, как <code>VACUUM</code> удалит мёртвые ссылки, а файл индекса физически почти не ужимается обратно в файловую систему. Если удалили 60–80% таблицы, место вернёт либо <code>REINDEX INDEX CONCURRENTLY</code>, либо партиционирование с <code>DROP TABLE</code> старых партиций.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте, как физика страниц, высоты B+Tree и буферного пула работает в реальных авариях и архитектурных спорах.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: аудит плотности индексов в вашей базе</div>
        <p>Возьмите две самые крупные таблицы своего проекта. Запишите в заметки: (1) тип первичного ключа и его размер в байтах; (2) долю заполнения листовых страниц (<code>avg_leaf_density</code> через <code>pgstatindex</code> в Postgres или отношение <code>Index_length</code> к <code>Data_length</code> в MySQL); (3) сколько вторичных индексов ссылается на этот ключ; (4) есть ли среди PK случайные <code>UUIDv4</code> или строки длиннее 32 байт, которые стоит перевести на <code>UUIDv7</code> или <code>BIGINT</code> в новых таблицах.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Alex Petrov — «Database Internals» (O’Reilly, 2019), главы 2–4</strong> — подробный разбор Slotted Pages, алгоритмов расщепления и слияния узлов B-Tree и конкурентного доступа (Lehman-Yao B-Link Tree).</li>
        <li><strong>PostgreSQL Documentation — B-Tree Index Internals &amp; Page Layout</strong> — официальная спецификация структуры 8 КБ страницы, дедупликации ключей и работы алгоритма Lehman-Yao в Postgres.</li>
        <li><strong>RFC 9562 — Universally Unique IDentifiers (UUIDv7), май 2024</strong> — стандарт генерации монотонно возрастающих 128-битных идентификаторов с сохранением локальности в B-Tree.</li>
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

    /* 1. Interactive B+Tree & Page Diagram */
    const nodeDetails = {
      root: {
        title: 'Корневая страница (Root Page)',
        badge: 'Всегда в RAM',
        desc: 'Точка входа для любого поиска по индексу. В PostgreSQL метастраница (блок 0) указывает на текущий корень. При fanout 300–400 одного корня хватает, чтобы адресовать десятки миллионов строк через 2–3 уровня ниже.',
        leftLabel: 'Конкурентный доступ',
        leftVal: 'Читатели и писатели берут короткую разделяемую блокировку в памяти (buffer latch), чтобы пройти корень за наносекунды без остановки всего дерева.',
        rightLabel: 'Когда растёт высота',
        rightVal: 'Только если расщепление дошло снизу до самого корня. Тогда создаётся новый корень уровнем выше — редчайшее событие в жизни таблицы.'
      },
      branch: {
        title: 'Внутренний узел (Internal Branch)',
        badge: 'Только разделители',
        desc: 'Не хранит данные строк — только ключи-разделители и номера дочерних страниц. В PostgreSQL 12+ включено усечение суффиксов (suffix truncation): во внутреннем узле сохраняется лишь минимальный префикс, достаточный для разделения веток.',
        leftLabel: 'Почему важен размер ключа',
        leftVal: 'Чем короче ключ, тем больше ссылок влезает в 8 КБ и тем меньше внутренних страниц нужно удерживать в буферном пуле.',
        rightLabel: 'Типичный объём',
        rightVal: 'Для индекса на 50 млн BIGINT внутренние уровни весят ~15–20 МБ и почти не вытесняются из кэша.'
      },
      branchRight: {
        title: 'Правый край дерева (Hot Tail)',
        badge: 'Локальность записи',
        desc: 'При использовании BigSerial или UUIDv7 99% вставок идут в самый правый внутренний и самый правый листовой узел. PostgreSQL кэширует ссылку на правый лист (fastpath insertion), иногда даже не спускаясь от корня.',
        leftLabel: 'Преимущество',
        leftVal: 'Даже при базе на 500 ГБ активный рабочий набор вставок занимает считанные мегабайты в RAM.',
        rightLabel: 'Предел масштаба',
        rightVal: 'При 30–50k INSERT/с в одну таблицу десятки ядер начинают конкурировать за один и тот же правый буфер (contention).'
      },
      leaf: {
        title: 'Листовая страница (Leaf Page)',
        badge: 'Ключ + указатель',
        desc: 'Содержит отсортированные ключи и указатели на строки: в PostgreSQL это 6-байтовый ctid (блок + слот в Heap), в InnoDB для вторичного индекса — значение первичного ключа, а в кластерном индексе InnoDB — вся строка целиком.',
        leftLabel: 'Дедупликация (PG 13+)',
        leftVal: 'Если ключ часто повторяется (например, status или tenant_id), Postgres хранит его один раз со списком ctid, сжимая индекс в 2–4 раза.',
        rightLabel: 'Проблема случайных ключей',
        rightVal: 'UUIDv4 разбрасывает вставки по всем листовым страницам, заставляя постоянно подгружать их с диска.'
      },
      leafRight: {
        title: 'Расщепление страницы (Page Split)',
        badge: '50/50 vs 90/10',
        desc: 'Когда на странице не хватает места под новый ключ, движок делит её на две. В правом краю деление асимметричное (старая страница остаётся полной), в середине дерева — симметричное 50/50.',
        leftLabel: 'Цена расщепления',
        leftVal: 'Выделение новой страницы, копирование кортежей, запись обеих страниц в WAL (плюс Full Page Writes) и вставка разделителя в родителя.',
        rightLabel: 'Как смягчить',
        rightVal: 'Использовать монотонные ключи (BigSerial, UUIDv7) и при необходимости настроить FILLFACTOR.'
      },
      header: {
        title: 'Page Header и Line Pointers (слоты)',
        badge: '24 Б + 4 Б на слот',
        desc: 'Заголовок хранит pd_lsn (связь с WAL для восстановления), контрольную сумму и границы свободного места. Массив слотов отделяет внешний адрес строки от её физического положения внутри блока.',
        leftLabel: 'Зачем нужен слой косвенности',
        leftVal: 'Позволяет дефрагментировать внутренность страницы (prune/compact) без переписывания всех вторичных индексов.',
        rightLabel: 'Накладные расходы',
        rightVal: 'Каждый кортеж тратит 4 байта на слот плюс собственный заголовок (24 Б у heap-строки, 8 Б у записи B-Tree).'
      },
      freespace: {
        title: 'Свободное пространство (Free Space)',
        badge: 'Резерв страницы',
        desc: 'Пустая полоса в центре страницы между pd_lower и pd_upper. Уменьшается при каждой новой вставке, пока не наступит расщепление страницы.',
        leftLabel: 'Роль FILLFACTOR',
        leftVal: 'Задаёт, какую долю страницы заполнить при создании индекса или первичной вставке (90% для B-Tree, 100% по умолчанию для Heap).',
        rightLabel: 'HOT-обновления в таблицах',
        rightVal: 'Если на странице таблицы оставлено 15–20% свободного места, UPDATE неиндексированного поля ляжет на ту же страницу без правки индексов.'
      },
      tuples: {
        title: 'Кортежи (Tuples)',
        badge: 'Растут снизу вверх',
        desc: 'Хранят значения ключей с выравниванием по границе 8 байт на 64-битных платформах (MAXALIGN). В PostgreSQL внутри листовой страницы записи отсортированы логически через массив слотов, что позволяет делать бинарный поиск.',
        leftLabel: 'Эффект выравнивания (padding)',
        leftVal: 'Неудачный порядок колонок в таблице (smallint, bigint, boolean, timestamptz) добавляет лишние байты пустого выравнивания в каждую строку.',
        rightLabel: 'Бинарный поиск внутри блока',
        rightVal: 'Поиск ключа среди 300 слотов на странице занимает ~8–9 сравнений в L1/L2 кэше CPU.'
      },
      special: {
        title: 'Special Space и ссылки Lehman-Yao',
        badge: 'High Key + Right-Link',
        desc: 'В конце индексной страницы лежат ссылки на левого и правого соседа (btpo_prev, btpo_next) и High Key — верхняя граница ключей этой страницы. Это реализация B-Link Tree (Lehman & Yao, 1981).',
        leftLabel: 'Зачем нужен High Key',
        leftVal: 'Если соседняя страница расщепилась прямо во время спуска читателя, он видит, что искомый ключ больше High Key, и просто шагает вправо по right-link без перезапуска поиска.',
        rightLabel: 'Диапазонные запросы',
        rightVal: 'ORDER BY и BETWEEN линейно идут по цепочке ссылок между листьями, не поднимаясь обратно в родительские узлы.'
      }
    };

    const inspectorEl = rootEl.querySelector('#btreeInspector');
    const svgNodes = rootEl.querySelectorAll('#btreeDiagramWidget .svg-node');

    function selectNode(key) {
      const data = nodeDetails[key] || nodeDetails.root;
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
    selectNode('root');

    /* 2. Interactive B+Tree Sizing Calculator */
    const presets = {
      bigserial: { rows: 50, keySize: 8, pageSize: 8, random: 5 },
      uuidv7: { rows: 50, keySize: 16, pageSize: 8, random: 10 },
      uuidv4: { rows: 50, keySize: 16, pageSize: 8, random: 100 },
      innodbUuid: { rows: 50, keySize: 16, pageSize: 16, random: 100 },
      emailKey: { rows: 50, keySize: 48, pageSize: 8, random: 85 }
    };

    const rowsInput = rootEl.querySelector('#btRowsInput');
    const keyInput = rootEl.querySelector('#btKeySizeInput');
    const pageInput = rootEl.querySelector('#btPageSizeInput');
    const randInput = rootEl.querySelector('#btRandomInput');

    const rowsVal = rootEl.querySelector('#btRowsVal');
    const keyVal = rootEl.querySelector('#btKeySizeVal');
    const pageVal = rootEl.querySelector('#btPageSizeVal');
    const randVal = rootEl.querySelector('#btRandomVal');

    const heightOut = rootEl.querySelector('#btHeightOut');
    const heightHint = rootEl.querySelector('#btHeightHint');
    const sizeOut = rootEl.querySelector('#btSizeOut');
    const sizeHint = rootEl.querySelector('#btSizeHint');
    const hotOut = rootEl.querySelector('#btHotOut');
    const hotHint = rootEl.querySelector('#btHotHint');
    const barsEl = rootEl.querySelector('#btBars');
    const verdictEl = rootEl.querySelector('#btVerdict');
    const presetBtns = rootEl.querySelectorAll('#btPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function formatBytesMB(mb) {
      if (mb >= 1024) return `${(mb / 1024).toFixed(2)} ГБ`;
      return `${Math.round(mb)} МБ`;
    }

    function updateCalc() {
      const rowsM = Number(rowsInput.value);
      const keyBytes = Number(keyInput.value);
      const pageKB = Number(pageInput.value);
      const randomPct = Number(randInput.value);

      rowsVal.textContent = `${rowsM} млн`;
      keyVal.textContent = `${keyBytes} Б`;
      pageVal.textContent = `${pageKB} КБ`;
      randVal.textContent = `${randomPct}%`;

      const usableBytes = pageKB * 1024 - 64; // header + special space
      // Leaf density drops from ~90% (monotonic) to ~64% (random splits)
      const density = 0.90 - (randomPct / 100) * 0.26;
      // Aligned tuple overhead: 8B tuple header + 4B line pointer + 6B ctid/ptr rounded
      const leafTupleBytes = Math.ceil((keyBytes + 16) / 8) * 8 + 4;
      const internalTupleBytes = Math.ceil((Math.min(keyBytes, 40) + 12) / 8) * 8 + 4;

      const entriesPerLeaf = Math.max(12, Math.floor((usableBytes * density) / leafTupleBytes));
      const fanout = Math.max(20, Math.floor((usableBytes * 0.85) / internalTupleBytes));

      const totalRows = rowsM * 1_000_000;
      const leafPages = Math.ceil(totalRows / entriesPerLeaf);

      let levels = 1;
      let nodesAtLevel = leafPages;
      let totalPages = leafPages;
      while (nodesAtLevel > 1) {
        nodesAtLevel = Math.ceil(nodesAtLevel / fanout);
        totalPages += nodesAtLevel;
        levels += 1;
      }
      const internalPages = totalPages - leafPages;
      const totalMB = (totalPages * pageKB) / 1024;
      const internalMB = (internalPages * pageKB) / 1024;

      // Working set for inserts: monotonic touches tiny tail, random touches whole leaf set
      const hotFactor = 0.008 + Math.pow(randomPct / 100, 1.4) * 0.92;
      const hotMB = Math.max(pageKB / 1024 * 8, totalMB * hotFactor);

      heightOut.textContent = `${fanout} / ${levels} ${pluralRu(levels, ['ур.', 'ур.', 'ур.'])}`;
      heightHint.textContent = `Внутренние уровни: ${formatBytesMB(Math.max(1, internalMB))}`;

      sizeOut.textContent = formatBytesMB(totalMB);
      sizeHint.textContent = `Плотность листьев ~${Math.round(density * 100)}% (${leafPages.toLocaleString('ru-RU')} стр.)`;

      hotOut.textContent = formatBytesMB(hotMB);
      hotHint.textContent =
        randomPct <= 20
          ? 'Правый край целиком держится в буфере'
          : randomPct <= 60
          ? 'Часть вставок промахивается мимо кэша'
          : 'Вставки разбросаны по всему индексу';

      const cacheEfficiency = clamp(Math.round(98 - randomPct * 0.72 - Math.max(0, keyBytes - 16) * 0.25), 10, 98);
      const spaceEfficiency = clamp(Math.round(density * 100 - Math.max(0, keyBytes - 16) * 0.45), 15, 95);
      const walEfficiency = clamp(Math.round(95 - randomPct * 0.68 - (pageKB === 16 ? 8 : 0)), 12, 95);

      const bars = [
        { label: 'Попадание вставок в кэш', val: cacheEfficiency, text: `${cacheEfficiency}/100` },
        { label: 'Плотность хранения', val: spaceEfficiency, text: `${Math.round(density * 100)}% листьев` },
        { label: 'Экономия WAL (без FPW)', val: walEfficiency, text: randomPct > 60 ? 'высокий FPW' : 'низкий FPW' }
      ];

      barsEl.innerHTML = bars
        .map((b) => {
          const cls = b.val >= 70 ? 'bar-fill-ok' : b.val >= 45 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${b.label}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${b.val}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${b.text}</span>
            </div>
          `;
        })
        .join('');

      let verdict = '';
      if (randomPct >= 70 && totalMB > 1024) {
        verdict = `<strong>Зона риска для IOPS:</strong> индекс весит ${formatBytesMB(totalMB)}, а при ${randomPct}% случайных вставок горячий набор размазан почти по всему дереву (${formatBytesMB(hotMB)}). Как только индекс перестанет влезать в RAM, вставки просядут в разы из-за случайных чтений и Full Page Writes. Переход с UUIDv4 на <strong>UUIDv7</strong> или <strong>BigSerial</strong> сожмёт горячий набор в десятки раз.`;
      } else if (keyBytes >= 40) {
        verdict = `<strong>Широкий ключ режет fanout:</strong> при ${keyBytes} байтах на ключ ветвление падает до ${fanout}, а индекс раздувается до ${formatBytesMB(totalMB)}. Если этот ключ ещё и первичный в InnoDB, каждый вторичный индекс продублирует эти ${keyBytes} байт в каждой строке. Рассмотрите суррогатный <code>BIGINT</code> или <code>UUIDv7</code>.`;
      } else if (randomPct <= 20) {
        verdict = `<strong>Здоровый профиль B+Tree:</strong> при монотонных вставках плотность достигает ~${Math.round(density * 100)}%, высота дерева всего ${levels} ${pluralRu(levels, ['уровень', 'уровня', 'уровней'])}, а горячий хвост (${formatBytesMB(hotMB)}) гарантированно сидит в RAM.`;
      } else {
        verdict = `<strong>Умеренная фрагментация:</strong> индекс займёт ${formatBytesMB(totalMB)} (${levels} ${pluralRu(levels, ['уровень', 'уровня', 'уровней'])}). Закладывайте объём RAM с запасом под горячий набор ${formatBytesMB(hotMB)} и следите за <code>avg_leaf_density</code> в мониторинге.`;
      }
      verdictEl.innerHTML = verdict;
    }

    [rowsInput, keyInput, pageInput, randInput].forEach((inp) => {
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
        rowsInput.value = p.rows;
        keyInput.value = p.keySize;
        pageInput.value = p.pageSize;
        randInput.value = p.random;
        updateCalc();
      });
    });
    updateCalc();

    /* 3. Tabs (PK Duel) */
    const tabBtns = rootEl.querySelectorAll('#pkDuelTabs .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#pkDuelTabs .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Quiz (6 questions, answers spread across 0, 1, 2, 3) */
    const quizData = [
      {
        q: '1. Таблица заказов выросла до 180 млн строк, первичный ключ — UUIDv4. После того как размер индекса превысил свободную RAM, скорость INSERT упала в 6 раз, а генерация WAL выросла в 4 раза. Какова главная физическая причина?',
        options: [
          'Генерация случайных чисел UUIDv4 в приложении перегрузила CPU базы.',
          'Случайные ключи бьют по всему дереву: почти каждая вставка поднимает холодную страницу с диска, дробит её 50/50 и провоцирует Full Page Write в WAL.',
          'PostgreSQL не умеет индексировать тип данных uuid через B-Tree.',
          'Слишком маленький размер страницы 8 КБ не вмещает 16-байтовый ключ.'
        ],
        answer: 1,
        explanation: 'Пока индекс помещался в RAM, случайность UUIDv4 была скрыта. Как только он перестал влезать в память, каждая вставка превратилась в случайное чтение + запись полной 8 КБ страницы в WAL после первого изменения за checkpoint.'
      },
      {
        q: '2. Зачем в Slotted Page используется массив указателей (Line Pointers), вместо того чтобы вторичные индексы указывали прямо на байтовое смещение строки внутри страницы?',
        options: [
          'Чтобы сжимать текстовые строки алгоритмом LZ4 на лету.',
          'Чтобы ограничить количество строк на странице ровно 100 записями.',
          'Чтобы можно было сдвигать и дефрагментировать строки внутри страницы без обновления всех вторичных индексов.',
          'Потому что процессоры x86 не умеют адресовать байты внутри 8 КБ блока.'
        ],
        answer: 2,
        explanation: 'Индекс хранит стабильный номер слота (ItemId). Когда база уплотняет свободное место внутри страницы, она обновляет только смещение в слоте, не переписывая индексы.'
      },
      {
        q: '3. Почему в MySQL InnoDB выбор длинного случайного первичного ключа (например, VARCHAR(36) с UUIDv4) обходится ещё дороже, чем в PostgreSQL?',
        options: [
          'В InnoDB таблица физически является кластерным B+Tree по PK, а каждый вторичный индекс хранит копию PK в своих листьях.',
          'InnoDB не поддерживает составные индексы поверх строковых ключей.',
          'В InnoDB нет буферного пула для первичных ключей.',
          'MySQL запрещает использовать страницы размером 16 КБ со строками.'
        ],
        answer: 0,
        explanation: 'Случайный широкий PK в InnoDB одновременно фрагментирует саму таблицу (расщепляя 16 КБ страницы с полными строками) и раздувает каждый вторичный индекс.'
      },
      {
        q: '4. Архивная таблица на 400 млн строк с ключом BIGINT практически никогда не обновляется — только вставка новых событий в конец. Какое значение FILLFACTOR для её B-Tree индекса разумно задать при перестройке?',
        options: [
          '50 — чтобы у каждой страницы был максимальный запас под будущие вставки.',
          '70 — стандартное значение для любых таблиц.',
          '10 — чтобы уменьшить глубину дерева.',
          '100 — новые ключи идут строго в правый край, поэтому оставлять 10% пустоты в старых листьях бессмысленно.'
        ],
        answer: 3,
        explanation: 'При монотонной вставке старые листья больше не получают новых ключей. FILLFACTOR = 100 сразу экономит ~10% диска и места в буферном пуле.'
      },
      {
        q: '5. Ночной отчёт делает последовательный скан таблицы на 80 ГБ на сервере PostgreSQL с 16 ГБ shared_buffers. Почему утренний OLTP-трафик при этом не теряет весь свой кэш в shared_buffers?',
        options: [
          'PostgreSQL использует небольшой кольцевой буфер (ring buffer) для больших Seq Scan, поэтому скан перезаписывает сам себя и не вытесняет горячие буферы.',
          'PostgreSQL вообще не читает страницы Seq Scan через память — отправляет их напрямую по TCP.',
          'Алгоритм чистого LRU всегда защищает горячие страницы от последовательного скана.',
          'shared_buffers используется только для индексов, а таблицы туда не попадают.'
        ],
        answer: 0,
        explanation: 'Кольцевая стратегия буферного доступа (BAS_BULKREAD) ограничивает большой скан узким окном буферов, защищая рабочий набор OLTP от sequential flooding.'
      },
      {
        q: '6. Команда выбирает распределённый 128-битный идентификатор, который можно генерировать на стороне сервисов без обращения к БД, сохранив локальность вставок в B-Tree. Что подойдёт лучше всего?',
        options: [
          'UUIDv4 в колонке VARCHAR(36).',
          'Случайный MD5-хэш от имени пользователя.',
          'UUIDv7 (RFC 9562) в бинарной колонке типа uuid.',
          'Последовательность SERIAL на каждом микросервисе без смещения.'
        ],
        answer: 2,
        explanation: 'UUIDv7 содержит 48-битную метку времени в старших битах, поэтому новые значения растут монотонно и попадают в правый край B+Tree, оставаясь 16-байтовым типом uuid.'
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
