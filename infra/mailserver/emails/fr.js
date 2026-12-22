// The French emails, with the functions of en.js (see index.js)

// "45 minutes", "1 heure", "24 heures". Rounds down, so the email never promises more time than the link has.
function validity(minutes) {
    if (minutes < 120 && minutes % 60 !== 0) {
        return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
    }
    const hours = Math.floor(minutes / 60);
    return `${hours} ${hours === 1 ? 'heure' : 'heures'}`;
}

const copyLinkHint = 'Ou copie ce lien dans ton navigateur :';

function verification({ reason, link, validity, code }) {
    if (reason === 'email_change') {
        return {
            subject: 'Confirme ta nouvelle adresse e-mail pour Gym 2.0',
            heading: 'Confirme ta nouvelle adresse e-mail',
            paragraphs: [
                'Tu souhaites remplacer l’adresse e-mail de ton compte Gym 2.0 par celle-ci. Confirme-la en ouvrant ' +
                'le lien ci-dessous. D’ici là, ton compte garde son adresse e-mail actuelle et tu te connectes avec ' +
                'celle-ci.',
                `Le lien est valable ${validity}.`
            ],
            links: [{ label: 'Confirmer l’adresse e-mail', url: link }],
            footer: 'Si tu n’as pas changé l’adresse e-mail d’un compte Gym 2.0, quelqu’un a peut-être saisi la ' +
                'tienne par erreur. Tu peux simplement ignorer cet e-mail.'
        };
    }

    if (code) {
        return {
            subject: `${code} est ton code de confirmation pour Gym 2.0`,
            heading: 'Bienvenue dans Gym 2.0 !',
            paragraphs: [
                'Confirme ton adresse e-mail en saisissant ce code dans l’app :',
                { code },
                'Ou ouvre plutôt le lien ci-dessous.',
                `Le code et le lien sont valables ${validity}.`
            ],
            links: [{ label: 'Confirmer l’adresse e-mail', url: link }],
            footer: 'Si tu ne t’es pas inscrit à Gym 2.0, tu peux simplement ignorer cet e-mail.'
        };
    }

    return {
        subject: 'Confirme ton compte Gym 2.0',
        heading: 'Bienvenue dans Gym 2.0 !',
        paragraphs: [
            'Confirme ton adresse e-mail en ouvrant le lien ci-dessous.',
            `Le lien est valable ${validity}.`
        ],
        links: [{ label: 'Confirmer l’adresse e-mail', url: link }],
        footer: 'Si tu ne t’es pas inscrit à Gym 2.0, tu peux simplement ignorer cet e-mail.'
    };
}

function passwordReset({ link, validity, removalDate }) {
    if (removalDate) {
        return {
            subject: 'Réinitialise le mot de passe de ton compte Gym 2.0 supprimé',
            heading: 'Réinitialise ton mot de passe',
            paragraphs: [
                'Quelqu’un souhaite réinitialiser le mot de passe de ton compte Gym 2.0. Ce compte a été supprimé et ' +
                `sera définitivement effacé le ${removalDate}. Réinitialiser le mot de passe n’y change rien.`,
                'Si tu veux récupérer ton compte, connecte-toi avant cette date : la connexion réactive le compte. ' +
                'Tu peux te connecter avec ton ancien mot de passe, ou en définir un nouveau avec le lien ci-dessous ' +
                'et te connecter avec celui-ci.',
                `Le lien est valable ${validity}.`
            ],
            links: [{ label: 'Réinitialiser le mot de passe', url: link }],
            footer: 'Si tu n’as pas fait cette demande, tu peux simplement ignorer cet e-mail. Ton compte reste ' +
                'supprimé et ton mot de passe ne change pas.'
        };
    }

    return {
        subject: 'Réinitialise ton mot de passe Gym 2.0',
        heading: 'Réinitialise ton mot de passe',
        paragraphs: [
            'Quelqu’un souhaite réinitialiser le mot de passe de ton compte Gym 2.0. Ouvre le lien ci-dessous pour ' +
            'définir un nouveau mot de passe.',
            `Le lien est valable ${validity}.`
        ],
        links: [{ label: 'Réinitialiser le mot de passe', url: link }],
        footer: 'Si tu n’as pas fait cette demande, tu peux simplement ignorer cet e-mail. Ton mot de passe ne ' +
            'change pas.'
    };
}

const SIGNUP_ATTEMPT_FOOTER = 'Si tu n’as pas essayé de t’inscrire, quelqu’un a peut-être saisi ton adresse e-mail ' +
    'par erreur. Tu peux simplement ignorer cet e-mail, rien n’a été modifié.';

