<template>
  <div class="demo-page">
    <!-- 顶部说明区 -->
    <header class="page-header">
      <div class="header-left">
        <div class="title-row">
          <span class="logo-badge">JQL</span>
          <h1>仿 Jira 智能组合查询框组件演示</h1>
          <el-tag size="mini" type="success" effect="plain">Vue 2 + Element UI</el-tag>
        </div>
        <p class="subtitle">
          将传统的 <strong>项目 / 类型 / 状态 / 优先级 / 经办人 / 标签 / 日期 / 关键词</strong> 等多个分散查询框收敛为 <strong>1 个智能查询框</strong>，支持可视化胶囊构建与 JQL 源码双向同步。
        </p>
      </div>
      <div class="header-right">
        <div class="current-user-pill">
          <i class="el-icon-user-solid"></i>
          <span>当前登录：<strong>{{ currentUser }}</strong> (currentUser)</span>
        </div>
      </div>
    </header>

    <!-- 主工作台卡片 -->
    <main class="workspace-card">
      <!-- 快捷预设体验条 -->
      <div class="presets-bar">
        <span class="presets-label">快速体验：</span>
        <el-button
          v-for="preset in presets"
          :key="preset.id"
          size="mini"
          round
          :type="jqlString === preset.jql ? 'primary' : 'default'"
          @click="applyPreset(preset.jql)"
        >
          {{ preset.name }}
        </el-button>
        <el-button
          v-if="jqlString"
          size="mini"
          type="text"
          icon="el-icon-refresh-left"
          @click="resetQuery"
        >
          重置全部
        </el-button>
      </div>

      <!-- 核心智能查询框组件 -->
      <div class="search-bar-container">
        <jql-search-bar
          v-model="jqlString"
          :fields="fieldSchemas"
          :presets="presets"
          @search="handleSearch"
          @clear="handleClear"
        />
      </div>

      <!-- 统计与输出视图切换 -->
      <div class="toolbar-row">
        <div class="result-stats">
          共匹配 <strong>{{ filteredIssues.length }}</strong> 条工单
          <span class="total-hint">（总计 {{ allIssues.length }} 条模拟数据）</span>
        </div>
        <div class="toolbar-actions">
          <el-switch
            v-model="showAstPanel"
            active-text="显示解析后的 JQL / AST 输出"
          ></el-switch>
        </div>
      </div>

      <!-- 开发者调试输出面板（展示组件如何对接后端） -->
      <el-collapse-transition>
        <div v-if="showAstPanel" class="ast-debug-panel">
          <div class="debug-block">
            <div class="debug-title">实时生成的 JQL 语句</div>
            <pre class="debug-code">{{ jqlString || '(空 - 查询全部数据)' }}</pre>
          </div>
          <div class="debug-block">
            <div class="debug-title">解析后的结构化 AST 与排序规则（可直接传给后端或前端求值）</div>
            <pre class="debug-code">{{ formattedAstOutput }}</pre>
          </div>
        </div>
      </el-collapse-transition>

      <!-- 工单结果列表 -->
      <el-table
        :data="filteredIssues"
        border
        stripe
        size="small"
        style="width: 100%"
        empty-text="没有匹配当前 JQL 条件的工单，请尝试调整筛选条件"
      >
        <el-table-column prop="key" label="编号" width="105" fixed="left">
          <template slot-scope="{ row }">
            <span class="issue-key">{{ row.key }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="project" label="项目" width="85" align="center">
          <template slot-scope="{ row }">
            <el-tag size="mini" type="info" effect="plain">{{ row.project }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="type" label="类型" width="85" align="center">
          <template slot-scope="{ row }">
            <el-tag size="mini" :type="getTypeTag(row.type)">{{ row.type }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="summary" label="标题" min-width="260" show-overflow-tooltip></el-table-column>

        <el-table-column prop="status" label="状态" width="95" align="center">
          <template slot-scope="{ row }">
            <el-tag size="mini" :type="getStatusTag(row.status)" effect="dark">
              {{ row.status }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="priority" label="优先级" width="95" align="center">
          <template slot-scope="{ row }">
            <span class="priority-badge" :class="`p-${row.priority.toLowerCase()}`">
              {{ row.priority }}
            </span>
          </template>
        </el-table-column>

        <el-table-column prop="assignee" label="经办人" width="95" align="center">
          <template slot-scope="{ row }">
            <span v-if="row.assignee">{{ row.assignee }}</span>
            <span v-else class="unassigned-text">未指派</span>
          </template>
        </el-table-column>

        <el-table-column prop="labels" label="标签" min-width="150">
          <template slot-scope="{ row }">
            <el-tag
              v-for="lb in row.labels"
              :key="lb"
              size="mini"
              class="label-tag"
            >
              {{ lb }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="storyPoints" label="故事点" width="75" align="center"></el-table-column>

        <el-table-column prop="created" label="创建时间" width="110" align="center"></el-table-column>
      </el-table>
    </main>
  </div>
</template>

<script>
import JqlSearchBar from './components/JqlSearchBar.vue';
import {
  CURRENT_USER,
  JQL_FIELD_SCHEMAS,
  JQL_PRESETS,
  createMockIssues
} from './data/mockIssues';
import { parseJql, filterAndSortData } from './utils/jqlParser';

export default {
  name: 'App',
  components: {
    JqlSearchBar
  },
  data() {
    return {
      currentUser: CURRENT_USER,
      fieldSchemas: JQL_FIELD_SCHEMAS,
      presets: JQL_PRESETS,
      allIssues: createMockIssues(),
      filteredIssues: [],
      jqlString: '',
      lastParsedResult: {
        ast: null,
        orderBy: []
      },
      showAstPanel: false
    };
  },
  computed: {
    /**
     * 格式化展示解析后的 AST 与排序规则 JSON
     */
    formattedAstOutput() {
      return JSON.stringify(
        {
          ast: this.lastParsedResult.ast,
          orderBy: this.lastParsedResult.orderBy
        },
        null,
        2
      );
    }
  },
  created() {
    this.filteredIssues = [...this.allIssues];
  },
  methods: {
    /**
     * 处理查询框提交的搜索事件，执行本地过滤与排序
     * @param {{ jql: string, ast: Object|null, orderBy: Array }} payload - 查询事件载荷
     */
    handleSearch(payload) {
      this.jqlString = payload.jql;
      this.lastParsedResult = {
        ast: payload.ast,
        orderBy: payload.orderBy || []
      };
      this.filteredIssues = filterAndSortData(
        this.allIssues,
        payload.ast,
        payload.orderBy,
        this.fieldSchemas,
        this.currentUser
      );
    },

    /**
     * 清空查询条件后恢复全部数据
     */
    handleClear() {
      this.jqlString = '';
      this.lastParsedResult = { ast: null, orderBy: [] };
      this.filteredIssues = [...this.allIssues];
    },

    /**
     * 点击预设快捷按钮直接应用 JQL 并执行查询
     * @param {string} jql - 预设 JQL 字符串
     */
    applyPreset(jql) {
      this.jqlString = jql;
      const parsed = parseJql(jql, this.fieldSchemas);
      this.handleSearch({
        jql,
        ast: parsed.ast,
        orderBy: parsed.orderBy
      });
    },

    /**
     * 重置所有查询状态
     */
    resetQuery() {
      this.handleClear();
    },

    /**
     * 获取问题类型对应的 Tag 样式
     * @param {string} type - 问题类型
     * @returns {string} Element Tag 类型
     */
    getTypeTag(type) {
      const map = {
        Bug: 'danger',
        Story: 'success',
        Task: '',
        Tech: 'warning'
      };
      return map[type] || 'info';
    },

    /**
     * 获取状态对应的 Tag 样式
     * @param {string} status - 工单状态
     * @returns {string} Element Tag 类型
     */
    getStatusTag(status) {
      const map = {
        待处理: 'info',
        进行中: 'primary',
        待审核: 'warning',
        已完成: 'success',
        已关闭: 'info'
      };
      return map[status] || 'info';
    }
  }
};
</script>

<style>
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background-color: #f4f6f9;
  color: #303133;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

.demo-page {
  max-width: 1280px;
  margin: 0 auto;
  padding: 24px 20px 48px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 20px;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.logo-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 10px;
  border-radius: 6px;
  background: linear-gradient(135deg, #2f54eb 0%, #409eff 100%);
  color: #ffffff;
  font-weight: 800;
  font-size: 14px;
  letter-spacing: 0.5px;
}

.title-row h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #1f2d3d;
}

.subtitle {
  margin: 8px 0 0;
  font-size: 13px;
  color: #606266;
  line-height: 1.5;
}

.current-user-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  background: #ffffff;
  border: 1px solid #e4e7ed;
  border-radius: 20px;
  font-size: 12px;
  color: #606266;
  white-space: nowrap;
}

.current-user-pill i {
  color: #409eff;
}

.workspace-card {
  background: #ffffff;
  border-radius: 10px;
  padding: 20px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05);
}

.presets-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
}

.presets-label {
  font-size: 12px;
  color: #909399;
  font-weight: 600;
}

.search-bar-container {
  margin-bottom: 16px;
}

.toolbar-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.result-stats {
  font-size: 13px;
  color: #606266;
}

.total-hint {
  color: #909399;
  font-size: 12px;
}

.ast-debug-panel {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 16px;
  padding: 12px;
  background: #1e222a;
  border-radius: 8px;
  color: #e6edf3;
}

.debug-title {
  font-size: 12px;
  color: #8b949e;
  margin-bottom: 6px;
}

.debug-code {
  margin: 0;
  font-family: Consolas, Monaco, monospace;
  font-size: 12px;
  line-height: 1.5;
  max-height: 180px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-all;
}

.issue-key {
  font-family: Consolas, Monaco, monospace;
  font-weight: 600;
  color: #2f54eb;
}

.priority-badge {
  font-size: 12px;
  font-weight: 600;
}

.p-highest {
  color: #f56c6c;
}

.p-high {
  color: #e6a23c;
}

.p-medium {
  color: #409eff;
}

.p-low {
  color: #909399;
}

.unassigned-text {
  color: #c0c4cc;
  font-style: italic;
  font-size: 12px;
}

.label-tag {
  margin-right: 4px;
  margin-bottom: 2px;
}
</style>
