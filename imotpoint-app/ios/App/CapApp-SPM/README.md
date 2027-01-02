# CapApp-SPM

This package is used to host SPM dependencies for your Capacitor project

Do not modify the contents of it or there may be unintended consequences.

imotpoint: `symlinks/capacitor-ios` е истинско копие на `@capacitor/ios` (не
symlink към node_modules), за да се отваря проектът в Xcode без `npm install`.
След `npx cap sync` Capacitor пак го прави symlink — тогава на Mac-а трябва
`npm install` в `imotpoint-app/`.
