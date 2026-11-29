import dayjs from 'dayjs'
import localizedFormat from 'dayjs/plugin/localizedFormat'
import relativeTime from 'dayjs/plugin/relativeTime'
import 'dayjs/locale/zh-cn'

dayjs.extend(localizedFormat)
dayjs.extend(relativeTime)
dayjs.locale('zh-cn')

export function formatDate(value?: string | null): string {
  if (!value) return '—'
  return dayjs(value).format('YYYY-MM-DD')
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  return dayjs(value).format('YYYY-MM-DD HH:mm')
}

export function fromNow(value?: string | null): string {
  if (!value) return '—'
  return dayjs(value).fromNow()
}

function compactMoney(value: number): string {
  if (value >= 10000) {
    const k = value / 1000
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`
  }
  return `${value}`
}

export function formatSalary(min: number, max: number): string {
  return `¥${compactMoney(min)}-${compactMoney(max)}/月`
}

export function formatWorkYears(value?: number | null): string {
  if (value === null || value === undefined) return '不限'
  if (value === 0) return '应届 / 无经验'
  return `${value} 年`
}

export function getInitial(name?: string | null): string {
  if (!name) return 'T'
  return Array.from(name.trim())[0]?.toUpperCase() ?? 'T'
}

export function isSafeInternalPath(path?: string | null): path is string {
  return Boolean(path && path.startsWith('/') && !path.startsWith('//'))
}
