import { A, LegalPage, List, Section } from "@/components/ui/LegalPage";
import { TERMS_ROUTE } from "@/lib/auth/routes";

import { CONTACT_EMAIL, LAST_UPDATED, SOURCE_CODE_URL } from "./TermsOfUse";

// The Spanish translation of TermsOfUse.tsx, which is the binding version. Change both together.

export function TermsOfUseEs() {
  return (
    <LegalPage language="es" route={TERMS_ROUTE} title="Términos de uso" lastUpdated={LAST_UPDATED}>
      <Section title="Resumen">
        <List>
          <li>
            Gym 2.0 es un proyecto privado y gratuito para registrar tus entrenamientos, chatear con amigos y preguntar a
            Gym-AI.
          </li>
          <li>
            <b>No se tolera el contenido inaceptable ni a los usuarios abusivos</b>. Denúncialos en la app o por correo. Las
            denuncias se revisan en un plazo de 24 horas, el contenido se elimina y se expulsa a los usuarios que lo publicaron.
          </li>
          <li>Gym 2.0 y Gym-AI no dan consejo médico. Entrenas bajo tu propia responsabilidad.</li>
          <li>
            Puedes eliminar tu cuenta en cualquier momento en Ajustes → Cuenta. Durante 30 días la recuperas si vuelves a iniciar
            sesión, después se borra definitivamente.
          </li>
          <li>
            El código fuente es abierto bajo la GNU AGPL v3. Estos términos se aplican al servicio que operamos, no al código.
          </li>
        </List>
      </Section>

      <Section title="1. Aceptación">
        <p>
          Estos términos se aplican a la app de iOS de Gym 2.0, a la app web en gym2.app y al servidor que usan (api.gym2.app),
          en conjunto “Gym 2.0”, que presta Colin Rüegg, Suiza (“nosotros”). Al crear una cuenta o usar Gym 2.0 aceptas estos
          términos y la <A href="https://gym2.app/es/privacy">Política de privacidad</A>, que explica cómo se tratan tus datos. Si
          no estás de acuerdo, no uses Gym 2.0.
        </p>
        <p>
          Estos términos solo se aplican a Gym 2.0 tal como lo operamos nosotros. Las copias o versiones modificadas de Gym 2.0
          operadas por otras personas (consulta la sección 12) no las prestamos nosotros, y estos términos y nuestra Política de
          privacidad no se aplican a ellas.
        </p>
      </Section>

      <Section title="2. Quién puede usar Gym 2.0">
        <List>
          <li>Debes tener al menos 16 años.</li>
          <li>
            Una persona por cuenta. No compartas tu contraseña, eres responsable de lo que se hace con tu cuenta.
          </li>
          <li>
            Tu nombre de usuario es visible para otros usuarios. No debe suplantar a otras personas ni ser ofensivo, o lo
            cambiaremos o eliminaremos.
          </li>
        </List>
      </Section>

      <Section title="3. Tu contenido">
        <p>
          Tu contenido es todo lo que añades a Gym 2.0: entrenamientos, rutinas, ejercicios, imágenes, mensajes y fotos
          de chat, comentarios, nombres e imágenes de grupos, tu perfil y tus conversaciones con Gym-AI. Sigue siendo
          tuyo. Nos das permiso para guardarlo, tratarlo y mostrarlo en la medida necesaria para operar Gym 2.0, p. ej.,
          para sincronizarlo con tus dispositivos y mostrar tus mensajes a los miembros de un chat, los entrenamientos
          que publicas a tus amigos, y tus comentarios en una publicación a todos los que pueden verla. Un entrenamiento
          solo se publica si tú lo decides, y puedes quitarlo del feed en cualquier momento. Si verificamos para todos
          los usuarios un ejercicio que has creado, primero lo revisamos, sustituimos su descripción y sus imágenes, y
          lo mostramos sin tu nombre. El permiso termina cuando eliminas el contenido o tu cuenta, como se describe en
          la Política de privacidad, excepto para los ejercicios verificados: siguen disponibles para todos los
          usuarios, igualmente sin tu nombre.
        </p>
        <p>
          Solo puedes añadir contenido que tengas derecho a compartir, p. ej., fotos que has tomado tú.
        </p>
      </Section>

      <Section title="4. Sin contenido inaceptable ni usuarios abusivos">
        <p>
          Gym 2.0 tiene <b>tolerancia cero</b> con el contenido inaceptable y los usuarios abusivos. No debes publicar, enviar ni
          subir contenido, ni comportarte de una manera, que:
        </p>
        <List>
          <li>acose, amenace, hostigue, aceche o intimide a otras personas;</li>
          <li>
            incite al odio o discrimine a personas por su origen, religión, género, orientación sexual, discapacidad o
            características similares;
          </li>
          <li>sea sexualmente explícito o pornográfico, o sexualice a menores de cualquier forma;</li>
          <li>muestre o glorifique la violencia, las autolesiones o la crueldad con los animales;</li>
          <li>promueva actividades ilegales, drogas o sustancias dopantes, o armas;</li>
          <li>sea spam, publicidad, una estafa o phishing;</li>
          <li>
            infrinja los derechos de autor, la privacidad u otros derechos de otras personas, p. ej., al compartir sus datos
            personales o fotos sin su consentimiento;
          </li>
          <li>suplante a otras personas o sea ilegal por cualquier otro motivo.</li>
        </List>
        <p>
          <b>Bloquear y denunciar</b>: puedes bloquear a cualquier usuario, lo que impide que te envíe solicitudes de
          amistad y mensajes directos, y ninguno de los dos ve ya las publicaciones y los comentarios del otro. Puedes
          denunciar usuarios, grupos y mensajes con un motivo en la app: un mensaje con una pulsación larga (o clic
          derecho), un grupo o un miembro en la información del chat, al autor de un comentario en el menú del
          comentario, y un usuario también al bloquearlo (Bloquear y denunciar). Puedes eliminar cualquier comentario en
          tus propias publicaciones. También puedes denunciar usuarios y contenido por correo a{" "}
          <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>.
        </p>
        <p>
          <b>Qué hacemos</b>: revisamos cada denuncia en un plazo de 24 horas. El contenido inaceptable se elimina, y los usuarios
          que lo publicaron reciben una advertencia, una suspensión o una expulsión permanente, según la gravedad. El contenido
          ilegal puede comunicarse a las autoridades. También podemos eliminar contenido y suspender cuentas que incumplan estos
          términos sin que haya una denuncia.
        </p>
        <p>
          <b>Comprobación automática de imágenes y textos</b>: cuando subes imágenes de perfil, imágenes de grupo y
          fotos de chat, se comprueba automáticamente si contienen desnudez. Las imágenes en las que se encuentra
          desnudez con suficiente certeza se rechazan, con un mensaje que te lo indica. Las imágenes con posible
          desnudez se nos denuncian
          automáticamente, se hayan rechazado o no, y se revisan como las denuncias de los usuarios. Los mensajes en
          chats de grupo y los comentarios que contienen palabras no permitidas se rechazan y se nos denuncian de la
          misma manera. La comprobación puede cometer errores: si algo tuyo se ha rechazado por error, escríbenos
          a <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>. Solo una
          persona decide sobre advertencias, suspensiones y expulsiones, nunca la comprobación por sí sola.
        </p>
      </Section>

      <Section title="5. Uso correcto de Gym 2.0">
        <p>No debes:</p>
        <List>
          <li>acceder a cuentas o datos de otras personas, ni intentar eludir bloqueos, expulsiones o límites;</li>
          <li>
            atacar, sobrecargar o escanear los servidores, ni usar scripts automatizados o bots para acceder a Gym 2.0;
          </li>
          <li>
            copiar el contenido de otros usuarios ni recopilar datos de Gym 2.0, p. ej., para usarlos en otro servicio.
          </li>
        </List>
      </Section>

      <Section title="6. Salud y forma física">
        <p>
          Gym 2.0 es un diario de entrenamiento y no un producto sanitario. Los entrenamientos sugeridos, las estadísticas y las
          respuestas de Gym-AI son información general y <b>no son consejo médico</b>. Consulta a un médico antes de empezar un
          entrenamiento nuevo, sobre todo si tienes problemas de salud, estás embarazada o tienes una lesión. Deja de entrenar si
          sientes dolor, mareo o falta de aire. Entrenas bajo tu propia responsabilidad.
        </p>
      </Section>

      <Section title="7. Gym-AI">
        <p>
          Gym-AI responde automáticamente con un modelo de lenguaje y puede dar respuestas incorrectas, incompletas o inapropiadas.
          Comprueba tú mismo la información importante y no te bases en ella para tomar decisiones sobre tu salud. No uses Gym-AI
          para crear contenido que la sección 4 prohíbe. Las respuestas pueden tardar hasta dos minutos, y es posible que Gym-AI no
          esté disponible en algunos momentos.
        </p>
      </Section>

      <Section title="8. Disponibilidad y cambios">
        <p>
          Gym 2.0 se ofrece gratis, tal cual y según disponibilidad. Intentamos mantenerlo en funcionamiento y tus datos seguros,
          pero no podemos garantizar que esté siempre disponible, que no tenga errores o que no se pierdan datos. Es posible que las
          versiones antiguas de las apps dejen de funcionar con el servidor y haya que actualizarlas. Podemos cambiar o añadir
          funciones, y podemos poner fin a Gym 2.0, en cuyo caso te avisamos con antelación para que puedas descargar tus datos.
        </p>
      </Section>

      <Section title="9. Cancelar tu cuenta">
        <p>
          Puedes eliminar tu cuenta en cualquier momento en Ajustes → Cuenta → Eliminar cuenta. Se cierra tu sesión en
          todas partes, y tus mensajes, chats directos, pertenencias a grupos e imagen de perfil se eliminan de
          inmediato. Tus publicaciones y comentarios dejan de mostrarse a los demás.
        </p>
        <p>
          La cuenta en sí y el resto de sus datos se conservan 30 días y después se borran definitivamente. Durante
          estos 30 días, iniciar sesión con tu correo y tu contraseña reactiva la cuenta con los datos que aún existen
          (como tus entrenamientos, publicaciones, comentarios, rutinas, ejercicios y amigos), y te lo comunicamos por
          correo. Lo que se eliminó de inmediato no se restaura. Si has olvidado tu contraseña, aún puedes restablecerla
          durante este tiempo; restablecerla no reactiva por sí solo la cuenta, iniciar sesión después sí. Si no inicias
          sesión, no hace falta nada más para que se borre la cuenta. Hasta entonces, su nombre de usuario y su
          dirección de correo quedan reservados, así que no se puede crear una cuenta nueva con ellos.
        </p>
        <p>
          Podemos suspender o eliminar cuentas que incumplan estos términos, en casos graves sin previo aviso, y cuentas cuando sea
          necesario para proteger a otros usuarios o a Gym 2.0.
        </p>
      </Section>

      <Section title="10. Responsabilidad">
        <p>
          En la medida en que la ley lo permita, no somos responsables de los daños derivados del uso de Gym 2.0, su contenido,
          Gym-AI o el contenido de otros usuarios, ni de la pérdida de datos. Esto no limita la responsabilidad por dolo o
          negligencia grave, ni cuando la ley no permite limitarla.
        </p>
      </Section>

      <Section title="11. App de iOS del App Store">
        <p>Para la app de iOS se aplica además lo siguiente:</p>
        <List>
          <li>
            Estos términos son un acuerdo entre tú y nosotros, no con Apple. Nosotros, y no Apple, somos los únicos responsables de
            la app y de su contenido. Tu uso de la app también debe cumplir las normas de uso de los Términos y Condiciones de los
            Servicios de Contenido de Apple (Apple Media Services Terms and Conditions).
          </li>
          <li>Apple no tiene ninguna obligación de prestar mantenimiento ni soporte para la app.</li>
          <li>
            Si la app no cumple alguna garantía aplicable, puedes notificarlo a Apple, y Apple te reembolsará el precio de compra,
            si lo hubo. Apple no tiene ninguna otra obligación de garantía con respecto a la app.
          </li>
          <li>
            Nosotros, y no Apple, somos responsables de atender cualquier reclamación tuya o de terceros relacionada con la app, como
            reclamaciones por responsabilidad del producto, por incumplimiento de requisitos legales, de protección del consumidor o
            de privacidad, y por infracción de derechos de propiedad intelectual de otras personas.
          </li>
          <li>
            Confirmas que no te encuentras en un país sujeto a un embargo del Gobierno de EE. UU. o designado como “patrocinador del
            terrorismo”, y que no figuras en ninguna lista de partes prohibidas o restringidas del Gobierno de EE. UU.
          </li>
          <li>
            Apple y sus filiales son terceros beneficiarios de estos términos y pueden exigirte su cumplimiento.
          </li>
        </List>
      </Section>

      <Section title="12. Código fuente">
        <p>
          El código fuente de Gym 2.0 está disponible en <A href={SOURCE_CODE_URL}>github.com/xcolx/Gym-2.0</A> bajo la GNU Affero
          General Public License versión 3 con términos adicionales. Según esta licencia puedes copiarlo, modificarlo y operarlo tú
          mismo, también para un servicio propio, siempre que cumplas la licencia: debes poner el código fuente de tu versión a
          disposición de sus usuarios, incluidos los que la usan por internet, bajo la misma licencia, y las versiones con interfaz
          de usuario deben mostrar el aviso “Based on Gym 2.0 by Colin Rüegg - www.colinrueegg.com”. El nombre Gym 2.0 y su logotipo
          no están incluidos en la licencia, así que una versión modificada no debe presentarse como la original. Los términos
          exactos están en los archivos LICENSE y NOTICE del repositorio.
        </p>
        <p>
          La licencia se aplica al código, estos términos se aplican a tu uso del servicio que operamos. Si difieren, para el código
          se aplica la licencia. Operar tu propia copia no te da ningún derecho sobre nuestros servidores ni sobre los datos y el
          contenido de nuestros usuarios.
        </p>
      </Section>

      <Section title="13. Cambios en estos términos">
        <p>
          Podemos actualizar estos términos cuando Gym 2.0 cambie. La versión actual está siempre disponible en{" "}
          <A href="https://gym2.app/tos">gym2.app/tos</A>, con la fecha de la última actualización al principio. Si un cambio es
          importante para ti, te lo comunicamos en la app o por correo. Si sigues usando Gym 2.0 después, aceptas los nuevos
          términos.
        </p>
      </Section>

      <Section title="14. Ley aplicable y contacto">
        <p>
          Estos términos se rigen por la ley suiza. Las leyes imperativas de protección del consumidor del país en el que vives
          siguen siendo aplicables. Preguntas sobre estos términos: <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>.
        </p>
      </Section>
    </LegalPage>
  );
}
