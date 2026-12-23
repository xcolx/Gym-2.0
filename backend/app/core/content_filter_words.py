"""
The words of the content filter (core.content_filter) per language of the apps. All languages are checked in every text,
whatever the language of the user, so an entry must not be an ordinary word in ANY of them. That's why some obvious
candidates are missing or only listed as a phrase: "retard" (French: delay), "Pute" (German: turkey, French: whore),
"Kike" (Spanish nickname), "con" (Spanish: with), "bite" (English), "molest*" (Spanish: to bother), "trainee" (French:
slut) and, in a gym app, "jerk off" or "hang yourself". tests/test_content_filter.py has such sentences.

The entries are lowercase without accents ("ß" is "ss", "أ" is "ا"), only letters of one script and spaces. "word*"
matches any ending, a single letter also matches repeated ones ("poufiasse" also matches "pouffiasse"), and a space
matches anything that isn't a letter. To add a language, add its key to MESSAGE_WORDS and USERNAME_WORDS (the tests
check that none is missing).

The Arabic entries are written with "ه" and "ي" instead of "ة" and "ى", and also match with "and" ("و") and the article
("ال") in front of the first word. Usernames only have Latin letters and Arabic is often typed with them in chats, so
the common words are listed in that spelling too. Left out are "نيك" (the name Nick), "زبر" (iron plates), "قضيب" (bar)
and "nayak" (an Indian surname).
"""

