<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from 'vue'
import type { ProjectTreeNode, Token, TokenTag, Block, NounEntry } from '@/models'
import { tokenize } from '@/services/tokenizationService'
import { generateBlockId } from '@/services/idGenerator'
import { nounService } from '@/services/nounService'
import TreeNode from '@/components/TreeNode.vue'

// ── 模拟数据 ──────────────────────────────────────
const mockProjectTree: ProjectTreeNode[] = [
  {
    name: 'sampleProject', path: 'sampleProject', type: 'directory',
    children: [
      {
        name: 'group1', path: 'sampleProject/group1', type: 'directory',
        children: [
          { name: 'text1.dg', path: 'sampleProject/group1/text1.dg', type: 'file', origin: 'text1.md' },
          { name: 'text1.md', path: 'sampleProject/group1/text1.md', type: 'file' },
        ],
      },
      {
        name: 'group2', path: 'sampleProject/group2', type: 'directory',
        children: [
          { name: 'text2.dg', path: 'sampleProject/group2/text2.dg', type: 'file', origin: 'text2.md' },
          { name: 'text2.md', path: 'sampleProject/group2/text2.md', type: 'file' },
        ],
      },
      { name: 'Block.dg', path: 'sampleProject/Block.dg', type: 'file' },
      { name: 'Token.dg', path: 'sampleProject/Token.dg', type: 'file' },
      { name: 'Noun.dg', path: 'sampleProject/Noun.dg', type: 'file' },
    ],
  },
]
const fileContents: Record<string, string> = {
  'sampleProject/group1/text1.md': '好想玩原神，云原神\n南京市长江大桥\n我是拖拉机学院手扶拖拉机专业的',
  'sampleProject/group2/text2.md': '南京市长江大桥',
}
const defaultNouns: NounEntry[] = [
  { text: '原神', discript: '《原神》是由米哈游开发的动作角色扮演游戏', associate: '#file.genshin' },
]

// ── 响应式状态 ────────────────────────────────────
const expandedFolders = ref<Set<string>>(new Set(['sampleProject']))
const selectedFilePath = ref('sampleProject/group1/text1.md')
const editorContent = ref(fileContents['sampleProject/group1/text1.md'] ?? '')
const blocks = ref<Block[]>([])
const blockTokens = ref<Token[][]>([])
const isTokenizing = ref(false)

// Token 交互状态 (per-block)
const hoveredBlockToken = ref<{ bi: number; ti: number } | null>(null)
const hoveredBlockGap = ref<{ bi: number; gi: number } | null>(null)
const selectedBlockTokens = ref<Map<number, Set<number>>>(new Map())

// Block 悬浮信息 (Rule 2)
const blockHoverInfo = ref<{ id: string; type: string; tokens: number; top: number } | null>(null)

// Noun 浮窗 (Rule 3)
const nounTooltip = ref({ visible: false, word: '', desc: '', x: 0, y: 0 })

// DOM refs
const editorPanelRef = ref<HTMLElement | null>(null)
const containerRef = ref<HTMLElement | null>(null)
const blockContentRefs = ref<HTMLElement[]>([])

// ── Computed ──────────────────────────────────────
const nounMap = computed(() => {
  const m: Record<string, string> = {}
  for (const n of nounService.getAll()) { m[n.text] = n.discript }
  return m
})
const nounList = computed(() => nounService.getAll())
const flatTokens = computed(() => blockTokens.value.flat())
const currentBlock = ref<Block | null>(null)
const activeBlockIdx = ref(-1)

// ── 项目树操作 ────────────────────────────────────
function toggleFolder(path: string) {
  const s = new Set(expandedFolders.value)
  s.has(path) ? s.delete(path) : s.add(path)
  expandedFolders.value = s
}
function selectFile(node: ProjectTreeNode) {
  if (node.type !== 'file') return
  selectedFilePath.value = node.path
  let content = ''
  if (node.origin) { content = fileContents[node.origin] ?? '' }
  else if (fileContents[node.path] !== undefined) { content = fileContents[node.path] ?? '' }
  editorContent.value = content
  doTokenize(content)
}

