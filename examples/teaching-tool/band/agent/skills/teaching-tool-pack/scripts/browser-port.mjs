import { createServer } from "node:net";

// Chromium net/base/port_util.cc 的 kRestrictedPorts 全表（2026-11-12 核对）。
// 来源：https://chromium.googlesource.com/chromium/src/+/main/net/base/port_util.cc
// 此文件也是教具 skill 的生成源：node scripts/generate-browser-port.mjs。
const RESTRICTED_PORTS = new Set([
  0, 1, 7, 9, 11, 13, 15, 17, 19, 20, 21, 22, 23, 25, 37, 42, 43, 53, 69, 77, 79, 87, 95, 101, 102,
  103, 104, 109, 110, 111, 113, 115, 117, 119, 123, 135, 137, 139, 143, 161, 179, 389, 427, 465,
  512, 513, 514, 515, 526, 530, 531, 532, 540, 548, 554, 556, 563, 587, 601, 636, 989, 990, 993,
  995, 1719, 1720, 1723, 2049, 3659, 4045, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669,
  6697, 10080,
]);

export function isBrowserPortSafe(port) {
  return Number.isInteger(port) && port > 0 && port <= 65535 && !RESTRICTED_PORTS.has(port);
}

/** bind 返回实际监听端口；只释放被拒绝的监听，成功的监听继续占有端口。 */
export async function selectBrowserPort(bind, release) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const port = await bind();
    if (isBrowserPortSafe(port)) return port;
    await release();
  }
  throw new Error("连续 100 次未分配到浏览器安全端口");
}

/** 直接在目标服务上重取，避免安全端口检查后再 bind 的竞争窗口。 */
export async function listenOnBrowserPort(server, host = "127.0.0.1") {
  return selectBrowserPort(
    () =>
      new Promise((resolve, reject) => {
        const failed = (error) => {
          server.off("listening", ready);
          reject(error);
        };
        const ready = () => {
          server.off("error", failed);
          resolve(server.address().port);
        };
        server.once("error", failed);
        server.once("listening", ready);
        server.listen(0, host);
      }),
    () => closeServer(server),
  );
}

function closeServer(server) {
  return new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
}

/** 给子进程/Vite 选端口；调用方须 strictPort，防止被抢占后自动递增到受限端口。 */
export async function getBrowserPort(host = "127.0.0.1") {
  const server = createServer();
  const port = await listenOnBrowserPort(server, host);
  await closeServer(server);
  return port;
}
