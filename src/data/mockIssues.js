/**
 * 模拟当前登录用户，用于支持 JQL 函数 currentUser()
 */
export const CURRENT_USER = '张伟';

/**
 * 操作符中文说明与适用描述
 */
export const OPERATOR_META = {
  '=': { label: '等于 (=)', short: '=' },
  '!=': { label: '不等于 (!=)', short: '!=' },
  IN: { label: '包含于 (IN)', short: 'IN' },
  'NOT IN': { label: '不包含于 (NOT IN)', short: 'NOT IN' },
  '~': { label: '模糊匹配 (~)', short: '~' },
  '!~': { label: '不匹配 (!~)', short: '!~' },
  '>': { label: '大于 (>)', short: '>' },
  '>=': { label: '大于等于 (>=)', short: '>=' },
  '<': { label: '小于 (<)', short: '<' },
  '<=': { label: '小于等于 (<=)', short: '<=' },
  'IS EMPTY': { label: '为空 (IS EMPTY)', short: 'IS EMPTY' },
  'IS NOT EMPTY': { label: '不为空 (IS NOT EMPTY)', short: 'IS NOT EMPTY' }
};

/**
 * JQL 字段元数据定义（可扩展配置，组件通过 props 接收）
 */
export const JQL_FIELD_SCHEMAS = [
  {
    key: 'project',
    label: '所属项目',
    type: 'enum',
    sortable: true,
    operators: ['=', '!=', 'IN', 'NOT IN'],
    options: [
      { label: 'CRM 客户中心', value: 'CRM' },
      { label: 'ERP 供应链', value: 'ERP' },
      { label: 'AI 智能平台', value: 'AI' },
      { label: '基础架构中台', value: 'INFRA' }
    ]
  },
  {
    key: 'type',
    label: '问题类型',
    type: 'enum',
    sortable: true,
    operators: ['=', '!=', 'IN', 'NOT IN'],
    options: [
      { label: '需求 (Story)', value: 'Story' },
      { label: '缺陷 (Bug)', value: 'Bug' },
      { label: '任务 (Task)', value: 'Task' },
      { label: '技术优化 (Tech)', value: 'Tech' }
    ]
  },
  {
    key: 'status',
    label: '状态',
    type: 'enum',
    sortable: true,
    operators: ['=', '!=', 'IN', 'NOT IN'],
    options: [
      { label: '待处理', value: '待处理' },
      { label: '进行中', value: '进行中' },
      { label: '待审核', value: '待审核' },
      { label: '已完成', value: '已完成' },
      { label: '已关闭', value: '已关闭' }
    ]
  },
  {
    key: 'priority',
    label: '优先级',
    type: 'enum',
    sortable: true,
    orderRank: { Highest: 4, High: 3, Medium: 2, Low: 1 },
    operators: ['=', '!=', 'IN', 'NOT IN', '>=', '<='],
    options: [
      { label: '紧急 (Highest)', value: 'Highest' },
      { label: '高 (High)', value: 'High' },
      { label: '中 (Medium)', value: 'Medium' },
      { label: '低 (Low)', value: 'Low' }
    ]
  },
  {
    key: 'assignee',
    label: '经办人',
    type: 'user',
    sortable: true,
    operators: ['=', '!=', 'IN', 'NOT IN', 'IS EMPTY', 'IS NOT EMPTY'],
    options: [
      { label: '当前用户 currentUser()', value: 'currentUser()', isFunc: true },
      { label: '张伟', value: '张伟' },
      { label: '李敏', value: '李敏' },
      { label: '王强', value: '王强' },
      { label: '陈静', value: '陈静' },
      { label: '刘洋', value: '刘洋' }
    ]
  },
  {
    key: 'reporter',
    label: '报告人',
    type: 'user',
    sortable: true,
    operators: ['=', '!=', 'IN', 'NOT IN'],
    options: [
      { label: '当前用户 currentUser()', value: 'currentUser()', isFunc: true },
      { label: '张伟', value: '张伟' },
      { label: '李敏', value: '李敏' },
      { label: '王强', value: '王强' },
      { label: '陈静', value: '陈静' },
      { label: '产品总监-周磊', value: '周磊' }
    ]
  },
  {
    key: 'summary',
    label: '标题',
    type: 'text',
    sortable: false,
    operators: ['~', '!~', '=', '!='],
    options: []
  },
  {
    key: 'labels',
    label: '标签',
    type: 'array',
    sortable: false,
    operators: ['=', '!=', 'IN', 'NOT IN', 'IS EMPTY', 'IS NOT EMPTY'],
    options: [
      { label: '前端', value: '前端' },
      { label: '后端', value: '后端' },
      { label: '性能', value: '性能' },
      { label: '安全', value: '安全' },
      { label: '线上问题', value: '线上问题' },
      { label: '体验优化', value: '体验优化' }
    ]
  },
  {
    key: 'storyPoints',
    label: '故事点',
    type: 'number',
    sortable: true,
    operators: ['=', '!=', '>', '>=', '<', '<='],
    options: [
      { label: '1', value: '1' },
      { label: '2', value: '2' },
      { label: '3', value: '3' },
      { label: '5', value: '5' },
      { label: '8', value: '8' },
      { label: '13', value: '13' }
    ]
  },
  {
    key: 'created',
    label: '创建时间',
    type: 'date',
    sortable: true,
    operators: ['>=', '<=', '>', '<', '='],
    options: [
      { label: '今天开始 startOfDay()', value: 'startOfDay()', isFunc: true },
      { label: '最近 7 天 (-7d)', value: '-7d', isFunc: true },
      { label: '最近 14 天 (-14d)', value: '-14d', isFunc: true },
      { label: '最近 30 天 (-30d)', value: '-30d', isFunc: true }
    ]
  }
];

