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