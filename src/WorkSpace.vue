<script setup lang="ts">
import { ref, watch, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import type { ProjectTreeNode } from '@/models'
import TokenEditor from '@/components/TokenEditor.vue'
import TreeNode from '@/components/TreeNode.vue'
import { useProjectStore } from '@/stores/projectStore'
import { useEditorStore } from '@/stores/editorStore'
import { nounService } from '@/services/nounService'

const router = useRouter()
const projectStore = useProjectStore()
const editor = useEditorStore()

if (!projectStore.hasProject) router.replace('/project')

const defaultNouns = [
  { text: '原神', discript: '《原神》是由米哈游开发的动作角色扮演游戏', associate: '#file.genshin' },
]

const expandedFolders = ref<Set<string>>(new Set([projectStore.projectName]))

watch(() => projectStore.projectName, (name) => {
  if (name) expandedFolders.value = new Set([name])
})

function toggleFolder(path: string) {
  const s = new Set(expandedFolders.value)
  s.has(path) ? s.delete(path) : s.add(path)
  expandedFolders.value = s
}

async function selectFile(node: ProjectTreeNode) {
  if (node.type !== 'file') return
  await editor.openFile(node.path, node.origin)
}

async function handleSave() {
  await editor.saveFile()
  await projectStore.refreshFileTree()
}

watch(() => editor.rawContent, (val) => {
  editor.doTokenize(val)
})

onMounted(async () => {
  await nounService.load(defaultNouns)
  if (projectStore.fileTree.length > 0) {
    const firstFile = findFirstFile(projectStore.fileTree)
    if (firstFile) await editor.openFile(firstFile.path, firstFile.origin)
  }
})

function doCreateFile() {
  const name = prompt("File name (no ext):");
  if (!name) return;
  projectStore.createTextFile("", name).then((mdPath) => { if (mdPath) editor.openFile(mdPath); });
}

function doCreateGroup() {
  const name = prompt("Group name:");
  if (!name) return;
  projectStore.createGroup(name);
}

function findFirstFile(nodes: ProjectTreeNode[]): ProjectTreeNode | undefined {
  for (const n of nodes) {
    if (n.type === 'file') return n
    if (n.children) {
      const f = findFirstFile(n.children)
      if (f) return f
    }
  }
  return undefined
}

const nounList = computed(() => nounService.getAll())
const nounTooltip = ref({ visible: false, word: '', desc: '', x: 0, y: 0 })

function onNounHover(e: MouseEvent, word: string) {
  const desc = editor.nounMap[word]
  if (!desc) { nounTooltip.value.visible = false; return }
  nounTooltip.value = { visible: true, word, desc, x: e.clientX + 12, y: e.clientY - 10 }
}
function hideNounTooltip() {
  nounTooltip.value.visible = false
}
</script>

<template>
  <div class="workspace">
    <header class="workspace-header">
      <div class="header-left">
        <h1 class="project-name">{{ projectStore.projectName }}</h1>
        <button class="save-btn" @click="handleSave">💾 保存</button>
        <router-link to="/project" class="back-link">← 项目列表</router-link>
      </div>
      <div class="header-center">
        <span class="file-badge">{{ editor.selectedPath }}</span>
      </div>
      <div class="header-right">
        <span v-if="editor.isTokenizing" class="status-badge processing">分词中...</span>
        <span v-else class="status-badge ready">就绪</span>
      </div>
    </header>

    <div class="workspace-body">
      <aside class="panel panel-tree">
        <div class="panel-header">项目文件<button class="tree-action-btn" @click="doCreateFile">+F</button><button class="tree-action-btn" @click="doCreateGroup">+G</button></div>
        <div class="tree-container">
          <TreeNode
            v-for="node in projectStore.fileTree"
            :key="node.path"
            :node="node"
            :expanded-folders="expandedFolders"
            :selected-path="editor.selectedPath"
            @toggle="toggleFolder"
            @select="selectFile"
          />
        </div>
      </aside>

      <main class="panel panel-editor">
        <div class="panel-header">编辑器</div>
        <TokenEditor
          v-model="editor.rawContent"
          :noun-map="editor.nounMap"
          :block-boundaries="editor.blockBoundaries"
        />
      </main>

      <aside class="panel panel-inspector">
        <div class="panel-header">检查面板</div>
        <div class="inspector-section">
          <div class="section-title">词元列表</div>
          <div v-if="editor.tokens.length === 0" class="empty-hint">无词元</div>
          <div v-else class="token-list">
            <div v-for="(token, i) in editor.tokens" :key="i" class="token-item" :class="token.tag">
              <span class="token-idx">{{ i }}</span>
              <span class="token-text">{{ token.text }}</span>
              <span class="token-tag">{{ token.tag }}</span>
              <span class="token-id">{{ token.id }}</span>
            </div>
          </div>
        </div>
        <div class="inspector-section">
          <div class="section-title">块信息</div>
          <div v-if="editor.blocks.length === 0" class="empty-hint">无块</div>
          <div v-for="(block, i) in editor.blocks" :key="block.id" class="block-info">
            <div class="info-row"><span class="info-label">#{{ i }}</span><span class="info-label">type</span><code>{{ block.type }}</code></div>
            <div class="info-row"><span class="info-label">id</span><code class="id-value">{{ block.id }}</code></div>
            <div class="info-row"><span class="info-label">tokens</span><code>{{ block.occurrences.length }}</code></div>
          </div>
        </div>
        <div class="inspector-section">
          <div class="section-title">名词库</div>
          <div v-for="n in nounList" :key="n.text" class="noun-item"
            @mouseenter="(e) => onNounHover(e, n.text)"
            @mouseleave="hideNounTooltip">
            <span class="noun-word">{{ n.text }}</span>
          </div>
        </div>
      </aside>
    </div>

    <footer class="workspace-footer">
      <span>文件: {{ editor.selectedPath }}</span>
      <span>字数: {{ editor.rawContent.length }}</span>
      <span>块数: {{ editor.blocks.length }}</span>
      <span>词元数: {{ editor.tokens.length }}</span>
    </footer>
    <div v-if="nounTooltip.visible" class="noun-tooltip" :style="{ left: nounTooltip.x + 'px', top: nounTooltip.y + 'px' }">
      <strong>{{ nounTooltip.word }}</strong>
      <p>{{ nounTooltip.desc }}</p>
    </div>
  </div>
</template>

<style scoped>
.workspace { height: 100vh; display: flex; flex-direction: column; overflow: hidden; background: #fafbfd; }
.workspace-header { display: flex; align-items: center; justify-content: space-between; padding: 0 24px; height: 56px; background: #fff; border-bottom: 1px solid #e2e8f0; flex-shrink: 0; }
.header-left,.header-center,.header-right { display: flex; align-items: center; gap: 12px; }
.project-name { font-size: 1.25em; font-weight: 700; color: #1e293b; margin: 0; }
.file-badge { font-size: .75rem; color: #64748b; background: #f1f5f9; padding: 2px 10px; border-radius: 12px; }
.status-badge { font-size: .75rem; padding: 4px 12px; border-radius: 12px; font-weight: 500; }
.status-badge.ready { background: #ecfdf5; color: #166534; }
.status-badge.processing { background: #fef3c8; color: #92424e; }
.save-btn {
  font-size: .8rem; padding: 4px 12px; border: 1px solid #e2e8f0; border-radius: 6px;
  background: #fff; color: #334155; cursor: pointer; font-weight: 500; transition: all .2s;
}
.save-btn:hover { background: #f0fdf4; border-color: #22c55e; color: #166534; }
.back-link { font-size: .75rem; color: #6366f1; text-decoration: none; }
.back-link:hover { text-decoration: underline; }
.workspace-body { flex: 1; display: grid; grid-template-columns: 220px 1fr 280px; overflow: hidden; }
.panel { display: flex; flex-direction: column; border-right: 1px solid #e2e8f0; background: #fff; overflow: hidden; }
.panel:last-child { border-right: none; }
.panel-header { padding: 12px 16px; font-size: .75rem; font-weight: 600; color: #475569; background: #f8fafc; border-bottom: 1px solid #e2e8f0; display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.tree-action-btn { border:1px solid #e2e8f0; background:#fff; border-radius:4px; padding:2px 8px; font-size:.65rem; cursor:pointer; margin-left:4px; } .tree-action-btn:hover { background:#e2e8f0; } .tree-container { padding: 8px 4px; overflow-y: auto; flex: 1; }
.inspector-section { padding: 12px 16px; border-bottom: 1px solid #e2e8f0; }
.section-title { font-size: .7rem; font-weight: 600; color: #64748b; margin-bottom: 8px; text-transform: uppercase; letter-spacing: .04em; }
.empty-hint { font-size: .75rem; color: #94a3b8; text-align: center; padding: 8px 0; }
.token-list { max-height: 260px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
.token-item { display: flex; align-items: center; gap: 6px; padding: 2px 4px; border-radius: 4px; font-size: .75rem; transition: background .15s; }
.token-item:hover { background: #f8fafc; }
.token-idx { color: #94a3b8; min-width: 20px; font-size: .65rem; }
.token-text { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.token-tag { font-size: .6rem; padding: 1px 6px; border-radius: 8px; font-weight: 500; }
.token-item.common .token-tag { background: #e2e8f0; color: #475569; }
.token-item.noun .token-tag { background: #e8d4ff; color: #5735b9; }
.token-id { font-size: .6rem; color: #94a3b8; font-family: monospace; }
.block-info { margin-bottom: 4px; }
.block-info .info-row { display: flex; align-items: center; gap: 8px; padding: 2px 0; font-size: .75rem; }
.block-info .info-label { color: #64748b; min-width: 24px; }
.block-info code { font-size: .75rem; color: #1e293b; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; overflow: hidden; text-overflow: ellipsis; }
.id-value { max-width: 110px; overflow: hidden; text-overflow: ellipsis; }
.noun-item { display: flex; align-items: center; gap: 6px; padding: 3px 4px; border-radius: 4px; font-size: .75rem; cursor: default; transition: background .15s; }
.noun-item:hover { background: #f8fafc; }
.noun-word { color: #7c3aed; font-weight: 500; }
.noun-tooltip { position: fixed; z-index: 999; background: #1e293b; color: #f1f5f9; padding: 8px 12px; border-radius: 6px; font-size: .75rem; max-width: 260px; box-shadow: 0 4px 12px rgba(0,0,0,.2); pointer-events: none; }
.noun-tooltip strong { color: #a78bfa; }
.noun-tooltip p { margin: 4px 0 0; line-height: 1.4; }
.workspace-footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 0 24px; height: 32px; display: flex; align-items: center; gap: 24px; flex-shrink: 0; font-size: .75rem; color: #94a3b8; }
</style>
