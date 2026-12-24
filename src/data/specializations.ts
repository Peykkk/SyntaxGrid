import type { Difficulty, TopicId } from './types';
import type { QuizSessionItem } from '../game/quizSession';

export type SpecializationTopic = 'programming' | 'database';

export interface SpecializationTrack {
  id: string;
  topic: SpecializationTopic;
  name: string;
  category: string;
  badge: string;
  description: string;
  accent: 'cyan' | 'emerald' | 'amber' | 'rose' | 'violet';
  sampleSyntax?: string;
}

export interface SpecializationQuestionSeed {
  id: string;
  trackId: string;
  topic: SpecializationTopic;
  difficulty: Difficulty;
  kind: 'mcq' | 'true-false' | 'fill-blank';
  prompt: string;
  codeSnippet?: string;
  options?: [string, string, string, string];
  correctIndex?: number;
  correctAnswer?: boolean;
  acceptedAnswers?: string[];
  hint?: string;
  explanation: string;
}

export const PROGRAMMING_TRACKS: SpecializationTrack[] = [
  { id: 'python', topic: 'programming', name: 'Python', category: 'General & AI', badge: 'PY', description: 'Clean syntax, data structures, OOP, decorators, and async workflows.', accent: 'cyan', sampleSyntax: 'def greet(name): return f"Hi {name}"' },
  { id: 'javascript', topic: 'programming', name: 'JavaScript', category: 'Web', badge: 'JS', description: 'DOM, closures, promises, event loop, and modern ES2024 features.', accent: 'amber', sampleSyntax: 'const sum = (a, b) => a + b;' },
  { id: 'typescript', topic: 'programming', name: 'TypeScript', category: 'Web', badge: 'TS', description: 'Static typing, generics, unions, narrowing, and type-safe APIs.', accent: 'cyan', sampleSyntax: 'type Result<T> = { ok: true; value: T };' },
  { id: 'java', topic: 'programming', name: 'Java', category: 'Enterprise & Android', badge: 'JV', description: 'JVM OOP, collections, streams, exceptions, and concurrency.', accent: 'rose', sampleSyntax: 'public static void main(String[] args)' },
  { id: 'c', topic: 'programming', name: 'C', category: 'Systems', badge: 'C', description: 'Pointers, manual memory management, structs, and low-level I/O.', accent: 'emerald', sampleSyntax: 'int *ptr = &value;' },
  { id: 'cpp', topic: 'programming', name: 'C++', category: 'Systems & Games', badge: 'C++', description: 'STL containers, RAII, smart pointers, templates, and performance.', accent: 'violet', sampleSyntax: 'std::unique_ptr<Node> root;' },
  { id: 'csharp', topic: 'programming', name: 'C#', category: '.NET & Games', badge: 'C#', description: 'LINQ, async/await, properties, interfaces, and Unity/ASP.NET patterns.', accent: 'violet', sampleSyntax: 'var top = items.Where(x => x > 10);' },
  { id: 'go', topic: 'programming', name: 'Go', category: 'Cloud & Backend', badge: 'GO', description: 'Goroutines, channels, interfaces, error values, and fast APIs.', accent: 'cyan', sampleSyntax: 'go func() { ch <- "done" }()' },
  { id: 'rust', topic: 'programming', name: 'Rust', category: 'Systems & Safety', badge: 'RS', description: 'Ownership, borrowing, lifetimes, enums, and fearless concurrency.', accent: 'amber', sampleSyntax: 'fn read(s: &str) -> usize { s.len() }' },
  { id: 'php', topic: 'programming', name: 'PHP', category: 'Web Backend', badge: 'PHP', description: 'Server rendering, PDO prepared queries, OOP, and Laravel patterns.', accent: 'violet', sampleSyntax: '$stmt = $pdo->prepare($sql);' },
  { id: 'kotlin', topic: 'programming', name: 'Kotlin', category: 'Android & JVM', badge: 'KT', description: 'Null safety, data classes, coroutines, and expressive lambdas.', accent: 'emerald', sampleSyntax: 'val len = name?.length ?: 0' },
  { id: 'swift', topic: 'programming', name: 'Swift', category: 'Apple & iOS', badge: 'SW', description: 'Optionals, structs, protocols, value semantics, and SwiftUI basics.', accent: 'rose', sampleSyntax: 'guard let user = current else { return }' },
  { id: 'ruby', topic: 'programming', name: 'Ruby', category: 'Web & Scripting', badge: 'RB', description: 'Blocks, enumerables, symbols, mixins, and Rails conventions.', accent: 'rose', sampleSyntax: '[1,2,3].map { |n| n * 2 }' },
  { id: 'dart', topic: 'programming', name: 'Dart', category: 'Mobile & Flutter', badge: 'DT', description: 'Null safety, Futures, Streams, widgets, and cross-platform apps.', accent: 'cyan', sampleSyntax: 'Future<String> fetch() async => "ok";' },
  { id: 'bash', topic: 'programming', name: 'Bash / Shell', category: 'DevOps & CLI', badge: 'SH', description: 'Pipes, redirection, variables, loops, and automation scripting.', accent: 'emerald', sampleSyntax: 'grep -rn "ERROR" logs/ | wc -l' },
  { id: 'r', topic: 'programming', name: 'R', category: 'Data Science', badge: 'R', description: 'Vectors, data frames, tidyverse pipelines, and statistical plots.', accent: 'amber', sampleSyntax: 'mean(df$score, na.rm = TRUE)' },
];

