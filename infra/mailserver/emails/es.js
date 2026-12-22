// The Spanish emails, with the functions of en.js (see index.js)

// "45 minutos", "1 hora", "24 horas". Rounds down, so the email never promises more time than the link has.
function validity(minutes) {
    if (minutes < 120 && minutes % 60 !== 0) {
        return `${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`;
    }
    const hours = Math.floor(minutes / 60);
    return `${hours} ${hours === 1 ? 'hora' : 'horas'}`;
}

const copyLinkHint = 'O copia este enlace en tu navegador:';

function verification({ reason, link, validity, code }) {
    if (reason === 'email_change') {
        return {
            subject: 'Confirma tu nuevo correo de Gym 2.0',
            heading: 'Confirma tu nuevo correo',
            paragraphs: [
                'Has pedido cambiar el correo de tu cuenta de Gym 2.0 a esta dirección. Confírmala abriendo el ' +
                'enlace de abajo. Hasta entonces, tu cuenta conserva su correo actual e inicias sesión con él.',
                `El enlace es válido durante ${validity}.`
            ],
            links: [{ label: 'Confirmar correo', url: link }],
            footer: 'Si no has cambiado el correo de una cuenta de Gym 2.0, es posible que alguien haya introducido ' +
                'el tuyo por error. Puedes ignorar este correo.'
        };
    }

    if (code) {
        return {
            subject: `${code} es tu código de verificación de Gym 2.0`,
            heading: '¡Te damos la bienvenida a Gym 2.0!',
            paragraphs: [
                'Verifica tu correo introduciendo este código en la app:',
                { code },
                'O abre en su lugar el enlace de abajo.',
                `El código y el enlace son válidos durante ${validity}.`
            ],
            links: [{ label: 'Verificar correo', url: link }],
            footer: 'Si no te has registrado en Gym 2.0, puedes ignorar este correo.'
        };
    }

    return {
        subject: 'Verifica tu cuenta de Gym 2.0',
        heading: '¡Te damos la bienvenida a Gym 2.0!',
        paragraphs: [
            'Verifica tu correo abriendo el enlace de abajo.',
            `El enlace es válido durante ${validity}.`
        ],
        links: [{ label: 'Verificar correo', url: link }],
        footer: 'Si no te has registrado en Gym 2.0, puedes ignorar este correo.'
    };
}

function passwordReset({ link, validity, removalDate }) {
    if (removalDate) {
        return {
            subject: 'Restablece la contraseña de tu cuenta eliminada de Gym 2.0',
            heading: 'Restablece tu contraseña',
            paragraphs: [
                'Alguien ha solicitado restablecer la contraseña de tu cuenta de Gym 2.0. Esta cuenta fue eliminada ' +
                `y se borrará definitivamente el ${removalDate}. Restablecer la contraseña no cambia eso.`,
                'Si quieres recuperar tu cuenta, inicia sesión antes de ese día: al iniciar sesión, la cuenta se ' +
                'reactiva. Puedes hacerlo con tu contraseña anterior, o crear una nueva con el enlace de abajo e ' +
                'iniciar sesión con ella.',
                `El enlace es válido durante ${validity}.`
            ],
            links: [{ label: 'Restablecer contraseña', url: link }],
            footer: 'Si no lo has solicitado, puedes ignorar este correo. Tu cuenta sigue eliminada y tu ' +
                'contraseña no cambia.'
        };
    }

    return {
        subject: 'Restablece tu contraseña de Gym 2.0',
        heading: 'Restablece tu contraseña',
        paragraphs: [
            'Alguien ha solicitado restablecer la contraseña de tu cuenta de Gym 2.0. Abre el enlace de abajo para ' +
            'crear una nueva.',
            `El enlace es válido durante ${validity}.`
        ],
        links: [{ label: 'Restablecer contraseña', url: link }],
        footer: 'Si no lo has solicitado, puedes ignorar este correo. Tu contraseña no cambia.'
    };
}

const SIGNUP_ATTEMPT_FOOTER = 'Si no has intentado registrarte, es posible que alguien haya introducido tu correo ' +
    'por error. Puedes ignorar este mensaje, no se ha cambiado nada.';

