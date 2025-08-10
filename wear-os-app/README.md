# Snooker Coach Wear OS App

אפליקציית Wear OS המשמשת כ-Peripheral BLE לשידור נתוני חיישנים בזמן אמת לאפליקציית הטלפון.

## 🎯 תכונות

- **שידור חיישנים בזמן אמת**: Accelerometer, Gyroscope, Magnetometer, Rotation Vector
- **פרוטוקול BLE יעיל**: חבילות בינאריות עם CRC16 ו-Sequence Numbers
- **שליטה מרחוק**: התחלה/עצירה, שינוי קצב דגימה, סנכרון זמן
- **צריכת חשמל מותאמת**: Foreground Service עם ניהול אנרגיה חכם
- **UI פשוט ויעיל**: מסך יחיד עם מצב ON/OFF וסטטוס חיבור

## 📋 דרישות מערכת

- **Wear OS 3.0+** (API Level 30+)
- **Bluetooth LE** תמיכה
- **חיישני תנועה**: Accelerometer, Gyroscope, Magnetometer
- **הרשאות**: BODY_SENSORS, BLUETOOTH_ADVERTISE, BLUETOOTH_CONNECT

## 🚀 התקנה והפעלה

### 1. פתיחת הפרויקט
```bash
# פתח ב-Android Studio
cd wear-os-app
# File -> Open -> בחר את התיקייה
```

### 2. הגדרת SDK
- **Target SDK**: 34 (Android 14)
- **Min SDK**: 30 (Wear OS 3.0)
- **Compile SDK**: 34

### 3. הרשאות נדרשות
האפליקציה מבקשת את ההרשאות הבאות:
- `BODY_SENSORS` - לגישה לחיישני תנועה
- `BLUETOOTH_ADVERTISE` - לפרסום BLE Service
- `BLUETOOTH_CONNECT` - לחיבור BLE
- `FOREGROUND_SERVICE` - לשירות רקע
- `WAKE_LOCK` - למניעת כיבוי מסך

### 4. בנייה והתקנה
```bash
# בנייה
./gradlew assembleDebug

# התקנה על שעון
adb install app/build/outputs/apk/debug/app-debug.apk

# או דרך Android Studio
# Run -> Run 'app'
```

## 🔧 הגדרות וקונפיגורציה

### קצבי דגימה זמינים
- **50Hz** - חסכוני (מומלץ לאימונים ארוכים)
- **75Hz** - מאוזן (ברירת מחדל)
- **100Hz** - מדויק (לניתוח מפורט)

### גדלי Batch
- **8 דגימות** - חבילות קטנות, latency נמוך
- **10 דגימות** - מאוזן (ברירת מחדל)
- **12 דגימות** - חבילות גדולות, יעילות גבוהה

### MTU ו-Throughput
- **MTU יעד**: 247 bytes
- **Throughput**: 5-15 KB/s (תלוי בקצב ו-Batch)
- **Latency**: <100ms מקצה לקצה

## 📡 פרוטוקול BLE

### Service UUID
`0000AB10-0000-1000-8000-00805F9B34FB`

### Characteristics

#### SENSOR_STREAM (AB11) - Notify
שידור נתוני חיישנים בפורמט בינארי:

```
[ver:1][flags:1][seq:2][ts0:8][n:1][samples...][crc16:2]

Sample format (per sample):
[ax:2][ay:2][az:2][gx:2][gy:2][gz:2][mx:2][my:2][mz:2][qx:2][qy:2][qz:2][qw:2][dt:2]

Scaling:
- Acceleration: g * 1000 (int16)
- Gyroscope: dps * 100 (int16)  
- Magnetometer: µT * 10 (int16)
- Quaternion: * 10000 (int16)
- Delta Time: milliseconds (int16)
```

#### CONTROL (AB12) - Write
פקודות שליטה בפורמט JSON:
```json
{"cmd": "start", "hz": 75, "batchSize": 10}
{"cmd": "stop"}
{"cmd": "setRate", "hz": 100}
{"cmd": "sync"}
```

#### CONFIG (AB13) - Write/Notify
הגדרות מערכת:
```json
{
  "sampleRate": 75,
  "batchSize": 10,
  "enableMagnetometer": true,
  "enableQuaternion": true
}
```

#### HEARTBEAT (AB14) - Notify
דופק כל 2 שניות:
```json
{"hb": 1234, "ts": 1640995200000, "battery": 85, "status": "streaming"}
```