# Slurs, sexual content, harassment and hate, rejected in group chat messages, usernames and group names. Ordinary swearing is not
# listed here but in USERNAME_WORDS.
MESSAGE_WORDS: dict[str, list[str]] = {
    "en": [
        # slurs
        "nigger*", "nigga*", "niglet*", "sandnigger*", "faggot*", "fag", "fags", "retarded",
        "you retard", "u retard", "ur a retard", "re a retard", "fucking retard*", "stupid retard*", "dumb retard*",
        "tranny", "trannies", "shemale*", "chink*", "ching chong", "gook", "gooks", "spic", "spics", "beaner", "beaners",
        "kikes", "you kike", "fucking kike", "dirty kike", "filthy kike", "wetback*", "coon", "coons", "jigaboo*",
        "porch monkey*", "raghead*", "towelhead*", "camel jockey*", "paki", "pakis", "golliwog*", "mongoloid*",
        # sexual content
        "porn*", "blowjob*", "blow job*", "handjob*", "hand job*", "footjob*", "rimjob*", "rim job*", "titjob*",
        "titfuck*", "cumshot*", "cumslut*", "cumdump*", "creampie*", "deepthroat*", "gangbang*", "gang bang*",
        "bukkake*", "dildo*", "buttplug*", "butt plug*", "masturb*", "fellatio*", "cunniling*", "hentai*", "nudes",
        "nude pic*", "naked pic*", "dickpic*", "dick pic*", "sextape*", "sex tape*", "sexting", "sexcam*", "camgirl*",
        "suck my dick", "suck my cock", "whore*", "slut*", "cocksucker*",
        # sexual violence and abuse
        "rape", "raped", "rapes", "raping", "rapist*", "gangrape*", "pedophil*", "paedophil*", "jailbait*", "lolicon*",
        "incest*", "zoophil*",
        # harassment and hate
        "cunt*", "kys", "kill yourself", "killyourself", "kill urself", "kill your self", "neck yourself",
        "slit your wrists", "drink bleach", "hitler*", "heil hitler", "sieg heil", "siegheil", "white power",
        "gas the jews", "kill all jews", "death to jews", "kill all muslims",
    ],
    "de": [
        # slurs
        "neger*", "schwuchtel*", "kampflesbe*", "kanake*", "kanacke*", "spast*", "missgeburt*", "mongo du", "du mongo",
        "schlitzauge*", "kameltreiber*", "kummelturk*", "kuemmeltuerk*", "zigeunerpack", "judensau*", "judenschwein*",
        "drecksjude*", "dreckskanake*", "drecksneger*", "polacke", "polacken", "untermensch*",
        # sexual content
        "hure*", "hurensohn*", "hurensoehn*", "hurentochter*", "nuttensohn*", "nutte", "nutten", "schlampe*",
        "fotze*", "drecksfotze*", "dreckshure*", "arschficker*", "mutterficker*", "ziegenficker*", "schwanzlutscher*",
        "lutsch meinen schwanz", "nacktbild*", "nacktfoto*",
        # sexual violence and abuse
        "vergewaltig*", "kinderficker*", "kinderporn*", "kinderschander*", "kinderschaender*", "padophil*", "padofil*",
        "inzest*",
        # harassment and hate
        "wichser*", "wixer*", "bring dich um", "bringt euch um", "tote dich", "toete dich", "erhang dich",
        "erhaeng dich", "geh sterben", "juden raus", "auslander raus", "auslaender raus", "juden vergasen",
        "arbeit macht frei",
    ],
    "es": [
        # slurs
        "maricon", "maricones", "mariconazo*", "sudaca*", "negrata*", "bollera*", "travelo", "travelos", "mogolico*",
        "mongolo", "mongolos", "mongolito*", "retrasado mental", "retrasada mental", "eres retrasado", "eres retrasada",
        "eres subnormal", "puto subnormal", "puta subnormal", "moro de mierda", "moros de mierda", "negro de mierda",
        "negros de mierda", "judio de mierda", "judios de mierda", "indio de mierda",
        # sexual content
        "hijo de puta", "hija de puta", "hijos de puta", "hijas de puta", "hijo de perra", "hijoputa*", "hijueputa*",
        "eres una puta", "eres muy puta", "puta barata", "sos una puta", "putita", "putitas", "eres una zorra", "ramera",
        "rameras", "chupapolla*", "comepolla*", "soplapolla*", "chupame la polla", "chupame la verga", "chupa mi polla",
        "chupa mi verga", "comeme la polla", "felacion*", "sodomi*", "fotos desnuda", "fotos desnudo",
        # sexual violence and abuse
        "violador", "violadora", "violadores", "violarte", "violarla", "violarlas", "te violo", "pedofil*",
        # harassment and hate
        "matate", "suicidate", "quitate la vida", "ojala te mueras", "pegate un tiro", "muerte a los judios",
        "muerte a los moros",
    ],
    "fr": [
        # slurs
        "negre", "negres", "negresse*", "negro de merde", "bougnoul*", "bicot", "bicots", "youpin*", "youtre*",
        "chinetoque*", "niakoue*", "niakwe*", "bamboula*", "sale arabe*", "sale juif*", "sale juive*", "sale noir*",
        "sale pede*", "pede", "tarlouze*", "tantouze*", "tafiole*", "fiotte*", "gouine*", "attarde mental",
        "attardes mentaux", "sale mongol*",
        # sexual content
        "fils de pute*", "fille de pute", "sale pute*", "petite pute*", "espece de pute*", "salope", "salopes", "petasse*",
        "poufiasse*", "encule*", "suce ma bite", "suce moi", "suceuse*", "branlette*", "partouze*", "photos nues",
        "photo nue",
        # sexual violence and abuse
        "viol", "viols", "violeur*", "violeuse*", "te violer", "la violer", "pedoporn*",
        # harassment and hate
        "nique ta mere", "nique ta race", "nique tes morts", "nique sa mere", "suicide toi", "tue toi", "va te tuer",
        "va te pendre", "va mourir", "mort aux juifs", "mort aux arabes", "mort aux noirs",
    ],
    "ar": [
        # slurs
        "يا خول", "خولات", "منيوك", "منيوكه", "منايك", "مخنث", "مخنثين", "خنيث", "لوطي", "لوطيين", "زنجي قذر",
        "عبد اسود", "يا منغولي", "يا معاق", "متخلف عقليا", "متخلفه عقليا", "يهودي قذر", "عربي قذر", "مسلم قذر",
        "ya khawal",
        # sexual content
        "شرموط*", "شراميط", "قحبه", "قحبات", "قحاب", "عاهره", "عاهرات", "مومس", "مومسات", "متناك", "متناكه", "ممحونه",
        "كس ام", "كس امك", "كسمك", "كس امه", "كس اختك", "كسختك", "نيك امك", "نيك اختك", "انيك امك", "انيكك", "انيكها",
        "نيكني", "مص زبي", "مصي زبي", "مص زبري", "مصي زبري", "سكس", "بورنو", "اباحي", "اباحيه", "صور عاريه", "نودز",
        "جنس فموي", "استمناء", "عاده سريه", "عاده السريه", "ابن زنا", "ابن الزنا", "sharmuta*", "sharmouta*",
        "sharmoota*", "charmouta*", "kosomak*", "kos omak", "kusomak*", "kahba", "qahba", "nikomak",
        "nik omak", "nik mok",
        # sexual violence and abuse
        "اغتصاب", "اغتصبك", "اغتصبها", "ساغتصبك", "ساغتصبها", "يغتصب", "مغتصب", "بيدوفيل*", "زنا المحارم",
        # harassment and hate
        "اقتل نفسك", "اقتلي نفسك", "اشنق نفسك", "اشنقي نفسك", "روح انتحر", "روحي انتحري", "اذهب وانتحر", "روح موت",
        "روحي موتي", "هتلر", "الموت لليهود", "الموت للعرب", "الموت للمسلمين", "الموت للشيعه", "اقتلوا اليهود",
        "اقتلوا العرب", "اقتلوا المسلمين",
    ],
}

