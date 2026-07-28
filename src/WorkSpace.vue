<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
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

// 如果项目未打开，退回到项目管理页
if (!projectStore.hasProject) router.replace('/project')

// 默认名词
const defaultNouns = [
  { text: '原神', discript: '《原神》是由米哈游开发的动作角色扮演游戏', associate: '#file.genshin' },
]

// 文件夹展开状态
const expandedFolders = ref<Set<string>>(new Set([projectStore.projectName]))

// 初始化展开树根节点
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

// 监听原始内容变化时自动分词
watch(() => editor.rawContent, (val) => {
  editor.doTokenize(val)
})

onMounted(async () => {
  await nounService.load(defaultNouns)
  if (projectStore.fileTree.length > 0) {
    // 自动选中第一个可编辑文件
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
    </div>

    <footer class="workspace-footer">
      <span>文件: {{ editor.selectedPath }}</span>
      <span>字数: {{ editor.rawContent.length }}</span>
      <span>块数: {{ editor.blocks.length }}</span>
    </footer>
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
.workspace-body { flex: 1; display: grid; grid-template-columns: 250px 1fr; overflow: hidden; }
.panel { display: flex; flex-direction: column; border-right: 1px solid #e2e8f0; background: #fff; overflow: hidden; }
.panel:last-child { border-right: none; }
.panel-header { padding: 12px 16px; font-size: .75rem; font-weight: 600; color: #475569; background: #f8fafc; border-bottom: 1px solid #e2e8f0; display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.tree-action-btn { border:1px solid #e2e8f0; background:#fff; border-radius:4px; padding:2px 8px; font-size:.65rem; cursor:pointer; margin-left:4px; } .tree-action-btn:hover { background:#e2e8f0; } .tree-container { padding: 8px 4px; overflow-y: auto; flex: 1; }
.workspace-footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 0 24px; height: 32px; display: flex; align-items: center; gap: 24px; flex-shrink: 0; font-size: .75rem; color: #94a3b8; }
</style>
