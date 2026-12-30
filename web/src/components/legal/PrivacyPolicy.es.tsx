import { A, H3, LegalPage, List, Section } from "@/components/ui/LegalPage";
import { PRIVACY_ROUTE } from "@/lib/auth/routes";

import { CONTACT_EMAIL, LAST_UPDATED, SOURCE_CODE_URL } from "./PrivacyPolicy";

// The Spanish translation of PrivacyPolicy.tsx, which is the binding version. Change both together.

export function PrivacyPolicyEs() {
  return (
    <LegalPage language="es" route={PRIVACY_ROUTE} title="Política de privacidad y aviso legal" lastUpdated={LAST_UPDATED}>
      <Section title="Resumen">
        <List>
          <li>
            Gym 2.0 es un proyecto privado. El servidor, la base de datos y el modelo de IA funcionan en hardware que el
            desarrollador opera en Suiza. Tus datos no se venden, no se usan para publicidad ni para entrenar modelos de IA.
          </li>
          <li>
            El código de las apps y del servidor es abierto (<A href={SOURCE_CODE_URL}>github.com/xcolx/Gym-2.0</A>), así que
            puedes comprobar cómo tratan tus datos.
          </li>
          <li>
            En las apps no hay anuncios, analíticas, rastreo ni SDK de terceros. Los únicos servicios externos son
            Cloudflare, que reenvía todo el tráfico al servidor, CrowdSec, que recibe las direcciones IP de los ataques
            detectados, y, si activas las notificaciones, el servicio push de Apple o de tu navegador, que las entrega. Los
            correos de tu cuenta los envía un servidor de correo que opera el desarrollador.
          </li>
          <li>
            Puedes descargar todos los datos guardados sobre tu cuenta y eliminar tu cuenta en cualquier momento en Ajustes →
            Cuenta.
          </li>
        </List>
      </Section>

      <Section title="1. Quién es el responsable">
        <p>
          Esta política se aplica a la app de iOS de Gym 2.0, a la app web en gym2.app y al servidor que usan
          (api.gym2.app). El responsable del tratamiento de tus datos es:
        </p>
        <address className="mt-3 not-italic">
          Colin Rüegg
          <br />
          Suiza
          <br />
          Correo: <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>
        </address>
        <p>
          Para cualquier pregunta sobre tus datos o para ejercer tus derechos, escribe a esta dirección de correo. Esta
          política sigue la Ley Federal suiza de Protección de Datos (LPD).
        </p>
        <p>
          Como el código de Gym 2.0 es abierto, otras personas pueden operar sus propias copias. Esta política no se aplica a
          ellas: si usas una copia operada por otra persona, esa persona es responsable de tus datos y se aplica su propia
          política de privacidad.
        </p>
      </Section>

      <Section title="2. Datos que tratamos">
        <H3>Cuenta</H3>
        <List>
          <li>
            Tu dirección de correo, tu nombre de usuario y tu contraseña. La contraseña solo se guarda como hash (bcrypt).
          </li>
          <li>
            Cuando te registras, cambias tu correo o restableces tu contraseña: un token de duración limitada para el enlace
            que te enviamos por correo, y la nueva dirección de correo hasta que la confirmes.
          </li>
          <li>
            Tu imagen de perfil, tu peso corporal, el color de la app, las unidades de peso y distancia y tu ciclo de
            entrenamiento (el número de días en los que entrenas cada músculo una vez), si los configuras, y qué
            notificaciones push quieres, si se avisa a tus amigos cuando entrenas, quién ve tus estadísticas y si tus
            entrenamientos se publican automáticamente (Ajustes).
          </li>
          <li>
            El idioma de la app y el idioma de los ejercicios (Ajustes). El idioma de la app es el de tu dispositivo o
            navegador, salvo que elijas otro. Las apps lo envían al servidor cuando te registras y cuando cambia, y lo usamos
            para tus notificaciones push y correos. El idioma de los ejercicios es aquel en el que el servidor entrega los
            nombres y las descripciones de los ejercicios, músculos y equipamiento. Es el inglés, salvo que elijas otro.
          </li>
          <li>
            Datos técnicos de la cuenta: cuándo se creó la cuenta, el último inicio de sesión, el número de inicios de sesión
            fallidos (para proteger contra intentos de adivinar la contraseña), cuándo se cambiaron por última vez el nombre
            de usuario, la imagen de perfil, el peso corporal o la contraseña, cuándo aceptaste por última vez los Términos de
            uso y esta política, si usas la app de iOS, la app web o ambas, y si has completado u omitido el tutorial, para que
            las apps solo lo muestren una vez.
          </li>
        </List>

        <H3>Entrenamientos y ejercicios</H3>
        <p>
          Tus entrenamientos (nombre, fecha, duración, notas, ejercicios y series con repeticiones, pesos, tiempos,
          intensidades y distancias), tus rutinas, los ejercicios que creas (nombre, descripción, imágenes, músculos y
          equipamiento), qué ejercicios te gustan o no te gustan, tus notas sobre los ejercicios, y tus juegos de discos
          para la calculadora de discos (nombre, peso de la barra y color, peso y número de los discos) y qué juego has
          seleccionado. Las notas son texto libre que decides añadir, por ejemplo cómo fue un entrenamiento, que estabas enfermo o los ajustes de una máquina. Los
          entrenamientos, las notas y el peso corporal pueden revelar algo sobre tu salud, consulta la sección 3.
        </p>

        <H3>Amigos, chats y moderación</H3>
        <List>
          <li>
            Tus amigos, las solicitudes de amistad que has enviado o recibido y los usuarios que has bloqueado.
          </li>
          <li>
            Tus chats: los mensajes y las fotos que envías, las ubicaciones que compartes en ellos (las coordenadas exactas,
            solo cuando eliges “Ubicación actual”), los grupos que creas o a los que te unes, sus nombres e imágenes, y qué
            mensajes has leído.
          </li>
          <li>
            Tus publicaciones: qué entrenamientos has publicado en el feed de tus amigos, los comentarios que escribes
            en publicaciones y cuándo, y qué publicaciones has felicitado. Un entrenamiento solo se publica si tú lo
            decides: después del entrenamiento, en el menú de un entrenamiento anterior o al activar “Publicar
            entrenamientos automáticamente” en Ajustes → Privacidad y datos.
          </li>
          <li>
            Cuando denuncias a un usuario, un grupo o un mensaje: qué has denunciado, el motivo que indicas y cuándo, junto
            con una copia del contenido denunciado en ese momento (el nombre de usuario y la imagen de perfil, el nombre y la
            imagen del grupo, o el texto, la foto y el nombre de usuario del remitente del mensaje). La copia nos permite
            revisar la denuncia aunque el contenido se cambie o se elimine después. Las denuncias y sus copias se conservan
            hasta que se gestionan, también cuando se elimina la cuenta, el grupo o el mensaje denunciado.
          </li>
          <li>
            Comprobación automática de imágenes: cuando subes tus imágenes de perfil, imágenes de grupo y fotos de chat, un
            modelo de detección (NudeNet) que funciona en nuestro propio servidor comprueba si contienen desnudez, así que las
            imágenes no se envían a nadie para ello. Las imágenes de las que está seguro se rechazan. Si encuentra desnudez en
            una imagen, rechazada o no, crea una denuncia como lo haría un usuario, con una copia de la imagen, el nombre del
            grupo o el texto del mensaje, tu nombre de usuario, las partes del cuerpo que ha encontrado y el grado de
            seguridad. Estas denuncias se conservan como las demás mencionadas arriba, también cuando eliminas tu cuenta, y
            forman parte de tu descarga de datos (sección 10). No se guarda nada sobre las imágenes sin hallazgos. Las
            imágenes de los ejercicios no se comprueban.
          </li>
          <li>
            Comprobación automática de mensajes en chats de grupo y de comentarios: el texto de cada mensaje que envías
            a un chat de grupo y de cada comentario que escribes en una publicación se compara en nuestro servidor con
            una lista de palabras no permitidas (insultos, contenido sexual y acoso, consulta los Términos de uso). Un
            mensaje o comentario que contiene alguna se rechaza y no se entrega. Entonces crea una denuncia como lo
            haría un usuario, con una copia de su texto, tu nombre de usuario, el chat o la publicación a la que lo
            enviaste y cuándo. Estas denuncias se conservan como las demás mencionadas arriba, también cuando eliminas
            tu cuenta, y forman parte de tu descarga de datos (sección 10). No se guarda nada sobre los mensajes y
            comentarios que superan la comprobación, aparte de los propios mensajes y comentarios. Los mensajes de los
            chats privados no se comprueban.
          </li>
        </List>

        <H3>Notificaciones push</H3>
        <p>
          Solo si permites las notificaciones en un dispositivo: te avisamos de nuevos mensajes de chat, solicitudes de
          amistad, solicitudes de amistad aceptadas, grupos a los que te añaden y amigos que están entrenando, y te
          recordamos que termines un entrenamiento, salvo que desactives un tipo en Ajustes → Notificaciones. Para ello guardamos, por cada dispositivo:
        </p>
        <List>
          <li>
            En el iPhone: el token del dispositivo que el servicio push de Apple da a la app, y si es una versión de prueba de
            la app. En un navegador: la dirección del servicio push del navegador para él (la suscripción) y las claves que
            cifran las notificaciones para él.
          </li>
          <li>
            A qué sesión pertenece, cuándo se registró y cuándo la app lo volvió a registrar por última vez.
          </li>
          <li>
            La zona horaria del dispositivo (p. ej., Europe/Zurich), guardada con tu cuenta, para que sepamos cuándo empieza
            tu día.
          </li>
        </List>
        <p>
          Una notificación contiene el nombre del remitente o del grupo, el principio del mensaje (hasta 200 caracteres) o que
          es una foto o una ubicación (sin sus coordenadas), y tu número de mensajes sin leer. Se guarda en nuestro servidor
          hasta que se entrega, como máximo 24 horas. También guardamos qué chats has silenciado, cuyos mensajes no envían
          notificaciones, y cuándo una solicitud de amistad avisó por última vez a su destinatario, para que las solicitudes
          de la misma persona te avisen como máximo una vez por hora.
        </p>
        <p>
          <b>Amigos entrenando</b>: cuando uno de tus entrenamientos lleva 5 minutos en curso, tus amigos reciben una
          notificación con tu nombre de usuario que dice que estás entrenando, sin nada sobre el entrenamiento en sí. Puedes
          desactivarlo en Ajustes → Privacidad y datos. Un amigo solo la recibe si no la ha desactivado, si ese día aún no ha
          empezado un entrenamiento (lo comprobamos en nuestro servidor, tú no te enteras), como máximo una vez al día por cada
          amigo y de un máximo de 3 amigos al día. Para estos límites guardamos el entrenamiento de qué amigo avisó a quién y
          qué día. No se avisa a los usuarios que has bloqueado ni a los que te han bloqueado.
        </p>
        <p>
          <b>Recordatorios de entrenamiento</b>: cuando llevas 20 minutos sin cambiar un entrenamiento en curso, recibes una
          notificación con el nombre del entrenamiento que te pregunta si has olvidado terminarlo. Para ello guardamos cuándo
          cambiaste el entrenamiento por última vez y si te lo hemos recordado desde entonces.
        </p>

        <H3>Conversaciones con Gym-AI</H3>
        <p>
          Los mensajes que escribes a Gym-AI, sus respuestas y los títulos de las conversaciones. Consulta la sección 5 para
          saber cómo se tratan.
        </p>

        <H3>Sesiones</H3>
        <p>
          Por cada inicio de sesión: un hash del token de sesión, si es la app de iOS o la app web, la dirección IP en el
          momento del inicio de sesión, cuándo se creó la sesión y cuándo se usó por última vez.
        </p>

        <H3>Datos del servidor y de la conexión</H3>
        <List>
          <li>
            Cada petición al servidor pasa por Cloudflare (consulta la sección 6) y el servidor la registra con la dirección
            IP, la hora, la dirección solicitada y el estado de la respuesta. Estos registros se usan para mantener el servicio
            en funcionamiento, encontrar errores y defenderse de ataques.
          </li>
          <li>
            La dirección IP se usa durante poco tiempo en la memoria para limitar el número de peticiones (rate limiting), p.
            ej., contra intentos de adivinar contraseñas.
          </li>
          <li>
            Los registros del servidor los analiza CrowdSec, un software de seguridad que funciona en el servidor, detecta
            ataques como intentos de adivinar contraseñas o la búsqueda de vulnerabilidades, y bloquea las direcciones IP de las
            que proceden. Consulta en la sección 6 qué comparte.
          </li>
          <li>
            Estadísticas anónimas de las peticiones por hora (ruta, estado de la respuesta, tiempo de respuesta, versión de la
            API y plataforma), sin direcciones IP ni vínculo alguno con una cuenta.
          </li>
        </List>
      </Section>

      <Section title="3. Por qué tratamos tus datos y bases jurídicas">
        <List>
          <li>
            <b>Para prestar Gym 2.0</b> (cuenta, sincronización entre tus dispositivos, entrenamientos y estadísticas,
            amigos, publicaciones, chats, Gym-AI, correos de la cuenta y las notificaciones push que has activado):
            necesario para ejecutar el contrato
            contigo, es decir, para prestar el servicio en el que te has registrado.
          </li>
          <li>
            <b>Datos relacionados con la salud</b> (entrenamientos con sus notas, tus notas sobre ejercicios y el peso
            corporal): solo se tratan porque tú los introduces, para mostrártelos y sincronizarlos. Al introducirlos das
            tu consentimiento explícito. Puedes eliminar entradas concretas o tu cuenta en cualquier momento, lo que
            retira el consentimiento para el futuro. Tus amigos solo ven un entrenamiento con sus notas si lo publicas
            (consulta la sección 4). Al publicarlo, o al activar la publicación automática, también das tu
            consentimiento explícito para ello. Puedes quitar una publicación en cualquier momento.
          </li>
          <li>
            <b>Seguridad y funcionamiento</b> (registros del servidor, rate limiting, detección de ataques con CrowdSec,
            contador de inicios de sesión fallidos, sesiones, copias de seguridad, estadísticas anónimas de peticiones,
            gestión de denuncias, la comprobación automática de desnudez en las imágenes subidas y de palabras no
            permitidas en los mensajes de los chats de grupo y los comentarios): nuestro interés legítimo en un servicio
            seguro, que funcione y libre de abusos.
          </li>
          <li>
            <b>Obligaciones legales</b>, p. ej., responder a solicitudes de las autoridades cuando la ley lo exige.
          </li>
        </List>
        <p>
          Las únicas decisiones automatizadas son el rechazo de imágenes subidas en las que la comprobación automática
          encuentra desnudez y de mensajes en chats de grupo y comentarios que contienen palabras no permitidas
          (consulta la sección 2). Solo afectan a la subida, al mensaje o al comentario: las denuncias que crean las
          revisa una persona, y las decisiones sobre tu cuenta, como una suspensión, las toma siempre una persona. Si
          crees que una imagen, un mensaje o un comentario se ha rechazado por error, escríbenos
          a{" "}
          <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>. No creamos perfiles para publicidad.
        </p>
      </Section>

      <Section title="4. Quién puede ver tus datos">
        <List>
          <li>
            <b>Cualquier usuario</b> que te encuentre por tu nombre de usuario exacto o coincida contigo en un chat o en
            los comentarios de una publicación ve tu nombre
            de usuario, tu imagen de perfil y el color de tu app. Si eliges «Todos» en «Quién ve tus estadísticas»
            (Ajustes → Privacidad y datos), también ve tus estadísticas: los totales de tus entrenamientos (número de
            entrenamientos, tiempo entrenado, series, repeticiones, volumen y distancia) y cómo han crecido día a día,
            pero no los entrenamientos en sí.
          </li>
          <li>
            <b>Tus amigos</b> ven además el idioma de tu app y, salvo que lo desactives, reciben una notificación cuando
            llevas 5 minutos
            entrenando (consulta la sección 2, Notificaciones push). También ven tus estadísticas, salvo que elijas
            «Nadie» en el mismo ajuste. En su feed ven los entrenamientos que publicas, también los que publicaste antes
            de que fuerais amigos: el nombre, la fecha, la duración y las notas del entrenamiento, sus ejercicios con el
            número de series, los músculos que entrenaste, el número de felicitaciones y los comentarios, pero no tus
            repeticiones, pesos y demás valores.
          </li>
          <li>
            <b>Los comentarios</b> que escribes en una publicación los ven todos los que pueden verla, con tu nombre de
            usuario, tu imagen de perfil y cuándo los escribiste: el usuario que la publicó y todos sus amigos, aunque
            no sean amigos tuyos. Los usuarios que has bloqueado o que te han bloqueado no los ven. De las
            felicitaciones, los demás solo ven cuántas hay, no de quién son.
          </li>
          <li>
            <b>Los miembros de un chat</b> ven los mensajes, las fotos y las ubicaciones que se envían en él y quién es miembro.{" "}
            <b>Los grupos públicos</b> los puede encontrar cualquier usuario y unirse a ellos, así que todo lo que se envía en
            ellos es visible para todos los usuarios.
          </li>
          <li>
            <b>Los ejercicios</b> que creas solo los ves tú, salvo sus nombres y músculos en los entrenamientos que
            publicas. Si el desarrollador verifica un ejercicio, se revisa y se
            sustituyen su descripción y sus imágenes antes de que otros usuarios puedan verlo, y se muestra sin tu
            nombre.
          </li>
          <li>
            <b>El desarrollador</b> tiene acceso a la base de datos para operar el servicio, responder a tus solicitudes,
            corregir errores, revisar ejercicios y gestionar denuncias y abusos. Los datos solo se consultan cuando es necesario
            para estos fines.
          </li>
        </List>
        <p>
          Los entrenamientos que no publicas y tus rutinas, notas sobre ejercicios, peso corporal, dirección de correo y
          conversaciones con Gym-AI nunca se muestran a otros usuarios.
        </p>
      </Section>

      <Section title="5. Gym-AI">
        <p>
          Gym-AI es Qwen3.5 4B, un modelo de lenguaje de pesos abiertos del equipo Qwen de Alibaba Cloud, que funciona en un
          servidor que opera el desarrollador (con Ollama). Solo el modelo procede de Alibaba, no se envía ningún dato allí. Tus
          mensajes no se envían a ningún proveedor de IA ni a otros terceros. Para responder, el modelo recibe la conversación
          actual (hasta sus últimos 50 mensajes) y nada más: ni entrenamientos, ni estadísticas, ni datos del perfil. Las
          conversaciones se guardan para que puedas volver a abrirlas, hasta que las elimines o elimines tu cuenta. No se usan
          para entrenar ni mejorar el modelo.
        </p>
        <p>
          Las respuestas se generan automáticamente y pueden ser incorrectas. No son consejo médico. No introduzcas información
          sobre ti o sobre otras personas que no quieras que se guarde.
        </p>
      </Section>

      <Section title="6. Proveedores de servicios y transferencias al extranjero">
        <p>
          Todo está alojado en hardware que el desarrollador opera en Suiza, incluido el servidor de correo que envía los correos
          para verificar tu cuenta, confirmar una nueva dirección de correo y restablecer tu contraseña. Los únicos otros
          proveedores son:
        </p>
        <List>
          <li>
            <b>Cloudflare, Inc.</b> (EE. UU.) protege gym2.app y api.gym2.app y reenvía todo el tráfico al servidor (proxy
            inverso). Para ello, Cloudflare trata tu dirección IP, datos técnicos de tu dispositivo y navegador, y el contenido
            de las peticiones, que descifra y vuelve a cifrar por el camino. Consulta la{" "}
            <A href="https://www.cloudflare.com/privacypolicy/">política de privacidad de Cloudflare</A>.
          </li>
          <li>
            <b>Apple</b> distribuye la app de iOS a través del App Store. Las descargas, las compras y los datos de análisis e
            informes de fallos opcionales que puedes compartir con los desarrolladores de apps en los ajustes de iOS los gestiona
            Apple según su propia <A href="https://www.apple.com/legal/privacy/">política de privacidad</A>. No recibimos de
            Apple ningún dato personal que te identifique.
          </li>
          <li>
            <b>Servicios push</b>, solo para las notificaciones que has activado. En el iPhone las entrega el servicio Apple Push
            Notification de <b>Apple Inc.</b> (EE. UU.), que recibe el token del dispositivo y el contenido de la notificación
            (consulta la sección 2) y la entrega según la{" "}
            <A href="https://www.apple.com/legal/privacy/">política de privacidad</A> de Apple. En un navegador las entrega el
            servicio push que usa el navegador, operado por su fabricante: Google para Chrome y la mayoría de los navegadores de
            Android, Mozilla para Firefox, Apple para Safari y Microsoft para Edge. El contenido está cifrado de modo que solo tu
            navegador puede leerlo; el servicio push recibe la dirección de la suscripción, la hora y el tamaño de la
            notificación. A estos servicios solo les enviamos notificaciones.
          </li>
          <li>
            <b>CrowdSec SAS</b> (Francia): cuando CrowdSec detecta un ataque en el servidor, comunica la dirección IP de la que
            procede, la hora y el tipo de ataque al servicio central de CrowdSec, que usa estos avisos para crear una lista de
            bloqueo compartida de atacantes conocidos. El uso normal de Gym 2.0 no se comunica. Consulta la{" "}
            <A href="https://www.crowdsec.net/privacy-policy">política de privacidad de CrowdSec</A>.
          </li>
        </List>
        <p>
          Cloudflare y los servicios push pueden tratar datos en EE. UU. y otros países. Estas transferencias se basan en el Marco
          de Privacidad de Datos (Data Privacy Framework) entre Suiza y EE. UU. y entre la UE y EE. UU., en el que Cloudflare está
          certificada (al igual que los proveedores de los servicios push que lo están), o en las cláusulas contractuales tipo de
          la Comisión Europea reconocidas por Suiza.
        </p>
        <p>
          Las copias de seguridad nocturnas (consulta la sección 8) se cifran en el servidor antes de enviarse a un servidor de
          copias de seguridad que opera el desarrollador, así que este solo guarda datos cifrados. No vendemos ni alquilamos tus
          datos a nadie.
        </p>
      </Section>

      <Section title="7. Datos guardados en tu dispositivo">
        <H3>App web</H3>
        <List>
          <li>
            Una cookie con tu sesión (<code>session_token</code>). Es técnicamente necesaria para mantener la sesión iniciada,
            HTTP-only (los scripts no pueden leerla) y solo se envía a gym2.app. No hay cookies de rastreo ni de publicidad, por
            lo que no hay aviso de cookies.
          </li>
          <li>
            Una copia de tus datos en la base de datos del navegador (IndexedDB) e imágenes y archivos de la app en
            caché (service worker), para que la app funcione sin conexión. El almacenamiento local guarda el usuario con
            la sesión iniciada, el color de la app, la apariencia, si se te pregunta si quieres publicar tus
            entrenamientos y cuándo se mostró por última vez el aviso de actualización.
          </li>
          <li>
            Si activas las notificaciones: el navegador guarda la suscripción push y muestra las notificaciones. Puedes
            desactivarlas en Ajustes → Notificaciones o en los ajustes de tu navegador.
          </li>
        </List>
        <H3>App de iOS</H3>
        <List>
          <li>
            El token de sesión en el llavero de iOS. Los elementos del llavero pueden permanecer en el dispositivo después de
            eliminar la app; una app reinstalada lo borra al iniciarse por primera vez.
          </li>
          <li>
            Una copia de tus datos en la base de datos de la app, imágenes en caché y ajustes (incluidos los chats que has
            silenciado), para que la app funcione sin conexión.
          </li>
          <li>
            Si permites las notificaciones: iOS las muestra y conserva las entregadas en el centro de notificaciones. Puedes
            desactivarlas en cualquier momento en la app Ajustes.
          </li>
          <li>
            Solo se accede a las fotos cuando eliges una (imagen de perfil, imagen de grupo, foto de chat, imagen de ejercicio).
            Solo se accede a tu ubicación cuando envías tu ubicación actual en un chat. Los archivos que importas o exportas
            permanecen en tu dispositivo hasta que los compartes.
          </li>
        </List>
        <p>
          Al cerrar sesión o eliminar tu cuenta, tus datos se borran del dispositivo. En el navegador también puedes borrarlos
          eliminando los datos del sitio gym2.app.
        </p>
      </Section>

      <Section title="8. Cuánto tiempo conservamos los datos">
        <List>
          <li>
            <b>La cuenta y su contenido</b>: mientras exista tu cuenta. Lo que eliminas (entrenamientos, rutinas,
            ejercicios,
            chats, mensajes, conversaciones con Gym-AI) se conserva 30 días, para que la eliminación llegue a todos tus
            dispositivos, y después se borra definitivamente. Los juegos de discos, los comentarios y las felicitaciones
            se borran de inmediato. Si quitas una publicación, tus amigos ya no la ven, pero sus comentarios y
            felicitaciones se conservan con el entrenamiento y se muestran de nuevo si lo vuelves a publicar.
          </li>
          <li>
            <b>Cuenta eliminada</b>: se cierra tu sesión en todas partes, se borran tus imágenes de perfil, y los
            mensajes y las
            fotos que enviaste en chats se eliminan de inmediato, como si hubieras eliminado cada uno tú mismo. Tus
            chats directos se eliminan y sales de tus grupos (un grupo sin miembros se elimina). Tus publicaciones,
            comentarios y felicitaciones dejan de mostrarse a los demás. La cuenta y todos sus datos se borran
            definitivamente 30 días después. Hasta entonces, iniciar sesión con tu correo y tu contraseña reactiva la
            cuenta con los datos que aún existen, lo que confirmamos por correo; lo que se eliminó de inmediato no se
            restaura. Si alguien intenta registrarse con tu dirección de correo durante este tiempo, te avisamos por
            correo de que la cuenta eliminada aún se puede reactivar. Los ejercicios que se verificaron para todos los
            usuarios siguen disponibles, sin tu nombre.
          </li>
          <li>
            <b>Registros sin confirmar</b>: se borran después de 3 días. Los enlaces de los correos caducan a las 24 horas
            (verificación) o a los 60 minutos (restablecimiento de la contraseña).
          </li>
          <li>
            <b>Sesiones</b>: hasta que cierres sesión en ese dispositivo, cambies tu contraseña (lo que cierra todas las demás
            sesiones), elimines tu cuenta o caduque la sesión, entre 30 días y 2 años según la frecuencia con que se use. Las
            sesiones caducadas, con su dirección IP, se eliminan en el plazo de un día.
          </li>
          <li>
            <b>Notificaciones push</b>: un dispositivo se borra cuando termina su sesión (p. ej., cuando cierras sesión en él),
            cuando desactivas las notificaciones para él, cuando el servicio push informa de que ya no existe y cuando la app no
            lo ha vuelto a registrar en 60 días. Una notificación se elimina una vez entregada, y a las 24 horas si no se pudo
            entregar. El momento en que una solicitud de amistad avisó por última vez a alguien se elimina la noche después de que
            termine la hora; el entrenamiento de qué amigo avisó a quién, después de 2 días.
          </li>
          <li>
            <b>Registros del servidor</b>: se eliminan automáticamente a los 15 días como máximo.
          </li>
          <li>
            <b>CrowdSec</b>: los bloqueos de una dirección IP suelen durar unas horas, los ataques detectados se eliminan del
            servidor después de poco tiempo (7 días por defecto).
          </li>
          <li>
            <b>Estadísticas anónimas de peticiones</b>: 90 días.
          </li>
          <li>
            <b>Copias de seguridad</b>: cada noche se hace una copia de seguridad cifrada de la base de datos y de las imágenes,
            que se conserva hasta unos 6 meses. Los datos eliminados permanecen en las copias más antiguas hasta que estas se
            borran; las copias de seguridad solo se usan para restaurar el servicio después de un fallo.
          </li>
        </List>
      </Section>

      <Section title="9. Seguridad">
        <p>
          Todas las conexiones están cifradas (HTTPS). Las contraseñas se guardan como hashes de bcrypt y los tokens de sesión
          solo como hashes. Las imágenes subidas se vuelven a codificar en el servidor, lo que elimina metadatos como el lugar
          donde se tomó una foto. Las copias de seguridad están cifradas, y el servidor solo puede añadir nuevas copias, no
          cambiar ni eliminar las existentes. Ningún sistema es perfectamente seguro, pero tomamos medidas razonables para
          proteger tus datos.
        </p>
      </Section>

      <Section title="10. Tus derechos">
        <p>Según la ley aplicable, tienes derecho a:</p>
        <List>
          <li>
            <b>Acceder</b> a tus datos y recibirlos en un formato portable: Ajustes → Cuenta → Descargar tus datos
            descarga un
            archivo ZIP con todos los datos guardados sobre tu cuenta en un archivo JSON, incluidas las denuncias que
            las comprobaciones automáticas crearon sobre tus subidas y tus mensajes de chat y comentarios rechazados, y
            las propias imágenes. Los tokens de dispositivo y las direcciones de suscripción de las notificaciones push
            se omiten, al igual que los tokens de sesión; los dispositivos aparecen en la lista. No se incluyen las
            denuncias que otros usuarios enviaron sobre ti, para proteger a quienes denunciaron.
          </li>
          <li>
            <b>Corregir</b> tus datos: puedes editar tu perfil, tus entrenamientos, rutinas y ejercicios en la app.
          </li>
          <li>
            <b>Eliminar</b> tus datos: Ajustes → Cuenta → Eliminar cuenta, o entradas concretas en la app.
          </li>
          <li>
            <b>Oponerte</b> al tratamiento basado en nuestro interés legítimo, pedir que se <b>limite</b> y{" "}
            <b>retirar tu consentimiento</b> en cualquier momento con efecto para el futuro.
          </li>
        </List>
        <p>
          Para todo lo que no puedas hacer en la app, escribe a <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A> desde la
          dirección de correo de tu cuenta. Respondemos en un plazo de 30 días.
        </p>
      </Section>

      <Section title="11. Menores">
        <p>
          Gym 2.0 no está destinado a menores de 16 años. Si tienes menos de 16 años, no crees una cuenta. Si nos enteramos de que
          un menor de 16 años tiene una cuenta, la eliminamos.
        </p>
      </Section>

      <Section title="12. Cambios en esta política">
        <p>
          Actualizamos esta política cuando Gym 2.0 cambia la forma en que trata los datos. La versión actual está siempre
          disponible en <A href="https://gym2.app/privacy">gym2.app/privacy</A>, con la fecha de la última actualización al
          principio. Si un cambio es importante para ti, te lo comunicamos en la app o por correo.
        </p>
      </Section>
    </LegalPage>
  );
}
