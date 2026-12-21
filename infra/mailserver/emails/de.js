// The German emails, with the functions of en.js (see index.js)

// "45 Minuten", "1 Stunde", "24 Stunden". Rounds down, so the email never promises more time than the link has.
function validity(minutes) {
    if (minutes < 120 && minutes % 60 !== 0) {
        return `${minutes} ${minutes === 1 ? 'Minute' : 'Minuten'}`;
    }
    const hours = Math.floor(minutes / 60);
    return `${hours} ${hours === 1 ? 'Stunde' : 'Stunden'}`;
}

const copyLinkHint = 'Oder kopiere diesen Link in deinen Browser:';

function verification({ reason, link, validity, code }) {
    if (reason === 'email_change') {
        return {
            subject: 'Bestätige deine neue E-Mail-Adresse für Gym 2.0',
            heading: 'Bestätige deine neue E-Mail-Adresse',
            paragraphs: [
                'Du möchtest die E-Mail-Adresse deines Gym 2.0-Kontos in diese Adresse ändern. ' +
                'Bitte bestätige sie, indem du den Link unten öffnest. Bis dahin behält dein Konto seine aktuelle ' +
                'E-Mail-Adresse und du meldest dich mit dieser an.',
                `Der Link ist ${validity} gültig.`
            ],
            links: [{ label: 'E-Mail bestätigen', url: link }],
            footer: 'Wenn du die E-Mail-Adresse eines Gym 2.0-Kontos nicht geändert hast, hat vielleicht jemand ' +
                'versehentlich deine eingegeben. Du kannst diese E-Mail einfach ignorieren.'
        };
    }

    if (code) {
        return {
            subject: `${code} ist dein Bestätigungscode für Gym 2.0`,
            heading: 'Willkommen bei Gym 2.0!',
            paragraphs: [
                'Bitte bestätige deine E-Mail-Adresse, indem du diesen Code in der App eingibst:',
                { code },
                'Oder öffne stattdessen den Link unten.',
                `Der Code und der Link sind ${validity} gültig.`
            ],
            links: [{ label: 'E-Mail bestätigen', url: link }],
            footer: 'Wenn du dich nicht bei Gym 2.0 registriert hast, kannst du diese E-Mail einfach ignorieren.'
        };
    }

    return {
        subject: 'Bestätige dein Gym 2.0-Konto',
        heading: 'Willkommen bei Gym 2.0!',
        paragraphs: [
            'Bitte bestätige deine E-Mail-Adresse, indem du den Link unten öffnest.',
            `Der Link ist ${validity} gültig.`
        ],
        links: [{ label: 'E-Mail bestätigen', url: link }],
        footer: 'Wenn du dich nicht bei Gym 2.0 registriert hast, kannst du diese E-Mail einfach ignorieren.'
    };
}

function passwordReset({ link, validity, removalDate }) {
    if (removalDate) {
        return {
            subject: 'Setze das Passwort deines gelöschten Gym 2.0-Kontos zurück',
            heading: 'Setze dein Passwort zurück',
            paragraphs: [
                'Jemand möchte das Passwort deines Gym 2.0-Kontos zurücksetzen. Dieses Konto wurde gelöscht und ' +
                `wird am ${removalDate} endgültig entfernt. Das Zurücksetzen des Passworts ändert daran nichts.`,
                'Wenn du dein Konto zurückhaben möchtest, melde dich vor diesem Tag an: Die Anmeldung reaktiviert ' +
                'das Konto. Du kannst dich mit deinem alten Passwort anmelden oder mit dem Link unten ein neues ' +
                'festlegen und dich damit anmelden.',
                `Der Link ist ${validity} gültig.`
            ],
            links: [{ label: 'Passwort zurücksetzen', url: link }],
            footer: 'Wenn du das nicht angefordert hast, kannst du diese E-Mail einfach ignorieren. Dein Konto ' +
                'bleibt gelöscht und dein Passwort bleibt gleich.'
        };
    }

    return {
        subject: 'Setze dein Gym 2.0-Passwort zurück',
        heading: 'Setze dein Passwort zurück',
        paragraphs: [
            'Jemand möchte das Passwort deines Gym 2.0-Kontos zurücksetzen. Öffne den Link unten, um ein neues ' +
            'Passwort festzulegen.',
            `Der Link ist ${validity} gültig.`
        ],
        links: [{ label: 'Passwort zurücksetzen', url: link }],
        footer: 'Wenn du das nicht angefordert hast, kannst du diese E-Mail einfach ignorieren. Dein Passwort ' +
            'bleibt gleich.'
    };
}

const SIGNUP_ATTEMPT_FOOTER = 'Wenn du nicht versucht hast, dich zu registrieren, hat vielleicht jemand ' +
    'versehentlich deine E-Mail-Adresse eingegeben. Du kannst diese E-Mail einfach ignorieren, es wurde nichts ' +
    'geändert.';

