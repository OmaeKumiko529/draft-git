/** 词典加载配置 */
export interface LoadOptions {
  dict?: string
  hmmDict?: string
  userDict?: string
  idfDict?: string
  stopWordDict?: string
}

/** 词性标注结果 */
export interface TagResult {
  word: string
  tag: string
}

/** 关键词提取结果 */
export interface ExtractResult {
  word: string
  weight: number
}

/** API 统一响应格式 */
export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
}
