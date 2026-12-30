# MiniBrowser

Нужен Node.js 24 LTS и интернет.

    npm install      # зависимости
    npm start        # запуск
    npm test         # тесты разбора адресов
    npm run dist     # dist/MiniBrowser.exe (на Windows)

На Windows можно просто запустить build-windows.bat.
Через GitHub: залейте папку в репозиторий (вместе с .github), откройте Actions → build-exe и скачайте артефакт.

## Структура
    src/main/main.js    окно, вкладки, навигация, ошибки, горячие клавиши
    src/main/store.js   история и закладки (data.json в %APPDATA%)
    src/main/url.js     адрес или поиск
    src/preload.js      узкий мост между интерфейсом и main
    src/renderer/       интерфейс
