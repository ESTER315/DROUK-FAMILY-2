// שרת גישור לחיבור קו ימות המשיח (079-4949-904) למשחק משפחת דרוק
// כל מתקשר נרשם ומשחק בנפרד לחלוטין לפי מספר הטלפון שלו (ApiPhone)
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const DEFAULT_MEMBERS = [
  "אבא", "אמא", "יפי", "שוקי", "זאבי", "חיה", "חני",
  "יעקב", "אסתי", "דוד", "מלכי", "שלוימי", "שרי",
  "יהושע", "יהודה", "מינה", "מנחם", "שלמה", "כבי"
];

let gameState = {
  promptId: "init",
  promptText: "ממתין לשאלה...",
  members: [...DEFAULT_MEMBERS],
  // כל מספר טלפון מזוהה בנפרד: { "0501234567": { memberName: "אסתי", registeredAt: "..." } }
  registeredPhones: {},
  // הצבעות נפרדות לשאלה הנוכחית: { "אסתי": { choice: "יפי", phone: "0501234567", time: "17:05" } }
  votes: {}
};

// 1. נקודת קצה עבור שלוחת API בימות המשיח (קו 079-4949-904)
// ימות המשיח שולחת: ApiPhone (טלפון המתקשר), ApiEnter (הספרות שהוקשו)
app.all("/yemot-api", (req, res) => {
  const params = { ...req.query, ...req.body };
  const phone = (params.ApiPhone || "").replace(/[^0-9]/g, "");
  const digits = (params.ApiEnter || "").trim();

  res.type("text/plain; charset=utf-8");

  if (!phone) {
    return res.send("id_list_message=t-לא זוהה מספר טלפון&go_to_folder=hangup");
  }

  // שלב א: הרשמה נפרדת לכל משתתף לפי מספר הטלפון שלו
  if (!gameState.registeredPhones[phone]) {
    if (!digits) {
      // מבקש מהמתקשר להקיש את המספר הסידורי שלו ברשימת המשפחה (1 עד 19) + סולמית
      return res.send(
        "read=t-שלום וברוכים הבאים למשחק של משפחת דרוק. להרשמה נפרדת הקישו את המספר הסידורי שלכם במסך המשחק ובסיום סולמית=ApiEnter,no,2,1,7,No,yes,no"
      );
    }

    const memberIdx = parseInt(digits, 10) - 1;
    if (isNaN(memberIdx) || memberIdx < 0 || memberIdx >= gameState.members.length) {
      return res.send(
        "read=t-מספר שגוי. הקישו מספר בין 1 ל 19 ובסיום סולמית=ApiEnter,no,2,1,7,No,yes,no"
      );
    }

    const chosenName = gameState.members[memberIdx];
    // מוודאים שכל משתתף רשום בנפרד
    Object.keys(gameState.registeredPhones).forEach(existingPhone => {
      if (gameState.registeredPhones[existingPhone].memberName === chosenName) {
        delete gameState.registeredPhones[existingPhone];
      }
    });

    gameState.registeredPhones[phone] = {
      memberName: chosenName,
      registeredAt: new Date().toISOString()
    };

    return res.send(
      `read=t-נרשמת בהצלחה בתור ${chosenName}. כעת הקישו את מספר המשתתף שעליו תרצו להצביע ובסיום סולמית=ApiEnter,no,2,1,7,No,yes,no`
    );
  }

  // שלב ב: המשתתף כבר רשום — קולטים את ההצבעה שלו בנפרד
  const voterName = gameState.registeredPhones[phone].memberName;

  if (!digits) {
    return res.send(
      `read=t-שלום ${voterName}. להצבעה לשאלה הנוכחית הקישו את מספר המשתתף שבחרתם ובסיום סולמית=ApiEnter,no,2,1,7,No,yes,no`
    );
  }

  const voteIdx = parseInt(digits, 10) - 1;
  if (isNaN(voteIdx) || voteIdx < 0 || voteIdx >= gameState.members.length) {
    return res.send(
      "read=t-בחירה לא תקינה. הקישו מספר משתתף מהמסך ובסיום סולמית=ApiEnter,no,2,1,7,No,yes,no"
    );
  }

  const targetCandidate = gameState.members[voteIdx];
  gameState.votes[voterName] = {
    choice: targetCandidate,
    phone,
    time: new Date().toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })
  };

  return res.send(
    `read=t-תודה ${voterName}, הצבעתך עבור ${targetCandidate} נקלטה במסך המשחק. להמתנה לשאלה הבאה הקישו 1 או נתקו=ApiEnter,no,2,1,7,No,yes,no`
  );
});

// 2. נקודות קצה לסנכרון חי מול קובץ המשחק בדפדפן
app.get("/api/state", (req, res) => {
  res.json(gameState);
});

app.post("/api/question", (req, res) => {
  const { promptId, promptText, members } = req.body || {};
  if (Array.isArray(members) && members.length > 0) {
    gameState.members = members;
  }
  gameState.promptId = promptId || Date.now().toString();
  gameState.promptText = promptText || "";
  gameState.votes = {}; // איפוס הצבעות לשאלה החדשה
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Yemot HaMashiach (079-4949-904) Bridge running on port ${PORT}`);
});