// ── 分词核心 ──────────────────────────────────────
let tokenizeCounter = 0
async function doTokenize(text: string) {
  if (!text.trim()) { blocks.value = []; blockTokens.value = []; return }
  isTokenizing.value = true
  const myId = ++tokenizeCounter
  try {
    const paragraphs = text.split(/\n/)
    const results = await Promise.all(
      paragraphs.map(async (para) => {
        const trimmed = para.trim()
        if (!trimmed) return { block: null as Block | null, tokens: [] as Token[] }
        const { tokens } = await tokenize(trimmed)
        const blockId = await generateBlockId(trimmed)
        return {
          block: { content: trimmed, type: 'text' as const, id: blockId,
            occurrences: tokens.map((t, idx) => ({ id: idx, tokenId: t.id })) },
          tokens,
        }
      })
    )
    if (myId !== tokenizeCounter) return
    const validResults = results.filter(r => r.block !== null)
    blocks.value = validResults.map(r => r.block as Block)
    blockTokens.value = validResults.map(r => r.tokens)
    if (activeBlockIdx.value >= 0 && activeBlockIdx.value < blocks.value.length) {
      currentBlock.value = blocks.value[activeBlockIdx.value]
    } else if (blocks.value.length > 0) {
      activeBlockIdx.value = 0
      currentBlock.value = blocks.value[0]
    } else {
      currentBlock.value = null
    }
  } finally {
    isTokenizing.value = false
  }
}

let preciseCounter = 0
const pendingPrecise = new Set<number>()

async function preciseTokenizeBlock(bi: number, text: string) {
  const myId = ++preciseCounter
  pendingPrecise.add(bi)
  try {
    const { tokens } = await tokenize(text)
    if (myId !== preciseCounter) return // 有更新的请求，丢弃
    if (bi < blockTokens.value.length) {
      blockTokens.value[bi] = tokens
      blockTokens.value = Array.from(blockTokens.value) // 触发响应式
    }
  } finally {
    pendingPrecise.delete(bi)
  }
}

// ── Token 悬浮 / 选中 (Rule 1) ────────────────────
function onTokenEnter(bi: number, ti: number) {
  hoveredBlockToken.value = { bi, ti }
  hoveredBlockGap.value = null
}
function onTokenLeave() { hoveredBlockToken.value = null }
function onGapEnter(bi: number, gi: number) {
  hoveredBlockGap.value = { bi, gi }
  hoveredBlockToken.value = null
}
function onGapLeave() { hoveredBlockGap.value = null }
function onBlockMouseDown(bi: number) {
  selectedBlockTokens.value.set(bi, new Set())
  selectedBlockTokens.value = new Map(selectedBlockTokens.value)
}
function onBlockMouseUp(bi: number) {
  const sel = window.getSelection()
  if (!sel || sel.isCollapsed || !containerRef.value) {
    selectedBlockTokens.value.set(bi, new Set())
    selectedBlockTokens.value = new Map(selectedBlockTokens.value)
    return
  }
  const range = sel.getRangeAt(0)
  const blockContent = containerRef.value.querySelector(`[data-block-idx="${bi}"] .block-content`)
  if (!blockContent) return
  const spans = blockContent.querySelectorAll('span[data-idx]')
  const idxs = new Set<number>()
  spans.forEach((sp) => {
    const spEl = sp as HTMLSpanElement
    if (range.intersectsNode(spEl)) { idxs.add(parseInt(spEl.dataset.idx ?? '0')) }
  })
  selectedBlockTokens.value.set(bi, idxs)
  selectedBlockTokens.value = new Map(selectedBlockTokens.value)
}
function tokenSpanClass(bi: number, ti: number, t: Token): string {
  const cls = ['token-span']
  if (t.tag === 'noun') cls.push('noun')
  const selected = selectedBlockTokens.value.get(bi)
  if (selected && selected.has(ti)) { cls.push('hl-selected'); return cls.join(' ') }
  if (hoveredBlockToken.value && hoveredBlockToken.value.bi === bi) {
    if (Math.abs(ti - hoveredBlockToken.value.ti) <= 1) { cls.push('hl-hover') }
    return cls.join(' ')
  }
  if (hoveredBlockGap.value && hoveredBlockGap.value.bi === bi) {
    if (ti === hoveredBlockGap.value.gi || ti === hoveredBlockGap.value.gi + 1) { cls.push('hl-hover') }
  }
  return cls.join(' ')
}

