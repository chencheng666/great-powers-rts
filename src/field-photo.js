// 在正常渲染帧结束时取一次像素，避免全程开启 preserveDrawingBuffer 或另建 WebGL 上下文。
export function queuePhoto(renderer, done) {
  if (renderer.disposed || renderer.photoRequest) return false;
  renderer.photoRequest = done;
  return true;
}

export function hidePhotoMarkers(view) {
  const markers = [];
  const hide = object => {
    if (object?.visible) { markers.push(object); object.visible = false; }
  };
  for (const entry of view.entities.values()) {
    hide(entry.identity);
    hide(entry.ring);
  }
  for (const batch of view.identityBatches.batches.values()) hide(batch.mesh);
  hide(view.placement);
  return () => { for (const object of markers) object.visible = true; };
}

export function readPhoto(view, restore) {
  const done = view.photoRequest;
  view.photoRequest = null;
  restore();
  try { view.canvas.toBlob(done, 'image/png'); }
  catch { done(null); }
}

export function savePhoto(view, toast) {
  const name = `大国崛起-${view.game.map.name}-${Math.floor(view.game.time)}秒.png`;
  queuePhoto(view, blob => {
    if (!blob) { toast('这次留影未能生成，请稍后再试', true); return; }
    const url = URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.download = name; link.href = url; link.click();
      toast('已生成无界面实机截图');
    } finally { setTimeout(() => URL.revokeObjectURL(url), 30000); }
  });
}
