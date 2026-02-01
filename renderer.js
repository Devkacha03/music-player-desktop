// DOM Elements
// Bottom Player Controls (Main controls removed from center)
const bottomPlayBtn = document.getElementById("bottom-play-btn");
const bottomPrevBtn = document.getElementById("bottom-prev-btn");
const bottomNextBtn = document.getElementById("bottom-next-btn");
const bottomPlayIcon = bottomPlayBtn.querySelector(".play-icon");
const bottomPauseIcon = bottomPlayBtn.querySelector(".pause-icon");

// Common Elements
const folderBtn = document.getElementById("folder-btn");
const filesBtn = document.getElementById("files-btn");
const playlistElement = document.getElementById("playlist-element");
const trackTitle = document.getElementById("track-title"); // Main Title
const toastContainer = document.getElementById("toast-container");
const trackCount = document.getElementById("track-count");
const albumArt = document.querySelector(".album-art-inner");
const dropZone = document.getElementById("drop-zone");

// Bottom Player Specific Elements
const progressBar = document.getElementById("bottom-progress-bar");
const progressFill = document.getElementById("bottom-progress-fill");
const currentTimeEl = document.getElementById("bottom-current-time-overlay");
const durationEl = document.getElementById("bottom-duration-overlay");
const bottomTrackTitle = document.getElementById("bottom-track-title");
const bottomTrackArtist = document.getElementById("bottom-track-artist");
const bottomAlbumThumbnail = document.querySelector(".bottom-album-thumbnail");

// Volume Controls
const muteBtn = document.getElementById("bottom-mute-btn");
const volumeSlider = document.getElementById("bottom-volume-slider");
const volIconHigh = document.getElementById("bottom-vol-icon-high");
const volIconMute = document.getElementById("bottom-vol-icon-mute");
const volumeSliderPopup = document.getElementById("volume-slider-popup");
const volumeValue = document.getElementById("volume-value");
const volumeControlWrapper = document.querySelector(".volume-control-wrapper");

// Search Elements
const searchInput = document.getElementById("search-input");
const clearSearchBtn = document.getElementById("clear-search");

// More Options
const moreOptionsBtn = document.getElementById("bottom-more-btn");
const moreOptionsPopup = document.getElementById("more-options-popup");
const moreOptionsWrapper = document.querySelector(".more-options-wrapper");
const skipBackBtn = document.getElementById("skip-back-btn");
const skipForwardBtn = document.getElementById("skip-forward-btn");

// Settings Elements
const settingsBtn = document.getElementById("settings-btn");
const settingsModal = document.getElementById("settings-modal");
const closeSettingsBtn = document.getElementById("close-settings");
const themeBtns = document.querySelectorAll(".theme-btn");

let audio = new Audio();
let masterPlaylist = []; // Source of truth
let playlist = []; // Currently displayed/playing list
let currentTrackIndex = 0;
let isPlaying = false;
let isMuted = false;
let previousVolume = 1;

// --- INITIALIZATION ---
// Set initial volume
audio.volume = 1;
updateVolumeUI();

// Load Theme
const savedTheme = localStorage.getItem("theme") || "system";
applyTheme(savedTheme);

// --- EVENT LISTENERS ---

// Open Folder
folderBtn.addEventListener("click", async () => {
  try {
    const response = await window.electronAPI.selectFolder();
    await handlePlaylistResponse(response);
  } catch (err) {
    showError("Unexpected error opening folder.");
    console.error(err);
  }
  // Close dropdown after selection
  fileDropdown.classList.remove("open");
  fileDropdownMenu.classList.add("hidden");
});

// Select Individual Files
filesBtn.addEventListener("click", async () => {
  try {
    const response = await window.electronAPI.selectFiles();
    await handlePlaylistResponse(response);
  } catch (err) {
    showError("Unexpected error selecting files.");
    console.error(err);
  }
  // Close dropdown after selection
  fileDropdown.classList.remove("open");
  fileDropdownMenu.classList.add("hidden");
});

// File Dropdown Toggle
const fileDropdownBtn = document.getElementById("file-dropdown-btn");
const fileDropdown = document.querySelector(".file-dropdown");
const fileDropdownMenu = document.getElementById("file-dropdown-menu");

fileDropdownBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  fileDropdown.classList.toggle("open");
  fileDropdownMenu.classList.toggle("hidden");
});

// Close dropdown when clicking outside
document.addEventListener("click", (e) => {
  if (!fileDropdown.contains(e.target)) {
    fileDropdown.classList.remove("open");
    fileDropdownMenu.classList.add("hidden");
  }
});

// Settings & Theme
const sidebarToggleBtn = document.getElementById("sidebar-toggle-btn");
const appContainer = document.querySelector(".app-container");

sidebarToggleBtn.addEventListener("click", () => {
  // Logic:
  // If < 900px (auto-hide mode), toggle visibility ON.
  // If > 900px (always-on mode), toggle visibility OFF.
  if (window.innerWidth <= 900) {
    appContainer.classList.toggle("sidebar-visible");
    appContainer.classList.remove("sidebar-hidden");
  } else {
    appContainer.classList.toggle("sidebar-hidden");
    appContainer.classList.remove("sidebar-visible");
  }
});

// Click outside sidebar to close (Mobile/Tablet)
document.addEventListener("click", (e) => {
  // Only applies if screen is small and sidebar is open
  if (
    window.innerWidth <= 900 &&
    appContainer.classList.contains("sidebar-visible")
  ) {
    const clickedSidebar = e.target.closest(".playlist-panel");
    const clickedToggle = e.target.closest("#sidebar-toggle-btn");

    if (!clickedSidebar && !clickedToggle) {
      appContainer.classList.remove("sidebar-visible");
    }
  }
});

settingsBtn.addEventListener("click", () => {
  settingsModal.classList.remove("hidden");
});

closeSettingsBtn.addEventListener("click", () => {
  settingsModal.classList.add("hidden");
});

settingsModal.addEventListener("click", (e) => {
  if (e.target === settingsModal) {
    settingsModal.classList.add("hidden");
  }
});

themeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const theme = btn.dataset.theme;
    applyTheme(theme);
    localStorage.setItem("theme", theme);
  });
});

function applyTheme(theme) {
  // Update Buttons
  themeBtns.forEach((btn) => {
    if (btn.dataset.theme === theme) btn.classList.add("active");
    else btn.classList.remove("active");
  });

  // Apply Theme
  if (theme === "dark") {
    document.documentElement.removeAttribute("data-theme");
  } else if (theme === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  } else if (theme === "system") {
    const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (isDark) {
      document.documentElement.removeAttribute("data-theme");
    } else {
      document.documentElement.setAttribute("data-theme", "light");
    }
  }
}

// System Theme Listener
window
  .matchMedia("(prefers-color-scheme: dark)")
  .addEventListener("change", (e) => {
    if (localStorage.getItem("theme") === "system") {
      applyTheme("system");
    }
  });

// Volume Controls
volumeSlider.addEventListener("input", (e) => {
  const val = parseFloat(e.target.value);
  audio.volume = val;
  isMuted = val === 0;
  updateVolumeUI();
});

// Toggle volume popup on button click
muteBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  volumeSliderPopup.classList.toggle("hidden");
});

// Close volume popup when clicking outside
document.addEventListener("click", (e) => {
  if (!volumeControlWrapper.contains(e.target)) {
    volumeSliderPopup.classList.add("hidden");
  }
});

function updateVolumeUI() {
  volumeSlider.value = audio.volume;
  const volumePercent = Math.round(audio.volume * 100);
  volumeValue.textContent = volumePercent + "%";

  if (audio.volume === 0 || isMuted) {
    volIconHigh.classList.add("hidden");
    volIconMute.classList.remove("hidden");
  } else {
    volIconHigh.classList.remove("hidden");
    volIconMute.classList.add("hidden");
  }
}

