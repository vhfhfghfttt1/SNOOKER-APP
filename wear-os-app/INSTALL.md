# התקנת אפליקציית Wear OS

## דרישות מערכת
- Android Studio Arctic Fox או חדש יותר
- Wear OS 3.0+ על השעון
- Galaxy Watch 7 Ultra או שעון תואם אחר

## שלבי התקנה

### 1. פתיחת הפרויקט
```bash
# פתח את Android Studio
# File -> Open -> בחר את התיקייה wear-os-app
```

### 2. חיבור השעון
1. הפעל Developer Options על השעון:
   - Settings -> About -> לחץ 7 פעמים על Build number
2. הפעל ADB debugging:
   - Settings -> Developer options -> ADB debugging
3. חבר השעון לרשת WiFi זהה לטלפון

### 3. בנייה והתקנה
```bash
# בנייה
./gradlew assembleDebug

# התקנה
adb connect <WATCH_IP>:5555
adb install app/build/outputs/apk/debug/app-debug.apk
```

### 4. הפעלה
1. פתח את האפליקציה על השעון
2. אשר הרשאות (חיישנים, Bluetooth)
3. לחץ "התחל" - השעון יתחיל לפרסם BLE Service
4. באפליקציית הטלפון: בחר "שעון BLE" ולחץ "חבר שעון"

## פתרון בעיות

### שעון לא מתחבר
- ודא ש-Bluetooth מופעל בטלפון
- בדוק שהאפליקציה פועלת על השעון
- נסה לאפס Bluetooth cache

### איבוד נתונים
- הקטן את Batch Size ל-8
- בדוק עוצמת אות BLE
- ודא שהשעון קרוב לטלפון (<2 מטר)