<script setup>
import { useToastState } from "../toast.js";

const { message, visible } = useToastState();
</script>

<template>
  <Teleport to="body">
    <Transition name="toast">
      <div v-if="visible" class="app-toast" role="status" aria-live="polite">
        {{ message }}
      </div>
    </Transition>
  </Teleport>
</template>
