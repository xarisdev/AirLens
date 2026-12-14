# AirLens

Расширение Microsoft Edge для наблюдения за качеством воздуха в одном городе. Цвет значка на панели соответствует последнему часовому индексу US AQI от [IQAir](https://www.iqair.com/). Наведите курсор на значок, чтобы увидеть город, значение и категорию качества воздуха.

<img src="docs/city.png" width="350" alt="Выбор города в AirLens"> <img src="docs/report.png" width="350" alt="Показатели качества воздуха в AirLens">

## Установка

1. [Скачайте ZIP](https://github.com/xarisdev/AirLens/archive/refs/heads/main.zip) и распакуйте его в постоянную папку.
2. Откройте `edge://extensions` и включите **Режим разработчика**.
3. Нажмите **Загрузить распакованное** и выберите папку **extension** с файлом `manifest.json`.
4. В меню расширений закрепите AirLens на панели. Нажмите на значок и введите название города, нажмите **Найти** или выберите **Определить моё местоположение**.

Сборка и API-ключ не нужны. Чтобы сменить город, нажмите на его название. Язык по умолчанию зависит от настроек Edge. Переключатель **RU / EN** сохраняет выбор.

## Показания

Цвет показывает категорию последнего опубликованного IQAir значения US AQI. Время указано в часовом поясе города. В окне также видны доступные концентрации загрязнителей, погода и прогноз на ближайшие шесть часов. Кнопка **Подробнее на IQAir** открывает страницу выбранного города. Состав данных зависит от покрытия IQAir.

| US AQI     | Цвет       | Категория                       |
| ---------- | ---------- | ------------------------------- |
| 0–50       | Зелёный    | Хорошо                          |
| 51–100     | Жёлтый     | Умеренно                        |
| 101–150    | Оранжевый  | Вредно для чувствительных групп |
| 151–200    | Красный    | Вредно                          |
| 201–300    | Фиолетовый | Очень вредно                    |
| 301 и выше | Бордовый   | Опасно                          |

Через час после отметки времени IQAir значок становится серым до получения свежих данных. Если новых данных ещё нет, расширение сохраняет последнее показание с предупреждением и повторяет запрос через пять минут. После запуска Edge проверка возобновляется. Кнопка обновления запрашивает данные вручную.

## Доступ и данные

- `storage` хранит локально город, язык, последнюю сводку и состояние обновления. `alarms` запускает фоновую проверку, пока Edge работает.
- `geolocation` используется только по кнопке. AirLens находит ближайший населённый пункт в радиусе 50 км по встроенному справочнику [GeoNames](https://www.geonames.org/) ([CC BY 4.0](extension/assets/GeoNames.txt)). Название будет отправлено в IQAir после подтверждения. Координаты устройства не сохраняются и не передаются.
- Чтобы остановить мониторинг, нажмите название города и выберите **Удалить город и остановить обновления**. Подробнее в [политике конфиденциальности](PRIVACY.md).
- Поиск и перевод названий обращаются к `website-api.airvisual.com`. Сводка берётся из встроенных данных публичной страницы города на `www.iqair.com`. Расширение читает JSON без исполнения кода сайта. Изменение формата страницы или ограничение доступа со стороны IQAir может потребовать обновления расширения.
- AirLens — независимый проект. В комплект входит шрифт Manrope под [лицензией OFL](extension/assets/Manrope-LICENSE.txt).

## Разработка

Manifest V3, модули JavaScript, HTML и CSS. Готовое расширение находится в каталоге `extension/`. Для проверки используйте Node.js 22 или новее.

```sh
npm ci
npm run check
npm run test:edge
```

`npm run check` проверяет форматирование и запускает автономные тесты. Для `npm run test:edge` нужны установленный Microsoft Edge и интернет. Нестандартный путь к браузеру можно указать в переменной `EDGE_PATH`. Проверка использует временный профиль, подставные координаты Москвы и действующие страницы IQAir.

Чтобы обновить справочник, скачайте [cities1000.zip](https://download.geonames.org/export/dump/cities1000.zip) и запустите `python3 scripts/build-cities.py /путь/к/cities1000.zip`. Обновите дату в `extension/assets/GeoNames.txt`. Сборка ZIP для Partner Center из коммита выполняется командой `git archive --format=zip -o AirLens.zip HEAD:extension`.

## English

[Download the ZIP](https://github.com/xarisdev/AirLens/archive/refs/heads/main.zip), extract it and open `edge://extensions`. Enable **Developer mode**, click **Load unpacked** and select the **extension** directory. Pin AirLens, open it and search for a city or select **Use my location**. Click the city name to change it. No build or API key is required.

The icon shows the latest hourly US AQI category from IQAir. A gray icon means there is no reading from the last hour. The popup shows local city time, available pollutants, weather and a six-hour forecast. The extension uses public IQAir page data and may need an update if the format changes.

**Use my location** finds a nearby town on your device using bundled GeoNames data. Only the confirmed town name is used for the IQAir search. AirLens never stores or transmits your device coordinates. Click the city name and choose **Forget city and stop updates** to stop monitoring and clear city data. See the [Privacy Policy](PRIVACY.md).
