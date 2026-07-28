import type {
  Token, Block, NounEntry, DgFile,
  TokenFile, BlockFile, NounFile,
  ProjectConfig, FileIndex, ResourceIndex, HistoryIndex,
} from '@/models'

/**
 * .dg 文件序列化/反序列化服务
 *
 * 负责所有 .draftgit 目录内文件的 JSON 读写转换。
 * 注意：实际的磁盘 I/O 由 ProjectService 处理，
 * 本服务只负责 **数据结构的序列化与反序列化**。
 */
export class DgFileService {
  // ── Token.dg ────────────────────────────────────

  /** 反序列化 Token.dg 内容 → Token[] */
  parseTokens(json: string): Token[] {
    const file = JSON.parse(json) as TokenFile
    return file.token ?? []
  }

  /** 序列化 Token[] → Token.dg JSON 字符串 */
  stringifyTokens(tokens: Token[]): string {
    const file: TokenFile = { token: tokens }
    return JSON.stringify(file, null, 2)
  }

  // ── Block.dg ────────────────────────────────────

  /** 反序列化 Block.dg 内容 → Block[] */
  parseBlocks(json: string): Block[] {
    const file = JSON.parse(json) as BlockFile
    return file.block ?? []
  }

  /** 序列化 Block[] → Block.dg JSON 字符串 */
  stringifyBlocks(blocks: Block[]): string {
    const file: BlockFile = { block: blocks }
    return JSON.stringify(file, null, 2)
  }

  // ── Noun.dg ─────────────────────────────────────

  /** 反序列化 Noun.dg 内容 → NounEntry[] */
  parseNouns(json: string): NounEntry[] {
    const file = JSON.parse(json) as NounFile
    return file.noun ?? []
  }

  /** 序列化 NounEntry[] → Noun.dg JSON 字符串 */
  stringifyNouns(nouns: NounEntry[]): string {
    const file: NounFile = { noun: nouns }
    return JSON.stringify(file, null, 2)
  }

  // ── 布局 .dg 文件 ───────────────────────────────

  /** 反序列化布局 .dg 文件 → DgFile */
  parseDgFile(json: string): DgFile {
    return JSON.parse(json) as DgFile
  }

  /** 序列化 DgFile → .dg 文件 JSON 字符串 */
  stringifyDgFile(dgFile: DgFile): string {
    return JSON.stringify(dgFile, null, 2)
  }

  // ── project.json ────────────────────────────────

  /** 反序列化 project.json */
  parseProjectConfig(json: string): ProjectConfig {
    return JSON.parse(json) as ProjectConfig
  }

  /** 序列化 ProjectConfig */
  stringifyProjectConfig(config: ProjectConfig): string {
    return JSON.stringify(config, null, 2)
  }

  // ── files.json ──────────────────────────────────

  /** 反序列化 files.json */
  parseFileIndex(json: string): FileIndex {
    return JSON.parse(json) as FileIndex
  }

  /** 序列化 FileIndex */
  stringifyFileIndex(index: FileIndex): string {
    return JSON.stringify(index, null, 2)
  }

  // ── resource.json ───────────────────────────────

  /** 反序列化 resource.json */
  parseResourceIndex(json: string): ResourceIndex {
    return JSON.parse(json) as ResourceIndex
  }

  /** 序列化 ResourceIndex */
  stringifyResourceIndex(index: ResourceIndex): string {
    return JSON.stringify(index, null, 2)
  }

  // ── history.json ────────────────────────────────

  /** 反序列化 history.json */
  parseHistoryIndex(json: string): HistoryIndex {
    return JSON.parse(json) as HistoryIndex
  }

  /** 序列化 HistoryIndex */
  stringifyHistoryIndex(index: HistoryIndex): string {
    return JSON.stringify(index, null, 2)
  }
}

/** 全局单例 */
export const dgFileService = new DgFileService()
