// The English emails, the default and the template of every other language (see index.js). Each function returns the
// content of an email: { subject, heading, paragraphs, links: [{ label, url }], footer }. A paragraph is a string, or
// { code } for a code to type in.

// "45 minutes", "1 hour", "24 hours". Rounds down, so the email never promises more time than the link has.
function validity(minutes) {
    if (minutes < 120 && minutes % 60 !== 0) {
        return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
    }
    const hours = Math.floor(minutes / 60);
    return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}

const copyLinkHint = 'Or copy this link into your browser:';

// reason is "signup" or "email_change", code the 6-digit code of a signup, which the apps take instead of the link
function verification({ reason, link, validity, code }) {
    if (reason === 'email_change') {
        return {
            subject: 'Confirm your new Gym 2.0 email address',
            heading: 'Confirm your new email address',
            paragraphs: [
                'You asked to change the email address of your Gym 2.0 account to this address. ' +
                'Please confirm it by opening the link below. Until you do, your account keeps its current email ' +
                'address and you log in with that one.',
                `The link is valid for ${validity}.`
            ],
            links: [{ label: 'Confirm email', url: link }],
            footer: 'If you did not change the email address of a Gym 2.0 account, someone may have entered yours ' +
                'by mistake. You can safely ignore this email.'
        };
    }

    if (code) {
        return {
            subject: `${code} is your Gym 2.0 verification code`,
            heading: 'Welcome to Gym 2.0!',
            paragraphs: [
                'Please verify your email address by entering this code in the app:',
                { code },
                'Or open the link below instead.',
                `The code and the link are valid for ${validity}.`
            ],
            links: [{ label: 'Verify email', url: link }],
            footer: 'If you did not sign up for Gym 2.0, you can safely ignore this email.'
        };
    }

    return {
        subject: 'Verify your Gym 2.0 account',
        heading: 'Welcome to Gym 2.0!',
        paragraphs: [
            'Please verify your email address by opening the link below.',
            `The link is valid for ${validity}.`
        ],
        links: [{ label: 'Verify email', url: link }],
        footer: 'If you did not sign up for Gym 2.0, you can safely ignore this email.'
    };
}

// removalDate is set for a deleted account: the day it is removed permanently
function passwordReset({ link, validity, removalDate }) {
    if (removalDate) {
        return {
            subject: 'Reset the password of your deleted Gym 2.0 account',
            heading: 'Reset your password',
            paragraphs: [
                'Someone requested to reset the password of your Gym 2.0 account. This account has been deleted ' +
                `and is removed permanently on ${removalDate}. Resetting the password does not change that.`,
                'If you want your account back, log in before that day: logging in reenables the account. You can ' +
                'log in with your old password, or set a new one with the link below and log in with that one.',
                `The link is valid for ${validity}.`
            ],
            links: [{ label: 'Reset password', url: link }],
            footer: 'If you did not request this, you can safely ignore this email. Your account stays deleted ' +
                'and your password stays the same.'
        };
    }

    return {
        subject: 'Reset your Gym 2.0 password',
        heading: 'Reset your password',
        paragraphs: [
            'Someone requested to reset the password of your Gym 2.0 account. Open the link below to set a new password.',
            `The link is valid for ${validity}.`
        ],
        links: [{ label: 'Reset password', url: link }],
        footer: 'If you did not request this, you can safely ignore this email. Your password stays the same.'
    };
}

const SIGNUP_ATTEMPT_FOOTER = 'If you did not try to sign up, someone may have entered your email address by ' +
    'mistake. You can safely ignore this email, nothing was changed.';

// What an address is told about its account, see AccountNotice in the backend's mail_service.py. resetLink and
// validity are only set for an account with a password, removalDate only for a deleted account.
function accountNotice({ notice, loginUrl, resetLink, validity, removalDate }) {
    if (notice === 'signup_registered') {
        return {
            subject: 'You already have a Gym 2.0 account',
            heading: 'This email address already has an account',
            paragraphs: [
                'Someone tried to sign up for Gym 2.0 with your email address, which already has an account. ' +
                'No new account was created.',
                resetLink
                    ? 'If that was you, log in instead. If you forgot your password, you can set a new one with ' +
                        `the second link, which is valid for ${validity}.`
                    : 'If that was you, log in instead.'
            ],
            links: [
                { label: 'Log in', url: loginUrl },
                ...(resetLink ? [{ label: 'Reset password', url: resetLink }] : [])
            ],
            footer: SIGNUP_ATTEMPT_FOOTER
        };
    }

    if (notice === 'signup_deleted') {
        return {
            subject: 'Your deleted Gym 2.0 account can be reenabled',
            heading: 'This email address has a deleted account',
            paragraphs: [
                'Someone tried to sign up for Gym 2.0 with your email address. There is already an account with ' +
                'this address, which has been deleted' +
                (removalDate ? ` and is removed permanently on ${removalDate}.` : '.') +
                ' No new account was created.',
                'Do you want your account back? Just log in again with your old password, which reenables it ' +
                'with your workouts, workout schemes, exercises and friends. Your messages, direct chats, group ' +
                'memberships and profile image were deleted with the account and do not come back. If you forgot ' +
                'your password, use "Forgot password" on the login screen first.',
                'If you want a new account instead, you can sign up with this email address once the deleted ' +
                'account has been removed.'
            ],
            links: [{ label: 'Log in', url: loginUrl }],
            footer: SIGNUP_ATTEMPT_FOOTER
        };
    }

    return {
        subject: 'Your Gym 2.0 account has been reenabled',
        heading: 'Welcome back!',
        paragraphs: [
            'Your deleted Gym 2.0 account was reenabled, because someone logged in to it. Your workouts, workout ' +
            'schemes, exercises and friends are back. Your messages, direct chats, group memberships and profile ' +
            'image were deleted with the account and are not restored.',
            'If you still want your account deleted, delete it again in Settings → Account → Delete Account and ' +
            'do not log in afterwards.'
        ],
        footer: 'If that was not you, someone else knows your password: reset it with "Forgot password" on the ' +
            'login screen, which also logs the account out everywhere.'
    };
}

// Sent instead of a confirmation link when an account asks to change its email to an address that already has one
function alreadyRegistered() {
    return {
        subject: 'Your email address already has a Gym 2.0 account',
        heading: 'This email address already has an account',
        paragraphs: [
            'Someone asked to change the email address of a Gym 2.0 account to this address. ' +
            'There is already an account registered with this address, so nothing was changed.',
            'If you want to use this address for another account, delete the account that has it first or change ' +
            'its email address. If you forgot its password, you can reset it on the login screen of the app.'
        ],
        footer: 'If you did not change the email address of a Gym 2.0 account, someone may have entered yours ' +
            'by mistake. You can safely ignore this email.'
    };
}

export default { validity, copyLinkHint, verification, passwordReset, accountNotice, alreadyRegistered };
