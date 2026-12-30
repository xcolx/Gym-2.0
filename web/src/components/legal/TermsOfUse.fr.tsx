import { A, LegalPage, List, Section } from "@/components/ui/LegalPage";
import { TERMS_ROUTE } from "@/lib/auth/routes";

import { CONTACT_EMAIL, LAST_UPDATED, SOURCE_CODE_URL } from "./TermsOfUse";

// The French translation of TermsOfUse.tsx, which is the binding version. Change both together. A no-break space is in
// front of : ; ? ! and inside of « ».

export function TermsOfUseFr() {
  return (
    <LegalPage language="fr" route={TERMS_ROUTE} title="Conditions d’utilisation" lastUpdated={LAST_UPDATED}>
      <Section title="Résumé">
        <List>
          <li>
            Gym 2.0 est un projet privé et gratuit pour suivre tes séances, discuter avec des amis et interroger Gym-AI.
          </li>
          <li>
            <b>Aucun contenu répréhensible ni utilisateur abusif n’est toléré</b>. Signale-les dans l’app ou par e-mail. Les signalements sont
            examinés dans les 24 heures, le contenu est supprimé et les utilisateurs qui l’ont publié sont bannis.
          </li>
          <li>Gym 2.0 et Gym-AI ne donnent pas d’avis médical. Tu t’entraînes à tes propres risques.</li>
          <li>
            Tu peux supprimer ton compte à tout moment dans Réglages → Compte. Pendant 30 jours, tu le récupères en te reconnectant, ensuite il
            est supprimé définitivement.
          </li>
          <li>
            Le code source est open source sous la GNU AGPL v3. Ces conditions couvrent le service que nous exploitons, pas le code.
          </li>
        </List>
      </Section>

      <Section title="1. Accord">
        <p>
          Ces conditions s’appliquent à l’app iOS de Gym 2.0, à l’app web sur gym2.app et au serveur qu’elles utilisent (api.gym2.app),
          ensemble « Gym 2.0 », fourni par Colin Rüegg, Suisse (« nous »). En créant un compte ou en utilisant Gym 2.0, tu acceptes ces
          conditions et la <A href="https://gym2.app/fr/privacy">politique de confidentialité</A>, qui explique comment tes données sont
          traitées. Si tu n’es pas d’accord, n’utilise pas Gym 2.0.
        </p>
        <p>
          Ces conditions couvrent uniquement Gym 2.0 tel que nous l’exploitons. Les copies ou versions modifiées de Gym 2.0 exploitées par
          d’autres (voir la section 12) ne sont pas fournies par nous, et ces conditions et notre politique de confidentialité ne s’y appliquent
          pas.
        </p>
      </Section>

      <Section title="2. Qui peut utiliser Gym 2.0">
        <List>
          <li>Tu dois avoir au moins 16 ans.</li>
          <li>
            Une personne par compte. Garde ton mot de passe pour toi, tu es responsable de ce qui est fait avec ton compte.
          </li>
          <li>
            Ton nom d’utilisateur est visible par les autres utilisateurs. Il ne doit pas usurper l’identité d’autres personnes ni être
            offensant, sinon nous le modifions ou le supprimons.
          </li>
        </List>
      </Section>

      <Section title="3. Ton contenu">
        <p>
          Ton contenu est tout ce que tu ajoutes à Gym 2.0 : séances, programmes, exercices, images, messages et photos
          de discussion, commentaires, noms et images de groupe, ton profil et tes conversations avec Gym-AI. Il reste à
          toi. Tu nous donnes l’autorisation de l’enregistrer, de le traiter et de l’afficher dans la mesure nécessaire
          au fonctionnement de Gym 2.0, p. ex. pour le synchroniser avec tes appareils et montrer tes messages aux
          membres d’une discussion, les séances que tu publies à tes amis, et tes commentaires sur une publication à
          tous ceux qui peuvent la voir. Une séance n’est publiée que si tu le choisis, et tu peux la retirer du fil à
          tout moment. Si nous vérifions pour tous les utilisateurs un exercice que tu as créé, nous le retravaillons
          d’abord, remplaçons sa description et ses images, et l’affichons sans ton nom. L’autorisation prend fin quand
          tu supprimes le contenu ou ton compte, comme décrit dans la politique de confidentialité, sauf pour les
          exercices vérifiés : ils restent disponibles pour tous les utilisateurs, toujours sans ton nom.
        </p>
        <p>
          Tu ne peux ajouter que du contenu que tu as le droit de partager, p. ex. des photos que tu as prises toi-même.
        </p>
      </Section>

      <Section title="4. Pas de contenu répréhensible ni d’utilisateurs abusifs">
        <p>
          Gym 2.0 applique une <b>tolérance zéro</b> envers le contenu répréhensible et les utilisateurs abusifs. Tu ne dois pas publier, envoyer
          ou téléverser du contenu, ni te comporter d’une manière, qui :
        </p>
        <List>
          <li>harcèle, menace, brutalise, traque ou intimide d’autres personnes ;</li>
          <li>
            est haineux ou discrimine des personnes en raison de leur origine, de leur religion, de leur genre, de leur orientation sexuelle,
            d’un handicap ou de caractéristiques similaires ;
          </li>
          <li>est sexuellement explicite ou pornographique, ou sexualise des mineurs de quelque manière que ce soit ;</li>
          <li>montre ou glorifie la violence, l’automutilation ou la cruauté envers les animaux ;</li>
          <li>fait la promotion d’activités illégales, de drogues ou de produits dopants, ou d’armes ;</li>
          <li>constitue du spam, de la publicité, une escroquerie ou du hameçonnage ;</li>
          <li>
            porte atteinte aux droits d’auteur, à la vie privée ou à d’autres droits d’autrui, p. ex. en partageant leurs données personnelles
            ou leurs photos sans leur consentement ;
          </li>
          <li>usurpe l’identité d’autres personnes ou est illégal d’une autre manière.</li>
        </List>
        <p>
          <b>Bloquer et signaler</b> : tu peux bloquer tout utilisateur, ce qui l’empêche de t’envoyer des demandes
          d’ami et des messages directs, et aucun de vous ne voit plus les publications et commentaires de l’autre. Tu
          peux signaler des utilisateurs, des groupes et des messages avec un motif dans l’app : un message par un appui
          long (ou un clic droit), un groupe ou un membre dans les infos de la discussion, l’auteur d’un commentaire
          dans le menu du commentaire, et un utilisateur aussi en le bloquant (Bloquer et signaler). Tu peux supprimer
          tout commentaire sur tes propres publications. Tu peux aussi signaler des utilisateurs et du contenu par
          e-mail
          à <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>.
        </p>
        <p>
          <b>Ce que nous faisons</b> : nous examinons chaque signalement dans les 24 heures. Le contenu répréhensible est supprimé, et les
          utilisateurs qui l’ont publié reçoivent un avertissement, sont suspendus ou bannis définitivement, selon la gravité. Le contenu illégal
          peut être signalé aux autorités. Nous pouvons aussi supprimer du contenu et suspendre des comptes qui enfreignent ces conditions sans
          signalement.
        </p>
        <p>
          <b>Vérification automatique des images et des textes</b> : quand tu envoies des photos de profil, des images
          de groupe et des photos de discussion, la présence de nudité est vérifiée automatiquement. Les images dans
          lesquelles de la nudité est trouvée avec une certitude suffisante sont refusées, avec un message qui te
          l’indique. Les images avec une possible nudité
          nous sont signalées automatiquement, qu’elles aient été refusées ou non, et examinées comme les signalements
          des utilisateurs. Les messages de groupe et les commentaires qui contiennent des mots non autorisés sont
          refusés et nous sont signalés de la même manière. La vérification peut se tromper : si l’un de tes contenus a
          été refusé à tort, contacte-nous à <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>. Seule une
          personne décide des avertissements, des suspensions et des bannissements, jamais la vérification seule.
        </p>
      </Section>

      <Section title="5. Utiliser Gym 2.0 de manière équitable">
        <p>Il est interdit :</p>
        <List>
          <li>
            d’accéder aux comptes ou aux données d’autrui, ou d’essayer de contourner des blocages, des bannissements ou des limites ;
          </li>
          <li>
            d’attaquer, de surcharger ou de scanner les serveurs, ou d’utiliser des scripts automatisés ou des bots pour accéder à Gym 2.0 ;
          </li>
          <li>
            de copier le contenu d’autres utilisateurs ou de collecter des données de Gym 2.0, p. ex. pour les utiliser dans un autre service.
          </li>
        </List>
      </Section>

      <Section title="6. Santé et fitness">
        <p>
          Gym 2.0 est un carnet d’entraînement et non un dispositif médical. Les séances suggérées, les statistiques et les réponses de Gym-AI
          sont des informations générales et <b>pas un avis médical</b>. Parles-en à un médecin avant de commencer un nouvel entraînement, surtout
          si tu as des problèmes de santé, si tu es enceinte ou en cas de blessure. Arrête de t’entraîner si tu ressens une douleur, des vertiges
          ou un essoufflement. Tu t’entraînes à tes propres risques.
        </p>
      </Section>

      <Section title="7. Gym-AI">
        <p>
          Gym-AI répond automatiquement avec un modèle de langage et peut donner des réponses fausses, incomplètes ou inappropriées. Vérifie
          toi-même les informations importantes et ne t’y fie pas pour des décisions concernant ta santé. N’utilise pas Gym-AI pour créer du
          contenu que la section 4 interdit. Les réponses peuvent prendre jusqu’à deux minutes, et Gym-AI peut être indisponible par moments.
        </p>
      </Section>

      <Section title="8. Disponibilité et modifications">
        <p>
          Gym 2.0 est fourni gratuitement, en l’état et selon sa disponibilité. Nous essayons de le maintenir en fonctionnement et de garder tes
          données en sécurité, mais nous ne pouvons pas garantir qu’il soit toujours disponible, sans erreurs ou qu’aucune donnée ne soit perdue.
          Les anciennes versions des apps peuvent cesser de fonctionner avec le serveur et doivent alors être mises à jour. Nous pouvons modifier
          ou ajouter des fonctionnalités, et nous pouvons mettre fin à Gym 2.0, auquel cas nous t’en informons à l’avance pour que tu puisses
          télécharger tes données.
        </p>
      </Section>

      <Section title="9. Mettre fin à ton compte">
        <p>
          Tu peux supprimer ton compte à tout moment dans Réglages → Compte → Supprimer le compte. Tu es déconnecté
          partout, et tes messages, discussions directes, appartenances à des groupes et ta photo de profil sont
          supprimés immédiatement. Tes publications et commentaires ne sont plus montrés aux autres.
        </p>
        <p>
          Le compte lui-même et le reste de ses données sont conservés 30 jours puis supprimés définitivement. Pendant
          ces 30 jours, une connexion avec ton adresse e-mail et ton mot de passe réactive le compte avec les données
          encore présentes (comme tes séances, publications, commentaires, programmes, exercices et amis), et nous t’en
          informons par e-mail. Ce qui a été supprimé immédiatement n’est pas restauré. Si tu as oublié ton mot de
          passe, tu peux encore le réinitialiser pendant cette période ; la réinitialisation seule ne réactive pas le
          compte, la connexion ensuite le fait. Si tu ne te connectes pas, rien d’autre n’est nécessaire pour que le
          compte soit supprimé. D’ici là, son nom d’utilisateur et son adresse e-mail restent réservés, aucun nouveau
          compte ne peut donc être créé avec eux.
        </p>
        <p>
          Nous pouvons suspendre ou supprimer des comptes qui enfreignent ces conditions, sans préavis dans les cas graves, ainsi que des comptes
          lorsque c’est nécessaire pour protéger d’autres utilisateurs ou Gym 2.0.
        </p>
      </Section>

      <Section title="10. Responsabilité">
        <p>
          Dans la mesure où la loi le permet, nous ne sommes pas responsables des dommages résultant de l’utilisation de Gym 2.0, de son contenu,
          de Gym-AI ou du contenu d’autres utilisateurs, ni de la perte de données. Cela ne limite pas la responsabilité en cas de dol ou de
          négligence grave, ni lorsque la loi ne permet pas de la limiter.
        </p>
      </Section>

      <Section title="11. App iOS de l’App Store">
        <p>Pour l’app iOS, les points suivants s’appliquent en plus :</p>
        <List>
          <li>
            Ces conditions sont un accord entre toi et nous, pas avec Apple. Nous, et non Apple, sommes seuls responsables de l’app et de son
            contenu. Ton utilisation de l’app doit aussi respecter les règles d’utilisation des conditions générales des services multimédias
            d’Apple (Apple Media Services Terms and Conditions).
          </li>
          <li>Apple n’a aucune obligation de fournir une maintenance ou une assistance pour l’app.</li>
          <li>
            Si l’app n’est pas conforme à une garantie applicable, tu peux en informer Apple, et Apple te remboursera le prix d’achat, le cas
            échéant. Apple n’a aucune autre obligation de garantie concernant l’app.
          </li>
          <li>
            Nous, et non Apple, sommes responsables du traitement de toute réclamation de ta part ou de tiers concernant l’app, comme les
            réclamations relatives à la responsabilité du fait des produits, au non-respect d’exigences légales, à la protection des
            consommateurs ou de la vie privée, et à la violation des droits de propriété intellectuelle d’autrui.
          </li>
          <li>
            Tu confirmes que tu ne te trouves pas dans un pays soumis à un embargo du gouvernement des États-Unis ou désigné comme « soutenant le
            terrorisme », et que tu ne figures sur aucune liste de parties interdites ou restreintes du gouvernement des États-Unis.
          </li>
          <li>
            Apple et ses filiales sont des tiers bénéficiaires de ces conditions et peuvent les faire valoir à ton encontre.
          </li>
        </List>
      </Section>

      <Section title="12. Code source">
        <p>
          Le code source de Gym 2.0 est disponible sur <A href={SOURCE_CODE_URL}>github.com/xcolx/Gym-2.0</A> sous la GNU Affero General Public
          License version 3 avec des conditions supplémentaires. Selon cette licence, tu peux le copier, le modifier et l’exploiter toi-même, y
          compris pour ton propre service, tant que tu respectes la licence : tu dois mettre le code source de ta version à la disposition de ses
          utilisateurs, y compris ceux qui l’utilisent par internet, sous la même licence, et les versions avec une interface utilisateur doivent
          afficher la mention « Based on Gym 2.0 by Colin Rüegg - www.colinrueegg.com ». Le nom Gym 2.0 et son logo ne sont pas couverts par la
          licence, une version modifiée ne doit donc pas être présentée comme l’original. Les conditions exactes se trouvent dans les fichiers
          LICENSE et NOTICE du dépôt.
        </p>
        <p>
          La licence couvre le code, ces conditions couvrent ton utilisation du service que nous exploitons. Si elles diffèrent, la licence
          s’applique au code. Exploiter ta propre copie ne te donne aucun droit sur nos serveurs ni sur les données et le contenu de nos
          utilisateurs.
        </p>
      </Section>

      <Section title="13. Modifications de ces conditions">
        <p>
          Nous pouvons mettre à jour ces conditions quand Gym 2.0 change. La version actuelle est toujours disponible sur{" "}
          <A href="https://gym2.app/tos">gym2.app/tos</A>, avec la date de la dernière mise à jour en haut. Si une modification est importante pour
          toi, nous t’en informons dans l’app ou par e-mail. Si tu continues à utiliser Gym 2.0 ensuite, tu acceptes les nouvelles conditions.
        </p>
      </Section>

      <Section title="14. Droit applicable et contact">
        <p>
          Ces conditions sont régies par le droit suisse. Les lois impératives de protection des consommateurs du pays où tu vis restent
          applicables. Questions sur ces conditions : <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>.
        </p>
      </Section>
    </LegalPage>
  );
}
