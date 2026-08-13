# Контракт API VediSMM

Этот репозиторий публикует версионированный снимок публичного контракта API v1
VediSMM. Он не является источником истины: изменения контракта начинаются в
основном проекте VediSMM, а канонический `docs/openapi.json` копируется сюда без
изменения байтов, кроме версии релиза репозитория в `openapi.info.version` и
согласованных исправлений публичного контракта: имени схемы `TrackingSettings`
и метаданных `readOnly` у destination ресурса. Не редактируйте
`openapi/openapi.json` напрямую.

Текущая версия снимка — 1.1.0. В неё добавлены пять lifecycle-операций
трекинговых ссылок и шесть операций privacy-safe аналитики: точные scope
`tracking:read`/`tracking:write`, идемпотентное создание, конкурентный контроль
ETag/If-Match, cursor pagination и GeoJSON только с безопасными агрегатами.
Трекинг в настройках публикации по умолчанию отключён. Все 11 операций
документируют ответ dark rollout `503 feature_disabled`.

Версия снимка записана в `VERSION`. Файл `openapi.sha256` содержит SHA-256
точных байтов версионированного `openapi/openapi.json`. Чтобы проверить версию,
список операций, сервер, отсутствие административных путей и хеш, выполните:

```sh
npm run check
```

## Валидация

Используйте Node.js не ниже 22.12.0 и ниже 25, а также Go 1.26 или новее. Более
ранняя версия Go тоже подходит, если `GOTOOLCHAIN=auto` может выбрать и скачать
Go 1.26 или новее:

```sh
npm ci --ignore-scripts
npm run check
npm run lint
go run github.com/oasdiff/oasdiff@v1.17.0 validate openapi/openapi.json
```

Документация API для людей доступна по адресу
[vedismm.ru/docs/api](https://vedismm.ru/docs/api), а актуальный машинный контракт —
по адресу
[vedismm.ru/api/v1/openapi.json](https://vedismm.ru/api/v1/openapi.json).

Правила репозитория описаны в [CONTRIBUTING.md](CONTRIBUTING.md), правила
безопасности — в [SECURITY.md](SECURITY.md).
