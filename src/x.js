const discordUserId = "702216979108462633";
const lanyardUrl = `https://api.lanyard.rest/v1/users/${discordUserId}`;
const animatedTitle = "over";

const canvas = document.querySelector("#stars");
const ctx = canvas.getContext("2d");
const enterScreen = document.querySelector("#enter-screen");
const cursorDot = document.querySelector(".cursor-dot");
const shell = document.querySelector(".shell");
const panels = document.querySelectorAll(".panel");

const discordAvatar = document.querySelector("#discord-avatar");
const discordDisplayName = document.querySelector("#discord-display-name");
const discordStatusDot = document.querySelector("#discord-status-dot");
const discordStatusText = document.querySelector("#discord-status-text");

const audio = document.querySelector("#music-audio");
const albumCover = document.querySelector("#album-cover");
const songTitle = document.querySelector("#song-title");
const songArtist = document.querySelector("#song-artist");
const missingSong = document.querySelector("#missing-song");
const progressWrap = document.querySelector("#progress-wrap");
const progressFill = document.querySelector("#progress-fill");
const currentTime = document.querySelector("#current-time");
const durationTime = document.querySelector("#duration-time");
const prevSongButton = document.querySelector("#prev-song");
const playSongButton = document.querySelector("#play-song");
const nextSongButton = document.querySelector("#next-song");
const playerControls = document.querySelector(".player-controls");
const volumeSlider = document.querySelector("#volume-slider");

const portfolioCard = document.querySelector("#portfolio-card");
const portfolioOverlay = document.querySelector("#portfolio-overlay");
const portfolioBack = document.querySelector("#portfolio-back");
const bannerGrid = document.querySelector("#banner-grid");
const bannerEmpty = document.querySelector("#banner-empty");
const logoGrid = document.querySelector("#logo-grid");
const logoEmpty = document.querySelector("#logo-empty");
const botGrid = document.querySelector("#bot-grid");
const botEmpty = document.querySelector("#bot-empty");
const bannerLightbox = document.querySelector("#banner-lightbox");
const lightboxImage = document.querySelector("#lightbox-image");
const lightboxClose = document.querySelector("#lightbox-close");

const statusLabels = {
  online: "Online",
  idle: "Idle",
  dnd: "Do Not Disturb",
  offline: "Offline",
};

const songs = [
  {
    title: "RIP",
    artist: "LUCKI",
    file: "assets/music/rip-lucki.mp3",
    cover: "assets/covers/rip-lucki.jpg",
  },
  {
    title: "9",
    artist: "Drake",
    file: "assets/music/9-drake.mp3",
    cover: "assets/covers/9-drake.jpg",
  },
  {
    title: "Sandman",
    artist: "A$AP Rocky",
    file: "assets/music/sandman-asap-rocky.mp3",
    cover: "assets/covers/sandman-asap-rocky.jpg",
  },
  {
    title: "TSU",
    artist: "Drake",
    file: "assets/music/tsu-drake.mp3",
    cover: "assets/covers/tsu-drake.jpg",
  },
  {
    title: "You Ruin Everything",
    artist: "wifiskeleton",
    file: "assets/music/you-ruin-everything-wifiskeleton.mp3",
    cover: "assets/covers/you-ruin-everything-wifiskeleton.jpg",
  },
  {
    title: "Dreams, Fairytales, Fantasies",
    artist: "A$AP Ferg",
    file: "assets/music/dreams-fairytails-fantasies-asap-ferg.mp3",
    cover: "assets/covers/dreams-fairytails-fantasies-asap-ferg.jpg",
  },
  {
    title: "BURN",
    artist: "Y$",
    file: "assets/music/burn-ys.mp3",
    cover: "assets/covers/burn-ys.jpg",
  },
  {
    title: "WUSYANAME",
    artist: "Tyler, The Creator",
    file: "assets/music/wusyaname-tyler-the-creator.mp3",
    cover: "assets/covers/wusyaname-tyler-the-creator.jpg",
  },
  {
    title: "Open Arms",
    artist: "SZA",
    file: "assets/music/open-arms-sza.mp3",
    cover: "assets/covers/sza-sos.jpg",
  },
  {
    title: "Snooze",
    artist: "SZA",
    file: "assets/music/snooze-sza.mp3",
    cover: "assets/covers/sza-sos.jpg",
  },
  {
    title: "Saturn",
    artist: "SZA",
    file: "assets/music/saturn-sza.mp3",
    cover: "assets/covers/saturn-sza.jpg",
  },
  {
    title: "LVL",
    artist: "A$AP Rocky",
    file: "assets/music/lvl-asap-rocky.mp3",
    cover: "assets/covers/lvl-asap-rocky.jpg",
    missing: true,
  },
];

