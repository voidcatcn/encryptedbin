import { useI18n } from 'vue-i18n'
import { ApiClientError } from '@/lib/api'

export function useApiError() {
  const { t, te } = useI18n()

  return (cause: unknown): string => {
    if (cause instanceof ApiClientError) {
      const key = `errors.${cause.code}`
      if (te(key)) return t(key)
      return cause.message || t('common.unknownError')
    }
    return t('common.unknownError')
  }
}
