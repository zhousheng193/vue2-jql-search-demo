<template>
  <div class="jql-search-wrapper" ref="wrapperRef">
    <!-- 主查询框容器 -->
    <div
      class="jql-search-box"
      :class="{
        'is-focused': isFocused,
        'is-error': mode === 'jql' && !syntaxStatus.valid,
        'is-jql-mode': mode === 'jql'
      }"
      @click="handleBoxClick"
    >
      <!-- 左侧模式切换按钮 -->
      <el-tooltip
        :content="mode === 'visual' ? '切换到 JQL 源码高级模式' : '切换到可视化胶囊模式'"
        placement="top"
      >
        <div class="mode-switch-btn" @click.stop="toggleMode">
          <i :class="mode === 'visual' ? 'el-icon-s-operation' : 'el-icon-edit-outline'"></i>
          <span>{{ mode === 'visual' ? '智能筛选' : 'JQL' }}</span>
        </div>
      </el-tooltip>

      <!-- 模式一：可视化胶囊构建模式 -->
      <div v-if="mode === 'visual'" class="visual-tokens-area">
        <div
          v-for="(cond, index) in visualConditions"
          :key="cond.id"
          class="jql-chip"
          :class="{
            'is-fulltext': cond.type === 'FULLTEXT',
            'is-paren': cond.type === 'LPAREN' || cond.type === 'RPAREN'
          }"
          @click.stop="openEditCondition(index)"
        >
          <!-- 非首元素且不紧跟在左括号后的非右括号节点，展示可切换的 AND / OR 逻辑徽章 -->
          <span
            v-if="shouldShowLogic(index)"
            class="chip-logic"
            :class="cond.logic === 'OR' ? 'is-or' : 'is-and'"
            title="点击切换 AND / OR"
            @click.stop="toggleConditionLogic(index)"
          >
            {{ cond.logic }}
          </span>
          <template v-if="cond.type === 'LPAREN' || cond.type === 'RPAREN'">
            <span class="chip-paren-char">{{ cond.type === 'LPAREN' ? '(' : ')' }}</span>
          </template>
          <template v-else>
            <span class="chip-field">
              {{ cond.type === 'FULLTEXT' ? '关键词' : getFieldLabel(cond.field) }}
            </span>
            <span v-if="cond.type !== 'FULLTEXT'" class="chip-op">{{ cond.operator }}</span>
            <span v-if="cond.values && cond.values.length > 0" class="chip-val">
              {{ formatChipValues(cond) }}
            </span>
          </template>
          <i class="el-icon-close chip-remove" @click.stop="removeCondition(index)"></i>
        </div>

        <!-- 排序胶囊 -->
        <div v-if="orderBy.length > 0" class="jql-chip is-order" @click.stop="openOrderPopover">
          <span class="chip-field">排序</span>
          <span class="chip-val">
            {{ orderBy.map((o) => `${getFieldLabel(o.field)} ${o.direction}`).join(', ') }}
          </span>
          <i class="el-icon-close chip-remove" @click.stop="clearOrderBy"></i>
        </div>

        <!-- 内联输入框 -->
        <input
          ref="visualInputRef"
          v-model="visualDraftText"
          type="text"
          class="visual-inline-input"
          :placeholder="visualConditions.length === 0 ? placeholder : '继续添加条件或输入关键词...'"
          @focus="handleVisualFocus"
          @input="handleVisualInput"
          @keydown.enter.prevent="handleVisualEnter"
          @keydown.backspace="handleVisualBackspace"
          @keydown.esc="closeDropdown"
        />
      </div>

      <!-- 模式二：JQL 源码输入模式 -->
      <div v-else class="jql-code-area">
        <input
          ref="jqlInputRef"
          v-model="jqlText"
          type="text"
          class="jql-code-input"
          placeholder="输入 JQL 语句，例如: project = &quot;CRM&quot; AND priority >= &quot;High&quot; ORDER BY created DESC"
          @focus="handleJqlFocus"
          @input="handleJqlInput"
          @click="updateJqlAutocomplete"
          @keyup="handleJqlKeyup"
          @keydown.down.prevent="moveSuggestion(1)"
          @keydown.up.prevent="moveSuggestion(-1)"
          @keydown.tab.prevent="applyActiveSuggestion"
          @keydown.enter.prevent="handleJqlEnter"
          @keydown.esc="closeDropdown"
        />
      </div>

      <!-- 右侧操作工具栏 -->
      <div class="search-actions" @click.stop>
        <!-- JQL 语法校验状态指示 -->
        <el-tooltip
          v-if="mode === 'jql' && jqlText.trim()"
          :content="syntaxStatus.valid ? 'JQL 语法校验通过' : syntaxStatus.error.message"
          placement="top"
        >
          <span class="syntax-badge" :class="syntaxStatus.valid ? 'is-valid' : 'is-invalid'">
            <i :class="syntaxStatus.valid ? 'el-icon-circle-check' : 'el-icon-warning'"></i>
          </span>
        </el-tooltip>

        <!-- 排序快捷入口 -->
        <el-tooltip content="设置排序规则 (ORDER BY)" placement="top">
          <el-button
            type="text"
            icon="el-icon-sort"
            class="action-icon-btn"
            :class="{ 'is-active': orderBy.length > 0 }"
            @click="openOrderPopover"
          ></el-button>
        </el-tooltip>

        <!-- 语法帮助 -->
        <el-tooltip content="查看 JQL 语法帮助" placement="top">
          <el-button
            type="text"
            icon="el-icon-question"
            class="action-icon-btn"
            @click="helpVisible = true"
          ></el-button>
        </el-tooltip>

        <!-- 清空按钮 -->
        <el-tooltip v-if="hasAnyQuery" content="清空所有查询条件" placement="top">
          <el-button
            type="text"
            icon="el-icon-circle-close"
            class="action-icon-btn"
            @click="handleClearAll"
          ></el-button>
        </el-tooltip>

        <!-- 主搜索按钮 -->
        <el-button
          type="primary"
          size="small"
          icon="el-icon-search"
          class="search-submit-btn"
          @click="emitSearch(true)"
        >
          查询
        </el-button>
      </div>
    </div>

    <!-- JQL 语法错误内联提示条 -->
    <div v-if="mode === 'jql' && !syntaxStatus.valid && jqlText.trim()" class="jql-error-bar">
      <i class="el-icon-warning-outline"></i>
      <span>语法错误：{{ syntaxStatus.error.message }}</span>
    </div>

    <!-- 可视化模式引导下拉面板 -->
    <transition name="el-zoom-in-top">
      <div v-if="mode === 'visual' && dropdownVisible" class="jql-dropdown-panel" @click.stop>
        <!-- 面板：步骤 1 - 选择字段 / 预设 / 历史 -->
        <div v-if="builderStep === 'FIELD'" class="builder-home">
          <div class="builder-columns">
            <!-- 左栏：添加筛选字段 -->
            <div class="builder-col builder-col-fields">
              <div class="panel-section-title">
                <span>选择查询字段</span>
                <div class="paren-quick-btns">
                  <el-button size="mini" plain @click="appendParenToken('LPAREN')" title="插入左括号 (">(</el-button>
                  <el-button size="mini" plain @click="appendParenToken('RPAREN')" title="插入右括号 )">)</el-button>
                </div>
              </div>
              <div class="field-list">
                <div
                  v-for="field in filteredFields"
                  :key="field.key"
                  class="field-item"
                  @click="selectBuilderField(field)"
                >
                  <span class="field-label">{{ field.label }}</span>
                  <span class="field-key">{{ field.key }}</span>
                </div>
                <div v-if="filteredFields.length === 0" class="empty-tip">
                  无匹配字段，按 Enter 直接作为关键词搜索 "{{ visualDraftText }}"
                </div>
              </div>
            </div>

            <!-- 右栏：快捷预设 & 最近历史 -->
            <div class="builder-col builder-col-presets">
              <div class="panel-section-title">
                <span>常用快捷筛选</span>
              </div>
              <div class="preset-list">
                <div
                  v-for="preset in presets"
                  :key="preset.id"
                  class="preset-item"
                  @click="applyPresetOrHistory(preset.jql)"
                >
                  <div class="preset-name">
                    <i class="el-icon-star-off"></i>
                    <span>{{ preset.name }}</span>
                  </div>
                  <div class="preset-desc">{{ preset.description }}</div>
                </div>
              </div>

              <template v-if="searchHistory.length > 0">
                <div class="panel-section-title history-title">
                  <span>最近查询记录</span>
                  <el-button type="text" size="mini" @click="clearHistory">清空</el-button>
                </div>
                <div class="history-list">
                  <div
                    v-for="(item, idx) in searchHistory"
                    :key="idx"
                    class="history-item"
                    @click="applyPresetOrHistory(item)"
                  >
                    <i class="el-icon-time"></i>
                    <span class="history-jql">{{ item }}</span>
                  </div>
                </div>
              </template>
            </div>
          </div>
        </div>

        <!-- 面板：步骤 2 - 构建或编辑单个条件（字段 + 操作符 + 值） -->
        <div v-else-if="builderStep === 'DETAIL' && draftCondition.fieldSchema" class="builder-detail">
          <div class="detail-header">
            <el-button
              v-if="editingIndex === -1"
              type="text"
              icon="el-icon-arrow-left"
              size="mini"
              @click="builderStep = 'FIELD'"
            >
              返回字段列表
            </el-button>
            <span class="detail-title">
              {{ editingIndex >= 0 ? '编辑条件' : '添加条件' }}：
              <strong>{{ draftCondition.fieldSchema.label }}</strong>
              <span class="detail-key">({{ draftCondition.fieldSchema.key }})</span>
            </span>
          </div>

          <div class="detail-body">
            <!-- 逻辑连接符（当已有条件且新建第2+条时可选） -->
            <div v-if="visualConditions.length > 0 && editingIndex !== 0" class="detail-row">
              <span class="row-label">逻辑关系：</span>
              <el-radio-group v-model="draftCondition.logic" size="mini">
                <el-radio-button label="AND">AND (并且)</el-radio-button>
                <el-radio-button label="OR">OR (或者)</el-radio-button>
              </el-radio-group>
            </div>

            <!-- 操作符选择 -->
            <div class="detail-row">
              <span class="row-label">匹配方式：</span>
              <el-select
                v-model="draftCondition.operator"
                size="small"
                style="width: 220px"
                @change="handleDraftOperatorChange"
              >
                <el-option
                  v-for="op in draftCondition.fieldSchema.operators"
                  :key="op"
                  :label="getOperatorLabel(op)"
                  :value="op"
                ></el-option>
              </el-select>
            </div>

            <!-- 值输入区（IS EMPTY / IS NOT EMPTY 无需输入值） -->
            <div
              v-if="draftCondition.operator !== 'IS EMPTY' && draftCondition.operator !== 'IS NOT EMPTY'"
              class="detail-row"
            >
              <span class="row-label">筛选值：</span>

              <!-- 枚举 / 人员 / 数组字段：使用下拉选择（IN/NOT IN 支持多选） -->
              <template v-if="hasFieldOptions(draftCondition.fieldSchema)">
                <el-select
                  v-if="isMultiOperator(draftCondition.operator)"
                  v-model="draftCondition.values"
                  class="jql-multi-select"
                  multiple
                  filterable
                  allow-create
                  default-first-option
                  size="small"
                  placeholder="请选择或输入多个值"
                >
                  <el-option
                    v-for="opt in draftCondition.fieldSchema.options"
                    :key="opt.value"
                    :label="opt.label"
                    :value="opt.value"
                  ></el-option>
                </el-select>
                <el-select
                  v-else
                  v-model="draftCondition.singleValue"
                  filterable
                  allow-create
                  default-first-option
                  size="small"
                  placeholder="请选择或输入值"
                  style="width: 320px"
                >
                  <el-option
                    v-for="opt in draftCondition.fieldSchema.options"
                    :key="opt.value"
                    :label="opt.label"
                    :value="opt.value"
                  ></el-option>
                </el-select>
              </template>

              <!-- 日期字段：支持快捷相对日期与标准日期选择器 -->
              <template v-else-if="draftCondition.fieldSchema.type === 'date'">
                <div class="date-input-group">
                  <el-date-picker
                    v-model="draftCondition.singleValue"
                    type="date"
                    value-format="yyyy-MM-dd"
                    placeholder="选择具体日期"
                    size="small"
                    style="width: 180px"
                  ></el-date-picker>
                  <div class="date-quick-tags">
                    <el-tag
                      v-for="opt in draftCondition.fieldSchema.options"
                      :key="opt.value"
                      size="mini"
                      :type="draftCondition.singleValue === opt.value ? 'primary' : 'info'"
                      class="quick-date-tag"
                      @click="draftCondition.singleValue = opt.value"
                    >
                      {{ opt.label }}
                    </el-tag>
                  </div>
                </div>
              </template>

              <!-- 文本 / 数值字段 -->
              <template v-else>
                <el-input
                  v-model="draftCondition.singleValue"
                  size="small"
                  :placeholder="draftCondition.fieldSchema.type === 'number' ? '请输入数值' : '请输入匹配文本'"
                  style="width: 320px"
                  @keyup.enter.native="confirmDraftCondition"
                ></el-input>
              </template>
            </div>
          </div>

          <div class="detail-footer">
            <el-button size="mini" @click="closeDropdown">取消</el-button>
            <el-button type="primary" size="mini" @click="confirmDraftCondition">
              {{ editingIndex >= 0 ? '保存修改' : '添加条件' }}
            </el-button>
          </div>
        </div>

        <!-- 面板：步骤 3 - 排序设置 (ORDER BY) -->
        <div v-else-if="builderStep === 'ORDER'" class="builder-detail">
          <div class="detail-header">
            <span class="detail-title">设置结果排序 (ORDER BY)</span>
          </div>
          <div class="detail-body">
            <div class="detail-row">
              <span class="row-label">排序字段：</span>
              <el-select v-model="draftOrder.field" size="small" style="width: 220px" placeholder="选择排序字段">
                <el-option
                  v-for="f in sortableFields"
                  :key="f.key"
                  :label="`${f.label} (${f.key})`"
                  :value="f.key"
                ></el-option>
              </el-select>
            </div>
            <div class="detail-row">
              <span class="row-label">排序方向：</span>
              <el-radio-group v-model="draftOrder.direction" size="mini">
                <el-radio-button label="DESC">降序 (DESC)</el-radio-button>
                <el-radio-button label="ASC">升序 (ASC)</el-radio-button>
              </el-radio-group>
            </div>
          </div>
          <div class="detail-footer">
            <el-button size="mini" @click="clearOrderBy">清除排序</el-button>
            <el-button type="primary" size="mini" :disabled="!draftOrder.field" @click="confirmOrderBy">
              应用排序
            </el-button>
          </div>
        </div>
      </div>
    </transition>

    <!-- JQL 源码模式自动补全下拉面板 -->
    <transition name="el-zoom-in-top">
      <div
        v-if="mode === 'jql' && dropdownVisible && autocomplete.suggestions.length > 0"
        class="jql-autocomplete-panel"
        @click.stop
      >
        <div class="autocomplete-header">
          <span>智能语法补全 · {{ stageLabelMap[autocomplete.stage] || '建议' }}</span>
          <span class="autocomplete-hint">↑↓ 选择 · Tab / Enter 上屏</span>
        </div>
        <div class="autocomplete-list">
          <div
            v-for="(item, idx) in autocomplete.suggestions"
            :key="item.label + idx"
            class="autocomplete-item"
            :class="{ 'is-active': idx === activeSuggestionIdx }"
            @mouseenter="activeSuggestionIdx = idx"
            @click="applySuggestion(item)"
          >
            <div class="item-left">
              <span class="kind-badge" :class="`kind-${item.kind}`">{{ kindTextMap[item.kind] || '项' }}</span>
              <span class="item-label">{{ item.label }}</span>
              <span v-if="item.subLabel" class="item-sublabel">{{ item.subLabel }}</span>
            </div>
            <span class="item-desc">{{ item.desc }}</span>
          </div>
        </div>
      </div>
    </transition>

    <!-- JQL 语法帮助弹窗 -->
    <el-dialog
      title="JQL 智能查询语法指南"
      :visible.sync="helpVisible"
      width="680px"
      append-to-body
    >
      <div class="help-content">
        <p class="help-intro">
          JQL（Jira Query Language）允许您在一个查询框内完成多字段、多逻辑的组合检索，替代传统铺满页面的多个独立筛选项。
        </p>
        <el-table :data="helpExamples" size="mini" border stripe>
          <el-table-column prop="scene" label="使用场景" width="160"></el-table-column>
          <el-table-column prop="syntax" label="示例语句">
            <template slot-scope="{ row }">
              <code class="help-code" @click="applyExampleFromHelp(row.syntax)">{{ row.syntax }}</code>
            </template>
          </el-table-column>
          <el-table-column prop="note" label="说明" width="180"></el-table-column>
        </el-table>
        <div class="help-tip">
          <i class="el-icon-info"></i> 点击上方任意示例语句即可直接填入查询框并执行！
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import { OPERATOR_META, JQL_PRESETS } from '../data/mockIssues';
import {
  parseJql,
  visualConditionsToJql,
  astToVisualConditions,
  getJqlAutocompleteContext
} from '../utils/jqlParser';

