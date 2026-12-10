<template>
  <UApp>
    <div id="blackbox-app">
      <!-- Teleported into legacy DOM layout -->
      <Teleport to="#vue-welcome">
        <WelcomePage @files-selected="onFilesSelected" />
      </Teleport>
      <Teleport to="#vue-navbar">
        <AppToolbar
          @files-selected="onFilesSelected"
          @open-settings="onOpenSettings"
          @open-keys="onOpenKeys"
          @open-craft-config="onOpenCraftConfig"
          @open-tuning-log="onOpenTuningLog"
          @open-flight-analysis="onOpenFlightAnalysis"
          @open-imagine="onOpenImagine"
          @export-csv="onExportCsv"
          @export-gpx="onExportGpx"
          @export-video="onExportVideo"
          @export-workspaces="onExportWorkspaces"
          @new-window="onNewWindow"
        />
      </Teleport>
      <Teleport to="#vue-statusbar">
        <StatusBar @goto-bookmark="onGotoBookmark" />
      </Teleport>

      <Teleport to="#vue-view-controls">
        <ViewControls
          :header-active="appStore.headerDialogOpen"
          :table-active="graphStore.hasTableOverlay"
          :video-active="appStore.viewVideo"
          :craft-active="graphStore.hasCraft"
          :sticks-active="graphStore.hasSticks"
          :analyser-active="graphStore.hasAnalyser"
          :step-response-active="graphStore.hasStepResponse"
          :map-active="graphStore.hasMap"
          @view-config="onViewConfig"
          @toggle-header="onToggleHeader"
          @toggle-table="onToggleTable"
          @toggle-video="onToggleVideo"
          @toggle-craft="onToggleCraft"
          @toggle-sticks="onToggleSticks"
          @toggle-analyser="onToggleAnalyser"
          @toggle-step-response="onToggleStepResponse"
          @toggle-map="onToggleMap"
        />
      </Teleport>
      <Teleport to="#vue-playback">
        <PlaybackControls
          @jump-start="onJumpStart"
          @jump-end="onJumpEnd"
          @step-back="onStepBack"
          @step-forward="onStepForward"
          @play-pause="onPlayPause"
          @video-jump-start="onVideoJumpStart"
          @video-jump-end="onVideoJumpEnd"
        />
      </Teleport>

      <Teleport to="#vue-speed-panel">
        <SpeedPanel @rate-change="onRateChange" />
      </Teleport>
      <Teleport to="#vue-zoom-panel">
        <ZoomPanel @zoom-change="onZoomChange" />
      </Teleport>
      <Teleport to="#vue-time-panel">
        <TimePanel @time-change="onTimeChange" />
      </Teleport>
      <Teleport to="#vue-sync-panel">
        <SyncPanel
          @sync-back="onSyncBack"
          @sync-forward="onSyncForward"
          @sync-here="onSyncHere"
          @smart-sync="onSmartSync"
          @offset-change="onOffsetChange"
        />
      </Teleport>
      <Teleport to="#vue-workspace-panel">
        <WorkspacePanel
          @switch-workspace="onSwitchWorkspace"
          @save-workspace="onSaveWorkspace"
          @rename-workspace="onRenameWorkspace"
          @apply-default="onApplyDefaultWorkspace"
        />
      </Teleport>

      <Teleport to="#vue-craft-size">
        <CraftSizeToggle />
      </Teleport>
      <Teleport to="#vue-analyser">
        <SpectrumAnalyser />
      </Teleport>
      <Teleport to="#vue-stepresponse">
        <StepResponseAnalyser />
      </Teleport>
      <Teleport to="#vue-legend-panel">
        <LegendPanel />
      </Teleport>
      <FieldValuesPanel />
      <ConfigurationPanel />
      <Teleport to="#vue-seekbar-toolbar">
        <SeekBarToolbar />
      </Teleport>

      <!-- Dialogs -->
      <KeysDialog v-model:open="appStore.keysDialogOpen" />
      <UserSettingsDialog
        v-model:open="appStore.settingsDialogOpen"
        @save="onSaveSettings"
      />
      <CraftConfigDialog v-model:open="appStore.craftConfigDialogOpen" />
      <CraftNameMismatchDialog
        v-model:open="appStore.craftNameMismatchDialogOpen"
        :message="appStore.craftNameMismatchMessage"
        @confirm="onOpenCraftConfig"
      />
      <GraphConfigDialog
        v-model:open="appStore.graphConfigDialogOpen"
        :flightLog="logStore.flightLog"
        :graphConfig="graphStore.activeGraphConfig"
        :grapher="graphStore.graph"
        @save="onGraphConfigSave"
        @update="onGraphConfigUpdate"
      />
      <HeaderDialog
        v-model:open="appStore.headerDialogOpen"
        :sysConfig="sysConfig"
      />
      <VideoExportDialog
        v-model:open="appStore.videoExportDialogOpen"
        :flightLog="logStore.flightLog"
        :logParameters="videoExportParams"
        :videoConfig="playbackStore.videoConfig"
        @save-config="onSaveVideoConfig"
      />
      <TuningLogDialog v-model:open="appStore.tuningLogDialogOpen" />
      <FlightAnalysisDialog v-model:open="appStore.flightAnalysisDialogOpen" />
      <HeadspeedInfoDialog v-model:open="appStore.headspeedInfoDialogOpen" />
    </div>
  </UApp>
