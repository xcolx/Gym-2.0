// The emails in every language the mailserver has. A language is a module with the functions of en.js, each returning
// the content of an email ({ subject, heading, paragraphs, links, footer }), which server.js renders. The backend sends
// the language of the account (user.language); a language without a module gets the English emails. To add a language,
// copy en.js, translate it and add it here; emails.test.js checks that it has every function of en.js.

import ar from './ar.js';
import de from './de.js';
import en from './en.js';
import es from './es.js';
import fr from './fr.js';

export const DEFAULT_LANGUAGE = 'en';

export const LANGUAGES = { en, de, es, fr, ar };

// The value of the dir attribute of the emails emailsIn returned
export function directionOf(emails) {
    return emails === ar ? 'rtl' : 'ltr';
}

export function emailsIn(language) {
    return Object.hasOwn(LANGUAGES, language) ? LANGUAGES[language] : LANGUAGES[DEFAULT_LANGUAGE];
}
