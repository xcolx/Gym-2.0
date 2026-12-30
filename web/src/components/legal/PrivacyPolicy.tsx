import { A, H3, LegalPage, List, Section } from "@/components/ui/LegalPage";
import { PRIVACY_ROUTE } from "@/lib/auth/routes";

// The privacy policy of the web app, the iOS app and the backend. Keep it in sync with the code when the data that is
// stored, who receives it, how long it is kept or the AI model (OLLAMA_MODEL, section 5) changes, and with the privacy
// manifest of the iOS app (PrivacyInfo.xcprivacy).
//
// This is the binding version. Change its translations (PrivacyPolicy.de.tsx, ...) with it, translations.test.tsx
// compares their structure.

// Users have to accept the policy again when this changes. Change PRIVACY_UPDATED_AT in backend/app/core/legal.py with it.
export const LAST_UPDATED = "December 30, 2026";
export const CONTACT_EMAIL = "privacy@colinrueegg.com";
export const SOURCE_CODE_URL = "https://github.com/xcolx/Gym-2.0";

export function PrivacyPolicy() {
  return (
    <LegalPage language="en" route={PRIVACY_ROUTE} title="Privacy Policy & Legal Notice" lastUpdated={LAST_UPDATED}>
      <Section title="Summary">
        <List>
          <li>
            Gym 2.0 is a private project. The server, the database and the AI model run on hardware the developer
            operates in Switzerland. Your data is not sold, not used for advertising and not used to train AI models.
          </li>
          <li>
            The code of the apps and the server is open source (<A href={SOURCE_CODE_URL}>github.com/xcolx/Gym-2.0</A>),
            so you can check how they handle your data.
          </li>
          <li>
            There are no ads, no analytics, no tracking and no third-party SDKs in the apps. The only external services
            are Cloudflare, which forwards all traffic to the server, CrowdSec, which receives the IP addresses of
            detected attacks, and, if you turn on notifications, the push service of Apple or of your browser, which
            delivers them. The emails for your account are sent by a mail server the developer operates.
          </li>
          <li>
            You can download all data stored about your account and delete your account at any time in Settings →
            Account.
          </li>
        </List>
      </Section>

      <Section title="1. Who is responsible">
        <p>
          This policy covers the Gym 2.0 iOS app, the web app at gym2.app and the server they use (api.gym2.app). The
          controller responsible for the processing of your data is:
        </p>
        <address className="mt-3 not-italic">
          Colin Rüegg
          <br />
          Switzerland
          <br />
          Email: <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>
        </address>
        <p>
          For any question about your data or to exercise your rights, write to this email address. This policy follows
          the Swiss Federal Act on Data Protection (FADP).
        </p>
        <p>
          Because the code of Gym 2.0 is open source, others can run their own copies of it. This policy doesn&apos;t
          cover them: if you use a copy run by someone else, that person is responsible for your data, and their own
          privacy policy applies.
        </p>
      </Section>

      <Section title="2. Data we process">
        <H3>Account</H3>
        <List>
          <li>Your email address, username and password. The password is only stored as a hash (bcrypt).</li>
          <li>
            When you sign up, change your email or reset your password: a time-limited token for the link we email you,
            and the new email address until you confirm it.
          </li>
          <li>
            Your profile image, bodyweight, app color, weight and distance units and training cycle (the number of days
            in which you train every muscle once), if you set them, and which push notifications you want, whether your
            friends are told when you work out, who can see your stats and whether your workouts are posted
            automatically (Settings).
          </li>
          <li>
            Your app language and your exercise language (Settings). The app language is the one of your device or browser,
            unless you choose another. The apps send it to the server when you sign up and when it changes, and we use it for
            your push notifications and emails. The exercise language is the one in which the server delivers the names and
            descriptions of the exercises, muscles and equipment. It is English, unless you choose another.
          </li>
          <li>
            Technical account data: when the account was created, the last login, the number of failed logins (to
            protect against password guessing), when the username, profile image, bodyweight or password were last
            changed, when you last accepted the Terms of Use and this policy, whether you use the iOS app, the web app
            or both, and whether you finished or skipped the tutorial, so the apps only show it once.
          </li>
        </List>

        <H3>Workouts and exercises</H3>
        <p>
          Your workouts (name, date, duration, notes, exercises and sets with repetitions, weights, times, intensities
          and distances), your workout schemes, the exercises you create (name, description, images, muscles and
          equipment), which exercises you like or dislike, your notes on exercises, and your plate sets for the plate
          calculator (name, weight of the bar, and the color, weight and number of the plates) and which set you
          selected. Notes are free text you choose to add, such as how a workout went, that you were ill or the settings of a machine. Workouts, notes and
          bodyweight can say something about your health, see section 3.
        </p>

        <H3>Friends, chats and moderation</H3>
        <List>
          <li>Your friends, friend requests you sent or received, and users you blocked.</li>
          <li>
            Your chats: the messages and photos you send, the positions you share in them (the precise coordinates,
            only when you choose &quot;Current Position&quot;), the groups you create or join, their names and images, and
            which messages you have read.
          </li>
          <li>
            Your posts: which workouts you posted to the feed of your friends, the comments you write on posts and when,
            and which posts you congratulated on. A workout is only posted if you choose so: after the workout, in the
            menu of a past workout or by turning on “Post workouts automatically” in Settings → Privacy and data.
          </li>
          <li>
            When you report a user, a group or a message: what you reported, the reason you enter and when, together
            with a copy of the reported content at that time (the username and profile image, the group&apos;s name and
            image, or the message&apos;s text, photo and sender&apos;s username). The copy lets us review the report even if
            the content is changed or deleted afterwards. Reports and their copies are kept until they are handled, also
            when the reported account, group or message is deleted.
          </li>
          <li>
            Automatic check of images: your profile images, group images and chat photos are checked for nudity when
            you upload them, by a detection model (NudeNet) that runs on our own server, so the images aren&apos;t sent
            to anyone for it. Images it is sure about are rejected. If it finds nudity in an image, rejected or not, it
            creates a report like a user would, with a copy of the image, the group&apos;s name or the message&apos;s
            text, your username, the body parts it found and how sure it was. These reports are kept like the others
            above, also when you delete your account, and are part of your data takeout (section 10). Nothing is stored about images without findings. Exercise images
            aren&apos;t checked.
          </li>
          <li>
            Automatic check of group chat messages and comments: the text of every message you send to a group chat and
            of every comment you write on a post is checked on our server against a list of words that aren&apos;t
            allowed (slurs, sexual content and harassment, see the Terms of Use). A message or comment that contains one
            is rejected and not delivered. It then creates a report like a user would, with a copy of its text, your
            username, the chat or post you sent it to and when. These reports are kept like the others above, also when
            you delete your account, and are part of your data takeout (section 10). Nothing is stored about messages
            and comments that pass the check, apart from the messages and comments themselves. Messages in private chats
            aren&apos;t checked.
          </li>
        </List>

        <H3>Push notifications</H3>
        <p>
          Only if you allow notifications on a device: we notify you of new chat messages, friend requests, accepted
          friend requests, groups you are added to and friends who are working out, and remind you to end a workout,
          unless you turn a kind off in Settings → Notifications. For this we store, for each device:
        </p>
        <List>
          <li>
            On iPhone: the device token that Apple&apos;s push service gives the app, and whether it is a test version
            of the app. In a browser: the address of the browser&apos;s push service for it (the subscription) and the
            keys that encrypt the notifications for it.
          </li>
          <li>Which login session it belongs to, when it was registered and when the app last registered it again.</li>
          <li>
            The time zone of the device (e.g. Europe/Zurich), stored with your account, so we know when your day starts.
          </li>
        </List>
        <p>
          A notification contains the name of the sender or the group, the beginning of the message (up to 200
          characters) or that it is a photo or a position (without its coordinates), and your number of unread
          messages. It is stored on our server until it is delivered, for 24 hours at most. We also store which chats
          you muted, whose messages send no notifications, and when a friend request last notified its receiver, so the
          same person&apos;s requests notify you at most once an hour.
        </p>
        <p>
          <b>Friends who are working out</b>: when a workout of yours has been in progress for 5 minutes, your friends
          get a notification with your username that you are working out, nothing about the workout itself. You can
          turn this off in Settings → Privacy and data. A friend only gets it if they haven&apos;t turned it off, if
          they haven&apos;t started a workout that day themselves (we check this on our server, you don&apos;t learn
          it), at most once a day for each friend and of at most 3 friends a day. For these limits we store which
          friend&apos;s workout notified whom on which day. Users you blocked or who blocked you aren&apos;t notified.
        </p>
        <p>
          <b>Workout reminders</b>: when you haven&apos;t changed a workout in progress for 20 minutes, you get a notification
          with the name of the workout, asking whether you forgot to end it. For this we store when you last changed the
          workout and whether we have reminded you since.
        </p>

        <H3>Gym-AI conversations</H3>
        <p>
          The messages you write to the Gym-AI, its answers and the titles of the conversations. See section 5 for how
          they are processed.
        </p>

        <H3>Login sessions</H3>
        <p>
          For every login: a hash of the session token, whether it is the iOS or the web app, the IP address at the
          login, when the session was created and when it was last used.
        </p>

        <H3>Server and connection data</H3>
        <List>
          <li>
            Every request to the server passes through Cloudflare (see section 6) and is logged by the server with the
            IP address, the time, the requested address and the response status. These logs are used to keep the
            service running, to find errors and to defend against attacks.
          </li>
          <li>
            The IP address is used for a short time in memory to limit the number of requests (rate limiting), e.g.
            against password guessing.
          </li>
          <li>
            The server logs are analyzed by CrowdSec, a security software running on the server, which detects attacks
            such as password guessing or scanning for vulnerabilities and blocks the IP addresses they come from. See
            section 6 for what it shares.
          </li>
          <li>
            Anonymous statistics of the requests per hour (route, response status, response time, API version and
            platform), without IP addresses or any link to an account.
          </li>
        </List>
      </Section>

      <Section title="3. Why we process your data and legal bases">
        <List>
          <li>
            <b>To provide Gym 2.0</b> (account, sync between your devices, workouts and stats, friends, posts, chats,
            Gym-AI,
            account emails, and the push notifications you turned on): necessary to perform the contract with you, i.e.
            to provide the service you signed up for.
          </li>
          <li>
            <b>Health-related data</b> (workouts with their notes, your notes on exercises, and bodyweight): only
            processed because you enter
            it, to show it to you and sync it. By entering it you explicitly consent to this. You can delete individual
            entries or your account at any time, which withdraws the consent for the future. Your friends only see a
            workout with its notes if you post it (see section 4). By posting it, or by turning on automatic posting,
            you explicitly consent to this too. You can remove a post at any time.
          </li>
          <li>
            <b>Security and operation</b> (server logs, rate limiting, attack detection with CrowdSec, failed login
            counter, sessions, backups,
            anonymous request statistics, handling of reports, the automatic check of uploaded images for nudity and of
            group chat messages and comments for words that aren&apos;t allowed): our legitimate interest in a secure,
            working and abuse free service.
          </li>
          <li>
            <b>Legal obligations</b>, e.g. answering requests of authorities where the law requires it.
          </li>
        </List>
        <p>
          The only automated decisions are the rejection of uploaded images in which the automatic check finds nudity
          and of group chat messages and comments that contain words that aren&apos;t allowed (see section 2). They only
          affect the upload, the message or the comment: the reports they create are reviewed by a person, and decisions
          about your account, like a suspension, are always made by a person. If you think an image, a message or a
          comment was rejected wrongly, contact us
          at <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>. We don&apos;t create profiles for
          advertising.
        </p>
      </Section>

      <Section title="4. Who can see your data">
        <List>
          <li>
            <b>Every user</b> who finds you by your exact username or meets you in a chat or in the comments on a post
            sees your username, profile
            image and app color. If you choose “Everyone” for “Who can see your stats” (Settings → Privacy and data),
            they also see your stats: the totals of your workouts (number of workouts, time trained, sets, reps, volume
            and distance) and how they grew from day to day, but not the workouts themselves.
          </li>
          <li>
            <b>Your friends</b> additionally see your app language and, unless you turn it off, get a notification when
            you have been working out for 5 minutes (see section 2, Push notifications). They also see your stats,
            unless you choose “No one” in the same setting. In their feed they see the workouts you post, also the ones
            you posted before you became friends: the name, date, duration and notes of the workout, its exercises with
            their number of sets, the muscles you trained, the number of congratulations and the comments, but not your
            repetitions, weights and other values.
          </li>
          <li>
            <b>Comments</b> you write on a post are visible to everyone who can see it, with your username, your profile
            image and when you wrote them: to the user who posted it and all of their friends, even if they aren&apos;t
            your friends. Users you blocked or who blocked you don&apos;t see them. Of the congratulations, others only
            see how many there are, not from whom.
          </li>
          <li>
            <b>Members of a chat</b> see the messages, photos and positions sent in it and who is a member. <b>Public groups</b>{" "}
            can be found and joined by every user, so everything sent in them is visible to all users.
          </li>
          <li>
            <b>Exercises</b> you create are only visible to you, apart from their names and muscles in the workouts you
            post. If the developer verifies an exercise, it is reworked and its
            description and images are replaced before other users can see it, and it is shown without your name.
          </li>
          <li>
            <b>The developer</b> has access to the database to operate the service, answer your requests, fix errors,
            review exercises and handle reports and abuse. Data is only looked at where this is needed for these
            purposes.
          </li>
        </List>
        <p>
          Workouts you don&apos;t post and your workout schemes, notes on exercises, bodyweight, email address and
          Gym-AI conversations are never shown to other users.
        </p>
      </Section>

      <Section title="5. Gym-AI">
        <p>
          The Gym-AI is Qwen3.5 4B, an open-weight language model by the Qwen team of Alibaba Cloud, which runs on a server
          the developer operates (with Ollama). Only the model itself comes from Alibaba, no data is sent there. Your messages are
          not sent to any AI provider or other third party. To answer, the model receives the current conversation (up
          to its last 50 messages) and nothing else: no workouts, stats or profile data. The conversations are stored so
          you can open them again, until you delete them or your account. They are not used to train or improve the
          model.
        </p>
        <p>
          The answers are generated automatically and can be wrong. They are no medical advice. Don&apos;t enter
          information about yourself or others that you don&apos;t want to have stored.
        </p>
      </Section>

      <Section title="6. Service providers and transfers abroad">
        <p>
          Everything is hosted on hardware the developer operates in Switzerland, including the mail server that sends
          the emails to verify your account, confirm a new email address and reset your password. The only other
          providers are:
        </p>
        <List>
          <li>
            <b>Cloudflare, Inc.</b> (USA) protects gym2.app and api.gym2.app and forwards all traffic to the server
            (reverse proxy). For this, Cloudflare processes your IP address, technical data of your device and browser,
            and the content of the requests, which it decrypts and encrypts again on the way. See the{" "}
            <A href="https://www.cloudflare.com/privacypolicy/">Cloudflare privacy policy</A>.
          </li>
          <li>
            <b>Apple</b> distributes the iOS app through the App Store. Downloads, purchases and the optional analytics
            and crash reports you can share with app developers in the iOS settings are handled by Apple under its own{" "}
            <A href="https://www.apple.com/legal/privacy/">privacy policy</A>. We don&apos;t receive any personal data
            from Apple that identifies you.
          </li>
          <li>
            <b>Push services</b>, only for the notifications you turned on. On iPhone, they are delivered by the Apple
            Push Notification service of <b>Apple Inc.</b> (USA), which receives the device token and the content of the
            notification (see section 2) and delivers it under Apple&apos;s{" "}
            <A href="https://www.apple.com/legal/privacy/">privacy policy</A>. In a browser, they are delivered by the
            push service the browser uses, which the browser&apos;s maker operates: Google for Chrome and most Android
            browsers, Mozilla for Firefox, Apple for Safari and Microsoft for Edge. The content is encrypted so that only
            your browser can read it; the push service receives the address of the subscription, the time and the size of
            the notification. We only send notifications to these services.
          </li>
          <li>
            <b>CrowdSec SAS</b> (France): when CrowdSec on the server detects an attack, it reports the IP address it
            came from, the time and the type of attack to CrowdSec&apos;s central service, which uses these reports to
            create a shared blocklist of known attackers. Normal use of Gym 2.0 is not reported. See the{" "}
            <A href="https://www.crowdsec.net/privacy-policy">CrowdSec privacy policy</A>.
          </li>
        </List>
        <p>
          Cloudflare and the push services may process data in the USA and other countries. These transfers are based on
          the Swiss-U.S. and EU-U.S. Data Privacy Framework, under which Cloudflare is certified (and so are the
          providers of the push services that are), or on the standard contractual clauses of the European Commission
          recognized by Switzerland.
        </p>
        <p>
          The nightly backups (see section 8) are encrypted on the server before they are sent to a backup server the
          developer operates, so it only stores encrypted data. We don&apos;t sell or rent your data to anyone.
        </p>
      </Section>

      <Section title="7. Data stored on your device">
        <H3>Web app</H3>
        <List>
          <li>
            A cookie with your session (<code>session_token</code>). It is technically necessary for staying logged in,
            HTTP-only (not readable by scripts) and only sent to gym2.app. There are no tracking or advertising cookies,
            so there is no cookie banner.
          </li>
          <li>
            A copy of your data in the browser&apos;s database (IndexedDB) and cached images and app files (service
            worker), so the app works offline. The local storage keeps the logged-in user, the app color, the
            appearance, whether you are asked to post your workouts and when the update notice was last shown.
          </li>
          <li>
            If you turn on notifications: the browser keeps the push subscription and shows the notifications. You can
            turn them off in Settings → Notifications or in the settings of your browser.
          </li>
        </List>
        <H3>iOS app</H3>
        <List>
          <li>
            The session token in the iOS Keychain. Keychain items can remain on the device after the app is deleted, a
            reinstalled app removes it when it is first started.
          </li>
          <li>
            A copy of your data in the app&apos;s database, cached images and settings (including the chats you muted),
            so the app works offline.
          </li>
          <li>
            If you allow notifications: iOS shows them and keeps the delivered ones in the Notification Center. You can
            turn them off in the Settings app at any time.
          </li>
          <li>
            Photos are only accessed when you pick one (profile image, group image, chat photo, exercise image). Your
            location is only accessed when you send your current position in a chat. Files you import or export stay on
            your device until you share them.
          </li>
        </List>
        <p>
          Logging out or deleting your account removes your data from the device. In the browser you can also remove it
          by deleting the site data of gym2.app.
        </p>
      </Section>

      <Section title="8. How long we keep data">
        <List>
          <li>
            <b>Account and its content</b>: as long as your account exists. Things you delete (workouts, schemes,
            exercises, chats, messages, Gym-AI conversations) are kept for 30 days, so the deletion reaches all your
            devices, and then removed permanently. Plate sets, comments and congratulations are removed immediately. If
            you remove a post, your friends no longer see it, but its comments and congratulations are kept with the
            workout and shown again if you post it again.
          </li>
          <li>
            <b>Deleted account</b>: you are logged out everywhere, your profile images are removed and the messages and
            photos you sent in chats are deleted immediately, as if you had deleted each of them yourself. Your direct
            chats are deleted and you leave your groups (a group without members is deleted). Your posts, comments and
            congratulations are no longer shown to anyone. The account and all its data are removed permanently 30 days
            later. Until then, logging in with your email and password reenables the account with the data that is still
            there, which we confirm by email; what was deleted immediately is not restored. If someone tries to sign up
            with your email address during this time, we tell you by email that the deleted account can still be
            reenabled. Exercises that were verified for all users stay available, without your name.
          </li>
          <li>
            <b>Unconfirmed sign ups</b>: removed after 3 days. Email links expire after 24 hours (verification) or 60
            minutes (password reset).
          </li>
          <li>
            <b>Sessions</b>: until you log out on that device, change your password (which ends all other sessions),
            delete your account or the session expires, after 30 days to 2 years depending on how often it is used.
            Expired sessions, with their IP address, are deleted within a day.
          </li>
          <li>
            <b>Push notifications</b>: a device is removed when its session ends (e.g. when you log out on it), when you
            turn notifications off for it, when the push service reports that it no longer exists, and when the app
            hasn&apos;t registered it again for 60 days. A notification is deleted once it is delivered, and after 24
            hours if it couldn&apos;t be. When a friend request last notified someone is deleted the night after the
            hour is over, which friend&apos;s workout notified whom after 2 days.
          </li>
          <li>
            <b>Server logs</b>: deleted automatically after 15 days at the latest.
          </li>
          <li>
            <b>CrowdSec</b>: blocks of an IP address usually last a few hours, the detected attacks are deleted from the
            server after a short time (7 days by default).
          </li>
          <li>
            <b>Anonymous request statistics</b>: 90 days.
          </li>
          <li>
            <b>Backups</b>: an encrypted backup of the database and images is made every night and kept for up to about 6
            months. Deleted data stays in older backups until they are removed; backups are only used to restore the
            service after a failure.
          </li>
        </List>
      </Section>

      <Section title="9. Security">
        <p>
          All connections are encrypted (HTTPS). Passwords are stored as bcrypt hashes and session tokens only as
          hashes. Uploaded images are re-encoded on the server, which removes metadata such as the location where a
          photo was taken. Backups are encrypted, and the server can only add new backups, not change or delete existing
          ones. No system is perfectly secure, but we take reasonable measures to protect your data.
        </p>
      </Section>

      <Section title="10. Your rights">
        <p>Depending on the applicable law, you have the right to:</p>
        <List>
          <li>
            <b>Access</b> your data and receive it in a portable format: Settings → Account → Data Takeout downloads a
            ZIP file with all data stored about your account in a JSON file, including the reports the automatic checks
            created of your uploads and of your rejected chat messages and comments, and the images themselves. The
            device tokens and subscription addresses of the push notifications are left out like the session tokens, the
            devices are listed. Reports that other users sent about you are not included, to protect the people who
            reported.
          </li>
          <li>
            <b>Correct</b> your data: your profile, workouts, schemes and exercises can be edited in the app.
          </li>
          <li>
            <b>Delete</b> your data: Settings → Account → Delete Account, or individual entries in the app.
          </li>
          <li>
            <b>Object</b> to processing based on our legitimate interest, ask for it to be <b>restricted</b>, and{" "}
            <b>withdraw your consent</b> at any time with effect for the future.
          </li>
        </List>
        <p>
          For anything you can&apos;t do in the app, email <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A> from
          the email address of your account. We answer within 30 days.
        </p>
      </Section>

      <Section title="11. Children">
        <p>
          Gym 2.0 is not intended for children under 16. If you are under 16, don&apos;t create an account. If we learn
          that a child under 16 has an account, we delete it.
        </p>
      </Section>

      <Section title="12. Changes to this policy">
        <p>
          We update this policy when Gym 2.0 changes the way it processes data. The current version is always available
          at <A href="https://gym2.app/privacy">gym2.app/privacy</A>, with the date of the last update at the top. If a
          change matters for you, we tell you in the app or by email.
        </p>
      </Section>
    </LegalPage>
  );
}
