
export type TokenTag = 'common' | 'noun'

export type BlockType = 'text' | 'photo' | 'code' | 'media' | 'music'

export interface Token {
  text: string
  id: string   // SHA-256(text) 前 8 位
  tag: TokenTag
}

export interface Occurrence {
  id: number       // 词元在块中的排列序号
  tokenId: string  // 引用 Token.id
}

export interface Block {
  content: string
  type: BlockType
  id: string        // SHA-256(content|alt) 前 16 位
  occurrences: Occurrence[]
  alt?: string      // 仅 photo 类型时使用
}

export interface FileOrigin {
  origin: string
}

export interface LayoutEntry {
  id: number
  blockId: string
}

export interface DgFile {
  file: FileOrigin[]
  layout: LayoutEntry[]
}

export interface NounEntry {
  text: string
  discript: string
  associate: string   // e.g. #file.genshin
}

export interface ProjectTreeNode {
  name: string
  path: string
  type: 'file' | 'directory'
  children?: ProjectTreeNode[]
  origin?: string      // .md 源文件路径（.dg 文件专用）
}

export interface ClassRegistration {
  name: string   // e.g. "resource", "mods", "file", "noun", "block", "token"
  src: string    // e.g. "/resource.json"
}

export interface ProjectConfig {
  class: ClassRegistration[]
  name?: string
  version?: string
}

export interface FileIndexEntry {
  path: string      // 相对于项目根目录
  type: string      // "md" | "dg" | 其他
  origin?: string   // .dg 文件所引用的源 .md 文件
}

export interface FileIndex {
  files: FileIndexEntry[]
}

export interface ResourceEntry {
  name: string      // e.g. "genshin"
  type: string      // e.g. "photo", "image/png", "application/xxx"
  path: string      // e.g. "/resource/resource1.png"
}

export interface ResourceIndex {
  resource: ResourceEntry[]
}

export interface BlockFile {
  block: Block[]
}

export interface TokenFile {
  token: Token[]
}

export interface NounFile {
  noun: NounEntry[]
}

export interface HistoryEntry {
  id: string          // commit hash
  timestamp: number
  message: string
  files: string[]     // 变更文件列表
}

export interface HistoryIndex {
  history: HistoryEntry[]
}
