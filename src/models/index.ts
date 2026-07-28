// ── 词元标签类型 ──────────────────────────────────────
export type TokenTag = 'common' | 'noun'

// ── 块类型 ───────────────────────────────────────────
export type BlockType = 'text' | 'photo' | 'code' | 'media' | 'music'

// ── Token (Token.dg) ─────────────────────────────────
export interface Token {
  text: string
  id: string   // SHA-256(text) 前 8 位
  tag: TokenTag
}

// ── 块中词元引用 ────────────────────────────────────
export interface Occurrence {
  id: number       // 词元在块中的排列序号
  tokenId: string  // 引用 Token.id
}

// ── 块 (Block.dg) ────────────────────────────────────
export interface Block {
  content: string
  type: BlockType
  id: string        // SHA-256(content|alt) 前 16 位
  occurrences: Occurrence[]
  alt?: string      // 仅 photo 类型时使用
}

// ── 文件来源 ─────────────────────────────────────────
export interface FileOrigin {
  origin: string
}

// ── 布局项 ───────────────────────────────────────────
export interface LayoutEntry {
  id: number
  blockId: string
}

// ── .dg 文件 ─────────────────────────────────────────
export interface DgFile {
  file: FileOrigin[]
  layout: LayoutEntry[]
}

// ── 特有名词 (Noun.dg) ──────────────────────────────
export interface NounEntry {
  text: string
  discript: string
  associate: string   // e.g. #file.genshin
}

// ── 项目文件树节点 ──────────────────────────────────
export interface ProjectTreeNode {
  name: string
  path: string
  type: 'file' | 'directory'
  children?: ProjectTreeNode[]
  origin?: string      // .md 源文件路径（.dg 文件专用）
}

// ── 类注册 (project.json class[]) ───────────────────
export interface ClassRegistration {
  name: string   // e.g. "resource", "mods", "file", "noun", "block", "token"
  src: string    // e.g. "/resource.json"
}

// ── 项目配置 (project.json) ─────────────────────────
export interface ProjectConfig {
  class: ClassRegistration[]
  name?: string
  version?: string
}

// ── 文件索引条目 (files.json) ───────────────────────
export interface FileIndexEntry {
  path: string      // 相对于项目根目录
  type: string      // "md" | "dg" | 其他
  origin?: string   // .dg 文件所引用的源 .md 文件
}

// ── 文件索引 (files.json) ───────────────────────────
export interface FileIndex {
  files: FileIndexEntry[]
}

// ── 资源条目 (resource.json) ────────────────────────
export interface ResourceEntry {
  name: string      // e.g. "genshin"
  type: string      // e.g. "photo", "image/png", "application/xxx"
  path: string      // e.g. "/resource/resource1.png"
}

// ── 资源索引 (resource.json) ────────────────────────
export interface ResourceIndex {
  resource: ResourceEntry[]
}

// ── 块文件格式 (Block.dg) ───────────────────────────
export interface BlockFile {
  block: Block[]
}

// ── 词元文件格式 (Token.dg) ─────────────────────────
export interface TokenFile {
  token: Token[]
}

// ── 名词文件格式 (Noun.dg) ─────────────────────────
export interface NounFile {
  noun: NounEntry[]
}

// ── 历史索引条目 ────────────────────────────────────
export interface HistoryEntry {
  id: string          // commit hash
  timestamp: number
  message: string
  files: string[]     // 变更文件列表
}

// ── 历史索引 (history.json) ─────────────────────────
export interface HistoryIndex {
  history: HistoryEntry[]
}
