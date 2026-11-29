import { Button } from 'antd'
import { GlobalOutlined } from '@ant-design/icons'
import { useLanguage } from '@/i18n/LanguageContext'

export function LanguageToggle() {
  const { language, toggleLanguage } = useLanguage()
  return (
    <Button
      type="text"
      size="small"
      className="language-toggle"
      icon={<GlobalOutlined />}
      onClick={toggleLanguage}
      data-i18n-skip
      aria-label={language === 'zh' ? 'Switch to English' : '切换到中文'}
    >
      {language === 'zh' ? 'EN' : '中文'}
    </Button>
  )
}
