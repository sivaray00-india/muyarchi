/* முயற்சி — English சொல் வங்கி.
   ஒவ்வொரு words/*.js கோப்பும் WB.add(நிலை, `வார்த்தை|சொல்வகை|தமிழ்ப் பொருள்|உதாரணம் (விருப்பம்)`) என்று சேர்க்கும்.
   ஒரே வார்த்தை இருமுறை வந்தால் முதலாவது மட்டும் வைக்கப்படும். */
const WB_LEVELS = {
  1: "அடிப்படை", 2: "இடைநிலை", 3: "உயர்நிலை", 4: "நிபுணர்",
  law: "சட்ட English", tech: "Tech / ML English", phrase: "Phrasal verbs, idioms"
};
const WB_PACKS = ["law", "tech", "phrase"];
const WB = {
  list: [], map: Object.create(null), byLevel: {},
  add(lv, text) {
    const arr = this.byLevel[lv] || (this.byLevel[lv] = []);
    String(text).split("\n").forEach(line => {
      line = line.trim();
      if (!line || line.startsWith("#")) return;
      const p = line.split("|").map(s => s.trim());
      if (p.length < 3 || !p[0] || !p[2]) return;
      const k = p[0].toLowerCase();
      if (this.map[k]) return;
      const e = { k, w: p[0], pos: p[1] || "", ta: p[2], ex: p[3] || "", lv };
      this.map[k] = e; this.list.push(e); arr.push(e);
    });
  },
  addRows(lv, rows) {
    rows.forEach(r => this.add(lv, [r[0], "", r[1], r[2] || ""].join("|")));
  }
};
/* பழைய 8 வாரப் பட்டியல் (280 சொற்கள், உதாரணங்களுடன்) = நிலை 1-ன் தொடக்கம் */
if (typeof ENGLISH !== "undefined") ENGLISH.forEach(wk => WB.addRows(1, wk.words));
