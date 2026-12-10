<template>
  <button v-if="buttonClass" type="button" :class="buttonClass" @click="openFiles">
    {{ label }}
  </button>
  <UButton
    v-else
    :size="size"
    color="primary"
    :label="label"
    icon="i-lucide-folder-open"
    @click="openFiles"
  />
  <input
    ref="fileInput"
    type="file"
    class="hidden"
    :accept="EXTENSIONS.join(',')"
    multiple
    @change="onFileChange"
  />
</template>

<script setup>
import { ref } from "vue";
import { rememberFileHandle } from "../log_split.js";

const EXTENSIONS = [".bbl", ".txt", ".cfl", ".bfl", ".log", ".avi", ".mov", ".mp4", ".mpeg", ".json"];

defineProps({
  size: {
    type: String,
    default: "sm",
  },
  label: {
    type: String,
    default: "Open log file/video",
  },
  // When set, renders a plain <button> with this class instead of the Nuxt UI button
  buttonClass: {
    type: String,
    default: "",
  },
});

const emit = defineEmits(["files-selected"]);
const fileInput = ref(null);

// The File System Access picker is preferred where there is one: unlike the file input, it gives a
// handle, which "Split flights" uses to save next to the original.
async function openFiles() {
  if (!globalThis.showOpenFilePicker) {
    fileInput.value.click();
    return;
  }

  try {
    const handles = await globalThis.showOpenFilePicker({
      multiple: true,
      types: [{ description: "Logs and videos", accept: { "application/octet-stream": EXTENSIONS } }],
    });
    const files = await Promise.all(
      handles.map(async (handle) => {
        const file = await handle.getFile();
        rememberFileHandle(file, handle);
        return file;
      }),
    );
    emit("files-selected", files);
  } catch (error) {
    if (error.name !== "AbortError") fileInput.value.click();
  }
}

function onFileChange(event) {
  const files = event.target.files;
  if (files.length > 0) {
    emit("files-selected", files);
  }
  // Reset input so same file can be selected again
  event.target.value = "";
}
</script>
