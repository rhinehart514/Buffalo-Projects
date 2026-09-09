import("./model.js").catch(() => {
  const loading = document.querySelector("#loading");
  loading.hidden = false;
  loading.textContent = "The 3D model could not load. Reload to try again.";
});
