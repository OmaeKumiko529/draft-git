import type { ClassRegistration, ResourceEntry, Token, Block, NounEntry } from '@/models'

/**
 * 类引用解析器
 *
 * 解析 Draft GIT 中的类引用语法：
 *   #resource.genshin  → 解析到 resource.json 中的 genshin 条目
 *   #file.genshin      → 解析到 files.json 中的 genshin 文件
 *   #noun.原神         → 解析到 Noun.dg 中的"原神"定义
 *   #block.960b5241    → 解析到 Block.dg 中的特定块
 *   #token.2441df78    → 解析到 Token.dg 中的特定词元
 *   #mods.mod1         → 解析到 mods.json 中的 mod1 插件
 */

export type ClassName = 'resource' | 'file' | 'noun' | 'block' | 'token' | 'mods'

export interface ResolvedReference {
  className: ClassName
  objectName: string
  resolvedPath?: string   // 实际文件路径
  data?: unknown           // 加载后的数据
}

/**
 * 判断给定字符串是否是一个类引用（#xxx.yyy 格式）
 */
export function isClassReference(value: unknown): value is string {
  return typeof value === 'string' && /^#[a-zA-Z]+\.[^\s]+$/.test(value)
}

/**
 * 解析类引用字符串
 * @param ref 引用字符串，如 "#resource.genshin"
 * @returns 解析结果，或 null（如果不是有效引用）
 */
export function parseReference(ref: string): { className: ClassName; objectName: string } | null {
  const match = ref.match(/^#([a-zA-Z]+)\.(.+)$/)
  if (!match) return null
  const className = match[1] as ClassName
  const objectName = match[2] ?? ''
  if (!className || !objectName) return null
  return { className, objectName }
}

/**
 * 类引用解析器
 *
 * 维护项目中的类注册表（由 project.json 的 class[] 定义），
 * 提供具体数据（resources, tokens, blocks, nouns）的注入与查询。
 */
export class ClassResolver {
  /** 类注册表：className → src 路径 */
  private classes = new Map<ClassName, ClassRegistration>()

  /** 资源数据池：resourceName → ResourceEntry */
  private resources = new Map<string, ResourceEntry>()

  /** Token 数据池：tokenId → Token */
  private tokenMap = new Map<string, Token>()

  /** Block 数据池：blockId → Block */
  private blockMap = new Map<string, Block>()

  /** Noun 数据池：nounText → NounEntry */
  private nounEntries = new Map<string, NounEntry>()

  // ── 类注册 ──────────────────────────────────────

  /** 从 project.json 的 class 数组注册所有类 */
  registerClasses(classes: ClassRegistration[]): void {
    for (const cls of classes) {
      this.classes.set(cls.name as ClassName, cls)
    }
  }

  /** 获取一个已注册的类 */
  getClass(name: ClassName): ClassRegistration | undefined {
    return this.classes.get(name)
  }

  /** 获取所有已注册类 */
  getAllClasses(): ClassRegistration[] {
    return Array.from(this.classes.values())
  }

  // ── 数据注入 ────────────────────────────────────

  /** 注入资源列表 */
  setResources(entries: ResourceEntry[]): void {
    this.resources.clear()
    for (const e of entries) this.resources.set(e.name, e)
  }

  /** 注入 Token 列表 */
  setTokens(tokens: Token[]): void {
    this.tokenMap.clear()
    for (const t of tokens) this.tokenMap.set(t.id, t)
  }

  /** 注入 Block 列表 */
  setBlocks(blocks: Block[]): void {
    this.blockMap.clear()
    for (const b of blocks) this.blockMap.set(b.id, b)
  }

  /** 注入 Noun 列表 */
  setNouns(nouns: NounEntry[]): void {
    this.nounEntries.clear()
    for (const n of nouns) this.nounEntries.set(n.text, n)
  }

  // ── 引用解析 ────────────────────────────────────

  /**
   * 完整解析一个类引用，返回具体数据
   */
  resolve(ref: string): ResolvedReference | null {
    const parsed = parseReference(ref)
    if (!parsed) return null

    const result: ResolvedReference = {
      className: parsed.className,
      objectName: parsed.objectName,
    }

    const cls = this.classes.get(parsed.className)
    if (cls) result.resolvedPath = cls.src

    switch (parsed.className) {
      case 'resource':
        result.data = this.resources.get(parsed.objectName) ?? null
        break
      case 'token':
        result.data = this.tokenMap.get(parsed.objectName) ?? null
        break
      case 'block':
        result.data = this.blockMap.get(parsed.objectName) ?? null
        break
      case 'noun':
        result.data = this.nounEntries.get(parsed.objectName) ?? null
        break
      // file / mods 的解析需要文件系统层面，数据暂不缓存
      default:
        result.data = null
    }

    return result
  }

  /**
   * 将 content 字段中的类引用替换为实际值
   * 例如：将 "#resource.genshin" 替换为资源文件的实际路径
   */
  resolveContent(raw: string): string {
    if (isClassReference(raw)) {
      const resolved = this.resolve(raw)
      if (resolved?.className === 'resource' && resolved.data) {
        const entry = resolved.data as ResourceEntry
        return entry.path
      }
    }
    return raw
  }
}

/** 全局单例 */
export const classResolver = new ClassResolver()
