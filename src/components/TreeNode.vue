<script setup lang="ts">
import type { ProjectTreeNode } from '@/models'

defineProps<{
  node: ProjectTreeNode
  expandedFolders: Set<string>
  selectedPath: string
}>()

const emit = defineEmits<{
  toggle: [path: string]
  select: [node: ProjectTreeNode]
}>()
</script>

<template>
  <div class="tree-node">
    <div
      class="tree-row"
      :class="{ selected: selectedPath === node.path }"
      @click="node.type === `directory` ? emit(`toggle`, node.path) : emit(`select`, node)"
    >
      <span class="tree-icon">
        <template v-if="node.type === `directory`">
          {{ expandedFolders.has(node.path) ? '▽' : '▷' }}
        </template>
        <template v-else>▸</template>
      </span>
      <span class="tree-name">{{ node.name }}</span>
    </div>
    <div v-if="node.type === `directory` && expandedFolders.has(node.path) && node.children" class="tree-children">
      <TreeNode
        v-for="child in node.children"
        :key="child.path"
        :node="child"
        :expanded-folders="expandedFolders"
        :selected-path="selectedPath"
        @toggle="emit(`toggle`, $event)"
        @select="emit(`select`, $event)"
      />
    </div>
  </div>
</template>
<style scoped>
.tree-node{user-select:none}.tree-row{display:flex;align-items:center;gap:6px;padding:4px 8px;cursor:pointer;border-radius:4px;transition:background .15s}.tree-row:hover{background:#e8ecf4}.tree-row.selected{background:#dbeafe;color:#1e40af;font-weight:500}.tree-icon{font-size:.9rem;line-height:1}.tree-name{font-size:.85rem}.tree-children{padding-left:16px}
</style>
