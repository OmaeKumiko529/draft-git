import { tokenizer } from '@/API/tokenizerAPI'
import type { Token, TokenTag, Block, Occurrence, BlockType } from '@/models'
import { generateTokenId, generateBlockId } from './idGenerator'
import { nounService } from './nounService'

/**
 * 分词结果
 */
export interface TokenizationResult {
  tokens: Token[]
  text: string
}

/**
 * 将原始文本拆分为 Token 列表
 * 1. 用 nodejieba 分词
 * 2. 对照名词库判断 tag 是 common 还是 noun
 * 3. 生成 SHA-256 ID
 */
export async function tokenize(text: string): Promise<TokenizationResult> {
  if (!text.trim()) return { tokens: [], text }

  // 只用 cut() 分词，tag() 未被实际使用故移除以节省一次 HTTP 请求
  const words = await tokenizer.cut(text)

  // 去重缓存：相同 text 复用相同 ID
  const idCache = new Map<string, string>()

  const tokens: Token[] = []

  for (const word of words) {
    // 判断标签：名词库中有的 → noun，否则 → common
    const tag: TokenTag = nounService.isNoun(word) ? 'noun' : 'common'

    // 生成或复用 ID
    let id = idCache.get(word)
    if (!id) {
      id = await generateTokenId(word)
      idCache.set(word, id)
    }

    tokens.push({ text: word, id, tag })
  }

  return { tokens, text }
}

/**
 * 将 Token 列表封装为一个 Block
 * 自动生成 occurrences 引用
 */
/**
 * 将文本按段落拆分为多个 Block（一个段落 = 一个块）
 *
 * 「单个类型的数据成为一个块。例如：无换行的文本」
 */
export async function buildBlocks(text: string): Promise<Block[]> {
  const paragraphs = text.split(/\r?\n/).map(p => p.trim()).filter(p => p.length > 0)
  if (paragraphs.length === 0) return []
  const blocks: Block[] = []
  for (const p of paragraphs) {
    blocks.push(await buildBlock(p))
  }
  return blocks
}
export async function buildBlock(
  content: string,
  type: BlockType = 'text',
  alt?: string,
): Promise<Block> {
  const { tokens } = await tokenize(content)

  const blockId = await generateBlockId(alt ?? content)

  const occurrences: Occurrence[] = tokens.map((token, i) => ({
    id: i,
    tokenId: token.id,
  }))

  const block: Block = {
    content,
    type,
    id: blockId,
    occurrences,
  }

  if (alt) block.alt = alt

  return block
}

/**
 * 从 Block[] + Token map 重建原始文本
 *
 * 用法：const text = reconstructText(blocks, tokenMap)
 * 其中 tokenMap 从 Token.dg 加载后构建为 Record<id, text>
 */
export function reconstructText(blocks: Block[], tokenMap: Record<string, string>): string {
  const lines: string[] = []
  for (const block of blocks) {
    const words = block.occurrences
      .slice()
      .sort((a, b) => a.id - b.id)
      .map((occ) => tokenMap[occ.tokenId] ?? '')
    lines.push(words.join(''))
  }
  return lines.join('\n')
}

/**
 * 从 Token[] 构建 tokenMap（id → text）
 */
export function buildTokenMap(tokens: Token[]): Record<string, string> {
  const map: Record<string, string> = {}
  for (const t of tokens) map[t.id] = t.text
  return map
}
