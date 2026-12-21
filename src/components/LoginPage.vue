<script setup>
import { onMounted } from "vue";
import { isLoggedIn } from "../settings.js";
import AuthPanel from "./AuthPanel.vue";
import ToastHost from "./ToastHost.vue";

function goDashboard() {
  window.location.assign("/dashboard");
}

function handleSuccess() {
  goDashboard();
}

onMounted(() => {
  if (isLoggedIn()) goDashboard();
});
</script>

<template>
  <ToastHost />
  <AuthPanel @success="handleSuccess" />
</template>