const galleries = [
  {
    grid: bannerGrid,
    empty: bannerEmpty,
    folder: "assets/banners",
    names: numberNames("banner", 9),
    cardClass: "banner-card-wide",
    label: "Banner",
  },
  {
    grid: logoGrid,
    empty: logoEmpty,
    folder: "assets/logos",
    names: numberNames("logo", 5),
    cardClass: "logo-card",
    label: "Logo",
  },
  {
    grid: botGrid,
    empty: botEmpty,
    folder: "assets/bots",
    names: numberNames("bot", 7),
    cardClass: "bot-card",
    label: "Bot",
  },
];

const imageFormats = ["png", "webp", "jpg", "jpeg"];
const stars = [];
const pointer = { x: 0, y: 0 };

let currentSongIndex = 0;
let titleIndex = 1;
let titleDirection = 1;
let playerTitleIndex = 1;
let playerTitleDirection = 1;

function numberNames(prefix, count) {
  return Array.from({ length: count }, (_, index) => {
    return `${prefix}-${String(index + 1).padStart(2, "0")}`;
  });
}

function resize() {
  const dpr = window.devicePixelRatio || 1;

  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  seedStars();
  fitLayoutToViewport();
}

function fitLayoutToViewport() {
  const defaultScale = 0.98;
  shell.style.setProperty("--page-scale", defaultScale);

  const usableHeight = window.innerHeight - 60;
  const scaledShellHeight = shell.offsetHeight * defaultScale + 67;
  const fittedScale = Math.min(
    defaultScale,
    (usableHeight / scaledShellHeight) * defaultScale,
  );

  shell.style.setProperty("--page-scale", Math.max(fittedScale, 0.58));
}

function seedStars() {
  stars.length = 0;

  const count = Math.max(
    70,
    Math.floor((window.innerWidth * window.innerHeight) / 16500),
  );
  for (let index = 0; index < count; index += 1) {
    stars.push({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 2.2 + 1,
      a: Math.random() * 0.42 + 0.18,
      s: Math.random() * 0.22 + 0.05,
    });
  }
}

function drawStars() {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  stars.forEach((star) => {
    star.y += star.s;
    if (star.y > window.innerHeight + 5) {
      star.y = -5;
    }

    const distanceX = star.x - pointer.x;
    const distanceY = star.y - pointer.y;
    const distance = Math.hypot(distanceX, distanceY);
    const pointerGlow = Math.max(0, 1 - distance / 180);

    ctx.beginPath();
    ctx.fillStyle = `rgba(252, 207, 226, ${star.a + pointerGlow * 0.28})`;
    ctx.arc(star.x, star.y, star.r + pointerGlow * 1.4, 0, Math.PI * 2);
    ctx.fill();
  });

  requestAnimationFrame(drawStars);
}

function setPresenceStatus(status) {
  const normalizedStatus = statusLabels[status] ? status : "offline";
  discordStatusDot.className = `status-dot status-${normalizedStatus}`;
  discordStatusDot.setAttribute("title", statusLabels[normalizedStatus]);
}

function getCustomStatus(activities = []) {
  const customStatus = activities.find((activity) => activity.type === 4);
  return customStatus && customStatus.state ? customStatus.state : "";
}