</template>

<script setup>
import { ref, computed, watch, watchEffect, onMounted, onUnmounted } from "vue";
import { useGraphStore } from "./stores/graph.js";
import { useAppStore } from "./stores/app.js";
import { useLogStore, FIRMWARE_CLASSES } from "./stores/log.js";
import { usePlaybackStore } from "./stores/playback.js";
import { useSettingsStore } from "./stores/settings.js";
import { useWorkspaceStore } from "./stores/workspace.js";
import { useCraftConfigStore } from "./stores/craftConfig.js";
import { recheckCraftConfigMatch } from "./log_lifecycle.js";
import { trackEvent } from "./analytics.js";
import { openImagine } from "./imagine/handoff.js";
import { rememberFileHandle } from "./log_split.js";
import AppToolbar from "./components/AppToolbar.vue";
import WelcomePage from "./components/WelcomePage.vue";
import ViewControls from "./components/ViewControls.vue";
import PlaybackControls from "./components/PlaybackControls.vue";
import TimePanel from "./components/TimePanel.vue";
import SpeedPanel from "./components/SpeedPanel.vue";
import ZoomPanel from "./components/ZoomPanel.vue";
import SyncPanel from "./components/SyncPanel.vue";
import WorkspacePanel from "./components/WorkspacePanel.vue";
import StatusBar from "./components/StatusBar.vue";
import KeysDialog from "./components/KeysDialog.vue";
import UserSettingsDialog from "./components/UserSettingsDialog.vue";
import CraftConfigDialog from "./components/CraftConfigDialog.vue";
import CraftNameMismatchDialog from "./components/CraftNameMismatchDialog.vue";
import GraphConfigDialog from "./components/GraphConfigDialog.vue";
import HeaderDialog from "./components/HeaderDialog.vue";
import VideoExportDialog from "./components/VideoExportDialog.vue";
import TuningLogDialog from "./components/TuningLogDialog.vue";
import FlightAnalysisDialog from "./components/FlightAnalysisDialog.vue";
import HeadspeedInfoDialog from "./components/HeadspeedInfoDialog.vue";
import CraftSizeToggle from "./components/CraftSizeToggle.vue";
import SpectrumAnalyser from "./components/SpectrumAnalyser.vue";
import StepResponseAnalyser from "./components/StepResponseAnalyser.vue";
import LegendPanel from "./components/LegendPanel.vue";
import FieldValuesPanel from "./components/FieldValuesPanel.vue";
import ConfigurationPanel from "./components/ConfigurationPanel.vue";
import SeekBarToolbar from "./components/SeekBarToolbar.vue";

const graphStore = useGraphStore();
const appStore = useAppStore();
const logStore = useLogStore();
const playbackStore = usePlaybackStore();
const settingsStore = useSettingsStore();
const workspaceStore = useWorkspaceStore();
const craftConfigStore = useCraftConfigStore();

// Re-check the currently displayed log against the craft config whenever it's loaded/cleared,
// or its gear ratios change (e.g. a corrected dump reloaded under the same craft name) - without
// prompting on a mismatch, that's only for when a *log* is newly opened.
watch(
  () => [
    craftConfigStore.hasConfig,
    craftConfigStore.craftName,
    craftConfigStore.mainRotorGearRatio,
    craftConfigStore.tailRotorGearRatio,
  ],
  () => recheckCraftConfigMatch(),
);

