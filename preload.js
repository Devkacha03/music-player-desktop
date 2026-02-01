const { contextBridge, ipcRenderer, webUtils } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  selectFolder: () => ipcRenderer.invoke("dialog:openDirectory"),
  selectFiles: () => ipcRenderer.invoke("dialog:openFiles"),
  getFilesFromPaths: (paths) => ipcRenderer.invoke("files:fromPaths", paths),
  // Use webUtils to get file path from dropped files
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch (e) {
      console.error("getPathForFile error:", e);
      return null;
    }
  },
  onError: (callback) =>
    ipcRenderer.on("error-message", (_event, value) => callback(value)),
  scanMetadata: (paths) => ipcRenderer.invoke("files:scanMetadata", paths),
  savePlaylist: (playlist) => ipcRenderer.invoke("playlist:save", playlist),
  loadPlaylist: () => ipcRenderer.invoke("playlist:load"),
});
