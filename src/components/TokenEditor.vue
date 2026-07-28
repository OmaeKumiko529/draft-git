<script setup lang="ts">
import { ref, watch, onUnmounted } from "vue"
import type { Token } from "@/models"
import { tokenize } from "@/services/tokenizationService"

const props = defineProps<{ modelValue: string; nounMap?: Record<string, string>; blockBoundaries?: number[] }>()
const emit = defineEmits<{ "update:modelValue": [v: string] }>()

const wrapperRef = ref<HTMLElement | null>(null)
const textareaRef = ref<HTMLTextAreaElement | null>(null)
const tokens = ref<Token[]>([])
const hoveredTokenIdx = ref<number | null>(null)
const hoveredGapIdx = ref<number | null>(null)
const tooltipWord = ref<string>("")
const tooltipText = ref<string>("")
const tooltipVisible = ref<boolean>(false)
const tooltipX = ref<number>(0)
const tooltipY = ref<number>(0)

// 可拖拽分隔线
const leftRatio = ref(0.5)
const isDragging = ref(false)

function startDrag(e: MouseEvent) {
  e.preventDefault()
  isDragging.value = true
  document.addEventListener("mousemove", onDrag)
  document.addEventListener("mouseup", stopDrag)
}

function onDrag(e: MouseEvent) {
  if (!wrapperRef.value) return
  const rect = wrapperRef.value.getBoundingClientRect()
  const x = e.clientX - rect.left
  let ratio = x / rect.width
  ratio = Math.max(0.15, Math.min(0.85, ratio))
  leftRatio.value = ratio
}

function stopDrag() {
  isDragging.value = false
  document.removeEventListener("mousemove", onDrag)
  document.removeEventListener("mouseup", stopDrag)
}

onUnmounted(() => {
  document.removeEventListener("mousemove", onDrag)
  document.removeEventListener("mouseup", stopDrag)
})

let tokenizeId = 0

watch(() => props.modelValue, async (val) => {
  if (!val.trim()) { tokens.value = []; return }
  const id = ++tokenizeId
  try {
    const r = await tokenize(val)
    if (id === tokenizeId) {
      tokens.value = r.tokens
    }
  } catch (err) {
    console.error("[TokenEditor] tokenize error:", err)
  }
}, { immediate: true })

function onTextareaInput(e: Event) {
  const el = e.target as HTMLTextAreaElement
  emit("update:modelValue", el.value)
}

function spanClass(idx: number, t: Token): string {
  const cls = ["token-span"]
  if (t.tag === "noun") cls.push("noun")
  if (hoveredTokenIdx.value !== null && Math.abs(idx - hoveredTokenIdx.value) <= 1) cls.push("hl-hover")
  else if (hoveredGapIdx.value !== null && (idx === hoveredGapIdx.value || idx === hoveredGapIdx.value + 1)) cls.push("hl-hover")
  return cls.join(" ")
}

