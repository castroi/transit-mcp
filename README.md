# busnearby-mcp כ‑connector מרוחק ל‑Claude (דרך Render)

המטרה: להריץ את busnearby-mcp בענן, לחשוף אותו כ‑MCP ב‑HTTP, ולחבר אותו ל‑claude.ai
כ‑custom connector — בלי האפליקציה egg ובלי מספר טלפון.

busnearby-mcp הוא שרת MCP מסוג **stdio בלבד**, ולכן הוא עטוף כאן ב‑**supergateway**
שמתרגם stdio ל‑Streamable HTTP. הכל רץ בקונטיינר אחד.

הכלים שהשרת חושף: `geocode` (כתובת -> קואורדינטות) ו‑`directions` (מסלול תחבורה
ציבורית בין שתי נקודות).

---

## שלב 1 — ריפו ב‑GitHub
צור ריפו חדש (פרטי) שמכיל שני קבצים בלבד:
- `Dockerfile`
- `render.yaml`

## שלב 2 — פריסה ב‑Render
1. היכנס ל‑dashboard.render.com והתחבר עם GitHub.
2. New + -> Blueprint -> בחר את הריפו. Render יקרא את `render.yaml`.
   (אם אתה מעדיף ידני: New + -> Web Service -> Docker -> plan: Free.)
3. אשר והמתן לבנייה הראשונה. זה לוקח כמה דקות (clone + npm build).

## שלב 3 — כתובת ה‑endpoint
בסיום תקבל כתובת בצורה:
    https://<השם-שבחרת>.onrender.com
נקודת ה‑MCP שלך היא הכתובת הזאת + `/mcp`, כלומר:
    https://<השם-שבחרת>.onrender.com/mcp

## שלב 4 — בדיקה לפני החיבור
אפשר לבדוק עם MCP Inspector:
    npx @modelcontextprotocol/inspector
מזינים את כתובת ה‑/mcp, בוחרים transport "Streamable HTTP", ו‑Connect.
אם רואים את הכלים geocode / directions — השרת תקין.
(שים לב: בבקשה הראשונה אחרי חוסר פעילות תהיה המתנה של כדקה — cold start של ה‑free tier.)

## שלב 5 — חיבור ל‑Claude
בצ'אט: Customize -> Connectors -> Add custom connector ->
הדבק את כתובת ה‑/mcp -> Continue. אין אימות, אז לא יידרש login.

---

## אזהרות
- **API לא‑רשמי:** busnearby-mcp עוטף את ה‑API של busnearby ללא רשות רשמית; הוא עלול
  להישבר אם busnearby משנים משהו, ויש שאלת תנאי שימוש.
- **endpoint פתוח:** בלי אימות, כל מי שמכיר את ה‑URL יכול לקרוא לשרת. שמור את ה‑URL
  פרטי. לכלי קריאה‑בלבד זה בדרך כלל נסבל.
- **cold start:** ב‑free tier השירות נרדם אחרי 15 דקות; הבקשה הראשונה אחריה איטית.
  כדי לבטל שינה -> instance בתשלום Starter (סביבות USD 7 לחודש).

## נקודות שלא הצלחתי לאמת (בדוק אם משהו נכשל)
- `npm run build` — הנחתי שהסקריפט קיים בריפו ושהפלט הוא `dist/main.js`. אם הבנייה
  נכשלת, בדוק ב‑package.json את שם סקריפט ה‑build ואת נתיב הפלט, ועדכן את ה‑Dockerfile.
- כתובת ה‑bind של supergateway (0.0.0.0) אינה מתועדת במפורש. אם Render מדווח שה‑port
  לא נפתח, צריך לכפות bind ל‑0.0.0.0.
- לא הרצתי את הבנייה בפועל (אין לי Docker/רשת להרצה), אז האימות הראשון נעשה אצלך ב‑Render.
