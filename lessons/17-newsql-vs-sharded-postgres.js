window.DB_LESSONS['17-newsql-vs-sharded-postgres'] = {
  lead: 'Распределённый SQL обещает избавить команду от ручного шардирования, но в реальных постмортемах 9 из 10 компаний с 5–20 ТБ данных всё равно выбирают шардированный PostgreSQL, Citus или Vitess. Считаем честную экономику железа, p99 транзакций и скрытый налог распределённого консенсуса, чтобы отличать реальную потребность в NewSQL от моды.',
  html: `
    <section class="lesson-section">
      <h2 id="why-teams-bounce">Почему команды пробуют NewSQL и возвращаются на шардированный SQL</h2>
      <p>На бумаге продать CockroachDB, YugabyteDB или TiDB руководству легко: «Нам не придётся менять код приложения под шардирование, база сама разобьёт таблицы, переживёт падение зоны и даст глобальный ACID». Через полгода на нагрузочном тестировании всплывают две неудобные цифры: счёт за CPU и RAM вырос в 2.5–4 раза при том же TPS, а задержка p99 на записи поднялась с 2–4 мс до 15–45 мс.</p>
      <p>Причина не в плохом коде вендоров NewSQL, а в физике. В одиночном или шардированном PostgreSQL/MySQL коммит локальной транзакции внутри одного шарда стоит ровно один последовательный <code>fsync</code> в WAL (и один сетевой hop до синхронной реплики, если требуется RPO=0). В Distributed SQL на каждую запись накладывается стек: маршалинг SQL в KV-ключи, координация 2PC (даже с оптимизацией Parallel Commits), Raft-консенсус минимум по трём репликам, сериализация MVCC-метаданных и фоновый compaction LSM-дерева.</p>
      <p>Кликните по узлам на схеме сравнения ниже, чтобы проследить путь одной записи заказа в шардированном PostgreSQL / Vitess и в NewSQL-кластере на базе Multi-Raft.</p>

      <div class="widget-card" id="tcoPathWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Путь транзакции записи: Шардированный SQL против Distributed SQL</div>
            <div class="widget-subtitle">Кликните по любому этапу, чтобы увидеть бюджет миллисекунд и расход CPU</div>
          </div>
          <span class="badge badge-cobalt">Write Path &amp; Consensus Cost</span>
        </div>
        <div class="widget-body">
          <div class="diagram-canvas">
            <svg class="arch-svg" viewBox="0 0 780 262" role="img" aria-label="Сравнение пути записи в шардированном PostgreSQL и Distributed SQL">
              <defs>
                <marker id="tcoArrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="currentColor"></polygon>
                </marker>
              </defs>

              <rect x="14" y="14" width="752" height="108" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="34" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">ШАРДИРОВАННЫЙ POSTGRES / VITESS (1 ШАРД · ЛОКАЛЬНЫЙ COMMIT)</text>

              <rect x="14" y="140" width="752" height="108" rx="14" fill="none" stroke="var(--border-strong)" stroke-dasharray="5 4" />
              <text x="28" y="160" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10.5" font-weight="700">DISTRIBUTED SQL (COCKROACHDB / YUGABYTE / TIDB · MULTI-RAFT)</text>

              <g style="color: var(--text-muted);">
                <line class="svg-arrow" x1="230" y1="78" x2="276" y2="78" marker-end="url(#tcoArrow)" />
                <line class="svg-arrow" x1="490" y1="78" x2="536" y2="78" marker-end="url(#tcoArrow)" />
                <line class="svg-arrow" x1="230" y1="204" x2="276" y2="204" marker-end="url(#tcoArrow)" />
                <line class="svg-arrow" x1="490" y1="204" x2="536" y2="204" marker-end="url(#tcoArrow)" />
              </g>

              <g class="svg-node active" data-node="router" tabindex="0">
                <rect x="30" y="48" width="198" height="60" rx="10" />
                <text class="node-label" x="129" y="74" text-anchor="middle">Shard Router / VTGate</text>
                <text class="node-sub" x="129" y="92" text-anchor="middle">hash(tenant_id) · 0.2 мс</text>
              </g>

              <g class="svg-node" data-node="local_txn" tabindex="0">
                <rect x="278" y="48" width="210" height="60" rx="10" />
                <text class="node-label" x="383" y="74" text-anchor="middle">Локальный движок шарда</text>
                <text class="node-sub" x="383" y="92" text-anchor="middle">B+Tree + WAL · 0.5–1.5 мс</text>
              </g>

              <g class="svg-node" data-node="sync_rep" tabindex="0">
                <rect x="538" y="48" width="210" height="60" rx="10" />
                <text class="node-label" x="643" y="74" text-anchor="middle">Репликация (Async / Sync)</text>
                <text class="node-sub" x="643" y="92" text-anchor="middle">0 мс (async) / 1 RTT (sync)</text>
              </g>

              <g class="svg-node" data-node="gateway" tabindex="0">
                <rect x="30" y="174" width="198" height="60" rx="10" />
                <text class="node-label" x="129" y="200" text-anchor="middle">SQL Gateway + Coordinator</text>
                <text class="node-sub" x="129" y="218" text-anchor="middle">план + HLC/TSO · 1–3 мс</text>
              </g>

              <g class="svg-node" data-node="raft_quorum" tabindex="0">
                <rect x="278" y="174" width="210" height="60" rx="10" />
                <text class="node-label" x="383" y="200" text-anchor="middle">Multi-Raft + Write Intents</text>
                <text class="node-sub" x="383" y="218" text-anchor="middle">кворум по 2+ ренджам · 4–12 мс</text>
              </g>

              <g class="svg-node" data-node="cross_geo" tabindex="0">
                <rect x="538" y="174" width="210" height="60" rx="10" />
                <text class="node-label" x="643" y="200" text-anchor="middle">Commit + Cross-Region RTT</text>
                <text class="node-sub" x="643" y="218" text-anchor="middle">8–25 мс (1 рег.) / 50–160 мс</text>
              </g>
            </svg>
          </div>
          <div class="diagram-inspector" id="tcoInspector"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="latency-and-cpu-math">Честная математика: CPU на 1 000 TPS и цена трёх регионов</h2>
      <p>В публичных бенчмарках Sysbench и TPC-C (например, сравнительные прогоны на одинаковом облачном железе AWS c6i/i4i) разрыв по эффективности железа виден сразу. Один хорошо настроенный инстанс PostgreSQL 17 на 32 vCPU с PgBouncer и локальным NVMe способен переварить 15 000–35 000 простых OLTP-транзакций в секунду. Чтобы выдать ту же пропускную способность в CockroachDB или YugabyteDB с фактором репликации RF=3, обычно требуется 3–6 узлов суммарно на 96–160 vCPU.</p>
      <p>Откуда берётся коэффициент 2.5–4× по стоимости серверов? Он складывается из четырёх слагаемых:</p>
      <ul>
        <li><strong>Тройная запись и кворум:</strong> в Raft каждая запись сериализуется, уходит по сети минимум на два фолловера, проходит через их WAL и RocksDB/Pebble. Один логический <code>INSERT</code> с тремя вторичными индексами превращается в 4 KV-записи, умноженные на 3 реплики (12 записей на диски кластера).</li>
        <li><strong>Оверхед SQL-поверх-KV:</strong> в классическом Postgres/InnoDB движок и планировщик живут в одном адресном пространстве. В NewSQL даже чтение по вторичному индексу часто требует сетевого RPC на другой узел, где лежит основной рендж таблицы.</li>
        <li><strong>Фоновая работа:</strong> Raft heartbeats от десятков тысяч ренджей, compaction LSM-дерева и периодическая проверка консистентности съедают 15–25% CPU кластера постоянно.</li>
        <li><strong>Запас на отказ узла и перебалансировку:</strong> чтобы падение одной из трёх зон не положило кластер, среднюю загрузку CPU нельзя держать выше 45–55%.</li>
      </ul>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Метрика (30k OLTP TPS, 8 ТБ данных)</th>
              <th>Vertical PG + Replicas</th>
              <th>Sharded PG / Citus</th>
              <th>Vitess (MySQL)</th>
              <th>Distributed SQL (CRDB/YB/TiDB)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Типовое железо (vCPU суммарно)</strong></td>
              <td class="mono">64–96 (1 primary + 1–2 repl)</td>
              <td class="mono">128–192 (4–8 шардов × 2)</td>
              <td class="mono">128–192 + VTGate слой</td>
              <td class="mono">192–320 (6–12 узлов, RF=3)</td>
            </tr>
            <tr>
              <td><strong>Write p99 в одном регионе (3 AZ)</strong></td>
              <td class="mono">2–5 мс (async) / 4–9 мс (sync)</td>
              <td class="mono">3–8 мс (внутри шарда)</td>
              <td class="mono">3–9 мс (внутри шарда)</td>
              <td class="mono">10–30 мс (Multi-Raft)</td>
            </tr>
            <tr>
              <td><strong>Write p99 в трёх регионах (RTT 50 мс)</strong></td>
              <td class="mono">Не поддерживается (1 мастер)</td>
              <td class="mono">Не поддерживается (1 мастер/шард)</td>
              <td class="mono">Только 1 регион записи на шард</td>
              <td class="mono">60–140 мс (или 15 мс с geo-pinning)</td>
            </tr>
            <tr>
              <td><strong>Кросс-шардовые ACID транзакции</strong></td>
              <td class="mono">Нативные (1 узел)</td>
              <td class="mono">Ограничены / 2PC дорогой</td>
              <td class="mono">Best-effort (атомарный 2PC в бете)</td>
              <td class="mono">Нативные, из коробки</td>
            </tr>
            <tr>
              <td><strong>Решардинг при росте в 3×</strong></td>
              <td class="mono">Вертикальный потолок</td>
              <td class="mono">Сложно (ручной) / средне (Citus)</td>
              <td class="mono">Сильный козырь (VReplication)</td>
              <td class="mono">Автоматический (фоновая миграция)</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="tco-simulator">Калькулятор TCO и латентности: NewSQL против шардированного SQL</h2>
      <p>Смоделируйте свою систему: задайте нагрузку записи, объём данных, долю транзакций, затрагивающих несколько шардов, и географию. Калькулятор оценит бюджет облачной инфраструктуры, ожидаемый p99 и покажет, где шардированный PostgreSQL / Vitess выигрывает по деньгам, а где без NewSQL не обойтись.</p>

      <div class="widget-card" id="tcoSimWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Калькулятор TCO: Sharded Postgres vs Vitess vs Distributed SQL</div>
            <div class="widget-subtitle">Оценка бюджета железа (облако), числа vCPU и задержки p99 под вашу нагрузку</div>
          </div>
          <span class="badge badge-accent">TCO &amp; Latency Model</span>
        </div>
        <div class="widget-body">
          <div class="preset-row" id="tcoPresets">
            <button type="button" class="preset-btn active" data-preset="saas">B2B SaaS (мультитенант)</button>
            <button type="button" class="preset-btn" data-preset="fintech">Глобальный финтех (3 региона)</button>
            <button type="button" class="preset-btn" data-preset="marketplace">Маркетплейс 40k TPS</button>
            <button type="button" class="preset-btn" data-preset="startup">Быстрорастущий продукт 6k TPS</button>
          </div>

          <div class="calc-controls">
            <label class="calc-field">
              <span class="calc-field-top">
                <span>Нагрузка записи (тыс. write TPS)</span>
                <span class="calc-field-val" id="tcoTpsVal">18k TPS</span>
              </span>
              <input type="range" id="tcoTpsInput" min="2" max="100" step="2" value="18" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Объём данных (ТБ, до репликации)</span>
                <span class="calc-field-val" id="tcoDataVal">6 ТБ</span>
              </span>
              <input type="range" id="tcoDataInput" min="1" max="60" step="1" value="6" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Доля кросс-шардовых транзакций (нужен ACID)</span>
                <span class="calc-field-val" id="tcoCrossVal">4%</span>
              </span>
              <input type="range" id="tcoCrossInput" min="0" max="40" step="2" value="4" />
            </label>

            <label class="calc-field">
              <span class="calc-field-top">
                <span>Межрегиональный RTT (0 = 1 регион / 3 AZ)</span>
                <span class="calc-field-val" id="tcoGeoVal">0 мс (1 регион)</span>
              </span>
              <input type="range" id="tcoGeoInput" min="0" max="90" step="10" value="0" />
            </label>
          </div>

          <div class="calc-metrics">
            <div class="metric-tile">
              <div class="metric-label">Бюджет Sharded PG / Vitess</div>
              <div class="metric-value" id="tcoShardedCost">$6 400/мес</div>
              <div class="metric-hint" id="tcoShardedHint">vCPU + NVMe + 1–2 реплики</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Бюджет Distributed SQL</div>
              <div class="metric-value" id="tcoNewsqlCost">$14 800/мес</div>
              <div class="metric-hint" id="tcoNewsqlHint">RF=3 + Raft оверхед (~2.3×)</div>
            </div>
            <div class="metric-tile">
              <div class="metric-label">Write p99 (Sharded vs NewSQL)</div>
              <div class="metric-value" id="tcoLatencyPair">5 vs 16 мс</div>
              <div class="metric-hint" id="tcoLatencyHint">Локальный commit против Raft</div>
            </div>
          </div>

          <div class="bar-rows" id="tcoBars"></div>
          <div class="calc-verdict" id="tcoVerdict"></div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="hidden-cross-shard">Иллюзия «прозрачного шардирования» в NewSQL</h2>
      <p>Частый аргумент в пользу CockroachDB или YugabyteDB звучит так: «С шардированным Postgres разработчикам придётся думать о ключе шардирования <code>tenant_id</code>, а с NewSQL можно писать обычный SQL». Это полуправда, которая дорого обходится через год роста.</p>
      <p>Если вы перенесёте в NewSQL схему с десятками глобальных вторичных индексов, внешними ключами между несвязанными таблицами и транзакциями, трогающими случайные строки, кластер действительно не выдаст ошибку компиляции. Вместо этого каждая такая транзакция запустит распределённый 2PC между 5–10 узлами, вызовет конфликты сериализации (<code>40001 serialization_failure</code>) и заставит приложение бесконечно делать ретраи. В итоге на уровне Staff+ проектировать локальность данных в NewSQL приходится почти так же тщательно, как ключ шардирования в Citus или Vitess: co-located таблицы, региональные привязки строк (<code>REGIONAL BY ROW</code>) и минимизация лишних индексов.</p>
      <p>С другой стороны, шардированный PostgreSQL и Vitess тоже не бесплатны. Если домен не делится чисто по одному ключу (например, p2p-переводы между произвольными счетами, глобальный биллинг или сложная матрица прав доступа), попытка построить распределённые транзакции поверх шардов в коде приложения быстро превращается в самописный кривой 2PC или ворох саг с ночными разборами разъехавшихся балансов.</p>

      <div class="widget-card" id="rfcProfilesWidget">
        <div class="widget-header">
          <div>
            <div class="widget-title">Матрица решений для RFC: четыре типовых бизнеса</div>
            <div class="widget-subtitle">Выберите профиль продукта, чтобы увидеть рекомендуемый стек и точку слома</div>
          </div>
          <span class="badge badge-violet">RFC Playbook</span>
        </div>
        <div class="widget-body">
          <div class="tabs-bar" role="tablist">
            <button type="button" class="tab-btn active" data-tab="b2b">B2B SaaS</button>
            <button type="button" class="tab-btn" data-tab="ledger">Глобальный финтех</button>
            <button type="button" class="tab-btn" data-tab="ecom">Крупный e-commerce</button>
            <button type="button" class="tab-btn" data-tab="highwrite">Игры / мессенджер</button>
          </div>

          <div class="tab-panel active" data-panel="b2b">
            <p><strong>Рекомендация:</strong> один мощный PostgreSQL до 5–10 ТБ, затем шардирование по <code>tenant_id</code> (Citus или cell-based архитектура с несколькими независимыми базами Postgres).</p>
            <p><strong>Почему не NewSQL:</strong> 99% запросов и транзакций изолированы внутри одного клиента. Cell-based подход даёт ещё и blast-radius изоляцию: авария в одном кластере задевает только 10% клиентов, а обновление мажорной версии Postgres идёт по одной ячейке за раз.</p>
          </div>

          <div class="tab-panel" data-panel="ledger">
            <p><strong>Рекомендация:</strong> Distributed SQL (Google Spanner, CockroachDB или YDB) — один из тех 10% кейсов, где NewSQL окупается полностью.</p>
            <p><strong>Почему оправдан:</strong> переводы между произвольными счетами (высокая доля кросс-шардовых ACID-транзакций), жёсткие требования регуляторов по RPO=0 при отказе целого дата-центра (active-active) и data domiciling (хранение данных граждан ЕС в Европе, а США — в Америке в рамках единой глобальной схемы).</p>
          </div>

          <div class="tab-panel" data-panel="ecom">
            <p><strong>Рекомендация:</strong> Vitess (если стек на MySQL) или функциональное разделение на доменные PostgreSQL (заказы, каталог, пользователи) + шардирование таблицы заказов по <code>user_id</code>.</p>
            <p><strong>Почему не NewSQL:</strong> трафик жёстко чувствителен к p99 (корзина, чекаут, остатки), основная нагрузка сосредоточена в одном географическом регионе, а экономика железа на чёрную пятницу при разнице 3× по vCPU решает десятки тысяч долларов в месяц.</p>
          </div>

          <div class="tab-panel" data-panel="highwrite">
            <p><strong>Рекомендация:</strong> шардированный PostgreSQL / Vitess для метаданных и биллинга + ScyllaDB или DynamoDB для потоков сообщений и телеметрии.</p>
            <p><strong>Почему не NewSQL:</strong> гнать 100k+ записей чата в секунду через распределённый SQL-консенсус с 2PC — переплата в 5–10× по железу за гарантии, которые сообщениям не нужны.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="operational-traps">Операционные ловушки при миграции в шардирование или NewSQL</h2>
      <p>Помимо счетов за железо, выбор между шардированным SQL и NewSQL упирается в то, как ваша команда будет спать по ночам, накатывать миграции и восстанавливаться из бэкапа.</p>

      <div class="accordion-list" id="tcoTraps">
        <div class="accordion-item open">
          <button type="button" class="accordion-btn">
            <span>Ловушка 1. Недооценка порога одиночного PostgreSQL</span>
            <span class="accordion-icon">−</span>
          </button>
          <div class="accordion-panel">
            <p>Команды начинают проектировать шардирование или внедрять CockroachDB на 800 ГБ данных и 3 000 TPS, когда обычный PostgreSQL 17 на сервере с 64 vCPU, 256 ГБ RAM, PgBouncer и партиционированием по дате даже не прогрелся. До 5–10 ТБ и 20–30k write TPS вертикальный рост + read replicas почти всегда дешевле и надёжнее любого распределённого решения.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 2. Скрытые ретраи транзакций (40001) в приложении</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>В CockroachDB (Serializable по умолчанию) и YDB при конкурентном обновлении одних и тех же строк база прерывает транзакцию с ошибкой сериализации и ждёт повторного запуска от клиента. Если ваш код и ORM не обёрнуты в идемпотентные циклы ретраев, при первой же маркетинговой акции пользователи увидят 500-е ошибки на кассе.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 3. Несогласованный Point-in-Time Recovery на шардах</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>При ручном шардировании PostgreSQL на 8 кластеров вы легко получаете 8 независимых WAL-архивов. Если потребуется откатить всю систему ровно на момент 14:02:15 до ошибочного скрипта, идеально синхронизировать транзакции между 8 шардами невозможно: заказ на шарде 3 уже существует, а платёж на шарде 7 ещё нет. В NewSQL кластерный бэкап снимается по единой глобальной метке времени.</p>
          </div>
        </div>

        <div class="accordion-item">
          <button type="button" class="accordion-btn">
            <span>Ловушка 4. Проблема «жирного тенанта» (Celebrity Tenant)</span>
            <span class="accordion-icon">+</span>
          </button>
          <div class="accordion-panel">
            <p>В шардированном по <code>tenant_id</code> PostgreSQL или Citus один крупный корпоративный клиент способен занять 40% трафика всей системы и перегреть свой шард. В Vitess это лечится переносом тенанта через VReplication (MoveTables / Reshard), в cell-based Postgres — выделением отдельной ячейки под VIP-клиента, а в NewSQL диапазоны ключей дробятся автоматически, если первичный ключ не создаёт горячую точку.</p>
          </div>
        </div>
      </div>

      <div class="callout callout-accent">
        <div class="callout-title">Чек-лист для RFC: 4 критерия, когда NewSQL действительно оправдан</div>
        <p>Выбирайте NewSQL (Spanner, CockroachDB, YugabyteDB, TiDB, YDB) только если совпали минимум два условия из четырёх: (1) нужен активный приём записи в нескольких географических регионах с RPO=0 при падении целого региона; (2) домен требует частых кросс-шардовых ACID-транзакций (более 5–10% от записи), которые нельзя уложить в один ключ шардирования; (3) строгий data domiciling по законам разных стран в единой схеме; (4) объём горячего OLTP гарантированно превысит 15–20 ТБ и 50k write TPS на горизонте 18 месяцев, а нанимать команду под ручное шардирование и Vitess дороже разницы в облачном счёте.</p>
      </div>
    </section>

    <section class="lesson-section">
      <h2 id="quiz-section">Проверка понимания: 6 инженерных сценариев</h2>
      <p>Проверьте умение защищать выбор между шардированным SQL, Vitess и NewSQL на архитектурном ревью.</p>
      <div id="lessonQuiz"></div>
    </section>

    <section class="lesson-section">
      <h2 id="practice-and-refs">Мини-практика и первоисточники</h2>
      <div class="callout callout-tip">
        <div class="callout-title">Практика на 10 минут: расчёт порога выхода за один узел</div>
        <p>Посмотрите текущие метрики вашей основной OLTP-базы и зафиксируйте в заметках: (1) текущий объём данных и годовой темп роста; (2) пиковый write TPS и загрузку CPU мастера; (3) существует ли естественный ключ шардирования (<code>tenant_id</code>, <code>user_id</code>, <code>region_id</code>), внутри которого замыкается >95% транзакций. Определите, какой шаг станет для вас следующим через 2 года: вертикальный апгрейд, cell-based Postgres/Vitess или NewSQL.</p>
        <div style="margin-top: 12px;">
          <button type="button" class="btn btn-sm btn-primary" id="practiceNotesBtn">Открыть заметки к уроку</button>
        </div>
      </div>

      <h3>Первоисточники</h3>
      <ul>
        <li><strong>Cockroach Labs, Vitess &amp; Citus — Engineering Trade-off Postmortems &amp; Architecture Docs</strong> — разборы реальных миграций, затрат на консенсус и практик решардинга (VReplication, Citus tenant isolation).</li>
        <li><strong>Martin Kleppmann — «Designing Data-Intensive Applications», глава 9 (Consistency and Consensus)</strong> — фундаментальный разбор цены линеаризуемости, 2PC и распределённого консенсуса.</li>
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

    /* 1. Interactive Write Path Diagram */
    const nodeDetails = {
      router: {
        title: 'Shard Router / VTGate / App-Level Routing',
        badge: '0.2–0.5 мс',
        desc: 'По ключу шардирования (tenant_id или user_id) запрос сразу уходит в конкретный экземпляр PostgreSQL или MySQL. Никаких глобальных координаторов и часов.',
        leftLabel: 'Главный плюс',
        leftVal: 'Нулевой оверхед консенсуса на пути запроса; линейный рост пропускной способности при добавлении шардов.',
        rightLabel: 'Главное ограничение',
        rightVal: 'Запрос без ключа шардирования превращается в scatter-gather по всем шардам, что ломает p99.'
      },
      local_txn: {
        title: 'Локальный движок шарда (PostgreSQL / InnoDB)',
        badge: '0.5–1.5 мс',
        desc: 'Вся транзакция (вставка строки + обновление 3 индексов + проверка FK) выполняется в одном адресном пространстве, с одним последовательным fsync в локальный WAL.',
        leftLabel: 'Эффективность железа',
        leftVal: 'В 2.5–4 раза меньше CPU на 1 000 TPS по сравнению с Distributed SQL на базе Multi-Raft.',
        rightLabel: 'Риск роста',
        rightVal: 'Если один клиент/шард вырастет в 10 раз быстрее остальных, понадобится ручной перенос данных (или VReplication в Vitess).'
      },
      sync_rep: {
        title: 'Потоковая репликация (Async или Sync Standby)',
        badge: '0 мс (async) / 1–3 мс (sync)',
        desc: 'При асинхронной репликации мастер отвечает клиенту сразу после локального fsync (риск потери до ~100 мс при падении). При synchronous_commit=on ждёт 1 RTT до реплики в соседней AZ.',
        leftLabel: 'Failover при аварии',
        leftVal: 'Переключение через Patroni или Orchestrator занимает 10–30 секунд (в отличие от 3–10 секунд автоматического перевыбора Raft-лидера).',
        rightLabel: 'География',
        rightVal: 'Работает отлично внутри одного региона (3 AZ), но не позволяет писать одновременно в США и Европе.'
      },
      gateway: {
        title: 'SQL Gateway и координатор транзакции (NewSQL)',
        badge: '1–3 мс',
        desc: 'Любой узел кластера принимает SQL, запрашивает актуальную метку времени (HLC или TSO), находит расположение нужных ренджей в метаданных и рассылает KV-команды по сети.',
        leftLabel: 'Удобство для кода',
        leftVal: 'Глобальная схема таблиц и нативные кросс-шардовые транзакции без самописных саг.',
        rightLabel: 'Скрытая цена',
        rightVal: 'Каждый дополнительный вторичный индекс — это запись в отдельный рендж, часто на другом физическом сервере.'
      },
      raft_quorum: {
        title: 'Multi-Raft кворум и Write Intents',
        badge: '4–12 мс (в 1 регионе)',
        desc: 'Каждый затронутый диапазон ключей прогоняет запись через Raft-группу из 3 реплик (нужно подтверждение большинства + fsync в RocksDB/Pebble). Временные записи (write intents) фиксируются через 2PC.',
        leftLabel: 'Оптимизации 2024–2026',
        leftVal: 'Parallel Commits (CockroachDB) и Async Commit (TiDB) совмещают запись интентов и коммит в один сетевой раунд, экономя 1 RTT.',
        rightLabel: 'Расход ресурсов',
        rightVal: 'RF=3 плюс фоновые heartbeats тысяч Raft-групп и LSM-compaction съедают 2.5–4× CPU от локального Postgres.'
      },
      cross_geo: {
        title: 'Межрегиональный коммит и Geo-Partitioning',
        badge: '50–160 мс (или ~15 мс с pinning)',
        desc: 'Если кворум Raft разнесён по трём регионам (например, Франкфурт — Ирландия — Вирджиния), физика скорости света добавляет 1–2 межрегиональных RTT к каждой транзакции.',
        leftLabel: 'Как это лечат',
        leftVal: 'Привязка строк к региону пользователя (REGIONAL BY ROW) держит лидера и кворум рядом с пользователем, снижая p99 до ~12–20 мс.',
        rightLabel: 'Когда это незаменимо',
        rightVal: 'Выживание без потери данных (RPO=0) и без простоя при полном отключении целого географического региона.'
      }
    };

    const inspectorEl = rootEl.querySelector('#tcoInspector');
    const svgNodes = rootEl.querySelectorAll('#tcoPathWidget .svg-node');

    function selectNode(nodeKey) {
      const data = nodeDetails[nodeKey] || nodeDetails.router;
      svgNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === nodeKey));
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
    selectNode('router');

    /* 2. TCO & Latency Calculator */
    const presets = {
      saas: { tps: 18, data: 6, cross: 4, geo: 0 },
      fintech: { tps: 24, data: 10, cross: 28, geo: 50 },
      marketplace: { tps: 44, data: 18, cross: 6, geo: 0 },
      startup: { tps: 6, data: 2, cross: 10, geo: 0 }
    };

    const tpsInput = rootEl.querySelector('#tcoTpsInput');
    const dataInput = rootEl.querySelector('#tcoDataInput');
    const crossInput = rootEl.querySelector('#tcoCrossInput');
    const geoInput = rootEl.querySelector('#tcoGeoInput');

    const tpsVal = rootEl.querySelector('#tcoTpsVal');
    const dataVal = rootEl.querySelector('#tcoDataVal');
    const crossVal = rootEl.querySelector('#tcoCrossVal');
    const geoVal = rootEl.querySelector('#tcoGeoVal');

    const shardedCostEl = rootEl.querySelector('#tcoShardedCost');
    const shardedHintEl = rootEl.querySelector('#tcoShardedHint');
    const newsqlCostEl = rootEl.querySelector('#tcoNewsqlCost');
    const newsqlHintEl = rootEl.querySelector('#tcoNewsqlHint');
    const latencyPairEl = rootEl.querySelector('#tcoLatencyPair');
    const latencyHintEl = rootEl.querySelector('#tcoLatencyHint');
    const barsEl = rootEl.querySelector('#tcoBars');
    const verdictEl = rootEl.querySelector('#tcoVerdict');
    const presetBtns = rootEl.querySelectorAll('#tcoPresets .preset-btn');

    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    function fmtUsd(n) {
      return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + '/мес';
    }

    function updateSim() {
      const tps = Number(tpsInput.value);
      const dataTb = Number(dataInput.value);
      const crossPct = Number(crossInput.value);
      const geoRtt = Number(geoInput.value);

      tpsVal.textContent = `${tps}k TPS`;
      dataVal.textContent = `${dataTb} ТБ`;
      crossVal.textContent = `${crossPct}%`;
      geoVal.textContent = geoRtt === 0 ? '0 мс (1 регион)' : `${geoRtt} мс (3 региона)`;

      // Infra cost rough cloud model ($ per vCPU-month ~$42 + NVMe/EBS storage ~$120/TB*replicas)
      const shardsNeeded = Math.max(1, Math.ceil(Math.max(tps / 18, dataTb / 5)));
      const shardedVcpu = shardsNeeded * 32 * 2; // primary + replica per shard
      const shardedCost = shardedVcpu * 42 + dataTb * 2.2 * 130 + (shardsNeeded > 1 ? 600 : 0);

      // NewSQL: RF=3, ~2.6x CPU overhead + cross-region transfer
      const newsqlVcpu = Math.max(48, Math.ceil((tps / 7.5) * 32) + Math.ceil(dataTb / 3) * 16);
      const geoTransfer = geoRtt > 0 ? tps * 85 : 0;
      const newsqlCost = newsqlVcpu * 45 + dataTb * 3.3 * 130 + geoTransfer;

      const ratio = (newsqlCost / Math.max(1, shardedCost)).toFixed(1);

      shardedCostEl.textContent = fmtUsd(shardedCost);
      shardedHintEl.textContent = `${shardsNeeded} ${pluralRu(shardsNeeded, ['шард', 'шарда', 'шардов'])} · ~${shardedVcpu} vCPU (2× репл.)`;

      newsqlCostEl.textContent = fmtUsd(newsqlCost);
      newsqlHintEl.textContent = `~${newsqlVcpu} vCPU (RF=3) · в ${ratio}× дороже`;

      const shardedP99 = Math.round(3 + (crossPct > 10 ? crossPct * 0.6 : 1) + (shardsNeeded > 4 ? 2 : 0));
      const newsqlP99 = Math.round(11 + geoRtt * 1.45 + crossPct * 0.25);

      latencyPairEl.textContent = geoRtt > 0 ? `н/д vs ${newsqlP99} мс` : `${shardedP99} vs ${newsqlP99} мс`;
      latencyHintEl.textContent =
        geoRtt > 0
          ? 'У PG/Vitess нет multi-region active-active'
          : 'Sharded commit против Multi-Raft';

      // Suitability scores
      const verticalPgScore = clamp(
        Math.round(95 - Math.max(0, tps - 14) * 1.4 - Math.max(0, dataTb - 6) * 2.8 - (geoRtt > 0 ? 55 : 0)),
        8,
        96
      );
      const shardedPgScore = clamp(
        Math.round(86 - crossPct * 1.5 - (geoRtt > 0 ? 48 : 0) + (tps >= 16 && tps <= 60 ? 6 : 0) - (dataTb < 4 && tps < 12 ? 12 : 0)),
        14,
        95
      );
      const vitessScore = clamp(
        Math.round(82 - crossPct * 1.35 - (geoRtt > 0 ? 46 : 0) + (tps >= 25 ? 10 : 0) + (dataTb >= 10 ? 6 : 0) - (tps < 10 ? 14 : 0)),
        14,
        94
      );
      const newsqlScore = clamp(
        Math.round(46 + (geoRtt > 0 ? 38 : 0) + crossPct * 1.15 + (tps >= 35 ? 10 : 0) + (dataTb >= 15 ? 8 : 0) - (tps < 12 && geoRtt === 0 && crossPct < 10 ? 18 : 0)),
        18,
        97
      );

      const options = [
        { name: 'Vertical PostgreSQL + Replicas', score: verticalPgScore, note: tps <= 20 && dataTb <= 8 && geoRtt === 0 ? 'минимум сложности' : 'упор в 1 мастер' },
        { name: 'Sharded PostgreSQL / Citus', score: shardedPgScore, note: fmtUsd(shardedCost) },
        { name: 'Vitess (MySQL Sharding)', score: vitessScore, note: 'онлайн-решардинг' },
        { name: 'Distributed SQL (CRDB / YB / TiDB)', score: newsqlScore, note: fmtUsd(newsqlCost) }
      ];

      barsEl.innerHTML = options
        .map((o) => {
          const cls = o.score >= 72 ? 'bar-fill-ok' : o.score >= 46 ? 'bar-fill-warn' : 'bar-fill-bad';
          return `
            <div class="bar-row">
              <strong>${o.name}</strong>
              <div class="bar-track"><div class="bar-fill ${cls}" style="width: ${o.score}%"></div></div>
              <span class="mono" style="text-align: right; color: var(--text-secondary);">${o.score}/100 · ${o.note}</span>
            </div>
          `;
        })
        .join('');

      const sorted = [...options].sort((a, b) => b.score - a.score);
      const win = sorted[0];
      let msg = '';
      if (win.name.startsWith('Vertical')) {
        msg = `Лидирует <strong>одиночный PostgreSQL с репликами чтения</strong>: при ${tps}k write TPS и ${dataTb} ТБ в одном регионе шардирование и NewSQL только умножат счёт и операционные риски без реальной необходимости.`;
      } else if (win.name.startsWith('Distributed')) {
        msg = `Лидирует <strong>Distributed SQL</strong>: ${geoRtt > 0 ? `multi-region active-active (RTT ${geoRtt} мс)` : `высокая доля кросс-шардовых ACID-транзакций (${crossPct}%)`} делает ручное шардирование хрупким. Переплата за железо (${ratio}×) окупается отказом от самописного 2PC и сохранностью данных.`;
      } else if (win.name.startsWith('Vitess')) {
        msg = `Лидирует <strong>Vitess</strong>: при высокой записи (${tps}k TPS) и редких кросс-шардовых транзакциях (${crossPct}%) он экономит до ${ratio}× на железе против NewSQL и даёт безопасный онлайн-решардинг через VReplication.`;
      } else {
        msg = `Лидирует <strong>Sharded PostgreSQL / Citus</strong>: доля кросс-шардовых транзакций мала (${crossPct}%), регион один. Вы получаете предсказуемый p99 ~${shardedP99} мс и экономию порядка ${fmtUsd(Math.max(0, newsqlCost - shardedCost))} каждый месяц против NewSQL.`;
      }
      verdictEl.innerHTML = msg;
    }

    [tpsInput, dataInput, crossInput, geoInput].forEach((inp) => {
      inp.addEventListener('input', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        updateSim();
      });
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.preset];
        if (!p) return;
        presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tpsInput.value = p.tps;
        dataInput.value = p.data;
        crossInput.value = p.cross;
        geoInput.value = p.geo;
        updateSim();
      });
    });
    updateSim();

    /* 3. RFC Tabs */
    const tabBtns = rootEl.querySelectorAll('#rfcProfilesWidget .tab-btn');
    const tabPanels = rootEl.querySelectorAll('#rfcProfilesWidget .tab-panel');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
      });
    });

    /* 4. Accordion */
    rootEl.querySelectorAll('#tcoTraps .accordion-item').forEach((item) => {
      const btn = item.querySelector('.accordion-btn');
      const icon = item.querySelector('.accordion-icon');
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('open');
        item.classList.toggle('open', willOpen);
        if (icon) icon.textContent = willOpen ? '−' : '+';
      });
    });

    /* 5. Quiz (6 questions, evenly distributed answers: 2, 0, 3, 1, 2, 0) */
    const quizData = [
      {
        q: '1. Почему при одинаковом write TPS кластер Distributed SQL (CockroachDB, YugabyteDB, TiDB) обычно требует в 2.5–4 раза больше vCPU, чем шардированный PostgreSQL или Vitess?',
        options: [
          'Потому что NewSQL хранит все таблицы в несжатом JSON вместо бинарных страниц.',
          'Потому что в NewSQL запрещено использовать индексы и каждый запрос делает полное сканирование.',
          'Из-за накладных расходов Multi-Raft (тройная репликация и сетевой кворум), 2PC поверх KV-слоя, heartbeats тысяч ренджей и фонового LSM-compaction.',
          'Потому что NewSQL не поддерживает пулинг соединений и открывает новый TCP-сокет на каждый SQL-запрос.'
        ],
        answer: 2,
        explanation: 'Консенсус Raft по трём узлам, разложение SQL-строк и вторичных индексов в распределённые KV-записи и фоновый compaction неизбежно тратят кратно больше CPU на ту же транзакцию.'
      },
      {
        q: '2. У B2B SaaS-платформы 12 ТБ данных, 25k write TPS в одном регионе, и 99.5% транзакций замкнуты внутри одного tenant_id. Какая архитектура даст лучший TCO и предсказуемый p99?',
        options: [
          'Шардированный PostgreSQL (Citus или cell-based независимые кластеры по tenant_id).',
          'Трёхрегиональный кластер Google Spanner с глобальным кворумом.',
          'Отказ от SQL и перенос биллинга в Memcached.',
          'Единый кластер CockroachDB с 10 глобальными вторичными индексами на каждой таблице.'
        ],
        answer: 0,
        explanation: 'Идеальная изолированность по tenant_id в одном регионе — родная стихия Citus или cell-based PostgreSQL: локальный commit за 3–6 мс, изоляция отказов и кратная экономия на облаке.'
      },
      {
        q: '3. Команда перенесла приложение из PostgreSQL в CockroachDB без изменений в коде, рассчитывая на «прозрачное масштабирование». На нагрузочном тесте пошли ошибки SQLSTATE 40001. Что произошло?',
        options: [
          'Закончилось место на дисках NVMe на одном из узлов кластера.',
          'Драйвер PostgreSQL перестал понимать формат дат и времени.',
          'Превышен лимит одновременных TCP-подключений на балансировщике.',
          'В режиме Serializable возникли конфликты конкурентных транзакций, и приложение не реализовало клиентские циклы ретраев.'
        ],
        answer: 3,
        explanation: 'Строгий Serializable в распределённой БД разрешает конфликты через откат одной из конкурирующих транзакций с кодом 40001 (serialization_failure); клиент обязан уметь повторять такую транзакцию.'
      },
      {
        q: '4. В каком сценарии переплата за Distributed SQL (Spanner / CockroachDB / YDB) действительно оправдана в RFC?',
        options: [
          'Стартапу с 200 ГБ данных и 500 TPS хочется «красивую архитектуру на вырост».',
          'Международный платёжный сервис требует active-active записи в трёх регионах с RPO=0 при падении целого региона и частыми p2p-переводами между произвольными счетами.',
          'Аналитикам нужно быстро строить отчёты по 50 ТБ кликстрима раз в час.',
          'Команда хочет убрать все миграции схем, чтобы разработчики не писали ALTER TABLE.'
        ],
        answer: 1,
        explanation: 'Сочетание multi-region active-active (RPO=0) и частых кросс-шардовых ACID-транзакций — главный кейс, где классический шардированный SQL не справляется без хрупких костылей.'
      },
      {
        q: '5. Какая скрытая операционная проблема возникает при ручном шардировании PostgreSQL на 8 независимых кластеров во время восстановления после логической ошибки скрипта?',
        options: [
          'PostgreSQL запрещает снимать бэкапы, если кластеров больше четырёх.',
          'WAL-файлы перестают сжиматься при наличии нескольких шардов.',
          'Невозможно гарантировать идеально согласованный глобальный Point-in-Time Recovery: кросс-шардовые состояния на границе секунды могут разъехаться.',
          'При восстановлении автоматически удаляются все вторичные индексы.'
        ],
        answer: 2,
        explanation: 'Независимые шарды не имеют общих глобальных часов. При откате по времени на одном шарде событие уже могло попасть в WAL, а на другом ещё нет.'
      },
      {
        q: '6. В чём главный козырь Vitess перед ручным шардированием MySQL в коде приложения при быстром росте нагрузки?',
        options: [
          'Встроенный механизм VReplication позволяет делить горячие шарды и переносить таблицы онлайн почти без простоя.',
          'Vitess заменяет движок InnoDB на колоночное хранилище в памяти.',
          'Vitess отменяет необходимость выбирать ключ шардирования (Vindex).',
          'Vitess гарантирует p99 ниже 2 мс для транзакций между США и Азией.'
        ],
        answer: 0,
        explanation: 'Онлайн-решардинг (split/merge шардов через поток binlog в VReplication) снимает самую болезненную операционную проблему классического шардирования.'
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
