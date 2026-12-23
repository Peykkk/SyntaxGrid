export type SqlRow = Record<string, string | number>;

export interface SqlTable {
  name: string;
  columns: string[];
  rows: SqlRow[];
}

export interface SqlChallenge {
  id: string;
  title: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  prompt: string;
  hint: string;
  starterSql: string;
  expectedSql: string;
}

export interface SqlQueryResult {
  ok: boolean;
  columns: string[];
  rows: SqlRow[];
  error?: string;
}

export const LAB_TABLES: SqlTable[] = [
  {
    name: 'students',
    columns: ['id', 'name', 'department', 'year', 'gpa'],
    rows: [
      { id: 1, name: 'Maya Lin', department: 'Cybersecurity', year: 3, gpa: 3.9 },
      { id: 2, name: 'Devon Brooks', department: 'Software', year: 2, gpa: 3.4 },
      { id: 3, name: 'Sora Sato', department: 'Cybersecurity', year: 4, gpa: 3.8 },
      { id: 4, name: 'Liam Ortiz', department: 'Networking', year: 1, gpa: 3.1 },
      { id: 5, name: 'Priya Nair', department: 'Software', year: 4, gpa: 3.95 },
      { id: 6, name: 'Noah Kim', department: 'Data Science', year: 3, gpa: 3.6 },
    ],
  },
  {
    name: 'enrollments',
    columns: ['student_id', 'course_code', 'grade'],
    rows: [
      { student_id: 1, course_code: 'SEC301', grade: 96 },
      { student_id: 1, course_code: 'DB210', grade: 92 },
      { student_id: 2, course_code: 'CS204', grade: 84 },
      { student_id: 3, course_code: 'SEC301', grade: 94 },
      { student_id: 4, course_code: 'NET101', grade: 79 },
      { student_id: 5, course_code: 'DB210', grade: 98 },
      { student_id: 6, course_code: 'DB210', grade: 89 },
    ],
  },
];

export const SQL_CHALLENGES: SqlChallenge[] = [
  {
    id: 'sql-lab-1',
    title: 'Filter High-GPA Students',
    difficulty: 'beginner',
    prompt: 'Select name, department, and gpa from students where gpa >= 3.6, ordered by gpa descending.',
    hint: 'SELECT name, department, gpa FROM students WHERE gpa >= 3.6 ORDER BY gpa DESC;',
    starterSql: 'SELECT name, department, gpa\nFROM students\nWHERE gpa >= 3.0;',
    expectedSql: 'SELECT name, department, gpa FROM students WHERE gpa >= 3.6 ORDER BY gpa DESC;',
  },
  {
    id: 'sql-lab-2',
    title: 'Count Students per Department',
    difficulty: 'intermediate',
    prompt: 'Group rows in students by department and display department and COUNT(*) AS total, ordered by total descending.',
    hint: 'SELECT department, COUNT(*) AS total FROM students GROUP BY department ORDER BY total DESC;',
    starterSql: 'SELECT department, COUNT(*) AS total\nFROM students\nGROUP BY department;',
    expectedSql: 'SELECT department, COUNT(*) AS total FROM students GROUP BY department ORDER BY total DESC;',
  },
  {
    id: 'sql-lab-3',
    title: 'Join Database Course Enrollments',
    difficulty: 'advanced',
    prompt: "Join students and enrollments on students.id = enrollments.student_id to show name and grade for course_code = 'DB210', ordered by grade descending.",
    hint: "SELECT name, grade FROM students INNER JOIN enrollments ON students.id = enrollments.student_id WHERE course_code = 'DB210' ORDER BY grade DESC;",
    starterSql: 'SELECT name, grade\nFROM students\nINNER JOIN enrollments ON students.id = enrollments.student_id;',
    expectedSql: "SELECT name, grade FROM students INNER JOIN enrollments ON students.id = enrollments.student_id WHERE course_code = 'DB210' ORDER BY grade DESC;",
  },
];

function getTable(name: string): SqlTable | undefined {
  return LAB_TABLES.find((t) => t.name.toLowerCase() === name.toLowerCase());
}

function resolveField(row: SqlRow, fieldExpr: string): string | number | undefined {
  const cleaned = fieldExpr.trim();
  if (cleaned in row) return row[cleaned];
  const lower = cleaned.toLowerCase();
  const key = Object.keys(row).find((k) => k.toLowerCase() === lower);
  if (key) return row[key];
  // Support table.column suffix fallback
  if (cleaned.includes('.')) {
    const col = cleaned.split('.')[1]?.toLowerCase();
    const match = Object.keys(row).find((k) => k.toLowerCase() === col);
    if (match) return row[match];
  }
  return undefined;
}

function parseLiteral(raw: string): string | number {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    return trimmed.slice(1, -1);
  }
  const num = Number(trimmed);
  return Number.isNaN(num) ? trimmed : num;
}