export const DATABASE_TRACKS: SpecializationTrack[] = [
  { id: 'mysql', topic: 'database', name: 'MySQL', category: 'Relational (SQL)', badge: 'MY', description: 'InnoDB, joins, indexing, transactions, and query optimization.', accent: 'amber', sampleSyntax: 'SELECT * FROM users LIMIT 10;' },
  { id: 'postgresql', topic: 'database', name: 'PostgreSQL', category: 'Relational (SQL)', badge: 'PG', description: 'JSONB, CTEs, window functions, MVCC, and advanced indexing.', accent: 'cyan', sampleSyntax: 'SELECT id, data->>\'role\' FROM users;' },
  { id: 'mongodb', topic: 'database', name: 'MongoDB', category: 'Document (NoSQL)', badge: 'MG', description: 'Collections, BSON documents, aggregation pipelines, and schema design.', accent: 'emerald', sampleSyntax: 'db.users.find({ active: true })' },
  { id: 'nosql', topic: 'database', name: 'NoSQL Concepts', category: 'NoSQL Architecture', badge: 'NS', description: 'Document, key-value, columnar, graph models, CAP theorem, and sharding.', accent: 'violet', sampleSyntax: 'CAP: Consistency · Availability · Partition' },
  { id: 'sqlite', topic: 'database', name: 'SQLite', category: 'Embedded SQL', badge: 'SQ', description: 'Single-file ACID storage, WAL mode, mobile/desktop persistence, and PRAGMAs.', accent: 'cyan', sampleSyntax: 'PRAGMA journal_mode = WAL;' },
  { id: 'redis', topic: 'database', name: 'Redis', category: 'Key-Value / Cache', badge: 'RD', description: 'Strings, hashes, sorted sets, TTL caching, pub/sub, and rate limiting.', accent: 'rose', sampleSyntax: 'SET session:1 "ok" EX 3600' },
  { id: 'sqlserver', topic: 'database', name: 'SQL Server', category: 'Relational (SQL)', badge: 'MS', description: 'T-SQL, TOP queries, stored procedures, clustered indexes, and locks.', accent: 'amber', sampleSyntax: 'SELECT TOP 5 name FROM Orders;' },
  { id: 'oracle', topic: 'database', name: 'Oracle DB', category: 'Enterprise SQL', badge: 'OR', description: 'PL/SQL blocks, sequences, tablespaces, partitioning, and ACID rigor.', accent: 'rose', sampleSyntax: 'SELECT * FROM emp FETCH FIRST 5 ROWS ONLY;' },
  { id: 'firestore', topic: 'database', name: 'Cloud Firestore', category: 'Document (NoSQL)', badge: 'FS', description: 'Subcollections, security rules, real-time snapshots, and atomic batches.', accent: 'amber', sampleSyntax: 'doc(db, "users", uid)' },
  { id: 'cassandra', topic: 'database', name: 'Apache Cassandra', category: 'Wide-Column', badge: 'CS', description: 'Partition keys, clustering columns, tunable consistency, and write speed.', accent: 'violet', sampleSyntax: 'PRIMARY KEY ((tenant_id), created_at)' },
  { id: 'neo4j', topic: 'database', name: 'Neo4j (Graph)', category: 'Graph Database', badge: 'N4', description: 'Nodes, relationships, Cypher traversal queries, and recommendation graphs.', accent: 'emerald', sampleSyntax: 'MATCH (u)-[:FOLLOWS]->(f) RETURN f;' },
  { id: 'elasticsearch', topic: 'database', name: 'Elasticsearch', category: 'Search & Analytics', badge: 'ES', description: 'Inverted indexes, shards, full-text analyzers, and bool queries.', accent: 'cyan', sampleSyntax: 'GET /logs/_search { "query": { ... } }' },
];

export function getTracksByTopic(topic: SpecializationTopic): SpecializationTrack[] {
  return topic === 'programming' ? PROGRAMMING_TRACKS : DATABASE_TRACKS;
}

