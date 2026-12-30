import { A, H3, LegalPage, List, Section } from "@/components/ui/LegalPage";
import { PRIVACY_ROUTE } from "@/lib/auth/routes";

import { CONTACT_EMAIL, LAST_UPDATED, SOURCE_CODE_URL } from "./PrivacyPolicy";

// The German translation of PrivacyPolicy.tsx, which is the binding version. Change both together.

export function PrivacyPolicyDe() {
  return (
    <LegalPage language="de" route={PRIVACY_ROUTE} title="Datenschutz&shy;erklärung & Impressum" lastUpdated={LAST_UPDATED}>
      <Section title="Zusammenfassung">
        <List>
          <li>
            Gym 2.0 ist ein privates Projekt. Der Server, die Datenbank und das KI-Modell laufen auf Hardware, die der
            Entwickler in der Schweiz betreibt. Deine Daten werden nicht verkauft, nicht für Werbung verwendet und nicht
            zum Trainieren von KI-Modellen genutzt.
          </li>
          <li>
            Der Code der Apps und des Servers ist Open Source (<A href={SOURCE_CODE_URL}>github.com/xcolx/Gym-2.0</A>),
            du kannst also prüfen, wie sie mit deinen Daten umgehen.
          </li>
          <li>
            In den Apps gibt es keine Werbung, keine Analyse, kein Tracking und keine SDKs von Drittanbietern. Die
            einzigen externen Dienste sind Cloudflare, das den gesamten Datenverkehr an den Server weiterleitet,
            CrowdSec, das die IP-Adressen erkannter Angriffe erhält, und, wenn du Mitteilungen einschaltest, der
            Push-Dienst von Apple oder deines Browsers, der sie zustellt. Die E-Mails zu deinem Konto verschickt ein
            Mailserver, den der Entwickler betreibt.
          </li>
          <li>
            Du kannst jederzeit unter Einstellungen → Konto alle zu deinem Konto gespeicherten Daten herunterladen und
            dein Konto löschen.
          </li>
        </List>
      </Section>

      <Section title="1. Wer verantwortlich ist">
        <p>
          Diese Erklärung gilt für die iOS-App von Gym 2.0, die Web-App unter gym2.app und den Server, den sie verwenden
          (api.gym2.app). Verantwortlich für die Verarbeitung deiner Daten ist:
        </p>
        <address className="mt-3 not-italic">
          Colin Rüegg
          <br />
          Schweiz
          <br />
          E-Mail: <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>
        </address>
        <p>
          Schreib bei Fragen zu deinen Daten oder um deine Rechte auszuüben an diese E-Mail-Adresse. Diese Erklärung
          richtet sich nach dem Schweizer Bundesgesetz über den Datenschutz (DSG).
        </p>
        <p>
          Weil der Code von Gym 2.0 Open Source ist, können andere eigene Kopien davon betreiben. Für diese gilt diese
          Erklärung nicht: Wenn du eine Kopie nutzt, die jemand anderes betreibt, ist diese Person für deine Daten
          verantwortlich, und es gilt ihre eigene Datenschutzerklärung.
        </p>
      </Section>

      <Section title="2. Daten, die wir verarbeiten">
        <H3>Konto</H3>
        <List>
          <li>
            Deine E-Mail-Adresse, dein Benutzername und dein Passwort. Das Passwort wird nur als Hash gespeichert
            (bcrypt).
          </li>
          <li>
            Wenn du dich registrierst, deine E-Mail-Adresse änderst oder dein Passwort zurücksetzt: ein zeitlich
            begrenztes Token für den Link, den wir dir per E-Mail schicken, und die neue E-Mail-Adresse, bis du sie
            bestätigst.
          </li>
          <li>
            Dein Profilbild, dein Körpergewicht, deine App-Farbe, deine Gewichts- und Distanzeinheiten und dein
            Trainingszyklus (die Anzahl Tage, in denen du jeden Muskel einmal trainierst), wenn du sie einstellst, sowie
            welche Push-Mitteilungen du möchtest, ob deine Freunde erfahren, wenn du trainierst, wer deine Statistiken
            sieht und ob deine Trainings automatisch gepostet werden (Einstellungen).
          </li>
          <li>
            Deine App-Sprache und deine Übungssprache (Einstellungen). Die App-Sprache ist die deines Geräts oder Browsers,
            sofern du keine andere wählst. Die Apps senden sie an den Server, wenn du dich registrierst und wenn sie sich
            ändert, und wir verwenden sie für deine Push-Mitteilungen und E-Mails. Die Übungssprache ist die, in der der
            Server die Namen und Beschreibungen der Übungen, Muskeln und Geräte liefert. Sie ist Englisch, sofern du keine
            andere wählst.
          </li>
          <li>
            Technische Kontodaten: wann das Konto erstellt wurde, die letzte Anmeldung, die Anzahl fehlgeschlagener
            Anmeldungen (zum Schutz vor dem Erraten von Passwörtern), wann Benutzername, Profilbild, Körpergewicht oder
            Passwort zuletzt geändert wurden, wann du die Nutzungsbedingungen und diese Erklärung zuletzt akzeptiert hast,
            ob du die iOS-App, die Web-App oder beide nutzt und ob du das Tutorial abgeschlossen oder übersprungen hast,
            damit die Apps es nur einmal zeigen.
          </li>
        </List>

        <H3>Trainings und Übungen</H3>
        <p>
          Deine Trainings (Name, Datum, Dauer, Notizen, Übungen und Sätze mit Wiederholungen, Gewichten, Zeiten,
          Intensitäten und Distanzen), deine Trainingspläne, die Übungen, die du erstellst (Name, Beschreibung, Bilder,
          Muskeln und Equipment), welche Übungen dir gefallen oder nicht gefallen, deine Notizen zu Übungen sowie
          deine Hantelsets für den Scheibenrechner (Name, Gewicht der Stange und Farbe, Gewicht und Anzahl der Scheiben)
          und welches Set du ausgewählt hast. Notizen sind freier Text, den du nach Belieben hinzufügst, etwa wie ein Training lief, dass du krank warst oder die
          Einstellungen eines Geräts. Trainings, Notizen und Körpergewicht können etwas über deine Gesundheit aussagen,
          siehe Abschnitt 3.
        </p>

        <H3>Freunde, Chats und Moderation</H3>
        <List>
          <li>
            Deine Freunde, Freundschaftsanfragen, die du gesendet oder erhalten hast, und Benutzer, die du blockiert hast.
          </li>
          <li>
            Deine Chats: die Nachrichten und Fotos, die du sendest, die Standorte, die du darin teilst (die genauen
            Koordinaten, nur wenn du „Aktueller Standort“ wählst), die Gruppen, die du erstellst oder denen du beitrittst,
            ihre Namen und Bilder, und welche Nachrichten du gelesen hast.
          </li>
          <li>
            Deine Posts: welche Trainings du im Feed deiner Freunde gepostet hast, die Kommentare, die du zu Posts
            schreibst, und wann, und zu welchen Posts du gratuliert hast. Ein Training wird nur gepostet, wenn du es
            willst: nach dem Training, im Menü eines vergangenen Trainings oder wenn du „Trainings automatisch posten“
            unter Einstellungen → Datenschutz und Daten einschaltest.
          </li>
          <li>
            Wenn du einen Benutzer, eine Gruppe oder eine Nachricht meldest: was du gemeldet hast, den Grund, den du
            angibst, und wann, zusammen mit einer Kopie des gemeldeten Inhalts zu diesem Zeitpunkt (Benutzername und
            Profilbild, Name und Bild der Gruppe oder Text, Foto und Benutzername des Absenders der Nachricht). Dank der
            Kopie können wir die Meldung auch dann prüfen, wenn der Inhalt danach geändert oder gelöscht wird. Meldungen
            und ihre Kopien werden aufbewahrt, bis sie bearbeitet sind, auch wenn das gemeldete Konto, die Gruppe oder
            die Nachricht gelöscht wird.
          </li>
          <li>
            Automatische Prüfung von Bildern: Deine Profilbilder, Gruppenbilder und Chatfotos werden beim Hochladen auf
            Nacktheit geprüft, und zwar von einem Erkennungsmodell (NudeNet), das auf unserem eigenen Server läuft. Die
            Bilder werden dafür also an niemanden gesendet. Bilder, bei denen es sich sicher ist, werden abgelehnt. Findet
            es Nacktheit in einem Bild, ob abgelehnt oder nicht, erstellt es eine Meldung, wie es ein Benutzer tun würde,
            mit einer Kopie des Bildes, dem Namen der Gruppe oder dem Text der Nachricht, deinem Benutzernamen, den
            gefundenen Körperteilen und wie sicher es sich war. Diese Meldungen werden wie die anderen oben aufbewahrt,
            auch wenn du dein Konto löschst, und sind Teil deines Datenexports (Abschnitt 10). Zu Bildern ohne Befund wird
            nichts gespeichert. Bilder von Übungen werden nicht geprüft.
          </li>
          <li>
            Automatische Prüfung von Nachrichten in Gruppenchats und von Kommentaren: Der Text jeder Nachricht, die du
            an einen Gruppenchat sendest, und jedes Kommentars, den du zu einem Post schreibst, wird auf unserem Server
            mit einer Liste nicht erlaubter Wörter abgeglichen (Beschimpfungen, sexuelle Inhalte und Belästigung, siehe
            die Nutzungsbedingungen). Eine Nachricht oder ein Kommentar mit einem davon wird abgelehnt und nicht
            zugestellt. Dann wird eine Meldung erstellt, wie es ein Benutzer tun würde, mit einer Kopie des Textes,
            deinem Benutzernamen, dem Chat oder Post, an den du ihn gesendet hast, und wann. Diese Meldungen werden wie
            die anderen oben aufbewahrt, auch wenn du dein Konto löschst, und sind Teil deines Datenexports (Abschnitt
            10). Zu Nachrichten und Kommentaren, die die Prüfung bestehen, wird außer ihnen selbst nichts gespeichert.
            Nachrichten in privaten Chats werden nicht geprüft.
          </li>
        </List>

        <H3>Push-Mitteilungen</H3>
        <p>
          Nur wenn du auf einem Gerät Mitteilungen erlaubst: Wir benachrichtigen dich über neue Chatnachrichten,
          Freundschaftsanfragen, angenommene Freundschaftsanfragen, Gruppen, zu denen du hinzugefügt wirst, und Freunde,
          die gerade trainieren, und erinnern dich daran, ein Training zu beenden, sofern du eine Art nicht unter Einstellungen → Mitteilungen ausschaltest. Dafür speichern
          wir für jedes Gerät:
        </p>
        <List>
          <li>
            Auf dem iPhone: das Geräte-Token, das der Push-Dienst von Apple der App gibt, und ob es sich um eine
            Testversion der App handelt. In einem Browser: die Adresse des Push-Dienstes des Browsers dafür (das
            Abonnement) und die Schlüssel, mit denen die Mitteilungen dafür verschlüsselt werden.
          </li>
          <li>
            Zu welcher Anmeldesitzung es gehört, wann es registriert wurde und wann die App es zuletzt erneut registriert
            hat.
          </li>
          <li>
            Die Zeitzone des Geräts (z. B. Europe/Zurich), gespeichert bei deinem Konto, damit wir wissen, wann dein Tag
            beginnt.
          </li>
        </List>
        <p>
          Eine Mitteilung enthält den Namen des Absenders oder der Gruppe, den Anfang der Nachricht (bis zu 200 Zeichen)
          oder dass es ein Foto oder ein Standort ist (ohne die Koordinaten), und die Anzahl deiner ungelesenen
          Nachrichten. Sie wird auf unserem Server gespeichert, bis sie zugestellt ist, höchstens 24 Stunden. Wir
          speichern außerdem, welche Chats du stummgeschaltet hast, deren Nachrichten keine Mitteilungen senden, und wann
          eine Freundschaftsanfrage ihren Empfänger zuletzt benachrichtigt hat, damit dich die Anfragen derselben Person
          höchstens einmal pro Stunde benachrichtigen.
        </p>
        <p>
          <b>Trainierende Freunde</b>: Wenn eines deiner Trainings seit 5 Minuten läuft, erhalten deine Freunde eine
          Mitteilung mit deinem Benutzernamen, dass du trainierst, aber nichts über das Training selbst. Du kannst das
          unter Einstellungen → Datenschutz und Daten ausschalten. Ein Freund erhält sie nur, wenn er sie nicht
          ausgeschaltet hat, wenn er an diesem Tag nicht selbst schon ein Training begonnen hat (das prüfen wir auf
          unserem Server, du erfährst es nicht), höchstens einmal am Tag pro Freund und von höchstens 3 Freunden am Tag.
          Für diese Grenzen speichern wir, das Training welches Freundes wen an welchem Tag benachrichtigt hat. Benutzer,
          die du blockiert hast oder die dich blockiert haben, werden nicht benachrichtigt.
        </p>
        <p>
          <b>Trainingserinnerungen</b>: Wenn du ein laufendes Training seit 20 Minuten nicht geändert hast, erhältst du eine
          Mitteilung mit dem Namen des Trainings und der Frage, ob du vergessen hast, es zu beenden. Dafür speichern wir, wann
          du das Training zuletzt geändert hast und ob wir dich seither erinnert haben.
        </p>

        <H3>Unterhaltungen mit Gym-AI</H3>
        <p>
          Die Nachrichten, die du Gym-AI schreibst, die Antworten und die Titel der Unterhaltungen. Wie sie verarbeitet
          werden, steht in Abschnitt 5.
        </p>

        <H3>Anmeldesitzungen</H3>
        <p>
          Für jede Anmeldung: einen Hash des Sitzungstokens, ob es die iOS- oder die Web-App ist, die IP-Adresse bei der
          Anmeldung, wann die Sitzung erstellt und wann sie zuletzt verwendet wurde.
        </p>

        <H3>Server- und Verbindungsdaten</H3>
        <List>
          <li>
            Jede Anfrage an den Server läuft über Cloudflare (siehe Abschnitt 6) und wird vom Server mit der IP-Adresse,
            der Zeit, der angefragten Adresse und dem Antwortstatus protokolliert. Diese Protokolle dienen dazu, den
            Dienst am Laufen zu halten, Fehler zu finden und Angriffe abzuwehren.
          </li>
          <li>
            Die IP-Adresse wird kurzzeitig im Arbeitsspeicher verwendet, um die Anzahl der Anfragen zu begrenzen (Rate
            Limiting), z. B. gegen das Erraten von Passwörtern.
          </li>
          <li>
            Die Serverprotokolle werden von CrowdSec ausgewertet, einer Sicherheitssoftware auf dem Server, die Angriffe
            wie das Erraten von Passwörtern oder die Suche nach Schwachstellen erkennt und die IP-Adressen blockiert, von
            denen sie kommen. Was es weitergibt, steht in Abschnitt 6.
          </li>
          <li>
            Anonyme Statistiken der Anfragen pro Stunde (Route, Antwortstatus, Antwortzeit, API-Version und Plattform),
            ohne IP-Adressen und ohne Bezug zu einem Konto.
          </li>
        </List>
      </Section>

      <Section title="3. Warum wir deine Daten verarbeiten und Rechtsgrundlagen">
        <List>
          <li>
            <b>Um Gym 2.0 bereitzustellen</b> (Konto, Synchronisierung zwischen deinen Geräten, Trainings und
            Statistiken, Freunde, Posts, Chats, Gym-AI, E-Mails zum Konto und die Push-Mitteilungen, die du
            eingeschaltet hast): notwendig, um
            den Vertrag mit dir zu erfüllen, d. h. um den Dienst bereitzustellen, für den du dich registriert hast.
          </li>
          <li>
            <b>Gesundheitsbezogene Daten</b> (Trainings mit ihren Notizen, deine Notizen zu Übungen und das
            Körpergewicht): werden nur verarbeitet, weil du sie eingibst, um sie dir anzuzeigen und zu synchronisieren.
            Mit der Eingabe willigst du ausdrücklich darin ein. Du kannst jederzeit einzelne Einträge oder dein Konto
            löschen und widerrufst damit die Einwilligung für die Zukunft. Deine Freunde sehen ein Training mit seinen
            Notizen nur, wenn du es postest (siehe Abschnitt 4). Indem du es postest oder das automatische Posten
            einschaltest, willigst du auch darin ausdrücklich ein. Du kannst einen Post jederzeit entfernen.
          </li>
          <li>
            <b>Sicherheit und Betrieb</b> (Serverprotokolle, Rate Limiting, Angriffserkennung mit CrowdSec, Zähler
            fehlgeschlagener Anmeldungen, Sitzungen, Backups, anonyme Anfragestatistiken, Bearbeitung von Meldungen, die
            automatische Prüfung hochgeladener Bilder auf Nacktheit und von Nachrichten in Gruppenchats und Kommentaren
            auf nicht erlaubte Wörter): unser berechtigtes Interesse an einem sicheren, funktionierenden und
            missbrauchsfreien Dienst.
          </li>
          <li>
            <b>Gesetzliche Pflichten</b>, z. B. die Beantwortung von Behördenanfragen, wo das Gesetz dies verlangt.
          </li>
        </List>
        <p>
          Die einzigen automatisierten Entscheidungen sind die Ablehnung hochgeladener Bilder, in denen die automatische
          Prüfung Nacktheit findet, und von Nachrichten in Gruppenchats und Kommentaren, die nicht erlaubte Wörter
          enthalten (siehe Abschnitt 2). Sie betreffen nur das Hochladen, die Nachricht oder den Kommentar: Die
          Meldungen, die sie erstellen, werden von einem Menschen geprüft, und Entscheidungen über dein Konto, etwa eine
          Sperrung, trifft immer ein Mensch. Wenn du denkst, dass
          ein Bild, eine Nachricht oder ein Kommentar zu Unrecht abgelehnt wurde, schreib uns an{" "}
          <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>. Wir erstellen keine Profile für Werbung.
        </p>
      </Section>

      <Section title="4. Wer deine Daten sehen kann">
        <List>
          <li>
            <b>Jeder Benutzer</b>, der dich über deinen genauen Benutzernamen findet oder dir in einem Chat oder in den
            Kommentaren zu einem Post begegnet,
            sieht deinen Benutzernamen, dein Profilbild und deine App-Farbe. Wenn du bei „Statistiken sichtbar für“
            (Einstellungen → Datenschutz und Daten) „Alle“ wählst, sieht er auch deine Statistiken: die Gesamtwerte
            deiner Workouts (Anzahl Workouts, Trainingszeit, Sätze, Wiederholungen, Volumen und Distanz) und wie sie von
            Tag zu Tag gewachsen sind, aber nicht die Workouts selbst.
          </li>
          <li>
            <b>Deine Freunde</b> sehen zusätzlich deine App-Sprache und erhalten, sofern du es nicht ausschaltest, eine
            Mitteilung, wenn du seit 5 Minuten trainierst (siehe Abschnitt 2, Push-Mitteilungen). Sie sehen auch deine
            Statistiken, sofern du in derselben Einstellung nicht „Niemand“ wählst. In ihrem Feed sehen sie die
            Trainings, die du postest, auch die, die du gepostet hast, bevor ihr Freunde wurdet: Name, Datum, Dauer und
            Notizen des Trainings, seine Übungen mit der Anzahl ihrer Sätze, die Muskeln, die du trainiert hast, die
            Anzahl der Glückwünsche und die Kommentare, aber nicht deine Wiederholungen, Gewichte und anderen Werte.
          </li>
          <li>
            <b>Kommentare</b>, die du zu einem Post schreibst, sehen alle, die den Post sehen können, mit deinem
            Benutzernamen, deinem Profilbild und wann du sie geschrieben hast: der Benutzer, der ihn gepostet hat, und
            alle seine Freunde, auch wenn sie nicht deine Freunde sind. Benutzer, die du blockiert hast oder die dich
            blockiert haben, sehen sie nicht. Von den Glückwünschen sehen andere nur, wie viele es sind, nicht von wem.
          </li>
          <li>
            <b>Mitglieder eines Chats</b> sehen die darin gesendeten Nachrichten, Fotos und Standorte und wer Mitglied
            ist. <b>Öffentliche Gruppen</b> kann jeder Benutzer finden und ihnen beitreten, alles darin Gesendete ist also
            für alle Benutzer sichtbar.
          </li>
          <li>
            <b>Übungen</b>, die du erstellst, siehst nur du, abgesehen von ihren Namen und Muskeln in den Trainings, die
            du postest. Wenn der Entwickler eine Übung verifiziert, wird sie
            überarbeitet, und ihre Beschreibung und Bilder werden ersetzt, bevor andere Benutzer sie sehen können. Sie
            wird ohne deinen Namen angezeigt.
          </li>
          <li>
            <b>Der Entwickler</b> hat Zugriff auf die Datenbank, um den Dienst zu betreiben, deine Anfragen zu
            beantworten, Fehler zu beheben, Übungen zu prüfen und Meldungen und Missbrauch zu bearbeiten. Daten werden nur
            angesehen, wo es für diese Zwecke nötig ist.
          </li>
        </List>
        <p>
          Trainings, die du nicht postest, sowie deine Trainingspläne, Notizen zu Übungen, dein Körpergewicht, deine
          E-Mail-Adresse und deine Unterhaltungen mit Gym-AI werden anderen Benutzern nie angezeigt.
        </p>
      </Section>

      <Section title="5. Gym-AI">
        <p>
          Gym-AI ist Qwen3.5 4B, ein Sprachmodell mit offenen Gewichten des Qwen-Teams von Alibaba Cloud, das auf einem
          Server läuft, den der Entwickler betreibt (mit Ollama). Nur das Modell selbst stammt von Alibaba, es werden keine
          Daten dorthin gesendet. Deine Nachrichten werden an keinen KI-Anbieter und an keine anderen Dritten gesendet. Um
          zu antworten, erhält das Modell die aktuelle Unterhaltung (bis zu ihren letzten 50 Nachrichten) und sonst
          nichts: keine Trainings, Statistiken oder Profildaten. Die Unterhaltungen werden gespeichert, damit du sie wieder
          öffnen kannst, bis du sie oder dein Konto löschst. Sie werden nicht verwendet, um das Modell zu trainieren oder
          zu verbessern.
        </p>
        <p>
          Die Antworten werden automatisch erzeugt und können falsch sein. Sie sind keine medizinische Beratung. Gib keine
          Informationen über dich oder andere ein, die du nicht gespeichert haben möchtest.
        </p>
      </Section>

      <Section title="6. Dienstleister und Übermittlung ins Ausland">
        <p>
          Alles läuft auf Hardware, die der Entwickler in der Schweiz betreibt, auch der Mailserver, der die E-Mails zum
          Verifizieren deines Kontos, zum Bestätigen einer neuen E-Mail-Adresse und zum Zurücksetzen deines Passworts
          verschickt. Die einzigen anderen Anbieter sind:
        </p>
        <List>
          <li>
            <b>Cloudflare, Inc.</b> (USA) schützt gym2.app und api.gym2.app und leitet den gesamten Datenverkehr an den
            Server weiter (Reverse Proxy). Dafür verarbeitet Cloudflare deine IP-Adresse, technische Daten deines Geräts
            und Browsers und den Inhalt der Anfragen, den es unterwegs entschlüsselt und wieder verschlüsselt. Siehe die{" "}
            <A href="https://www.cloudflare.com/privacypolicy/">Datenschutzerklärung von Cloudflare</A>.
          </li>
          <li>
            <b>Apple</b> vertreibt die iOS-App über den App Store. Downloads, Käufe und die optionalen Analysedaten und
            Absturzberichte, die du in den iOS-Einstellungen mit App-Entwicklern teilen kannst, verarbeitet Apple nach
            seiner eigenen <A href="https://www.apple.com/legal/privacy/">Datenschutzerklärung</A>. Wir erhalten von Apple
            keine personenbezogenen Daten, die dich identifizieren.
          </li>
          <li>
            <b>Push-Dienste</b>, nur für die Mitteilungen, die du eingeschaltet hast. Auf dem iPhone werden sie vom Apple
            Push Notification Service der <b>Apple Inc.</b> (USA) zugestellt, der das Geräte-Token und den Inhalt der
            Mitteilung (siehe Abschnitt 2) erhält und sie nach der{" "}
            <A href="https://www.apple.com/legal/privacy/">Datenschutzerklärung</A> von Apple zustellt. In einem Browser
            werden sie vom Push-Dienst zugestellt, den der Browser verwendet und den der Hersteller des Browsers betreibt:
            Google für Chrome und die meisten Android-Browser, Mozilla für Firefox, Apple für Safari und Microsoft für
            Edge. Der Inhalt ist so verschlüsselt, dass nur dein Browser ihn lesen kann; der Push-Dienst erhält die Adresse
            des Abonnements, die Zeit und die Größe der Mitteilung. Wir senden diesen Diensten nur Mitteilungen.
          </li>
          <li>
            <b>CrowdSec SAS</b> (Frankreich): Wenn CrowdSec auf dem Server einen Angriff erkennt, meldet es die
            IP-Adresse, von der er kam, die Zeit und die Art des Angriffs an den zentralen Dienst von CrowdSec, der aus
            diesen Meldungen eine gemeinsame Sperrliste bekannter Angreifer erstellt. Die normale Nutzung von Gym 2.0 wird
            nicht gemeldet. Siehe die{" "}
            <A href="https://www.crowdsec.net/privacy-policy">Datenschutzerklärung von CrowdSec</A>.
          </li>
        </List>
        <p>
          Cloudflare und die Push-Dienste können Daten in den USA und anderen Ländern verarbeiten. Diese Übermittlungen
          stützen sich auf das Data Privacy Framework zwischen der Schweiz und den USA sowie zwischen der EU und den USA,
          nach dem Cloudflare zertifiziert ist (ebenso wie diejenigen Anbieter der Push-Dienste, die es sind), oder auf die
          von der Schweiz anerkannten Standardvertragsklauseln der Europäischen Kommission.
        </p>
        <p>
          Die nächtlichen Backups (siehe Abschnitt 8) werden auf dem Server verschlüsselt, bevor sie an einen Backup-Server
          gesendet werden, den der Entwickler betreibt. Dieser speichert also nur verschlüsselte Daten. Wir verkaufen oder
          vermieten deine Daten an niemanden.
        </p>
      </Section>

      <Section title="7. Auf deinem Gerät gespeicherte Daten">
        <H3>Web-App</H3>
        <List>
          <li>
            Ein Cookie mit deiner Sitzung (<code>session_token</code>). Es ist technisch notwendig, damit du angemeldet
            bleibst, HTTP-only (für Skripte nicht lesbar) und wird nur an gym2.app gesendet. Es gibt keine Tracking- oder
            Werbe-Cookies und deshalb auch kein Cookie-Banner.
          </li>
          <li>
            Eine Kopie deiner Daten in der Datenbank des Browsers (IndexedDB) sowie zwischengespeicherte Bilder und
            App-Dateien (Service Worker), damit die App offline funktioniert. Der Local Storage enthält den angemeldeten
            Benutzer, die App-Farbe, das Erscheinungsbild, ob du gefragt wirst, deine Trainings zu posten, und wann der
            Update-Hinweis zuletzt angezeigt wurde.
          </li>
          <li>
            Wenn du Mitteilungen einschaltest: Der Browser speichert das Push-Abonnement und zeigt die Mitteilungen an. Du
            kannst sie unter Einstellungen → Mitteilungen oder in den Einstellungen deines Browsers ausschalten.
          </li>
        </List>
        <H3>iOS-App</H3>
        <List>
          <li>
            Das Sitzungstoken im iOS-Schlüsselbund. Einträge im Schlüsselbund können auf dem Gerät bleiben, nachdem die
            App gelöscht wurde; eine neu installierte App entfernt es beim ersten Start.
          </li>
          <li>
            Eine Kopie deiner Daten in der Datenbank der App, zwischengespeicherte Bilder und Einstellungen (auch die
            Chats, die du stummgeschaltet hast), damit die App offline funktioniert.
          </li>
          <li>
            Wenn du Mitteilungen erlaubst: iOS zeigt sie an und behält die zugestellten in der Mitteilungszentrale. Du
            kannst sie jederzeit in der App „Einstellungen“ ausschalten.
          </li>
          <li>
            Auf Fotos wird nur zugegriffen, wenn du eines auswählst (Profilbild, Gruppenbild, Chatfoto, Bild einer Übung).
            Auf deinen Standort wird nur zugegriffen, wenn du in einem Chat deinen aktuellen Standort sendest. Dateien, die
            du importierst oder exportierst, bleiben auf deinem Gerät, bis du sie teilst.
          </li>
        </List>
        <p>
          Wenn du dich abmeldest oder dein Konto löschst, werden deine Daten vom Gerät entfernt. Im Browser kannst du sie
          auch entfernen, indem du die Websitedaten von gym2.app löschst.
        </p>
      </Section>

      <Section title="8. Wie lange wir Daten aufbewahren">
        <List>
          <li>
            <b>Konto und seine Inhalte</b>: solange dein Konto besteht. Was du löschst (Trainings, Pläne, Übungen,
            Chats,
            Nachrichten, Unterhaltungen mit Gym-AI), wird 30 Tage aufbewahrt, damit die Löschung alle deine Geräte
            erreicht, und danach endgültig entfernt. Hantelsets, Kommentare und Glückwünsche werden sofort entfernt.
            Wenn du einen Post entfernst, sehen ihn deine Freunde nicht mehr, aber seine Kommentare und Glückwünsche
            bleiben beim Training gespeichert und werden wieder angezeigt, wenn du es erneut postest.
          </li>
          <li>
            <b>Gelöschtes Konto</b>: Du wirst überall abgemeldet, deine Profilbilder werden entfernt, und die
            Nachrichten
            und Fotos, die du in Chats gesendet hast, werden sofort gelöscht, als hättest du jede selbst gelöscht. Deine
            direkten Chats werden gelöscht, und du verlässt deine Gruppen (eine Gruppe ohne Mitglieder wird gelöscht).
            Deine Posts, Kommentare und Glückwünsche werden niemandem mehr angezeigt. Das Konto und alle seine Daten
            werden 30 Tage später endgültig entfernt. Bis dahin reaktiviert eine Anmeldung mit deiner E-Mail-Adresse und
            deinem Passwort das Konto mit den noch vorhandenen Daten, was wir per E-Mail bestätigen; was sofort gelöscht
            wurde, wird nicht wiederhergestellt. Wenn sich in dieser Zeit jemand mit deiner E-Mail-Adresse registrieren
            will, teilen wir dir per E-Mail mit, dass das gelöschte Konto noch reaktiviert werden kann. Übungen, die für
            alle Benutzer verifiziert wurden, bleiben ohne deinen Namen verfügbar.
          </li>
          <li>
            <b>Unbestätigte Registrierungen</b>: werden nach 3 Tagen entfernt. Links in E-Mails laufen nach 24 Stunden
            (Verifizierung) oder 60 Minuten (Zurücksetzen des Passworts) ab.
          </li>
          <li>
            <b>Sitzungen</b>: bis du dich auf dem Gerät abmeldest, dein Passwort änderst (was alle anderen Sitzungen
            beendet), dein Konto löschst oder die Sitzung abläuft, je nachdem, wie oft sie verwendet wird, nach 30 Tagen
            bis 2 Jahren. Abgelaufene Sitzungen werden samt ihrer IP-Adresse innerhalb eines Tages gelöscht.
          </li>
          <li>
            <b>Push-Mitteilungen</b>: Ein Gerät wird entfernt, wenn seine Sitzung endet (z. B. wenn du dich darauf
            abmeldest), wenn du die Mitteilungen dafür ausschaltest, wenn der Push-Dienst meldet, dass es nicht mehr
            existiert, und wenn die App es 60 Tage lang nicht erneut registriert hat. Eine Mitteilung wird gelöscht, sobald
            sie zugestellt ist, und nach 24 Stunden, wenn sie nicht zugestellt werden konnte. Wann eine
            Freundschaftsanfrage zuletzt jemanden benachrichtigt hat, wird in der Nacht nach Ablauf der Stunde gelöscht,
            das Training welches Freundes wen benachrichtigt hat, nach 2 Tagen.
          </li>
          <li>
            <b>Serverprotokolle</b>: werden spätestens nach 15 Tagen automatisch gelöscht.
          </li>
          <li>
            <b>CrowdSec</b>: Sperren einer IP-Adresse dauern meist einige Stunden, die erkannten Angriffe werden nach
            kurzer Zeit vom Server gelöscht (standardmäßig nach 7 Tagen).
          </li>
          <li>
            <b>Anonyme Anfragestatistiken</b>: 90 Tage.
          </li>
          <li>
            <b>Backups</b>: Jede Nacht wird ein verschlüsseltes Backup der Datenbank und der Bilder erstellt und bis zu
            etwa 6 Monate aufbewahrt. Gelöschte Daten bleiben in älteren Backups, bis diese entfernt werden; Backups werden
            nur verwendet, um den Dienst nach einem Ausfall wiederherzustellen.
          </li>
        </List>
      </Section>

      <Section title="9. Sicherheit">
        <p>
          Alle Verbindungen sind verschlüsselt (HTTPS). Passwörter werden als bcrypt-Hashes und Sitzungstokens nur als
          Hashes gespeichert. Hochgeladene Bilder werden auf dem Server neu codiert, was Metadaten wie den Aufnahmeort
          eines Fotos entfernt. Backups sind verschlüsselt, und der Server kann nur neue Backups hinzufügen, bestehende aber
          nicht ändern oder löschen. Kein System ist vollkommen sicher, aber wir treffen angemessene Maßnahmen, um deine
          Daten zu schützen.
        </p>
      </Section>

      <Section title="10. Deine Rechte">
        <p>Je nach anwendbarem Recht hast du das Recht:</p>
        <List>
          <li>
            auf <b>Auskunft</b> über deine Daten und darauf, sie in einem übertragbaren Format zu erhalten:
            Einstellungen →
            Konto → Deine Daten herunterladen lädt eine ZIP-Datei mit allen zu deinem Konto gespeicherten Daten in einer
            JSON-Datei herunter, einschließlich der Meldungen, die die automatischen Prüfungen zu deinen hochgeladenen
            Bildern und deinen abgelehnten Chatnachrichten und Kommentaren erstellt haben, und der Bilder selbst. Die
            Geräte-Tokens und Abonnementadressen der Push-Mitteilungen sind wie die Sitzungstokens ausgelassen, die
            Geräte sind aufgeführt. Meldungen, die andere Benutzer über dich gesendet haben, sind nicht enthalten, um
            die Personen zu schützen, die gemeldet haben.
          </li>
          <li>
            auf <b>Berichtigung</b> deiner Daten: Dein Profil, deine Trainings, Pläne und Übungen kannst du in der App
            bearbeiten.
          </li>
          <li>
            auf <b>Löschung</b> deiner Daten: Einstellungen → Konto → Konto löschen oder einzelne Einträge in der App.
          </li>
          <li>
            der Verarbeitung aufgrund unseres berechtigten Interesses zu <b>widersprechen</b>, ihre <b>Einschränkung</b> zu
            verlangen und deine Einwilligung jederzeit mit Wirkung für die Zukunft zu <b>widerrufen</b>.
          </li>
        </List>
        <p>
          Für alles, was du in der App nicht selbst tun kannst, schreib von der E-Mail-Adresse deines Kontos an{" "}
          <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>. Wir antworten innerhalb von 30 Tagen.
        </p>
      </Section>

      <Section title="11. Kinder">
        <p>
          Gym 2.0 ist nicht für Kinder unter 16 Jahren gedacht. Wenn du unter 16 bist, erstelle kein Konto. Wenn wir
          erfahren, dass ein Kind unter 16 ein Konto hat, löschen wir es.
        </p>
      </Section>

      <Section title="12. Änderungen dieser Erklärung">
        <p>
          Wir aktualisieren diese Erklärung, wenn Gym 2.0 die Art der Datenverarbeitung ändert. Die aktuelle Version ist
          immer unter <A href="https://gym2.app/privacy">gym2.app/privacy</A> verfügbar, mit dem Datum der letzten
          Aktualisierung am Anfang. Wenn eine Änderung für dich wichtig ist, informieren wir dich in der App oder per
          E-Mail.
        </p>
      </Section>
    </LegalPage>
  );
}
