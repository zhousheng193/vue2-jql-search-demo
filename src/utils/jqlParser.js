import { CURRENT_USER, OPERATOR_META } from '../data/mockIssues.js';

/**
 * 判断字符是否为空白字符
 * @param {string} ch - 单个字符
 * @returns {boolean} 是否为空白
 */
function isWhitespace(ch) {
  return /\s/.test(ch);
}

/**
 * 判断字符是否可作为标识符或未加引号值的一部分
 * @param {string} ch - 单个字符
 * @returns {boolean} 是否合法
 */
function isWordChar(ch) {
  return !isWhitespace(ch) && !['(', ')', ',', '=', '!', '<', '>', '~', '"', "'"].includes(ch);
}

/**
 * 解析相对日期或日期函数为时间戳（毫秒，按当天 00:00:00 对齐）
 * @param {string} rawValue - 原始值，如 '-7d'、'startOfDay()' 或 '2026-12-01'
 * @returns {number|null} 时间戳，无法解析时返回 null
 */
export function resolveDateTimestamp(rawValue) {
  if (rawValue === null || rawValue === undefined) return null;
  const val = String(rawValue).trim();

  if (/^startOfDay\(\)$/i.test(val)) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  }

  const relMatch = val.match(/^(-?\d+)([dDwWmM])$/);
  if (relMatch) {
    const amount = parseInt(relMatch[1], 10);
    const unit = relMatch[2].toLowerCase();
    const now = new Date();
    const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (unit === 'd') {
      base.setDate(base.getDate() + amount);
    } else if (unit === 'w') {
      base.setDate(base.getDate() + amount * 7);
    } else if (unit === 'm') {
      base.setMonth(base.getMonth() + amount);
    }
    return base.getTime();
  }

  // 标准 YYYY-MM-DD 格式
  const isoMatch = val.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return new Date(
      parseInt(isoMatch[1], 10),
      parseInt(isoMatch[2], 10) - 1,
      parseInt(isoMatch[3], 10)
    ).getTime();
  }

  const parsed = Date.parse(val);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * 对 JQL 字符串进行词法分析，生成 Token 列表
 * @param {string} input - JQL 原始输入字符串
 * @returns {{ tokens: Array<Object>, error: Object|null }} 词法分析结果
 */
export function tokenizeJql(input) {
  const tokens = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];

    if (isWhitespace(ch)) {
      i++;
      continue;
    }

    // 括号与逗号
    if (ch === '(') {
      tokens.push({ type: 'LPAREN', value: '(', start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN', value: ')', start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'COMMA', value: ',', start: i, end: i + 1 });
      i++;
      continue;
    }

    // 双字符操作符
    const twoChar = input.slice(i, i + 2);
    if (['!=', '>=', '<=', '!~'].includes(twoChar)) {
      tokens.push({ type: 'OP', value: twoChar, start: i, end: i + 2 });
      i += 2;
      continue;
    }

    // 单字符操作符
    if (['=', '>', '<', '~'].includes(ch)) {
      tokens.push({ type: 'OP', value: ch, start: i, end: i + 1 });
      i++;
      continue;
    }

    // 引号字符串
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const start = i;
      i++;
      let str = '';
      let closed = false;
      while (i < len) {
        if (input[i] === '\\' && i + 1 < len) {
          str += input[i + 1];
          i += 2;
          continue;
        }
        if (input[i] === quote) {
          closed = true;
          i++;
          break;
        }
        str += input[i];
        i++;
      }
      if (!closed) {
        return {
          tokens,
          error: {
            message: `字符串引号未闭合（缺少 ${quote}）`,
            start,
            end: i
          }
        };
      }
      tokens.push({ type: 'STRING', value: str, raw: input.slice(start, i), start, end: i });
      continue;
    }

    // 单词 / 标识符 / 函数调用 / 数字 / 相对日期
    if (isWordChar(ch)) {
      const start = i;
      while (i < len && isWordChar(input[i])) {
        i++;
      }
      // 如果紧跟着 ()，例如 currentUser() 或 startOfDay()，合并为函数 Token
      if (input.slice(i, i + 2) === '()') {
        i += 2;
        const word = input.slice(start, i);
        tokens.push({ type: 'FUNC', value: word, start, end: i });
        continue;
      }
      const word = input.slice(start, i);
      const upper = word.toUpperCase();
      if (upper === 'AND' || upper === 'OR') {
        tokens.push({ type: 'LOGIC', value: upper, start, end: i });
      } else if (upper === 'IN') {
        tokens.push({ type: 'IN', value: 'IN', start, end: i });
      } else if (upper === 'NOT') {
        tokens.push({ type: 'NOT', value: 'NOT', start, end: i });
      } else if (upper === 'IS') {
        tokens.push({ type: 'IS', value: 'IS', start, end: i });
      } else if (upper === 'EMPTY' || upper === 'NULL') {
        tokens.push({ type: 'EMPTY', value: 'EMPTY', start, end: i });
      } else if (upper === 'ORDER') {
        tokens.push({ type: 'ORDER', value: 'ORDER', start, end: i });
      } else if (upper === 'BY') {
        tokens.push({ type: 'BY', value: 'BY', start, end: i });
      } else if (upper === 'ASC' || upper === 'DESC') {
        tokens.push({ type: 'DIR', value: upper, start, end: i });
      } else {
        tokens.push({ type: 'WORD', value: word, start, end: i });
      }
      continue;
    }

    return {
      tokens,
      error: {
        message: `无法识别的字符 "${ch}"`,
        start: i,
        end: i + 1
      }
    };
  }

  return { tokens, error: null };
}