// ── Block 悬浮信息 (Rule 2) ──────────────────────
function onBlockMouseEnter(bi: number, e: MouseEvent) {
  if (!blocks.value[bi]) return
  const b = blocks.value[bi]
  const target = e.currentTarget as HTMLElement
  const rect = target.getBoundingClientRect()
  const containerRect = containerRef.value?.getBoundingClientRect()
  if (!containerRect) return
  // 在块上方显示，留足 padding 避免盖住上方块的内容 (Rule 2)
  const relativeTop = rect.top - containerRect.top - 52
  blockHoverInfo.value = {
    id: b.id, type: b.type, tokens: b.occurrences.length,
    top: Math.max(0, relativeTop),
  }
}
function onBlockMouseLeave() { blockHoverInfo.value = null }

// ── Noun 浮窗 (Rule 3) ──────────────────────────
function onNounMousemove(e: MouseEvent, word: string) {
  const desc = nounMap.value[word]
  if (!desc) { nounTooltip.value.visible = false; return }
  nounTooltip.value = { visible: true, word, desc, x: e.clientX + 12, y: e.clientY - 10 }
}

// Inspector 面板名词悬浮浮窗 (Rule 3)
function onInspectorNounEnter(e: MouseEvent, n: NounEntry) {
  nounTooltip.value = { visible: true, word: n.text, desc: n.discript, x: e.clientX + 12, y: e.clientY - 10 }
}
function onInspectorNounLeave() {
  nounTooltip.value = { visible: false, word: '', desc: '', x: 0, y: 0 }
}

// ── 光标保存 / 恢复 ──────────────────────────────
let savedCursor = { blockIdx: -1, offset: 0 }

function saveCursor() {
  const sel = window.getSelection()
  if (!sel || !sel.rangeCount) return
  const range = sel.getRangeAt(0)
  const blockContent = range.startContainer?.parentElement?.closest?.('.block-content') as HTMLElement
  if (!blockContent) return
  const blockPar = blockContent.closest?.('[data-block-idx]') as HTMLElement
  if (!blockPar) return
  const bi = parseInt(blockPar.dataset.blockIdx ?? '-1')
  if (bi < 0) return
  const preRange = document.createRange()
  preRange.selectNodeContents(blockContent)
  preRange.setEnd(range.startContainer, range.startOffset)
  savedCursor = { blockIdx: bi, offset: preRange.toString().length }
}

function restoreCursor() {
  if (savedCursor.blockIdx < 0 || !containerRef.value) return
  const blockContent = containerRef.value.querySelector(
    `[data-block-idx="${savedCursor.blockIdx}"] .block-content`
  ) as HTMLElement
  if (!blockContent) return
  const sel = window.getSelection()
  const range = document.createRange()
  const text = blockContent.textContent || ''
  const targetOffset = Math.min(savedCursor.offset, text.length)
  let accumulated = 0
  const walker = document.createTreeWalker(blockContent, NodeFilter.SHOW_TEXT)
  let node: Text | null
  while (node = walker.nextNode() as Text | null) {
    const len = node.textContent?.length || 0
    if (accumulated + len >= targetOffset) {
      range.setStart(node, targetOffset - accumulated)
      range.collapse(true)
      sel?.removeAllRanges()
      sel?.addRange(range)
      blockContent.focus()
      return
    }
    accumulated += len
  }
  range.selectNodeContents(blockContent)
  range.collapse(false)
  sel?.removeAllRanges()
  sel?.addRange(range)
}

// ── 轻量级前端分词 (实时显示用) ──────────────────
let nounCache: Set<string> | null = null
function getNounSet(): Set<string> {
  if (!nounCache) {
    nounCache = new Set()
    for (const n of nounService.getAll()) nounCache.add(n.text)
  }
  return nounCache
}

