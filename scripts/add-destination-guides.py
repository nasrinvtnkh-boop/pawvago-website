"""Add destination guides for countries that have a reviewed official checklist in
data/pet-policy-snapshot.json but no guide yet (at least two checklist items).

English rule text is copied verbatim from the snapshot, so the guide never says more than
the reviewed record. Titles, answers and French text are translations of that record.
Run from the repo root: python3 scripts/add-destination-guides.py
"""
import json

SNAP = 'data/pet-policy-snapshot.json'
GUIDES = 'data/destination-guides.json'

# code: (slug, slug_fr, name_en, name_fr, fr_prep, cities, answer_en, answer_fr, [(title_en, title_fr, fr), ...])
G = {
 'CO': ('colombia', 'colombie', 'Colombia', 'Colombie', 'en ', ['bogota'],
  'Yes, with the departure country’s veterinary health certificate and vaccination records, and an inspection by ICA (Colombia’s agricultural institute) on arrival.',
  'Oui, avec le certificat sanitaire vétérinaire du pays de départ et le carnet de vaccination, puis une inspection par l’ICA (institut agricole colombien) à l’arrivée.',
  [('Health certificate and vaccinations', 'Certificat sanitaire et vaccins', 'Munissez-vous du certificat sanitaire vétérinaire du pays de départ et du carnet de vaccination à jour.'),
   ('ICA inspection on arrival', 'Inspection de l’ICA à l’arrivée', 'Déposez la demande SISPAP si nécessaire, puis présentez l’animal, les documents et les justificatifs de paiement à l’ICA pour l’inspection et la délivrance du CIS lorsqu’il est exigé.')]),
 'UY': ('uruguay', 'uruguay', 'Uruguay', 'Uruguay', 'en ', [],
  'Yes, with an International Veterinary Certificate (CVI), recent parasite treatments and a rabies vaccination at least 21 days old. Dogs also need a microchip.',
  'Oui, avec un certificat vétérinaire international (CVI), des traitements antiparasitaires récents et un vaccin antirabique fait au moins 21 jours avant. Les chiens doivent aussi être pucés.',
  [('International Veterinary Certificate', 'Certificat vétérinaire international', 'Munissez-vous du certificat vétérinaire international (CVI) officiel indiquant l’examen de santé et les autres déclarations sanitaires. L’examen doit dater de moins de 10 jours avant l’émission du certificat.'),
   ('Parasite treatment', 'Traitement antiparasitaire', 'Le traitement contre les parasites internes et externes doit être noté dans les 15 jours avant l’émission du CVI ; pour les chiens, le traitement interne doit contenir du praziquantel.'),
   ('Dogs: microchip and leishmaniasis test', 'Chiens : puce et test de leishmaniose', 'Chiens : puce obligatoire, et test de leishmaniose dans les 60 jours avant l’entrée si le pays de départ n’est pas déclaré indemne de cette maladie.'),
   ('Rabies vaccination', 'Vaccin antirabique', 'Une première vaccination antirabique doit être faite au moins 21 jours avant l’entrée.')]),
 'AG': ('antigua-and-barbuda', 'antigua-et-barbuda', 'Antigua and Barbuda', 'Antigua-et-Barbuda', 'à ', [],
  'Yes, but only with a veterinary import licence issued before travel. Pit bull-type dogs are not allowed.',
  'Oui, mais seulement avec une licence vétérinaire d’importation obtenue avant le départ. Les chiens de type pit-bull sont interdits.',
  [('Import licence before travel', 'Licence d’importation avant le départ', 'Demandez une licence vétérinaire d’importation à la Veterinary & Livestock Division avant le départ. Seuls les animaux munis d’une licence sont acceptés.'),
   ('Banned dogs', 'Chiens interdits', 'Les chiens de type pit-bull et leurs croisements ne peuvent pas débarquer à Antigua-et-Barbuda.')]),
 'GD': ('grenada', 'grenade', 'Grenada', 'Grenade', 'à la ', [],
  'Yes, with an import permit from the Veterinary Officer, advance notice before arrival and a rabies vaccination given within the last 12 months.',
  'Oui, avec un permis d’importation du vétérinaire officiel, un préavis avant l’arrivée et un vaccin antirabique de moins de 12 mois.',
  [('Import permit and notice', 'Permis d’importation et préavis', 'Obtenez un permis d’importation auprès du vétérinaire officiel du ministère de l’Agriculture et présentez-le à l’arrivée. Prévenez le vétérinaire officiel avant votre arrivée.'),
   ('Rabies vaccination', 'Vaccin antirabique', 'Le vaccin antirabique doit avoir été fait dans les 12 mois avant l’arrivée.')]),
 'KN': ('saint-kitts-and-nevis', 'saint-christophe-et-nieves', 'Saint Kitts and Nevis', 'Saint-Christophe-et-Niévès', 'à ', [],
  'Yes, with an import permit, a government health certificate and a rabies antibody test of at least 0.5 IU/ml. Several dog breeds are refused.',
  'Oui, avec un permis d’importation, un certificat sanitaire officiel et un titrage antirabique d’au moins 0,5 UI/ml. Plusieurs races de chiens sont refusées.',
  [('Import permit', 'Permis d’importation', 'Demandez un permis d’importation aux services vétérinaires du ministère de l’Agriculture ; il est délivré dans les 10 jours suivant la réception de tous les documents.'),
   ('Antibody test and health certificate', 'Titrage et certificat sanitaire', 'Chiens et chats doivent avoir un titrage d’anticorps antirabiques d’au moins 0,5 UI/ml et un certificat sanitaire international délivré par les autorités.'),
   ('Banned dog breeds', 'Races de chiens interdites', 'Plusieurs races de chiens, dont les types pit-bull et Staffordshire terrier et leurs croisements, sont refusées.')]),
 'SX': ('sint-maarten', 'sint-maarten', 'Sint Maarten', 'Sint Maarten', 'à ', [],
  'Yes, with an Animal Movement Permit obtained before travel and an international health certificate. Pets must be at least 15 weeks old.',
  'Oui, avec un Animal Movement Permit obtenu avant le départ et un certificat sanitaire international. L’animal doit avoir au moins 15 semaines.',
  [('Animal Movement Permit', 'Permis de déplacement d’animal', 'Obtenez un Animal Movement Permit avant le départ ; les chiens d’assistance et de soutien émotionnel ne sont pas exemptés.'),
   ('Age and health certificate', 'Âge et certificat sanitaire', 'Chiens, chats et furets doivent avoir au moins 15 semaines et voyager avec un certificat sanitaire international valide.')]),
 'BZ': ('belize', 'belize', 'Belize', 'Belize', 'au ', [],
  'Yes, with a valid BAHA import permit obtained before travel. Every dog and cat is inspected at the port of entry.',
  'Oui, avec un permis d’importation BAHA valide obtenu avant le départ. Chaque chien et chat est inspecté au point d’entrée.',
  [('BAHA import permit', 'Permis d’importation BAHA', 'Obtenez un permis d’importation BAHA valide avant le départ et respectez toutes les conditions qui y sont attachées.'),
   ('Inspection on arrival', 'Inspection à l’arrivée', 'Tous les chiens et chats sont inspectés au point d’entrée. Les animaux venant de zones à risque (par exemple le risque de lucilie bouchère depuis l’Amérique du Sud) passent une inspection vétérinaire à l’arrivée.')]),
 'CR': ('costa-rica', 'costa-rica', 'Costa Rica', 'Costa Rica', 'au ', [],
  'Yes, with an official health certificate and, for pets over 3 months, a valid rabies vaccination. From 24 February 2027 a microchip is also mandatory.',
  'Oui, avec un certificat sanitaire officiel et, pour les animaux de plus de 3 mois, un vaccin antirabique valide. À partir du 24 février 2027, la puce est aussi obligatoire.',
  [('Health certificate and rabies', 'Certificat sanitaire et rage', 'Munissez-vous d’un certificat sanitaire officiel du pays de départ. Les chiens et chats de plus de 3 mois doivent avoir un vaccin antirabique valide le jour de l’arrivée.'),
   ('Microchip from 24 February 2027', 'Puce à partir du 24 février 2027', 'À partir du 24 février 2027, tout chien ou chat qui entre au Costa Rica, y transite ou en sort doit être identifié par une puce électronique (SENASA-DCA-R007-2026).'),
   ('Cargo and unaccompanied pets', 'Animaux en fret ou non accompagnés', 'Les animaux expédiés en fret ou arrivant sans leur propriétaire ont besoin d’une autorisation d’importation préalable du SENASA.')]),
 'NI': ('nicaragua', 'nicaragua', 'Nicaragua', 'Nicaragua', 'au ', [],
  'Yes, with an official health certificate from the departure country recording the rabies vaccination for pets over 3 months, and an inspection at the border.',
  'Oui, avec un certificat sanitaire officiel du pays de départ indiquant le vaccin antirabique pour les animaux de plus de 3 mois, et une inspection à la frontière.',
  [('Official health certificate', 'Certificat sanitaire officiel', 'Munissez-vous d’un certificat sanitaire officiel de l’autorité vétérinaire du pays de départ, qui identifie l’animal et indique le vaccin antirabique pour les animaux de plus de 3 mois.'),
   ('Inspection on arrival', 'Inspection à l’arrivée', 'Les animaux sont inspectés au poste-frontière à l’arrivée.')]),
 'PA': ('panama', 'panama', 'Panama', 'Panama', 'au ', [],
  'Yes, with a health certificate issued no more than 30 days before arrival, vaccination records, and a home-quarantine request sent to MINSA 3 to 5 working days before arrival.',
  'Oui, avec un certificat sanitaire de moins de 30 jours, le carnet de vaccination et une demande de quarantaine à domicile envoyée au MINSA 3 à 5 jours ouvrés avant l’arrivée.',
  [('Health certificate and vaccinations', 'Certificat sanitaire et vaccins', 'Munissez-vous d’un certificat sanitaire vétérinaire délivré au plus 30 jours avant l’arrivée, avec le carnet de vaccination (chiens : rage, maladie de Carré, hépatite, leptospirose, parvovirose).'),
   ('Home quarantine request', 'Demande de quarantaine à domicile', 'Envoyez la demande de quarantaine à domicile (« Solicitud de Cuarentena Domiciliaria ») au MINSA 3 à 5 jours ouvrés avant l’arrivée, puis présentez-vous aux bureaux du MIDA et du MINSA à l’aéroport.')]),
 'SA': ('saudi-arabia', 'arabie-saoudite', 'Saudi Arabia', 'Arabie saoudite', 'en ', [],
  'Yes, with an import permit from MEWA’s Anaam platform, a microchip and a rabies vaccination with at least 6 months of validity left. Some dog breeds are banned.',
  'Oui, avec un permis d’importation obtenu sur la plateforme Anaam du MEWA, une puce et un vaccin antirabique encore valable au moins 6 mois. Certaines races de chiens sont interdites.',
  [('Import permit (Anaam)', 'Permis d’importation (Anaam)', 'Inscrivez-vous sur la plateforme Anaam du MEWA et obtenez un permis d’importation ; il est valable 30 jours à partir de sa délivrance.'),
   ('Microchip and rabies vaccine', 'Puce et vaccin antirabique', 'Chiens et chats doivent être identifiés par une puce électronique, et le vaccin antirabique doit rester valable au moins 6 mois.'),
   ('Banned dog breeds', 'Races de chiens interdites', 'Seules les races de chiens autorisées peuvent être importées ; plusieurs races et leurs croisements sont interdits.')]),
 'IR': ('iran', 'iran', 'Iran', 'Iran', 'en ', ['tehran'],
  'Yes, with an original international health certificate issued no more than 7 days before arrival and the pet’s vaccination card showing rabies vaccination.',
  'Oui, avec un certificat sanitaire international original délivré au plus 7 jours avant l’arrivée et le carnet de vaccination montrant le vaccin antirabique.',
  [('International health certificate', 'Certificat sanitaire international', 'Munissez-vous d’un certificat sanitaire international original des services vétérinaires officiels du pays de départ, délivré au plus 7 jours avant l’arrivée.'),
   ('Vaccination card and passport', 'Carnet de vaccination et passeport', 'Munissez-vous du carnet de santé ou de vaccination de l’animal (original et copie) indiquant ses vaccins, surtout la rage, et de la première page du passeport du propriétaire.')]),
 'OM': ('oman', 'oman', 'Oman', 'Oman', 'à ', [],
  'Yes, with a veterinary import permit from Oman’s Bayan customs system and a rabies vaccination between one month and one year old.',
  'Oui, avec un permis vétérinaire d’importation obtenu sur le système douanier Bayan et un vaccin antirabique de plus d’un mois et de moins d’un an.',
  [('Veterinary import permit', 'Permis vétérinaire d’importation', 'Obtenez un permis vétérinaire d’importation de chiens et chats sur le système douanier Bayan d’Oman avant l’envoi.'),
   ('Rabies vaccination', 'Vaccin antirabique', 'Le vaccin antirabique doit dater de plus d’un mois et de moins d’un an à l’entrée.')]),
 'CN': ('china', 'chine', 'China', 'Chine', 'en ', ['beijing', 'shanghai', 'shenzhen', 'guangzhou'],
  'Yes, one dog or one cat per person, with a microchip and official certificates. From most countries, a rabies antibody report avoids 30 days of quarantine.',
  'Oui, un chien ou un chat par personne, avec une puce et des certificats officiels. Depuis la plupart des pays, un titrage antirabique évite 30 jours de quarantaine.',
  [('One pet per person', 'Un animal par personne', 'Un seul chien ou un seul chat par personne et par entrée, avec une puce ISO et des certificats officiels de santé et de vaccination.'),
   ('Antibody test or quarantine', 'Titrage ou quarantaine', 'Depuis les pays non désignés, un rapport de titrage antirabique (au moins 0,5 UI/ml) d’un laboratoire désigné par le GACC évite la quarantaine ; sinon l’animal entre par un port désigné pour 30 jours de quarantaine.')]),
 'ZA': ('south-africa', 'afrique-du-sud', 'South Africa', 'Afrique du Sud', 'en ', [],
  'Yes, with a veterinary import permit obtained before travel, a veterinary health certificate and a microchip.',
  'Oui, avec un permis vétérinaire d’importation obtenu avant le départ, un certificat sanitaire vétérinaire et une puce.',
  [('Veterinary import permit', 'Permis vétérinaire d’importation', 'Demandez un permis vétérinaire d’importation au Director: Animal Health avant le départ ; présentez le permis original et le certificat sanitaire vétérinaire au point d’entrée.'),
   ('Microchip', 'Puce électronique', 'Tous les chiens et chats doivent être identifiés de façon permanente par une puce électronique.')]),
 'KE': ('kenya', 'kenya', 'Kenya', 'Kenya', 'au ', [],
  'Yes, with an import permit, a veterinary certificate dated within 48 hours of departure and, from most countries, a rabies antibody test. Pets travel as cargo.',
  'Oui, avec un permis d’importation, un certificat vétérinaire de moins de 48 heures et, depuis la plupart des pays, un titrage antirabique. Les animaux voyagent en fret.',
  [('Import permit', 'Permis d’importation', 'Obtenez un permis d’importation du Director of Veterinary Services du Kenya avant le départ ; il couvre un seul envoi, est valable 30 jours maximum et doit voyager avec l’animal.'),
   ('Veterinary certificate', 'Certificat vétérinaire', 'Munissez-vous d’un certificat vétérinaire international daté de 48 heures au plus avant le départ.'),
   ('Microchip, rabies and antibody test', 'Puce, rage et titrage', 'Sauf si l’animal vit dans un pays indemne de rage depuis sa naissance ou depuis 6 mois : puce, vaccin antirabique fait à 3 mois ou plus, et titrage d’au moins 0,5 UI/ml sur une prise de sang faite 3 à 24 mois avant l’envoi. Sinon, une quarantaine jusqu’à 6 mois aux frais du propriétaire peut être imposée.'),
   ('Cargo only', 'Fret uniquement', 'Selon les conditions du Kenya, chiens et chats doivent voyager en fret manifesté, pas en bagage enregistré ni en cabine.')]),
 'BH': ('bahrain', 'bahrein', 'Bahrain', 'Bahreïn', 'à ', [],
  'Yes, with a Bahrain import permit obtained before travel and, from countries not considered rabies-free, a rabies antibody test.',
  'Oui, avec un permis d’importation de Bahreïn obtenu avant le départ et, depuis les pays non indemnes de rage, un titrage antirabique.',
  [('Import permit', 'Permis d’importation', 'Obtenez un permis d’importation de Bahreïn avant le départ ; aucun chien ni chat ne peut entrer sans lui.'),
   ('Rabies antibody test', 'Titrage antirabique', 'Les animaux venant de pays non considérés comme indemnes de rage doivent avoir un titrage antirabique valide (FAVN ou équivalent).')]),
 'MY': ('malaysia', 'malaisie', 'Malaysia', 'Malaisie', 'en ', [],
  'Yes, with a MAQIS import permit, a veterinary health certificate from the exporting country and a quarantine booking on arrival. Some dog breeds need prior approval.',
  'Oui, avec un permis d’importation du MAQIS, un certificat sanitaire du pays exportateur et une réservation de quarantaine à l’arrivée. Certaines races de chiens demandent une autorisation préalable.',
  [('MAQIS import permit', 'Permis d’importation du MAQIS', 'Obtenez un permis d’importation des services malaisiens de quarantaine et d’inspection (MAQIS) via le système ePermit, et réservez la quarantaine dans une station MAQIS (Malaisie péninsulaire) ; Sabah et Sarawak ont leurs propres règles.'),
   ('Veterinary health certificate', 'Certificat sanitaire vétérinaire', 'Munissez-vous d’un certificat sanitaire vétérinaire délivré par l’autorité vétérinaire compétente du pays exportateur.'),
   ('Quarantine and restricted breeds', 'Quarantaine et races réglementées', 'Depuis le 28 décembre 2024, chiens et chats sont placés en quarantaine agréée pendant au moins 14 jours à l’arrivée (selon la fiche Malaisie du gouvernement australien). Les races de chiens réglementées demandent une autorisation écrite préalable.')]),
 'ID': ('indonesia', 'indonesie', 'Indonesia', 'Indonésie', 'en ', [],
  'Yes, with an Indonesian import permit obtained before travel, but some provinces, including Bali, do not accept pets from abroad.',
  'Oui, avec un permis d’importation indonésien obtenu avant le départ, mais certaines provinces, dont Bali, n’acceptent pas les animaux venant de l’étranger.',
  [('Import permit', 'Permis d’importation', 'Obtenez un permis d’importation indonésien avant le départ ; aucun chien ni chat ne peut entrer sans lui.'),
   ('Provinces closed to pets', 'Provinces fermées aux animaux', 'L’importation d’animaux dans certains territoires indemnes de rage (dont Madura et plusieurs provinces) est interdite ; Bali n’accepte pas les animaux venant de l’étranger. Vérifiez la province de destination auprès de l’agence de quarantaine indonésienne.')]),
 'PH': ('philippines', 'philippines', 'the Philippines', 'Philippines', 'aux ', [],
  'Yes, with an SPSIC import clearance from the Bureau of Animal Industry before travel. From 1 January 2027 a rabies antibody test and a minimum age of 18 weeks are also required.',
  'Oui, avec une autorisation d’importation SPSIC du Bureau of Animal Industry avant le départ. À partir du 1er janvier 2027, un titrage antirabique et un âge minimum de 18 semaines sont aussi exigés.',
  [('SPSIC import clearance', 'Autorisation d’importation SPSIC', 'Obtenez une autorisation d’importation sanitaire et phytosanitaire (SPSIC) approuvée par le Bureau of Animal Industry avant le départ.'),
   ('Documents on arrival', 'Documents à l’arrivée', 'À l’arrivée, présentez la SPSIC imprimée et le certificat sanitaire vétérinaire d’exportation ou international original à l’officier vétérinaire de quarantaine du BAI.'),
   ('Age and parasites', 'Âge et parasites', 'L’animal doit avoir au moins 4 mois et être vermifugé contre les parasites internes et externes.'),
   ('New rules from 1 January 2027', 'Nouvelles règles au 1er janvier 2027', 'Pour les SPSIC approuvées à partir du 1er janvier 2027 (circulaire n° 60 du BAI) : l’animal doit avoir au moins 18 semaines à la demande, être vacciné contre la rage à 12 semaines ou plus, et avoir un titrage (FAVN ou RFFIT) d’au moins 0,5 UI/ml sur une prise de sang faite au moins 30 jours après le premier vaccin. Les animaux en cabine ou accompagnés doivent aussi présenter le formulaire 1 signé et une copie du résultat à l’arrivée.')]),
 'VN': ('vietnam', 'vietnam', 'Vietnam', 'Vietnam', 'au ', [],
  'Yes, with an official quarantine certificate from the exporting country, declared to the animal quarantine office at the border. More than two pets need prior approval.',
  'Oui, avec un certificat sanitaire officiel du pays exportateur, déclaré au bureau de quarantaine animale à la frontière. Au-delà de deux animaux, une autorisation préalable est nécessaire.',
  [('Quarantine certificate and declaration', 'Certificat sanitaire et déclaration', 'Munissez-vous du certificat zoosanitaire (de quarantaine) officiel délivré par l’autorité vétérinaire du pays exportateur et déclarez l’animal directement au bureau de quarantaine animale à la frontière (circulaire 01/2026/TT-BNNMT).'),
   ('Two pets maximum', 'Deux animaux maximum', 'Un voyageur peut apporter au plus 2 animaux selon cette procédure ; au-delà, il faut un enregistrement préalable et l’accord écrit du département de l’élevage et de la santé animale du Vietnam.')]),
 'TW': ('taiwan', 'taiwan', 'Taiwan', 'Taïwan', 'à ', [],
  'Yes, with an import quarantine permit from APHIA. From rabies-infected countries a microchip, rabies vaccine and an antibody test are needed, or quarantine applies.',
  'Oui, avec un permis de quarantaine à l’importation de l’APHIA. Depuis les pays où la rage est présente, il faut une puce, un vaccin antirabique et un titrage, sinon une quarantaine s’applique.',
  [('Import quarantine permit', 'Permis de quarantaine à l’importation', 'Demandez un permis de quarantaine à l’importation à l’APHIA avant l’arrivée ; les règles diffèrent selon que le pays d’origine est indemne de rage ou non.'),
   ('From rabies-infected countries', 'Depuis les pays touchés par la rage', 'Depuis les pays touchés par la rage : puce, vaccin antirabique inactivé et titrage d’au moins 0,5 UI/ml dans un laboratoire désigné par l’OMSA ou l’APHIA. Une quarantaine s’applique si les conditions d’exemption ne sont pas remplies.')]),
 'AM': ('armenia', 'armenie', 'Armenia', 'Arménie', 'en ', [],
  'Yes. Travellers can bring up to 5 dogs and cats without special permission or import quarantine.',
  'Oui. Un voyageur peut apporter jusqu’à 5 chiens et chats sans autorisation spéciale ni quarantaine.',
  [('Up to five pets', 'Cinq animaux maximum', 'Un voyageur peut apporter au plus 5 chiens et/ou chats sans autorisation spéciale ni quarantaine à l’importation.'),
   ('From the U.S.: health certificate', 'Depuis les États-Unis : certificat sanitaire', 'Depuis les États-Unis, le certificat sanitaire doit être délivré et visé par l’USDA dans les 5 jours avant le voyage.')]),
 'GE': ('georgia', 'georgie', 'Georgia', 'Géorgie', 'en ', [],
  'Yes, up to 5 pets per trip with a microchip, a rabies antibody test, parasite treatment and a signed owner declaration.',
  'Oui, jusqu’à 5 animaux par voyage avec une puce, un titrage antirabique, un traitement antiparasitaire et une déclaration signée du propriétaire.',
  [('Up to five pets and declaration', 'Cinq animaux et déclaration', 'Au plus 5 animaux peuvent accompagner leur propriétaire lors d’un déplacement non commercial (exceptions pour les expositions et concours). L’USDA indique qu’aucun permis d’importation n’est nécessaire depuis les États-Unis ; les règles géorgiennes exigent une déclaration écrite signée par le propriétaire (annexe N5).'),
   ('Microchip, antibody test and parasites', 'Puce, titrage et parasites', 'Les animaux doivent avoir une puce ISO 11784/11785, un titrage des anticorps antirabiques valide et un traitement antiparasitaire à large spectre contre les parasites internes et externes avant le voyage.')]),
 'AZ': ('azerbaijan', 'azerbaidjan', 'Azerbaijan', 'Azerbaïdjan', 'en ', [],
  'Possible, but the official requirements are strict and written for animal consignments: a state veterinary certificate, recent vaccinations and quarantine. Confirm with AFSA before booking.',
  'Possible, mais les exigences officielles sont strictes et rédigées pour les envois d’animaux : certificat vétérinaire officiel, vaccins récents et quarantaine. Confirmez auprès de l’AFSA avant de réserver.',
  [('State veterinary certificate', 'Certificat vétérinaire officiel', 'Les exigences vétérinaires de l’Agence de sécurité alimentaire d’Azerbaïdjan (AFSA) pour l’importation de chiens et de chats (arrêté Ü-12 du 16 mai 2018) imposent un certificat vétérinaire signé par le vétérinaire officiel du pays exportateur, en anglais et dans la langue de ce pays.'),
   ('Vaccinations', 'Vaccins', 'Les chiens et chats non vaccinés dans les 6 derniers mois doivent l’être au moins 14 jours avant l’envoi : contre la rage (les chiens aussi contre la maladie de Carré, l’hépatite, la parvovirose, l’adénovirose et la leptospirose ; les chats aussi contre la panleucopénie).'),
   ('Quarantine and tests', 'Quarantaine et tests', 'Les mêmes exigences prévoient 21 jours de quarantaine avant l’export sous contrôle officiel, des tests (toxoplasmose pour les chiens, dermatophytose pour les chats) et 30 jours de quarantaine après l’arrivée. Elles visent les envois d’animaux ; vérifiez auprès de l’AFSA si elles s’appliquent à un animal de compagnie avant de réserver.')]),
 'UA': ('ukraine', 'ukraine', 'Ukraine', 'Ukraine', 'en ', [],
  'Yes, with an official health certificate on Ukraine’s model, a microchip, a rabies vaccination at least 21 days old and, unless exempt, a rabies antibody test.',
  'Oui, avec un certificat sanitaire officiel au modèle ukrainien, une puce, un vaccin antirabique d’au moins 21 jours et, sauf exemption, un titrage antirabique.',
  [('Health certificate and microchip', 'Certificat sanitaire et puce', 'Munissez-vous d’un certificat sanitaire officiel au modèle ukrainien ; l’animal doit avoir une puce conforme à la norme ISO.'),
   ('Rabies vaccine and antibody test', 'Vaccin antirabique et titrage', 'Vaccin antirabique fait à 12 semaines ou plus et au moins 21 jours avant le voyage ; le modèle de certificat exige aussi un titrage des anticorps antirabiques ou l’une des exemptions prévues.')]),
 'RS': ('serbia', 'serbie', 'Serbia', 'Serbie', 'en ', [],
  'Yes, with a microchip and a valid rabies vaccination. Other requirements depend on the country you travel from.',
  'Oui, avec une puce et un vaccin antirabique valide. Les autres exigences dépendent du pays de départ.',
  [('Microchip and rabies vaccine', 'Puce et vaccin antirabique', 'L’animal doit être identifié de façon permanente par une puce et avoir un vaccin antirabique valide.'),
   ('Depends on departure country', 'Selon le pays de départ', 'Les exigences diffèrent pour les animaux venant de la plupart des pays européens et des autres pays ; consultez les règles serbes pour votre pays de départ.')]),
 'TN': ('tunisia', 'tunisie', 'Tunisia', 'Tunisie', 'en ', [],
  'Yes, with the original official veterinary health certificate, the health booklet and a rabies vaccination. Some dog breeds are banned.',
  'Oui, avec le certificat sanitaire vétérinaire officiel original, le carnet de santé et le vaccin antirabique. Certaines races de chiens sont interdites.',
  [('Health certificate and booklet', 'Certificat sanitaire et carnet', 'Munissez-vous du certificat sanitaire vétérinaire original délivré par les services vétérinaires officiels du pays d’origine et du carnet de santé de l’animal (douane tunisienne).'),
   ('Rabies vaccination', 'Vaccin antirabique', 'L’animal doit être vacciné contre la rage ; pour les animaux de moins de 3 mois, la mère doit avoir été vaccinée contre la rage.'),
   ('Banned dog breeds', 'Races de chiens interdites', 'L’importation de races de chiens dangereuses est interdite : pit-bull, rottweiler, tosa, mastiff et boerboel.')]),
}


