<script setup lang="ts">
import { ref, computed } from 'vue'
import { tokenizer } from '@/API/tokenizerAPI'

// ── 响应式状态 ────────────────────────────────────────
const inputText = ref('南京市长江大桥')
const resultText = ref('')
const selectedMode = ref('cut')
const extraParam = ref('')
const isProcessing = ref(false)

// ── 分词模式选项 ─────────────────────────────────────
const modeOptions = [
  { value: 'cut', label: '默认分词 (cut)' },
  { value: 'cutHMM', label: 'HMM 模型 (cutHMM)' },
  { value: 'cutAll', label: '全模式 (cutAll)' },
  { value: 'cutForSearch', label: '搜索引擎模式 (cutForSearch)' },
  { value: 'cutSmall', label: '小粒度 (cutSmall)' },
  { value: 'tag', label: '词性标注 (tag)' },
  { value: 'extract', label: '关键词提取 (extract)' },
  { value: 'textRankExtract', label: 'TextRank 提取 (textRankExtract)' },
]

// 当前模式是否需要额外参数
const showExtraParam = computed(() =>
  ['cutSmall', 'extract', 'textRankExtract', 'cut', 'cutForSearch'].includes(selectedMode.value),
)

const extraParamLabel = computed(() => {
  switch (selectedMode.value) {
    case 'cutSmall':
      return '粒度:'
    case 'extract':
    case 'textRankExtract':
      return 'TopN:'
    case 'cut':
    case 'cutForSearch':
      return '严格模式:'
    default:
      return ''
  }
})

const extraParamPlaceholder = computed(() => {
  switch (selectedMode.value) {
    case 'cutSmall':
      return '如: 3'
    case 'extract':
    case 'textRankExtract':
      return '如: 5'
    case 'cut':
    case 'cutForSearch':
      return 'true / false'
    default:
      return ''
  }
})

// ── 执行分词 ──────────────────────────────────────────
async function execute() {
  if (!inputText.value.trim()) {
    resultText.value = '(请输入文本)'
    return
  }

  isProcessing.value = true
  resultText.value = '（处理中...）'

  try {
    let result: unknown
    const mode = selectedMode.value

    switch (mode) {
      case 'cut': {
        const strict = extraParam.value ? extraParam.value === 'true' : undefined
        result = await tokenizer.cut(inputText.value, strict)
        break
      }
      case 'cutHMM':
        result = await tokenizer.cutHMM(inputText.value)
        break
      case 'cutAll':
        result = await tokenizer.cutAll(inputText.value)
        break
      case 'cutForSearch': {
        const strict = extraParam.value ? extraParam.value === 'true' : undefined
        result = await tokenizer.cutForSearch(inputText.value, strict)
        break
      }
      case 'cutSmall': {
        const size = parseInt(extraParam.value, 10) || 3
        result = await tokenizer.cutSmall(inputText.value, size)
        break
      }
      case 'tag':
        result = await tokenizer.tag(inputText.value)
        break
      case 'extract': {
        const topN = parseInt(extraParam.value, 10) || 5
        result = await tokenizer.extract(inputText.value, topN)
        break
      }
      case 'textRankExtract': {
        const topN = parseInt(extraParam.value, 10) || 5
        result = await tokenizer.textRankExtract(inputText.value, topN)
        break
      }
      default:
        result = await tokenizer.cut(inputText.value)
    }

    resultText.value = formatResult(result, mode)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    resultText.value = `❌ 错误: ${message}`
  } finally {
    isProcessing.value = false
  }
}

// ── 结果格式化 ────────────────────────────────────────
function formatResult(result: unknown, mode: string): string {
  if (result === null || result === undefined) return '(无结果)'
  if (Array.isArray(result)) {
    if (result.length === 0) return '(空)'

    if (mode === 'tag') {
      return result
        .map(
          (r: { word?: string; tag?: string }) =>
            `${r.word ?? '?'}[${r.tag ?? '?'}]`,
        )
        .join(' | ')
    }

    if (mode === 'extract' || mode === 'textRankExtract') {
      return result
        .map(
          (r: { word?: string; weight?: number }) =>
            `${r.word ?? '?'}（权重: ${(r.weight ?? 0).toFixed(4)}）`,
        )
        .join('\n')
    }

    return result.join(' | ')
  }

  return JSON.stringify(result, null, 2)
}
</script>
<template>
  <div class="tokenizer-test">
    <h1 class="title">🧪 分词器测试</h1>

    <!-- 控制栏 -->
    <div class="controls">
      <label class="control-group">
        <span class="label">分词模式:</span>
        <select v-model="selectedMode" class="select">
          <option v-for="opt in modeOptions" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
      </label>

      <label v-if="showExtraParam" class="control-group">
        <span class="label">{{ extraParamLabel }}</span>
        <input
          v-model="extraParam"
          :placeholder="extraParamPlaceholder"
          class="input"
        />
      </label>

      <button class="btn" :disabled="isProcessing" @click="execute">
        {{ isProcessing ? '⏳ 处理中...' : '▶ 执行' }}
      </button>
    </div>

    <!-- 双栏布局 -->
    <div class="panels">
      <div class="panel panel-input">
        <h2 class="panel-title">原始文本</h2>
        <textarea
          v-model="inputText"
          class="textarea"
          placeholder="在此输入待分词的中文文本..."
          rows="12"
        />
      </div>

      <div class="panel panel-output">
        <h2 class="panel-title">分词结果</h2>
        <div class="result-area">
          <pre class="result-text" :class="{ empty: !resultText }">{{ resultText || '（点击「执行」查看结果）' }}</pre>
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped>
.tokenizer-test {
  max-width: 960px;
  margin: 0 auto;
  padding: 24px;
  font-family: 'Segoe UI', 'Microsoft YaHei', sans-serif;
}

.title {
  font-size: 1.5rem;
  margin-bottom: 20px;
  color: #1a1a2e;
}

/* ── 控制栏 ── */
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
  padding: 12px 16px;
  background: #f5f7fa;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.control-group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.label {
  font-size: 0.875rem;
  color: #475569;
  white-space: nowrap;
}

.select,
.input {
  padding: 6px 10px;
  font-size: 0.875rem;
  border: 1px solid #cbd5e1;
  border-radius: 4px;
  background: #fff;
  outline: none;
  transition: border-color 0.2s;
}
.select:focus,
.input:focus {
  border-color: #6366f1;
}
.input {
  width: 110px;
}

.btn {
  padding: 6px 18px;
  font-size: 0.875rem;
  font-weight: 600;
  color: #fff;
  background: #6366f1;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.2s;
}
.btn:hover {
  background: #4f46e5;
}
.btn:disabled {
  background: #a5b4fc;
  cursor: not-allowed;
}

/* ── 双栏面板 ── */
.panels {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.panel {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}

.panel-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: #334155;
  padding: 10px 14px;
  margin: 0;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
}

.textarea {
  display: block;
  width: 100%;
  min-height: 280px;
  padding: 12px 14px;
  font-family: 'Consolas', 'Courier New', monospace;
  font-size: 0.9rem;
  line-height: 1.7;
  border: none;
  outline: none;
  resize: vertical;
  color: #1e293b;
}

.result-area {
  min-height: 280px;
  padding: 12px 14px;
}

.result-text {
  margin: 0;
  font-family: 'Consolas', 'Courier New', monospace;
  font-size: 0.9rem;
  line-height: 1.7;
  color: #1e293b;
  white-space: pre-wrap;
  word-break: break-all;
}
.result-text.empty {
  color: #94a3b8;
}
</style>