## 🔋 ניהול צריכת חשמל

### אסטרטגיות חיסכון
1. **עצירת חיישנים** בעת Stop
2. **הורדת קצב דגימה** במצב Idle
3. **איגוד חבילות** לשידור יעיל
4. **WakeLock** רק בעת שידור פעיל

### מצבי פעולה
- **Streaming**: דגימה מלאה ושידור
- **Standby**: מוכן לקבלת פקודות
- **Sleep**: חיסכון מקסימלי

## 🧪 בדיקות ואבחון

### לוגים חשובים
```bash
# צפייה בלוגים
adb logcat | grep "SnookerCoach"

# בדיקת סטטוס BLE
adb logcat | grep "BLE"

# מעקב אחר ביצועים
adb logcat | grep "Performance"
```

### מדדי ביצועים
- **Packet Rate**: 10-20 packets/second
- **Data Rate**: 5-15 KB/s
- **Packet Loss**: <1%
- **CRC Errors**: <0.1%

### בעיות נפוצות

#### שעון לא מתחבר
1. בדוק שהאפליקציה פועלת על השעון
2. ודא ש-Bluetooth מופעל בטלפון
3. נסה לאפס את חיבור ה-Bluetooth

#### איבוד נתונים
1. בדוק עוצמת אות BLE
2. הקטן את גודל ה-Batch
3. הגדל את ה-MTU

#### צריכת חשמל גבוהה
1. הורד את קצב הדגימה
2. בדוק שהשירות נעצר כשלא בשימוש
3. ודא שאין לולאות אינסופיות

## 📁 מבנה הקוד

```
app/src/main/java/com/snookercoach/wear/
├── ui/
│   ├── MainActivity.kt              # UI ראשי
│   └── theme/                       # עיצוב ונושא
├── service/
│   ├── ForegroundService.kt         # שירות רקע
│   └── SensorService.kt             # ניהול חיישנים
├── ble/
│   ├── BlePeripheral.kt            # GATT Server
│   ├── Packetizer.kt               # בניית חבילות
│   └── CharacteristicHandlers.kt   # טיפול ב-Characteristics
├── sensors/
│   ├── SensorStreamer.kt           # ניהול זרם חיישנים
│   └── SensorCalibration.kt        # כיול חיישנים
├── utils/
│   ├── Crc16.kt                    # חישוב CRC16
│   ├── TimeSync.kt                 # סנכרון זמן
│   └── PowerManager.kt             # ניהול צריכת חשמל
└── config/
    └── Config.kt                   # קונפיגורציה כללית
```

## 🔧 פיתוח והרחבה

### הוספת חיישן חדש
1. עדכן את `SensorStreamer.kt`
2. הוסף לפורמט החבילה ב-`Packetizer.kt`
3. עדכן את ה-Parser בצד הטלפון

### שינוי פרוטוקול
1. עדכן את ה-UUIDs ב-`Config.kt`
2. שנה את מבנה החבילה ב-`Packetizer.kt`
3. עדכן את ה-CRC calculation

### אופטימיזציית ביצועים
1. התאם את גודל ה-Buffer ב-`SensorStreamer.kt`
2. שנה את אסטרטגיית ה-Batching
3. עדכן את מדיניות ה-Power Management

## 📊 מעקב ביצועים

### מטריקות חשובות
- **Sensor Rate**: קצב דגימה בפועל
- **Packet Rate**: קצב שידור חבילות
- **CRC Success Rate**: אחוז הצלחה בבדיקת CRC
- **Battery Usage**: צריכת חשמל לשעה

### כלי ניטור
```bash
# CPU Usage
adb shell top | grep snookercoach

# Memory Usage  
adb shell dumpsys meminfo com.snookercoach.wear

# Battery Stats
adb shell dumpsys batterystats | grep snookercoach
```

## 🔒 אבטחה ופרטיות

- **אין שמירת נתונים** על השעון
- **הצפנה לא נדרשת** - נתונים לא רגישים
- **חיבור מקומי בלבד** - ללא תקשורת אינטרנט
- **הרשאות מינימליות** - רק מה שנדרש לפעולה

## 📄 רישיון

MIT License - ראה קובץ LICENSE לפרטים.

---

**הערה**: האפליקציה מותאמת ל-Galaxy Watch 7 Ultra אך תפעל על כל שעון Wear OS 3.0+.