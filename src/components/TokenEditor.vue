<script setup lang="ts">
import { ref, watch, nextTick, onUnmounted } from "vue"
import type { Token } from "@/models"
import { tokenize } from "@/services/tokenizationService"

const props = defineProps<{ modelValue: string; nounMap?: Record<string, string>; blockBoundaries?: number[] }>()
const emit = defineEmits<{ "update:modelValue": [v: string] }>()

const editorRef = ref<HTMLElement | null>(null)
const tokens = ref<Token[]>([])
const isComposing = ref(false)
const displayHtml = ref("")

// ====== 光标位置保存与恢复 ======

/** 获取光标在容器内的纯文本字符偏移量 */
function getCursorOffset(container: HTMLElement): number | null {
  const sel = window.getSelection()
  if (!sel || !sel.rangeCount) return null
  const range = sel.getRangeAt(0)
  if (!container.contains(range.startContainer)) return null
  const pre = document.createRange()
  pre.selectNodeContents(container)
  pre.setEnd(range.startContainer, range.startOffset)
  return pre.toString().length
}

/** 按纯文本字符偏移量恢复光标 */
function setCursorOffset(container: HTMLElement, offset: number) {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
  let pos = 0
  let node = walker.nextNode() as Text | null
  while (node) {
    if (pos + node.length >= offset) {
      const r = document.createRange()
      r.setStart(node, offset - pos)
      r.collapse(true)
      const sel = window.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(r)
      return
    }
    pos += node.length
    node = walker.nextNode() as Text | null
  }
  // 兜底：光标放到末尾
  const r = document.createRange()
  r.selectNodeContents(container)
  r.collapse(false)
  const sel = window.getSelection()
  sel?.removeAllRanges()
  sel?.addRange(r)
}

// ====== 构建分词高亮 HTML ======

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

function buildHighlightedHtml(ts: Token[], boundaries: number[]): string {
  return ts
    .map((t, i) => {
      const cls = ["token-span"]
      if (t.tag === "noun") cls.push("noun")
      if (boundaries.includes(i)) cls.push("block-start")
      return `<span class="${cls.join(" ")}" data-idx="${i}">${escapeHtml(t.text)}</span>`
    })
    .join("")
}

/** 更新 displayHtml——在 token 发生变化时调用 */
function updateDisplay() {
  if (isComposing.value) return // IME 输入中，不重建 DOM
  if (tokens.value.length === 0) {
    displayHtml.value = props.modelValue ? escapeHtml(props.modelValue) : ""
  } else {
    displayHtml.value = buildHighlightedHtml(tokens.value, props.blockBoundaries ?? [])
  }
}

// displayHtml 变化前保存光标，变化后恢复光标
watch(displayHtml, async () => {
  if (isComposing.value || !editorRef.value) return
  const saved = getCursorOffset(editorRef.value)
  await nextTick()
  if (saved !== null && editorRef.value) {
    setCursorOffset(editorRef.value, saved)
  }
})

// ====== 分词逻辑（带 300ms 防抖） ======

let tokenizeId = 0
let debounceTimer: ReturnType<typeof setTimeout> | null = null

function scheduleTokenize(text: string) {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => doTokenizeNow(text), 300)
}

async function doTokenizeNow(text: string) {
  if (!text.trim()) {
    tokens.value = []
    updateDisplay()
    return
  }
  const id = ++tokenizeId
  try {
    const r = await tokenize(text)
    if (id === tokenizeId) {
      tokens.value = r.tokens
      updateDisplay()
    }
  } catch (err) {
    console.error("[TokenEditor] tokenize error:", err)
  }
}

watch(
  () => props.modelValue,
  (val) => {
    scheduleTokenize(val)
  },
  { immediate: true },
)

// ====== 输入事件 ======

function onInput(e: Event) {
  if (isComposing.value) return // 组合输入中不更新 model
  const el = e.target as HTMLElement
  emit("update:modelValue", el.innerText ?? "")
}