// Centralized CSS class binding — replaces 27 imperative html.classList calls in main.js
watchEffect(() => {
  const cl = document.documentElement.classList;
  cl.toggle("is-loading-file", appStore.loadingFileNames.length > 0 || graphStore.switchingLog);
  cl.toggle("has-log", logStore.hasLog);
  cl.toggle("has-video", logStore.hasVideo);
  cl.toggle("has-gps", logStore.hasGps);
  cl.toggle("has-craft", graphStore.hasCraft);
  cl.toggle("has-sticks", graphStore.hasSticks);
  cl.toggle("has-analyser", graphStore.hasAnalyser);
  cl.toggle("has-analyser-fullscreen", graphStore.hasAnalyserFullscreen);
  cl.toggle("has-stepresponse", graphStore.hasStepResponse);
  cl.toggle("has-stepresponse-fullscreen", graphStore.hasStepResponseFullscreen);
  cl.toggle("has-map", graphStore.hasMap);
  cl.toggle("has-marker", graphStore.hasMarker);
  cl.toggle("is-fullscreen", graphStore.isFullscreen);
  cl.toggle("video-hidden", !appStore.viewVideo);
  cl.toggle("has-expo-override", !!settingsStore.userSettings.graphExpoOverride);
  cl.toggle("has-smoothing-override", !!settingsStore.userSettings.graphSmoothOverride);
  cl.toggle("has-grid-override", !!settingsStore.userSettings.graphGridOverride);
  // Dark theme
  cl.toggle("dark", appStore.darkThemeEnabled);
  // Firmware type (map icon color filters)
  const fwClass = logStore.firmwareClass;
  for (const c of FIRMWARE_CLASSES) {
    cl.toggle(c, c === fwClass);
  }
});

// Derived state from stores
const sysConfig = computed(() => logStore.flightLog?.getSysConfig?.() ?? null);

// Video export params — built at dialog open time from store state
const videoExportParams = ref(null);

function onFilesSelected(files) {
  appStore.loadFiles?.(files);
}

function onOpenSettings() {
  trackEvent("open_settings");
  appStore.settingsDialogOpen = true;
}

function onOpenKeys() {
  trackEvent("open_keys");
  appStore.keysDialogOpen = true;
}

function onOpenCraftConfig() {
  trackEvent("open_craft_config");
  appStore.craftConfigDialogOpen = true;
}

function onOpenTuningLog() {
  trackEvent("open_tuning_log");
  appStore.tuningLogDialogOpen = true;
}

function onOpenFlightAnalysis() {
  trackEvent("open_flight_analysis");
  appStore.flightAnalysisDialogOpen = true;
}

// Gyro – Imagine opens in its own tab and asks this window for the log (see imagine/handoff.js).
function imaginePayload() {
  if (!logStore.hasLog || !logStore.flightLogDataArray) return null;
  return {
    bytes: logStore.flightLogDataArray,
    fileName: appStore.logFilename || "log",
    logIndex: logStore.activeLogIndex,
    timeRange: {
      in: playbackStore.videoExportInTime ?? null,
      out: playbackStore.videoExportOutTime ?? null,
    },
    // plain copy: reactive proxies can't be posted to another window
    craft: craftConfigStore.hasConfig
      ? JSON.parse(JSON.stringify({ fileName: craftConfigStore.fileName, settings: craftConfigStore.settings }))
      : null,
  };
}

function onOpenImagine() {
  trackEvent("open_imagine");
  openImagine(imaginePayload);
}

function onExportCsv() {
  trackEvent("export_csv");
  appStore.exportCsv?.();
}

function onExportGpx() {
  trackEvent("export_gpx");
  appStore.exportGpx?.();
}

function onExportVideo() {
  trackEvent("export_video");
  appStore.pauseForExport?.();
  videoExportParams.value = appStore.getVideoExportParams?.() ?? null;
  appStore.videoExportDialogOpen = true;
}

function onExportWorkspaces() {
  trackEvent("export_workspaces");
  appStore.exportWorkspaces?.();
}

function onNewWindow() {
  trackEvent("new_window");
  appStore.openNewWindow?.();
}

function onViewConfig() {
  appStore.headerDialogOpen = false;
  graphStore.hasTableOverlay = false;
  graphStore.hasConfigOverlay = false;
}