function onNounTooltip(e: MouseEvent, word: string) {
  const desc = props.nounMap?.[word] ?? ""
  if (!desc) return
  tooltipWord.value = word
  tooltipText.value = desc
  tooltipVisible.value = true
  tooltipX.value = e.clientX + 12
  tooltipY.value = e.clientY - 10
}
function hideNounTooltip() {
  tooltipVisible.value = false
}
</script>
<template>
  <div ref="wrapperRef" class="token-editor-wrapper" :class="{ dragging: isDragging }">
    <div class="editor-pane" :style="{ width: leftRatio * 100 + '%' }">
      <div class="pane-header">编辑</div>
      <textarea ref="textareaRef" class="token-textarea" :value="modelValue" @input="onTextareaInput" placeholder="在此输入文本..." spellcheck="false" />
    </div>

    <div class="pane-divider" :class="{ dragging: isDragging }" @mousedown="startDrag">
      <div class="divider-handle" />
    </div>

    <div class="display-pane" :style="{ width: (1 - leftRatio) * 100 + '%' }">
      <div class="pane-header">分词预览</div>
      <div class="token-display" v-if="tokens.length > 0">
        <template v-for="(t, i) in tokens" :key="i">
          <span :data-idx="i" :class="spanClass(i, t)" @mouseenter="hoveredTokenIdx = i; hoveredGapIdx = null" @mouseleave="hoveredTokenIdx = null" @mousemove="(e) => t.tag === 'noun' ? onNounTooltip(e, t.text) : null">{{ t.text }}</span><span v-if="i < tokens.length - 1" class="token-gap" @mouseenter="hoveredGapIdx = i; hoveredTokenIdx = null" @mouseleave="hoveredGapIdx = null"></span>
        </template>
      </div>
      <div class="token-display token-display-empty" v-else>
        <span class="empty-hint">输入文本后将在此显示分词结果</span>
      </div>
    </div>

    <div v-if="tooltipVisible" class="noun-tooltip" :style="{ left: tooltipX + 'px', top: tooltipY + 'px' }">
      <strong>{{ tooltipWord }}</strong>
      <p>{{ tooltipText }}</p>
    </div>
  </div>
</template>
<style scoped>

.token-editor-wrapper { width: 100%; flex: 1; display: flex; flex-direction: row; overflow: hidden; }
.token-editor-wrapper.dragging { cursor: col-resize; user-select: none; }
.editor-pane, .display-pane { display: flex; flex-direction: column; overflow: hidden; }
.editor-pane { flex: none; }
.display-pane { flex: none; }
.pane-header { padding: 6px 14px; font-size: .7rem; font-weight: 600; color: #64748b; background: #f8fafc; border-bottom: 1px solid #e2e8f0; flex-shrink: 0; text-transform: uppercase; letter-spacing: .5px; }
.token-textarea { flex: 1; width: 100%; padding: 12px 14px; border: none; outline: none; resize: none; font-family: "MapleMono", "Consolas", "Courier New", monospace; font-size: .9rem; line-height: 1.7; color: #1e293b; background: #fff; overflow-y: auto; white-space: pre-wrap; word-wrap: break-word; }
.token-textarea:focus { background: #f8fafc; }
.token-textarea::placeholder { color: #94a3b8; }
.token-display { flex: 1; width: 100%; padding: 12px 14px; font-family: "MapleMono", "Consolas", "Courier New", monospace; font-size: .9rem; line-height: 1.7; color: #1e293b; background: #fff; overflow-y: auto; white-space: pre-wrap; word-wrap: break-word; }
.token-display-empty { display: flex; align-items: center; justify-content: center; }
.empty-hint { color: #94a3b8; font-size: .85rem; }
.token-span { display: inline; padding: 2px 0; border-radius: 4px; cursor: default; transition: background .15s; }
.token-span.noun { color: #7c3aed; font-weight: 500; border-bottom: 1px dashed #a78bfa; }
.token-span.hl-hover { background: #e2e8f0; border-radius: 4px; }
.token-gap { display: inline; padding: 0 2px; }

.pane-divider {
  flex: none; width: 6px; cursor: col-resize;
  display: flex; align-items: center; justify-content: center;
  background: transparent; position: relative; z-index: 3;
  transition: background .15s;
}
.pane-divider:hover,
.pane-divider.dragging { background: #e2e8f0; }
.divider-handle {
  width: 3px; height: 40px; border-radius: 2px;
  background: #cbd5e1;
  transition: background .15s, height .15s;
}
.pane-divider:hover .divider-handle,
.pane-divider.dragging .divider-handle {
  background: #6366f1; height: 60px;
}

.noun-tooltip { position: fixed; z-index: 999; background: #1e293b; color: #f1f5f9; padding: 8px 12px; border-radius: 6px; font-size: .75rem; max-width: 260px; box-shadow: 0 4px 12px rgba(0,0,0,.2); pointer-events: none; }
.noun-tooltip strong { color: #a78bfa; }
.noun-tooltip p { margin: 4px 0 0; line-height: 1.4; }
</style>