def main():
    snap = json.load(open(SNAP, encoding='utf-8'))
    guides = json.load(open(GUIDES, encoding='utf-8'))
    by = {c['code']: c for c in snap['countries']}
    have = {c['code'] for c in guides['countries']}
    added = []
    for code, (slug, slug_fr, name_en, name_fr, prep, cities, a_en, a_fr, rules) in G.items():
        if code in have:
            continue
        pe = by[code]['pet_entry']
        items = pe['checklist']
        assert len(items) == len(rules), (code, len(items), len(rules))
        src = pe['source']
        src2 = (pe.get('extra_sources') or [None])[0]
        out = []
        for en, (t_en, t_fr, fr) in zip(items, rules):
            r = {'title_en': t_en, 'title_fr': t_fr, 'en': en, 'fr': fr, 'source': src}
            if src2:
                r['source2'] = src2
            out.append(r)
        guides['countries'].append({'code': code, 'slug': slug, 'slug_fr': slug_fr, 'name_en': name_en, 'name_fr': name_fr,
                                    'fr_prep': prep, 'system': 'OTHER', 'cities': cities, 'answer_en': a_en, 'answer_fr': a_fr,
                                    'rules': out, 'reviewed_on': pe.get('reviewed_on')})
        added.append(code)
    with open(GUIDES, 'w', encoding='utf-8') as f:
        json.dump(guides, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('added', len(added), added)


if __name__ == '__main__':
    main()