# Swearing and sexual words that are fine in a group chat, but not in a name everyone sees. Rejected in
# usernames and group names, in addition to MESSAGE_WORDS.
USERNAME_WORDS: dict[str, list[str]] = {
    "en": [
        "fuck*", "fuk", "shit*", "bitch*", "asshole*", "arsehole*", "asshat*", "dumbass*", "jackass*", "wanker*",
        "motherf*", "bastard*", "bollocks", "bullshit*", "twat", "twats", "prick", "pricks", "dickhead*", "cockhead*",
        "douchebag*", "skank", "skanks", "retard*", "penis*", "vagina*", "pussy*", "boobs", "boobies", "tits", "titties",
        "dick", "dicks", "cock", "cocks", "ass", "arse", "anal", "anus", "cum", "cumming", "jizz*", "sex", "sexy", "clit",
        "clits", "clitoris", "schlong*", "boner", "boners", "ballsack*", "nutsack*", "horny", "orgasm*", "ejaculat*",
        "milf", "milfs", "cuck", "cucks", "cuckold*", "nazi", "nazis", "kkk",
    ],
    "de": [
        "arschloch*", "arsch", "arschgeige*", "scheiss*", "kacke", "pisser", "verpiss*", "fick", "ficken", "ficker",
        "fickt", "gefickt", "schwanz", "muschi", "titten", "wichse", "wichsen", "bumsen", "drecksau*", "hackfresse*",
        "mongo", "transen",
    ],
    "es": [
        "puta", "putas", "puto", "putos", "putero", "puton", "mierda*", "gilipolla*", "cabron*", "pendejo*", "pendeja*",
        "polla", "pollas", "pollon", "verga", "vergas", "culo", "culos", "tetas", "tetona*", "follar", "follador*",
        "joder", "chinga*", "mamada", "mamadas", "marica", "maricas", "zorra", "zorras", "subnormal*",
    ],
    "fr": [
        "putain*", "pute", "putes", "merde", "merdes", "connard*", "connasse*", "enfoire*", "salaud*", "batard", "batards",
        "nique", "niquer", "niquetamere*", "baise", "baiser", "baiseur*", "foutre", "chier", "cul", "couille*", "nichon*",
        "bordel", "lopette*", "branleur*", "sucer",
    ],
    "ar": [
        "كس", "طيز", "طياز", "زب", "زبي", "خرا", "خراء", "منيك", "ينيك", "تنيك", "نياك", "عرص", "معرص", "ديوث", "مهبل",
        "ابن الكلب", "ابن كلب", "ابن الحرام", "ابن حرام", "نازي", "نازيه", "نازيين", "ibn el kalb", "ibn kalb", "manyak",
        "manyok*",
    ],
}

# Too short or part of harmless words ("grape", "therapist", "peacock", "analysis", "spicy", "marsch", "reputation",
# "unique"), so in usernames they only match as a part of their own, separated by "_", ".", "-" or digits ("big_cock",
# not "hancock"). Entries without "*" of fewer than MIN_PART_LENGTH letters are treated like this without being listed.
MIN_PART_LENGTH = 5
WHOLE_PART_ONLY = {
    # en
    "chink*", "coons", "spics", "gooks", "pakis", "nudes", "rapes", "raped", "raping", "rapist*", "incest*", "retard*",
    "dicks", "cocks", "prick", "pricks", "twats", "clits", "boner", "boners", "horny", "skank", "skanks", "cucks", "milfs",
    "nazis", "beaner", "beaners", "kikes", "retarded", "sexting", "cumming", "titties", "orgasm*",
    # de
    "hure*", "nutte", "nutten", "arsch", "kacke", "pisser", "fickt", "gefickt", "schwanz",
    "muschi", "titten", "wichse", "wichsen", "bumsen", "mongo", "transen", "polacke", "polacken", "wixer*",
    # es
    "putas", "putos", "putero", "puton", "polla", "pollas", "pollon", "verga", "vergas", "culos", "tetas", "joder",
    "follar", "zorra", "zorras", "marica", "maricas", "mamada", "mamadas", "ramera", "rameras", "matate", "chinga*",
    "mongolo", "mongolos", "travelo", "travelos", "putita", "putitas", "te violo", "maricon", "sodomi*",
    # fr
    "negre", "negres", "bicot", "bicots", "viols", "merde", "merdes", "nique", "niquer", "baise", "baiser", "foutre",
    "chier", "putes", "batard", "batards", "bordel", "sucer", "salope", "salopes", "la violer", "te violer", "tue toi",
    "encule*", "youtre*", "fiotte*", "gouine*",
    # ar
    "kahba", "qahba", "nik mok", "manyak", "manyok*",
}

# Harmless expressions that would match without their accents, double letters or context, ignored before the words are searched. Unlike
# above these are regular expressions, matched as whole words in the lowercased text with its accents.
HARMLESS_EXPRESSIONS = [
    r"râp\w*",                          # French: grated (cheese, carrots)
    r"rape (?:a la|al)",                # Spanish: monkfish ("rape a la plancha")
    r"rapp\w*",                         # rapping, rapped (repeated letters match, so like "raping")
    r"baiss\w*",                        # French: to lower
    r"bonner\w*",                       # German: from Bonn
    r"maine[\W_]+coons?",               # the cat
    r"(?:و?ال)?سي?كس[\W_]*باك\w*",               # Arabic: six-pack
]
