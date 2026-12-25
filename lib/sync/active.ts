// 上游地址的「当前生效地址」持久化。
// 背景：config.ts 里的 hosts 是候选列表；「检查上游地址」会探测全部候选，
// 自动选一个可用的并写回 conf_system_setting，供「拉取近50期并对比」使用。
// 存库而非进程内变量：Next 生产构建下不同 route bundle 各有一份模块状态，内存变量不可靠。
import { query, pool } from '@/lib/db';
import { SYNC_CONFIG } from '@/lib/sync/config';

const KEY = 'sync_upstream_url';

/** 读取当前生效地址；未配置或不在候选列表内时回退到候选列表第一个。 */
export async function loadActiveUrl(): Promise<string> {
  const rows = await query<{ setting_value: string | null }>(
    `SELECT setting_value FROM conf_system_setting WHERE setting_key = ?`, [KEY],
  );
  const saved = (rows[0]?.setting_value ?? '').trim();
  const known = SYNC_CONFIG.hosts.some((h) => h.url === saved);
  return known ? saved : SYNC_CONFIG.hosts[0].url;
}

/** 写回当前生效地址（幂等 upsert）。 */
export async function saveActiveUrl(url: string, operatorId: number | null): Promise<void> {
  await pool.query(
    `INSERT INTO conf_system_setting (setting_key, setting_value, updated_by) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
    [KEY, url, operatorId],
  );
}

/** 候选地址清单（供页面展示）。 */
export function candidateHosts() {
  return SYNC_CONFIG.hosts;
}
