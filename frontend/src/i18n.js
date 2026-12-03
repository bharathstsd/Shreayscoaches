// Telugu option. The app is written in English; when Telugu is chosen, a small translator swaps the
// English text on screen for Telugu from the dictionary below (exact phrases + a few patterns with names
// and numbers). Anything typed by people (names, notes, mobiles) is never touched: only whole phrases
// in the dictionary are replaced, and inputs / textareas / elements marked .notr are skipped.
const KEY = "sww_lang";
export const getLang = () => { try { return localStorage.getItem(KEY) === "te" ? "te" : "en"; } catch { return "en"; } };
export function setLang(l) { try { localStorage.setItem(KEY, l); } catch { /* storage off */ } window.location.reload(); }

// ---------------------------------------------------------------------------------------------- phrases
const T = {
  "Past records": "పాత రికార్డులు",
  "Past dates": "పాత తేదీలు",
  "Visit & trial dates": "విజిట్ & ట్రయల్ తేదీలు",
  "Bring in old coupons": "పాత కూపన్లు చేర్చండి",
  "Everyone": "అందరూ",
  "Days not filled in": "తేదీలు నింపనివి",
  "Complimentary visit (referred)": "ఉచిత విజిట్ (రిఫర్ చేసినవారు)",
  "Started": "మొదలైంది",
  "Joined the club": "క్లబ్‌లో చేరిన తేదీ",
  "+ Add trial dates": "+ ట్రయల్ తేదీలు చేర్చండి",
  "Save dates": "తేదీలు సేవ్ చేయండి",
  "Add one coupon": "ఒక కూపన్ చేర్చండి",
  "Given on": "ఇచ్చిన తేదీ",
  "Coupon for": "కూపన్ దేనికి",
  "Name (if new)": "పేరు (కొత్తవారైతే)",
  "A friend came with this coupon": "ఈ కూపన్‌తో స్నేహితుడు వచ్చారు",
  "Friend's name (if new)": "స్నేహితుని పేరు (కొత్తవారైతే)",
  "Day 1 on": "Day 1 తేదీ",
  "Day 2 on": "Day 2 తేదీ",
  "Add coupon": "కూపన్ చేర్చండి",
  "Many at once (Excel)": "ఒకేసారి చాలా (Excel)",
  "Download template": "టెంప్లేట్ డౌన్‌లోడ్",
  "Excel file": "Excel ఫైల్",
  "Check the file": "ఫైల్ తనిఖీ చేయండి",
  "Deactivated": "నిలిపివేయబడింది",
  "Deactivate batch": "బ్యాచ్ నిలిపివేయండి",
  "Activate batch": "బ్యాచ్ ప్రారంభించండి",
  "Deactivate range": "రేంజ్ నిలిపివేయండి",
  "Activate range": "రేంజ్ ప్రారంభించండి",
  "Batch deactivated": "బ్యాచ్ నిలిపివేయబడింది",
  "Save range": "రేంజ్ సేవ్ చేయండి",
  "Switch this range": "ఈ రేంజ్ ఆన్/ఆఫ్",
  "Take back": "వెనక్కి తీసుకోండి",
  "Deactivate or activate numbers…": "నంబర్లు నిలిపివేయండి లేదా ప్రారంభించండి…",
  "Deactivate coupon numbers": "కూపన్ నంబర్లు నిలిపివేయండి",
  "Activate coupon numbers": "కూపన్ నంబర్లు ప్రారంభించండి",
  "Delete customer": "కస్టమర్‌ను తొలగించండి",
  "Delete": "తొలగించండి",
  "No change to the numbers.": "నంబర్లలో మార్పు లేదు.",
  "A mobile number starts with 6, 7, 8 or 9.": "మొబైల్ నంబర్ 6, 7, 8 లేదా 9తో మొదలవుతుంది.", "Names can't have numbers.": "పేరులో అంకెలు ఉండకూడదు.",
  "Use letters only (. ' - allowed).": "అక్షరాలు మాత్రమే వాడండి (. ' - వాడవచ్చు).", "Enter at least 2 letters.": "కనీసం 2 అక్షరాలు నమోదు చేయండి.",
  "Herbalife ID is too short.": "హెర్బలైఫ్ ID చాలా చిన్నది.", "A Herbalife ID has numbers in it.": "హెర్బలైఫ్ IDలో అంకెలు ఉంటాయి.",
  "Pincode has 6 digits.": "పిన్‌కోడ్‌లో 6 అంకెలు ఉంటాయి.", "A pincode can't start with 0.": "పిన్‌కోడ్ 0తో మొదలవదు.", "Enter a number.": "ఒక సంఖ్య నమోదు చేయండి.",
  "Doesn't match.": "సరిపోలలేదు.", "This is required.": "ఇది తప్పనిసరి.",
  // login guide
  "Welcome to Shreyas Training System": "శ్రేయస్ ట్రైనింగ్ సిస్టమ్‌కు స్వాగతం",
  "This short guide shows where everything is. You do the taps yourself, so it takes about a minute. You can skip it any time.": "ఏది ఎక్కడ ఉందో ఈ చిన్న గైడ్ చూపిస్తుంది. ట్యాప్‌లు మీరే చేస్తారు, సుమారు ఒక నిమిషం పడుతుంది. ఎప్పుడైనా దాటవేయవచ్చు.",
  "This short guide shows where everything is in the Admin console. You do the taps yourself, so it takes about a minute. You can skip it any time.": "అడ్మిన్ కన్సోల్‌లో ఏది ఎక్కడ ఉందో ఈ చిన్న గైడ్ చూపిస్తుంది. ట్యాప్‌లు మీరే చేస్తారు, సుమారు ఒక నిమిషం పడుతుంది. ఎప్పుడైనా దాటవేయవచ్చు.",
  "Type the number on the coupon in front of you and tap Go. The desk shows only what's next: give the coupon, register the friend, record Day 1 and Day 2, or start the trial.": "మీ ముందున్న కూపన్ నంబర్ టైప్ చేసి వెళ్ళు నొక్కండి. డెస్క్ తర్వాతి పని మాత్రమే చూపిస్తుంది: కూపన్ ఇవ్వడం, స్నేహితుడిని నమోదు చేయడం, 1వ, 2వ రోజు నమోదు, లేదా ట్రయల్ ప్రారంభం.",
  "Everyone who needs something today: Day 2 visits, trial days, people ready for CVC and weekly check-ups. Tap Open next to a name to do it.": "ఈ రోజు ఎవరికి ఏం చేయాలో: 2వ రోజు సందర్శనలు, ట్రయల్ రోజులు, CVCకి సిద్ధమైనవారు, వారపు చెకప్‌లు. పేరు పక్కన తెరవండి నొక్కండి.",
  "Tap Customers to see everyone in your club.": "మీ క్లబ్‌లోని అందరినీ చూడటానికి కస్టమర్లు నొక్కండి.", "Add a customer": "కస్టమర్‌ను జోడించండి",
  "Every new person starts here. Fill in name and mobile, then choose how they came: walk-in, invitation coupon, referred from outside or other.": "ప్రతి కొత్త వ్యక్తి ఇక్కడే మొదలవుతారు. పేరు, మొబైల్ నింపి, వారు ఎలా వచ్చారో ఎంచుకోండి: నేరుగా, ఆహ్వాన కూపన్, బయటి రెఫరల్ లేదా ఇతర.",
  "Tap this to see only the people you need to do something for today. Each row shows the next step.": "ఈ రోజు పని ఉన్నవారిని మాత్రమే చూడటానికి ఇది నొక్కండి. ప్రతి వరుసలో తర్వాతి పని కనిపిస్తుంది.",
  "Tap Programs: 3-day trials, CVC membership and weekly results.": "ప్రోగ్రామ్‌లు నొక్కండి: 3 రోజుల ట్రయల్స్, CVC సభ్యత్వం, వారపు ఫలితాలు.",
  "Mark Day 1, Day 2 and Day 3 when the person attends: one day per date, in order. After Day 3 they're ready for CVC.": "వ్యక్తి వచ్చినప్పుడు 1వ, 2వ, 3వ రోజు నమోదు చేయండి: వరుసగా, ఒక తేదీకి ఒక రోజు. 3వ రోజు తర్వాత వారు CVCకి సిద్ధం.",
  "Tap CVC membership. It lists people who finished the trial; pick one, choose the start date and convert. Then give them their CVC coupon.": "CVC సభ్యత్వం నొక్కండి. ట్రయల్ పూర్తి చేసినవారు కనిపిస్తారు; ఒకరిని ఎంచుకుని, ప్రారంభ తేదీ ఇచ్చి మార్చండి. తర్వాత వారికి CVC కూపన్ ఇవ్వండి.",
  "Tap Weekly results. Mark each member's check-up done; the Club Owner can then give a Weekly Results coupon in one tap.": "వారపు ఫలితాలు నొక్కండి. ప్రతి సభ్యుడి చెకప్ పూర్తి అని నమోదు చేయండి; తర్వాత క్లబ్ ఓనర్ ఒక్క ట్యాప్‌లో వారపు ఫలితాల కూపన్ ఇవ్వవచ్చు.",
  "Tap Referrals: every coupon given out, who used it and how far each friend got.": "రెఫరల్స్ నొక్కండి: ఇచ్చిన ప్రతి కూపన్, ఎవరు వాడారు, ప్రతి స్నేహితుడు ఎంతవరకు వచ్చారు.",
  "Find anyone fast: a name, part of a mobile number, a coupon number like #35, or a Herbalife ID.": "ఎవరినైనా త్వరగా వెతకండి: పేరు, మొబైల్ నంబర్‌లో కొంత భాగం, #35 లాంటి కూపన్ నంబర్, లేదా హెర్బాలైఫ్ ID.",
  "Your account": "మీ ఖాతా", "Change the language (English / తెలుగు), install the app on your phone, change your password, or open this guide again.": "భాష మార్చండి (English / తెలుగు), ఫోన్‌లో యాప్ ఇన్‌స్టాల్ చేయండి, పాస్‌వర్డ్ మార్చండి, లేదా ఈ గైడ్ మళ్లీ తెరవండి.",
  "You're all set": "అంతా సిద్ధం", "Start at the Coupon desk on Home whenever a customer is in front of you. You can open this guide again from your account menu.": "కస్టమర్ మీ ముందు ఉన్నప్పుడల్లా హోమ్‌లోని కూపన్ డెస్క్ నుండి మొదలుపెట్టండి. ఈ గైడ్‌ను మీ ఖాతా మెను నుండి మళ్లీ తెరవవచ్చు.",
  "Tap the highlighted button": "వెలుగుతున్న బటన్ నొక్కండి", "Can't see it on this screen. Press Next to carry on.": "ఈ స్క్రీన్‌పై కనిపించడం లేదు. కొనసాగడానికి తర్వాత నొక్కండి.",
  "Don't show this guide again": "ఈ గైడ్ మళ్లీ చూపవద్దు", "Don't show again": "మళ్లీ చూపవద్దు", "Skip for now": "ఇప్పటికి దాటవేయండి", "Next": "తర్వాత", "Finish": "ముగించండి",
  "Show guide": "గైడ్ చూపించండి", "Where things are and how to use them": "ఏది ఎక్కడ ఉంది, ఎలా వాడాలి", "Close guide": "గైడ్ మూసివేయండి", "Guide": "గైడ్",
  "Admin console or a club": "అడ్మిన్ కన్సోల్ లేదా క్లబ్", "Switch here between the Admin console (all clubs) and a single club, for example to work at a club's coupon desk.": "ఇక్కడ అడ్మిన్ కన్సోల్ (అన్ని క్లబ్‌లు) మరియు ఒక క్లబ్ మధ్య మారండి, ఉదా. క్లబ్ కూపన్ డెస్క్‌లో పని చేయడానికి.",
  "Clubs running low on coupons, clubs that went quiet, clubs not started and password resets. Tap a club name to deal with it.": "కూపన్లు తక్కువైన క్లబ్‌లు, నిశ్శబ్దమైన క్లబ్‌లు, ప్రారంభం కాని క్లబ్‌లు, పాస్‌వర్డ్ రీసెట్‌లు. చూసుకోవడానికి క్లబ్ పేరు నొక్కండి.",
  "How each club is doing: friends visited, trial → CVC conversion and coupon stock (green good, gold low, red empty). Tap a club to open it.": "ప్రతి క్లబ్ ఎలా ఉంది: వచ్చిన స్నేహితులు, ట్రయల్ → CVC మార్పు, కూపన్ స్టాక్ (ఆకుపచ్చ బాగుంది, బంగారు తక్కువ, ఎరుపు ఖాళీ). తెరవడానికి క్లబ్ నొక్కండి.",
  "Tap Clubs.": "క్లబ్‌లు నొక్కండి.", "Add clubs": "క్లబ్‌లు జోడించండి", "Add a club with its Club Owner here, or bring many in at once with Import from Excel.": "క్లబ్‌ను దాని ఓనర్‌తో ఇక్కడ జోడించండి, లేదా Excel దిగుమతితో ఒకేసారి చాలా క్లబ్‌లు తీసుకురండి.",
  "Tap Coupons.": "కూపన్లు నొక్కండి.", "Print batches and ranges": "ముద్రణ బ్యాచ్‌లు, రేంజ్‌లు", "First add a print batch (the numbers on the printed leaflets), then allocate a range of numbers to each club.": "ముందు ముద్రణ బ్యాచ్ జోడించండి (ముద్రించిన కూపన్లపై నంబర్లు), తర్వాత ప్రతి క్లబ్‌కు నంబర్ల రేంజ్ కేటాయించండి.",
  "Coupon numbers": "కూపన్ నంబర్లు", "Tap Coupon numbers to see every coupon: pick a batch or a club, filter by status, and give an unused coupon to another customer.": "ప్రతి కూపన్ చూడటానికి కూపన్ నంబర్లు నొక్కండి: బ్యాచ్ లేదా క్లబ్ ఎంచుకోండి, స్థితి ద్వారా ఫిల్టర్ చేయండి, వాడని కూపన్‌ను వేరే కస్టమర్‌కు ఇవ్వండి.",
  "Tap Users.": "యూజర్లు నొక్కండి.", "Logins": "లాగిన్‌లు", "Add Super Admins and Club Owners, and reset a password when someone forgets it.": "సూపర్ అడ్మిన్‌లు, క్లబ్ ఓనర్లను జోడించండి, ఎవరైనా మర్చిపోతే పాస్‌వర్డ్ రీసెట్ చేయండి.",
  "Search customers, coupons and coaches across every club.": "అన్ని క్లబ్‌లలో కస్టమర్లు, కూపన్లు, కోచ్‌లను వెతకండి.", "Change the language, install the app, change your password, or open this guide again.": "భాష మార్చండి, యాప్ ఇన్‌స్టాల్ చేయండి, పాస్‌వర్డ్ మార్చండి, లేదా ఈ గైడ్ మళ్లీ తెరవండి.",
  "Check Needs attention on the Overview each day. To work inside a club, switch to it from the top-left. You can open this guide again from your account menu.": "ప్రతి రోజు ఓవర్‌వ్యూలో శ్రద్ధ అవసరం చూడండి. క్లబ్ లోపల పని చేయడానికి పైన ఎడమవైపు నుండి మారండి. ఈ గైడ్‌ను మీ ఖాతా మెను నుండి మళ్లీ తెరవవచ్చు.",
  // shell & navigation
  "Home": "హోమ్", "Customers": "కస్టమర్లు", "Customer": "కస్టమర్", "Referrals": "రెఫరల్స్", "Programs": "ప్రోగ్రామ్‌లు", "Coaches": "కోచ్‌లు", "Coach": "కోచ్",
  "More": "మరిన్ని", "Referral trees": "రెఫరల్ ట్రీలు", "Overview": "ఓవర్‌వ్యూ", "Clubs": "క్లబ్‌లు", "Club": "క్లబ్", "Coupons": "కూపన్లు", "Coupon": "కూపన్",
  "Users": "యూజర్లు", "Resets": "రీసెట్‌లు", "Import": "దిగుమతి", "Activity": "యాక్టివిటీ", "Activity log": "యాక్టివిటీ లాగ్", "Main": "ప్రధాన మెను",
  "Account": "ఖాతా", "Workspace": "వర్క్‌స్పేస్", "Admin console": "అడ్మిన్ కన్సోల్", "My club": "నా క్లబ్", "My clubs": "నా క్లబ్‌లు",
  "Work in another club": "వేరే క్లబ్‌లో పని చేయండి", "Find a club": "క్లబ్ వెతకండి", "Every club, coupons, logins": "అన్ని క్లబ్‌లు, కూపన్లు, లాగిన్‌లు",
  "You are the Owner": "మీరే ఓనర్", "Club Owner": "క్లబ్ ఓనర్", "Supervisor": "సూపర్‌వైజర్", "Super Admin view": "సూపర్ అడ్మిన్ వీక్షణ",
  "Change password": "పాస్‌వర్డ్ మార్చండి", "Log out": "లాగ్ అవుట్", "Back": "వెనక్కి", "Search": "వెతకండి",
  "Search customers, referrals, coaches": "కస్టమర్లు, రెఫరల్స్, కోచ్‌లను వెతకండి", "Search customers, referrals and coaches": "కస్టమర్లు, రెఫరల్స్, కోచ్‌లను వెతకండి",
  "Install app": "యాప్ ఇన్‌స్టాల్ చేయండి", "On this device": "ఈ ఫోన్‌లో", "Add to your Home Screen": "హోమ్ స్క్రీన్‌కు జోడించండి",
  "Language": "భాష", "+ days": "+ రోజులు", "last 12 weeks": "గత 12 వారాలు", "Tomorrow": "రేపు", "(marked by mistake)": "(పొరపాటున నమోదు)",
  "Ready to join (": "చేరడానికి సిద్ధం (", "trial ended": "ట్రయల్ ముగిసింది", "more still in a trial.": "మంది ఇంకా ట్రయల్‌లో ఉన్నారు.", "This week (from": "ఈ వారం (",
  "done": "పూర్తి", "Week of": "వారం:", "Waiting for friend": "స్నేహితుడి కోసం ఎదురుచూస్తోంది", "Complimentary": "ఉచితం", "waiting for a friend": "స్నేహితుడి కోసం ఎదురుచూస్తోంది",
  "until": "వరకు", "coupon": "కూపన్", "Wellness coaches": "వెల్‌నెస్ కోచ్‌లు", "Deactivate": "ఇన్‌యాక్టివ్ చేయండి", "Activate": "యాక్టివ్ చేయండి", "Head coach": "హెడ్ కోచ్", "customers": "కస్టమర్లు",
  "people": "మంది", "used by": "వాడినవారు", "not used yet": "ఇంకా వాడలేదు", "paused": "నిలిపివేయబడింది", "Friend's visit": "స్నేహితుడి సందర్శన", "Coupon & Referral": "కూపన్ & రెఫరల్", "Print batches and give each club its own coupon range": "బ్యాచ్‌లు ముద్రించి ప్రతి క్లబ్‌కు సొంత కూపన్ రేంజ్ ఇవ్వండి",
  "See which customers and coaches bring in new members": "కొత్త సభ్యులను ఏ కస్టమర్లు, కోచ్‌లు తెస్తున్నారో చూడండి", "e.g. changed phone": "ఉదా. ఫోన్ మార్చాను",
  "Enter your Herbalife ID, username or registered mobile and tap": "మీ హెర్బాలైఫ్ ID, యూజర్‌నేమ్ లేదా నమోదైన మొబైల్ ఇచ్చి నొక్కండి:",
  ". The Super Admin will send you a temporary password on WhatsApp. If you are the only Super Admin, reset your password on the server with": ". సూపర్ అడ్మిన్ మీకు వాట్సాప్‌లో తాత్కాలిక పాస్‌వర్డ్ పంపుతారు. మీరే ఏకైక సూపర్ అడ్మిన్ అయితే, సర్వర్‌లో ఈ కమాండ్‌తో రీసెట్ చేయండి:", "తెలుగు": "తెలుగు", "English": "English",
  // login
  "Log in": "లాగిన్", "Password": "పాస్‌వర్డ్", "Username or mobile": "యూజర్‌నేమ్ లేదా మొబైల్", "Username, Herbalife ID or mobile": "యూజర్‌నేమ్, హెర్బాలైఫ్ ID లేదా మొబైల్",
  "Herbalife ID, username or mobile": "హెర్బాలైఫ్ ID, యూజర్‌నేమ్ లేదా మొబైల్", "Forgot password?": "పాస్‌వర్డ్ మర్చిపోయారా?", "Forgot password": "పాస్‌వర్డ్ మర్చిపోయారు",
  "Send request": "అభ్యర్థన పంపండి", "Send again": "మళ్లీ పంపండి", "Back to log in": "లాగిన్‌కు వెనక్కి",
  "Club Owners and Super Admins use the same login.": "క్లబ్ ఓనర్లు, సూపర్ అడ్మిన్‌లు ఒకే లాగిన్ వాడతారు.",
  "Track every coupon, visitor and conversion across your Nutrition Clubs.": "మీ న్యూట్రిషన్ క్లబ్‌లలో ప్రతి కూపన్, సందర్శకుడు, కన్వర్షన్‌ను ట్రాక్ చేయండి.",
  "Current password": "ప్రస్తుత పాస్‌వర్డ్", "New password (at least 8 characters)": "కొత్త పాస్‌వర్డ్ (కనీసం 8 అక్షరాలు)", "New password again": "కొత్త పాస్‌వర్డ్ మళ్లీ",
  "Save new password": "కొత్త పాస్‌వర్డ్ సేవ్ చేయండి", "Change my password": "నా పాస్‌వర్డ్ మార్చండి", "Password changed.": "పాస్‌వర్డ్ మారింది.",
  "Set your own password": "మీ సొంత పాస్‌వర్డ్ పెట్టుకోండి", "You logged in with a temporary password. Choose a new one to continue.": "మీరు తాత్కాలిక పాస్‌వర్డ్‌తో లాగిన్ అయ్యారు. కొనసాగడానికి కొత్తది ఎంచుకోండి.",
  "Temporary password": "తాత్కాలిక పాస్‌వర్డ్", "For your own account only": "మీ ఖాతాకు మాత్రమే",
  // greetings & periods
  "Good morning": "శుభోదయం", "Good afternoon": "శుభ మధ్యాహ్నం", "Good evening": "శుభ సాయంత్రం",
  "Today": "ఈ రోజు", "Yesterday": "నిన్న", "7 days": "7 రోజులు", "30 days": "30 రోజులు", "This month": "ఈ నెల", "All time": "మొత్తం కాలం", "Period": "కాలం",
  "This week": "ఈ వారం", "Since launch": "ప్రారంభం నుండి", "Your club today": "ఈ రోజు మీ క్లబ్", "Last 3 months": "గత 3 నెలలు",
  "Mondays": "సోమవారాలు", "Tuesdays": "మంగళవారాలు", "Wednesdays": "బుధవారాలు", "Thursdays": "గురువారాలు", "Fridays": "శుక్రవారాలు", "Saturdays": "శనివారాలు", "Sundays": "ఆదివారాలు",
  "Mon": "సోమ", "Wed": "బుధ", "Fri": "శుక్ర", "Sun": "ఆది",
  // coupon desk
  "Coupon desk": "కూపన్ డెస్క్", "Type the number on the coupon in front of you": "మీ ముందున్న కూపన్‌పై ఉన్న నంబర్ టైప్ చేయండి", "Go": "వెళ్ళు",
  "Issue it, register the friend, record Day 1 and Day 2, or start the trial. The desk shows only the next step.": "కూపన్ ఇవ్వండి, స్నేహితుడిని నమోదు చేయండి, 1వ, 2వ రోజు నమోదు చేయండి లేదా ట్రయల్ ప్రారంభించండి. డెస్క్ తర్వాతి పని మాత్రమే చూపిస్తుంది.",
  "In your stock": "మీ స్టాక్‌లో ఉంది", "Issue this coupon": "ఈ కూపన్ ఇవ్వండి", "Issue coupon": "కూపన్ ఇవ్వండి", "Issued": "ఇచ్చారు", "Next coupon": "తర్వాతి కూపన్",
  "Share on WhatsApp": "వాట్సాప్‌లో పంపండి", "Copy message": "మెసేజ్ కాపీ చేయండి", "Copied. Paste it into WhatsApp.": "కాపీ అయింది. వాట్సాప్‌లో పేస్ట్ చేయండి.",
  "Couldn't copy automatically. Press and hold the text to copy it.": "ఆటోమేటిక్‌గా కాపీ కాలేదు. టెక్స్ట్‌ను నొక్కి పట్టి కాపీ చేయండి.",
  "Issuing a coupon to": "కూపన్ ఎవరికి:", "Showing the next coupon in stock,": "స్టాక్‌లో తర్వాతి కూపన్:",
  ". If the leaflet in your hand has another number, type it and tap Go.": ". మీ చేతిలోని కూపన్ నంబర్ వేరైతే, అది టైప్ చేసి వెళ్ళు నొక్కండి.",
  "Coupon is for": "కూపన్ దేనికి", "Search customer": "కస్టమర్‌ను వెతకండి", "Search existing customers instead": "ఉన్న కస్టమర్లలో వెతకండి",
  "Add them here without leaving this screen": "ఈ స్క్రీన్ వదలకుండా ఇక్కడే జోడించండి", "Responsible coach": "బాధ్యత వహించే కోచ్",
  "Given to": "ఎవరికి ఇచ్చారు:", "Valid until": "చెల్లుబాటు:", "Valid till": "చెల్లుబాటు:", "coach": "కోచ్", "Now with": "ఇప్పుడు వీరి వద్ద:", "Was with": "ఇంతకు ముందు:",
  "Friend visits": "స్నేహితుడి సందర్శన", "Friend registered": "స్నేహితుడు నమోదయ్యారు", "Friend came": "స్నేహితుడు వచ్చారు", "Friend": "స్నేహితుడు", "Friend:": "స్నేహితుడు:",
  "Friend's name": "స్నేహితుడి పేరు", "Friend's mobile": "స్నేహితుడి మొబైల్", "Record Day 1": "1వ రోజు నమోదు చేయండి", "Record Day 2": "2వ రోజు నమోదు చేయండి",
  "Record Day 1 for": "1వ రోజు నమోదు:", "Record Day 2 for": "2వ రోజు నమోదు:", "Day 1 recorded.": "1వ రోజు నమోదైంది.", "Day 2 recorded. Both visits done.": "2వ రోజు నమోదైంది. రెండు సందర్శనలూ పూర్తి.",
  "Day 2 opens": "2వ రోజు తెరుచుకునేది", "Day 2 must be on a later day than Day 1.": "2వ రోజు, 1వ రోజు తర్వాతి తేదీలో ఉండాలి.",
  "Enter the friend's name.": "స్నేహితుడి పేరు నమోదు చేయండి.", "Enter the friend's 10-digit mobile number starting with 6, 7, 8 or 9.": "6, 7, 8 లేదా 9తో మొదలయ్యే 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి.",
  "Undo issue": "ఇవ్వడం రద్దు చేయండి", "Report lost (pause)": "పోయిందని నమోదు (నిలిపివేయండి)", "Pause coupon": "కూపన్ నిలిపివేయండి", "Pause (lost)": "నిలిపివేయండి (పోయింది)",
  "Resume this coupon": "ఈ కూపన్‌ను మళ్లీ ప్రారంభించండి", "Resume": "మళ్లీ ప్రారంభించండి", "Coupon active again.": "కూపన్ మళ్లీ పని చేస్తుంది.", "Coupon paused.": "కూపన్ నిలిపివేయబడింది.",
  "A paused coupon can't be used for a visit until you resume it.": "నిలిపివేసిన కూపన్‌ను మళ్లీ ప్రారంభించే వరకు వాడలేరు.", "Reported lost": "పోయిందని నమోదు",
  "Give to another customer": "వేరే కస్టమర్‌కు ఇవ్వండి", "Give this coupon to another customer": "ఈ కూపన్‌ను వేరే కస్టమర్‌కు ఇవ్వండి", "Coupon moved.": "కూపన్ మార్చబడింది.", "Moved": "మార్చారు",
  "No friend has used it yet. Validity restarts today:": "ఇంకా ఏ స్నేహితుడూ వాడలేదు. చెల్లుబాటు ఈ రోజు నుండి మళ్లీ:",
  "Friend already with them?": "స్నేహితుడు వారితో పాటే ఉన్నారా?", "Register the friend & record their Day 1": "స్నేహితుడిని నమోదు చేసి 1వ రోజు నమోదు చేయండి",
  "Mark Day 1 attended": "1వ రోజు హాజరు నమోదు చేయండి", "Mark Day 1 now, or later from Programs.": "1వ రోజు ఇప్పుడే నమోదు చేయండి, లేదా తర్వాత ప్రోగ్రామ్‌ల నుండి.",
  "is here for the trial today?": "ఈ రోజు ట్రయల్‌కు వచ్చారా?", "This coupon can't be used.": "ఈ కూపన్‌ను వాడలేరు.",
  "This coupon hasn't been given to anyone yet, so it can't have brought a friend. Check the number.": "ఈ కూపన్ ఇంకా ఎవరికీ ఇవ్వలేదు, కాబట్టి స్నేహితుడిని తీసుకురాలేదు. నంబర్ చూడండి.",
  "This number belongs to another club's coupons.": "ఈ నంబర్ వేరే క్లబ్ కూపన్లది.", "Check the number printed on the coupon.": "కూపన్‌పై ముద్రించిన నంబర్ చూడండి.",
  "Check the batch code printed on the coupon and pick it.": "కూపన్‌పై ఉన్న బ్యాచ్ కోడ్ చూసి ఎంచుకోండి.", "Coupons can be used only at the club that issued them.": "కూపన్లను ఇచ్చిన క్లబ్‌లోనే వాడాలి.",
  "Open coupon desk": "కూపన్ డెస్క్ తెరవండి", "change batch": "బ్యాచ్ మార్చండి", "batches. Which one is printed on the coupon?": "బ్యాచ్‌లలో ఉంది. కూపన్‌పై ఏది ముద్రించి ఉంది?",
  "Type the number printed on the coupon. The batch and holder fill in by themselves.": "కూపన్‌పై ముద్రించిన నంబర్ టైప్ చేయండి. బ్యాచ్, ఎవరి వద్ద ఉందో ఆటోమేటిక్‌గా వస్తాయి.",
  "Type the number printed on the coupon.": "కూపన్‌పై ముద్రించిన నంబర్ టైప్ చేయండి.", "Looking up #": "వెతుకుతోంది #",
  "A person can be a referral visitor only once, ever. People who have had a trial or are CVC members can't use referral coupons.": "ఒక వ్యక్తి ఒక్కసారి మాత్రమే రెఫరల్ సందర్శకుడిగా రావచ్చు. ట్రయల్ చేసినవారు లేదా CVC సభ్యులు రెఫరల్ కూపన్లు వాడలేరు.",
  // purposes / statuses / stages
  "3 Days Trial": "3 రోజుల ట్రయల్", "CVC Membership": "CVC సభ్యత్వం", "Weekly Results": "వారపు ఫలితాలు", "3-day trial": "3 రోజుల ట్రయల్",
  "Waiting": "ఎదురుచూస్తోంది", "Waiting for a friend": "స్నేహితుడి కోసం ఎదురుచూస్తోంది", "Day 1 done": "1వ రోజు పూర్తి", "Day 2 done": "2వ రోజు పూర్తి", "Expired": "గడువు ముగిసింది",
  "Paused": "నిలిపివేయబడింది", "Completed": "పూర్తయింది", "Joined CVC": "CVCలో చేరారు", "New": "కొత్త", "Visitor": "సందర్శకుడు", "In trial": "ట్రయల్‌లో ఉన్నారు",
  "Trial done": "ట్రయల్ పూర్తి", "CVC member": "CVC సభ్యుడు", "Day 1 and Day 2 done": "1వ, 2వ రోజు పూర్తి", "Not used yet": "ఇంకా వాడలేదు",
  "Walk-in": "నేరుగా వచ్చారు", "Invitation coupon": "ఆహ్వాన కూపన్", "Referred from outside": "బయటి వారి రెఫరల్", "Referred by someone not in the app": "యాప్‌లో లేని వారి రెఫరల్", "Other": "ఇతర",
  "Came on their own": "సొంతంగా వచ్చారు", "Brought a customer's coupon": "కస్టమర్ కూపన్ తెచ్చారు", "Friend not in the app · complimentary visits": "యాప్‌లో లేని స్నేహితుడు · ఉచిత సందర్శనలు",
  "Social media, event, etc.": "సోషల్ మీడియా, ఈవెంట్ మొదలైనవి", "Complimentary visits": "ఉచిత సందర్శనలు", "Complimentary visit": "ఉచిత సందర్శన", "complimentary visit": "ఉచిత సందర్శన",
  // customers list & form
  "New customer": "కొత్త కస్టమర్", "+ New customer": "+ కొత్త కస్టమర్", "Edit customer": "కస్టమర్ వివరాలు మార్చండి", "Customer saved.": "కస్టమర్ సేవ్ అయ్యారు.",
  "Full name": "పూర్తి పేరు", "Name": "పేరు", "Mobile": "మొబైల్", "Mobile (10 digits)": "మొబైల్ (10 అంకెలు)", "Gender": "లింగం", "Female": "స్త్రీ", "Male": "పురుషుడు",
  "Date of birth": "పుట్టిన తేదీ", "Notes": "గమనికలు", "+ Gender, date of birth, notes": "+ లింగం, పుట్టిన తేదీ, గమనికలు", "Wellness coach": "వెల్‌నెస్ కోచ్",
  "How did they come?": "వారు ఎలా వచ్చారు?", "How they came": "ఎలా వచ్చారు", "Coupon number": "కూపన్ నంబర్", "Referred by (name)": "రెఫర్ చేసినవారు (పేరు)",
  "Their mobile (optional)": "వారి మొబైల్ (ఐచ్ఛికం)", "Where are they from? (optional)": "వారు ఎక్కడి వారు? (ఐచ్ఛికం)", "How did they hear about us?": "మా గురించి ఎలా తెలిసింది?",
  "They're here today: record": "ఈ రోజు వచ్చారు: నమోదు చేయండి", "(complimentary)": "(ఉచితం)", "Save": "సేవ్ చేయండి", "Cancel": "రద్దు", "Edit": "మార్చండి", "Done": "పూర్తి",
  "Search name or mobile": "పేరు లేదా మొబైల్ వెతకండి", "All coaches": "అన్ని కోచ్‌లు", "No coach": "కోచ్ లేరు", "Any source": "ఏ మార్గమైనా", "Joined any time": "ఎప్పుడు చేరినా",
  "Newest first": "కొత్తవారు ముందు", "Oldest first": "పాతవారు ముందు", "Name A–Z": "పేరు A–Z", "Name Z–A": "పేరు Z–A", "Most friends invited": "ఎక్కువ స్నేహితులను ఆహ్వానించినవారు",
  "Sort": "క్రమం", "Stage": "దశ", "All": "అన్నీ", "Needs action today": "ఈ రోజు చేయాల్సినవి", "Next step": "తర్వాతి పని", "Joined": "చేరిన తేదీ", "Friends": "స్నేహితులు",
  "No customers match": "సరిపోయే కస్టమర్లు లేరు", "Nothing needs doing today": "ఈ రోజు చేయాల్సిన పని ఏమీ లేదు", "Clear filters": "ఫిల్టర్లు తీసివేయండి", "Clear all": "అన్నీ తీసివేయండి",
  "Filtered by": "ఫిల్టర్:", "Rows per page": "పేజీకి వరుసలు", "per page": "ఒక పేజీకి", "‹ Prev": "‹ వెనుక", "Next ›": "తర్వాత ›", "Page": "పేజీ", "of": "/",
  "First page": "మొదటి పేజీ", "Last page": "చివరి పేజీ", "No customers yet. Add the first one.": "ఇంకా కస్టమర్లు లేరు. మొదటి కస్టమర్‌ను జోడించండి.",
  "Start trial": "ట్రయల్ ప్రారంభించండి", "Convert to CVC": "CVCకి మార్చండి", "Weekly check-up": "వారపు చెకప్", "Follow up · missed trial": "ఫాలో అప్ · ట్రయల్ మిస్ అయ్యారు",
  "Day 2 tomorrow": "2వ రోజు రేపు", "Already a customer": "ఇప్పటికే కస్టమర్", "e.g. Instagram, health camp": "ఉదా. ఇన్‌స్టాగ్రామ్, హెల్త్ క్యాంప్", "e.g. Sunita": "ఉదా. సునీత",
  "e.g. Sneha Wellness World, Chittoor": "ఉదా. స్నేహ వెల్‌నెస్ వరల్డ్, చిత్తూరు", "History": "చరిత్ర", "Issue trial coupon": "ట్రయల్ కూపన్ ఇవ్వండి",
  "Check-up done · issue weekly coupon": "చెకప్ పూర్తి · వారపు కూపన్ ఇవ్వండి", "Only mark check-up done": "చెకప్ పూర్తి అని మాత్రమే నమోదు చేయండి", "Mark check-up done": "చెకప్ పూర్తి అని నమోదు చేయండి",
  "Marks this week's check-up done and opens the desk to give a Weekly Results coupon.": "ఈ వారం చెకప్ నమోదు చేసి, వారపు ఫలితాల కూపన్ ఇవ్వడానికి డెస్క్ తెరుస్తుంది.",
  "Convert to CVC today": "ఈ రోజే CVCకి మార్చండి", "Trial completed · convert to CVC": "ట్రయల్ పూర్తి · CVCకి మార్చండి", "Trial in progress": "ట్రయల్ జరుగుతోంది", "Trial completed": "ట్రయల్ పూర్తయింది",
  "Give a 3-day trial coupon, or start the trial without one.": "3 రోజుల ట్రయల్ కూపన్ ఇవ్వండి, లేదా కూపన్ లేకుండా ట్రయల్ ప్రారంభించండి.", "Start without a coupon": "కూపన్ లేకుండా ప్రారంభించండి",
  "Start the 3-day trial": "3 రోజుల ట్రయల్ ప్రారంభించండి", "Start a 3-day trial": "3 రోజుల ట్రయల్ ప్రారంభించండి", "+ Start a trial": "+ ట్రయల్ ప్రారంభించండి", "Start": "ప్రారంభించండి",
  "has already had a 3-day trial. One trial per mobile number.": "ఇప్పటికే 3 రోజుల ట్రయల్ చేశారు. ఒక మొబైల్ నంబర్‌కు ఒక ట్రయల్ మాత్రమే.",
  "Starts the trial · once per mobile number, ever": "ట్రయల్ ప్రారంభిస్తుంది · ఒక మొబైల్‌కు ఒక్కసారే", "Needs a completed trial": "ట్రయల్ పూర్తి కావాలి", "Locked": "లాక్ అయింది",
  "Name, mobile, coupon number or Herbalife ID": "పేరు, మొబైల్, కూపన్ నంబర్ లేదా హెర్బాలైఫ్ ID", "Everything": "అన్నీ", "Search in": "ఎక్కడ వెతకాలి",
  "Check the spelling or try part of the mobile number.": "స్పెల్లింగ్ చూడండి లేదా మొబైల్ నంబర్‌లో కొంత భాగం ప్రయత్నించండి.", "Esc": "మూసివేయండి",
  // programs
  "3-day trials": "3 రోజుల ట్రయల్స్", "CVC membership": "CVC సభ్యత్వం", "Weekly results": "వారపు ఫలితాలు", "In progress": "జరుగుతున్నవి", "Ready for CVC": "CVCకి సిద్ధం",
  "One trial per mobile number. Mark each day when they attend: in order, one day per date. After Day 3 the trial is complete and they can join CVC.": "ఒక మొబైల్ నంబర్‌కు ఒక ట్రయల్. వారు వచ్చిన ప్రతి రోజు నమోదు చేయండి: వరుసగా, ఒక తేదీకి ఒక రోజు. 3వ రోజు తర్వాత ట్రయల్ పూర్తవుతుంది, వారు CVCలో చేరవచ్చు.",
  "No trials in progress.": "జరుగుతున్న ట్రయల్స్ లేవు.", "Mark attendance": "హాజరు నమోదు చేయండి", "Mark attendance when they arrive": "వారు రాగానే హాజరు నమోదు చేయండి",
  "Call them to come back": "మళ్లీ రావాలని ఫోన్ చేయండి", "Undo today's Day": "ఈ రోజు నమోదు రద్దు చేయండి: రోజు", "Why undo it?": "ఎందుకు రద్దు చేస్తున్నారు?", "Reason": "కారణం",
  "Reason (optional)": "కారణం (ఐచ్ఛికం)", "Undo Day": "రోజు రద్దు చేయండి", "Correct Day": "రోజు సరిదిద్దండి", "Record correction": "సవరణ నమోదు చేయండి", "Correction recorded.": "సవరణ నమోదైంది.",
  "The original entry stays in history, marked as corrected. It no longer counts.": "అసలు నమోదు చరిత్రలో 'సరిదిద్దబడింది' అని ఉంటుంది. అది లెక్కలోకి రాదు.",
  "Customers who finished all 3 trial days, ready to join CVC. Membership starts on or after the day the trial ended, and no more than 7 days back.": "3 ట్రయల్ రోజులూ పూర్తి చేసి CVCలో చేరడానికి సిద్ధంగా ఉన్న కస్టమర్లు. సభ్యత్వం ట్రయల్ ముగిసిన రోజు లేదా తర్వాత మొదలవుతుంది, 7 రోజుల కంటే వెనక్కి కాదు.",
  "2 · Membership start date": "2 · సభ్యత్వం ప్రారంభ తేదీ", "Choose a customer first.": "ముందుగా కస్టమర్‌ను ఎంచుకోండి.", "Selected": "ఎంచుకున్నారు",
  "Nobody has finished a trial and is waiting to join.": "ట్రయల్ పూర్తి చేసి చేరడానికి ఎదురుచూస్తున్నవారు ఎవరూ లేరు.", "See trials": "ట్రయల్స్ చూడండి", "Later": "తర్వాత",
  "Give them their CVC coupon now so they can invite a friend.": "స్నేహితుడిని ఆహ్వానించడానికి వారికి ఇప్పుడే CVC కూపన్ ఇవ్వండి.", "Issue CVC coupon": "CVC కూపన్ ఇవ్వండి", "joined CVC.": "CVCలో చేరారు.",
  "Mark each CVC member's checkup for the week. After the checkup you can give them a Weekly Results coupon in one tap.": "ప్రతి CVC సభ్యుడి వారపు చెకప్ నమోదు చేయండి. చెకప్ తర్వాత ఒక్క ట్యాప్‌లో వారపు ఫలితాల కూపన్ ఇవ్వవచ్చు.",
  "✓ Checkup done": "✓ చెకప్ పూర్తి", "add weight/waist": "బరువు/నడుము జోడించండి", "Issue weekly coupon": "వారపు కూపన్ ఇవ్వండి", "Coupon given": "కూపన్ ఇచ్చారు",
  "Owner approves the coupon": "కూపన్‌ను ఓనర్ ఆమోదిస్తారు", "Earlier weeks": "గత వారాలు", "None yet.": "ఇంకా ఏమీ లేవు.", "No CVC members yet.": "ఇంకా CVC సభ్యులు లేరు.",
  "Optional. Leave blank to just mark the checkup done.": "ఐచ్ఛికం. చెకప్ పూర్తి అని మాత్రమే నమోదు చేయడానికి ఖాళీగా వదిలేయండి.", "Mark checkup done": "చెకప్ పూర్తి అని నమోదు చేయండి",
  "Weight (kg)": "బరువు (కిలో)", "Waist (in)": "నడుము (అంగుళాలు)", "Checked": "చెక్ చేశారు", "✓ Checked": "✓ చెక్ చేశారు",
  // coaches
  "+ Add coach": "+ కోచ్‌ను జోడించండి", "Add coach": "కోచ్‌ను జోడించండి", "New coach": "కొత్త కోచ్", "Edit coach": "కోచ్ వివరాలు మార్చండి", "Coach saved.": "కోచ్ సేవ్ అయ్యారు.",
  "Coach name": "కోచ్ పేరు", "Herbalife ID": "హెర్బాలైఫ్ ID", "Upline": "అప్‌లైన్", "Upline name": "అప్‌లైన్ పేరు", "Upline mobile": "అప్‌లైన్ మొబైల్", "Upline Herbalife ID": "అప్‌లైన్ హెర్బాలైఫ్ ID",
  "Upline / sponsor": "అప్‌లైన్ / స్పాన్సర్", "Head coach · Owner": "హెడ్ కోచ్ · ఓనర్", "Head coach and coaches": "హెడ్ కోచ్, కోచ్‌లు", "Active": "యాక్టివ్", "Inactive": "ఇన్‌యాక్టివ్",
  "Mark inactive": "ఇన్‌యాక్టివ్ చేయండి", "Mark active": "యాక్టివ్ చేయండి", "No coaches yet.": "ఇంకా కోచ్‌లు లేరు.", "No coaches match": "సరిపోయే కోచ్‌లు లేరు",
  "View only. The Club Owner adds and edits coaches.": "చూడటానికి మాత్రమే. కోచ్‌లను క్లబ్ ఓనర్ జోడిస్తారు, మారుస్తారు.", "Follows the Owner's login": "ఓనర్ లాగిన్ ప్రకారం", "Coach from profile:": "ప్రొఫైల్ నుండి కోచ్:",
  "No active coaches. Add one under Coaches first.": "యాక్టివ్ కోచ్‌లు లేరు. ముందుగా కోచ్‌లలో ఒకరిని జోడించండి.", "Not assigned": "కేటాయించలేదు", "No coach yet": "ఇంకా కోచ్ లేరు",
  "Most coupons issued": "ఎక్కువ కూపన్లు ఇచ్చినవారు", "Most CVC first": "ఎక్కువ CVC ముందు", "Trials": "ట్రయల్స్", "Trial": "ట్రయల్",
  // referrals & trees
  "Coupon number, holder or friend": "కూపన్ నంబర్, హోల్డర్ లేదా స్నేహితుడు", "Who referred whom": "ఎవరు ఎవరిని రెఫర్ చేశారు", "Who referred whom, and the coupon each friend brought.": "ఎవరు ఎవరిని రెఫర్ చేశారు, ప్రతి స్నేహితుడు తెచ్చిన కూపన్.",
  "Follow each friend from Day 1 and Day 2 to trial and CVC": "ప్రతి స్నేహితుడిని 1వ, 2వ రోజు నుండి ట్రయల్, CVC వరకు అనుసరించండి", "Share tree on WhatsApp": "ట్రీని వాట్సాప్‌లో పంపండి",
  "No referrals yet. Trees appear once friends visit with coupons.": "ఇంకా రెఫరల్స్ లేవు. స్నేహితులు కూపన్లతో వచ్చాక ట్రీలు కనిపిస్తాయి.", "Started the chain": "చైన్ ప్రారంభించారు", "Deepest generation": "లోతైన తరం",
  "converted": "మారారు", "Converted": "మారారు", "Converted (Day 2, trial or CVC)": "మారారు (2వ రోజు, ట్రయల్ లేదా CVC)",
  // dashboard
  "To finish setting up": "సెటప్ పూర్తి చేయడానికి", "Open club": "క్లబ్ తెరవండి", "Add owner": "ఓనర్‌ను జోడించండి", "Allocate": "కేటాయించండి",
  "No Club Owner login yet": "ఇంకా క్లబ్ ఓనర్ లాగిన్ లేదు", "No wellness coaches yet": "ఇంకా వెల్‌నెస్ కోచ్‌లు లేరు", "No coupon numbers yet. The Super Admin allocates a range": "ఇంకా కూపన్ నంబర్లు లేవు. సూపర్ అడ్మిన్ రేంజ్ కేటాయిస్తారు",
  "Nothing waiting. Day 2 visits, trial attendance, weekly check-ups and expiring coupons will show up here.": "ఎదురుచూస్తున్నది ఏమీ లేదు. 2వ రోజు సందర్శనలు, ట్రయల్ హాజరు, వారపు చెకప్‌లు, గడువు ముగుస్తున్న కూపన్లు ఇక్కడ కనిపిస్తాయి.",
  "Open": "తెరవండి", "Convert": "మార్చండి", "Record": "నమోదు", "See": "చూడండి", "and": "మరియు", "Completed the 3-day trial": "3 రోజుల ట్రయల్ పూర్తి చేశారు",
  "Issued, but no friend has visited yet": "ఇచ్చారు, కానీ ఇంకా ఏ స్నేహితుడూ రాలేదు", "ready for CVC": "CVCకి సిద్ధం", "Day 2 due": "2వ రోజు రావాలి",
  "Coupons issued": "ఇచ్చిన కూపన్లు", "Friends visited": "వచ్చిన స్నేహితులు", "Day 1 redeemed": "1వ రోజు వాడారు", "Day 2 redeemed": "2వ రోజు వాడారు", "Started a trial": "ట్రయల్ ప్రారంభించారు",
  "Completed the trial": "ట్రయల్ పూర్తి చేశారు", "Completed Day 2": "2వ రోజు పూర్తి చేశారు", "Trials started": "ప్రారంభించిన ట్రయల్స్", "CVC conversions": "CVC మార్పులు",
  "Follows the coupons issued in this period. Each % is the share of the step before.": "ఈ కాలంలో ఇచ్చిన కూపన్లను అనుసరిస్తుంది. ప్రతి % ముందు దశలో వాటా.",
  "coupons": "కూపన్లు", "friends": "స్నేహితులు", "of coupons became": "కూపన్లలో", "a CVC member": "CVC సభ్యులయ్యారు", "No earlier data": "గత డేటా లేదు", "vs previous": "గత దానితో పోలిస్తే",
  "Coupon stock": "కూపన్ స్టాక్", "Healthy": "బాగుంది", "Running low": "తక్కువగా ఉంది", "Empty": "ఖాళీ", "coupons left": "కూపన్లు మిగిలాయి", "2 wks": "2 వారాలు", "60+ days": "60+ రోజులు",
  "Club activity": "క్లబ్ యాక్టివిటీ", "Network activity": "నెట్‌వర్క్ యాక్టివిటీ", "Less": "తక్కువ", "No activity yet": "ఇంకా యాక్టివిటీ లేదు",
  "Coupons issued, friends registered, Day 1 / Day 2 visits and trial days marked.": "ఇచ్చిన కూపన్లు, నమోదైన స్నేహితులు, 1వ / 2వ రోజు సందర్శనలు, నమోదైన ట్రయల్ రోజులు.",
  "Top inviters": "ఎక్కువ ఆహ్వానించినవారు", "friends who came": "వచ్చిన స్నేహితులు", "went on to a trial or CVC": "ట్రయల్ లేదా CVCకి వెళ్లారు",
  "No friends have visited in this period yet.": "ఈ కాలంలో ఇంకా స్నేహితులు రాలేదు.", "CVC": "CVC", "Needs attention": "శ్రద్ధ అవసరం", "All clear.": "అంతా బాగుంది.",
  "No club needs your attention right now.": "ప్రస్తుతం ఏ క్లబ్‌కూ మీ శ్రద్ధ అవసరం లేదు.", "Club leaderboard": "క్లబ్ లీడర్‌బోర్డ్", "Ranked by trial → CVC conversion": "ట్రయల్ → CVC మార్పు ఆధారంగా ర్యాంక్",
  "Conversion": "మార్పు శాతం", "Stock": "స్టాక్", "Show top 8": "టాప్ 8 చూపించండి", "Coupon inventory": "కూపన్ నిల్వ", "Manage": "నిర్వహించండి", "Not allotted": "కేటాయించలేదు",
  "In club stock": "క్లబ్ స్టాక్‌లో", "Club Owner logins · 7 days": "క్లబ్ ఓనర్ లాగిన్‌లు · 7 రోజులు", "active clubs whose Owner logged in this week": "ఈ వారం ఓనర్ లాగిన్ అయిన క్లబ్‌లు",
  "Referral flow ·": "రెఫరల్ ప్రవాహం ·", "Day 1": "1వ రోజు", "Day 2": "2వ రోజు", "Day 3": "3వ రోజు", "Day": "రోజు",
  // install / offline / update
  "Install Shreyas Training System": "శ్రేయస్ ట్రైనింగ్ సిస్టమ్ ఇన్‌స్టాల్ చేయండి", "Shreyas Training System": "శ్రేయస్ ట్రైనింగ్ సిస్టమ్", "Opens from your home screen, full screen.": "హోమ్ స్క్రీన్ నుండి పూర్తి స్క్రీన్‌లో తెరుచుకుంటుంది.", "Install": "ఇన్‌స్టాల్",
  "A new version is ready.": "కొత్త వెర్షన్ సిద్ధంగా ఉంది.", "Finish what you're typing, then update.": "టైప్ చేస్తున్నది పూర్తి చేసి, తర్వాత అప్‌డేట్ చేయండి.", "Update now": "ఇప్పుడే అప్‌డేట్ చేయండి",
  "You're offline": "మీరు ఆఫ్‌లైన్‌లో ఉన్నారు", "You're offline. Nothing can be saved until the connection is back.": "మీరు ఆఫ్‌లైన్‌లో ఉన్నారు. కనెక్షన్ వచ్చే వరకు ఏదీ సేవ్ కాదు.", "Try again": "మళ్లీ ప్రయత్నించండి",
  "Shreyas Training System needs the internet to show live coupon and customer data. You're still logged in, and it will open by itself when the connection is back.": "లైవ్ కూపన్, కస్టమర్ డేటా చూపడానికి ఇంటర్నెట్ అవసరం. మీరు ఇంకా లాగిన్‌లోనే ఉన్నారు, కనెక్షన్ రాగానే యాప్ దానంతట అదే తెరుచుకుంటుంది.",
  "Open this page in": "ఈ పేజీని తెరవండి:", "Tap the": "నొక్కండి:", "Share": "షేర్", "button": "బటన్", "at the bottom of the screen.": "(స్క్రీన్ కింద ఉంటుంది).", "Scroll down and tap": "కిందకు స్క్రోల్ చేసి నొక్కండి:",
  "Add to Home Screen": "హోమ్ స్క్రీన్‌కు జోడించండి", ", then": ", తర్వాత", "Add": "జోడించండి", "Got it": "సరే",
  "Shreyas Training System then opens full screen from its own icon, like any other app.": "తర్వాత శ్రేయస్ ట్రైనింగ్ సిస్టమ్ ఇతర యాప్‌ల లాగే తన ఐకాన్ నుండి పూర్తి స్క్రీన్‌లో తెరుచుకుంటుంది.",
  // generic
  "Loading…": "లోడ్ అవుతోంది…", "Something went wrong. Please try again.": "ఏదో తప్పు జరిగింది. మళ్లీ ప్రయత్నించండి.", "No internet connection. Check your connection and try again.": "ఇంటర్నెట్ కనెక్షన్ లేదు. కనెక్షన్ చూసి మళ్లీ ప్రయత్నించండి.",
  "The server had a problem. Please try again in a minute.": "సర్వర్‌లో సమస్య. ఒక నిమిషం తర్వాత మళ్లీ ప్రయత్నించండి.", "Please log in again.": "దయచేసి మళ్లీ లాగిన్ అవ్వండి.",
  "Nothing here yet.": "ఇక్కడ ఇంకా ఏమీ లేదు.", "Nothing to do right now.": "ప్రస్తుతం చేయాల్సింది ఏమీ లేదు.", "Status": "స్థితి", "Batch": "బ్యాచ్", "All batches": "అన్ని బ్యాచ్‌లు",
  "All clubs": "అన్ని క్లబ్‌లు", "Good": "బాగుంది", "Action": "చర్య", "more": "మరిన్ని", "joined": "చేరారు", "Available": "అందుబాటులో ఉంది",
};