const HISTORY_STORAGE_KEY = 'vue2_jql_search_history_v1';

export default {
  name: 'JqlSearchBar',
  props: {
    // 双向绑定的 JQL 字符串
    value: {
      type: String,
      default: ''
    },
    // 字段元数据定义
    fields: {
      type: Array,
      required: true
    },
    // 常用筛选预设
    presets: {
      type: Array,
      default: () => JQL_PRESETS
    },
    // 占位提示文案
    placeholder: {
      type: String,
      default: '点击添加筛选条件，或直接输入关键词 / 切换 JQL 模式...'
    }
  },
  data() {
    return {
      mode: 'visual', // 'visual' | 'jql'
      isFocused: false,
      dropdownVisible: false,
      visualDraftText: '',
      visualConditions: [],
      orderBy: [],
      jqlText: this.value || '',
      builderStep: 'FIELD', // 'FIELD' | 'DETAIL' | 'ORDER'
      editingIndex: -1,
      draftCondition: {
        logic: 'AND',
        fieldSchema: null,
        operator: '=',
        singleValue: '',
        values: []
      },
      draftOrder: {
        field: 'created',
        direction: 'DESC'
      },
      autocomplete: {
        stage: 'FIELD',
        prefix: '',
        replaceStart: 0,
        replaceEnd: 0,
        suggestions: []
      },
      activeSuggestionIdx: 0,
      searchHistory: [],
      helpVisible: false,
      stageLabelMap: {
        FIELD: '选择字段',
        OPERATOR: '选择操作符',
        VALUE: '输入或选择值',
        IN_SEP: '继续或结束列表',
        LOGIC: '逻辑连接或排序',
        ORDER_BY: '排序关键字',
        ORDER_FIELD: '排序字段',
        ORDER_DIR: '排序方向'
      },
      kindTextMap: {
        field: '字段',
        operator: '操作',
        value: '值',
        func: '函数',
        logic: '逻辑',
        keyword: '关键字'
      },
      helpExamples: [
        { scene: '精确与多值匹配', syntax: 'project = "CRM" AND status IN ("待处理", "进行中")', note: '支持 =, !=, IN, NOT IN' },
        { scene: '动态当前用户', syntax: 'assignee = currentUser() AND status != "已完成"', note: 'currentUser() 自动匹配当前人' },
        { scene: '优先级与数值比较', syntax: 'priority >= "High" AND storyPoints >= 5', note: '支持 >, >=, <, <=' },
        { scene: '文本模糊搜索', syntax: 'summary ~ "渲染" OR labels = "性能"', note: '~ 表示包含，!~ 表示不包含' },
        { scene: '相对日期与空值', syntax: 'created >= -7d AND assignee IS NOT EMPTY', note: '支持 -7d, -30d, startOfDay()' },
        { scene: '括号优先级与排序', syntax: '(type = "Bug" OR priority = "Highest") ORDER BY created DESC', note: '支持任意括号嵌套与排序' }
      ]
    };
  },
  computed: {
    /**
     * 实时校验当前 JQL 文本的语法合法性
     */
    syntaxStatus() {
      return parseJql(this.jqlText, this.fields);
    },
    /**
     * 根据输入关键词过滤可视化面板中的字段列表
     */
    filteredFields() {
      const kw = this.visualDraftText.trim().toLowerCase();
      if (!kw) return this.fields;
      return this.fields.filter(
        (f) => f.label.toLowerCase().includes(kw) || f.key.toLowerCase().includes(kw)
      );
    },
    /**
     * 支持排序的字段列表
     */
    sortableFields() {
      return this.fields.filter((f) => f.sortable !== false);
    },
    /**
     * 当前是否存在任意查询条件或输入内容
     */
    hasAnyQuery() {
      return (
        this.visualConditions.length > 0 ||
        this.orderBy.length > 0 ||
        Boolean(this.jqlText.trim()) ||
        Boolean(this.visualDraftText.trim())
      );
    }
  },
  watch: {
    value: {
      immediate: true,
      handler(newVal) {
        if (newVal !== this.jqlText) {
          this.syncFromExternalJql(newVal || '');
        }
      }
    }
  },
  mounted() {
    this.loadHistory();
    document.addEventListener('click', this.handleOutsideClick);
  },
  beforeDestroy() {
    document.removeEventListener('click', this.handleOutsideClick);
  },
  methods: {
    /**
     * 从外部传入的 JQL 字符串同步组件内部状态
     * @param {string} rawJql - 外部 JQL 字符串
     */
    syncFromExternalJql(rawJql) {
      this.jqlText = rawJql;
      const parsed = parseJql(rawJql, this.fields);
      if (parsed.valid) {
        const { conditions } = astToVisualConditions(parsed.ast);
        this.visualConditions = conditions;
        this.orderBy = parsed.orderBy || [];
      }
    },

    /**
     * 处理点击查询框外部区域，关闭下拉面板
     * @param {MouseEvent} e - 点击事件
     */
    handleOutsideClick(e) {
      if (this.$refs.wrapperRef && !this.$refs.wrapperRef.contains(e.target)) {
        this.isFocused = false;
        this.dropdownVisible = false;
      }
    },

    /**
     * 点击查询框空白区域时自动聚焦对应输入框
     */
    handleBoxClick() {
      this.isFocused = true;
      if (this.mode === 'visual') {
        this.$nextTick(() => {
          this.$refs.visualInputRef && this.$refs.visualInputRef.focus();
        });
      } else {
        this.$nextTick(() => {
          this.$refs.jqlInputRef && this.$refs.jqlInputRef.focus();
        });
      }
    },

    /**
     * 切换可视化胶囊模式与 JQL 源码模式
     */
    toggleMode() {
      if (this.mode === 'visual') {
        this.jqlText = visualConditionsToJql(this.visualConditions, this.orderBy);
        this.mode = 'jql';
        this.dropdownVisible = false;
        this.$nextTick(() => {
          this.$refs.jqlInputRef && this.$refs.jqlInputRef.focus();
          this.updateJqlAutocomplete();
        });
      } else {
        const parsed = parseJql(this.jqlText, this.fields);
        if (!parsed.valid) {
          this.$message.warning(`当前 JQL 存在语法错误，请修正后再切换：${parsed.error.message}`);
          return;
        }
        const { conditions } = astToVisualConditions(parsed.ast);
        this.visualConditions = conditions;
        this.orderBy = parsed.orderBy || [];
        this.mode = 'visual';
        this.builderStep = 'FIELD';
        this.dropdownVisible = false;
      }
    },

    /**
     * 获取字段的中文显示名称
     * @param {string} fieldKey - 字段标识
     * @returns {string} 中文标签
     */
    getFieldLabel(fieldKey) {
      const found = this.fields.find((f) => f.key === fieldKey);
      return found ? found.label : fieldKey;
    },

    /**
     * 获取操作符的友好显示名称
     * @param {string} op - 操作符
     * @returns {string} 中文描述
     */
    getOperatorLabel(op) {
      return OPERATOR_META[op] ? OPERATOR_META[op].label : op;
    },

    /**
     * 格式化胶囊中展示的值文本
     * @param {Object} cond - 条件对象
     * @returns {string} 展示文本
     */
    formatChipValues(cond) {
      if (!cond.values || cond.values.length === 0) return '';
      if (cond.values.length > 2) {
        return `${cond.values.slice(0, 2).join(', ')} 等${cond.values.length}项`;
      }
      return cond.values.join(', ');
    },

    /**
     * 判断字段是否配置了枚举/选项列表
     * @param {Object} schema - 字段元数据
     * @returns {boolean} 是否存在预设选项
     */
    hasFieldOptions(schema) {
      return schema.type !== 'date' && Array.isArray(schema.options) && schema.options.length > 0;
    },

    /**
     * 判断操作符是否为多值集合操作符
     * @param {string} op - 操作符
     * @returns {boolean} 是否为 IN / NOT IN
     */
    isMultiOperator(op) {
      return op === 'IN' || op === 'NOT IN';
    },

    /**
     * 可视化输入框获取焦点
     */
    handleVisualFocus() {
      this.isFocused = true;
      this.builderStep = 'FIELD';
      this.editingIndex = -1;
      this.dropdownVisible = true;
    },

    /**
     * 可视化输入框输入时保持字段引导面板展开
     */
    handleVisualInput() {
      this.builderStep = 'FIELD';
      this.dropdownVisible = true;
    },

    /**
     * 可视化输入框按 Enter：若有输入文本则作为关键词条件或选中唯一匹配字段，否则直接触发查询
     */
    handleVisualEnter() {
      const text = this.visualDraftText.trim();
      if (!text) {
        this.dropdownVisible = false;
        this.emitSearch(true);
        return;
      }
      // 添加自由文本检索胶囊
      this.visualConditions.push({
        id: `cond_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'FULLTEXT',
        logic: 'AND',
        field: '__fulltext__',
        operator: '~',
        values: [text]
      });
      this.visualDraftText = '';
      this.syncVisualToJqlAndSearch();
    },

    /**
     * 可视化输入框按退格键：当输入为空时删除最后一个条件胶囊
     */
    handleVisualBackspace() {
      if (!this.visualDraftText && this.visualConditions.length > 0) {
        this.visualConditions.pop();
        this.syncVisualToJqlAndSearch();
      }
    },

    /**
     * 判断指定索引的条件胶囊前是否需要显示 AND / OR 逻辑徽章
     * @param {number} index - 条件索引
     * @returns {boolean} 是否显示逻辑徽章
     */
    shouldShowLogic(index) {
      if (index === 0) return false;
      const cond = this.visualConditions[index];
      if (!cond || cond.type === 'RPAREN') return false;
      const prev = this.visualConditions[index - 1];
      if (prev && prev.type === 'LPAREN') return false;
      return true;
    },

    /**
     * 在可视化模式下快速插入左括号或右括号分组胶囊
     * @param {'LPAREN'|'RPAREN'} type - 括号类型
     */
    appendParenToken(type) {
      this.visualConditions.push({
        id: `${type.toLowerCase()}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type,
        logic: 'AND'
      });
      this.jqlText = visualConditionsToJql(this.visualConditions, this.orderBy);
      this.$emit('input', this.jqlText);
      const parsed = parseJql(this.jqlText, this.fields);
      if (parsed.valid) {
        this.emitSearch(false);
      }
    },

    /**
     * 切换某个条件胶囊的 AND / OR 逻辑连接符
     * @param {number} index - 条件索引
     */
    toggleConditionLogic(index) {
      const cond = this.visualConditions[index];
      if (!cond) return;
      this.$set(cond, 'logic', cond.logic === 'OR' ? 'AND' : 'OR');
      this.syncVisualToJqlAndSearch();
    },

    /**
     * 删除指定索引的条件胶囊
     * @param {number} index - 条件索引
     */
    removeCondition(index) {
      this.visualConditions.splice(index, 1);
      if (this.visualConditions.length > 0 && index === 0) {
        this.visualConditions[0].logic = 'AND';
      }
      this.syncVisualToJqlAndSearch();
    },

    /**
     * 点击某个字段开始新建条件
     * @param {Object} fieldSchema - 字段元数据
     */
    selectBuilderField(fieldSchema) {
      this.editingIndex = -1;
      const defaultOp = fieldSchema.operators[0] || '=';
      this.draftCondition = {
        logic: 'AND',
        fieldSchema,
        operator: defaultOp,
        singleValue: fieldSchema.options && fieldSchema.options[0] ? fieldSchema.options[0].value : '',
        values: []
      };
      this.visualDraftText = '';
      this.builderStep = 'DETAIL';
      this.dropdownVisible = true;
    },

    /**
     * 点击已有胶囊进行编辑
     * @param {number} index - 条件索引
     */
    openEditCondition(index) {
      const cond = this.visualConditions[index];
      if (!cond || cond.type === 'LPAREN' || cond.type === 'RPAREN') return;
      if (cond.type === 'FULLTEXT') {
        this.$prompt('修改全文检索关键词', '编辑关键词', {
          inputValue: cond.values[0] || '',
          confirmButtonText: '确定',
          cancelButtonText: '取消'
        })
          .then(({ value }) => {
            if (value && value.trim()) {
              this.$set(cond, 'values', [value.trim()]);
              this.syncVisualToJqlAndSearch();
            }
          })
          .catch(() => {});
        return;
      }

      const schema = this.fields.find((f) => f.key === cond.field);
      if (!schema) return;
      this.editingIndex = index;
      this.draftCondition = {
        logic: cond.logic || 'AND',
        fieldSchema: schema,
        operator: cond.operator,
        singleValue: cond.values && cond.values[0] ? cond.values[0] : '',
        values: [...(cond.values || [])]
      };
      this.builderStep = 'DETAIL';
      this.dropdownVisible = true;
      this.isFocused = true;
    },

    /**
     * 切换草稿条件的操作符时同步单值与多值状态
     * @param {string} newOp - 新操作符
     */
    handleDraftOperatorChange(newOp) {
      if (this.isMultiOperator(newOp)) {
        if (this.draftCondition.values.length === 0 && this.draftCondition.singleValue) {
          this.draftCondition.values = [this.draftCondition.singleValue];
        }
      } else if (!this.draftCondition.singleValue && this.draftCondition.values.length > 0) {
        this.draftCondition.singleValue = this.draftCondition.values[0];
      }
    },

    /**
     * 确认添加或保存编辑后的条件胶囊
     */
    confirmDraftCondition() {
      const { fieldSchema, operator, singleValue, values, logic } = this.draftCondition;
      let finalValues = [];
      if (operator !== 'IS EMPTY' && operator !== 'IS NOT EMPTY') {
        if (this.isMultiOperator(operator)) {
          finalValues = values.filter((v) => String(v).trim() !== '');
          if (finalValues.length === 0) {
            this.$message.warning('请至少选择一个或输入一个筛选值');
            return;
          }
        } else {
          if (singleValue === null || singleValue === undefined || String(singleValue).trim() === '') {
            this.$message.warning('请输入或选择筛选值');
            return;
          }
          finalValues = [String(singleValue).trim()];
        }
      }

      const newItem = {
        id:
          this.editingIndex >= 0
            ? this.visualConditions[this.editingIndex].id
            : `cond_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'CONDITION',
        logic: this.editingIndex === 0 ? 'AND' : logic,
        field: fieldSchema.key,
        operator,
        values: finalValues
      };

      if (this.editingIndex >= 0) {
        this.$set(this.visualConditions, this.editingIndex, newItem);
      } else {
        this.visualConditions.push(newItem);
      }

      this.dropdownVisible = false;
      this.builderStep = 'FIELD';
      this.editingIndex = -1;
      this.syncVisualToJqlAndSearch();
    },

    /**
     * 打开排序规则设置面板
     */
    openOrderPopover() {
      if (this.mode === 'jql') {
        this.$message.info('JQL 源码模式下可直接在末尾输入 ORDER BY 字段 DESC/ASC');
        return;
      }
      if (this.orderBy.length > 0) {
        this.draftOrder = { ...this.orderBy[0] };
      } else {
        this.draftOrder = {
          field: this.sortableFields[0] ? this.sortableFields[0].key : '',
          direction: 'DESC'
        };
      }
      this.builderStep = 'ORDER';
      this.dropdownVisible = true;
      this.isFocused = true;
    },

    /**
     * 应用排序规则
     */
    confirmOrderBy() {
      if (this.draftOrder.field) {
        this.orderBy = [{ ...this.draftOrder }];
      }
      this.dropdownVisible = false;
      this.builderStep = 'FIELD';
      this.syncVisualToJqlAndSearch();
    },

    /**
     * 清除排序规则
     */
    clearOrderBy() {
      this.orderBy = [];
      this.dropdownVisible = false;
      this.builderStep = 'FIELD';
      this.syncVisualToJqlAndSearch();
    },

    /**
     * 将可视化条件同步为 JQL 字符串并触发搜索
     */
    syncVisualToJqlAndSearch() {
      this.jqlText = visualConditionsToJql(this.visualConditions, this.orderBy);
      this.$emit('input', this.jqlText);
      this.emitSearch(true);
    },

    /**
     * 应用快捷预设或历史记录
     * @param {string} jql - 目标 JQL 语句
     */
    applyPresetOrHistory(jql) {
      this.syncFromExternalJql(jql);
      this.$emit('input', this.jqlText);
      this.dropdownVisible = false;
      this.emitSearch(true);
    },

    /**
     * 从语法帮助弹窗点击示例直接应用
     * @param {string} syntax - 示例 JQL
     */
    applyExampleFromHelp(syntax) {
      this.helpVisible = false;
      this.applyPresetOrHistory(syntax);
    },

    /**
     * JQL 源码输入框聚焦
     */
    handleJqlFocus() {
      this.isFocused = true;
      this.updateJqlAutocomplete();
    },

    /**
     * JQL 源码输入变化
     */
    handleJqlInput() {
      this.$emit('input', this.jqlText);
      this.updateJqlAutocomplete();
    },

    /**
     * JQL 源码输入框按键松开时刷新光标补全（忽略上下/回车）
     * @param {KeyboardEvent} e - 键盘事件
     */
    handleJqlKeyup(e) {
      if (['ArrowUp', 'ArrowDown', 'Enter', 'Escape', 'Tab'].includes(e.key)) return;
      this.updateJqlAutocomplete();
    },

    /**
     * 根据当前光标位置更新 JQL 自动补全列表
     */
    updateJqlAutocomplete() {
      const inputEl = this.$refs.jqlInputRef;
      const cursorPos = inputEl ? inputEl.selectionStart : this.jqlText.length;
      const ctx = getJqlAutocompleteContext(this.jqlText, cursorPos, this.fields);
      this.autocomplete = ctx;
      this.activeSuggestionIdx = 0;
      this.dropdownVisible = ctx.suggestions.length > 0;
    },

    /**
     * 上下移动补全高亮项
     * @param {number} delta - 偏移量 (+1 或 -1)
     */
    moveSuggestion(delta) {
      const len = this.autocomplete.suggestions.length;
      if (!this.dropdownVisible || len === 0) return;
      this.activeSuggestionIdx = (this.activeSuggestionIdx + delta + len) % len;
    },

    /**
     * 将当前高亮的补全建议插入到光标处
     */
    applyActiveSuggestion() {
      if (!this.dropdownVisible || this.autocomplete.suggestions.length === 0) return;
      const item = this.autocomplete.suggestions[this.activeSuggestionIdx];
      if (item) {
        this.applySuggestion(item);
      }
    },

    /**
     * 执行单个自动补全建议的文本替换
     * @param {Object} item - 补全建议项
     */
    applySuggestion(item) {
      const { replaceStart, replaceEnd } = this.autocomplete;
      const before = this.jqlText.slice(0, replaceStart);
      const after = this.jqlText.slice(replaceEnd);
      this.jqlText = `${before}${item.value}${after}`;
      const newCursor = before.length + item.value.length;
      this.$emit('input', this.jqlText);

      this.$nextTick(() => {
        const inputEl = this.$refs.jqlInputRef;
        if (inputEl) {
          inputEl.focus();
          inputEl.setSelectionRange(newCursor, newCursor);
        }
        this.updateJqlAutocomplete();
      });
    },

    /**
     * JQL 源码模式按下 Enter：如果下拉面板打开且用户未直接提交，优先上屏；否则执行查询
     */
    handleJqlEnter() {
      if (this.dropdownVisible && this.autocomplete.suggestions.length > 0 && this.autocomplete.prefix) {
        this.applyActiveSuggestion();
        return;
      }
      this.dropdownVisible = false;
      this.emitSearch(true);
    },

    /**
     * 关闭下拉面板
     */
    closeDropdown() {
      this.dropdownVisible = false;
      this.builderStep = 'FIELD';
    },

    /**
     * 清空所有条件与输入
     */
    handleClearAll() {
      this.visualConditions = [];
      this.orderBy = [];
      this.visualDraftText = '';
      this.jqlText = '';
      this.dropdownVisible = false;
      this.$emit('input', '');
      this.$emit('clear');
      this.emitSearch(false);
    },

    /**
     * 触发查询事件并记录历史
     * @param {boolean} saveHistory - 是否写入历史记录
     */
    emitSearch(saveHistory = false) {
      const parsed = parseJql(this.jqlText, this.fields);
      if (this.mode === 'jql' && !parsed.valid) {
        this.$message.error(`JQL 语法错误：${parsed.error.message}`);
        return;
      }
      if (saveHistory && this.jqlText.trim()) {
        this.pushHistory(this.jqlText.trim());
      }
      this.$emit('search', {
        jql: this.jqlText.trim(),
        ast: parsed.ast,
        orderBy: parsed.orderBy,
        conditions: this.visualConditions,
        valid: parsed.valid
      });
    },

    /**
     * 从本地存储加载历史查询记录
     */
    loadHistory() {
      try {
        const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
        this.searchHistory = raw ? JSON.parse(raw) : [];
      } catch (e) {
        this.searchHistory = [];
      }
    },

    /**
     * 保存一条查询记录到历史列表（最多保留 6 条去重记录）
     * @param {string} jql - 查询语句
     */
    pushHistory(jql) {
      const next = [jql, ...this.searchHistory.filter((item) => item !== jql)].slice(0, 6);
      this.searchHistory = next;
      try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        // 忽略存储配额异常
      }
    },

    /**
     * 清空本地历史查询记录
     */
    clearHistory() {
      this.searchHistory = [];
      try {
        localStorage.removeItem(HISTORY_STORAGE_KEY);
      } catch (e) {
        // 忽略异常
      }
    }
  }
};
</script>

<style scoped>
.jql-search-wrapper {
  position: relative;
  width: 100%;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

.jql-search-box {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 4px 6px 4px 6px;
  background: #ffffff;
  border: 1.5px solid #dcdfe6;
  border-radius: 8px;
  transition: all 0.2s ease;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
  cursor: text;
}

.jql-search-box:hover {
  border-color: #b3c0d1;
}

.jql-search-box.is-focused {
  border-color: #409eff;
  box-shadow: 0 0 0 3px rgba(64, 158, 255, 0.14);
}

.jql-search-box.is-error {
  border-color: #f56c6c;
  box-shadow: 0 0 0 3px rgba(245, 108, 108, 0.14);
}

.mode-switch-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  height: 30px;
  padding: 0 10px;
  margin-right: 8px;
  border-radius: 6px;
  background: #f0f5ff;
  color: #2f54eb;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  user-select: none;
  transition: background 0.18s;
}

.mode-switch-btn:hover {
  background: #d6e4ff;
}

.jql-search-box.is-jql-mode .mode-switch-btn {
  background: #2b2f3a;
  color: #ffd666;
}

.visual-tokens-area {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.jql-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 8px;
  border-radius: 5px;
  background: #f4f6f9;
  border: 1px solid #e4e7ed;
  font-size: 12px;
  color: #303133;
  cursor: pointer;
  transition: all 0.15s;
}

.jql-chip:hover {
  background: #ecf5ff;
  border-color: #b3d8ff;
}

.jql-chip.is-fulltext {
  background: #f0f9eb;
  border-color: #e1f3d8;
}

.jql-chip.is-order {
  background: #fdf6ec;
  border-color: #faecd8;
}

.jql-chip.is-paren {
  background: #f0f5ff;
  border-color: #adc6ff;
  padding: 0 6px;
}

.chip-paren-char {
  font-family: Consolas, Monaco, monospace;
  font-weight: 800;
  font-size: 14px;
  color: #2f54eb;
}

.paren-quick-btns {
  display: inline-flex;
  gap: 4px;
}

.paren-quick-btns ::v-deep .el-button {
  padding: 2px 8px;
  font-family: Consolas, Monaco, monospace;
  font-weight: 700;
}

.chip-logic {
  padding: 1px 5px;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.chip-logic.is-and {
  background: #e6f7ff;
  color: #1890ff;
}

.chip-logic.is-or {
  background: #fff7e6;
  color: #fa8c16;
}

.chip-field {
  font-weight: 600;
  color: #303133;
}

.chip-op {
  color: #409eff;
  font-family: Consolas, Monaco, monospace;
  font-weight: 600;
}

.chip-val {
  color: #1f2d3d;
  background: #ffffff;
  padding: 1px 6px;
  border-radius: 3px;
  border: 1px solid #ebeef5;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chip-remove {
  color: #909399;
  font-size: 12px;
  padding: 2px;
  border-radius: 50%;
}

.chip-remove:hover {
  color: #f56c6c;
  background: rgba(245, 108, 108, 0.12);
}

.visual-inline-input {
  flex: 1;
  min-width: 180px;
  height: 30px;
  border: none;
  outline: none;
  font-size: 13px;
  color: #303133;
  background: transparent;
}

.jql-code-area {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
}

.jql-code-input {
  width: 100%;
  height: 32px;
  border: none;
  outline: none;
  font-family: 'Fira Code', Consolas, Monaco, monospace;
  font-size: 13px;
  color: #1f2d3d;
  background: transparent;
}

.search-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  margin-left: 8px;
}

.syntax-badge {
  display: inline-flex;
  align-items: center;
  font-size: 16px;
  margin-right: 4px;
}

.syntax-badge.is-valid {
  color: #67c23a;
}

.syntax-badge.is-invalid {
  color: #f56c6c;
}

.action-icon-btn {
  padding: 6px;
  font-size: 15px;
  color: #909399;
}

.action-icon-btn:hover,
.action-icon-btn.is-active {
  color: #409eff;
}

.search-submit-btn {
  margin-left: 4px;
  border-radius: 6px;
}

.jql-error-bar {
  margin-top: 6px;
  padding: 6px 12px;
  border-radius: 6px;
  background: #fef0f0;
  border: 1px solid #fde2e2;
  color: #f56c6c;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.jql-dropdown-panel,
.jql-autocomplete-panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  z-index: 2000;
  background: #ffffff;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.12);
  overflow: hidden;
}

.builder-columns {
  display: flex;
  min-height: 280px;
  max-height: 380px;
}

.builder-col {
  padding: 12px 14px;
  overflow-y: auto;
}

.builder-col-fields {
  width: 44%;
  border-right: 1px solid #f0f2f5;
}

.builder-col-presets {
  width: 56%;
  background: #fafbfc;
}

.panel-section-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  font-weight: 600;
  color: #909399;
  margin-bottom: 8px;
}

.sub-tip {
  font-weight: 400;
  font-size: 11px;
}

.field-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 7px 10px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  transition: background 0.15s;
}

.field-item:hover {
  background: #ecf5ff;
  color: #409eff;
}

.field-key {
  font-family: Consolas, Monaco, monospace;
  font-size: 12px;
  color: #909399;
}

.preset-list,
.history-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.preset-item {
  padding: 8px 10px;
  background: #ffffff;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s;
}

.preset-item:hover {
  border-color: #409eff;
  background: #f5f9ff;
}

.preset-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #303133;
}

.preset-name i {
  color: #e6a23c;
}

.preset-desc {
  margin-top: 2px;
  font-size: 11px;
  color: #909399;
}

.history-title {
  margin-top: 14px;
}

.history-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 5px;
  font-size: 12px;
  color: #606266;
  cursor: pointer;
}

.history-item:hover {
  background: #eef2f8;
  color: #303133;
}

.history-jql {
  font-family: Consolas, Monaco, monospace;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty-tip {
  padding: 16px 8px;
  font-size: 12px;
  color: #909399;
  text-align: center;
}

.builder-detail {
  padding: 14px 16px;
}

.detail-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f0f2f5;
  margin-bottom: 12px;
}

.detail-title {
  font-size: 14px;
  color: #303133;
}

.detail-key {
  font-family: Consolas, Monaco, monospace;
  color: #909399;
  font-size: 12px;
}

.detail-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.row-label {
  width: 78px;
  line-height: 32px;
  font-size: 13px;
  color: #606266;
  flex-shrink: 0;
}

.date-input-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.date-quick-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.quick-date-tag {
  cursor: pointer;
}

/* 修复 Element UI 多选框在弹窗/面板初次挂载时 tag 换行溢出边框的问题 */
.jql-multi-select {
  width: 380px;
  max-width: 100%;
  position: relative;
}

.jql-multi-select ::v-deep .el-select__tags {
  position: relative;
  top: auto;
  transform: none;
  max-width: none !important;
  width: 100%;
  min-height: 32px;
  padding: 3px 30px 3px 6px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  z-index: 2;
  box-sizing: border-box;
  pointer-events: none;
}

.jql-multi-select ::v-deep .el-select__tags .el-tag,
.jql-multi-select ::v-deep .el-select__input {
  pointer-events: auto;
}

.jql-multi-select ::v-deep .el-select__tags .el-tag {
  margin: 0;
}

.jql-multi-select ::v-deep .el-select__input {
  margin-left: 4px;
  height: 24px;
  line-height: 24px;
}

.jql-multi-select ::v-deep .el-input {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
}

.jql-multi-select ::v-deep .el-input__inner {
  height: 100% !important;
  min-height: 32px;
}

.detail-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid #f0f2f5;
}

.autocomplete-header {
  display: flex;
  justify-content: space-between;
  padding: 7px 12px;
  background: #f5f7fa;
  border-bottom: 1px solid #ebeef5;
  font-size: 12px;
  color: #606266;
}

.autocomplete-hint {
  color: #909399;
  font-size: 11px;
}

.autocomplete-list {
  max-height: 260px;
  overflow-y: auto;
  padding: 4px;
}

.autocomplete-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 7px 10px;
  border-radius: 5px;
  cursor: pointer;
  font-size: 13px;
}

.autocomplete-item.is-active {
  background: #ecf5ff;
}

.item-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.kind-badge {
  font-size: 11px;
  padding: 1px 5px;
  border-radius: 3px;
  font-weight: 600;
}

.kind-field {
  background: #e6f7ff;
  color: #1890ff;
}

.kind-operator {
  background: #f9f0ff;
  color: #722ed1;
}

.kind-value {
  background: #f6ffed;
  color: #52c41a;
}

.kind-func {
  background: #fff7e6;
  color: #fa8c16;
}

.kind-logic,
.kind-keyword {
  background: #f0f2f5;
  color: #606266;
}

.item-label {
  font-family: Consolas, Monaco, monospace;
  font-weight: 600;
  color: #303133;
}

.item-sublabel {
  color: #606266;
  font-size: 12px;
}

.item-desc {
  color: #909399;
  font-size: 12px;
}

.help-intro {
  margin: 0 0 12px 0;
  color: #606266;
  font-size: 13px;
  line-height: 1.6;
}

.help-code {
  font-family: Consolas, Monaco, monospace;
  font-size: 12px;
  color: #2f54eb;
  background: #f0f5ff;
  padding: 2px 6px;
  border-radius: 4px;
  cursor: pointer;
}

.help-code:hover {
  text-decoration: underline;
}

.help-tip {
  margin-top: 12px;
  font-size: 12px;
  color: #909399;
}
</style>