function getAvatarUrl(user) {
  if (!user || !user.avatar) {
    return null;
  }

  const format = user.avatar.startsWith("a_") ? "gif" : "webp";
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${format}?size=1024`;
}

async function updateDiscordPresence() {
  try {
    const response = await fetch(lanyardUrl, { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Discord status request failed");
    }

    const { success, data } = await response.json();
    if (!success || !data) {
      throw new Error("Discord status response was empty");
    }

    const user = data.discord_user;
    const avatarUrl = getAvatarUrl(user);
    const displayName = user.display_name || user.global_name || user.username;

    setPresenceStatus(data.discord_status);
    discordDisplayName.textContent = displayName;
    discordStatusText.textContent =
      getCustomStatus(data.activities) ||
      statusLabels[data.discord_status] ||
      "Offline";

    if (avatarUrl) {
      discordAvatar.src = avatarUrl;
      discordAvatar.alt = `${displayName} profile`;
    }
  } catch (error) {
    setPresenceStatus("offline");
    discordStatusText.textContent = "Status unavailable";
  }
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) {
    return "0:00";
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}

function updateSongDisplay(song) {
  albumCover.src = song.cover;
  albumCover.alt = `${song.title} cover`;
  songTitle.textContent = song.title;
  songArtist.textContent = song.artist;
  missingSong.hidden = true;
  currentTime.textContent = "0:00";
  durationTime.textContent = "0:00";
  progressFill.style.width = "0%";
}

function loadSong(index, autoplay = false) {
  currentSongIndex = (index + songs.length) % songs.length;

  const song = songs[currentSongIndex];
  updateSongDisplay(song);
  audio.src = song.file;
  audio.load();

  if (autoplay) {
    audio.play().catch(() => {
      missingSong.hidden = false;
    });
  }
}

function getPlayableSongIndexes() {
  return songs.reduce((indexes, song, index) => {
    if (!song.missing) {
      indexes.push(index);
    }
    return indexes;
  }, []);
}

function playRandomSong() {
  const playableSongs = getPlayableSongIndexes();
  const nextIndex =
    playableSongs[Math.floor(Math.random() * playableSongs.length)];
  loadSong(nextIndex, true);
}

function playNextSong() {
  let nextIndex = currentSongIndex;

  do {
    nextIndex = (nextIndex + 1) % songs.length;
  } while (songs[nextIndex].missing && nextIndex !== currentSongIndex);

  loadSong(nextIndex, true);
}

function playPreviousSong() {
  let previousIndex = currentSongIndex;

  do {
    previousIndex = (previousIndex - 1 + songs.length) % songs.length;
  } while (songs[previousIndex].missing && previousIndex !== currentSongIndex);

  loadSong(previousIndex, true);
}

function updatePlayButton() {
  playerControls.classList.toggle("is-playing", !audio.paused);
}

function updateVolume() {
  audio.volume = Number(volumeSlider.value) / 100;
}

function animatePageTitle() {
  document.title = animatedTitle.slice(0, titleIndex);
  titleDirection = nextTitleDirection(titleIndex, titleDirection);
  titleIndex += titleDirection;
}

function animatePlayerTitle() {
  songTitle.textContent = animatedTitle.slice(0, playerTitleIndex);
  playerTitleDirection = nextTitleDirection(
    playerTitleIndex,
    playerTitleDirection,
  );
  playerTitleIndex += playerTitleDirection;
}

function nextTitleDirection(index, direction) {
  if (index >= animatedTitle.length) {
    return -1;
  }

  if (index <= 1) {
    return 1;
  }

  return direction;
}

function buildPortfolioGrid(gallery) {
  gallery.grid.innerHTML = "";

  gallery.names.forEach((name, index) => {
    const card = document.createElement("button");
    const image = document.createElement("img");

    let formatIndex = 0;
    const imagePath = () =>
      `${gallery.folder}/${name}.${imageFormats[formatIndex]}`;

    card.className = `banner-card ${gallery.cardClass}`;
    card.type = "button";
    card.style.transitionDelay = `${Math.min(index * 45, 540)}ms`;

    image.alt = `${gallery.label} ${index + 1}`;
    image.loading = "lazy";
    image.addEventListener("error", () => {
      formatIndex += 1;

      if (formatIndex < imageFormats.length) {
        image.src = imagePath();
        return;
      }

      card.remove();
      gallery.empty.hidden = gallery.grid.children.length !== 0;
    });

    image.src = imagePath();
    card.append(image);
    card.addEventListener("click", () =>
      openBannerLightbox(image.currentSrc || image.src, image.alt),
    );
    gallery.grid.append(card);
  });
}

function buildGalleries() {
  galleries.forEach(buildPortfolioGrid);
}

function openPortfolio(event) {
  event.preventDefault();
  portfolioOverlay.classList.add("is-open");
  portfolioOverlay.setAttribute("aria-hidden", "false");
}

function closePortfolio() {
  closeBannerLightbox();
  portfolioOverlay.classList.remove("is-open");
  portfolioOverlay.setAttribute("aria-hidden", "true");
}

function openBannerLightbox(src, alt) {
  lightboxImage.src = src;
  lightboxImage.alt = alt;
  bannerLightbox.classList.add("is-open");
  bannerLightbox.setAttribute("aria-hidden", "false");
}

function closeBannerLightbox() {
  bannerLightbox.classList.remove("is-open");
  bannerLightbox.setAttribute("aria-hidden", "true");
}

function moveCursor(event) {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  cursorDot.style.left = `${event.clientX}px`;
  cursorDot.style.top = `${event.clientY}px`;
}

function updatePanelGlow(event) {
  const bounds = event.currentTarget.getBoundingClientRect();
  const glowX = ((event.clientX - bounds.left) / bounds.width) * 100;
  const glowY = ((event.clientY - bounds.top) / bounds.height) * 100;

  event.currentTarget.style.setProperty("--glow-x", `${glowX}%`);
  event.currentTarget.style.setProperty("--glow-y", `${glowY}%`);
}

function seekTrack(event) {
  if (!Number.isFinite(audio.duration)) {
    return;
  }

  const bounds = progressWrap.getBoundingClientRect();
  const percent = (event.clientX - bounds.left) / bounds.width;
  audio.currentTime = audio.duration * Math.min(Math.max(percent, 0), 1);
}

function togglePlay() {
  if (audio.paused) {
    audio.play().catch(() => {
      missingSong.hidden = false;
    });
    return;
  }

  audio.pause();
}

function updateProgress() {
  currentTime.textContent = formatTime(audio.currentTime);

  if (Number.isFinite(audio.duration) && audio.duration > 0) {
    progressFill.style.width = `${(audio.currentTime / audio.duration) * 100}%`;
  }
}

function handleEscape(event) {
  if (event.key !== "Escape") {
    return;
  }

  if (bannerLightbox.classList.contains("is-open")) {
    closeBannerLightbox();
  } else if (portfolioOverlay.classList.contains("is-open")) {
    closePortfolio();
  }
}

window.addEventListener("resize", resize);
window.addEventListener("mousemove", moveCursor);
window.addEventListener("mousedown", () => {
  cursorDot.style.transform = "translate(-50%, -50%) scale(0.82)";
});
window.addEventListener("mouseup", () => {
  cursorDot.style.transform = "translate(-50%, -50%) scale(1)";
});
window.addEventListener("keydown", handleEscape);

enterScreen.addEventListener("click", () => {
  document.body.classList.add("entered");
  enterScreen.classList.add("is-hidden");
  playRandomSong();
});

panels.forEach((panel) => {
  panel.addEventListener("mousemove", updatePanelGlow);
});

playSongButton.addEventListener("click", togglePlay);
prevSongButton.addEventListener("click", playPreviousSong);
nextSongButton.addEventListener("click", playNextSong);
volumeSlider.addEventListener("input", updateVolume);
portfolioCard.addEventListener("click", openPortfolio);
portfolioBack.addEventListener("click", closePortfolio);
lightboxClose.addEventListener("click", closeBannerLightbox);
bannerLightbox.addEventListener("click", (event) => {
  if (event.target === bannerLightbox) {
    closeBannerLightbox();
  }
});
progressWrap.addEventListener("click", seekTrack);

audio.addEventListener("play", updatePlayButton);
audio.addEventListener("pause", updatePlayButton);
audio.addEventListener("ended", playNextSong);
audio.addEventListener("loadedmetadata", () => {
  durationTime.textContent = formatTime(audio.duration);
});
audio.addEventListener("timeupdate", updateProgress);
audio.addEventListener("error", () => {
  missingSong.hidden = false;
  updatePlayButton();
});

resize();
loadSong(0);
updateVolume();
buildGalleries();
updateDiscordPresence();
setInterval(updateDiscordPresence, 30000);
setInterval(animatePageTitle, 650);
setInterval(animatePlayerTitle, 650);
animatePageTitle();
animatePlayerTitle();
drawStars();
