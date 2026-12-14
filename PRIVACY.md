# AirLens Privacy Policy

**Microsoft Edge extension · Version 1.0.1 · 14 December 2026**

[Читать на русском](#русская-версия)

AirLens is maintained by [xarisdev](https://github.com/xarisdev/AirLens). It uses location information to show air quality for a city you choose. You can use the extension without an account and without using device location.

## What stays on your device

**Device location.** Only **Use my location** requests a position from Microsoft Edge. AirLens compares it with a bundled [GeoNames](https://www.geonames.org/) index to suggest a nearby town. AirLens does not save or transmit your device coordinates or track your movement. Edge and your operating system provide the position according to their own location settings. You can cancel the suggestion before AirLens sends the town name.

**Local storage.** AirLens stores your language, selected city (including its name, country, identifier, page path and any translated label), latest air quality report, weather, forecast and refresh status in your local Edge profile. The next report replaces the previous one. AirLens does not keep a search history or sync these settings across devices.

## What goes to IQAir

- When you submit a search or confirm a suggested town, AirLens sends the search text or town name and interface language to the IQAir search service at `website-api.airvisual.com`. Changing the language may request a translated name for your selected city.
- Selecting a city starts monitoring. AirLens requests that city's page from `www.iqair.com` to update the popup and toolbar icon. It refreshes when the reading expires, on manual refresh and when needed after Edge restarts. If fresh data is unavailable, it retries after five minutes. These requests identify the selected city even when the popup is closed.
- AirLens uses HTTPS and omits cookies from these data requests. IQAir receives the connection's IP address and standard request metadata. A city name or IP address may indicate your approximate location. IQAir controls how it handles and retains requests under its [privacy policy](https://www.iqair.com/privacy-policy). Opening **View on IQAir** takes you to its website in a regular tab.

AirLens has no developer-operated data server, advertising or analytics. The extension does not sell user data or use it for profiling, credit decisions or lending. It does not read browsing history or the contents of your open tabs.

## Your controls and contact

You can view the selected city and report in the popup. Click the city name to change it or choose **Forget city and stop updates**. This cancels monitoring and deletes the saved city, report and refresh state. The language setting remains until changed or the extension is removed. Removing AirLens through `edge://extensions` deletes its local storage. Local deletion cannot recall requests already received by IQAir.

For privacy questions, contact the maintainer through [AirLens Issues](https://github.com/xarisdev/AirLens/issues). Issues are public. Please omit coordinates and other personal information.

---

## Русская версия

**Политика конфиденциальности AirLens для Microsoft Edge · Версия 1.0.1 · 14 декабря 2026 года**

Расширение AirLens поддерживает [xarisdev](https://github.com/xarisdev/AirLens). Сведения о местоположении нужны для показа качества воздуха в выбранном городе. Регистрация не требуется. Город можно указать вручную без доступа к геопозиции устройства.

### Что остаётся на устройстве

**Геопозиция.** AirLens запрашивает местоположение у Microsoft Edge только при нажатии «Определить моё местоположение». Чтобы предложить ближайший населённый пункт, расширение сравнивает координаты со встроенным справочником [GeoNames](https://www.geonames.org/). AirLens не сохраняет и не передаёт координаты устройства и не отслеживает перемещения. Edge и операционная система определяют местоположение в соответствии со своими настройками. Предложение можно отменить до отправки названия города.

**Локальное хранилище.** В профиле Edge сохраняются язык, выбранный город (название, страна, идентификатор, путь к странице и перевод названия при наличии), последняя сводка о воздухе, погода, прогноз и состояние обновления. Новая сводка заменяет предыдущую. AirLens не ведёт историю поиска и не синхронизирует настройки между устройствами.

### Что получает IQAir

- Когда вы запускаете поиск или подтверждаете предложенный город, AirLens передаёт поисковый запрос или название города и язык интерфейса сервису IQAir на `website-api.airvisual.com`. При смене языка расширение может запросить перевод названия выбранного города.
- Выбор города запускает мониторинг. Для обновления окна и значка AirLens запрашивает страницу этого города на `www.iqair.com`. Запрос выполняется по истечении срока действия показания, вручную и при необходимости после перезапуска Edge. Если свежих данных нет, запрос повторяется через пять минут. Из этих запросов IQAir узнаёт выбранный город, даже если окно расширения закрыто.
- AirLens использует HTTPS и не отправляет файлы cookie в запросах данных. IQAir получает IP-адрес подключения и стандартные технические сведения о запросе. По названию города или IP-адресу можно приблизительно определить местоположение. IQAir обрабатывает и хранит запросы согласно своей [политике конфиденциальности](https://www.iqair.com/privacy-policy). Кнопка «Подробнее на IQAir» открывает сайт в обычной вкладке.

У AirLens нет собственного сервера для сбора данных, рекламы или аналитики. Расширение не продаёт пользовательские данные, не использует их для профилирования, оценки кредитоспособности или выдачи кредитов. Оно не читает историю браузера и содержимое открытых вкладок.

### Управление данными и обратная связь

Город и последнюю сводку можно посмотреть в окне расширения. Нажмите на название города, чтобы сменить его или выбрать «Удалить город и остановить обновления». При этом AirLens остановит мониторинг и удалит город, сводку и состояние обновления. Язык сохранится до его смены или удаления расширения. Удаление AirLens через `edge://extensions` очищает локальное хранилище. Очистка не отзывает запросы, которые IQAir уже получил.

По вопросам конфиденциальности можно обратиться к разработчику через [AirLens Issues](https://github.com/xarisdev/AirLens/issues). Обращения видны всем. Не публикуйте координаты и другие персональные данные.
