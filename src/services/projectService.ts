import type {
  ProjectConfig, FileIndex, ProjectTreeNode,
  Token, Block, NounEntry, DgFile, ResourceIndex, ClassRegistration,
} from '@/models'
import { dgFileService } from './dgFileService'
import { classResolver } from './classResolver'
import { resourceService } from './resourceService'
import { nounService } from './nounService'

const DEFAULT_CLASSES: ClassRegistration[] = [
  { name: 'resource', src: '/resource.json' },
  { name: 'file', src: '/files.json' },
  { name: 'noun', src: '/Noun.dg' },
  { name: 'block', src: '/Block.dg' },
  { name: 'token', src: '/Token.dg' },
  { name: 'mods', src: '/mods/mods.json' },
]

const DEFAULT_CFG: ProjectConfig = { name: '', version: '0.0.1', class: DEFAULT_CLASSES }
const GLOBAL_FILES = new Set(['Block.dg', 'Token.dg', 'Noun.dg'])

export class ProjectService {
  private h: FileSystemDirectoryHandle | null = null
  private ok = false
  private _tokens: Token[] = []
  private _blocks: Block[] = []
  private _nouns: NounEntry[] = []

  get isOpened() { return this.ok }
  get name() { return this.h?.name ?? '' }
  get tokens() { return this._tokens }
  get blocks() { return this._blocks }
  get nouns() { return this._nouns }
  private chk() { if (typeof window.showDirectoryPicker !== 'function') throw new Error('Need File System Access API (Chrome/Edge)') }
  private chkH() { if (!this.h) throw new Error('Project not open') }



  async createProject(name: string): Promise<boolean> {
    this.chk()
    try {
      const p = await window.showDirectoryPicker({ mode: 'readwrite', startIn: 'documents' })
      this.h = await p.getDirectoryHandle(name, { create: true })
      await this.mkDraftGit()
      await this.wJ('.draftgit/project.json', { ...DEFAULT_CFG, name })
      await this.wJ('.draftgit/files.json', { files: [] })
      await this.wJ('.draftgit/resource.json', { resource: [] })
      await this.wJ('.draftgit/.history/history.json', { history: [] })
      await this.wS('Block.dg', dgFileService.stringifyBlocks([]))
      await this.wS('Token.dg', dgFileService.stringifyTokens([]))
      await this.wS('Noun.dg', dgFileService.stringifyNouns([]))
      await this.wJ('.draftgit/mods/mods.json', { mods: [] })
      classResolver.registerClasses(DEFAULT_CLASSES)
      this.ok = true; return true
    } catch (e) { return (e as DOMException)?.name === 'AbortError' ? false : Promise.reject(e) }
  }

  async openProject(): Promise<boolean> {
    this.chk()
    try {
      this.h = await window.showDirectoryPicker({ mode: 'readwrite', startIn: 'documents' })
      await this.h.getDirectoryHandle('.draftgit')
      const cfg = await this.rJ<ProjectConfig>('.draftgit/project.json')
      classResolver.registerClasses(cfg.class ?? DEFAULT_CLASSES)
      await this.reloadCore()
      this.ok = true; return true
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return false
      if (e instanceof Error && e.message === 'Project not open') throw e
    }
  }

  async reloadCore(): Promise<void> {
    this.chkH()
    try { const j = await this.rS('Token.dg'); this._tokens = dgFileService.parseTokens(j); classResolver.setTokens(this._tokens) } catch { /* */ }
    try { const j = await this.rS('Block.dg'); this._blocks = dgFileService.parseBlocks(j); classResolver.setBlocks(this._blocks) } catch { /* */ }
    try {
      const j = await this.rS('Noun.dg'); this._nouns = dgFileService.parseNouns(j)
      classResolver.setNouns(this._nouns); await nounService.load(this._nouns)
    } catch { /* */ }
    try { resourceService.load(await this.rJ<ResourceIndex>('.draftgit/resource.json')) } catch { /* */ }
  }


  async wJ(path: string, data: unknown): Promise<void> {
    await this.wS(path, JSON.stringify(data, null, 2))
  }
  async rJ<T>(path: string): Promise<T> { return JSON.parse(await this.rS(path)) as T }

  async wS(path: string, content: string): Promise<void> {
    this.chkH()
    const parts = path.replace(/\\/g, '/').split('/')
    const fn = parts.pop()!
    let d = this.h!
    for (const p of parts) d = await d.getDirectoryHandle(p, { create: true })
    const fh = await d.getFileHandle(fn, { create: true })
    const w = await fh.createWritable(); await w.write(content); await w.close()
  }

  async rS(path: string): Promise<string> {
    this.chkH()
    const parts = path.replace(/\\/g, '/').split('/')
    const fn = parts.pop()!
    let d = this.h!
    for (const p of parts) d = await d.getDirectoryHandle(p)
    return await (await (await d.getFileHandle(fn)).getFile()).text()
  }

  async exists(path: string): Promise<boolean> {
    try { await this.rS(path); return true } catch { return false }
  }


  async buildFileTree(dh?: FileSystemDirectoryHandle, base = ''): Promise<ProjectTreeNode[]> {
    const h = dh ?? this.h
    if (!h) return []
    const nodes: ProjectTreeNode[] = []
    for await (const [name, e] of h.entries()) {
      if ((name === '.draftgit' && base === '') || (base === '' && GLOBAL_FILES.has(name))) continue
      const fp = base ? `${base}/${name}` : name
      if (e.kind === 'directory') {
        nodes.push({ name, path: fp, type: 'directory', children: await this.buildFileTree(e as FileSystemDirectoryHandle, fp) })
      } else if (name.endsWith(".md")) {
        nodes.push({ name, path: fp, type: "file" })
      }
    }
    return nodes.sort((a, b) => a.type !== b.type ? (a.type === 'directory' ? -1 : 1) : a.name.localeCompare(b.name))
  }