/**
 * 常用预设快捷筛选器
 */
export const JQL_PRESETS = [
  {
    id: 'my-open',
    name: '我负责的未完成',
    description: '经办人为当前用户，且状态不是已完成或已关闭',
    jql: 'assignee = currentUser() AND status NOT IN ("已完成", "已关闭") ORDER BY priority DESC'
  },
  {
    id: 'high-bugs',
    name: '高优先级线上缺陷',
    description: '类型为 Bug 且优先级 >= High',
    jql: 'type = "Bug" AND priority >= "High" ORDER BY created DESC'
  },
  {
    id: 'recent-7d',
    name: '近 7 天新建事项',
    description: '最近 7 天内创建的所有工单',
    jql: 'created >= -7d ORDER BY created DESC'
  },
  {
    id: 'unassigned-urgent',
    name: '未指派的紧急任务',
    description: '经办人为空且优先级为 Highest 或 High',
    jql: 'assignee IS EMPTY AND priority IN ("Highest", "High")'
  },
  {
    id: 'frontend-perf',
    name: '前端与性能优化',
    description: '包含前端或性能标签，或标题含“渲染”',
    jql: '(labels IN ("前端", "性能") OR summary ~ "渲染") AND status != "已关闭"'
  }
];

/**
 * 计算相对于今天的日期字符串 (YYYY-MM-DD)
 * @param {number} offsetDays - 偏移天数，负数表示过去
 * @returns {string} 格式化后的日期字符串
 */
function formatRelativeDate(offsetDays) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * 生成演示用的模拟研发工单列表
 * @returns {Array<Object>} 模拟工单数组
 */
