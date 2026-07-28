import type { ResourceEntry, ResourceIndex } from '@/models'
import { classResolver } from './classResolver'

/**
 * 资源管理服务
 *
 * 管理项目中外部引用的资源文件（图片、音频、代码片段等），
 * 维护 resource.json 索引并提供增删查改操作。
 *
 * 资源存储在 .draftgit/resource/ 目录下，
 * 索引存储在 .draftgit/resource.json 中。
 */
export class ResourceService {
  private entries = new Map<string, ResourceEntry>()

  // ── 初始化 ──────────────────────────────────────

  /** 从 ResourceIndex 加载资源列表 */
  load(index: ResourceIndex): void {
    this.entries.clear()
    for (const entry of index.resource) {
      this.entries.set(entry.name, entry)
    }
    classResolver.setResources(this.getAll())
  }

  /** 清空并同步到 classResolver */
  reset(): void {
    this.entries.clear()
    classResolver.setResources([])
  }

  // ── CRUD ────────────────────────────────────────

  /** 添加或更新一个资源 */
  add(entry: ResourceEntry): void {
    this.entries.set(entry.name, entry)
    classResolver.setResources(this.getAll())
  }

  /** 获取单个资源 */
  get(name: string): ResourceEntry | undefined {
    return this.entries.get(name)
  }

  /** 获取所有资源 */
  getAll(): ResourceEntry[] {
    return Array.from(this.entries.values())
  }

  /** 移除资源 */
  remove(name: string): boolean {
    const deleted = this.entries.delete(name)
    if (deleted) classResolver.setResources(this.getAll())
    return deleted
  }

  /** 判断资源是否存在 */
  has(name: string): boolean {
    return this.entries.has(name)
  }

  // ── 序列化 ──────────────────────────────────────

  /** 序列化为 ResourceIndex */
  toIndex(): ResourceIndex {
    return { resource: this.getAll() }
  }

  /** 序列化为 JSON 字符串 */
  toJSON(): string {
    return JSON.stringify(this.toIndex(), null, 2)
  }
}

/** 全局单例 */
export const resourceService = new ResourceService()
