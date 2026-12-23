// Every language has the emails of en.js with the same structure: the same paragraphs (the code in the same place),
// the same links and the values filled in. Run with `npm test`.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_LANGUAGE, directionOf, emailsIn, LANGUAGES } from './index.js';

const link = 'https://gym2.app/verify-email?user_id=1&token=abc';
const loginUrl = 'https://gym2.app/auth';

// Each email with the values that change its content
const CASES = {
    'verification, signup with code': (emails) => emails.verification({ reason: 'signup', link, validity: emails.validity(1440), code: '123456' }),
    'verification, signup': (emails) => emails.verification({ reason: 'signup', link, validity: emails.validity(45) }),
    'verification, email change': (emails) => emails.verification({ reason: 'email_change', link, validity: emails.validity(60) }),
    'password reset': (emails) => emails.passwordReset({ link, validity: emails.validity(30) }),
    'password reset, deleted account': (emails) => emails.passwordReset({ link, validity: emails.validity(30), removalDate: '<date>' }),
    'signup with a registered address': (emails) => emails.accountNotice({ notice: 'signup_registered', loginUrl }),
    'signup with a registered address, reset link': (emails) => emails.accountNotice({ notice: 'signup_registered', loginUrl, resetLink: link, validity: emails.validity(30) }),
    'signup with a deleted account': (emails) => emails.accountNotice({ notice: 'signup_deleted', loginUrl, removalDate: '<date>' }),
    'reenabled account': (emails) => emails.accountNotice({ notice: 'reenabled', loginUrl }),
    'already registered': (emails) => emails.alreadyRegistered()
};

function shape(email) {
    return {
        paragraphs: email.paragraphs.map((paragraph) => (typeof paragraph === 'string' ? 'text' : paragraph)),
        links: (email.links ?? []).map(({ url }) => url),
        hasDate: JSON.stringify(email).includes('<date>')
    };
}

for (const [language, emails] of Object.entries(LANGUAGES)) {
    test(`${language} has the functions of en.js`, () => {
        assert.deepEqual(Object.keys(emails).sort(), Object.keys(LANGUAGES[DEFAULT_LANGUAGE]).sort());
    });

    for (const [name, build] of Object.entries(CASES)) {
        test(`${language}: ${name}`, () => {
            const email = build(emails);
            const english = build(LANGUAGES[DEFAULT_LANGUAGE]);
            assert.deepEqual(shape(email), shape(english));
            for (const field of ['subject', 'heading', 'footer']) {
                assert.ok(typeof email[field] === 'string' && email[field].length > 0, field);
            }
        });
    }
}

test('a language without emails gets the English ones', () => {
    assert.equal(emailsIn('it'), LANGUAGES.en);
    assert.equal(emailsIn('constructor'), LANGUAGES.en);
    assert.equal(emailsIn(undefined), LANGUAGES.en);
    assert.equal(emailsIn('de'), LANGUAGES.de);
    assert.equal(emailsIn('es'), LANGUAGES.es);
    assert.equal(emailsIn('fr'), LANGUAGES.fr);
    assert.equal(emailsIn('ar'), LANGUAGES.ar);
});

test('the validity rounds down to whole hours from 2 hours', () => {
    assert.equal(LANGUAGES.en.validity(1), '1 minute');
    assert.equal(LANGUAGES.en.validity(60), '1 hour');
    assert.equal(LANGUAGES.de.validity(45), '45 Minuten');
    assert.equal(LANGUAGES.de.validity(150), '2 Stunden');
    assert.equal(LANGUAGES.es.validity(1), '1 minuto');
    assert.equal(LANGUAGES.es.validity(150), '2 horas');
    assert.equal(LANGUAGES.fr.validity(60), '1 heure');
    assert.equal(LANGUAGES.fr.validity(150), '2 heures');
    assert.equal(LANGUAGES.ar.validity(1), 'دقيقة واحدة');
    assert.equal(LANGUAGES.ar.validity(45), '45 دقيقة');
    assert.equal(LANGUAGES.ar.validity(150), 'ساعتين');
    assert.equal(LANGUAGES.ar.validity(300), '5 ساعات');
});

test('only Arabic is written from right to left', () => {
    assert.equal(directionOf(emailsIn('ar')), 'rtl');
    assert.equal(directionOf(emailsIn('de')), 'ltr');
    assert.equal(directionOf(emailsIn(undefined)), 'ltr');
});