// Patterns for phrases that include a name, a number or a date. $1, $2 … are kept as they are.
const P = [
  [/^Enter all 10 digits \((\d+) of 10 typed\)\.$/, "మొత్తం 10 అంకెలు నమోదు చేయండి ($1/10 టైప్ చేశారు)."],
  [/^At least 8 characters \((\d+) typed\)\.$/, "కనీసం 8 అక్షరాలు ($1 టైప్ చేశారు)."],
  [/^Should be between ([\d.]+) and ([\d.]+)\.$/, "$1 మరియు $2 మధ్య ఉండాలి."],
  [/^(.+) is required\.$/, (m, a) => `${tr(a)} తప్పనిసరి.`],
  [/^(.+) can't have numbers\.$/, (m, a) => `${tr(a)}లో అంకెలు ఉండకూడదు.`],
  [/^(.+) can only have letters \(and \. ' -\)\.$/, (m, a) => `${tr(a)}లో అక్షరాలు మాత్రమే ఉండాలి.`],
  [/^(.+) needs at least 2 letters\.$/, (m, a) => `${tr(a)}లో కనీసం 2 అక్షరాలు ఉండాలి.`],
  [/^(.+) should be 4 to 20 letters and numbers, e\.g\. (\w+)\.$/, (m, a, b) => `${tr(a)} 4 నుండి 20 అక్షరాలు, అంకెలు ఉండాలి, ఉదా. ${b}.`],
  [/^Day (\d)$/, "$1వ రోజు"], [/^Day (\d) due today$/, "$1వ రోజు ఈ రోజు రావాలి"], [/^Day (\d) tomorrow$/, "$1వ రోజు రేపు"], [/^Day (\d) done$/, "$1వ రోజు పూర్తి"],
  [/^Day (\d) done today$/, "$1వ రోజు ఈ రోజు పూర్తి"], [/^Mark Day (\d)$/, "$1వ రోజు నమోదు చేయండి"], [/^Mark Day (\d) attended$/, "$1వ రోజు హాజరు నమోదు చేయండి"],
  [/^Record Day (\d)$/, "$1వ రోజు నమోదు చేయండి"], [/^Day (\d) on (.+)$/, "$1వ రోజు: $2"], [/^Day (\d) (\d{1,2} \w{3}(?: \d{4})?)$/, "$1వ రోజు $2"],
  [/^Missed$/, "మిస్ అయ్యారు"], [/^last visit (.+)$/, "చివరి సందర్శన $1"], [/^(\d+) days ago$/, "$1 రోజుల క్రితం"],
  [/^about (\d+) days at this pace$/, "ఈ వేగంతో సుమారు $1 రోజులు"], [/^Coupon (.+)$/, "కూపన్ $1"], [/^coupon (.+)$/, "కూపన్ $1"],
  [/^Week of (.+)$/, "$1 వారం"], [/^This week \(from (.+)\)$/, "ఈ వారం ($1 నుండి)"], [/^(\d+) of (\d+) done$/, "$2లో $1 పూర్తి"],
  [/^Busiest on (.+)$/, (m, d) => "ఎక్కువ రద్దీ: " + (T[d] || d)], [/^Show all (\d+) clubs$/, "అన్ని $1 క్లబ్‌లు చూపించండి"], [/^(\d+) clubs$/, "$1 క్లబ్‌లు"],
  [/^(\d+) coupons? expire this week$/, "ఈ వారం $1 కూపన్ల గడువు ముగుస్తుంది"], [/^(\d+) weekly check-ups? due$/, "$1 వారపు చెకప్‌లు ఉన్నాయి"],
  [/^and (\d+) more$/, "మరో $1"], [/^(\d+) more still in a trial\.$/, "మరో $1 మంది ఇంకా ట్రయల్‌లో ఉన్నారు."],
  [/^Issue coupon (.+)$/, "కూపన్ $1 ఇవ్వండి"], [/^Give (.+) to (.+)$/, "$1 ను $2 కు ఇవ్వండి"], [/^Give a (.+) coupon$/, (m, l) => (T[l] || l) + " కూపన్ ఇవ్వండి"],
  [/^Convert (.+) to CVC$/, "$1 ను CVCకి మార్చండి"], [/^Pause (.+)\?$/, "$1 నిలిపివేయాలా?"], [/^Generation (\d+)$/, "$1వ తరం"],
  [/^Day (\d) can be marked tomorrow$/, "$1వ రోజు రేపు నమోదు చేయవచ్చు"], [/^Day 2 opens (.+)$/, "2వ రోజు $1 నుండి"], [/^Valid till (.+)$/, "చెల్లుబాటు: $1"], [/^valid until (.+)$/, "చెల్లుబాటు: $1"],
  [/^(.+) is now a CVC member\.$/, "$1 ఇప్పుడు CVC సభ్యుడు."], [/^(.+) added\.$/, "$1 జోడించబడ్డారు."], [/^(.+) added to the coach list\.$/, "$1 కోచ్ జాబితాలో చేరారు."],
  [/^Check-?up done for (.+?)\.(.*)$/, "$1 చెకప్ పూర్తయింది."], [/^Checkup · (.+)$/, "చెకప్ · $1"],
  [/^Day (\d) marked for (.+)\.$/, "$2 కు $1వ రోజు నమోదైంది."], [/^Day (\d) recorded for (.+)\.$/, "$2 కు $1వ రోజు నమోదైంది."], [/^Day (\d) unmarked\.$/, "$1వ రోజు నమోదు రద్దైంది."],
  [/^3-day trial started for (.+)\.$/, "$1 కు 3 రోజుల ట్రయల్ ప్రారంభమైంది."], [/^(.+) completed the 3-day trial\.$/, "$1 3 రోజుల ట్రయల్ పూర్తి చేశారు."],
  [/^Day 2 recorded\. (.+) completed both visits\.$/, "2వ రోజు నమోదైంది. $1 రెండు సందర్శనలూ పూర్తి చేశారు."], [/^Welcome, (.+)! Day 1 recorded\.$/, "స్వాగతం, $1! 1వ రోజు నమోదైంది."],
  [/^Given to (.+) on (.+?)(\. Expired on (.+)\.)?$/, (m, a, b, c, e) => `${a} కు ${b} న ఇచ్చారు` + (e ? `. గడువు ${e} న ముగిసింది.` : "")],
  [/^Already used: (.+) came with this coupon\.$/, "ఇప్పటికే వాడారు: $1 ఈ కూపన్‌తో వచ్చారు."], [/^This coupon expired on (.+)$/, "ఈ కూపన్ గడువు $1 న ముగిసింది"],
  [/^#(\d+) isn't one of this club's coupons\.$/, "#$1 ఈ క్లబ్ కూపన్ కాదు."], [/^Got coupon (.+)$/, "కూపన్ $1 అందుకున్నారు"], [/^Came with (.+)'s coupon (.+)$/, "$1 కూపన్ $2 తో వచ్చారు"],
  [/^Brought (.+) from (.+)$/, "$2 నుండి $1 తెచ్చారు"], [/^Friend's visit$/, "స్నేహితుడి సందర్శన"], [/^(.+) · Head coach \(default\)$/, "$1 · హెడ్ కోచ్ (డిఫాల్ట్)"],
  [/^(\d+) issued in the last 30 days(.*)$/, (m, n, rest) => `గత 30 రోజుల్లో ${n} ఇచ్చారు` + rest.replace(/ · valid (.+) days after issue/, " · ఇచ్చిన తర్వాత $1 రోజులు చెల్లుతుంది")],
  [/^(\d+) club(s?) running low on coupons$/, "$1 క్లబ్‌లలో కూపన్లు తక్కువగా ఉన్నాయి"], [/^(\d+) club(s?) quiet for 7\+ days$/, "$1 క్లబ్‌లు 7+ రోజులుగా నిశ్శబ్దంగా ఉన్నాయి"],
  [/^(\d+) club(s?) not started$/, "$1 క్లబ్‌లు ఇంకా ప్రారంభం కాలేదు"], [/^(\d+) out of coupons(.*)$/, "$1 క్లబ్‌లలో కూపన్లు అయిపోయాయి$2"],
  [/^(\d+) left$/, "$1 మిగిలాయి"], [/^(\d+) joined$/, "$1 చేరారు"], [/^(.+) hasn't logged in yet\. Share their login, or reset it from the club page$/, "$1 ఇంకా లాగిన్ కాలేదు. వారి లాగిన్ పంపండి, లేదా క్లబ్ పేజీ నుండి రీసెట్ చేయండి"],
  [/^printed in (\d+) batch(es)?$/, "$1 బ్యాచ్‌లలో ముద్రించారు"], [/^No customer matches “(.+)”\.$/, "“$1” కు సరిపోయే కస్టమర్ లేరు."], [/^Nothing matches "(.+)"$/, "\"$1\" కు సరిపోయేది లేదు"],
  [/^(.+)'s trial ended (.+), so CVC can start from (.+)\.$/, "$1 ట్రయల్ $2 న ముగిసింది, కాబట్టి CVC $3 నుండి ప్రారంభించవచ్చు."], [/^trial ended (.+)$/, "ట్రయల్ ముగిసింది $1"],
  [/^1 · Ready to join \((\d+)\)$/, "1 · చేరడానికి సిద్ధం ($1)"], [/^(\d+) kg$/, "$1 కిలో"], [/^(\d+(?:\.\d)?) in$/, "$1 అంగుళాలు"],
];

// Translate one piece of text, keeping its surrounding spaces. Phrases joined with " · " are translated part by part.
function tr(text) {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  const core = m[2];
  if (!core || !/[A-Za-z]/.test(core)) return text;
  const out = whole(core);
  return out == null ? text : m[1] + out + m[3];
}
function whole(core) {
  if (Object.prototype.hasOwnProperty.call(T, core)) return T[core];
  // "· about 33 days" / "customers ·" → translate the words, keep the dot
  const lead = /^·\s+/.exec(core), trail = /\s+·$/.exec(core);
  if (lead || trail) {
    const mid = core.slice(lead ? lead[0].length : 0, trail ? core.length - trail[0].length : core.length);
    const t = whole(mid);
    return t == null ? null : (lead ? lead[0] : "") + t + (trail ? trail[0] : "");
  }
  if (core.includes(" · ")) {
    const parts = core.split(" · ");
    const done = parts.map((p) => one(p));
    return done.some((x) => x != null) ? parts.map((p, i) => done[i] ?? p).join(" · ") : null;
  }
  return one(core);
}
function one(s) {
  if (Object.prototype.hasOwnProperty.call(T, s)) return T[s];
  for (const [re, rep] of P) {
    const mm = re.exec(s);
    if (mm) return typeof rep === "function" ? rep(...mm) : s.replace(re, rep);
  }
  return null;
}

// ---------------------------------------------------------------------------------------------- DOM translator
const ATTRS = ["placeholder", "aria-label", "title"];
const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "CODE", "PRE"]);
const done = new WeakMap();   // text node -> the Telugu we wrote (so our own edits don't loop)

function skip(el) { return !el || SKIP.has(el.nodeName) || (el.closest && el.closest(".notr,[contenteditable]")); }
function doText(n) {
  if (done.get(n) === n.nodeValue || skip(n.parentElement)) return;
  const v = tr(n.nodeValue);
  if (v !== n.nodeValue) { n.nodeValue = v; done.set(n, v); }
}
function doAttrs(el) {
  if (el.nodeType !== 1 || (el.closest && el.closest(".notr"))) return;
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v && el.dataset["te" + a.replace("-", "")] !== v) {
      const t = tr(v);
      if (t !== v) { el.setAttribute(a, t); el.dataset["te" + a.replace("-", "")] = t; }
    }
  }
}
function walk(root) {
  if (root.nodeType === 3) return doText(root);
  if (root.nodeType !== 1 || skip(root)) return;
  doAttrs(root);
  root.querySelectorAll && root.querySelectorAll("[placeholder],[aria-label],[title]").forEach(doAttrs);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n; while ((n = w.nextNode())) doText(n);
}

export function startI18n() {
  if (getLang() !== "te") return;
  document.documentElement.lang = "te";
  document.documentElement.classList.add("lang-te");
  // Telugu font is bundled with the app (loaded only for Telugu, works offline once cached)
  import("@fontsource/noto-sans-telugu/400.css"); import("@fontsource/noto-sans-telugu/500.css"); import("@fontsource/noto-sans-telugu/600.css");
  const run = () => {
    walk(document.body);
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "characterData") doText(m.target);
        else if (m.type === "attributes") doAttrs(m.target);
        else m.addedNodes.forEach(walk);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", run) : run();
}

// a translator for strings built in code (e.g. WhatsApp messages stay English on purpose)
export const t = (s) => (getLang() === "te" ? tr(s) : s);
