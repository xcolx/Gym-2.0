import { A, H3, LegalPage, List, Section } from "@/components/ui/LegalPage";
import { PRIVACY_ROUTE } from "@/lib/auth/routes";

import { CONTACT_EMAIL, LAST_UPDATED, SOURCE_CODE_URL } from "./PrivacyPolicy";

// The French translation of PrivacyPolicy.tsx, which is the binding version. Change both together. A no-break space is
// in front of : ; ? ! and inside of « ».

export function PrivacyPolicyFr() {
  return (
    <LegalPage
      language="fr"
      route={PRIVACY_ROUTE}
      title="Politique de confidentialité et mentions légales"
      lastUpdated={LAST_UPDATED}
    >
      <Section title="Résumé">
        <List>
          <li>
            Gym 2.0 est un projet privé. Le serveur, la base de données et le modèle d’IA fonctionnent sur du matériel que le
            développeur exploite en Suisse. Tes données ne sont pas vendues, pas utilisées pour la publicité et pas utilisées pour
            entraîner des modèles d’IA.
          </li>
          <li>
            Le code des apps et du serveur est open source (<A href={SOURCE_CODE_URL}>github.com/xcolx/Gym-2.0</A>), tu peux donc
            vérifier comment ils traitent tes données.
          </li>
          <li>
            Les apps ne contiennent ni publicité, ni outil d’analyse, ni pistage, ni SDK tiers. Les seuls services externes sont
            Cloudflare, qui transmet tout le trafic au serveur, CrowdSec, qui reçoit les adresses IP des attaques détectées, et, si
            tu actives les notifications, le service push d’Apple ou de ton navigateur, qui les distribue. Les e-mails concernant
            ton compte sont envoyés par un serveur de messagerie que le développeur exploite.
          </li>
          <li>
            Tu peux télécharger toutes les données enregistrées sur ton compte et supprimer ton compte à tout moment dans Réglages →
            Compte.
          </li>
        </List>
      </Section>

      <Section title="1. Qui est responsable">
        <p>
          Cette politique couvre l’app iOS de Gym 2.0, l’app web sur gym2.app et le serveur qu’elles utilisent (api.gym2.app). Le
          responsable du traitement de tes données est :
        </p>
        <address className="mt-3 not-italic">
          Colin Rüegg
          <br />
          Suisse
          <br />
          E-mail : <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>
        </address>
        <p>
          Pour toute question sur tes données ou pour exercer tes droits, écris à cette adresse e-mail. Cette politique suit la loi
          fédérale suisse sur la protection des données (LPD).
        </p>
        <p>
          Comme le code de Gym 2.0 est open source, d’autres personnes peuvent exploiter leurs propres copies. Cette politique ne les
          couvre pas : si tu utilises une copie exploitée par quelqu’un d’autre, cette personne est responsable de tes données, et
          sa propre politique de confidentialité s’applique.
        </p>
      </Section>

      <Section title="2. Données que nous traitons">
        <H3>Compte</H3>
        <List>
          <li>
            Ton adresse e-mail, ton nom d’utilisateur et ton mot de passe. Le mot de passe est uniquement enregistré sous forme de
            hash (bcrypt).
          </li>
          <li>
            Quand tu t’inscris, changes ton adresse e-mail ou réinitialises ton mot de passe : un jeton à durée limitée pour le lien
            que nous t’envoyons par e-mail, et la nouvelle adresse e-mail jusqu’à ce que tu la confirmes.
          </li>
          <li>
            Ta photo de profil, ton poids du corps, la couleur de l’app, les unités de poids et de distance et ton cycle
            d’entraînement (le nombre de jours pendant lesquels tu entraînes chaque muscle une fois), si tu les définis,
            ainsi que les notifications push que tu souhaites, si tes amis sont informés quand tu t’entraînes, qui voit
            tes statistiques et si tes séances sont publiées automatiquement (Réglages).
          </li>
          <li>
            La langue de l’app et la langue des exercices (Réglages). La langue de l’app est celle de ton appareil ou de ton navigateur,
            sauf si tu en choisis une autre. Les apps l’envoient au serveur quand tu t’inscris et quand elle change, et nous
            l’utilisons pour tes notifications push et tes e-mails. La langue des exercices est celle dans laquelle le serveur
            fournit les noms et les descriptions des exercices, des muscles et du matériel. C’est l’anglais, sauf si tu en choisis
            une autre.
          </li>
          <li>
            Données techniques du compte : quand le compte a été créé, la dernière connexion, le nombre de connexions échouées (pour
            protéger contre les tentatives de deviner le mot de passe), quand le nom d’utilisateur, la photo de profil, le poids du
            corps ou le mot de passe ont été modifiés pour la dernière fois, quand tu as accepté pour la dernière fois les conditions
            d’utilisation et cette politique, si tu utilises l’app iOS, l’app web ou les deux, et si tu as terminé ou passé le
            tutoriel, pour que les apps ne l’affichent qu’une fois.
          </li>
        </List>

        <H3>Séances et exercices</H3>
        <p>
          Tes séances (nom, date, durée, notes, exercices et séries avec répétitions, poids, temps, intensités et distances), tes
          programmes, les exercices que tu crées (nom, description, images, muscles et matériel), les exercices que tu aimes ou
          n’aimes pas, tes notes sur les exercices, ainsi que tes jeux de disques pour le calculateur de disques (nom, poids de la
          barre et couleur, poids et nombre des disques) et le jeu que tu as sélectionné. Les notes sont du texte libre que tu choisis d’ajouter, par exemple comment une
          séance s’est passée, que tu étais malade ou les réglages d’une machine. Les séances, les notes et le poids du corps peuvent
          révéler quelque chose sur ta santé, voir la section 3.
        </p>

        <H3>Amis, discussions et modération</H3>
        <List>
          <li>Tes amis, les demandes d’ami que tu as envoyées ou reçues, et les utilisateurs que tu as bloqués.</li>
          <li>
            Tes discussions : les messages et les photos que tu envoies, les positions que tu y partages (les coordonnées précises,
            uniquement quand tu choisis « Position actuelle »), les groupes que tu crées ou rejoins, leurs noms et leurs images, et
            les messages que tu as lus.
          </li>
          <li>
            Tes publications : les séances que tu as publiées dans le fil de tes amis, les commentaires que tu écris sur
            des publications et quand, et les publications que tu as félicitées. Une séance n’est publiée que si tu le
            choisis : après la séance, dans le menu d’une séance passée ou en activant « Publier les séances
            automatiquement » dans Réglages → Confidentialité et données.
          </li>
          <li>
            Quand tu signales un utilisateur, un groupe ou un message : ce que tu as signalé, le motif que tu indiques et quand, avec
            une copie du contenu signalé à ce moment-là (le nom d’utilisateur et la photo de profil, le nom et l’image du groupe, ou le
            texte, la photo et le nom d’utilisateur de l’expéditeur du message). La copie nous permet d’examiner le signalement même si
            le contenu est modifié ou supprimé par la suite. Les signalements et leurs copies sont conservés jusqu’à leur traitement,
            même quand le compte, le groupe ou le message signalé est supprimé.
          </li>
          <li>
            Vérification automatique des images : quand tu envoies tes photos de profil, images de groupe et photos de discussion, un
            modèle de détection (NudeNet) qui fonctionne sur notre propre serveur vérifie si elles contiennent de la nudité, les images
            ne sont donc envoyées à personne pour cela. Les images dont il est sûr sont refusées. S’il trouve de la nudité dans une
            image, refusée ou non, il crée un signalement comme le ferait un utilisateur, avec une copie de l’image, le nom du groupe
            ou le texte du message, ton nom d’utilisateur, les parties du corps trouvées et son degré de certitude. Ces signalements
            sont conservés comme les autres ci-dessus, même quand tu supprimes ton compte, et font partie de ton export de données
            (section 10). Rien n’est enregistré sur les images sans résultat. Les images d’exercices ne sont pas vérifiées.
          </li>
          <li>
            Vérification automatique des messages de groupe et des commentaires : le texte de chaque message que tu
            envoies dans une discussion de groupe et de chaque commentaire que tu écris sur une publication est comparé
            sur notre serveur à une liste de mots non autorisés (insultes, contenu sexuel et harcèlement, voir les
            conditions d’utilisation). Un message ou un commentaire qui en contient un est refusé et n’est pas
            distribué. Il crée alors un signalement comme le ferait un utilisateur, avec une copie de son texte, ton nom
            d’utilisateur, la discussion ou la publication à laquelle tu l’as envoyé et quand. Ces signalements sont
            conservés comme les autres ci-dessus, même quand tu supprimes ton compte, et font partie de ton export de
            données (section 10). Rien n’est enregistré sur les messages et commentaires qui passent la vérification, à
            part les messages et commentaires eux-mêmes. Les messages des discussions privées ne sont pas vérifiés.
          </li>
        </List>

        <H3>Notifications push</H3>
        <p>
          Uniquement si tu autorises les notifications sur un appareil : nous t’informons des nouveaux messages, des demandes d’ami, des
          demandes d’ami acceptées, des groupes auxquels on t’ajoute et des amis qui s’entraînent, et nous te rappelons
          de terminer une séance, sauf si tu désactives un type dans
          Réglages → Notifications. Pour cela, nous enregistrons pour chaque appareil :
        </p>
        <List>
          <li>
            Sur iPhone : le jeton de l’appareil que le service push d’Apple donne à l’app, et s’il s’agit d’une version de test de l’app.
            Dans un navigateur : l’adresse du service push du navigateur pour celui-ci (l’abonnement) et les clés qui chiffrent les
            notifications pour celui-ci.
          </li>
          <li>
            À quelle session de connexion il appartient, quand il a été enregistré et quand l’app l’a réenregistré pour la dernière fois.
          </li>
          <li>
            Le fuseau horaire de l’appareil (p. ex. Europe/Zurich), enregistré avec ton compte, pour que nous sachions quand ta journée
            commence.
          </li>
        </List>
        <p>
          Une notification contient le nom de l’expéditeur ou du groupe, le début du message (jusqu’à 200 caractères) ou le fait qu’il
          s’agit d’une photo ou d’une position (sans ses coordonnées), et ton nombre de messages non lus. Elle est enregistrée sur notre
          serveur jusqu’à sa distribution, pendant 24 heures au maximum. Nous enregistrons aussi quelles discussions tu as mises en
          sourdine, dont les messages n’envoient pas de notifications, et quand une demande d’ami a informé son destinataire pour la
          dernière fois, afin que les demandes d’une même personne t’informent au plus une fois par heure.
        </p>
        <p>
          <b>Amis à l’entraînement</b> : quand l’une de tes séances est en cours depuis 5 minutes, tes amis reçoivent une notification
          avec ton nom d’utilisateur indiquant que tu t’entraînes, sans rien sur la séance elle-même. Tu peux désactiver cela dans
          Réglages → Confidentialité et données. Un ami ne la reçoit que s’il ne l’a pas désactivée, s’il n’a pas déjà commencé une séance
          ce jour-là (nous le vérifions sur notre serveur, tu ne l’apprends pas), au plus une fois par jour pour chaque ami et pour 3 amis
          au maximum par jour. Pour ces limites, nous enregistrons la séance de quel ami a informé qui et quel jour. Les utilisateurs que
          tu as bloqués ou qui t’ont bloqué ne sont pas informés.
        </p>
        <p>
          <b>Rappels de séance</b> : quand tu n’as pas modifié une séance en cours depuis 20 minutes, tu reçois une notification avec le
          nom de la séance, qui te demande si tu as oublié de la terminer. Pour cela, nous enregistrons quand tu as modifié la séance
          pour la dernière fois et si nous te l’avons rappelé depuis.
        </p>

        <H3>Conversations avec Gym-AI</H3>
        <p>
          Les messages que tu écris à Gym-AI, ses réponses et les titres des conversations. Voir la section 5 pour la façon dont ils sont
          traités.
        </p>

        <H3>Sessions de connexion</H3>
        <p>
          Pour chaque connexion : un hash du jeton de session, s’il s’agit de l’app iOS ou de l’app web, l’adresse IP lors de la
          connexion, quand la session a été créée et quand elle a été utilisée pour la dernière fois.
        </p>

        <H3>Données du serveur et de connexion</H3>
        <List>
          <li>
            Chaque requête au serveur passe par Cloudflare (voir la section 6) et est journalisée par le serveur avec l’adresse IP,
            l’heure, l’adresse demandée et le statut de la réponse. Ces journaux servent à faire fonctionner le service, à trouver des
            erreurs et à se défendre contre les attaques.
          </li>
          <li>
            L’adresse IP est utilisée pendant une courte durée en mémoire pour limiter le nombre de requêtes (rate limiting), p. ex.
            contre les tentatives de deviner des mots de passe.
          </li>
          <li>
            Les journaux du serveur sont analysés par CrowdSec, un logiciel de sécurité qui fonctionne sur le serveur, détecte les
            attaques comme les tentatives de deviner des mots de passe ou la recherche de vulnérabilités, et bloque les adresses IP dont
            elles proviennent. Voir la section 6 pour ce qu’il partage.
          </li>
          <li>
            Des statistiques anonymes des requêtes par heure (route, statut de la réponse, temps de réponse, version de l’API et
            plateforme), sans adresses IP ni lien avec un compte.
          </li>
        </List>
      </Section>

      <Section title="3. Pourquoi nous traitons tes données et bases juridiques">
        <List>
          <li>
            <b>Pour fournir Gym 2.0</b> (compte, synchronisation entre tes appareils, séances et statistiques, amis,
            publications, discussions, Gym-AI,
            e-mails du compte et notifications push que tu as activées) : nécessaire à l’exécution du contrat avec toi,
            c’est-à-dire pour fournir le service auquel tu t’es inscrit.
          </li>
          <li>
            <b>Données liées à la santé</b> (séances avec leurs notes, tes notes sur les exercices et le poids du
            corps) : traitées
            uniquement parce que tu les saisis, pour te les afficher et les synchroniser. En les saisissant, tu y
            consens explicitement. Tu peux supprimer des entrées individuelles ou ton compte à tout moment, ce qui
            retire le consentement pour l’avenir. Tes amis ne voient une séance avec ses notes que si tu la publies
            (voir la section 4). En la publiant, ou en activant la publication automatique, tu y consens aussi
            explicitement. Tu peux retirer une publication à tout moment.
          </li>
          <li>
            <b>Sécurité et exploitation</b> (journaux du serveur, rate limiting, détection d’attaques avec CrowdSec,
            compteur de connexions
            échouées, sessions, sauvegardes, statistiques anonymes des requêtes, traitement des signalements,
            vérification automatique de la nudité dans les images envoyées et des mots non autorisés dans les messages
            de groupe et les commentaires) : notre intérêt légitime à un service sûr, fonctionnel et sans abus.
          </li>
          <li>
            <b>Obligations légales</b>, p. ex. répondre aux demandes des autorités lorsque la loi l’exige.
          </li>
        </List>
        <p>
          Les seules décisions automatisées sont le refus des images envoyées dans lesquelles la vérification
          automatique trouve de la nudité et des messages de groupe et commentaires qui contiennent des mots non
          autorisés (voir la section 2). Elles ne concernent que l’envoi, le message ou le commentaire : les
          signalements qu’elles créent sont examinés par une personne, et les décisions concernant ton compte, comme une
          suspension, sont toujours prises par une personne. Si tu penses qu’une image, un message ou un commentaire a
          été refusé à tort, contacte-nous
          à{" "}
          <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>. Nous ne créons pas de profils publicitaires.
        </p>
      </Section>

      <Section title="4. Qui peut voir tes données">
        <List>
          <li>
            <b>Tout utilisateur</b> qui te trouve par ton nom d’utilisateur exact ou te rencontre dans une discussion ou
            dans les commentaires d’une publication voit ton nom
            d’utilisateur, ta photo de profil et la couleur de ton app. Si tu choisis « Tout le monde » pour « Qui voit
            tes statistiques » (Réglages → Confidentialité et données), il voit aussi tes statistiques : les totaux de
            tes entraînements (nombre d’entraînements, temps d’entraînement, séries, répétitions, volume et distance) et
            leur évolution de jour en jour, mais pas les entraînements eux-mêmes.
          </li>
          <li>
            <b>Tes amis</b> voient en plus la langue de ton app et, sauf si tu le désactives, reçoivent une notification
            quand tu t’entraînes depuis 5
            minutes (voir la section 2, Notifications push). Ils voient aussi tes statistiques, sauf si tu choisis
            « Personne » dans le même réglage. Dans leur fil, ils voient les séances que tu publies, aussi celles que tu
            as publiées avant que vous soyez amis : le nom, la date, la durée et les notes de la séance, ses exercices
            avec leur nombre de séries, les muscles que tu as entraînés, le nombre de félicitations et les commentaires,
            mais pas tes répétitions, tes poids ni les autres valeurs.
          </li>
          <li>
            <b>Les commentaires</b> que tu écris sur une publication sont visibles par tous ceux qui peuvent la voir,
            avec ton nom d’utilisateur, ta photo de profil et quand tu les as écrits : l’utilisateur qui l’a publiée et
            tous ses amis, même s’ils ne sont pas tes amis. Les utilisateurs que tu as bloqués ou qui t’ont bloqué ne
            les voient pas. Des félicitations, les autres ne voient que le nombre, pas de qui elles viennent.
          </li>
          <li>
            <b>Les membres d’une discussion</b> voient les messages, photos et positions qui y sont envoyés et qui en est membre.{" "}
            <b>Les groupes publics</b> peuvent être trouvés et rejoints par tout utilisateur, tout ce qui y est envoyé est donc visible par
            tous les utilisateurs.
          </li>
          <li>
            <b>Les exercices</b> que tu crées ne sont visibles que par toi, à part leurs noms et leurs muscles dans les
            séances que tu publies. Si le développeur vérifie un exercice, il est retravaillé et sa
            description et ses images sont remplacées avant que d’autres utilisateurs puissent le voir, et il est
            affiché sans ton nom.
          </li>
          <li>
            <b>Le développeur</b> a accès à la base de données pour exploiter le service, répondre à tes demandes, corriger des erreurs,
            examiner des exercices et traiter les signalements et les abus. Les données ne sont consultées que lorsque c’est nécessaire à
            ces fins.
          </li>
        </List>
        <p>
          Les séances que tu ne publies pas ainsi que tes programmes, notes sur les exercices, poids du corps, adresse
          e-mail et conversations avec Gym-AI ne sont jamais montrés à d’autres utilisateurs.
        </p>
      </Section>

      <Section title="5. Gym-AI">
        <p>
          Gym-AI est Qwen3.5 4B, un modèle de langage à poids ouverts de l’équipe Qwen d’Alibaba Cloud, qui fonctionne sur un serveur que le
          développeur exploite (avec Ollama). Seul le modèle lui-même vient d’Alibaba, aucune donnée n’y est envoyée. Tes messages ne sont
          envoyés à aucun fournisseur d’IA ni à aucun autre tiers. Pour répondre, le modèle reçoit la conversation en cours (jusqu’à ses 50
          derniers messages) et rien d’autre : ni séances, ni statistiques, ni données de profil. Les conversations sont enregistrées pour que
          tu puisses les rouvrir, jusqu’à ce que tu les supprimes ou supprimes ton compte. Elles ne sont pas utilisées pour entraîner ou
          améliorer le modèle.
        </p>
        <p>
          Les réponses sont générées automatiquement et peuvent être fausses. Elles ne constituent pas un avis médical. Ne saisis pas
          d’informations sur toi ou sur d’autres personnes que tu ne veux pas voir enregistrées.
        </p>
      </Section>

      <Section title="6. Prestataires et transferts à l’étranger">
        <p>
          Tout est hébergé sur du matériel que le développeur exploite en Suisse, y compris le serveur de messagerie qui envoie les e-mails
          pour vérifier ton compte, confirmer une nouvelle adresse e-mail et réinitialiser ton mot de passe. Les seuls autres prestataires
          sont :
        </p>
        <List>
          <li>
            <b>Cloudflare, Inc.</b> (États-Unis) protège gym2.app et api.gym2.app et transmet tout le trafic au serveur (proxy inverse). Pour
            cela, Cloudflare traite ton adresse IP, des données techniques de ton appareil et de ton navigateur, et le contenu des requêtes,
            qu’il déchiffre et rechiffre en chemin. Voir la{" "}
            <A href="https://www.cloudflare.com/privacypolicy/">politique de confidentialité de Cloudflare</A>.
          </li>
          <li>
            <b>Apple</b> distribue l’app iOS via l’App Store. Les téléchargements, les achats ainsi que les données d’analyse et rapports de
            plantage facultatifs que tu peux partager avec les développeurs d’apps dans les réglages d’iOS sont traités par Apple selon sa
            propre <A href="https://www.apple.com/legal/privacy/">politique de confidentialité</A>. Nous ne recevons d’Apple aucune donnée
            personnelle qui t’identifie.
          </li>
          <li>
            <b>Services push</b>, uniquement pour les notifications que tu as activées. Sur iPhone, elles sont distribuées par le service Apple
            Push Notification d’<b>Apple Inc.</b> (États-Unis), qui reçoit le jeton de l’appareil et le contenu de la notification (voir la
            section 2) et la distribue selon la{" "}
            <A href="https://www.apple.com/legal/privacy/">politique de confidentialité</A> d’Apple. Dans un navigateur, elles sont distribuées
            par le service push qu’utilise le navigateur et que son éditeur exploite : Google pour Chrome et la plupart des navigateurs
            Android, Mozilla pour Firefox, Apple pour Safari et Microsoft pour Edge. Le contenu est chiffré de sorte que seul ton navigateur
            puisse le lire ; le service push reçoit l’adresse de l’abonnement, l’heure et la taille de la notification. Nous n’envoyons que
            des notifications à ces services.
          </li>
          <li>
            <b>CrowdSec SAS</b> (France) : quand CrowdSec détecte une attaque sur le serveur, il transmet l’adresse IP dont elle provient,
            l’heure et le type d’attaque au service central de CrowdSec, qui utilise ces signalements pour créer une liste de blocage partagée
            des attaquants connus. L’utilisation normale de Gym 2.0 n’est pas signalée. Voir la{" "}
            <A href="https://www.crowdsec.net/privacy-policy">politique de confidentialité de CrowdSec</A>.
          </li>
        </List>
        <p>
          Cloudflare et les services push peuvent traiter des données aux États-Unis et dans d’autres pays. Ces transferts reposent sur le
          cadre de protection des données (Data Privacy Framework) entre la Suisse et les États-Unis et entre l’UE et les États-Unis, pour
          lequel Cloudflare est certifié (tout comme les fournisseurs des services push qui le sont), ou sur les clauses contractuelles types
          de la Commission européenne reconnues par la Suisse.
        </p>
        <p>
          Les sauvegardes nocturnes (voir la section 8) sont chiffrées sur le serveur avant d’être envoyées à un serveur de sauvegarde que le
          développeur exploite, celui-ci n’enregistre donc que des données chiffrées. Nous ne vendons ni ne louons tes données à personne.
        </p>
      </Section>

      <Section title="7. Données enregistrées sur ton appareil">
        <H3>App web</H3>
        <List>
          <li>
            Un cookie avec ta session (<code>session_token</code>). Il est techniquement nécessaire pour rester connecté, HTTP-only (illisible
            pour les scripts) et envoyé uniquement à gym2.app. Il n’y a pas de cookies de pistage ou de publicité, donc pas de bandeau de
            cookies.
          </li>
          <li>
            Une copie de tes données dans la base de données du navigateur (IndexedDB) ainsi que des images et fichiers
            de l’app en cache (service worker), pour que l’app fonctionne hors ligne. Le stockage local conserve
            l’utilisateur connecté, la couleur de l’app, l’apparence, s’il faut te proposer de publier tes séances et
            quand l’avis de mise à jour a été affiché pour la dernière fois.
          </li>
          <li>
            Si tu actives les notifications : le navigateur conserve l’abonnement push et affiche les notifications. Tu peux les désactiver
            dans Réglages → Notifications ou dans les réglages de ton navigateur.
          </li>
        </List>
        <H3>App iOS</H3>
        <List>
          <li>
            Le jeton de session dans le trousseau d’iOS. Les éléments du trousseau peuvent rester sur l’appareil après la suppression de
            l’app, une app réinstallée le supprime à son premier démarrage.
          </li>
          <li>
            Une copie de tes données dans la base de données de l’app, des images en cache et des réglages (y compris les discussions que tu
            as mises en sourdine), pour que l’app fonctionne hors ligne.
          </li>
          <li>
            Si tu autorises les notifications : iOS les affiche et conserve celles qui ont été distribuées dans le centre de notifications. Tu
            peux les désactiver à tout moment dans l’app Réglages.
          </li>
          <li>
            L’app n’accède à des photos que lorsque tu en choisis une (photo de profil, image de groupe, photo de discussion, image
            d’exercice). Elle n’accède à ta position que lorsque tu envoies ta position actuelle dans une discussion. Les fichiers que tu
            importes ou exportes restent sur ton appareil jusqu’à ce que tu les partages.
          </li>
        </List>
        <p>
          Te déconnecter ou supprimer ton compte supprime tes données de l’appareil. Dans le navigateur, tu peux aussi les supprimer en
          effaçant les données du site gym2.app.
        </p>
      </Section>

      <Section title="8. Combien de temps nous conservons les données">
        <List>
          <li>
            <b>Le compte et son contenu</b> : tant que ton compte existe. Ce que tu supprimes (séances, programmes,
            exercices, discussions,
            messages, conversations avec Gym-AI) est conservé 30 jours, pour que la suppression atteigne tous tes
            appareils, puis supprimé définitivement. Les jeux de disques, les commentaires et les félicitations sont
            supprimés immédiatement. Si tu retires une publication, tes amis ne la voient plus, mais ses commentaires et
            félicitations sont conservés avec la séance et affichés à nouveau si tu la publies encore.
          </li>
          <li>
            <b>Compte supprimé</b> : tu es déconnecté partout, tes photos de profil sont supprimées, et les messages et
            photos que tu as
            envoyés dans des discussions sont supprimés immédiatement, comme si tu avais supprimé chacun d’eux toi-même.
            Tes discussions directes sont supprimées et tu quittes tes groupes (un groupe sans membres est supprimé).
            Tes publications, commentaires et félicitations ne sont plus montrés à personne. Le compte et toutes ses
            données sont supprimés définitivement 30 jours plus tard. D’ici là, une connexion avec ton adresse e-mail et
            ton mot de passe réactive le compte avec les données encore présentes, ce que nous confirmons par e-mail ;
            ce qui a été supprimé immédiatement n’est pas restauré. Si quelqu’un essaie de s’inscrire avec ton adresse
            e-mail pendant cette période, nous t’informons par e-mail que le compte supprimé peut encore être réactivé.
            Les exercices qui ont été vérifiés pour tous les utilisateurs restent disponibles, sans ton nom.
          </li>
          <li>
            <b>Inscriptions non confirmées</b> : supprimées après 3 jours. Les liens des e-mails expirent après 24 heures (vérification) ou 60
            minutes (réinitialisation du mot de passe).
          </li>
          <li>
            <b>Sessions</b> : jusqu’à ce que tu te déconnectes sur cet appareil, changes ton mot de passe (ce qui met fin à toutes les autres
            sessions), supprimes ton compte ou que la session expire, après 30 jours à 2 ans selon la fréquence d’utilisation. Les sessions
            expirées, avec leur adresse IP, sont supprimées en l’espace d’un jour.
          </li>
          <li>
            <b>Notifications push</b> : un appareil est supprimé quand sa session prend fin (p. ex. quand tu t’y déconnectes), quand tu
            désactives les notifications pour celui-ci, quand le service push indique qu’il n’existe plus, et quand l’app ne l’a pas
            réenregistré depuis 60 jours. Une notification est supprimée une fois distribuée, et après 24 heures si elle n’a pas pu l’être. Le
            moment où une demande d’ami a informé quelqu’un pour la dernière fois est supprimé la nuit après la fin de l’heure ; la séance de
            quel ami a informé qui, après 2 jours.
          </li>
          <li>
            <b>Journaux du serveur</b> : supprimés automatiquement après 15 jours au plus tard.
          </li>
          <li>
            <b>CrowdSec</b> : les blocages d’une adresse IP durent en général quelques heures, les attaques détectées sont supprimées du serveur
            après une courte période (7 jours par défaut).
          </li>
          <li>
            <b>Statistiques anonymes des requêtes</b> : 90 jours.
          </li>
          <li>
            <b>Sauvegardes</b> : une sauvegarde chiffrée de la base de données et des images est effectuée chaque nuit et conservée jusqu’à
            environ 6 mois. Les données supprimées restent dans les anciennes sauvegardes jusqu’à la suppression de celles-ci ; les sauvegardes
            ne servent qu’à restaurer le service après une panne.
          </li>
        </List>
      </Section>

      <Section title="9. Sécurité">
        <p>
          Toutes les connexions sont chiffrées (HTTPS). Les mots de passe sont enregistrés sous forme de hashs bcrypt et les jetons de session
          uniquement sous forme de hashs. Les images envoyées sont réencodées sur le serveur, ce qui supprime les métadonnées comme le lieu où
          une photo a été prise. Les sauvegardes sont chiffrées, et le serveur peut seulement en ajouter de nouvelles, pas modifier ou supprimer
          les existantes. Aucun système n’est parfaitement sûr, mais nous prenons des mesures raisonnables pour protéger tes données.
        </p>
      </Section>

      <Section title="10. Tes droits">
        <p>Selon le droit applicable, tu as le droit :</p>
        <List>
          <li>
            d’<b>accéder</b> à tes données et de les recevoir dans un format portable : Réglages → Compte → Télécharger
            tes données télécharge un
            fichier ZIP avec toutes les données enregistrées sur ton compte dans un fichier JSON, y compris les
            signalements que les vérifications automatiques ont créés à propos de tes envois et de tes messages et
            commentaires refusés, ainsi que les images elles-mêmes. Les jetons d’appareil et les adresses d’abonnement
            des notifications push sont omis comme les jetons de session, les appareils sont listés. Les signalements
            que d’autres utilisateurs ont envoyés à ton sujet ne sont pas inclus, afin de protéger les personnes qui ont
            signalé.
          </li>
          <li>
            de <b>rectifier</b> tes données : ton profil, tes séances, tes programmes et tes exercices peuvent être modifiés dans l’app.
          </li>
          <li>
            de <b>supprimer</b> tes données : Réglages → Compte → Supprimer le compte, ou des entrées individuelles dans l’app.
          </li>
          <li>
            de <b>t’opposer</b> au traitement fondé sur notre intérêt légitime, de demander sa <b>limitation</b> et de{" "}
            <b>retirer ton consentement</b> à tout moment avec effet pour l’avenir.
          </li>
        </List>
        <p>
          Pour tout ce que tu ne peux pas faire dans l’app, écris à <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A> depuis l’adresse
          e-mail de ton compte. Nous répondons dans un délai de 30 jours.
        </p>
      </Section>

      <Section title="11. Enfants">
        <p>
          Gym 2.0 n’est pas destiné aux enfants de moins de 16 ans. Si tu as moins de 16 ans, ne crée pas de compte. Si nous apprenons qu’un
          enfant de moins de 16 ans a un compte, nous le supprimons.
        </p>
      </Section>

      <Section title="12. Modifications de cette politique">
        <p>
          Nous mettons à jour cette politique quand Gym 2.0 change sa façon de traiter les données. La version actuelle est toujours disponible
          sur <A href="https://gym2.app/privacy">gym2.app/privacy</A>, avec la date de la dernière mise à jour en haut. Si une modification est
          importante pour toi, nous t’en informons dans l’app ou par e-mail.
        </p>
      </Section>
    </LegalPage>
  );
}