function evaluateCondition(row: SqlRow, condition: string): boolean {
  const m = condition.trim().match(/^([\w.]+)\s*(=|!=|<>|>=|<=|>|<|LIKE)\s*(.+)$/i);
  if (!m) {
    throw new Error(`Unsupported WHERE condition: "${condition.trim()}"`);
  }
  const [, leftExpr, opRaw, rightRaw] = m;
  const left = resolveField(row, leftExpr);
  if (left === undefined) {
    throw new Error(`Unknown column in WHERE clause: "${leftExpr}"`);
  }
  const right = parseLiteral(rightRaw);
  const op = opRaw.toUpperCase();

  if (op === 'LIKE') {
    const collapsed = String(right).replace(/%+/g, '%');
    if (collapsed.length > 200) {
      throw new Error('LIKE pattern is too long.');
    }
    const pattern = collapsed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
    return new RegExp(`^${pattern}$`, 'i').test(String(left));
  }
  if (op === '=') return String(left).toLowerCase() === String(right).toLowerCase();
  if (op === '!=' || op === '<>') return String(left).toLowerCase() !== String(right).toLowerCase();

  const ln = Number(left);
  const rn = Number(right);
  if (Number.isNaN(ln) || Number.isNaN(rn)) return false;
  if (op === '>') return ln > rn;
  if (op === '<') return ln < rn;
  if (op === '>=') return ln >= rn;
  if (op === '<=') return ln <= rn;
  return false;
}

function filterWhere(rows: SqlRow[], whereClause: string): SqlRow[] {
  const orParts = whereClause.split(/\s+OR\s+/i);
  return rows.filter((row) =>
    orParts.some((orPart) => {
      const andParts = orPart.split(/\s+AND\s+/i);
      return andParts.every((cond) => evaluateCondition(row, cond));
    })
  );
}

/**
 * Deterministic, sandboxed in-browser SQL SELECT evaluator with zero eval().
 */
