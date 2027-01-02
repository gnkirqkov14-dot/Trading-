# imotpoint за iPhone (Capacitor)

Обвивка около живия сайт `https://imotpoint.com`: приложението отваря сайта
на цял екран, а сайтът разпознава приложението по `imotpointApp` в
user-agent-а и показва долното меню (`property-platform/src/components/app-rezhim.tsx`).
Всяка промяна по сайта влиза в приложението сама, без ново качване.

- `capacitor.config.json` — адресът на сайта, appId `com.imotpoint.app`.
- `ios/` — Xcode проектът (Swift Package Manager, без CocoaPods).
- Иконата и началният екран са от знака в `property-platform/src/app/icon.svg`.
- Capacitor 9 изисква Node 24 само при `npx cap sync` (при промяна на
  конфигурацията); за отваряне и пускане в Xcode не трябва Node.

## Тест на собствен iPhone без платен профил (7 дни)

1. На Mac-а: Xcode от App Store (безплатно).
2. Xcode → Settings → Accounts → + → Apple ID (личният, безплатен).
3. Отвори `imotpoint-app/ios/App/App.xcodeproj`.
4. App → Signing & Capabilities → Team = твоят Apple ID (Personal Team).
5. iPhone с кабел към Mac-а. На iPhone: Настройки → Поверителност и сигурност →
   Режим за разработчици → Вкл. (рестарт).
6. Горе в Xcode избери iPhone-а → ▶ (Run).
7. Първия път на iPhone: Настройки → Общи → VPN и управление на устройства →
   твоят Apple ID → Вярвай.

Безплатният профил спира приложението след 7 дни; пак ▶ от Xcode го подновява.

⚠️ Вход с Google вътре в приложението Google го блокира (не позволява вграден
браузър). Входът с имейл и парола работи. За App Store ще се оправи с
отделен плъгин при стъпка 2.