  async saveTokens(v: Token[]): Promise<void> {
    this._tokens = v; classResolver.setTokens(v); await this.wS('Token.dg', dgFileService.stringifyTokens(v))
  }
  async saveBlocks(v: Block[]): Promise<void> {
    this._blocks = v; classResolver.setBlocks(v); await this.wS('Block.dg', dgFileService.stringifyBlocks(v))
  }
  async saveNouns(v: NounEntry[]): Promise<void> {
    this._nouns = v; classResolver.setNouns(v); await this.wS('Noun.dg', dgFileService.stringifyNouns(v))
  }
  async saveRaw(path: string, c: string): Promise<void> { await this.wS(path, c) }
  async readRaw(path: string): Promise<string> { return await this.rS(path) }
  async saveLayout(path: string, dg: DgFile): Promise<void> { await this.wS(path, dgFileService.stringifyDgFile(dg)) }
  async readLayout(path: string): Promise<DgFile> { return dgFileService.parseDgFile(await this.rS(path)) }
  async getConfig(): Promise<ProjectConfig> { return await this.rJ<ProjectConfig>('.draftgit/project.json') }

  async createDir(path: string): Promise<void> {
    this.chkH()
    const parts = path.replace(/\\/g, '/').split('/')
    let d = this.h!
    for (const p of parts) d = await d.getDirectoryHandle(p, { create: true })
  }

  async createTextFile(groupPath: string, baseName: string): Promise<string> {
    const mdPath = groupPath ? groupPath + "/" + baseName + ".md" : baseName + ".md"
    if (groupPath) await this.createDir(groupPath)
    await this.wS(mdPath, "")
    return mdPath
  }
  private async mkDraftGit(): Promise<void> {
    this.chkH();
    const dg = await this.h!.getDirectoryHandle('.draftgit', { create: true });
    await dg.getDirectoryHandle('.history', { create: true });
    await (await dg.getDirectoryHandle('.history', { create: true })).getDirectoryHandle('commits', { create: true });
    await dg.getDirectoryHandle('resource', { create: true });
    await dg.getDirectoryHandle('mods', { create: true });
  }
  async syncGlobalFiles(currentBlocks?: Block[], currentTokens?: Token[]): Promise<void> {
    const refIds = new Set<string>();
    const layouts = await this.listLayoutFiles();
    for (const p of layouts) {
      try { const dg = dgFileService.parseDgFile(await this.rS(p)); for (const le of dg.layout) refIds.add(le.blockId); } catch { /* */ }
    }
    let existingBlocks: Block[] = [];
    try { existingBlocks = dgFileService.parseBlocks(await this.rS("Block.dg")); } catch { /* */ }
    const blockMap = new Map<string, Block>();
    for (const b of existingBlocks) { if (refIds.has(b.id)) blockMap.set(b.id, b); }
    if (currentBlocks) { for (const b of currentBlocks) blockMap.set(b.id, b); }
    const allBlocks = Array.from(blockMap.values());
    await this.wS("Block.dg", dgFileService.stringifyBlocks(allBlocks));
    const tokenIds = new Set<string>();
    for (const b of allBlocks) { for (const o of b.occurrences) tokenIds.add(o.tokenId); }
    let existingTokens: Token[] = [];
    try { existingTokens = dgFileService.parseTokens(await this.rS("Token.dg")); } catch { /* */ }
    const tokenMap = new Map<string, Token>();
    for (const t of existingTokens) { if (tokenIds.has(t.id)) tokenMap.set(t.id, t); }
    if (currentTokens) { for (const t of currentTokens) tokenMap.set(t.id, t); }
    await this.wS("Token.dg", dgFileService.stringifyTokens(Array.from(tokenMap.values())));
    await this.wS("Noun.dg", dgFileService.stringifyNouns(nounService.getAll()));
    const files: {path:string,type:string}[] = [];
    for (const p of layouts) {
      try { const dg = dgFileService.parseDgFile(await this.rS(p)); if (dg.file[0]) files.push({path:dg.file[0].origin,type:"md"}); } catch { /* */ }
    }
    await this.wJ(".draftgit/files.json", { files });
    const hist = { history: [] };
    try { const old = await this.rJ<any>(".draftgit/.history/history.json"); hist.history = old.history || []; } catch { /* */ }
    hist.history.push({ id: Date.now().toString(16), timestamp: Date.now(), message: "save", files: files.map(f=>f.path) });
    await this.wJ(".draftgit/.history/history.json", hist);
    this._blocks = allBlocks; this._tokens = Array.from(tokenMap.values());
    classResolver.setBlocks(allBlocks); classResolver.setTokens(Array.from(tokenMap.values()));
    classResolver.setNouns(nounService.getAll());
  }

  async listLayoutFiles(): Promise<string[]> { return await this.walkDir(this.h!, ""); }

  private async walkDir(dir: FileSystemDirectoryHandle, base: string): Promise<string[]> {
    const r: string[] = [];
    for await (const [name, entry] of dir.entries()) {
      if (name === ".draftgit") continue;
      const fp = base ? base + "/" + name : name;
      if (entry.kind === "directory") { r.push(...await this.walkDir(entry as FileSystemDirectoryHandle, fp)); }
      else if (name.endsWith(".dg") && !GLOBAL_FILES.has(name)) { r.push(fp); }
    }
    return r;
  }

  close(): void {
    this.h = null; this.ok = false; this._tokens = []; this._blocks = []; this._nouns = [];
    classResolver.setTokens([]); classResolver.setBlocks([]); classResolver.setNouns([]);
    resourceService.reset();
  }
}

export const projectService = new ProjectService();
