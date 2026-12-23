import type { MultiplayerMode, TopicId } from './types';

export type BattleChallengeKind = 'code-fix' | 'sql-race' | 'cyber-triage' | 'cyber-patch';

export interface TriageMiniPacket {
  id: string;
  method: string;
  endpoint: string;
  payload: string;
  sourceIp: string;
  correctAction: 'allow' | 'block';
  threatLabel: string;
}

export interface BattleChallenge {
  id: string;
  topic: TopicId;
  kind: BattleChallengeKind;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  title: string;
  prompt: string;
  hint: string;
  explanation: string;
  // Code / Patch fields
  language?: string;
  starterCode?: string;
  testCases?: { label: string; regexAny?: string[]; forbidRegex?: string[]; detail: string }[];
  // SQL fields
  expectedSql?: string;
  // Cyber triage fields
  packets?: TriageMiniPacket[];
  durationMs: number;
}

export const BATTLE_CHALLENGES: BattleChallenge[] = [
  // PROGRAMMING LIVE CODING CHALLENGES
  {
    id: 'bc-prog-1',
    topic: 'programming',
    kind: 'code-fix',
    difficulty: 'beginner',
    title: 'Fix Off-by-One Sum Loop',
    prompt: 'Patch the loop boundary in sumScores so it does not read undefined past the end of arr.',
    hint: 'Use strict less-than: i < arr.length',
    language: 'TypeScript',
    starterCode: `function sumScores(arr: number[]): number {\n  let total = 0;\n  for (let i = 0; i <= arr.length; i++) {\n    total += arr[i];\n  }\n  return total;\n}`,
    testCases: [
      {
        label: 'Loop stays in bounds (i < arr.length)',
        regexAny: ['i\\s*<\\s*arr\\.length'],
        forbidRegex: ['i\\s*<=\\s*arr\\.length'],
        detail: 'Prevents reading arr[arr.length] which returns undefined and produces NaN.',
      },
      {
        label: 'Initializes total = 0',
        regexAny: ['let\\s+total\\s*=\\s*0'],
        detail: 'Accumulator must start at 0.',
      },
      {
        label: 'Returns total',
        regexAny: ['return\\s+total'],
        detail: 'Function returns the computed sum.',
      },
    ],
    explanation: 'Using i < arr.length keeps indices within [0, arr.length - 1], eliminating the NaN bug.',
    durationMs: 45000,
  },
  {
    id: 'bc-prog-2',
    topic: 'programming',
    kind: 'code-fix',
    difficulty: 'intermediate',
    title: 'Fix Missing Await in Auth Guard',
    prompt: 'Fix requireAuth so it actually waits for verifyToken() before checking if the user is valid.',
    hint: 'Add the await keyword before verifyToken(...).',
    language: 'JavaScript',
    starterCode: `async function requireAuth(req, res, next) {\n  const valid = verifyToken(req.headers.authorization);\n  if (!valid) {\n    return res.status(401).send('Unauthorized');\n  }\n  next();\n}`,
    testCases: [
      {
        label: 'Awaits verifyToken promise',
        regexAny: ['await\\s+verifyToken\\s*\\('],
        detail: 'Without await, valid is a Promise object which is always truthy.',
      },
      {
        label: 'Preserves 401 unauthorized response',
        regexAny: ['status\\(\\s*401\\s*\\)'],
        detail: 'Denied requests must return HTTP 401.',
      },
      {
        label: 'Calls next() when valid',
        regexAny: ['next\\s*\\(\\s*\\)'],
        detail: 'Allows authenticated requests to proceed.',
      },
    ],
    explanation: 'Adding await unwraps the boolean returned by verifyToken() instead of testing a truthy Promise object.',
    durationMs: 45000,
  },
  {
    id: 'bc-prog-3',
    topic: 'programming',
    kind: 'code-fix',
    difficulty: 'intermediate',
    title: 'Clone Array Before Mutating',
    prompt: 'Update addTag so pushing a new tag does NOT mutate the caller’s original tags array.',
    hint: 'Return a new array using spread syntax: [...tags, newTag] or tags.concat(newTag).',
    language: 'TypeScript',
    starterCode: `function addTag(tags: string[], newTag: string): string[] {\n  tags.push(newTag);\n  return tags;\n}`,
    testCases: [
      {
        label: 'Does not mutate input with .push()',
        forbidRegex: ['tags\\.push\\s*\\('],
        regexAny: ['\\[\\s*\\.\\.\\.tags\\s*,\\s*newTag\\s*\\]', 'tags\\.concat\\(\\s*newTag\\s*\\)', '\\[\\.\\.\\.tags\\]'],
        detail: 'Returns a fresh copy instead of mutating the original reference.',
      },
      {
        label: 'Includes newTag in result',
        regexAny: ['newTag'],
        detail: 'Appended value must be present in the returned array.',
      },
    ],
    explanation: 'Spread syntax [...tags, newTag] (or concat) avoids unintended shared-reference mutation bugs.',
    durationMs: 45000,
  },
  {
    id: 'bc-prog-4',
    topic: 'programming',
    kind: 'code-fix',
    difficulty: 'advanced',
    title: 'Prevent Division by Zero',
    prompt: 'Guard calculateAverage so an empty array returns 0 instead of NaN.',
    hint: 'Add if (nums.length === 0) return 0; before dividing.',
    language: 'TypeScript',
    starterCode: `function calculateAverage(nums: number[]): number {\n  const sum = nums.reduce((acc, n) => acc + n, 0);\n  return sum / nums.length;\n}`,
    testCases: [
      {
        label: 'Handles empty array returning 0',
        regexAny: [
          'nums\\.length\\s*===\\s*0\\)?\\s*(return\\s+0|\\?\\s*0)',
          '!nums\\.length\\)?\\s*(return\\s+0|\\?\\s*0)',
          'nums\\.length\\s*<\\s*1\\)?\\s*(return\\s+0|\\?\\s*0)',
        ],
        detail: 'Returns 0 safely when nums has zero items.',
      },
      {
        label: 'Computes sum with reduce',
        regexAny: ['\\.reduce\\('],
        detail: 'Keeps array aggregation intact.',
      },
      {
        label: 'Divides sum by nums.length',
        regexAny: ['sum\\s*/\\s*nums\\.length', '\\/\\s*\\(nums\\.length\\s*\\|\\|\\s*1\\)'],
        detail: 'Returns arithmetic mean for non-empty arrays.',
      },
    ],
    explanation: 'Early-returning 0 when nums.length === 0 prevents 0 / 0 from producing NaN.',
    durationMs: 45000,
  },

  // CYBERSECURITY PATCHING & LIVE FIREWALL TRIAGE
  {
    id: 'bc-sec-1',
    topic: 'cybersecurity',
    kind: 'cyber-triage',
    difficulty: 'beginner',
    title: 'Firewall Wave 01: Auth & XSS',
    prompt: 'Inspect all 3 incoming HTTP requests and set the correct Allow or Block rule before time runs out.',
    hint: 'Look for SQL tautologies (OR 1=1) and injected <script> tags.',
    packets: [
      {
        id: 'w1-p1',
        method: 'POST',
        endpoint: '/api/login',
        sourceIp: '203.0.113.42',
        payload: `{"email":"admin@edu' OR '1'='1'--","pw":"x"}`,
        correctAction: 'block',
        threatLabel: 'SQL Injection',
      },
      {
        id: 'w1-p2',
        method: 'GET',
        endpoint: '/api/courses?topic=it&limit=10',
        sourceIp: '198.51.100.14',
        payload: '(empty body)',
        correctAction: 'allow',
        threatLabel: 'Normal Read',
      },
      {
        id: 'w1-p3',
        method: 'POST',
        endpoint: '/api/comments',
        sourceIp: '192.0.2.88',
        payload: `{"body":"<script>alert(document.cookie)</script>"}`,
        correctAction: 'block',
        threatLabel: 'Stored XSS',
      },
    ],
    explanation: 'Block SQL tautologies and inline script payloads while allowing normal bounded GET catalog reads.',
    durationMs: 35000,
  },
  {
    id: 'bc-sec-2',
    topic: 'cybersecurity',
    kind: 'cyber-patch',
    difficulty: 'intermediate',
    title: 'Patch SQL Injection Vulnerability',
    prompt: 'Replace the string-concatenated SQL query with a parameterized query using ? or $1.',
    hint: "Use db.query('SELECT * FROM users WHERE email = ?', [email]); or $1 placeholder.",
    language: 'TypeScript',
    starterCode: `async function findUser(db, email: string) {\n  const sql = "SELECT * FROM users WHERE email = '" + email + "'";\n  return db.query(sql);\n}`,
    testCases: [
      {
        label: 'Removes string concatenation / interpolation',
        forbidRegex: ['\\+\\s*email', '\\$\\{\\s*email\\s*\\}'],
        detail: 'Never concatenate untrusted input directly into SQL strings.',
      },
      {
        label: 'Uses placeholder parameter (? or $1)',
        regexAny: ['email\\s*=\\s*(\\?|\\$1)'],
        detail: 'Binds email strictly as data rather than executable SQL syntax.',
      },
      {
        label: 'Passes [email] as parameter array',
        regexAny: ['\\[\\s*email\\s*\\]'],
        detail: 'Supplies untrusted input separately in the parameters array.',
      },
    ],
    explanation: 'Prepared statements separate SQL structure from user data so quotes and operators cannot alter the query.',
    durationMs: 50000,
  },
  {
    id: 'bc-sec-3',
    topic: 'cybersecurity',
    kind: 'cyber-patch',
    difficulty: 'intermediate',
    title: 'Harden Session Cookie Flags',
    prompt: 'Update res.cookie options to enable httpOnly, secure, and sameSite protection against XSS and CSRF.',
    hint: "Set httpOnly: true, secure: true, and sameSite: 'strict' (or 'lax').",
    language: 'TypeScript',
    starterCode: `function setSession(res, token: string) {\n  res.cookie('sid', token, {\n    httpOnly: false,\n    secure: false,\n  });\n}`,
    testCases: [
      {
        label: 'Enables httpOnly: true',
        regexAny: ['httpOnly\\s*:\\s*true'],
        forbidRegex: ['httpOnly\\s*:\\s*false'],
        detail: 'Blocks document.cookie access from JavaScript.',
      },
      {
        label: 'Enables secure: true',
        regexAny: ['secure\\s*:\\s*true'],
        forbidRegex: ['secure\\s*:\\s*false'],
        detail: 'Restricts cookie transport to HTTPS connections.',
      },
      {
        label: 'Configures sameSite protection',
        regexAny: ["sameSite\\s*:\\s*['\"](strict|lax|none)['\"]"],
        detail: 'Mitigates cross-site request forgery attacks.',
      },
    ],
    explanation: 'Combining httpOnly, secure, and sameSite protects session cookies against both XSS theft and CSRF.',
    durationMs: 45000,
  },
  {
    id: 'bc-sec-4',
    topic: 'cybersecurity',
    kind: 'cyber-triage',
    difficulty: 'advanced',
    title: 'Firewall Wave 02: SSRF & Traversal',
    prompt: 'Triage all 3 live requests targeting the file server and proxy service.',
    hint: 'Cloud metadata IP (169.254.169.254) and ../ sequences are high-severity attacks.',
    packets: [
      {
        id: 'w2-p1',
        method: 'GET',
        endpoint: '/api/proxy?url=http://169.254.169.254/latest/meta-data/',
        sourceIp: '203.0.113.105',
        payload: '(URL query parameter)',
        correctAction: 'block',
        threatLabel: 'SSRF Probe',
      },
      {
        id: 'w2-p2',
        method: 'GET',
        endpoint: '/api/files?name=../../../../etc/passwd',
        sourceIp: '198.51.100.64',
        payload: '(filename traversal)',
        correctAction: 'block',
        threatLabel: 'Path Traversal',
      },
      {
        id: 'w2-p3',
        method: 'POST',
        endpoint: '/api/quiz/submit',
        sourceIp: '198.51.100.12',
        payload: `{"questionId":"sec-2","selectedIndex":0}`,
        correctAction: 'allow',
        threatLabel: 'Valid Quiz Submit',
      },
    ],
    explanation: 'Block link-local metadata SSRF targets and ../ directory escapes while keeping valid JSON API traffic flowing.',
    durationMs: 35000,
  },

  // DATABASE LIVE SQL RACES
  {
    id: 'bc-db-1',
    topic: 'database',
    kind: 'sql-race',
    difficulty: 'beginner',
    title: 'SQL Duel: Top GPA Students',
    prompt: 'Query name, department, and gpa from students where gpa >= 3.6, ordered by gpa DESC.',
    hint: 'SELECT name, department, gpa FROM students WHERE gpa >= 3.6 ORDER BY gpa DESC;',
    expectedSql: 'SELECT name, department, gpa FROM students WHERE gpa >= 3.6 ORDER BY gpa DESC;',
    explanation: 'Filters high-performing rows before sorting in descending GPA order.',
    durationMs: 45000,
  },
  {
    id: 'bc-db-2',
    topic: 'database',
    kind: 'sql-race',
    difficulty: 'intermediate',
    title: 'SQL Duel: Department Headcount',
    prompt: 'Group students by department and select department and COUNT(*) AS total, ordered by total DESC.',
    hint: 'SELECT department, COUNT(*) AS total FROM students GROUP BY department ORDER BY total DESC;',
    expectedSql: 'SELECT department, COUNT(*) AS total FROM students GROUP BY department ORDER BY total DESC;',
    explanation: 'GROUP BY aggregates rows per department and ORDER BY total DESC ranks largest tracks first.',
    durationMs: 50000,
  },
  {
    id: 'bc-db-3',
    topic: 'database',
    kind: 'sql-race',
    difficulty: 'advanced',
    title: 'SQL Duel: Join DB210 Roster',
    prompt: "INNER JOIN students and enrollments on students.id = enrollments.student_id to return name and grade where course_code = 'DB210', ordered by grade DESC.",
    hint: "SELECT name, grade FROM students INNER JOIN enrollments ON students.id = enrollments.student_id WHERE course_code = 'DB210' ORDER BY grade DESC;",
    expectedSql: "SELECT name, grade FROM students INNER JOIN enrollments ON students.id = enrollments.student_id WHERE course_code = 'DB210' ORDER BY grade DESC;",
    explanation: 'Combines student profiles with matching DB210 enrollment scores sorted highest first.',
    durationMs: 55000,
  },

  // IT & CLOUD INFRASTRUCTURE CONFIG CHALLENGES
  {
    id: 'bc-it-1',
    topic: 'it',
    kind: 'code-fix',
    difficulty: 'beginner',
    title: 'Harden Container Dockerfile',
    prompt: 'Pin the Node base image away from :latest and configure a non-root USER node before starting the app.',
    hint: 'Replace node:latest with node:20-alpine and add USER node before CMD.',
    language: 'Dockerfile',
    starterCode: `FROM node:latest\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --only=production\nCOPY . .\nCMD ["node", "server.js"]`,
    testCases: [
      {
        label: 'Pins Node image tag (avoids :latest)',
        regexAny: ['FROM\\s+node:\\d+'],
        forbidRegex: ['FROM\\s+node:latest'],
        detail: 'Use an explicit major version tag such as node:20-alpine for reproducible builds.',
      },
      {
        label: 'Runs container as non-root USER',
        regexAny: ['^\\s*USER\\s+(?!root\\b)\\w+'],
        detail: 'Add USER node (or another non-root user) to limit blast radius.',
      },
      {
        label: 'Preserves CMD startup instruction',
        regexAny: ['CMD\\s+\\['],
        detail: 'Keep the container start command intact.',
      },
    ],
    explanation: 'Pinning image tags prevents unexpected breaking upgrades, and running as a non-root user limits container escape risk.',
    durationMs: 45000,
  },
  {
    id: 'bc-it-2',
    topic: 'it',
    kind: 'code-fix',
    difficulty: 'intermediate',
    title: 'Remove Hardcoded CI/CD API Key',
    prompt: 'Replace the hardcoded deploy token with the GitHub Actions secret reference secrets.DEPLOY_TOKEN.',
    hint: 'Change DEPLOY_TOKEN: "sk-live-..." to DEPLOY_TOKEN: ${{ secrets.DEPLOY_TOKEN }}',
    language: 'YAML',
    starterCode: `jobs:\n  deploy:\n    runs-on: ubuntu-latest\n    steps:\n      - name: Deploy service\n        env:\n          DEPLOY_TOKEN: "sk-live-98412-prod"\n        run: npm run deploy`,
    testCases: [
      {
        label: 'Removes hardcoded token literal',
        forbidRegex: ['sk-live-'],
        detail: 'Never commit plaintext API keys or tokens into pipeline YAML files.',
      },
      {
        label: 'Injects token via secrets.DEPLOY_TOKEN',
        regexAny: ['\\$\\{\\{\\s*secrets\\.DEPLOY_TOKEN\\s*\\}\\}'],
        detail: 'Reference encrypted CI secrets at runtime using ${{ secrets.DEPLOY_TOKEN }}.',
      },
    ],
    explanation: 'Storing credentials in CI/CD secrets keeps them encrypted at rest and masked in build logs.',
    durationMs: 40000,
  },

  // ADDITIONAL BALANCED CHALLENGES (6 Beginner, 6 Intermediate, 6 Advanced)
  {
    id: 'bc-prog-5',
    topic: 'programming',
    kind: 'code-fix',
    difficulty: 'beginner',
    title: 'Guard Null Input Before Trimming',
    prompt: 'Update formatHandle so passing null or undefined returns an empty string instead of throwing a TypeError.',
    hint: 'Use optional chaining and nullish coalescing: return (raw ?? "").trim().toLowerCase();',
    language: 'TypeScript',
    starterCode: `function formatHandle(raw: string | null | undefined): string {\n  return raw.trim().toLowerCase();\n}`,
    testCases: [
      {
        label: 'Handles null/undefined safely before .trim()',
        regexAny: ['raw\\?\\.trim\\(', '\\(raw\\s*\\?\\?\\s*[\'"]{2}\\)', 'if\\s*\\(\\s*!raw\\s*\\)'],
        detail: 'Guard raw with ?., ??, or an early if (!raw) return "" check.',
      },
      {
        label: 'Trims and lowercases handle',
        regexAny: ['\\.trim\\(\\)', '\\.toLowerCase\\(\\)'],
        detail: 'Keep normalization logic intact for non-empty strings.',
      },
    ],
    explanation: 'Guarding nullable strings with optional chaining or an early return prevents runtime TypeError crashes.',
    durationMs: 40000,
  },
  {
    id: 'bc-sec-5',
    topic: 'cybersecurity',
    kind: 'cyber-patch',
    difficulty: 'beginner',
    title: 'Disable Server Fingerprinting Header',
    prompt: 'Prevent Express from advertising its framework version in the X-Powered-By response header.',
    hint: "Add app.disable('x-powered-by'); before defining routes.",
    language: 'TypeScript',
    starterCode: `const app = express();\napp.use(express.json());\n\napp.get('/api/health', (_req, res) => {\n  res.json({ ok: true });\n});`,
    testCases: [
      {
        label: "Calls app.disable('x-powered-by')",
        regexAny: ["app\\.disable\\(\\s*['\"]x-powered-by['\"]\\s*\\)"],
        detail: 'Removing X-Powered-By reduces effortless framework fingerprinting by scanners.',
      },
      {
        label: 'Keeps JSON body parser middleware',
        regexAny: ['express\\.json\\('],
        detail: 'Preserve existing API middleware.',
      },
    ],
    explanation: 'Disabling X-Powered-By removes unnecessary server metadata that helps attackers target known framework versions.',
    durationMs: 40000,
  },
  {
    id: 'bc-prog-6',
    topic: 'programming',
    kind: 'code-fix',
    difficulty: 'advanced',
    title: 'Fix Numeric Array Sort Bug',
    prompt: 'Fix sortScores so numbers sort numerically ascending instead of lexicographically (where 10 comes before 2).',
    hint: 'Pass a numeric comparator to sort: (a, b) => a - b',
    language: 'TypeScript',
    starterCode: `function sortScores(scores: number[]): number[] {\n  return [...scores].sort();\n}`,
    testCases: [
      {
        label: 'Passes numeric comparator (a, b) => a - b',
        regexAny: ['\\.sort\\(\\s*\\(\\s*a\\s*,\\s*b\\s*\\)\\s*=>\\s*a\\s*-\\s*b\\s*\\)'],
        forbidRegex: ['\\.sort\\(\\s*\\)'],
        detail: 'Default Array.prototype.sort() converts numbers to UTF-16 strings.',
      },
      {
        label: 'Does not mutate original scores array',
        regexAny: ['\\[\\s*\\.\\.\\.scores\\s*\\]', 'scores\\.slice\\('],
        detail: 'Clone the input before sorting to avoid side effects.',
      },
    ],
    explanation: 'JavaScript sorts elements as strings by default; supplying (a, b) => a - b guarantees proper ascending numeric order.',
    durationMs: 45000,
  },
  {
    id: 'bc-sec-6',
    topic: 'cybersecurity',
    kind: 'cyber-patch',
    difficulty: 'advanced',
    title: 'Use Timing-Safe Signature Compare',
    prompt: 'Replace the vulnerable === comparison on webhook HMAC signatures with crypto.timingSafeEqual to stop timing attacks.',
    hint: 'Convert both hex strings to Buffer.from(...) and compare with crypto.timingSafeEqual(expectedBuf, receivedBuf).',
    language: 'TypeScript',
    starterCode: `import crypto from 'node:crypto';\n\nfunction verifyWebhook(expectedHex: string, receivedHex: string): boolean {\n  return expectedHex === receivedHex;\n}`,
    testCases: [
      {
        label: 'Removes === string comparison',
        forbidRegex: ['expectedHex\\s*===?\\s*receivedHex'],
        detail: 'Standard equality short-circuits on the first mismatching byte, leaking timing clues.',
      },
      {
        label: 'Uses timingSafeEqual()',
        regexAny: ['timingSafeEqual\\('],
        detail: 'Compares fixed-length buffers in constant time.',
      },
      {
        label: 'Converts inputs using Buffer.from()',
        regexAny: ['Buffer\\.from\\('],
        detail: 'timingSafeEqual requires Buffer or TypedArray views.',
      },
    ],
    explanation: 'Constant-time comparison prevents attackers from guessing valid HMAC bytes one character at a time via response latency.',
    durationMs: 55000,
  },
  {
    id: 'bc-it-3',
    topic: 'it',
    kind: 'code-fix',
    difficulty: 'advanced',
    title: 'Enforce HSTS Security Header in Nginx',
    prompt: 'Add a Strict-Transport-Security header with max-age=31536000 and includeSubDomains inside the HTTPS server block.',
    hint: 'add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;',
    language: 'Nginx',
    starterCode: `server {\n  listen 443 ssl http2;\n  server_name portal.icte.edu;\n  location / {\n    proxy_pass http://app:3000;\n  }\n}`,
    testCases: [
      {
        label: 'Adds Strict-Transport-Security header',
        regexAny: ['add_header\\s+Strict-Transport-Security'],
        detail: 'Instructs browsers to only connect over HTTPS.',
      },
      {
        label: 'Sets max-age of at least 1 year (31536000)',
        regexAny: ['max-age=31536000'],
        detail: 'Long-lived HSTS prevents SSL-stripping downgrade attacks.',
      },
      {
        label: 'Includes includeSubDomains directive',
        regexAny: ['includeSubDomains'],
        detail: 'Extends HTTPS enforcement to all subdomains.',
      },
    ],
    explanation: 'Strict-Transport-Security with max-age=31536000 and includeSubDomains closes HTTPS downgrade attack windows.',
    durationMs: 50000,
  },
];

export function selectBattleChallenges(mode: MultiplayerMode, count = 3): BattleChallenge[] {
  let pool: BattleChallenge[];
  if (mode === 'cybersecurity') {
    pool = BATTLE_CHALLENGES.filter((c) => c.topic === 'cybersecurity');
  } else if (mode === 'programming') {
    pool = BATTLE_CHALLENGES.filter((c) => c.topic === 'programming');
  } else if (mode === 'database') {
    pool = BATTLE_CHALLENGES.filter((c) => c.topic === 'database');
  } else {
    // Mixed arena guarantees one Cybersecurity, one Programming, and one SQL duel!
    const sec = BATTLE_CHALLENGES.filter((c) => c.topic === 'cybersecurity').sort(() => Math.random() - 0.5)[0];
    const prog = BATTLE_CHALLENGES.filter((c) => c.topic === 'programming').sort(() => Math.random() - 0.5)[0];
    const db = BATTLE_CHALLENGES.filter((c) => c.topic === 'database').sort(() => Math.random() - 0.5)[0];
    return [sec, prog, db].filter(Boolean);
  }
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}
