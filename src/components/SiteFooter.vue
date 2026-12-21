<script setup>
const year = new Date().getFullYear();
</script>

<template>
  <footer class="site-footer">
    <nav class="site-footer-nav" aria-label="页脚导航">
      <a href="/">首页</a>
      <a href="/guide">使用教程</a>
      <a href="/status">系统状态</a>
      <a href="https://github.com/terenzzzz/Tappy" target="_blank" rel="noopener noreferrer">GitHub</a>
    </nav>
    <p>© {{ year }} Tappy. All rights reserved.</p>
  </footer>
</template>