function lightweightTokenize(text: string): Token[] {
  if (!text || !text.trim()) return []
  const nouns = getNounSet()
  const tokens: Token[] = []
  const idCache = new Map<string, string>()
  
  // 1) 按字符类型分组：中文/英文数字/标点/空格
  const segs: string[] = []
  let cur = '', ctype = 'o'
  const flush = () => { if (cur) { segs.push(cur); cur = '' } }
  
  for (const ch of text) {
    const code = ch.charCodeAt(0)
    let t: string
    if (ch === ' ' || ch === '\t') t = 's'
    else if (code >= 0x4E00 && code <= 0x9FFF) t = 'c'
    else if ((code >= 0x41 && code <= 0x5A) || (code >= 0x61 && code <= 0x7A)) t = 'a'
    else t = 'p'
    if (t !== ctype) { flush(); ctype = t }
    cur += ch
  }
  flush()
  
  // 2) 在每个分组中匹配已知名词（贪心匹配）
  let nid = 0
  for (const seg of segs) {
    if (nouns.size === 0 || seg.length <= 1) {
      const t = seg.trim()
      if (!t) continue
      const tag: TokenTag = nouns.has(t) ? 'noun' : 'common'
      if (!idCache.has(t)) idCache.set(t, 'l_' + (nid++).toString(16))
      tokens.push({ text: t, id: idCache.get(t)!, tag })
      continue
    }
    let pos = 0
    while (pos < seg.length) {
      let matched = false
      // 从长到短匹配已知名词
      for (let len = Math.min(seg.length - pos, 8); len >= 2; len--) {
        const sub = seg.substring(pos, pos + len)
        if (nouns.has(sub)) {
          if (!idCache.has(sub)) idCache.set(sub, 'l_' + (nid++).toString(16))
          tokens.push({ text: sub, id: idCache.get(sub)!, tag: 'noun' })
          pos += len; matched = true; break
        }
      }
      if (!matched) {
        const ch = seg[pos]
        if (!idCache.has(ch)) idCache.set(ch, 'l_' + (nid++).toString(16))
        tokens.push({ text: ch, id: idCache.get(ch)!, tag: 'common' })
        pos++
      }
    }
  }
  return tokens
}


// ── Block 输入 / 按键处理 ─────────────────────────
let inputDebounceTimer = null
async function onBlockInput(bi: number, e: Event) {
  var ie=e as InputEvent
  if(ie.isComposing)return
  if(inputDebounceTimer)clearTimeout(inputDebounceTimer)
  saveCursor()
  var el=e.target as HTMLElement
  var blockText=el.textContent||""
  var texts=blocks.value.map(function(b: Block, i: number){return i===bi?blockText:b.content;})
  editorContent.value=texts.join("\n")
  inputDebounceTimer=setTimeout(async function(){
    inputDebounceTimer=null
    var lt=lightweightTokenize(blockText)
    if(bi<blockTokens.value.length){blockTokens.value[bi]=lt;blockTokens.value=Array.from(blockTokens.value);}
    await nextTick()
    restoreCursor()
    preciseTokenizeBlock(bi,blockText)
  },2000)
}

function onBlockKeydown(bi: number, e: KeyboardEvent) {
  if (e.key === 'Enter') {
    e.preventDefault()
    const sel = window.getSelection()
    if (!sel || !sel.rangeCount) return
    const range = sel.getRangeAt(0)
    const blockContent = range.startContainer?.parentElement?.closest?.('.block-content') as HTMLElement
    if (!blockContent) return
    const preRange = document.createRange()
    preRange.selectNodeContents(blockContent)
    preRange.setEnd(range.startContainer, range.startOffset)
    const before = preRange.toString()
    const after = blockContent.textContent?.slice(before.length) ?? ''
    const newTexts = blocks.value.map((b, i) => i === bi ? before : b.content)
    editorContent.value = newTexts.join('\n') + (after ? '\n' + after : '')
    savedCursor = { blockIdx: bi + 1, offset: 0 }
    doTokenize(editorContent.value).then(() => nextTick().then(restoreCursor))
  }
  else if (e.key === 'Backspace') {
    const sel = window.getSelection()
    if (!sel || !sel.rangeCount) return
    const range = sel.getRangeAt(0)
    const blockContent = range.startContainer?.parentElement?.closest?.('.block-content') as HTMLElement
    if (!blockContent) return
    const preRange = document.createRange()
    preRange.selectNodeContents(blockContent)
    preRange.setEnd(range.startContainer, range.startOffset)
    if (bi > 0 && preRange.toString().length === 0 && (blockContent.textContent?.length ?? 0) === 0) {
      e.preventDefault()
      const prevText = blocks.value[bi - 1]?.content ?? ''
      savedCursor = { blockIdx: bi - 1, offset: prevText.length }
      const newTexts = blocks.value.map((b, i) => i === bi - 1 ? prevText : b.content)
        .filter((_, i) => i !== bi)
      editorContent.value = newTexts.join('\n')
      doTokenize(editorContent.value).then(() => nextTick().then(restoreCursor))
    }
  }
}