export function getTrackById(trackId: string): SpecializationTrack | undefined {
  return [...PROGRAMMING_TRACKS, ...DATABASE_TRACKS].find((t) => t.id === trackId);
}

const QUESTION_SEEDS: SpecializationQuestionSeed[] = [
  // Python
  { id: 'sp-py-b1', trackId: 'python', topic: 'programming', difficulty: 'beginner', kind: 'mcq', prompt: 'Which Python keyword defines a function?', options: ['def', 'function', 'fn', 'func'], correctIndex: 0, explanation: 'Python uses the def keyword followed by the function name and parentheses.' },
  { id: 'sp-py-b2', trackId: 'python', topic: 'programming', difficulty: 'beginner', kind: 'fill-blank', prompt: 'Complete the expression to get the length of list items: ____(items)', acceptedAnswers: ['len'], hint: '3-letter built-in function', explanation: 'len() returns the number of items in a sequence or collection.' },
  { id: 'sp-py-b3', trackId: 'python', topic: 'programming', difficulty: 'beginner', kind: 'true-false', prompt: 'In Python, tuples are mutable and can be modified in place after creation.', correctAnswer: false, explanation: 'Tuples are immutable sequences; lists are mutable.' },
  { id: 'sp-py-i1', trackId: 'python', topic: 'programming', difficulty: 'intermediate', kind: 'mcq', prompt: 'What does a list comprehension [x * x for x in range(3)] return?', options: ['[0, 1, 4]', '[1, 4, 9]', '[0, 1, 2]', '(0, 1, 4)'], correctIndex: 0, explanation: 'range(3) yields 0, 1, and 2, so squaring them produces [0, 1, 4].' },
  { id: 'sp-py-i2', trackId: 'python', topic: 'programming', difficulty: 'intermediate', kind: 'mcq', prompt: 'Which statement safely opens and automatically closes a file in Python?', options: ['with open("a.txt") as f:', 'open("a.txt").auto()', 'try open("a.txt"):', 'using open("a.txt"):'], correctIndex: 0, explanation: 'The with context manager guarantees the file is closed even if an exception occurs.' },
  { id: 'sp-py-a1', trackId: 'python', topic: 'programming', difficulty: 'advanced', kind: 'mcq', prompt: 'Why does Python use a Global Interpreter Lock (GIL) in standard CPython?', options: ['To synchronize access to Python objects and simplify memory management', 'To block async/await coroutines', 'To prevent multi-process execution', 'To compile Python directly to machine code'], correctIndex: 0, explanation: 'The GIL protects CPython reference-counted object memory from race conditions across threads.' },
  { id: 'sp-py-a2', trackId: 'python', topic: 'programming', difficulty: 'advanced', kind: 'fill-blank', prompt: 'Which keyword turns a Python function into a lazy generator that pauses execution? ____ value', acceptedAnswers: ['yield'], hint: 'Starts with y', explanation: 'yield produces one item at a time and suspends the function state until the next iteration.' },

  // JavaScript
  { id: 'sp-js-b1', trackId: 'javascript', topic: 'programming', difficulty: 'beginner', kind: 'mcq', prompt: 'Which operator checks both value and type equality in JavaScript?', options: ['===', '==', '=', ':='], correctIndex: 0, explanation: '=== performs strict equality without implicit type coercion.' },
  { id: 'sp-js-b2', trackId: 'javascript', topic: 'programming', difficulty: 'beginner', kind: 'true-false', prompt: 'Variables declared with const cannot be reassigned to a new reference.', correctAnswer: true, explanation: 'const prevents rebinding the variable identifier, though object properties can still be mutated.' },
  { id: 'sp-js-i1', trackId: 'javascript', topic: 'programming', difficulty: 'intermediate', kind: 'mcq', prompt: 'In the JS event loop, which queue runs before macrotasks like setTimeout?', options: ['Microtask queue (Promise callbacks)', 'Render queue', 'Idle queue', 'Disk I/O queue'], correctIndex: 0, explanation: 'Resolved Promise .then() handlers run in the microtask queue before the next macrotask.' },
  { id: 'sp-js-a1', trackId: 'javascript', topic: 'programming', difficulty: 'advanced', kind: 'mcq', prompt: 'What is a closure in JavaScript?', options: ['A function bundled with references to its lexical environment', 'A sealed JSON object', 'A synchronous try/catch block', 'An arrow function without return'], correctIndex: 0, explanation: 'Closures let inner functions retain access to outer scope variables even after the outer function returns.' },

  // TypeScript
  { id: 'sp-ts-b1', trackId: 'typescript', topic: 'programming', difficulty: 'beginner', kind: 'mcq', prompt: 'Which type represents a variable that can be either a string or a number?', options: ['string | number', 'string & number', 'string || number', 'any<string, number>'], correctIndex: 0, explanation: 'A union type uses a single pipe (|) to allow multiple types.' },
  { id: 'sp-ts-i1', trackId: 'typescript', topic: 'programming', difficulty: 'intermediate', kind: 'mcq', prompt: 'Which built-in type is safer than any because it requires narrowing before use?', options: ['unknown', 'void', 'never', 'object'], correctIndex: 0, explanation: 'unknown forces type checks before calling methods or accessing properties.' },
  { id: 'sp-ts-a1', trackId: 'typescript', topic: 'programming', difficulty: 'advanced', kind: 'mcq', prompt: 'Which utility type creates a version of T where every property is optional?', options: ['Partial<T>', 'Required<T>', 'Readonly<T>', 'Pick<T, never>'], correctIndex: 0, explanation: 'Partial<T> maps every key of T to an optional property.' },

  // Java
  { id: 'sp-jv-b1', trackId: 'java', topic: 'programming', difficulty: 'beginner', kind: 'mcq', prompt: 'Which method is the standard entry point of a standalone Java application?', options: ['public static void main(String[] args)', 'void start()', 'static int run()', 'def main()'], correctIndex: 0, explanation: 'The JVM looks for public static void main(String[] args) to begin execution.' },
  { id: 'sp-jv-b2', trackId: 'java', topic: 'programming', difficulty: 'beginner', kind: 'true-false', prompt: 'In Java, you should compare String contents using equals() instead of ==.', correctAnswer: true, explanation: '== compares object references, whereas equals() compares the actual character content.' },
  { id: 'sp-jv-i1', trackId: 'java', topic: 'programming', difficulty: 'intermediate', kind: 'mcq', prompt: 'Which collection prevents duplicate elements and has no guaranteed insertion order?', options: ['HashSet', 'ArrayList', 'LinkedList', 'Vector'], correctIndex: 0, explanation: 'HashSet stores unique elements backed by a hash table without ordering guarantees.' },
  { id: 'sp-jv-a1', trackId: 'java', topic: 'programming', difficulty: 'advanced', kind: 'mcq', prompt: 'Which Java feature prevents multiple threads from executing a critical block simultaneously?', options: ['synchronized', 'volatile', 'transient', 'native'], correctIndex: 0, explanation: 'synchronized acquires an intrinsic monitor lock for mutual exclusion.' },

  // C
  { id: 'sp-c-b1', trackId: 'c', topic: 'programming', difficulty: 'beginner', kind: 'mcq', prompt: 'Which operator retrieves the memory address of a variable in C?', options: ['&', '*', '#', '@'], correctIndex: 0, explanation: 'The address-of operator (&) returns a pointer to the variable location.' },
  { id: 'sp-c-i1', trackId: 'c', topic: 'programming', difficulty: 'intermediate', kind: 'mcq', prompt: 'Which standard function releases heap memory allocated with malloc()?', options: ['free()', 'delete()', 'release()', 'clear()'], correctIndex: 0, explanation: 'Every malloc()/calloc() block should be freed with free() to prevent memory leaks.' },
  { id: 'sp-c-a1', trackId: 'c', topic: 'programming', difficulty: 'advanced', kind: 'mcq', prompt: 'What happens when a C program writes past the end of a stack-allocated array?', options: ['Undefined behavior and potential buffer overflow', 'Automatic resizing', 'Guaranteed exception catch', 'Safe truncation'], correctIndex: 0, explanation: 'C performs no bounds checking, so out-of-bounds writes corrupt adjacent stack memory.' },

  // C++
  { id: 'sp-cpp-b1', trackId: 'cpp', topic: 'programming', difficulty: 'beginner', kind: 'mcq', prompt: 'Which dynamic array container in the C++ STL resizes automatically?', options: ['std::vector', 'std::array', 'int[]', 'std::tuple'], correctIndex: 0, explanation: 'std::vector manages contiguous heap storage that grows automatically as elements are added.' },
  { id: 'sp-cpp-i1', trackId: 'cpp', topic: 'programming', difficulty: 'intermediate', kind: 'mcq', prompt: 'Which smart pointer expresses exclusive ownership of a heap object?', options: ['std::unique_ptr', 'std::shared_ptr', 'std::weak_ptr', 'void*'], correctIndex: 0, explanation: 'std::unique_ptr cannot be copied, guaranteeing a single owner and deterministic cleanup.' },
  { id: 'sp-cpp-a1', trackId: 'cpp', topic: 'programming', difficulty: 'advanced', kind: 'mcq', prompt: 'What does RAII stand for in modern C++?', options: ['Resource Acquisition Is Initialization', 'Random Access Index Interface', 'Runtime Allocation In Inline', 'Recursive Abstract Inheritance Instance'], correctIndex: 0, explanation: 'RAII ties resource lifetime (memory, locks, sockets) to object scope via constructors and destructors.' },

  // C#
  { id: 'sp-cs-b1', trackId: 'csharp', topic: 'programming', difficulty: 'beginner', kind: 'mcq', prompt: 'Which C# feature enables querying collections with readable filter and projection syntax?', options: ['LINQ', 'JNI', 'JSX', 'ORM-Lite'], correctIndex: 0, explanation: 'LINQ (Language Integrated Query) provides methods like Where, Select, and OrderBy.' },
  { id: 'sp-cs-i1', trackId: 'csharp', topic: 'programming', difficulty: 'intermediate', kind: 'mcq', prompt: 'Which return type represents an asynchronous C# method that yields no value?', options: ['Task', 'VoidAsync', 'Promise<void>', 'Future<null>'], correctIndex: 0, explanation: 'async Task allows callers to await completion and propagate exceptions safely.' },
  { id: 'sp-cs-a1', trackId: 'csharp', topic: 'programming', difficulty: 'advanced', kind: 'mcq', prompt: 'How do C# structs differ fundamentally from classes?', options: ['Structs are value types; classes are reference types', 'Structs support multiple inheritance', 'Classes cannot have constructors', 'Structs are always stored on the GC heap'], correctIndex: 0, explanation: 'Value types copy by value, while reference types share references to heap-allocated instances.' },

  // Go
  { id: 'sp-go-b1', trackId: 'go', topic: 'programming', difficulty: 'beginner', kind: 'fill-blank', prompt: 'Launch a lightweight concurrent goroutine using the keyword: ____ handleRequest()', acceptedAnswers: ['go'], hint: 'Same as the language name', explanation: 'Prefixing a function call with go schedules it as a goroutine.' },
  { id: 'sp-go-i1', trackId: 'go', topic: 'programming', difficulty: 'intermediate', kind: 'mcq', prompt: 'Which built-in Go mechanism passes typed values safely between goroutines?', options: ['Channels (chan)', 'Mutex arrays', 'Global pointers', 'Signals'], correctIndex: 0, explanation: 'Channels synchronize and communicate between goroutines without manual shared-memory locking.' },
  { id: 'sp-go-a1', trackId: 'go', topic: 'programming', difficulty: 'advanced', kind: 'mcq', prompt: 'When does a deferred function call run in Go?', options: ['Right before the surrounding function returns', 'Immediately in parallel', 'Only on panic', 'After program exit'], correctIndex: 0, explanation: 'defer pushes calls onto a LIFO stack executed when the enclosing function returns.' },

  // Rust
  { id: 'sp-rs-b1', trackId: 'rust', topic: 'programming', difficulty: 'beginner', kind: 'true-false', prompt: 'Variables in Rust are immutable by default unless declared with mut.', correctAnswer: true, explanation: 'Rust enforces immutability by default to encourage safer state handling.' },
  { id: 'sp-rs-i1', trackId: 'rust', topic: 'programming', difficulty: 'intermediate', kind: 'mcq', prompt: 'Which Rust enum represents a value that may be present or absent without null?', options: ['Option<T>', 'Result<T, E>', 'Nullable<T>', 'MaybeNull<T>'], correctIndex: 0, explanation: 'Option<T> forces explicit handling of Some(value) and None.' },
  { id: 'sp-rs-a1', trackId: 'rust', topic: 'programming', difficulty: 'advanced', kind: 'mcq', prompt: 'What does Rust’s borrow checker forbid within the same scope?', options: ['Simultaneous mutable reference and any other reference to the same data', 'Multiple immutable references', 'Passing structs by value', 'Calling methods on enums'], correctIndex: 0, explanation: 'Allowing either many readers OR one writer eliminates data races at compile time.' },

  // PHP
  { id: 'sp-php-b1', trackId: 'php', topic: 'programming', difficulty: 'beginner', kind: 'fill-blank', prompt: 'Every variable name in PHP begins with which symbol? ____username', acceptedAnswers: ['$'], hint: 'Dollar sign', explanation: 'PHP prefixes all variable identifiers with $.' },
  { id: 'sp-php-i1', trackId: 'php', topic: 'programming', difficulty: 'intermediate', kind: 'mcq', prompt: 'Which PHP database approach protects against SQL injection?', options: ['PDO prepared statements with bound parameters', 'String concatenation with addslashes()', 'Base64 encoding SQL strings', 'Using mysql_query() directly'], correctIndex: 0, explanation: 'Prepared statements separate SQL structure from untrusted user data.' },
  { id: 'sp-php-a1', trackId: 'php', topic: 'programming', difficulty: 'advanced', kind: 'mcq', prompt: 'Which PHP function securely hashes passwords using bcrypt or Argon2?', options: ['password_hash()', 'md5()', 'sha1()', 'crypt_simple()'], correctIndex: 0, explanation: 'password_hash() handles random salting and adaptive cost factors automatically.' },

  // Kotlin / Swift / Ruby / Dart / Bash / R
  { id: 'sp-kt-b1', trackId: 'kotlin', topic: 'programming', difficulty: 'beginner', kind: 'mcq', prompt: 'Which operator in Kotlin safely accesses a property only if the receiver is non-null?', options: ['?.', '!!', '=>', '::'], correctIndex: 0, explanation: 'The safe-call operator (?.) returns null instead of throwing a NullPointerException.' },
  { id: 'sp-sw-b1', trackId: 'swift', topic: 'programming', difficulty: 'beginner', kind: 'mcq', prompt: 'Which Swift statement cleanly exits early when an optional fails to unwrap?', options: ['guard let', 'try catch', 'switch null', 'defer let'], correctIndex: 0, explanation: 'guard let unwraps optionals for the rest of the scope and forces an early return on nil.' },
  { id: 'sp-rb-b1', trackId: 'ruby', topic: 'programming', difficulty: 'beginner', kind: 'true-false', prompt: 'In Ruby, symbols like :status are immutable lightweight identifiers.', correctAnswer: true, explanation: 'Symbols reuse the same internal object, making them ideal for hash keys and identifiers.' },
  { id: 'sp-dt-b1', trackId: 'dart', topic: 'programming', difficulty: 'beginner', kind: 'mcq', prompt: 'In Dart/Flutter, which type represents an asynchronous single value arriving later?', options: ['Future<T>', 'Observable<T>', 'Task<T>', 'Signal<T>'], correctIndex: 0, explanation: 'Future<T> completes with a value or an error asynchronously, paired with async/await.' },
  { id: 'sp-sh-b1', trackId: 'bash', topic: 'programming', difficulty: 'beginner', kind: 'mcq', prompt: 'Which shell operator sends stdout of one command into stdin of the next?', options: ['|', '>', '&&', '<<'], correctIndex: 0, explanation: 'The pipe operator (|) chains commands together.' },
  { id: 'sp-r-b1', trackId: 'r', topic: 'programming', difficulty: 'beginner', kind: 'mcq', prompt: 'Which idiomatic operator is most commonly used for assignment in R?', options: ['<-', ':=', '=>', '::='], correctIndex: 0, explanation: 'R traditionally uses <- for variable assignment.' },

  // MySQL
  { id: 'sp-my-b1', trackId: 'mysql', topic: 'database', difficulty: 'beginner', kind: 'mcq', prompt: 'Which clause limits how many rows a MySQL SELECT query returns?', options: ['LIMIT', 'TOP', 'FIRST', 'TAKE'], correctIndex: 0, explanation: 'MySQL uses LIMIT n (and optional OFFSET m) to paginate results.' },
  { id: 'sp-my-b2', trackId: 'mysql', topic: 'database', difficulty: 'beginner', kind: 'true-false', prompt: 'InnoDB is the default transactional storage engine in modern MySQL.', correctAnswer: true, explanation: 'InnoDB supports ACID transactions, row-level locking, and foreign keys.' },
  { id: 'sp-my-i1', trackId: 'mysql', topic: 'database', difficulty: 'intermediate', kind: 'mcq', prompt: 'Which command displays the query execution plan in MySQL?', options: ['EXPLAIN', 'TRACE', 'PROFILE_ONLY', 'SHOW PLAN'], correctIndex: 0, explanation: 'EXPLAIN reveals index usage, join order, and estimated rows scanned.' },
  { id: 'sp-my-a1', trackId: 'mysql', topic: 'database', difficulty: 'advanced', kind: 'mcq', prompt: 'What is a covering index in MySQL?', options: ['An index that contains all columns requested by a query', 'An index that encrypts the table', 'A foreign key backup', 'A primary key with UUIDs'], correctIndex: 0, explanation: 'A covering index satisfies the query entirely from the index tree without table lookups.' },

  // PostgreSQL
  { id: 'sp-pg-b1', trackId: 'postgresql', topic: 'database', difficulty: 'beginner', kind: 'mcq', prompt: 'Which PostgreSQL data type stores binary-indexed JSON for fast querying?', options: ['JSONB', 'JSONTXT', 'BLOB_JS', 'VARCHARDOC'], correctIndex: 0, explanation: 'JSONB decomposes JSON into binary format and supports GIN indexing.' },
  { id: 'sp-pg-i1', trackId: 'postgresql', topic: 'database', difficulty: 'intermediate', kind: 'mcq', prompt: 'Which PostgreSQL keyword creates a readable temporary query block (CTE)?', options: ['WITH', 'TEMP AS', 'LET', 'BLOCK'], correctIndex: 0, explanation: 'Common Table Expressions start with WITH cte_name AS (...).' },
  { id: 'sp-pg-a1', trackId: 'postgresql', topic: 'database', difficulty: 'advanced', kind: 'mcq', prompt: 'How does PostgreSQL MVCC allow readers to avoid blocking writers?', options: ['Readers see a consistent snapshot of older row versions', 'Tables are copied to RAM on every SELECT', 'Locks are disabled globally', 'Writes wait for all users to disconnect'], correctIndex: 0, explanation: 'Multi-Version Concurrency Control keeps row snapshots so reads and writes run concurrently.' },

  // MongoDB
  { id: 'sp-mg-b1', trackId: 'mongodb', topic: 'database', difficulty: 'beginner', kind: 'mcq', prompt: 'What format does MongoDB use internally to store documents?', options: ['BSON', 'CSV', 'XML', 'YAML'], correctIndex: 0, explanation: 'BSON (Binary JSON) supports rich types like ObjectId, Date, and numeric precision.' },
  { id: 'sp-mg-b2', trackId: 'mongodb', topic: 'database', difficulty: 'beginner', kind: 'true-false', prompt: 'Every MongoDB document in a collection must have a unique _id field.', correctAnswer: true, explanation: 'MongoDB enforces a unique primary key index on _id.' },
  { id: 'sp-mg-i1', trackId: 'mongodb', topic: 'database', difficulty: 'intermediate', kind: 'mcq', prompt: 'Which MongoDB stage filters documents inside an aggregation pipeline?', options: ['$match', '$where', '$filterRows', '$select'], correctIndex: 0, explanation: '$match filters documents early so later stages process fewer records.' },
  { id: 'sp-mg-a1', trackId: 'mongodb', topic: 'database', difficulty: 'advanced', kind: 'mcq', prompt: 'When should you embed subdocuments instead of referencing another collection?', options: ['When data is bounded and always read together with the parent', 'When the child array grows unbounded into millions', 'When many unrelated parents mutate the same child constantly', 'Never'], correctIndex: 0, explanation: 'Embedding optimizes single-document reads for small, cohesive 1-to-few relationships.' },

  // NoSQL Concepts
  { id: 'sp-ns-b1', trackId: 'nosql', topic: 'database', difficulty: 'beginner', kind: 'mcq', prompt: 'According to the CAP theorem, which two guarantees must a distributed system choose between during a network partition?', options: ['Consistency and Availability', 'Compression and Authentication', 'Caching and Atomicity', 'Concurrency and Auditing'], correctIndex: 0, explanation: 'During a partition (P), nodes must either reject stale reads/writes (C) or keep serving potentially stale data (A).' },
  { id: 'sp-ns-i1', trackId: 'nosql', topic: 'database', difficulty: 'intermediate', kind: 'mcq', prompt: 'What is horizontal scaling (sharding) in NoSQL systems?', options: ['Distributing data across multiple machines/nodes', 'Adding more RAM to one server', 'Compressing indexes', 'Dropping old columns'], correctIndex: 0, explanation: 'Sharding spreads storage and throughput load across many servers.' },

  // SQLite / Redis / SQL Server / Oracle / Firestore / Cassandra / Neo4j / Elasticsearch
  { id: 'sp-sq-b1', trackId: 'sqlite', topic: 'database', difficulty: 'beginner', kind: 'true-false', prompt: 'SQLite runs serverless by reading and writing directly to a single database file.', correctAnswer: true, explanation: 'SQLite is embedded directly into the application process with zero separate DB server.' },
  { id: 'sp-rd-b1', trackId: 'redis', topic: 'database', difficulty: 'beginner', kind: 'mcq', prompt: 'Which Redis option automatically expires a cached key after a set number of seconds?', options: ['EX (or EXPIRE)', 'DROP_AFTER', 'AUTO_DEL', 'LIMIT_TIME'], correctIndex: 0, explanation: 'TTL (Time To Live) via EX or EXPIRE keeps caches fresh and prevents memory exhaustion.' },
  { id: 'sp-ms-b1', trackId: 'sqlserver', topic: 'database', difficulty: 'beginner', kind: 'mcq', prompt: 'Which T-SQL keyword returns only the first N rows in SQL Server?', options: ['TOP', 'LIMIT', 'HEAD', 'SLICE'], correctIndex: 0, explanation: 'SQL Server uses SELECT TOP 10 ... (or OFFSET ... FETCH).' },
  { id: 'sp-or-b1', trackId: 'oracle', topic: 'database', difficulty: 'beginner', kind: 'mcq', prompt: 'What is Oracle’s procedural SQL extension called?', options: ['PL/SQL', 'T-SQL', 'PG-Script', 'OraJS'], correctIndex: 0, explanation: 'PL/SQL adds loops, conditionals, variables, and exception handling to Oracle SQL.' },
  { id: 'sp-fs-b1', trackId: 'firestore', topic: 'database', difficulty: 'beginner', kind: 'mcq', prompt: 'In Cloud Firestore, documents live inside what top-level container?', options: ['Collections', 'Tables', 'Schemas', 'Buckets'], correctIndex: 0, explanation: 'Firestore strictly alternates Collection → Document → Subcollection → Document.' },
  { id: 'sp-cs-b1', trackId: 'cassandra', topic: 'database', difficulty: 'beginner', kind: 'mcq', prompt: 'Which NoSQL category best describes Apache Cassandra?', options: ['Wide-column store', 'Graph database', 'In-memory cache', 'Flat CSV file'], correctIndex: 0, explanation: 'Cassandra stores rows grouped by partition keys across distributed wide-column rings.' },
  { id: 'sp-n4-b1', trackId: 'neo4j', topic: 'database', difficulty: 'beginner', kind: 'mcq', prompt: 'What query language does Neo4j use to traverse nodes and relationships?', options: ['Cypher', 'GQL-Lite', 'SQL-Join', 'PipeQL'], correctIndex: 0, explanation: 'Cypher uses ASCII-art patterns like (a)-[:KNOWS]->(b) to query graph relationships.' },
  { id: 'sp-es-b1', trackId: 'elasticsearch', topic: 'database', difficulty: 'beginner', kind: 'mcq', prompt: 'Which core data structure powers Elasticsearch’s fast full-text search?', options: ['Inverted index', 'Linked list', 'Stack', 'Heap queue'], correctIndex: 0, explanation: 'An inverted index maps every analyzed term to the list of documents containing it.' },
];

