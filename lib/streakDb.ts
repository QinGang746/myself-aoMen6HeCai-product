// 平台当前连势（预测数据录入页展示用）。
// 口径与「重点关注·平台连势」一致：复用 lib/streak 的 computeStreakStats，
// 占位值中断连中、不中断连断；待开奖跳过。
import { query } from '@/lib/db';
import { computeStreakStats, type StreakItem } from '@/lib/streak';
import { isPlaceholderContent } from '@/lib/predictionValidate';
import { cached } from '@/lib/cache';

export type CurrentStreak = { n: number; status: 'hit' | 'miss' | 'none'; asOf: string | null };

// 每个平台只取最近 60 条（足以覆盖绝大多数连势；避免整表扫描）
const WINDOW = 60;
// 连势是「平台级」数据（与所选日期无关），按平台 id 集合缓存 30 秒；
// 预测记录增删改后由调用方 cacheInvalidate('predStreaks:') 主动失效。
const TTL_MS = 30_000;

export async function currentStreaks(platformIds: number[]): Promise<Map<number, CurrentStreak>> {
  const ids = [...new Set(platformIds.filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b);
  if (!ids.length) return new Map();
  const entries = await cached(`predStreaks:${ids.join(',')}`, TTL_MS, () => computeStreaks(ids));
  return new Map(entries);
}

async function computeStreaks(ids: number[]): Promise<[number, CurrentStreak][]> {
  const out = new Map<number, CurrentStreak>();
  if (!ids.length) return [];

  const rows = await query<{ pid: number; h: string; c: string | null; d: string }>(
    `WITH ranked AS (
       SELECT platform_id, hit_result, prediction_content, DATE_FORMAT(draw_date, '%Y-%m-%d') d,
              ROW_NUMBER() OVER (PARTITION BY platform_id ORDER BY draw_date DESC, id DESC) rn
         FROM prediction_record
        WHERE deleted_at IS NULL AND platform_id IN (?)
          AND hit_result IN ('命中','未命中','待开奖')
     )
     SELECT platform_id pid, hit_result h, prediction_content c, d
       FROM ranked WHERE rn <= ?
      ORDER BY platform_id, d, rn DESC`,
    [ids, WINDOW],
  );

  const grouped = new Map<number, typeof rows>();
  for (const r of rows) {
    const pid = Number(r.pid);
    if (!grouped.has(pid)) grouped.set(pid, []);
    grouped.get(pid)!.push(r);
  }

  for (const [pid, list] of grouped) {
    // 查询按「最近优先」取行后按日期升序还原，保证时间顺序
    list.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
    const items: StreakItem[] = list.map((r) => {
      const placeholder = isPlaceholderContent(r.c);
      return {
        hit: r.h === '命中',
        placeholder,
        pending: r.h === '待开奖' && !placeholder,
        date: r.d,
      };
    });
    const s = computeStreakStats(items);
    // 当前连势的「截至日期」：最后一条被计入的记录日期
    let asOf: string | null = null;
    for (let i = list.length - 1; i >= 0; i--) {
      const r = list[i];
      const placeholder = isPlaceholderContent(r.c);
      if (r.h === '待开奖' || placeholder) continue;
      asOf = r.d;
      break;
    }
    out.set(pid, { n: s.current, status: s.currentStatus, asOf });
  }
  return [...out.entries()];
}