// ── 生命周期 ──────────────────────────────────────
onMounted(async () => {
  await nounService.load(defaultNouns)
  doTokenize(editorContent.value)
})

</script>

<template>
  <div class=\"workspace\">
    <header class=\"workspace-header\">
      <div class=\"header-left\">
        <span class=\"logo\">◆</span>
        <h1 class=\"project-name\">sampleProject</h1>
      </div>
      <div class=\"header-center\">
        <span class=\"file-badge\">{{ selectedFilePath }}</span>
      </div>
      <div class=\"header-right\">
        <span v-if=\"isTokenizing\" class=\"status-badge processing\">分词中...</span>
        <span v-else class=\"status-badge ready\">● 就绪</span>
      </div>
    </header>

    <div class=\"workspace-body\">
      <aside class=\"panel panel-tree\">
        <div class=\"panel-header\">项目文件</div>
        <div class=\"tree-container\">
          <div v-for=\"node in mockProjectTree\" :key=\"node.path\" class=\"tree-node-wrapper\">
            <TreeNode
              :node=\"node\" :expanded-folders=\"expandedFolders\" :selected-path=\"selectedFilePath\"
              @toggle=\"toggleFolder\" @select=\"selectFile\"
            />
          </div>
        </div>
      </aside>

      <main class=\"panel panel-editor\" ref=\"editorPanelRef\">
        <div class=\"panel-header\">
          编辑器
          <span class=\"file-label\">{{ selectedFilePath.split('/').pop() }}</span>
        </div>
        <div class=\"block-editor-container\" ref=\"containerRef\">
          <div v-if=\"blocks.length === 0\" class=\"editor-placeholder\">在此输入或编辑文本...</div>
          <div
            v-for=\"(block, bi) in blocks\" :key=\"block.id\"
            class=\"block-paragraph\" :data-block-idx=\"bi\"
            @mouseenter=\"onBlockMouseEnter(bi, $event)\"
            @mouseleave=\"onBlockMouseLeave\"
          >
            <div
              :ref=\"(el) => { if (el) blockContentRefs[bi] = el as HTMLElement }\"
              class=\"block-content\" contenteditable=\"plaintext-only\"
              @input=\"onBlockInput(bi, $event)\"
              @keydown=\"onBlockKeydown(bi, $event)\"
              @mouseup=\"onBlockMouseUp(bi)\"
              @mousedown=\"onBlockMouseDown(bi)\"
            >
              <template v-if=\"blockTokens[bi]\" v-for=\"(t, ti) in blockTokens[bi]\" :key=\"ti\">
                <span
                  :data-idx=\"ti\" :class=\"tokenSpanClass(bi, ti, t)\"
                  @mouseenter=\"onTokenEnter(bi, ti)\"
                  @mouseleave=\"onTokenLeave\"
                  @mousemove=\"(e) => t.tag === 'noun' ? onNounMousemove(e, t.text) : undefined\"
                >{{ t.text }}</span><span
                  v-if=\"ti < blockTokens[bi].length - 1\"
                  class=\"token-gap\"
                  @mouseenter=\"onGapEnter(bi, ti)\"
                  @mouseleave=\"onGapLeave\"
                ></span>
              </template>
            </div>
          </div>
          <div v-if=\"blockHoverInfo\" class=\"block-info-tooltip\" :style=\"{ top: blockHoverInfo.top + 'px' }\">
            <span class=\"bit-label\">type</span>
            <code>{{ blockHoverInfo.type }}</code>
            <span class=\"bit-label\">id</span>
            <code class=\"bit-id\">{{ blockHoverInfo.id }}</code>
            <span class=\"bit-label\">tokens</span>
            <code>{{ blockHoverInfo.tokens }}</code>
          </div>
        </div>
        <div v-if=\"nounTooltip.visible\" class=\"noun-tooltip\" :style=\"{ left: nounTooltip.x + 'px', top: nounTooltip.y + 'px' }\">
          <strong>{{ nounTooltip.word }}</strong>
          <p>{{ nounTooltip.desc }}</p>
        </div>
      </main>

      <aside class=\"panel panel-inspector\">
        <div class=\"panel-header\">检查面板</div>
        <div class=\"inspector-section\">
          <div class=\"section-title\">Token 列表</div>
          <div v-if=\"flatTokens.length === 0\" class=\"empty-hint\">（无词元）</div>
          <div v-else class=\"token-list\">
            <div v-for=\"(token, i) in flatTokens\" :key=\"i\" class=\"token-item\" :class=\"token.tag\">
              <span class=\"token-idx\">{{ i }}</span>
              <span class=\"token-text\">{{ token.text }}</span>
              <span class=\"token-tag\">{{ token.tag }}</span>
              <span class=\"token-id\">{{ token.id }}</span>
            </div>
          </div>
        </div>
        <div v-if=\"currentBlock\" class=\"inspector-section\">
          <div class=\"section-title\">🧱 块信息</div>
          <div class=\"block-info\">
            <div class=\"info-row\"><span class=\"info-label\">type</span><code>{{ currentBlock.type }}</code></div>
            <div class=\"info-row\"><span class=\"info-label\">id</span><code class=\"id-value\">{{ currentBlock.id }}</code></div>
            <div class=\"info-row\"><span class=\"info-label\">tokens</span><code>{{ currentBlock.occurrences.length }}</code></div>
          </div>
        </div>
        <div class=\"inspector-section\">
          <div class=\"section-title\">📖 名词库 <span class=\"hint-tip\">(悬停查看释义)</span></div>
          <div v-for=\"n in nounList\" :key=\"n.text\" class=\"noun-item\"
            @mouseenter=\"onInspectorNounEnter($event, n)\"
            @mouseleave=\"onInspectorNounLeave\"
          >
            <span class=\"noun-word\">{{ n.text }}</span>
          </div>
        </div>
      </aside>
    </div>

    <footer class=\"workspace-footer\">
      <span>文件: {{ selectedFilePath }}</span>
      <span>字数: {{ editorContent.length }}</span>
      <span>词元数: {{ flatTokens.length }}</span>
      <span v-if=\"currentBlock\">块 ID: {{ currentBlock.id }}</span>
    </footer>
  </div>