// Handle playlist response from main process
async function handlePlaylistResponse(response) {
  if (response.error) {
    showError(response.error);
    return;
  }

  if (!response.canceled && response.playlist && response.playlist.length > 0) {
    // Replace playlist for Folder selection, could append for Files but keeping simple logic
    masterPlaylist = response.playlist;

    // No filtering/sorting, just sync playlist
    playlist = [...masterPlaylist];
    renderPlaylist();
    updateTrackCount();

    // Start scanning metadata in background
    showToast("Scanning metadata...", "info");
    const paths = masterPlaylist.map((t) => t.path);
    const metadataList = await window.electronAPI.scanMetadata(paths);

    // Merge metadata
    masterPlaylist = masterPlaylist.map((track) => {
      const meta = metadataList.find((m) => m.path === track.path);
      if (meta && !meta.error) {
        return { ...track, ...meta };
      }
      return track;
    });

    // Update display with metadata
    playlist = [...masterPlaylist];
    renderPlaylist();

    if (playlist.length > 0) {
      currentTrackIndex = 0;
      loadTrack(currentTrackIndex);
    }
  } else if (
    !response.canceled &&
    (!response.playlist || response.playlist.length === 0)
  ) {
    showError("No music files found.");
  }
}

// --- DRAG & DROP ---

// Prevent default drag behaviors on document
["dragenter", "dragover", "dragleave", "drop"].forEach((eventName) => {
  document.addEventListener(eventName, (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
});

// Show drop zone when dragging over
document.addEventListener("dragenter", () => {
  dropZone.classList.remove("hidden");
});

dropZone.addEventListener("dragleave", (e) => {
  // Only hide if leaving the drop zone entirely
  if (e.relatedTarget === null || !dropZone.contains(e.relatedTarget)) {
    dropZone.classList.add("hidden");
  }
});

dropZone.addEventListener("drop", async (e) => {
  dropZone.classList.add("hidden");

  const files = e.dataTransfer.files;
  if (files.length === 0) return;

  const paths = [];
  for (const file of files) {
    const filePath = window.electronAPI.getPathForFile(file);
    if (filePath) {
      paths.push(filePath);
    }
  }

  if (paths.length === 0) {
    showError("Could not access file paths. Try using the buttons.");
    return;
  }

  try {
    const response = await window.electronAPI.getFilesFromPaths(paths);
    if (response.playlist && response.playlist.length > 0) {
      // Appending dropped files feels more natural
      const newTracks = response.playlist;
      masterPlaylist = [...masterPlaylist, ...newTracks];

      // Sync playlist
      playlist = [...masterPlaylist];
      renderPlaylist();

      showToast(`Added ${newTracks.length} tracks`, "success");

      // Scan metadata for new tracks
      const paths = newTracks.map((t) => t.path);
      const metadataList = await window.electronAPI.scanMetadata(paths);

      // Update masterPlaylist
      masterPlaylist = masterPlaylist.map((track) => {
        const meta = metadataList.find((m) => m.path === track.path);
        if (meta && !meta.error) {
          return { ...track, ...meta };
        }
        return track;
      });

      // Sync playlist again
      playlist = [...masterPlaylist];
      renderPlaylist();
    } else {
      showError("No music files found in dropped items.");
    }
  } catch (err) {
    showError("Error processing dropped files.");
    console.error(err);
  }
});

// --- PLAYER CONTROLS ---

// Bottom Controls Events (center controls removed)
bottomPlayBtn.addEventListener("click", togglePlay);
bottomNextBtn.addEventListener("click", playNext);
bottomPrevBtn.addEventListener("click", playPrev);

// More Options Toggle
moreOptionsBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  moreOptionsPopup.classList.toggle("hidden");
});

// Close More Options on outside click
document.addEventListener("click", (e) => {
  if (moreOptionsWrapper && !moreOptionsWrapper.contains(e.target)) {
    moreOptionsPopup.classList.add("hidden");
  }
});

// Skip Logic
skipBackBtn.addEventListener("click", () => {
  if (audio.duration) {
    audio.currentTime = Math.max(0, audio.currentTime - 10);
    updateProgressFill();
    // Close popup for better UX, or keep open? User might want to tap multiple times.
    // Let's keep it open for multiple taps.
  }
});

skipForwardBtn.addEventListener("click", () => {
  if (audio.duration) {
    audio.currentTime = Math.min(audio.duration, audio.currentTime + 30);
    updateProgressFill();
  }
});

// Seek functionality
progressBar.addEventListener("input", () => {
  // Only allow seek if track is loaded
  if (playlist.length > 0 && audio.src && isFinite(audio.duration)) {
    audio.currentTime = progressBar.value;
    updateProgressFill();
  } else {
    // If no track, reset visual to 0 immediately to permit "not moving"
    progressBar.value = 0;
    progressFill.style.width = "0%";
  }
});

