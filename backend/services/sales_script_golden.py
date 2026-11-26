"""
CallNexus — Scripts de vente Golden (sites web uniquement)
Secteurs : restaurant, hotel, immobilier × 4 hooks × setter | closer
Offre : création / refonte de site internet, SEO, réservation ou contact en ligne — pas d’assistant téléphonique ni d’autre produit hors site web.
Variables : [Prénom], [Agent], [Entreprise], [Ville/Région], [Prix], [X], [Y], [Z], [Montant]…
Hook 4 : accroches humour / décalage + transition vers le site web.
"""
from __future__ import annotations


def golden_rows() -> list[dict]:
    """24 lignes seed : sector, role_target, hook_index, variant_label, content, is_active."""
    return [
        # ─── RESTAURATION — SETTER ─────────────────────────────────────────
        {
            "sector": "restaurant",
            "role_target": "setter",
            "hook_index": 1,
            "variant_label": "Ouverture & Contexte (setter)",
            "is_active": True,
            "content": """« Bonjour [Prénom], c'est [Agent] de [Entreprise]. Je vous appelle parce qu'on accompagne des restaurateurs de [Ville/Région] dont le site ne convertissait pas : pas de réservation en ligne claire, carte illisible sur mobile, ou visibilité Google faible — résultat, les clients passent par les plateformes ou appellent ailleurs. Est-ce que votre site vous apporte aujourd'hui toutes les résas directes que vous voudriez ? »

Si oui / curieux :
« Notre métier, c'est le site web : design, contenus, réservation en ligne sur VOTRE site, vitesse et SEO local. L'objectif, c'est que le client réserve sans friction depuis Google ou votre URL — pas de gadget à côté. On peut se caler 15 minutes pour regarder votre site actuel et ce qu'on peut en faire ? »

Si objection "pas le temps" :
« Je comprends — justement un bon site travaille pour vous 24h/24. Dix minutes cette semaine pour un diagnostic rapide, ça vous va ? »

Si objection "on a déjà un site" :
« Tant mieux. Souvent on intervient en refonte : mobile, tunnel de résa, fiche Google — est-ce que votre réservation en ligne est fluide du premier clic à la confirmation ? Si vous voulez comparer avec ce qu'on fait pour des tables comme la vôtre, je peux vous montrer en 10 minutes. »""",
        },
        {
            "sector": "restaurant",
            "role_target": "setter",
            "hook_index": 2,
            "variant_label": "Valeur & Différenciation (setter)",
            "is_active": True,
            "content": """« Bonjour [Prénom], c'est [Agent] de [Entreprise]. On ne vend pas d'outil à côté du site : on crée et optimise votre site pour qu'il vende votre table — carte à jour, photos pro, horaires, clic-to-call, réservation intégrée sur votre domaine. Les restaurateurs qu'on suit voient souvent plus de demandes directes parce que le parcours web est enfin clair. Ça vaut un court échange ? »

Si oui :
« Concrètement : structure des pages, textes, maquettes responsive, branchement résa si vous en avez une, ou mise en avant d'un formulaire / lien — tout tourne autour du site. Je vous montre un exemple de parcours type sur mobile — on bloque 15 minutes ? »

Si objection "on fait déjà de la pub / TheFork" :
« Les annonces et les plateformes, c'est en plus. Le site, c'est ce que vous contrôlez : votre image, votre URL, votre conversion sans commission cachée sur le canal web. On aligne le site avec ça. »""",
        },
        {
            "sector": "restaurant",
            "role_target": "setter",
            "hook_index": 3,
            "variant_label": "Prochain Pas & RDV (setter)",
            "is_active": True,
            "content": """« Bonjour [Prénom], c'est [Agent] de [Entreprise]. On propose souvent un premier rendez-vous découverte : on regarde votre site (ou votre besoin si vous n'en avez pas), vos objectifs, et on vous rend une proposition claire — périmètre web uniquement, rien d'autre. Sans engagement. Ça vous dit cette semaine ? »

Si oui :
« Parfait. Il me faut vos horaires, votre URL actuelle si vous en avez une, et ce que vous voulez que le visiteur fasse en priorité : réserver, appeler, voir la carte… On cale 20 minutes ? »

Si hésitant :
« Le risque c'est zéro à ce stade : c'est un échange et une proposition. Si le site n'est pas la priorité, vous le dites et on s'arrête là. »""",
        },
        # ─── RESTAURATION — CLOSER ─────────────────────────────────────────
        {
            "sector": "restaurant",
            "role_target": "closer",
            "hook_index": 1,
            "variant_label": "Ouverture & Contexte (closer)",
            "is_active": True,
            "content": """« [Prénom], merci pour ce temps. Pour cadrer le projet site : aujourd'hui vous avez un site en ligne ? Il est géré par qui ? Et la réservation en ligne, elle passe par quoi — module sur votre domaine, lien externe, rien ? »

Phase de découverte :
• « Quel trafic estimez-vous venir du web vs le bouche-à-oreille / réseaux ? »
• « Sur mobile, vous êtes satisfait du parcours jusqu'à la résa ou au clic d'appel ? »
• « Votre fiche Google renvoie bien vers ce site ? »

Transition vers l'offre :
« OK — notre proposition porte sur [Prix] pour [périmètre : création / refonte, X pages, résa en ligne si applicable, SEO de base]. On vise [objectif mesurable : prise de contact, réservations]. Si ça colle à votre besoin, on enchaîne sur le planning et les contenus. »""",
        },
        {
            "sector": "restaurant",
            "role_target": "closer",
            "hook_index": 2,
            "variant_label": "Valeur & Différenciation (closer)",
            "is_active": True,
            "content": """« Ce qu'on met dans le contrat, c'est du site web : design, intégration, textes, perf, SEO local, formation pour mettre à jour carte et horaires. Pas d'abonnement "autre chose" — si vous avez un module de résa tiers, on l'intègre proprement sur votre site ; sinon on structure les appels à l'action et les formulaires. »

Points à dérouler :
• « Hébergement et nom de domaine : on clarifie qui tient quoi. »
• « RGPD : mentions, cookies si besoin — côté site. »
• « Délais de mise en ligne et jalons de validation. »
• « Une seule ligne directrice : le site doit convertir visiteur en résa ou appel. »

Objection prix :
« On compare au coût d'une soirée de CA perdue parce que le site ne rassure pas ou n'est pas trouvé. [Prix], c'est un investissement sur votre vitrine 24h/24 — pas un gadget annexe. »""",
        },
        {
            "sector": "restaurant",
            "role_target": "closer",
            "hook_index": 3,
            "variant_label": "Prochain Pas & RDV (closer)",
            "is_active": True,
            "content": """« Les prochaines étapes côté site :
1. Validation du cahier des charges et du devis.
2. Contenus et photos — ce que vous nous transmettez, on le met en forme web.
3. Maquettes puis mise en ligne sur votre URL.
4. Recette ensemble : mobile, résa, vitesse.

Qu'est-ce qui pourrait bloquer de votre côté ? »

Si "je dois en parler à mon associé" :
« On peut planifier un court point à trois ou vous envoyer le devis structuré pour qu'il tranche sur le fond — site uniquement, périmètre clair. »

Si "envoyez un mail" :
« Je vous envoie la proposition détaillée avec le périmètre web. Un call de 10 minutes reste le plus efficace pour aligner sur vos priorités — je vous propose un créneau. »""",
        },
        # ─── HÔTELLERIE — SETTER ───────────────────────────────────────────
        {
            "sector": "hotel",
            "role_target": "setter",
            "hook_index": 1,
            "variant_label": "Ouverture & Contexte (setter)",
            "is_active": True,
            "content": """« Bonjour [Prénom], c'est [Agent] de [Entreprise]. On travaille avec des hôteliers de [Ville/Région] dont le site ne suffisait pas à capter le direct : moteur de résa peu visible, site pas adapté mobile, ou contenus qui ne rassurent pas avant Booking. Vous êtes satisfait de ce que votre site ramène comme réservations directes ? »

Si oui :
« Notre cœur de métier, c'est le site : présentation des chambres, tarifs clairs, parcours jusqu'à la réservation sur votre domaine, SEO local. Rien d'autre — pas d'outil téléphonique. Je vous propose un court échange pour auditer votre site actuel. »

Si "on dépend des OTA" :
« Les OTA restent un canal — le site, c'est le vôtre : marge, image, données. On renforce le site pour que le voyageur qui vous trouve ait envie de réserver chez vous en direct. »""",
        },
        {
            "sector": "hotel",
            "role_target": "setter",
            "hook_index": 2,
            "variant_label": "Valeur & Différenciation (setter)",
            "is_active": True,
            "content": """« Bonjour [Prénom], c'est [Agent]. Ce qu'on livre, c'est un site pro : rapide, beau sur téléphone, avec réservation en ligne ou lien moteur intégré proprement, avis et infos pratiques. Tout est pensé pour que le client finalise sur votre site — pas pour vendre autre chose que la création web et son référencement de base. »

Si curieux :
« Je peux vous montrer des exemples de parcours : accueil → chambres → dispo → confirmation. On fixe 15 minutes pour le vôtre ? »""",
        },
        {
            "sector": "hotel",
            "role_target": "setter",
            "hook_index": 3,
            "variant_label": "Prochain Pas & RDV (setter)",
            "is_active": True,
            "content": """« Bonjour [Prénom], c'est [Agent]. On peut organiser un rendez-vous découverte : analyse de votre site, objectifs (direct, image, saisonnalité), et devis pour une refonte ou création — uniquement web. Sans engagement. Quel créneau vous va ? »

Si oui :
« Il me faut votre URL, votre capacité d'hébergement actuelle si vous en avez une, et le moteur de résa que vous utilisez — on s'adapte sur la structure du site. »""",
        },
        # ─── HÔTELLERIE — CLOSER ───────────────────────────────────────────
        {
            "sector": "hotel",
            "role_target": "closer",
            "hook_index": 1,
            "variant_label": "Ouverture & Contexte (closer)",
            "is_active": True,
            "content": """« [Prénom], merci. Pour le projet site : taux d'occupation, part direct vs OTA, et aujourd'hui votre réservation en ligne est-elle sur votre propre site ? »

Questions utiles :
• « Quel budget marketing mettez-vous déjà dans le digital ? »
• « Le site actuel, qui le met à jour — vous, une agence, personne ? »

Calcul d'impact (web) :
« Chaque réservation directe en plus via le site, c'est des commissions en moins. Notre devis [Prix] couvre [périmètre site]. On vise à rendre le canal direct lisible et fluide — c'est l'objet du projet. »""",
        },
        {
            "sector": "hotel",
            "role_target": "closer",
            "hook_index": 2,
            "variant_label": "Valeur & Différenciation (closer)",
            "is_active": True,
            "content": """« On se distingue en restant sur le site : UX, perf, contenus multilingues si besoin, SEO, intégration propre du moteur de résa. Pas de promesse hors périmètre web — pas d'assistant téléphonique, pas d'outil annexe : si ce n'est pas sur le site ou son référencement, ce n'est pas dans notre offre. »

Objection "on a déjà un PMS / moteur" :
« Parfait — on fait en sorte que le site pousse vers ce moteur de façon claire, avec des pages qui vendent votre établissement avant le clic. »""",
        },
        {
            "sector": "hotel",
            "role_target": "closer",
            "hook_index": 3,
            "variant_label": "Prochain Pas & RDV (closer)",
            "is_active": True,
            "content": """« Étapes concrètes :
1. Validation devis et planning.
2. Collecte contenus / photos.
3. Intégration et préprod.
4. Mise en ligne et recette.

Si vous voulez réfléchir : réfléchir à quoi sur le fond — le site est votre vitrine ; le devis liste exactement ce qu'on livre côté web. »""",
        },
        # ─── IMMOBILIER — SETTER ─────────────────────────────────────────
        {
            "sector": "immobilier",
            "role_target": "setter",
            "hook_index": 1,
            "variant_label": "Ouverture & Contexte (setter)",
            "is_active": True,
            "content": """« Bonjour [Prénom], c'est [Agent] de [Entreprise]. On aide des agences de [Ville] à avoir un site qui convertit : annonces à jour, recherche claire, demandes de contact qui arrivent structurées — parce que beaucoup de prospects partent sur un concurrent si le site fait amateur ou est vide sur mobile. Votre site, il reflète le niveau de votre agence aujourd'hui ? »

Si oui :
« On fait de la création et refonte web : vitrine, pages secteurs, fiches biens, formulaires, SEO local. Rien d'autre — pas d'automate téléphonique. Un créneau pour regarder votre site ensemble ? »

Si "on a déjà un site" :
« Souvent on intervient en évolution : vitesse, SEO, parcours mandant/vendeur. L'objectif : plus de demandes qualifiées via le site. »""",
        },
        {
            "sector": "immobilier",
            "role_target": "setter",
            "hook_index": 2,
            "variant_label": "Valeur & Différenciation (setter)",
            "is_active": True,
            "content": """« Bonjour [Prénom], c'est [Agent]. Notre offre, c'est le site internet de l'agence et la diffusion propre des annonces : intégration portail ou flux si vous en avez, mais le socle, c'est votre vitrine web. Les équipes gagnent du temps quand le site fait le premier tri : bons formulaires, biens mis en avant, zone géographique claire. »

Si intéressé :
« Je vous montre un exemple de structure de pages et de fiche bien — 10 minutes. »""",
        },
        {
            "sector": "immobilier",
            "role_target": "setter",
            "hook_index": 3,
            "variant_label": "Prochain Pas & RDV (setter)",
            "is_active": True,
            "content": """« Bonjour [Prénom], c'est [Agent]. On peut planifier un audit rapide de votre présence web : site, SEO, formulaires — et un devis pour ce qu'il faut refaire ou créer. Périmètre strictement site. Ça vous va ? »

Si oui :
« Envoyez-moi votre URL et le nombre de négociateurs — on prépare l'entretien. »

Si "envoyez un mail" :
« Je vous envoie un mail avec notre façon de travailler — uniquement création et optimisation de sites pour agences. Pour cadrer vite, un call reste le plus simple. »""",
        },
        # ─── IMMOBILIER — CLOSER ─────────────────────────────────────────
        {
            "sector": "immobilier",
            "role_target": "closer",
            "hook_index": 1,
            "variant_label": "Ouverture & Contexte (closer)",
            "is_active": True,
            "content": """« [Prénom], merci. Côté agence : combien de mandats par mois, et d'où viennent vos contacts aujourd'hui — vitrine, portails, bouche-à-oreille ? »

Questions :
• « Le site génère combien de leads par mois à peu près ? »
• « Votre CRM est relié au site ? »

Calcul d'impact :
« Si le site ramène ne serait-ce que [X] mandats en plus par an grâce à une meilleure conversion web, l'investissement [Prix] se lit sur ce tableau. On ne vend que la couche site + SEO de base annoncée au devis. »""",
        },
        {
            "sector": "immobilier",
            "role_target": "closer",
            "hook_index": 2,
            "variant_label": "Valeur & Différenciation (closer)",
            "is_active": True,
            "content": """« Ce qu'on met en avant dans nos projets agences :
- Site rapide, mobile d'abord.
- Fiches biens lisibles, filtres, appels à l'action clairs.
- SEO local et pages secteurs.
- Formulaires reliés à votre process — pas de produit hors site.

Objection "nos négociateurs veulent le contact humain" :
« Le site ne remplace pas le négociateur : il amène le bon contact au bon moment. On ne propose pas d'automate téléphonique — uniquement le canal web. »""",
        },
        {
            "sector": "immobilier",
            "role_target": "closer",
            "hook_index": 3,
            "variant_label": "Prochain Pas & RDV (closer)",
            "is_active": True,
            "content": """« Plan type :
1. Devis validé — périmètre site uniquement.
2. Atelier contenus et arborescence.
3. Maquettes puis développement.
4. Mise en ligne et formation courte pour vos mises à jour.

Si le directeur doit valider : le devis détaille livrables web et rien d'autre — c'est le document de décision. »""",
        },
        # ─── ACCROCHES HUMOUR / DÉCALAGE — hook_index 4 (tous secteurs) ───
        {
            "sector": "restaurant",
            "role_target": "setter",
            "hook_index": 4,
            "variant_label": "Accroches & humour (setter)",
            "is_active": True,
            "content": """Banque de phrases d'accroche (ton léger) — puis vous enchaînez sur le **site web** :

• « J'ai une bonne nouvelle et une mauvaise nouvelle — laquelle en premier ? » (bonne : on peut améliorer votre vitrine en ligne ; mauvaise : c'est un appel de prospection.)
• « Si je vous dis que c'est un appel de prospection, est-ce que vous jetez votre téléphone par la fenêtre ? Promis, je parle site internet, pas gadget. »
• « Vingt secondes — après vous décidez si votre page d'accueil mérite la suite. »
• « Je ne vends pas le bonheur, juste un site qui fait envie de réserver — deux minutes ? »
• « Pitch ou blague nulle pour commencer ? »
• « Je suis [Agent], 100 % humain — et ce qu'on crée pour vous, c'est du site, pas une voix robot. »

Transition :
« Bonjour [Prénom], c'est [Agent] de [Entreprise]. On accompagne des restaurateurs de [Ville/Région] sur leur **site** : résa en ligne, carte, mobile — est-ce un sujet pour vous ? »""",
        },
        {
            "sector": "restaurant",
            "role_target": "closer",
            "hook_index": 4,
            "variant_label": "Accroches & humour (closer)",
            "is_active": True,
            "content": """Accroches (closer) — rester sur le projet **site** :

• « Avant les chiffres : café serré ou allongé ? »
• « Bonne / mauvaise nouvelle sur votre devis site — par laquelle on commence ? »
• « Promis, pas 80 slides — juste ce qu'on livre sur le web. »

Transition :
« [Prénom], on valide le périmètre : pages, résa sur site, délais — tout ce qui est dans le devis web. »""",
        },
        {
            "sector": "hotel",
            "role_target": "setter",
            "hook_index": 4,
            "variant_label": "Accroches & humour (setter)",
            "is_active": True,
            "content": """Accroches hôtellerie — convergence **site** :

• « Bonne / mauvaise nouvelle — aucune ne parle du buffet, promis. »
• « Appel de prospection : vous restez ou vous ouvrez la page d'accueil de votre site en parallèle ? »
• « Je ne vends pas la vue depuis la fenêtre — je vends un site qui vend vos chambres. »
• « Bref comme un check-out ou détaillé — vous choisissez, comme pour votre tunnel de résa. »
• « C'est [Agent] — pas un bot ; ce qu'on bâtit pour vous, c'est du site web. »

Transition :
« On aide des hôteliers de [Ville/Région] à renforcer le **site** pour le direct — ça vous parle ? »""",
        },
        {
            "sector": "hotel",
            "role_target": "closer",
            "hook_index": 4,
            "variant_label": "Accroches & humour (closer)",
            "is_active": True,
            "content": """Accroches closer — projet site :

• « Bonne / mauvaise nouvelle sur le devis — laquelle en premier ? »
• « Signature = feu vert sur le site, pas sur autre chose : le devis est clair. »

Transition :
« On reprend volumes, intégration moteur sur le site, délais de mise en ligne. »""",
        },
        {
            "sector": "immobilier",
            "role_target": "setter",
            "hook_index": 4,
            "variant_label": "Accroches & humour (setter)",
            "is_active": True,
            "content": """Accroches agence — **vitrine web** :

• « Bonne nouvelle / mauvaise : la mauvaise, j'appelle pour vendre du travail sérieux ; la bonne, c'est du site, pas du bruit. »
• « Si c'est un appel de prospection, votre téléphone survit — on parle site agence. »
• « Pas de mandat en 30 secondes — juste une raison d'ouvrir votre URL après. »
• « Quartier, budget, ou blague ratée pour commencer ? »
• « [Agent], humain — et notre métier, c'est votre **site**, pas un vocal IA. »

Transition :
« On travaille avec des agences de [Ville] sur le **site** : annonces, SEO, demandes de contact — ça vous parle ? »""",
        },
        {
            "sector": "immobilier",
            "role_target": "closer",
            "hook_index": 4,
            "variant_label": "Accroches & humour (closer)",
            "is_active": True,
            "content": """Accroches closer — cadrage **web** :

• « Bonne / mauvaise nouvelle sur le projet site ? »
• « Mandat signé côté vous — nous on livre le périmètre web du devis. »
• « Pas de jargon sans page web derrière. »

Transition :
« On boucle sur le devis site : pages, SEO, formulaires — et calendrier. »""",
        },
    ]
