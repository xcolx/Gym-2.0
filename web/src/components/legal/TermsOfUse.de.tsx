import { A, LegalPage, List, Section } from "@/components/ui/LegalPage";
import { TERMS_ROUTE } from "@/lib/auth/routes";

import { CONTACT_EMAIL, LAST_UPDATED, SOURCE_CODE_URL } from "./TermsOfUse";

// The German translation of TermsOfUse.tsx, which is the binding version. Change both together.

export function TermsOfUseDe() {
  return (
    <LegalPage language="de" route={TERMS_ROUTE} title="Nutzungsbedingungen" lastUpdated={LAST_UPDATED}>
      <Section title="Zusammenfassung">
        <List>
          <li>
            Gym 2.0 ist ein kostenloses, privates Projekt, um deine Trainings aufzuzeichnen, mit Freunden zu chatten und
            Gym-AI zu fragen.
          </li>
          <li>
            Es gibt <b>keine Toleranz für anstößige Inhalte oder missbräuchliche Benutzer</b>. Melde sie in der App oder per
            E-Mail. Meldungen werden innerhalb von 24 Stunden geprüft, der Inhalt wird entfernt und die Benutzer, die ihn
            gepostet haben, werden gesperrt.
          </li>
          <li>Gym 2.0 und Gym-AI geben keine medizinische Beratung. Du trainierst auf eigene Gefahr.</li>
          <li>
            Du kannst dein Konto jederzeit unter Einstellungen → Konto löschen. 30 Tage lang bekommst du es zurück, indem du
            dich wieder anmeldest, danach wird es endgültig entfernt.
          </li>
          <li>
            Der Quellcode ist Open Source unter der GNU AGPL v3. Diese Bedingungen gelten für den Dienst, den wir betreiben,
            nicht für den Code.
          </li>
        </List>
      </Section>

      <Section title="1. Zustimmung">
        <p>
          Diese Bedingungen gelten für die iOS-App von Gym 2.0, die Web-App unter gym2.app und den Server, den sie verwenden
          (api.gym2.app), zusammen „Gym 2.0“, bereitgestellt von Colin Rüegg, Schweiz („wir“). Indem du ein Konto erstellst
          oder Gym 2.0 nutzt, stimmst du diesen Bedingungen und der{" "}
          <A href="https://gym2.app/de/privacy">Datenschutzerklärung</A> zu, die erklärt, wie deine Daten verarbeitet
          werden. Wenn du nicht zustimmst, nutze Gym 2.0 nicht.
        </p>
        <p>
          Diese Bedingungen gelten nur für Gym 2.0, wie wir es betreiben. Kopien oder veränderte Versionen von Gym 2.0, die
          andere betreiben (siehe Abschnitt 12), werden nicht von uns bereitgestellt, und diese Bedingungen und unsere
          Datenschutzerklärung gelten für sie nicht.
        </p>
      </Section>

      <Section title="2. Wer Gym 2.0 nutzen kann">
        <List>
          <li>Du musst mindestens 16 Jahre alt sein.</li>
          <li>
            Ein Konto pro Person. Behalte dein Passwort für dich, du bist dafür verantwortlich, was mit deinem Konto
            geschieht.
          </li>
          <li>
            Dein Benutzername ist für andere Benutzer sichtbar. Er darf sich nicht als jemand anderes ausgeben und nicht
            beleidigend sein, sonst ändern oder entfernen wir ihn.
          </li>
        </List>
      </Section>

      <Section title="3. Deine Inhalte">
        <p>
          Deine Inhalte sind alles, was du zu Gym 2.0 hinzufügst: Trainings, Trainingspläne, Übungen, Bilder,
          Chatnachrichten und -fotos, Kommentare, Gruppennamen und -bilder, dein Profil und deine Unterhaltungen mit
          Gym-AI. Sie gehören weiterhin dir. Du gibst uns die Erlaubnis, sie zu speichern, zu verarbeiten und
          anzuzeigen, soweit es für den Betrieb von Gym 2.0 nötig ist, z. B. um sie mit deinen Geräten zu
          synchronisieren und den Mitgliedern eines Chats deine Nachrichten, deinen Freunden die Trainings, die du
          postest, und allen, die einen Post sehen können, deine Kommentare dazu anzuzeigen. Ein Training wird nur
          gepostet, wenn du es willst, und du kannst es jederzeit aus dem Feed entfernen. Wenn wir eine von dir
          erstellte Übung für alle Benutzer verifizieren, überarbeiten wir sie zuerst, ersetzen ihre Beschreibung und
          Bilder und zeigen sie ohne deinen Namen an. Die Erlaubnis endet, wenn du den Inhalt oder dein Konto löschst,
          wie in der Datenschutzerklärung beschrieben, außer bei verifizierten Übungen: Sie bleiben für alle Benutzer
          verfügbar, weiterhin ohne deinen Namen.
        </p>
        <p>
          Du darfst nur Inhalte hinzufügen, die du teilen darfst, z. B. Fotos, die du selbst aufgenommen hast.
        </p>
      </Section>

      <Section title="4. Keine anstößigen Inhalte oder missbräuchlichen Benutzer">
        <p>
          Gym 2.0 hat <b>null Toleranz</b> für anstößige Inhalte und missbräuchliche Benutzer. Du darfst keine Inhalte
          posten, senden oder hochladen und dich nicht so verhalten, dass dies:
        </p>
        <List>
          <li>andere belästigt, bedroht, mobbt, stalkt oder einschüchtert;</li>
          <li>
            hasserfüllt ist oder Menschen wegen ihrer Herkunft, ihrer Religion, ihres Geschlechts, ihrer sexuellen
            Orientierung, einer Behinderung oder ähnlicher Merkmale diskriminiert;
          </li>
          <li>sexuell explizit oder pornografisch ist oder Minderjährige in irgendeiner Weise sexualisiert;</li>
          <li>Gewalt, Selbstverletzung oder Tierquälerei zeigt oder verherrlicht;</li>
          <li>für illegale Aktivitäten, Drogen oder Dopingmittel oder Waffen wirbt;</li>
          <li>Spam, Werbung, Betrug oder Phishing ist;</li>
          <li>
            das Urheberrecht, die Privatsphäre oder andere Rechte anderer verletzt, z. B. indem ihre persönlichen Daten oder
            Fotos ohne ihre Einwilligung geteilt werden;
          </li>
          <li>andere Personen nachahmt oder sonst rechtswidrig ist.</li>
        </List>
        <p>
          <b>Blockieren und Melden</b>: Du kannst jeden Benutzer blockieren, dann kann er dir keine
          Freundschaftsanfragen und direkten Nachrichten mehr senden, und ihr seht die Posts und Kommentare des anderen
          nicht mehr. Benutzer, Gruppen und Nachrichten kannst du in der App mit einem Grund melden: eine Nachricht
          durch langes Drücken (oder Rechtsklick), eine Gruppe oder ein Mitglied in den Chat-Infos, den Verfasser eines
          Kommentars im Menü des Kommentars und einen
          Benutzer auch beim Blockieren (Blockieren und melden). Du kannst jeden Kommentar zu deinen eigenen Posts
          löschen. Du kannst Benutzer und Inhalte auch per E-Mail an{" "}
          <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A> melden.
        </p>
        <p>
          <b>Was wir tun</b>: Wir prüfen jede Meldung innerhalb von 24 Stunden. Anstößige Inhalte werden entfernt, und
          Benutzer, die sie gepostet haben, werden je nach Schwere verwarnt, vorübergehend oder dauerhaft gesperrt. Illegale
          Inhalte können den Behörden gemeldet werden. Wir können auch ohne Meldung Inhalte entfernen und Konten sperren, die
          gegen diese Bedingungen verstoßen.
        </p>
        <p>
          <b>Automatische Prüfung von Bildern und Texten</b>: Profilbilder, Gruppenbilder und Chatfotos werden beim
          Hochladen automatisch auf Nacktheit geprüft. Bilder, in denen mit ausreichender Sicherheit Nacktheit gefunden
          wird, werden abgelehnt, und eine Nachricht teilt dir das mit. Bilder mit möglicher Nacktheit werden uns
          automatisch
          gemeldet, ob sie abgelehnt wurden oder nicht, und wie die Meldungen von Benutzern geprüft. Nachrichten in
          Gruppenchats und Kommentare, die nicht erlaubte Wörter enthalten, werden abgelehnt und uns auf dieselbe Weise
          gemeldet. Die Prüfung kann Fehler machen: Wenn etwas von dir zu Unrecht abgelehnt wurde, schreib uns
          an <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>. Über
          Verwarnungen und vorübergehende oder dauerhafte Sperren entscheidet nur ein Mensch, nie die Prüfung allein.
        </p>
      </Section>

      <Section title="5. Faire Nutzung von Gym 2.0">
        <p>Unterlasse es:</p>
        <List>
          <li>
            auf Konten oder Daten anderer zuzugreifen oder zu versuchen, Blockierungen, Sperren oder Grenzen zu umgehen;
          </li>
          <li>
            die Server anzugreifen, zu überlasten oder zu scannen oder mit automatisierten Skripten oder Bots auf Gym 2.0
            zuzugreifen;
          </li>
          <li>
            die Inhalte anderer Benutzer zu kopieren oder Daten aus Gym 2.0 zu sammeln, z. B. um sie in einem anderen Dienst
            zu verwenden.
          </li>
        </List>
      </Section>

      <Section title="6. Gesundheit und Fitness">
        <p>
          Gym 2.0 ist ein Trainingstagebuch und kein Medizinprodukt. Vorgeschlagene Trainings, Statistiken und Antworten von
          Gym-AI sind allgemeine Informationen und <b>keine medizinische Beratung</b>. Sprich mit einem Arzt oder einer
          Ärztin, bevor du mit einem neuen Training beginnst, besonders wenn du gesundheitliche Probleme hast, schwanger oder
          verletzt bist. Hör auf zu trainieren, wenn du Schmerzen, Schwindel oder Atemnot verspürst. Du trainierst auf eigene
          Gefahr.
        </p>
      </Section>

      <Section title="7. Gym-AI">
        <p>
          Gym-AI antwortet automatisch mit einem Sprachmodell und kann falsch, unvollständig oder unangemessen antworten.
          Prüfe wichtige Informationen selbst und verlass dich bei Entscheidungen über deine Gesundheit nicht darauf.
          Verwende Gym-AI nicht, um Inhalte zu erstellen, die Abschnitt 4 verbietet. Antworten können bis zu zwei Minuten
          dauern, und Gym-AI ist möglicherweise zeitweise nicht verfügbar.
        </p>
      </Section>

      <Section title="8. Verfügbarkeit und Änderungen">
        <p>
          Gym 2.0 wird kostenlos, wie es ist und je nach Verfügbarkeit bereitgestellt. Wir versuchen, es am Laufen und deine
          Daten sicher zu halten, können aber nicht garantieren, dass es immer verfügbar und fehlerfrei ist oder dass keine
          Daten verloren gehen. Alte Versionen der Apps funktionieren möglicherweise nicht mehr mit dem Server und müssen
          aktualisiert werden. Wir können Funktionen ändern oder hinzufügen, und wir können Gym 2.0 einstellen; in diesem Fall
          informieren wir dich im Voraus, damit du deine Daten herunterladen kannst.
        </p>
      </Section>

      <Section title="9. Dein Konto beenden">
        <p>
          Du kannst dein Konto jederzeit löschen: Einstellungen → Konto → Konto löschen. Du wirst überall abgemeldet,
          und deine Nachrichten, direkten Chats, Gruppenmitgliedschaften und dein Profilbild werden sofort gelöscht.
          Deine Posts und Kommentare werden anderen nicht mehr angezeigt.
        </p>
        <p>
          Das Konto selbst und seine übrigen Daten werden 30 Tage aufbewahrt und dann endgültig entfernt. Während dieser
          30 Tage reaktiviert eine Anmeldung mit deiner E-Mail-Adresse und deinem Passwort das Konto mit den noch
          vorhandenen Daten (wie deinen Trainings, Posts, Kommentaren, Trainingsplänen, Übungen und Freunden), was wir
          dir per E-Mail mitteilen. Was sofort gelöscht wurde, wird nicht wiederhergestellt. Wenn du dein Passwort
          vergessen hast, kannst du es in dieser Zeit noch zurücksetzen; das Zurücksetzen allein reaktiviert das Konto
          nicht, erst die Anmeldung danach. Wenn du dich nicht anmeldest, ist nichts weiter nötig, damit das Konto
          entfernt wird. Bis dahin bleiben sein Benutzername und seine E-Mail-Adresse reserviert, es kann damit also
          kein neues Konto erstellt werden.
        </p>
        <p>
          Wir können Konten sperren oder löschen, die gegen diese Bedingungen verstoßen, in schweren Fällen ohne
          Vorankündigung, sowie Konten, bei denen dies zum Schutz anderer Benutzer oder von Gym 2.0 nötig ist.
        </p>
      </Section>

      <Section title="10. Haftung">
        <p>
          Soweit das Gesetz es zulässt, haften wir nicht für Schäden aus der Nutzung von Gym 2.0, seinen Inhalten, von Gym-AI
          oder der Inhalte anderer Benutzer und auch nicht für verlorene Daten. Dies beschränkt nicht die Haftung für Vorsatz
          oder grobe Fahrlässigkeit oder dort, wo das Gesetz eine Beschränkung nicht erlaubt.
        </p>
      </Section>

      <Section title="11. iOS-App aus dem App Store">
        <p>Für die iOS-App gilt zusätzlich:</p>
        <List>
          <li>
            Diese Bedingungen sind eine Vereinbarung zwischen dir und uns, nicht mit Apple. Allein wir, nicht Apple, sind für
            die App und ihre Inhalte verantwortlich. Deine Nutzung der App muss auch den Nutzungsregeln der Bedingungen für
            Apple-Mediendienste (Apple Media Services Terms and Conditions) entsprechen.
          </li>
          <li>Apple ist nicht verpflichtet, Wartung oder Support für die App zu leisten.</li>
          <li>
            Wenn die App eine geltende Gewährleistung nicht erfüllt, kannst du Apple benachrichtigen, und Apple erstattet dir
            den Kaufpreis, falls es einen gab. Darüber hinaus hat Apple keine Gewährleistungspflichten in Bezug auf die App.
          </li>
          <li>
            Wir, nicht Apple, sind dafür verantwortlich, Ansprüche von dir oder Dritten im Zusammenhang mit der App zu
            behandeln, etwa Produkthaftungsansprüche, Ansprüche, dass sie gesetzliche Anforderungen nicht erfüllt, Ansprüche
            aus Verbraucher- oder Datenschutz und Ansprüche, dass sie geistige Eigentumsrechte anderer verletzt.
          </li>
          <li>
            Du bestätigst, dass du dich nicht in einem Land befindest, das einem Embargo der US-Regierung unterliegt oder als
            „Terroristen unterstützend“ eingestuft ist, und dass du auf keiner Liste verbotener oder eingeschränkter Parteien
            der US-Regierung stehst.
          </li>
          <li>
            Apple und seine Tochtergesellschaften sind Drittbegünstigte dieser Bedingungen und können sie dir gegenüber
            durchsetzen.
          </li>
        </List>
      </Section>

      <Section title="12. Quellcode">
        <p>
          Der Quellcode von Gym 2.0 ist unter <A href={SOURCE_CODE_URL}>github.com/xcolx/Gym-2.0</A> unter der GNU Affero
          General Public License Version 3 mit zusätzlichen Bedingungen verfügbar. Nach dieser Lizenz darfst du ihn kopieren,
          verändern und selbst betreiben, auch für einen eigenen Dienst, solange du die Lizenz einhältst: Du musst den
          Quellcode deiner Version ihren Benutzern unter derselben Lizenz zugänglich machen, auch denen, die sie über das
          Internet nutzen, und Versionen mit einer Benutzeroberfläche müssen den Hinweis „Based on Gym 2.0 by Colin Rüegg -
          www.colinrueegg.com“ anzeigen. Der Name Gym 2.0 und sein Logo sind nicht lizenziert, eine veränderte Version darf
          also nicht als das Original ausgegeben werden. Die genauen Bedingungen stehen in den Dateien LICENSE und NOTICE des
          Repositorys.
        </p>
        <p>
          Die Lizenz gilt für den Code, diese Bedingungen gelten für deine Nutzung des Dienstes, den wir betreiben. Wenn sie
          voneinander abweichen, gilt für den Code die Lizenz. Eine eigene Kopie zu betreiben gibt dir keine Rechte an unseren
          Servern oder an den Daten und Inhalten unserer Benutzer.
        </p>
      </Section>

      <Section title="13. Änderungen dieser Bedingungen">
        <p>
          Wir können diese Bedingungen aktualisieren, wenn sich Gym 2.0 ändert. Die aktuelle Version ist immer unter{" "}
          <A href="https://gym2.app/tos">gym2.app/tos</A> verfügbar, mit dem Datum der letzten Aktualisierung am Anfang. Wenn
          eine Änderung für dich wichtig ist, informieren wir dich in der App oder per E-Mail. Wenn du Gym 2.0 danach weiter
          nutzt, akzeptierst du die neuen Bedingungen.
        </p>
      </Section>

      <Section title="14. Recht und Kontakt">
        <p>
          Diese Bedingungen unterliegen Schweizer Recht. Zwingende Verbraucherschutzgesetze des Landes, in dem du lebst,
          bleiben anwendbar. Fragen zu diesen Bedingungen: <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>.
        </p>
      </Section>
    </LegalPage>
  );
}
