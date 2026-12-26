window.DB_COURSE = {
  title: 'Современные базы данных',
  subtitle: 'Движки, архитектура и честные дуэли конкурентов · Core → Staff+ (2026)',
  sourceBasis:
    'Курс разбирает современные базы данных от физики диска, B-Tree, LSM и MVCC до честных сравнений конкурентов в каждом классе: PostgreSQL vs MySQL, CockroachDB vs YugabyteDB, Redis vs Valkey vs Dragonfly, ScyllaDB vs Cassandra, ClickHouse vs StarRocks vs DuckDB, Elasticsearch vs ParadeDB и pgvector vs Qdrant. Опора: Database Internals (Alex Petrov), DDIA (Martin Kleppmann), CMU 15-445/15-721 (Andy Pavlo), документация и исходники движков 2024–2026 годов.',
  categories: [
    'Движки и физика',
    'OLTP SQL',
    'Distributed SQL',
    'KV и Wide-Column',
    'Документы и графы',
    'OLAP и Lakehouse',
    'Поиск, TSDB и AI',
    'Архитектура данных'
  ],
  workloadMatrix: [
    {
      id: 'oltp-core',
      label: 'OLTP и транзакции',
      engine: 'B+Tree · MVCC / Undo Log',
      contenders: 'PostgreSQL, MySQL (InnoDB), SQLite / libSQL, Aurora / Neon',
      postgresLimit: 'До ~5–15 ТБ и 20–50k TPS на сильном узле с PgBouncer, партиционированием и репликами чтения.',
      trap: 'Слишком ранний уход в NoSQL или микросервисные БД без исчерпания индексов, пулинга и вертикального роста.',
      lessons: [
        '05-mvcc-vs-undo-log',
        '07-postgresql-architecture-and-vacuum',
        '09-mysql-innodb-internals',
        '10-postgres-vs-mysql-duel',
        '11-sqlite-libsql-embedded',
        '12-cloud-serverless-sql'
      ]
    },
    {
      id: 'global-acid',
      label: 'Глобальный ACID (NewSQL)',
      engine: 'Raft + LSM / Pebble',
      contenders: 'CockroachDB, YugabyteDB, TiDB, Google Spanner, YDB',
      postgresLimit: 'Пока достаточно одного региона записи с репликами чтения и не требуется multi-region active-active.',
      trap: 'Ожидание 1 мс на распределённой транзакции через два континента: скорость света и кворум Raft не обойти.',
      lessons: [
        '14-distributed-sql-architecture',
        '15-cockroachdb-vs-yugabytedb',
        '16-tidb-spanner-ydb',
        '17-newsql-vs-sharded-postgres'
      ]
    },
    {
      id: 'cache-hot-kv',
      label: 'Кэш и горячие ключи',
      engine: 'In-Memory · Hash / Skiplist',
      contenders: 'Valkey, Redis, Dragonfly, Memcached',
      postgresLimit: 'UNLOGGED-таблицы и прогретый shared_buffers справляются до ~5–10k RPS простых чтений, если допустим p99 ~3–5 мс.',
      trap: 'Использование Redis как единственного источника правды без понимания RDB/AOF и потери последних секунд при failover.',
      lessons: [
        '18-redis-internals-and-persistence',
        '19-redis-vs-valkey-dragonfly-memcached'
      ]
    },
    {
      id: 'high-write-wc',
      label: 'Сверхбыстрая запись (Wide-Column)',
      engine: 'LSM-Tree · Partition Key',
      contenders: 'ScyllaDB, Apache Cassandra, DynamoDB, Aerospike',
      postgresLimit: 'Если поток записей меньше ~30–50k insert/s и нет сотен терабайт горячих ключ-значение таблиц.',
      trap: 'Попытка делать произвольные фильтры, JOIN и частые UPDATE по неключевым полям в Wide-Column хранилище.',
      lessons: [
        '03-lsm-tree-and-compaction',
        '20-dynamodb-architecture',
        '21-cassandra-vs-scylladb',
        '22-aerospike-rocksdb-foundationdb',
        '23-kv-and-wide-column-modeling'
      ]
    },
    {
      id: 'documents-graphs',
      label: 'Документы и графы',
      engine: 'BSON / WiredTiger · Adjacency',
      contenders: 'MongoDB, PostgreSQL JSONB, Neo4j, Memgraph',
      postgresLimit: 'JSONB с GIN-индексами закрывает ~80% документных задач; Recursive CTE хватает для графов глубиной 2–3 шага.',
      trap: 'Выбор MongoDB ради «отсутствия миграций» (схема всё равно переезжает в код) или Neo4j ради обычных many-to-many связей.',
      lessons: [
        '24-mongodb-wiredtiger-internals',
        '25-mongodb-vs-postgres-jsonb',
        '26-graph-databases-neo4j-memgraph',
        '27-graph-db-vs-sql-cte'
      ]
    },
    {
      id: 'olap-analytics',
      label: 'Аналитика, OLAP и Lakehouse',
      engine: 'Columnar · Vectorized · Parquet',
      contenders: 'ClickHouse, StarRocks, Apache Doris, DuckDB, Snowflake, BigQuery, Iceberg + Trino',
      postgresLimit: 'До сотен миллионов строк с BRIN-индексами и материализованными представлениями для редких отчётов.',
      trap: 'Выполнение тяжёлых GROUP BY по миллиардам строк на OLTP-реплике или частые точечные UPDATE в ClickHouse.',
      lessons: [
        '28-columnar-storage-and-vectorization',
        '29-clickhouse-internals-mergetree',
        '30-duckdb-in-process-olap',
        '31-open-table-formats-iceberg',
        '32-clickhouse-vs-starrocks-doris',
        '33-snowflake-bigquery-trino-duckdb'
      ]
    },
    {
      id: 'search-logs-tsdb',
      label: 'Поиск, метрики и логи',
      engine: 'Inverted Index · Gorilla / Columnar',
      contenders: 'Elasticsearch, OpenSearch, Meilisearch, ParadeDB, TimescaleDB, VictoriaMetrics, VictoriaLogs, ClickHouse',
      postgresLimit: 'tsvector/GIN и ParadeDB (pg_search) закрывают поиск до десятков миллионов документов; TimescaleDB тянет среднюю телеметрию.',
      trap: 'Взрыв кардинальности тегов в Prometheus/TSDB и содержание огромного JVM-кластера Elastic ради поиска по 500k товаров.',
      lessons: [
        '34-inverted-index-and-bm25',
        '35-elastic-opensearch-meili-paradedb',
        '36-timeseries-compression-and-cardinality',
        '37-timescaledb-victoriametrics-clickhouse'
      ]
    },
    {
      id: 'vector-ai',
      label: 'Векторный поиск и AI (RAG)',
      engine: 'HNSW / IVF / DiskANN',
      contenders: 'pgvector / pgvectorscale, Qdrant, Milvus, Pinecone, Weaviate',
      postgresLimit: 'pgvector (HNSW) и pgvectorscale (DiskANN) уверенно держат до 10–50M векторов прямо рядом с бизнес-данными и правами доступа.',
      trap: 'Выносить векторы в отдельную БД на старте проекта и ловить рассинхрон прав доступа (ACL) и удалённых документов.',
      lessons: [
        '38-vector-indexes-hnsw-ivf-diskann',
        '39-pgvector-vs-qdrant-milvus-pinecone',
        '40-just-use-postgres-vs-polyglot',
        '41-cdc-debezium-and-outbox'
      ]
    }
  ],
  modules: [
    {
      id: 'm1-engines',
      code: '01',
      level: 'Фундамент · Core',
      title: 'Оптика сравнения: физика хранения и транзакций',
      summary: 'Разбираем дисковые структуры, журналы, многоверсионность и блокировки — базу, через которую видно реальную разницу между любыми конкурентами.',
      lessons: [
        {
          id: '01-rum-and-storage-physics',
          number: '01',
          category: 'Движки и физика',
          level: 'Core → Staff+',
          engineClass: 'RUM · Storage Physics',
          readTime: '24 мин',
          title: 'Физика диска, памяти и RUM-гипотеза: как выбирать БД без маркетинга',
          summary: 'Почему любая БД упирается в IOPS, пропускную способность NVMe и попадание рабочего набора в RAM; как RUM-гипотеза объясняет, почему универсальной «самой быстрой базы» не существует.',
          duel: 'B-Tree vs LSM-Tree vs Columnar vs In-Memory KV на одном железе.',
          tradeoff: 'Нельзя одновременно минимизировать цену чтения (Read), записи (Update) и объёма памяти/диска (Memory) — выигрыш в двух осях платится третьей.',
          topics: ['Иерархия памяти и NVMe', 'Page Cache vs Buffer Pool', 'RUM-гипотеза', 'Read / Write / Space Amplification', 'Ловушки вендорских бенчмарков'],
          references: [
            'Manos Athanassoulis et al. — Designing Access Methods: The RUM Conjecture (EDBT 2016)',
            'Alex Petrov — Database Internals, Ch. 1–2: Introduction & B-Tree Basics',
            'Martin Kleppmann — Designing Data-Intensive Applications, Ch. 3: Storage and Retrieval',
            'CMU 15-445 (Andy Pavlo) — Database Systems: Storage & Buffer Pool Management'
          ]
        },
        {
          id: '02-btree-and-page-layout',
          number: '02',
          category: 'Движки и физика',
          level: 'Core → Senior',
          engineClass: 'B+Tree · Slotted Pages',
          readTime: '22 мин',
          title: 'B+Tree на диске: страницы, Page Split, Fillfactor и порядок ключей',
          summary: 'Как 8–16 КБ страницы лежат на диске, почему UUIDv4 фрагментирует индекс и убивает кэш, зачем нужны UUIDv7, Fillfactor и буферный пул.',
          duel: 'UUIDv4 vs UUIDv7 vs BigSerial; B+Tree в PostgreSQL (8 КБ) vs InnoDB (16 КБ).',
          tradeoff: 'Быстрое и предсказуемое точечное чтение за 3–4 перехода по дереву в обмен на случайные записи и фрагментацию страниц при росте.',
          topics: ['Slotted Pages', 'Высота B+Tree и fanout', 'Page Split и фрагментация', 'UUIDv4 vs UUIDv7', 'Buffer Pool и LRU-K / Clock-Sweep'],
          references: [
            'Alex Petrov — Database Internals, Ch. 2–4: B-Tree Variants & Implementing B-Trees',
            'PostgreSQL Documentation — B-Tree Index Internals & Page Layout',
            'RFC 9562 — Universally Unique IDentifiers (UUIDv7)'
          ]
        },
        {
          id: '03-lsm-tree-and-compaction',
          number: '03',
          category: 'Движки и физика',
          level: 'Core → Staff',
          engineClass: 'LSM-Tree · SSTable',
          readTime: '24 мин',
          title: 'LSM-Tree, SSTable и Compaction: цена сверхбыстрой записи',
          summary: 'MemTable, иммутабельные SSTable, Bloom-фильтры и стратегии слияния (Size-Tiered vs Leveled vs Universal): откуда берутся спайки p99 в RocksDB, ScyllaDB и Pebble.',
          duel: 'RocksDB / Pebble / Cassandra / ScyllaDB (LSM) vs PostgreSQL / InnoDB (B+Tree).',
          tradeoff: 'Последовательная запись без случайного I/O в обмен на фоновый compaction, усиление записи и более сложные диапазонные чтения.',
          topics: ['MemTable и WAL', 'SSTable и Bloom Filters', 'Size-Tiered vs Leveled Compaction', 'Write Stall и хвосты p99', 'Tombstones при удалениях'],
          references: [
            'Patrick O’Neil et al. — The Log-Structured Merge-Tree (LSM-Tree), 1996',
            'Facebook Engineering — RocksDB Architecture & Compaction Guide',
            'Cockroach Labs — Pebble Storage Engine Design'
          ]
        },
        {
          id: '04-wal-durability-and-recovery',
          number: '04',
          category: 'Движки и физика',
          level: 'Core → Senior',
          engineClass: 'WAL · ARIES',
          readTime: '20 мин',
          title: 'WAL, fsync, Group Commit и ARIES: как БД переживает потерю питания',
          summary: 'Путь байтов от буфера приложения до пластин SSD: Write-Ahead Log, контрольные точки (Checkpoint), Full Page Writes (torn pages), Group Commit и протокол восстановления ARIES.',
          duel: 'synchronous_commit=on vs off в Postgres; Group Commit в InnoDB; AOF always vs everysec в Redis.',
          tradeoff: 'Строгий fsync на каждый коммит ограничивает одиночный поток ~1–3k TPS, а ослабление гарантий открывает окно потери данных.',
          topics: ['Write-Ahead Logging', 'fsync и кэш контроллера диска', 'Torn Pages и Full Page Writes', 'Checkpoints и спайки I/O', 'ARIES: Analysis, Redo, Undo'],
          references: [
            'C. Mohan et al. — ARIES: A Transaction Recovery Method (ACM TODS 1992)',
            'PostgreSQL Documentation — Reliability and the Write-Ahead Log',
            'Evan Jones — Durability and fsync Reality Check'
          ]
        },
        {
          id: '05-mvcc-vs-undo-log',
          number: '05',
          category: 'Движки и физика',
          level: 'Senior → Staff',
          engineClass: 'MVCC · Concurrency',
          readTime: '24 мин',
          title: 'MVCC в куче против Undo Log: почему UPDATE в Postgres и MySQL работают по-разному',
          summary: 'Две главные реализации многоверсионности в индустрии: хранение версий прямо в основной таблице (PostgreSQL) и вынос старых версий в отдельный Undo Log (MySQL InnoDB, Oracle).',
          duel: 'PostgreSQL Append-Only Heap (xmin/xmax + VACUUM) vs InnoDB In-Place Update (Undo Log + Rollback Segment).',
          tradeoff: 'Быстрый откат транзакции и простота в Postgres платятся раздутием таблицы и переиндексацией; in-place в InnoDB экономит вторичные индексы, но страдает от длинных транзакций в Undo.',
          topics: ['Снимки видимости (Snapshots)', 'xmin/xmax и Dead Tuples', 'HOT-обновления', 'Undo Log и History List Length', 'Цена длинных аналитических запросов в OLTP'],
          references: [
            'CMU 15-721 — An Empirical Evaluation of In-Memory Multi-Version Concurrency Control (VLDB 2017)',
            'Егор Рогов — PostgreSQL 14 Internals (главы про MVCC и очистку)',
            'MySQL 8.4 Reference Manual — InnoDB Multi-Versioning'
          ]
        },
        {
          id: '06-isolation-anomalies-and-locks',
          number: '06',
          category: 'Движки и физика',
          level: 'Senior → Staff+',
          engineClass: 'ACID · Isolation',
          readTime: '25 мин',
          title: 'Уровни изоляции, Write Skew и блокировки: что БД реально гарантируют',
          summary: 'Почему названия из стандарта SQL-92 вводят в заблуждение: Read Committed, Snapshot Isolation (Repeatable Read в Postgres), Gap Locks в MySQL и Serializable (SSI vs 2PL).',
          duel: 'PostgreSQL Repeatable Read (SI) + SSI vs MySQL Repeatable Read (Next-Key Locks) vs CockroachDB Serializable.',
          tradeoff: 'Чем строже изоляция, тем меньше скрытых багов с деньгами и остатками, но выше риск конфликтов сериализации, ретраев и дедлоков.',
          topics: ['Dirty / Non-Repeatable / Phantom Read', 'Lost Update и Write Skew', 'Snapshot Isolation vs Serializable', 'SSI в PostgreSQL', 'Row Locks, Gap Locks и Deadlocks'],
          references: [
            'Hal Berenson et al. — A Critique of ANSI SQL Isolation Levels (SIGMOD 1995)',
            'Martin Kleppmann — Hermitage: Testing Transaction Isolation Levels',
            'Dan Ports & Kevin Grittner — Serializable Snapshot Isolation in PostgreSQL (VLDB 2012)'
          ]
        }
      ]
    },
    {
      id: 'm2-oltp-sql',
      code: '02',
      level: 'OLTP · Core → Staff+',
      title: 'Реляционные OLTP-базы и главная дуэль',
      summary: 'Глубокий разбор двух титанов OLTP, встроенных SQL-баз, новых облачных архитектур с разделением storage/compute и реальных пределов масштабирования.',
      lessons: [
        {
          id: '07-postgresql-architecture-and-vacuum',
          number: '07',
          category: 'OLTP SQL',
          level: 'Senior → Staff',
          engineClass: 'PostgreSQL · Heap',
          readTime: '25 мин',
          title: 'PostgreSQL изнутри: Heap, Bloat, Autovacuum, TOAST и Transaction ID Wraparound',
          summary: 'Процессная модель Postgres, почему Autovacuum нельзя «просто выключить», как устроен TOAST для больших полей, откуда берётся bloat и как предотвратить остановку БД по wraparound.',
          duel: 'PostgreSQL 17/18 с настроенным Autovacuum vs «дефолтный» Postgres под высокой нагрузкой.',
          tradeoff: 'Расширяемость и надёжность Postgres требуют дисциплины в эксплуатации: контроль долгих транзакций, пулинга и настроек очистки.',
          topics: ['Процессная модель и shared_buffers', 'Visibility Map и Index-Only Scan', 'Bloat таблиц и индексов (pg_repack)', 'Настройка Autovacuum', 'XID Wraparound и TOAST'],
          references: [
            'Егор Рогов — PostgreSQL Internals (Postgres Professional)',
            'PostgreSQL Documentation — Routine Vacuuming & TOAST',
            'Nikolay Samokhvalov (Postgres.ai) — Postgres How-Tos & Bloat Analysis'
          ]
        },
        {
          id: '08-postgresql-indexes-and-planner',
          number: '08',
          category: 'OLTP SQL',
          level: 'Core → Staff',
          engineClass: 'PostgreSQL · Optimizer',
          readTime: '24 мин',
          title: 'Индексы PostgreSQL (B-Tree, GIN, GiST, BRIN) и чтение EXPLAIN ANALYZE',
          summary: 'Когда составной B-Tree побеждает всё, зачем нужны частичные и покрывающие индексы (INCLUDE), как работают GIN для JSONB/массивов, GiST для геоданных и BRIN для сотен гигабайт логов.',
          duel: 'B-Tree vs GIN vs GiST vs BRIN; Nested Loop vs Hash Join vs Merge Join.',
          tradeoff: 'Каждый лишний индекс ускоряет одно чтение, но тормозит каждую запись, мешает HOT-обновлениям и съедает место в RAM.',
          topics: ['Составные, частичные и INCLUDE-индексы', 'GIN и fastupdate', 'GiST и SP-GiST', 'BRIN для монотонных данных', 'EXPLAIN (ANALYZE, BUFFERS) и статистика планировщика'],
          references: [
            'Markus Winand — Use The Index, Luke!',
            'PostgreSQL Documentation — Index Types & Using EXPLAIN',
            'Henrietta Dombrovskaya — PostgreSQL Query Optimization'
          ]
        },
        {
          id: '09-mysql-innodb-internals',
          number: '09',
          category: 'OLTP SQL',
          level: 'Senior → Staff',
          engineClass: 'MySQL · InnoDB',
          readTime: '23 мин',
          title: 'MySQL / InnoDB изнутри: Clustered Index, Secondary Lookups, Gap Locks и Binlog',
          summary: 'Почему первичный ключ в InnoDB определяет физический порядок таблицы, как вторичные индексы ссылаются на PK, зачем нужен Change Buffer и как устроена двухфазная связка Redo Log + Binlog.',
          duel: 'InnoDB (MySQL 8.4 / Percona / MariaDB) — потоковая модель и кластерный индекс против кучи Postgres.',
          tradeoff: 'Мгновенное чтение диапазонов по первичному ключу и отсутствие bloat при UPDATE в обмен на дорогой вторичный поиск (double lookup) и неочевидные Gap Locks.',
          topics: ['Clustered Index и выбор PK', 'Вторичные индексы и double lookup', 'Change Buffer и Doublewrite Buffer', 'Next-Key и Gap Locks', 'Binlog (ROW vs STATEMENT) и GTID-репликация'],
          references: [
            'Silvia Botros & Jeremy Tinley — High Performance MySQL (4th Edition)',
            'MySQL 8.4 Reference Manual — InnoDB Architecture',
            'Jeremy Cole — InnoDB Internals Blog Series'
          ]
        },
        {
          id: '10-postgres-vs-mysql-duel',
          number: '10',
          category: 'OLTP SQL',
          level: 'Senior → Staff+',
          engineClass: 'Head-to-Head Duel',
          readTime: '26 мин',
          title: 'Дуэль: PostgreSQL vs MySQL в 2026 — где реально побеждает InnoDB, а где Postgres',
          summary: 'Разбор известной статьи Uber и её актуальности в 2026 году: сравниваем MVCC, репликацию, DDL-блокировки, аналитический SQL, расширения, экосистему и стоимость эксплуатации.',
          duel: 'PostgreSQL 17/18 vs MySQL 8.4 (InnoDB) — 10 инженерных критериев без фанатизма.',
          tradeoff: 'PostgreSQL выигрывает по возможностям SQL, расширениям и целостности данных; MySQL/InnoDB всё ещё силён в простых high-update сценариях по PK, потоках и связке с Vitess.',
          topics: ['Кейс Uber: почему они ушли с Postgres и что изменилось с тех пор', 'Write amplification при частых UPDATE', 'Репликация: WAL vs Binlog', 'Онлайн-миграции DDL', 'Лицензии и облачная поддержка'],
          references: [
            'Uber Engineering — Why Uber Engineering Switched from Postgres to MySQL (2016) + критические разборы 2023–2025',
            'Postgres.ai — Postgres vs MySQL Modern Comparison',
            'Stack Overflow & DB-Engines Trends 2024–2026'
          ]
        },
        {
          id: '11-sqlite-libsql-embedded',
          number: '11',
          category: 'OLTP SQL',
          level: 'Core → Senior',
          engineClass: 'Embedded SQL · Edge',
          readTime: '20 мин',
          title: 'SQLite, WAL-режим, Litestream и Turso (libSQL): когда серверная БД не нужна',
          summary: 'Нулевая сетевая задержка, однопоточная запись в WAL-режиме, потоковый бэкап в S3 через Litestream и встроенные реплики на периферии: реальный потолок SQLite в продакшене.',
          duel: 'SQLite / Turso (libSQL) / Cloudflare D1 vs PostgreSQL для малых и средних веб-сервисов.',
          tradeoff: 'Скорость чтения в десятки микросекунд и простейший деплой в обмен на одного писателя на файл и ограничения горизонтального роста.',
          topics: ['SQLite WAL и PRAGMA-тюнинг для продакшена', 'Один писатель и SQLITE_BUSY', 'Litestream и непрерывная репликация в S3', 'Turso / libSQL и Embedded Replicas', 'Database-per-tenant архитектура'],
          references: [
            'SQLite Documentation — Write-Ahead Logging & Appropriate Uses For SQLite',
            'Ben Johnson — Litestream Architecture & SQLite in Production',
            'Turso / libSQL Technical Docs'
          ]
        },
        {
          id: '12-cloud-serverless-sql',
          number: '12',
          category: 'OLTP SQL',
          level: 'Senior → Staff',
          engineClass: 'Cloud Native SQL',
          readTime: '22 мин',
          title: 'Облачный SQL: AWS Aurora vs Neon vs PlanetScale vs Supabase',
          summary: 'Как «журнал стал базой данных»: разделение Compute и Storage, ветвление баз за секунду (Copy-on-Write), scale-to-zero, холодные старты и реальные счета в облаке.',
          duel: 'AWS Aurora vs Neon (Serverless Postgres) vs PlanetScale (Vitess) vs Managed RDS / self-hosted.',
          tradeoff: 'Мгновенные реплики, branching для CI и авто-масштабирование в обмен на vendor lock-in, сетевую задержку до storage-слоя и сложный биллинг I/O.',
          topics: ['Aurora: The Log is the Database', 'Neon: Safekeepers, Pageserver и branching', 'PlanetScale и Vitess', 'Supabase как платформа вокруг Postgres', 'Сравнение TCO: Serverless vs выделенный инстанс'],
          references: [
            'Alexandre Verbitski et al. — Amazon Aurora: Design Considerations (SIGMOD 2017)',
            'Neon Architecture Docs — Storage & Compute Separation',
            'PlanetScale & Vitess Architecture Documentation'
          ]
        },
        {
          id: '13-oltp-scaling-read-replicas-sharding',
          number: '13',
          category: 'OLTP SQL',
          level: 'Senior → Staff+',
          engineClass: 'OLTP Scaling',
          readTime: '24 мин',
          title: 'Масштабирование OLTP: PgBouncer/Odyssey, Read Replicas, Citus и Vitess',
          summary: 'Лестница роста реляционной БД без смены движка: пулинг соединений, борьба с replication lag, декларативное партиционирование и момент, когда пора подключать Citus или Vitess.',
          duel: 'Вертикальный рост + Read Replicas vs Citus (Postgres) vs Vitess (MySQL) vs шардирование в приложении.',
          tradeoff: 'Каждый шаг вверх по лестнице даёт кратный запас мощности, но ломает привычные транзакции, JOIN и простоту бэкапов.',
          topics: ['Transaction vs Session Pooling (PgBouncer, Odyssey)', 'Read-your-own-writes при replication lag', 'Партиционирование по времени и тенанту', 'Citus для multi-tenant SaaS', 'Vitess: VReplication и resharding'],
          references: [
            'PgBouncer & Yandex Odyssey Documentation',
            'Citus Data — Multi-Tenant & Sharding Architecture',
            'Vitess Documentation — Sharding & VReplication'
          ]
        }
      ]
    },
    {
      id: 'm3-distributed-sql',
      code: '03',
      level: 'NewSQL · Senior → Staff+',
      title: 'Distributed SQL (NewSQL): горизонтальный ACID',
      summary: 'Как работают базы, обещающие одновременно SQL, строгую консистентность и горизонтальное масштабирование — и какую реальную цену за это платят.',
      lessons: [
        {
          id: '14-distributed-sql-architecture',
          number: '14',
          category: 'Distributed SQL',
          level: 'Senior → Staff+',
          engineClass: 'Multi-Raft · Spanner',
          readTime: '25 мин',
          title: 'Как устроен Distributed SQL: Multi-Raft, HLC, TrueTime и цена cross-region ACID',
          summary: 'Разбиение ключей на ренджи и таблеты, сотни тысяч Raft-групп на кластер, часы (TrueTime vs Hybrid Logical Clocks), распределённый 2PC и физический предел задержки.',
          duel: 'TrueTime (Google Spanner) vs Hybrid Logical Clocks (CockroachDB / YugabyteDB) vs Timestamp Oracle (TiDB).',
          tradeoff: 'Выживание при падении целого дата-центра и линейный рост записи в обмен на 2–5× рост латентности транзакций и сложность настройки локальности данных.',
          topics: ['Range / Tablet Sharding и Multi-Raft', 'Leaseholder и Follower Reads', 'TrueTime vs HLC vs TSO', 'Параллельный коммит (Parallel Commits)', 'Geo-partitioning и data domiciling'],
          references: [
            'James Corbett et al. — Spanner: Google’s Globally-Distributed Database (OSDI 2012)',
            'Rebecca Taft et al. — CockroachDB: The Resilient Geo-Distributed SQL Database (SIGMOD 2020)',
            'Sandeep Kulkarni et al. — Logical Physical Clocks (HLC)'
          ]
        },
        {
          id: '15-cockroachdb-vs-yugabytedb',
          number: '15',
          category: 'Distributed SQL',
          level: 'Senior → Staff+',
          engineClass: 'Head-to-Head Duel',
          readTime: '24 мин',
          title: 'Дуэль: CockroachDB vs YugabyteDB — совместимость с Postgres, движки и лицензии',
          summary: 'Два главных претендента на роль «распределённого PostgreSQL»: переписанный SQL-слой на Go поверх Pebble против переиспользования настоящего парсера/планировщика Postgres поверх DocDB (RocksDB).',
          duel: 'CockroachDB (Go + Pebble, BSL) vs YugabyteDB (C++ DocDB + PG query layer, Apache 2.0).',
          tradeoff: 'CockroachDB исторически зрелее в операционке и авто-балансировке, но ограничен совместимостью и лицензией; YugabyteDB ближе к родному Postgres и открыт под Apache 2.0, но тяжелее в тонких сценариях планировщика.',
          topics: ['SQL-слой: re-implementation vs reuse PostgreSQL', 'Хранилище: Pebble vs DocDB (RocksDB)', 'Уровни изоляции: Serializable vs Read Committed / SI', 'Лицензионные риски BSL vs Apache 2.0', 'Сценарии отказа узла и зоны'],
          references: [
            'CockroachDB Architecture & License Documentation',
            'YugabyteDB Architecture — YSQL & DocDB Whitepaper',
            'Jepsen Analyses of CockroachDB & YugabyteDB (Kyle Kingsbury)'
          ]
        },
        {
          id: '16-tidb-spanner-ydb',
          number: '16',
          category: 'Distributed SQL',
          level: 'Senior → Staff+',
          engineClass: 'Distributed SQL · HTAP',
          readTime: '23 мин',
          title: 'TiDB vs Google Spanner vs YDB: HTAP, архитектура и выбор под масштаб',
          summary: 'Три других тяжеловеса: MySQL-совместимый TiDB с колоночным TiFlash для HTAP, облачный эталон Spanner (включая PostgreSQL-диалект) и опенсорсный YDB (Яндекс) с детерминированной архитектурой.',
          duel: 'TiDB (TiKV + TiFlash) vs Google Cloud Spanner vs YDB (Yandex Database).',
          tradeoff: 'TiDB даёт сильный HTAP без отдельного ETL, но зависит от центрального PD/TSO; Spanner снимает операционную боль ценой привязки к GCP; YDB эффективен на bare-metal, но требует освоения YQL и своей экосистемы.',
          topics: ['TiDB: stateless SQL + TiKV + TiFlash (HTAP)', 'Google Spanner: внешний консистентный commit и lock-in', 'YDB: таблеты, акторы и строгая сериализуемость', 'Когда HTAP работает, а когда лучше развести OLTP и OLAP'],
          references: [
            'Dongxu Huang et al. — TiDB: A Raft-based HTAP Database (VLDB 2020)',
            'Google Cloud Spanner Architecture & PG Interface Docs',
            'YDB Open Source Architecture Documentation'
          ]
        },
        {
          id: '17-newsql-vs-sharded-postgres',
          number: '17',
          category: 'Distributed SQL',
          level: 'Staff+',
          engineClass: 'Architecture Decision',
          readTime: '22 мин',
          title: 'NewSQL против шардированного Postgres и Vitess: честная математика TCO',
          summary: 'Почему 90% команд, присматривающихся к CockroachDB или TiDB, в итоге выбирают (или возвращаются на) шардированный PostgreSQL / Vitess — и в каких 10% случаев NewSQL незаменим.',
          duel: 'Distributed SQL (CRDB/Yugabyte/TiDB) vs Sharded PostgreSQL (Citus / app-sharding) vs Vitess.',
          tradeoff: 'Простота глобальной схемы в NewSQL против более низкой цены железа, предсказуемого p99 и привычного тулинга в классических СУБД.',
          topics: ['Реальная латентность p99 в одном и трёх регионах', 'Стоимость CPU/RAM на 1000 TPS', 'Риск скрытых кросс-шардовых транзакций', 'Чек-лист для RFC: когда NewSQL оправдан'],
          references: [
            'Cockroach Labs vs Vitess vs Citus — Engineering Trade-off Postmortems',
            'Martin Kleppmann — DDIA, Ch. 9: Consistency and Consensus'
          ]
        }
      ]
    },
    {
      id: 'm4-kv-wide-column',
      code: '04',
      level: 'Highload · Core → Staff+',
      title: 'Key-Value, кэши и Wide-Column',
      summary: 'Мир субмиллисекундного кэша и петабайтных хранилищ с сотнями тысяч записей в секунду: от раскола экосистемы Redis до дуэли ScyllaDB и Cassandra.',
      lessons: [
        {
          id: '18-redis-internals-and-persistence',
          number: '18',
          category: 'KV и Wide-Column',
          level: 'Core → Senior',
          engineClass: 'In-Memory KV',
          readTime: '22 мин',
          title: 'Redis изнутри: event loop, структуры данных, RDB/AOF и фрагментация памяти',
          summary: 'Почему один поток держит сотни тысяч RPS, как внутри устроены SDS, listpack, skiplist и Streams, что происходит при `fork()` для RDB-снимка и почему `KEYS *` роняет продакшен.',
          duel: 'RDB vs AOF vs гибридный режим; Redis Sentinel vs Redis Cluster (16 384 слота).',
          tradeoff: 'Субмиллисекундная задержка и богатые структуры данных в обмен на строгий потолок по объёму RAM и опасность блокирующих O(N)-команд.',
          topics: ['Однопоточный цикл и I/O threads', 'Внутренние кодировки (ziplist/listpack, skiplist, HLL)', 'RDB, AOF и Copy-on-Write скачок памяти при fork', 'Eviction-политики (LRU/LFU)', 'Redis Cluster и хэш-слоты'],
          references: [
            'Redis / Valkey Internals & Memory Optimization Documentation',
            'Salvatore Sanfilippo (antirez) — Redis Persistence Demystified'
          ]
        },
        {
          id: '19-redis-vs-valkey-dragonfly-memcached',
          number: '19',
          category: 'KV и Wide-Column',
          level: 'Senior → Staff+',
          engineClass: 'Head-to-Head Duel',
          readTime: '24 мин',
          title: 'Дуэль: Redis vs Valkey vs Dragonfly vs Memcached в 2026',
          summary: 'Что изменилось после смены лицензии Redis на RSALv2/SSPL и возврата AGPL, почему облака и Linux Foundation перешли на Valkey, чем берет многопоточный Dragonfly и когда старый Memcached всё ещё выигрывает.',
          duel: 'Valkey (BSD-3) vs Redis 8 vs Dragonfly (shared-nothing C++) vs Memcached.',
          tradeoff: 'Valkey даёт безопасный open-source стандарт; Dragonfly утилизирует все ядра на одном узле без кластеризации, но моложе и с другой лицензией; Memcached минималистичен, но без структур и персистентности.',
          topics: ['Лицензионный раскол Redis и рождение Valkey', 'Многопоточность: Valkey cluster vs Dragonfly shared-nothing', 'Расход памяти (Dash Table в Dragonfly vs dict в Redis)', 'Memcached: slab allocator и предсказуемость кэша', 'Миграция с Redis на Valkey без простоя'],
          references: [
            'Linux Foundation — Valkey Technical Roadmap & Architecture',
            'DragonflyDB Architecture Paper — Shared-Nothing & Dash Hashing',
            'Meta Engineering — Scaling Memcache at Facebook (NSDI 2013)'
          ]
        },
        {
          id: '20-dynamodb-architecture',
          number: '20',
          category: 'KV и Wide-Column',
          level: 'Senior → Staff',
          engineClass: 'Managed KV · Cloud',
          readTime: '23 мин',
          title: 'Amazon DynamoDB: Single-Table Design, партиции, GSI и ловушка hot partitions',
          summary: 'Архитектура DynamoDB образца 2022–2026 (от кольца Dynamo к Request Routers и Paxos-группам), экономика RCU/WCU vs On-Demand, вторичные индексы (LSI/GSI) и плюсы/минусы Single-Table Design.',
          duel: 'DynamoDB vs ScyllaDB Alternator vs PostgreSQL для предсказуемых ключевых нагрузок.',
          tradeoff: 'Предсказуемые однозначные миллисекунды на любом объёме без администрирования серверов в обмен на жёсткую привязку к AWS и заранее замороженные паттерны запросов.',
          topics: ['Partition Key + Sort Key и лимит 1000 WCU / 3000 RCU на партицию', 'Hot Partitions и Adaptive Capacity', 'GSI (eventual) vs LSI', 'DynamoDB Streams и Global Tables', 'Single-Table Design: когда помогает, а когда вредит команде'],
          references: [
            'Mostafa Elhemali et al. — Amazon DynamoDB: A Scalable, Predictably Performant, and Fully Managed NoSQL Database Service (USENIX ATC 2022)',
            'Alex DeBrie — The DynamoDB Book'
          ]
        },
        {
          id: '21-cassandra-vs-scylladb',
          number: '21',
          category: 'KV и Wide-Column',
          level: 'Senior → Staff+',
          engineClass: 'Head-to-Head Duel',
          readTime: '25 мин',
          title: 'Дуэль: Apache Cassandra vs ScyllaDB — JVM против C++ Seastar и shard-per-core',
          summary: 'Одинаковая модель данных (CQL, LSM, кворумная репликация), но радикально разная реализация: почему Discord и другие переезжали с десятков нод Cassandra на единицы нод ScyllaDB, и какие риски есть у Scylla.',
          duel: 'Apache Cassandra 5.0 (JVM, Accord, SAI) vs ScyllaDB (C++, Seastar, Raft tablets).',
          tradeoff: 'ScyllaDB радикально снижает хвосты p99 и число серверов за счёт обхода ядра и отсутствия GC, но просит выделенное железо и учитывает коммерческую лицензию Enterprise; Cassandra 5 полностью открыта под Apache 2.0 и получила новый движок консенсуса Accord.',
          topics: ['Архитектура Dynamo/Cassandra: кворумы R+W>N, Hinted Handoff, Read Repair', 'Почему JVM GC портит p99 под большим объёмом памяти', 'Seastar: thread-per-core, свой планировщик I/O и zero-copy', 'Кейс Discord: 177 нод Cassandra → 72 ноды ScyllaDB', 'Cassandra 5.0 (Accord, SAI) vs ScyllaDB Tablets'],
          references: [
            'Discord Engineering — How Discord Stores Trillions of Messages (2023)',
            'ScyllaDB — Seastar & Shard-per-Core Architecture Whitepaper',
            'Apache Cassandra 5.0 Architecture & CEP-15 (Accord)'
          ]
        },
        {
          id: '22-aerospike-rocksdb-foundationdb',
          number: '22',
          category: 'KV и Wide-Column',
          level: 'Staff',
          engineClass: 'Specialized KV',
          readTime: '22 мин',
          title: 'Специализированные KV: Aerospike, RocksDB (embedded) и FoundationDB',
          summary: 'Три инженерных шедевра для особых задач: Aerospike с индексами в RAM и прямым чтением NVMe (AdTech/антифрод), встраиваемый RocksDB внутри других БД и транзакционный FoundationDB как «фундамент» облаков Apple и Snowflake.',
          duel: 'Aerospike vs Redis/Scylla; RocksDB как embedded-движок; FoundationDB vs etcd/TiKV.',
          tradeoff: 'Максимальная эффективность на своём поле (субмиллисекундный NVMe, нулевой сетевой hop, строгий ACID на слоях) в обмен на нишевую экспертизу.',
          topics: ['Aerospike Hybrid Memory Architecture (прямой доступ к NVMe)', 'RocksDB: где его встраивают (Kafka Streams, MyRocks, TiKV, Cockroach)', 'FoundationDB: детерминированная симуляция и слои (Layers)', 'Когда embedded KV лучше сетевой базы'],
          references: [
            'Jingyu Zhou et al. — FoundationDB: A Distributed Unbundled Transactional Key Value Store (SIGMOD 2021)',
            'Aerospike Hybrid Memory Architecture Whitepaper',
            'Meta Engineering — RocksDB Tuning Guide'
          ]
        },
        {
          id: '23-kv-and-wide-column-modeling',
          number: '23',
          category: 'KV и Wide-Column',
          level: 'Senior → Staff',
          engineClass: 'Data Modeling',
          readTime: '20 мин',
          title: 'Моделирование под запросы: когда Wide-Column бьёт SQL, а когда становится болотом',
          summary: 'Правила query-first моделирования, борьба с неограниченным ростом партиции (bucketing по времени), проблема tombstones и признаки того, что вы зря выбрали Wide-Column.',
          duel: 'Query-First денормализация (Cassandra/DynamoDB) vs нормализация в реляционной БД.',
          tradeoff: 'Линейное масштабирование записи и дешёвые чтения по ключу в обмен на дублирование данных и дорогую перестройку при появлении нового фильтра от бизнеса.',
          topics: ['Проектирование Partition Key и Clustering Key', 'Временные бакеты (Time Bucketing)', 'Tombstone-шторм при TTL и удалениях', 'Тест на пригодность Wide-Column для вашей задачи'],
          references: [
            'ScyllaDB University — Data Modeling Best Practices',
            'Jeff Carpenter & Eben Hewitt — Cassandra: The Definitive Guide'
          ]
        }
      ]
    },
    {
      id: 'm5-document-graph',
      code: '05',
      level: 'Specialized · Core → Staff',
      title: 'Документные и графовые БД',
      summary: 'Честно проверяем аргументы за MongoDB и Neo4j в 2026 году: где специализированная модель данных даёт кратное преимущество, а где лучше остаться в PostgreSQL.',
      lessons: [
        {
          id: '24-mongodb-wiredtiger-internals',
          number: '24',
          category: 'Документы и графы',
          level: 'Core → Senior',
          engineClass: 'Document DB · BSON',
          readTime: '22 мин',
          title: 'MongoDB изнутри: WiredTiger, BSON, реплика-сеты, транзакции и цена «без схемы»',
          summary: 'Как WiredTiger хранит документы (B-Tree + сжатие Snappy/Zstd), почему встроенные массивы не могут расти бесконечно (лимит 16 МБ), как работают многодокументные транзакции и что происходит со схемой через два года разработки.',
          duel: 'Embedding vs Referencing в MongoDB; Replica Set (oplog) vs Sharded Cluster.',
          tradeoff: 'Быстрый старт для вложенных агрегатов с переменной структурой в обмен на рост сложности при сквозных связях, агрегациях и лицензии SSPL.',
          topics: ['Движок WiredTiger и сжатие', 'BSON vs JSON и лимит документа 16 МБ', 'Oplog, Write Concern и Read Concern', 'Многодокументные транзакции и их цена', 'Schema Validation и эволюция документов'],
          references: [
            'MongoDB Architecture Guide & WiredTiger Storage Engine Docs',
            'Jepsen Analysis of MongoDB 4.2.6 (Kyle Kingsbury)'
          ]
        },
        {
          id: '25-mongodb-vs-postgres-jsonb',
          number: '25',
          category: 'Документы и графы',
          level: 'Senior → Staff+',
          engineClass: 'Head-to-Head Duel',
          readTime: '24 мин',
          title: 'Дуэль: MongoDB vs PostgreSQL JSONB vs FerretDB — когда документная БД окупается',
          summary: 'Практическое сравнение на реальных сценариях: каталог с тысячью атрибутов, профиль пользователя, CMS, горизонтальный шардинг документов, индексация (GIN vs Multikey) и миграция с Mongo на Postgres.',
          duel: 'MongoDB 8 (SSPL) vs PostgreSQL JSONB + GIN vs FerretDB / DocumentDB.',
          tradeoff: 'PostgreSQL JSONB закрывает ~80% документных кейсов без второй БД и с полным SQL; MongoDB остаётся сильной при массивном нативном шардинге документов, богатых обновлениях вложенных массивов и гео-кластерах Atlas.',
          topics: ['JSONB бинарный формат и TOAST в Postgres', 'GIN jsonb_path_ops против Multikey-индексов Mongo', 'Обновление одного поля в большом документе (цена перезаписи)', 'Шардинг и Change Streams', 'FerretDB / DocumentDB: совместимость с протоколом Mongo поверх Postgres'],
          references: [
            'PostgreSQL Documentation — JSON Types & JSONB Indexing',
            'FerretDB & Microsoft DocumentDB Open Source Architecture',
            'EnterpriseDB & MongoDB Benchmarks — критический разбор методик'
          ]
        },
        {
          id: '26-graph-databases-neo4j-memgraph',
          number: '26',
          category: 'Документы и графы',
          level: 'Senior → Staff',
          engineClass: 'Graph DB · Cypher',
          readTime: '22 мин',
          title: 'Графовые БД: Index-Free Adjacency, Neo4j vs Memgraph vs Amazon Neptune',
          summary: 'Почему обход 5–6 рукопожатий в реляционной БД взрывается по JOIN, как работает index-free adjacency, в чём разница между дисковым Neo4j (JVM), in-memory Memgraph (C++) и облачным Neptune.',
          duel: 'Neo4j (disk + JVM) vs Memgraph (in-memory C++) vs Amazon Neptune (Property Graph + RDF).',
          tradeoff: 'Постоянное время перехода по ребру O(1) независимо от размера всего графа в обмен на проблему супер-узлов (supernodes) и сложности горизонтального шардирования графа.',
          topics: ['Property Graph vs RDF Triple Store', 'Index-Free Adjacency на диске и в памяти', 'Язык Cypher и стандарт ISO GQL (2024+)', 'Проблема супер-узлов (celebrity nodes)', 'Neo4j vs Memgraph: RAM против диска'],
          references: [
            'Ian Robinson, Jim Webber, Emil Eifrem — Graph Databases (O’Reilly)',
            'ISO/IEC 39075 — Graph Query Language (GQL) Standard',
            'Memgraph vs Neo4j Architecture Docs'
          ]
        },
        {
          id: '27-graph-db-vs-sql-cte',
          number: '27',
          category: 'Документы и графы',
          level: 'Senior → Staff+',
          engineClass: 'Architecture Decision',
          readTime: '20 мин',
          title: 'Графовая БД против PostgreSQL Recursive CTE и Apache AGE: тест на необходимость',
          summary: 'Как честно проверить, нужна ли вам графовая БД: антифрод, права доступа (ReBAC/Zanzibar), рекомендации, графы зависимостей. Когда хватает реляционных таблиц + Recursive CTE или расширения Apache AGE.',
          duel: 'Neo4j / Memgraph vs PostgreSQL Recursive CTE + Materialized Path / Closure Table vs Apache AGE.',
          tradeoff: 'Отдельная графовая БД оправдана при глубоких (4+ шагов) произвольных обходах в реальном времени; для деревьев категорий и оргструктур SQL проще и надёжнее.',
          topics: ['Деревья в SQL: Adjacency List, Materialized Path, Nested Sets, Closure Table', 'WITH RECURSIVE и защита от циклов', 'Расширение Apache AGE в Postgres', 'Чек-лист: 4 признака, что пора брать графовую БД'],
          references: [
            'PostgreSQL Documentation — WITH Queries (Common Table Expressions)',
            'Apache AGE Documentation',
            'Google Zanzibar Paper (ReBAC & Graph Authorization)'
          ]
        }
      ]
    },
    {
      id: 'm6-olap-lakehouse',
      code: '06',
      level: 'Analytics · Core → Staff+',
      title: 'OLAP, аналитика и Lakehouse',
      summary: 'Самый бурно растущий сегмент индустрии: от физики колоночного сжатия и ClickHouse до феномена DuckDB, Apache Iceberg и выбора между облачными DWH.',
      lessons: [
        {
          id: '28-columnar-storage-and-vectorization',
          number: '28',
          category: 'OLAP и Lakehouse',
          level: 'Core → Senior',
          engineClass: 'Columnar · SIMD',
          readTime: '23 мин',
          title: 'Колоночное хранение, сжатие и SIMD-векторизация: почему OLAP быстрее в 100 раз',
          summary: 'Как разложение таблицы по колонкам сокращает чтение с диска в 10–50 раз, почему колонки сжимаются лучше строк (RLE, Dictionary, Delta, Zstd) и как векторизованное выполнение нагружает SIMD-регистры CPU.',
          duel: 'Row-oriented (OLTP) vs Columnar (OLAP); Volcano (tuple-at-a-time) vs Vectorized Execution.',
          tradeoff: 'Колоночный формат даёт феноменальные агрегации по миллиардам строк, но делает чтение и изменение одной полной строки дорогим (пересборка всех колонок).',
          topics: ['Row vs Column Layout на диске', 'Кодирование колонок: RLE, Delta, Dictionary, Bit-packing', 'Late Materialization', 'Векторизация и SIMD (AVX2 / AVX-512)', 'Формат Apache Parquet изнутри'],
          references: [
            'Daniel Abadi et al. — The Design and Implementation of Modern Column-Oriented Database Systems',
            'Peter Boncz et al. — MonetDB/X100: Hyper-Pipelining Query Execution (CIDR 2005)',
            'Apache Parquet File Format Specification'
          ]
        },
        {
          id: '29-clickhouse-internals-mergetree',
          number: '29',
          category: 'OLAP и Lakehouse',
          level: 'Senior → Staff+',
          engineClass: 'ClickHouse · MergeTree',
          readTime: '25 мин',
          title: 'ClickHouse изнутри: MergeTree, гранулы, сортировка, ReplacingMergeTree и мутации',
          summary: 'Разреженный первичный индекс (1 метка на 8192 строки), слияние кусков (parts), правильный выбор `ORDER BY`, материализованные представления на вставку и почему частые `UPDATE`/`DELETE` и маленькие `INSERT` ломают кластер.',
          duel: 'MergeTree vs ReplacingMergeTree vs AggregatingMergeTree; батчевая вставка vs Async Inserts.',
          tradeoff: 'Рекордная скорость агрегаций на единицу железа в обмен на жёсткую дисциплину схемы, отсутствие полноценных OLTP-транзакций и особенности дедупликации.',
          topics: ['Parts, Granules и разреженный индекс (primary.idx)', 'Выбор ORDER BY и PARTITION BY', 'Too many parts и батчинг вставок', 'ReplacingMergeTree и FINAL', 'Materialized Views как инкрементальный агрегатор'],
          references: [
            'ClickHouse Documentation — MergeTree Family & Primary Key Internals',
            'Alexey Milovidov — ClickHouse Architecture & Design Talks'
          ]
        },
        {
          id: '30-duckdb-in-process-olap',
          number: '30',
          category: 'OLAP и Lakehouse',
          level: 'Core → Staff',
          engineClass: 'Embedded OLAP',
          readTime: '21 мин',
          title: 'DuckDB: «SQLite для аналитики», чтение Parquet/S3 без кластера и предел одного узла',
          summary: 'Почему «Big Data умерла» для 90% компаний: один современный сервер с DuckDB перемалывает сотни гигабайт Parquet прямо с S3, без JVM и кластера — и где проходит черта, за которой кластер всё же нужен.',
          duel: 'DuckDB (in-process) vs ClickHouse (сервер/кластер) vs Spark / Pandas / Polars.',
          tradeoff: 'Нулевая стоимость инфраструктуры и мгновенное встраивание в Python/Go/CI в обмен на одноузловую модель и отсутствие многопользовательского высококонкурентного OLAP-сервера.',
          topics: ['Векторизованный движок DuckDB', 'Запросы напрямую по S3/HTTP Parquet и Iceberg', 'Out-of-core execution (когда данные больше RAM)', 'MotherDuck и гибридное выполнение', 'Когда переходить с DuckDB на ClickHouse / Trino'],
          references: [
            'Mark Raasveldt & Hannes Mühleisen — DuckDB: an Embeddable Analytical Database (SIGMOD 2019)',
            'Jordan Tigani — Big Data is Dead (MotherDuck Blog)'
          ]
        },
        {
          id: '31-open-table-formats-iceberg',
          number: '31',
          category: 'OLAP и Lakehouse',
          level: 'Senior → Staff+',
          engineClass: 'Lakehouse · S3',
          readTime: '23 мин',
          title: 'Lakehouse и Open Table Formats: Apache Iceberg vs Delta Lake vs Hudi поверх S3',
          summary: 'Как поверх дешёвого объектного хранилища S3 строят ACID-таблицы со снапшотами, time travel и эволюцией схем, чтобы один набор файлов читали сразу Trino, Spark, ClickHouse, DuckDB и Snowflake.',
          duel: 'Apache Iceberg (открытый стандарт 2026) vs Delta Lake (Databricks/UniForm) vs Apache Hudi.',
          tradeoff: 'Отсутствие vendor lock-in и дешёвое хранение петабайт в S3 в обмен на более высокую задержку запросов (секунды вместо миллисекунд) и необходимость обслуживания метаданных/компакции.',
          topics: ['Слои метаданных Iceberg: Catalog → Metadata → Manifest List → Manifest → Parquet', 'ACID и Optimistic Concurrency поверх S3', 'Hidden Partitioning и Partition Evolution', 'Iceberg vs Delta Lake (UniForm / XTable)', 'Обслуживание таблиц: compaction и expire snapshots'],
          references: [
            'Apache Iceberg Specification & Architecture Docs',
            'Michael Armbrust et al. — Lakehouse: A New Generation of Open Platforms (CIDR 2021)'
          ]
        },
        {
          id: '32-clickhouse-vs-starrocks-doris',
          number: '32',
          category: 'OLAP и Lakehouse',
          level: 'Senior → Staff+',
          engineClass: 'Head-to-Head Duel',
          readTime: '24 мин',
          title: 'Дуэль: ClickHouse vs StarRocks vs Apache Doris — джойны, мутации и real-time OLAP',
          summary: 'Главное противостояние real-time аналитики 2025–2026 годов: почему в ClickHouse традиционно денормализуют таблицы, а StarRocks и Apache Doris строят полноценный MPP-оптимизатор с быстрыми JOIN и частичными UPDATE.',
          duel: 'ClickHouse vs StarRocks vs Apache Doris (плюс Apache Pinot для ультранизкой латентности).',
          tradeoff: 'ClickHouse быстрее и компактнее на широких плоских таблицах, логах и огромной экосистеме; StarRocks/Doris выигрывают на сложных многотабличных JOIN, высокой конкурентности BI-дашбордов и частых upsert-обновлениях.',
          topics: ['Плоские таблицы (ClickHouse) против Star/Snowflake-схем с JOIN (StarRocks/Doris)', 'Cost-Based Optimizer и Shuffle/Broadcast Joins', 'Real-time Upsert: ReplacingMergeTree vs Primary Key Table (Delete-and-Insert)', 'Работа напрямую с Iceberg Lakehouse', 'Операционная сложность и зрелость'],
          references: [
            'ClickBench & StarRocks / Doris Architectural Benchmarks (разбор методик)',
            'StarRocks & Apache Doris Architecture Documentation',
            'ClickHouse — Joins & SharedMergeTree Architecture'
          ]
        },
        {
          id: '33-snowflake-bigquery-trino-duckdb',
          number: '33',
          category: 'OLAP и Lakehouse',
          level: 'Senior → Staff+',
          engineClass: 'Cloud DWH & Query Engines',
          readTime: '23 мин',
          title: 'Облачные DWH и движки запросов: Snowflake vs BigQuery vs Trino vs DuckDB',
          summary: 'Как выбрать аналитический контур по экономике и команде: разделение compute/storage в Snowflake, serverless-слоты BigQuery, федеративный Trino поверх Iceberg и локальный DuckDB.',
          duel: 'Snowflake vs Google BigQuery vs Trino (Starburst) vs DuckDB / ClickHouse Cloud.',
          tradeoff: 'Managed DWH экономит зарплаты инженеров данных на старте, но может взорвать счёт при плохой дисциплине запросов; свой Trino/ClickHouse дешевле на масштабе, но требует команды эксплуатации.',
          topics: ['Модель биллинга: кредиты Snowflake vs сканированные байты/слоты BigQuery', 'Trino: федерация источников и MPP поверх S3/Iceberg', 'Кэширование результатов и партиционирование', 'Как посчитать TCO аналитического стека на 3 года'],
          references: [
            'Benoit Dageville et al. — The Snowflake Elastic Data Warehouse (SIGMOD 2016)',
            'Sergey Melnik et al. — Dremel: A Decade of Interactive SQL Analysis at Web Scale (VLDB 2020)',
            'Trino: The Definitive Guide (O’Reilly)'
          ]
        }
      ]
    },
    {
      id: 'm7-search-tsdb-vector',
      code: '07',
      level: 'Specialized · Core → Staff+',
      title: 'Поиск, Time-Series, логи и векторные БД',
      summary: 'Три специализированные области, где чаще всего переплачивают за лишний кластер: полнотекстовый поиск, метрики/логи и векторный поиск для LLM.',
      lessons: [
        {
          id: '34-inverted-index-and-bm25',
          number: '34',
          category: 'Поиск, TSDB и AI',
          level: 'Core → Senior',
          engineClass: 'Search · Inverted Index',
          readTime: '21 мин',
          title: 'Инвертированный индекс, токенизация и BM25: почему LIKE убивает OLTP',
          summary: 'Как устроен поиск по тексту изнутри: стемминг и морфология (включая русский язык), posting lists, сжатие Roaring Bitmaps, формула релевантности BM25 и фасетная агрегация.',
          duel: 'B-Tree / pg_trgm vs Inverted Index (Lucene / Tantivy) для поиска и фильтрации каталога.',
          tradeoff: 'Мгновенный поиск по словам, опечаткам и релевантности в обмен на большой размер индекса, задержку видимости (refresh interval) и синхронизацию с основной БД.',
          topics: ['Анализаторы, токенизаторы и русская морфология', 'Posting Lists и пересечение списков', 'Алгоритм BM25 (TF-IDF на стероидах)', 'Опечатки (Levenshtein Automaton) и префиксы', 'Сегменты Lucene/Tantivy (LSM для текста)'],
          references: [
            'Christopher Manning et al. — Introduction to Information Retrieval (Stanford)',
            'Apache Lucene & Tantivy (Rust) Architecture Documentation'
          ]
        },
        {
          id: '35-elastic-opensearch-meili-paradedb',
          number: '35',
          category: 'Поиск, TSDB и AI',
          level: 'Senior → Staff+',
          engineClass: 'Head-to-Head Duel',
          readTime: '24 мин',
          title: 'Дуэль поиска: Elasticsearch vs OpenSearch vs Meilisearch/Typesense vs ParadeDB',
          summary: 'Сравниваем четыре лиги поисковых движков: тяжёлые кластеры Elastic/OpenSearch, сверхбыстрые C++/Rust движки для каталогов (Meilisearch, Typesense) и встроенный BM25 прямо в PostgreSQL (ParadeDB / pg_search).',
          duel: 'Elasticsearch vs OpenSearch vs Meilisearch / Typesense vs PostgreSQL (FTS / ParadeDB).',
          tradeoff: 'Elastic/OpenSearch тянут миллиарды документов и сложные аналитические агрегации, но дороги по RAM и эксплуатации; Meilisearch/Typesense идеальны для e-commerce поиска до миллионов карточек; ParadeDB избавляет от второй БД.',
          topics: ['Раскол Elasticsearch и OpenSearch: лицензии и фичи 2026', 'Стоимость памяти JVM-кластера', 'Typesense / Meilisearch: instant search и опечатки из коробки', 'ParadeDB (Tantivy внутри Postgres): транзакционный BM25 без CDC', 'Матрица выбора поискового движка'],
          references: [
            'Elastic vs OpenSearch Architecture & Licensing Docs',
            'ParadeDB (pg_search) & Tantivy Design Blog',
            'Typesense & Meilisearch Architectural Benchmarks'
          ]
        },
        {
          id: '36-timeseries-compression-and-cardinality',
          number: '36',
          category: 'Поиск, TSDB и AI',
          level: 'Core → Senior',
          engineClass: 'TSDB & Logs',
          readTime: '22 мин',
          title: 'Временные ряды и логи: Gorilla/Delta-сжатие, ретеншн и высокая кардинальность',
          summary: 'Почему метрики сжимаются до 1.3 байта на точку (алгоритм Facebook Gorilla), как устроены чанки и downsampling и почему один неосторожный тег `user_id` в Prometheus кладёт мониторинг.',
          duel: 'Метрики (числовые ряды) vs Структурированные логи vs Трейсы — разные требования к индексам.',
          tradeoff: 'Агрессивное сжатие и дешёвое удаление по времени (DROP partition) в обмен на неэффективность точечных обновлений в прошлом и взрыв индекса от уникальных лейблов.',
          topics: ['Delta-of-Delta для меток времени и XOR (Gorilla) для float', 'Высокая кардинальность (High Cardinality) и инвертированный индекс серий', 'Retention и Rollups / Downsampling', 'Почему полнотекстовая индексация каждого поля логов разоряет'],
          references: [
            'Tuomas Pelkonen et al. — Gorilla: A Fast, Scalable, In-Memory Time Series Database (VLDB 2015)',
            'Prometheus TSDB Format & Compaction Specification'
          ]
        },
        {
          id: '37-timescaledb-victoriametrics-clickhouse',
          number: '37',
          category: 'Поиск, TSDB и AI',
          level: 'Senior → Staff+',
          engineClass: 'Head-to-Head Duel',
          readTime: '24 мин',
          title: 'Дуэль TSDB и логов: TimescaleDB vs VictoriaMetrics/VictoriaLogs vs ClickHouse vs Prometheus',
          summary: 'Кто сегодня выигрывает в метриках, IoT и логах: SQL-расширение TimescaleDB, сверхэкономный стек VictoriaMetrics/VictoriaLogs, универсальный ClickHouse и классический Prometheus/Mimir/Loki.',
          duel: 'TimescaleDB vs VictoriaMetrics / VictoriaLogs vs ClickHouse vs Prometheus / Loki / Elastic.',
          tradeoff: 'TimescaleDB удобен, когда временные ряды нужно джойнить с бизнес-таблицами в Postgres; VictoriaMetrics/VictoriaLogs бьют рекорды по экономии RAM/диска для observability; ClickHouse — король единого хранилища логов, трейсов и продуктовых событий на петабайтах.',
          topics: ['TimescaleDB Hypertables и гибридное колоночное сжатие', 'VictoriaMetrics: почему потребляет в 3–5× меньше RAM, чем Prometheus/Mimir', 'Логи 2026: VictoriaLogs и ClickHouse против Elasticsearch и Grafana Loki', 'Выбор стека под IoT vs инфраструктурный мониторинг'],
          references: [
            'TimescaleDB Architecture & Compression Documentation',
            'VictoriaMetrics & VictoriaLogs Technical Design Articles (Aliaksandr Valialkin)',
            'ClickHouse for Observability (ClickStack / OpenTelemetry)'
          ]
        },
        {
          id: '38-vector-indexes-hnsw-ivf-diskann',
          number: '38',
          category: 'Поиск, TSDB и AI',
          level: 'Senior → Staff',
          engineClass: 'Vector ANN · AI',
          readTime: '24 мин',
          title: 'Векторный поиск изнутри: IVF, HNSW, DiskANN, квантизация и фильтрация',
          summary: 'Почему точный поиск ближайших соседей в 1536 измерениях невозможен на миллионах векторов, как устроены граф HNSW, кластеры IVF и дисковый DiskANN, как квантизация (SQ/BQ/PQ) сжимает память в 4–32 раза и почему фильтры (WHERE) ломают ANN.',
          duel: 'Flat (exact) vs IVF vs HNSW (RAM) vs DiskANN (NVMe SSD); Pre-filtering vs Post-filtering.',
          tradeoff: 'Recall (полнота) против расхода RAM и скорости построения индекса: HNSW быстрый, но прожорливый по памяти; квантизация с oversampling/rescoring спасает бюджет.',
          topics: ['Косинусное расстояние, L2 и Dot Product', 'IVF (кластеры) vs HNSW (многослойный граф)', 'DiskANN / Vamana: граф на NVMe SSD', 'Квантизация: Scalar (int8), Binary (1-bit), Product Quantization', 'Проблема фильтрации метаданных (ACORN / iterative scan) и гибридный поиск (RRF)'],
          references: [
            'Yu. Malkov & D. Yashunin — Efficient and Robust Approximate Nearest Neighbor Search Using HNSW (2018)',
            'Suhas Jayaram Subramanya et al. — DiskANN: Fast Accurate Billion-point Nearest Neighbor Search on a Single Node (NeurIPS 2019)',
            'Qdrant & Timescale (pgvectorscale) Quantization Benchmarks'
          ]
        },
        {
          id: '39-pgvector-vs-qdrant-milvus-pinecone',
          number: '39',
          category: 'Поиск, TSDB и AI',
          level: 'Senior → Staff+',
          engineClass: 'Head-to-Head Duel',
          readTime: '24 мин',
          title: 'Дуэль векторных БД: pgvector/pgvectorscale vs Qdrant vs Milvus vs Pinecone',
          summary: 'Главный архитектурный спор AI-эпохи: ставить ли отдельную векторную БД или оставить всё в PostgreSQL с pgvector и pgvectorscale? Сравниваем производительность, фильтры с правами доступа (ACL), мульти-тенантность и цену.',
          duel: 'pgvector + pgvectorscale (Postgres) vs Qdrant (Rust) vs Milvus (distributed) vs Pinecone / Weaviate.',
          tradeoff: 'Postgres даёт транзакционную синхронность векторов с бизнес-правами и ноль новых сервисов до ~10–50M векторов; Qdrant и Milvus выигрывают на сотнях миллионов векторов, сложном гибридном ранжировании и гибкой мульти-тенантности.',
          topics: ['pgvector (HNSW, iterative scans) + pgvectorscale (StreamingDiskANN)', 'Qdrant: Rust, фильтрация по payload и сегменты', 'Milvus: распределённая архитектура на миллиарды векторов', 'Pinecone Serverless и Weaviate', 'Главная проблема RAG: рассинхрон удалённых документов и прав доступа (ACL)'],
          references: [
            'pgvector & pgvectorscale (Timescale) Documentation and Benchmarks',
            'Qdrant Architecture & Filtering Internals',
            'Milvus 2.x Distributed Architecture Whitepaper'
          ]
        }
      ]
    },
    {
      id: 'm8-production-architecture',
      code: '08',
      level: 'Staff+ · Architecture',
      title: 'Выбор стека и архитектура данных в продакшене',
      summary: 'Как собрать несколько баз в надёжную систему, не развести зоопарк технологий, переехать без простоя и защитить архитектурное решение на ревью.',
      lessons: [
        {
          id: '40-just-use-postgres-vs-polyglot',
          number: '40',
          category: 'Архитектура данных',
          level: 'Staff+',
          engineClass: 'Strategy · TCO',
          readTime: '22 мин',
          title: '«Just Use Postgres» против Polyglot Persistence: черта между прагматизмом и зоопарком',
          summary: 'Сколько на самом деле стоит добавить вторую БД в компанию (бэкапы, мониторинг, апгрейды, онколл, CDC, рассинхрон) и в какой момент перегруженный «комбайн» на одном Postgres всё-таки пора разделять.',
          duel: 'Один PostgreSQL (JSONB + FTS + pgvector + pg_cron/queue) vs специализированный полиглот-стек.',
          tradeoff: 'Моно-БД минимизирует когнитивную нагрузку и гарантирует ACID между модулями; полиглот-архитектура снимает физические потолки по аналитике, поиску и записи, но удваивает операционную сложность.',
          topics: ['Скрытый налог на каждую новую БД в продакшене', 'Что Postgres умеет из коробки и через расширения', 'Точки слома «комбайна»: очереди, тяжёлый OLAP, гигантский поиск', 'Правило минимального стека: 2–3 БД вместо 7'],
          references: [
            'Dan McKinley — Choose Boring Technology',
            'Stephan Schmidt — Just Use Postgres for Everything (критический разбор пределов)'
          ]
        },
        {
          id: '41-cdc-debezium-and-outbox',
          number: '41',
          category: 'Архитектура данных',
          level: 'Senior → Staff+',
          engineClass: 'Data Pipelines · CDC',
          readTime: '23 мин',
          title: 'Склейка нескольких БД: Transactional Outbox, CDC (Debezium / WAL) и консистентность',
          summary: 'Почему двойная запись из кода («сохрани в Postgres, потом отправь в Elastic/ClickHouse/Qdrant») всегда приводит к расхождению данных, и как надёжно синхронизировать гетерогенные базы через Outbox и чтение WAL.',
          duel: 'Dual-Write из приложения vs Transactional Outbox vs Log-based CDC (Debezium + Kafka / Redpanda).',
          tradeoff: 'Outbox проще в отладке и явнее в контрактах; Debezium/WAL не требует лишней таблицы, но привязывает потребителя к внутренней схеме таблиц и слотам репликации.',
          topics: ['Почему Dual-Write и распределённый 2PC ломаются', 'Transactional Outbox + Idempotent Consumer', 'Logical Replication в Postgres и Binlog в MySQL', 'Ловушка забытого replication slot (переполнение диска WAL)', 'Сверка расхождений (Reconciliation) между БД'],
          references: [
            'Debezium Architecture Documentation (PostgreSQL & MySQL Connectors)',
            'Chris Richardson — Microservices Patterns: Transactional Outbox',
            'Martin Kleppmann — Turning the Database Inside-Out'
          ]
        },
        {
          id: '42-zero-downtime-migrations',
          number: '42',
          category: 'Архитектура данных',
          level: 'Senior → Staff+',
          engineClass: 'Operations · Migrations',
          readTime: '22 мин',
          title: 'Миграции схем и переезд между БД без простоя: Expand-Contract и Dual-Write',
          summary: 'Как менять колонки и индексы на таблице в 500 млн строк без блокировки трафика, и как устроен безопасный переезд с одной СУБД на другую (например, MySQL → Postgres или Cassandra → ScyllaDB) с теневой сверкой.',
          duel: 'Онлайн-миграция схемы (Expand-Contract, CONCURRENTLY, gh-ost) vs «окно техработ».',
          tradeoff: 'Нулевой простой требует 3–4 деплоя вместо одного и дисциплины обратной совместимости кода, но исключает ночные аварии и блокировки на часах.',
          topics: ['Опасные DDL в Postgres (ACCESS EXCLUSIVE и lock_timeout)', 'CREATE INDEX CONCURRENTLY и NOT VALID constraints', 'Expand-Contract паттерн', 'Переезд между БД: Backfill → Dual-Write → Shadow Read → Cutover', 'Инструменты: gh-ost, pg_repack, pgroll'],
          references: [
            'GitHub Engineering — gh-ost: Online Schema Migration for MySQL',
            'Xata — pgroll & Zero-Downtime Postgres Migrations',
            'Stripe Engineering — Online Migrations at Scale'
          ]
        },
        {
          id: '43-database-benchmarking-traps',
          number: '43',
          category: 'Архитектура данных',
          level: 'Staff',
          engineClass: 'Benchmarking',
          readTime: '21 мин',
          title: 'Бенчмаркинг БД без самообмана: Coordinated Omission, прогрев кэша, sysbench и YCSB',
          summary: 'Почему 80% публичных сравнений БД в блогах вендоров вводят в заблуждение: как проверить кандидатов на своём профиле нагрузки, не забыть про Coordinated Omission, compaction на дистанции и стоимость на 1000 TPS.',
          duel: 'Вендорские бенчмарки (пиковый throughput в RAM) vs инженерный нагрузочный тест (p99/p99.9, холодный кэш, отказы).',
          tradeoff: 'Честный бенчмарк занимает 3–5 дней вместо пары часов с дефолтным sysbench, но спасает от многомесячного переезда на неподходящую базу.',
          topics: ['Coordinated Omission (Gil Tene) и открытая модель нагрузки', 'Размер датасета: 3× RAM против «всё в кэше»', 'Длина прогона: дождаться compaction и autovacuum', 'Инструменты: pgbench, sysbench, YCSB, ClickBench', 'Цена производительности ($ за 1k TPS при p99 < SLA)'],
          references: [
            'Gil Tene — How NOT to Measure Latency (Coordinated Omission)',
            'Brian Cooper et al. — Benchmarking Cloud Serving Systems with YCSB (SoCC 2010)',
            'ClickBench — Methodology & Reproducibility'
          ]
        },
        {
          id: '44-database-selection-case-studies',
          number: '44',
          category: 'Архитектура данных',
          level: 'Staff+',
          engineClass: 'Capstone · RFC',
          readTime: '26 мин',
          title: 'Финальный практикум: выбор стека БД для 6 реальных продуктов',
          summary: 'Собираем всю оптику курса в 6 сквозных архитектурных разборов с расчётом нагрузки, шорт-листом конкурентов, отказом от лишних баз и шаблоном RFC для защиты перед техлидами.',
          duel: '6 систем: Финтех-леджер, Маркетплейс, B2B SaaS, Телеметрия/IoT, AI-поиск (RAG), Глобальный чат.',
          tradeoff: 'Идеальный стек БД на диаграмме почти всегда проигрывает простому стеку, который команда способна надёжно эксплуатировать в 3 часа ночи.',
          topics: ['Кейс 1: Финтех-леджер (ACID и аудит)', 'Кейс 2: Маркетплейс (каталог, остатки, поиск)', 'Кейс 3: Multi-tenant B2B SaaS + отчёты', 'Кейс 4: IoT и observability на миллионы событий/с', 'Кейс 5: Корпоративный AI-поиск с ACL', 'Кейс 6: Мессенджер на триллионы сообщений'],
          references: [
            'Martin Kleppmann — Designing Data-Intensive Applications, Ch. 12: The Future of Data Systems',
            'Architecture Decision Records (ADR) & Staff Engineering RFC Templates'
          ]
        }
      ]
    }
  ]
};