function onToggleHeader() {
  trackEvent("toggle_header");
  if (!appStore.headerDialogOpen) {
    graphStore.hasTableOverlay = false;
    graphStore.hasConfigOverlay = false;
  }
  appStore.headerDialogOpen = !appStore.headerDialogOpen;
}

function onToggleTable() {
  trackEvent("toggle_table");
  appStore.headerDialogOpen = false;
  graphStore.hasTableOverlay = !graphStore.hasTableOverlay;
  graphStore.hasConfigOverlay = false;
  graphStore.invalidateGraph?.();
}

function onToggleVideo() {
  trackEvent("toggle_video");
  appStore.viewVideo = !appStore.viewVideo;
}

function onToggleCraft() {
  trackEvent("toggle_craft");
  settingsStore.saveSetting("drawCraft", !settingsStore.userSettings.drawCraft);
}

function onToggleSticks() {
  trackEvent("toggle_sticks");
  settingsStore.saveSetting("drawSticks", !settingsStore.userSettings.drawSticks);
}

function onToggleAnalyser() {
  trackEvent("toggle_analyser");
  graphStore.toggleAnalyser();
}

function onToggleStepResponse() {
  trackEvent("toggle_step_response");
  graphStore.toggleStepResponse();
}

function onToggleMap() {
  trackEvent("toggle_map");
  graphStore.toggleMap();
}

function onRateChange(rate) {
  playbackStore.applyPlaybackRate?.(rate);
}

function onZoomChange(zoom) {
  graphStore.applyGraphZoom?.(zoom);
}

function onSyncBack() {
  playbackStore.logSyncBack?.();
}

function onSyncForward() {
  playbackStore.logSyncForward?.();
}

function onSyncHere() {
  playbackStore.logSyncHere?.();
}

function onSmartSync() {
  playbackStore.logSmartSync?.();
}

function onOffsetChange(val) {
  playbackStore.setVideoOffsetValue?.(val);
}

function onTimeChange(timeStr) {
  playbackStore.setGraphTime?.(timeStr);
}

function onPlayPause() {
  playbackStore.logPlayPause?.();
}

function onJumpStart() {
  playbackStore.logJumpStart?.();
}

function onJumpEnd() {
  playbackStore.logJumpEnd?.();
}

function onStepBack() {
  playbackStore.logJumpBack?.();
}

function onStepForward() {
  playbackStore.logJumpForward?.();
}

function onVideoJumpStart() {
  playbackStore.videoJumpStart?.();
}

function onVideoJumpEnd() {
  playbackStore.videoJumpEnd?.();
}

function onSaveSettings(newSettings) {
  appStore.saveUserSettings?.(newSettings);
}

function onGraphConfigSave(newConfig) {
  appStore.newGraphConfig?.(newConfig, true);
}

function onGraphConfigUpdate(newConfig) {
  appStore.newGraphConfig?.(newConfig, true);
}

function onSaveVideoConfig(cfg) {
  appStore.saveVideoConfig?.(cfg);
}

function onSwitchWorkspace(id) {
  trackEvent("switch_workspace", { workspace_id: id });
  workspaceStore.switchWorkspace?.(id);
}

function onSaveWorkspace(id, title) {
  workspaceStore.saveWorkspace?.(id, title);
}

function onRenameWorkspace(id, title) {
  workspaceStore.renameWorkspace?.(id, title);
}

function onApplyDefaultWorkspace(index) {
  workspaceStore.applyDefaultWorkspace?.(index);
}

function onGotoBookmark(index) {
  workspaceStore.gotoBookmark?.(index + 1);
}

// Drag-and-drop file loading (window-level)
function onDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = "copy";
}
function onDrop(e) {
  e.preventDefault();
  const item = e.dataTransfer.items?.[0];
  const entry = item?.webkitGetAsEntry?.();
  if (entry?.isFile) {
    const file = e.dataTransfer.files[0];
    // Must be requested before the drop event ends; lets "Split flights" start in the file's folder
    const handle = item.getAsFileSystemHandle?.().catch(() => null);
    Promise.resolve(handle).then((resolved) => {
      if (resolved) rememberFileHandle(file, resolved);
      appStore.loadFiles?.([file]);
    });
  }
}
onMounted(() => {
  document.addEventListener("dragover", onDragOver);
  document.addEventListener("drop", onDrop);
});
onUnmounted(() => {
  document.removeEventListener("dragover", onDragOver);
  document.removeEventListener("drop", onDrop);
});
</script>