export function buildSpecializationSession(
  trackId: string,
  level: Difficulty,
  targetCount = 12
): QuizSessionItem[] {
  const track = getTrackById(trackId);
  if (!track) return [];

  const exactTrack = QUESTION_SEEDS.filter((q) => q.trackId === trackId);
  const diffOrder: Difficulty[] =
    level === 'beginner'
      ? ['beginner', 'intermediate', 'advanced']
      : level === 'intermediate'
        ? ['intermediate', 'beginner', 'advanced']
        : ['advanced', 'intermediate', 'beginner'];

  const ordered: SpecializationQuestionSeed[] = [];
  for (const d of diffOrder) {
    ordered.push(...exactTrack.filter((q) => q.difficulty === d));
  }

  // Pad with same-topic track questions if a specialized track has a compact seed set
  if (ordered.length < targetCount) {
    const fallbackSeeds = QUESTION_SEEDS.filter(
      (q) => q.topic === track.topic && q.trackId !== trackId
    );
    for (const d of diffOrder) {
      for (const f of fallbackSeeds) {
        if (f.difficulty === d && ordered.length < targetCount) {
          ordered.push(f);
        }
      }
    }
  }

  return ordered.slice(0, targetCount).map((seed): QuizSessionItem => {
    if (seed.kind === 'true-false') {
      return {
        id: `${trackId}-${seed.id}`,
        kind: 'true-false',
        topic: seed.topic as TopicId,
        difficulty: seed.difficulty,
        question: {
          id: seed.id,
          topic: seed.topic,
          difficulty: seed.difficulty,
          prompt: `[${track.name}] ${seed.prompt}`,
          codeSnippet: seed.codeSnippet,
          correctAnswer: Boolean(seed.correctAnswer),
          hint: seed.hint ?? `Review ${track.name} fundamentals.`,
          explanation: seed.explanation,
        },
      };
    }
    if (seed.kind === 'fill-blank') {
      return {
        id: `${trackId}-${seed.id}`,
        kind: 'fill-blank',
        topic: seed.topic as TopicId,
        difficulty: seed.difficulty,
        question: {
          id: seed.id,
          topic: seed.topic,
          difficulty: seed.difficulty,
          prompt: `[${track.name}] ${seed.prompt}`,
          codeSnippet: seed.codeSnippet,
          acceptedAnswers: seed.acceptedAnswers ?? [''],
          hint: seed.hint ?? `Think about ${track.name} syntax.`,
          explanation: seed.explanation,
        },
      };
    }
    return {
      id: `${trackId}-${seed.id}`,
      kind: 'mcq',
      topic: seed.topic as TopicId,
      difficulty: seed.difficulty,
      question: {
        id: seed.id,
        topic: seed.topic,
        difficulty: seed.difficulty,
        prompt: `[${track.name}] ${seed.prompt}`,
        codeSnippet: seed.codeSnippet ?? track.sampleSyntax ?? '',
        options: seed.options ?? ['Option A', 'Option B', 'Option C', 'Option D'],
        correctIndex: seed.correctIndex ?? 0,
        explanation: seed.explanation,
      },
    };
  });
}
