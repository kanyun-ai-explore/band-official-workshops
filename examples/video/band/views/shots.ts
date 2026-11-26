/**
 * 时间轴用的镜头数据：storyboard.json 与「时间点落在哪个镜头」规则。分镜墙已迁成官方插件 viewer-storyboard
 * （它有自己的一份），这里只留时间轴用到的；不是插件，没有 plugin.yaml。
 */
import type { Selection } from "@kanyun-ai-infra/band-plugin-sdk";

export interface Shot {
  id: string;
  title: string;
  /** 秒。区间左闭右开：`start <= t < end`。 */
  start: number;
  end: number;
  /** 镜头图在同一版本里的路径；不写时取和镜头 id 同名的图片（`shot-1.jpg`）。 */
  image?: string;
}

export const STORYBOARD_FILE = "storyboard.json";

/** 读版本里的分镜；文件不存在或不是合法 JSON 时返回 null（这个版本不是分镜产物）。 */
export async function readShots(
  read: (path: string) => Promise<Uint8Array>,
): Promise<Shot[] | null> {
  try {
    const raw = JSON.parse(new TextDecoder().decode(await read(STORYBOARD_FILE))) as {
      shots?: unknown;
    };
    return Array.isArray(raw.shots) ? (raw.shots as Shot[]) : null;
  } catch {
    // 读不到或解析不了：调用方当作「没有分镜」处理
    return null;
  }
}

export function shotAt(shots: Shot[], seconds: number): Shot | undefined {
  return shots.find((s) => seconds >= s.start && seconds < s.end);
}

/** 选中落在哪个镜头上：选的是镜头就是它，选的是时间点就是包含它的镜头；别的实体不算。 */
export function shotOf(shots: Shot[], sel: Selection | null): string | null {
  if (!sel) return null;
  if (sel.kind === "entity") return sel.entityType === "shot" ? sel.id : null;
  if (sel.kind === "timecode") return shotAt(shots, sel.seconds)?.id ?? null;
  return null;
}

/** 选中对应的时间点：时间点就是它，镜头取它的起点。 */
export function secondsOf(shots: Shot[], sel: Selection | null): number | null {
  if (!sel) return null;
  if (sel.kind === "timecode") return sel.seconds;
  if (sel.kind === "entity" && sel.entityType === "shot") {
    return shots.find((s) => s.id === sel.id)?.start ?? null;
  }
  return null;
}