function onCompositionEnd(e: CompositionEvent) {
  isComposing.value = false
  const el = e.target as HTMLElement
  emit("update:modelValue", el.innerText ?? "")
}

// ====== 名词悬浮提示（事件委托） ======

const tooltipWord = ref("")
const tooltipText = ref("")
const tooltipVisible = ref(false)
const tooltipX = ref(0)
const tooltipY = ref(0)

function onMouseOver(e: MouseEvent) {
  const target = e.target as HTMLElement
  const span = target.closest(".token-span.noun") as HTMLElement | null
  if (!span) {
    tooltipVisible.value = false
    return
  }
  const word = span.textContent ?? ""
  const desc = props.nounMap?.[word]
  if (!desc) {
    tooltipVisible.value = false
    return
  }
  tooltipWord.value = word
  tooltipText.value = desc
  tooltipVisible.value = true
  tooltipX.value = e.clientX + 12
  tooltipY.value = e.clientY - 10
}

function onMouseLeave() {
  tooltipVisible.value = false
}

onUnmounted(() => {
  if (debounceTimer) clearTimeout(debounceTimer)
})
</script>
<template>
  <div class="token-editor-inline">
    <div class="inline-header">编辑 / 分词预览</div>
    <div
      ref="editorRef"
      class="inline-body"
      :class="{ 'is-empty': !displayHtml }"
      contenteditable="true"
      spellcheck="false"
      @input="onInput"
      @compositionstart="isComposing = true"
      @compositionend="onCompositionEnd"
      @mouseover="onMouseOver"
      @mouseleave="onMouseLeave"
      v-html="displayHtml"
    />
    <div
      v-if="tooltipVisible"
      class="noun-tooltip"
      :style="{ left: tooltipX + 'px', top: tooltipY + 'px' }"
    >
      <strong>{{ tooltipWord }}</strong>
      <p>{{ tooltipText }}</p>
    </div>
  </div>
</template>
<style scoped>
/* ====== 容器 ====== */
.token-editor-inline {
  width: 100%;
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.inline-header {
  padding: 6px 14px;
  font-size: 0.7rem;
  font-weight: 600;
  color: #64748b;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  flex-shrink: 0;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

/* ====== 编辑区（contenteditable） ====== */
.inline-body {
  flex: 1;
  width: 100%;
  padding: 12px 14px;
  border: none;
  outline: none;
  font-family: "MapleMono", "Consolas", "Courier New", monospace;
  font-size: 0.9rem;
  line-height: 1.7;
  color: #1e293b;
  background: #fff;
  overflow-y: auto;
  white-space: pre-wrap;
  word-wrap: break-word;
  transition: background 0.15s;
}
.inline-body:focus {
  background: #f8fafc;
}
.inline-body.is-empty::before {
  content: "在此输入文本...";
  color: #94a3b8;
}

/* ====== Token 样式（:deep 穿透到 v-html 内容） ====== */
.inline-body :deep(.token-span) {
  display: inline;
  padding: 2px 0;
  border-radius: 4px;
  cursor: default;
  transition: background 0.15s;
}
.inline-body :deep(.token-span.noun) {
  color: #7c3aed;
  font-weight: 500;
  border-bottom: 1px dashed #a78bfa;
}
.inline-body :deep(.token-span:hover) {
  background: #e2e8f0;
  border-radius: 4px;
}
.inline-body :deep(.token-span.block-start) {
  border-left: 2px solid #cbd5e1;
  padding-left: 2px;
}

/* ====== 名词悬浮提示 ====== */
.noun-tooltip {
  position: fixed;
  z-index: 999;
  background: #1e293b;
  color: #f1f5f9;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 0.75rem;
  max-width: 260px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  pointer-events: none;
}
.noun-tooltip strong {
  color: #a78bfa;
}
.noun-tooltip p {
  margin: 4px 0 0;
  line-height: 1.4;
}
</style>