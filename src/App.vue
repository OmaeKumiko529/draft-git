<script setup lang="ts">
</script>

<template>
  <div id="app-root">
    <RouterView />
  </div>
</template>

<style>
/* 全局重置 */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}
html, body, #app {
  height: 100%;
  font-family: 'Segoe UI', 'Microsoft YaHei', sans-serif;
}
#app-root {
  min-height: 100%;
}
</style>
