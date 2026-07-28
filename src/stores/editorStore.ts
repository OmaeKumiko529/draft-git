import { ref, computed, watch } from 'vue'
import { defineStore } from 'pinia'
import type { Token, Block, NounEntry, DgFile } from '@/models'
import { tokenize, buildBlocks, buildTokenMap, reconstructText } from '@/services/tokenizationService'
import { nounService } from '@/services/nounService'
import { projectService } from '@/services/projectService'
import { classResolver } from '@/services/classResolver'

export const useEditorStore = defineStore('editor', () => {
  // 当前选中的文件
  const selectedPath = ref('')
  const selectedOrigin = ref<string | undefined>(undefined)

  // 编辑内容（原始文本）
  const rawContent = ref('')

  // 分词结果
  const tokens = ref<Token[]>([])
  const blocks = ref<Block[]>([])
  const isTokenizing = ref(false)

  // 名词映射
  const nounMap = computed(() => {
    const m: Record<string, string> = {}
    for (const n of nounService.getAll()) m[n.text] = n.discript
    return m
  })

  // 块边界（用于 TokenEditor 分隔显示）
  const blockBoundaries = computed(() => {
    const b: number[] = []
    let idx = 0
    for (const blk of blocks.value) {
      b.push(idx)
      idx += blk.occurrences.length
    }
    return b
  })

  // ── 分词 ────────────────────────────────────────

  let tokId = 0

  async function doTokenize(text: string): Promise<void> {
    if (!text.trim()) { tokens.value = []; blocks.value = []; return }
    isTokenizing.value = true
    const id = ++tokId
    try {
      const blks = await buildBlocks(text)
      if (id === tokId) {
        blocks.value = blks
        // 从 blocks 中提取所有 tokens
        const tokenMap = new Map<string, Token>()
        for (const blk of blks) {
          // 需要重新分词获取 tokens
          const r = await tokenize(blk.content)
          for (const t of r.tokens) tokenMap.set(t.id, t)
        }
        tokens.value = Array.from(tokenMap.values())
      }
    } catch (e) { console.error('Tokenize error:', e) }
    finally { isTokenizing.value = false }
  }

  // ── 文件操作 ────────────────────────────────────

  /** 打开项目中的文件进行编辑 */
  async function openFile(path: string, origin?: string): Promise<void> {
    selectedPath.value = path
    selectedOrigin.value = origin
    try {
      if (origin) {
        rawContent.value = await projectService.readRaw(origin)
      } else if (await projectService.exists(path)) {
        rawContent.value = await projectService.readRaw(path)
      }
    } catch { rawContent.value = '' }
    await doTokenize(rawContent.value)
  }

  /** 保存当前文件 */
  async function saveFile(): Promise<void> {
    if (!selectedPath.value) return
    const sp = selectedPath.value
    await projectService.saveRaw(sp, rawContent.value)
    const dgPath = sp.replace(/\.md$/, ".dg")
    const dgFile: DgFile = {
      file: [{ origin: sp.split("/").pop() || sp }],
      layout: blocks.value.map((b, i) => ({ id: i, blockId: b.id })),
    }
    await projectService.saveLayout(dgPath, dgFile)
    await projectService.syncGlobalFiles(blocks.value, tokens.value)
  }

  /** 从 .dg 布局文件加载文本 */
  async function openDgLayout(path: string): Promise<void> {
    const dgFile = await projectService.readLayout(path)
    const tokenMap = buildTokenMap(projectService.tokens)
    const allBlocks = projectService.blocks

    // 按 layout 指定的顺序取 blocks
    const orderedBlocks = dgFile.layout
      .sort((a, b) => a.id - b.id)
      .map(le => allBlocks.find(b => b.id === le.blockId))
      .filter((b): b is Block => b !== undefined)

    blocks.value = orderedBlocks
    rawContent.value = reconstructText(orderedBlocks, tokenMap)
    selectedPath.value = path
    selectedOrigin.value = dgFile.file[0]?.origin
  }

  return {
    selectedPath, selectedOrigin, rawContent,
    tokens, blocks, isTokenizing, nounMap, blockBoundaries,
    doTokenize, openFile, saveFile, openDgLayout,
  }
})