/**
 * 解析 JQL 查询语句为抽象语法树 (AST) 与排序规则
 * @param {string} input - JQL 查询字符串
 * @param {Array<Object>} fieldSchemas - 字段元数据配置列表
 * @returns {{ valid: boolean, ast: Object|null, orderBy: Array<Object>, error: Object|null, tokens: Array<Object> }} 解析结果
 */
export function parseJql(input, fieldSchemas = []) {
  const trimmed = (input || '').trim();
  if (!trimmed) {
    return { valid: true, ast: null, orderBy: [], error: null, tokens: [] };
  }

  const lexResult = tokenizeJql(trimmed);
  if (lexResult.error) {
    return {
      valid: false,
      ast: null,
      orderBy: [],
      error: lexResult.error,
      tokens: lexResult.tokens
    };
  }

  const tokens = lexResult.tokens;
  if (tokens.length === 0) {
    return { valid: true, ast: null, orderBy: [], error: null, tokens: [] };
  }

  // 若整段输入不包含任何操作符/逻辑/括号/ORDER关键字，则视为全文模糊检索关键词
  const hasSyntaxToken = tokens.some((t) =>
    ['OP', 'IN', 'NOT', 'IS', 'LOGIC', 'LPAREN', 'RPAREN', 'ORDER'].includes(t.type)
  );
  if (!hasSyntaxToken) {
    const textValue = tokens.map((t) => t.value).join(' ');
    return {
      valid: true,
      ast: { type: 'FULLTEXT', value: textValue },
      orderBy: [],
      error: null,
      tokens
    };
  }

  const schemaMap = {};
  fieldSchemas.forEach((s) => {
    schemaMap[s.key.toLowerCase()] = s;
  });

  let pos = 0;

  /**
   * 获取当前指针指向的 Token
   * @returns {Object|null} 当前 Token
   */
  function peek() {
    return pos < tokens.length ? tokens[pos] : null;
  }

  /**
   * 消费当前 Token 并前进一位
   * @returns {Object|null} 被消费的 Token
   */
  function consume() {
    return pos < tokens.length ? tokens[pos++] : null;
  }

  /**
   * 构造语法错误对象
   * @param {string} message - 错误提示文案
   * @param {Object|null} token - 出错位置对应的 Token
   * @returns {Error} 带位置信息的错误对象
   */
  function syntaxError(message, token) {
    const err = new Error(message);
    err.posInfo = token
      ? { start: token.start, end: token.end }
      : { start: Math.max(0, trimmed.length - 1), end: trimmed.length };
    return err;
  }

  /**
   * 解析单个值（字符串、单词或函数）
   * @returns {string} 解析后的值文本
   */
  function parseValueToken() {
    const tok = peek();
    if (!tok) {
      throw syntaxError('此处缺少查询值', null);
    }
    if (['STRING', 'WORD', 'FUNC', 'DIR', 'EMPTY'].includes(tok.type)) {
      consume();
      return tok.value;
    }
    throw syntaxError(`期望查询值，但遇到了 "${tok.value}"`, tok);
  }

  /**
   * 解析单个原子条件或括号表达式
   * @returns {Object} AST 节点
   */
  function parsePrimary() {
    const tok = peek();
    if (!tok) {
      throw syntaxError('表达式不完整，期望条件或 "("', null);
    }

    // 括号分组
    if (tok.type === 'LPAREN') {
      consume();
      const inner = parseOr();
      const closeTok = peek();
      if (!closeTok || closeTok.type !== 'RPAREN') {
        throw syntaxError('缺少闭合括号 ")"', closeTok);
      }
      consume();
      return { type: 'GROUP', child: inner };
    }

    // 字段名
    if (tok.type !== 'WORD' && tok.type !== 'STRING') {
      throw syntaxError(`期望字段名，但遇到了 "${tok.value}"`, tok);
    }
    consume();
    const rawField = tok.value;
    const matchedSchema = schemaMap[rawField.toLowerCase()];
    if (fieldSchemas.length > 0 && !matchedSchema) {
      throw syntaxError(`未知字段 "${rawField}"`, tok);
    }
    const fieldKey = matchedSchema ? matchedSchema.key : rawField;

    // 操作符
    const opTok = peek();
    if (!opTok) {
      throw syntaxError(`字段 "${fieldKey}" 后缺少操作符（如 =, !=, IN, ~）`, tok);
    }

    // IS EMPTY / IS NOT EMPTY
    if (opTok.type === 'IS') {
      consume();
      let operator = 'IS EMPTY';
      const nextTok = peek();
      if (nextTok && nextTok.type === 'NOT') {
        consume();
        operator = 'IS NOT EMPTY';
      }
      const emptyTok = peek();
      if (!emptyTok || emptyTok.type !== 'EMPTY') {
        throw syntaxError(`"${operator === 'IS EMPTY' ? 'IS' : 'IS NOT'}" 后必须跟 EMPTY 或 NULL`, emptyTok);
      }
      consume();
      validateOperatorForField(matchedSchema, operator, opTok);
      return { type: 'CONDITION', field: fieldKey, operator, values: [] };
    }

    // NOT IN (...)
    if (opTok.type === 'NOT') {
      consume();
      const inTok = peek();
      if (!inTok || inTok.type !== 'IN') {
        throw syntaxError('"NOT" 后期望 "IN"', inTok);
      }
      consume();
      validateOperatorForField(matchedSchema, 'NOT IN', opTok);
      const values = parseInList();
      return { type: 'CONDITION', field: fieldKey, operator: 'NOT IN', values };
    }

    // IN (...)
    if (opTok.type === 'IN') {
      consume();
      validateOperatorForField(matchedSchema, 'IN', opTok);
      const values = parseInList();
      return { type: 'CONDITION', field: fieldKey, operator: 'IN', values };
    }

    // 常规二元操作符 =, !=, >, >=, <, <=, ~, !~
    if (opTok.type === 'OP') {
      consume();
      validateOperatorForField(matchedSchema, opTok.value, opTok);
      const val = parseValueToken();
      return { type: 'CONDITION', field: fieldKey, operator: opTok.value, values: [val] };
    }

    throw syntaxError(`字段 "${fieldKey}" 后的 "${opTok.value}" 不是合法操作符`, opTok);
  }

  /**
   * 校验操作符是否被字段元数据允许
   * @param {Object|undefined} schema - 字段元数据
   * @param {string} operator - 操作符
   * @param {Object} opTok - 操作符 Token
   */
  function validateOperatorForField(schema, operator, opTok) {
    if (schema && Array.isArray(schema.operators) && !schema.operators.includes(operator)) {
      throw syntaxError(
        `字段 "${schema.label || schema.key}" 不支持操作符 "${operator}"`,
        opTok
      );
    }
  }

  /**
   * 解析 IN / NOT IN 后的括号值列表 ("a", "b")
   * @returns {Array<string>} 值数组
   */
  function parseInList() {
    const openTok = peek();
    if (!openTok || openTok.type !== 'LPAREN') {
      throw syntaxError('IN / NOT IN 后必须使用 "(" 包裹值列表', openTok);
    }
    consume();
    const values = [];
    const firstTok = peek();
    if (firstTok && firstTok.type === 'RPAREN') {
      throw syntaxError('IN 列表不能为空', firstTok);
    }
    while (true) {
      values.push(parseValueToken());
      const next = peek();
      if (!next) {
        throw syntaxError('IN 列表缺少闭合括号 ")"', null);
      }
      if (next.type === 'COMMA') {
        consume();
        continue;
      }
      if (next.type === 'RPAREN') {
        consume();
        break;
      }
      throw syntaxError(`IN 列表中期望 "," 或 ")"，但遇到了 "${next.value}"`, next);
    }
    return values;
  }

  /**
   * 解析 AND 逻辑表达式
   * @returns {Object} AST 节点
   */
  function parseAnd() {
    let left = parsePrimary();
    while (peek() && peek().type === 'LOGIC' && peek().value === 'AND') {
      consume();
      const right = parsePrimary();
      left = { type: 'LOGIC', operator: 'AND', left, right };
    }
    return left;
  }

  /**
   * 解析 OR 逻辑表达式
   * @returns {Object} AST 节点
   */
  function parseOr() {
    let left = parseAnd();
    while (peek() && peek().type === 'LOGIC' && peek().value === 'OR') {
      consume();
      const right = parseAnd();
      left = { type: 'LOGIC', operator: 'OR', left, right };
    }
    return left;
  }

  /**
   * 解析 ORDER BY 排序子句
   * @returns {Array<{ field: string, direction: 'ASC'|'DESC' }>} 排序字段数组
   */
  function parseOrderBy() {
    const orderBy = [];
    const orderTok = peek();
    if (!orderTok || orderTok.type !== 'ORDER') {
      return orderBy;
    }
    consume();
    const byTok = peek();
    if (!byTok || byTok.type !== 'BY') {
      throw syntaxError('"ORDER" 后必须跟 "BY"', byTok);
    }
    consume();

    while (true) {
      const fieldTok = peek();
      if (!fieldTok || fieldTok.type !== 'WORD') {
        throw syntaxError('ORDER BY 后期望排序字段名', fieldTok);
      }
      consume();
      const matchedSchema = schemaMap[fieldTok.value.toLowerCase()];
      if (fieldSchemas.length > 0 && !matchedSchema) {
        throw syntaxError(`未知排序字段 "${fieldTok.value}"`, fieldTok);
      }
      if (matchedSchema && matchedSchema.sortable === false) {
        throw syntaxError(`字段 "${matchedSchema.label || matchedSchema.key}" 不支持排序`, fieldTok);
      }
      const fieldKey = matchedSchema ? matchedSchema.key : fieldTok.value;
      let direction = 'ASC';
      const dirTok = peek();
      if (dirTok && dirTok.type === 'DIR') {
        consume();
        direction = dirTok.value;
      }
      orderBy.push({ field: fieldKey, direction });

      const commaTok = peek();
      if (commaTok && commaTok.type === 'COMMA') {
        consume();
        continue;
      }
      break;
    }
    return orderBy;
  }

  try {
    let ast = null;
    if (peek() && peek().type !== 'ORDER') {
      ast = parseOr();
    }
    const orderBy = parseOrderBy();

    if (peek()) {
      const extra = peek();
      throw syntaxError(`意外的多余语法 "${extra.value}"`, extra);
    }

    return {
      valid: true,
      ast,
      orderBy,
      error: null,
      tokens
    };
  } catch (err) {
    return {
      valid: false,
      ast: null,
      orderBy: [],
      error: {
        message: err.message,
        ...(err.posInfo || { start: 0, end: trimmed.length })
      },
      tokens
    };
  }
}

