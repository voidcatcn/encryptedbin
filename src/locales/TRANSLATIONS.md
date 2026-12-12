# Translation Style Guide

EncryptedBin 的本地化文案采用人工撰写与人工校对。

## 统一原则

- 优先表达产品含义，不做逐字直译
- 使用目标语言中自然的 UI 动词和短句
- 安全说明保持明确、克制，不制造恐慌
- 技术名词不作为普通文案翻译：
  - DEK
  - AES-256-GCM
  - Argon2id
  - scrypt
  - PBKDF2-SHA-256
  - Worker
  - D1
  - URL fragment
- 必须保留所有插值变量，例如 `{name}`、`{date}`、`{size}`
- 标点使用目标语言习惯
- 同一概念在所有页面保持一致

## 关键术语

| 概念 | 简体中文 | 繁體中文 | English | 日本語 | 한국어 | Español | Français |
| --- | --- | --- | --- | --- | --- | --- | --- |
| passwordless link | 无密码链接 | 無密碼連結 | passwordless link | パスワードなしリンク | 비밀번호 없는 링크 | enlace sin contraseña | lien de saisie du mot de passe |
| direct share | 直接分享 | 直接分享 | direct share | 直接共有 | 직접 공유 | compartir directamente | partage direct |
| clipboard password | 剪贴板密码 | 剪貼簿密碼 | clipboard password | クリップボードのパスワード | 클립보드 비밀번호 | contraseña del portapapeles | mot de passe du presse-papiers |
| zero knowledge | 零知识 | 零知識 | zero knowledge | ゼロ知識 | 제로 지식 | conocimiento cero | connaissance nulle |

## 校对要求

- 改动语言资源后运行 `npm test`
- 所有语言必须保持相同键集合
- 所有插值占位符必须保持一致
- 新增文案必须人工检查目标语言自然度