function accountNotice({ notice, loginUrl, resetLink, validity, removalDate }) {
    if (notice === 'signup_registered') {
        return {
            subject: 'Tu as déjà un compte Gym 2.0',
            heading: 'Cette adresse e-mail a déjà un compte',
            paragraphs: [
                'Quelqu’un a essayé de s’inscrire à Gym 2.0 avec ton adresse e-mail, qui a déjà un compte. Aucun ' +
                'nouveau compte n’a été créé.',
                resetLink
                    ? 'Si c’était toi, connecte-toi plutôt. Si tu as oublié ton mot de passe, tu peux en définir un ' +
                        `nouveau avec le deuxième lien, valable ${validity}.`
                    : 'Si c’était toi, connecte-toi plutôt.'
            ],
            links: [
                { label: 'Se connecter', url: loginUrl },
                ...(resetLink ? [{ label: 'Réinitialiser le mot de passe', url: resetLink }] : [])
            ],
            footer: SIGNUP_ATTEMPT_FOOTER
        };
    }

    if (notice === 'signup_deleted') {
        return {
            subject: 'Ton compte Gym 2.0 supprimé peut être réactivé',
            heading: 'Cette adresse e-mail a un compte supprimé',
            paragraphs: [
                'Quelqu’un a essayé de s’inscrire à Gym 2.0 avec ton adresse e-mail. Il existe déjà un compte avec ' +
                'cette adresse, qui a été supprimé' +
                (removalDate ? ` et sera définitivement effacé le ${removalDate}.` : '.') +
                ' Aucun nouveau compte n’a été créé.',
                'Tu veux récupérer ton compte ? Reconnecte-toi simplement avec ton ancien mot de passe, cela le ' +
                'réactive avec tes séances, programmes, exercices et amis. Tes messages, tes discussions privées, ' +
                'tes appartenances aux groupes et ta photo de profil ont été supprimés avec le compte et ne ' +
                'reviendront pas. Si tu as oublié ton mot de passe, utilise d’abord « Mot de passe oublié ? » sur ' +
                'l’écran de connexion.',
                'Si tu préfères un nouveau compte, tu pourras t’inscrire avec cette adresse e-mail dès que le compte ' +
                'supprimé aura été effacé.'
            ],
            links: [{ label: 'Se connecter', url: loginUrl }],
            footer: SIGNUP_ATTEMPT_FOOTER
        };
    }

    return {
        subject: 'Ton compte Gym 2.0 a été réactivé',
        heading: 'Content de te revoir !',
        paragraphs: [
            'Ton compte Gym 2.0 supprimé a été réactivé, car quelqu’un s’y est connecté. Tes séances, programmes, ' +
            'exercices et amis sont de retour. Tes messages, tes discussions privées, tes appartenances aux groupes ' +
            'et ta photo de profil ont été supprimés avec le compte et ne seront pas restaurés.',
            'Si tu veux quand même supprimer ton compte, supprime-le à nouveau sous Réglages → Compte → Supprimer le ' +
            'compte et ne te reconnecte plus ensuite.'
        ],
        footer: 'Si ce n’était pas toi, quelqu’un d’autre connaît ton mot de passe : réinitialise-le avec « Mot de ' +
            'passe oublié ? » sur l’écran de connexion, cela déconnecte aussi le compte partout.'
    };
}

function alreadyRegistered() {
    return {
        subject: 'Ton adresse e-mail a déjà un compte Gym 2.0',
        heading: 'Cette adresse e-mail a déjà un compte',
        paragraphs: [
            'Quelqu’un souhaite remplacer l’adresse e-mail d’un compte Gym 2.0 par celle-ci. Il existe déjà un compte ' +
            'avec cette adresse, rien n’a donc été modifié.',
            'Si tu veux utiliser cette adresse pour un autre compte, supprime d’abord le compte auquel elle ' +
            'appartient ou change son adresse e-mail. Si tu as oublié son mot de passe, tu peux le réinitialiser sur ' +
            'l’écran de connexion de l’app.'
        ],
        footer: 'Si tu n’as pas changé l’adresse e-mail d’un compte Gym 2.0, quelqu’un a peut-être saisi la tienne ' +
            'par erreur. Tu peux simplement ignorer cet e-mail.'
    };
}

export default { validity, copyLinkHint, verification, passwordReset, accountNotice, alreadyRegistered };
