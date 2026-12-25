// 数据同步的上游配置。地址变化时只改这里。
// hosts 为候选地址；「检查上游地址」会探测并自动选一个可用的写回
// conf_system_setting.sync_upstream_url（见 lib/sync/active.ts），
// 未探测过的库使用第一个作为默认。
export const SYNC_CONFIG: { game: string; recentCount: number; hosts: { name: string; url: string }[] } = {
  game: 'am',                 // 当前只同步新澳门六合彩
  recentCount: 50,            // “拉取近期数据”的期数
  hosts: [
    { name: '主地址', url: 'https://ls.48kjj.com:1888' },
    { name: '备用地址', url: 'https://kj.9bkj.com:1888' },
  ],
};
