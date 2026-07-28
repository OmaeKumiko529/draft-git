import { tokenizer } from '@/API/tokenizerAPI'
import type { NounEntry } from '@/models'

/**
 * 特有名词管理器 —— 维护 Noun.dg 中的名词列表，
 * 在分词前将名词注册到 nodejieba 词典中。
 */
export class NounService {
  private nouns: Map<string, NounEntry> = new Map()
  private loaded = false

  /** 注册一批名词到 nodejieba 词典并存入本地缓存 */
  async load(entries: NounEntry[]): Promise<void> {
    for (const entry of entries) {
      this.nouns.set(entry.text, entry)
      await tokenizer.addNoun(entry.text)
    }
    this.loaded = true
  }

  /** 添加单个名词 */
  async add(entry: NounEntry): Promise<void> {
    this.nouns.set(entry.text, entry)
    await tokenizer.addNoun(entry.text)
  }

  /** 判断一个词是否已被注册为特有名词 */
  isNoun(word: string): boolean {
    return this.nouns.has(word)
  }

  /** 获取所有名词条目 */
  getAll(): NounEntry[] {
    return Array.from(this.nouns.values())
  }

  /** 获取单个名词 */
  get(word: string): NounEntry | undefined {
    return this.nouns.get(word)
  }

  /** 是否已加载 */
  isLoaded(): boolean {
    return this.loaded
  }
}

/** 默认单例 */
export const nounService = new NounService()
