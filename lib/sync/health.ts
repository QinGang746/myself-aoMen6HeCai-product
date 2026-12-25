import { postJson } from '@/lib/sync/upstream';
import { SYNC_CONFIG } from '@/lib/sync/config';
import { loadActiveUrl, saveActiveUrl } from '@/lib/sync/active';

// 检查每个候选地址：能否返回最新一期，并记录耗时。不写业务库（只更新「当前生效地址」KV）。
// 自动切换策略：当前生效地址可用则保持不变；不可用时选耗时最短的可用地址写回。
export async function checkHosts(operatorId: number | null = null) {
  const activeUrl = await loadActiveUrl();
  const hosts = await Promise.all(SYNC_CONFIG.hosts.map(async (h) => {
    try {
      const r = await postJson(h.url, '/kj', { g: SYNC_CONFIG.game, s: 1 }, 15_000);
      let latest: string | null = null;
      let ok = r.status === 200;
      try {
        const j = JSON.parse(r.body);
        if (Array.isArray(j?.data) && j.data[0]) latest = `${j.data[0].qishu}期 ${j.data[0].date}`;
        else ok = false;
      } catch { ok = false; }
      return { name: h.name, url: h.url, ok, http: r.status, ms: r.ms, latest, active: h.url === activeUrl, checkedAt: new Date().toISOString() };
    } catch (e) {
      return {
        name: h.name, url: h.url, ok: false, http: 0, ms: 0, latest: null, active: h.url === activeUrl,
        error: e instanceof Error ? e.message : String(e),
        checkedAt: new Date().toISOString(),
      };
    }
  }));

  const okHosts = hosts.filter((h) => h.ok);
  const current = okHosts.find((h) => h.url === activeUrl);
  // 当前可用 → 保持；否则选最快的可用地址；全部不可用 → 保持原地址
  const next = current ?? [...okHosts].sort((a, b) => a.ms - b.ms)[0] ?? null;
  const nextUrl = next?.url ?? activeUrl;
  const switched = !!next && next.url !== activeUrl;
  if (switched) await saveActiveUrl(nextUrl, operatorId);

  return {
    hosts: hosts.map((h) => ({ ...h, active: h.url === nextUrl })),
    activeUrl: nextUrl,
    previousUrl: activeUrl,
    switched,
    usable: okHosts.length,
  };
}