export function createMockIssues() {
  return [
    {
      key: 'CRM-101',
      project: 'CRM',
      type: 'Bug',
      summary: '客户列表大数据量分页切换时表格渲染卡顿',
      status: '进行中',
      priority: 'Highest',
      assignee: '张伟',
      reporter: '周磊',
      labels: ['前端', '性能', '线上问题'],
      storyPoints: 5,
      created: formatRelativeDate(-1)
    },
    {
      key: 'CRM-102',
      project: 'CRM',
      type: 'Story',
      summary: '支持按多条件组合检索客户线索（JQL 智能搜索框）',
      status: '待审核',
      priority: 'High',
      assignee: '张伟',
      reporter: '李敏',
      labels: ['前端', '体验优化'],
      storyPoints: 8,
      created: formatRelativeDate(-2)
    },
    {
      key: 'AI-201',
      project: 'AI',
      type: 'Story',
      summary: '接入自然语言转 JQL 语义解析接口',
      status: '待处理',
      priority: 'High',
      assignee: '李敏',
      reporter: '周磊',
      labels: ['后端', '体验优化'],
      storyPoints: 13,
      created: formatRelativeDate(0)
    },
    {
      key: 'ERP-304',
      project: 'ERP',
      type: 'Bug',
      summary: '采购入库单导出 Excel 时日期格式丢失',
      status: '待处理',
      priority: 'Medium',
      assignee: '王强',
      reporter: '陈静',
      labels: ['后端'],
      storyPoints: 2,
      created: formatRelativeDate(-3)
    },
    {
      key: 'INFRA-089',
      project: 'INFRA',
      type: 'Tech',
      summary: '网关鉴权中间件 Redis 连接池超时告警排查',
      status: '进行中',
      priority: 'Highest',
      assignee: '刘洋',
      reporter: '刘洋',
      labels: ['后端', '性能', '线上问题'],
      storyPoints: 8,
      created: formatRelativeDate(-1)
    },
    {
      key: 'CRM-105',
      project: 'CRM',
      type: 'Task',
      summary: '合同审批流增加企微消息通知模板',
      status: '已完成',
      priority: 'Medium',
      assignee: '陈静',
      reporter: '张伟',
      labels: ['后端'],
      storyPoints: 3,
      created: formatRelativeDate(-10)
    },
    {
      key: 'AI-205',
      project: 'AI',
      type: 'Bug',
      summary: '对话流式输出在弱网环境下偶现断连不重试',
      status: '进行中',
      priority: 'High',
      assignee: '',
      reporter: '张伟',
      labels: ['前端', '线上问题'],
      storyPoints: 5,
      created: formatRelativeDate(-2)
    },
    {
      key: 'ERP-311',
      project: 'ERP',
      type: 'Story',
      summary: '供应商对账单自动核销与差异标红提醒',
      status: '待处理',
      priority: 'High',
      assignee: '',
      reporter: '周磊',
      labels: ['后端', '前端'],
      storyPoints: 8,
      created: formatRelativeDate(-4)
    },
    {
      key: 'INFRA-092',
      project: 'INFRA',
      type: 'Task',
      summary: '升级 Kubernetes 集群节点日志采集 DaemonSet',
      status: '已完成',
      priority: 'Low',
      assignee: '刘洋',
      reporter: '刘洋',
      labels: ['性能'],
      storyPoints: 3,
      created: formatRelativeDate(-18)
    },
    {
      key: 'CRM-108',
      project: 'CRM',
      type: 'Bug',
      summary: '商机详情页附件预览不支持 PDF 缩略图滚动',
      status: '已关闭',
      priority: 'Low',
      assignee: '陈静',
      reporter: '李敏',
      labels: ['前端', '体验优化'],
      storyPoints: 2,
      created: formatRelativeDate(-25)
    },
    {
      key: 'AI-209',
      project: 'AI',
      type: 'Tech',
      summary: '向量检索索引分片压缩与内存占用优化',
      status: '待审核',
      priority: 'High',
      assignee: '王强',
      reporter: '王强',
      labels: ['后端', '性能'],
      storyPoints: 8,
      created: formatRelativeDate(-5)
    },
    {
      key: 'ERP-315',
      project: 'ERP',
      type: 'Bug',
      summary: '库存预警阈值保存后未立即触发定时任务刷新',
      status: '进行中',
      priority: 'High',
      assignee: '张伟',
      reporter: '陈静',
      labels: ['后端', '线上问题'],
      storyPoints: 3,
      created: formatRelativeDate(-6)
    },
    {
      key: 'INFRA-096',
      project: 'INFRA',
      type: 'Bug',
      summary: 'SSO 单点登录回调地址校验存在开放重定向风险',
      status: '待处理',
      priority: 'Highest',
      assignee: '',
      reporter: '刘洋',
      labels: ['安全', '后端'],
      storyPoints: 5,
      created: formatRelativeDate(0)
    },
    {
      key: 'CRM-112',
      project: 'CRM',
      type: 'Story',
      summary: '工作台首页支持自定义拖拽卡片布局与持久化',
      status: '待处理',
      priority: 'Medium',
      assignee: '张伟',
      reporter: '周磊',
      labels: ['前端', '体验优化'],
      storyPoints: 5,
      created: formatRelativeDate(-8)
    },
    {
      key: 'AI-214',
      project: 'AI',
      type: 'Task',
      summary: '补充模型调用配额超限时的友好降级提示文案',
      status: '已完成',
      priority: 'Low',
      assignee: '李敏',
      reporter: '张伟',
      labels: ['前端', '体验优化'],
      storyPoints: 1,
      created: formatRelativeDate(-12)
    },
    {
      key: 'ERP-319',
      project: 'ERP',
      type: 'Tech',
      summary: '重构历史订单归档 SQL 避免全表锁',
      status: '进行中',
      priority: 'Medium',
      assignee: '王强',
      reporter: '刘洋',
      labels: ['后端', '性能'],
      storyPoints: 5,
      created: formatRelativeDate(-9)
    },
    {
      key: 'CRM-115',
      project: 'CRM',
      type: 'Task',
      summary: '销售漏斗报表增加同比与环比趋势折线图',
      status: '待审核',
      priority: 'Medium',
      assignee: '陈静',
      reporter: '周磊',
      labels: ['前端'],
      storyPoints: 5,
      created: formatRelativeDate(-3)
    },
    {
      key: 'AI-218',
      project: 'AI',
      type: 'Bug',
      summary: '知识库文档切片在包含合并单元格表格时解析错位',
      status: '待处理',
      priority: 'High',
      assignee: '李敏',
      reporter: '陈静',
      labels: ['后端'],
      storyPoints: 5,
      created: formatRelativeDate(-1)
    }
  ];
}
