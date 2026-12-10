export function formatDate(timestamp: number, locale = 'zh-CN'): string {
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(timestamp))
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MiB`
}

export function formatHours(hours: number, locale = 'zh-CN'): string {
  const chinese = locale.toLowerCase().startsWith('zh')
  if (hours === 0) return chinese ? '永不过期' : 'Never expires'
  if (hours < 24) return chinese ? `${hours} 小时` : `${hours} hours`
  const days = hours / 24
  const value = Number.isInteger(days) ? String(days) : days.toFixed(1)
  return chinese ? `${value} 天` : `${value} days`
}

export function formatNumber(value: number, locale = 'zh-CN'): string {
  return new Intl.NumberFormat(locale).format(value)
}
