# Прототип сайта автоподбора для Константина Гиоргадзе

Прототип DGC Interactive (dgc-interactive.com). Не официальный сайт: тексты, BMW 3 серии G20 и экран кампании — пример для обсуждения.

Открыть: https://doctortima.github.io/GIORGADZE/

## Что внутри

- Первый экран: ролик по системам BMW G20 и сканер «что проверить в этой зоне».
- Кнопка «Поставить BMW у себя во дворе: AR»: на iPhone и iPad открывается AR Quick Look (`ar/*.usdz`), на Android — Scene Viewer (`media/BMW_G20_Interactive.glb`), на компьютере — QR-код для телефона.
- 3D-осмотр: 9 пунктов, 4 цвета, двери, капот и багажник, AR.
- Подбор под бюджет: конфигуратор запроса и черновик сообщения в Telegram.
- Машины из канала, три интерактивных разбора, пример отчёта.
- `#kampaniya` — экран рекламной кампании для показа.

## Как устроено

Статический сайт без сборки: `index.html`, `css/site.css`, модули в `js/`, данные осмотра в `data/inspection.json`, рендеры и ролики в `media/`, модели AR в `ar/`.
Локально: `python3 -m http.server 8000` в этой папке и http://localhost:8000/.

## Авторы и лицензии

Модель: canaquino, «BMW 3 Series G20 (2019)», CC BY 4.0, адаптация BUMWERK. Геометрия дверей, материалы, анимация, рендеры и AR: DGC Interactive. Шрифты Handjet и Sofia Sans — SIL OFL. Подробно в `CREDITS.md` и `DEPENDENCY_LICENSES.txt`.
