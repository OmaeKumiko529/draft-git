import type { LoadOptions, TagResult, ExtractResult, ApiResponse } from './types'

/**
 * Tokenizer —— 前端分词器 API 封装
 *
 * 通过 HTTP 请求调用 Vite 开发服务器上的 nodejieba 中间件，
 * 提供与 nodejieba 一致的方法签名。
 *
 * 使用方式：
 * ```ts
 * import { tokenizer } from '@/API/tokenizerAPI'
 * const words = await tokenizer.cut('南京市长江大桥')
 * ```
 */
export class Tokenizer {
  private readonly baseUrl: string

  /**
   * @param baseUrl API 基础路径，默认指向 Vite 插件注册的端点
   */
  constructor(baseUrl = '/api/tokenizer') {
    this.baseUrl = baseUrl
  }

  // ────────────────────── 内部请求方法 ──────────────────────

  private async request<T>(method: string, body: Record<string, unknown>): Promise<T> {
    const response = await fetch(`${this.baseUrl}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const json = (await response.json()) as ApiResponse<T>
    if (!json.success) {
      throw new Error(json.error ?? '未知错误')
    }
    return json.data as T
  }

  // ────────────────────── 公开 API ──────────────────────

  /** 载入词典（自动载入默认词典，可传入自定义配置） */
  async load(options?: LoadOptions): Promise<boolean> {
    return this.request<boolean>('load', { options })
  }

  /** 默认分词 */
  async cut(sentence: string, strict?: boolean): Promise<string[]> {
    return this.request<string[]>('cut', { sentence, strict })
  }

  /** 使用 HMM 模型分词 */
  async cutHMM(sentence: string): Promise<string[]> {
    return this.request<string[]>('cutHMM', { sentence })
  }

  /** 全模式分词 */
  async cutAll(sentence: string): Promise<string[]> {
    return this.request<string[]>('cutAll', { sentence })
  }

  /** 搜索引擎模式分词 */
  async cutForSearch(sentence: string, strict?: boolean): Promise<string[]> {
    return this.request<string[]>('cutForSearch', { sentence, strict })
  }

  /** 小粒度分词 */
  async cutSmall(sentence: string, small: number): Promise<string[]> {
    return this.request<string[]>('cutSmall', { sentence, small })
  }

  /** 词性标注 */
  async tag(sentence: string): Promise<TagResult[]> {
    return this.request<TagResult[]>('tag', { sentence })
  }

  /** 关键词提取（基于 TF-IDF） */
  async extract(sentence: string, threshold: number): Promise<ExtractResult[]> {
    return this.request<ExtractResult[]>('extract', { sentence, threshold })
  }

  /** TextRank 关键词提取 */
  async textRankExtract(sentence: string, threshold: number): Promise<ExtractResult[]> {
    return this.request<ExtractResult[]>('textRankExtract', { sentence, threshold })
  }

  /** 添加名词到持久化用户词库（写入 userdict.utf8 + 内存 insertWord） */
  async addNoun(word: string, tag?: string): Promise<boolean> {
    return this.request<boolean>('nounAdd', { word, tag })
  }

  /** 动态添加自定义词语 */
  async insertWord(word: string, tag?: string): Promise<boolean> {
    return this.request<boolean>('insertWord', { word, tag })
  }
}

/** 全局单例 —— 日常使用直接 import 此实例 */
export const tokenizer = new Tokenizer()
