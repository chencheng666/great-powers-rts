// 限制大文件同时传输的数量，短暂断流后重新请求；最终错误保留具体文件名。
export function createAssetLoader({ concurrency = 4, attempts = 3, wait = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  let active = 0;
  const queue = [];
  const drain = () => {
    while (active < concurrency && queue.length) {
      const job = queue.shift();
      active++;
      Promise.resolve().then(job.run).then(job.resolve, job.reject).finally(() => { active--; drain(); });
    }
  };
  const schedule = run => new Promise((resolve, reject) => { queue.push({ run, resolve, reject }); drain(); });
  return async (url, load) => {
    let cause;
    for (let attempt = 0; attempt < attempts; attempt++) {
      try { return await schedule(load); }
      catch (error) {
        cause = error;
        if (attempt + 1 < attempts) await wait(500 * (attempt + 1));
      }
    }
    // 离线版直接内嵌资源，解码失败时不要把整段编码当作文件名放进提示框。
    if (url.startsWith('data:')) {
      const kind = url.startsWith('data:image/') ? '图片' : '素材';
      const error = new Error(`离线包中的${kind}未能解码，请重新解压完整离线包后重试`);
      error.code = 'embedded-decode';
      throw error;
    }
    const file = url.split(/[?#]/, 1)[0].split('/').pop().slice(0, 120);
    const detail = (typeof cause?.message === 'string' && cause.message.slice(0, 180)) || '网络中断或图片解码失败，请检查连接后重试';
    const error = new Error(`${file}：${detail}`, { cause });
    error.assetFile = file;
    throw error;
  };
}
export const loadAsset = createAssetLoader();