export function executeLabSql(rawQuery: string): SqlQueryResult {
  if (rawQuery.length > 1500) {
    return { ok: false, columns: [], rows: [], error: 'Query is too long (maximum 1,500 characters).' };
  }
  const sql = rawQuery.trim().replace(/;+\s*$/, '').replace(/\s+/g, ' ');
  if (!sql) {
    return { ok: false, columns: [], rows: [], error: 'Enter a SELECT query to run.' };
  }
  if (!/^SELECT\s+/i.test(sql)) {
    return { ok: false, columns: [], rows: [], error: 'Only read-only SELECT queries are permitted in this lab.' };
  }
  if (/;\s*\S/.test(rawQuery.trim())) {
    return { ok: false, columns: [], rows: [], error: 'Execute one SQL statement at a time.' };
  }

  try {
    const clausesMatch = sql.match(
      /^SELECT\s+(.+?)\s+FROM\s+([\w]+)(?:\s+(?:AS\s+)?([\w]+))?(?:\s+(?:INNER\s+)?JOIN\s+([\w]+)(?:\s+(?:AS\s+)?([\w]+))?\s+ON\s+([\w.]+)\s*=\s*([\w.]+))?(?:\s+WHERE\s+(.+?))?(?:\s+GROUP\s+BY\s+([\w.,\s]+?))?(?:\s+ORDER\s+BY\s+([\w.]+)(?:\s+(ASC|DESC))?)?(?:\s+LIMIT\s+(\d+))?$/i
    );

    if (!clausesMatch) {
      return {
        ok: false,
        columns: [],
        rows: [],
        error: 'Could not parse query. Supported clauses: SELECT, FROM, INNER JOIN ... ON, WHERE, GROUP BY, ORDER BY, LIMIT.',
      };
    }

    const [
      ,
      selectPart,
      fromTableName,
      fromAlias,
      joinTableName,
      joinAlias,
      joinLeft,
      joinRight,
      wherePart,
      groupByPart,
      orderByCol,
      orderDir,
      limitRaw,
    ] = clausesMatch;

    const baseTable = getTable(fromTableName);
    if (!baseTable) {
      return { ok: false, columns: [], rows: [], error: `Table "${fromTableName}" does not exist.` };
    }

    let workingRows: SqlRow[] = baseTable.rows.map((r) => {
      const prefixed: SqlRow = { ...r };
      for (const [k, v] of Object.entries(r)) {
        prefixed[`${baseTable.name}.${k}`] = v;
        if (fromAlias) prefixed[`${fromAlias}.${k}`] = v;
      }
      return prefixed;
    });

    const baseColumns = [...baseTable.columns];

    if (joinTableName && joinLeft && joinRight) {
      const rightTable = getTable(joinTableName);
      if (!rightTable) {
        return { ok: false, columns: [], rows: [], error: `Joined table "${joinTableName}" does not exist.` };
      }
      const joined: SqlRow[] = [];
      for (const lRow of workingRows) {
        for (const rRow of rightTable.rows) {
          const combined: SqlRow = { ...lRow };
          for (const [k, v] of Object.entries(rRow)) {
            if (!(k in combined)) combined[k] = v;
            combined[`${rightTable.name}.${k}`] = v;
            if (joinAlias) combined[`${joinAlias}.${k}`] = v;
          }
          const lv = resolveField(combined, joinLeft);
          const rv = resolveField(combined, joinRight);
          if (lv !== undefined && rv !== undefined && String(lv) === String(rv)) {
            joined.push(combined);
          }
        }
      }
      workingRows = joined;
      for (const col of rightTable.columns) {
        if (!baseColumns.includes(col)) baseColumns.push(col);
      }
    }

    if (wherePart) {
      workingRows = filterWhere(workingRows, wherePart);
    }

    const selectTokens = selectPart.split(',').map((t) => t.trim()).filter(Boolean);
    const hasAggregate = selectTokens.some((t) => /^(COUNT|AVG)\s*\(/i.test(t));

    let outColumns: string[] = [];
    let outRows: SqlRow[] = [];

    if (groupByPart || hasAggregate) {
      const groupCols = groupByPart
        ? groupByPart.split(',').map((g) => g.trim()).filter(Boolean)
        : [];
      const groups = new Map<string, SqlRow[]>();

      for (const row of workingRows) {
        const key = groupCols.map((g) => String(resolveField(row, g) ?? '')).join('||');
        const list = groups.get(key) ?? [];
        list.push(row);
        groups.set(key, list);
      }

      if (groups.size === 0 && groupCols.length === 0) {
        groups.set('__all__', []);
      }

      const specs = selectTokens.map((token) => {
        const aliasMatch = token.match(/^(.+?)\s+AS\s+([\w]+)$/i);
        const expr = aliasMatch ? aliasMatch[1].trim() : token;
        const label = aliasMatch ? aliasMatch[2].trim() : expr;
        return { expr, label };
      });
      outColumns = specs.map((s) => s.label);

      for (const groupRows of groups.values()) {
        const record: SqlRow = {};
        for (const spec of specs) {
          const countMatch = spec.expr.match(/^COUNT\(\s*(\*|[\w.]+)\s*\)$/i);
          const avgMatch = spec.expr.match(/^AVG\(\s*([\w.]+)\s*\)$/i);
          if (countMatch) {
            record[spec.label] = groupRows.length;
          } else if (avgMatch) {
            const col = avgMatch[1];
            const nums = groupRows.map((r) => Number(resolveField(r, col))).filter((n) => !Number.isNaN(n));
            record[spec.label] = nums.length
              ? Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2))
              : 0;
          } else {
            const sample = groupRows[0];
            record[spec.label] = sample ? (resolveField(sample, spec.expr) ?? '') : '';
          }
        }
        outRows.push(record);
      }
    } else {
      const specs =
        selectTokens.length === 1 && selectTokens[0] === '*'
          ? baseColumns.map((c) => ({ expr: c, label: c }))
          : selectTokens.map((token) => {
              const aliasMatch = token.match(/^(.+?)\s+AS\s+([\w]+)$/i);
              const expr = aliasMatch ? aliasMatch[1].trim() : token;
              const rawLabel = aliasMatch ? aliasMatch[2].trim() : expr.includes('.') ? expr.split('.')[1] : expr;
              return { expr, label: rawLabel };
            });

      outColumns = specs.map((s) => s.label);
      outRows = workingRows.map((row) => {
        const projected: SqlRow = {};
        for (const spec of specs) {
          const val = resolveField(row, spec.expr);
          if (val === undefined) {
            throw new Error(`Unknown column "${spec.expr}".`);
          }
          projected[spec.label] = val;
        }
        return projected;
      });
    }

    if (orderByCol) {
      const dir = (orderDir ?? 'ASC').toUpperCase() === 'DESC' ? -1 : 1;
      outRows.sort((a, b) => {
        const av = resolveField(a, orderByCol) ?? resolveField(workingRows[0] ?? {}, orderByCol) ?? '';
        const bv = resolveField(b, orderByCol) ?? '';
        const an = Number(av);
        const bn = Number(bv);
        if (!Number.isNaN(an) && !Number.isNaN(bn)) return (an - bn) * dir;
        return String(av).localeCompare(String(bv)) * dir;
      });
    }

    if (limitRaw) {
      const lim = Math.max(0, Math.min(50, Number(limitRaw)));
      outRows = outRows.slice(0, lim);
    }

    return { ok: true, columns: outColumns, rows: outRows };
  } catch (err) {
    return {
      ok: false,
      columns: [],
      rows: [],
      error: err instanceof Error ? err.message : 'Query execution error.',
    };
  }
}

export function compareSqlResults(actual: SqlQueryResult, expected: SqlQueryResult): boolean {
  if (!actual.ok || !expected.ok) return false;
  if (actual.rows.length !== expected.rows.length) return false;
  if (actual.columns.length !== expected.columns.length) return false;
  const norm = (r: SqlRow, cols: string[]) => cols.map((c) => String(r[c] ?? '').toLowerCase()).join('|');
  for (let i = 0; i < expected.rows.length; i++) {
    if (norm(actual.rows[i], actual.columns) !== norm(expected.rows[i], expected.columns)) {
      return false;
    }
  }
  return true;
}