function accountNotice({ notice, loginUrl, resetLink, validity, removalDate }) {
    if (notice === 'signup_registered') {
        return {
            subject: 'Du hast schon ein Gym 2.0-Konto',
            heading: 'Diese E-Mail-Adresse hat schon ein Konto',
            paragraphs: [
                'Jemand hat versucht, sich mit deiner E-Mail-Adresse bei Gym 2.0 zu registrieren, die schon ein ' +
                'Konto hat. Es wurde kein neues Konto erstellt.',
                resetLink
                    ? 'Wenn du das warst, melde dich stattdessen an. Wenn du dein Passwort vergessen hast, kannst du ' +
                        `mit dem zweiten Link ein neues festlegen, er ist ${validity} gültig.`
                    : 'Wenn du das warst, melde dich stattdessen an.'
            ],
            links: [
                { label: 'Anmelden', url: loginUrl },
                ...(resetLink ? [{ label: 'Passwort zurücksetzen', url: resetLink }] : [])
            ],
            footer: SIGNUP_ATTEMPT_FOOTER
        };
    }

    if (notice === 'signup_deleted') {
        return {
            subject: 'Dein gelöschtes Gym 2.0-Konto kann reaktiviert werden',
            heading: 'Diese E-Mail-Adresse hat ein gelöschtes Konto',
            paragraphs: [
                'Jemand hat versucht, sich mit deiner E-Mail-Adresse bei Gym 2.0 zu registrieren. Es gibt schon ein ' +
                'Konto mit dieser Adresse, das gelöscht wurde' +
                (removalDate ? ` und am ${removalDate} endgültig entfernt wird.` : '.') +
                ' Es wurde kein neues Konto erstellt.',
                'Möchtest du dein Konto zurück? Melde dich einfach wieder mit deinem alten Passwort an, das ' +
                'reaktiviert es mit deinen Trainings, Trainingsplänen, Übungen und Freunden. Deine Nachrichten, ' +
                'Direktchats, Gruppenmitgliedschaften und dein Profilbild wurden mit dem Konto gelöscht und kommen ' +
                'nicht zurück. Wenn du dein Passwort vergessen hast, nutze zuerst „Passwort vergessen?“ auf dem ' +
                'Anmeldebildschirm.',
                'Wenn du stattdessen ein neues Konto möchtest, kannst du dich mit dieser E-Mail-Adresse registrieren, ' +
                'sobald das gelöschte Konto entfernt wurde.'
            ],
            links: [{ label: 'Anmelden', url: loginUrl }],
            footer: SIGNUP_ATTEMPT_FOOTER
        };
    }

    return {
        subject: 'Dein Gym 2.0-Konto wurde reaktiviert',
        heading: 'Willkommen zurück!',
        paragraphs: [
            'Dein gelöschtes Gym 2.0-Konto wurde reaktiviert, weil sich jemand angemeldet hat. Deine Trainings, ' +
            'Trainingspläne, Übungen und Freunde sind zurück. Deine Nachrichten, Direktchats, ' +
            'Gruppenmitgliedschaften und dein Profilbild wurden mit dem Konto gelöscht und werden nicht ' +
            'wiederhergestellt.',
            'Wenn du dein Konto trotzdem löschen möchtest, lösche es erneut unter Einstellungen → Konto → Konto ' +
            'löschen und melde dich danach nicht mehr an.'
        ],
        footer: 'Wenn du das nicht warst, kennt jemand anderes dein Passwort: Setze es mit „Passwort vergessen?“ auf ' +
            'dem Anmeldebildschirm zurück, das meldet das Konto auch überall ab.'
    };
}

function alreadyRegistered() {
    return {
        subject: 'Deine E-Mail-Adresse hat schon ein Gym 2.0-Konto',
        heading: 'Diese E-Mail-Adresse hat schon ein Konto',
        paragraphs: [
            'Jemand möchte die E-Mail-Adresse eines Gym 2.0-Kontos in diese Adresse ändern. ' +
            'Es gibt schon ein Konto mit dieser Adresse, deshalb wurde nichts geändert.',
            'Wenn du diese Adresse für ein anderes Konto verwenden möchtest, lösche zuerst das Konto, das sie hat, ' +
            'oder ändere dessen E-Mail-Adresse. Wenn du sein Passwort vergessen hast, kannst du es auf dem ' +
            'Anmeldebildschirm der App zurücksetzen.'
        ],
        footer: 'Wenn du die E-Mail-Adresse eines Gym 2.0-Kontos nicht geändert hast, hat vielleicht jemand ' +
            'versehentlich deine eingegeben. Du kannst diese E-Mail einfach ignorieren.'
    };
}

export default { validity, copyLinkHint, verification, passwordReset, accountNotice, alreadyRegistered };