</template>

<style scoped>
/* ── 整体布局 ─────────────────────────────────── */
.workspace { height: 100vh; display: flex; flex-direction: column; overflow: hidden; background: #fafbfd; }
.workspace-header { display: flex; align-items: center; justify-content: space-between; padding: 0 24px; height: 56px; background: #fff; border-bottom: 1px solid #e2e8f0; flex-shrink: 0; }
.header-left,.header-center,.header-right { display: flex; align-items: center; gap: 12px; }
.logo { font-size: 1.5rem; color: #6366f1; }
.project-name { font-size: 1.25em; font-weight: 700; color: #1e293b; margin: 0; }
.file-badge { font-size: .75rem; color: #64748b; background: #f1f5f9; padding: 2px 10px; border-radius: 12px; }
.status-badge { font-size: .75rem; padding: 4px 12px; border-radius: 12px; font-weight: 500; }
.status-badge.ready { background: #ecfdf5; color: #166534; }
.status-badge.processing { background: #fef3c8; color: #92424e; }

/* ── 三栏主体 ─────────────────────────────────── */
.workspace-body { flex: 1; display: grid; grid-template-columns: 250px 1fr 280px; overflow: hidden; }
.panel { display: flex; flex-direction: column; border-right: 1px solid #e2e8f0; background: #fff; overflow: hidden; }
.panel:last-child { border-right: none; }
.panel-header { padding: 12px 16px; font-size: .75rem; font-weight: 600; color: #475569; background: #f8fafc; border-bottom: 1px solid #e2e8f0; display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.tree-container { padding: 8px 4px; overflow-y: auto; flex: 1; }

/* ── 块编辑器容器 ─────────────────────────────── */
.block-editor-container {
  flex: 1; overflow-y: auto; padding: 8px 16px; position: relative;
  font-family: "Consolas", "Courier New", monospace; font-size: .9rem; line-height: 1.7;
  color: #1e293b; background: #fff;
}
.editor-placeholder { color: #94a3b8; user-select: none; padding: 16px 0; }

/* ── 独立 Block ───────────────────────────────── */
.block-paragraph {
  margin-bottom: 20px; /* 加大块间间距 (Rule 2) */
  position: relative; border-radius: 4px;
  transition: box-shadow .15s;
}
.block-paragraph:hover { box-shadow: 0 0 0 1px #e2e8f0; }
.block-content {
  outline: none; padding: 6px 8px; border-radius: 4px;
  min-height: 1.7em;
}
.block-content:focus { background: #f8fafc; }

/* ── Token 样式 (Rule 1) ───────────────────────── */
.token-span {
  display: inline; padding: 2px 1px; border-radius: 4px; cursor: default;
  transition: background .15s;
}
.token-span.noun { color: #7c3aed; font-weight: 500; border-bottom: 1px dashed #a78bfa; }

/* 鼠标悬浮在高亮 token 内：自身及相邻 token 灰色圆角背景 */
.token-span.hl-hover { background: #e2e8f0; border-radius: 4px; }
/* 选中状态：蓝色圆角背景，每个 token 独立 */
.token-span.hl-selected { background: #dbeafe; border-radius: 4px; }

/* gap 分隔符 */
.token-gap { display: inline; padding: 0 2px; }

/* ── Block 信息浮窗 (Rule 2) ───────────────────── */
.block-info-tooltip {
  position: absolute; left: 8px; z-index: 100;
  background: #1e293b; color: #f1f5f9;
  padding: 6px 10px; border-radius: 6px;
  font-size: .7rem; font-family: -apple-system, sans-serif;
  display: flex; align-items: center; gap: 6px;
  pointer-events: none; white-space: nowrap;
  box-shadow: 0 2px 8px rgba(0,0,0,.25);
}
.block-info-tooltip .bit-label { color: #94a3b8; }
.block-info-tooltip code { color: #a78bfa; background: rgba(255,255,255,.1); padding: 1px 4px; border-radius: 3px; }
.block-info-tooltip .bit-id { max-width: 100px; overflow: hidden; text-overflow: ellipsis; }

/* ── Noun 浮窗 (Rule 3) ───────────────────────── */
.noun-tooltip {
  position: fixed; z-index: 999; background: #1e293b; color: #f1f5f9;
  padding: 8px 12px; border-radius: 6px; font-size: .75rem;
  max-width: 260px; box-shadow: 0 4px 12px rgba(0,0,0,.2); pointer-events: none;
}
.noun-tooltip strong { color: #a78bfa; }
.noun-tooltip p { margin: 4px 0 0; line-height: 1.4; }

/* ── 检查面板 ─────────────────────────────────── */
.inspector-section { padding: 12px 16px; border-bottom: 1px solid #e2e8f0; }
.section-title { font-size: .7rem; font-weight: 600; color: #64748b; margin-bottom: 8px; text-transform: uppercase; letter-spacing: .04em; }
.empty-hint { font-size: .75rem; color: #94a3b8; text-align: center; padding: 8px 0; }

.token-list { max-height: 200px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
.token-item { display: flex; align-items: center; gap: 6px; padding: 2px 4px; border-radius: 4px; font-size: .75rem; transition: background .15s; }
.token-item:hover { background: #f8fafc; }
.token-idx { color: #94a3b8; min-width: 20px; font-size: .65rem; }
.token-text { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.token-tag { font-size: .6rem; padding: 1px 6px; border-radius: 8px; font-weight: 500; }
.token-item.common .token-tag { background: #e2e8f0; color: #475569; }
.token-item.noun .token-tag { background: #e8d4ff; color: #5735b9; }
.token-id { font-size: .6rem; color: #94a3b8; font-family: monospace; }

.block-info .info-row { display: flex; align-items: center; gap: 8px; padding: 2px 0; font-size: .75rem; }
.block-info .info-label { color: #64748b; min-width: 44px; }
.block-info code { font-size: .75rem; color: #1e293b; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; overflow: hidden; text-overflow: ellipsis; }
.id-value { max-width: 130px; overflow: hidden; text-overflow: ellipsis; }

.noun-item { display: flex; align-items: center; gap: 6px; padding: 3px 4px; border-radius: 4px; font-size: .75rem; cursor: default; transition: background .15s; }
.noun-item:hover { background: #f8fafc; }
.noun-word { color: #7c3aed; font-weight: 500; }
/* 释义通过 tooltip 悬浮显示，不再内联展示 (Rule 3) */
.hint-tip { font-weight: 400; color: #94a3b8; font-size: .65rem; text-transform: none; letter-spacing: 0; }

/* ── 状态栏 ───────────────────────────────────── */
.workspace-footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 0 24px; height: 32px; display: flex; align-items: center; gap: 24px; flex-shrink: 0; font-size: .75rem; color: #94a3b8; }
</style>
