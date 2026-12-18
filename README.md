# Vue 2 + Element UI 仿 Jira JQL 智能查询框演示

基于 Vue 2.7 + Element UI 2.15 实现的通用企业级智能查询框组件，旨在**将传统表单中分散的多个独立查询框收敛为单一智能查询框**，在一个输入框内实现多字段、多操作符、多逻辑关系的组合检索。

## 核心特性

1. **双模式无缝切换（智能筛选 / JQL 源码）**
   - **可视化胶囊模式**：点击字段引导式构建条件（字段 → 操作符 → 值），生成可点击编辑的条件胶囊；支持点击胶囊上的 `AND / OR` 徽章实时切换逻辑关系；支持直接输入自由关键词进行全文检索。
   - **JQL 源码模式**：支持输入标准 JQL 语法（如 `project = "CRM" AND status IN ("待处理", "进行中") ORDER BY created DESC`），提供光标上下文感知的智能自动补全（字段、操作符、枚举值、动态函数、`AND`/`OR`/`ORDER BY`）与实时语法错误定位。
2. **完整的纯前端 JQL 解析与求值引擎 (`src/utils/jqlParser.js`)**
   - 内置词法分析器、递归下降语法解析器与 AST 求值器。
   - 支持 `=`, `!=`, `IN`, `NOT IN`, `~`, `!~`, `>`, `>=`, `<`, `<=`, `IS EMPTY`, `IS NOT EMPTY`、括号分组 `(...)` 及 `ORDER BY ... ASC|DESC`。
   - 支持动态函数与相对日期：`currentUser()`、`startOfDay()`、`-7d`、`-14d`、`-30d`。
3. **预设筛选与历史记录**
   - 内置常用快捷筛选器（如“我负责的未完成”、“高优先级线上缺陷”），并自动将查询历史持久化到 `localStorage`。

## 目录结构

```text
vue2-jql-search/
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── main.js                   # 应用入口，引入 Vue 2 与 Element UI
    ├── App.vue                   # 演示工作台页面（含预设条、AST 调试视图、工单列表）
    ├── components/
    │   └── JqlSearchBar.vue      # 核心 JQL 智能查询框组件
    ├── data/
    │   └── mockIssues.js         # 字段元数据 Schema、预设筛选与模拟工单数据
    └── utils/
        └── jqlParser.js          # JQL 词法/语法解析、AST 双向转换、求值与自动补全引擎
```

## 本地运行

```bash
npm install
npm run dev
```