// --- AUDIO EVENTS ---

// Update progress bar and time
audio.addEventListener("timeupdate", () => {
  if (audio.duration && isFinite(audio.duration)) {
    progressBar.value = audio.currentTime;
    currentTimeEl.textContent = formatTime(audio.currentTime);
    updateProgressFill();
  }
});

audio.addEventListener("loadedmetadata", () => {
  if (isFinite(audio.duration)) {
    progressBar.max = audio.duration;
    durationEl.textContent = formatTime(audio.duration);
    progressBar.disabled = false; // Enable when metadata loaded
  } else {
    progressBar.max = 0;
    progressBar.disabled = true;
  }
  updateProgressFill();
});

// Auto-play next song when current ends
audio.addEventListener("ended", playNext);

// Handle playback errors
audio.addEventListener("error", (e) => {
  const error = audio.error;
  let reason = "Unknown error";
  if (error) {
    switch (error.code) {
      case 1:
        reason = "Playback aborted.";
        break;
      case 2:
        reason = "Network error.";
        break;
      case 3:
        reason = "Decode error.";
        break;
      case 4:
        reason = "Format not supported.";
        break;
    }
  }
  console.error("Audio Error:", { code: error?.code, reason, src: audio.src });
  showError(`${reason} Skipping...`);
  setTimeout(playNext, 2000);
});

// --- FUNCTIONS ---

function updateProgressFill() {
  if (audio.duration) {
    const percent = (audio.currentTime / audio.duration) * 100;
    progressFill.style.width = `${percent}%`;
  }
}

function loadTrack(index) {
  if (playlist.length === 0) return;

  // Ensure index is valid
  if (index < 0) index = playlist.length - 1;
  if (index >= playlist.length) index = 0;
  currentTrackIndex = index;

  const track = playlist[index];

  // Update Title (use metadata title if valid, else filename)
  const displayName = track.title || track.name.replace(/\.[^/.]+$/, "");
  trackTitle.innerText = displayName;
  trackTitle.title = displayName; // Tooltip for long names

  // Update Bottom Player Info
  bottomTrackTitle.textContent = displayName;
  bottomTrackArtist.textContent = track.artist || "Unknown Artist";

  // --- ALBUM ART HANDLING ---
  const defaultIconMain = `<div class="music-icon"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg></div>`;
  const defaultIconBottom = `<div class="bottom-music-icon"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg></div>`;

  // Helper to set image
  const setArt = (element, picture, defaultHtml) => {
    if (picture) {
      element.style.backgroundImage = `url('${picture}')`;
      element.style.backgroundSize = "cover";
      element.style.backgroundPosition = "center";
      element.innerHTML = ""; // Hide icon
    } else {
      element.style.backgroundImage = "";
      element.innerHTML = defaultHtml; // Show default icon
    }
  };

  // Update Main Album Art
  setArt(albumArt, track.picture, defaultIconMain);

  // Update Bottom Thumbnail
  setArt(bottomAlbumThumbnail, track.picture, defaultIconBottom);

  // Use the custom protocol with the path as a query parameter
  audio.src = `media://load?path=${encodeURIComponent(track.path)}`;

  // Highlight active track
  highlightTrack(index);

  // Reset progress
  progressFill.style.width = "0%";
  progressBar.value = 0;

  if (isPlaying) {
    audio.play().catch((e) => {
      console.error("Playback interrupted", e);
      isPlaying = false;
      updatePlayButton();
    });
  }
}

function togglePlay() {
  if (playlist.length === 0) {
    showError("Please open a folder or select files first.");
    return;
  }

  if (isPlaying) {
    audio.pause();
  } else {
    audio.play().catch((e) => showError("Could not play audio."));
  }
  isPlaying = !isPlaying;
  updatePlayButton();
}

function updatePlayButton() {
  if (isPlaying) {
    bottomPlayIcon.classList.add("hidden");
    bottomPauseIcon.classList.remove("hidden");
  } else {
    bottomPlayIcon.classList.remove("hidden");
    bottomPauseIcon.classList.add("hidden");
  }
}

function playNext() {
  if (playlist.length === 0) return;
  currentTrackIndex = (currentTrackIndex + 1) % playlist.length;
  loadTrack(currentTrackIndex);
  if (!isPlaying) {
    isPlaying = true;
    updatePlayButton();
  }
  audio.play().catch(console.error);
}