/**
 * 格式化单个值用于生成标准 JQL 文本
 * @param {string} val - 原始值
 * @returns {string} 格式化后的 JQL 值字符串
 */
export function formatJqlValue(val) {
  const str = String(val);
  // 函数、纯数字、相对日期无需加引号
  if (/^[a-zA-Z_]\w*\(\)$/.test(str) || /^-?\d+(\.\d+)?$/.test(str) || /^-?\d+[dDwWmM]$/.test(str)) {
    return str;
  }
  return `"${str.replace(/"/g, '\\"')}"`;
}

/**
 * 将可视化条件列表与排序规则序列化为标准 JQL 字符串
 * @param {Array<Object>} conditions - 可视化条件数组
 * @param {Array<Object>} orderBy - 排序规则数组
 * @returns {string} 生成的 JQL 字符串
 */
export function visualConditionsToJql(conditions = [], orderBy = []) {
  const parts = [];
  let prevWasLeftParen = false;

  conditions.forEach((cond) => {
    if (cond.type === 'LPAREN') {
      if (parts.length > 0 && !prevWasLeftParen) {
        parts.push(cond.logic === 'OR' ? 'OR' : 'AND');
      }
      parts.push('(');
      prevWasLeftParen = true;
      return;
    }

    if (cond.type === 'RPAREN') {
      parts.push(')');
      prevWasLeftParen = false;
      return;
    }

    let expr = '';
    if (cond.type === 'FULLTEXT') {
      expr = cond.values && cond.values[0] ? cond.values[0] : '';
    } else if (cond.operator === 'IS EMPTY' || cond.operator === 'IS NOT EMPTY') {
      expr = `${cond.field} ${cond.operator}`;
    } else if (cond.operator === 'IN' || cond.operator === 'NOT IN') {
      const vals = (cond.values || []).map(formatJqlValue).join(', ');
      expr = `${cond.field} ${cond.operator} (${vals})`;
    } else {
      const val = cond.values && cond.values.length > 0 ? formatJqlValue(cond.values[0]) : '""';
      expr = `${cond.field} ${cond.operator} ${val}`;
    }
    if (!expr) return;
    if (parts.length > 0 && !prevWasLeftParen) {
      parts.push(cond.logic === 'OR' ? 'OR' : 'AND');
    }
    parts.push(expr);
    prevWasLeftParen = false;
  });

  // 清理括号内侧多余空格，使生成的 JQL 更紧凑规范
  let jql = parts.join(' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
  if (orderBy && orderBy.length > 0) {
    const orderClause = orderBy.map((o) => `${o.field} ${o.direction || 'ASC'}`).join(', ');
    jql = jql ? `${jql} ORDER BY ${orderClause}` : `ORDER BY ${orderClause}`;
  }
  return jql;
}

/**
 * 将 AST 无损转换为可视化条件胶囊数组（支持括号分组与双模式全量同步）
 * @param {Object|null} ast - 语法树根节点
 * @returns {{ simple: boolean, conditions: Array<Object> }} 转换结果
 */
export function astToVisualConditions(ast) {
  if (!ast) {
    return { simple: true, conditions: [] };
  }

  const conditions = [];

  /**
   * 递归遍历 AST 节点并提取可视化胶囊序列
   * @param {Object} node - 当前 AST 节点
   * @param {'AND'|'OR'} incomingLogic - 连接当前节点的逻辑符
   */
  function walk(node, incomingLogic) {
    if (!node) return;
    if (node.type === 'FULLTEXT') {
      conditions.push({
        id: `cond_${conditions.length}_${Date.now()}`,
        type: 'FULLTEXT',
        logic: incomingLogic,
        field: '__fulltext__',
        operator: '~',
        values: [node.value]
      });
      return;
    }
    if (node.type === 'CONDITION') {
      conditions.push({
        id: `cond_${conditions.length}_${Date.now()}`,
        type: 'CONDITION',
        logic: incomingLogic,
        field: node.field,
        operator: node.operator,
        values: [...(node.values || [])]
      });
      return;
    }
    if (node.type === 'LOGIC') {
      walk(node.left, incomingLogic);
      walk(node.right, node.operator);
      return;
    }
    if (node.type === 'GROUP') {
      conditions.push({
        id: `lparen_${conditions.length}_${Date.now()}`,
        type: 'LPAREN',
        logic: incomingLogic
      });
      walk(node.child, 'AND');
      conditions.push({
        id: `rparen_${conditions.length}_${Date.now()}`,
        type: 'RPAREN',
        logic: 'AND'
      });
    }
  }

  walk(ast, 'AND');
  return { simple: true, conditions };
}

/**
 * 解析查询值中的动态函数（如 currentUser()）
 * @param {string} val - 原始查询值
 * @param {string} currentUser - 当前登录用户名
 * @returns {string} 解析后的实际比较值
 */
function resolveRuntimeValue(val, currentUser) {
  if (typeof val === 'string' && /^currentUser\(\)$/i.test(val.trim())) {
    return currentUser;
  }
  return val;
}

/**
 * 对单条数据记录评估是否满足 AST 条件
 * @param {Object} item - 单条业务数据
 * @param {Object|null} ast - 语法树
 * @param {Object} schemaMap - 字段元数据映射表
 * @param {string} currentUser - 当前登录用户
 * @returns {boolean} 是否匹配
 */
export function evaluateAst(item, ast, schemaMap, currentUser = CURRENT_USER) {
  if (!ast) return true;

  if (ast.type === 'GROUP') {
    return evaluateAst(item, ast.child, schemaMap, currentUser);
  }

  if (ast.type === 'LOGIC') {
    const leftRes = evaluateAst(item, ast.left, schemaMap, currentUser);
    if (ast.operator === 'AND') {
      return leftRes && evaluateAst(item, ast.right, schemaMap, currentUser);
    }
    return leftRes || evaluateAst(item, ast.right, schemaMap, currentUser);
  }

  if (ast.type === 'FULLTEXT') {
    const kw = String(ast.value || '').toLowerCase();
    return (
      String(item.key || '').toLowerCase().includes(kw) ||
      String(item.summary || '').toLowerCase().includes(kw) ||
      String(item.assignee || '').toLowerCase().includes(kw) ||
      (Array.isArray(item.labels) && item.labels.some((l) => String(l).toLowerCase().includes(kw)))
    );
  }

  if (ast.type === 'CONDITION') {
    const schema = schemaMap[ast.field] || {};
    const rawItemVal = item[ast.field];
    const op = ast.operator;

    if (op === 'IS EMPTY') {
      if (Array.isArray(rawItemVal)) return rawItemVal.length === 0;
      return rawItemVal === null || rawItemVal === undefined || String(rawItemVal).trim() === '';
    }
    if (op === 'IS NOT EMPTY') {
      if (Array.isArray(rawItemVal)) return rawItemVal.length > 0;
      return rawItemVal !== null && rawItemVal !== undefined && String(rawItemVal).trim() !== '';
    }

    const queryValues = (ast.values || []).map((v) => resolveRuntimeValue(v, currentUser));

    // 数组类型字段（如 labels）
    if (Array.isArray(rawItemVal)) {
      const lowerList = rawItemVal.map((x) => String(x).toLowerCase());
      if (op === '=') {
        return lowerList.includes(String(queryValues[0]).toLowerCase());
      }
      if (op === '!=') {
        return !lowerList.includes(String(queryValues[0]).toLowerCase());
      }
      if (op === 'IN') {
        return queryValues.some((qv) => lowerList.includes(String(qv).toLowerCase()));
      }
      if (op === 'NOT IN') {
        return queryValues.every((qv) => !lowerList.includes(String(qv).toLowerCase()));
      }
      return false;
    }

    // 日期类型字段
    if (schema.type === 'date') {
      const itemTs = resolveDateTimestamp(rawItemVal);
      const targetTs = resolveDateTimestamp(queryValues[0]);
      if (itemTs === null || targetTs === null) return false;
      if (op === '=') return itemTs === targetTs;
      if (op === '>=') return itemTs >= targetTs;
      if (op === '>') return itemTs > targetTs;
      if (op === '<=') return itemTs <= targetTs;
      if (op === '<') return itemTs < targetTs;
      return false;
    }

    // 带等级权重排序的枚举字段（如 priority）或数值字段
    if (schema.type === 'number' || schema.orderRank) {
      const getNum = (v) => (schema.orderRank ? schema.orderRank[v] ?? 0 : Number(v));
      const itemNum = getNum(rawItemVal);
      if (['>', '>=', '<', '<='].includes(op)) {
        const targetNum = getNum(queryValues[0]);
        if (op === '>') return itemNum > targetNum;
        if (op === '>=') return itemNum >= targetNum;
        if (op === '<') return itemNum < targetNum;
        if (op === '<=') return itemNum <= targetNum;
      }
    }

    const itemStr = rawItemVal === null || rawItemVal === undefined ? '' : String(rawItemVal);
    const itemLower = itemStr.toLowerCase();

    if (op === '=') {
      return itemLower === String(queryValues[0]).toLowerCase();
    }
    if (op === '!=') {
      return itemLower !== String(queryValues[0]).toLowerCase();
    }
    if (op === '~') {
      return itemLower.includes(String(queryValues[0]).toLowerCase());
    }
    if (op === '!~') {
      return !itemLower.includes(String(queryValues[0]).toLowerCase());
    }
    if (op === 'IN') {
      return queryValues.some((qv) => itemLower === String(qv).toLowerCase());
    }
    if (op === 'NOT IN') {
      return queryValues.every((qv) => itemLower !== String(qv).toLowerCase());
    }
  }

  return true;
}

/**
 * 使用解析后的 AST 与 ORDER BY 对数据集进行过滤与排序
 * @param {Array<Object>} dataList - 原始数据列表
 * @param {Object|null} ast - AST 语法树
 * @param {Array<Object>} orderBy - 排序规则
 * @param {Array<Object>} fieldSchemas - 字段元数据
 * @param {string} currentUser - 当前登录用户
 * @returns {Array<Object>} 过滤并排序后的新数组
 */
export function filterAndSortData(dataList, ast, orderBy = [], fieldSchemas = [], currentUser = CURRENT_USER) {
  const schemaMap = {};
  fieldSchemas.forEach((s) => {
    schemaMap[s.key] = s;
  });

  const filtered = dataList.filter((item) => evaluateAst(item, ast, schemaMap, currentUser));
  if (!orderBy || orderBy.length === 0) {
    return filtered;
  }

  return [...filtered].sort((a, b) => {
    for (let i = 0; i < orderBy.length; i++) {
      const { field, direction } = orderBy[i];
      const schema = schemaMap[field] || {};
      const factor = direction === 'DESC' ? -1 : 1;
      const valA = a[field];
      const valB = b[field];

      if (schema.orderRank) {
        const rA = schema.orderRank[valA] ?? 0;
        const rB = schema.orderRank[valB] ?? 0;
        if (rA !== rB) return (rA - rB) * factor;
      } else if (schema.type === 'number') {
        const nA = Number(valA) || 0;
        const nB = Number(valB) || 0;
        if (nA !== nB) return (nA - nB) * factor;
      } else {
        const sA = String(valA || '');
        const sB = String(valB || '');
        const cmp = sA.localeCompare(sB, 'zh-CN');
        if (cmp !== 0) return cmp * factor;
      }
    }
    return 0;
  });
}

/**
 * 分析 JQL 源码输入框光标所在位置的上下文，生成智能自动补全建议
 * @param {string} input - 当前输入全文
 * @param {number} cursorPos - 光标位置索引
 * @param {Array<Object>} fieldSchemas - 字段元数据
 * @returns {{ stage: string, prefix: string, replaceStart: number, replaceEnd: number, suggestions: Array<Object> }} 补全上下文
 */
export function getJqlAutocompleteContext(input, cursorPos, fieldSchemas = []) {
  const beforeCursor = input.slice(0, cursorPos);
  const { tokens } = tokenizeJql(beforeCursor);

  // 判断光标是否紧贴着最后一个 token（正在输入中）
  const lastTok = tokens.length > 0 ? tokens[tokens.length - 1] : null;
  const isTypingToken = lastTok && lastTok.end === cursorPos && lastTok.type !== 'LPAREN' && lastTok.type !== 'RPAREN' && lastTok.type !== 'COMMA';

  const prefix = isTypingToken ? lastTok.value : '';
  const replaceStart = isTypingToken ? lastTok.start : cursorPos;
  const replaceEnd = cursorPos;
  const completedTokens = isTypingToken ? tokens.slice(0, -1) : tokens;

  const schemaMap = {};
  fieldSchemas.forEach((s) => {
    schemaMap[s.key.toLowerCase()] = s;
  });

  // 检查是否处于 ORDER BY 子句之后
  const orderIdx = completedTokens.findIndex((t) => t.type === 'ORDER');
  if (orderIdx !== -1) {
    const afterOrder = completedTokens.slice(orderIdx + 1);
    if (afterOrder.length === 0) {
      return {
        stage: 'ORDER_BY',
        prefix,
        replaceStart,
        replaceEnd,
        suggestions: [{ label: 'BY', value: 'BY ', desc: '指定排序字段', kind: 'keyword' }]
      };
    }
    const prev = afterOrder[afterOrder.length - 1];
    if (prev.type === 'BY' || prev.type === 'COMMA') {
      const candidates = fieldSchemas
        .filter((s) => s.sortable !== false)
        .filter((s) => !prefix || s.key.toLowerCase().includes(prefix.toLowerCase()) || s.label.includes(prefix))
        .map((s) => ({ label: `${s.key} (${s.label})`, value: `${s.key} `, desc: '排序字段', kind: 'field' }));
      return { stage: 'ORDER_FIELD', prefix, replaceStart, replaceEnd, suggestions: candidates };
    }
    if (prev.type === 'WORD') {
      const candidates = [
        { label: 'DESC (降序)', value: 'DESC ', desc: '从高到低 / 最新优先', kind: 'keyword' },
        { label: 'ASC (升序)', value: 'ASC ', desc: '从低到高 / 最早优先', kind: 'keyword' }
      ].filter((c) => !prefix || c.value.toLowerCase().startsWith(prefix.toLowerCase()));
      return { stage: 'ORDER_DIR', prefix, replaceStart, replaceEnd, suggestions: candidates };
    }
    return { stage: 'NONE', prefix, replaceStart, replaceEnd, suggestions: [] };
  }

  // 根据已完成 token 的状态机推算当前阶段
  let expect = 'FIELD';
  let currentField = null;
  let currentOp = null;
  let inParens = false;

  for (let i = 0; i < completedTokens.length; i++) {
    const t = completedTokens[i];
    if (expect === 'FIELD') {
      if (t.type === 'LPAREN') {
        continue;
      }
      if (t.type === 'WORD' || t.type === 'STRING') {
        currentField = schemaMap[t.value.toLowerCase()] || null;
        expect = 'OP';
      }
    } else if (expect === 'OP') {
      if (t.type === 'IS') {
        expect = 'IS_TARGET';
      } else if (t.type === 'NOT') {
        expect = 'NOT_IN';
      } else if (t.type === 'IN') {
        currentOp = 'IN';
        expect = 'IN_OPEN';
      } else if (t.type === 'OP') {
        currentOp = t.value;
        expect = 'VALUE';
      }
    } else if (expect === 'NOT_IN') {
      if (t.type === 'IN') {
        currentOp = 'NOT IN';
        expect = 'IN_OPEN';
      }
    } else if (expect === 'IS_TARGET') {
      if (t.type === 'NOT') {
        continue;
      }
      if (t.type === 'EMPTY') {
        expect = 'LOGIC';
      }
    } else if (expect === 'IN_OPEN') {
      if (t.type === 'LPAREN') {
        inParens = true;
        expect = 'IN_VALUE';
      }
    } else if (expect === 'IN_VALUE') {
      if (['STRING', 'WORD', 'FUNC'].includes(t.type)) {
        expect = 'IN_SEP';
      }
    } else if (expect === 'IN_SEP') {
      if (t.type === 'COMMA') {
        expect = 'IN_VALUE';
      } else if (t.type === 'RPAREN') {
        inParens = false;
        expect = 'LOGIC';
      }
    } else if (expect === 'VALUE') {
      if (['STRING', 'WORD', 'FUNC', 'EMPTY'].includes(t.type)) {
        expect = 'LOGIC';
      }
    } else if (expect === 'LOGIC') {
      if (t.type === 'RPAREN') {
        continue;
      }
      if (t.type === 'LOGIC') {
        currentField = null;
        currentOp = null;
        expect = 'FIELD';
      }
    }
  }

  const lowerPrefix = prefix.replace(/^["']/, '').toLowerCase();

  if (expect === 'FIELD') {
    const suggestions = fieldSchemas
      .filter((s) => !lowerPrefix || s.key.toLowerCase().includes(lowerPrefix) || s.label.toLowerCase().includes(lowerPrefix))
      .map((s) => ({
        label: `${s.key}`,
        subLabel: s.label,
        value: `${s.key} `,
        desc: `字段 · ${s.type}`,
        kind: 'field'
      }));
    return { stage: 'FIELD', prefix, replaceStart, replaceEnd, suggestions };
  }

  if (expect === 'OP') {
    const ops = currentField ? currentField.operators : Object.keys(OPERATOR_META);
    const suggestions = ops
      .filter((op) => !lowerPrefix || op.toLowerCase().includes(lowerPrefix))
      .map((op) => ({
        label: op,
        subLabel: OPERATOR_META[op] ? OPERATOR_META[op].label : op,
        value: op === 'IN' || op === 'NOT IN' ? `${op} (` : `${op} `,
        desc: '操作符',
        kind: 'operator'
      }));
    return { stage: 'OPERATOR', prefix, replaceStart, replaceEnd, suggestions };
  }

  if (expect === 'IS_TARGET') {
    return {
      stage: 'VALUE',
      prefix,
      replaceStart,
      replaceEnd,
      suggestions: [
        { label: 'EMPTY', subLabel: '为空', value: 'EMPTY ', desc: '关键字', kind: 'keyword' },
        { label: 'NOT EMPTY', subLabel: '不为空', value: 'NOT EMPTY ', desc: '关键字', kind: 'keyword' }
      ]
    };
  }

  if (expect === 'VALUE' || expect === 'IN_VALUE') {
    const options = currentField && currentField.options ? currentField.options : [];
    const suggestions = options
      .filter((opt) => !lowerPrefix || opt.label.toLowerCase().includes(lowerPrefix) || opt.value.toLowerCase().includes(lowerPrefix))
      .map((opt) => ({
        label: opt.value,
        subLabel: opt.label !== opt.value ? opt.label : '',
        value: inParens ? `${formatJqlValue(opt.value)}` : `${formatJqlValue(opt.value)} `,
        desc: opt.isFunc ? '动态函数' : '可选值',
        kind: opt.isFunc ? 'func' : 'value'
      }));
    return { stage: 'VALUE', prefix, replaceStart, replaceEnd, suggestions };
  }

  if (expect === 'IN_SEP') {
    return {
      stage: 'IN_SEP',
      prefix,
      replaceStart,
      replaceEnd,
      suggestions: [
        { label: ', ', subLabel: '继续添加值', value: ', ', desc: '分隔符', kind: 'keyword' },
        { label: ') ', subLabel: '结束列表', value: ') ', desc: '闭合括号', kind: 'keyword' }
      ]
    };
  }

  if (expect === 'LOGIC') {
    const suggestions = [
      { label: 'AND', subLabel: '并且（同时满足）', value: 'AND ', desc: '逻辑连接符', kind: 'logic' },
      { label: 'OR', subLabel: '或者（满足其一）', value: 'OR ', desc: '逻辑连接符', kind: 'logic' },
      { label: 'ORDER BY', subLabel: '结果排序', value: 'ORDER BY ', desc: '排序子句', kind: 'keyword' }
    ].filter((s) => !lowerPrefix || s.label.toLowerCase().startsWith(lowerPrefix));
    return { stage: 'LOGIC', prefix, replaceStart, replaceEnd, suggestions };
  }

  return { stage: 'NONE', prefix, replaceStart, replaceEnd, suggestions: [] };
}
