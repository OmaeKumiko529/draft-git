import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import type { ProjectTreeNode } from '@/models'
import { projectService } from '@/services/projectService'

export const useProjectStore = defineStore('project', () => {
  const isOpen = ref(false)
  const projectName = ref('')
  const fileTree = ref<ProjectTreeNode[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const hasProject = computed(() => isOpen.value)

  async function createProject(name: string): Promise<boolean> {
    isLoading.value = true; error.value = null
    try {
      const ok = await projectService.createProject(name)
      if (ok) {
        isOpen.value = true
        projectName.value = name
        await refreshFileTree()
      }
      return ok
    } catch (e) { error.value = (e as Error).message; return false }
    finally { isLoading.value = false }
  }

  async function openProject(): Promise<boolean> {
    isLoading.value = true; error.value = null
    try {
      const ok = await projectService.openProject()
      if (ok) {
        isOpen.value = true
        projectName.value = projectService.name
        await refreshFileTree()
      }
      return ok
    } catch (e) { error.value = (e as Error).message; return false }
    finally { isLoading.value = false }
  }

  async function refreshFileTree(): Promise<void> {
    fileTree.value = await projectService.buildFileTree()
  }

  async function createTextFile(groupPath: string, baseName: string): Promise<string> { const p = await projectService.createTextFile(groupPath, baseName); await refreshFileTree(); return p; }

  async function createGroup(groupPath) { await projectService.createDir(groupPath); await refreshFileTree(); }

  function closeProject(): void {
    projectService.close()
    isOpen.value = false; projectName.value = ''; fileTree.value = []; error.value = null
  }

  return { isOpen, projectName, fileTree, isLoading, error, hasProject, createTextFile, createGroup,
    createProject, openProject, refreshFileTree, closeProject }
})