function accountNotice({ notice, loginUrl, resetLink, validity, removalDate }) {
    if (notice === 'signup_registered') {
        return {
            subject: 'Ya tienes una cuenta de Gym 2.0',
            heading: 'Este correo ya tiene una cuenta',
            paragraphs: [
                'Alguien ha intentado registrarse en Gym 2.0 con tu correo, que ya tiene una cuenta. No se ha creado ' +
                'ninguna cuenta nueva.',
                resetLink
                    ? 'Si has sido tú, inicia sesión. Si olvidaste tu contraseña, puedes crear una nueva con el ' +
                        `segundo enlace, que es válido durante ${validity}.`
                    : 'Si has sido tú, inicia sesión.'
            ],
            links: [
                { label: 'Iniciar sesión', url: loginUrl },
                ...(resetLink ? [{ label: 'Restablecer contraseña', url: resetLink }] : [])
            ],
            footer: SIGNUP_ATTEMPT_FOOTER
        };
    }

    if (notice === 'signup_deleted') {
        return {
            subject: 'Tu cuenta eliminada de Gym 2.0 se puede reactivar',
            heading: 'Este correo tiene una cuenta eliminada',
            paragraphs: [
                'Alguien ha intentado registrarse en Gym 2.0 con tu correo. Ya existe una cuenta con esta dirección, ' +
                'que fue eliminada' +
                (removalDate ? ` y se borrará definitivamente el ${removalDate}.` : '.') +
                ' No se ha creado ninguna cuenta nueva.',
                '¿Quieres recuperar tu cuenta? Vuelve a iniciar sesión con tu contraseña anterior y se reactivará con ' +
                'tus entrenamientos, rutinas, ejercicios y amigos. Tus mensajes, chats directos, grupos e imagen de ' +
                'perfil se eliminaron con la cuenta y no se recuperan. Si olvidaste tu contraseña, usa primero ' +
                '“¿Olvidaste tu contraseña?” en la pantalla de inicio de sesión.',
                'Si prefieres una cuenta nueva, puedes registrarte con este correo cuando la cuenta eliminada se haya ' +
                'borrado definitivamente.'
            ],
            links: [{ label: 'Iniciar sesión', url: loginUrl }],
            footer: SIGNUP_ATTEMPT_FOOTER
        };
    }

    return {
        subject: 'Tu cuenta de Gym 2.0 se ha reactivado',
        heading: '¡Hola de nuevo!',
        paragraphs: [
            'Tu cuenta eliminada de Gym 2.0 se ha reactivado porque alguien ha iniciado sesión en ella. Has ' +
            'recuperado tus entrenamientos, rutinas, ejercicios y amigos. Tus mensajes, chats directos, grupos e ' +
            'imagen de perfil se eliminaron con la cuenta y no se restauran.',
            'Si aún quieres eliminar tu cuenta, vuelve a eliminarla en Ajustes → Cuenta → Eliminar cuenta y no ' +
            'inicies sesión después.'
        ],
        footer: 'Si no has sido tú, otra persona conoce tu contraseña: restablécela con “¿Olvidaste tu contraseña?” ' +
            'en la pantalla de inicio de sesión, lo que también cierra la sesión en todas partes.'
    };
}

function alreadyRegistered() {
    return {
        subject: 'Tu correo ya tiene una cuenta de Gym 2.0',
        heading: 'Este correo ya tiene una cuenta',
        paragraphs: [
            'Alguien ha pedido cambiar el correo de una cuenta de Gym 2.0 a esta dirección. Ya hay una cuenta ' +
            'registrada con ella, así que no se ha cambiado nada.',
            'Si quieres usar esta dirección para otra cuenta, elimina primero la cuenta que la tiene o cambia su ' +
            'correo. Si olvidaste su contraseña, puedes restablecerla en la pantalla de inicio de sesión de la app.'
        ],
        footer: 'Si no has cambiado el correo de una cuenta de Gym 2.0, es posible que alguien haya introducido el ' +
            'tuyo por error. Puedes ignorar este correo.'
    };
}

export default { validity, copyLinkHint, verification, passwordReset, accountNotice, alreadyRegistered };