function playPrev() {
  if (playlist.length === 0) return;
  currentTrackIndex =
    (currentTrackIndex - 1 + playlist.length) % playlist.length;
  loadTrack(currentTrackIndex);
  if (!isPlaying) {
    isPlaying = true;
    updatePlayButton();
  }
  audio.play().catch(console.error);
}

function renderPlaylist() {
  playlistElement.innerHTML = "";
  const searchTerm = searchInput ? searchInput.value.toLowerCase() : "";

  playlist.forEach((track, index) => {
    const displayName = track.title || track.name.replace(/\.[^/.]+$/, "");

    // Filter by search term
    if (searchTerm && !displayName.toLowerCase().includes(searchTerm)) {
      return; // Skip this track
    }

    const li = document.createElement("li");
    const durationStr = track.duration ? formatTime(track.duration) : "";

    // Create HTML structure for list item
    li.innerHTML = `
        <span class="track-name-list">${displayName}</span>
        ${durationStr ? `<span class="duration">${durationStr}</span>` : ""}
    `;

    li.title = `${displayName}${track.album ? ` - ${track.album}` : ""}`;

    li.addEventListener("click", () => {
      currentTrackIndex = index;
      isPlaying = true;
      updatePlayButton();
      loadTrack(currentTrackIndex);
      audio.play().catch(console.error);
    });
    playlistElement.appendChild(li);
  });
  highlightTrack(currentTrackIndex);
}

function highlightTrack(index) {
  const items = playlistElement.querySelectorAll("li");
  items.forEach((item) => item.classList.remove("active"));
  if (items[index]) {
    items[index].classList.add("active");
    items[index].scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function updateTrackCount() {
  const count = playlist.length;
  trackCount.textContent = `${count} track${count !== 1 ? "s" : ""}`;
}

// Toast notification system
function showToast(message, type = "error", title = null) {
  if (!message) return;

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;

  // Icons for different toast types
  const icons = {
    error: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>`,
    success: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>`,
    info: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>`,
  };

  const titles = {
    error: "Error",
    success: "Success",
    info: "Info",
  };

  toast.innerHTML = `
    <div class="toast-icon">${icons[type]}</div>
    <div class="toast-content">
      <div class="toast-title">${title || titles[type]}</div>
      <div class="toast-message">${message}</div>
    </div>
    <button class="toast-close">
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
      </svg>
    </button>
    <div class="toast-progress"></div>
  `;

  toastContainer.appendChild(toast);

  // Close button handler
  const closeBtn = toast.querySelector(".toast-close");
  closeBtn.addEventListener("click", () => dismissToast(toast));

  // Auto dismiss after 4 seconds
  setTimeout(() => dismissToast(toast), 4000);
}

function dismissToast(toast) {
  if (!toast || toast.classList.contains("hiding")) return;
  toast.classList.add("hiding");
  setTimeout(() => toast.remove(), 300);
}

// Wrapper for backward compatibility
function showError(msg) {
  showToast(msg, "error");
}

function showSuccess(msg) {
  showToast(msg, "success");
}

function formatTime(seconds) {
  const min = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  return `${min}:${sec < 10 ? "0" : ""}${sec}`;
}

// Search functionality
if (searchInput) {
  searchInput.addEventListener("input", (e) => {
    const value = e.target.value;
    // Show/hide clear button
    if (value) {
      clearSearchBtn.classList.remove("hidden");
    } else {
      clearSearchBtn.classList.add("hidden");
    }
    // Re-render playlist with filter
    renderPlaylist();
  });
}

if (clearSearchBtn) {
  clearSearchBtn.addEventListener("click", () => {
    searchInput.value = "";
    clearSearchBtn.classList.add("hidden");
    renderPlaylist();
    searchInput.focus();
  });
}

// Keyboard shortcuts
document.addEventListener("keydown", (e) => {
  // Don't trigger if user is typing in an input
  if (e.target.tagName === "INPUT") return;

  if (e.code === "Space") {
    e.preventDefault();
    togglePlay();
  } else if (e.code === "ArrowRight") {
    playNext();
  } else if (e.code === "ArrowLeft") {
    playPrev();
  }
});
