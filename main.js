const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  protocol,
  Menu,
  net,
} = require("electron");
const path = require("path");
const fs = require("fs");
const url = require("url");

// Secure the custom protocol
protocol.registerSchemesAsPrivileged([
  {
    scheme: "media",
    privileges: {
      secure: true,
      standard: true,
      supportFetchAPI: true,
      bypassCSP: true,
    },
  },
]);

let mainWindow;

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", (event, commandLine, workingDirectory) => {
    // Someone tried to run a second instance, we should focus our window.
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 700,
    minWidth: 700,
    minHeight: 500,
    icon: path.join(__dirname, "assets", "windo.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile("index.html");
  Menu.setApplicationMenu(null); // Remove default menu

  // Handle drag-drop at the main process level
  mainWindow.webContents.on("will-navigate", (event) => {
    event.preventDefault(); // Prevent navigation when dropping files
  });
}

// 1. Register a custom protocol to read local files safely
// This avoids "Not allowed to load local resource" errors
app.whenReady().then(() => {
  protocol.handle("media", async (request) => {
    try {
      const parsedUrl = new URL(request.url);
      const filePath = parsedUrl.searchParams.get("path");

      if (!filePath) return new Response("Path missing", { status: 400 });

      // Check if file exists
      if (!fs.existsSync(filePath)) {
        console.error("File not found:", filePath);
        return new Response("File not found", { status: 404 });
      }

      // Read file directly from disk
      const fileBuffer = fs.readFileSync(filePath);

      // Determine MIME type based on extension
      const ext = path.extname(filePath).toLowerCase();
      let mimeType = "application/octet-stream";
      if (ext === ".mp3") mimeType = "audio/mpeg";
      else if (ext === ".wav") mimeType = "audio/wav";
      else if (ext === ".ogg") mimeType = "audio/ogg";
      else if (ext === ".m4a") mimeType = "audio/mp4";

      // Return the file as a Response
      return new Response(fileBuffer, {
        status: 200,
        headers: {
          "Content-Type": mimeType,
          "Content-Length": fileBuffer.length.toString(),
          "Accept-Ranges": "bytes",
          "Access-Control-Allow-Origin": "*",
        },
      });
    } catch (err) {
      console.error("Protocol Error:", err);
      return new Response(err.message, { status: 500 });
    }
  });

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

// --- IPC HANDLERS ---

// 2. Handle Folder Selection
ipcMain.handle("dialog:openDirectory", async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    properties: ["openDirectory"],
  });

  if (canceled) {
    return { canceled: true };
  } else {
    const folderPath = filePaths[0];
    try {
      // Read directory
      const files = fs.readdirSync(folderPath);

      // Filter for audio files
      const audioFiles = files.filter((file) => {
        const ext = path.extname(file).toLowerCase();
        return [".mp3", ".wav", ".ogg", ".m4a"].includes(ext);
      });

      // Return full paths and names
      const playlist = audioFiles.map((file) => ({
        name: file,
        path: path.join(folderPath, file), // Send full path
      }));

      return { canceled: false, playlist };
    } catch (error) {
      console.error("Error reading directory:", error);
      return { error: "Failed to read directory. Check permissions." };
    }
  }
});

// 3. Handle Individual File Selection
ipcMain.handle("dialog:openFiles", async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    properties: ["openFile", "multiSelections"],
    filters: [
      { name: "Audio Files", extensions: ["mp3", "wav", "ogg", "m4a"] },
    ],
  });

  if (canceled) {
    return { canceled: true };
  }

  const playlist = filePaths.map((filePath) => ({
    name: path.basename(filePath),
    path: filePath,
  }));

  return { canceled: false, playlist };
});

// 4. Handle Drag & Drop Paths
ipcMain.handle("files:fromPaths", async (event, paths) => {
  const audioExtensions = [".mp3", ".wav", ".ogg", ".m4a"];
  let playlist = [];

  for (const itemPath of paths) {
    try {
      const stats = fs.statSync(itemPath);

      if (stats.isDirectory()) {
        // It's a folder - read its contents
        const files = fs.readdirSync(itemPath);
        const audioFiles = files
          .filter((file) => {
            const ext = path.extname(file).toLowerCase();
            return audioExtensions.includes(ext);
          })
          .map((file) => ({
            name: file,
            path: path.join(itemPath, file),
          }));
        playlist = playlist.concat(audioFiles);
      } else if (stats.isFile()) {
        // It's a single file - check extension
        const ext = path.extname(itemPath).toLowerCase();
        if (audioExtensions.includes(ext)) {
          playlist.push({
            name: path.basename(itemPath),
            path: itemPath,
          });
        }
      }
    } catch (err) {
      console.error("Error processing path:", itemPath, err);
    }
  }

  return { playlist };
});

// 5. Metadata Scanning
ipcMain.handle("files:scanMetadata", async (event, filePaths) => {
  const results = [];
  try {
    const mm = await import("music-metadata"); // Dynamic import for ESM/CJS compatibility if needed, or stick to require if version allows.
    // music-metadata v8+ is ESM only. If using older valid Node, might need require.
    // Since we just installed latest, it's likely ESM. Electron supports this well now.

    for (const filePath of filePaths) {
      try {
        const metadata = await mm.parseFile(filePath, { skipCovers: true }); // Skip covers for speed
        results.push({
          path: filePath,
          title: metadata.common.title,
          album: metadata.common.album,
          artist: metadata.common.artist,
          duration: metadata.format.duration,
        });
      } catch (e) {
        // Fallback or ignore
        results.push({ path: filePath, error: true });
      }
    }
  } catch (err) {
    console.error("Failed to load music-metadata:", err);
  }
  return results;
});

// 6. Save Playlist
ipcMain.handle("playlist:save", async (event, playlistData) => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: "Save Playlist",
    defaultPath: path.join(app.getPath("documents"), "playlist.json"),
    filters: [{ name: "JSON Playlist", extensions: ["json"] }],
  });

  if (canceled || !filePath) return { canceled: true };

  try {
    fs.writeFileSync(filePath, JSON.stringify(playlistData, null, 2));
    return { canceled: false, filePath };
  } catch (err) {
    console.error("Save Error:", err);
    return { error: "Failed to save file." };
  }
});

// 7. Load Playlist
ipcMain.handle("playlist:load", async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: "Load Playlist",
    properties: ["openFile"],
    filters: [{ name: "JSON Playlist", extensions: ["json"] }],
  });

  if (canceled || filePaths.length === 0) return { canceled: true };

  try {
    const content = fs.readFileSync(filePaths[0], "utf-8");
    const playlist = JSON.parse(content);
    return { canceled: false, playlist };
  } catch (err) {
    console.error("Load Error:", err);
    return { error: "Failed to load playlist file." };
  }
});
